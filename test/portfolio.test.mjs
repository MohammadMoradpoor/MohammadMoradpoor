import assert from 'node:assert/strict';
import test from 'node:test';

import { curve, headlineSeries, languageSummary, radar, sparkline, summarize } from '../scripts/lib/charts.mjs';
import { readCard, profileSchema } from '../scripts/lib/config.mjs';
import { publicActivity, renderProfileSvg } from '../scripts/lib/profile-svg.mjs';
import { THEMES } from '../scripts/lib/theme.mjs';
import { deriveRadar, scoreCoverage } from '../scripts/lib/radar.mjs';

const { github, ...profile } = await readCard();
// These cases exercise the public-only fallback independent of the saved scope.
delete github.activity;
delete github.stale;
const card = { ...profile, github };

test('language curves match the caption buckets and retain all source shares in their titles', () => {
  const small = [{ name: 'Go', percentage: 99.9 }, { name: 'Shell', percentage: .1 }];
  for (const languages of [...profile.projects.map(p => p.languages), small]) {
    const labels = languageSummary(languages);
    const tenths = [...labels.matchAll(/([\d.]+)%/g)].reduce((n, m) => n + Number(m[1]) * 10, 0);
    assert.equal(tenths, 1000);
    const graph = sparkline(languages, 94, THEMES.dark);
    assert.doesNotMatch(graph, /<circle/);
    const strokes = [...graph.matchAll(/<path d="([^"]+)" fill="none" stroke=/g)];
    assert.equal(strokes.length, 1);
    const shares = [...labels.matchAll(/([\d.]+)%/g)].map(m => Number(m[1])).sort((a, b) => a - b);
    assert.equal(strokes[0][1], curve(shares, 94, 31, 100).d);
    for (const lang of languages) assert.ok(graph.includes(lang.name + ' ' + lang.percentage.toFixed(1) + '%'));
  }
  assert.equal(languageSummary(small), 'Go 99.9% · Shell 0.1%');
  assert.match(sparkline([{ name: 'Go', percentage: 100 }], 94, THEMES.dark), /<circle cx="47" cy="0"/);
});

test('Go may be configured in any private mix and is never inferred from the stack', () => {
  const p = structuredClone(profile);
  const languages = [
    { name: 'Python', percentage: 55.5 }, { name: 'TypeScript', percentage: 31.5 },
    { name: 'Go', percentage: 12.8 }, { name: 'Shell', percentage: .1 }, { name: 'CSS', percentage: .1 },
  ];
  p.projects[0].languages = languages;
  for (const compact of [true, false]) {
    const svg = renderProfileSvg({ ...profileSchema.parse(p), github }, { compact });
    assert.ok(svg.includes('aria-label="' + languageSummary(languages) + '"'));
    for (const label of ['Go 12.8%', 'Other 0.2%', 'TypeScript 31.5%', 'Python 55.5%']) {
      assert.ok(svg.includes(label));
    }
  }
  const oneLanguage = [{ name: 'Python', percentage: 100 }];
  p.projects.forEach(project => { project.languages = oneLanguage; });
  assert.doesNotMatch(renderProfileSvg({ ...p, github }), /Go [0-9.]+%|Other /);
});

test('radar clamps evidence coverage and rejects invalid math or malformed axes', () => {
  assert.equal(scoreCoverage(-1, 5), 0);
  assert.equal(scoreCoverage(7, 5), 100);
  assert.equal(scoreCoverage(3, 5), 60);
  for (const args of [[NaN, 5], [1, 0], [1, Infinity]]) assert.throws(() => scoreCoverage(...args), /Invalid radar/);
  const axes = deriveRadar(card);
  for (const score of [NaN, Infinity, -5, 102]) {
    assert.throws(() => radar([{ ...axes[0], score }, ...axes.slice(1)], 544, THEMES.dark), /Invalid radar/);
  }
  assert.throws(() => radar(axes.slice(1), 544, THEMES.dark), /Invalid radar/);
});

