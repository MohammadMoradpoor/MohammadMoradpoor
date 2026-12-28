import { setTimeout as delay } from 'node:timers/promises';
import { activitySchema, windowDates } from './config.mjs';
import { actionField, GitHubUnavailable, pages } from './github.mjs';

// The grouped fields establish visibility only. Never sum them or request
// repository identifiers, commits, PR titles or authors through GraphQL.
const query = `query ProfileActivity($from: DateTime!, $to: DateTime!) {
  viewer {
    login
    contributionsCollection(from: $from, to: $to) {
      startedAt endedAt totalCommitContributions totalPullRequestContributions
      restrictedContributionsCount
      commitContributionsByRepository(maxRepositories: 100) { repository { isPrivate } }
      pullRequestContributionsByRepository(maxRepositories: 100) { repository { isPrivate } }
    }
  }
}`;

function requireData(ok) {
  if (!ok) throw new GitHubUnavailable('Account activity unavailable');
}

function client(token, request) {
  const deadline = Date.now() + 120_000;
  let remaining = 300;
  return async (path, body) => {
    for (let attempt = 0; ; attempt++) {
      const timeout = Math.min(15_000, deadline - Date.now());
      requireData(timeout > 0 && remaining-- > 0);
      const response = await request('https://api.github.com' + path, {
        headers: {
          Accept: 'application/vnd.github+json', 'User-Agent': 'public-builder-profile',
          Authorization: 'Bearer ' + token, 'Content-Type': 'application/json',
        },
        method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
        redirect: 'error', signal: AbortSignal.timeout(timeout),
      });
      requireData(!response.headers.has('x-github-sso'));
      if (!response.ok) {
        // A secondary limit can also be a 403 with quota remaining.
        const forbidden = response.status === 403 ? await response.json().catch(() => null) : null;
        const limited = response.status === 429 || response.headers.has('retry-after')
          || response.headers.get('x-ratelimit-remaining') === '0'
          || /rate limit|abuse detection|single sign.on|\bSSO\b/i.test(forbidden?.message);
        if (!limited && !attempt && [502, 503, 504].includes(response.status)) {
          await delay(250);
          continue;
        }
        throw new GitHubUnavailable('Account activity unavailable',
          !limited && [403, 404].includes(response.status));
      }
      return response.json();
    }
  };
}

const validId = id => Number.isSafeInteger(id) && id > 0;
const same = (login, username) => typeof login === 'string' && login.toLowerCase() === username.toLowerCase();

async function aggregate(api, username, at) {
  const { start, cutoff, from, through } = windowDates(at);
  const end = cutoff - 1000; // GitHub event timestamps have second precision.
  const account = await api('/user');
  requireData(same(account.login, username) && account.type === 'User' && validId(account.id));
  const result = await api('/graphql', {
    query, variables: { from: new Date(start).toISOString(), to: new Date(end).toISOString() },
  });
  const viewer = result.data?.viewer;
  requireData((result.errors === undefined || (Array.isArray(result.errors) && !result.errors.length))
    && same(viewer?.login, username));
  const c = viewer.contributionsCollection;
  requireData(Date.parse(c.startedAt) === start && Date.parse(c.endedAt) === end
    && Number.isSafeInteger(c.restrictedContributionsCount) && c.restrictedContributionsCount >= 0);
  const counts = [c.totalCommitContributions, c.totalPullRequestContributions];
  const groups = [c.commitContributionsByRepository, c.pullRequestContributionsByRepository];
  requireData(groups.every((rows, i) => Array.isArray(rows) && Number.isSafeInteger(counts[i])
    && counts[i] >= rows.length && rows.every(row => typeof row.repository.isPrivate === 'boolean')));
  const privateEvidence = groups.some(rows => rows.some(row => row.repository.isPrivate));

  const owned = await pages(api, '/user/repos?affiliation=owner&visibility=all&sort=full_name');
  const definitions = new Set();
  const runs = new Map();
  let privateRead = 0, publicRead = 0, denied = false;
  for (const repo of owned) {
    requireData(validId(repo.id) && validId(repo.owner?.id));
    if (repo.owner.id !== account.id || repo.owner.type !== 'User') continue;
    requireData(same(repo.owner.login, username) && typeof repo.name === 'string' && /^[\w.-]+$/.test(repo.name)
      && repo.name !== '.' && repo.name !== '..' && typeof repo.private === 'boolean'
      && repo.visibility === (repo.private ? 'private' : 'public'));
    const base = `/repos/${username}/${repo.name}/actions`;
    let workflows, history;
    try {
      workflows = await pages(api, base + '/workflows', 'workflows');
      history = await pages(api, base + '/runs?created=' + from + '..' + through, 'workflow_runs');
    } catch (error) {
      if (!(error instanceof GitHubUnavailable && error.optional)) throw error;
      denied = true;
      continue; // Neither metric includes a repository with incomplete access.
    }
    if (repo.private) privateRead++;
    else publicRead++;
    for (const workflow of workflows) {
      requireData(validId(workflow.id));
      if (actionField(workflow, 'state') === 'active') definitions.add(workflow.id);
    }
    for (const row of history) {
      const created = Date.parse(row.created_at);
      requireData(validId(row.id) && Number.isFinite(created) && validId(row.run_attempt));
      if (created < start || created >= cutoff || runs.get(row.id)?.attempt > row.run_attempt) continue;
      const done = actionField(row, 'status') === 'completed';
      const success = done && actionField(row, 'conclusion') === 'success';
      runs.set(row.id, { attempt: row.run_attempt, done, success });
    }
  }
  requireData(privateRead > 0 && publicRead > 0);
  // Missing inventory totals, selected-repository grants or a zero restricted
  // count alone cannot establish that private contributions were visible.
  const full = !denied && privateRead === account.owned_private_repos && publicRead === account.public_repos
    && privateEvidence && c.restrictedContributionsCount === 0;
  let completed = 0, passed = 0;
  for (const run of runs.values()) {
    if (run.done) completed++;
    if (run.success) passed++;
  }
  return activitySchema.parse({
    coverage: full ? 'public_private' : 'accessible',
    commits: c.totalCommitContributions, pullRequests: c.totalPullRequestContributions,
    workflows: definitions.size, completed, passed,
  });
}

export async function collectActivity(username, at, token, request = fetch) {
  try {
    requireData(token?.trim() && /^[a-zA-Z0-9-]+$/.test(username));
    return await aggregate(client(token, request), username, at);
  } catch {
    // Upstream messages and request URLs may contain private identifiers.
    throw new GitHubUnavailable('Account activity unavailable');
  }
}
