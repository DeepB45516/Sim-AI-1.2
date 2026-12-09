import type { NpcId } from '../missions/types';
import type { DeviceStatus } from '../types';
import { drawCharacter, LOOKS, OUTLINE } from './characters';
import { COLS, FURNITURE, GRID, NPC_SPOTS, ROOMS, ROWS, TILE, WORLD_H, WORLD_W, type Furniture } from './map';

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
export function buildStaticLayer(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = WORLD_W * SS; cv.height = WORLD_H * SS;
  const c = cv.getContext('2d')!;
  c.scale(SS, SS);
  c.fillStyle = '#0a0d18'; c.fillRect(0, 0, WORLD_W, WORLD_H);

  /* floors */
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const cell = GRID[y][x];
    if (cell === 'wall') continue;
    const room = ROOMS.find(r => r.id === cell);
    const px = x * TILE, py = y * TILE;
    if (room?.id === 'office') {
      // warm wood planks with dark seams
      c.fillStyle = room.floor[(y + (x >> 1)) % 2]; c.fillRect(px, py, TILE, TILE);
      // wood grain
      c.strokeStyle = 'rgba(60,35,15,.18)'; c.lineWidth = 0.7;
      for (let i = 0; i < 3; i++) { const gy = py + 7 + i * 9 + ((x * 7 + y * 3 + i * 5) % 4); c.beginPath(); c.moveTo(px, gy); c.bezierCurveTo(px + 10, gy - 1.5, px + 20, gy + 1.5, px + TILE, gy); c.stroke(); }
      c.fillStyle = 'rgba(255,240,220,.05)'; c.fillRect(px, py + 1, TILE, 2);
      c.fillStyle = 'rgba(30,18,8,.35)'; c.fillRect(px, py + TILE - 1, TILE, 1);
      if ((x + y * 3) % 4 === 0) c.fillRect(px + TILE - 1, py, 1, TILE);
    } else if (room) {
      // metal floor plates with bevel and rivets
      c.fillStyle = room.floor[(x + y) % 2]; c.fillRect(px, py, TILE, TILE);
      // subtle panel seams + speckle so the floor reads as a real surface
      c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(px + 1, py + 1, TILE - 2, 1);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(px, py + TILE - 1, TILE, 1); c.fillRect(px + TILE - 1, py, 1, TILE);
      for (let i = 0; i < 6; i++) { const n = (x * 73 + y * 151 + i * 37) % 997; c.fillStyle = n % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; c.fillRect(px + (n % 29) + 1, py + ((n >> 3) % 29) + 1, 1.4, 1.4); }
      c.fillStyle = 'rgba(255,255,255,.09)';
      for (const [a, b] of [[4, 4], [TILE - 4, TILE - 4]]) { c.beginPath(); c.arc(px + a, py + b, 0.8, 0, Math.PI * 2); c.fill(); }
      if (room.id === 'server' && (x + y) % 3 === 0) { c.fillStyle = 'rgba(15,23,42,.5)'; for (let i = 0; i < 4; i++) c.fillRect(px + 8, py + 9 + i * 4, TILE - 16, 1.6); } // vent grilles
    } else {
      // corridor: lighter steel plates
      c.fillStyle = (x + y) % 2 ? '#525b6f' : '#4c5568'; c.fillRect(px, py, TILE, TILE);
      c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(px + 1, py + 1, TILE - 2, 2);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(px + 1, py + TILE - 3, TILE - 2, 2);
      if (cell === 'entrance') { c.fillStyle = '#26324a'; c.fillRect(px, py, TILE, TILE); }
    }
  }
  // corridor guide stripes
  c.fillStyle = 'rgba(20,184,166,.16)';
  c.fillRect(21.3 * TILE, 1 * TILE, 1.4 * TILE, 28 * TILE); c.fillRect(1 * TILE, 14.3 * TILE, 42 * TILE, 0.4 * TILE);
  c.strokeStyle = 'rgba(94,234,212,.2)'; c.lineWidth = 1.5; c.setLineDash([10, 8]);
  c.beginPath(); c.moveTo(22 * TILE, 1 * TILE); c.lineTo(22 * TILE, 29 * TILE); c.moveTo(1 * TILE, 14.5 * TILE); c.lineTo(43 * TILE, 14.5 * TILE); c.stroke(); c.setLineDash([]);

  /* doorways: hazard stripes + sliding door rails */
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (GRID[y][x] === 'door') {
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
  const warm: Record<string, string> = { soc: 'rgba(120,220,255,.07)', server: 'rgba(140,150,255,.07)', office: 'rgba(255,214,160,.10)', gov: 'rgba(255,200,140,.07)' };
  for (const r of ROOMS) for (let ly = r.y0 + 3; ly <= r.y1 - 1; ly += 5) for (let lx = r.x0 + 3; lx <= r.x1 - 1; lx += 6) pool(lx * TILE, ly * TILE, 4.2 * TILE, warm[r.id]);
  for (let ly = 3; ly < 28; ly += 6) pool(22 * TILE, ly * TILE, 3.4 * TILE, 'rgba(200,255,250,.06)');
  c.globalCompositeOperation = 'source-over';

  /* entrance mat & sign */
  box(c, 20.6 * TILE, 28.2 * TILE, 2.8 * TILE, 1.6 * TILE, 7, '#0f766e', '#14b8a6');
  c.fillStyle = '#ecfeff'; c.font = '800 11px Segoe UI, sans-serif'; c.textAlign = 'center'; c.fillText('NEXUS HQ · ENTRANCE', 22 * TILE, 29.25 * TILE);

  for (const f of FURNITURE) drawFurniture(c, f);
  return cv;
}

