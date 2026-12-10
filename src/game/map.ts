/* Nexus HQ floor plan — an original multi-room building with looping corridors.
 *
 *  ┌─────── SOC ───────┐   ┌── Boardroom ──┐   ┌────── SERVER ──────┐
 *  │ Security Ops      ├───┴───────┬───────┴───┤ Server Room        │
 *  └────────┬──────────┘           │           └─────────┬──────────┘
 *  ┌Comms┐  │   ┌──────────── Cafeteria ────────────┐    │   ┌Power┐
 *  │     ├──┤───┤ central hub, four entrances      ├────┤───┤     │
 *  └─────┘  │ ┌─┴─────┐                          ┌─┴──┐ │   └─────┘
 *           │ │Storage│                          │ HR │ │
 *  ┌─────── OFFICE ───┐ └───┬──── Lobby ──────┬───┘ ┌──── GOV DATA ─────┐
 *  │ Employee Office  ├─────┤ reception       ├─────┤ Government Centre │
 *  └──────────────────┘     └──── entrance ───┘     └───────────────────┘
 *
 * Every room can be reached two ways, so there is always more than one route, like a real headquarters floor.
 */
import type { NpcId } from '../missions/types';
import type { RoomId } from '../types';

export const TILE = 32;
export const COLS = 64, ROWS = 44;
export const WORLD_W = COLS * TILE, WORLD_H = ROWS * TILE;

export type Cell = 'wall' | 'corridor' | 'door' | 'entrance' | Exclude<RoomId, 'corridor'>;
export type FloorStyle = 'wood' | 'metal' | 'carpet' | 'tile' | 'marble' | 'concrete';

export const ROOMS: { id: Exclude<RoomId, 'corridor'>; name: string; short: string; x0: number; y0: number; x1: number; y1: number; floor: [string, string]; style: FloorStyle; accent: string; light: string }[] = [
  { id: 'soc', name: 'Security Operations Room', short: 'SOC', x0: 2, y0: 2, x1: 18, y1: 12, floor: ['#1c2a3d', '#203148'], style: 'metal', accent: '#14b8a6', light: 'rgba(120,220,255,.07)' },
  { id: 'meeting', name: 'Boardroom', short: 'BOARD', x0: 24, y0: 2, x1: 38, y1: 7, floor: ['#3b3552', '#413a5b'], style: 'carpet', accent: '#a78bfa', light: 'rgba(230,210,255,.08)' },
  { id: 'server', name: 'Server Room', short: 'SERVER', x0: 44, y0: 2, x1: 60, y1: 12, floor: ['#1d2430', '#232c3a'], style: 'metal', accent: '#6366f1', light: 'rgba(140,150,255,.07)' },
  { id: 'comms', name: 'Comms Room', short: 'COMMS', x0: 2, y0: 16, x1: 6, y1: 24, floor: ['#22303a', '#263641'], style: 'metal', accent: '#22d3ee', light: 'rgba(120,230,255,.07)' },
  { id: 'cafe', name: 'Cafeteria', short: 'CAFÉ', x0: 22, y0: 14, x1: 40, y1: 25, floor: ['#d9d2c3', '#cfc6b4'], style: 'tile', accent: '#f97316', light: 'rgba(255,225,180,.10)' },
  { id: 'storage', name: 'Storage & Archive', short: 'STORE', x0: 13, y0: 22, x1: 19, y1: 27, floor: ['#4a4a4f', '#505056'], style: 'concrete', accent: '#a3a3a3', light: 'rgba(255,250,230,.05)' },
  { id: 'hr', name: 'HR Office', short: 'HR', x0: 44, y0: 22, x1: 49, y1: 27, floor: ['#3d4f45', '#43574c'], style: 'carpet', accent: '#ec4899', light: 'rgba(255,220,235,.08)' },
  { id: 'power', name: 'Power & UPS Room', short: 'POWER', x0: 56, y0: 15, x1: 61, y1: 26, floor: ['#2a2a30', '#303037'], style: 'metal', accent: '#facc15', light: 'rgba(255,240,160,.06)' },
  { id: 'office', name: 'Employee Office', short: 'OFFICE', x0: 2, y0: 30, x1: 18, y1: 41, floor: ['#6b5a46', '#735f4a'], style: 'wood', accent: '#f59e0b', light: 'rgba(255,214,160,.10)' },
  { id: 'lobby', name: 'Main Lobby', short: 'LOBBY', x0: 24, y0: 31, x1: 38, y1: 42, floor: ['#e7e5e4', '#d6d3d1'], style: 'marble', accent: '#0d9488', light: 'rgba(220,255,250,.08)' },
  { id: 'gov', name: 'Government Data Centre', short: 'GOV DATA', x0: 44, y0: 30, x1: 60, y1: 41, floor: ['#2b3442', '#313b4b'], style: 'metal', accent: '#b45309', light: 'rgba(255,200,140,.07)' }
];
export const ROOM_NAME: Record<string, string> = Object.fromEntries([...ROOMS.map(r => [r.id, r.name]), ['corridor', 'Corridor']]);

