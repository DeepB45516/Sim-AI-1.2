import { useEffect, useRef } from 'react';
import { PEOPLE } from '../missions/common';
import type { NpcId } from '../missions/types';
import { cameraScale, clampCamera, input, nearestInteract, stepPlayer, type Dir } from '../game/engine';
import { findPath, resolveTarget, stepInfo, type Guide } from '../game/guide';
import { interactables, roomAt, type Interact } from '../game/map';
import { buildStaticLayer, drawFrame } from '../game/render';
import { audio } from '../services/audio';
import { roomAlerts } from '../services/missionEngine';
import { getState, setUi } from '../store/gameStore';
import type { GameState, RoomId } from '../types';

/** Live world state shared with the HUD/App without re-rendering React every frame. */
export const world = {
  player: { x: 0, y: 0, dir: 'up' as Dir },
  focus: null as Interact | null,
  room: 'corridor' as RoomId,
  loaded: false,
  /** where the current objective is, and the route there (also read by the mini-map and HUD) */
  guide: null as Guide | null,
  path: [] as { x: number; y: number }[],
  /** 0 = normal, 1 = hint shown, 2 = player seems stuck: stronger guidance */
  hintLevel: 0
};

const NPC_LABEL = (id: NpcId) => `Talk to ${PEOPLE[id].name.split(' ')[0]} (${PEOPLE[id].role})`;
const INTERACTS = interactables(NPC_LABEL);

/** Which NPC currently has something important to say (shown as a “!” marker). */
export function questNpc(g: GameState): NpcId | null {
  const m = g.currentMission; if (!m) return g.started && g.introDone ? null : null;
  const rt = g.missions[m];
  if (rt.status === 'reported') return 'alex';
  if (rt.status !== 'active') return null;
  if (m === 'm1' && !rt.talked.david) return 'david';
  if (m === 'm2' && !rt.talked.sarah) return 'sarah';
  if (m === 'm3' && !rt.talked.james && !rt.flags.briefed) return null;
  if (m === 'm3' && !rt.talked.james) return 'james';
  return null;
}

export default function GameCanvas({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const cv = ref.current!; const c = cv.getContext('2d')!;
    const stat = buildStaticLayer();
    const g0 = getState().game;
    world.player = { x: g0.player.x, y: g0.player.y, dir: g0.player.dir }; world.loaded = true;
    let cam = { x: world.player.x, y: world.player.y, scale: 1 };
    let raf = 0, last = performance.now(), walk = 0, stepT = 0;
    let lastFocusKey = '', lastPath = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    };
    resize(); window.addEventListener('resize', resize);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const st = getState();
      const g = st.game, reduced = g.settings.reducedMotion;
      let moving = false;
      if (!pausedRef.current) {
        const r = stepPlayer(world.player, dt);
        moving = r.moving && (r.x !== world.player.x || r.y !== world.player.y);
        world.player = { x: r.x, y: r.y, dir: r.dir };
        if (moving) { walk += dt * 11; stepT += dt; if (stepT > 0.32) { stepT = 0; audio.play('step'); } }
      }
      const room = roomAt(world.player.x, world.player.y);
      if (room !== world.room) { world.room = room; setUi({ room }); }
      const focus = pausedRef.current ? null : nearestInteract(world.player.x, world.player.y, world.player.dir, INTERACTS);
      world.focus = focus;
      const key = focus ? focus.kind + focus.id : '';
      if (key !== lastFocusKey) { lastFocusKey = key; setUi({ focus: focus ? { label: focus.label, kind: focus.kind } : null }); }
      // guided flow: route to the current objective (recomputed a few times a second)
      if (now - lastPath > 280) {
        lastPath = now;
        const info = g.settings.guide ? stepInfo(g) : null;
        const tg = info ? resolveTarget(info.target, world.player.x, world.player.y) : null;
        world.guide = tg;
        world.path = tg && tg.kind === 'place' ? findPath(world.player.x, world.player.y, tg.x, tg.y) : [];
      }
      const gd = world.guide && world.guide.kind === 'place' ? world.guide : null;
      // camera
      const vw = cv.width, vh = cv.height;
      const dpr = cv.width / Math.max(1, cv.clientWidth);
      const scale = cameraScale(cv.clientWidth, cv.clientHeight) * dpr;
      const target = clampCamera(world.player.x, world.player.y, scale, vw, vh);
      const k = reduced ? 1 : 1 - Math.pow(0.0015, dt);
      cam = { x: cam.x + (target.x - cam.x) * k, y: cam.y + (target.y - cam.y) * k, scale };
      const incident = !!g.currentMission && g.missions[g.currentMission].status === 'active';
      drawFrame(c, stat, {
        t: now, reduced, cam, vw, vh,
        player: { ...world.player, walk: moving ? walk : null },
        devices: g.devices, roomAlerts: roomAlerts(g),
        focus: focus ? { x: focus.x, y: focus.y, kind: focus.kind, id: focus.id } : null,
        questNpc: questNpc(g), fx: st.ui.fx, incident, dpr,
        guide: gd && !st.ui.dialogue ? { path: world.path, tx: gd.x, ty: gd.y, label: gd.label, strong: world.hintLevel >= 2 } : null
      });
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); input.reset(); };
  }, []);

  return <canvas ref={ref} className="game-canvas" aria-label="Nexus Energy & Infrastructure office. Use WASD or arrow keys to move and E to interact." role="img" />;
}
