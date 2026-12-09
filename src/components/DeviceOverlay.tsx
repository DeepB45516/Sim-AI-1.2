import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { PEOPLE } from '../missions/common';
import { PROFILE_BY_ID } from '../missions/index';
import type { DialogueLine, NpcId } from '../missions/types';
import { DeviceBridge, templateUrl } from '../services/deviceBridge';
import { phoneVariant } from '../services/device';
import { VOICES, playerVoice } from '../services/voice';
import {
  answerCall, callEnded, callStarted, collectEvidence, computerOpened, declineCall, fileOpened, fsChanged, notesUpdate, pcViewModel,
  performAction, phoneRead, phoneReply, phoneText, phoneViewModel, profilePayload, submitReport
} from '../services/missionEngine';
import { act, getState, playSfx, setUi, subscribe, toast, useStore } from '../store/gameStore';

const speaker = (who: DialogueLine['who']) => who === 'player' ? 'You' : who === 'narrator' ? 'Operator' : PEOPLE[who as NpcId]?.name ?? who;
/* Strict isolation: sandbox="allow-scripts" gives the template an opaque origin. Some embedded
 * browsers refuse to load opaque-origin frames at all; if a device never reports ready we fall back
 * to allow-same-origin for the rest of the session. Message validation (source + sid + allowlist +
 * schema) is identical in both modes. */
let compatSandbox = false;
const STRICT = 'allow-scripts', COMPAT = 'allow-scripts allow-same-origin';
function useSandbox(ready: React.MutableRefObject<boolean>) {
  const [mode, setMode] = useState(compatSandbox ? COMPAT : STRICT);
  useEffect(() => {
    if (mode === COMPAT) return;
    const t = setTimeout(() => { if (!ready.current) { compatSandbox = true; setMode(COMPAT); } }, 3500);
    return () => clearTimeout(t);
  }, [mode, ready]);
  return mode;
}

const voiceOf = (who: DialogueLine['who']) => who === 'player' ? playerVoice(getState().game.settings.playerVoice) : VOICES[who];
/** Each line carries its speaker's voice profile so the phone can use a male or female voice. */
const scriptPayload = (r: { lines: DialogueLine[]; callId: string }) => ({ callId: r.callId, lines: r.lines.map(l => { const v = voiceOf(l.who); return { who: speaker(l.who), text: l.text, voice: { g: v.gender, s: v.slot, p: v.pitch, r: v.rate } }; }) });

