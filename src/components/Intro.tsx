import { useEffect, useRef, useState } from 'react';
import { LOOKS, drawCharacter, type Look } from '../game/characters';
import { TILE } from '../game/map';
import { VOICES, speak, stopSpeaking } from '../services/voice';
import { getState } from '../store/gameStore';
import { buildStaticLayer, drawFrame } from '../game/render';

/* A short cinematic, rendered on one canvas:
 *   1. sunrise over Nexus HQ (parallax city, power lines carrying energy, traffic)
 *   2–5. the camera glides through the real headquarters map with the real cast
 *   6. title reveal
 * Letterbox bars, typed captions, crossfades and film grain sit on top. Reduced motion holds each shot still. */

type Dir = 'up' | 'down' | 'left' | 'right';
/** Background staff: seated (no `to`) or walking from → to across the shot, starting at `delay` (0–1 of the shot). */
type Extra = { look: Look; from: [number, number]; to?: [number, number]; dir?: Dir; delay?: number };
type Shot = { id: string; ms: number; cap: string;
  cam?: { from: [number, number, number]; to: [number, number, number] };   // tile x, tile y, tiles visible across
  walk?: { from: [number, number]; to: [number, number] };
  extras?: Extra[] };

/* extra staff: recoloured variants of the cast, so the building feels busy */
const v = (base: Look, main: string, shade: string, hair?: string): Look => ({ ...base, main, shade, ...(hair ? { hair, hairShade: '#1a120c' } : {}) });
const STAFF = [
  v(LOOKS.ryan, '#22c55e', '#15803d', '#3b2a1a'), v(LOOKS.sarah, '#0ea5e9', '#0369a1', '#2a1d14'), v(LOOKS.david, '#f59e0b', '#b45309'),
  v(LOOKS.marcus, '#ef4444', '#b91c1c', '#111'), v(LOOKS.alex, '#a855f7', '#7e22ce', '#c2410c'), v(LOOKS.james, '#64748b', '#334155'),
  v(LOOKS.sarah, '#f472b6', '#be185d', '#0f0a07'), v(LOOKS.ryan, '#1e40af', '#1e3a8a', '#7c2d12')
];
const SHOTS: Shot[] = [
  { id: 'exterior', ms: 4600, cap: 'Nexus Energy & Infrastructure Corporation — powering 1.2 million homes.' },
  { id: 'cafe', ms: 3600, cap: 'Inside headquarters, the morning shift begins.', cam: { from: [31, 23, 15], to: [31, 17, 13] },
    extras: [
      { look: STAFF[0], from: [23, 19.6], to: [39, 19.6] }, { look: LOOKS.sarah, from: [34, 26.5], to: [31, 13.5], delay: 0.1 },
      { look: STAFF[2], from: [40, 18.6], to: [27, 18.6], delay: 0.25 }, { look: STAFF[4], from: [30, 13.5], to: [33, 26], delay: 0.35 },
      { look: STAFF[1], from: [25.5, 15.75], dir: 'down' }, { look: STAFF[3], from: [36.5, 18.25], dir: 'up' },
      { look: STAFF[5], from: [26.5, 23.3], dir: 'up' }, { look: STAFF[6], from: [35.5, 20.75], dir: 'down' }
    ] },
  { id: 'soc', ms: 3300, cap: 'The Security Operations team watches over the network…', cam: { from: [5, 8, 12], to: [13, 7, 11] },
    extras: [
      { look: STAFF[1], from: [4.5, 6.3], dir: 'up' }, { look: STAFF[0], from: [8.5, 6.3], dir: 'up' },
      { look: STAFF[7], from: [4.5, 9.3], dir: 'up' }, { look: STAFF[2], from: [8.5, 9.3], dir: 'up' }, { look: STAFF[6], from: [12.5, 9.3], dir: 'up' },
      { look: LOOKS.alex, from: [2.6, 7.2], to: [14, 7.2], delay: 0.05 }
    ] },
  { id: 'office', ms: 3200, cap: 'Staff get on with their day…', cam: { from: [4, 35, 12], to: [12, 34, 11] },
    extras: [
      { look: STAFF[3], from: [4.5, 36.3], dir: 'up' }, { look: STAFF[5], from: [8.5, 36.3], dir: 'up' }, { look: STAFF[4], from: [12.5, 36.3], dir: 'up' },
      { look: STAFF[7], from: [15, 38.6], to: [2.5, 38.6], delay: 0.1 }, { look: STAFF[0], from: [13.2, 31], to: [13.2, 37.5], delay: 0.3 }
    ] },
  { id: 'servers', ms: 3200, cap: '…while the servers hum along. All systems normal.', cam: { from: [49, 9, 12], to: [52, 6, 9.5] },
    extras: [{ look: STAFF[5], from: [45, 8.6], to: [56, 8.6] }] },
  { id: 'arrive', ms: 4400, cap: 'Today, a new cybersecurity officer starts work.', cam: { from: [31, 40.5, 12], to: [31, 37, 10] }, walk: { from: [31, 43.6], to: [31, 37.6] },
    extras: [
      { look: STAFF[6], from: [35.5, 36.1], dir: 'down' }, { look: STAFF[1], from: [26.5, 41.3], dir: 'up' },
      { look: STAFF[2], from: [24.5, 33.5], to: [31, 31.4], delay: 0.15 }
    ] },
  { id: 'title', ms: 3800, cap: '' }
];
const FADE = 420;

