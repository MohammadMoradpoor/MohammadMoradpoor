import { group, round } from './svg.mjs';

// The two edges and underside of the deck converge at the same point on the
// horizon. The hill crests meet the underside, including its changing depth.
const horizonY = 293;
const distance = x => x - 448;
const back = x => round(horizonY - distance(x) * .214);
const front = x => round(horizonY - distance(x) * .2);
const base = x => round(horizonY - distance(x) * .189);
const left = 586;
const right = 1126;
// Seen obliquely, the opposite corners meet the banks at different points.
const leftBack = left - 14;
const rightBack = right + 26;
const far = { x: 701, height: 111 };
const near = { x: 958, height: 224 };

function banks(c) {
  return `<g data-scene="banks" fill="${c.bank}" stroke-linejoin="round">
    <path data-bank="left" d="M122 293C268 293 351 282 411 273S490 245 534 254Q557 259 ${leftBack} ${back(leftBack)}
      L${left} ${base(left)}Q609 274 618 283T649 293" stroke="url(#waterline)" stroke-width="1.25"/>
    <path data-bank="right" d="M1017 293C1046 282 1053 258 1076 234S1099 192 ${right} ${base(right)}
      L${rightBack} ${back(rightBack)}Q1176 128 1201 126V293" stroke="${c.wire}" stroke-opacity=".63" stroke-width="1.25"/>
  </g>`;
}

// Each tower is a pair of posts. The nearer one occludes the road surface.
function post(tower, side) {
  const { x, height } = tower;
  const scale = height / near.height;
  return {
    x: round(x + side * 23 * scale),
    y: round(horizonY - height - side * 6 * scale),
    scale,
  };
}

function pier({ x, y, scale }, c) {
  const foot = round((horizonY - y) / scale);
  return `<g transform="translate(${x} ${y}) scale(${round(scale)})" stroke-width="1.25">
    <path d="M-7 ${foot}L-5 3L0 0L5 3L7 ${foot}Z" fill="${c.steel}"/>
    <path d="M-7 ${foot}L-5 3L0 0L-1 ${foot}Z" fill="${c.facet}" stroke="none"/>
    <path d="M-1 ${foot}L0 1" stroke="${c.rim}" opacity=".6"/>
    <path d="M-10 ${foot}h20" stroke-width="2"/>
  </g>`;
}

function crossbeams(tower, c) {
  const { x, height } = tower;
  return `<g transform="translate(${x} ${horizonY - height}) scale(${round(height / near.height)})">
    <path d="M-23 12L23 0V7L-23 19Z M-23 74L23 66V76L-23 84Z" fill="${c.steel}"/>
    <path d="M-18 20L18 55M-18 61L17 11" opacity=".48"/>
  </g>`;
}

function span(a, b, sag, count, edge) {
  const mid = round((a.x + b.x) / 2);
  const control = round((a.y + b.y) / 2 + 2 * sag);
  const cable = `M${a.x} ${a.y}Q${mid} ${control} ${b.x} ${b.y}`;
  let hangers = '';
  for (let i = 1; i < count; i++) {
    const t = i / count;
    const x = round(a.x + t * (b.x - a.x));
    const y = round(a.y * (1 - t) ** 2 + 2 * control * t * (1 - t) + b.y * t ** 2);
    if (y < edge(x)) hangers += `M${x} ${y}V${edge(x)}`;
  }
  return `<path d="${cable}" stroke-width="1.45"/><path d="${hangers}" stroke-width="1" opacity=".54"/>`;
}

function cables(side, compact) {
  const edge = side === -1 ? back : front;
  const start = side === -1 ? leftBack : left;
  const end = side === -1 ? rightBack : right;
  const a = post(far, side);
  const b = post(near, side);
  const counts = compact ? [4, 10, 6] : [8, 20, 10];
  if (side === -1) {
    // Keep the rear cable visible without doubling the density of hangers.
    for (let i = 0; i < counts.length; i++) counts[i] /= 2;
  }
  return `<g opacity="${side === -1 ? .56 : .96}">
    ${span({ x: start, y: edge(start) }, a, 10, counts[0], edge)}
    ${span(a, b, 66, counts[1], edge)}
    ${span(b, { x: end, y: edge(end) }, 10, counts[2], edge)}
  </g>`;
}

