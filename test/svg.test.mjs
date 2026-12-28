import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import { rasterize } from '../scripts/lib/assets.mjs';
import { readCard } from '../scripts/lib/config.mjs';
import { renderProfileSvg } from '../scripts/lib/profile-svg.mjs';
import { measure } from '../scripts/lib/svg.mjs';
import { checkSvg, textBounds } from '../scripts/lib/bounds.mjs';
import { THEMES } from '../scripts/lib/theme.mjs';

const card = await readCard();

test('the local artwork inventory matches the verified files and checksums', () => {
  const base = new URL('../assets/toolchain/', import.meta.url);
  const hashes = readFileSync(new URL('SHA256SUMS', base), 'utf8');
  const entries = hashes.trim().split(/\r?\n/).map(row => row.split('  '));
  const artwork = readdirSync(base, { recursive: true })
    .filter(file => /\.(svg|png|jpe?g|webp)$/i.test(file)).map(file => file.replaceAll('\\', '/'));
  assert.deepEqual(artwork.sort(), entries.map(([, file]) => file).filter(file => file.endsWith('.svg')).sort());
  for (const [expected, file] of entries) {
    const bytes = readFileSync(new URL(file, base));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, file);
  }
});

test('AWS has transparent corners, theme-specific letters and an orange smile', () => {
  for (const [theme, ink] of [['light', '161d26'], ['dark', 'ffffff']]) {
    const file = new URL(`../assets/toolchain/aws-${theme}.svg`, import.meta.url);
    const { pixels, width, height } = new Resvg(readFileSync(file)).render();
    for (const x of [0, width - 1]) {
      for (const y of [0, height - 1]) assert.equal(pixels[(y * width + x) * 4 + 3], 0);
    }
    const split = Math.floor(height / 2) * width * 4;
    assert.ok(pixels.subarray(0, split).includes(Buffer.from(ink + 'ff', 'hex')));
    assert.ok(pixels.subarray(split).includes(Buffer.from('ff6200ff', 'hex')));
  }
});