/** Hallways (inclusive tile rectangles). */
export const CORRIDORS: { x0: number; y0: number; x1: number; y1: number }[] = [
  { x0: 20, y0: 9, x1: 42, y1: 11 },   // north hall: SOC ↔ boardroom ↔ server room
  { x0: 20, y0: 7, x1: 22, y1: 8 }, { x0: 40, y0: 7, x1: 42, y1: 8 },
  { x0: 30, y0: 12, x1: 32, y1: 12 },  // north hall → cafeteria
  { x0: 8, y0: 14, x1: 11, y1: 28 },   // west hall: SOC ↔ comms ↔ office
  { x0: 51, y0: 14, x1: 54, y1: 28 },  // east hall: server room ↔ power ↔ government centre
  { x0: 12, y0: 18, x1: 20, y1: 20 },  // west link → cafeteria, storage
  { x0: 42, y0: 18, x1: 50, y1: 20 },  // east link → cafeteria, HR
  { x0: 30, y0: 27, x1: 32, y1: 29 },  // cafeteria → lobby
  { x0: 20, y0: 33, x1: 22, y1: 36 },  // office ↔ lobby
  { x0: 40, y0: 33, x1: 42, y1: 36 }   // lobby ↔ government centre
];

const span = (x0: number, x1: number, y0: number, y1: number) => { const o: { x: number; y: number }[] = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) o.push({ x, y }); return o; };
export const DOORS: { x: number; y: number }[] = [
  ...span(19, 19, 7, 8), ...span(9, 10, 13, 13),          // SOC
  ...span(30, 31, 8, 8),                                   // boardroom
  ...span(43, 43, 7, 8), ...span(52, 53, 13, 13),          // server room
  ...span(7, 7, 19, 20),                                   // comms
  ...span(30, 32, 13, 13), ...span(21, 21, 18, 20), ...span(41, 41, 18, 20), ...span(30, 32, 26, 26), // cafeteria
  ...span(15, 16, 21, 21),                                 // storage
  ...span(46, 47, 21, 21),                                 // HR
  ...span(55, 55, 20, 21),                                 // power
  ...span(19, 19, 34, 35), ...span(9, 10, 29, 29),         // office
  ...span(30, 32, 30, 30), ...span(23, 23, 34, 35), ...span(39, 39, 34, 35), // lobby
  ...span(43, 43, 34, 35), ...span(52, 53, 29, 29)         // government centre
];
export const ENTRANCE = span(30, 31, 43, 43);

export function buildGrid(): Cell[][] {
  const g: Cell[][] = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, () => 'wall' as Cell));
  for (const r of ROOMS) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) g[y][x] = r.id;
  for (const c of CORRIDORS) for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) g[y][x] = 'corridor';
  for (const d of DOORS) g[d.y][d.x] = 'door';
  for (const e of ENTRANCE) g[e.y][e.x] = 'entrance';
  return g;
}
export const GRID = buildGrid();

export function roomAt(px: number, py: number): RoomId {
  const x = Math.floor(px / TILE), y = Math.floor(py / TILE);
  const c = GRID[y]?.[x];
  return !c || c === 'wall' || c === 'corridor' || c === 'door' || c === 'entrance' ? 'corridor' : c;
}
export const roomCenter = (id: RoomId) => { const r = ROOMS.find(x => x.id === id); return r ? { x: (r.x0 + r.x1 + 1) / 2 * TILE, y: (r.y0 + r.y1 + 1) / 2 * TILE } : null; };

/* ---------------- furniture ---------------- */
export type FurnKind = 'desk' | 'monitor' | 'rack' | 'router' | 'firewall' | 'videowall' | 'plant' | 'cabinet' | 'printer' | 'gridwall'
  | 'table' | 'sofa' | 'coffee' | 'shelf' | 'whiteboard' | 'console' | 'hrserver' | 'flag' | 'rug' | 'bench' | 'water'
  | 'glass' | 'counter' | 'fridge' | 'locker' | 'reception' | 'ac' | 'vending' | 'breaker'
  /* decorative, never solid */
  | 'bin' | 'lamp' | 'clock' | 'poster' | 'extinguisher' | 'boxes' | 'cables' | 'gate';
