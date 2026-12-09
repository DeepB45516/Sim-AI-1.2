import type { NpcId } from '../missions/types';
import type { DeviceStatus } from '../types';
import { drawCharacter, LOOKS } from './characters';
import { COLS, FURNITURE, GRID, NPC_SPOTS, ROOMS, ROWS, TILE, WORLD_H, WORLD_W, type Furniture } from './map';

const SS = 2; // static layer supersampling for crisp zoom

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

/* ---------------- static layer ---------------- */
export function buildStaticLayer(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = WORLD_W * SS; cv.height = WORLD_H * SS;
  const c = cv.getContext('2d')!;
  c.scale(SS, SS);
  c.fillStyle = '#0a0f1a'; c.fillRect(0, 0, WORLD_W, WORLD_H);
  // floors
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const cell = GRID[y][x];
    if (cell === 'wall') continue;
    const room = ROOMS.find(r => r.id === cell);
    const px = x * TILE, py = y * TILE;
    if (room) {
      c.fillStyle = room.floor[(x + y) % 2];
      c.fillRect(px, py, TILE, TILE);
      if (room.id === 'office') { c.strokeStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.moveTo(px, py + 0.5); c.lineTo(px + TILE, py + 0.5); c.stroke(); if ((y % 2) === 0) { c.beginPath(); c.moveTo(px + 0.5 + ((x % 3) * 10), py); c.lineTo(px + 0.5 + ((x % 3) * 10), py + TILE); c.stroke(); } }
      else if (room.id === 'server') { c.strokeStyle = 'rgba(148,163,184,.08)'; c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1); c.fillStyle = 'rgba(148,163,184,.08)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.fillRect(px + 4 + i * 8, py + 4 + j * 8, 1.4, 1.4); }
      else { c.strokeStyle = 'rgba(255,255,255,.035)'; c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1); }
    } else {
      c.fillStyle = (x + y) % 2 ? '#3a4150' : '#363d4b';
      if (cell === 'door') c.fillStyle = '#4b5565';
      if (cell === 'entrance') c.fillStyle = '#1e293b';
      c.fillRect(px, py, TILE, TILE);
      c.strokeStyle = 'rgba(255,255,255,.04)'; c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
  // corridor runner carpet
  c.fillStyle = 'rgba(20,184,166,.10)'; c.fillRect(20.5 * TILE, 1 * TILE, 3 * TILE, 28 * TILE); c.fillRect(1 * TILE, 13.5 * TILE, 42 * TILE, 2 * TILE);
  c.strokeStyle = 'rgba(20,184,166,.25)'; c.lineWidth = 1; c.setLineDash([6, 6]); c.strokeRect(20.5 * TILE, 1 * TILE, 3 * TILE, 28 * TILE); c.setLineDash([]);
  // walls with 2.5D front face
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (GRID[y][x] !== 'wall') continue;
    const px = x * TILE, py = y * TILE;
    c.fillStyle = '#5b6578'; c.fillRect(px, py, TILE, TILE);
    c.fillStyle = '#6e7a90'; c.fillRect(px, py, TILE, 4);
    const below = GRID[y + 1]?.[x];
    if (below && below !== 'wall') {
      const fg = c.createLinearGradient(0, py + TILE - 14, 0, py + TILE);
      fg.addColorStop(0, '#465063'); fg.addColorStop(1, '#2d3442');
      c.fillStyle = fg; c.fillRect(px, py + TILE - 14, TILE, 14);
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(px, py + TILE, TILE, 6);
    }
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
  }
  // door frames
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (GRID[y][x] === 'door') {
    c.fillStyle = 'rgba(250,204,21,.28)'; c.fillRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6);
  }
  // entrance mat & sign
  c.fillStyle = '#0f766e'; rr(c, 20.6 * TILE, 28.2 * TILE, 2.8 * TILE, 1.6 * TILE, 6); c.fill();
  c.fillStyle = '#ccfbf1'; c.font = '600 11px Segoe UI, sans-serif'; c.textAlign = 'center'; c.fillText('NEXUS HQ · ENTRANCE', 22 * TILE, 29.2 * TILE);
  // room accent strips
  for (const r of ROOMS) {
    c.fillStyle = r.accent; c.globalAlpha = 0.5;
    c.fillRect(r.x0 * TILE, r.y0 * TILE, (r.x1 - r.x0 + 1) * TILE, 3);
    c.globalAlpha = 1;
  }
  for (const f of FURNITURE) drawFurniture(c, f);
  return cv;
}

