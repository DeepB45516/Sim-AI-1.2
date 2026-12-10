import { describe, expect, it } from 'vitest';
import { INTERACT_RANGE, PLAYER_RADIUS, nearestInteract } from '../src/game/engine';
import { findPath, resolveTarget, stepInfo } from '../src/game/guide';
import { COLS, ROWS, TILE, blocked, interactables, moveWithCollision, npcPos, roomAt } from '../src/game/map';
import { MISSIONS } from '../src/missions/index';
import type { GameEvent } from '../src/missions/types';
import { PLAYER_START, createInitialState, startMission, submitReport } from '../src/services/missionEngine';
import { isValidSave, migrate, restartMission } from '../src/services/saveManager';

/** Flood-fill reachable positions on a half-tile lattice from the entrance. */
function reachable() {
  const step = TILE / 2, npcs = npcPos();
  const key = (x: number, y: number) => `${x},${y}`;
  const start = { x: Math.round(PLAYER_START.x / step), y: Math.round(PLAYER_START.y / step) };
  const seen = new Set([key(start.x, start.y)]), queue = [start], pts: { x: number; y: number }[] = [];
  while (queue.length) {
    const c = queue.pop()!;
    pts.push({ x: c.x * step, y: c.y * step });
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (n.x < 0 || n.y < 0 || n.x > COLS * 2 || n.y > ROWS * 2 || seen.has(key(n.x, n.y))) continue;
      if (blocked(n.x * step, n.y * step, PLAYER_RADIUS, npcs)) continue;
      seen.add(key(n.x, n.y)); queue.push(n);
    }
  }
  return pts;
}

describe('office map', () => {
  const pts = reachable();
  it('the player starts at the entrance in a free spot', () => {
    expect(blocked(PLAYER_START.x, PLAYER_START.y, PLAYER_RADIUS, npcPos())).toBe(false);
  });
  it('every room can be walked into', () => {
    const rooms = new Set(pts.map(p => roomAt(p.x, p.y)));
    for (const r of ['soc', 'server', 'office', 'gov', 'corridor', 'meeting', 'comms', 'cafe', 'storage', 'hr', 'power', 'lobby']) expect(rooms.has(r as never), r).toBe(true);
  });
  it('every NPC, computer and panel can be reached and selected', () => {
    for (const it of interactables(id => id)) {
      const ok = pts.some(p => Math.hypot(it.x - p.x, it.y - (p.y - 8)) <= INTERACT_RANGE - 4
        && (['up', 'down', 'left', 'right'] as const).some(d => nearestInteract(p.x, p.y, d, interactables(id => id))?.id === it.id));
      expect(ok, `${it.kind}:${it.id}`).toBe(true);
    }
  });
  it('walls stop movement and sliding keeps the free axis', () => {
    const r = moveWithCollision(PLAYER_START.x, PLAYER_START.y, 0, 2000, PLAYER_RADIUS);
    expect(r.y).toBe(PLAYER_START.y); // the outer wall is below the entrance spawn
    const s = moveWithCollision(PLAYER_START.x, PLAYER_START.y, 4, 2000, PLAYER_RADIUS);
    expect(s.x).toBe(PLAYER_START.x + 4);
  });
});

describe('saves and restarts', () => {
  const ev: GameEvent[] = [];
  it('restarting a mission keeps earlier results and resets later ones', () => {
    const s = createInitialState(); s.started = true; s.introDone = true;
    startMission(s, 'm1', ev);
    submitReport(s, { missionId: 'm1', ...MISSIONS.m1.answers, evidence: [], measures: [] }, ev);
    startMission(s, 'm2', ev);
    const r = restartMission(s, 'm2');
    expect(r.missions.m1.status).toBe('reported');
    expect(r.missions.m1.score?.total).toBe(s.missions.m1.score?.total);
    expect(r.missions.m2.status).toBe('available');
    expect(r.missions.m2.evidence).toEqual({});
    expect(r.timeline).toEqual([{ id: 'start-m2', at: 1500 }]);
    expect(isValidSave(r)).toBe(true);
  });
  it('round-trips through JSON and rejects corrupted saves', () => {
    const s = createInitialState(); s.started = true;
    expect(migrate(JSON.parse(JSON.stringify(s)))).not.toBeNull();
    expect(migrate({ ...JSON.parse(JSON.stringify(s)), missions: null })).toBeNull();
    expect(migrate('garbage')).toBeNull();
  });
});

describe('guided flow', () => {
  it('every mission step points at something real that can be walked to from the entrance', () => {
    for (const m of Object.values(MISSIONS)) {
      expect(m.steps.length, m.id).toBeGreaterThan(3);
      for (const st of m.steps) {
        const t = st.target;
        expect(typeof t === 'function' || t !== null, `${m.id}:${st.id}`).toBe(true);
        if (typeof t === 'function' || t === null) continue;
        for (const id of Array.isArray(t) ? t : [t]) {
          const g = resolveTarget(id, PLAYER_START.x, PLAYER_START.y);
          expect(g, `${m.id}:${st.id} → ${id}`).not.toBeNull();
          if (!g || g.kind !== 'place') continue;
          const p = findPath(PLAYER_START.x, PLAYER_START.y, g.x, g.y);
          // the whole route is clear of walls and furniture, up to the last few pixels at the target itself
          expect(p.length, `${id} has a route`).toBeGreaterThan(2);
          for (let i = 1; i < p.length; i++) {
            const a = p[i - 1], b = p[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6);
            for (let k = 0; k <= n; k++) {
              const x = a.x + (b.x - a.x) * k / n, y = a.y + (b.y - a.y) * k / n;
              if (Math.hypot(x - g.x, y - g.y) < 20) continue;
              expect(blocked(x, y, 6), `${id} leg ${i}`).toBe(false);
            }
          }
        }
      }
    }
  });
  it('moves through welcome → mission steps → review in order', () => {
    const ev: GameEvent[] = [];
    const s = createInitialState(); s.started = true; s.introDone = true;
    expect(stepInfo(s)?.target).toBe('npc:alex');
    startMission(s, 'm1', ev);
    expect(stepInfo(s)?.key).toBe('m1:david');
    expect(stepInfo(s)?.index).toBe(1);
    s.missions.m1.talked.david = 1;
    expect(stepInfo(s)?.key).toBe('m1:ctrl');
    expect(stepInfo(s)?.target).toBe('pc:srv-ctrl');
    submitReport(s, { missionId: 'm1', ...MISSIONS.m1.answers, evidence: [], measures: [] }, ev);
    expect(stepInfo(s)?.target).toBe('npc:alex');
  });
});
