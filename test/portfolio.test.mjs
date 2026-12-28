import assert from 'node:assert/strict';
import test from 'node:test';

import { curve, headlineSeries, languageBar, languageSummary, radar, summarize } from '../scripts/lib/charts.mjs';
import { textBounds } from '../scripts/lib/bounds.mjs';
import { readCard, profileSchema } from '../scripts/lib/config.mjs';
import { publicActivity, renderProfileSvg } from '../scripts/lib/profile-svg.mjs';
import { THEMES } from '../scripts/lib/theme.mjs';
import { deriveRadar, scoreCoverage } from '../scripts/lib/radar.mjs';

const { github, ...profile } = await readCard();
// These cases exercise the public-only fallback independent of the saved scope.
delete github.activity;
delete github.stale;
const card = { ...profile, github };

test('language bars match every caption bucket and retain all source shares in their titles', () => {
  const small = [{ name: 'Go', percentage: 99.9 }, { name: 'Shell', percentage: .1 }];
  const cases = [...profile.projects.map(p => p.languages), small, [{ name: 'Go', percentage: 100 }]];
  assert.equal(languageSummary(small), 'Go 99.9% · Shell 0.1%');
  for (const theme of Object.values(THEMES)) {
    const colors = new Map();
    for (const [i, languages] of cases.entries()) {
      const labels = languageSummary(languages);
      const shares = [...labels.matchAll(/(\w+) ([\d.]+)%/g)];
      const graph = languageBar(languages, 94, theme, i);
      assert.doesNotMatch(graph, /<circle|<path|gradient|NaN|Infinity|undefined/i);
      assert.ok(graph.includes('<title>Language composition · ' + labels));
      for (const lang of languages) assert.ok(graph.includes(lang.name + ' ' + lang.percentage.toFixed(1) + '%'));
      assert.ok(graph.includes(`<clipPath id="language-bar-${i}"><rect x="0" y="12" width="94" height="7" rx="1.5"`));
      const body = graph.split(`<g clip-path="url(#language-bar-${i})">`)[1];
      const segments = [...body.matchAll(/<rect x="([\d.]+)" y="12" width="([\d.]+)" height="7" rx="0" fill="(#[\dA-F]+)"/g)];
      assert.equal(segments.length, shares.length);
      let tenths = 0;
      for (const [j, [, name, percentage]] of shares.entries()) {
        const [, x, width, fill] = segments[j];
        const share = Number(percentage) * 10;
        assert.equal(Number(x), 94 * tenths / 1000);
        assert.equal(Number(width), 94 * share / 1000);
        assert.ok(Number(width) > 0);
        if (colors.has(name)) assert.equal(fill, colors.get(name));
        colors.set(name, fill);
        tenths += share;
      }
      assert.equal(tenths, 1000);
      assert.equal(new Set(segments.map(m => m[3])).size, segments.length);
    }
    assert.equal(colors.get('Python'), theme.blue);
  }
});

test('invalid widths and missing or invalid language shares cannot produce a bar', () => {
  for (const width of [0, -1, NaN, Infinity]) {
    assert.throws(() => languageBar(profile.projects[0].languages, width, THEMES.light, 0), /width/);
  }
  for (const languages of [[], [{ name: 'Python' }], [{ name: 'Python', percentage: 99.9 }],
    [{ name: 'Python', percentage: 101 }, { name: 'Go', percentage: -1 }]]) {
    const p = structuredClone(profile);
    p.projects[0].languages = languages;
    assert.throws(() => profileSchema.parse(p));
    assert.throws(() => languageBar(languages, 94, THEMES.dark, 0));
  }
});

test('three composition bars stay inside their original slots and clear all text and public activity', () => {
  for (const compact of [false, true]) {
    const svg = renderProfileSvg(card, { compact });
    const bounds = textBounds(svg);
    const seen = [...svg.matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)">\s*<g data-chart="language-mix">/g)];
    assert.equal(seen.length, 3);
    for (const [i, [, x, y]] of seen.entries()) {
      assert.deepEqual([Number(x), Number(y)], compact ? [435, 53] : [449, 32]);
      const left = (compact ? 28 : 50) + Number(x);
      const top = (compact ? 716 + i * 132 : 755 + i * 115) + Number(y) + 12;
      for (const b of bounds) {
        assert.ok(b.right < left || b.left > left + 94 || b.bottom < top || b.top > top + 7, b.label);
      }
    }
    const labels = bounds.map(b => b.label);
    const start = labels.indexOf('Public activity');
    assert.ok(start > 0);
    assert.deepEqual([0, 1, 2, 4, 6, 8].map(i => labels[start + i]),
      ['Public activity', 'Past 12 weeks', 'Commits', 'PRs', 'Active workflows', 'Runs passed']);
    assert.deepEqual([3, 5, 7, 9].map(i => labels[start + i]), publicActivity(github).map(r => String(r[2] ?? 'N/A')));
  }
});

test('side labels clear both outer radar vertices and the panel edges', () => {
  for (const compact of [false, true]) {
    const width = compact ? 544 : 340;
    const svg = radar(deriveRadar(card), width, THEMES.dark, compact);
    const labels = textBounds(svg);
    const ring = [...svg.matchAll(/<polygon points="([^"]+)"/g)][4][1].split(' ').map(p => Number(p.split(',')[0]));
    const left = labels.filter(b => ['Full-Stack', '&amp; Cloud'].includes(b.label));
    const right = labels.filter(b => ['ML &amp;', 'Vision'].includes(b.label));
    assert.equal(left.length, 2);
    assert.equal(right.length, 2);
    const gap = compact ? 14 : 10;
    assert.ok(left.every(b => b.right <= ring[4] - gap && b.left > (compact ? 49 : 14)));
    assert.ok(right.every(b => b.left >= ring[1] + gap && b.right < width - (compact ? 90 : 45)));
  }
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
