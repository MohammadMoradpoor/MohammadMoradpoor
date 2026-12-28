import { round } from './svg.mjs';

const horizonY = 293;
const road = 111;
const saddle = 231;
const far = 1.79;
const near = 1;
const left = 3.5;
const right = .79;

// Scale about the midpoint of the front footings at the waterline. Only
// the span, its landings and the reflection centers use this transform.
function bridgeFrame(compact) {
  const scale = compact ? .97 : .95;
  // Halve the gap from the deck's intersection with the right bank to x=1200.
  const shift = (compact ? 52.656 : 53.754) / 2;
  const offsetX = (compact ? 18 : 24) + shift;
  const center = (project(far, 0, 0).x + project(near, 0, 0).x) / 2;
  const dx = round(offsetX + center * (1 - scale));
  const dy = round(horizonY * (1 - scale));
  return {
    transform: `translate(${dx} ${dy}) scale(${scale})`,
    shoreX: x => round(x + shift),
    x: u => round(dx + scale * u),
    y: v => round(dy + scale * v),
  };
}

// A station is camera depth along the span. Across runs from the front
// cable plane (0) to the back (1). Both vanishing points lie on the water.
function project(station, across, height) {
  const offset = across * .062;
  const depth = station + offset;
  return {
    x: round(340 + (615 + 1600 * offset) / depth),
    y: round(horizonY - height / depth),
  };
}

const point = ({ x, y }) => `${x} ${y}`;
const line = (...points) => 'M' + points.map(point).join('L');

// Project each face separately. The narrowing legs, crossbeams and plinths
// meet at the same station, including the undersides visible from the water.
function solid(z, center, bottom, top, halfDepth, halfWidth, taper = 1) {
  function corners(h, scale) {
    const back = z + halfDepth * scale;
    const front = z - halfDepth * scale;
    const a = center - halfWidth * scale;
    const b = center + halfWidth * scale;
    return [project(back, a, h), project(front, a, h), project(front, b, h), project(back, b, h)];
  }
  const [a, b, c, d] = corners(bottom, 1);
  const [e, f, g] = corners(top, taper);
  // Trace the silhouette and keep both faces opaque at cable and deck crossings.
  const underside = bottom > 0 ? `<path d="${line(a, b, c, d)}Z" fill="url(#underside)"/>` : '';
  return `${underside}<path d="${line(a, e, f, b)}Z" fill="url(#litSteel)"/>
    <path d="${line(b, f, g, c)}Z" fill="url(#steel)"/>
    <path d="${line(a, e, f, g, c)}" fill="none" stroke="currentColor"/>`;
}

function tower(z, across) {
  const beams = across === 1 ? solid(z, .5, 211, 221, .005, .5)
    + solid(z, .5, 148, 159, .005, .5) : '';
  return `<g data-tower="${z === far ? 'far' : 'near'}" stroke-opacity="${z === far ? .93 : .86}">
    ${solid(z, across, 0, saddle + 1, .008, .092, .7)}
    ${solid(z, across, 0, 8, .012, .135)}
    ${beams && `<g stroke-opacity=".32">${beams}</g>`}</g>`;
}

function cables(across, compact, c) {
  // Sample a parabolic suspension cable in world space. Each quadratic
  // passes through its projected midpoint and ends exactly at a hanger.
  function span(start, end, h1, h2, sag, divisions) {
    const count = compact ? Math.ceil(divisions / 2) : divisions;
    const station = t => start + (end - start) * t;
    const cable = t => project(station(t), across, h1 + (h2 - h1) * t - 4 * sag * t * (1 - t));
    let a = cable(0);
    let curve = line(a);
    let hangers = '';
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const b = cable(t);
      const mid = cable((i - .5) / count);
      const x = round(2 * mid.x - (a.x + b.x) / 2);
      const y = round(2 * mid.y - (a.y + b.y) / 2);
      curve += `Q${x} ${y} ${point(b)}`;
      if (i < count) hangers += line(b, project(station(t), across, road));
      a = b;
    }
    return `<path d="${curve}" stroke-width="${compact ? 2.6 : 1.7}"/>
      <path d="${hangers}" stroke-width="${compact ? 1.9 : 1.15}" opacity="${across ? .4 : .52}"/>`;
  }
  return `<g data-cables="${across}" fill="none" stroke="${across ? c.wire : c.rim}" opacity="${across ? .5 : .79}">
    ${span(left, far, road, saddle, 17, 11)}
    ${span(far, near, saddle, saddle, 92, 16)}
    ${span(near, right, saddle, road, 17, 6)}
  </g>`;
}

function deck(c, compact) {
  // Extend the approaches into the hills beyond the two cable anchorages.
  const edge = (across, height) => [project(4.35, across, height), project(.7, across, height)];
  const top = edge(0, road);
  const underside = road - 5;
  const bottom = edge(0, underside);
  const rear = edge(1, underside);
  return `<g data-deck="span">
    <path data-deck="underside" d="${line(...bottom, rear[1], rear[0])}Z" fill="url(#underside)"/>
    <path data-deck="edge" d="${line(...top, bottom[1], bottom[0])}Z" fill="url(#steel)"/>
    <path d="${line(...rear)}" stroke="${c.wire}" opacity=".38"/>
    <path d="${line(...bottom)}" stroke="${c.wire}" stroke-width="${compact ? 1.45 : .85}" opacity=".52"/>
    <path d="${line(...top)}" stroke="${c.rim}" stroke-width="${compact ? 2.4 : 1.45}" opacity=".8"/>
  </g>`;
}

