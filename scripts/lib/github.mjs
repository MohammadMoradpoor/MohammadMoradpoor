import { isDeepStrictEqual } from 'node:util';
import { activitySchema, day, isoDay, snapshotSchema, weekCount, windowDates } from './config.mjs';

export class GitHubUnavailable extends Error {
  constructor(reason, optional = false) {
    super(reason);
    this.optional = optional;
  }
}

async function githubApi(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'public-builder-profile' };
  if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
  let response;
  try {
    response = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(30000) });
  } catch {
    throw new GitHubUnavailable('GitHub connection failed');
  }
  if (!response.ok) {
    const status = response.status;
    const limited = status === 429 || response.headers.get('x-ratelimit-remaining') === '0'
      || response.headers.has('retry-after');
    if (limited) throw new GitHubUnavailable('GitHub rate limit reached');
    if ([401, 403, 404].includes(status) || status >= 500) {
      throw new GitHubUnavailable(`GitHub returned HTTP ${status}`, [403, 404].includes(status));
    }
    throw new Error(`Unexpected GitHub response (HTTP ${status})`);
  }
  try {
    return await response.json();
  } catch {
    throw new GitHubUnavailable('Incomplete GitHub response');
  }
}

// A denied optional metric is unknown across its entire scope. Do not publish a partial sum.
async function optional(label, request) {
  try {
    return await request();
  } catch (error) {
    if (!(error instanceof GitHubUnavailable && error.optional)) throw error;
    console.warn(`${label} unavailable. ${error.message}.`);
    return null;
  }
}

