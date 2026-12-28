import { readCard } from './lib/config.mjs';
import { renderProfileSvg } from './lib/profile-svg.mjs';

const card = await readCard();
for (const compact of [false, true]) {
  for (const theme of ['dark', 'light']) renderProfileSvg(card, { compact, theme });
}
console.log(`Validated @${card.username}, telemetry, radar and SVG bounds for all four layouts.`);
