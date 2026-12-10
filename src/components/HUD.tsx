import { useState } from 'react';
import { PEOPLE } from '../missions/common';
import { MISSIONS } from '../missions/index';
import type { NpcId } from '../missions/types';
import { health, objectiveText, phoneBadgeTotal } from '../services/missionEngine';
import { stepInfo } from '../game/guide';
import { world } from './GameCanvas';
import { requestHint } from './HintCoach';
import { playSfx, setUi, useStore } from '../store/gameStore';
import type { HudNotification } from '../types';
import MiniMap from './MiniMap';

import { ROOM_NAME } from '../game/map';

export function openPhone(app?: string, chatId?: string) {
  playSfx('open');
  setUi(u => ({ overlay: { kind: 'phone' }, phoneOpenApp: app ? { app, chatId, n: (u.phoneOpenApp?.n || 0) + 1 } : u.phoneOpenApp }));
}

export default function HUD({ onInteract, touch }: { onInteract: () => void; touch: boolean }) {
  const g = useStore(s => s.game);
  const ui = useStore(s => s.ui);
  const room = ui.room;
  const [collapsed, setCollapsed] = useState(false);
  const def = g.currentMission ? MISSIONS[g.currentMission] : null;
  const rt = g.currentMission ? g.missions[g.currentMission] : null;
  const h = health(g);
  const badge = phoneBadgeTotal(g);
  const evCount = rt ? Object.keys(rt.evidence).length : 0;
  const ring = g.phone.ringing;
  const recent = g.notifications.filter(n => g.clock - n.t < 7000 && !g.seen[n.id]).slice(-3);
  const step = stepInfo(g), gd = world.guide;
  const callNext = step?.target === 'phone';
  const openNotification = (n: HudNotification) => openPhone(n.app === 'system' ? undefined : n.app, n.chatId);

  return (
    <div className="hud" aria-live="off">
      {/* top-left: branding, mission, objective (collapsible) */}
      <section className={`hud-tracker ${collapsed ? 'collapsed' : ''}`} aria-label="Mission tracker">
        <div className="brand"><span className="logo">⛨</span><b>CYBODUDE</b><small>Cyber Crisis</small>
          <button className="icon-btn" onClick={() => setCollapsed(!collapsed)} aria-expanded={!collapsed} aria-label={collapsed ? 'Expand mission tracker' : 'Collapse mission tracker'}>{collapsed ? '▸' : '▾'}</button>
        </div>
        {!collapsed && <>
          <div className="mission-name">{def && rt && rt.status !== 'locked' ? <>{def.codename}<b>{def.title}</b></> : <>Orientation<b>First shift at Nexus</b></>}
            {rt?.status === 'active' && <span className="tag bad">● Active incident</span>}
            {rt?.status === 'reported' && <span className="tag good">✓ Reported</span>}
          </div>
          <div className="objective" aria-live="polite">
            <span>Objective{step && step.total ? <em> · step {step.index} of {step.total}</em> : null}</span>{objectiveText(g)}
            {step && step.total > 0 && <div className="steps" aria-hidden>{Array.from({ length: step.total }, (_, i) => <i key={i} className={i < step.index - 1 ? 'done' : i === step.index - 1 ? 'now' : ''} />)}</div>}
            {gd && <div className="goto">🧭 {gd.kind === 'phone' ? 'Open your phone (P)' : <>{gd.label} · <b>{gd.room}</b></>}</div>}
          </div>
          {g.settings.hints && <button className="link-btn" onClick={requestHint}>💡 Need a hint? <kbd>H</kbd></button>}
        </>}
      </section>

      {/* top-right: minimap, pause, settings */}
      <section className="hud-topright">
        <div className="hud-buttons">
          <button className="icon-btn" onClick={() => setUi({ overlay: { kind: 'map' } })} aria-label="Open map (M)" title="Map (M)">🗺️</button>
          <button className="icon-btn" onClick={() => setUi({ overlay: { kind: 'settings' } })} aria-label="Settings" title="Settings">⚙️</button>
          <button className="icon-btn" onClick={() => setUi({ overlay: { kind: 'pause' } })} aria-label="Pause (Escape)" title="Pause (Esc)">⏸</button>
        </div>
        <button className="minimap-wrap" onClick={() => setUi({ overlay: { kind: 'map' } })} aria-label="Open full map"><MiniMap /><span className="room-label">📍 {ROOM_NAME[room]}</span></button>
      </section>

      {/* notifications */}
      <div className="hud-notes">
        {ring && (
          <div className="call-banner" role="alert">
            <span className="ring-icon" aria-hidden>📞</span>
            <div><b>Incoming call</b><span>{PEOPLE[ring.contact as NpcId]?.name ?? ring.contact}</span></div>
            <button className="btn good" onClick={() => { openPhone(); setUi(u => ({ callRequest: { kind: 'accept', n: (u.callRequest?.n || 0) + 1 } })); }}>Answer</button>
            <button className="btn bad" onClick={() => setUi(u => ({ callRequest: { kind: 'decline', n: (u.callRequest?.n || 0) + 1 } }))}>Decline</button>
          </div>
        )}
        {recent.map(n => (
          <button key={n.id} className="note-card" onClick={() => openNotification(n)}>
            <span className="ni">{n.icon}</span><span><b>{n.title}</b><small>{n.text}</small></span>
          </button>
        ))}
      </div>

      {/* toasts and captions */}
      <div className="toasts" role="status" aria-live="polite">
        {ui.toasts.map(t => <div key={t.id} className={`toast ${t.tone}`}><b>{t.tone === 'good' ? '✓' : t.tone === 'bad' ? '✗' : t.tone === 'warn' ? '!' : 'i'} {t.title}</b>{t.text && <span>{t.text}</span>}</div>)}
      </div>
      {ui.caption && <div className="sound-caption" aria-live="polite">{ui.caption.text}</div>}
      {ui.banner && <div className="mission-banner" role="alert"><small>New incident</small><b>{ui.banner.title}</b><span>{ui.banner.text}</span></div>}

      {/* bottom-left: player & organization status */}
      <section className="hud-status" aria-label="Status">
        <div className="who"><span className="avatar">🛡️</span><div><b>Security Officer</b><small>{ROOM_NAME[room]}</small></div></div>
        <Meter label="Security" v={h.security} txt={h.securityLabel} />
        <Meter label="Availability" v={h.availability} txt={h.availabilityLabel} />
        <Meter label="Trust" v={h.trust} txt={h.trustLabel} />
      </section>

      {/* bottom-right: phone, evidence, interact */}
      <section className="hud-actions">
        {ui.focus && !touch && <div className="prompt"><kbd>E</kbd> {ui.focus.label}</div>}
        <div className="action-row">
          <button className={`hud-btn ${callNext ? 'attention' : ''}`} onClick={() => openPhone()} aria-label={`Smartphone (P)${badge ? `, ${badge} unread` : ''}`}>📱<span>Phone</span>{badge > 0 && <i className="badge">{badge}</i>}<kbd>P</kbd></button>
          <button className="hud-btn" onClick={() => { playSfx('open'); setUi({ overlay: { kind: 'evidence' } }); }} aria-label={`Evidence inventory (Tab), ${evCount} items`}>🗂️<span>Evidence</span>{evCount > 0 && <i className="badge neutral">{evCount}</i>}<kbd>Tab</kbd></button>
          <button className={`hud-btn interact ${ui.focus ? 'ready' : ''}`} onClick={onInteract} disabled={!ui.focus} aria-label={ui.focus ? ui.focus.label : 'Nothing to interact with'}>✋<span>{touch && ui.focus ? ui.focus.label.split(' (')[0] : 'Interact'}</span><kbd>E</kbd></button>
        </div>
      </section>
    </div>
  );
}

function Meter({ label, v, txt }: { label: string; v: number; txt: string }) {
  const tone = v >= 85 ? 'good' : v >= 60 ? 'fair' : v >= 35 ? 'poor' : 'crit';
  return (
    <div className={`meter ${tone}`} role="meter" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${v}% ${txt}`}>
      <span>{label}</span><i><b style={{ width: `${v}%` }} /></i><em>{txt}</em>
    </div>
  );
}
