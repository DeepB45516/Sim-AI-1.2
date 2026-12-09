/* Nexus HQ floor plan — one compact office with four rooms around a central corridor.
 *
 *   ┌──────── SOC ────────┐ corridor ┌────── SERVER ──────┐
 *   │ Security Operations │   ║║║    │ Server Room         │
 *   └─────────────────────┘   ║║║    └─────────────────────┘
 *   ══════════════ horizontal corridor ═══════════════════
 *   ┌────── OFFICE ───────┐   ║║║    ┌──── GOV DATA ──────┐
 *   │ Employee Office     │   ║║║    │ Government Centre   │
 *   └─────────────────────┘ entrance └─────────────────────┘
 */
import type { NpcId } from '../missions/types';
import type { RoomId } from '../types';

export const TILE = 32;
export const COLS = 44, ROWS = 30;
export const WORLD_W = COLS * TILE, WORLD_H = ROWS * TILE;

export type Cell = 'wall' | 'soc' | 'server' | 'office' | 'gov' | 'corridor' | 'door' | 'entrance';

export const ROOMS: { id: Exclude<RoomId, 'corridor'>; name: string; x0: number; y0: number; x1: number; y1: number; floor: [string, string]; accent: string }[] = [
  { id: 'soc', name: 'Security Operations Room', x0: 1, y0: 1, x1: 17, y1: 11, floor: ['#1c2a3d', '#203148'], accent: '#14b8a6' },
  { id: 'server', name: 'Server Room', x0: 26, y0: 1, x1: 42, y1: 11, floor: ['#1d2430', '#232c3a'], accent: '#6366f1' },
  { id: 'office', name: 'Employee Office', x0: 1, y0: 17, x1: 17, y1: 28, floor: ['#6b5a46', '#735f4a'], accent: '#f59e0b' },
  { id: 'gov', name: 'Government Data Centre', x0: 26, y0: 17, x1: 42, y1: 28, floor: ['#2b3442', '#313b4b'], accent: '#b45309' }
];

export const DOORS: { x: number; y: number }[] = [
  // SOC
  { x: 18, y: 6 }, { x: 18, y: 7 }, { x: 8, y: 12 }, { x: 9, y: 12 },
  // Server
  { x: 25, y: 6 }, { x: 25, y: 7 }, { x: 34, y: 12 }, { x: 35, y: 12 },
  // Office
  { x: 18, y: 21 }, { x: 18, y: 22 }, { x: 8, y: 16 }, { x: 9, y: 16 },
  // Gov
  { x: 25, y: 21 }, { x: 25, y: 22 }, { x: 34, y: 16 }, { x: 35, y: 16 }
];

export function buildGrid(): Cell[][] {
  const g: Cell[][] = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => 'wall' as Cell));
  for (const r of ROOMS) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) g[y][x] = r.id;
  for (let y = 1; y <= 28; y++) for (let x = 19; x <= 24; x++) g[y][x] = 'corridor';
  for (let y = 13; y <= 15; y++) for (let x = 1; x <= 42; x++) g[y][x] = 'corridor';
  for (const d of DOORS) g[d.y][d.x] = 'door';
  g[29][21] = 'entrance'; g[29][22] = 'entrance';
  return g;
}
export const GRID = buildGrid();

export function roomAt(px: number, py: number): RoomId {
  const x = Math.floor(px / TILE), y = Math.floor(py / TILE);
  const c = GRID[y]?.[x];
  return c === 'soc' || c === 'server' || c === 'office' || c === 'gov' ? c : 'corridor';
}

/* ---------------- furniture ---------------- */
export type FurnKind = 'desk' | 'monitor' | 'rack' | 'router' | 'firewall' | 'videowall' | 'plant' | 'cabinet' | 'printer' | 'gridwall'
  | 'table' | 'sofa' | 'coffee' | 'shelf' | 'whiteboard' | 'console' | 'hrserver' | 'flag' | 'rug' | 'bench' | 'water'
  /* decorative, never solid */
  | 'bin' | 'lamp' | 'clock' | 'poster' | 'extinguisher' | 'boxes' | 'cables';
export interface Furniture { kind: FurnKind; x: number; y: number; w: number; h: number; solid: boolean; device?: string; label?: string }

