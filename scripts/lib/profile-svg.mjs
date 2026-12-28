import { headlineSeries, languageBar, languageSummary, radar, summarize, telemetry } from './charts.mjs';
import { horizon } from './horizon.mjs';
import { windowDates } from './config.mjs';
import { deriveRadar } from './radar.mjs';
import { primaryMarks, platformMarks } from './toolchain-marks.mjs';
import { octicon } from './octicons.mjs';
import { THEMES } from './theme.mjs';
import { checkSvg } from './bounds.mjs';
import { date, escapeXml, group, measure, rect, text } from './svg.mjs';

export const layouts = {
  desktop: { width: 1200, height: 1568, margin: 50, gridY: 361, projectsY: 755, panelY: 361, panelWidth: 340, panelHeight: 853, footerY: 1253 },
  mobile: { width: 600, height: 2732, margin: 28, gridY: 287, projectsY: 716, panelY: 1265, panelWidth: 544, panelHeight: 888, footerY: 2194 },
};

const right = { align: 'right' };
const heading = { face: 'heading', tracking: -.55 };
// Three physical pixels in the 2× PNG keep dividers visible after downsampling.
const hairline = 1.5;

function identity(p, { width, margin: x }, compact, t) {
  const available = compact ? width - x * 2 : 640;
  const split = p.name.indexOf(' ');
  const first = split === -1 ? p.name : p.name.slice(0, split);
  const last = split === -1 ? '' : p.name.slice(split + 1);
  const size = compact ? 40 : 53;
  const y = compact ? 63 : 100;
  const advance = measure(first, size, 'bold', -1.6);
  const gap = compact ? 11 : 14;
  return horizon(compact, t)
    + `<g aria-label="${escapeXml(p.name)}." data-source="CONFIGURED" transform="translate(0 ${compact ? -3 : -6})">`
    + text(x - 2, y, first, size, t.ink, { face: 'bold', tracking: -1.6, max: available })
    + text(x + advance + gap, y, last + '.', size + 4, t.ink,
      { face: 'serif', tracking: -1, max: available - advance - gap, min: 32 })
    + text(x, compact ? 105 : 142, p.positioning, compact ? 20 : 22.5, t.body,
      { max: available, tracking: compact ? -.4 : -.25, min: compact ? 19 : 20 })
    + group(x, compact ? 152 : 199, primaryMarks(p.stack, t, compact)) + '</g>';
}

function projects(p, width, compact, t) {
  const rowHeight = compact ? 132 : 115;
  const mix = width - (compact ? 62 : 216);
  const rows = p.projects.map((project, i) => {
    const { name, focus, languages, commit, architecture } = project;
    const label = languageSummary(languages);
    const x = compact ? 0 : 44;
    const detail = escapeXml(`${name} · Private · ${architecture.runtime} · ${architecture.summary}`);
    const body = `<title>${detail}</title>`
      + rect(0, 0, width, hairline, t.line)
      + octicon(['repo', 'unmute', 'file'][i], compact ? 21 : 19, t.blue, 26)
      + text(44, compact ? 44 : 40, name, compact ? 27 : 22, t.ink, { face: 'heading' })
      + text(x, compact ? 82 : 69, focus, compact ? 22 : 19, t.muted, { max: mix - x - 64 })
      + text(x, compact ? 115 : 96, label, compact ? 22 : 19, t.muted,
        { max: width - x - (compact ? 0 : 156), min: 15.5 })
      + group(mix - 47, compact ? 53 : 32, languageBar(languages, 94, t, i))
      + text(width, compact ? 40 : 54, date(commit), compact ? 21 : 19, t.muted, right);
    return group(0, rowHeight * i, body, 'data-row="project" data-source="CONFIGURED"');
  }).join('');
  const end = rowHeight * p.projects.length;
  const titles = p.projects.map(row => row.architecture.title);
  const lines = compact ? [titles.slice(0, 2).join(' · '), titles[2]] : [titles.join(' · ')];
  return text(0, -21, 'Top projects', compact ? 31 : 26, t.ink, heading)
    + text(compact ? width : mix, compact ? -24 : -21, 'Curated language mix', compact ? 21 : 18, t.muted,
      compact ? right : { align: 'center' })
    + (compact ? '' : text(width, -21, 'Commit date', 18, t.muted, right))
    + rows
    + text(0, end + 47, 'Runtime Architecture', compact ? 25 : 22, t.ink, heading)
    + lines.map((s, i) => text(0, end + 80 + i * 33, s, compact ? 22 : 19.5, t.muted, { max: width })).join('');
}

function activityHeading({ activity }) {
  if (!activity) return ['Public activity', 'Past 12 weeks'];
  const scope = activity.coverage === 'public_private' ? 'Public + private' : 'Accessible repositories';
  return ['Engineering activity', scope + ' · 12 weeks'];
}

