import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { profileSchema, readCard, readProfile } from '../scripts/lib/config.mjs';
import { renderProfileSvg } from '../scripts/lib/profile-svg.mjs';

const profile = await readProfile();
const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('published identity and private systems match the configured account', () => {
  assert.equal(profile.username, 'MohammadMoradpoor');
  assert.equal(profile.name, 'Mohammad Moradpoor');
  assert.equal(profile.positioning, 'I build agentic AI systems and durable distributed workflows.');
  assert.deepEqual(profile.stack.primary, ['Python', 'Go', 'TypeScript', 'Temporal', 'MCP']);
  assert.deepEqual(profile.stack.ai, ['PyTorch', 'LiveKit', 'LangChain', 'Qdrant']);
  assert.deepEqual(profile.stack.infrastructure, ['Linux', 'AWS', 'Docker', 'Kubernetes']);
  assert.deepEqual(profile.projects.map(p => p.name), ['Matruno', 'VoiceOps AI', 'DocIntel AI']);
});

test('missing tools, duplicate labels, unsafe identity and unsupported glyphs fail early', async () => {
  for (const change of [
    { username: 'bad user' }, { positioning: 'test@example.com' }, { name: 'hidden\u200b' },
    { positioning: '' }, { secondary: 'Another title' },
    { stack: { ...profile.stack, primary: ['Python', 'Python', 'Temporal', 'MCP', 'TypeScript'] } },
    { stack: { ...profile.stack, infrastructure: ['AWS'] } },
    { stack: { ...profile.stack, ai: ['Go', 'LiveKit', 'LangChain', 'Qdrant'] } },
    { stack: { ...profile.stack, ai: ['PyTorch', 'LiveKit', 'LangChain', 'LangChain'] } },
  ]) assert.throws(() => profileSchema.parse({ ...profile, ...change }));
  const data = await readCard();
  assert.throws(() => renderProfileSvg({ ...data, name: '🚀' }), /Missing/);
  data.projects[0].focus = 'W'.repeat(50);
  assert.throws(() => renderProfileSvg(data), /exceeds available width/);
});

test('identity and architecture edits reach escaped SVG paths', async () => {
  const data = await readCard();
  data.name = 'A & B <C>';
  data.projects[1].architecture.runtime = 'A & "B"';
  const svg = renderProfileSvg(data);
  assert.match(svg, /A &amp; B &lt;C&gt;/);
  assert.match(svg, /A &amp; &quot;B&quot;/);
  assert.doesNotMatch(svg, /<C>|A & "B"/);
});

test('README serves the four PNG variants and links to the product and account', async () => {
  const readme = await read('README.md');
  assert.equal(readme.match(/<picture>/g).length, 1);
  assert.ok(readme.includes(profile.positioning));
  assert.ok(readme.includes('[Data sources](./RANKING.md)'));
  const sources = [...readme.matchAll(/<source media="([^"]+)" srcset="([^"]+)"/g)];
  assert.deepEqual(sources.map(m => m.slice(1)), [
    ['(prefers-color-scheme: dark) and (max-width: 1048px)', './assets/public-builder-profile-mobile-dark.png'],
    ['(max-width: 1048px)', './assets/public-builder-profile-mobile.png'],
    ['(prefers-color-scheme: dark)', './assets/public-builder-profile-dark.png'],
  ]);
  assert.ok(readme.includes('<img src="./assets/public-builder-profile.png"'));
  for (const link of ['https://www.matruno.com/', 'https://www.linkedin.com/in/mohammad-moradpoor',
    'https://github.com/MohammadMoradpoor?tab=repositories']) assert.ok(readme.includes(link));
  assert.doesNotMatch(readme, /ClinMira-AI|nexus-ai|example\.com/);
});

test('standalone SVG exports retain their telemetry description and methodology', async () => {
  for (const suffix of ['', '-dark']) {
    const svg = await read(`assets/public-builder-profile${suffix}.svg`);
    assert.ok(svg.includes('<desc id="description">'));
    assert.ok(svg.includes('data-source="GITHUB_API"'));
    assert.ok(svg.includes('data-source="CONFIGURED"'));
  }
  assert.ok((await read('RANKING.md')).includes('assets/public-builder-profile-dark.svg'));
});

test('publishing stays on the profile master branch and stages only generated targets', async () => {
  const publish = await read('.github/workflows/update-public-profile.yml');
  assert.ok(publish.includes('data/profile.telemetry.json'));
  assert.ok(publish.includes('actions: read'));
  assert.ok(publish.includes(`github.repository == '${profile.username}/${profile.username}'`));
  assert.match(publish, /refs\/heads\/master/);
  assert.match(publish, /cron: "17 5 \* \* \*"/);
  const staged = publish.replaceAll(/\\\n\s+/g, ' ').match(/git add -- (.+)/)[1].split(/\s+/);
  assert.deepEqual(staged, ['data/public-profile.json', 'assets/public-builder-profile.svg', 'assets/public-builder-profile-dark.svg',
    ...['', '-dark', '-mobile', '-mobile-dark'].map(s => 'assets/public-builder-profile' + s + '.png')]);
  assert.match(publish, /git diff --cached --quiet/);
  assert.match(publish, /npm run check[\s\S]*node scripts\/update-profile\.mjs[\s\S]*node --test test\/svg\.test\.mjs[\s\S]*git add[\s\S]*npm run build[\s\S]*git diff --exit-code/);
  assert.match(publish, /persist-credentials: false/);
  const privileged = publish.split('      - name: ').filter(s => s.includes('PROFILE_ACTIVITY_TOKEN'));
  assert.equal(privileged.length, 1);
  assert.match(privileged[0], /run: node scripts\/update-profile\.mjs/);
  assert.doesNotMatch(privileged[0], /git push|npm ci|git add/);
  assert.doesNotMatch(publish, /pull_request|pull_request_target/);
  const check = await read('.github/workflows/check-profile.yml');
  assert.doesNotMatch(check, /PROFILE_ACTIVITY_TOKEN/);
  assert.match(check, /npm run verify/);
  assert.match(check, /persist-credentials: false/);
  assert.match(check, /git diff --exit-code/);
  for (const workflow of [check, publish]) {
    assert.match(workflow, /node-version: 22\.15\.0/);
    assert.match(workflow, /npm ci --include=optional/);
  }
  assert.doesNotMatch(check, /GH_TOKEN|npm run update|contents: write/);
});
