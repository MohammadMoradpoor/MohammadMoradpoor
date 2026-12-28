import { round } from './svg.mjs';

const horizonY = 293;
const road = 111;
const saddle = 231;
const far = 1.79;
const near = 1;
const left = 3.5;
const right = .79;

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
  // Keep the tower faces opaque where cables and the deck pass behind them.
  const light = top > road ? 'towerLight' : 'litSteel';
  const underside = bottom > 0 ? `<path d="${line(a, b, c, d)}Z" fill="url(#underside)"/>` : '';
  return `${underside}<path d="${line(a, e, f, b)}Z" fill="url(#${light})"/>
    <path d="${line(b, f, g, c)}Z" fill="url(#steel)"/>
    <path d="${line(b, f, g)}" fill="none" stroke="currentColor"/>`;
}

function tower(z, across) {
  const beams = across === 1 ? solid(z, .5, 211, 221, .005, .5)
    + solid(z, .5, 148, 159, .005, .5) : '';
  return `<g data-tower="${z === far ? 'far' : 'near'}">
    ${solid(z, across, 0, saddle + 1, .008, .092, .7)}
    ${solid(z, across, 0, 8, .012, .135)}
    ${beams && `<g stroke-opacity=".45">${beams}</g>`}</g>`;
}

function cables(across, compact, c) {
  // Sample a parabolic suspension cable in world space. Each quadratic
  // passes through its projected midpoint and ends exactly at a hanger.
  function span(start, end, h1, h2, sag, divisions) {
    const count = compact ? divisions / 2 : divisions;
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
    return `<path d="${curve}" stroke-width="${compact ? 2.7 : 1.85}"/>
      <path d="${hangers}" stroke-width="${compact ? 1.9 : 1.15}" opacity="${across ? .4 : .52}"/>`;
  }
  return `<g data-cables="${across}" fill="none" stroke="${across ? c.wire : c.rim}" opacity="${across ? .52 : .83}">
    ${span(left, far, road, saddle, 17, 14)}
    ${span(far, near, saddle, saddle, 92, 20)}
    ${span(near, right, saddle, road, 17, 8)}
  </g>`;
}

function deck(c, compact) {
  // Extend the approaches into the hills beyond the two cable anchorages.
  const edge = (across, height) => [project(4.35, across, height), project(.7, across, height)];
  const top = edge(0, road);
  const bottom = edge(0, road - 7);
  const rear = edge(1, road - 7);
  return `<g data-deck="span">
    <path data-deck="underside" d="${line(...bottom, rear[1], rear[0])}Z" fill="url(#underside)"/>
    <path data-deck="edge" d="${line(...top, bottom[1], bottom[0])}Z" fill="url(#steel)"/>
    <path d="${line(...rear)}" stroke="${c.wire}" opacity=".38"/>
    <path d="${line(...bottom)}" stroke="${c.wire}" stroke-width="${compact ? 1.6 : 1}" opacity=".65"/>
    <path d="${line(...top)}" stroke="${c.rim}" stroke-width="${compact ? 2.7 : 1.8}" opacity=".86"/>
  </g>`;
}

function bridge(c, compact) {
  return `<g data-scene="bridge" color="${c.rim}" stroke-width="${compact ? 1.55 : .9}" stroke-linecap="round" stroke-linejoin="round">
    <defs><linearGradient id="towerLight" y1="-.18" x2="0" y2="1">
      <stop stop-color="${c.rim}"/><stop offset="1" stop-color="${c.steel}"/>
    </linearGradient></defs>
    ${cables(1, compact, c)}
    ${tower(far, 1)}${tower(near, 1)}
    ${solid(left, .5, 20, road, .035, .54)}
    ${solid(right, .5, 20, road, .012, .54)}
    ${deck(c, compact)}
    ${cables(0, compact, c)}
    ${tower(far, 0)}${tower(near, 0)}
  </g>`;
}

function banks(c) {
  return `<g data-scene="banks" fill="${c.bank}" stroke="url(#waterline)" stroke-width="1.35">
    <path data-bank="left" d="M0 293C133 293 217 286 303 279S426 252 483 261S539 293 605 293"/>
    <path data-bank="right" d="M1040 293C1083 280 1077 210 1115 170S1177 137 1201 125V293"/>
  </g>`;
}

function water(compact) {
  const reflections = [far, near].map(z => [0, 1].map(side => {
    const { x } = project(z, side, 0);
    return `<path transform="translate(${x} 0) scale(${round(1 / z)})" d="M-20 0H20V32H-20Z" fill="url(#reflection)"/>`;
  }).join('')).join('');
  return `<g data-scene="water" fill="none" transform="translate(0 ${horizonY})">
    <path d="M0 0H1200V33H0Z" fill="url(#water)"/>
    ${reflections}
    <path d="M0 0H1200" stroke="url(#waterline)" stroke-width="${compact ? 2.5 : 1.5}"/>
    <g stroke="url(#ripples)" stroke-width="${compact ? 2.5 : 1.45}">
      <path d="M0 8C302 8 402 5 569 8S748 5 883 8S1058 6 1200 8"/>
      <path d="M0 18C279 18 487 22 647 18S884 22 997 18S1116 17 1200 19" opacity=".55"/>
    </g>
  </g>`;
}

export function horizon(compact, theme) {
  const c = theme.skyline;
  return `<defs>
    <radialGradient id="sky">
      <stop stop-color="${c.sky}" stop-opacity=".65"/><stop offset="1" stop-color="${c.sky}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="litSteel" x2="0" y2="1">
      <stop stop-color="${c.rim}"/><stop offset=".4" stop-color="${c.wire}"/><stop offset="1" stop-color="${c.steel}"/>
    </linearGradient>
    <linearGradient id="steel" x2="0" y2="1">
      <stop stop-color="${c.wire}"/><stop offset=".35" stop-color="${c.steel}"/><stop offset="1" stop-color="${c.facet}"/>
    </linearGradient>
    <linearGradient id="underside">
      <stop stop-color="${c.facet}"/><stop offset="1" stop-color="${c.bank}"/>
    </linearGradient>
    <linearGradient id="waterline" gradientUnits="userSpaceOnUse" x1="0" x2="1200">
      <stop stop-color="${c.water}" stop-opacity=".24"/>
      <stop offset=".69" stop-color="${c.water}" stop-opacity=".66"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity=".42"/>
    </linearGradient>
    <linearGradient id="water" x2="0" y2="1">
      <stop stop-color="${c.water}" stop-opacity=".09"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="reflection" cy="0" gradientTransform="scale(1 2)">
      <stop stop-color="${c.rim}" stop-opacity=".38"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="ripples" gradientUnits="userSpaceOnUse" x1="0" x2="1200">
      <stop stop-color="${c.water}" stop-opacity="0"/>
      <stop offset=".7" stop-color="${c.water}" stop-opacity=".39"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <!-- landscape -->
  <g aria-hidden="true" data-scene="bosphorus" transform="${compact ? 'translate(0 100) scale(.5)' : 'scale(1)'}">
    <ellipse cx="890" cy="149" rx="598" ry="176" fill="url(#sky)"/>
    ${bridge(c, compact)}
    ${banks(c)}
    ${water(compact)}
  </g><!-- /landscape -->`;
}
