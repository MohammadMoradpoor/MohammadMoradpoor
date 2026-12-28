import { readFile, writeFile } from 'node:fs/promises';
import { combine, readProfile, snapshotFile } from './lib/config.mjs';
import { refreshSnapshot } from './lib/github.mjs';
import { collectActivity } from './lib/activity.mjs';
import { writeProfileAssets } from './lib/assets.mjs';

const profile = await readProfile();
const stored = await readFile(snapshotFile, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return 'null';
});
const token = process.env.PROFILE_ACTIVITY_TOKEN;
delete process.env.PROFILE_ACTIVITY_TOKEN;
const authenticated = token ? (username, at) => collectActivity(username, at, token) : undefined;
const snapshot = await refreshSnapshot(profile.username, JSON.parse(stored), undefined, authenticated);
await writeProfileAssets(combine(profile, snapshot));
const next = JSON.stringify(snapshot, null, 2) + '\n';
if (next !== stored) await writeFile(snapshotFile, next);
console.log(`GitHub snapshot ${snapshot.stale ? 'stale' : next === stored ? 'unchanged' : 'updated'} (${snapshot.generatedAt}).`);
