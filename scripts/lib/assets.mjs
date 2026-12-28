import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { Resvg } from '@resvg/resvg-js';
import { renderProfileSvg } from './profile-svg.mjs';

export function rasterize(svg, zoom = 2) {
  return new Resvg(svg, { font: { loadSystemFonts: false }, fitTo: { mode: 'zoom', value: zoom } })
    .render().asPng();
}

export async function writeProfileAssets(card, dir = new URL('../../assets/', import.meta.url)) {
  const files = [];
  for (const theme of ['dark', 'light']) {
    for (const compact of [false, true]) {
      const svg = renderProfileSvg(card, { compact, theme });
      const name = `public-builder-profile${compact ? '-mobile' : ''}${theme === 'dark' ? '-dark' : ''}`;
      const png = rasterize(svg);
      files.push([name + '.svg', Buffer.from(svg + '\n')], [name + '.png', png]);
    }
  }
  // Validate and rasterize every variant before replacing any published file.
  await mkdir(dir, { recursive: true });
  for (const [name, content] of files) {
    const file = new URL(name, dir);
    const previous = await readFile(file).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      return null;
    });
    if (!previous?.equals(content)) await writeFile(file, content);
  }
}
