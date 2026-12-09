/* Procedurally drawn anime-style characters: taller proportions, large glossy eyes,
 * layered spiky hair with a highlight ring, soft gradient shading and fine line art.
 * Original art, no external assets. */
import type { NpcId } from '../missions/types';

export type HairStyle = 'short' | 'long' | 'bun' | 'buzz' | 'curly' | 'ponytail' | 'swoop';
export type Outfit = 'jacket' | 'suit' | 'hoodie' | 'shirt' | 'polo';
export interface Look {
  name: string;
  outfit: Outfit; main: string; shade: string; trim: string;
  skin: string; skinShade: string; hair: string; hairShade: string; hairLight: string; hairStyle: HairStyle;
  eye: string; pants: string; shoes: string;
  accessory?: 'badge' | 'glasses' | 'tie' | 'headset' | 'lanyard' | 'earpiece';
}

export const LOOKS: Record<NpcId | 'player', Look> = {
  player: { name: 'You', outfit: 'jacket', main: '#14b8a6', shade: '#0b7d72', trim: '#f1f5f9', skin: '#f2c9a5', skinShade: '#d9a582', hair: '#2b2335', hairShade: '#17121e', hairLight: '#6b5a86', hairStyle: 'swoop', eye: '#0ea5e9', pants: '#26324a', shoes: '#e2e8f0', accessory: 'badge' },
  alex: { name: 'Alex', outfit: 'suit', main: '#4b5568', shade: '#313848', trim: '#f1f5f9', skin: '#f5cfaa', skinShade: '#dcab85', hair: '#5b3a28', hairShade: '#3a2418', hairLight: '#9a6a4c', hairStyle: 'bun', eye: '#7c4a1e', pants: '#1e2433', shoes: '#111827', accessory: 'headset' },
  david: { name: 'David', outfit: 'polo', main: '#3b82f6', shade: '#1f5fd1', trim: '#dbeafe', skin: '#9a6035', skinShade: '#784523', hair: '#17120f', hairShade: '#050403', hairLight: '#4a3c33', hairStyle: 'buzz', eye: '#3f2a14', pants: '#3f4a5c', shoes: '#1f2937', accessory: 'lanyard' },
  sarah: { name: 'Sarah', outfit: 'shirt', main: '#ec4899', shade: '#b8306f', trim: '#fdf2f8', skin: '#fbd9b8', skinShade: '#e3b48e', hair: '#b4441b', hairShade: '#7a2a0d', hairLight: '#f08a5a', hairStyle: 'ponytail', eye: '#15803d', pants: '#27303f', shoes: '#7c2d12', accessory: 'glasses' },
  ryan: { name: 'Ryan', outfit: 'shirt', main: '#f8fafc', shade: '#c6d0dd', trim: '#94a3b8', skin: '#d29a63', skinShade: '#b07a45', hair: '#1c1612', hairShade: '#090706', hairLight: '#54473d', hairStyle: 'short', eye: '#4a2c12', pants: '#334155', shoes: '#3b2a1e', accessory: 'tie' },
  marcus: { name: 'Marcus', outfit: 'hoodie', main: '#8b5cf6', shade: '#6235cf', trim: '#ede9fe', skin: '#ffe0c0', skinShade: '#ebbb92', hair: '#c98a2b', hairShade: '#8d5c16', hairLight: '#f4c46c', hairStyle: 'curly', eye: '#2563eb', pants: '#252b38', shoes: '#e5e7eb', accessory: 'glasses' },
  james: { name: 'James', outfit: 'suit', main: '#1e3a8a', shade: '#132661', trim: '#f8fafc', skin: '#74432a', skinShade: '#56301c', hair: '#15100d', hairShade: '#000000', hairLight: '#4a3d35', hairStyle: 'short', eye: '#2b1a0e', pants: '#0f172a', shoes: '#0b0f19', accessory: 'earpiece' }
};

type Dir = 'up' | 'down' | 'left' | 'right';
export const OUTLINE = '#1d1626';
const LW = 1.3;

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
/** fill the current path (flat colour or gradient), then line it */
function ink(c: CanvasRenderingContext2D, fill: string | CanvasGradient, lw = LW) {
  c.fillStyle = fill; c.fill(); c.strokeStyle = OUTLINE; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
}
function vgrad(c: CanvasRenderingContext2D, y0: number, y1: number, a: string, b: string) {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g;
}
function hgrad(c: CanvasRenderingContext2D, x0: number, x1: number, a: string, b: string, at = 0.55) {
  const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(at, a); g.addColorStop(Math.min(1, at + 0.12), b); g.addColorStop(1, b); return g;
}

/* body geometry (feet at y = 0) */
const HEAD_Y = -47;          // head centre
const SHOULDER_Y = -35;
const WAIST_Y = -18;