const ease = (x: number) => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
function rng(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

/* ---------------- exterior: sunrise over HQ ---------------- */
const R = rng(42);
const SKY_FAR = Array.from({ length: 46 }, (_, i) => ({ x: i * 44 + R() * 20, w: 30 + R() * 34, h: 60 + R() * 150, lit: R() }));
const SKY_MID = Array.from({ length: 26 }, (_, i) => ({ x: i * 80 + R() * 30, w: 46 + R() * 40, h: 90 + R() * 160, lit: R() }));
const STARS = Array.from({ length: 140 }, () => ({ x: R(), y: R() * 0.55, r: R() * 1.3 + 0.3, tw: R() * 6 }));
const CLOUDS = Array.from({ length: 7 }, () => ({ x: R(), y: 0.12 + R() * 0.25, s: 0.6 + R() * 0.9, v: 0.004 + R() * 0.006 }));
const CARS = Array.from({ length: 14 }, () => ({ o: R(), v: 0.05 + R() * 0.08, dir: R() > 0.5 ? 1 : -1, lane: R() > 0.5 ? 0 : 1 }));

const canvas = (w: number, h: number) => { const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w)); cv.height = Math.max(1, Math.ceil(h)); return cv; };
/** a soft round glow, painted once and stamped wherever it is needed (much cheaper than a new gradient per frame) */
function glowSprite(rgb: string, size = 128) {
  const cv = canvas(size, size), g = cv.getContext('2d')!, r = size / 2;
  const gr = g.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.35, `rgba(${rgb},.45)`); gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr; g.fillRect(0, 0, size, size); return cv;
}
const SPRITES = { warm: null as HTMLCanvasElement | null, sun: null as HTMLCanvasElement | null, teal: null as HTMLCanvasElement | null, white: null as HTMLCanvasElement | null };
const sprite = (k: keyof typeof SPRITES) => SPRITES[k] ??= glowSprite({ warm: '255,214,140', sun: '255,190,110', teal: '120,240,220', white: '230,255,250' }[k], k === 'sun' ? 256 : 128);

