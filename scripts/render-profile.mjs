import { writeProfileAssets } from './lib/assets.mjs';
import { readCard } from './lib/config.mjs';

await writeProfileAssets(await readCard());
console.log('Rendered desktop and mobile SVGs and 2x PNGs in both themes.');