/** Standing front/side view, used for dialogue portraits. */
function drawStanding(c: CanvasRenderingContext2D, look: Look, x: number, y: number, dir: Dir, t: number, walk: number | null, reduced = false) {
  const moving = walk != null && !reduced;
  const s = moving ? Math.sin(walk!) : 0;
  const bob = moving ? Math.abs(s) * 1.4 : reduced ? 0 : Math.sin(t / 700) * 0.45;
  const side = dir === 'left' || dir === 'right';

  c.save();
  c.translate(x, y);
  // soft contact shadow
  const sg = c.createRadialGradient(0, 0, 1, 0, 0, 13);
  sg.addColorStop(0, 'rgba(8,6,16,.45)'); sg.addColorStop(1, 'rgba(8,6,16,0)');
  c.fillStyle = sg; c.beginPath(); c.ellipse(0, 0.5, 13, 5, 0, 0, Math.PI * 2); c.fill();
  if (dir === 'left') c.scale(-1, 1);

  /* legs */
  const stride = moving ? s * 3.2 : 0;
  if (side) {
    for (const k of [-1, 1]) {
      const lx = k * stride - 2.2;
      rr(c, lx, WAIST_Y + 1, 4.6, -WAIST_Y - 3, 2.2); ink(c, k === -1 ? shadeOf(look.pants) : look.pants);
      rr(c, lx - 0.6, -3.4, 7, 3.6, 1.8); ink(c, look.shoes, 1.1);
    }
  } else {
    for (const k of [-1, 1]) {
      const ly = moving ? Math.min(0, k * s * 2.2) : 0;
      rr(c, k * 3.2 - 2.4, WAIST_Y + 1 + ly, 4.8, -WAIST_Y - 3, 2.2); ink(c, vgrad(c, WAIST_Y, 0, look.pants, shadeOf(look.pants)));
      rr(c, k * 3.2 - 2.9, -3.6 + ly, 5.8, 3.8, 1.8); ink(c, look.shoes, 1.1);
    }
  }

  c.translate(0, -bob);
  const swing = moving ? s * 3.4 : 0;

  /* back arm (side) */
  if (side) arm(c, look, -1.5 - swing * 0.8, true);

  /* torso: tapered, with soft side shading */
  c.beginPath();
  if (side) {
    c.moveTo(-5.5, SHOULDER_Y); c.quadraticCurveTo(6.5, SHOULDER_Y - 1, 6, SHOULDER_Y + 6);
    c.lineTo(4.8, WAIST_Y); c.lineTo(-5, WAIST_Y); c.quadraticCurveTo(-7, SHOULDER_Y + 6, -5.5, SHOULDER_Y);
  } else {
    c.moveTo(-8.5, SHOULDER_Y + 1); c.quadraticCurveTo(0, SHOULDER_Y - 2.5, 8.5, SHOULDER_Y + 1);
    c.quadraticCurveTo(8, SHOULDER_Y + 9, 6.3, WAIST_Y); c.lineTo(-6.3, WAIST_Y); c.quadraticCurveTo(-8, SHOULDER_Y + 9, -8.5, SHOULDER_Y + 1);
  }
  c.closePath();
  ink(c, dir === 'up' ? vgrad(c, SHOULDER_Y, WAIST_Y, look.shade, look.main) : hgrad(c, -9, 9, look.main, look.shade, side ? 0.45 : 0.6));
  torsoDetail(c, look, dir);

  /* neck */
  if (dir !== 'up') { rr(c, side ? -1 : -2.2, SHOULDER_Y - 4.5, side ? 4.2 : 4.4, 5, 1.5); ink(c, look.skinShade, 1); }

  /* arms (front/back views) */
  if (!side) for (const k of [-1, 1]) armFront(c, look, k, k * swing * 0.55);

  /* head */
  head(c, look, dir, t);

  /* front arm (side) */
  if (side) arm(c, look, 1 + swing, false);

  c.restore();
}

const shadeCache = new Map<string, string>();
/** darken a hex colour by ~22% */
function shadeOf(hex: string) {
  let v = shadeCache.get(hex);
  if (!v) {
    const n = parseInt(hex.slice(1), 16), f = 0.78;
    v = `rgb(${Math.round(((n >> 16) & 255) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`;
    shadeCache.set(hex, v);
  }
  return v;
}

function arm(c: CanvasRenderingContext2D, look: Look, dx: number, back: boolean) {
  c.save(); c.translate(dx, 0);
  rr(c, -2.2, SHOULDER_Y + 0.5, 4.6, 14, 2.3); ink(c, back ? look.shade : look.main);
  c.beginPath(); c.ellipse(0.1, SHOULDER_Y + 16, 2.2, 2.5, 0, 0, Math.PI * 2); ink(c, back ? look.skinShade : look.skin, 1);
  c.restore();
}
function armFront(c: CanvasRenderingContext2D, look: Look, k: number, dy: number) {
  const ax = k * 8.7;
  c.save(); c.translate(ax, dy); c.rotate(k * 0.13);
  rr(c, -2.3, SHOULDER_Y + 1, 4.6, 14.5, 2.3); ink(c, k === 1 ? look.shade : look.main);
  c.beginPath(); c.ellipse(0, SHOULDER_Y + 17, 2.2, 2.6, 0, 0, Math.PI * 2); ink(c, look.skin, 1);
  c.restore();
}

