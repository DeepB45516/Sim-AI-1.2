/* Movement, camera and interaction helpers (pure where possible, so they can be unit-tested). */
import type { Interact } from './map';
import { moveWithCollision, npcPos, TILE, WORLD_H, WORLD_W } from './map';

export const PLAYER_RADIUS = 10;
export const SPEED = 165; // px per second
export const INTERACT_RANGE = 54;

export const input = {
  keys: new Set<string>(),
  joy: { x: 0, y: 0 },
  reset() { this.keys.clear(); this.joy = { x: 0, y: 0 }; }
};

export function moveVector() {
  const k = input.keys;
  let x = (k.has('ArrowRight') || k.has('KeyD') ? 1 : 0) - (k.has('ArrowLeft') || k.has('KeyA') ? 1 : 0);
  let y = (k.has('ArrowDown') || k.has('KeyS') ? 1 : 0) - (k.has('ArrowUp') || k.has('KeyW') ? 1 : 0);
  if (Math.abs(input.joy.x) > 0.15 || Math.abs(input.joy.y) > 0.15) { x = input.joy.x; y = input.joy.y; }
  const len = Math.hypot(x, y);
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

export type Dir = 'up' | 'down' | 'left' | 'right';
export function dirFrom(v: { x: number; y: number }, prev: Dir): Dir {
  if (!v.x && !v.y) return prev;
  return Math.abs(v.x) > Math.abs(v.y) ? (v.x > 0 ? 'right' : 'left') : (v.y > 0 ? 'down' : 'up');
}

export function stepPlayer(p: { x: number; y: number; dir: Dir }, dt: number) {
  const v = moveVector();
  const moving = !!(v.x || v.y);
  const d = Math.min(dt, 0.05) * SPEED;
  const n = moving ? moveWithCollision(p.x, p.y, v.x * d, v.y * d, PLAYER_RADIUS, npcPos()) : { x: p.x, y: p.y };
  return { x: n.x, y: n.y, dir: dirFrom(v, p.dir), moving };
}

/** Nearest interactable within range, preferring the one the player faces. */
export function nearestInteract(px: number, py: number, dir: Dir, list: Interact[]): Interact | null {
  let best: Interact | null = null, bestScore = Infinity;
  for (const it of list) {
    const dx = it.x - px, dy = it.y - (py - 8);
    const dist = Math.hypot(dx, dy);
    if (dist > INTERACT_RANGE) continue;
    const facing = (dir === 'up' && dy < 0) || (dir === 'down' && dy > 0) || (dir === 'left' && dx < 0) || (dir === 'right' && dx > 0);
    const score = dist - (facing ? 14 : 0);
    if (score < bestScore) { bestScore = score; best = it; }
  }
  return best;
}

export function cameraScale(vw: number, vh: number) {
  return Math.max(0.9, Math.min(3, Math.min(vw / (22 * TILE), vh / (13 * TILE))));
}
export function clampCamera(x: number, y: number, scale: number, vw: number, vh: number) {
  const hw = vw / 2 / scale, hh = vh / 2 / scale;
  const cx = WORLD_W <= hw * 2 ? WORLD_W / 2 : Math.max(hw, Math.min(WORLD_W - hw, x));
  const cy = WORLD_H <= hh * 2 ? WORLD_H / 2 : Math.max(hh, Math.min(WORLD_H - hh, y));
  return { x: cx, y: cy };
}
