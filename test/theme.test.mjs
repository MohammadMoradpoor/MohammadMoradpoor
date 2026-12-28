import assert from 'node:assert/strict';
import test from 'node:test';
import { THEMES } from '../scripts/lib/theme.mjs';

function luminance(hex) {
  const channels = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
}

test('text and accents meet 4.5:1 contrast across surfaces', () => {
  assert.equal(THEMES.dark.paper, '#0B0F17');
  for (const [name, theme] of Object.entries(THEMES)) {
    for (const surface of ['paper', 'panel', 'raised']) {
      const background = luminance(theme[surface]);
      for (const key of ['ink', 'body', 'muted', 'blue', 'green']) {
        const foreground = luminance(theme[key]);
        const contrast = (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
        assert.ok(contrast >= 4.5, `${name} ${key} over ${surface} = ${contrast.toFixed(2)}:1`);
      }
    }
  }
});

test('the title, positioning and change captions contrast with their actual backgrounds', () => {
  for (const theme of Object.values(THEMES)) {
    for (const [ink, paper] of [
      [theme.ink, theme.skyline.sky], [theme.body, theme.skyline.sky],
      [theme.green, theme.gain], [theme.blue, theme.delta],
    ]) {
      const a = luminance(ink);
      const b = luminance(paper);
      assert.ok((Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 4.5);
    }
  }
});