export async function pages(api, path, field = null, key = 'id') {
  const items = new Map();
  let expected;
  for (let page = 1; page <= 10; page++) {
    const result = await api(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    const rows = field ? result?.[field] : result;
    if (!Array.isArray(rows)) throw new GitHubUnavailable('Missing GitHub response rows');
    if (field) {
      if (!Number.isSafeInteger(result.total_count) || result.total_count < 0) throw new GitHubUnavailable('Missing GitHub total');
      expected ??= result.total_count;
      if (result.total_count !== expected || expected > 1000 ||
        (field === 'items' && result.incomplete_results !== false)) break;
    }
    for (const row of rows) {
      if (!row?.[key]) throw new GitHubUnavailable('Missing GitHub result identifier');
      // A rerun shares its run ID. Overlapping pages can arrive out of attempt order.
      if (field === 'workflow_runs' && items.get(row[key])?.run_attempt > row.run_attempt) continue;
      items.set(row[key], row);
    }
    if (expected === items.size || (!field && rows.length < 100)) return [...items.values()];
    if (rows.length < 100) break;
  }
  throw new GitHubUnavailable('Incomplete GitHub pagination or search');
}

const isPublic = repo => repo?.visibility === 'public' && repo.private === false;
const sameLogin = (a, b) => a?.toLowerCase() === b.toLowerCase();
const prRepo = hit => hit.repository_url?.match(/^https:\/\/api\.github\.com\/repos\/([\w.-]+\/[\w.-]+)$/)?.[1];

// An incomplete Actions row cannot be treated as an inactive definition,
// an unfinished run or a failure. Preserve the last complete observation.
export function actionField(row, key) {
  if (typeof row[key] !== 'string' || !row[key].trim()) {
    throw new GitHubUnavailable(`Missing GitHub Actions ${key}`);
  }
  return row[key];
}

export async function collectGitHub(username, now = new Date(), api = githubApi) {
  const { start, cutoff, from, through } = windowDates(now);
  const range = `${from}..${through}`;
  const account = await api(`/users/${username}`);
  if (!sameLogin(account.login, username)) throw new Error('Unexpected GitHub account');

  const visibility = new Map();
  const repositories = [];
  const owned = await pages(api, `/users/${username}/repos?type=owner`, null, 'full_name');
  for (const repo of owned) {
    if (!repo.owner?.login) throw new GitHubUnavailable('Missing repository owner');
    if (!sameLogin(repo.owner.login, username)) continue;
    visibility.set(repo.full_name, isPublic(repo));
    if (!isPublic(repo)) continue;
    if (typeof repo.fork !== 'boolean' || typeof repo.archived !== 'boolean') {
      throw new GitHubUnavailable('Incomplete repository inventory');
    }
    if (repo.fork || repo.archived) continue;
    if (!/^[\w.-]+$/.test(repo.name) || repo.full_name !== account.login + '/' + repo.name) {
      throw new Error('Unexpected GitHub repository');
    }
    const base = `/repos/${repo.full_name}`;
    const sizes = await api(base + '/languages');
    if (!sizes || typeof sizes !== 'object' || Array.isArray(sizes)
      || Object.values(sizes).some(n => !Number.isSafeInteger(n) || n < 0)) throw new Error('Invalid GitHub language sizes');
    const workflows = await optional('Workflow definitions', () => pages(api, base + '/actions/workflows', 'workflows'));
    repositories.push({
      name: repo.name,
      languages: Object.keys(sizes).filter(l => sizes[l] > 0).sort(),
      topics: [...repo.topics].sort(),
      workflows: workflows ? workflows.filter(w => actionField(w, 'state') === 'active').length : null,
    });
  }
  repositories.sort((a, b) => a.name.localeCompare(b.name, 'en'));

  // Search can omit visibility, so recheck the repository before counting any event.
  async function publicRepo(fullName) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(fullName ?? '')) return false;
    if (!visibility.has(fullName)) {
      const repo = await api(`/repos/${fullName}`);
      visibility.set(fullName, repo.full_name === fullName && isPublic(repo));
    }
    return visibility.get(fullName);
  }

  const weeks = Array.from({ length: weekCount }, (_, i) => ({
    start: isoDay(start + i * 7 * day), commits: 0, pullRequests: 0, reviews: 0,
    activeDays: 0, releases: 0, runs: 0,
  }));
  const active = weeks.map(() => new Set());
  function record(key, timestamp) {
    const ms = Date.parse(timestamp);
    if (!Number.isFinite(ms)) throw new Error('Invalid GitHub event timestamp');
    if (ms < start || ms >= cutoff) return false;
    const i = Math.floor((ms - start) / (7 * day));
    weeks[i][key]++;
    if (['commits', 'pullRequests', 'reviews'].includes(key)) active[i].add(isoDay(ms));
    return true;
  }
  const search = (type, q) => pages(api, `/search/${type}?q=${encodeURIComponent(q)}`, 'items', type === 'commits' ? 'sha' : 'id');
  const commits = await search('commits', `is:public author:${username} author-date:${range}`);
  for (const hit of commits) {
    if (!sameLogin(hit.author?.login, username) || hit.repository?.private !== false) continue;
    if (await publicRepo(hit.repository.full_name)) record('commits', hit.commit.author.date);
  }
  const prs = await search('issues', `is:pr is:public author:${username} created:${range}`);
  for (const hit of prs) {
    if (!sameLogin(hit.user?.login, username) || !hit.pull_request) continue;
    if (await publicRepo(prRepo(hit))) record('pullRequests', hit.created_at);
  }

  // A search hit is a PR, not a review. Inspect actual submissions, including
  // reviews on older PRs updated after the start of the observation window.
  const reviews = await optional('Reviews', async () => {
    const hits = await search('issues', `is:pr is:public reviewed-by:${username} updated:>=${from}`);
    for (const hit of hits) {
      const repo = prRepo(hit);
      if (!hit.pull_request || !await publicRepo(repo)) continue;
      if (!Number.isSafeInteger(hit.number)) throw new Error('Invalid GitHub pull number');
      const rows = await pages(api, `/repos/${repo}/pulls/${hit.number}/reviews`);
      for (const review of rows) {
        if (sameLogin(review.user?.login, username) && review.state !== 'PENDING') record('reviews', review.submitted_at);
      }
    }
    return true;
  });

  const releases = await optional('Releases', async () => {
    for (const repo of repositories) {
      const rows = await pages(api, `/repos/${account.login}/${repo.name}/releases`);
      for (const row of rows) if (row.draft === false) record('releases', row.published_at);
    }
    return true;
  });
  const profileWeeks = weeks.map(() => 0);
  const health = await optional('Workflow runs', async () => {
    const totals = { completed: 0, passed: 0, profileRuns: 0 };
    for (const repo of repositories) {
      const rows = await pages(api, `/repos/${account.login}/${repo.name}/actions/runs?created=${range}`, 'workflow_runs');
      for (const row of rows) {
        if (!record('runs', row.created_at)) continue;
        if (sameLogin(repo.name, username)) {
          totals.profileRuns++;
          profileWeeks[Math.floor((Date.parse(row.created_at) - start) / (7 * day))]++;
        }
        if (actionField(row, 'status') === 'completed') {
          totals.completed++;
          if (actionField(row, 'conclusion') === 'success') totals.passed++;
        }
      }
    }
    return totals;
  });
  weeks.forEach((week, i) => {
    week.activeDays = reviews ? active[i].size : null;
    if (!reviews) week.reviews = null;
    if (!releases) week.releases = null;
    if (!health) week.runs = null;
  });
  return snapshotSchema.parse({
    source: 'GITHUB_API', login: account.login, generatedAt: now.toISOString(), repositories, weeks, health,
    // Public totals remain available to the panel. Only store a separate
    // public profile series when other repositories contributed runs.
    ...(health && repositories.some(repo => sameLogin(repo.name, username))
      && weeks.some((week, i) => week.runs !== profileWeeks[i]) ? { profileWeeks } : {}),
  });
}

