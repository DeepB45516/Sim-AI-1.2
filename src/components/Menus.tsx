import { useState } from 'react';
import { MISSIONS, MISSION_ORDER } from '../missions/index';
import { useStore, updateSettings } from '../store/gameStore';
import type { MissionId, Settings } from '../types';
import MiniMap from './MiniMap';

export const PLATFORM_URL: string = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_PLATFORM_URL || '../../../../pages/dashboard.html';

export function TitleScreen({ canContinue, onNew, onContinue, onSettings }: { canContinue: boolean; onNew: () => void; onContinue: () => void; onSettings: () => void }) {
  const [confirmNew, setConfirmNew] = useState(false);
  return (
    <div className="title-screen">
      <div className="title-sky" aria-hidden><div className="grid-lines" /><div className="tower t1" /><div className="tower t2" /><div className="tower t3" /></div>
      <div className="title-card">
        <div className="title-logo">⛨</div>
        <h1>CYBODUDE</h1>
        <h2>Cyber Crisis: Identify &amp; Defend</h2>
        <p>Three incidents. One office. Investigate, contain and report as the new cybersecurity officer of Nexus Energy &amp; Infrastructure.</p>
        <div className="title-buttons">
          {canContinue && <button className="btn primary big" onClick={onContinue} autoFocus>▶ Continue</button>}
          {confirmNew
            ? <div className="confirm-row"><span>Start over? Your saved progress will be replaced.</span><button className="btn bad" onClick={onNew}>Yes, new game</button><button className="btn ghost" onClick={() => setConfirmNew(false)}>Cancel</button></div>
            : <button className={`btn ${canContinue ? '' : 'primary'} big`} onClick={() => canContinue ? setConfirmNew(true) : onNew()} autoFocus={!canContinue}>✦ New game</button>}
          <button className="btn big" onClick={onSettings}>⚙ Settings</button>
          <a className="btn ghost" href={PLATFORM_URL}>← Back to Cybodude platform</a>
        </div>
        <small className="muted">Fictional training simulation. Inspired by real incidents (Colonial Pipeline 2021, NSA disclosures 2013, SolarWinds 2020) — no real systems, malware or people are involved.</small>
      </div>
    </div>
  );
}

