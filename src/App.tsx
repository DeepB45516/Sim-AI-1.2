import { useCallback, useEffect, useRef, useState } from 'react';
import DevicePanel from './components/DevicePanel';
import { PcOverlay, PhoneHost } from './components/DeviceOverlay';
import DialogueBox, { preloadPortraits } from './components/DialogueBox';
import EvidenceInventory from './components/EvidenceInventory';
import GameCanvas, { world } from './components/GameCanvas';
import HUD, { openPhone } from './components/HUD';
import HintCoach, { requestHint } from './components/HintCoach';
import Intro from './components/Intro';
import Joystick from './components/Joystick';
import { HelpPanel, MapOverlay, PauseMenu, SettingsPanel, TitleScreen } from './components/Menus';
import { MissionFeedback, PerformanceReport } from './components/Reports';
import { input } from './game/engine';
import { idleDialogue, MISSIONS } from './missions/index';
import type { DialogueChoice, DialogueNode, NpcId } from './missions/types';
import { audio } from './services/audio';
import { useTouchControls } from './services/device';
import { choose, createInitialState, talk, tick } from './services/missionEngine';
import { hasSave, loadGame, restartMission } from './services/saveManager';
import { act, getState, playSfx, resetAll, saveNow, setGame, setUi, updateSettings, useStore } from './store/gameStore';
import type { GameState, MissionId } from './types';

preloadPortraits();

const WELCOME: DialogueNode = {
  lines: [
    { who: 'alex', text: 'Welcome to Nexus Infrastructure. You are our new cybersecurity officer. Your responsibility is to investigate suspicious activities and protect our organization. Remember, not every warning is an attack, and not every suspicious employee is guilty. Examine the evidence before making decisions.' },
    { who: 'alex', text: 'Quick orientation: move with WASD or the arrow keys. Press E to talk to people, use computers and inspect equipment.' },
    { who: 'alex', text: 'When you find something important — a file, a log entry, a message — press “Collect evidence”. Your evidence inventory (Tab) feeds your incident reports. Your phone (P) keeps you in touch with the team.' },
    { who: 'alex', text: 'Take a moment to look around. Your workstation is the desk on the right. I have a feeling it won’t stay quiet for long.' }
  ]
};
const CLOCK_MS = 250;
const PAUSING = new Set(['pause', 'settings', 'help', 'feedback', 'final', 'map']);