export function retainUnchanged(previous, current) {
  const cached = snapshotSchema.safeParse(previous);
  if (cached.success && isDeepStrictEqual({ ...current, generatedAt: cached.data.generatedAt }, cached.data)) {
    return cached.data;
  }
  return current;
}

export async function refreshSnapshot(username, stored, collect = collectGitHub, collectActivity) {
  const cached = snapshotSchema.safeParse(stored);
  const previous = cached.success && sameLogin(cached.data.login, username) ? cached.data : null;
  try {
    const result = snapshotSchema.safeParse(await collect(username));
    const current = result.data;
    if (!result.success || !sameLogin(current.login, username) || current.activity || current.stale) {
      throw new GitHubUnavailable('Invalid public snapshot');
    }
    if (previous && ((previous.health && !current.health)
      || ['reviews', 'releases'].some(key => previous.weeks[0][key] !== null && current.weeks[0][key] === null)
      || (previous.repositories.every(r => r.workflows !== null) && current.repositories.some(r => r.workflows === null)))) {
      throw new GitHubUnavailable('Incomplete public coverage');
    }
    if (collectActivity) {
      try {
        current.activity = activitySchema.parse(await collectActivity(username, current.generatedAt));
      } catch {
        // Never log a private URL, upstream error or validation payload.
        if (previous) throw new GitHubUnavailable('Account activity unavailable');
        console.warn('::warning::Account activity unavailable. Showing public data only.');
      }
    }
    if (previous?.activity && (!current.activity ||
      (previous.activity.coverage === 'public_private' && current.activity.coverage !== 'public_private'))) {
      throw new GitHubUnavailable('Account activity coverage decreased');
    }
    return retainUnchanged(previous, current);
  } catch (error) {
    if (!(error instanceof GitHubUnavailable) || !previous) throw error;
    console.warn(`::warning::Refresh incomplete. Keeping snapshot from ${previous.generatedAt}.`);
    return { ...previous, stale: true };
  }
}
