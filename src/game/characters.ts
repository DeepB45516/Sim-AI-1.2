/* Procedurally drawn chibi characters: big heads, thick outlines, flat cel shading,
 * squash-and-stretch walking and blinking. Original art, no external assets. */
import type { NpcId } from '../missions/types';

export type HairStyle = 'short' | 'long' | 'bun' | 'buzz' | 'curly' | 'ponytail' | 'swoop';
export type Outfit = 'jacket' | 'suit' | 'hoodie' | 'shirt' | 'polo';
export interface Look {
  name: string;
  outfit: Outfit; main: string; shade: string; trim: string;
  skin: string; skinShade: string; hair: string; hairShade: string; hairStyle: HairStyle;
  pants: string; shoes: string;
  accessory?: 'badge' | 'glasses' | 'tie' | 'headset' | 'lanyard' | 'earpiece';
  extra?: 'glasses';
}

export const LOOKS: Record<NpcId | 'player', Look> = {
  player: { name: 'You', outfit: 'jacket', main: '#14b8a6', shade: '#0d8478', trim: '#f8fafc', skin: '#d6a27a', skinShade: '#b9845d', hair: '#2a211b', hairShade: '#17110d', hairStyle: 'swoop', pants: '#26324a', shoes: '#f1f5f9', accessory: 'badge' },
  alex: { name: 'Alex', outfit: 'suit', main: '#475569', shade: '#334155', trim: '#e2e8f0', skin: '#eab98a', skinShade: '#cf9a69', hair: '#4a3426', hairShade: '#2f2018', hairStyle: 'bun', pants: '#1e2433', shoes: '#111827', accessory: 'headset' },
  david: { name: 'David', outfit: 'polo', main: '#3b82f6', shade: '#2563eb', trim: '#bfdbfe', skin: '#8d5524', skinShade: '#6e3f19', hair: '#141010', hairShade: '#000000', hairStyle: 'buzz', pants: '#3f4a5c', shoes: '#1f2937', accessory: 'lanyard' },
  sarah: { name: 'Sarah', outfit: 'shirt', main: '#ec4899', shade: '#c0307a', trim: '#fde7f3', skin: '#f4c992', skinShade: '#d9a96d', hair: '#9a3412', hairShade: '#6c2309', hairStyle: 'ponytail', pants: '#27303f', shoes: '#7c2d12', accessory: 'glasses' },
  ryan: { name: 'Ryan', outfit: 'shirt', main: '#f8fafc', shade: '#cbd5e1', trim: '#94a3b8', skin: '#c68642', skinShade: '#a46a2f', hair: '#1a1410', hairShade: '#0a0706', hairStyle: 'short', pants: '#334155', shoes: '#3b2a1e', accessory: 'tie' },
  marcus: { name: 'Marcus', outfit: 'hoodie', main: '#8b5cf6', shade: '#6d3fd6', trim: '#ddd6fe', skin: '#ffdcb2', skinShade: '#e6b98a', hair: '#b7791f', hairShade: '#8a5a14', hairStyle: 'curly', pants: '#252b38', shoes: '#e5e7eb', accessory: 'glasses' },
  james: { name: 'James', outfit: 'suit', main: '#1e3a8a', shade: '#172554', trim: '#f8fafc', skin: '#6b3e26', skinShade: '#522d1b', hair: '#18120f', hairShade: '#000000', hairStyle: 'short', pants: '#0f172a', shoes: '#0b0f19', accessory: 'earpiece' }
};

type Dir = 'up' | 'down' | 'left' | 'right';
export const OUTLINE = '#17131f';

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
/** fill the current path, then outline it */
function ink(c: CanvasRenderingContext2D, fill: string, lw = 2) {
  c.fillStyle = fill; c.fill(); c.strokeStyle = OUTLINE; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
}
/** flat cel-shade band: clip to the current path and paint the lower/back part darker */
function shadeBand(c: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) {
  c.save(); c.clip(); c.fillStyle = color; c.fillRect(x, y, w, h); c.restore();
}