export function publicActivity({ repositories, weeks, health, generatedAt, activity }) {
  const workflows = repositories.some(r => r.workflows === null) ? null
    : repositories.reduce((sum, r) => sum + r.workflows, 0);
  const outcomes = activity ?? health;
  const passed = !outcomes ? null : outcomes.completed ? `${outcomes.passed}/${outcomes.completed}` : '–';
  const { from, through } = windowDates(generatedAt);
  const period = `${date(from)} – ${date(through)} UTC`;
  if (activity) {
    return [
      ['commit', 'Commits', activity.commits, 'Personal GitHub commit contributions · ' + period],
      ['pr', 'Pull requests', activity.pullRequests, 'Personal pull request contributions · ' + period],
      ['workflow', 'Active workflows', activity.workflows, 'Owned repositories at refresh · ' + date(generatedAt) + ' UTC'],
      ['check', 'Runs passed', passed, 'Owned repositories · successful / completed runs created · ' + period],
    ];
  }
  return [
    ['commit', 'Commits', summarize(weeks.map(w => w.commits)).total, 'Public commits by author date · ' + period],
    ['pr', 'PRs', summarize(weeks.map(w => w.pullRequests)).total, 'Public pull requests opened · ' + period],
    ['workflow', 'Active workflows', workflows, 'Active workflow definitions at refresh · ' + date(generatedAt) + ' UTC'],
    ['check', 'Runs passed', passed, 'Successful / completed runs created · ' + period],
  ];
}

function activityIcon(shape, value, health) {
  if (value === null) return 'question';
  if (shape === 'check') {
    if (!health.completed) return 'dash';
    return health.passed ? 'check-circle' : 'x-circle';
  }
  return { commit: 'git-commit', pr: 'git-pull-request', workflow: 'workflow' }[shape];
}

function inventory({ repositories }) {
  const languages = new Set(repositories.flatMap(r => r.languages));
  return [[repositories.length, 'Public repositories'], [languages.size, 'Public languages']];
}

function metrics(p, { panelWidth: w, panelHeight: h }, compact, t, axes) {
  const pad = 29;
  const inner = w - 2 * pad;
  const line = y => rect(pad, y, inner, hairline, t.line);
  const numbers = inventory(p.github).map(([n, label], i) => {
    const x = pad + (compact ? i * (inner / 2 + 10) : 0);
    const y = compact ? 132 : 112 + 95 * i;
    return text(x - 2, y, n, compact ? 50 : 45, t.ink, { face: 'bold' })
      + text(x, y + (compact ? 34 : 29), label, compact ? 22 : 19, t.muted);
  }).join('');
  const radarY = compact ? 205 : 266;
  const activityY = compact ? 603 : 578;
  const [title, scopeLabel] = activityHeading(p.github);
  const stacked = compact && p.github.activity;
  const list = publicActivity(p.github).map(([shape, label, n, scope], i) => {
    const y = (compact ? 704 : 695) + i * (compact ? 48 : 41);
    const size = compact ? 25 : 19;
    const valueWidth = inner - (compact ? 36 : 31) - measure(label, size) - 10;
    const value = n ?? 'N/A';
    const wide = measure(value, 15, 'bold') > valueWidth;
    const description = `${scope} · ${n === '–' ? 'No completed runs' : n ?? 'Unavailable'}`;
    const symbol = activityIcon(shape, n, p.github.activity ?? p.github.health);
    return group(pad, y, `<title>${description}</title>` + octicon(symbol, compact ? -21 : -17, t.muted, compact ? 24 : 21)
      + text(compact ? 36 : 31, 0, label, size, t.muted)
      + text(inner, wide ? (compact ? 20 : 17) : 0, value, wide ? (compact ? 18 : 15) : size,
        t.ink, { face: 'bold', ...right, max: wide ? inner : valueWidth, min: wide ? 13 : 15 }),
    `aria-label="${description}"`);
  }).join('');
  return `<g data-panel="capability">
    <defs><linearGradient id="surface" x2="100%" y2="100%">
      <stop stop-color="${t.panel}"/><stop offset="1" stop-color="${t.raised}"/>
    </linearGradient></defs>
    <g stroke-width="${compact ? 2 : hairline}">${rect(0, 0, w, h, 'url(#surface)', 16, t.grid)}</g>
    ${text(pad, compact ? 54 : 49, 'Capability & Metrics', compact ? 30 : 22, t.ink, { ...heading, max: inner })}
    <g data-source="GITHUB_API">${numbers}</g>
    ${line(radarY)}
    ${text(pad, radarY + (compact ? 46 : 36), 'Capability Radar', compact ? 27 : 22, t.ink, heading)}
    ${text(compact ? w - pad : pad, radarY + (compact ? 46 : 61), 'Project evidence coverage',
      compact ? 21 : 18, t.muted, compact ? right : {})}
    ${group(0, radarY + 65, radar(axes, w, t, compact))}
    ${line(activityY)}
    <g data-source="GITHUB_API">
      ${text(pad, activityY + (stacked ? 39 : compact ? 52 : 46), title, compact ? 29 : 22, t.ink, heading)}
      ${text(compact && !stacked ? w - pad : pad, activityY + (stacked ? 68 : compact ? 52 : 72),
        scopeLabel, compact ? 21 : 19, t.muted, { ...(compact && !stacked ? right : {}), max: inner })}
      ${list}
    </g></g>`;
}

