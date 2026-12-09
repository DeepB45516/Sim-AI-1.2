/* Procedurally drawn characters (2.5D top-down) — no external art needed. */
import type { NpcId } from '../missions/types';

export interface Look { shirt: string; shirt2: string; skin: string; hair: string; hairStyle: 'short' | 'long' | 'bun' | 'buzz' | 'curly'; pants: string; accessory?: 'badge' | 'glasses' | 'tie' | 'headset' | 'lanyard' }

export const LOOKS: Record<NpcId | 'player', Look> = {
  player: { shirt: '#0f766e', shirt2: '#115e59', skin: '#c68b59', hair: '#1f1b16', hairStyle: 'short', pants: '#1e293b', accessory: 'badge' },
  alex: { shirt: '#334155', shirt2: '#1e293b', skin: '#e0ac69', hair: '#3b2f2f', hairStyle: 'bun', pants: '#111827', accessory: 'headset' },
  david: { shirt: '#2563eb', shirt2: '#1d4ed8', skin: '#8d5524', hair: '#0f0f0f', hairStyle: 'buzz', pants: '#374151', accessory: 'lanyard' },
  sarah: { shirt: '#db2777', shirt2: '#be185d', skin: '#f1c27d', hair: '#7c2d12', hairStyle: 'long', pants: '#1f2937', accessory: 'glasses' },
  ryan: { shirt: '#f8fafc', shirt2: '#cbd5e1', skin: '#c68642', hair: '#111', hairStyle: 'short', pants: '#334155', accessory: 'tie' },
  marcus: { shirt: '#7c3aed', shirt2: '#6d28d9', skin: '#ffdbac', hair: '#a16207', hairStyle: 'curly', pants: '#1f2937', accessory: 'glasses' },
  james: { shirt: '#1e3a8a', shirt2: '#172554', skin: '#6b3e26', hair: '#1c1917', hairStyle: 'short', pants: '#0f172a', accessory: 'tie' }
};

type Dir = 'up' | 'down' | 'left' | 'right';

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