/** Draws a character centred on (x, y = feet). `walk` is a phase (radians) or null when standing. */
export function drawCharacter(c: CanvasRenderingContext2D, look: Look, x: number, y: number, dir: Dir, t: number, walk: number | null, reduced = false) {
  const moving = walk != null && !reduced;
  const s = moving ? Math.sin(walk!) : 0;
  const bounce = moving ? Math.abs(s) * 2.2 : reduced ? 0 : Math.sin(t / 650) * 0.5;
  const squash = moving ? Math.abs(Math.cos(walk!)) * 0.05 : reduced ? 0 : Math.sin(t / 650) * 0.012;
  const side = dir === 'left' || dir === 'right';

  c.save();
  c.translate(x, y);
  // ground shadow (does not bounce)
  c.fillStyle = 'rgba(10,8,20,.32)'; c.beginPath(); c.ellipse(0, 0.5, 12 - bounce * 0.8, 4.6, 0, 0, Math.PI * 2); c.fill();
  if (dir === 'left') c.scale(-1, 1);
  c.scale(1 + squash, 1 - squash);

  /* legs */
  const lift = moving ? s * 2.4 : 0;
  if (side) {
    for (const k of [-1, 1]) {
      const lx = k * lift * 1.3 - 2.5;
      rr(c, lx, -9, 6, 9, 2.6); ink(c, look.pants);
      rr(c, lx - 0.5, -3.2, 7.5, 3.6, 1.8); ink(c, look.shoes, 1.6);
    }
  } else {
    for (const k of [-1, 1]) {
      const ly = k === -1 ? Math.min(0, -lift) : Math.min(0, lift);
      rr(c, k * 4 - 3, -9 + ly, 6, 9, 2.6); ink(c, look.pants);
      rr(c, k * 4 - 3.4, -3.4 + ly, 6.8, 3.8, 1.8); ink(c, look.shoes, 1.6);
    }
  }

  c.translate(0, -bounce);
  const arm = moving ? s * 3 : 0;

  /* back arm (side view) */
  if (side) { rr(c, -3 - arm, -21, 6, 12, 3); ink(c, look.shade); c.beginPath(); c.arc(-arm, -9.5, 2.8, 0, Math.PI * 2); ink(c, look.skinShade, 1.6); }

  /* torso */
  rr(c, -10.5, -23, 21, 16.5, 7.5);
  c.fillStyle = look.main; c.fill();
  shadeBand(c, look.shade, -12, -11.5, 24, 6);
  if (!side) shadeBand(c, look.shade, 6.5, -24, 6, 18);
  rr(c, -10.5, -23, 21, 16.5, 7.5); c.strokeStyle = OUTLINE; c.lineWidth = 2; c.stroke();
  torsoDetail(c, look, dir);

  /* arms (front view) */
  if (!side) {
    for (const k of [-1, 1]) {
      const ay = k * arm * 0.6;
      rr(c, k * 11.5 - 3, -21 + ay, 6, 12, 3); ink(c, k === 1 ? look.shade : look.main);
      c.beginPath(); c.arc(k * 11.5, -9 + ay, 2.8, 0, Math.PI * 2); ink(c, look.skin, 1.6);
    }
  }

  /* head */
  const hy = -33;
  c.beginPath(); c.arc(0, hy, 12.5, 0, Math.PI * 2);
  c.fillStyle = look.skin; c.fill();
  if (dir !== 'up') shadeBand(c, look.skinShade, -14, hy + 7.5, 28, 6);
  c.beginPath(); c.arc(0, hy, 12.5, 0, Math.PI * 2); c.strokeStyle = OUTLINE; c.lineWidth = 2; c.stroke();
  if (side) { c.beginPath(); c.arc(-3, hy + 1.5, 2.6, 0, Math.PI * 2); ink(c, look.skinShade, 1.5); } // ear

  hair(c, look, dir, hy);
  if (dir !== 'up') face(c, look, dir, hy, t);
  headAccessory(c, look, dir, hy);

  /* front arm (side view) */
  if (side) { rr(c, -3 + arm, -21, 6, 12, 3); ink(c, look.main); c.beginPath(); c.arc(arm, -9.5, 2.8, 0, Math.PI * 2); ink(c, look.skin, 1.6); }

  c.restore();
}

