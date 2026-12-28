import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { Resvg } from '@resvg/resvg-js';
import { rasterize } from '../scripts/lib/assets.mjs';
import { readCard } from '../scripts/lib/config.mjs';
import { renderProfileSvg } from '../scripts/lib/profile-svg.mjs';
import { measure, text } from '../scripts/lib/svg.mjs';
import { checkSvg, textBounds } from '../scripts/lib/bounds.mjs';
import { THEMES } from '../scripts/lib/theme.mjs';

const card = await readCard();
const strip = ['Python', 'Go', 'TypeScript', 'Temporal', 'MCP'];
const displayed = [...strip, ...card.stack.ai, ...card.stack.infrastructure];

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
  const github = { ...card.github, activity: undefined, repositories: [], health: { completed: 1, passed: 1, profileRuns: 0 } };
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

test('the pinned Inter and Source Serif faces produce stable glyph outlines', () => {
  const sample = ['sans', 'medium', 'heading', 'bold', 'serif']
    .map(face => text(0, 50, 'Mohammad Moradpoor. 0123456789', 36, '#fff', { face })).join('');
  assert.equal(createHash('sha256').update(sample).digest('hex'),
    'c62523ce5eecc8104a852b7102cc3527f36f3373f3b54313ef9e832312de3dad');
});

