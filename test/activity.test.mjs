import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { collectActivity } from '../scripts/lib/activity.mjs';
import { writeProfileAssets } from '../scripts/lib/assets.mjs';
import { textBounds } from '../scripts/lib/bounds.mjs';
import { headlineSeries } from '../scripts/lib/charts.mjs';
import { activitySchema, readCard, snapshotSchema, windowDates } from '../scripts/lib/config.mjs';
import { GitHubUnavailable, refreshSnapshot } from '../scripts/lib/github.mjs';
import { publicActivity, renderProfileSvg } from '../scripts/lib/profile-svg.mjs';

const card = await readCard();
const { github, username } = card;
delete github.activity;
delete github.stale;
const at = github.generatedAt;
const { start, cutoff, from, through } = windowDates(at);
const startedAt = new Date(start).toISOString();
const endedAt = new Date(cutoff - 1000).toISOString();
const marker = 'canary-confidential';
const token = 'fixture-' + marker;
const owner = { id: 1, login: username, type: 'User' };
const repo = { id: 8246739251, owner, name: marker, private: true, visibility: 'private' };
const base = '/repos/' + username + '/';
const workflows = base + marker + '/actions/workflows';
const runs = base + marker + '/actions/runs';
const totals = { coverage: 'public_private', commits: 17, pullRequests: 3, workflows: 2, completed: 6, passed: 2 };
const run = (id, conclusion, options) => ({
  id, conclusion, created_at: startedAt, status: 'completed', run_attempt: 1, actor: { login: marker },
  display_title: marker, head_branch: marker, head_sha: marker, ...options,
});

function fixture() {
  const contributions = {
    startedAt, endedAt, totalCommitContributions: 17, totalPullRequestContributions: 3,
    restrictedContributionsCount: 0, totalPullRequestReviewContributions: 19,
    commitContributionsByRepository: [{ repository: { isPrivate: true } }],
    pullRequestContributionsByRepository: [],
  };
  const viewer = { login: username, contributionsCollection: contributions };
  const routes = {
    '/user': { ...owner, owned_private_repos: 1, public_repos: 1, email: marker + '@example.invalid' },
    '/graphql': { data: { viewer } },
    '/user/repos': [
      { ...repo, name: username, id: 2, visibility: 'public', private: false }, repo, repo,
      { ...repo, id: 4, owner: { id: 99, type: 'Organization' }, name: 'org' },
      { ...repo, id: 5, owner: { ...owner, id: 98, login: 'other' }, name: 'collaborator' },
    ],
    [base + username + '/actions/workflows']: { total_count: 1, workflows: [{ id: 1, state: 'active' }] },
    [base + username + '/actions/runs']: { total_count: 1, workflow_runs: [run(1, 'success')] },
    [workflows]: { total_count: 2, workflows: [
      { id: 2, name: marker, path: marker, state: 'active' }, { id: 3, state: 'disabled_manually' },
    ] },
    [runs]: { total_count: 9, workflow_runs: [
      run(2, 'success', { run_attempt: 2, created_at: endedAt }), run(2, 'failure'),
      run(3, 'failure'), run(4, 'cancelled'), run(5, 'neutral'), run(6, 'skipped'),
      run(7, null, { status: 'in_progress' }), run(8, null, { status: 'pending' }),
      run(9, 'success', { created_at: new Date(cutoff).toISOString() }),
      run(10, 'success', { created_at: new Date(start - 1000).toISOString() }),
    ] },
  };
  const requests = [];
  const request = async (url, options) => {
    const { pathname, searchParams, origin } = new URL(url);
    requests.push(pathname);
    assert.equal(origin, 'https://api.github.com');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, 'Bearer ' + token);
    if (pathname === '/graphql') {
      assert.equal(options.method, 'POST');
      const { query, variables } = JSON.parse(options.body);
      assert.deepEqual(variables, { from: startedAt, to: endedAt });
      assert.match(query, /viewer\s*\{/);
      assert.doesNotMatch(query, /\b(name|email|url|author|title|message|oid)\b/);
    } else {
      assert.equal(options.method, 'GET');
      if (pathname === '/user/repos') assert.equal(searchParams.get('affiliation'), 'owner');
      if (pathname.endsWith('/runs')) assert.equal(searchParams.get('created'), from + '..' + through);
    }
    const value = routes[pathname];
    if (value instanceof Error) throw value;
    if (typeof value === 'function') return value(searchParams);
    return value instanceof Response ? value : Response.json(value);
  };
  return { routes, contributions, viewer, requests, collect: () => collectActivity(username, at, token, request) };
}