function torsoDetail(c: CanvasRenderingContext2D, look: Look, dir: Dir) {
  const side = dir === 'left' || dir === 'right';
  c.lineWidth = 1.5; c.strokeStyle = OUTLINE;
  if (dir === 'up') {
    if (look.outfit === 'hoodie') { rr(c, -7, -24, 14, 7, 3.5); ink(c, look.shade, 1.5); }
    return;
  }
  if (side) {
    if (look.outfit === 'hoodie') { c.beginPath(); c.arc(-6, -21, 5, Math.PI * 0.5, Math.PI * 1.5); ink(c, look.shade, 1.5); }
    if (look.accessory === 'badge' || look.accessory === 'lanyard') { rr(c, 4, -17, 4.5, 6, 1); ink(c, look.accessory === 'badge' ? '#fbbf24' : '#f8fafc', 1.2); }
    return;
  }
  switch (look.outfit) {
    case 'suit':
      c.beginPath(); c.moveTo(-4.5, -23); c.lineTo(0, -14); c.lineTo(4.5, -23); c.closePath(); ink(c, look.trim, 1.5);
      c.beginPath(); c.moveTo(0, -14); c.lineTo(0, -7); c.stroke();
      c.fillStyle = OUTLINE; c.beginPath(); c.arc(0, -11, 0.9, 0, Math.PI * 2); c.fill();
      break;
    case 'jacket':
      c.beginPath(); c.moveTo(0, -22); c.lineTo(0, -7); c.stroke();
      c.beginPath(); c.moveTo(-6, -23); c.lineTo(-1.5, -19); c.lineTo(-1.5, -23); c.closePath(); ink(c, look.trim, 1.3);
      c.beginPath(); c.moveTo(6, -23); c.lineTo(1.5, -19); c.lineTo(1.5, -23); c.closePath(); ink(c, look.trim, 1.3);
      break;
    case 'hoodie':
      rr(c, -7.5, -24.5, 15, 6, 3); ink(c, look.shade, 1.5);
      c.strokeStyle = look.trim; c.beginPath(); c.moveTo(-2.5, -19); c.lineTo(-2.5, -14); c.moveTo(2.5, -19); c.lineTo(2.5, -14); c.stroke();
      rr(c, -6, -13, 12, 4.5, 2); c.strokeStyle = OUTLINE; c.lineWidth = 1.3; c.stroke();
      break;
    case 'polo':
      c.beginPath(); c.moveTo(-5, -23); c.lineTo(0, -19.5); c.lineTo(5, -23); c.closePath(); ink(c, look.trim, 1.3);
      break;
    case 'shirt':
      c.beginPath(); c.moveTo(-5, -23); c.lineTo(-1, -19); c.lineTo(0, -22); c.lineTo(1, -19); c.lineTo(5, -23); c.closePath(); ink(c, look.trim, 1.3);
      for (const by of [-16, -12]) { c.fillStyle = OUTLINE; c.beginPath(); c.arc(0, by, 0.8, 0, Math.PI * 2); c.fill(); }
      break;
  }
  if (look.accessory === 'tie') { c.beginPath(); c.moveTo(-1.8, -21.5); c.lineTo(1.8, -21.5); c.lineTo(2.6, -12.5); c.lineTo(0, -10); c.lineTo(-2.6, -12.5); c.closePath(); ink(c, '#dc2626', 1.4); }
  if (look.accessory === 'badge') {
    // shield emblem on the jacket
    c.beginPath(); c.moveTo(4, -18); c.lineTo(9, -18); c.lineTo(9, -14.5); c.quadraticCurveTo(9, -11.5, 6.5, -10.5); c.quadraticCurveTo(4, -11.5, 4, -14.5); c.closePath(); ink(c, '#fbbf24', 1.3);
  }
  if (look.accessory === 'lanyard') {
    c.strokeStyle = '#facc15'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-4.5, -23); c.lineTo(0, -16); c.lineTo(4.5, -23); c.stroke();
    rr(c, -3, -16.5, 6, 7.5, 1.2); ink(c, '#f8fafc', 1.3); c.fillStyle = '#3b82f6'; c.fillRect(-2, -15.5, 4, 2);
  }
}

