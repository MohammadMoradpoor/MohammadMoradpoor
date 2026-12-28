import { Resvg } from '@resvg/resvg-js';

// The renderer emits absolute M/L/Q/C glyph coordinates and translated groups.
// Include curve control points for a conservative bound on the actual ink.
export function textBounds(svg) {
  const stack = [[0, 0]];
  const bounds = [];
  for (const [tag] of svg.matchAll(/<g\b[^>]*>|<\/g>|<path aria-label="[^"]+"[^>]*\/>/g)) {
    const [x, y] = stack.at(-1);
    if (tag.startsWith('<g')) {
      const move = tag.match(/translate\(([-\d.]+) ([-\d.]+)\)/);
      stack.push(move ? [x + Number(move[1]), y + Number(move[2])] : [x, y]);
    } else if (tag === '</g>') {
      stack.pop();
    } else {
      const label = tag.match(/aria-label="([^"]+)"/)[1];
      const numbers = tag.match(/ d="([^"]+)"/)[1].match(/-?[\d.]+/g).map(Number);
      const xs = numbers.filter((_, i) => i % 2 === 0);
      const ys = numbers.filter((_, i) => i % 2 === 1);
      bounds.push({
        label, left: x + Math.min(...xs), right: x + Math.max(...xs),
        top: y + Math.min(...ys), bottom: y + Math.max(...ys),
      });
    }
  }
  if (stack.length !== 1 || !bounds.length) throw new Error('Missing SVG content');
  return bounds;
}

export function checkSvg(svg, { width, height }) {
  if (!svg.includes(`width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"`)) {
    throw new Error('Unexpected SVG viewBox or dimensions');
  }
  if (/NaN|Infinity|undefined/.test(svg)) throw new Error('Invalid SVG value');
  // Resvg reports unclipped bounds. Only the intentional horizon bleed is
  // exempt, and the surrounding frame remains in the measurement.
  const content = svg.replace(/<!-- landscape -->[\s\S]*?<!-- \/landscape -->/, '');
  const box = new Resvg(content, { font: { loadSystemFonts: false } }).getBBox();
  if (!box || box.x < 0 || box.y < 0 || box.x + box.width > width || box.y + box.height > height) {
    throw new Error('SVG geometry outside viewBox');
  }
  const bounds = textBounds(svg);
  for (const [i, b] of bounds.entries()) {
    if (!(b.left >= 0 && b.right < width && b.top > 0 && b.bottom < height)) {
      throw new Error(`Text outside SVG: ${b.label}`);
    }
    for (const a of bounds.slice(0, i)) {
      if (a.bottom >= b.top && b.bottom >= a.top && a.right >= b.left && b.right >= a.left) {
        throw new Error(`SVG overlap: ${a.label} and ${b.label}`);
      }
    }
  }
}
