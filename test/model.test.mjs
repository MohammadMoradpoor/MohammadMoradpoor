import assert from 'node:assert/strict';
import test from 'node:test';
import { combine, profileSchema, readCard, readProfile, snapshotSchema } from '../scripts/lib/config.mjs';

const profile = await readProfile();
const { github } = await readCard();

test('the private configuration cannot claim GitHub verification', () => {
  for (const mutate of [
    p => { p.source = 'VERIFIED'; },
    p => { p.projects[0].source = 'VERIFIED'; },
    p => { p.projects[1].stars = 123; },
    p => { p.projects[2].repository = 'private/repo'; },
    p => { p.projects[0].architecture.summary = 'Invalid\uffff'; },
    p => { p.projects[0].architecture.summary = 'Unpaired\ud800'; },
    p => { p.radar = [{ score: 50 }]; },
    p => { p.projects[0].evidence = [Infinity]; },
    p => { p.projects[1].evidence = ['agent-routing', 'agent-routing']; },
    p => { p.projects[2].evidence = ['unverified']; },
    p => { p.projects.reverse(); },
    p => { p.github = github; },
    p => { p.projects[1].commit = '2026-02-30T00:00:00Z'; },
  ]) {
    const copy = structuredClone(profile);
    mutate(copy);
    assert.throws(() => profileSchema.parse(copy));
  }
});

test('shares must be positive unique tenths totaling exactly 100%', () => {
  for (const [a, b] of [[0, 100], [1, 99.1], [99.9, 0.2], [99.95, .05], [NaN, 10], [-1, 101], ['50', 50]]) {
    const copy = structuredClone(profile);
    copy.projects[1].languages = [{ name: 'Python', percentage: a }, { name: 'Go', percentage: b }];
    assert.throws(() => profileSchema.parse(copy));
  }
  const copy = structuredClone(profile);
  copy.projects[1].languages[0].name = copy.projects[1].languages[1].name;
  assert.throws(() => profileSchema.parse(copy), /Duplicate language/);
});

test('invalid metrics, extra fields, mismatched accounts and discontinuous weeks fail validation', () => {
  assert.throws(() => combine(profile, { ...github, login: 'foreign' }), /does not match/);
  for (const change of [
    { source: 'CONFIGURED' }, { repositories: -1 }, { languages: 2.1 }, { health: { completed: 0, passed: 1, profileRuns: 0 } },
    { generatedAt: '2026-13-01T12:00:00Z' }, { projects: [] }, { weeks: github.weeks.slice(1) },
    { weeks: github.weeks.toReversed() },
    ...[{ commits: -1 }, { activeDays: 8 }, { runs: NaN }, { pullRequests: .5 }].map(patch =>
      ({ weeks: [{ ...github.weeks[0], ...patch }, ...github.weeks.slice(1)] })),
  ]) {
    assert.throws(() => snapshotSchema.parse({ ...github, ...change }));
  }
});

test('API headlines reject overrides and curated headlines require dated, attributed weekly counts', () => {
  const curated = {
    source: 'CONFIGURED', metric: 'Events', weekly: Array(12).fill(1), through: '2026-10-01', provenance: 'Test log',
  };
  for (const headline of [
    { source: 'GITHUB_API', metric: 'stars' },
    { source: 'GITHUB_API', metric: 'runs', weekly: curated.weekly },
    { ...curated, total: 100 }, { ...curated, delta: 20 }, { ...curated, through: '2026-02-29' },
    { ...curated, provenance: '' }, { ...curated, weekly: Array(11).fill(0) },
    ...[null, 0.1, -1, '1', Infinity].map(n => ({ ...curated, weekly: Array(12).fill(n) })),
  ]) assert.throws(() => profileSchema.parse({ ...profile, headline }));
});