/** Everything in the sunrise that does not move on its own is painted once per screen size into layers. */
type ExtLayers = { key: string; far: HTMLCanvasElement; mid: HTMLCanvasElement; midWin: HTMLCanvasElement; front: HTMLCanvasElement; pylons: HTMLCanvasElement; ground: HTMLCanvasElement; pad: number; pyl: number[]; top: number };
let EXT: ExtLayers | null = null;
function extLayers(W: number, H: number): ExtLayers {
  const key = W + 'x' + H; if (EXT?.key === key) return EXT;
  const pad = Math.round(W * 0.12), horizon = H * 0.66, LW = W + pad * 2;
  const tx = W * 0.43, tw = W * 0.15;
  const far = canvas(LW, horizon), fc = far.getContext('2d')!; fc.translate(pad, 0);
  fc.fillStyle = 'hsl(232, 30%, 15%)'; for (const b of SKY_FAR) fc.fillRect(b.x - 40, horizon - b.h, b.w, b.h);
  const mid = canvas(LW, horizon), mc = mid.getContext('2d')!; mc.translate(pad, 0);
  const midWin = canvas(LW, horizon), wc = midWin.getContext('2d')!; wc.translate(pad, 0); wc.fillStyle = 'rgb(253,230,138)';
  mc.fillStyle = 'hsl(230, 28%, 11%)';
  for (const b of SKY_MID) {
    mc.fillRect(b.x - 60, horizon - b.h, b.w, b.h);
    for (let wy = horizon - b.h + 8; wy < horizon - 8; wy += 12) for (let wx = b.x - 54; wx < b.x - 60 + b.w - 8; wx += 10) if (((wx * 7 + wy * 3) | 0) % 5 < 2 * b.lit + 0.5) wc.fillRect(wx, wy, 4, 5);
  }
  // ground, road and lane markings
  const ground = canvas(LW, H - horizon + 4), gc = ground.getContext('2d')!; gc.translate(pad, -horizon);
  const gg = gc.createLinearGradient(0, horizon, 0, H); gg.addColorStop(0, '#111a2c'); gg.addColorStop(1, '#05080f');
  gc.fillStyle = gg; gc.fillRect(-pad, horizon, LW, H);
  const road = horizon + H * 0.12;
  gc.fillStyle = '#1b2333'; gc.fillRect(-pad, road, LW, H * 0.07);
  gc.strokeStyle = 'rgba(250,204,21,.5)'; gc.setLineDash([18, 16]); gc.lineWidth = 2; gc.beginPath(); gc.moveTo(-pad, road + H * 0.035); gc.lineTo(W + pad, road + H * 0.035); gc.stroke();
  // trees and streetlight poles
  const front = canvas(LW, H), tc = front.getContext('2d')!; tc.translate(pad, 0);
  for (let i = 0; i < 12; i++) {
    const x = (i * 0.09 + 0.02) * W, y = horizon + H * 0.02;
    if (Math.abs(x - (tx + tw / 2)) < tw * 0.35) continue;
    tc.fillStyle = '#0a1322'; tc.fillRect(x - 2, y, 4, H * 0.05);
    tc.beginPath(); tc.arc(x, y, H * 0.03, 0, Math.PI * 2); tc.arc(x - H * 0.02, y + H * 0.012, H * 0.022, 0, Math.PI * 2); tc.arc(x + H * 0.02, y + H * 0.012, H * 0.022, 0, Math.PI * 2); tc.fill();
  }
  for (let i = 0; i < 9; i++) {
    const x = (i + 0.5) * W / 9, y0 = road - H * 0.1;
    tc.strokeStyle = '#1e293b'; tc.lineWidth = 3; tc.beginPath(); tc.moveTo(x, road); tc.lineTo(x, y0); tc.lineTo(x + 12, y0); tc.stroke();
  }
  // power pylons and their cables
  const pylons = canvas(LW, H), pc = pylons.getContext('2d')!; pc.translate(pad, 0);
  const pyl = [W * 0.06, W * 0.25, W * 0.82, W * 1.0], top = horizon + H * 0.02, base = H * 0.98;
  for (const x of pyl) {
    pc.strokeStyle = '#2b3448'; pc.lineWidth = 3;
    pc.beginPath(); pc.moveTo(x - 26, base); pc.lineTo(x - 4, top); pc.lineTo(x + 4, top); pc.lineTo(x + 26, base); pc.stroke();
    pc.lineWidth = 1.5; for (let i = 1; i < 7; i++) { const yy = top + (base - top) * i / 7, ww2 = 4 + 22 * i / 7; pc.beginPath(); pc.moveTo(x - ww2, yy); pc.lineTo(x + ww2, yy - (base - top) / 7); pc.stroke(); }
    pc.lineWidth = 3; pc.beginPath(); pc.moveTo(x - 30, top + 16); pc.lineTo(x + 30, top + 16); pc.stroke();
  }
  for (let i = 0; i < pyl.length - 1; i++) for (const off of [-26, 26]) {
    const ax = pyl[i] + off, bx = pyl[i + 1] + off, ay = top + 16;
    pc.strokeStyle = 'rgba(148,163,184,.7)'; pc.lineWidth = 1.4; pc.beginPath(); pc.moveTo(ax, ay); pc.quadraticCurveTo((ax + bx) / 2, ay + H * 0.12, bx, ay); pc.stroke();
  }
  EXT = { key, far, mid, midWin, front, pylons, ground, pad, pyl, top };
  return EXT;
}

