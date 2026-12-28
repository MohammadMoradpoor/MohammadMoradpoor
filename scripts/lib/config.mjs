import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { evidenceNames } from './radar.mjs';

const label = length => z.string().min(1).max(length)
  .refine(s => s === s.trim() && !/[\p{Cc}\p{Cf}\p{Cs}\uFFFE\uFFFF]/u.test(s), 'Expected valid XML text without controls')
  .refine(s => !/\S+@\S+\.\S+/.test(s), 'Do not publish email addresses');
const login = z.string().regex(/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/);
const unique = items => new Set(items.map(s => s.toLowerCase())).size === items.length;
const tools = names => z.array(z.enum(names)).length(names.length).refine(unique, 'Duplicate tool');
const count = z.int().nonnegative();
export const weekCount = 12;

// Public totals and changes always come from a single API series. A private
// headline needs its own complete, attributed observation window.
const headline = z.discriminatedUnion('source', [
  z.strictObject({ source: z.literal('GITHUB_API'), metric: z.enum(['runs', 'commits']) }),
  z.strictObject({
    source: z.literal('CONFIGURED'),
    metric: label(30),
    provenance: label(60),
    through: z.iso.date(),
    weekly: z.array(count).length(weekCount)
      .refine(values => Number.isSafeInteger(values.reduce((a, b) => a + b, 0)), 'Unsafe headline total'),
  }),
]);

const languages = z.array(z.strictObject({
  name: z.enum(['Python', 'TypeScript', 'Go', 'Shell', 'Dockerfile', 'CSS', 'JavaScript', 'HTML']),
  percentage: z.number().positive().max(100).refine(n => Number.isInteger(n * 10), 'Use tenths of a percent'),
})).min(1).refine(list => unique(list.map(x => x.name)), 'Duplicate language')
  .refine(list => list.reduce((sum, x) => sum + x.percentage * 10, 0) === 1000, 'Shares must total exactly 100%');

const project = name => z.strictObject({
  name: z.literal(name),
  source: z.literal('CONFIGURED'),
  visibility: z.literal('PRIVATE'),
  commit: z.iso.datetime(),
  focus: label(50),
  languages,
  evidence: z.array(z.enum(evidenceNames)).refine(unique, 'Duplicate evidence'),
  architecture: z.strictObject({
    title: label(32),
    runtime: label(32),
    summary: label(140),
  }),
});

export const profileSchema = z.strictObject({
  source: z.literal('CONFIGURED'),
  username: login,
  name: label(50),
  positioning: label(80),
  headline,
  stack: z.strictObject({
    primary: tools(['Python', 'Go', 'TypeScript', 'Temporal', 'MCP']),
    ai: tools(['PyTorch', 'LiveKit', 'LangChain', 'Qdrant']),
    infrastructure: tools(['Linux', 'AWS', 'Docker', 'Kubernetes']),
  }).refine(stack => unique(Object.values(stack).flat()), 'Each tool must appear only once'),
  projects: z.tuple([project('Matruno'), project('VoiceOps AI'), project('DocIntel AI')]),
});

/** @typedef {z.infer<typeof profileSchema>} Profile */

export const day = 86_400_000;
export const isoDay = at => new Date(at).toISOString().slice(0, 10);
export function windowDates(at) {
  const cutoff = Date.parse(isoDay(at));
  const start = cutoff - weekCount * 7 * day;
  return { start, cutoff, from: isoDay(start), through: isoDay(cutoff - day) };
}

const repo = z.strictObject({
  name: z.string().regex(/^[\w.-]+$/),
  languages: z.array(label(80)).refine(unique),
  topics: z.array(label(80)).refine(unique),
  workflows: count.nullable(),
});
const week = z.strictObject({
  start: z.iso.date(), commits: count, pullRequests: count, reviews: count.nullable(),
  activeDays: count.max(7).nullable(), releases: count.nullable(), runs: count.nullable(),
}).refine(w => w.reviews === null ? w.activeDays === null :
  w.activeDays !== null && w.activeDays <= w.commits + w.pullRequests + w.reviews
    && (w.activeDays > 0) === (w.commits + w.pullRequests + w.reviews > 0), 'Inconsistent active days');
const health = z.strictObject({
  completed: count, passed: count, profileRuns: count,
}).refine(h => h.passed <= h.completed, 'More passes than completed workflow runs');

// This is the entire public contract of the authenticated collector. Its
// window and observation time are shared with the enclosing snapshot.
export const activitySchema = z.strictObject({
  coverage: z.enum(['public_private', 'accessible']),
  commits: count, pullRequests: count, workflows: count, completed: count, passed: count,
}).refine(a => a.passed <= a.completed, 'Invalid activity totals');

export const snapshotSchema = z.strictObject({
  source: z.literal('GITHUB_API'),
  login,
  generatedAt: z.iso.datetime(),
  repositories: z.array(repo).refine(rows => unique(rows.map(r => r.name)), 'Duplicate repository'),
  weeks: z.array(week).length(weekCount),
  health: health.nullable(),
  profileWeeks: z.array(count).length(weekCount).optional(),
  activity: activitySchema.optional(),
  stale: z.literal(true).optional(),
}).refine(s => Number.isFinite(Date.parse(s.generatedAt)) && s.weeks.every((w, i) =>
  w.start === isoDay(windowDates(s.generatedAt).start + i * 7 * day)), 'Expected 12 consecutive complete UTC weeks')
  .refine(s => ['reviews', 'releases', 'runs'].every(key =>
    s.weeks.every(w => (w[key] === null) === (s.weeks[0][key] === null))), 'Incomplete series')
  .refine(s => {
    if (s.health === null) return !s.profileWeeks && s.weeks.every(w => w.runs === null);
    if (s.profileWeeks && (s.profileWeeks.some((n, i) => n > s.weeks[i].runs)
      || s.profileWeeks.reduce((n, value) => n + value, 0) !== s.health.profileRuns)) return false;
    const runs = s.weeks.reduce((n, w) => n + w.runs, 0);
    return s.weeks.every(w => w.runs !== null) && s.health.completed <= runs && s.health.profileRuns <= runs;
  }, 'Workflow health does not match run counts');

/** @typedef {z.infer<typeof snapshotSchema>} Snapshot */

export function combine(profile, snapshot) {
  const curated = profileSchema.parse(profile);
  const github = snapshotSchema.parse(snapshot);
  if (github.login.toLowerCase() !== curated.username.toLowerCase()) {
    throw new Error('GitHub snapshot does not match the configured account');
  }
  return { ...curated, github };
}

export const snapshotFile = new URL('../../data/public-profile.json', import.meta.url);
export async function readProfile() {
  const file = new URL('../../data/profile.telemetry.json', import.meta.url);
  return profileSchema.parse(JSON.parse(await readFile(file, 'utf8')));
}

export async function readCard() {
  return combine(await readProfile(), JSON.parse(await readFile(snapshotFile, 'utf8')));
}
