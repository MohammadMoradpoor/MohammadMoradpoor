import { readFileSync } from 'node:fs';
import { group, round, text } from './svg.mjs';

// Keep each complete upstream file isolated. Several SVGs use the same CSS
// class or clip IDs, and some have intrinsic dimensions instead of a viewBox.
function local(file) {
  const bytes = readFileSync(new URL('../../assets/toolchain/' + file, import.meta.url));
  return `data:image/svg+xml;base64,${bytes.toString('base64')}`;
}

const themed = name => ({ light: local(name + '-light.svg'), dark: local(name + '-dark.svg') });
const marks = {
  Python: local('python.svg'),
  Go: local('go.svg'),
  TypeScript: local('typescript.svg'),
  Temporal: themed('temporal'),
  MCP: themed('mcp'),
  PyTorch: local('pytorch.svg'),
  LiveKit: themed('livekit'),
  LangChain: themed('langchain'),
  Qdrant: local('qdrant.svg'),
  Linux: local('linux.svg'),
  AWS: themed('aws'),
  Docker: local('docker.svg'),
  Kubernetes: local('kubernetes.svg'),
};

// Sizes refer to the visible symbol. Account for the transparent margins of
// the full artboards by moving and scaling the entire source, with no crop.
const optical = {
  Go: 1.8, TypeScript: .92, Temporal: 1.1, MCP: .98,
  PyTorch: 1.05, LiveKit: .91, LangChain: .98, Qdrant: 1.02,
  Linux: 1.06, AWS: 1.34, Kubernetes: 1.04,
};
const artboards = {
  // Scale and center the snakes while retaining the PSF's original shadow.
  Python: { scale: 134.67 / 111.16, dy: 11.14 / 111.16 },
  Temporal: { scale: 1200 / 386, dx: 16.51 / 386, dy: 15 / 386 },
  MCP: { scale: 180 / 172.58, width: 155.15 / 172.58 },
};

function artwork(name, size, t) {
  const source = marks[name][t.marks.variant] ?? marks[name];
  const { scale = 1, dx = 0, dy = 0, width = 1 } = artboards[name] ?? {};
  const symbol = size * (optical[name] ?? 1);
  const box = round(symbol * scale);
  const x = round(symbol * dx - box / 2);
  const y = round(symbol * dy - box / 2);
  const svg = `<title>${name}</title><image x="${x}" y="${y}" width="${box}" height="${box}"
    preserveAspectRatio="xMidYMid meet" xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="${source}"/>`;
  const attrs = `data-tool="${name}" role="img" aria-label="${name}"`;
  return { width: symbol * width, at: (cx, cy = 0) => group(cx, cy, svg, attrs) };
}

export function primaryMarks({ primary, infrastructure }, t, compact) {
  // Repeat the two container tools in the strip without duplicating the
  // configured inventory. Use visible widths, including Go's speed lines.
  const containers = infrastructure.filter(name => name === 'Docker' || name === 'Kubernetes');
  const tools = primary.toSpliced(3, 0, ...containers);
  const size = compact ? 35 : 40;
  const gap = compact ? 14 : 22;
  let left = 0;
  return tools.map(name => {
    const mark = artwork(name, name === 'Docker' ? size * 1.3 : size, t);
    const svg = mark.at(left + mark.width / 2);
    left += mark.width + gap;
    return svg;
  }).join('');
}

export function platformMarks(tools, width, t, compact) {
  const cell = width / tools.length;
  // Leave half a Docker symbol width above its caption, while keeping
  // its height at least 24 px at 320 px mobile and 864 px desktop.
  const center = compact ? -18 : -10.5;
  return tools.map((name, i) => {
    const x = cell * (i + .5);
    const size = name === 'Docker' ? (compact ? 64 : 50) : (compact ? 48 : 45);
    return artwork(name, size, t).at(x, center)
      + text(x, compact ? 58 : 49, name, compact ? 21 : 19, t.ink, { align: 'center', max: cell - 6 });
  }).join('');
}