function bridge(c, compact, frame) {
  return `<g data-scene="bridge" transform="${frame.transform}" color="${c.wire}" stroke-width="${compact ? 1.35 : .85}" stroke-linecap="round" stroke-linejoin="round">
    ${cables(1, compact, c)}
    ${tower(far, 1)}${tower(near, 1)}
    ${solid(left, .5, 20, road, .035, .54)}
    ${solid(right, .5, 20, road, .012, .54)}
    ${deck(c, compact)}
    ${cables(0, compact, c)}
    ${tower(far, 0)}${tower(near, 0)}
  </g>`;
}

function banks(c, frame) {
  const { shoreX } = frame;
  const landing = (x, y) => `${frame.x(x)} ${frame.y(y)}`;
  return `<g data-scene="banks" fill="${c.bank}" stroke="url(#waterline)" stroke-width="1.35">
    <path data-bank="left" d="M0 293C133 293 217 286 303 279S${landing(426, 252)} ${landing(483, 261)}S${landing(539, 293)} ${shoreX(617)} 293"/>
    <path data-bank="right" d="M${shoreX(1052)} 293C${shoreX(1095)} 280 ${landing(1077, 210)} ${landing(1115, 170)}C${landing(1147, 136)} ${shoreX(1181)} 136 ${shoreX(1201)} 130V293"/>
  </g>`;
}

function water(compact, frame) {
  const reflections = [far, near].map(z => [0, 1].map(side => {
    const { x } = project(z, side, 0);
    return `<path transform="translate(${frame.x(x)} 0) scale(${round(1 / z)})"
      d="M-15 0C-14 5 -4 6 -8 11S-9 19 -3 26H8C2 20 0 16 6 12S13 6 15 0Z" fill="url(#reflection)"/>`;
  }).join('')).join('');
  return `<g data-scene="water" fill="none" transform="translate(0 ${horizonY})">
    <path d="M0 0H1200V33H0Z" fill="url(#water)"/>
    ${reflections}
    <path d="M0 0C120 5 197 -1 332 2S518 0 617 0C665 0 683 1 738 0S816 4 876 2S936 -1 967 0S1015 0 1052 0S1144 5 1200 1"
      stroke="url(#waterline)" stroke-width="${compact ? 2.15 : 1.25}"/>
    <g stroke="url(#ripples)">
      <path d="M0 12C128 19 233 3 363 9S525 14 600 9S720 5 798 10S901 5 982 7S1105 17 1200 9"
        stroke-width="${compact ? 2.4 : 1.45}"/>
      <path d="M0 24C159 14 307 30 477 21S646 13 737 19S887 11 987 16S1108 21 1200 17"
        stroke-width="${compact ? 2 : 1.2}" opacity=".68"/>
      <path d="M0 30C174 25 334 34 497 28S676 21 776 27S938 20 1048 24S1130 29 1200 28"
        stroke-width="${compact ? 1.8 : 1}" opacity=".38"/>
    </g>
  </g>`;
}

export function horizon(compact, theme) {
  const c = theme.skyline;
  const frame = bridgeFrame(compact);
  return `<defs>
    <radialGradient id="sky">
      <stop stop-color="${c.sky}" stop-opacity=".65"/><stop offset="1" stop-color="${c.sky}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="litSteel" y1="-.84" x2="0" y2="1">
      <stop stop-color="${c.wire}"/><stop offset="1" stop-color="${c.steel}"/>
    </linearGradient>
    <linearGradient id="steel" x2="0" y2="1">
      <stop stop-color="${c.steel}"/><stop offset="1" stop-color="${c.facet}"/>
    </linearGradient>
    <linearGradient id="underside">
      <stop stop-color="${c.facet}"/><stop offset="1" stop-color="${c.bank}"/>
    </linearGradient>
    <linearGradient id="waterline" gradientUnits="userSpaceOnUse" x1="0" x2="1200">
      <stop stop-color="${c.water}" stop-opacity=".04"/>
      <stop offset=".69" stop-color="${c.water}" stop-opacity=".56"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity=".24"/>
    </linearGradient>
    <linearGradient id="water" x2="0" y2="1">
      <stop stop-color="${c.water}" stop-opacity="0"/>
      <stop offset=".24" stop-color="${c.water}" stop-opacity=".07"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="reflection" x2="0" y2="1">
      <stop stop-color="${c.wire}" stop-opacity=".18"/>
      <stop offset=".5" stop-color="${c.water}" stop-opacity=".062"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="ripples" gradientUnits="userSpaceOnUse" x1="0" x2="1200">
      <stop stop-color="${c.water}" stop-opacity="0"/>
      <stop offset=".28" stop-color="${c.water}" stop-opacity=".17"/>
      <stop offset=".7" stop-color="${c.water}" stop-opacity=".37"/>
      <stop offset=".92" stop-color="${c.water}" stop-opacity=".065"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <!-- landscape -->
  <g aria-hidden="true" data-scene="bosphorus" transform="${compact ? 'translate(0 100) scale(.5)' : 'scale(1)'}">
    <ellipse cx="890" cy="149" rx="598" ry="176" fill="url(#sky)"/>
    ${bridge(c, compact, frame)}
    ${banks(c, frame)}
    ${water(compact, frame)}
  </g><!-- /landscape -->`;
}