function torsoDetail(c: CanvasRenderingContext2D, look: Look, dir: Dir) {
  c.lineWidth = 1; c.strokeStyle = OUTLINE; c.lineCap = 'round';
  if (dir === 'up') {
    if (look.outfit === 'hoodie') { c.beginPath(); c.ellipse(0, SHOULDER_Y + 2, 6.5, 4, 0, 0, Math.PI * 2); ink(c, look.shade, 1); }
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.moveTo(0, SHOULDER_Y + 3); c.lineTo(0, WAIST_Y - 1); c.stroke();
    return;
  }
  if (dir === 'left' || dir === 'right') {
    if (look.outfit === 'hoodie') { c.beginPath(); c.ellipse(-4, SHOULDER_Y + 1.5, 3.2, 4, 0, 0, Math.PI * 2); ink(c, look.shade, 1); }
    if (look.outfit === 'suit' || look.outfit === 'jacket') { c.beginPath(); c.moveTo(4.5, SHOULDER_Y + 1); c.lineTo(2, SHOULDER_Y + 8); c.stroke(); }
    if (look.accessory === 'badge' || look.accessory === 'lanyard') { rr(c, 2.4, SHOULDER_Y + 7, 3.4, 4.6, 0.8); ink(c, look.accessory === 'badge' ? '#fbbf24' : '#f8fafc', 0.9); }
    return;
  }
  const top = SHOULDER_Y - 0.5;
  switch (look.outfit) {
    case 'suit':
      c.beginPath(); c.moveTo(-3.6, top); c.lineTo(0, top + 8); c.lineTo(3.6, top); c.closePath(); ink(c, look.trim, 1);
      c.beginPath(); c.moveTo(-3.6, top); c.lineTo(-1.2, top + 10); c.moveTo(3.6, top); c.lineTo(1.2, top + 10); c.stroke();
      c.beginPath(); c.moveTo(0, top + 8); c.lineTo(0, WAIST_Y - 0.5); c.stroke();
      for (const by of [top + 11, top + 14]) { c.fillStyle = OUTLINE; c.beginPath(); c.arc(0.9, by, 0.6, 0, Math.PI * 2); c.fill(); }
      break;
    case 'jacket':
      c.beginPath(); c.moveTo(0, top + 2); c.lineTo(0, WAIST_Y - 0.5); c.stroke();
      c.beginPath(); c.moveTo(-5, top + 0.5); c.lineTo(-1, top + 4.5); c.lineTo(-1, top); c.closePath(); ink(c, look.trim, 0.9);
      c.beginPath(); c.moveTo(5, top + 0.5); c.lineTo(1, top + 4.5); c.lineTo(1, top); c.closePath(); ink(c, look.trim, 0.9);
      c.strokeStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(-6, top + 6); c.lineTo(-5, WAIST_Y - 2); c.stroke();
      break;
    case 'hoodie':
      c.beginPath(); c.ellipse(0, top + 1.5, 6.2, 3.4, 0, 0, Math.PI * 2); ink(c, look.shade, 1);
      c.strokeStyle = look.trim; c.beginPath(); c.moveTo(-2, top + 4); c.lineTo(-2.3, top + 9); c.moveTo(2, top + 4); c.lineTo(2.3, top + 9); c.stroke();
      rr(c, -4.8, WAIST_Y - 5.5, 9.6, 4, 1.6); c.strokeStyle = OUTLINE; c.stroke();
      break;
    case 'polo':
      c.beginPath(); c.moveTo(-4, top); c.lineTo(0, top + 3.2); c.lineTo(4, top); c.closePath(); ink(c, look.trim, 0.9);
      c.beginPath(); c.moveTo(0, top + 3.2); c.lineTo(0, top + 7); c.stroke();
      break;
    case 'shirt':
      c.beginPath(); c.moveTo(-4, top); c.lineTo(-0.8, top + 3.4); c.lineTo(0, top + 0.8); c.lineTo(0.8, top + 3.4); c.lineTo(4, top); c.closePath(); ink(c, look.trim, 0.9);
      c.strokeStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.moveTo(0, top + 3.5); c.lineTo(0, WAIST_Y - 0.5); c.stroke();
      for (const by of [top + 7, top + 11]) { c.fillStyle = OUTLINE; c.beginPath(); c.arc(0, by, 0.55, 0, Math.PI * 2); c.fill(); }
      break;
  }
  if (look.accessory === 'tie') { c.beginPath(); c.moveTo(-1.3, top + 2.5); c.lineTo(1.3, top + 2.5); c.lineTo(2, top + 11); c.lineTo(0, top + 13); c.lineTo(-2, top + 11); c.closePath(); ink(c, vgrad(c, top, top + 13, '#ef4444', '#991b1b'), 0.9); }
  if (look.accessory === 'badge') {
    c.beginPath(); c.moveTo(2.8, top + 5); c.lineTo(6.6, top + 5); c.lineTo(6.6, top + 7.6); c.quadraticCurveTo(6.6, top + 9.8, 4.7, top + 10.6); c.quadraticCurveTo(2.8, top + 9.8, 2.8, top + 7.6); c.closePath();
    ink(c, vgrad(c, top + 5, top + 10.6, '#fde68a', '#d97706'), 0.9);
  }
  if (look.accessory === 'lanyard') {
    c.strokeStyle = '#facc15'; c.lineWidth = 1; c.beginPath(); c.moveTo(-3.6, top); c.lineTo(0, top + 6); c.lineTo(3.6, top); c.stroke();
    rr(c, -2.4, top + 5.5, 4.8, 6, 0.8); ink(c, '#f8fafc', 0.9); c.fillStyle = '#3b82f6'; c.fillRect(-1.6, top + 6.3, 3.2, 1.6);
  }
}

/* ---------------- head ---------------- */
function headPath(c: CanvasRenderingContext2D, dir: Dir) {
  const hy = HEAD_Y;
  c.beginPath();
  if (dir === 'up') { c.ellipse(0, hy, 10.4, 11, 0, 0, Math.PI * 2); return; }
  if (dir === 'down') {
    c.moveTo(-10.2, hy); c.arc(0, hy, 10.2, Math.PI, 0);
    c.quadraticCurveTo(10.2, hy + 6.2, 6.2, hy + 9.4); c.quadraticCurveTo(2.6, hy + 11.6, 0, hy + 11.8);
    c.quadraticCurveTo(-2.6, hy + 11.6, -6.2, hy + 9.4); c.quadraticCurveTo(-10.2, hy + 6.2, -10.2, hy);
  } else {
    // profile facing right: rounded back, small nose bump, pointed chin
    c.moveTo(-9.6, hy); c.arc(0, hy, 9.8, Math.PI, Math.PI * 1.95);
    c.quadraticCurveTo(10.2, hy + 2, 10.6, hy + 3.4); c.lineTo(9.4, hy + 4.4);
    c.quadraticCurveTo(9.4, hy + 8.5, 5.2, hy + 11.2); c.quadraticCurveTo(1, hy + 12, -2.6, hy + 9.6);
    c.quadraticCurveTo(-9.6, hy + 6, -9.6, hy);
  }
  c.closePath();
}