function hair(c: CanvasRenderingContext2D, look: Look, dir: Dir, hy: number) {
  const H = look.hair;
  const side = dir === 'left' || dir === 'right';
  // behind-the-head pieces
  if (look.hairStyle === 'long' || look.hairStyle === 'ponytail') {
    if (dir === 'up') { rr(c, -12, hy - 4, 24, 20, 8); ink(c, H); }
    else if (look.hairStyle === 'long') { rr(c, -14, hy - 4, 6, 17, 3); ink(c, H); rr(c, 8, hy - 4, 6, 17, 3); ink(c, H); }
  }
  if (dir === 'up') {
    c.beginPath(); c.arc(0, hy, 13, 0, Math.PI * 2); ink(c, H);
    c.fillStyle = look.hairShade; c.beginPath(); c.arc(0, hy + 4, 9, 0.15 * Math.PI, 0.85 * Math.PI); c.fill();
  } else if (side) {
    c.beginPath();
    c.moveTo(-13, hy + 4); c.arc(0, hy, 13.2, Math.PI * 0.92, Math.PI * 1.98);
    if (look.hairStyle === 'buzz') c.quadraticCurveTo(4, hy - 9, -2, hy - 6);
    else c.quadraticCurveTo(8, hy - 4, 2, hy - 5);
    c.quadraticCurveTo(-4, hy - 2, -6, hy + 5);
    c.closePath(); ink(c, H);
  } else {
    const fringe = look.hairStyle === 'buzz' ? -8.5 : look.hairStyle === 'swoop' ? -3 : -4.5;
    c.beginPath();
    c.moveTo(-13, hy + 1); c.arc(0, hy, 13.2, Math.PI, Math.PI * 2);
    c.lineTo(13, hy + 1);
    if (look.hairStyle === 'swoop') { c.quadraticCurveTo(6, hy + fringe - 6, -2, hy + fringe); c.quadraticCurveTo(-8, hy + fringe - 2, -13, hy + 1); }
    else { c.quadraticCurveTo(7, hy + fringe - 4, 0, hy + fringe); c.quadraticCurveTo(-7, hy + fringe - 4, -13, hy + 1); }
    c.closePath(); ink(c, H);
    // shine
    c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, hy, 9.5, Math.PI * 1.2, Math.PI * 1.45); c.stroke();
  }
  // on-top pieces
  if (look.hairStyle === 'bun') { c.beginPath(); c.arc(side ? -5 : 0, hy - 13, 5.2, 0, Math.PI * 2); ink(c, H); }
  if (look.hairStyle === 'ponytail') {
    if (side) { c.beginPath(); c.ellipse(-13, hy + 3, 4, 8, 0.3, 0, Math.PI * 2); ink(c, H); }
    else if (dir === 'down') { c.beginPath(); c.arc(9, hy - 9, 3, 0, Math.PI * 2); ink(c, '#fde047', 1.4); }
  }
  if (look.hairStyle === 'curly') {
    const pts = dir === 'up' ? [[-9, -6], [-3, -10], [3, -10], [9, -6], [-11, 1], [11, 1], [-6, 5], [6, 5], [0, 2]] : side ? [[-8, -8], [-2, -11], [4, -9], [-11, -2], [-9, 4]] : [[-9, -7], [-3, -11], [3, -11], [9, -7], [-11, -1], [11, -1]];
    for (const [px, py] of pts) { c.beginPath(); c.arc(px, hy + py, 4.2, 0, Math.PI * 2); ink(c, H, 1.6); }
  }
}