function bridge(c, compact) {
  return `<g data-scene="bridge" opacity=".81" fill="none" stroke="${c.wire}" stroke-linecap="round" stroke-linejoin="round">
    ${cables(-1, compact)}
    ${crossbeams(far, c)}${crossbeams(near, c)}
    ${pier(post(far, -1), c)}${pier(post(near, -1), c)}
    <path data-deck="surface" d="M${leftBack} ${back(leftBack)}L${rightBack} ${back(rightBack)}L${right} ${front(right)}L${left} ${front(left)}Z" fill="${c.steel}"/>
    <path data-deck="edge" d="M${leftBack} ${back(leftBack)}L${left} ${base(left)}L${right} ${base(right)}L${rightBack} ${back(rightBack)}
      L${right} ${front(right)}L${left} ${front(left)}Z" fill="${c.facet}"/>
    <path d="M${left} ${front(left)}L${right} ${front(right)}" stroke="${c.rim}" stroke-width="1.4"/>
    ${cables(1, compact)}
    ${pier(post(far, 1), c)}${pier(post(near, 1), c)}
  </g>`;
}

function water(c, compact) {
  return `<g data-scene="water" fill="none" stroke-linecap="round" stroke-width="${compact ? 2 : 1.3}">
    <path d="M0 293H1200" stroke="url(#waterline)"/>
    <g stroke="${c.water}">
      <path d="M354 301q23 -2 51 0t38 0 M568 299h57 M665 301q18 -2 39 0t43 0 M895 299h28 M933 301h57 M1064 300h55" opacity=".43"/>
      <path d="M476 307q27 -3 53 0t56 0 M696 308h29 M769 306q26 3 50 0t44 0 M914 307h42 M995 309q32 -3 53 0t34 0 M1143 306h39" opacity=".36"/>
      <path d="M266 313q18 2 42 0t36 0 M578 315h27 M641 315q33 -3 56 0t44 0 M836 316h32 M954 315h31" opacity=".29"/>
      <path d="M433 321h48 M731 323q19 -2 43 0t45 0 M885 322q24 2 47 0t38 0 M1034 323h44" opacity=".2"/>
    </g>
  </g>`;
}

const gull = '<path d="M-25 -10Q-9 -7 0 3Q8 -6 24 -8Q10 -3 3 7L8 9Q1 12 -9 8L-3 6Q-10 -3 -25 -10Z"/>';

export function horizon(compact, theme) {
  const c = theme.skyline;
  return `<defs>
    <radialGradient id="sky">
      <stop stop-color="${c.sky}" stop-opacity=".36"/><stop offset="1" stop-color="${c.sky}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="waterline" gradientUnits="userSpaceOnUse" x1="0" x2="1200">
      <stop stop-color="${c.water}" stop-opacity="0"/>
      <stop offset=".55" stop-color="${c.water}" stop-opacity=".59"/>
      <stop offset="1" stop-color="${c.water}" stop-opacity=".4"/>
    </linearGradient>
  </defs>
  <!-- landscape -->
  <g aria-hidden="true" data-scene="bosphorus" transform="${compact ? 'translate(0 100) scale(.5)' : 'scale(1)'}">
    <ellipse cx="944" cy="132" rx="659" ry="194" fill="url(#sky)"/>
    ${banks(c)}
    ${water(c, compact)}
    ${bridge(c, compact)}
    <g fill="${c.rim}" data-scene="gulls">
      ${group(850, 102, gull)}
      <g transform="translate(788 133) scale(.78) rotate(18)">${gull}</g>
    </g>
  </g><!-- /landscape -->`;
}
