import type { GameState, MissionId, Settings } from '../types';
import { MISSION_IDS } from '../types';
import { blocked, npcPos } from '../game/map';
import { PLAYER_RADIUS } from '../game/engine';
import { DEFAULT_SETTINGS, PLAYER_START, SAVE_VERSION, createInitialState } from './missionEngine';

const KEY = 'cybodude.cybercrisis.save';
const SETTINGS_KEY = 'cybodude.cybercrisis.settings';

function storage(): Storage | null {
  try { const s = globalThis.localStorage; s.setItem('__cy', '1'); s.removeItem('__cy'); return s; } catch { return null; }
}

/** Validates the overall shape of a save so a corrupted or tampered file cannot crash the game. */
export function isValidSave(x: unknown): x is GameState {
  if (!x || typeof x !== 'object') return false;
  const s = x as GameState;
  if (s.version !== SAVE_VERSION || typeof s.clock !== 'number' || !s.missions || !s.player || !s.devices || !s.phone || !s.settings) return false;
  if (!MISSION_IDS.every(m => s.missions[m] && typeof s.missions[m].status === 'string' && s.missions[m].flags && s.missions[m].evidence)) return false;
  if (typeof s.player.x !== 'number' || typeof s.player.y !== 'number') return false;
  return true;
}

/** Older save versions are migrated when possible; otherwise they are discarded safely. */
export function migrate(raw: unknown): GameState | null {
  if (!isValidSave(raw)) return null;
  // settings added in later builds get their defaults
  raw.settings = { ...DEFAULT_SETTINGS, ...raw.settings };
  // the floor plan can change between builds: never resume inside a wall or a piece of furniture
  if (blocked(raw.player.x, raw.player.y, PLAYER_RADIUS, npcPos())) raw.player = { ...raw.player, x: PLAYER_START.x, y: PLAYER_START.y };
  return raw;
}

export function loadGame(): GameState | null {
  const st = storage(); if (!st) return null;
  try { const raw = st.getItem(KEY); return raw ? migrate(JSON.parse(raw)) : null; } catch { return null; }
}
export function saveGame(s: GameState) {
  const st = storage(); if (!st || !s.started) return;
  try { st.setItem(KEY, JSON.stringify(s)); } catch { /* quota: ignore */ }
}
export function hasSave() { const g = loadGame(); return !!g && g.started; }
export function clearSave() { try { storage()?.removeItem(KEY); } catch { /* ignore */ } }

export function loadSettings(): Settings {
  try { const raw = storage()?.getItem(SETTINGS_KEY); return { ...DEFAULT_SETTINGS, ...(raw ? JSON.parse(raw) : {}) }; } catch { return { ...DEFAULT_SETTINGS }; }
}
export function saveSettings(s: Settings) { try { storage()?.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ } }

/** Restart one mission: rebuilds the world as it was when that mission began. */
export function restartMission(s: GameState, id: MissionId): GameState {
  const fresh = createInitialState(s.settings);
  fresh.started = true; fresh.introDone = true;
  for (const m of MISSION_IDS) {
    if (MISSION_IDS.indexOf(m) < MISSION_IDS.indexOf(id)) { fresh.missions[m] = structuredClone(s.missions[m]); }
  }
  fresh.missions[id].status = 'available';
  fresh.player = { ...s.player };
  fresh.phone.userNotes = structuredClone(s.phone.userNotes);
  fresh.timeline = [{ id: `start-${id}`, at: 1500 }];
  // keep earlier missions' end-state for their devices
  return fresh;
}