/** Draws a character centred on (x, y = feet). `walk` is a phase (radians) or null when standing. */
export function drawCharacter(c: CanvasRenderingContext2D, look: Look, x: number, y: number, dir: Dir, t: number, walk: number | null, reduced = false) {
  const bob = reduced ? 0 : walk != null ? Math.abs(Math.sin(walk)) * 1.6 : Math.sin(t / 520) * 0.7;
  const leg = walk != null && !reduced ? Math.sin(walk) * 3.2 : 0;
  c.save();
  c.translate(x, y);
  // shadow
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.ellipse(0, 1, 11, 4.5, 0, 0, Math.PI * 2); c.fill();
  // legs
  c.fillStyle = look.pants;
  if (dir === 'left' || dir === 'right') { rr(c, -4 + leg, -9, 5, 9, 2); c.fill(); rr(c, -2 - leg, -9, 5, 9, 2); c.fill(); }
  else { rr(c, -6, -9 + (leg > 0 ? -leg * 0.4 : 0), 5, 9, 2); c.fill(); rr(c, 1, -9 + (leg < 0 ? leg * 0.4 : 0), 5, 9, 2); c.fill(); }
  c.translate(0, -bob);
  // body
  const g = c.createLinearGradient(0, -27, 0, -8); g.addColorStop(0, look.shirt); g.addColorStop(1, look.shirt2);
  c.fillStyle = g; rr(c, -9, -27, 18, 19, 6); c.fill();
  // arms
  c.fillStyle = look.shirt2;
  const sw = walk != null && !reduced ? Math.sin(walk) * 2.5 : 0;
  if (dir !== 'left') { rr(c, 7.5, -25 + sw, 4.5, 13, 2.2); c.fill(); }
  if (dir !== 'right') { rr(c, -12, -25 - sw, 4.5, 13, 2.2); c.fill(); }
  c.fillStyle = look.skin;
  if (dir !== 'left') { c.beginPath(); c.arc(9.8, -11 + sw, 2.4, 0, Math.PI * 2); c.fill(); }
  if (dir !== 'right') { c.beginPath(); c.arc(-9.8, -11 - sw, 2.4, 0, Math.PI * 2); c.fill(); }
  // accessories on torso
  if (look.accessory === 'tie' && dir === 'down') { c.fillStyle = '#b91c1c'; c.beginPath(); c.moveTo(0, -26); c.lineTo(2.2, -20); c.lineTo(0, -13); c.lineTo(-2.2, -20); c.fill(); }
  if ((look.accessory === 'badge' || look.accessory === 'lanyard') && dir !== 'up') {
    c.strokeStyle = look.accessory === 'badge' ? '#fbbf24' : '#e2e8f0'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-4, -26); c.lineTo(0, -18); c.lineTo(4, -26); c.stroke();
    c.fillStyle = look.accessory === 'badge' ? '#fbbf24' : '#f8fafc'; rr(c, -2.5, -19, 5, 6, 1); c.fill();
  }
  // head
  c.fillStyle = look.skin; c.beginPath(); c.arc(0, -34, 8.5, 0, Math.PI * 2); c.fill();
  // hair
  c.fillStyle = look.hair;
  c.beginPath();
  if (dir === 'up') c.arc(0, -34, 8.8, 0, Math.PI * 2);
  else if (look.hairStyle === 'buzz') c.arc(0, -36, 8.6, Math.PI * 1.05, Math.PI * 1.95);
  else c.arc(0, -35.5, 9, Math.PI * 0.95, Math.PI * 2.05);
  c.fill();
  if (look.hairStyle === 'long' && dir !== 'up') { rr(c, -9.5, -37, 4, 14, 2); c.fill(); rr(c, 5.5, -37, 4, 14, 2); c.fill(); }
  if (look.hairStyle === 'long' && dir === 'up') { rr(c, -8.5, -36, 17, 16, 5); c.fill(); }
  if (look.hairStyle === 'bun') { c.beginPath(); c.arc(0, -44, 4.2, 0, Math.PI * 2); c.fill(); }
  if (look.hairStyle === 'curly') for (let i = -2; i <= 2; i++) { c.beginPath(); c.arc(i * 3.6, -41.5 + Math.abs(i) * 0.9, 3.3, 0, Math.PI * 2); c.fill(); }
  // face
  if (dir !== 'up') {
    c.fillStyle = '#1f2937';
    const ex = dir === 'left' ? -3 : dir === 'right' ? 3 : 0;
    if (dir === 'down') { c.fillRect(-3.6, -34, 2, 2.4); c.fillRect(1.6, -34, 2, 2.4); }
    else { c.fillRect(ex - 1, -34, 2, 2.4); }
    if (look.accessory === 'glasses') { c.strokeStyle = '#111827'; c.lineWidth = 1; if (dir === 'down') { c.strokeRect(-5, -35.2, 4.4, 4); c.strokeRect(0.6, -35.2, 4.4, 4); } else { c.strokeRect(ex - 2.4, -35.2, 4.6, 4); } }
  }
  if (look.accessory === 'headset') { c.strokeStyle = '#0f172a'; c.lineWidth = 1.6; c.beginPath(); c.arc(0, -35, 9.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.fillStyle = '#0f172a'; c.fillRect(-10.5, -35, 3, 5); c.fillRect(7.5, -35, 3, 5); }
  c.restore();
}

/** Bust portrait for dialogue boxes. */
export function drawPortrait(c: CanvasRenderingContext2D, look: Look, size: number, t: number, bg: string) {
  c.clearRect(0, 0, size, size);
  const g = c.createLinearGradient(0, 0, size, size); g.addColorStop(0, bg); g.addColorStop(1, '#0b1220');
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  c.save();
  const k = (size * 0.87) / 34;
  c.translate(size / 2, size * 1.25 + Math.sin(t / 700) * 0.8);
  c.scale(k, k);
  drawCharacter(c, look, 0, 0, 'down', t, null);
  c.restore();
}