function head(c: CanvasRenderingContext2D, look: Look, dir: Dir, t: number) {
  const hy = HEAD_Y;
  hairBack(c, look, dir);
  headPath(c, dir);
  const g = c.createLinearGradient(-10, hy - 8, 10, hy + 10);
  g.addColorStop(0, look.skin); g.addColorStop(0.65, look.skin); g.addColorStop(1, look.skinShade);
  ink(c, g);
  if (dir !== 'up') {
    // under-fringe shadow band on the forehead (anime cel shading)
    c.save(); headPath(c, dir); c.clip();
    c.fillStyle = 'rgba(120,60,40,.16)'; c.fillRect(-12, hy - 4, 24, 3.2);
    c.restore();
    if (dir !== 'down') { c.beginPath(); c.ellipse(-2.2, hy + 1.6, 1.8, 2.6, 0, 0, Math.PI * 2); ink(c, look.skinShade, 1); } // ear
    face(c, look, dir, t);
  }
  hairFront(c, look, dir);
  headAccessory(c, look, dir);
}

function hairBack(c: CanvasRenderingContext2D, look: Look, dir: Dir) {
  const hy = HEAD_Y;
  const g = vgrad(c, hy - 12, hy + 16, look.hair, look.hairShade);
  const side = dir === 'left' || dir === 'right';
  if (look.hairStyle === 'long') {
    c.beginPath();
    if (side) { c.moveTo(-9, hy - 4); c.quadraticCurveTo(-13, hy + 8, -8, hy + 16); c.lineTo(-2, hy + 12); c.lineTo(-2, hy); c.closePath(); }
    else { c.moveTo(-11, hy - 2); c.quadraticCurveTo(-13, hy + 10, -9.5, hy + 17); c.lineTo(9.5, hy + 17); c.quadraticCurveTo(13, hy + 10, 11, hy - 2); c.closePath(); }
    ink(c, g);
  }
  if (look.hairStyle === 'ponytail') {
    c.beginPath();
    if (side) { c.moveTo(-8, hy - 6); c.quadraticCurveTo(-18, hy - 2, -15, hy + 12); c.quadraticCurveTo(-13, hy + 4, -6, hy + 1); c.closePath(); ink(c, g); }
    else if (dir === 'up') { c.moveTo(-3, hy + 2); c.quadraticCurveTo(-4.5, hy + 14, 0, hy + 20); c.quadraticCurveTo(4.5, hy + 14, 3, hy + 2); c.closePath(); ink(c, g); }
  }
  if (look.hairStyle === 'bun') {
    const bx = side ? -6.5 : 0, by = dir === 'up' ? hy - 5 : hy - 11;
    c.beginPath(); c.arc(bx, by, 5, 0, Math.PI * 2); ink(c, g);
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.8; c.beginPath(); c.arc(bx, by, 2.8, 0.4, 2.6); c.stroke();
  }
}

/** spiky fringe across the forehead: a row of pointed strands */
function fringe(c: CanvasRenderingContext2D, x0: number, x1: number, yBase: number, depth: number, n: number, lean = 0) {
  const step = (x1 - x0) / n;
  c.lineTo(x1, yBase);
  for (let i = n; i > 0; i--) {
    const a = x0 + i * step, b = x0 + (i - 1) * step, tip = (a + b) / 2 + lean;
    const d = depth * (i % 2 ? 1 : 0.72);
    c.quadraticCurveTo(a - step * 0.15, yBase + d * 0.5, tip, yBase + d);
    c.quadraticCurveTo(b + step * 0.1, yBase + d * 0.45, b, yBase);
  }
}

