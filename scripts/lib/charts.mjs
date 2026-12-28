import { axisLabels } from './radar.mjs';
import { octicon } from './octicons.mjs';
import { day, windowDates } from './config.mjs';
import { date, dot, escapeXml, group, measure, rect, round, text } from './svg.mjs';

const center = { align: 'center' };
const right = { align: 'right' };
const number = n => n.toLocaleString('en-US');
const sum = values => values.reduce((a, b) => a + b, 0);

// Keep the two largest shares and any measured Go share. Combine only the
// remaining entries, in integer tenths, so that the displayed sum is exact.
function languageMix(languages) {
  const ranked = [...languages].sort((a, b) => b.percentage - a.percentage);
  const named = ranked.filter((l, i) => ranked.length <= 3 || i < 2 || l.name === 'Go');
  const other = sum(ranked.filter(l => !named.includes(l)).map(l => l.percentage * 10));
  if (other) named.push({ name: 'Other', percentage: other / 10 });
  return named;
}

const shareLabel = l => `${l.name} ${l.percentage.toFixed(1)}%`;

export function languageSummary(languages) {
  return languageMix(languages).map(shareLabel).join(' · ');
}

// Monotone cubic Hermite interpolation on evenly spaced observations.
// At a plateau the adjacent tangents vanish, avoiding overshoot or false peaks.
export function curve(values, width, height, ceiling) {
  const step = width / Math.max(1, values.length - 1);
  const points = values.map((n, i) => [round(i * step), round(height * (1 - n / Math.max(1, ceiling)))]);
  const slopes = points.slice(1).map(([, y], i) => y - points[i][1]);
  const tangents = points.map((_, i) => {
    const a = slopes[i - 1] ?? 0;
    const b = slopes[i] ?? 0;
    return a * b > 0 ? 2 * a * b / (a + b) : 0;
  });
  let d = 'M' + points[0].join(' ');
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1];
    const [u, v] = points[i];
    d += 'C' + [x + step / 3, y + tangents[i - 1] / 3, u - step / 3, v - tangents[i] / 3, u, v].map(round).join(' ');
  }
  return { d, points };
}

function area(d, width, height, t, weight) {
  return `<path d="${d}V${height}H0Z" fill="url(#area)"/>
    <path d="${d}" fill="none" stroke="${t.blue}" stroke-width="${weight}" stroke-linecap="round"/>`;
}

export function languageBar(languages, width, t, index) {
  if (!Number.isSafeInteger(width) || width < 1) throw new Error('Invalid language bar width');
  const mix = languageMix(languages);
  const title = 'Language composition · ' + mix.map(shareLabel).join(' · ')
    + (mix.length < languages.length ? ' · Full breakdown · ' + languages.map(shareLabel).join(' · ') : '');
  const colors = {
    Python: t.blue, TypeScript: t.slate, Other: t.body, Go: t.accent, Shell: t.green,
    Dockerfile: t.ink, CSS: t.violet, JavaScript: t.muted, HTML: t.grid,
  };
  // Share boundaries in integer tenths, including subpixel end segments.
  // Clip the outside corners once so all internal joins stay straight.
  const height = 7;
  const y = (31 - height) / 2;
  let tenths = 0;
  const segments = mix.map(({ name, percentage }) => {
    const x = width * tenths / 1000;
    const share = percentage * 10;
    if (!Number.isInteger(share) || share <= 0 || !Object.hasOwn(colors, name)) throw new Error('Invalid language share');
    tenths += share;
    return rect(x, y, width * share / 1000, height, colors[name]);
  }).join('');
  if (tenths !== 1000) throw new Error('Incomplete language composition');
  const id = `language-bar-${index}`;
  return `<g data-chart="language-mix"><title>${escapeXml(title)}</title>
    <defs><clipPath id="${id}">${rect(0, y, width, height, '#fff', 1.5)}</clipPath></defs>
    <g clip-path="url(#${id})">${segments}</g></g>`;
}

export function summarize(values) {
  if (values.includes(null)) return { total: null, delta: null };
  return { total: sum(values), delta: sum(values.slice(-4)) - sum(values.slice(-8, -4)) };
}

