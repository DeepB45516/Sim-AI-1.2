import type { NpcId } from '../missions/types';
import type { DeviceStatus } from '../types';
import { drawCharacter, LOOKS, OUTLINE } from './characters';
import { COLS, CORRIDORS, ENTRANCE, FURNITURE, GRID, NPC_SPOTS, ROOMS, ROWS, TILE, WORLD_H, WORLD_W, type Furniture } from './map';

const SS = 2; // static layer supersampling for crisp zoom
const OL = OUTLINE;
const LINE = 'rgba(20,16,30,.78)';

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
/** Cartoon box: flat fill, optional lighter top face, darker bottom lip, thick outline. */
function box(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, top?: string, lip?: string, lw = 1.3) {
  rr(c, x, y, w, h, r);
  if (top || lip) {
    // lit from above: light top face blends into the base colour, darker front lip
    const g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, top ?? fill); g.addColorStop(Math.min(0.45, 7 / Math.max(h, 1)), top ?? fill);
    g.addColorStop(Math.min(0.6, 9 / Math.max(h, 1)), fill); g.addColorStop(lip ? 0.78 : 1, fill); g.addColorStop(1, lip ?? fill);
    c.fillStyle = g;
  } else c.fillStyle = fill;
  c.fill();
  if (top && h > 6) { c.save(); rr(c, x, y, w, h, r); c.clip(); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x, y, w, 1.2); c.restore(); }
  rr(c, x, y, w, h, r); c.strokeStyle = LINE; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
}
function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, lw = 1.1) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); if (lw) { c.strokeStyle = LINE; c.lineWidth = lw; c.stroke(); }
}
/** soft, blurred contact shadow (static layer is supersampled, so blur is scaled by SS) */
function dropShadow(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 6) {
  c.save();
  c.shadowColor = 'rgba(5,4,12,.55)'; c.shadowBlur = 9 * SS; c.shadowOffsetY = 4 * SS; c.shadowOffsetX = 1 * SS;
  c.fillStyle = 'rgba(5,4,12,.35)'; rr(c, x + 1, y + 2, w, h, r); c.fill();
  c.restore();
}

const accentFor = (cell: string | undefined) => ROOMS.find(r => r.id === cell)?.accent ?? (cell === 'corridor' || cell === 'door' || cell === 'entrance' ? '#14b8a6' : null);

/* ---------------- static layer ---------------- */
let STATIC: HTMLCanvasElement | null = null;
let BUILD: { cv: HTMLCanvasElement; steps: Generator<void, void, void> } | null = null;
/* The floor plan never changes during play, so it is painted once and shared (intro, game, restarts).
 * Painting it takes a noticeable moment; callers prepare it while nothing is animating (e.g. behind a fade). */
function startBuild() {
  if (!BUILD) {
    const cv = document.createElement('canvas');
    cv.width = WORLD_W * SS; cv.height = WORLD_H * SS;
    const c = cv.getContext('2d')!;
    BUILD = { cv, steps: paintStatic(c) };
  }
  return BUILD;
}
/** The finished floor plan, painting whatever is left in one go if needed. */
export function buildStaticLayer(): HTMLCanvasElement {
  if (STATIC) return STATIC;
  const b = startBuild();
  while (!b.steps.next().done) { /* paint the rest */ }
  STATIC = b.cv; BUILD = null;
  return STATIC;
}
function* paintStatic(c: CanvasRenderingContext2D): Generator<void, void, void> {
  c.scale(SS, SS);
  c.fillStyle = '#0a0d18'; c.fillRect(0, 0, WORLD_W, WORLD_H);

  /* floors */
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    yield;
    const cell = GRID[y][x];
    if (cell === 'wall') continue;
    const room = ROOMS.find(r => r.id === cell);
    const px = x * TILE, py = y * TILE;
    const style = room?.style;
    if (style === 'wood') {
      // warm wood planks with dark seams
      c.fillStyle = room!.floor[(y + (x >> 1)) % 2]; c.fillRect(px, py, TILE, TILE);
      c.strokeStyle = 'rgba(60,35,15,.18)'; c.lineWidth = 0.7;
      for (let i = 0; i < 3; i++) { const gy = py + 7 + i * 9 + ((x * 7 + y * 3 + i * 5) % 4); c.beginPath(); c.moveTo(px, gy); c.bezierCurveTo(px + 10, gy - 1.5, px + 20, gy + 1.5, px + TILE, gy); c.stroke(); }
      c.fillStyle = 'rgba(255,240,220,.05)'; c.fillRect(px, py + 1, TILE, 2);
      c.fillStyle = 'rgba(30,18,8,.35)'; c.fillRect(px, py + TILE - 1, TILE, 1);
      if ((x + y * 3) % 4 === 0) c.fillRect(px + TILE - 1, py, 1, TILE);
    } else if (style === 'carpet') {
      // carpet tiles laid in alternating directions
      c.fillStyle = room!.floor[(x + y) % 2]; c.fillRect(px, py, TILE, TILE);
      c.strokeStyle = 'rgba(255,255,255,.045)'; c.lineWidth = 0.8;
      for (let i = 4; i < TILE; i += 5) { c.beginPath(); (x + y) % 2 ? (c.moveTo(px + i, py + 1), c.lineTo(px + i, py + TILE - 1)) : (c.moveTo(px + 1, py + i), c.lineTo(px + TILE - 1, py + i)); c.stroke(); }
      c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(px, py + TILE - 1, TILE, 1); c.fillRect(px + TILE - 1, py, 1, TILE);
    } else if (style === 'tile') {
      // glazed cafeteria tiles with grout and a checker accent
      c.fillStyle = room!.floor[(x + y) % 2]; c.fillRect(px, py, TILE, TILE);
      c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(px + 2, py + 2, TILE - 4, 2);
      c.fillStyle = 'rgba(80,60,40,.22)'; c.fillRect(px, py + TILE - 1.5, TILE, 1.5); c.fillRect(px + TILE - 1.5, py, 1.5, TILE);
      if ((x + y) % 4 === 0) { c.fillStyle = 'rgba(249,115,22,.12)'; c.fillRect(px + 12, py + 12, 8, 8); }
    } else if (style === 'marble') {
      // polished stone slabs with soft veins and a reflective sheen
      c.fillStyle = room!.floor[((x >> 1) + (y >> 1)) % 2]; c.fillRect(px, py, TILE, TILE);
      c.strokeStyle = 'rgba(120,113,108,.22)'; c.lineWidth = 0.7;
      const v = (x * 37 + y * 91) % 17;
      c.beginPath(); c.moveTo(px, py + v + 4); c.bezierCurveTo(px + 10, py + v - 2, px + 18, py + v + 12, px + TILE, py + v + 6); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(px + 1, py + 1, TILE - 2, 1.5);
      if (x % 2 === 1) { c.fillStyle = 'rgba(87,83,78,.25)'; c.fillRect(px + TILE - 1, py, 1, TILE); }
      if (y % 2 === 1) { c.fillStyle = 'rgba(87,83,78,.25)'; c.fillRect(px, py + TILE - 1, TILE, 1); }
    } else if (style === 'concrete') {
      c.fillStyle = room!.floor[(x * 3 + y) % 2]; c.fillRect(px, py, TILE, TILE);
      for (let i = 0; i < 10; i++) { const n = (x * 53 + y * 97 + i * 31) % 991; c.fillStyle = n % 3 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.1)'; c.fillRect(px + (n % 30), py + ((n >> 2) % 30), 1.5, 1.5); }
      if (x % 3 === 0) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(px, py, 1, TILE); }
    } else if (room) {
      // metal floor plates with bevel and rivets
      c.fillStyle = room.floor[(x + y) % 2]; c.fillRect(px, py, TILE, TILE);
      c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(px + 1, py + 1, TILE - 2, 1);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(px, py + TILE - 1, TILE, 1); c.fillRect(px + TILE - 1, py, 1, TILE);
      for (let i = 0; i < 6; i++) { const n = (x * 73 + y * 151 + i * 37) % 997; c.fillStyle = n % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; c.fillRect(px + (n % 29) + 1, py + ((n >> 3) % 29) + 1, 1.4, 1.4); }
      c.fillStyle = 'rgba(255,255,255,.09)';
      for (const [a, b] of [[4, 4], [TILE - 4, TILE - 4]]) { c.beginPath(); c.arc(px + a, py + b, 0.8, 0, Math.PI * 2); c.fill(); }
      if ((room.id === 'server' || room.id === 'comms') && (x + y) % 3 === 0) { c.fillStyle = 'rgba(15,23,42,.5)'; for (let i = 0; i < 4; i++) c.fillRect(px + 8, py + 9 + i * 4, TILE - 16, 1.6); } // vent grilles
      if (room.id === 'power' && (x === room.x0 || x === room.x1)) { c.fillStyle = 'rgba(250,204,21,.35)'; c.fillRect(x === room.x0 ? px : px + TILE - 4, py, 4, TILE); }
    } else {
      // corridor: lighter steel plates
      c.fillStyle = (x + y) % 2 ? '#525b6f' : '#4c5568'; c.fillRect(px, py, TILE, TILE);
      c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(px + 1, py + 1, TILE - 2, 2);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(px + 1, py + TILE - 3, TILE - 2, 2);
      if (cell === 'entrance') { c.fillStyle = '#26324a'; c.fillRect(px, py, TILE, TILE); }
    }
  }
  // corridor guide stripes along the long axis of every hallway
  for (const k of CORRIDORS) {
    yield;
    const w = k.x1 - k.x0 + 1, h = k.y1 - k.y0 + 1;
    if (Math.max(w, h) < 4) continue;
    c.fillStyle = 'rgba(20,184,166,.14)'; c.strokeStyle = 'rgba(94,234,212,.2)'; c.lineWidth = 1.5; c.setLineDash([10, 8]); c.beginPath();
    if (w >= h) { const cy = (k.y0 + h / 2) * TILE; c.fillRect(k.x0 * TILE, cy - 6, w * TILE, 12); c.moveTo(k.x0 * TILE, cy); c.lineTo((k.x1 + 1) * TILE, cy); }
    else { const cx = (k.x0 + w / 2) * TILE; c.fillRect(cx - 6, k.y0 * TILE, 12, h * TILE); c.moveTo(cx, k.y0 * TILE); c.lineTo(cx, (k.y1 + 1) * TILE); }
    c.stroke(); c.setLineDash([]);
  }

  /* doorways: hazard stripes + sliding door rails */
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (GRID[y][x] === 'door') {
    yield;
    const px = x * TILE, py = y * TILE;
    const vertical = GRID[y][x - 1] === 'wall' || GRID[y][x + 1] === 'wall';
    const tg = vertical ? c.createLinearGradient(px, 0, px + TILE, 0) : c.createLinearGradient(0, py, 0, py + TILE);
    tg.addColorStop(0, '#3a4252'); tg.addColorStop(0.5, '#646e82'); tg.addColorStop(1, '#3a4252');
    c.fillStyle = tg; c.fillRect(px, py, TILE, TILE);
    // brushed-steel lines
    c.fillStyle = 'rgba(255,255,255,.06)';
    for (let i = 3; i < TILE; i += 4) vertical ? c.fillRect(px + 2, py + i, TILE - 4, 0.6) : c.fillRect(px + i, py + 2, 0.6, TILE - 4);
    // yellow safety edges where the sliding doors meet the floor
    c.save(); c.beginPath(); vertical ? c.rect(px, py, 3.5, TILE) : c.rect(px, py, TILE, 3.5); vertical ? c.rect(px + TILE - 3.5, py, 3.5, TILE) : c.rect(px, py + TILE - 3.5, TILE, 3.5); c.clip();
    c.fillStyle = '#eab308'; c.fillRect(px, py, TILE, TILE);
    c.fillStyle = '#1f2430'; for (let i = -TILE; i < TILE * 2; i += 7) { c.beginPath(); c.moveTo(px + i, py); c.lineTo(px + i + 3, py); c.lineTo(px + i + 3 - TILE, py + TILE); c.lineTo(px + i - TILE, py + TILE); c.fill(); }
    c.restore();
  }

  /* walls: light top, tall front face with room-colour trim, thick outline on every open edge */
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    yield;
    if (GRID[y][x] !== 'wall') continue;
    const px = x * TILE, py = y * TILE;
    c.fillStyle = '#76819a'; c.fillRect(px, py, TILE, TILE);
    c.fillStyle = '#8c97ad'; c.fillRect(px, py, TILE, 5);
    c.fillStyle = 'rgba(23,19,31,.18)'; c.fillRect(px + TILE - 1, py, 1, TILE);
    const below = GRID[y + 1]?.[x];
    if (below && below !== 'wall') {
      const fg = c.createLinearGradient(0, py + TILE - 18, 0, py + TILE);
      fg.addColorStop(0, '#4f5a70'); fg.addColorStop(1, '#3a4356');
      c.fillStyle = fg; c.fillRect(px, py + TILE - 18, TILE, 18);
      const acc = accentFor(below);
      if (acc) { c.fillStyle = acc; c.fillRect(px, py + TILE - 6, TILE, 3); }
      c.fillStyle = 'rgba(10,8,20,.32)'; c.fillRect(px, py + TILE, TILE, 7);
    }
  }
  c.strokeStyle = LINE; c.lineWidth = 1.6; c.lineCap = 'square';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    yield;
    if (GRID[y][x] !== 'wall') continue;
    const px = x * TILE, py = y * TILE, open = (gx: number, gy: number) => { const n = GRID[gy]?.[gx]; return !!n && n !== 'wall'; };
    c.beginPath();
    if (open(x, y - 1)) { c.moveTo(px, py); c.lineTo(px + TILE, py); }
    if (open(x, y + 1)) { c.moveTo(px, py + TILE); c.lineTo(px + TILE, py + TILE); c.moveTo(px, py + TILE - 18); c.lineTo(px + TILE, py + TILE - 18); }
    if (open(x - 1, y)) { c.moveTo(px, py); c.lineTo(px, py + TILE); }
    if (open(x + 1, y)) { c.moveTo(px + TILE, py); c.lineTo(px + TILE, py + TILE); }
    c.stroke();
  }

  /* ambient occlusion: floors darken where they meet walls */
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    yield;
    if (GRID[y][x] === 'wall') continue;
    const px = x * TILE, py = y * TILE;
    const wall = (gx: number, gy: number) => GRID[gy]?.[gx] === 'wall';
    if (wall(x, y - 1)) { const g = c.createLinearGradient(0, py, 0, py + 16); g.addColorStop(0, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(px, py, TILE, 16); }
    if (wall(x - 1, y)) { const g = c.createLinearGradient(px, 0, px + 10, 0); g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(px, py, 10, TILE); }
    if (wall(x + 1, y)) { const g = c.createLinearGradient(px + TILE, 0, px + TILE - 10, 0); g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(px + TILE - 10, py, 10, TILE); }
  }
  /* ceiling light pools */
  const pool = (cx: number, cy: number, r: number, col: string) => {
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  c.globalCompositeOperation = 'lighter';
  for (const r of ROOMS) for (let ly = r.y0 + 2; ly <= r.y1; ly += 5) for (let lx = r.x0 + 2; lx <= r.x1; lx += 6) pool((lx + 0.5) * TILE, (ly + 0.5) * TILE, 4.2 * TILE, r.light);
  for (const k of CORRIDORS) {
    yield;
    const cx = (k.x0 + k.x1 + 1) / 2, cy = (k.y0 + k.y1 + 1) / 2, horiz = k.x1 - k.x0 >= k.y1 - k.y0;
    for (let i = horiz ? k.x0 + 1 : k.y0 + 1; i <= (horiz ? k.x1 : k.y1); i += 6) pool((horiz ? i : cx) * TILE, (horiz ? cy : i) * TILE, 3.2 * TILE, 'rgba(200,255,250,.05)');
  }
  c.globalCompositeOperation = 'source-over';

  /* entrance mat & sign */
  const ex = Math.min(...ENTRANCE.map(e => e.x)), ey = ENTRANCE[0].y, ew = ENTRANCE.length;
  box(c, (ex - 0.4) * TILE, (ey - 0.8) * TILE, (ew + 0.8) * TILE, 1.6 * TILE, 7, '#0f766e', '#14b8a6');
  c.fillStyle = '#ecfeff'; c.font = '800 11px Segoe UI, sans-serif'; c.textAlign = 'center'; c.fillText('NEXUS HQ · ENTRANCE', (ex + ew / 2) * TILE, (ey + 0.25) * TILE);

  for (const f of FURNITURE) { drawFurniture(c, f); yield; }
}