function hairFront(c: CanvasRenderingContext2D, look: Look, dir: Dir) {
  const hy = HEAD_Y, st = look.hairStyle;
  const g = vgrad(c, hy - 12, hy + 6, look.hair, look.hairShade);
  const side = dir === 'left' || dir === 'right';
  c.beginPath();
  if (dir === 'up') {
    c.ellipse(0, hy - 0.5, 10.9, 11.4, 0, Math.PI * 0.98, Math.PI * 0.02, false);
    // strand tips at the nape
    c.lineTo(10.6, hy + 3); fringe(c, -10.6, 10.6, hy + 3, st === 'buzz' ? 1.5 : 5, 6);
    c.closePath(); ink(c, g);
  } else if (side) {
    const d = st === 'buzz' ? 2 : 5.5;
    c.moveTo(-10.4, hy + (st === 'buzz' ? 1 : 6));
    c.arc(0, hy - 0.4, 10.6, Math.PI * 0.95, Math.PI * 1.96);
    c.quadraticCurveTo(11.4, hy - 2, 10, hy - 1);
    fringe(c, 1.5, 10, hy - 3, d, 3, 0.8);
    c.quadraticCurveTo(-1, hy - 2, -3, hy + 2);
    c.quadraticCurveTo(-6, hy + 6, -10.4, hy + (st === 'buzz' ? 1 : 6));
    c.closePath(); ink(c, g);
  } else {
    const d = st === 'buzz' ? 2 : st === 'curly' ? 5 : 6.5;
    const lean = st === 'swoop' ? -1.6 : 0;
    c.moveTo(-10.8, hy + 3);
    c.arc(0, hy - 0.4, 10.9, Math.PI * 1.02, Math.PI * 1.98);
    c.lineTo(10.8, hy + 3);
    if (st === 'buzz') { c.quadraticCurveTo(9, hy - 4.5, 0, hy - 5.2); c.quadraticCurveTo(-9, hy - 4.5, -10.8, hy + 3); }
    else {
      // side locks framing the face
      c.quadraticCurveTo(10.6, hy + 7, 9.6, hy + (st === 'long' || st === 'ponytail' ? 10 : 6));
      c.quadraticCurveTo(8.6, hy, 8, hy - 3.5);
      fringe(c, -8, 8, hy - 3.5, d, st === 'swoop' ? 4 : 5, lean);
      c.quadraticCurveTo(-8.6, hy, -9.6, hy + (st === 'long' || st === 'ponytail' ? 10 : 6));
      c.quadraticCurveTo(-10.6, hy + 7, -10.8, hy + 3);
    }
    c.closePath(); ink(c, g);
  }
  // curly volume
  if (st === 'curly') {
    const pts = dir === 'up' ? [[-8, -7], [0, -10], [8, -7], [-10, 0], [10, 0]] : side ? [[-7, -8], [0, -10], [-10, -2]] : [[-8, -8], [0, -10.5], [8, -8], [-10.5, -2], [10.5, -2]];
    for (const [px, py] of pts) { c.beginPath(); c.arc(px, hy + py, 3.6, 0, Math.PI * 2); ink(c, look.hair, 1); }
  }
  // glossy highlight ring
  c.save(); c.strokeStyle = look.hairLight; c.globalAlpha = 0.85; c.lineWidth = 1.6; c.lineCap = 'round';
  c.beginPath(); c.arc(side ? -1 : 0, hy - 1, 8, Math.PI * 1.18, Math.PI * 1.42); c.stroke();
  c.beginPath(); c.arc(side ? -1 : 0, hy - 1, 8, Math.PI * 1.55, Math.PI * 1.7); c.stroke();
  c.restore();
  // ponytail tie seen from the front
  if (st === 'ponytail' && dir === 'down') { c.beginPath(); c.arc(8.8, hy - 7.5, 2, 0, Math.PI * 2); ink(c, '#fde047', 0.9); }
}

