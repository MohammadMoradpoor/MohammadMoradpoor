import assert from 'node:assert/strict';
import test from 'node:test';
import { headlineSeries } from '../scripts/lib/charts.mjs';
import { snapshotSchema } from '../scripts/lib/config.mjs';
import { GitHubUnavailable, collectGitHub } from '../scripts/lib/github.mjs';

const now = new Date('2026-03-04T03:00:00Z');
const login = 'fixture';
const event = '2025-12-31T19:30:00-05:00';
const repo = (name, overrides = {}) => ({
  name, full_name: login + '/' + name, visibility: 'public', private: false, fork: false, archived: false,
  owner: { login }, topics: [], ...overrides,
});
const commit = (name, overrides = {}) => ({
  sha: name, author: { login }, repository: repo(name), commit: { author: { date: event }, message: 'Secret' },
  ...overrides,
});
const pr = (name, overrides = {}) => ({
  id: name, number: 1, user: { login }, pull_request: {}, created_at: event, title: 'Secret',
  repository_url: 'https://api.github.com/repos/' + login + '/' + name,
  ...overrides,
});
const result = items => ({ total_count: items.length, incomplete_results: false, items });

function fixture({ repos = [], commits = [], prs = [], external, search, languages = {}, reviewed = [], extras = {} } = {}) {
  return async path => {
    const url = new URL(path, 'https://api.github.com');
    if (path === '/users/fixture') return { login };
    if (url.pathname === '/users/fixture/repos') {
      const start = (Number(url.searchParams.get('page')) - 1) * 100;
      return repos.slice(start, start + 100);
    }
    if (Object.hasOwn(extras, url.pathname)) {
      const value = extras[url.pathname];
      if (value instanceof Error) throw value;
      return value;
    }
    if (path.endsWith('/languages')) return languages[path.split('/')[3]] ?? {};
    if (url.pathname.endsWith('/workflows')) return { workflows: [], total_count: 0 };
    if (url.pathname.endsWith('/runs')) return { workflow_runs: [], total_count: 0 };
    if (url.pathname.endsWith('/releases')) return [];
    if (path.startsWith('/repos/')) return external;
    if (path.startsWith('/search/')) {
      const q = url.searchParams.get('q');
      assert.match(q, /is:public/);
      if (q.includes('reviewed-by:fixture')) {
        assert.match(q, /updated:>=2025-12-10/);
        return result(reviewed);
      }
      assert.match(q, /author:fixture/);
      assert.match(q, /2025-12-10\.\.2026-03-03/);
      if (url.pathname === '/search/issues') assert.match(q, /is:pr is:public/);
      if (search) return search(url);
      return result(url.pathname === '/search/commits' ? commits : prs);
    }
    assert.fail('Unexpected API endpoint');
  };
}

test('public UTC event weeks exclude restricted repositories and foreign authors', async () => {
  const repos = [repo('app'), repo('private', { private: true, visibility: 'private' }),
    repo('internal', { visibility: 'internal' }), repo('unknown', { visibility: undefined })];
  const commits = [...repos.map(r => commit(r.name)),
    commit('more', { author: { login: 'bot' } }), commit('detached', { author: null })];
  const prs = [...repos.map(r => pr(r.name)), pr('external'), pr('issue', { pull_request: undefined }),
    pr('foreign', { user: { login: 'bot' } })];
  const snapshot = await collectGitHub(login, now, fixture({ repos, commits, prs, external: repo('external') }));
  assert.deepEqual(snapshot.weeks[3], {
    start: '2025-12-31', commits: 1, pullRequests: 2, reviews: 0, activeDays: 1, runs: 0, releases: 0,
  });
  assert.equal(snapshot.weeks.filter(m => m.commits || m.pullRequests).length, 1);
  assert.equal(snapshot.repositories.length, 1);
  assert.doesNotMatch(JSON.stringify(snapshot), /Secret|private|internal|external|unknown/);
});