function face(c: CanvasRenderingContext2D, look: Look, dir: Dir, hy: number, t: number) {
  const blink = (t % 3600) < 130;
  const eyes = dir === 'down' ? [-4.6, 4.6] : [6];
  for (const ex of eyes) {
    if (blink) { c.strokeStyle = OUTLINE; c.lineWidth = 1.6; c.beginPath(); c.moveTo(ex - 2.4, hy + 1); c.lineTo(ex + 2.4, hy + 1); c.stroke(); continue; }
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(ex, hy + 0.5, 2.7, 3.4, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = OUTLINE; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = '#1b1630'; c.beginPath(); c.ellipse(ex + (dir === 'down' ? 0 : 0.8), hy + 1.2, 1.7, 2.3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ex - 0.6 + (dir === 'down' ? 0 : 0.8), hy - 0.1, 0.75, 0, Math.PI * 2); c.fill();
  }
  // blush + mouth
  c.fillStyle = 'rgba(244,114,182,.38)';
  for (const bx of dir === 'down' ? [-7.5, 7.5] : [8.5]) { c.beginPath(); c.ellipse(bx, hy + 5, 2.3, 1.4, 0, 0, Math.PI * 2); c.fill(); }
  c.strokeStyle = OUTLINE; c.lineWidth = 1.3; c.beginPath();
  if (dir === 'down') c.arc(0, hy + 5, 2.2, 0.15 * Math.PI, 0.85 * Math.PI); else c.arc(8.5, hy + 6, 1.6, 0.2 * Math.PI, 0.8 * Math.PI);
  c.stroke();
  // glasses
  if (look.accessory === 'glasses' || look.extra === 'glasses') {
    c.strokeStyle = OUTLINE; c.lineWidth = 1.4;
    for (const ex of eyes) { c.beginPath(); c.arc(ex, hy + 0.8, 4, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(186,230,253,.18)'; c.fill(); }
    c.beginPath();
    if (dir === 'down') { c.moveTo(-0.7, hy + 0.5); c.lineTo(0.7, hy + 0.5); } else { c.moveTo(2, hy + 0.5); c.lineTo(-2, hy + 0.5); }
    c.stroke();
  }
}

function headAccessory(c: CanvasRenderingContext2D, look: Look, dir: Dir, hy: number) {
  const side = dir === 'left' || dir === 'right';
  if (look.accessory === 'headset') {
    c.strokeStyle = OUTLINE; c.lineWidth = 2.6; c.beginPath(); c.arc(0, hy, 14.2, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
    c.strokeStyle = '#64748b'; c.lineWidth = 1.2; c.stroke();
    if (side) {
      rr(c, -6.5, hy - 3, 7, 9, 3); ink(c, '#334155', 1.6);
      { c.strokeStyle = OUTLINE; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-1, hy + 4); c.quadraticCurveTo(4, hy + 10, 8, hy + 7); c.stroke(); c.fillStyle = '#14b8a6'; c.beginPath(); c.arc(8.5, hy + 7, 1.6, 0, Math.PI * 2); c.fill(); }
    } else {
      for (const k of [-1, 1]) { rr(c, k * 13.5 - 3.5, hy - 3, 7, 9, 3); ink(c, '#334155', 1.6); }
      if (dir === 'down') { c.strokeStyle = OUTLINE; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-13, hy + 5); c.quadraticCurveTo(-10, hy + 10, -4, hy + 8); c.stroke(); c.fillStyle = '#14b8a6'; c.beginPath(); c.arc(-3.5, hy + 8, 1.6, 0, Math.PI * 2); c.fill(); }
    }
  }
  if (look.accessory === 'earpiece' && dir !== 'up') {
    const ex = side ? -3 : 12.5;
    c.fillStyle = '#e2e8f0'; c.beginPath(); c.arc(ex, hy + 2, 1.8, 0, Math.PI * 2); c.fill(); c.strokeStyle = OUTLINE; c.lineWidth = 1; c.stroke();
    c.strokeStyle = '#cbd5e1'; c.lineWidth = 1; c.beginPath(); c.moveTo(ex, hy + 3.5); c.quadraticCurveTo(ex + 1, hy + 9, ex - 1, hy + 12); c.stroke();
  }
}

/** Bust portrait for dialogue boxes. */
export function drawPortrait(c: CanvasRenderingContext2D, look: Look, size: number, t: number, bg: string) {
  c.clearRect(0, 0, size, size);
  const g = c.createLinearGradient(0, 0, size, size); g.addColorStop(0, bg); g.addColorStop(1, '#0b1220');
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  // soft spotlight
  const r = c.createRadialGradient(size / 2, size * 0.42, 2, size / 2, size * 0.42, size * 0.6);
  r.addColorStop(0, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = r; c.fillRect(0, 0, size, size);
  c.save();
  const k = (size * 0.9) / 34;
  c.translate(size / 2, size * 1.2 + Math.sin(t / 700) * 0.8);
  c.scale(k, k);
  drawCharacter(c, look, 0, 0, 'down', t, null);
  c.restore();
}
