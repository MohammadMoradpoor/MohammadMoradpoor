import assert from 'node:assert/strict';
import test from 'node:test';
import { readCard, windowDates } from '../scripts/lib/config.mjs';
import { GitHubUnavailable, refreshSnapshot, retainUnchanged } from '../scripts/lib/github.mjs';

const { github } = await readCard();
delete github.stale;
delete github.activity;

test('unchanged observations retain their timestamp and new inputs replace it', () => {
  const later = { ...github, generatedAt: github.generatedAt.slice(0, 10) + 'T23:59:00Z' };
  assert.deepEqual(retainUnchanged(github, later), github);
  const changed = { ...later, weeks: github.weeks.map(m => ({ ...m, commits: m.commits + 1 })) };
  assert.deepEqual(retainUnchanged(github, changed), changed);
});

test('a missing, malformed or foreign snapshot cannot override fresh API data', () => {
  for (const old of [null, {}, { ...github, login: 'other' }, { ...github, generatedAt: 'invalid' }]) {
    assert.deepEqual(retainUnchanged(old, github), github);
  }
});

test('rate limits preserve only a validated snapshot for the same account', async () => {
  const limited = async () => { throw new GitHubUnavailable('rate limited'); };
  assert.deepEqual(await refreshSnapshot(github.login, github, limited), { ...github, stale: true });
  await assert.rejects(refreshSnapshot('other', github, limited), /rate limited/);
  await assert.rejects(refreshSnapshot(github.login, null, limited), /rate limited/);
  await assert.rejects(refreshSnapshot(github.login, github, async () => { throw new Error('bad data'); }), /bad data/);
});

test('the last full UTC day determines the 84-day window, including leap years', () => {
  const { from, through } = windowDates('2024-03-01T04:00:00+03:00');
  assert.equal(from, '2023-12-08');
  assert.equal(through, '2024-02-29');
});

test('an incomplete public refresh cannot erase a previously measured series', async () => {
  const stale = { ...github, stale: true };
  const unavailable = { ...github, health: null, weeks: github.weeks.map(w => ({ ...w, runs: null })) };
  delete unavailable.profileWeeks;
  if (github.health) {
    assert.deepEqual(await refreshSnapshot(github.login, github, async () => unavailable), stale);
  }
  assert.deepEqual(await refreshSnapshot(github.login, github, async () => ({ ...github, weeks: [] })), stale);
  assert.deepEqual(await refreshSnapshot(github.login, github, async () => ({ ...github, login: 'other' })), stale);
});