function shadow(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.fillStyle = 'rgba(0,0,0,.28)'; rr(c, x + 3, y + 5, w, h, 5); c.fill();
}

function drawFurniture(c: CanvasRenderingContext2D, f: Furniture) {
  const x = f.x * TILE, y = f.y * TILE, w = f.w * TILE, h = f.h * TILE;
  switch (f.kind) {
    case 'desk': {
      shadow(c, x + 2, y + 6, w - 4, h - 8);
      c.fillStyle = '#8b6b4a'; rr(c, x + 2, y + 6, w - 4, h - 10, 4); c.fill();
      c.fillStyle = '#a07c57'; rr(c, x + 2, y + 6, w - 4, 6, 3); c.fill();
      c.fillStyle = '#5b4632'; c.fillRect(x + 2, y + h - 6, w - 4, 3);
      // chair
      c.fillStyle = '#1f2937'; rr(c, x + w / 2 - 8, y + h + 2, 16, 10, 4); c.fill();
      break;
    }
    case 'monitor': {
      c.fillStyle = '#0f172a'; rr(c, x + 3, y + 2, w - 6, 14, 2); c.fill();
      c.fillStyle = '#1e3a5f'; c.fillRect(x + 5, y + 4, w - 10, 10);
      c.fillStyle = '#475569'; c.fillRect(x + w / 2 - 2, y + 16, 4, 4);
      c.fillStyle = '#cbd5e1'; rr(c, x + 5, y + 21, w - 10, 4, 1); c.fill();
      break;
    }
    case 'rack': case 'hrserver': {
      shadow(c, x + 3, y + 3, w - 6, h - 4);
      const g = c.createLinearGradient(x, y, x + w, y); g.addColorStop(0, '#1f2937'); g.addColorStop(1, '#111827');
      c.fillStyle = g; rr(c, x + 3, y + 2, w - 6, h - 4, 4); c.fill();
      c.strokeStyle = '#374151'; c.lineWidth = 1.5; rr(c, x + 3, y + 2, w - 6, h - 4, 4); c.stroke();
      for (let i = 0; i < 6; i++) { c.fillStyle = '#0b1220'; c.fillRect(x + 7, y + 7 + i * 8.5, w - 14, 6); c.fillStyle = '#334155'; c.fillRect(x + 9, y + 9 + i * 8.5, w - 30, 2); }
      if (f.kind === 'hrserver') { c.fillStyle = '#e2e8f0'; c.font = '700 7px Segoe UI'; c.textAlign = 'center'; c.fillText('HR', x + w / 2, y + h - 6); }
      break;
    }
    case 'router': case 'firewall': {
      shadow(c, x + 3, y + 8, w - 6, h - 12);
      c.fillStyle = f.kind === 'router' ? '#1e1b4b' : '#3f1d1d'; rr(c, x + 3, y + 8, w - 6, h - 14, 5); c.fill();
      c.strokeStyle = f.kind === 'router' ? '#6366f1' : '#ef4444'; c.lineWidth = 1.5; rr(c, x + 3, y + 8, w - 6, h - 14, 5); c.stroke();
      for (let i = 0; i < 8; i++) { c.fillStyle = '#0b1220'; c.fillRect(x + 8 + i * 6, y + 26, 4, 5); }
      c.fillStyle = '#e2e8f0'; c.font = '700 8px Segoe UI'; c.textAlign = 'center'; c.fillText(f.kind === 'router' ? 'CORE RT-01' : 'FW-01 · VPN', x + w / 2, y + 20);
      break;
    }
    case 'videowall': {
      c.fillStyle = '#020617'; rr(c, x, y + 4, w, h + 2, 3); c.fill();
      for (let i = 0; i < f.w * 2; i++) { c.fillStyle = '#0c1b33'; c.fillRect(x + 3 + i * 16, y + 7, 13, 20); }
      break;
    }
    case 'gridwall': {
      c.fillStyle = '#020617'; rr(c, x, y + 2, w, h + 4, 3); c.fill();
      c.strokeStyle = '#b45309'; c.lineWidth = 1; c.strokeRect(x + 2, y + 4, w - 4, h);
      break;
    }
    case 'console': {
      shadow(c, x, y + 4, w, h - 4);
      c.fillStyle = '#334155'; rr(c, x, y + 4, w, h - 6, 5); c.fill();
      for (let i = 0; i < f.w; i++) { c.fillStyle = '#0f172a'; c.fillRect(x + 6 + i * TILE, y + 8, TILE - 12, 9); c.fillStyle = '#22d3ee'; c.globalAlpha = .4; c.fillRect(x + 8 + i * TILE, y + 10, TILE - 16, 2); c.globalAlpha = 1; }
      break;
    }
    case 'table': {
      shadow(c, x + 4, y + 4, w - 8, h - 8);
      c.fillStyle = '#e5e7eb'; rr(c, x + 4, y + 4, w - 8, h - 8, 8); c.fill();
      c.fillStyle = '#cbd5e1'; rr(c, x + 4, y + h - 10, w - 8, 6, 4); c.fill();
      for (let i = 0; i < f.w; i++) { c.fillStyle = '#1f2937'; rr(c, x + 8 + i * TILE, y - 4, 14, 8, 3); c.fill(); rr(c, x + 8 + i * TILE, y + h - 4, 14, 8, 3); c.fill(); }
      break;
    }
    case 'sofa': { shadow(c, x, y, w, h); c.fillStyle = '#0f766e'; rr(c, x + 2, y + 2, w - 4, h - 2, 7); c.fill(); c.fillStyle = '#14b8a6'; for (let i = 0; i < f.w; i++) { rr(c, x + 6 + i * TILE, y + 8, TILE - 10, h - 12, 4); c.fill(); } break; }
    case 'plant': {
      c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x + 16, y + 27, 10, 4, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#92400e'; rr(c, x + 9, y + 16, 14, 12, 3); c.fill();
      c.fillStyle = '#15803d'; [[16, 10, 8], [10, 13, 6], [22, 13, 6], [16, 5, 5]].forEach(([a, b, r]) => { c.beginPath(); c.arc(x + a, y + b, r, 0, Math.PI * 2); c.fill(); });
      c.fillStyle = '#22c55e'; c.beginPath(); c.arc(x + 14, y + 8, 3, 0, Math.PI * 2); c.fill();
      break;
    }
    case 'cabinet': { shadow(c, x + 2, y + 2, w - 4, h - 4); c.fillStyle = '#64748b'; rr(c, x + 3, y + 2, w - 6, h - 4, 3); c.fill(); for (let i = 0; i < f.h * 2; i++) { c.fillStyle = '#475569'; c.fillRect(x + 6, y + 6 + i * 14, w - 12, 10); c.fillStyle = '#e2e8f0'; c.fillRect(x + w / 2 - 3, y + 10 + i * 14, 6, 2); } break; }
    case 'printer': { shadow(c, x + 3, y + 6, w - 6, h - 8); c.fillStyle = '#e5e7eb'; rr(c, x + 3, y + 6, w - 6, h - 10, 4); c.fill(); c.fillStyle = '#94a3b8'; c.fillRect(x + 7, y + 10, w - 14, 4); c.fillStyle = '#fff'; c.fillRect(x + 9, y + 4, w - 18, 6); break; }
    case 'coffee': { shadow(c, x + 3, y + 3, w - 6, h - 6); c.fillStyle = '#292524'; rr(c, x + 4, y + 3, w - 8, h - 6, 4); c.fill(); c.fillStyle = '#ef4444'; c.beginPath(); c.arc(x + 16, y + 11, 2, 0, Math.PI * 2); c.fill(); c.fillStyle = '#f5f5f4'; c.fillRect(x + 12, y + 17, 8, 7); break; }
    case 'water': { c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(x + 16, y + 28, 9, 3, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#e2e8f0'; rr(c, x + 9, y + 12, 14, 16, 3); c.fill(); c.fillStyle = '#7dd3fc'; rr(c, x + 10, y + 1, 12, 12, 5); c.fill(); break; }
    case 'shelf': { shadow(c, x, y, w, h); c.fillStyle = '#78350f'; rr(c, x + 2, y + 2, w - 4, h - 6, 3); c.fill(); const cols = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#14b8a6']; for (let i = 0; i < f.w * 5; i++) { c.fillStyle = cols[i % cols.length]; c.fillRect(x + 5 + i * 6, y + 6, 4, 14); } break; }
    case 'whiteboard': { c.fillStyle = '#f8fafc'; rr(c, x + 2, y + 6, w - 4, h - 8, 2); c.fill(); c.strokeStyle = '#94a3b8'; c.strokeRect(x + 2, y + 6, w - 4, h - 8); c.strokeStyle = '#2563eb'; c.beginPath(); c.moveTo(x + 8, y + 14); c.lineTo(x + 30, y + 12); c.moveTo(x + 8, y + 19); c.lineTo(x + 44, y + 19); c.stroke(); c.strokeStyle = '#dc2626'; c.beginPath(); c.arc(x + 50, y + 15, 4, 0, Math.PI * 2); c.stroke(); break; }
    case 'flag': { c.fillStyle = '#78716c'; c.fillRect(x + 14, y + 2, 3, 26); c.fillStyle = '#1e3a8a'; c.fillRect(x + 17, y + 3, 13, 9); c.fillStyle = '#fbbf24'; c.beginPath(); c.arc(x + 23.5, y + 7.5, 2, 0, Math.PI * 2); c.fill(); break; }
    case 'rug': { c.fillStyle = 'rgba(20,184,166,.18)'; rr(c, x + 4, y + 4, w - 8, h - 8, 10); c.fill(); c.strokeStyle = 'rgba(20,184,166,.35)'; c.lineWidth = 2; rr(c, x + 8, y + 8, w - 16, h - 16, 8); c.stroke(); break; }
    case 'bench': { shadow(c, x + 4, y + 2, w - 8, h - 4); c.fillStyle = '#a16207'; rr(c, x + 6, y + 2, w - 12, h - 4, 4); c.fill(); break; }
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
  focus: { x: number; y: number } | null;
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

  // characters sorted by depth
  const actors: { y: number; draw: () => void }[] = [];
  for (const n of NPC_SPOTS) {
    const x = n.x * TILE, y = n.y * TILE;
    actors.push({ y, draw: () => {
      drawCharacter(c, LOOKS[n.id], x, y, n.dir, t + n.x * 97, null, f.reduced);
      if (f.questNpc === n.id) {
        const by = y - 58 - (f.reduced ? 0 : Math.abs(Math.sin(t / 300)) * 5);
        c.fillStyle = '#facc15'; c.beginPath(); c.arc(x, by, 8, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#111827'; c.font = '900 12px Segoe UI'; c.textAlign = 'center'; c.fillText('!', x, by + 4.5);
      }
    } });
  }
  actors.push({ y: f.player.y, draw: () => drawCharacter(c, LOOKS.player, f.player.x, f.player.y, f.player.dir, t, f.player.walk, f.reduced) });
  actors.sort((a, b) => a.y - b.y).forEach(a => a.draw());

  // interaction focus ring
  if (f.focus) {
    c.strokeStyle = `rgba(250,204,21,${0.55 + pulse * 0.4})`; c.lineWidth = 2;
    c.beginPath(); c.ellipse(f.focus.x, f.focus.y + 2, 17 + pulse * 2, 7 + pulse, 0, 0, Math.PI * 2); c.stroke();
  }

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