export const FURNITURE: Furniture[] = [
  /* SOC — video wall, analyst desks, manager area */
  { kind: 'videowall', x: 3, y: 1, w: 8, h: 1, solid: true },
  { kind: 'desk', x: 11, y: 3, w: 3, h: 1, solid: true }, { kind: 'monitor', x: 12, y: 3, w: 1, h: 1, solid: false, device: 'soc-ws' },
  { kind: 'desk', x: 3, y: 4, w: 3, h: 1, solid: true }, { kind: 'monitor', x: 4, y: 4, w: 1, h: 1, solid: false },
  { kind: 'desk', x: 7, y: 4, w: 3, h: 1, solid: true }, { kind: 'monitor', x: 8, y: 4, w: 1, h: 1, solid: false },
  { kind: 'whiteboard', x: 15, y: 1, w: 2, h: 1, solid: true },
  { kind: 'table', x: 10, y: 8, w: 4, h: 2, solid: true },
  { kind: 'plant', x: 1, y: 10, w: 1, h: 1, solid: true }, { kind: 'plant', x: 16, y: 10, w: 1, h: 1, solid: true },
  { kind: 'coffee', x: 16, y: 5, w: 1, h: 1, solid: true },
  { kind: 'rug', x: 3, y: 7, w: 5, h: 3, solid: false },
  /* Server room — racks, firewall/router, control desk */
  { kind: 'rack', x: 27, y: 1, w: 2, h: 2, solid: true, device: 'fin-srv', label: 'FIN-SRV-01' },
  { kind: 'rack', x: 29, y: 1, w: 2, h: 2, solid: true, device: 'file-srv', label: 'FILE-SRV-02' },
  { kind: 'rack', x: 31, y: 1, w: 2, h: 2, solid: true, device: 'backup-srv', label: 'BKP-VAULT-01' },
  { kind: 'router', x: 36, y: 1, w: 2, h: 2, solid: true, device: 'router', label: 'Core router' },
  { kind: 'firewall', x: 39, y: 1, w: 2, h: 2, solid: true, device: 'firewall', label: 'FW-01 / VPN' },
  { kind: 'rack', x: 27, y: 9, w: 2, h: 2, solid: true }, { kind: 'rack', x: 29, y: 9, w: 2, h: 2, solid: true },
  { kind: 'desk', x: 38, y: 7, w: 3, h: 1, solid: true }, { kind: 'monitor', x: 39, y: 7, w: 1, h: 1, solid: false, device: 'srv-ctrl' },
  { kind: 'cabinet', x: 41, y: 10, w: 1, h: 1, solid: true },
  /* Office — three desks, cabinet, printer, sofa */
  { kind: 'rug', x: 4, y: 23, w: 6, h: 4, solid: false },
  { kind: 'desk', x: 3, y: 19, w: 3, h: 1, solid: true }, { kind: 'monitor', x: 4, y: 19, w: 1, h: 1, solid: false, device: 'emp-pc-01' },
  { kind: 'desk', x: 8, y: 19, w: 3, h: 1, solid: true }, { kind: 'monitor', x: 9, y: 19, w: 1, h: 1, solid: false, device: 'emp-pc-02' },
  { kind: 'desk', x: 13, y: 19, w: 3, h: 1, solid: true }, { kind: 'monitor', x: 14, y: 19, w: 1, h: 1, solid: false, device: 'emp-pc-03' },
  { kind: 'cabinet', x: 1, y: 24, w: 1, h: 2, solid: true, label: 'Records cabinet' },
  { kind: 'printer', x: 16, y: 26, w: 1, h: 1, solid: true },
  { kind: 'sofa', x: 5, y: 26, w: 4, h: 1, solid: true }, { kind: 'table', x: 6, y: 24, w: 2, h: 1, solid: true },
  { kind: 'plant', x: 1, y: 17, w: 1, h: 1, solid: true }, { kind: 'plant', x: 16, y: 17, w: 1, h: 1, solid: true }, { kind: 'water', x: 12, y: 27, w: 1, h: 1, solid: true },
  { kind: 'shelf', x: 11, y: 17, w: 3, h: 1, solid: true },
  /* Government data centre — grid monitoring wall, terminal, HR server */
  { kind: 'gridwall', x: 27, y: 17, w: 7, h: 1, solid: true, device: 'grid-mon', label: 'Grid monitoring' },
  { kind: 'console', x: 28, y: 19, w: 5, h: 1, solid: true },
  { kind: 'desk', x: 37, y: 20, w: 3, h: 1, solid: true }, { kind: 'monitor', x: 38, y: 20, w: 1, h: 1, solid: false, device: 'gov-term' },
  { kind: 'rack', x: 40, y: 17, w: 2, h: 2, solid: true, device: 'gov-data', label: 'GOV-DATA-01' },
  { kind: 'hrserver', x: 40, y: 25, w: 2, h: 2, solid: true, device: 'hr-app', label: 'HR-APP-01' },
  { kind: 'flag', x: 26, y: 27, w: 1, h: 1, solid: true }, { kind: 'plant', x: 42, y: 22, w: 1, h: 1, solid: true },
  { kind: 'table', x: 30, y: 24, w: 4, h: 2, solid: true },
  /* corridor */
  { kind: 'bench', x: 19, y: 4, w: 1, h: 2, solid: true }, { kind: 'plant', x: 24, y: 1, w: 1, h: 1, solid: true }, { kind: 'plant', x: 19, y: 27, w: 1, h: 1, solid: true },
  { kind: 'plant', x: 24, y: 27, w: 1, h: 1, solid: true }, { kind: 'water', x: 24, y: 9, w: 1, h: 1, solid: true },
  /* decorative props: wall clocks and posters sit on the wall face above a room, the rest stand on the floor */
  { kind: 'clock', x: 13, y: 0, w: 1, h: 1, solid: false }, { kind: 'clock', x: 6, y: 16, w: 1, h: 1, solid: false }, { kind: 'clock', x: 36, y: 16, w: 1, h: 1, solid: false },
  { kind: 'poster', x: 33, y: 0, w: 2, h: 1, solid: false, label: 'AUTHORISED STAFF ONLY' }, { kind: 'poster', x: 37, y: 16, w: 2, h: 1, solid: false, label: 'CLASSIFIED · NEED TO KNOW' },
  { kind: 'poster', x: 2, y: 16, w: 2, h: 1, solid: false, label: 'THINK BEFORE YOU CLICK' },
  { kind: 'extinguisher', x: 17, y: 9, w: 1, h: 1, solid: false }, { kind: 'extinguisher', x: 42, y: 5, w: 1, h: 1, solid: false },
  { kind: 'extinguisher', x: 17, y: 24, w: 1, h: 1, solid: false }, { kind: 'extinguisher', x: 26, y: 19, w: 1, h: 1, solid: false },
  { kind: 'bin', x: 6, y: 4, w: 1, h: 1, solid: false }, { kind: 'bin', x: 6, y: 19, w: 1, h: 1, solid: false }, { kind: 'bin', x: 11, y: 19, w: 1, h: 1, solid: false },
  { kind: 'bin', x: 16, y: 19, w: 1, h: 1, solid: false }, { kind: 'bin', x: 41, y: 7, w: 1, h: 1, solid: false },
  { kind: 'lamp', x: 1, y: 21, w: 1, h: 1, solid: false }, { kind: 'lamp', x: 1, y: 3, w: 1, h: 1, solid: false }, { kind: 'lamp', x: 42, y: 20, w: 1, h: 1, solid: false },
  { kind: 'boxes', x: 41, y: 4, w: 1, h: 1, solid: false }, { kind: 'boxes', x: 28, y: 27, w: 1, h: 1, solid: false },
  { kind: 'cables', x: 27, y: 3, w: 6, h: 1, solid: false }
];