function face(c: CanvasRenderingContext2D, look: Look, dir: Dir, t: number) {
  const hy = HEAD_Y;
  const blink = (t % 3900) < 120;
  const front = dir === 'down';
  const eyes = front ? [-4.1, 4.1] : [6.2];
  const ey = hy + 2.6;
  for (const ex of eyes) {
    const w = front ? 2.7 : 2.1, h = 3.5;
    if (blink) {
      c.strokeStyle = OUTLINE; c.lineWidth = 1.2; c.beginPath(); c.moveTo(ex - w, ey + 0.6); c.quadraticCurveTo(ex, ey + 1.8, ex + w, ey + 0.6); c.stroke();
      continue;
    }
    // sclera
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(ex, ey + 0.3, w, h, 0, 0, Math.PI * 2); c.fill();
    // iris with vertical gradient
    const ig = c.createLinearGradient(0, ey - h, 0, ey + h);
    ig.addColorStop(0, shadeOf(look.eye)); ig.addColorStop(0.55, look.eye); ig.addColorStop(1, '#ffffff');
    c.fillStyle = ig; c.beginPath(); c.ellipse(ex + (front ? 0 : 0.5), ey + 0.5, w * 0.8, h * 0.92, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#0d0a14'; c.beginPath(); c.ellipse(ex + (front ? 0 : 0.5), ey + 0.3, w * 0.36, h * 0.45, 0, 0, Math.PI * 2); c.fill();
    // highlights
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(ex - w * 0.35, ey - h * 0.35, 0.95, 1.2, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(ex + w * 0.35, ey + h * 0.45, 0.5, 0, Math.PI * 2); c.fill();
    // heavy upper lash line
    c.strokeStyle = OUTLINE; c.lineWidth = 1.6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(ex - w - 0.4, ey - h * 0.35); c.quadraticCurveTo(ex, ey - h - 1, ex + w + 0.5, ey - h * 0.55); c.stroke();
    if (front) { c.lineWidth = 0.8; c.beginPath(); c.moveTo(ex + w * (ex > 0 ? 1 : -1) * 0.95, ey - h * 0.5); c.lineTo(ex + w * (ex > 0 ? 1.4 : -1.4), ey - h * 0.85); c.stroke(); }
    // eyebrow
    c.strokeStyle = look.hairShade; c.lineWidth = 0.9; c.beginPath(); c.moveTo(ex - w * 0.9, ey - h - 2.2); c.quadraticCurveTo(ex, ey - h - 3, ex + w * 0.9, ey - h - 2.3); c.stroke();
  }
  // blush, nose, mouth
  c.fillStyle = 'rgba(244,114,150,.28)';
  for (const bx of front ? [-6.3, 6.3] : [7]) { c.beginPath(); c.ellipse(bx, ey + 4.2, 2.1, 1.1, 0, 0, Math.PI * 2); c.fill(); }
  c.strokeStyle = 'rgba(120,60,40,.6)'; c.lineWidth = 0.8;
  c.beginPath(); if (front) { c.moveTo(0.3, ey + 3.4); c.lineTo(-0.3, ey + 4.4); } c.stroke();
  c.strokeStyle = OUTLINE; c.lineWidth = 0.9; c.beginPath();
  if (front) { c.moveTo(-1.4, ey + 6.6); c.quadraticCurveTo(0, ey + 7.4, 1.4, ey + 6.6); } else { c.moveTo(6.6, ey + 6.6); c.lineTo(8.4, ey + 6.4); }
  c.stroke();
  // glasses: thin rectangular frames
  if (look.accessory === 'glasses') {
    c.strokeStyle = OUTLINE; c.lineWidth = 0.9;
    for (const ex of eyes) { rr(c, ex - 3.4, ey - 2.8, 6.8, 5.6, 1.6); c.fillStyle = 'rgba(186,230,253,.14)'; c.fill(); c.stroke(); }
    c.beginPath();
    if (front) { c.moveTo(-0.7, ey - 0.8); c.lineTo(0.7, ey - 0.8); } else { c.moveTo(2.8, ey - 0.8); c.lineTo(-1.6, ey - 0.2); }
    c.stroke();
  }
}

function headAccessory(c: CanvasRenderingContext2D, look: Look, dir: Dir) {
  const hy = HEAD_Y;
  const side = dir === 'left' || dir === 'right';
  if (look.accessory === 'headset') {
    c.strokeStyle = OUTLINE; c.lineWidth = 2.2; c.beginPath(); c.arc(0, hy - 0.5, 12, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    c.strokeStyle = '#94a3b8'; c.lineWidth = 0.9; c.stroke();
    if (side) {
      rr(c, -5, hy - 2.5, 5.6, 7.5, 2.4); ink(c, vgrad(c, hy - 2.5, hy + 5, '#475569', '#1e293b'), 1);
      c.strokeStyle = OUTLINE; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-1, hy + 4); c.quadraticCurveTo(4, hy + 10, 7.8, hy + 8.6); c.stroke();
      c.fillStyle = '#2dd4bf'; c.beginPath(); c.arc(8.2, hy + 8.6, 1.3, 0, Math.PI * 2); c.fill();
    } else {
      for (const k of [-1, 1]) { rr(c, k * 11 - 2.8, hy - 2.5, 5.6, 7.5, 2.4); ink(c, vgrad(c, hy - 2.5, hy + 5, '#475569', '#1e293b'), 1); }
      if (dir === 'down') { c.strokeStyle = OUTLINE; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-10.5, hy + 4.5); c.quadraticCurveTo(-8, hy + 10, -3.5, hy + 9.6); c.stroke(); c.fillStyle = '#2dd4bf'; c.beginPath(); c.arc(-3, hy + 9.6, 1.3, 0, Math.PI * 2); c.fill(); }
    }
  }
  if (look.accessory === 'earpiece' && dir !== 'up') {
    const ex = side ? -2.2 : 10.2;
    c.fillStyle = '#e2e8f0'; c.beginPath(); c.arc(ex, hy + 2, 1.4, 0, Math.PI * 2); c.fill(); c.strokeStyle = OUTLINE; c.lineWidth = 0.8; c.stroke();
    c.strokeStyle = '#cbd5e1'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(ex, hy + 3.3); c.quadraticCurveTo(ex + 1, hy + 9, ex - 0.6, hy + 13); c.stroke();
  }
}

/** Bust portrait for dialogue boxes. */
export function drawPortrait(c: CanvasRenderingContext2D, look: Look, size: number, t: number, bg: string) {
  c.clearRect(0, 0, size, size);
  const g = c.createLinearGradient(0, 0, size, size); g.addColorStop(0, bg); g.addColorStop(1, '#0b1220');
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  const r = c.createRadialGradient(size / 2, size * 0.4, 2, size / 2, size * 0.4, size * 0.62);
  r.addColorStop(0, 'rgba(255,255,255,.2)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = r; c.fillRect(0, 0, size, size);
  c.save();
  const k = (size * 0.8) / 30;
  c.translate(size / 2, size * 1.69 + Math.sin(t / 700) * 0.8);
  c.scale(k, k);
  drawStanding(c, look, 0, 0, 'down', t, null);
  c.restore();
}

/* ================= top-down view (in the world) ================= */
const FACING: Record<Dir, number> = { down: 0, up: Math.PI, right: -Math.PI / 2, left: Math.PI / 2 };

/** Draws a character seen from directly above, centred on (x, y = feet point), facing `dir`.
 *  Local drawing space faces +y; the light comes from the top-left of the screen. */
export function drawCharacter(c: CanvasRenderingContext2D, look: Look, x: number, y: number, dir: Dir, t: number, walk: number | null, reduced = false) {
  const moving = walk != null && !reduced;
  const s = moving ? Math.sin(walk!) : 0;
  const breathe = moving || reduced ? 0 : Math.sin(t / 750) * 0.25;
  const ang = FACING[dir];
  // light direction (screen up-left) expressed in local, rotated space
  const lx = -0.45 * Math.cos(-ang) + 0.6 * Math.sin(-ang), ly = -0.45 * Math.sin(-ang) - 0.6 * Math.cos(-ang);
  const lit = (cx: number, cy: number, r: number, base: string, dark: string) => {
    const g = c.createRadialGradient(cx + lx * r * 0.55, cy + ly * r * 0.55, r * 0.1, cx, cy, r * 1.15);
    g.addColorStop(0, base); g.addColorStop(0.6, base); g.addColorStop(1, dark); return g;
  };

  c.save();
  c.translate(x, y - 6);
  c.scale(1.25, 1.25);
  // soft ground shadow, offset away from the light
  const sg = c.createRadialGradient(1.5, 3, 2, 1.5, 3, 15);
  sg.addColorStop(0, 'rgba(6,4,14,.5)'); sg.addColorStop(1, 'rgba(6,4,14,0)');
  c.fillStyle = sg; c.beginPath(); c.ellipse(1.5, 3, 15, 13, 0, 0, Math.PI * 2); c.fill();
  c.rotate(ang);

  /* feet (peek out in front/behind the shoulders while walking) */
  const stride = moving ? s * 5 : 0;
  for (const k of [-1, 1]) {
    const fy = 4.5 + k * stride * 0.9 + (moving ? 0 : 0.5);
    c.beginPath(); c.ellipse(k * 4.2, fy, 2.7, 4, 0, 0, Math.PI * 2); ink(c, look.shoes, 1);
  }

  /* arms swing opposite the feet */
  for (const k of [-1, 1]) {
    const ay = -k * stride * 0.7;
    c.save(); c.translate(k * 11.4, ay);
    rr(c, -2.6, -4.5, 5.2, 10, 2.6); ink(c, lit(0, 0, 6, k === 1 ? look.shade : look.main, look.shade), 1.1);
    c.beginPath(); c.arc(0, 6.2, 2.3, 0, Math.PI * 2); ink(c, look.skin, 0.9);
    c.restore();
  }

  /* hair that falls behind the head (ponytail, long hair) sits on the back/shoulders */
  if (look.hairStyle === 'ponytail') {
    c.beginPath(); c.moveTo(-2.6, -6); c.quadraticCurveTo(-4, -13, 0, -17.5 + (moving ? s : 0)); c.quadraticCurveTo(4, -13, 2.6, -6); c.closePath();
    ink(c, lit(0, -11, 6, look.hair, look.hairShade), 1.1);
  }
  if (look.hairStyle === 'long') { c.beginPath(); c.ellipse(0, -5.5, 9.5, 5.5, 0, 0, Math.PI * 2); ink(c, lit(0, -5.5, 9, look.hair, look.hairShade), 1.1); }

  /* shoulders / torso */
  c.beginPath(); c.ellipse(0, 0 + breathe, 12, 7, 0, 0, Math.PI * 2);
  ink(c, lit(0, 0, 12, look.main, look.shade), 1.3);
  if (look.outfit === 'hoodie') { c.beginPath(); c.ellipse(0, -5.5, 7, 3.8, 0, 0, Math.PI * 2); ink(c, look.shade, 1); }
  // collar / outfit detail at the front edge
  c.lineWidth = 1; c.strokeStyle = OUTLINE;
  switch (look.outfit) {
    case 'suit':
      c.beginPath(); c.moveTo(-4.6, 3); c.lineTo(0, 7.6); c.lineTo(4.6, 3); c.closePath(); ink(c, look.trim, 0.9);
      c.beginPath(); c.moveTo(-4.6, 3); c.lineTo(-6.5, 6); c.moveTo(4.6, 3); c.lineTo(6.5, 6); c.stroke();
      break;
    case 'jacket':
      c.beginPath(); c.moveTo(-5, 3.6); c.lineTo(-1.2, 7.2); c.lineTo(-1.2, 3.8); c.closePath(); ink(c, look.trim, 0.8);
      c.beginPath(); c.moveTo(5, 3.6); c.lineTo(1.2, 7.2); c.lineTo(1.2, 3.8); c.closePath(); ink(c, look.trim, 0.8);
      break;
    case 'polo': case 'shirt':
      c.beginPath(); c.moveTo(-5, 3.5); c.quadraticCurveTo(0, 8, 5, 3.5); c.quadraticCurveTo(0, 6.4, -5, 3.5); ink(c, look.trim, 0.8);
      break;
    case 'hoodie':
      c.strokeStyle = look.trim; c.beginPath(); c.moveTo(-2, 5); c.lineTo(-2.3, 7.5); c.moveTo(2, 5); c.lineTo(2.3, 7.5); c.stroke();
      break;
  }
  if (look.accessory === 'tie') { c.beginPath(); c.moveTo(-1.3, 5.6); c.lineTo(1.3, 5.6); c.lineTo(0, 9); c.closePath(); ink(c, '#dc2626', 0.8); }
  if (look.accessory === 'lanyard') { c.strokeStyle = '#facc15'; c.lineWidth = 1; c.beginPath(); c.moveTo(-4, 3.6); c.quadraticCurveTo(0, 8, 4, 3.6); c.stroke(); rr(c, -1.8, 6.4, 3.6, 2.6, 0.6); ink(c, '#f8fafc', 0.7); }
  if (look.accessory === 'badge') { c.beginPath(); c.arc(7, 3.4, 1.7, 0, Math.PI * 2); ink(c, '#fbbf24', 0.8); }

  /* head: skin, then hair seen from above leaving the forehead and nose visible at the front */
  const hy = 1.6;
  c.beginPath(); c.ellipse(0, hy + 0.5, 8.3, 9, 0, 0, Math.PI * 2); ink(c, lit(0, hy, 8.6, look.skin, look.skinShade), 1.2);
  hairTop(c, look, hy, lit);
  // face seen from above: lashes, nose tip, blush at the front edge
  c.strokeStyle = OUTLINE; c.lineWidth = 1.3; c.lineCap = 'round';
  for (const k of [-1, 1]) { c.beginPath(); c.moveTo(k * 1.6, hy + 7.1); c.quadraticCurveTo(k * 3.4, hy + 7.9, k * 5, hy + 6.6); c.stroke(); }
  c.fillStyle = 'rgba(244,114,150,.35)'; for (const k of [-1, 1]) { c.beginPath(); c.ellipse(k * 5.4, hy + 7.4, 1.5, 0.8, k * -0.5, 0, Math.PI * 2); c.fill(); }
  c.beginPath(); c.ellipse(0, hy + 9.2, 1.4, 1.2, 0, 0, Math.PI * 2); c.fillStyle = look.skin; c.fill(); c.strokeStyle = 'rgba(29,22,38,.55)'; c.lineWidth = 0.7; c.stroke(); // nose tip
  if (look.accessory === 'glasses') {
    c.strokeStyle = OUTLINE; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-7.6, hy + 6.2); c.lineTo(-1.2, hy + 8.4); c.lineTo(1.2, hy + 8.4); c.lineTo(7.6, hy + 6.2); c.stroke();
    c.strokeStyle = 'rgba(186,230,253,.85)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(-5.6, hy + 7.2); c.lineTo(-2.4, hy + 8.1); c.moveTo(2.4, hy + 8.1); c.lineTo(5.6, hy + 7.2); c.stroke();
  }
  if (look.hairStyle === 'bun') { c.beginPath(); c.arc(0, hy - 6.8, 3.9, 0, Math.PI * 2); ink(c, lit(0, hy - 6.8, 3.9, look.hair, look.hairShade), 1.1); }

  /* head accessories */
  if (look.accessory === 'headset') {
    c.strokeStyle = OUTLINE; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-8.6, hy + 0.5); c.quadraticCurveTo(0, hy - 1.5, 8.6, hy + 0.5); c.stroke();
    c.strokeStyle = '#94a3b8'; c.lineWidth = 0.9; c.stroke();
    for (const k of [-1, 1]) { rr(c, k * 9.3 - 2, hy - 2.6, 4, 6, 1.8); ink(c, '#334155', 1); }
    c.strokeStyle = OUTLINE; c.lineWidth = 1.1; c.beginPath(); c.moveTo(-9.3, hy + 3); c.quadraticCurveTo(-8, hy + 8, -3.5, hy + 9); c.stroke();
    c.fillStyle = '#2dd4bf'; c.beginPath(); c.arc(-3.2, hy + 9, 1.2, 0, Math.PI * 2); c.fill();
  }
  if (look.accessory === 'earpiece') { c.fillStyle = '#e2e8f0'; c.beginPath(); c.arc(8.6, hy + 1.5, 1.3, 0, Math.PI * 2); c.fill(); c.strokeStyle = OUTLINE; c.lineWidth = 0.7; c.stroke(); }

  c.restore();
}