/* ================= PC ================= */
export function PcOverlay({ profile, onClose }: { profile: string; onClose: () => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const lastVm = useRef('');
  const p = PROFILE_BY_ID[profile];
  const sandbox = useSandbox(ready);
  const bridge = useMemo(() => new DeviceBridge((type, pl) => {
    switch (type) {
      case 'DEVICE_READY':
        ready.current = true;
        bridge.send('LOAD_DEVICE_PROFILE', profilePayload(getState().game, profile));
        lastVm.current = ''; sync();
        break;
      case 'DEFENSE_ACTION': {
        const r = act((s, ev) => performAction(s, profile, String(pl.action), String(pl.target ?? ''), ev));
        bridge.send('ACTION_RESULT', r);
        toast(r.tone, r.title, r.message);
        break;
      }
      case 'EVIDENCE_COLLECTED': {
        const r = act((s, ev) => collectEvidence(s, profile, String(pl.evidenceId), ev));
        if (!r.ok) bridge.send('ACTION_RESULT', r);
        break;
      }
      case 'FILE_OPENED': act((s, ev) => fileOpened(s, profile, String(pl.path), ev)); break;
      case 'FS_CHANGED': act((s, ev) => fsChanged(s, profile, pl.fs, pl.bin, ev)); break;
      case 'INCIDENT_REPORT_SUBMITTED': {
        const r = act((s, ev) => submitReport(s, pl, ev));
        bridge.send('ACTION_RESULT', r);
        toast(r.tone, r.title, r.message);
        break;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [profile]);
  function sync() {
    if (!ready.current) return;
    const vm = pcViewModel(getState().game, profile);
    const j = JSON.stringify(vm);
    if (j !== lastVm.current) { lastVm.current = j; bridge.send('SYNC_GAME_STATE', vm); }
  }
  useEffect(() => {
    bridge.start(); bridge.attach(ref.current);
    act(s => computerOpened(s, profile));
    let timer: ReturnType<typeof setTimeout> | null = null;
    let fsv = getState().ui.fsVersion[profile] || 0;
    const unsub = subscribe(() => {
      const v = getState().ui.fsVersion[profile] || 0;
      if (v !== fsv && ready.current) { fsv = v; bridge.send('LOAD_DEVICE_PROFILE', { ...profilePayload(getState().game, profile), keepWindows: true }); }
      if (!timer) timer = setTimeout(() => { timer = null; sync(); }, 120);
    });
    return () => { unsub(); if (timer) clearTimeout(timer); bridge.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bridge]);
  const src = useMemo(() => templateUrl('pc', bridge.sid, profile), [bridge, profile]);
  return (
    <div className="device-overlay pc" role="dialog" aria-modal="true" aria-label={p.name}>
      <div className="device-chrome">
        <span className="device-title">🖥️ {p.name}</span>
        <span className="device-sub">{p.label}</span>
        <button className="btn ghost" onClick={onClose} aria-label="Close computer (Escape)">✕ Close <kbd>Esc</kbd></button>
      </div>
      <div className="device-frame pc-frame">
        <iframe key={sandbox} ref={el => { (ref as React.MutableRefObject<HTMLIFrameElement | null>).current = el; bridge.attach(el); }} title={p.name} src={src} sandbox={sandbox} />
      </div>
    </div>
  );
}

/* ================= Phone (persistent, hidden when closed) ================= */
export function PhoneHost() {
  const open = useStore(s => s.ui.overlay?.kind === 'phone');
  const settings = useStore(s => s.game.settings);
  const variant = phoneVariant(settings);
  return <PhoneFrame key={variant} variant={variant} open={open} />;
}

function PhoneFrame({ variant, open }: { variant: 'mobile' | 'ipad'; open: boolean }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const st = useRef({ phone: '', notified: '', ringId: '', open });
  st.current.open = open;
  const sandbox = useSandbox(ready);
  const bridge = useMemo(() => new DeviceBridge((type, pl) => {
    switch (type) {
      case 'DEVICE_READY': ready.current = true; st.current.phone = ''; sendSettings(); sync(true); break;
      case 'PHONE_READ': if (st.current.open) act(s => phoneRead(s, String(pl.kind), String(pl.id ?? ''))); break;
      case 'PHONE_TEXT': act(s => phoneText(s, String(pl.kind), String(pl.id), String(pl.text))); break;
      case 'PHONE_REPLY': act((s, ev) => phoneReply(s, String(pl.kind), String(pl.id), String(pl.replyId), ev)); break;
      case 'NOTES_UPDATE': act(s => notesUpdate(s, pl.notes)); break;
      case 'CALL_ANSWERED': {
        const r = act((s, ev) => answerCall(s, String(pl.callId), ev));
        if (r) bridge.send('CALL_SCRIPT', scriptPayload(r));
        break;
      }
      case 'CALL_DECLINED': act((s, ev) => declineCall(s, String(pl.callId), ev)); break;
      case 'CALL_STARTED': { const r = act((s, ev) => callStarted(s, String(pl.name), ev)); bridge.send('CALL_SCRIPT', scriptPayload(r)); break; }
      case 'CALL_ENDED': act((s, ev) => callEnded(s, String(pl.callId ?? ''), !!pl.completed, ev)); break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);
  function sendSettings() { const s = getState().game.settings; bridge.send('SETTINGS', { voice: s.voices && !s.muted, reducedMotion: s.reducedMotion }); }
  function sync(force = false) {
    if (!ready.current) return;
    const g = getState().game;
    const vm = phoneViewModel(g);
    const j = JSON.stringify(vm);
    if (force || j !== st.current.phone) { st.current.phone = j; bridge.send('SYNC_PHONE', vm); }
    // notifications → phone toast + vibration
    const last = g.notifications[g.notifications.length - 1];
    if (last && last.id !== st.current.notified) {
      if (st.current.notified) bridge.send('NEW_NOTIFICATION', { icon: last.icon, title: last.title, text: last.text });
      st.current.notified = last.id;
    }
    const ring = g.phone.ringing;
    if (ring && ring.callId !== st.current.ringId) {
      st.current.ringId = ring.callId;
      const p = PEOPLE[ring.contact as NpcId];
      bridge.send('INCOMING_CALL', { callId: ring.callId, name: p?.name ?? ring.contact, number: p?.number ?? '', avatar: p?.avatar ?? '👤' });
    }
    if (!ring && st.current.ringId) st.current.ringId = '';
  }
  useEffect(() => {
    bridge.start(); bridge.attach(ref.current);
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastSettings = getState().game.settings;
    let lastOpenApp = getState().ui.phoneOpenApp;
    const unsub = subscribe(() => {
      const s = getState();
      if (s.game.settings !== lastSettings) { lastSettings = s.game.settings; sendSettings(); }
      if (s.ui.phoneOpenApp && s.ui.phoneOpenApp !== lastOpenApp) {
        lastOpenApp = s.ui.phoneOpenApp;
        const o = s.ui.phoneOpenApp;
        bridge.send('OPEN_APPLICATION', { app: o.app, chatId: o.app === 'whatsapp' ? o.chatId : undefined, threadId: o.app === 'messages' ? o.chatId : undefined });
      }
      if (!timer) timer = setTimeout(() => { timer = null; sync(); }, 100);
    });
    return () => { unsub(); if (timer) clearTimeout(timer); bridge.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bridge]);
  // accept / decline requested from the HUD
  const req = useStore(s => s.ui.callRequest);
  useEffect(() => {
    if (!req) return;
    bridge.send(req.kind === 'accept' ? 'ACCEPT_CALL' : 'DECLINE_CALL', {});
    setUi({ callRequest: null });
  }, [req, bridge]);
  const src = useMemo(() => templateUrl(variant, bridge.sid), [bridge, variant]);
  return (
    <div className={`device-overlay phone ${variant} ${open ? 'open' : 'closed'}`} role="dialog" aria-modal={open} aria-hidden={!open} aria-label="Smartphone">
      <div className="device-chrome">
        <span className="device-title">📱 {variant === 'ipad' ? 'Tablet' : 'Smartphone'}</span>
        <span className="device-sub">Messages, WhatsApp, calls and notes</span>
        <button className="btn ghost" onClick={() => { playSfx('close'); setUi({ overlay: null }); }} aria-label="Close phone (Escape or P)" tabIndex={open ? 0 : -1}>✕ Close <kbd>P</kbd></button>
      </div>
      <div className={`device-frame phone-frame ${variant}`}>
        <iframe key={sandbox} ref={el => { (ref as React.MutableRefObject<HTMLIFrameElement | null>).current = el; bridge.attach(el); }} title="Smartphone" src={src} sandbox={sandbox} tabIndex={open ? 0 : -1} />
      </div>
    </div>
  );
}