export default function App() {
  const ui = useStore(s => s.ui);
  const settings = useStore(s => s.game.settings);
  const [epoch, setEpoch] = useState(0);
  const [canContinue, setCanContinue] = useState(() => hasSave());
  const welcomeRef = useRef(false);
  const touch = useTouchControls(settings);
  const overlay = ui.overlay;
  const paused = ui.screen !== 'game' || !!ui.dialogue || (!!overlay && PAUSING.has(overlay.kind));

  /* ---------- settings side effects ---------- */
  useEffect(() => {
    audio.setVolumes(settings.music, settings.sfx, settings.muted);
    document.documentElement.classList.toggle('reduced-motion', settings.reducedMotion);
  }, [settings]);

  /* ---------- game clock ---------- */
  useEffect(() => {
    if (ui.screen !== 'game') return;
    let ringT = 0;
    const id = setInterval(() => {
      const st = getState();
      const p = PAUSING.has(st.ui.overlay?.kind ?? '') || !!st.ui.dialogue;
      act((s, ev) => {
        if (world.loaded) s.player = { x: world.player.x, y: world.player.y, dir: world.player.dir };
        if (!p) tick(s, CLOCK_MS, ev);
      });
      const g = getState().game;
      audio.setTension(g.currentMission && g.missions[g.currentMission].status === 'active' ? 1 : 0);
      if (g.phone.ringing && !p) { ringT -= CLOCK_MS; if (ringT <= 0) { playSfx('ring'); ringT = 3000; } } else ringT = 0;
    }, CLOCK_MS);
    const save = () => saveNow();
    window.addEventListener('beforeunload', save);
    document.addEventListener('visibilitychange', save);
    return () => { clearInterval(id); window.removeEventListener('beforeunload', save); document.removeEventListener('visibilitychange', save); };
  }, [ui.screen]);

  /* ---------- dialogue ---------- */
  const rootNode = (g: GameState, npc: NpcId): DialogueNode => {
    const m = g.currentMission, rt = m ? g.missions[m] : null;
    const n = m && rt && (rt.status === 'active' || rt.status === 'reported') ? MISSIONS[m].dialogue(npc, g, rt) : null;
    return n || idleDialogue(npc, g);
  };
  const openDialogue = useCallback((npc: NpcId) => {
    const node = act(s => talk(s, npc)) || idleDialogue(npc, getState().game);
    input.reset();
    playSfx('open');
    setUi({ dialogue: { npc, node, idx: 0 } });
  }, []);
  const closeDialogue = () => {
    setUi({ dialogue: null });
    if (welcomeRef.current) {
      welcomeRef.current = false;
      act(s => { if (!s.timeline.some(e => e.id === 'start-m1') && s.missions.m1.status === 'available') s.timeline.push({ id: 'start-m1', at: s.clock + 15000 }); });
    }
  };
  const onNext = () => {
    const d = getState().ui.dialogue; if (!d) return;
    if (d.idx < d.node.lines.length - 1) setUi({ dialogue: { ...d, idx: d.idx + 1 } });
    else if (!d.node.choices?.length) closeDialogue();
  };
  const onChoose = (c: DialogueChoice) => {
    const d = getState().ui.dialogue; if (!d) return;
    playSfx('click');
    if (c.id === 'bye') return closeDialogue();
    const g = getState().game;
    if (c.id === 'review' && g.currentMission) { setUi({ dialogue: null, overlay: { kind: 'feedback', mission: g.currentMission } }); return; }
    if (c.id === 'final') { setUi({ dialogue: null, overlay: { kind: 'final' } }); return; }
    const r = act((s, ev) => choose(s, d.npc, c.id, ev));
    const root = rootNode(getState().game, d.npc);
    if (r) setUi({ dialogue: { npc: d.npc, node: { lines: r.lines, choices: [...(r.choices ?? root.choices ?? [])] }, idx: 0 } });
    else closeDialogue();
  };

  /* ---------- interaction ---------- */
  const interact = useCallback(() => {
    const f = world.focus; if (!f || getState().ui.overlay || getState().ui.dialogue) return;
    input.reset();
    if (f.kind === 'npc') openDialogue(f.id);
    else if (f.kind === 'pc') { playSfx('open'); setUi({ overlay: { kind: 'pc', profile: f.id } }); }
    else { playSfx('open'); setUi({ overlay: { kind: 'panel', id: f.id } }); }
  }, [openDialogue]);

  const closeOverlay = () => { playSfx('close'); setUi({ overlay: null }); };

  /* ---------- keyboard ---------- */
  useEffect(() => {
    if (ui.screen !== 'game') return;
    const MOVE = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const down = (e: KeyboardEvent) => {
      const st = getState().ui;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName || '');
      if (e.key === 'Escape') {
        e.preventDefault();
        if (st.dialogue) return;
        if (st.overlay) closeOverlay(); else setUi({ overlay: { kind: 'pause' } });
        return;
      }
      if (typing || st.dialogue) return;
      if (MOVE.has(e.code)) { if (!st.overlay) { input.keys.add(e.code); e.preventDefault(); } return; }
      if (e.code === 'KeyE' && !st.overlay) { e.preventDefault(); interact(); }
      else if (e.code === 'KeyP') { e.preventDefault(); if (st.overlay?.kind === 'phone') closeOverlay(); else if (!st.overlay) openPhone(); }
      else if (e.code === 'KeyH' && !st.dialogue) { e.preventDefault(); requestHint(); }
      else if (e.code === 'KeyM') { e.preventDefault(); if (st.overlay?.kind === 'map') closeOverlay(); else if (!st.overlay) setUi({ overlay: { kind: 'map' } }); }
      else if (e.code === 'Tab') { e.preventDefault(); if (st.overlay?.kind === 'evidence') closeOverlay(); else if (!st.overlay) { playSfx('open'); setUi({ overlay: { kind: 'evidence' } }); } }
    };
    const up = (e: KeyboardEvent) => input.keys.delete(e.code);
    const blur = () => input.reset();
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [ui.screen, interact]);
  useEffect(() => { if (overlay || ui.dialogue) input.reset(); }, [overlay, ui.dialogue]);

  /* ---------- game flow ---------- */
  const beginGameplay = (g: GameState) => {
    audio.unlock(); audio.startMusic();
    setGame(g); setEpoch(e => e + 1);
    setUi({ screen: g.introDone ? 'game' : 'intro', overlay: null, dialogue: null });
  };
  const newGame = () => { const g = createInitialState(getState().game.settings); g.started = true; beginGameplay(g); };
  const cont = () => { const g = loadGame(); if (g) beginGameplay(g); else newGame(); };
  const introDone = useCallback(() => {
    act(s => { s.introDone = true; });
    setUi({ screen: 'game' });
    welcomeRef.current = true;
    setTimeout(() => setUi({ dialogue: { npc: 'alex', node: WELCOME, idx: 0 } }), 400);
  }, []);
  const restartOne = (m: MissionId) => { saveNow(); const g = restartMission(getState().game, m); setGame(g); setEpoch(e => e + 1); setUi({ overlay: null, dialogue: null }); };
  const restartAll = () => {
    const g = createInitialState(getState().game.settings); g.started = true; g.introDone = true; g.timeline = [{ id: 'start-m1', at: 3000 }];
    setGame(g); setEpoch(e => e + 1); setUi({ overlay: null, dialogue: null, screen: 'game' });
  };
  const toTitle = () => { saveNow(); setCanContinue(hasSave()); audio.stopMusic(); setUi({ screen: 'title', overlay: null, dialogue: null }); };

  /* ---------- render ---------- */
  if (ui.screen === 'title') return (
    <>
      <TitleScreen canContinue={canContinue} onNew={() => { resetAll(); newGame(); }} onContinue={cont} onSettings={() => setUi({ overlay: { kind: 'settings' } })} />
      {overlay?.kind === 'settings' && <SettingsPanel onClose={() => setUi({ overlay: null })} />}
    </>
  );
  if (ui.screen === 'intro') return <Intro onDone={introDone} reduced={settings.reducedMotion} />;

  return (
    <div className={`game ${touch ? 'touch' : ''}`}>
      <GameCanvas key={epoch} paused={paused || (!!overlay && overlay.kind !== 'evidence')} />
      <HUD onInteract={interact} touch={touch} />
      {touch && !overlay && !ui.dialogue && <Joystick />}
      {ui.dialogue && <DialogueBox d={ui.dialogue} reduced={settings.reducedMotion} onNext={onNext} onChoose={onChoose} />}
      <PhoneHost />
      {overlay?.kind === 'pc' && <PcOverlay key={overlay.profile} profile={overlay.profile} onClose={closeOverlay} />}
      {overlay?.kind === 'panel' && <DevicePanel id={overlay.id} onClose={closeOverlay} />}
      {overlay?.kind === 'evidence' && <EvidenceInventory onClose={closeOverlay} />}
      {overlay?.kind === 'map' && <MapOverlay onClose={closeOverlay} />}
      <HintCoach />
      {overlay?.kind === 'pause' && <PauseMenu onResume={closeOverlay} onSettings={() => setUi({ overlay: { kind: 'settings' } })} onHelp={() => setUi({ overlay: { kind: 'help' } })} onRestartMission={restartOne} onRestartAll={restartAll} onTitle={toTitle} />}
      {overlay?.kind === 'settings' && <SettingsPanel onClose={closeOverlay} />}
      {overlay?.kind === 'help' && <HelpPanel onClose={closeOverlay} />}
      {overlay?.kind === 'feedback' && <MissionFeedback mission={overlay.mission} onClose={closeOverlay} />}
      {overlay?.kind === 'final' && <PerformanceReport onClose={closeOverlay} onRestart={restartAll} />}
    </div>
  );
}

export { updateSettings };