/* ---------------- furniture: detailed 3/4-view objects ---------------- */
/** deterministic pseudo-random in [0,1) so the static layer is stable */
const rnd = (n: number) => { const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };

/** A 3/4-view block: a lit top face plus a darker front face of height `depth`. */
function block(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, depth: number, r: number, top: string, front: string, topLight?: string) {
  // front face
  rr(c, x, y + h - depth - r, w, depth + r, r);
  const fg = c.createLinearGradient(0, y + h - depth, 0, y + h); fg.addColorStop(0, front); fg.addColorStop(1, shadeHex(front, 0.78));
  c.fillStyle = fg; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1.2; c.stroke();
  // top face
  box(c, x, y, w, h - depth, r, top, topLight);
}
function shadeHex(hex: string, f: number) {
  if (!hex.startsWith('#')) return hex;
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${Math.round(((n >> 16) & 255) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`;
}
function line(c: CanvasRenderingContext2D, pts: number[], color: string, lw = 1) {
  c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}

/* --- small props (placed on desks, tables and shelves) --- */
function mug(c: CanvasRenderingContext2D, x: number, y: number, col: string) {
  c.beginPath(); c.arc(x + 3.6, y, 1.6, -Math.PI / 2, Math.PI / 2); c.strokeStyle = LINE; c.lineWidth = 1.6; c.stroke();
  dot(c, x, y, 3.2, col, 1); dot(c, x, y, 2.1, '#5b3416', 0);
  c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x - 0.8, y - 0.8, 0.6, 0, Math.PI * 2); c.fill();
}
function papers(c: CanvasRenderingContext2D, x: number, y: number, seed: number, n = 3) {
  for (let i = 0; i < n; i++) {
    c.save(); c.translate(x + i * 0.8, y - i * 0.6); c.rotate((rnd(seed + i) - 0.5) * 0.5);
    box(c, -5, -6.5, 10, 13, 0.6, '#fbfbf8', undefined, undefined, 0.9);
    if (i === n - 1) for (let l = 0; l < 4; l++) line(c, [-3.5, -4 + l * 2.6, 3.5 - (l === 3 ? 2.5 : 0), -4 + l * 2.6], 'rgba(71,85,105,.55)', 0.7);
    c.restore();
  }
}
function keyboard(c: CanvasRenderingContext2D, x: number, y: number, w: number) {
  box(c, x, y, w, 5, 1.2, '#e5e7eb', '#f8fafc', '#b6bfcc', 1);
  c.fillStyle = 'rgba(71,85,105,.45)';
  for (let r = 0; r < 2; r++) for (let k = 0; k < Math.floor((w - 2) / 2.2); k++) c.fillRect(x + 1.3 + k * 2.2, y + 1.1 + r * 1.7, 1.4, 1.1);
}
function mouse(c: CanvasRenderingContext2D, x: number, y: number) {
  box(c, x - 4, y - 3.5, 9, 7, 2, '#334155', undefined, undefined, 0.8); // pad
  c.beginPath(); c.ellipse(x + 0.5, y, 1.7, 2.4, 0, 0, Math.PI * 2); c.fillStyle = '#f1f5f9'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.8; c.stroke();
}
function deskLamp(c: CanvasRenderingContext2D, x: number, y: number) {
  dot(c, x, y + 3, 3, '#334155', 1);
  line(c, [x, y + 3, x + 3, y - 3, x - 1, y - 6], LINE, 2.2); line(c, [x, y + 3, x + 3, y - 3, x - 1, y - 6], '#94a3b8', 1);
  c.beginPath(); c.ellipse(x - 2, y - 6.5, 4, 2.6, -0.4, 0, Math.PI * 2); c.fillStyle = '#f59e0b'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1; c.stroke();
  const g = c.createRadialGradient(x - 3, y - 4, 0, x - 3, y - 4, 10); g.addColorStop(0, 'rgba(255,230,150,.35)'); g.addColorStop(1, 'rgba(255,230,150,0)');
  c.fillStyle = g; c.fillRect(x - 13, y - 14, 20, 20);
}
function penCup(c: CanvasRenderingContext2D, x: number, y: number) {
  line(c, [x - 1, y, x - 3, y - 6], '#2563eb', 1.3); line(c, [x + 1, y, x + 2, y - 6.5], '#dc2626', 1.3); line(c, [x, y, x, y - 7], '#111827', 1.3);
  dot(c, x, y, 2.6, '#64748b', 1);
}
function phoneDesk(c: CanvasRenderingContext2D, x: number, y: number) {
  box(c, x - 4, y - 3, 8, 6, 1.5, '#1f2937', '#374151', undefined, 0.9);
  c.fillStyle = '#60a5fa'; c.fillRect(x - 2.6, y - 1.8, 2.6, 1.2);
}
function frame(c: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  box(c, x - 3.5, y - 4.5, 7, 9, 0.8, '#78350f', undefined, undefined, 0.9);
  c.fillStyle = ['#93c5fd', '#fca5a5', '#86efac'][Math.floor(rnd(seed) * 3)]; c.fillRect(x - 2.3, y - 3.3, 4.6, 6.6);
  dot(c, x, y - 1, 1.2, '#fde68a', 0);
}
function succulent(c: CanvasRenderingContext2D, x: number, y: number) {
  dot(c, x, y, 3, '#e7e5e4', 1);
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.ellipse(x + Math.cos(a) * 1.8, y + Math.sin(a) * 1.8 - 1, 1.4, 2.2, a + Math.PI / 2, 0, Math.PI * 2); c.fillStyle = '#4ade80'; c.fill(); }
  dot(c, x, y - 1, 1, '#16a34a', 0);
}
function sticky(c: CanvasRenderingContext2D, x: number, y: number, col: string, rot: number) {
  c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col; c.fillRect(-2.5, -2.5, 5, 5); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(-2.5, 1.5, 5, 1); c.restore();
}
function laptop(c: CanvasRenderingContext2D, x: number, y: number, flip: boolean) {
  c.save(); c.translate(x, y); if (flip) c.rotate(Math.PI);
  box(c, -6, -1, 12, 7, 1.2, '#cbd5e1', '#e2e8f0', undefined, 0.9);           // keyboard deck
  c.fillStyle = 'rgba(71,85,105,.35)'; for (let k = 0; k < 4; k++) c.fillRect(-4.6 + k * 2.4, 0.6, 1.8, 2.2);
  box(c, -6, -6, 12, 5.2, 1.2, '#1e293b', undefined, undefined, 0.9);         // open lid seen from above
  c.fillStyle = 'rgba(96,165,250,.6)'; c.fillRect(-4.8, -5, 9.6, 3.2);
  c.restore();
}
function officeChair(c: CanvasRenderingContext2D, cx: number, cy: number, facingUp: boolean, col = '#3d4b66') {
  // star base wheels, seat, armrests, backrest on the side away from the desk
  c.fillStyle = 'rgba(5,4,12,.3)'; c.beginPath(); c.ellipse(cx + 1, cy + 3, 10, 7, 0, 0, Math.PI * 2); c.fill();
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 2 / 5); dot(c, cx + Math.cos(a) * 8, cy + Math.sin(a) * 6.5, 1.3, '#111827', 0.6); }
  box(c, cx - 7.5, cy - 6, 15, 12, 5, col, shadeHex(col, 1.25), undefined, 1.1);
  box(c, cx - 9.5, cy - 4, 3, 8, 1.5, '#1f2937', undefined, undefined, 0.9); box(c, cx + 6.5, cy - 4, 3, 8, 1.5, '#1f2937', undefined, undefined, 0.9);
  const by = facingUp ? cy + 5 : cy - 10;
  box(c, cx - 8.5, by, 17, 5, 2.5, shadeHex(col, 0.8), col, undefined, 1.1);
}
function books(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number) {
  const cols = ['#b91c1c', '#1d4ed8', '#15803d', '#b45309', '#7e22ce', '#0f766e', '#be185d', '#334155', '#ca8a04'];
  let bx = x;
  for (let i = 0; bx < x + w - 2; i++) {
    const bw = 2.6 + rnd(seed + i) * 2.4, bh = h - rnd(seed + i * 3) * 4;
    if (rnd(seed + i * 7) > 0.88 && bx + 6 < x + w) { // a leaning book
      c.save(); c.translate(bx + 1, y + h); c.rotate(-0.35); box(c, 0, -bh, bw, bh, 0.6, cols[(i * 5) % cols.length], undefined, undefined, 0.7); c.restore(); bx += bw + 3; continue;
    }
    box(c, bx, y + h - bh, bw, bh, 0.6, cols[(i * 5 + Math.floor(seed)) % cols.length], undefined, undefined, 0.7);
    c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(bx + 0.6, y + h - bh + 2, bw - 1.2, 0.8);
    bx += bw + 0.3;
  }
}

function drawFurniture(c: CanvasRenderingContext2D, f: Furniture) {
  const x = f.x * TILE, y = f.y * TILE, w = f.w * TILE, h = f.h * TILE;
  const seed = f.x * 31 + f.y * 17;
  switch (f.kind) {
    case 'desk': {
      officeChair(c, x + w / 2, y + h + 7, true);
      if (f.screen) { // fabric privacy screen along the back edge, on short aluminium posts
        box(c, x + 1, y - 3, w - 2, 6, 1.5, '#5d6f8c', '#7486a6', '#44526b', 1.1);
        c.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < w - 8; i += 3) c.fillRect(x + 4 + i, y - 2, 1, 4);
        for (const px of [x + 1, x + w - 3]) box(c, px, y - 4, 2, 8, 0.6, '#cbd5e1', undefined, undefined, 0.6);
      }
      dropShadow(c, x + 2, y + 4, w - 4, h - 6, 4);
      block(c, x + 2, y + 3, w - 4, h - 4, 7, 4, '#c08552', '#8f5c33', '#d9a171');
      // wood grain on the top
      for (let i = 0; i < 3; i++) line(c, [x + 5, y + 8 + i * 4, x + w - 6, y + 7.5 + i * 4 + rnd(seed + i)], 'rgba(90,52,20,.16)', 0.7);
      // drawer handles on the front
      for (const hx of [x + 10, x + w - 18]) box(c, hx, y + h - 6.5, 8, 2, 1, '#e2e8f0', undefined, undefined, 0.6);
      // left tile: papers + mug + sticky notes
      papers(c, x + 10, y + 12, seed);
      mug(c, x + 22, y + 15, ['#f8fafc', '#fca5a5', '#93c5fd', '#fde68a'][seed % 4]);
      sticky(c, x + 18, y + 7, '#fde047', 0.2);
      // right tile: one of a few personal setups
      const v = seed % 3;
      if (v === 0) { deskLamp(c, x + w - 10, y + 12); penCup(c, x + w - 22, y + 14); }
      else if (v === 1) { phoneDesk(c, x + w - 22, y + 13); succulent(c, x + w - 10, y + 12); }
      else { frame(c, x + w - 11, y + 11, seed); penCup(c, x + w - 23, y + 14); sticky(c, x + w - 18, y + 18, '#f9a8d4', -0.3); }
      break;
    }
    case 'monitor': {
      // stand and base, then the screen bezel; keyboard and mouse in front on the desk
      box(c, x + 13, y + 15, 6, 3, 1, '#475569', undefined, undefined, 0.9);
      c.beginPath(); c.ellipse(x + 16, y + 18, 5.5, 2, 0, 0, Math.PI * 2); c.fillStyle = '#334155'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.9; c.stroke();
      box(c, x + 3, y, w - 6, 16, 2.5, '#1b1f2b', '#2c3344', undefined, 1.2);
      c.fillStyle = '#0f2740'; c.fillRect(x + 5, y + 2, w - 10, 11.5);
      c.fillStyle = '#334155'; c.fillRect(x + 14, y + 14, 4, 1);
      keyboard(c, x + 5, y + 19, 17); mouse(c, x + 26, y + 21);
      break;
    }
    case 'rack': case 'hrserver': {
      dropShadow(c, x + 3, y + 3, w - 6, h - 4, 3);
      block(c, x + 3, y + 1, w - 6, h - 3, h - 14, 3, '#4a5570', '#232a3a', '#5f6b88');
      // vents on the lid
      c.fillStyle = 'rgba(10,12,20,.45)';
      for (let i = 0; i < 6; i++) c.fillRect(x + 8 + i * ((w - 16) / 6), y + 4, (w - 16) / 6 - 2, 1.4);
      // server units on the front
      const units = 5, top = y + 14, uh = (h - 22) / units;
      for (let i = 0; i < units; i++) {
        const uy = top + i * uh;
        box(c, x + 7, uy + 0.8, w - 14, uh - 1.6, 1, '#151b28', '#1f2738', undefined, 0.8);
        c.fillStyle = 'rgba(148,163,184,.25)';
        for (let k = 0; k < 7; k++) c.fillRect(x + 11 + k * 2.4, uy + 2.5, 1.2, uh - 5);
        const led = rnd(seed + i) > 0.25 ? '#4ade80' : '#fbbf24';
        dot(c, x + w - 13, uy + uh / 2, 1.1, led, 0); dot(c, x + w - 10, uy + uh / 2, 1.1, rnd(seed + i * 2) > 0.5 ? '#38bdf8' : '#4ade80', 0);
        box(c, x + w - 19, uy + uh / 2 - 1, 3, 2, 0.5, '#94a3b8', undefined, undefined, 0.5);
      }
      if (f.label || f.kind === 'hrserver') {
        const lbl = f.kind === 'hrserver' ? 'HR-APP-01' : f.label!;
        box(c, x + 9, y + h - 8, w - 18, 5.5, 1, '#e2e8f0', undefined, undefined, 0.7);
        c.fillStyle = '#0f172a'; c.font = '800 4.6px Segoe UI'; c.textAlign = 'center'; c.fillText(lbl, x + w / 2, y + h - 3.9);
      }
      break;
    }
    case 'router': case 'firewall': {
      const r = f.kind === 'router';
      dropShadow(c, x + 4, y + 6, w - 8, h - 10, 4);
      // equipment cabinet with a 1U appliance and patch cables
      block(c, x + 4, y + 4, w - 8, h - 8, h - 22, 3, '#3f4a60', '#262e3e', '#56627b');
      box(c, x + 8, y + 19, w - 16, 10, 1.5, r ? '#3730a3' : '#991b1b', r ? '#4f46e5' : '#dc2626', r ? '#272273' : '#6f1212', 1);
      c.fillStyle = '#fff'; c.font = '800 5.5px Segoe UI'; c.textAlign = 'left'; c.fillText(r ? 'CORE RT-01' : 'FW-01 · VPN', x + 10, y + 25.5);
      const ports = 6;
      for (let i = 0; i < ports; i++) { box(c, x + 10 + i * 7, y + 33, 5, 4, 0.6, '#0b1020', undefined, undefined, 0.6); dot(c, x + 12.5 + i * 7, y + 32, 0.8, rnd(seed + i) > 0.3 ? '#4ade80' : '#fbbf24', 0); }
      const cab = ['#3b82f6', '#facc15', '#22c55e', '#f97316', '#3b82f6', '#e5e7eb'];
      for (let i = 0; i < ports; i++) { c.beginPath(); c.moveTo(x + 12.5 + i * 7, y + 37); c.bezierCurveTo(x + 12 + i * 7, y + 46, x + 8 + i * 9, y + 50, x + 6 + i * 10, y + h - 3); c.strokeStyle = cab[i]; c.lineWidth = 1.2; c.stroke(); }
      for (let i = 0; i < 3; i++) box(c, x + 10 + i * 15, y + 43, 11, 3, 1, '#1f2737', undefined, undefined, 0.6); // blanking panels
      break;
    }
    case 'videowall': {
      c.fillStyle = 'rgba(5,4,12,.35)'; c.fillRect(x + 2, y + h + 6, w - 4, 4);
      box(c, x, y + 3, w, h + 3, 3, '#0b1020', '#1c2436', undefined, 1.3);
      for (let i = 0; i < f.w * 2; i++) box(c, x + 3 + i * 16, y + 6, 13, 23, 1.5, '#0c1b33', undefined, undefined, 0.9);
      dot(c, x + w - 5, y + h + 3, 1, '#22c55e', 0);
      break;
    }
    case 'gridwall': {
      c.fillStyle = 'rgba(5,4,12,.35)'; c.fillRect(x + 2, y + h + 6, w - 4, 4);
      box(c, x, y + 2, w, h + 4, 3, '#0b1020', '#1c2436', undefined, 1.3);
      c.strokeStyle = 'rgba(245,158,11,.8)'; c.lineWidth = 1; c.strokeRect(x + 3, y + 5, w - 6, h - 2);
      c.strokeStyle = 'rgba(245,158,11,.18)'; c.lineWidth = 0.6;
      for (let i = 1; i < 8; i++) line(c, [x + 3 + i * (w - 6) / 8, y + 5, x + 3 + i * (w - 6) / 8, y + h + 3], 'rgba(245,158,11,.15)', 0.6);
      for (const [bx, by] of [[x + 2, y + 4], [x + w - 2, y + 4], [x + 2, y + h + 4], [x + w - 2, y + h + 4]]) dot(c, bx, by, 1, '#94a3b8', 0);
      break;
    }
    case 'console': {
      for (let i = 0; i < f.w; i++) officeChair(c, x + 16 + i * TILE, y + h + 6, true, '#334155');
      dropShadow(c, x, y + 3, w, h - 4, 6);
      block(c, x, y + 2, w, h - 3, 7, 6, '#56657e', '#38445a', '#73839e');
      for (let i = 0; i < f.w; i++) {
        box(c, x + 5 + i * TILE, y + 4, TILE - 10, 9, 1.5, '#0f172a', '#1e293b', undefined, 1);
        c.fillStyle = 'rgba(34,211,238,.55)'; c.fillRect(x + 8 + i * TILE, y + 7, TILE - 16, 1.5); c.fillStyle = 'rgba(250,204,21,.5)'; c.fillRect(x + 8 + i * TILE, y + 10, (TILE - 16) * rnd(seed + i), 1.2);
        keyboard(c, x + 8 + i * TILE, y + 15, 14);
      }
      break;
    }
    case 'table': {
      const meeting = f.h >= 2;
      if (meeting) for (let i = 0; i < f.w; i++) { officeChair(c, x + 16 + i * TILE, y - 3, false, '#475569'); officeChair(c, x + 16 + i * TILE, y + h + 4, true, '#475569'); }
      dropShadow(c, x + 4, y + 4, w - 8, h - 8, 10);
      block(c, x + 4, y + 2, w - 8, h - 4, 5, meeting ? 9 : 6, meeting ? '#f1f5f9' : '#9a6a44', meeting ? '#a7b3c4' : '#6f4a2c', meeting ? '#ffffff' : '#b98760');
      if (meeting) {
        laptop(c, x + 20, y + 15, false); laptop(c, x + w - 22, y + h - 18, true);
        papers(c, x + w - 24, y + 14, seed, 2); mug(c, x + 32, y + h - 16, '#f8fafc'); mug(c, x + w - 34, y + 18, '#fca5a5');
        // conference speaker in the middle
        c.beginPath(); c.moveTo(x + w / 2, y + h / 2 - 6); c.lineTo(x + w / 2 + 6, y + h / 2 + 3); c.lineTo(x + w / 2 - 6, y + h / 2 + 3); c.closePath();
        c.fillStyle = '#1f2937'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.9; c.stroke(); dot(c, x + w / 2, y + h / 2, 1, '#22c55e', 0);
      } else {
        // coffee table: magazines and a mug
        c.save(); c.translate(x + w / 2 - 8, y + 12); c.rotate(-0.15); box(c, -6, -4, 12, 9, 0.6, '#f472b6', undefined, undefined, 0.8); c.fillStyle = '#fff'; c.fillRect(-4.5, -2.5, 6, 3); c.restore();
        mug(c, x + w / 2 + 10, y + 13, '#fde68a');
      }
      break;
    }
    case 'sofa': {
      dropShadow(c, x, y + 2, w, h - 2, 8);
      box(c, x + 2, y, w - 4, 11, 5, '#0b5a53', '#0f766e', undefined, 1.2);                 // backrest
      block(c, x + 2, y + 7, w - 4, h - 7, 6, 6, '#0f766e', '#094a44', '#14b8a6');          // seat base
      for (let i = 0; i < f.w; i++) box(c, x + 8 + i * (w - 16) / f.w, y + 10, (w - 16) / f.w - 2, 12, 4, '#14b8a6', '#2dd4bf', '#0f9488', 1); // cushions
      box(c, x + 1, y + 3, 7, h - 6, 3.5, '#0b5a53', '#0f766e', undefined, 1.1); box(c, x + w - 8, y + 3, 7, h - 6, 3.5, '#0b5a53', '#0f766e', undefined, 1.1); // armrests
      c.save(); c.translate(x + 16, y + 12); c.rotate(-0.3); box(c, -5, -5, 10, 10, 3, '#fbbf24', '#fde68a', undefined, 1); c.restore(); // throw pillow
      break;
    }
    case 'plant': {
      c.fillStyle = 'rgba(5,4,12,.35)'; c.beginPath(); c.ellipse(x + 17, y + 29, 10, 3.5, 0, 0, Math.PI * 2); c.fill();
      // pot: trapezoid body, rim and soil
      c.beginPath(); c.moveTo(x + 9, y + 19); c.lineTo(x + 23, y + 19); c.lineTo(x + 21, y + 29); c.lineTo(x + 11, y + 29); c.closePath();
      const pg = c.createLinearGradient(x + 9, 0, x + 23, 0); pg.addColorStop(0, '#e07a44'); pg.addColorStop(1, '#a8471c');
      c.fillStyle = pg; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1.1; c.stroke();
      c.beginPath(); c.ellipse(x + 16, y + 19, 8, 2.6, 0, 0, Math.PI * 2); c.fillStyle = '#f09060'; c.fill(); c.stroke();
      c.beginPath(); c.ellipse(x + 16, y + 19, 6.2, 1.7, 0, 0, Math.PI * 2); c.fillStyle = '#3b2414'; c.fill();
      // pointed leaves radiating from the soil
      const n = 9;
      for (let i = 0; i < n; i++) {
        const a = -Math.PI + (i / (n - 1)) * Math.PI + (rnd(seed + i) - 0.5) * 0.3, len = 9 + rnd(seed + i * 2) * 5;
        const ex = x + 16 + Math.cos(a) * len, ey = y + 17 + Math.sin(a) * len * 0.9;
        c.beginPath(); c.moveTo(x + 16, y + 18);
        c.quadraticCurveTo(x + 16 + Math.cos(a - 0.35) * len * 0.6, y + 17 + Math.sin(a - 0.35) * len * 0.6, ex, ey);
        c.quadraticCurveTo(x + 16 + Math.cos(a + 0.35) * len * 0.6, y + 17 + Math.sin(a + 0.35) * len * 0.6, x + 16, y + 18);
        const lg = c.createLinearGradient(x + 16, y + 18, ex, ey); lg.addColorStop(0, '#166534'); lg.addColorStop(1, i % 2 ? '#4ade80' : '#22c55e');
        c.fillStyle = lg; c.fill(); c.strokeStyle = 'rgba(20,50,25,.7)'; c.lineWidth = 0.8; c.stroke();
        line(c, [x + 16, y + 18, (x + 16 + ex) / 2, (y + 18 + ey) / 2], 'rgba(220,255,220,.35)', 0.5);
      }
      break;
    }
    case 'cabinet': {
      dropShadow(c, x + 2, y + 2, w - 4, h - 4, 3);
      block(c, x + 3, y + 1, w - 6, h - 2, h - 10, 2.5, '#9aa6ba', '#6f7c93', '#b5c0d0');
      const drawers = f.h * 2, dh = (h - 14) / drawers;
      for (let i = 0; i < drawers; i++) {
        const dy = y + 11 + i * dh;
        box(c, x + 6, dy + 0.8, w - 12, dh - 1.6, 1.2, '#7d8aa1', undefined, '#66738a', 0.8);
        box(c, x + w / 2 - 4, dy + 2, 8, 3, 0.6, '#f8fafc', undefined, undefined, 0.5);          // label card
        box(c, x + w / 2 - 3.5, dy + dh - 4.5, 7, 1.8, 0.8, '#cbd5e1', undefined, undefined, 0.5); // handle
      }
      break;
    }
    case 'printer': {
      dropShadow(c, x + 3, y + 6, w - 6, h - 8, 4);
      block(c, x + 3, y + 5, w - 6, h - 7, 8, 4, '#e5e7eb', '#aeb6c2', '#f8fafc');
      box(c, x + 6, y + 7, w - 12, 7, 1.5, '#cbd5e1', '#e2e8f0', undefined, 0.8);   // scanner lid
      c.save(); c.translate(x + 16, y + 6); c.rotate(-0.06); box(c, -6, -5, 12, 8, 0.5, '#ffffff', undefined, undefined, 0.8); line(c, [-4, -3, 3, -3], 'rgba(71,85,105,.5)', 0.6); line(c, [-4, -1, 2, -1], 'rgba(71,85,105,.5)', 0.6); c.restore();
      box(c, x + 6, y + 16, 9, 4, 1, '#1f2937', undefined, undefined, 0.7); c.fillStyle = '#60a5fa'; c.fillRect(x + 7, y + 17, 4, 2);
      dot(c, x + w - 8, y + 18, 1.2, '#22c55e', 0.6);
      break;
    }
    case 'coffee': {
      dropShadow(c, x + 3, y + 3, w - 6, h - 6, 4);
      block(c, x + 4, y + 2, w - 8, h - 4, 9, 4, '#3a3330', '#1f1a18', '#57504b');
      dot(c, x + 11, y + 8, 3.6, '#7c4a1e', 1); dot(c, x + 11, y + 8, 2, '#3b1f0e', 0);       // bean hopper
      dot(c, x + 21, y + 7, 1.3, '#ef4444', 0.6); dot(c, x + 21, y + 11, 1.3, '#22c55e', 0.6);
      mug(c, x + 16, y + h - 7, '#f5f5f4');
      break;
    }
    case 'water': {
      c.fillStyle = 'rgba(5,4,12,.35)'; c.beginPath(); c.ellipse(x + 17, y + 28, 9, 3, 0, 0, Math.PI * 2); c.fill();
      block(c, x + 8, y + 12, 16, 17, 9, 3, '#e2e8f0', '#b8c0cc', '#f8fafc');
      dot(c, x + 13, y + 23, 1.2, '#3b82f6', 0.6); dot(c, x + 19, y + 23, 1.2, '#ef4444', 0.6);
      const bg = c.createRadialGradient(x + 13.5, y + 5, 1, x + 16, y + 7, 8); bg.addColorStop(0, '#e0f2fe'); bg.addColorStop(1, '#38bdf8');
      c.beginPath(); c.arc(x + 16, y + 7, 7, 0, Math.PI * 2); c.fillStyle = bg; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1.1; c.stroke();
      dot(c, x + 16, y + 7, 2.4, '#7dd3fc', 0.8);
      box(c, x + 24, y + 14, 4, 9, 1.5, '#f8fafc', undefined, undefined, 0.7);        // cup dispenser
      break;
    }
    case 'shelf': {
      dropShadow(c, x, y + 1, w, h - 3, 3);
      block(c, x + 2, y + 1, w - 4, h - 3, h - 8, 2, '#8a4b1c', '#5b2f10', '#a65d27');
      box(c, x + 4, y + 7, w - 8, h - 12, 1, '#3d1f0a', undefined, undefined, 0.8);   // inner back panel
      const shelfY = y + 7 + (h - 12) / 2;
      books(c, x + 5, y + 8, w * 0.62, (h - 12) / 2 - 1.5, seed);
      books(c, x + 5, shelfY + 0.5, w * 0.5, (h - 12) / 2 - 1.5, seed + 9);
      line(c, [x + 4, shelfY, x + w - 4, shelfY], '#a65d27', 1.4);
      // trophy and a small plant on the free ends
      dot(c, x + w - 12, y + 11, 2.4, '#facc15', 0.8); box(c, x + w - 14, y + 13, 4, 3, 0.6, '#a16207', undefined, undefined, 0.6);
      succulent(c, x + w - 13, shelfY + 6);
      break;
    }
    case 'whiteboard': {
      c.fillStyle = 'rgba(5,4,12,.3)'; c.fillRect(x + 3, y + h, w - 6, 3);
      box(c, x + 1, y + 4, w - 2, h - 4, 2, '#cbd5e1', undefined, undefined, 1.2);
      box(c, x + 3, y + 6, w - 6, h - 10, 1, '#fbfdff', undefined, undefined, 0.8);
      // diagram: boxes, arrow, circled item and sticky notes
      c.strokeStyle = '#2563eb'; c.lineWidth = 0.9; c.strokeRect(x + 7, y + 9, 10, 6); c.strokeRect(x + 26, y + 9, 10, 6);
      line(c, [x + 17, y + 12, x + 26, y + 12], '#2563eb', 0.9); line(c, [x + 23, y + 10.5, x + 26, y + 12, x + 23, y + 13.5], '#2563eb', 0.9);
      c.strokeStyle = '#dc2626'; c.beginPath(); c.arc(x + 50, y + 13, 4.5, 0, Math.PI * 2); c.stroke();
      line(c, [x + 8, y + 20, x + 30, y + 20], 'rgba(15,23,42,.5)', 0.8); line(c, [x + 8, y + 23, x + 24, y + 23], 'rgba(15,23,42,.5)', 0.8);
      sticky(c, x + 40, y + 21, '#fde047', 0.1); sticky(c, x + 47, y + 22, '#86efac', -0.15); sticky(c, x + 54, y + 21, '#f9a8d4', 0.2);
      box(c, x + 6, y + h - 3, w - 12, 3, 1, '#94a3b8', undefined, undefined, 0.7);    // marker tray
      for (const [mx, col] of [[x + 12, '#dc2626'], [x + 18, '#2563eb'], [x + 24, '#111827']] as const) box(c, mx, y + h - 2.6, 5, 1.6, 0.8, col, undefined, undefined, 0);
      break;
    }
    case 'flag': {
      c.fillStyle = 'rgba(5,4,12,.35)'; c.beginPath(); c.ellipse(x + 16, y + 28, 7, 2.5, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(x + 16, y + 27, 5, 2, 0, 0, Math.PI * 2); c.fillStyle = '#57534e'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1; c.stroke();
      box(c, x + 15, y + 1, 2.5, 26, 1, '#d6d3d1', undefined, undefined, 0.9);
      dot(c, x + 16.2, y + 1, 1.6, '#fbbf24', 0.8);
      c.beginPath(); c.moveTo(x + 17.5, y + 3); c.quadraticCurveTo(x + 23, y + 1, x + 30, y + 4); c.lineTo(x + 30, y + 13); c.quadraticCurveTo(x + 23, y + 10, x + 17.5, y + 12); c.closePath();
      const fg = c.createLinearGradient(x + 17, 0, x + 30, 0); fg.addColorStop(0, '#1e3a8a'); fg.addColorStop(0.5, '#2547a5'); fg.addColorStop(1, '#172b6b');
      c.fillStyle = fg; c.fill(); c.strokeStyle = LINE; c.lineWidth = 0.9; c.stroke();
      dot(c, x + 23.5, y + 7.5, 1.8, '#fbbf24', 0);
      break;
    }
    case 'rug': {
      rr(c, x + 4, y + 4, w - 8, h - 8, 4); c.fillStyle = 'rgba(15,118,110,.55)'; c.fill(); c.strokeStyle = 'rgba(20,16,30,.45)'; c.lineWidth = 1; c.stroke();
      rr(c, x + 8, y + 8, w - 16, h - 16, 3); c.strokeStyle = 'rgba(253,230,138,.55)'; c.lineWidth = 1.5; c.stroke();
      // diamond pattern
      c.fillStyle = 'rgba(253,230,138,.22)';
      for (let i = 0; i < Math.floor((w - 24) / 14); i++) { const cx = x + 18 + i * 14, cy = y + h / 2; c.beginPath(); c.moveTo(cx, cy - 6); c.lineTo(cx + 5, cy); c.lineTo(cx, cy + 6); c.lineTo(cx - 5, cy); c.closePath(); c.fill(); }
      for (let i = 0; i < (w - 10) / 3; i++) { line(c, [x + 6 + i * 3, y + 4, x + 6 + i * 3, y + 1], 'rgba(253,230,138,.5)', 0.7); line(c, [x + 6 + i * 3, y + h - 4, x + 6 + i * 3, y + h - 1], 'rgba(253,230,138,.5)', 0.7); }
      break;
    }
    case 'bench': {
      dropShadow(c, x + 5, y + 2, w - 10, h - 4, 3);
      for (const ly of [y + 6, y + h - 8]) box(c, x + 6, ly, w - 12, 3, 1, '#475569', undefined, undefined, 0.8);
      for (let i = 0; i < 4; i++) box(c, x + 7 + i * ((w - 14) / 4), y + 3, (w - 14) / 4 - 1.2, h - 6, 1.2, '#b7791f', '#d69e2e', '#8a5a14', 0.8);
      break;
    }
    case 'glass': { // glass partition wall: thin aluminium frame, tinted panes, frosted band, door posts
      const horiz = w >= h, len = horiz ? w : h;
      c.save();
      if (!horiz) { c.translate(x + w / 2, y); c.rotate(Math.PI / 2); c.translate(0, -16); } else c.translate(x, y + h / 2 - 16);
      c.fillStyle = 'rgba(5,4,12,.18)'; c.fillRect(0, 19, len, 4);
      const g = c.createLinearGradient(0, 10, 0, 22); g.addColorStop(0, 'rgba(186,230,253,.42)'); g.addColorStop(1, 'rgba(125,211,252,.22)');
      c.fillStyle = g; c.fillRect(0, 12, len, 8);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, 15, len, 2);                     // frosted privacy band
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.8;
      for (let i = 6; i < len; i += 22) { c.beginPath(); c.moveTo(i, 19); c.lineTo(i + 6, 13); c.stroke(); } // reflections
      c.fillStyle = '#9aa7b8'; c.fillRect(0, 11, len, 1.6); c.fillRect(0, 20, len, 1.6);
      for (let i = 0; i <= len; i += TILE) box(c, Math.min(i, len - 3), 10, 3, 12, 0.6, '#cbd5e1', undefined, undefined, 0.7);
      c.restore();
      break;
    }
    case 'counter': { // pantry: stone worktop, base cabinets, sink, microwave, kettle, fruit bowl
      dropShadow(c, x + 1, y + 3, w - 2, h - 4, 3);
      block(c, x + 1, y + 2, w - 2, h - 2, 10, 2, '#e7e5e4', '#8a5a36', '#fafaf9');
      for (let i = 0; i < f.w * 2; i++) { const dx = x + 3 + i * ((w - 6) / (f.w * 2)); box(c, dx, y + h - 9, (w - 6) / (f.w * 2) - 1.5, 7, 1, '#9a6a44', undefined, '#7a4f2e', 0.7); box(c, dx + 3, y + h - 7.5, 4, 1.2, 0.6, '#e2e8f0', undefined, undefined, 0.4); }
      // sink and tap
      box(c, x + 6, y + 5, 16, 10, 2.5, '#94a3b8', '#cbd5e1', undefined, 1); box(c, x + 8, y + 7, 12, 6, 2, '#64748b', '#94a3b8', undefined, 0.7);
      line(c, [x + 14, y + 4, x + 14, y + 8], '#475569', 1.6); dot(c, x + 14, y + 4, 1.4, '#cbd5e1', 0.6);
      // microwave
      box(c, x + 36, y + 3, 20, 13, 2, '#f1f5f9', '#ffffff', '#cbd5e1', 1); box(c, x + 38, y + 5, 12, 9, 1, '#1e293b', undefined, undefined, 0.7);
      c.fillStyle = 'rgba(148,163,184,.4)'; c.fillRect(x + 39, y + 6, 4, 2); dot(c, x + 53, y + 8, 1, '#22c55e', 0); dot(c, x + 53, y + 11, 1, '#334155', 0);
      // kettle and fruit bowl
      dot(c, x + 70, y + 9, 4, '#e11d48', 1); line(c, [x + 74, y + 8, x + 76, y + 6], LINE, 1.4);
      dot(c, x + w - 18, y + 10, 6, '#f8fafc', 1); dot(c, x + w - 20, y + 9, 2.3, '#ef4444', 0.6); dot(c, x + w - 16, y + 10, 2.3, '#facc15', 0.6); dot(c, x + w - 18, y + 12, 2.1, '#84cc16', 0.6);
      mug(c, x + 30, y + 12, '#93c5fd');
      break;
    }
    case 'fridge': {
      dropShadow(c, x + 3, y + 3, w - 6, h - 4, 3);
      block(c, x + 3, y, w - 6, h - 1, 16, 3, '#e2e8f0', '#b8c2d0', '#f8fafc');
      line(c, [x + 5, y + h - 9, x + w - 5, y + h - 9], 'rgba(71,85,105,.5)', 0.8);
      box(c, x + w - 9, y + h - 15, 2, 5, 0.8, '#64748b', undefined, undefined, 0.5); box(c, x + w - 9, y + h - 7, 2, 4, 0.8, '#64748b', undefined, undefined, 0.5);
      sticky(c, x + 10, y + h - 12, '#fde047', 0.15); dot(c, x + 16, y + 6, 1.8, '#ef4444', 0.5); // note and magnet
      break;
    }
    case 'locker': {
      dropShadow(c, x + 1, y + 2, w - 2, h - 3, 3);
      block(c, x + 1, y, w - 2, h - 1, 20, 2, '#64748b', '#4b5c78', '#7c8aa3');
      const n = f.w * 3, dw = (w - 6) / n;
      for (let i = 0; i < n; i++) {
        const dx = x + 3 + i * dw;
        box(c, dx, y + h - 21, dw - 1.2, 19, 1, '#5a6d8c', undefined, '#465673', 0.7);
        c.fillStyle = 'rgba(15,23,42,.45)'; for (let v = 0; v < 3; v++) c.fillRect(dx + 2, y + h - 19 + v * 1.8, dw - 5, 0.9);
        dot(c, dx + dw - 3.5, y + h - 10, 0.9, '#e2e8f0', 0);
        c.fillStyle = '#e2e8f0'; c.font = '700 3.5px Segoe UI'; c.textAlign = 'center'; c.fillText(String(i + 1), dx + dw / 2, y + h - 4);
      }
      if (f.label) { box(c, x + w / 2 - 22, y + 2, 44, 6, 1, '#facc15', undefined, undefined, 0.6); c.fillStyle = '#1f2937'; c.font = '800 4px Segoe UI'; c.textAlign = 'center'; c.fillText(f.label, x + w / 2, y + 6.4); }
      break;
    }
    case 'reception': { // curved front desk with a logo strip, monitor, bell and visitor book
      dropShadow(c, x, y + 4, w, h - 4, 8);
      block(c, x + 1, y + 6, w - 2, h - 6, 14, 6, '#f1f5f9', '#0f766e', '#ffffff');
      c.fillStyle = '#5eead4'; c.fillRect(x + 6, y + h - 9, w - 12, 1.4);
      c.fillStyle = '#ecfeff'; c.font = '900 6px Segoe UI'; c.textAlign = 'center'; c.fillText('NEXUS', x + w / 2, y + h - 3);
      box(c, x + 8, y + 8, 18, 12, 2, '#1b1f2b', '#2c3344', undefined, 1); c.fillStyle = 'rgba(96,165,250,.6)'; c.fillRect(x + 10, y + 10, 14, 7.5);
      dot(c, x + 38, y + 16, 2.6, '#facc15', 1); dot(c, x + 38, y + 15.3, 0.8, '#fef9c3', 0);   // bell
      c.save(); c.translate(x + 50, y + 15); c.rotate(0.1); box(c, -6, -4, 12, 8, 0.8, '#7f1d1d', undefined, undefined, 0.8); c.fillStyle = '#fef2f2'; c.fillRect(-5, -3, 4.6, 6); c.fillRect(0.4, -3, 4.6, 6); c.restore();
      officeChair(c, x + w / 2, y + 2, false, '#334155');
      break;
    }
    case 'ac': { // precision cooling unit with a fan grille on top
      dropShadow(c, x + 2, y + 2, w - 4, h - 3, 3);
      block(c, x + 2, y + 1, w - 4, h - 2, h - 20, 2.5, '#e5e7eb', '#bfc6d1', '#f8fafc');
      const cx = x + w / 2, cy = y + 10;
      dot(c, cx, cy, 9, '#94a3b8', 1); dot(c, cx, cy, 7.5, '#334155', 0.6);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; c.beginPath(); c.ellipse(cx + Math.cos(a) * 3.6, cy + Math.sin(a) * 3.6, 3.6, 1.6, a, 0, Math.PI * 2); c.fillStyle = '#cbd5e1'; c.fill(); }
      dot(c, cx, cy, 1.6, '#e2e8f0', 0.5);
      c.fillStyle = 'rgba(71,85,105,.45)'; for (let v = 0; v < 6; v++) c.fillRect(x + 7, y + h - 20 + v * 3, w - 14, 1.2);
      dot(c, x + w - 8, y + h - 24, 1, '#38bdf8', 0); c.fillStyle = '#0f172a'; c.font = '700 4px Segoe UI'; c.textAlign = 'center'; c.fillText('18°C', cx, y + h - 2.5);
      break;
    }
    case 'vending': { // snack machine: glass front with rows of snacks, coin slot
      dropShadow(c, x + 3, y + 3, w - 6, h - 4, 3);
      block(c, x + 3, y, w - 6, h - 1, 18, 2.5, '#dc2626', '#991b1b', '#ef4444');
      box(c, x + 6, y + h - 18, 14, 15, 1.2, '#0f172a', undefined, undefined, 0.8);
      const snack = ['#facc15', '#22c55e', '#3b82f6', '#f97316', '#e879f9', '#f8fafc'];
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { c.fillStyle = snack[(r * 3 + k + f.x) % snack.length]; c.fillRect(x + 7.5 + k * 4.3, y + h - 16.5 + r * 4.6, 3.2, 3.2); }
      box(c, x + 21.5, y + h - 16, 4.5, 8, 1, '#1f2937', undefined, undefined, 0.6); dot(c, x + 23.7, y + h - 13, 0.9, '#22c55e', 0);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x + 7, y + h - 17.5, 1.5, 13);
      break;
    }
    case 'breaker': { // electrical distribution boards with switch rows and warning stripe
      dropShadow(c, x + 1, y + 2, w - 2, h - 3, 3);
      block(c, x + 1, y, w - 2, h - 1, 20, 2, '#9ca3af', '#6b7280', '#cbd5e1');
      for (let p = 0; p < f.w; p++) {
        const bx = x + 4 + p * TILE;
        box(c, bx, y + h - 20, TILE - 8, 17, 1, '#4b5563', '#6b7280', undefined, 0.8);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) { box(c, bx + 2 + k * 4.5, y + h - 18 + r * 5, 3, 3.6, 0.5, '#e5e7eb', undefined, undefined, 0.4); c.fillStyle = (r + k + p) % 4 ? '#16a34a' : '#dc2626'; c.fillRect(bx + 2.7 + k * 4.5, y + h - 17.4 + r * 5, 1.6, 1.4); }
      }
      c.save(); c.beginPath(); c.rect(x + 3, y + 2, w - 6, 4); c.clip(); c.fillStyle = '#eab308'; c.fillRect(x, y, w, 8);
      c.fillStyle = '#111827'; for (let i = -8; i < w; i += 6) { c.beginPath(); c.moveTo(x + i, y + 6); c.lineTo(x + i + 3, y + 6); c.lineTo(x + i + 7, y + 2); c.lineTo(x + i + 4, y + 2); c.fill(); }
      c.restore();
      break;
    }
    case 'gate': { // security speed gates: pedestals with glass flaps (non-solid so the entrance stays open)
      for (let i = 0; i <= f.w; i += 2) {
        const gx = x + i * TILE - (i === f.w ? 6 : 0);
        dropShadow(c, gx, y + 8, 6, 18, 2); box(c, gx, y + 6, 6, 20, 2, '#cbd5e1', '#f1f5f9', '#94a3b8', 1);
        dot(c, gx + 3, y + 10, 1.2, '#22c55e', 0.4);
        if (i < f.w) { c.fillStyle = 'rgba(186,230,253,.45)'; c.fillRect(gx + 6, y + 14, 14, 4); c.fillRect(gx + TILE * 2 - 20, y + 14, 14, 4); }
      }
      break;
    }
    /* ---- decorative props (not solid) ---- */
    case 'bin': {
      c.fillStyle = 'rgba(5,4,12,.3)'; c.beginPath(); c.ellipse(x + 17, y + 22, 7, 3, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(x + 10, y + 12); c.lineTo(x + 22, y + 12); c.lineTo(x + 20.5, y + 22); c.lineTo(x + 11.5, y + 22); c.closePath();
      c.fillStyle = '#64748b'; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.ellipse(x + 16, y + 12, 6, 2.2, 0, 0, Math.PI * 2); c.fillStyle = '#1e293b'; c.fill(); c.stroke();
      dot(c, x + 14.5, y + 11, 2.2, '#f8fafc', 0.7); dot(c, x + 17.5, y + 11.5, 1.8, '#fef3c7', 0.7);
      break;
    }
    case 'lamp': {
      c.save(); c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(x + 16, y + 14, 0, x + 16, y + 14, 34); g.addColorStop(0, 'rgba(255,214,150,.22)'); g.addColorStop(1, 'rgba(255,214,150,0)');
      c.fillStyle = g; c.fillRect(x - 20, y - 20, 72, 72); c.restore();
      dot(c, x + 16, y + 24, 4, '#334155', 1);
      line(c, [x + 16, y + 24, x + 16, y + 16], '#475569', 1.4);
      c.beginPath(); c.arc(x + 16, y + 12, 7, 0, Math.PI * 2);
      const sg = c.createRadialGradient(x + 16, y + 12, 1, x + 16, y + 12, 7); sg.addColorStop(0, '#fffbeb'); sg.addColorStop(0.5, '#fde68a'); sg.addColorStop(1, '#d97706');
      c.fillStyle = sg; c.fill(); c.strokeStyle = LINE; c.lineWidth = 1; c.stroke();
      break;
    }
    case 'clock': { // mounted on the front face of the wall above
      const cx = x + 16, cy = y + TILE - 10;
      dot(c, cx, cy, 6.5, '#f8fafc', 1.4);
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; line(c, [cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, cx + Math.cos(a) * 5.8, cy + Math.sin(a) * 5.8], '#334155', 0.6); }
      line(c, [cx, cy, cx + 2.6, cy - 2], '#111827', 1); line(c, [cx, cy, cx, cy - 4.5], '#111827', 0.8); dot(c, cx, cy, 0.8, '#dc2626', 0);
      break;
    }
    case 'poster': {
      const px = x + 4, py = y + TILE - 17;
      box(c, px, py, w - 8, 13, 1, '#0f766e', undefined, undefined, 1);
      c.fillStyle = '#ccfbf1'; c.font = '800 4.5px Segoe UI'; c.textAlign = 'center'; c.fillText(f.label ?? 'THINK BEFORE YOU CLICK', x + w / 2, py + 5.5);
      c.fillStyle = '#5eead4'; c.fillRect(px + 4, py + 8, w - 16, 1.2); c.fillRect(px + 6, py + 10, w - 20, 1.2);
      break;
    }
    case 'extinguisher': {
      c.fillStyle = 'rgba(5,4,12,.3)'; c.beginPath(); c.ellipse(x + 17, y + 25, 5, 2, 0, 0, Math.PI * 2); c.fill();
      box(c, x + 12, y + 10, 8, 15, 3.5, '#dc2626', '#f87171', '#991b1b', 1);
      box(c, x + 13.5, y + 7, 5, 4, 1, '#1f2937', undefined, undefined, 0.8);
      line(c, [x + 18.5, y + 8, x + 22, y + 10, x + 21, y + 16], '#111827', 1.2);
      box(c, x + 13, y + 15, 6, 4, 0.6, '#f8fafc', undefined, undefined, 0.5);
      break;
    }
    case 'boxes': {
      dropShadow(c, x + 3, y + 6, w - 6, h - 8, 2);
      const one = (bx: number, by: number, bw: number, bh: number) => {
        block(c, bx, by, bw, bh, 5, 1.5, '#c8925a', '#9a6a3c', '#ddb07c');
        line(c, [bx + bw / 2, by, bx + bw / 2, by + bh - 5], 'rgba(120,80,40,.6)', 2); // tape
        line(c, [bx + 3, by + 3, bx + 8, by + 3], 'rgba(30,30,30,.5)', 0.7);
      };
      one(x + 3, y + 10, 16, 18); one(x + 15, y + 4, 14, 15);
      break;
    }
    case 'cables': {
      const cols = ['#3b82f6', '#facc15', '#22c55e', '#f97316', '#e5e7eb'];
      for (let i = 0; i < 5; i++) {
        c.beginPath(); c.moveTo(x + 4, y + 8 + i * 1.6);
        c.bezierCurveTo(x + w * 0.3, y + 16 + i * 2, x + w * 0.6, y + 4 + i * 1.5, x + w - 4, y + 10 + i * 1.6);
        c.strokeStyle = 'rgba(5,4,12,.35)'; c.lineWidth = 2.6; c.stroke(); c.strokeStyle = cols[i]; c.lineWidth = 1.3; c.stroke();
      }
      box(c, x + w / 2 - 6, y + 7, 12, 10, 2, '#1f2937', '#374151', undefined, 0.9); // floor box
      break;
    }
  }
}

/* ---------------- dynamic layer ---------------- */
export const STATUS_COL: Record<DeviceStatus, string> = { normal: '#22c55e', compromised: '#ef4444', suspicious: '#f97316', offline: '#94a3b8', isolated: '#3b82f6', protected: '#3b82f6' };
const STATUS_TXT: Record<DeviceStatus, string> = { normal: 'Normal', compromised: '⚠ Compromised', suspicious: '! Suspicious', offline: '○ Offline', isolated: '⛓ Isolated', protected: '✓ Protected' };

/** Where each network device lives in the world (for LEDs, labels and effects). */
export const DEVICE_POS: Record<string, { x: number; y: number }> = (() => {
  const out: Record<string, { x: number; y: number }> = {};
  for (const f of FURNITURE) if (f.device) out[f.device] = { x: (f.x + f.w / 2) * TILE, y: (f.y + (f.kind === 'monitor' ? 0.3 : f.h / 2)) * TILE };
  out.vpn = { x: out.firewall.x + 8, y: out.firewall.y };
  return out;
})();

export interface FrameInput {
  t: number; reduced: boolean;
  cam: { x: number; y: number; scale: number }; vw: number; vh: number;
  player: { x: number; y: number; dir: 'up' | 'down' | 'left' | 'right'; walk: number | null };
  devices: Record<string, DeviceStatus>;
  roomAlerts: Record<string, 'alert' | 'warn' | 'ok'>;
  focus: { x: number; y: number; kind: 'npc' | 'pc' | 'panel'; id: string } | null;
  questNpc: NpcId | null;
  fx: { name: string; target: string; t: number }[];
  incident: boolean;
  /** route to the next objective; `strong` after the player has been stuck for a while */
  guide?: { path: { x: number; y: number }[]; tx: number; ty: number; label: string; strong: boolean } | null;
  dpr?: number;
}

/* The floor plan is a large supersampled image; scaling it every frame is the most expensive thing we draw.
 * While the zoom stays the same, a pre-scaled copy of the area around the camera is kept and copied 1:1
 * (pixel-aligned, so nothing shimmers); it is refreshed only when the camera nears its edge or the zoom changes. */
const BG = { cv: null as HTMLCanvasElement | null, scale: 0, dx: 0, dy: 0, lastScale: 0 };
const BG_PAD = 320;
function blitStatic(c: CanvasRenderingContext2D, stat: HTMLCanvasElement, scale: number, ox: number, oy: number, w: number, h: number) {
  c.setTransform(scale, 0, 0, scale, ox, oy);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'low';
  const x0 = Math.max(0, Math.floor(-ox / scale) - 2), y0 = Math.max(0, Math.floor(-oy / scale) - 2);
  const x1 = Math.min(WORLD_W, Math.ceil((w - ox) / scale) + 2), y1 = Math.min(WORLD_H, Math.ceil((h - oy) / scale) + 2);
  if (x1 > x0 && y1 > y0) c.drawImage(stat, x0 * SS, y0 * SS, (x1 - x0) * SS, (y1 - y0) * SS, x0, y0, x1 - x0, y1 - y0);
}
function drawBackground(c: CanvasRenderingContext2D, stat: HTMLCanvasElement, scale: number, ox: number, oy: number, vw: number, vh: number) {
  const steady = scale === BG.lastScale; BG.lastScale = scale;
  if (!steady || typeof document === 'undefined') { blitStatic(c, stat, scale, ox, oy, vw, vh); return; }   // zooming: draw directly
  const W = vw + BG_PAD * 2, H = vh + BG_PAD * 2;
  const b = BG, inside = b.cv && b.scale === scale && b.cv.width === W && b.cv.height === H
    && -ox >= b.dx && -oy >= b.dy && -ox + vw <= b.dx + W && -oy + vh <= b.dy + H;
  if (!inside) {
    b.cv ??= document.createElement('canvas');
    if (b.cv.width !== W || b.cv.height !== H) { b.cv.width = W; b.cv.height = H; }
    b.scale = scale; b.dx = -ox - BG_PAD; b.dy = -oy - BG_PAD;
    const bc = b.cv.getContext('2d')!;
    bc.setTransform(1, 0, 0, 1, 0, 0); bc.fillStyle = '#05080f'; bc.fillRect(0, 0, W, H);
    blitStatic(bc, stat, scale, -b.dx, -b.dy, W, H);
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false;
  c.drawImage(b.cv!, ox + b.dx, oy + b.dy);
  c.imageSmoothingEnabled = true;
}

/** The part of the world currently on screen (with a margin), so off-screen detail is skipped. */
const VIEW = { x0: 0, y0: 0, x1: WORLD_W, y1: WORLD_H };
const onScreen = (x: number, y: number, w: number, h: number) => x + w >= VIEW.x0 && y + h >= VIEW.y0 && x <= VIEW.x1 && y <= VIEW.y1;
const VIGNETTE: { key: string; g: CanvasGradient | null } = { key: '', g: null };
let MONITORS: Furniture[] | null = null;

export function drawFrame(c: CanvasRenderingContext2D, stat: HTMLCanvasElement, f: FrameInput) {
  const { cam, vw, vh, t } = f;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#05080f'; c.fillRect(0, 0, vw, vh);
  const ox = Math.round(vw / 2 - cam.x * cam.scale), oy = Math.round(vh / 2 - cam.y * cam.scale);
  const vx0 = Math.max(0, Math.floor(-ox / cam.scale) - 2), vy0 = Math.max(0, Math.floor(-oy / cam.scale) - 2);
  const vx1 = Math.min(WORLD_W, Math.ceil((vw - ox) / cam.scale) + 2), vy1 = Math.min(WORLD_H, Math.ceil((vh - oy) / cam.scale) + 2);
  drawBackground(c, stat, cam.scale, ox, oy, vw, vh);
  c.setTransform(cam.scale, 0, 0, cam.scale, ox, oy);
  VIEW.x0 = vx0 - 60; VIEW.y0 = vy0 - 80; VIEW.x1 = vx1 + 60; VIEW.y1 = vy1 + 60;
  const pulse = f.reduced ? 0.6 : 0.5 + 0.5 * Math.sin(t / 380);

  // room alert overlays (always paired with a text label)
  for (const r of ROOMS) {
    const a = f.roomAlerts[r.id];
    const x = r.x0 * TILE, y = r.y0 * TILE, w = (r.x1 - r.x0 + 1) * TILE, h = (r.y1 - r.y0 + 1) * TILE;
    if (!onScreen(x, y, w, h)) continue;
    if (a === 'alert' || a === 'warn') {
      c.fillStyle = a === 'alert' ? `rgba(239,68,68,${0.05 + pulse * 0.08})` : `rgba(249,115,22,${0.04 + pulse * 0.05})`;
      c.fillRect(x, y, w, h);
      c.strokeStyle = a === 'alert' ? `rgba(239,68,68,${0.4 + pulse * 0.4})` : 'rgba(249,115,22,.5)'; c.lineWidth = 3; c.setLineDash(a === 'warn' ? [10, 6] : []);
      c.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); c.setLineDash([]);
    }
    // room name plate
    const label = r.name.toUpperCase() + (a === 'alert' ? '  ⚠ ALERT' : a === 'warn' ? '  ! CHECK' : '');
    c.font = '700 10px Segoe UI, sans-serif'; c.textAlign = 'left';
    const tw = c.measureText(label).width + 14;
    const ly = y + h - 18, lx = (r.x0 + r.x1) / 2 < COLS / 2 ? x + 8 : x + w - tw - 8;
    c.fillStyle = a === 'alert' ? 'rgba(127,29,29,.92)' : a === 'warn' ? 'rgba(124,45,18,.9)' : 'rgba(15,23,42,.8)';
    rr(c, lx, ly, tw, 15, 4); c.fill();
    c.fillStyle = '#fff'; c.fillText(label, lx + 7, ly + 11);
  }

  // live screens
  screens(c, t, f);

  // device LEDs and status labels
  for (const [id, p] of Object.entries(DEVICE_POS)) {
    const st = f.devices[id]; if (!st || !onScreen(p.x - 40, p.y - 40, 80, 60)) continue;
    const col = STATUS_COL[st];
    const blink = st === 'compromised' ? (f.reduced ? 1 : (Math.sin(t / 160) > 0 ? 1 : 0.25)) : 1;
    c.globalAlpha = blink; c.fillStyle = col; c.beginPath(); c.arc(p.x + 12, p.y - 10, 3, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    if (st !== 'normal') {
      const txt = STATUS_TXT[st];
      c.font = '700 9px Segoe UI, sans-serif'; c.textAlign = 'center';
      const tw = c.measureText(txt).width + 10;
      c.fillStyle = 'rgba(2,6,23,.85)'; rr(c, p.x - tw / 2, p.y - 30, tw, 14, 4); c.fill();
      c.strokeStyle = col; c.lineWidth = 1.2; rr(c, p.x - tw / 2, p.y - 30, tw, 14, 4); c.stroke();
      c.fillStyle = '#fff'; c.fillText(txt, p.x, p.y - 20);
    }
  }

  // the object you can interact with glows (people are highlighted by their name tag instead)
  if (f.focus && f.focus.kind !== 'npc') drawGlow(c, glowTargets(f.focus.kind, f.focus.id), pulse, cam.scale);

  // guide path to the next objective, painted on the floor
  if (f.guide) drawGuidePath(c, f.guide, t, f.reduced);

  // characters sorted by depth
  const actors: { y: number; draw: () => void }[] = [];
  for (const n of NPC_SPOTS) {
    const x = n.x * TILE, y = n.y * TILE;
    if (!onScreen(x - 30, y - 60, 60, 90)) continue;
    actors.push({ y, draw: () => {
      drawCharacter(c, LOOKS[n.id], x, y, n.dir, t + n.x * 97, null, f.reduced);
      // name tag (depth-sorted with its owner, so people walking in front cover it)
      c.font = '800 8.5px Segoe UI, sans-serif'; c.textAlign = 'center';
      const name = LOOKS[n.id].name, tw = c.measureText(name).width + 10;
      const lit = f.focus?.kind === 'npc' && f.focus.id === n.id;
      box(c, x - tw / 2, y + 10, tw, 12, 6, lit ? '#facc15' : 'rgba(23,19,31,.82)', undefined, undefined, 1.2);
      c.fillStyle = lit ? '#1c1917' : '#f8fafc'; c.fillText(name, x, y + 19);
      if (f.questNpc === n.id) {
        const by = y - 42 - (f.reduced ? 0 : Math.abs(Math.sin(t / 300)) * 5);
        c.beginPath(); c.moveTo(x - 3, by + 8); c.lineTo(x, by + 13); c.lineTo(x + 3, by + 8); c.closePath();
        c.fillStyle = '#facc15'; c.fill(); c.strokeStyle = OL; c.lineWidth = 2; c.stroke();
        box(c, x - 9, by - 9, 18, 18, 6, '#facc15', '#fde68a');
        c.fillStyle = OL; c.font = '900 13px Segoe UI'; c.textAlign = 'center'; c.fillText('!', x, by + 5);
      }
    } });
  }
  actors.push({ y: f.player.y, draw: () => drawCharacter(c, LOOKS.player, f.player.x, f.player.y, f.player.dir, t, f.player.walk, f.reduced) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());


  // effects
  const now = performance.now();
  for (const e of f.fx) {
    const p = DEVICE_POS[e.target]; if (!p) continue;
    const age = (now - e.t) / 1000; if (age > 1.6) continue;
    const col = e.name === 'recover' ? '34,197,94' : e.name === 'contain' ? '59,130,246' : '250,204,21';
    for (let i = 0; i < 3; i++) {
      const a = age - i * 0.18; if (a < 0) continue;
      c.strokeStyle = `rgba(${col},${Math.max(0, 1 - a / 1.2)})`; c.lineWidth = 3;
      c.beginPath(); c.arc(p.x, p.y, 10 + a * 70, 0, Math.PI * 2); c.stroke();
    }
  }

  // objective marker above the target, drawn over everything in the world
  if (f.guide) drawGuideMarker(c, f.guide, t, f.reduced);

  // vignette during incidents
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (f.incident) {
    // one cached gradient per canvas size; the pulse is applied with alpha
    const key = vw + 'x' + vh;
    if (VIGNETTE.key !== key) {
      const g = c.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
      g.addColorStop(0, 'rgba(80,0,0,0)'); g.addColorStop(1, 'rgba(80,0,0,1)');
      VIGNETTE.key = key; VIGNETTE.g = g;
    }
    c.globalAlpha = 0.18 + (f.reduced ? 0 : pulse * 0.08); c.fillStyle = VIGNETTE.g!; c.fillRect(0, 0, vw, vh); c.globalAlpha = 1;
  }
  if (f.guide) drawEdgePointer(c, f, pulse);
}

/* ---------------- guide: floor arrows, target marker, edge pointer ---------------- */
const GUIDE = '#facc15';
function drawGuidePath(c: CanvasRenderingContext2D, g: NonNullable<FrameInput['guide']>, t: number, reduced: boolean) {
  const p = g.path; if (p.length < 2) return;
  const gap = 26, shift = reduced ? 0 : (t / 28) % gap;
  // soft glowing trail
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(p[0].x, p[0].y); for (const q of p.slice(1)) c.lineTo(q.x, q.y);
  c.strokeStyle = `rgba(250,204,21,${g.strong ? 0.22 : 0.12})`; c.lineWidth = g.strong ? 14 : 10; c.stroke();
  // moving chevrons
  let along = gap - shift, total = 0;
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], len = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    while (along <= total + len) {
      const k = (along - total) / len, x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k;
      if (along > 18) {
        c.save(); c.translate(x, y); c.rotate(ang);
        const s = g.strong ? 1.25 : 1;
        c.beginPath(); c.moveTo(-5 * s, -6 * s); c.lineTo(3 * s, 0); c.lineTo(-5 * s, 6 * s);
        c.strokeStyle = 'rgba(20,16,30,.7)'; c.lineWidth = 5.5 * s; c.stroke();
        c.strokeStyle = GUIDE; c.lineWidth = 3 * s; c.stroke();
        c.restore();
      }
      along += gap;
    }
    total += len;
  }
  // target ring on the floor
  const pulse = reduced ? 0.5 : (t / 900) % 1;
  c.strokeStyle = `rgba(250,204,21,${0.9 - pulse * 0.8})`; c.lineWidth = 2.5;
  c.beginPath(); c.ellipse(g.tx, g.ty + 2, 12 + pulse * 14, (12 + pulse * 14) * 0.55, 0, 0, Math.PI * 2); c.stroke();
  c.restore();
}
function drawGuideMarker(c: CanvasRenderingContext2D, g: NonNullable<FrameInput['guide']>, t: number, reduced: boolean) {
  const bob = reduced ? 0 : Math.sin(t / 260) * 4, x = g.tx, y = g.ty - 52 + bob;
  c.save();
  c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.lineTo(x, y + 12); c.closePath();
  c.fillStyle = GUIDE; c.fill(); c.strokeStyle = OL; c.lineWidth = 2.2; c.lineJoin = 'round'; c.stroke();
  c.font = '800 9px Segoe UI, sans-serif'; c.textAlign = 'center';
  const tw = c.measureText(g.label).width + 12;
  box(c, x - tw / 2, y - 18, tw, 14, 7, 'rgba(23,19,31,.88)', undefined, undefined, 1.4);
  c.fillStyle = '#fef9c3'; c.fillText(g.label, x, y - 8);
  c.restore();
}
function drawEdgePointer(c: CanvasRenderingContext2D, f: FrameInput, pulse: number) {
  const g = f.guide!, s = f.cam.scale, dpr = f.dpr ?? 1;
  const sx = (g.tx - f.cam.x) * s + f.vw / 2, sy = (g.ty - f.cam.y) * s + f.vh / 2;
  const m = 46 * dpr;
  if (sx > m && sx < f.vw - m && sy > m && sy < f.vh - m) return;
  const cx = f.vw / 2, cy = f.vh / 2, ang = Math.atan2(sy - cy, sx - cx);
  const kx = (f.vw / 2 - m) / Math.max(1e-6, Math.abs(Math.cos(ang))), ky = (f.vh / 2 - m) / Math.max(1e-6, Math.abs(Math.sin(ang)));
  const r = Math.min(kx, ky), x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
  c.save(); c.translate(x, y); c.scale(dpr, dpr);
  c.beginPath(); c.arc(0, 0, 17 + pulse * 2, 0, Math.PI * 2); c.fillStyle = 'rgba(23,19,31,.85)'; c.fill(); c.strokeStyle = GUIDE; c.lineWidth = 2; c.stroke();
  c.rotate(ang); c.beginPath(); c.moveTo(-6, -8); c.lineTo(9, 0); c.lineTo(-6, 8); c.closePath(); c.fillStyle = GUIDE; c.fill();
  c.restore();
}

function screens(c: CanvasRenderingContext2D, t: number, f: FrameInput) {
  // SOC video wall: world map + alert bars
  const vw = FURNITURE.find(x => x.kind === 'videowall')!;
  if (onScreen(vw.x * TILE, vw.y * TILE, vw.w * TILE, vw.h * TILE)) for (let i = 0; i < vw.w * 2; i++) {
    const x = vw.x * TILE + 3 + i * 16, y = vw.y * TILE + 7;
    const alert = f.incident && i % 3 === (Math.floor(t / 900) % 3);
    c.fillStyle = alert ? 'rgba(239,68,68,.75)' : i % 2 ? '#0e7490' : '#155e75';
    c.fillRect(x + 1, y + 2 + ((i * 7) % 9), 11, 3);
    c.fillStyle = alert ? '#fecaca' : '#67e8f9';
    const h = 4 + Math.abs(Math.sin(t / 600 + i)) * 8;
    c.fillRect(x + 2, y + 18 - h, 2, h); c.fillRect(x + 6, y + 18 - h * 0.6, 2, h * 0.6); c.fillRect(x + 10, y + 18 - h * 0.8, 2, h * 0.8);
  }
  // grid wall: telemetry trace
  const gw = FURNITURE.find(x => x.kind === 'gridwall')!;
  const gs = f.devices['grid-mon'];
  if (onScreen(gw.x * TILE, gw.y * TILE, gw.w * TILE, gw.h * TILE)) {
  const gx = gw.x * TILE + 4, gy = gw.y * TILE + 6, gwid = gw.w * TILE - 8;
  c.strokeStyle = gs === 'isolated' || gs === 'offline' ? '#64748b' : gs === 'compromised' ? '#f97316' : '#22c55e'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i <= gwid; i += 3) { const v = gs === 'isolated' || gs === 'offline' ? 0 : Math.sin((i + t / 20) / 9) * 5 + Math.sin((i + t / 9) / 4) * 2; i === 0 ? c.moveTo(gx + i, gy + 14 + v) : c.lineTo(gx + i, gy + 14 + v); }
  c.stroke();
  if (gs === 'isolated' || gs === 'offline') { c.fillStyle = '#fca5a5'; c.font = '700 9px Segoe UI'; c.textAlign = 'center'; c.fillText('TELEMETRY LOST', gx + gwid / 2, gy + 12); }
  }
  // monitors glow
  MONITORS ??= FURNITURE.filter(x => x.kind === 'monitor');
  for (const m of MONITORS) {
    if (!onScreen(m.x * TILE, m.y * TILE, TILE, TILE)) continue;
    const st = m.device ? f.devices[m.device === 'srv-ctrl' ? 'soc-ws' : m.device] : 'normal';
    const sx = m.x * TILE + 5, sy = m.y * TILE + 2, sw = TILE - 10, sh = 11.5;
    if (st === 'compromised') { c.fillStyle = `rgba(239,68,68,${0.55 + 0.3 * Math.sin(t / 200)})`; c.fillRect(sx, sy, sw, sh); c.fillStyle = '#fee2e2'; c.font = '900 7px Segoe UI'; c.textAlign = 'center'; c.fillText('!', sx + sw / 2, sy + 9); continue; }
    const g = c.createLinearGradient(0, sy, 0, sy + sh); g.addColorStop(0, '#1d4f7a'); g.addColorStop(1, '#0e3355');
    c.fillStyle = g; c.fillRect(sx, sy, sw, sh);
    c.fillStyle = 'rgba(14,165,233,.85)'; c.fillRect(sx, sy, sw, 1.6);                       // title bar
    c.fillStyle = 'rgba(186,230,253,.55)'; for (let i = 0; i < 3; i++) c.fillRect(sx + 2, sy + 3.5 + i * 2.4, (sw - 8) * (0.5 + 0.5 * Math.abs(Math.sin(i * 1.7 + m.x))), 1);
    c.fillStyle = 'rgba(74,222,128,.8)'; c.fillRect(sx + sw - 5, sy + 3.5, 3, 3);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(sx, sy + sh); c.lineTo(sx + 7, sy); c.lineTo(sx + 11, sy); c.lineTo(sx + 4, sy + sh); c.fill(); // glare
  }
}

/* ---------------- interaction glow ---------------- */
const PANEL_FURNITURE: Record<string, (fu: Furniture) => boolean> = {
  racks: fu => ['fin-srv', 'file-srv', 'backup-srv'].includes(fu.device ?? ''),
  router: fu => fu.kind === 'router' || fu.kind === 'firewall',
  grid: fu => fu.kind === 'gridwall',
  govrack: fu => fu.device === 'gov-data' || fu.device === 'hr-app',
  cabinet: fu => fu.kind === 'cabinet' && fu.label === 'Records cabinet',
  videowall: fu => fu.kind === 'videowall'
};
const glowCache = new Map<string, { x: number; y: number; w: number; h: number }[]>();
function glowTargets(kind: 'pc' | 'panel', id: string) {
  const key = kind + ':' + id;
  let out = glowCache.get(key);
  if (!out) {
    const match = kind === 'pc' ? (fu: Furniture) => fu.kind === 'monitor' && fu.device === id : PANEL_FURNITURE[id] ?? (() => false);
    out = FURNITURE.filter(match).map(fu => fu.kind === 'monitor'
      ? { x: fu.x * TILE + 3, y: fu.y * TILE, w: TILE - 6, h: 26 }
      : { x: fu.x * TILE + 2, y: fu.y * TILE + 1, w: fu.w * TILE - 4, h: fu.h * TILE - 2 });
    glowCache.set(key, out);
  }
  return out;
}
function drawGlow(c: CanvasRenderingContext2D, rects: { x: number; y: number; w: number; h: number }[], pulse: number, scale: number) {
  c.save();
  c.shadowColor = 'rgba(253,224,71,.95)';
  c.shadowBlur = (10 + pulse * 12) * scale;
  for (const r of rects) {
    rr(c, r.x, r.y, r.w, r.h, 5);
    c.fillStyle = `rgba(253,224,71,${0.1 + pulse * 0.12})`; c.fill();
    c.strokeStyle = `rgba(254,240,138,${0.75 + pulse * 0.25})`; c.lineWidth = 2; c.stroke();
  }
  c.restore();
}