function hairTop(c: CanvasRenderingContext2D, look: Look, hy: number, lit: (cx: number, cy: number, r: number, a: string, b: string) => CanvasGradient) {
  const st = look.hairStyle;
  const r = st === 'buzz' ? 7.9 : st === 'curly' ? 8.6 : 8.5;
  const back = st === 'buzz' ? -2 : -2.6;
  // crown: a circle pushed slightly back, with spiky strands overhanging the forehead
  c.beginPath();
  const n = st === 'buzz' ? 0 : st === 'swoop' ? 5 : 6;
  const start = Math.PI * 0.08, end = Math.PI * 0.92; // front arc (local +y) where the fringe is
  c.arc(0, hy + back, r, end, start + Math.PI * 2, false);
  if (!n) {
    // short crop: a gently curved hairline instead of strands
    c.quadraticCurveTo(0, hy + back + r + 2.4, Math.cos(end) * r, hy + back + Math.sin(end) * r);
  } else {
    for (let i = 0; i < n; i++) {
      const a0 = start + (i / n) * (end - start), a1 = start + ((i + 1) / n) * (end - start), am = (a0 + a1) / 2 + (st === 'swoop' ? 0.12 : 0);
      const tip = r + (i % 2 ? 0.9 : 1.9);
      c.quadraticCurveTo(Math.cos(a0 + 0.05) * (r + 0.8), hy + back + Math.sin(a0 + 0.05) * (r + 0.8), Math.cos(am) * tip, hy + back + Math.sin(am) * tip);
      c.quadraticCurveTo(Math.cos(a1 - 0.05) * (r + 0.6), hy + back + Math.sin(a1 - 0.05) * (r + 0.6), Math.cos(a1) * r, hy + back + Math.sin(a1) * r);
    }
  }
  c.closePath();
  ink(c, lit(0, hy + back, r, look.hair, look.hairShade), 1.2);
  if (st === 'curly') {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; c.beginPath(); c.arc(Math.cos(a) * 7, hy + back + Math.sin(a) * 7, 2.5, 0, Math.PI * 2); ink(c, look.hair, 0.8); }
  }
  // parting / whorl and glossy highlight ring
  c.strokeStyle = look.hairShade; c.lineWidth = 0.8;
  c.beginPath(); c.arc(-1, hy + back - 1, 3, Math.PI * 0.2, Math.PI * 1.4); c.stroke();
  c.strokeStyle = look.hairLight; c.globalAlpha = 0.8; c.lineWidth = 1.4; c.lineCap = 'round';
  c.beginPath(); c.arc(0, hy + back, r * 0.62, Math.PI * 1.05, Math.PI * 1.5); c.stroke();
  c.globalAlpha = 1;
}
