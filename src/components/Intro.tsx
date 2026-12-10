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

function exterior(c: CanvasRenderingContext2D, W: number, H: number, p: number, t: number, still: boolean) {
  const k = still ? 0.6 : p;
  const zoom = 1 + (still ? 0.05 : ease(p) * 0.12);
  c.save(); c.translate(W / 2, H * 0.62); c.scale(zoom, zoom); c.translate(-W / 2, -H * 0.62);
  const horizon = H * 0.66;
  // sky: night blue to sunrise
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, `hsl(${228 - k * 18}, 65%, ${9 + k * 16}%)`);
  sky.addColorStop(0.45, `hsl(${265 - k * 30}, 50%, ${22 + k * 18}%)`);
  sky.addColorStop(0.78, `hsl(${335 + k * 15}, 70%, ${45 + k * 10}%)`);
  sky.addColorStop(1, `hsl(${28 + k * 8}, 100%, ${58 + k * 10}%)`);
  c.fillStyle = sky; c.fillRect(-W, -H, W * 3, horizon + H);
  // stars fade out as the sun rises
  for (const s of STARS) { c.globalAlpha = clamp01(0.9 - k * 1.3) * (0.6 + 0.4 * Math.sin(t / 500 + s.tw)); c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x * W, s.y * horizon, s.r, 0, Math.PI * 2); c.fill(); }
  c.globalAlpha = 1;
  // sun with bloom
  const sx = W * 0.72, sy = horizon - (k * 0.32 + 0.02) * H;
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const [r, a] of [[H * 0.7, 0.22], [H * 0.28, 0.4], [H * 0.1, 0.9]] as const) {
    const g = c.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, `rgba(255,${170 + k * 50},${90 + k * 40},${a})`); g.addColorStop(1, 'rgba(255,120,60,0)');
    c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  c.restore();
  c.fillStyle = '#fff7e0'; c.beginPath(); c.arc(sx, sy, H * 0.05, 0, Math.PI * 2); c.fill();
  // drifting clouds lit from below
  for (const cl of CLOUDS) {
    const cx = ((cl.x + t / 1000 * cl.v) % 1.3 - 0.15) * W, cy = cl.y * H;
    c.fillStyle = `rgba(255,${120 + k * 70},${150 + k * 40},${0.35 + k * 0.25})`;
    for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(cx + i * 34 * cl.s, cy + Math.sin(i) * 6, 50 * cl.s, 16 * cl.s, 0, 0, Math.PI * 2); c.fill(); }
  }
  // far skyline (parallax: moves slower than the camera push)
  const par = (d: number) => (still ? 0 : (p - 0.5) * d);
  c.save(); c.translate(par(-20), 0);
  for (const b of SKY_FAR) { c.fillStyle = `hsl(232, 30%, ${12 + k * 8}%)`; c.fillRect(b.x - 40, horizon - b.h, b.w, b.h); }
  c.restore();
  c.save(); c.translate(par(-45), 0);
  for (const b of SKY_MID) {
    c.fillStyle = `hsl(230, 28%, ${9 + k * 6}%)`; c.fillRect(b.x - 60, horizon - b.h, b.w, b.h);
    c.fillStyle = `rgba(253,230,138,${0.55 - k * 0.35})`;
    for (let wy = horizon - b.h + 8; wy < horizon - 8; wy += 12) for (let wx = b.x - 54; wx < b.x - 60 + b.w - 8; wx += 10) if (((wx * 7 + wy * 3) | 0) % 5 < 2 * b.lit + 0.5) c.fillRect(wx, wy, 4, 5);
  }
  c.restore();
  // Nexus HQ tower
  const tx = W * 0.43, tw = W * 0.15, th = H * 0.42, ty = horizon - th;
  const glass = c.createLinearGradient(tx, 0, tx + tw, 0);
  glass.addColorStop(0, '#16233d'); glass.addColorStop(0.55, `hsl(210, 35%, ${20 + k * 12}%)`); glass.addColorStop(1, '#0d1628');
  c.fillStyle = glass; c.fillRect(tx, ty, tw, th);
  c.fillStyle = 'rgba(255,190,120,.25)'; c.fillRect(tx + tw * 0.62, ty, tw * 0.08, th); // sun reflection strip
  const cols = 9, rows = 15, ww = tw / cols, wh = th / rows;
  for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
    const on = (r * 7 + q * 13) % 17 / 17 < 0.15 + ease(clamp01(p * 1.4)) * 0.8;
    c.fillStyle = on ? `rgba(255,${226 + ((r + q) % 3) * 8},150,${0.85 + ((r + q) % 3) * 0.05})` : 'rgba(30,45,70,.85)';
    c.fillRect(tx + q * ww + 3, ty + r * wh + 3, ww - 6, wh - 5);
  }
  // window glow bloom
  c.save(); c.globalCompositeOperation = 'lighter';
  const bloom = c.createRadialGradient(tx + tw / 2, ty + th / 2, 0, tx + tw / 2, ty + th / 2, th * 0.8);
  bloom.addColorStop(0, `rgba(255,210,120,${0.08 + ease(clamp01(p * 1.4)) * 0.12})`); bloom.addColorStop(1, 'rgba(255,210,120,0)');
  c.fillStyle = bloom; c.fillRect(tx - th, ty - th * 0.3, tw + th * 2, th * 1.6);
  c.restore();
  // lit lobby entrance and plaza
  c.fillStyle = '#0b1220'; c.fillRect(tx + tw * 0.3, horizon - wh * 1.2, tw * 0.4, wh * 1.2);
  const door = c.createLinearGradient(0, horizon - wh * 1.1, 0, horizon); door.addColorStop(0, '#5eead4'); door.addColorStop(1, '#ccfbf1');
  c.fillStyle = door; c.fillRect(tx + tw * 0.34, horizon - wh * 1.05, tw * 0.32, wh * 1.05);
  c.fillStyle = '#0b1220'; c.fillRect(tx - 10, ty - 22, tw + 20, 24);
  c.font = `900 ${Math.round(H * 0.035)}px Segoe UI, sans-serif`; c.textAlign = 'center';
  c.shadowColor = '#2dd4bf'; c.shadowBlur = 18; c.fillStyle = '#5eead4'; c.fillText('NEXUS', tx + tw / 2, ty - 4); c.shadowBlur = 0;
  c.strokeStyle = '#64748b'; c.lineWidth = 2; c.beginPath(); c.moveTo(tx + tw / 2, ty - 22); c.lineTo(tx + tw / 2, ty - 70); c.stroke();
  c.fillStyle = Math.sin(t / 300) > 0 ? '#ef4444' : '#7f1d1d'; c.beginPath(); c.arc(tx + tw / 2, ty - 72, 3.5, 0, Math.PI * 2); c.fill();
  // ground and road with traffic
  const ground = c.createLinearGradient(0, horizon, 0, H); ground.addColorStop(0, '#111a2c'); ground.addColorStop(1, '#05080f');
  c.fillStyle = ground; c.fillRect(-W, horizon, W * 3, H);
  const road = horizon + H * 0.12;
  c.fillStyle = '#1b2333'; c.fillRect(-W, road, W * 3, H * 0.07);
  c.strokeStyle = 'rgba(250,204,21,.5)'; c.setLineDash([18, 16]); c.lineWidth = 2; c.beginPath(); c.moveTo(-W, road + H * 0.035); c.lineTo(W * 2, road + H * 0.035); c.stroke(); c.setLineDash([]);
  for (const car of CARS) {
    const x = (((car.o + (t / 1000) * car.v * car.dir) % 1 + 1) % 1) * W * 1.4 - W * 0.2, y = road + (car.lane ? H * 0.05 : H * 0.018);
    const g = c.createLinearGradient(x, 0, x + 40 * car.dir, 0);
    g.addColorStop(0, car.dir > 0 ? 'rgba(254,249,195,.9)' : 'rgba(248,113,113,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(Math.min(x, x + 40 * car.dir), y - 1.5, 40, 3);
  }
  // streetlights (switching off as day breaks) and trees
  for (let i = 0; i < 9; i++) {
    const x = (i + 0.5) * W / 9 + par(-60), y0 = road - H * 0.1;
    c.strokeStyle = '#1e293b'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, road); c.lineTo(x, y0); c.lineTo(x + 12, y0); c.stroke();
    const on = clamp01(1 - k * 1.2 + (i % 3) * 0.1);
    if (on > 0.02) {
      const cone = c.createRadialGradient(x + 12, y0, 0, x + 12, y0, H * 0.14); cone.addColorStop(0, `rgba(255,214,140,${0.45 * on})`); cone.addColorStop(1, 'rgba(255,214,140,0)');
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = cone; c.fillRect(x - H * 0.14, y0 - H * 0.05, H * 0.3, H * 0.25); c.restore();
      c.fillStyle = `rgba(255,236,180,${on})`; c.beginPath(); c.arc(x + 12, y0 + 2, 3, 0, Math.PI * 2); c.fill();
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = (i * 0.09 + 0.02) * W + par(-60), y = horizon + H * 0.02;
    if (Math.abs(x - (tx + tw / 2)) < tw * 0.35) continue;
    c.fillStyle = '#0a1322'; c.fillRect(x - 2, y, 4, H * 0.05);
    c.beginPath(); c.arc(x, y, H * 0.03, 0, Math.PI * 2); c.arc(x - H * 0.02, y + H * 0.012, H * 0.022, 0, Math.PI * 2); c.arc(x + H * 0.02, y + H * 0.012, H * 0.022, 0, Math.PI * 2); c.fill();
  }
  // power pylons with cables carrying energy pulses into the city
  const pyl = [W * 0.06, W * 0.25, W * 0.82, W * 1.0].map(x => x + par(-80));
  const top = horizon + H * 0.02, base = H * 0.98;
  for (const x of pyl) {
    c.strokeStyle = '#2b3448'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x - 26, base); c.lineTo(x - 4, top); c.lineTo(x + 4, top); c.lineTo(x + 26, base); c.stroke();
    c.lineWidth = 1.5; for (let i = 1; i < 7; i++) { const yy = top + (base - top) * i / 7, ww2 = 4 + 22 * i / 7; c.beginPath(); c.moveTo(x - ww2, yy); c.lineTo(x + ww2, yy - (base - top) / 7); c.stroke(); }
    c.lineWidth = 3; c.beginPath(); c.moveTo(x - 30, top + 16); c.lineTo(x + 30, top + 16); c.stroke();
  }
  for (let i = 0; i < pyl.length - 1; i++) for (const off of [-26, 26]) {
    const ax = pyl[i] + off, bx = pyl[i + 1] + off, ay = top + 16, sag = H * 0.06;
    c.strokeStyle = 'rgba(148,163,184,.7)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + bx) / 2, ay + sag * 2, bx, ay); c.stroke();
    for (let n = 0; n < 3; n++) {
      const u = ((t / 1800 + n / 3 + i * 0.17) % 1);
      const x = (1 - u) * (1 - u) * ax + 2 * (1 - u) * u * (ax + bx) / 2 + u * u * bx, y = (1 - u) * (1 - u) * ay + 2 * (1 - u) * u * (ay + sag * 2) + u * u * ay;
      const g = c.createRadialGradient(x, y, 0, x, y, 14); g.addColorStop(0, 'rgba(204,251,241,1)'); g.addColorStop(0.3, 'rgba(94,234,212,.8)'); g.addColorStop(1, 'rgba(94,234,212,0)');
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - 14, y - 14, 28, 28); c.restore();
    }
  }
  c.restore();
  // warm atmospheric haze
  const haze = c.createLinearGradient(0, horizon - H * 0.2, 0, horizon + H * 0.05);
  haze.addColorStop(0, 'rgba(255,150,90,0)'); haze.addColorStop(1, `rgba(255,150,90,${0.1 + k * 0.08})`);
  c.fillStyle = haze; c.fillRect(0, horizon - H * 0.2, W, H * 0.25);
}