test('viewer totals are used once, separate from owned automation and the public profile series', async () => {
  const { collect, requests } = fixture();
  const updated = await refreshSnapshot(username, github, async () => github, collect);
  assert.deepEqual(updated, { ...github, activity: totals });
  assert.deepEqual(publicActivity(updated).map(row => row[2]), [17, 3, 2, '2/6']);
  assert.deepEqual(headlineSeries({ ...card, github: updated }), headlineSeries(card));
  assert.deepEqual(requests, ['/user', '/graphql', '/user/repos', base + username + '/actions/workflows',
    base + username + '/actions/runs', workflows, runs]);
});

test('restricted contributions, selected grants and unproven visibility only support limited coverage', async () => {
  for (const change of [
    f => { f.contributions.restrictedContributionsCount = 33; },
    f => { f.contributions.commitContributionsByRepository = []; },
    f => { delete f.routes['/user'].owned_private_repos; },
    f => { f.routes['/user'].public_repos++; },
    f => {
      f.routes['/user/repos'].push({ ...repo, id: 6, name: 'denied' });
      f.routes[base + 'denied/actions/workflows'] = { total_count: 1, workflows: [{ id: 20, state: 'active' }] };
      f.routes[base + 'denied/actions/runs'] = new Response(null, { status: 404 });
    },
  ]) {
    const f = fixture();
    change(f);
    assert.deepEqual(await f.collect(), { ...totals, coverage: 'accessible' });
  }
});

test('only complete pagination succeeds, with one bounded retry for transient service errors', async () => {
  const f = fixture();
  let calls = 0;
  const rows = Array.from({ length: 101 }, (_, i) => run(i + 2, 'success'));
  f.routes[runs] = params => {
    if (!calls++) return new Response(null, { status: 503 });
    return Response.json({ total_count: 101, workflow_runs: params.get('page') === '1' ? rows.slice(0, 100) : rows.slice(99) });
  };
  assert.deepEqual(await f.collect(), { ...totals, completed: 102, passed: 102 });
  assert.equal(calls, 3);
});

test('mismatched identity, invalid windows, missing fields, partial errors and exhausted grants fail closed', async () => {
  const failed = error => error instanceof GitHubUnavailable && error.message === 'Account activity unavailable' && !error.cause;
  await assert.rejects(collectActivity(username, at, '', () => assert.fail()), failed);
  for (const change of [
    f => { f.routes['/user'].login = 'someone'; },
    f => { f.viewer.login = 'bot'; },
    f => { f.contributions.endedAt = startedAt; },
    f => { f.contributions.startedAt = endedAt; },
    f => { f.contributions.totalCommitContributions = null; },
    f => { delete f.contributions.totalPullRequestContributions; },
    f => { f.routes['/graphql'].errors = [{ message: marker }]; },
    f => { f.routes['/user'] = new Response(marker, { status: 401 }); },
    f => { f.routes['/user/repos'] = []; },
    f => { f.routes[runs].total_count++; },
    f => { f.routes[workflows].total_count = 1001; },
    f => { delete f.routes[workflows].workflows[0].state; },
    f => { delete f.routes[runs].workflow_runs[2].conclusion; },
    f => { delete f.routes[runs].workflow_runs[2].run_attempt; },
    f => { f.routes[runs] = new Error(marker); },
    f => { f.routes[runs] = new Response(marker, { status: 404 }); },
    f => { f.routes[runs] = new Response(marker, { status: 429 }); },
    f => { f.routes[runs] = new Response(marker, { status: 403, headers: { 'retry-after': '60' } }); },
    f => { f.routes[runs] = new Response(marker, { status: 403, headers: { 'x-ratelimit-remaining': '0' } }); },
    f => { f.routes[base + username + '/actions/runs'] = Response.json({ message: 'secondary rate limit' }, { status: 403 }); },
    f => { f.routes['/user'] = Response.json(f.routes['/user'], { headers: { 'x-github-sso': marker } }); },
  ]) {
    const f = fixture();
    change(f);
    await assert.rejects(f.collect(), failed);
  }
});

