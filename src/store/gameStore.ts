import { useSyncExternalStore } from 'react';
import type { DialogueNode, GameEvent, NpcId } from '../missions/types';
import { audio, SFX_CAPTION } from '../services/audio';
import { createInitialState } from '../services/missionEngine';
import { clearSave, loadSettings, saveGame, saveSettings } from '../services/saveManager';
import type { GameState, MissionId, Settings, Tone } from '../types';

export type Overlay =
  | { kind: 'pc'; profile: string }
  | { kind: 'phone' }
  | { kind: 'panel'; id: string }
  | { kind: 'evidence' }
  | { kind: 'map' }
  | { kind: 'pause' }
  | { kind: 'settings' }
  | { kind: 'feedback'; mission: MissionId }
  | { kind: 'final' }
  | { kind: 'help' };

export interface Toast { id: number; tone: Tone; title: string; text: string; t: number }
export interface Fx { id: number; name: string; target: string; t: number }
export interface DialogueState { npc: NpcId; node: DialogueNode; idx: number }

export interface UiState {
  screen: 'title' | 'intro' | 'game';
  overlay: Overlay | null;
  dialogue: DialogueState | null;
  toasts: Toast[];
  caption: { text: string; t: number } | null;
  fx: Fx[];
  banner: { title: string; text: string; t: number } | null;
  fsVersion: Record<string, number>;
  phoneOpenApp: { app: string; chatId?: string; n: number } | null;
  callRequest: { kind: 'accept' | 'decline'; n: number } | null;
  focus: { label: string; kind: string } | null;
  room: string;
}

export interface Store { game: GameState; ui: UiState }

const initialUi = (): UiState => ({ screen: 'title', overlay: null, dialogue: null, toasts: [], caption: null, fx: [], banner: null, fsVersion: {}, phoneOpenApp: null, callRequest: null, focus: null, room: 'corridor' });

let state: Store = { game: createInitialState(loadSettings()), ui: initialUi() };
const listeners = new Set<() => void>();
let seq = 1;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function emit() { listeners.forEach(l => l()); }
export const getState = () => state;
export function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export function useStore<T>(sel: (s: Store) => T): T { return useSyncExternalStore(subscribe, () => sel(state), () => sel(state)); }

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; saveGame(state.game); }, 800);
}
export function saveNow() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } saveGame(state.game); }

/** Run a mission-engine mutation on a draft copy, commit it, then react to the events it produced. */
export function act<R>(fn: (draft: GameState, events: GameEvent[]) => R): R {
  const draft = structuredClone(state.game);
  const events: GameEvent[] = [];
  const r = fn(draft, events);
  state = { ...state, game: draft };
  handleEvents(events);
  emit();
  scheduleSave();
  return r;
}

export function setUi(patch: Partial<UiState> | ((u: UiState) => Partial<UiState>)) {
  const p = typeof patch === 'function' ? patch(state.ui) : patch;
  state = { ...state, ui: { ...state.ui, ...p } };
  emit();
}
/** Replace the whole game (new game, continue, restart). */
export function setGame(g: GameState) { state = { ...state, game: g }; emit(); scheduleSave(); }

export function toast(tone: Tone, title: string, text = '') {
  const t: Toast = { id: seq++, tone, title, text, t: Date.now() };
  setUi(u => ({ toasts: [...u.toasts.slice(-3), t] }));
  setTimeout(() => setUi(u => ({ toasts: u.toasts.filter(x => x.id !== t.id) })), 5200);
}
export function caption(text: string) {
  const c = { text, t: Date.now() };
  setUi({ caption: c });
  setTimeout(() => { if (state.ui.caption === c) setUi({ caption: null }); }, 2600);
}
export function playSfx(name: string) {
  audio.play(name);
  const cap = SFX_CAPTION[name as keyof typeof SFX_CAPTION];
  if (cap) caption(cap);
}

function handleEvents(events: GameEvent[]) {
  for (const e of events) {
    switch (e.type) {
      case 'sfx': if (e.name) playSfx(e.name); break;
      case 'toast': toast(e.tone || 'info', e.title || '', e.text || ''); break;
      case 'evidence': toast('good', 'Evidence collected', e.title || ''); break;
      case 'fx': {
        const fx: Fx = { id: seq++, name: e.name || 'pulse', target: e.target || '', t: performance.now() };
        state = { ...state, ui: { ...state.ui, fx: [...state.ui.fx.slice(-6), fx] } };
        break;
      }
      case 'missionStart': {
        const b = { title: e.title || '', text: e.text || '', t: Date.now() };
        state = { ...state, ui: { ...state.ui, banner: b } };
        setTimeout(() => { if (state.ui.banner === b) setUi({ banner: null }); }, 6500);
        break;
      }
      case 'missionReported': toast('good', 'Incident report submitted', 'Find Alex in the Security Operations Room for your review.'); break;
      case 'final': toast('good', 'All incidents closed', 'Talk to Alex to see your final performance report.'); break;
      case 'fs': {
        const k = e.target || '';
        state = { ...state, ui: { ...state.ui, fsVersion: { ...state.ui.fsVersion, [k]: (state.ui.fsVersion[k] || 0) + 1 } } };
        break;
      }
      default: break;
    }
  }
}

export function updateSettings(patch: Partial<Settings>) {
  act(g => { g.settings = { ...g.settings, ...patch }; });
  const s = state.game.settings;
  saveSettings(s);
  audio.setVolumes(s.music, s.sfx, s.muted);
  document.documentElement.classList.toggle('reduced-motion', s.reducedMotion);
}

export function resetAll() {
  clearSave();
  state = { game: createInitialState(state.game.settings), ui: initialUi() };
  emit();
}