function exterior(c: CanvasRenderingContext2D, W: number, H: number, p: number, t: number, still: boolean) {
  const L = extLayers(W, H);
  const k = still ? 0.6 : p;
  const zoom = 1 + (still ? 0.05 : ease(p) * 0.12);
  c.save(); c.translate(W / 2, H * 0.62); c.scale(zoom, zoom); c.translate(-W / 2, -H * 0.62);
  const horizon = H * 0.66;
  // sky: night blue to sunrise (one gradient fill)
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, `hsl(${228 - k * 18}, 65%, ${9 + k * 16}%)`);
  sky.addColorStop(0.45, `hsl(${265 - k * 30}, 50%, ${22 + k * 18}%)`);
  sky.addColorStop(0.78, `hsl(${335 + k * 15}, 70%, ${45 + k * 10}%)`);
  sky.addColorStop(1, `hsl(${28 + k * 8}, 100%, ${58 + k * 10}%)`);
  c.fillStyle = sky; c.fillRect(-W * 0.1, -H * 0.1, W * 1.2, horizon + H * 0.1);
  // stars fade out as the sun rises
  const starA = clamp01(0.9 - k * 1.3);
  if (starA > 0.01) { c.fillStyle = '#fff'; for (const s of STARS) { c.globalAlpha = starA * (0.6 + 0.4 * Math.sin(t / 500 + s.tw)); c.fillRect(s.x * W, s.y * horizon, s.r * 1.6, s.r * 1.6); } c.globalAlpha = 1; }
  // sun with bloom (stamped sprites)
  const sx = W * 0.72, sy = horizon - (k * 0.32 + 0.02) * H;
  const sun = sprite('sun');
  for (const [r, a] of [[H * 0.7, 0.35], [H * 0.28, 0.55]] as const) { c.globalAlpha = a; c.drawImage(sun, sx - r, sy - r, r * 2, r * 2); }
  c.globalAlpha = 1;
  c.fillStyle = '#fff7e0'; c.beginPath(); c.arc(sx, sy, H * 0.05, 0, Math.PI * 2); c.fill();
  // drifting clouds lit from below
  c.fillStyle = `rgba(255,${120 + k * 70 | 0},${150 + k * 40 | 0},${0.35 + k * 0.25})`;
  for (const cl of CLOUDS) {
    const cx = ((cl.x + t / 1000 * cl.v) % 1.3 - 0.15) * W, cy = cl.y * H;
    c.beginPath(); for (let i = 0; i < 5; i++) { c.moveTo(cx + i * 34 * cl.s + 50 * cl.s, cy + Math.sin(i) * 6); c.ellipse(cx + i * 34 * cl.s, cy + Math.sin(i) * 6, 50 * cl.s, 16 * cl.s, 0, 0, Math.PI * 2); } c.fill();
  }
  // skylines (parallax: the layers move at different speeds)
  const par = (d: number) => (still ? 0 : (p - 0.5) * d);
  c.drawImage(L.far, par(-20) - L.pad, 0);
  c.drawImage(L.mid, par(-45) - L.pad, 0);
  c.globalAlpha = clamp01((0.55 - k * 0.35) / 0.55) * 0.55; c.drawImage(L.midWin, par(-45) - L.pad, 0); c.globalAlpha = 1;
  // Nexus HQ tower
  const tx = W * 0.43, tw = W * 0.15, th = H * 0.42, ty = horizon - th;
  const glass = c.createLinearGradient(tx, 0, tx + tw, 0);
  glass.addColorStop(0, '#16233d'); glass.addColorStop(0.55, `hsl(210, 35%, ${20 + k * 12}%)`); glass.addColorStop(1, '#0d1628');
  c.fillStyle = glass; c.fillRect(tx, ty, tw, th);
  c.fillStyle = 'rgba(255,190,120,.25)'; c.fillRect(tx + tw * 0.62, ty, tw * 0.08, th); // sun reflection strip
  const cols = 9, rows = 15, ww = tw / cols, wh = th / rows, lit = 0.15 + ease(clamp01(p * 1.4)) * 0.8;
  c.fillStyle = 'rgba(30,45,70,.85)';
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) if (!((r * 7 + q * 13) % 17 / 17 < lit)) c.fillRect(tx + q * ww + 3, ty + r * wh + 3, ww - 6, wh - 5);
  c.fillStyle = 'rgb(255,234,150)';
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) if ((r * 7 + q * 13) % 17 / 17 < lit) c.fillRect(tx + q * ww + 3, ty + r * wh + 3, ww - 6, wh - 5);
  c.globalAlpha = 0.12 + ease(clamp01(p * 1.4)) * 0.18; c.drawImage(sprite('warm'), tx + tw / 2 - th, ty + th / 2 - th * 0.9, th * 2, th * 1.8); c.globalAlpha = 1;
  // lit lobby entrance
  c.fillStyle = '#0b1220'; c.fillRect(tx + tw * 0.3, horizon - wh * 1.2, tw * 0.4, wh * 1.2);
  c.fillStyle = '#99f6e4'; c.fillRect(tx + tw * 0.34, horizon - wh * 1.05, tw * 0.32, wh * 1.05);
  c.fillStyle = '#0b1220'; c.fillRect(tx - 10, ty - 22, tw + 20, 24);
  c.font = `900 ${Math.round(H * 0.035)}px Segoe UI, sans-serif`; c.textAlign = 'center';
  c.globalAlpha = 0.5; c.drawImage(sprite('teal'), tx + tw / 2 - H * 0.1, ty - 12 - H * 0.04, H * 0.2, H * 0.08); c.globalAlpha = 1;
  c.fillStyle = '#5eead4'; c.fillText('NEXUS', tx + tw / 2, ty - 4);
  c.strokeStyle = '#64748b'; c.lineWidth = 2; c.beginPath(); c.moveTo(tx + tw / 2, ty - 22); c.lineTo(tx + tw / 2, ty - 70); c.stroke();
  c.fillStyle = Math.sin(t / 300) > 0 ? '#ef4444' : '#7f1d1d'; c.beginPath(); c.arc(tx + tw / 2, ty - 72, 3.5, 0, Math.PI * 2); c.fill();
  // ground and traffic
  c.drawImage(L.ground, -L.pad, horizon);
  const road = horizon + H * 0.12;
  for (const car of CARS) {
    const x = (((car.o + (t / 1000) * car.v * car.dir) % 1 + 1) % 1) * W * 1.4 - W * 0.2, y = road + (car.lane ? H * 0.05 : H * 0.018);
    c.fillStyle = car.dir > 0 ? 'rgba(254,249,195,.85)' : 'rgba(248,113,113,.85)';
    for (let s2 = 0; s2 < 4; s2++) { c.globalAlpha = 1 - s2 * 0.25; c.fillRect(x + s2 * 10 * car.dir - (car.dir < 0 ? 10 : 0), y - 1.5, 10, 3); }
    c.globalAlpha = 1;
  }
  // trees, streetlight poles and their lamps (switching off as day breaks)
  c.drawImage(L.front, par(-60) - L.pad, 0);
  const warm = sprite('warm');
  for (let i = 0; i < 9; i++) {
    const on = clamp01(1 - k * 1.2 + (i % 3) * 0.1); if (on <= 0.02) continue;
    const x = (i + 0.5) * W / 9 + par(-60) + 12, y0 = road - H * 0.1;
    c.globalAlpha = 0.55 * on; c.drawImage(warm, x - H * 0.14, y0 - H * 0.08, H * 0.28, H * 0.28);
    c.globalAlpha = on; c.fillStyle = 'rgb(255,236,180)'; c.fillRect(x - 3, y0, 6, 4);
  }
  c.globalAlpha = 1;
  // pylons, and energy pulses running along the cables into the city
  const pp = par(-80);
  c.drawImage(L.pylons, pp - L.pad, 0);
  const teal = sprite('teal'), white = sprite('white');
  for (let i = 0; i < L.pyl.length - 1; i++) for (const off of [-26, 26]) {
    const ax = L.pyl[i] + off + pp, bx = L.pyl[i + 1] + off + pp, ay = L.top + 16, cy = ay + H * 0.12;
    for (let n = 0; n < 3; n++) {
      const u = ((t / 1800 + n / 3 + i * 0.17) % 1);
      const x = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * (ax + bx) / 2 + u * u * bx, y = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * cy + u * u * ay;
      c.drawImage(teal, x - 16, y - 16, 32, 32); c.drawImage(white, x - 5, y - 5, 10, 10);
    }
  }
  c.restore();
  // warm atmospheric haze along the horizon
  const haze = c.createLinearGradient(0, horizon - H * 0.2, 0, horizon + H * 0.05);
  haze.addColorStop(0, 'rgba(255,150,90,0)'); haze.addColorStop(1, `rgba(255,150,90,${0.1 + k * 0.08})`);
  c.fillStyle = haze; c.fillRect(0, horizon - H * 0.2, W, H * 0.25);
}

