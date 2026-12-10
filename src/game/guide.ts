/* The guided flow: which step the player is on, where it happens, and a walkable route there.
 * Everything here is derived from the authoritative game state; nothing is stored. */
import { currentStep, stepHint } from '../missions/common';
import { MISSIONS } from '../missions/index';
import type { GuideTarget, MissionStep } from '../missions/types';
import type { GameState } from '../types';
import { COLS, GRID, ROOM_NAME, ROWS, TILE, blocked, interactables, roomAt, type Interact } from './map';

const POINTS = interactables(() => '');
const PC_NAME: Record<string, string> = {
  'soc-ws': 'your SOC workstation', 'srv-ctrl': 'the server control computer', 'emp-pc-01': 'Sarah’s computer',
  'emp-pc-02': 'Ryan’s computer', 'emp-pc-03': 'Marcus’s computer', 'gov-term': 'the government security terminal'
};
const NPC_NAME: Record<string, string> = { alex: 'Alex', david: 'David', sarah: 'Sarah', ryan: 'Ryan', marcus: 'Marcus', james: 'James' };

export interface StepInfo {
  key: string;            // changes whenever the player moves on to a new step
  objective: string;
  hint: string;
  how: string;
  index: number; total: number;
  target: GuideTarget;
}

const ALEX_STEP = (objective: string, hint: string): StepInfo => ({ key: `alex:${objective}`, objective, hint, how: 'Walk up to Alex and press E (or tap Interact).', index: 0, total: 0, target: 'npc:alex' });

/** The current step of the one continuous flow: welcome → mission steps → review → next mission → final report. */
export function stepInfo(g: GameState): StepInfo | null {
  if (!g.started || !g.introDone) return null;
  if (g.finished) return ALEX_STEP('All incidents closed. Talk to Alex for your performance report.', 'Alex is in the Security Operations Room (top left).');
  const id = g.currentMission, rt = id ? g.missions[id] : null;
  if (!id || !rt) return ALEX_STEP('Meet Alex, your manager, in the Security Operations Room.', 'Follow the yellow path from the lobby to the Security Operations Room (top left).');
  if (rt.status === 'reported') return ALEX_STEP('Report submitted. Talk to Alex for your review.', 'Alex reviews every report with you. The next incident follows shortly after.');
  if (rt.status !== 'active') return ALEX_STEP('Stand by — check in with Alex while the next alert comes in.', 'Alex is in the Security Operations Room.');
  const def = MISSIONS[id];
  const steps: MissionStep[] = def.steps;
  const st = currentStep(steps, g, rt);
  const target = typeof st.target === 'function' ? st.target(g, rt) : st.target;
  return {
    key: `${id}:${st.id}`, objective: st.objective, hint: stepHint(st, g, rt), how: st.how ?? '',
    index: steps.indexOf(st) + 1, total: steps.length, target
  };
}

export interface GuidePoint { kind: 'place'; id: string; x: number; y: number; label: string; room: string }
export type Guide = GuidePoint | { kind: 'phone'; label: string };

/** Resolves a step target to a place on the map (the nearest one when several are allowed). */
export function resolveTarget(t: GuideTarget, px: number, py: number): Guide | null {
  if (!t) return null;
  const ids = Array.isArray(t) ? t : [t];
  if (ids.includes('phone')) return { kind: 'phone', label: 'Open your phone' };
  let best: Interact | null = null, bd = Infinity;
  for (const id of ids) {
    const [kind, key] = id.split(':');
    const p = POINTS.find(i => i.kind === kind && i.id === key); if (!p) continue;
    const d = Math.hypot(p.x - px, p.y - py); if (d < bd) { bd = d; best = p; }
  }
  if (!best) return null;
  const label = best.kind === 'npc' ? `Talk to ${NPC_NAME[best.id] ?? best.id}` : best.kind === 'pc' ? `Use ${PC_NAME[best.id] ?? 'the computer'}` : best.label;
  return { kind: 'place', id: `${best.kind}:${best.id}`, x: best.x, y: best.y, label, room: ROOM_NAME[roomAt(best.x, best.y)] };
}

/* ---------------- path finding on the tile grid ---------------- */
let WALK: boolean[][] | null = null;
function walkable() {
  if (WALK) return WALK;
  WALK = Array.from({ length: ROWS }, (_, y) => Array.from({ length: COLS }, (_, x) => GRID[y][x] !== 'wall' && !blocked((x + 0.5) * TILE, (y + 0.5) * TILE, 8)));
  return WALK;
}
const sight = (ax: number, ay: number, bx: number, by: number) => {
  const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 8);
  for (let i = 1; i < n; i++) if (blocked(ax + (bx - ax) * i / n, ay + (by - ay) * i / n, 9)) return false;
  return true;
};

/** Breadth-first route from the player to the target, smoothed so it runs straight wherever the way is clear. */
export function findPath(px: number, py: number, tx: number, ty: number): { x: number; y: number }[] {
  const W = walkable();
  const sx = Math.floor(px / TILE), sy = Math.floor(py / TILE);
  const goal = (x: number, y: number) => Math.hypot((x + 0.5) * TILE - tx, (y + 0.5) * TILE - ty) <= TILE * 1.3;
  const prev = new Int32Array(COLS * ROWS).fill(-1), start = sy * COLS + sx;
  const q = [start]; prev[start] = start; let end = -1;
  for (let h = 0; h < q.length; h++) {
    const cur = q[h], cx = cur % COLS, cy = (cur - cx) / COLS;
    if (goal(cx, cy)) { end = cur; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const ni = ny * COLS + nx;
      if (prev[ni] !== -1 || !W[ny][nx]) continue;
      prev[ni] = cur; q.push(ni);
    }
  }
  if (end < 0) return [{ x: px, y: py }, { x: tx, y: ty }];
  const tiles: { x: number; y: number }[] = [];
  for (let i = end; i !== start; i = prev[i]) tiles.push({ x: (i % COLS + 0.5) * TILE, y: (Math.floor(i / COLS) + 0.5) * TILE });
  tiles.reverse();
  const raw = [{ x: px, y: py }, ...tiles, { x: tx, y: ty }];
  // string-pulling: keep only the corners the route really needs (walks forward, so the cost stays linear)
  const out = [raw[0]];
  let i = 0;
  while (i < raw.length - 1) {
    let j = i + 1;
    while (j + 1 < raw.length && sight(raw[i].x, raw[i].y, raw[j + 1].x, raw[j + 1].y)) j++;
    out.push(raw[j]); i = j;
  }
  return out;
}

export const pathLength = (p: { x: number; y: number }[]) => p.reduce((a, q, i) => i ? a + Math.hypot(q.x - p[i - 1].x, q.y - p[i - 1].y) : 0, 0);
