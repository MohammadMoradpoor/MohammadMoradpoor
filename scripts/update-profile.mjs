import { readFile, writeFile } from 'node:fs/promises';
import { combine, readProfile, snapshotFile } from './lib/config.mjs';
import { refreshSnapshot } from './lib/github.mjs';
import { writeProfileAssets } from './lib/assets.mjs';

const profile = await readProfile();
const stored = await readFile(snapshotFile, 'utf8').catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return 'null';
});
const snapshot = await refreshSnapshot(profile.username, JSON.parse(stored));
await writeProfileAssets(combine(profile, snapshot));
const next = JSON.stringify(snapshot, null, 2) + '\n';
if (next !== stored) await writeFile(snapshotFile, next);
console.log(`GitHub snapshot ${next === stored ? 'unchanged' : 'updated'} (${snapshot.generatedAt}).`);