/** `screen`: a desk with a fabric privacy screen along its back edge (open-plan workstations). */
export interface Furniture { kind: FurnKind; x: number; y: number; w: number; h: number; solid: boolean; device?: string; label?: string; screen?: boolean }

const desk = (x: number, y: number, device?: string, screen = false): Furniture[] => [
  { kind: 'desk', x, y, w: 3, h: 1, solid: true, screen }, { kind: 'monitor', x: x + 1, y, w: 1, h: 1, solid: false, device }
];
/** Room interiors are authored in local coordinates and moved into place. */
const at = (dx: number, dy: number, list: Furniture[]) => list.map(f => ({ ...f, x: f.x + dx, y: f.y + dy }));
const F = (kind: FurnKind, x: number, y: number, w = 1, h = 1, solid = true, extra: Partial<Furniture> = {}): Furniture => ({ kind, x, y, w, h, solid, ...extra });

const SOC = at(1, 1, [
  F('videowall', 4, 1, 8, 1), F('whiteboard', 14, 1, 2, 1),
  ...desk(2, 4), ...desk(6, 4), ...desk(10, 4, 'soc-ws'),
  ...desk(2, 7), ...desk(6, 7), ...desk(10, 7), ...desk(14, 7),
  F('coffee', 17, 3), F('water', 17, 4), F('cabinet', 1, 9, 1, 2), F('printer', 16, 10), F('plant', 1, 1), F('plant', 17, 10),
  F('clock', 13, 0, 1, 1, false), F('extinguisher', 17, 8, 1, 1, false), F('bin', 5, 5, 1, 1, false), F('bin', 13, 8, 1, 1, false)
]);
const SERVER = at(18, 1, [
  F('rack', 27, 1, 2, 2, true, { device: 'fin-srv', label: 'FIN-SRV-01' }), F('rack', 29, 1, 2, 2, true, { device: 'file-srv', label: 'FILE-SRV-02' }),
  F('rack', 31, 1, 2, 2, true, { device: 'backup-srv', label: 'BKP-VAULT-01' }), F('ac', 34, 1, 1, 2),
  F('router', 36, 1, 2, 2, true, { device: 'router', label: 'Core router' }), F('firewall', 39, 1, 2, 2, true, { device: 'firewall', label: 'FW-01 / VPN' }),
  F('rack', 28, 5, 2, 2, true, { label: 'APP-01' }), F('rack', 30, 5, 2, 2, true, { label: 'APP-02' }), F('rack', 32, 5, 2, 2, true, { label: 'DB-01' }),
  F('rack', 28, 9, 2, 2, true, { label: 'STOR-01' }), F('rack', 30, 9, 2, 2, true, { label: 'STOR-02' }), F('rack', 32, 9, 2, 2, true, { label: 'MGMT-01' }),
  F('ac', 26, 9, 1, 2), F('ac', 42, 9, 1, 2), ...desk(38, 7, 'srv-ctrl'), F('cabinet', 41, 4, 1, 2),
  F('poster', 37, 0, 2, 1, false, { label: 'AUTHORISED STAFF ONLY' }), F('extinguisher', 42, 6, 1, 1, false), F('bin', 41, 8, 1, 1, false),
  F('boxes', 41, 1, 1, 1, false), F('cables', 27, 3, 6, 1, false), F('cables', 28, 7, 6, 1, false)
]);
const OFFICE = at(1, 13, [
  F('shelf', 2, 17, 3, 1), F('counter', 11, 17, 4, 1), F('coffee', 15, 17), F('fridge', 16, 17),
  ...desk(2, 19, 'emp-pc-01', true), ...desk(6, 19, 'emp-pc-02', true), ...desk(10, 19, 'emp-pc-03', true),
  ...desk(2, 22, undefined, true), ...desk(6, 22, undefined, true), ...desk(10, 22, undefined, true),
  F('table', 14, 20, 2, 2), F('rug', 1, 25, 5, 4, false),
  F('glass', 1, 24, 4, 1), F('glass', 6, 24, 1, 5), F('table', 2, 26, 3, 2),
  F('rug', 8, 24, 5, 5, false), F('table', 9, 25, 3, 1), F('sofa', 8, 27, 4, 1),
  F('water', 13, 27), F('locker', 14, 27, 2, 1), F('printer', 16, 27), F('cabinet', 17, 24, 1, 2, true, { label: 'Records cabinet' }),
  F('plant', 17, 17), F('plant', 12, 28),
  F('clock', 6, 16, 1, 1, false), F('poster', 2, 16, 2, 1, false, { label: 'THINK BEFORE YOU CLICK' }), F('extinguisher', 1, 23, 1, 1, false),
  F('bin', 5, 20, 1, 1, false), F('bin', 13, 23, 1, 1, false), F('bin', 15, 18, 1, 1, false), F('lamp', 12, 26, 1, 1, false)
]);
const GOV = at(18, 13, [
  F('gridwall', 27, 17, 7, 1, true, { device: 'grid-mon', label: 'Grid monitoring' }), F('console', 28, 19, 5, 1),
  ...desk(37, 20, 'gov-term'),
  F('rack', 40, 17, 2, 2, true, { device: 'gov-data', label: 'GOV-DATA-01' }), F('hrserver', 40, 25, 2, 2, true, { device: 'hr-app', label: 'HR-APP-01' }),
  F('table', 30, 24, 4, 2), F('locker', 27, 27, 2, 1, true, { label: 'PHONE LOCKERS' }),
  F('flag', 26, 24), F('plant', 42, 22), F('cabinet', 37, 27),
  F('clock', 36, 16, 1, 1, false), F('poster', 37, 16, 2, 1, false, { label: 'CLASSIFIED · NEED TO KNOW' }), F('poster', 27, 16, 3, 1, false, { label: 'NO PHONES BEYOND THIS POINT' }),
  F('extinguisher', 26, 19, 1, 1, false), F('lamp', 42, 20, 1, 1, false), F('boxes', 29, 27, 1, 1, false)
]);
const BOARDROOM: Furniture[] = [
  F('rug', 25, 3, 13, 4, false), F('table', 27, 4, 8, 2), F('whiteboard', 35, 2, 3, 1), F('videowall', 24, 2, 2, 1, true),
  F('plant', 24, 7), F('plant', 38, 7), F('water', 38, 2), F('cabinet', 24, 4, 1, 2),
  F('clock', 32, 1, 1, 1, false), F('poster', 27, 1, 3, 1, false, { label: 'BOARDROOM · BOOK VIA RECEPTION' })
];
const COMMS: Furniture[] = [
  F('rack', 2, 16, 2, 2, true, { label: 'COMMS-A' }), F('rack', 5, 16, 2, 2, true, { label: 'PBX-01' }),
  F('cables', 2, 18, 5, 1, false), F('ac', 2, 22, 1, 2), F('cabinet', 6, 23, 1, 2), F('boxes', 4, 23, 1, 1, false), F('extinguisher', 6, 21, 1, 1, false)
];
const CAFE: Furniture[] = [
  F('vending', 22, 14), F('vending', 23, 14), F('counter', 33, 14, 4, 1), F('coffee', 37, 14), F('fridge', 38, 14), F('water', 40, 14),
  F('table', 24, 16, 3, 2), F('table', 35, 16, 3, 2), F('table', 24, 21, 3, 2), F('table', 35, 21, 3, 2),
  F('rug', 28, 17, 7, 5, false), F('plant', 22, 25), F('plant', 40, 25), F('plant', 27, 14), F('sofa', 24, 25, 4, 1), F('sofa', 35, 25, 4, 1),
  F('poster', 23, 13, 3, 1, false, { label: 'CAFETERIA · OPEN 7–19' }), F('poster', 34, 13, 4, 1, false, { label: 'REPORT PHISHING · EXT 4400' }),
  F('clock', 28, 13, 1, 1, false), F('bin', 29, 14, 1, 1, false), F('bin', 33, 25, 1, 1, false), F('lamp', 40, 18, 1, 1, false), F('lamp', 22, 21, 1, 1, false)
];
const STORAGE: Furniture[] = [
  F('shelf', 13, 22, 2, 1), F('shelf', 17, 22, 3, 1), F('boxes', 13, 25, 1, 1, false), F('boxes', 14, 26, 1, 1, false), F('boxes', 18, 26, 1, 1, false),
  F('cabinet', 19, 24, 1, 2), F('locker', 13, 27, 2, 1), F('lamp', 16, 27, 1, 1, false)
];
const HR: Furniture[] = [
  ...desk(44, 24), F('cabinet', 49, 22, 1, 2), F('shelf', 47, 27, 3, 1), F('plant', 44, 27), F('plant', 49, 25), F('bin', 47, 25, 1, 1, false),
  F('poster', 44, 21, 2, 1, false, { label: 'SPEAK UP · CONFIDENTIAL' })
];
const POWER: Furniture[] = [
  F('breaker', 56, 15, 3, 1), F('rack', 59, 15, 2, 2, true, { label: 'UPS-01' }), F('ac', 61, 15, 1, 2),
  F('rack', 56, 23, 2, 2, true, { label: 'UPS-02' }), F('rack', 58, 23, 2, 2, true, { label: 'UPS-03' }), F('cables', 56, 18, 5, 1, false),
  F('boxes', 61, 25, 1, 1, false), F('extinguisher', 56, 19, 1, 1, false), F('poster', 57, 14, 3, 1, false, { label: 'DANGER · HIGH VOLTAGE' })
];
const LOBBY: Furniture[] = [
  F('reception', 34, 36, 3, 2), F('rug', 28, 32, 7, 4, false), F('gate', 29, 39, 4, 1, false),
  F('sofa', 25, 41, 4, 1), F('table', 26, 39, 2, 1), F('bench', 24, 35, 1, 2), F('water', 38, 39),
  F('plant', 24, 31), F('plant', 38, 31), F('plant', 24, 42), F('plant', 38, 42), F('flag', 37, 33),
  F('poster', 25, 30, 4, 1, false, { label: 'WELCOME TO NEXUS ENERGY' }), F('poster', 34, 30, 4, 1, false, { label: 'VISITORS SIGN IN AT RECEPTION' })
];
const HALLS: Furniture[] = [
  F('plant', 23, 11), F('plant', 39, 11), F('bench', 26, 9, 1, 2), F('water', 36, 9),
  F('plant', 8, 14), F('bench', 11, 23, 1, 2), F('water', 8, 27), F('extinguisher', 8, 22, 1, 1, false),
  F('plant', 54, 14), F('bench', 51, 24, 1, 2), F('vending', 54, 26), F('extinguisher', 54, 17, 1, 1, false),
  F('plant', 12, 18), F('plant', 50, 18), F('plant', 20, 33), F('plant', 42, 36)
];