/* ---------------- title backdrop ---------------- */
function titleBg(c: CanvasRenderingContext2D, W: number, H: number, p: number, t: number, still: boolean) {
  const g = c.createRadialGradient(W / 2, H * 0.9, 0, W / 2, H * 0.9, H); g.addColorStop(0, '#0f766e'); g.addColorStop(1, '#020617');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // perspective grid floor
  const hy = H * 0.62, move = still ? 0 : (t / 30) % 40;
  c.strokeStyle = 'rgba(45,212,191,.28)'; c.lineWidth = 1;
  for (let i = -20; i <= 20; i++) { c.beginPath(); c.moveTo(W / 2 + i * 14, hy); c.lineTo(W / 2 + i * 140, H); c.stroke(); }
  for (let z = 0; z < 16; z++) { const y = hy + Math.pow((z * 40 + move) / 640, 2) * (H - hy); c.globalAlpha = clamp01((y - hy) / 60); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  c.globalAlpha = 1;
  // rising sparks
  for (let i = 0; i < 70; i++) {
    const r = (i * 9301 + 49297) % 233280 / 233280, x = r * W, life = ((t / 4000 + r * 7) % 1), y = H - life * H * 0.9;
    c.fillStyle = `rgba(94,234,212,${(1 - life) * 0.7})`; c.beginPath(); c.arc(x + Math.sin(life * 6 + i) * 12, y, 1.6, 0, Math.PI * 2); c.fill();
  }
  // light sweep
  if (!still) { const sx = (p * 1.6 - 0.3) * W; const sg = c.createLinearGradient(sx - 120, 0, sx + 120, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, 'rgba(255,255,255,.07)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(0, 0, W, H); }
}

/* ---------------- film grain ---------------- */
let GRAIN: HTMLCanvasElement | null = null;
function grain() {
  if (GRAIN) return GRAIN;
  GRAIN = document.createElement('canvas'); GRAIN.width = GRAIN.height = 160;
  const g = GRAIN.getContext('2d')!, img = g.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 22; }
  g.putImageData(img, 0, 0); return GRAIN;
}

export default function Intro({ onDone, reduced }: { onDone: () => void; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [shot, setShot] = useState(0);
  const [typed, setTyped] = useState(0);
  const [progress, setProgress] = useState(0);
  const done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; stopSpeaking(); onDone(); } };

  useEffect(() => {
    const cv = ref.current!, c = cv.getContext('2d')!;
    const stat = buildStaticLayer();
    // dev builds only: window.__introSeek = ms jumps to a moment, for checking individual shots
    const seek = import.meta.env.DEV ? Number((window as unknown as { __introSeek?: number }).__introSeek ?? 0) : 0;
    const start = performance.now() - seek;
    let raf = 0, lastShot = -1;
    // the narrator reads each caption; with voices on, a shot lasts long enough to finish its line
    const st = getState().game.settings, voiced = st.voices && !st.muted;
    const MS = SHOTS.map(s => voiced && s.cap ? Math.max(s.ms, Math.round(s.cap.length * 64 + 1100)) : s.ms);
    const TOTAL = MS.reduce((a, m) => a + m, 0);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const el = now - start;
      if (el >= TOTAL) { finish(); return; }
      let i = 0, acc = 0; while (acc + MS[i] <= el) { acc += MS[i]; i++; }
      const s = SHOTS[i], dur = MS[i], local = el - acc, p = local / dur;
      if (i !== lastShot) { lastShot = i; setShot(i); if (voiced && s.cap) speak(s.cap, VOICES.narrator); }
      setTyped(Math.floor(local / 28)); setProgress(el / TOTAL);
      c.setTransform(1, 0, 0, 1, 0, 0);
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
        drawFrame(c, stat, {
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
        // morning light shafts and floating dust
        c.save(); c.globalCompositeOperation = 'lighter';
        for (let r = 0; r < 3; r++) {
          const x0 = W * (0.15 + r * 0.32) + (reduced ? 0 : Math.sin(now / 2600 + r) * W * 0.03);
          const g = c.createLinearGradient(x0, 0, x0 + W * 0.25, H); g.addColorStop(0, 'rgba(255,236,190,.09)'); g.addColorStop(1, 'rgba(255,236,190,0)');
          c.fillStyle = g; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0 + W * 0.09, 0); c.lineTo(x0 + W * 0.34, H); c.lineTo(x0 + W * 0.2, H); c.closePath(); c.fill();
        }
        if (!reduced) for (let d = 0; d < 40; d++) {
          const r1 = (d * 9301 + 49297) % 233280 / 233280, r2 = (d * 4253 + 1213) % 1000 / 1000;
          const x = ((r1 + now / 60000 * (0.5 + r2)) % 1) * W, y = ((r2 + Math.sin(now / 3000 + d) * 0.02 + now / 90000) % 1) * H;
          c.fillStyle = `rgba(255,244,214,${0.12 + 0.18 * Math.abs(Math.sin(now / 900 + d))})`; c.beginPath(); c.arc(x, y, (1 + r2 * 1.6) * dpr, 0, Math.PI * 2); c.fill();
        }
        c.restore();
        // cinematic colour grade: cool shadows, warm highlights
        const grade = c.createLinearGradient(0, 0, W, H); grade.addColorStop(0, 'rgba(20,60,120,.16)'); grade.addColorStop(1, 'rgba(255,150,80,.08)');
        c.fillStyle = grade; c.fillRect(0, 0, W, H);
      }
      // vignette
      const v = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)'); c.fillStyle = v; c.fillRect(0, 0, W, H);
      // film grain
      if (!reduced) { const gr = grain(); c.save(); c.globalCompositeOperation = 'soft-light'; c.globalAlpha = 0.7; c.translate(-(now * 7 % 160), -(now * 13 % 160)); c.fillStyle = c.createPattern(gr, 'repeat')!; c.fillRect(0, 0, W + 160, H + 160); c.restore(); }
      // crossfade through black between shots
      const fade = Math.max(i > 0 ? 1 - local / FADE : 0, i < SHOTS.length - 1 ? 1 - (dur - local) / FADE : 1 - (dur - local) / 700);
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
  const text = reduced ? s.cap : s.cap.slice(0, typed);
  return (
    <div className={`intro ${reduced ? 'reduced' : ''}`} role="region" aria-label="Introduction">
      <canvas ref={ref} className="intro-canvas" aria-hidden />
      <div className="letterbox top" /><div className="letterbox bottom" />
      {s.cap && <div className="intro-cap" key={shot} aria-live="polite"><span className="sr-only">{s.cap}</span><span aria-hidden>{text}<i className="cursor" /></span></div>}
      {s.id === 'title' && (
        <div className="intro-title cine" aria-label="Cybodude — Cyber Crisis: Identify and Defend">
          <div className="title-logo">⛨</div>
          <h1>{'CYBODUDE'.split('').map((ch, i) => <span key={i} style={{ animationDelay: `${0.25 + i * 0.07}s` }}>{ch}</span>)}</h1>
          <h2>Cyber Crisis: Identify &amp; Defend</h2>
        </div>
      )}
      <div className="intro-progress" aria-hidden><i style={{ transform: `scaleX(${progress})` }} /></div>
      <button className="btn ghost intro-skip" onClick={finish} autoFocus>Skip intro <kbd>Esc</kbd></button>
    </div>
  );
}