test('the headline, project and activity icons use the original Primer paths', () => {
  const headline = { source: 'GITHUB_API', metric: 'commits' };
  const github = { ...card.github, repositories: [], health: { completed: 1, passed: 1, profileRuns: 0 } };
  const output = renderProfileSvg({ ...card, headline, github });
  const icons = [...output.matchAll(/data-octicon="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(icons, ['git-commit', 'repo', 'unmute', 'file', 'git-commit', 'git-pull-request', 'workflow', 'check-circle']);
  for (const name of new Set(icons)) {
    const path = new URL(`../assets/toolchain/octicons/${name}-24.svg`, import.meta.url);
    const original = readFileSync(path, 'utf8').match(/<svg[^>]*>([\s\S]+)<\/svg>/)[1];
    assert.ok(output.includes(original), name);
  }
});

test('Inter KPIs use tabular digit advances', () => {
  const widths = Array.from('0123456789', glyph => measure(glyph, 37, 'bold'));
  assert.equal(new Set(widths).size, 1);
});

// A viewBox can include transparent margins, especially for Temporal. Check
// the visible symbol at its actual export size, ignoring the PSF shadow.
function visibleBounds(image) {
  const { pixels } = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180">
    <g transform="translate(90 90)">${image}</g></svg>`, { font: { loadSystemFonts: false } }).render();
  let left = 180, top = 180, right = 0, bottom = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 60) continue;
    const x = i / 4 % 180, y = Math.floor(i / 4 / 180);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + 1);
    bottom = Math.max(bottom, y + 1);
  }
  return { x: (left + right) / 2 - 90, y: (top + bottom) / 2 - 90, width: right - left, height: bottom - top };
}

for (const compact of [false, true]) {
  const label = compact ? 'mobile' : 'desktop';
  const svg = renderProfileSvg(card, { compact });
  const width = compact ? 600 : 1200;
  const height = compact ? 2760 : 1600;

  test(`${label} has one positioning line, unique tool marks and a single panel`, () => {
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<text\b|<script\b|href=(?!"data:image\/)|font-family/);
    assert.doesNotMatch(svg, /FIG_\d|stars|followers|builder index|GitRanks|Golang|ClinMira|nexus-ai/i);
    for (const heading of [
      'Mohammad Moradpoor.', 'Top projects', 'Capability Radar', 'Capability &amp; Metrics',
      'Public activity', 'Runtime Architecture', 'Infrastructure &amp; Cloud', 'AI &amp; Machine Learning',
      'Platform stack &amp; production tooling',
      '@MohammadMoradpoor · Verified GitHub API + Curated Telemetry',
    ]) assert.ok(svg.includes(heading), heading);
    assert.equal(textBounds(svg).filter(b => b.label === card.positioning).length, 1);
    assert.doesNotMatch(svg, /AI Software Engineer|Full-Stack AI Platforms/);
    for (const project of card.projects) {
      assert.ok(svg.includes(project.focus));
      assert.ok(svg.includes(project.architecture.title));
    }
    assert.equal((svg.match(/data-chart="language-mix"/g) ?? []).length, 3);
    assert.equal((svg.match(/data-panel=/g) ?? []).length, 1);
    assert.equal((svg.match(/<rect [^>]+stroke="#/g) ?? []).length, 1);
    assert.equal((svg.match(/Refreshed /g) ?? []).length, 1);
    const marks = [...svg.matchAll(/data-tool="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(marks, Object.values(card.stack).flat());
    assert.equal(new Set(marks).size, 13);
    assert.doesNotMatch(svg, /<path aria-label="Go"/);
  });

  test(`${label} embeds complete local brand files and centers the visible symbols in both themes`, () => {
    for (const theme of Object.keys(THEMES)) {
      const files = {
        Python: 'python.svg', Go: 'go.svg', TypeScript: 'typescript.svg',
        Temporal: `temporal-${theme}.svg`, MCP: `mcp-${theme}.svg`,
        PyTorch: 'pytorch.svg', LiveKit: `livekit-${theme}.svg`, LangChain: `langchain-${theme}.svg`, Qdrant: 'qdrant.svg',
        Linux: 'linux.svg', AWS: `aws-${theme}.svg`, Docker: `docker-${theme}.svg`, Kubernetes: 'kubernetes.svg',
      };
      const output = renderProfileSvg(card, { compact, theme });
      const marks = [...output.matchAll(/<g transform="translate\(([\d.]+) ([-\d.]+)\)" data-tool="([^"]+)"[^>]*>\s*<title>[^<]+<\/title>(<image[^>]+\/>)/g)];
      assert.deepEqual(marks.map(m => m[3]), Object.values(card.stack).flat());
      assert.equal(output.match(/<image\b/g).length, marks.length);
      assert.equal(output.match(/href=/g).length, marks.length);
      let previousRight;
      for (const [i, [, cx, cy, name, image]] of marks.entries()) {
        const file = files[name];
        const bytes = readFileSync(new URL('../assets/toolchain/' + file, import.meta.url));
        assert.ok(image.includes(`xlink:href="data:image/svg+xml;base64,${bytes.toString('base64')}"`), file);
        assert.doesNotMatch(bytes.toString('utf8'), /<image\b|data:image\//i, file);
        assert.ok(image.includes('preserveAspectRatio="xMidYMid meet"'), file);
        const box = visibleBounds(image);
        assert.ok(Math.abs(box.x) <= 1 && Math.abs(box.y) <= 1, file);
        assert.ok(box.width >= 32 && box.width <= 76 && box.height >= 23 && box.height <= 52, file);
        const x = Number(cx) + box.x;
        if (i < card.stack.primary.length) {
          assert.equal(Number(cy), 0);
          if (i) assert.ok(Math.abs(x - box.width / 2 - previousRight - 22) <= 1.5, file);
          previousRight = x + box.width / 2;
        } else {
          const cell = compact ? 136 : 130;
          assert.ok(Math.abs(x % cell - cell / 2) <= 1, file);
          assert.ok(output.includes(`<path aria-label="${name}"`));
          if (name === 'Docker' || name === 'Qdrant') {
            const displayWidth = compact ? 320 : 864;
            assert.ok(box.height * displayWidth / width >= 24, file);
          }
        }
      }
    }
  });

  test(`${label} bridge ends follow both hill edges and the deck widens towards the viewer`, () => {
    const path = id => svg.match(new RegExp(id + ' d="([^"]+)"'))[1].replace(/\s+L/g, 'L');
    const edge = path('data-deck="edge"');
    const surface = path('data-deck="surface"');
    const [start, a, b, end] = edge.match(/[\d.]+ [\d.]+/g);
    assert.ok(path('data-bank="left"').includes(start + 'L' + a));
    assert.ok(path('data-bank="right"').includes(b + 'L' + end));
    assert.ok(surface.startsWith('M' + start + 'L' + end));
    const [x1, y1, x2, y2, x3, y3, x4, y4] = surface.match(/[\d.]+/g).map(Number);
    const slope = (y1 - y2) / (x2 - x1);
    assert.ok(slope > .18 && slope < .25);
    const depth = (x, y) => y - (y1 - slope * (x - x1));
    assert.ok(depth(x3, y3) > depth(x4, y4) && depth(x4, y4) > 0);
  });

  test(`${label} ink stays inside the canvas and no two text paths intersect`, () => {
    const bounds = textBounds(svg);
    for (const [i, b] of bounds.entries()) {
      assert.ok(b.left >= 0 && b.right < width && b.top > 0 && b.bottom < height, b.label);
      for (const a of bounds.slice(0, i)) {
        const separate = a.bottom < b.top || b.bottom < a.top || a.right < b.left || b.right < a.left;
        assert.ok(separate, `${a.label} overlaps ${b.label}`);
      }
    }
  });

  test(`${label} themes share geometry and render deterministically at double density`, () => {
    const light = renderProfileSvg(card, { compact, theme: 'light' });
    assert.deepEqual(textBounds(svg), textBounds(light));
    for (const [theme, output] of [['light', light], ['dark', svg]]) {
      const png = rasterize(output);
      assert.equal(png.readUInt32BE(16), width * 2);
      assert.equal(png.readUInt32BE(20), height * 2);
      const rebuilt = renderProfileSvg(card, { compact, theme });
      assert.ok(output === rebuilt);
      assert.ok(png.equals(rasterize(rebuilt)));
    }
  });

  test(`${label} horizon blends into the same canvas above and below in each theme`, () => {
    for (const [theme, palette] of Object.entries(THEMES)) {
      const output = renderProfileSvg(card, { compact, theme });
      const scene = output.split('<!-- landscape -->')[1].split('<!-- /landscape -->')[0];
      assert.match(scene, /data-scene="bridge"/);
      assert.match(scene, /data-scene="gulls"/);
      assert.match(scene, /data-scene="water" fill="none"/);
      assert.doesNotMatch(scene, /<circle|moon|crescent|halo|data-scene="shore"|<mask/i);
      const pixels = new Resvg(output, { font: { loadSystemFonts: false } }).render().pixels;
      const paper = Buffer.from(palette.paper.slice(1) + 'FF', 'hex');
      function expectCanvas(x, y) {
        const i = (width * y + x) * 4;
        assert.ok(pixels.subarray(i, i + 4).equals(paper), `${theme} seam at ${x},${y}`);
      }
      expectCanvas(4, 4);
      // No waves, tint or shore contours can reach into the telemetry area.
      const baseline = compact ? 320 : 396;
      for (let y = compact ? 264 : 327; y < baseline - 2; y++) {
        for (let x = 0; x < width; x++) expectCanvas(x, y);
      }
    }
  });
}

test('the export guard rejects changed viewBoxes, bad coordinates, out-of-bounds shapes and ink collisions', () => {
  const svg = renderProfileSvg(card);
  const size = { width: 1200, height: 1600 };
  const duplicate = svg.match(/<path aria-label="[^"]+"[^>]*\/>/)[0];
  assert.throws(() => checkSvg(svg.replace('viewBox="0 0 1200', 'viewBox="0 0 999'), size), /viewBox/);
  assert.throws(() => checkSvg(svg.replace('cx="', 'cx="NaN'), size), /Invalid SVG/);
  assert.throws(() => checkSvg(svg.replace('</svg>', '<circle cx="2000" cy="10" r="10"/></svg>'), size), /outside/);
  assert.throws(() => checkSvg(svg.replace(duplicate, duplicate + duplicate), size), /overlap/);
});