/* ---------------- NPCs ---------------- */
export interface NpcSpot { id: NpcId; x: number; y: number; dir: 'up' | 'down' | 'left' | 'right'; room: RoomId }
export const NPC_SPOTS: NpcSpot[] = [
  { id: 'alex', x: 6.5, y: 6.6, dir: 'down', room: 'soc' },
  { id: 'david', x: 33.5, y: 6.5, dir: 'left', room: 'server' },
  { id: 'sarah', x: 2.3, y: 19.6, dir: 'right', room: 'office' },
  { id: 'ryan', x: 7.3, y: 19.6, dir: 'right', room: 'office' },
  { id: 'marcus', x: 12.3, y: 19.6, dir: 'right', room: 'office' },
  { id: 'james', x: 33.5, y: 22.5, dir: 'left', room: 'gov' }
];

/* ---------------- interactables ---------------- */
export type Interact =
  | { kind: 'npc'; id: NpcId; x: number; y: number; label: string }
  | { kind: 'pc'; id: string; x: number; y: number; label: string }
  | { kind: 'panel'; id: string; x: number; y: number; label: string };

export const PC_SPOTS: { profile: string; label: string }[] = [
  { profile: 'soc-ws', label: 'Use your SOC workstation' },
  { profile: 'srv-ctrl', label: 'Use the server control computer' },
  { profile: 'emp-pc-01', label: 'Examine Sarah’s computer' },
  { profile: 'emp-pc-02', label: 'Examine Ryan’s computer' },
  { profile: 'emp-pc-03', label: 'Examine Marcus’s computer' },
  { profile: 'gov-term', label: 'Use the government security terminal' }
];