/* ---------------- title backdrop ---------------- */
let TITLE_BG: { key: string; cv: HTMLCanvasElement } | null = null;
function titleBg(c: CanvasRenderingContext2D, W: number, H: number, p: number, t: number, still: boolean) {
  const key = W + 'x' + H;
  if (TITLE_BG?.key !== key) {
    const cv = canvas(W, H), g = cv.getContext('2d')!;
    const gr = g.createRadialGradient(W / 2, H * 0.9, 0, W / 2, H * 0.9, H); gr.addColorStop(0, '#0f766e'); gr.addColorStop(1, '#020617');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(45,212,191,.28)'; g.lineWidth = 1;
    const hy = H * 0.62; for (let i = -20; i <= 20; i++) { g.beginPath(); g.moveTo(W / 2 + i * 14, hy); g.lineTo(W / 2 + i * 140, H); g.stroke(); }
    TITLE_BG = { key, cv };
  }
  c.drawImage(TITLE_BG.cv, 0, 0);
  // moving grid rows
  const hy = H * 0.62, move = still ? 0 : (t / 30) % 40;
  c.strokeStyle = 'rgba(45,212,191,.28)'; c.lineWidth = 1;
  for (let z = 0; z < 16; z++) { const y = hy + Math.pow((z * 40 + move) / 640, 2) * (H - hy); c.globalAlpha = clamp01((y - hy) / 60); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.globalAlpha = 1;
  // rising sparks
  c.fillStyle = 'rgb(94,234,212)';
  for (let i = 0; i < 70; i++) {
    const r = (i * 9301 + 49297) % 233280 / 233280, x = r * W, life = ((t / 4000 + r * 7) % 1), y = H - life * H * 0.9;
    c.globalAlpha = (1 - life) * 0.7; c.fillRect(x + Math.sin(life * 6 + i) * 12 - 1.5, y - 1.5, 3, 3);
  }
  c.globalAlpha = 1;
  // light sweep
  if (!still) { const sx = (p * 1.6 - 0.3) * W; c.globalAlpha = 0.07; c.drawImage(sprite('white'), sx - 160, -H * 0.2, 320, H * 1.4); c.globalAlpha = 1; }
}

/* ---------------- shared overlays (built once per screen size) ---------------- */
let OVER: { key: string; vignette: HTMLCanvasElement; grade: HTMLCanvasElement; shafts: HTMLCanvasElement; grain: CanvasPattern | null; grainCtx: CanvasRenderingContext2D | null } | null = null;
let GRAIN: HTMLCanvasElement | null = null;
function overlays(c: CanvasRenderingContext2D, W: number, H: number) {
  const key = W + 'x' + H;
  if (OVER?.key !== key) {
    const vignette = canvas(W, H), vc = vignette.getContext('2d')!;
    const v = vc.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)'); vc.fillStyle = v; vc.fillRect(0, 0, W, H);
    const grade = canvas(W, H), gc = grade.getContext('2d')!;
    const gg = gc.createLinearGradient(0, 0, W, H); gg.addColorStop(0, 'rgba(20,60,120,.16)'); gg.addColorStop(1, 'rgba(255,150,80,.08)'); gc.fillStyle = gg; gc.fillRect(0, 0, W, H);
    // morning light shafts (drawn wider than the screen so they can drift)
    const shafts = canvas(W * 1.2, H), sc = shafts.getContext('2d')!;
    for (let r = 0; r < 3; r++) {
      const x0 = W * (0.1 + 0.15 + r * 0.32);
      const g = sc.createLinearGradient(x0, 0, x0 + W * 0.25, H); g.addColorStop(0, 'rgba(255,236,190,.09)'); g.addColorStop(1, 'rgba(255,236,190,0)');
      sc.fillStyle = g; sc.beginPath(); sc.moveTo(x0, 0); sc.lineTo(x0 + W * 0.09, 0); sc.lineTo(x0 + W * 0.34, H); sc.lineTo(x0 + W * 0.2, H); sc.closePath(); sc.fill();
    }
    OVER = { key, vignette, grade, shafts, grain: null, grainCtx: null };
  }
  if (OVER.grainCtx !== c) {
    if (!GRAIN) {
      GRAIN = canvas(192, 192);
      const g = GRAIN.getContext('2d')!, img = g.createImageData(192, 192);
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() > 0.5 ? 255 : 0; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() * 16; }
      g.putImageData(img, 0, 0);
    }
    OVER.grain = c.createPattern(GRAIN, 'repeat'); OVER.grainCtx = c;
  }
  return OVER;
}