export function PauseMenu({ onResume, onSettings, onRestartMission, onRestartAll, onTitle, onHelp }: {
  onResume: () => void; onSettings: () => void; onRestartMission: (m: MissionId) => void; onRestartAll: () => void; onTitle: () => void; onHelp: () => void;
}) {
  const g = useStore(s => s.game);
  const [confirm, setConfirm] = useState<string | null>(null);
  const restartable = MISSION_ORDER.filter(m => g.missions[m].status !== 'locked' && g.missions[m].status !== 'available');
  return (
    <div className="modal-back">
      <div className="modal pause" role="dialog" aria-modal="true" aria-label="Paused">
        <header><h2>⏸ Paused</h2></header>
        <div className="menu-col">
          <button className="btn primary big" onClick={onResume} autoFocus>▶ Resume <kbd>Esc</kbd></button>
          <button className="btn" onClick={onHelp}>⌨ Controls &amp; help</button>
          <button className="btn" onClick={onSettings}>⚙ Settings</button>
          {restartable.map(m => confirm === m
            ? <div key={m} className="confirm-row"><span>Restart “{MISSIONS[m].title}”? Progress in this and later missions is lost.</span><button className="btn bad" onClick={() => onRestartMission(m)}>Restart</button><button className="btn ghost" onClick={() => setConfirm(null)}>Cancel</button></div>
            : <button key={m} className="btn" onClick={() => setConfirm(m)}>↺ Restart mission: {MISSIONS[m].title}</button>)}
          {confirm === 'all'
            ? <div className="confirm-row"><span>Restart all missions from the beginning?</span><button className="btn bad" onClick={onRestartAll}>Restart all</button><button className="btn ghost" onClick={() => setConfirm(null)}>Cancel</button></div>
            : <button className="btn" onClick={() => setConfirm('all')}>⟲ Restart all missions</button>}
          <button className="btn ghost" onClick={onTitle}>⌂ Save &amp; return to title</button>
          <a className="btn ghost" href={PLATFORM_URL}>← Exit to Cybodude platform</a>
        </div>
        <small className="muted">Progress is saved automatically on this device.</small>
      </div>
    </div>
  );
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const s = useStore(st => st.game.settings);
  const set = (p: Partial<Settings>) => updateSettings(p);
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal settings" role="dialog" aria-modal="true" aria-label="Settings" onClick={e => e.stopPropagation()}>
        <header><h2>⚙ Settings</h2><button className="btn ghost" onClick={onClose}>✕ Close <kbd>Esc</kbd></button></header>
        <div className="set-grid">
          <label htmlFor="set-music">Music volume</label><input id="set-music" type="range" min={0} max={1} step={0.05} value={s.music} onChange={e => set({ music: +e.target.value })} />
          <label htmlFor="set-sfx">Sound effects volume</label><input id="set-sfx" type="range" min={0} max={1} step={0.05} value={s.sfx} onChange={e => set({ sfx: +e.target.value })} />
          <label htmlFor="set-mute">Mute all sound</label><input id="set-mute" type="checkbox" checked={s.muted} onChange={e => set({ muted: e.target.checked })} />
          <label htmlFor="set-voice">Character voices (dialogue and calls)</label><input id="set-voice" type="checkbox" checked={s.voices} onChange={e => set({ voices: e.target.checked })} />
          <label htmlFor="set-pvoice">Your character’s voice</label>
          <select id="set-pvoice" value={s.playerVoice} onChange={e => set({ playerVoice: e.target.value as Settings['playerVoice'] })}><option value="female">Female</option><option value="male">Male</option></select>
          <label htmlFor="set-rm">Reduced motion</label><input id="set-rm" type="checkbox" checked={s.reducedMotion} onChange={e => set({ reducedMotion: e.target.checked })} />
          <label htmlFor="set-guide">Guide path to the next objective</label><input id="set-guide" type="checkbox" checked={s.guide} onChange={e => set({ guide: e.target.checked })} />
          <label htmlFor="set-hints">Hints (button, and Alex steps in when you seem stuck)</label><input id="set-hints" type="checkbox" checked={s.hints} onChange={e => set({ hints: e.target.checked })} />
          <label htmlFor="set-timers">Time pressure (incidents can escalate if ignored)</label><input id="set-timers" type="checkbox" checked={s.timers} onChange={e => set({ timers: e.target.checked })} />
          <label htmlFor="set-display">Phone display</label>
          <select id="set-display" value={s.displayMode} onChange={e => set({ displayMode: e.target.value as Settings['displayMode'] })}>
            <option value="auto">Automatic (phone on mobile, tablet on desktop)</option><option value="mobile">Always smartphone</option><option value="ipad">Always tablet (iPad)</option>
          </select>
          <label htmlFor="set-controls">Controls</label>
          <select id="set-controls" value={s.controls} onChange={e => set({ controls: e.target.value as Settings['controls'] })}>
            <option value="auto">Automatic</option><option value="touch">Touch joystick</option><option value="keyboard">Keyboard only</option>
          </select>
        </div>
      </div>
    </div>
  );
}

export function HelpPanel({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal help" role="dialog" aria-modal="true" aria-label="Controls" onClick={e => e.stopPropagation()}>
        <header><h2>⌨ Controls</h2><button className="btn ghost" onClick={onClose}>✕ Close <kbd>Esc</kbd></button></header>
        <table className="keys"><tbody>
          <tr><td><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / arrows</td><td>Move</td></tr>
          <tr><td><kbd>E</kbd></td><td>Talk, use a computer, inspect equipment</td></tr>
          <tr><td><kbd>P</kbd></td><td>Smartphone / tablet</td></tr>
          <tr><td><kbd>Tab</kbd></td><td>Evidence inventory</td></tr>
          <tr><td><kbd>M</kbd></td><td>Map</td></tr>
          <tr><td><kbd>Esc</kbd></td><td>Close window / pause</td></tr>
          <tr><td><kbd>1</kbd>–<kbd>5</kbd></td><td>Choose a dialogue answer</td></tr>
        </tbody></table>
        <p className="muted">Collect evidence with the <b>📌 Collect evidence</b> buttons inside files, records, web pages and messages. Containment actions live in the Security Centre, Network Monitor, Security Controls, Backup Manager and Software Update Manager. Submit your conclusions in <b>Incident Report</b>.</p>
      </div>
    </div>
  );
}

export function MapOverlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal map" role="dialog" aria-modal="true" aria-label="Office map" onClick={e => e.stopPropagation()}>
        <header><h2>🗺️ Nexus HQ</h2><button className="btn ghost" onClick={onClose}>✕ Close <kbd>M</kbd></button></header>
        <MiniMap large />
        <div className="map-legend"><span><i className="dot you" /> You</span><span><i className="dot npc" /> Colleague</span><span><i className="sq pc" /> Computer</span><span>⚠ Active incident room</span><span>! Someone wants to talk</span></div>
      </div>
    </div>
  );
}