export const PANELS: { id: string; label: string; device?: string; x: number; y: number }[] = [
  { id: 'racks', label: 'Inspect the server racks', x: 30, y: 3.4 },
  { id: 'router', label: 'Inspect the core router & firewall', x: 38.5, y: 3.4 },
  { id: 'grid', label: 'Inspect the grid monitoring wall', x: 30.5, y: 20.6 },
  { id: 'govrack', label: 'Inspect GOV-DATA-01 / HR-APP-01', x: 39.5, y: 19.4 },
  { id: 'cabinet', label: 'Open the records cabinet', x: 2.4, y: 25 },
  { id: 'videowall', label: 'Look at the SOC video wall', x: 7, y: 2.4 }
];

export function interactables(npcLabel: (id: NpcId) => string): Interact[] {
  const out: Interact[] = [];
  for (const n of NPC_SPOTS) out.push({ kind: 'npc', id: n.id, x: n.x * TILE, y: n.y * TILE, label: npcLabel(n.id) });
  for (const p of PC_SPOTS) {
    const f = FURNITURE.find(x => x.device === p.profile && x.kind === 'monitor')!;
    out.push({ kind: 'pc', id: p.profile, x: (f.x + 0.5) * TILE, y: (f.y + 1.3) * TILE, label: p.label });
  }
  for (const p of PANELS) out.push({ kind: 'panel', id: p.id, x: p.x * TILE, y: p.y * TILE, label: p.label });
  return out;
}

/* ---------------- collision ---------------- */
const SOLID_RECTS = FURNITURE.filter(f => f.solid).map(f => ({ x: f.x * TILE + 3, y: f.y * TILE + 6, w: f.w * TILE - 6, h: f.h * TILE - 8 }));
export const NPC_RADIUS = 11;

export function blocked(px: number, py: number, r: number, npcs: { x: number; y: number }[] = []): boolean {
  if (px - r < 0 || py - r < 0 || px + r > WORLD_W || py + r > WORLD_H) return true;
  // tiles (sample the circle's bounding box)
  const x0 = Math.floor((px - r) / TILE), x1 = Math.floor((px + r) / TILE), y0 = Math.floor((py - r) / TILE), y1 = Math.floor((py + r) / TILE);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const c = GRID[y]?.[x];
    if (!c || c === 'wall') {
      const cx = Math.max(x * TILE, Math.min(px, (x + 1) * TILE)), cy = Math.max(y * TILE, Math.min(py, (y + 1) * TILE));
      if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) return true;
    }
  }
  for (const b of SOLID_RECTS) {
    const cx = Math.max(b.x, Math.min(px, b.x + b.w)), cy = Math.max(b.y, Math.min(py, b.y + b.h));
    if ((px - cx) ** 2 + (py - cy) ** 2 < r * r) return true;
  }
  for (const n of npcs) if ((px - n.x) ** 2 + (py - n.y) ** 2 < (r + NPC_RADIUS) ** 2) return true;
  return false;
}

/** Moves with axis-separated sliding so the player glides along walls. */
export function moveWithCollision(px: number, py: number, dx: number, dy: number, r: number, npcs: { x: number; y: number }[] = []) {
  let x = px, y = py;
  if (dx && !blocked(x + dx, y, r, npcs)) x += dx;
  if (dy && !blocked(x, y + dy, r, npcs)) y += dy;
  return { x, y };
}

export const npcPos = () => NPC_SPOTS.map(n => ({ x: n.x * TILE, y: n.y * TILE }));
