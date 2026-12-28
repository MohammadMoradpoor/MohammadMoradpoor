import { readFileSync } from 'node:fs';
import { group, round } from './svg.mjs';

const paths = new Map();

// Primer supplies uncolored, filled paths on a 24-unit grid.
export function octicon(name, y, color, size = 24) {
  if (!paths.has(name)) {
    const file = new URL(`../../assets/toolchain/octicons/${name}-24.svg`, import.meta.url);
    const source = readFileSync(file, 'utf8');
    const body = source.match(/viewBox="0 0 24 24">([\s\S]+)<\/svg>/)?.[1];
    if (!body) throw new Error('Invalid Primer icon: ' + name);
    paths.set(name, body);
  }
  return group(0, y, `<g transform="scale(${round(size / 24)})" fill="${color}">${paths.get(name)}</g>`,
    `data-octicon="${name}" aria-hidden="true"`);
}