export const FURNITURE: Furniture[] = [...SOC, ...SERVER, ...OFFICE, ...GOV, ...BOARDROOM, ...COMMS, ...CAFE, ...STORAGE, ...HR, ...POWER, ...LOBBY, ...HALLS];

/* ---------------- NPCs ---------------- */
export interface NpcSpot { id: NpcId; x: number; y: number; dir: 'up' | 'down' | 'left' | 'right'; room: RoomId }
export const NPC_SPOTS: NpcSpot[] = [
  { id: 'alex', x: 16.5, y: 6.2, dir: 'down', room: 'soc' },       // shift lead, beside the whiteboard
  { id: 'david', x: 53.3, y: 6.6, dir: 'left', room: 'server' },    // at the end of the rack row
  { id: 'sarah', x: 2.5, y: 32.6, dir: 'right', room: 'office' },   // each employee stands beside their own desk
  { id: 'ryan', x: 6.5, y: 32.6, dir: 'right', room: 'office' },
  { id: 'marcus', x: 10.5, y: 32.6, dir: 'right', room: 'office' },
  { id: 'james', x: 51.5, y: 35.5, dir: 'left', room: 'gov' }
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
  { id: 'racks', label: 'Inspect the server racks', x: 48, y: 4.4 },
  { id: 'router', label: 'Inspect the core router & firewall', x: 56.5, y: 4.4 },
  { id: 'grid', label: 'Inspect the grid monitoring wall', x: 48.5, y: 33.6 },
  { id: 'govrack', label: 'Inspect GOV-DATA-01 / HR-APP-01', x: 57.5, y: 32.4 },
  { id: 'cabinet', label: 'Open the records cabinet', x: 17.4, y: 38 },
  { id: 'videowall', label: 'Look at the SOC video wall', x: 9, y: 3.6 }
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
export const SOLID_RECTS = FURNITURE.filter(f => f.solid).map(f => f.kind === 'glass'
  ? (f.w >= f.h ? { x: f.x * TILE, y: (f.y + 0.5) * TILE - 4, w: f.w * TILE, h: 8 } : { x: (f.x + 0.5) * TILE - 4, y: f.y * TILE, w: 8, h: f.h * TILE })
  : { x: f.x * TILE + 3, y: f.y * TILE + 6, w: f.w * TILE - 6, h: f.h * TILE - 8 });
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
