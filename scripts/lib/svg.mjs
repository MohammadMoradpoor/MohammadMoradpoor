import { readFileSync } from 'node:fs';
import opentype from 'opentype.js';

function load(family, weight, style = 'normal') {
  const file = `@fontsource/${family}/files/${family}-latin-${weight}-${style}.woff`;
  const bytes = readFileSync(new URL(import.meta.resolve(file)));
  return opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
}

const fonts = {
  sans: load('inter', 400),
  medium: load('inter', 500),
  heading: load('inter', 600),
  bold: load('inter', 700),
  serif: load('source-serif-4', 500, 'italic'),
};
const tabular = new Map(fonts.bold.substitution.getSingle('tnum').map(({ sub, by }) => [sub, by]));

export function escapeXml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
}

export function round(n) {
  if (!Number.isFinite(n)) throw new Error('Non-finite SVG coordinate');
  return Number(n.toFixed(3));
}

export function group(x, y, content, attrs = '') {
  return `<g transform="translate(${round(x)} ${round(y)})"${attrs ? ' ' + attrs : ''}>\n${content}\n</g>`;
}

export function rect(x, y, w, h, fill, r = 0, stroke = 'none') {
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${r}" fill="${fill}" stroke="${stroke}"/>`;
}

export function dot(x, y, r, fill) {
  return `<circle cx="${round(x)}" cy="${round(y)}" r="${r}" fill="${fill}"/>`;
}

// Lay out Latin glyphs individually. Both measurement and outlines use the same
// advances, independent of browser ligatures, shaping, and installed fonts.
function layout(value, size, face, tracking) {
  const font = fonts[face];
  const scale = size / font.unitsPerEm;
  let width = 0;
  let previous;
  const glyphs = [];
  for (const character of String(value)) {
    let glyph = font.charToGlyph(character);
    if (face === 'bold' && /[0-9]/.test(character)) {
      glyph = font.glyphs.get(tabular.get(glyph.index));
    }
    if (!glyph.index) throw new Error(`Missing ${face} glyph for "${character}"`);
    if (previous) width += font.getKerningValue(previous, glyph) * scale + tracking;
    glyphs.push({ glyph, x: width });
    width += glyph.advanceWidth * scale;
    previous = glyph;
  }
  return { glyphs, width };
}

export function measure(value, size, face = 'sans', tracking = 0) {
  return layout(value, size, face, tracking).width;
}

// Serialize raw outlines ourselves. OpenType's decimal formatter can turn a
// floating-point advance near an integer into NaN and truncate an entire line.
const coordinates = { M: ['x', 'y'], L: ['x', 'y'], Q: ['x1', 'y1', 'x', 'y'], C: ['x1', 'y1', 'x2', 'y2', 'x', 'y'], Z: [] };
function outline(path) {
  return path.commands.map(cmd => cmd.type + coordinates[cmd.type].map(key => {
    if (!Number.isFinite(cmd[key])) throw new Error('Invalid font path coordinate');
    return Number(cmd[key].toFixed(2));
  }).join(' ')).join('');
}

export function text(x, y, value, size, fill, options = {}) {
  const { face = 'sans', align = 'left', max = Infinity, tracking = 0, min = 17 } = options;
  let run = layout(value, size, face, tracking);
  if (run.width > max) {
    const spacing = (run.glyphs.length - 1) * tracking;
    size = Math.floor(size * (max - spacing) / (run.width - spacing) * 10) / 10;
    if (size < min) throw new Error(`Text exceeds available width: ${value}`);
    run = layout(value, size, face, tracking);
    if (run.width > max) throw new Error(`Text exceeds available width: ${value}`);
  }
  const start = x - run.width * ({ left: 0, center: .5, right: 1 })[align];
  const d = run.glyphs.map(({ glyph, x }) => outline(glyph.getPath(start + x, y, size))).join('');
  return `<path aria-label="${escapeXml(value)}" fill="${fill}" d="${d}"/>\n`;
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function date(value) {
  const utc = new Date(value);
  return [String(utc.getUTCDate()).padStart(2, '0'), months[utc.getUTCMonth()], utc.getUTCFullYear()].join(' ');
}