export function headlineSeries({ headline, github }) {
  if (headline.source === 'CONFIGURED') {
    const dates = windowDates(Date.parse(headline.through) + day);
    return { ...dates, values: headline.weekly, label: headline.metric + ' · Curated', detail: headline.provenance };
  }
  const dates = windowDates(github.generatedAt);
  if (headline.metric === 'commits') {
    return { ...dates, values: github.weeks.map(w => w.commits), label: 'GitHub API', detail: 'Public commits by author date' };
  }
  // Legacy snapshots have only public weekly totals. They identify the
  // profile series exactly when all observed runs belong to that repository.
  const runs = github.profileWeeks ?? github.weeks.map(w => w.runs);
  const verified = github.health && github.health.profileRuns === sum(runs)
    && github.repositories.some(r => r.name.toLowerCase() === github.login.toLowerCase());
  return {
    ...dates, label: 'GitHub Actions', values: verified ? runs : github.weeks.map(() => null),
    detail: verified ? 'Public workflow runs · Profile repository only' : 'Workflow run history unavailable',
  };
}

function trend(values, width, t, start) {
  const height = 126;
  let total = 0;
  const running = [0, ...values.map(n => (total += n))];
  const { d, points } = curve(running, width, height, total);
  const [x, y] = points.at(-1);
  // Give each complete week an inspectable range without drawing extra symbols.
  const weeks = values.map((value, i) => {
    const from = start + i * 7 * day;
    const title = `${date(from)} – ${date(from + 6 * day)} UTC · ${number(value)} this week · ${number(running[i + 1])} cumulative`;
    return `<rect x="${points[i][0]}" y="0" width="${round(points[i + 1][0] - points[i][0])}" height="${height}" fill="transparent"><title>${title}</title></rect>`;
  }).join('');
  return `<g data-chart="cumulative"><title>Cumulative weekly totals · ${running.join(', ')}</title>
    ${[0, .5, 1].map(f => `<path d="M0 ${height * f}h${width}" stroke="${t.grid}" stroke-width="1.35" stroke-dasharray="5 5"/>`).join('')}
    ${area(d, width, height, t, 4)}
    ${dot(x, y, 15, 'url(#glow)')}${dot(x, y, 6.5, t.blue)}${weeks}
  </g>`;
}

function change(delta, headline, compact, t) {
  if (delta === null) return { width: 0, svg: '' };
  const value = delta === 0 ? 'No change' : (delta > 0 ? '+' : '−') + number(Math.abs(delta));
  const unit = headline.source === 'GITHUB_API' && delta
    ? (Math.abs(delta) === 1 ? headline.metric.slice(0, -1) : headline.metric) : '';
  const color = delta > 0 ? t.green : t.blue;
  const label = 'Last 4 weeks vs prior 4';
  const size = compact ? 20 : 18;
  const height = compact ? 38 : 34;
  const pad = 12;
  const valueWidth = Math.min(measure(value, size, 'bold'), compact ? 245 : 310);
  const w = valueWidth + (unit ? 6 + measure(unit, size, 'medium') : 0) + 2 * pad;
  const baseline = height / 2 + size / 3;
  const labelWidth = measure(label, size);
  const wrap = w + pad + labelWidth > (compact ? 330 : 405);
  const svg = rect(0, 0, w, height, delta > 0 ? t.gain : t.delta, height / 2)
    + text(pad, baseline, value, size, color, { face: 'bold', max: valueWidth })
    + (unit ? text(pad + valueWidth + 6, baseline, unit, size, color, { face: 'medium' }) : '')
    + text(wrap ? 0 : w + pad, wrap ? height + size + 4 : baseline, label, size, t.muted);
  return { width: wrap ? Math.max(w, labelWidth) : w + pad + labelWidth, svg, wrap };
}

export function telemetry(card, width, t, compact = false) {
  const symbol = card.headline.source === 'CONFIGURED' ? 'pulse'
    : card.headline.metric === 'runs' ? 'triangle-circle' : 'git-commit';
  const { start, from, through, values, label, detail } = headlineSeries(card);
  const { total, delta } = summarize(values);
  const value = total === null ? 'N/A' : number(total);
  const size = compact ? 70 : 62;
  const badge = change(delta, card.headline, compact, t);
  const offset = Math.min(width - badge.width, measure(value, size, 'bold') + 24);
  // A longer source or a large count can need a line of its own. Keep the
  // bottom of the plot fixed so that dates and project rows never move.
  const below = compact || badge.wrap || measure(detail, 19) > width - offset;
  const valueY = below && !compact ? 92 : 110;
  const badgeY = badge.wrap ? 43 : compact ? 65 : below ? 52 : 59;
  const detailY = compact ? 151 : below ? 124 : 116;
  const chartY = compact ? 186 : 149;
  const dateY = chartY + 155;
  const dateSize = compact ? 21 : 19;
  return `<g data-source="${card.headline.source}">
    <defs>
      <linearGradient id="area" x2="0%" y2="100%">
        <stop stop-color="${t.accent}" stop-opacity=".38"/><stop offset="1" stop-color="${t.accent}" stop-opacity=".015"/>
      </linearGradient>
      <radialGradient id="glow">
        <stop stop-color="${t.blue}" stop-opacity=".62"/><stop offset="1" stop-color="${t.blue}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    ${octicon(symbol, 7, t.blue, 26)}
    ${text(36, 28, label + ' · 12 weeks', compact ? 25 : 22, t.ink, { max: width - 36, face: 'heading' })}
    ${text(-2, valueY, value, size, t.ink, { face: 'bold', max: offset - 21, min: 19 })}
    ${group(offset, badgeY, badge.svg)}
    ${text(below ? 0 : offset, detailY, detail, compact ? 22 : 19, t.muted,
      { max: below ? width : width - offset, min: 16 })}
    ${total === null ? text(0, chartY + 77, 'No verified series for this period', 22, t.muted)
      : group(2, chartY, trend(values, width - 9, t, start))}
    ${text(0, dateY, date(from), dateSize, t.muted)}
    ${total === null ? '' : text(width / 2, dateY, 'Cumulative', dateSize, t.muted, center)}
    ${text(width, dateY, date(through), dateSize, t.muted, right)}
  </g>`;
}