/** Keep the intro canvas to a modest number of pixels: it is scaled up smoothly by the browser, and a
 *  cinematic picture with grain hides the difference, while big or high-DPI screens stay fluid. */
const MAX_PIXELS = 1_500_000;

export default function Intro({ onDone, reduced }: { onDone: () => void; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [shot, setShot] = useState(0);
  // typed caption and progress bar change every frame: written straight to the DOM, not through React state
  const capRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; stopSpeaking(); onDone(); } };

  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d')!;
    let stat: HTMLCanvasElement | null = null;
    // dev builds only: window.__introSeek = ms jumps to a moment, for checking individual shots
    const seek = import.meta.env.DEV ? Number((window as unknown as { __introSeek?: number }).__introSeek ?? 0) : 0;
    let start = performance.now() - seek, warm = false;
    let raf = 0, lastShot = -1;
    // the narrator reads each caption; with voices on, a shot lasts long enough to finish its line
    const st = getState().game.settings, voiced = st.voices && !st.muted;
    const MS = SHOTS.map(s => voiced && s.cap ? Math.max(s.ms, Math.round(s.cap.length * 64 + 1100)) : s.ms);
    const TOTAL = MS.reduce((a, m) => a + m, 0);
    let lastTyped = -1, lastBar = -1;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return;
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (cw * ch * dpr * dpr > MAX_PIXELS) dpr = Math.sqrt(MAX_PIXELS / (cw * ch));
      const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      // first frame: prepare the office floor plan (a large image) while the screen is still black, then start the
      // clock, so the work never interrupts the animation
      if (!warm) {
        warm = true;
        stat = buildStaticLayer();
        c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = true;
        c.drawImage(stat, 0, 0, stat.width, stat.height, 0, 0, 2, 2);          // forces the browser to finish painting and upload it now
        c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
        start = performance.now() - seek;
        return;
      }
      const el = now - start;
      if (el >= TOTAL) { finish(); return; }
      let i = 0, acc = 0; while (acc + MS[i] <= el) { acc += MS[i]; i++; }
      const s = SHOTS[i], dur = MS[i], local = el - acc, p = local / dur;
      if (i !== lastShot) { lastShot = i; lastTyped = -1; setShot(i); if (voiced && s.cap) speak(s.cap, VOICES.narrator); }
      const typed = reduced ? s.cap.length : Math.min(s.cap.length, Math.floor(local / 28));
      if (typed !== lastTyped && capRef.current) { lastTyped = typed; capRef.current.textContent = s.cap.slice(0, typed); }
      const bar = Math.round(el / TOTAL * 400);
      if (bar !== lastBar && barRef.current) { lastBar = bar; barRef.current.style.transform = `scaleX(${bar / 400})`; }
      c.setTransform(1, 0, 0, 1, 0, 0);
      const ov = overlays(c, W, H);
      if (s.id === 'exterior') exterior(c, W, H, p, now, reduced);
      else if (s.id === 'title') titleBg(c, W, H, p, now, reduced);
      else {
        // the real headquarters, filmed with a slow camera move
        const q = reduced ? 0.5 : ease(p), cam = s.cam!;
        const lerp = (k: 0 | 1 | 2) => cam.from[k] + (cam.to[k] - cam.from[k]) * q;
        const scale = W / (lerp(2) * TILE);
        const w = s.walk, wp = w ? clamp01((p - 0.05) / 0.8) : 0;
        const player = w ? { x: (w.from[0] + (w.to[0] - w.from[0]) * wp) * TILE, y: (w.from[1] + (w.to[1] - w.from[1]) * wp) * TILE, dir: 'up' as const, walk: wp > 0 && wp < 1 && !reduced ? now / 90 : null }
          : { x: -999, y: -999, dir: 'down' as const, walk: null };
        drawFrame(c, stat!, {
          t: now, reduced, cam: { x: lerp(0) * TILE, y: lerp(1) * TILE, scale }, vw: W, vh: H, dpr,
          player, devices: {}, roomAlerts: {}, focus: null, questNpc: null, fx: [], incident: false, guide: null
        });
        // background staff, depth-sorted, drawn with the same camera
        if (s.extras) {
          c.setTransform(scale, 0, 0, scale, W / 2 - lerp(0) * TILE * scale, H / 2 - lerp(1) * TILE * scale);
          const people = s.extras.map(e => {
            if (!e.to) return { look: e.look, x: e.from[0] * TILE, y: e.from[1] * TILE, dir: e.dir ?? 'up', walk: null as number | null };
            const u = clamp01((p - (e.delay ?? 0)) / (1 - (e.delay ?? 0)) * 1.1), dx = e.to[0] - e.from[0], dy = e.to[1] - e.from[1];
            const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
            return { look: e.look, x: (e.from[0] + dx * Math.min(1, u)) * TILE, y: (e.from[1] + dy * Math.min(1, u)) * TILE, dir, walk: u > 0 && u < 1 && !reduced ? now / 90 + e.from[0] : null };
          });
          people.sort((a, b) => a.y - b.y).forEach(m => drawCharacter(c, m.look, m.x, m.y, m.dir, now + m.x, m.walk, reduced));
        }
        c.setTransform(1, 0, 0, 1, 0, 0);
        // morning light shafts (pre-painted, drifting slowly) and floating dust
        c.drawImage(ov.shafts, -W * 0.1 + (reduced ? 0 : Math.sin(now / 2600) * W * 0.03), 0);
        if (!reduced) {
          c.fillStyle = 'rgb(255,244,214)';
          for (let d = 0; d < 40; d++) {
            const r1 = (d * 9301 + 49297) % 233280 / 233280, r2 = (d * 4253 + 1213) % 1000 / 1000;
            const x = ((r1 + now / 60000 * (0.5 + r2)) % 1) * W, y = ((r2 + Math.sin(now / 3000 + d) * 0.02 + now / 90000) % 1) * H, sz = (1.6 + r2 * 2.4) * dpr;
            c.globalAlpha = 0.12 + 0.18 * Math.abs(Math.sin(now / 900 + d)); c.fillRect(x, y, sz, sz);
          }
          c.globalAlpha = 1;
        }
        // cinematic colour grade: cool shadows, warm highlights
        c.drawImage(ov.grade, 0, 0);
      }
      // vignette
      c.drawImage(ov.vignette, 0, 0);
      // film grain (a pre-made noise tile, shifted every frame)
      if (!reduced && ov.grain) { c.save(); c.translate(-((now * 0.37 | 0) % 192), -((now * 0.61 | 0) % 192)); c.fillStyle = ov.grain; c.fillRect(0, 0, W + 192, H + 192); c.restore(); }
      // crossfade through black between shots
      const fade = Math.max(i > 0 ? 1 - local / FADE : 1 - local / 900, i < SHOTS.length - 1 ? 1 - (dur - local) / FADE : 1 - (dur - local) / 700);
      if (fade > 0) { c.fillStyle = `rgba(0,0,0,${clamp01(fade)})`; c.fillRect(0, 0, W, H); }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); stopSpeaking(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); finish(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const s = SHOTS[shot];
  return (
    <div className={`intro ${reduced ? 'reduced' : ''}`} role="region" aria-label="Introduction">
      <canvas ref={ref} className="intro-canvas" aria-hidden />
      <div className="letterbox top" /><div className="letterbox bottom" />
      {s.cap && <div className="intro-cap" key={shot} aria-live="polite"><span className="sr-only">{s.cap}</span><span aria-hidden><span ref={capRef}>{reduced ? s.cap : ''}</span><i className="cursor" /></span></div>}
      {s.id === 'title' && (
        <div className="intro-title cine" aria-label="Cybodude — Cyber Crisis: Identify and Defend">
          <div className="title-logo">⛨</div>
          <h1>{'CYBODUDE'.split('').map((ch, i) => <span key={i} style={{ animationDelay: `${0.25 + i * 0.07}s` }}>{ch}</span>)}</h1>
          <h2>Cyber Crisis: Identify &amp; Defend</h2>
        </div>
      )}
      <div className="intro-progress" aria-hidden><i ref={barRef} style={{ transform: 'scaleX(0)' }} /></div>
      <button className="btn ghost intro-skip" onClick={finish} autoFocus>Skip intro <kbd>Esc</kbd></button>
    </div>
  );
}