function drawFurniture(c: CanvasRenderingContext2D, f: Furniture) {
  const x = f.x * TILE, y = f.y * TILE, w = f.w * TILE, h = f.h * TILE;
  switch (f.kind) {
    case 'desk': {
      dropShadow(c, x + 2, y + 6, w - 4, h - 9);
      box(c, x + 2, y + 6, w - 4, h - 9, 5, '#c08552', '#d9a171', '#9a6638');
      // chair
      box(c, x + w / 2 - 9, y + h + 1, 18, 12, 5, '#3d4b66', '#55678a');
      // small desk clutter
      box(c, x + w - 16, y + 9, 7, 6, 1.5, '#f8fafc', undefined, undefined, 1.3);
      dot(c, x + 10, y + 12, 3, '#f97316', 1.3);
      break;
    }
    case 'monitor': {
      box(c, x + 4, y + 1, w - 8, 15, 3, '#262c3d');
      c.fillStyle = '#1e3a5f'; c.fillRect(x + 6, y + 3, w - 12, 11);
      box(c, x + w / 2 - 3, y + 15, 6, 4, 1, '#475569', undefined, undefined, 1.3);
      box(c, x + 5, y + 20, w - 10, 5, 2, '#e2e8f0', undefined, '#94a3b8', 1.4);
      break;
    }
    case 'rack': case 'hrserver': {
      dropShadow(c, x + 3, y + 2, w - 6, h - 4);
      box(c, x + 3, y + 2, w - 6, h - 4, 5, '#2d3649', '#43506a', '#1f2533');
      for (let i = 0; i < 5; i++) {
        box(c, x + 7, y + 10 + i * 9.5, w - 14, 6.5, 1.5, '#141a26', undefined, undefined, 1.2);
        c.fillStyle = i % 2 ? '#38bdf8' : '#4ade80'; c.fillRect(x + w - 13, y + 12 + i * 9.5, 2.5, 2.5);
        c.fillStyle = '#3b4659'; c.fillRect(x + 10, y + 12.5 + i * 9.5, w - 28, 1.6);
      }
      if (f.kind === 'hrserver') { c.fillStyle = '#f8fafc'; c.font = '800 7px Segoe UI'; c.textAlign = 'center'; c.fillText('HR', x + w / 2, y + 8.5); }
      break;
    }
    case 'router': case 'firewall': {
      dropShadow(c, x + 3, y + 8, w - 6, h - 12);
      const r = f.kind === 'router';
      box(c, x + 3, y + 8, w - 6, h - 14, 6, r ? '#3730a3' : '#991b1b', r ? '#4f46e5' : '#dc2626', r ? '#272273' : '#6f1212');
      for (let i = 0; i < 7; i++) box(c, x + 9 + i * 6.5, y + 27, 4.5, 5, 1, '#0b1020', undefined, undefined, 1);
      c.fillStyle = '#fff'; c.font = '800 8px Segoe UI'; c.textAlign = 'center'; c.fillText(r ? 'CORE RT-01' : 'FW-01 · VPN', x + w / 2, y + 22);
      break;
    }
    case 'videowall': {
      box(c, x, y + 4, w, h + 2, 4, '#0b1020', '#1c2436');
      for (let i = 0; i < f.w * 2; i++) box(c, x + 3 + i * 16, y + 7, 13, 21, 2, '#0c1b33', undefined, undefined, 1.3);
      break;
    }
    case 'gridwall': {
      box(c, x, y + 2, w, h + 4, 4, '#0b1020', '#1c2436');
      c.strokeStyle = '#f59e0b'; c.lineWidth = 1.2; c.strokeRect(x + 3, y + 5, w - 6, h - 2);
      break;
    }
    case 'console': {
      dropShadow(c, x, y + 4, w, h - 4);
      box(c, x, y + 4, w, h - 6, 6, '#56657e', '#73839e', '#3d4a5f');
      for (let i = 0; i < f.w; i++) { box(c, x + 6 + i * TILE, y + 8, TILE - 12, 10, 2, '#0f172a', undefined, undefined, 1.3); c.fillStyle = 'rgba(34,211,238,.55)'; c.fillRect(x + 9 + i * TILE, y + 11, TILE - 18, 2); }
      break;
    }
    case 'table': {
      for (let i = 0; i < f.w; i++) { box(c, x + 8 + i * TILE, y - 5, 15, 9, 3.5, '#3d4b66', '#55678a'); box(c, x + 8 + i * TILE, y + h - 3, 15, 9, 3.5, '#3d4b66', '#55678a'); }
      dropShadow(c, x + 4, y + 4, w - 8, h - 8, 10);
      box(c, x + 4, y + 4, w - 8, h - 8, 10, '#eef2f7', '#ffffff', '#c7d0dd');
      box(c, x + w / 2 - 8, y + h / 2 - 5, 16, 9, 2, '#fde68a', undefined, undefined, 1.3);
      break;
    }
    case 'sofa': {
      dropShadow(c, x, y, w, h);
      box(c, x + 2, y + 1, w - 4, h - 1, 9, '#0f766e', '#14b8a6', '#0b5a53');
      for (let i = 0; i < f.w; i++) box(c, x + 7 + i * TILE, y + 9, TILE - 12, h - 14, 5, '#2dd4bf', '#5eead4', undefined, 1.5);
      break;
    }
    case 'plant': {
      c.fillStyle = 'rgba(10,8,20,.3)'; c.beginPath(); c.ellipse(x + 16, y + 28, 10, 4, 0, 0, Math.PI * 2); c.fill();
      box(c, x + 9, y + 16, 14, 12, 3, '#d9622b', '#f07b45', '#b14c1c', 1.8);
      const leaves: [number, number, number][] = [[16, 11, 8], [9, 13, 6], [23, 13, 6], [16, 4, 5.5]];
      for (const [a, b, r] of leaves) dot(c, x + a, y + b, r + 0.7, LINE, 0);
      for (const [a, b, r] of leaves) {
        const lg = c.createRadialGradient(x + a - r * 0.4, y + b - r * 0.4, 0.5, x + a, y + b, r);
        lg.addColorStop(0, '#5fd17f'); lg.addColorStop(1, '#17733a');
        c.fillStyle = lg; c.beginPath(); c.arc(x + a, y + b, r, 0, Math.PI * 2); c.fill();
      }
      break;
    }
    case 'cabinet': {
      dropShadow(c, x + 2, y + 2, w - 4, h - 4, 4);
      box(c, x + 3, y + 2, w - 6, h - 4, 4, '#8592a8', '#a3afc2', '#66738a');
      for (let i = 0; i < f.h * 2; i++) { box(c, x + 6, y + 8 + i * 14, w - 12, 10, 2, '#738096', undefined, undefined, 1.3); c.fillStyle = '#f1f5f9'; c.fillRect(x + w / 2 - 3, y + 12 + i * 14, 6, 2); }
      break;
    }
    case 'printer': {
      dropShadow(c, x + 3, y + 6, w - 6, h - 8);
      box(c, x + 9, y + 2, w - 18, 7, 1, '#ffffff', undefined, undefined, 1.3);
      box(c, x + 3, y + 6, w - 6, h - 10, 5, '#e5e7eb', '#f8fafc', '#b8c0cc');
      c.fillStyle = OL; c.fillRect(x + 7, y + 12, w - 14, 2.5);
      dot(c, x + w - 8, y + h - 9, 1.6, '#22c55e', 1);
      break;
    }
    case 'coffee': {
      dropShadow(c, x + 3, y + 3, w - 6, h - 6);
      box(c, x + 4, y + 3, w - 8, h - 6, 5, '#3a3330', '#57504b', '#221d1b');
      dot(c, x + 16, y + 10, 2.2, '#ef4444', 1);
      box(c, x + 11.5, y + 16, 9, 8, 2, '#f5f5f4', undefined, undefined, 1.3);
      break;
    }
    case 'water': {
      c.fillStyle = 'rgba(10,8,20,.3)'; c.beginPath(); c.ellipse(x + 16, y + 28, 9, 3, 0, 0, Math.PI * 2); c.fill();
      box(c, x + 9, y + 12, 14, 16, 3, '#e2e8f0', '#f8fafc', '#b8c0cc', 1.8);
      box(c, x + 10, y + 1, 12, 12, 6, '#7dd3fc', '#bae6fd', undefined, 1.8);
      break;
    }
    case 'shelf': {
      dropShadow(c, x, y, w, h, 3);
      box(c, x + 2, y + 2, w - 4, h - 6, 3, '#8a4b1c', '#a65d27', '#6b3913');
      const cols = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6'];
      for (let i = 0; i < f.w * 5; i++) box(c, x + 5 + i * 6, y + 6 + (i % 3 === 0 ? 2 : 0), 4.5, 14 - (i % 3 === 0 ? 2 : 0), 1, cols[i % cols.length], undefined, undefined, 1);
      break;
    }
    case 'whiteboard': {
      box(c, x + 2, y + 6, w - 4, h - 8, 3, '#f8fafc', undefined, '#dbe2ea');
      c.lineWidth = 1.6; c.strokeStyle = '#2563eb'; c.beginPath(); c.moveTo(x + 8, y + 14); c.lineTo(x + 30, y + 12); c.moveTo(x + 8, y + 19); c.lineTo(x + 42, y + 19); c.stroke();
      c.strokeStyle = '#dc2626'; c.beginPath(); c.arc(x + 51, y + 15, 4.5, 0, Math.PI * 2); c.stroke();
      break;
    }
    case 'flag': {
      box(c, x + 14, y + 2, 3.5, 27, 1.5, '#a8a29e', undefined, undefined, 1.5);
      box(c, x + 17, y + 3, 13, 9, 1, '#1e3a8a', undefined, undefined, 1.5);
      dot(c, x + 23.5, y + 7.5, 2, '#fbbf24', 0);
      break;
    }
    case 'rug': {
      rr(c, x + 4, y + 4, w - 8, h - 8, 12); c.fillStyle = 'rgba(20,184,166,.2)'; c.fill(); c.strokeStyle = 'rgba(23,19,31,.45)'; c.lineWidth = 2; c.stroke();
      c.strokeStyle = 'rgba(94,234,212,.4)'; c.lineWidth = 2; c.setLineDash([6, 5]); rr(c, x + 10, y + 10, w - 20, h - 20, 8); c.stroke(); c.setLineDash([]);
      break;
    }
    case 'bench': {
      dropShadow(c, x + 4, y + 2, w - 8, h - 4);
      box(c, x + 6, y + 2, w - 12, h - 4, 5, '#b7791f', '#d69e2e', '#8a5a14');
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
}

export function drawFrame(c: CanvasRenderingContext2D, stat: HTMLCanvasElement, f: FrameInput) {
  const { cam, vw, vh, t } = f;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#05080f'; c.fillRect(0, 0, vw, vh);
  c.setTransform(cam.scale, 0, 0, cam.scale, Math.round(vw / 2 - cam.x * cam.scale), Math.round(vh / 2 - cam.y * cam.scale));
  c.imageSmoothingEnabled = true;
  c.drawImage(stat, 0, 0, WORLD_W, WORLD_H);
  const pulse = f.reduced ? 0.6 : 0.5 + 0.5 * Math.sin(t / 380);

  // room alert overlays (always paired with a text label)
  for (const r of ROOMS) {
    const a = f.roomAlerts[r.id];
    const x = r.x0 * TILE, y = r.y0 * TILE, w = (r.x1 - r.x0 + 1) * TILE, h = (r.y1 - r.y0 + 1) * TILE;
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
    const ly = r.id === 'office' || r.id === 'gov' ? (r.y1 + 1) * TILE - 18 : r.y0 * TILE + (r.id === 'soc' ? h - 18 : h - 18);
    const lx = r.id === 'soc' || r.id === 'office' ? x + 8 : x + w - tw - 8;
    c.fillStyle = a === 'alert' ? 'rgba(127,29,29,.92)' : a === 'warn' ? 'rgba(124,45,18,.9)' : 'rgba(15,23,42,.8)';
    rr(c, lx, ly, tw, 15, 4); c.fill();
    c.fillStyle = '#fff'; c.fillText(label, lx + 7, ly + 11);
  }

  // live screens
  screens(c, t, f);

  // device LEDs and status labels
  for (const [id, p] of Object.entries(DEVICE_POS)) {
    const st = f.devices[id]; if (!st) continue;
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

  // characters sorted by depth
  const actors: { y: number; draw: () => void }[] = [];
  for (const n of NPC_SPOTS) {
    const x = n.x * TILE, y = n.y * TILE;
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

  // vignette during incidents
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (f.incident) {
    const g = c.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(80,0,0,${0.18 + (f.reduced ? 0 : pulse * 0.08)})`);
    c.fillStyle = g; c.fillRect(0, 0, vw, vh);
  }
}

function screens(c: CanvasRenderingContext2D, t: number, f: FrameInput) {
  // SOC video wall: world map + alert bars
  const vw = FURNITURE.find(x => x.kind === 'videowall')!;
  for (let i = 0; i < vw.w * 2; i++) {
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
  const gx = gw.x * TILE + 4, gy = gw.y * TILE + 6, gwid = gw.w * TILE - 8;
  c.strokeStyle = gs === 'isolated' || gs === 'offline' ? '#64748b' : gs === 'compromised' ? '#f97316' : '#22c55e'; c.lineWidth = 1.5; c.beginPath();
  for (let i = 0; i <= gwid; i += 3) { const v = gs === 'isolated' || gs === 'offline' ? 0 : Math.sin((i + t / 20) / 9) * 5 + Math.sin((i + t / 9) / 4) * 2; i === 0 ? c.moveTo(gx + i, gy + 14 + v) : c.lineTo(gx + i, gy + 14 + v); }
  c.stroke();
  if (gs === 'isolated' || gs === 'offline') { c.fillStyle = '#fca5a5'; c.font = '700 9px Segoe UI'; c.textAlign = 'center'; c.fillText('TELEMETRY LOST', gx + gwid / 2, gy + 12); }
  // monitors glow
  for (const m of FURNITURE.filter(x => x.kind === 'monitor')) {
    const st = m.device ? f.devices[m.device === 'srv-ctrl' ? 'soc-ws' : m.device] : 'normal';
    c.fillStyle = st === 'compromised' ? `rgba(239,68,68,${0.5 + 0.3 * Math.sin(t / 200)})` : 'rgba(56,189,248,.55)';
    c.fillRect(m.x * TILE + 5, m.y * TILE + 4, TILE - 10, 10);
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