test('the Docker whale retains three distinct rows of containers over its hull', () => {
  const file = new URL('../assets/toolchain/docker.svg', import.meta.url);
  const { pixels, width } = new Resvg(readFileSync(file), { fitTo: { mode: 'width', value: 96 } }).render();
  // Sample the cargo area left of the tail on the 24-unit artboard.
  const runs = y => {
    const row = Array.from({ length: 17 * width / 24 }, (_, x) => pixels[(y * width + x) * 4 + 3] > 127);
    return row.filter((filled, x) => filled && !row[x - 1]).length;
  };
  assert.equal(runs(18), 1);
  assert.equal(runs(29), 3);
  assert.equal(runs(39), 5);
  assert.equal(runs(60), 1);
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
  const height = compact ? 2732 : 1568;

  test(`${label} tooling rule and title preserve the selected gaps and bottom margin`, () => {
    const [origin, rule, panelBottom] = compact ? [2194, 1, 2154] : [1253, 2, 1214.75];
    const margin = compact ? 28 : 50;
    assert.ok(svg.includes(`translate(${margin} ${origin})">\n<rect x="0" y="${rule}" width="${width - 2 * margin}" height="1.5"`));
    const title = textBounds(svg).find(b => b.label === 'Platform stack &amp; production tooling');
    assert.equal(origin + rule - panelBottom, compact ? 41 : 40.25);
    assert.equal((title.top - origin - rule - 1.5).toFixed(2), compact ? '30.87' : '33.68');
    assert.equal(height - origin, compact ? 538 : 315);
  });

  test(`${label} has one positioning line, five header marks and a single panel`, () => {
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<text\b|<script\b|href=(?!"data:image\/)|font-family/);
    assert.doesNotMatch(svg, /FIG_\d|stars|followers|builder index|GitRanks|Golang|ClinMira|nexus-ai/i);
    for (const heading of [
      'Mohammad Moradpoor.', 'Top projects', 'Capability Radar', 'Capability &amp; Metrics',
      'Curated language mix', 'Project evidence coverage',
      card.github.activity ? 'Engineering activity' : 'Public activity',
      'Runtime Architecture', 'Infrastructure &amp; Cloud', 'AI &amp; Machine Learning',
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
    assert.equal((svg.match(card.github.stale ? /Stale · /g : /Refreshed /g) ?? []).length, 1);
    const marks = [...svg.matchAll(/data-tool="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(marks, displayed);
    assert.equal(marks.length, 13);
    assert.equal(new Set(marks).size, marks.length);
    assert.doesNotMatch(svg, /<path aria-label="Go"/);
  });

  test(`${label} exposes the telemetry description and resolves each local SVG reference`, () => {
    assert.ok(svg.includes('aria-labelledby="title" aria-describedby="description"'));
    const description = svg.match(/<desc id="description">([^<]+)<\/desc>/)[1];
    assert.ok(description.includes(`Public repositories ${card.github.repositories.length}`));
    assert.ok(description.includes('independent of time'));
    for (const project of card.projects) assert.ok(description.includes(project.name));
    for (const [, axis, score] of svg.matchAll(/aria-label="([^"]+) · (\d+)% evidence coverage/g)) {
      assert.ok(description.includes(`${axis} ${score}%`));
    }
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, target] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(target), target);
  });

  test(`${label} embeds complete local brand files and centers the visible symbols in both themes`, () => {
    for (const theme of Object.keys(THEMES)) {
      const files = {
        Python: 'python.svg', Go: 'go.svg', TypeScript: 'typescript.svg',
        Temporal: `temporal-${theme}.svg`, MCP: `mcp-${theme}.svg`,
        PyTorch: 'pytorch.svg', LiveKit: `livekit-${theme}.svg`, LangChain: `langchain-${theme}.svg`, Qdrant: 'qdrant.svg',
        Linux: 'linux.svg', AWS: `aws-${theme}.svg`, Docker: 'docker.svg', Kubernetes: 'kubernetes.svg',
      };
      const output = renderProfileSvg(card, { compact, theme });
      const marks = [...output.matchAll(/<g transform="translate\(([\d.]+) ([-\d.]+)\)" data-tool="([^"]+)"[^>]*>\s*<title>[^<]+<\/title>(<image[^>]+\/>)/g)];
      assert.deepEqual(marks.map(m => m[3]), displayed);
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
        if (i < strip.length) {
          assert.equal(Number(cy), 0);
          const size = compact ? 35 : 40;
          const gap = compact ? 14 : 22;
          assert.ok(Math.abs(box.height - size * (name === 'Go' ? .68 : 1)) <= 4, file);
          if (i) assert.ok(Math.abs(x - box.width / 2 - previousRight - gap) <= 1.5, file);
          else assert.ok(Math.abs(x - box.width / 2) <= 1, file);
          previousRight = x + box.width / 2;
          assert.ok(previousRight <= (compact ? 258 : 318), file);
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

  test(`${label} bridge widens from the horizon and both cable planes land on the deck`, () => {
    const frame = svg.match(/data-scene="bridge" transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)"/);
    const [dx, dy, scale] = frame.slice(1).map(Number);
    assert.equal(scale, compact ? .97 : .95);
    assert.ok(Math.abs(dy + scale * 293 - 293) < .001);
    const water = svg.split('data-scene="water"')[1].split('</g>')[0];
    const reflections = [...water.matchAll(/translate\(([\d.]+) 0\) scale\(/g)].map(m => Number(m[1]));
    assert.equal(reflections.length, 4);
    const points = path => [...path.matchAll(/([\d.]+) ([\d.]+)/g)].map(m => m.slice(1).map(Number));
    const [start, end, bottomRight, bottomLeft] = points(svg.match(/data-deck="edge" d="([^"]+)"/)[1]);
    const underside = points(svg.match(/data-deck="underside" d="([^"]+)"/)[1]);
    assert.deepEqual(underside.slice(0, 2), [bottomLeft, bottomRight]);
    assert.ok(bottomRight[1] - end[1] > bottomLeft[1] - start[1]);
    const slope = ([x, y]) => (293 - y) / (x - 340);
    const aligned = (a, b) => Math.abs(slope(a) - slope(b)) < .00001;
    assert.ok(aligned(start, end) && aligned(bottomLeft, bottomRight) && aligned(underside[2], underside[3]));
    assert.ok(slope(start) > slope(bottomLeft) && slope(bottomLeft) > slope(underside[2]));
    for (const side of [0, 1]) {
      const plane = svg.split(`data-cables="${side}"`)[1].split('</g>')[0];
      const paths = [...plane.matchAll(/<path d="([^"]+)"/g)].map(m => points(m[1]));
      const [left, , span, , right] = paths;
      assert.ok(Math.abs(dx + scale * span[0][0] - reflections[side]) < .001);
      assert.ok(Math.abs(dx + scale * span.at(-1)[0] - reflections[2 + side]) < .001);
      assert.deepEqual(left.at(-1), span[0]);
      assert.deepEqual(span.at(-1), right[0]);
      assert.ok(start[0] < left[0][0] && right.at(-1)[0] < end[0]);
      assert.ok(aligned(left[0], right.at(-1)));
      if (!side) {
        const midpoint = (span[0][0] + span.at(-1)[0]) / 2;
        const offset = dx + scale * midpoint - midpoint;
        assert.ok(Math.abs(offset - (compact ? 44.328 : 50.877)) < .001);
        assert.ok(aligned(start, left[0]));
      }
      const count = (paths[1].length + paths[3].length + paths[5].length) / 2;
      assert.equal(count, compact ? 14 : 30);
      for (const i of [0, 2, 4]) {
        const hangers = paths[i + 1];
        assert.equal(hangers.length, paths[i].length - 3);
        for (let j = 0; j < hangers.length; j += 2) {
          const [top, base] = hangers.slice(j, j + 2);
          assert.deepEqual(top, paths[i][j + 2]);
          assert.ok(top[0] === base[0] && top[1] < base[1] && aligned(base, left[0]));
        }
      }
    }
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
      assert.ok(output.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"`));
      assert.doesNotMatch(output, /<text\b|font-family/);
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
      assert.doesNotMatch(scene, /gull|bird/i);
      assert.match(scene, /data-scene="water" fill="none"/);
      const water = scene.split('data-scene="water"')[1];
      const contours = [...water.matchAll(/<path d="([^"]+)"\s+stroke(?:-width)?=/g)];
      assert.equal(contours.length, 4);
      for (const [, d] of contours) assert.match(d, /^M0 \d+C[CS\d. -]+ 1200 \d+$/);
      assert.equal(water.match(/fill="url\(#reflection\)"/g).length, 4);
      assert.doesNotMatch(scene, /<circle|moon|crescent|halo|silhouette|human|person|data-scene="shore"|<mask|<pattern|stroke-dasharray/i);
      const pixels = new Resvg(output, { font: { loadSystemFonts: false } }).render().pixels;
      const paper = Buffer.from(palette.paper.slice(1) + 'FF', 'hex');
      // Both approach ends must disappear into the hills, including at half scale.
      const bank = Buffer.from(palette.skyline.bank.slice(1) + 'FF', 'hex');
      for (const [x, y] of [[compact ? 538 : 550, 270], [1190, 154]]) {
        const offset = compact ? width * (100 + y / 2) + x / 2 : width * y + x;
        assert.ok(pixels.subarray(offset * 4, offset * 4 + 4).equals(bank), `${theme} exposed approach at ${x}`);
      }
      function expectCanvas(x, y) {
        const i = (width * y + x) * 4;
        assert.ok(pixels.subarray(i, i + 4).equals(paper), `${theme} seam at ${x},${y}`);
      }
      expectCanvas(4, 4);
      // Measure visible whitespace from the last ripple to the first ink.
      const blank = Buffer.alloc(width * 4, paper);
      const clear = y => pixels.subarray(y * blank.length, (y + 1) * blank.length).equals(blank);
      const start = compact ? 263 : 325;
      const end = compact ? 295 : 360;
      assert.ok(!clear(start - 1) || !clear(start - 2), `${theme} missing lower ripple`);
      for (let y = start; y < end; y++) assert.ok(clear(y), `${theme} unexpected ink at row ${y}`);
      assert.ok(!clear(end), `${theme} excess space above telemetry`);
    }
  });
}

test('the export guard rejects changed viewBoxes, bad coordinates, out-of-bounds shapes and ink collisions', () => {
  const svg = renderProfileSvg(card);
  const size = { width: 1200, height: 1568 };
  const duplicate = svg.match(/<path aria-label="[^"]+"[^>]*\/>/)[0];
  assert.throws(() => checkSvg(svg.replace('viewBox="0 0 1200', 'viewBox="0 0 999'), size), /viewBox/);
  assert.throws(() => checkSvg(svg.replace('cx="', 'cx="NaN'), size), /Invalid SVG/);
  assert.throws(() => checkSvg(svg.replace('</svg>', '<circle cx="2000" cy="10" r="10"/></svg>'), size), /outside/);
  assert.throws(() => checkSvg(svg.replace(duplicate, duplicate + duplicate), size), /overlap/);
});