test('missing credentials, lost coverage and invalid refreshes retain the last verified scope and date', async t => {
  const logs = t.mock.method(console, 'warn', () => {});
  const latest = async () => github;
  const broken = async () => { throw new Error(marker); };
  assert.deepEqual(await refreshSnapshot(username, null, latest), github);
  assert.deepEqual(await refreshSnapshot(username, null, latest, broken), github);
  assert.deepEqual(await refreshSnapshot(username, github, latest, broken), { ...github, stale: true });
  const previous = { ...github, generatedAt: at.slice(0, 10) + 'T00:00:00.000Z', activity: totals };
  for (const refresh of [undefined, broken, async () => ({ ...totals, coverage: 'accessible' }),
    async () => ({ ...totals, name: marker })]) {
    const stale = await refreshSnapshot(username, previous, latest, refresh);
    assert.deepEqual(stale, { ...previous, stale: true });
    assert.match(renderProfileSvg({ ...card, github: stale }), /aria-label="Stale · /);
  }
  const recovered = await refreshSnapshot(username, { ...previous, stale: true }, latest, fixture().collect);
  assert.deepEqual(recovered, { ...github, activity: totals });
  assert.ok(logs.mock.calls.length);
  assert.ok(!JSON.stringify(logs.mock.calls.map(call => call.arguments)).includes(marker));
});

test('aggregate schema rejects metadata, missing counts and impossible results', () => {
  for (const extra of [{ url: marker }, { repositories: [] }, { privateCount: 1 }, { coverage: marker },
    { commits: -1 }, { workflows: null }, { pullRequests: 1.5 }, { completed: 1 }, { passed: Number.MAX_VALUE }]) {
    const activity = { ...totals, ...extra };
    assert.equal(activitySchema.safeParse(activity).success, false);
    assert.equal(snapshotSchema.safeParse({ ...github, activity }).success, false);
  }
});

test('no private identifiers or raw fields survive serialization or any SVG or PNG export', async t => {
  const updated = await refreshSnapshot(username, github, async () => github, fixture().collect);
  const dir = await mkdtemp(join(tmpdir(), 'profile-exports-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeProfileAssets({ ...card, github: updated }, pathToFileURL(dir + '/'));
  const names = await readdir(dir);
  assert.equal(names.length, 8);
  const outputs = [Buffer.from(JSON.stringify(updated)), ...await Promise.all(names.map(name => readFile(join(dir, name))))];
  for (const file of outputs) {
    for (const forbidden of [marker, String(repo.id), 'owned_private_repos', 'head_sha', 'restrictedContributionsCount']) {
      assert.ok(!file.includes(forbidden) && !file.includes(Buffer.from(forbidden).toString('base64')));
    }
  }
});

test('both scopes keep exact tabular values inside each panel at all supported digit lengths', () => {
  for (const compact of [false, true]) {
    for (const [coverage, label] of [['accessible', 'Accessible repositories'], ['public_private', 'Public + private']]) {
      for (const n of [0, 1, 42, 123, 3456, 12345, 9999999, 2147483647, Number.MAX_SAFE_INTEGER]) {
        const activity = { coverage, commits: n, pullRequests: n, workflows: n, passed: n, completed: n };
        const svg = renderProfileSvg({ ...card, github: { ...github, activity } }, { compact });
        const rows = textBounds(svg);
        const index = rows.findIndex(r => r.label === 'Engineering activity');
        assert.equal(rows[index + 1].label, label + ' · 12 weeks');
        assert.equal(rows[index + 4].label, 'Pull requests');
        const values = [3, 5, 7, 9].map(i => rows[index + i]);
        assert.deepEqual(values.map(r => r.label), [String(n), String(n), String(n), n ? n + '/' + n : '–']);
        for (const value of values) {
          assert.ok(value.left > (compact ? 28 : 810));
          assert.ok(Math.abs(value.right - (compact ? 543 : 1121)) < 5);
          assert.ok(value.bottom < (compact ? 2153 : 1214));
        }
      }
    }
  }
});