function footer(p, width, compact, t) {
  const half = width / 2;
  const cell = compact ? width : half - 30;
  const handle = '@' + p.username;
  const sources = 'Verified GitHub API + Curated Telemetry';
  const provenance = handle + ' · ' + sources;
  const refreshed = (p.github.stale ? 'Stale · ' : 'Refreshed ') + date(p.github.generatedAt);
  const credits = compact
    ? group(0, 0, text(0, 475, handle, 21, t.muted, { max: width / 2 })
      + text(width, 475, refreshed, 21, t.muted, right)
      + text(0, 510, sources, 22, t.muted), `aria-label="${provenance}"`)
    : text(0, 293, provenance, 18.5, t.muted, { max: width - 265 })
      + text(width, 293, refreshed, 18.5, t.muted, right);
  return rect(0, compact ? 1 : 2, width, hairline, t.line)
    + text(0, 57, 'Platform stack & production tooling', compact ? 31 : 26, t.ink, { ...heading, max: width })
    + (compact ? '' : rect(half - hairline / 2, 84, hairline, 138, t.line))
    + [['AI & Machine Learning', p.stack.ai], ['Infrastructure & Cloud', p.stack.infrastructure]]
      .map(([label, tools], i) => group(compact ? 0 : (half + 30) * i, compact ? 110 + i * 166 : 104,
        text(0, 0, label, compact ? 24 : 21, t.muted, { max: cell })
        + group(0, compact ? 61 : 48, platformMarks(tools, cell, t, compact)), 'data-source="CONFIGURED"')).join('')
    + rect(0, compact ? 435 : 256, width, hairline, t.line)
    + credits;
}

// The outer SVG is a single accessible image. Include the numbers that
// would otherwise be available only in outlines or individual tooltips.
function description(p, axes) {
  const { label, detail, values, from, through } = headlineSeries(p);
  const { total, delta } = summarize(values);
  const counts = inventory(p.github).map(([n, name]) => `${name} ${n}`).join(', ');
  const activity = publicActivity(p.github).map(([, name, n]) => `${name} ${n ?? 'N/A'}`).join(', ');
  const projects = p.projects.map(row => `${row.name}, ${languageSummary(row.languages)}, commit ${date(row.commit)}`);
  return [
    p.positioning,
    `${label}, ${date(from)} to ${date(through)} UTC. ${detail}. Total ${total ?? 'N/A'}.`,
    delta === null ? '' : `Last four weeks compared with the preceding four, ${delta > 0 ? '+' : ''}${delta}.`,
    `${p.github.stale ? 'Stale ' : ''}GitHub snapshot ${date(p.github.generatedAt)} UTC. ${counts}.`,
    p.github.activity ? activityHeading(p.github).join('. ') + '. Personal contributions and owned repository automation.' : '',
    activity + '.',
    'Private language shares and commit dates are curated. Each stacked bar shows a project’s language composition, independent of time.',
    ...projects.map(line => line + '.'),
    'The radar measures coverage of five checks per axis using public repository metadata and curated project evidence.',
    axes.map(a => `${a.label} ${a.score}%`).join(', ') + '.',
  ].filter(Boolean).join(' ');
}

/** @param {import('./config.mjs').Profile & {github: import('./config.mjs').Snapshot}} p */
export function renderProfileSvg(p, { compact = false, theme = 'dark' } = {}) {
  const t = THEMES[theme];
  const layout = compact ? layouts.mobile : layouts.desktop;
  const { margin, width, height, gridY, projectsY, panelY, panelWidth, footerY } = layout;
  const inner = width - margin * 2;
  const left = compact ? inner : inner - panelWidth - 48;
  const axes = deriveRadar(p);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title" aria-describedby="description">
  <title id="title">${escapeXml(p.name)} · Engineering telemetry</title>
  <desc id="description">${escapeXml(description(p, axes))}</desc>
  ${rect(0, 0, width, height, t.paper)}
  ${identity(p, layout, compact, t)}
  ${group(margin, gridY, telemetry(p, left, t, compact))}
  ${group(margin, projectsY, projects(p, left, compact, t))}
  ${group(width - margin - panelWidth, panelY, metrics(p, layout, compact, t, axes))}
  ${group(margin, footerY, footer(p, inner, compact, t))}
</svg>`;
  checkSvg(svg, { width, height });
  return svg;
}