test('each evidence group counts only once and the profile repository cannot inflate coverage', () => {
  const projects = [{ name: 'Test', evidence: ['multi-agent', 'agent-handoff'] }];
  const product = { name: 'App', languages: ['TypeScript', 'Dockerfile'], topics: ['multi-agent', 'llm', 'llms'], workflows: 1 };
  const repositories = [product, { ...product, name: 'App2' }, { ...product, name: 'fixture', topics: ['ocr', 'twilio', 'fastapi'] }];
  const axes = deriveRadar({ projects, github: { login: 'Fixture', repositories } });
  assert.deepEqual(axes.map(a => a.score), [40, 0, 0, 20, 60]);
  assert.deepEqual(axes[0].matches[1], { key: 'multi-agent', GITHUB_API: ['App', 'App2'], CONFIGURED: ['Test'] });
  const blank = deriveRadar({ projects: [], github: { login: 'Fixture', repositories: [] } });
  assert.ok(blank.every(a => a.score === 0));
  assert.doesNotMatch(radar(blank, 544, THEMES.dark), /NaN|Infinity/);
});

test('five computed radii have accessible source details in SVG', () => {
  const axes = deriveRadar(card);
  const markup = radar(axes, 340, THEMES.dark);
  const polygons = Array.from(markup.matchAll(/<polygon points="([^"]+)"/g),
    m => m[1].split(' ').map(pair => pair.split(',').map(Number)));
  assert.equal(polygons.length, 6);
  for (const points of polygons) assert.equal(points.length, 5);
  polygons.at(-1).forEach(([x, y], i) => {
    const ratio = Math.hypot(x - 170, y - 116) / 72;
    assert.ok(Math.abs(ratio - axes[i].score / 100) < .00001);
  });
  assert.equal((markup.match(/<title>/g) ?? []).length, 5);
  assert.equal((markup.match(/data-score="/g) ?? []).length, 5);
  assert.ok(markup.includes('GITHUB_API CONFIGURED'));
});

test('telemetry computes the total, recent delta and dates from a single series', () => {
  const weekly = [9, 9, 9, 9, 1, 1, 1, 1, 0, 1, 1, 0];
  assert.deepEqual(summarize(weekly), { total: 42, delta: -2 });
  const headline = { source: 'CONFIGURED', metric: 'Test events', weekly, through: '2024-02-29', provenance: 'Fixture log' };
  const data = { ...profileSchema.parse({ ...profile, headline }), github };
  const series = headlineSeries(data);
  assert.deepEqual([series.from, series.through], ['2023-12-08', '2024-02-29']);
  for (const compact of [false, true]) {
    const svg = renderProfileSvg(data, { compact });
    for (const label of ['42', '−2', 'Test events · Curated · 12 weeks', 'Fixture log']) {
      assert.ok(svg.includes('aria-label="' + label + '"'));
    }
    assert.equal(svg.match(/ this week · /g).length, 12);
    assert.match(svg, /08 Dec 2023 – 14 Dec 2023 UTC · 9 this week · 9 cumulative/);
    assert.match(svg, /23 Feb 2024 – 29 Feb 2024 UTC · 0 this week · 42 cumulative/);
  }
  const commits = headlineSeries({ github, headline: { source: 'GITHUB_API', metric: 'commits' } });
  assert.deepEqual(commits.values, github.weeks.map(w => w.commits));
  assert.deepEqual(headlineSeries({ github, headline: { source: 'GITHUB_API', metric: 'runs' } }).values,
    github.profileWeeks ?? github.weeks.map(w => w.runs));
});

test('long provenance fits with large totals and deltas in both layouts', () => {
  for (const n of [284500, Number.MAX_SAFE_INTEGER]) {
    const headline = {
      source: 'CONFIGURED', metric: 'Test events', through: '2024-02-29',
      provenance: 'Fixture event log for the combined test workflow executions',
      weekly: [...Array(11).fill(0), n],
    };
    const fixture = { ...profileSchema.parse({ ...profile, headline }), github };
    for (const compact of [false, true]) {
      const svg = renderProfileSvg(fixture, { compact });
      assert.ok(svg.includes('data-octicon="pulse"'));
      assert.ok(svg.includes('aria-label="' + headline.provenance + '"'));
      assert.ok(svg.includes('aria-label="+' + n.toLocaleString('en-US') + '"'));
    }
  }
});

test('workflow inventory has a snapshot date distinct from the complete event window', () => {
  const rows = publicActivity({ ...github, generatedAt: '2024-03-01T00:00:00Z' });
  assert.deepEqual(rows.map(row => row[1]), ['Commits', 'PRs', 'Active workflows', 'Runs passed']);
  for (const [shape, , , scope] of rows) {
    assert.ok(scope.includes(shape === 'workflow' ? 'at refresh · 01 Mar 2024 UTC' : '08 Dec 2023 – 29 Feb 2024 UTC'), scope);
  }
});

test('cumulative cubic control points stay between observations including plateaus', () => {
  const { d, points } = curve([0, 0, 1, 8, 8, 8, 20], 600, 100, 20);
  assert.deepEqual(points.map(p => p[1]), [100, 100, 95, 60, 60, 60, 0]);
  d.split('C').slice(1).forEach((c, i) => {
    const [x1, y1, x2, y2, x, y] = c.split(' ').map(Number);
    const [startX, startY] = points[i];
    assert.ok(startX < x1 && x1 < x2 && x2 < x);
    assert.ok(startY >= y1 && y1 >= y2 && y2 >= y);
  });
});

test('unavailable, empty and low public activity remain distinct', () => {
  const data = structuredClone(card);
  delete data.github.profileWeeks;
  data.headline = { source: 'GITHUB_API', metric: 'runs' };
  data.github.weeks = data.github.weeks.map(({ start }) => ({
    start, commits: 0, pullRequests: 0, reviews: null, activeDays: null, releases: 0, runs: null,
  }));
  data.github.health = null;
  data.github.repositories = [{ name: 'app', languages: [], topics: [], workflows: null }];
  assert.deepEqual(publicActivity(data.github).map(row => row[2]), [0, 0, null, null]);
  const missing = renderProfileSvg(data);
  assert.match(missing, /<desc [^>]+>[^<]*Total N\/A\.[^<]*Active workflows N\/A, Runs passed N\/A/);
  assert.equal(missing.match(/data-octicon="question"/g)?.length, 2);
  assert.ok(missing.includes('data-octicon="triangle-circle"'));
  assert.match(missing, /Workflow run history unavailable/);
  assert.doesNotMatch(missing, /data-chart="cumulative"|NaN|undefined|Infinity/);
  data.github.weeks.forEach(w => { w.runs = 0; });
  data.github.health = { completed: 0, passed: 0, profileRuns: 0 };
  data.github.repositories = [{ name: github.login, languages: [], topics: [], workflows: 0 }];
  const empty = renderProfileSvg(data);
  assert.deepEqual(publicActivity(data.github).map(row => row[2]), [0, 0, 0, '–']);
  assert.match(empty, /No change/);
  assert.ok(empty.includes('data-octicon="dash"'));
  assert.doesNotMatch(empty, /aria-label="0\/0"|NaN|undefined|Infinity/);
  assert.match(empty, /Profile repository only/);
  assert.deepEqual(curve([0, 0, 0], 100, 80, 0).points, [[0, 80], [50, 80], [100, 80]]);
  data.github.weeks.at(-1).runs = 1;
  data.github.health.completed = 1;
  assert.ok(renderProfileSvg(data).includes('data-octicon="x-circle"'));
  data.github.health.passed = 1;
  assert.ok(renderProfileSvg(data).includes('data-octicon="check-circle"'));
  assert.match(headlineSeries(data).detail, /history unavailable/);
  assert.ok(headlineSeries(data).values.every(v => v === null));
  data.github.health.profileRuns = 1;
  assert.match(renderProfileSvg(data), /aria-label="\+1"/);
  assert.match(headlineSeries(data).detail, /Profile repository only/);
});

test('large counts fit both layouts without mutating inputs', () => {
  const data = structuredClone(card);
  delete data.github.profileWeeks;
  data.github.weeks = data.github.weeks.map((w, i) => ({ ...w, commits: i === 11 ? 1000 : 0, runs: 200 }));
  data.github.repositories = [{ name: 'W'.repeat(100), topics: [], languages: [], workflows: 123 }];
  data.github.health = { completed: 2400, passed: 2399, profileRuns: 0 };
  const before = structuredClone(data);
  for (const compact of [false, true]) {
    const svg = renderProfileSvg(data, { compact });
    assert.ok(svg.includes('aria-label="1000"'));
    assert.ok(svg.includes('aria-label="2399/2400"'));
  }
  assert.deepEqual(data, before);
});