test('only confirmed public external repositories can contribute', async () => {
  for (const visibility of ['internal', 'private', undefined]) {
    const snapshot = await collectGitHub(login, now, fixture({
      commits: [commit('elsewhere')], prs: [pr('elsewhere')], external: repo('elsewhere', { visibility }),
    }));
    assert.ok(snapshot.weeks.every(m => !m.commits && !m.pullRequests));
  }
});

test('non-fork repository pages retain sorted positive languages and topics', async () => {
  const repos = Array.from({ length: 100 }, (_, i) => repo('sample-' + i, { fork: i !== 0 }));
  repos.push(repo('next', { topics: ['vision', 'api'] }), repo('old', { archived: true }), repo('other', { owner: { login: 'unrelated' } }));
  const languages = { 'sample-0': { Go: 1, HTML: 2 }, next: { Python: 3, Go: 1, PHP: 0 }, old: { Rust: 1 } };
  const snapshot = await collectGitHub(login, now, fixture({ repos, languages }));
  assert.equal(snapshot.repositories.length, 2);
  assert.deepEqual(snapshot.repositories[0], { name: 'next', languages: ['Go', 'Python'], topics: ['api', 'vision'], workflows: 0 });
});

test('missing inventory fields cannot turn an owned repository into zero activity', async () => {
  for (const key of ['owner', 'fork', 'archived']) {
    const api = fixture({ repos: [repo('app', { [key]: undefined })] });
    await assert.rejects(collectGitHub(login, now, api), GitHubUnavailable);
  }
});

test('the latest attempt of each run determines its outcome, regardless of response order', async () => {
  const run = { id: 10, created_at: event, status: 'completed', run_attempt: 1, conclusion: 'failure' };
  const retry = { ...run, run_attempt: 2, conclusion: 'success' };
  for (const rows of [[run, retry], [retry, run]]) {
    const api = fixture({ repos: [repo(login)], extras: {
      '/repos/fixture/fixture/actions/runs': { total_count: 1, workflow_runs: rows },
    } });
    const snapshot = await collectGitHub(login, now, api);
    assert.equal(snapshot.weeks.reduce((n, week) => n + week.runs, 0), 1);
    assert.deepEqual(snapshot.health, { profileRuns: 1, completed: 1, passed: 1 });
  }
});

test('other public Actions affect the panel but never expand the profile chart', async () => {
  const run = { id: 10, created_at: event, status: 'completed', run_attempt: 1, conclusion: 'success' };
  for (const profileRuns of [0, 1]) {
    const api = fixture({ repos: [repo(login), repo('app')], extras: {
      '/repos/fixture/fixture/actions/runs': { total_count: profileRuns, workflow_runs: profileRuns ? [run] : [] },
      '/repos/fixture/app/actions/runs': { total_count: 1, workflow_runs: [{ ...run, id: 11 }] },
    } });
    const github = await collectGitHub(login, now, api);
    assert.equal(github.health.passed, 1 + profileRuns);
    assert.equal(github.weeks[3].runs, 1 + profileRuns);
    const chart = headlineSeries({ github, headline: { source: 'GITHUB_API', metric: 'runs' } });
    assert.equal(chart.detail, 'Public workflow runs · Profile repository only');
    assert.equal(chart.values[3], profileRuns);
    assert.throws(() => snapshotSchema.parse({ ...github, profileWeeks: github.weeks.map(w => w.runs) }));
    assert.throws(() => snapshotSchema.parse({ ...github, profileWeeks: [profileRuns] }));
  }
});

