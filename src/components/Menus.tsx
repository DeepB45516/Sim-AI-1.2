import { useMemo, useState } from 'react';
import { MISSIONS, MISSION_ORDER } from '../missions/index';
import { loadGame } from '../services/saveManager';
import { useStore, updateSettings } from '../store/gameStore';
import type { MissionId, Settings } from '../types';
import MiniMap from './MiniMap';

export const PLATFORM_URL: string = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_PLATFORM_URL || '../../../../pages/dashboard.html';

/* ---------------- title screen ---------------- */
const CASES: Record<MissionId, { teaser: string; inspired: string; icon: string }> = {
  m1: { icon: '🔒', inspired: 'Inspired by Colonial Pipeline, 2021', teaser: 'Ransomware locks the finance servers. Contain it, recover safely from backups and stop it spreading.' },
  m2: { icon: '🕵️', inspired: 'Inspired by the NSA disclosures, 2013', teaser: 'Confidential files are leaving the company. Tell approved work from real exfiltration, and act fairly.' },
  m3: { icon: '🛰️', inspired: 'Inspired by SolarWinds, 2020', teaser: 'A trusted software update hides a backdoor. Contain it without switching off the power grid.' }
};

/** Animated night skyline: Nexus HQ, the city, and power lines carrying energy (pure SVG + CSS, no canvas). */
function TitleBackdrop() {
  const rnd = (i: number) => ((i * 9301 + 49297) % 233280) / 233280;
  const city = Array.from({ length: 34 }, (_, i) => ({ x: i * 60 - 20 + rnd(i) * 30, w: 40 + rnd(i + 7) * 46, h: 60 + rnd(i + 3) * 170 }));
  const stars = Array.from({ length: 70 }, (_, i) => ({ x: rnd(i * 3 + 1) * 1920, y: rnd(i * 5 + 2) * 420, r: 0.6 + rnd(i + 11) * 1.4, d: rnd(i + 5) * 4 }));
  const pylons = [140, 520, 1400, 1780];
  const cables = pylons.slice(0, -1).flatMap((x, i) => [-34, 34].map(o => `M${x + o} 742 Q${(x + pylons[i + 1]) / 2 + o} 840 ${pylons[i + 1] + o} 742`)).filter((_, i) => i !== 2 && i !== 3);
  return (
    <svg className="title-backdrop" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id="tb-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#030712" /><stop offset=".55" stopColor="#0b1a3a" /><stop offset=".82" stopColor="#123b5c" /><stop offset="1" stopColor="#0f766e" /></linearGradient>
        <radialGradient id="tb-glow" cx=".5" cy="1" r=".6"><stop offset="0" stopColor="#2dd4bf" stopOpacity=".35" /><stop offset="1" stopColor="#2dd4bf" stopOpacity="0" /></radialGradient>
        <linearGradient id="tb-tower" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#0c1730" /><stop offset=".6" stopColor="#16284a" /><stop offset="1" stopColor="#0a1328" /></linearGradient>
        <pattern id="tb-win" width="22" height="26" patternUnits="userSpaceOnUse"><rect x="5" y="6" width="12" height="14" rx="1.5" fill="#fde68a" /></pattern>
        <pattern id="tb-winDim" width="22" height="26" patternUnits="userSpaceOnUse"><rect x="5" y="6" width="12" height="14" rx="1.5" fill="#1e3354" /></pattern>
      </defs>
      <rect width="1920" height="1080" fill="url(#tb-sky)" />
      <rect width="1920" height="1080" fill="url(#tb-glow)" />
      <g className="tb-stars">{stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" style={{ animationDelay: `${s.d}s` }} />)}</g>
      <g className="tb-aurora"><path d="M-100 330 C300 230 700 400 1000 300 S1700 220 2020 320" stroke="#5eead4" strokeWidth="90" fill="none" opacity=".07" /><path d="M-100 380 C400 300 800 460 1200 350 S1800 300 2020 380" stroke="#818cf8" strokeWidth="70" fill="none" opacity=".06" /></g>
      {/* far city */}
      <g fill="#0a1428" opacity=".9">{city.map((b, i) => <rect key={i} x={b.x} y={760 - b.h} width={b.w} height={b.h + 10} />)}</g>
      <g className="tb-citylights" fill="#fcd34d">{city.flatMap((b, i) => Array.from({ length: Math.floor(b.h / 26) }, (_, r) => rnd(i * 13 + r) > 0.55 ? <rect key={`${i}-${r}`} x={b.x + 8 + (r % 3) * 12} y={770 - b.h + r * 26} width="5" height="7" opacity=".7" style={{ animationDelay: `${rnd(i + r) * 6}s` }} /> : null))}</g>
      {/* Nexus HQ */}
      <g className="tb-hq">
        <rect x="1020" y="330" width="190" height="440" fill="url(#tb-tower)" />
        <rect x="1027" y="340" width="176" height="420" fill="url(#tb-winDim)" />
        <rect x="1027" y="340" width="176" height="420" fill="url(#tb-win)" opacity=".85" className="tb-hqlights" />
        <rect x="1130" y="330" width="12" height="440" fill="#ffb86b" opacity=".18" />
        <rect x="1008" y="300" width="214" height="34" rx="4" fill="#060d1c" />
        <text x="1115" y="325" textAnchor="middle" fontFamily="Segoe UI, sans-serif" fontWeight="900" fontSize="26" fill="#5eead4" className="tb-sign">NEXUS</text>
        <line x1="1115" y1="300" x2="1115" y2="236" stroke="#475569" strokeWidth="3" />
        <circle cx="1115" cy="232" r="5" fill="#ef4444" className="tb-beacon" />
      </g>
      {/* ground */}
      <rect y="760" width="1920" height="320" fill="#050a14" />
      <g className="tb-grid" stroke="#14b8a6" strokeOpacity=".18">{Array.from({ length: 25 }, (_, i) => <line key={i} x1={960 + (i - 12) * 30} y1="760" x2={960 + (i - 12) * 260} y2="1080" />)}</g>
      <g className="tb-gridrows" stroke="#14b8a6" strokeOpacity=".22">{Array.from({ length: 8 }, (_, i) => <line key={i} x1="0" y1={770 + i * i * 6.5} x2="1920" y2={770 + i * i * 6.5} />)}</g>
      {/* power pylons and cables with travelling energy */}
      <g stroke="#334155" strokeWidth="5" fill="none">{pylons.map(x => <path key={x} d={`M${x - 46} 1080 L${x - 7} 730 L${x + 7} 730 L${x + 46} 1080 M${x - 52} 742 H${x + 52} M${x - 36} 900 L${x + 36} 820 M${x + 36} 900 L${x - 36} 820`} />)}</g>
      <g fill="none">{cables.map((d, i) => <g key={i}><path d={d} stroke="#64748b" strokeWidth="2" opacity=".7" /><path d={d} stroke="#5eead4" strokeWidth="4" strokeLinecap="round" className="tb-pulse" style={{ animationDelay: `${i * 0.7}s` }} /></g>)}</g>
      <rect className="tb-scan" width="1920" height="140" fill="url(#tb-glow)" opacity=".25" />
    </svg>
  );
}

export function TitleScreen({ canContinue, onNew, onContinue, onSettings }: { canContinue: boolean; onNew: () => void; onContinue: () => void; onSettings: () => void }) {
  const [confirmNew, setConfirmNew] = useState(false);
  const save = useMemo(() => (canContinue ? loadGame() : null), [canContinue]);
  const current = save?.currentMission ? MISSIONS[save.currentMission] : null;
  const doneCount = save ? MISSION_ORDER.filter(m => save.missions[m].status === 'reported').length : 0;
  const status = (m: MissionId) => {
    const rt = save?.missions[m];
    if (!rt) return m === 'm1' ? { label: 'First incident', tone: 'next' } : { label: 'Locked', tone: 'locked' };
    if (rt.status === 'reported') return { label: rt.score ? `Closed · ${rt.score.total}/100` : 'Closed', tone: 'done' };
    if (rt.status === 'active') return { label: 'In progress', tone: 'active' };
    if (rt.status === 'available') return { label: 'Up next', tone: 'next' };
    return { label: 'Locked', tone: 'locked' };
  };
  return (
    <div className="title-screen">
      <TitleBackdrop />
      <div className="title-shade" aria-hidden />
      <header className="title-top">
        <span className="title-brand"><span className="logo">⛨</span> Cybodude</span>
        <span className="title-chip">Training simulation · Adult intermediate</span>
      </header>
      <main className="title-layout">
        <section className="title-main">
          <p className="title-eyebrow">Nexus Energy &amp; Infrastructure · Security Operations</p>
          <h1 className="title-name">CYBODUDE</h1>
          <h2 className="title-sub">Cyber Crisis: <span>Identify &amp; Defend</span></h2>
          <p className="title-lede">Three incidents. One office. You are the new cybersecurity officer: investigate, contain the damage and report what really happened.</p>
          <ul className="title-meta" aria-label="About this simulation">
            <li>🗂 3 incidents</li><li>⏱ about 45 minutes</li><li>🎮 keyboard, mouse or touch</li><li>💾 progress saves automatically</li>
          </ul>
          <nav className="title-menu" aria-label="Main menu">
            {canContinue && (
              <button className="menu-item primary" onClick={onContinue} autoFocus>
                <span className="mi-icon">▶</span>
                <span className="mi-text"><b>Continue</b><small>{save?.finished ? 'All incidents closed: see your final report' : current ? `${current.codename}: ${current.title}` : 'Back to the office'}{doneCount ? ` · ${doneCount} of 3 closed` : ''}</small></span>
                <kbd>Enter</kbd>
              </button>
            )}
            {confirmNew ? (
              <div className="menu-confirm" role="alertdialog" aria-label="Start a new game?">
                <span>Start over? Your saved progress will be replaced.</span>
                <div><button className="btn bad" onClick={onNew} autoFocus>Yes, start over</button><button className="btn ghost" onClick={() => setConfirmNew(false)}>Cancel</button></div>
              </div>
            ) : (
              <button className={`menu-item ${canContinue ? '' : 'primary'}`} onClick={() => canContinue ? setConfirmNew(true) : onNew()} autoFocus={!canContinue}>
                <span className="mi-icon">✦</span>
                <span className="mi-text"><b>New game</b><small>{canContinue ? 'Start again from your first day' : 'Start your first day at Nexus'}</small></span>
                {!canContinue && <kbd>Enter</kbd>}
              </button>
            )}
            <button className="menu-item" onClick={onSettings}>
              <span className="mi-icon">⚙</span>
              <span className="mi-text"><b>Settings</b><small>Sound, voices, hints, accessibility</small></span>
            </button>
            <a className="menu-item subtle" href={PLATFORM_URL}>
              <span className="mi-icon">←</span>
              <span className="mi-text"><b>Back to Cybodude platform</b></span>
            </a>
          </nav>
        </section>
        <aside className="title-cases" aria-label="Case files">
          <h3>Case files</h3>
          <ol>
            {MISSION_ORDER.map((m, i) => {
              const st = status(m), d = MISSIONS[m], c = CASES[m];
              return (
                <li key={m} className={`case ${st.tone}`} style={{ animationDelay: `${0.15 + i * 0.12}s` }}>
                  <span className="case-icon" aria-hidden>{c.icon}</span>
                  <div className="case-body">
                    <div className="case-head"><small>{d.codename}</small><em className={`case-badge ${st.tone}`}>{st.label}</em></div>
                    <b>{d.title}</b>
                    <p>{c.teaser}</p>
                    <small className="case-inspired">{c.inspired}</small>
                  </div>
                </li>
              );
            })}
          </ol>
        </aside>
      </main>
      <footer className="title-foot">Fictional training simulation inspired by real incidents. No real systems, malware or people are involved.</footer>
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