const wrapAxis = [
  ['AI & LLM Systems'], ['ML &', 'Vision'], ['Distributed', 'Backend'],
  ['Realtime', '& Voice'], ['Full-Stack', '& Cloud'],
];

export function radar(axes, width, t, compact = false) {
  if (axes.length !== 5 || axes.some((a, i) => a.label !== axisLabels[i] ||
    !Number.isFinite(a.score) || a.score < 0 || a.score > 100)) throw new Error('Invalid radar axes or values');
  const cx = width / 2;
  const cy = compact ? 153 : 116;
  const radius = compact ? 109 : 72;
  const vertex = (i, fraction) => {
    const angle = i * 2 * Math.PI / axes.length - Math.PI / 2;
    return [round(cx + radius * fraction * Math.cos(angle)), round(cy + radius * fraction * Math.sin(angle))];
  };
  const outer = axes.map((_, i) => vertex(i, 1));
  const data = axes.map((a, i) => vertex(i, a.score / 100));
  const points = coords => coords.map(pair => pair.join(',')).join(' ');
  const rings = [.2, .4, .6, .8, 1].map(k =>
    `<polygon points="${points(axes.map((_, i) => vertex(i, k)))}"/>`).join('');
  const spokes = outer.map(([x, y]) => `<path d="M${cx} ${cy}L${x} ${y}"/>`).join('');
  const labels = outer.map(([x, y], i) => {
    const side = i === 1 || i === 4;
    const dir = Math.sign(x - cx);
    const align = side ? (dir > 0 ? 'left' : 'right') : 'center';
    // Match the mobile ink clearance at the two side vertices. The desktop
    // label already sits close to the left panel edge.
    const gap = compact ? (dir < 0 ? 15 : 13.5) : 10;
    const left = side ? x + dir * gap : cx + dir * width * .19;
    const top = i === 0 ? 24 : side ? y - 2 : y + 29;
    const size = compact ? 22 : 16.5;
    return wrapAxis[i].map((s, j) => text(left, top + j * (size + 4), s, size, t.body, { align })).join('');
  }).join('');
  const pins = data.map(([x, y], i) => {
    const a = axes[i];
    const details = a.matches.flatMap(m => ['GITHUB_API', 'CONFIGURED'].filter(s => m[s].length)
      .map(s => `${m.key} (${s} · ${m[s].join(', ')})`));
    const tip = escapeXml(`${a.label} · ${a.score}% evidence coverage · ${details.join(' / ') || 'No matches'}`);
    return `<g role="img" aria-label="${tip}" data-score="${a.score}"><title>${tip}</title>`
      + dot(x, y, compact ? 5.5 : 4.2, t.blue) + '</g>';
  }).join('');
  return `<g data-chart="radar" data-source="GITHUB_API CONFIGURED" aria-label="Derived evidence coverage">
    <defs><linearGradient id="radar" x2="100%" y2="100%">
      <stop stop-color="${t.violet}"/><stop offset="1" stop-color="${t.blue}"/>
    </linearGradient></defs>
    <g fill="none" stroke="${t.grid}" stroke-width="1.25">${rings}${spokes}</g>
    <polygon points="${points(data)}" stroke="url(#radar)" stroke-linejoin="round" stroke-width="3" fill="url(#radar)" fill-opacity=".23"/>
    ${pins}${labels}</g>`;
}