test('PR reviews use submissions, releases use published dates, automation never adds active days', async () => {
  const submitted = { id: 1, user: { login }, state: 'APPROVED', submitted_at: event };
  const run = { id: 1, created_at: '2026-01-03T00:00:00Z', status: 'completed', conclusion: 'success' };
  const api = fixture({ repos: [repo('app'), repo(login)], reviewed: [pr('app')], extras: {
    '/repos/fixture/app/pulls/1/reviews': [
      submitted, submitted, { ...submitted, id: 2, state: 'PENDING' }, { ...submitted, id: 3, user: { login: 'peer' } },
      { ...submitted, id: 4, submitted_at: '2025-06-01T00:00:00Z' },
    ],
    '/repos/fixture/app/releases': [{ id: 1, draft: false, published_at: event }, { id: 2, draft: true }],
    '/repos/fixture/fixture/actions/runs': { total_count: 3, workflow_runs: [
      run, { ...run, id: 2, conclusion: 'failure' }, { ...run, id: 3, status: 'queued', conclusion: null },
    ] },
    '/repos/fixture/app/actions/workflows': { total_count: 2, workflows: [{ id: 1, state: 'active' }, { id: 2, state: 'disabled_manually' }] },
  } });
  const s = await collectGitHub(login, now, api);
  assert.equal(s.repositories[0].workflows, 1);
  assert.deepEqual(s.weeks[3], { start: '2025-12-31', commits: 0, pullRequests: 0, reviews: 1, releases: 1, activeDays: 1, runs: 3 });
  assert.deepEqual(s.health, { completed: 2, passed: 1, profileRuns: 3 });
});

test('a denied repository invalidates the optional series across all repositories', async () => {
  const denied = new GitHubUnavailable('Access denied', true);
  const s = await collectGitHub(login, now, fixture({ repos: [repo('a'), repo('b')], reviewed: [pr('b')], extras: {
    '/repos/fixture/b/pulls/1/reviews': denied,
    '/repos/fixture/b/actions/workflows': denied,
    '/repos/fixture/a/actions/runs': { total_count: 1, workflow_runs: [{ id: 3, created_at: event, status: 'queued' }] },
    '/repos/fixture/b/actions/runs': denied,
    '/repos/fixture/b/releases': denied,
  } }));
  assert.ok(s.weeks.every(w => w.activeDays === null && w.reviews === null && w.runs === null && w.releases === null));
  assert.equal(s.health, null);
  assert.equal(s.repositories[1].workflows, null);
});

test('incomplete Actions records cannot turn into zero workflows or false failures', async () => {
  for (const [path, rows, field] of [
    ['workflows', { workflows: [{ id: 1, state: null }] }, 'state'],
    ['runs', { workflow_runs: [{ id: 1, created_at: event }] }, 'status'],
    ['runs', { workflow_runs: [{ id: 1, created_at: event, status: 'completed', conclusion: '' }] }, 'conclusion'],
  ]) {
    const api = fixture({ repos: [repo('app')], extras: {
      ['/repos/fixture/app/actions/' + path]: { total_count: 1, ...rows },
    } });
    await assert.rejects(collectGitHub(login, now, api),
      error => error instanceof GitHubUnavailable && !error.optional && error.message.includes(field));
  }
});

test('search pagination counts each SHA once and validates completeness', async () => {
  const items = Array.from({ length: 101 }, (_, sha) => commit('app', { sha: String(sha) }));
  const search = url => url.pathname.endsWith('issues') ? result([]) : {
    ...result(items), items: url.searchParams.get('page') === '1' ? items.slice(0, 100) : items.slice(99),
  };
  const snapshot = await collectGitHub(login, now, fixture({ repos: [repo('app')], search }));
  assert.equal(snapshot.weeks[3].commits, 101);
});

test('API failures, incomplete searches and account mismatches never become verified zeros', async () => {
  for (const invalid of [{ total_count: 1 }, { total_count: 1001 }, { incomplete_results: true }]) {
    const api = fixture({ search: () => ({ ...result([]), ...invalid }) });
    await assert.rejects(collectGitHub(login, now, api), /Incomplete/);
  }
  await assert.rejects(collectGitHub(login, now, async () => ({ login: 'wrong' })), /Unexpected/);
  await assert.rejects(collectGitHub(login, now, async () => { throw new Error('offline'); }), /offline/);
});
