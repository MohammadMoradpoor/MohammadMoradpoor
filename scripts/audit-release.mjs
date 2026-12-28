import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { readCard } from './lib/config.mjs';

const root = new URL('..', import.meta.url);
const rootPath = root.pathname;
const strict = process.argv.includes('--strict') || process.env.AUDIT_STRICT === '1';
const failures = [];

function fail(message) {
  failures.push(message);
}

async function walk(directory, files = []) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (['node_modules', '.git', 'preview', '.gstack'].includes(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await walk(path, files);
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

const required = [
  'README.md',
  'package.json',
  'data/profile.telemetry.json',
  'data/public-profile.json',
  'assets/toolchain/README.md',
  'assets/toolchain/SHA256SUMS',
  'assets/toolchain/octicons/LICENSE',
  '.github/workflows/update-public-profile.yml',
  'assets/public-builder-profile.png',
  'assets/public-builder-profile.svg',
  'assets/public-builder-profile-dark.png',
  'assets/public-builder-profile-dark.svg',
  'assets/public-builder-profile-mobile.png',
  'assets/public-builder-profile-mobile-dark.png',
];
for (const file of required) {
  try {
    await stat(new URL(file, root));
  } catch {
    fail(`Missing required file: ${file}`);
  }
}

const profile = await readCard();
const workflow = await readFile(new URL('.github/workflows/update-public-profile.yml', root), 'utf8');
if (profile.username !== 'MohammadMoradpoor') fail('Profile username is not the configured account.');
if (!workflow.includes("github.repository == 'MohammadMoradpoor/MohammadMoradpoor'")) {
  fail('Update workflow is not limited to the profile repository.');
}
if (!workflow.includes('refs/heads/master')) fail('Update workflow is not limited to master.');
if (!workflow.includes('github-actions[bot]')) fail('Update workflow does not use the Actions bot identity.');

const denylistPath = process.env.AUDIT_DENYLIST;
if (!denylistPath) {
  const message = 'AUDIT_DENYLIST is not set. The previous-owner scan did not run.';
  if (strict) fail(message);
  else console.error(message);
} else {
  const terms = (await readFile(denylistPath, 'utf8')).split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  if (!terms.length) fail('AUDIT_DENYLIST is empty.');
  const files = await walk(rootPath);
  for (const file of files) {
    if (/\.(png|ttf|woff2?)$/i.test(file)) continue;
    const source = (await readFile(file, 'utf8')).toLowerCase();
    for (const term of terms) {
      if (source.includes(term.toLowerCase())) fail(`Denied identifier in ${relative(rootPath, file)}`);
    }
  }
}

if (failures.length) {
  for (const message of failures) console.error(message);
  process.exit(1);
}
console.log('Release audit passed.');
