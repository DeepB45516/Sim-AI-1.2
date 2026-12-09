/* =====================================================================
   Mission engine — the single authority over game progress.
   Every function here mutates a *draft* GameState (the store clones first)
   and pushes GameEvents for the UI (sounds, toasts, effects).
   Device iframes never change progress directly: their messages arrive
   here, are validated, and are applied as mission actions.
   ===================================================================== */
import {
  BASE_LINKS, NET, NET_BY_ID, PEOPLE, REPORT_OPTIONS, STATUS_LABEL, initialAccounts, initialConnections, initialDevices, photo
} from '../missions/common';
import { EVIDENCE_BY_ID, MISSIONS, MISSION_ORDER, PROFILE_BY_ID } from '../missions/index';
import type { Ctx, DialogueLine, FsDir, FsNode, GameEvent, MissionDef, NpcId, PcProfileDef } from '../missions/types';
import type {
  ActionResult, DeviceStatus, GameState, MissionId, MissionRuntime, Note, PhoneMsg, Reply, ReportSubmission, Settings, Tone
} from '../types';
import { MISSION_IDS } from '../types';
import { scoreMission } from './scoringEngine';

export const SAVE_VERSION = 3;
export const TILE = 32;
export const PLAYER_START = { x: 21.5 * TILE, y: 27 * TILE };
export const RING_TIMEOUT = 25000;
export const NEXT_MISSION_DELAY = 10000;

export const DEFAULT_SETTINGS: Settings = {
  music: 0.35, sfx: 0.7, muted: false, reducedMotion: false, displayMode: 'auto', controls: 'auto', hints: true, timers: true, voices: true, playerVoice: 'male'
};

const emptyRuntime = (id: MissionId, status: MissionRuntime['status']): MissionRuntime =>
  ({ id, status, startedAt: 0, flags: {}, evidence: {}, actions: [], penalties: [], opened: [], talked: {} });

export function createInitialState(settings?: Partial<Settings>): GameState {
  return {
    version: SAVE_VERSION, started: false, introDone: false, finished: false, clock: 0, currentMission: null,
    missions: { m1: emptyRuntime('m1', 'available'), m2: emptyRuntime('m2', 'locked'), m3: emptyRuntime('m3', 'locked') },
    player: { x: PLAYER_START.x, y: PLAYER_START.y, dir: 'up' },
    devices: initialDevices(), accounts: initialAccounts(), connections: initialConnections(), pcFs: {},
    phone: { wa: {}, sms: {}, calls: [], missedUnseen: 0, userNotes: [], ringing: null, callbacks: {}, callsDone: [] },
    notifications: [], timeline: [], seen: {}, settings: { ...DEFAULT_SETTINGS, ...settings }
  };
}

/* ---------------- time ---------------- */
/** In-game clock: starts 08:10, one real second = six in-game seconds. */
export function gameTime(clock: number) {
  const sec = 8 * 3600 + 10 * 60 + Math.floor(clock / 1000) * 6;
  const h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/* ---------------- chat metadata ---------------- */
const CHAT_META: Record<string, { name: string; avatar: string; number: string; color: string; initial: string }> = {
  'wa-team': { name: 'Nexus Office Team', avatar: '👥', number: '', color: '#0f766e', initial: 'N' },
  'sms-soc': { name: 'SOC Alerts', avatar: '🛡️', number: '4471', color: '#dc2626', initial: '🛡' },
  'sms-pay': { name: 'Nexus-Payroll', avatar: '💳', number: '+44 7700 900 412', color: '#64748b', initial: '?' },
  'sms-meridian': { name: 'Meridian Support', avatar: '✉️', number: '+1 (555) 019-7731', color: '#64748b', initial: 'M' }
};
function chatMeta(id: string, from: string) {
  if (CHAT_META[id]) return CHAT_META[id];
  const npc = id.replace(/^(wa|sms)-/, '') as NpcId;
  const p = PEOPLE[npc];
  if (p) return { name: p.name, avatar: p.avatar, number: p.number, color: p.color, initial: p.initial };
  return { name: from, avatar: '👤', number: '', color: '#64748b', initial: from.slice(0, 1).toUpperCase() };
}

/* ---------------- file-system helpers ---------------- */
export function fsFor(s: GameState, profileId: string) {
  const p = PROFILE_BY_ID[profileId];
  if (!s.pcFs[profileId] && p) s.pcFs[profileId] = { fs: p.fs(), bin: [] };
  return s.pcFs[profileId];
}
export function fsExists(root: unknown, path: string) {
  let n = root as FsNode | undefined;
  for (const part of path.split('/').filter(Boolean)) {
    if (!n || n.type !== 'dir') return false;
    n = n.c[part];
  }
  return !!n;
}

/* ---------------- context handed to mission code ---------------- */
export function makeCtx(s: GameState, mission: MissionId, events: GameEvent[]): Ctx {
  const rt = s.missions[mission];
  const ensureWa = (id: string, from: string) => {
    if (!s.phone.wa[id]) { const m = chatMeta(id, from); s.phone.wa[id] = { id, name: m.name, avatar: m.avatar, number: m.number, unread: 0, messages: [], replies: [], updated: s.clock }; }
    return s.phone.wa[id];
  };
  const ensureSms = (id: string, from: string) => {
    if (!s.phone.sms[id]) { const m = chatMeta(id, from); s.phone.sms[id] = { id, name: m.name, number: m.number, initial: m.initial, color: m.color, unread: 0, messages: [], replies: [], updated: s.clock }; }
    return s.phone.sms[id];
  };
  const msg = (from: string, text: string, me = false): PhoneMsg => ({ from, text, time: gameTime(s.clock), me });
  const ctx: Ctx = {
    s, rt, mission,
    time: () => gameTime(s.clock),
    log(key, label, tone, feedback) {
      if (rt.actions.some(a => a.key === key)) return false;
      rt.actions.push({ key, label, tone, feedback, t: s.clock });
      return true;
    },
    penalty(id, points, text, kind) { if (!rt.penalties.some(p => p.id === id)) rt.penalties.push({ id, points, text, kind }); },
    flag: <T extends string | number | boolean>(k: string) => rt.flags[k] as T | undefined,
    set(k, v) { rt.flags[k] = v; },
    device: (id) => s.devices[id],
    setDevice(id, st) { if (id in s.devices) s.devices[id] = st; },
    account: (id) => s.accounts[id],
    conn: (id) => s.connections[id],
    wa(chatId, from, text, replies?: Reply[]) {
      const c = ensureWa(chatId, from);
      c.messages.push(msg(from, text)); c.unread++; c.updated = s.clock;
      if (replies) c.replies = replies;
      events.push({ type: 'sfx', name: 'message' });
    },
    sms(threadId, from, text, replies?: Reply[]) {
      const t = ensureSms(threadId, from);
      t.messages.push(msg(from, text)); t.unread++; t.updated = s.clock;
      if (replies) t.replies = replies;
      events.push({ type: 'sfx', name: 'message' });
    },
    me(kind, id, text) {
      const c = kind === 'wa' ? ensureWa(id, id) : ensureSms(id, id);
      c.messages.push(msg('You', text, true)); c.replies = []; c.updated = s.clock;
    },
    notify(icon, title, text, app, chatId) {
      s.notifications.push({ id: `n${s.clock}-${s.notifications.length}`, icon, title, text, app, chatId, t: s.clock });
      if (s.notifications.length > 40) s.notifications.splice(0, s.notifications.length - 40);
    },
    schedule(id, delayMs) { s.timeline = s.timeline.filter(e => e.id !== id); s.timeline.push({ id, at: s.clock + delayMs }); },
    unschedule(prefix) { s.timeline = s.timeline.filter(e => !e.id.startsWith(prefix)); },
    collect(evId) {
      const def = EVIDENCE_BY_ID[evId]; if (!def) return false;
      const r = s.missions[def.mission];
      if (r.evidence[evId] != null) return false;
      r.evidence[evId] = s.clock;
      events.push({ type: 'evidence', name: evId, title: def.title });
      return true;
    },
    has: (...ids) => ids.every(id => rt.evidence[id] != null),
    fs(profile, mut) {
      const snap = fsFor(s, profile); if (!snap) return;
      mut(snap.fs as FsDir);
      events.push({ type: 'fs', target: profile });
    },
    emit(e) { events.push(e); },
    result: (ok: boolean, tone: Tone, title: string, message: string): ActionResult => ({ ok, tone, title, message })
  };
  return ctx;
}

/* ---------------- mission lifecycle ---------------- */
export function startMission(s: GameState, id: MissionId, events: GameEvent[]) {
  const def = MISSIONS[id], rt = s.missions[id];
  if (rt.status === 'active' || rt.status === 'reported') return;
  rt.status = 'active'; rt.startedAt = s.clock;
  s.currentMission = id;
  for (const [dev, st] of Object.entries(def.devices)) s.devices[dev] = st;
  def.start(makeCtx(s, id, events));
  events.push({ type: 'missionStart', mission: id, title: def.title, text: def.objective(s, rt) });
  events.push({ type: 'sfx', name: 'alarm' });
}

export function currentDef(s: GameState): MissionDef | null { return s.currentMission ? MISSIONS[s.currentMission] : null; }
export function activeRt(s: GameState): MissionRuntime | null {
  const m = s.currentMission; return m && s.missions[m].status === 'active' ? s.missions[m] : null;
}

/** Advance the game clock and fire due timeline events. */
export function tick(s: GameState, dt: number, events: GameEvent[]) {
  if (!s.started || !s.introDone || s.finished) return;
  s.clock += dt;
  const due = s.timeline.filter(e => e.at <= s.clock).sort((a, b) => a.at - b.at);
  if (due.length) s.timeline = s.timeline.filter(e => e.at > s.clock);
  for (const e of due) fireEvent(s, e.id, events);
  // unanswered call → missed
  const r = s.phone.ringing;
  if (r && s.clock - r.at > RING_TIMEOUT) declineCall(s, r.callId, events, true);
}

export function fireEvent(s: GameState, id: string, events: GameEvent[]) {
  if (id === 'start-m1' || id === 'start-m2' || id === 'start-m3') return startMission(s, id.slice(6) as MissionId, events);
  if (id === 'final') { s.finished = true; s.currentMission = null; events.push({ type: 'final' }); return; }
  const mid = id.slice(0, 2) as MissionId;
  if (!MISSION_IDS.includes(mid) || s.missions[mid].status !== 'active') return;
  if (id.endsWith('-spread') && !s.settings.timers) return;
  MISSIONS[mid].event(makeCtx(s, mid, events), id);
}

/* ---------------- defensive actions ---------------- */
const isCoreDevice = (id: string) => !!NET_BY_ID[id]?.critical;

export function performAction(s: GameState, profileId: string, action: string, target: string, events: GameEvent[]): ActionResult {
  const fail = (title: string, message: string, tone: Tone = 'info'): ActionResult => ({ ok: false, tone, title, message });
  const profile = PROFILE_BY_ID[profileId];
  if (!profile) return fail('Unknown computer', 'This computer is not part of the network.');
  if (typeof action !== 'string' || action.length > 40 || typeof target !== 'string' || target.length > 60) return fail('Rejected', 'Malformed request.', 'warn');
  const rt = activeRt(s);
  if (!rt) return fail('No active incident', 'There is no open incident to act on right now.');
  if (profile.missions !== 'all' && !profile.missions.includes(rt.id)) return fail('Not available here', 'This computer has no access to the systems involved in the current incident.');
  const def = MISSIONS[rt.id];
  const ctx = makeCtx(s, rt.id, events);
  let r = def.action(ctx, action, target, profileId);
  if (!r) r = genericAction(ctx, action, target);
  events.push({ type: 'sfx', name: r.tone === 'good' ? 'success' : r.tone === 'bad' ? 'error' : 'click' });
  return r;
}

/** Fallback for actions the current mission does not handle itself. */
function genericAction(ctx: Ctx, action: string, target: string): ActionResult {
  const { s, result: R } = ctx;
  const dev = NET_BY_ID[target];
  if (action === 'isolate' && dev && target !== 'ext') {
    if (s.devices[target] === 'isolated') return R(false, 'info', 'Already isolated', `${dev.short} is already isolated.`);
    ctx.set(`was:${target}`, s.devices[target]);
    s.devices[target] = 'isolated';
    if (isCoreDevice(target)) {
      ctx.penalty(`isolate-core-${target}`, 6, `Isolated core network device ${dev.short}, cutting off large parts of the company.`, 'disruption');
      ctx.log(`isolate:${target}`, `Isolated ${dev.short}`, 'bad', `${dev.short} is core infrastructure. Isolating it disconnected healthy systems across the company instead of containing the threat.`);
      return R(true, 'bad', 'Company-wide outage', `${dev.short} is offline. Many healthy services just went down.`);
    }
    ctx.penalty(`isolate-healthy-${target}`, 2, `Isolated ${dev.short}, which was not involved in the incident.`, 'disruption');
    ctx.log(`isolate:${target}`, `Isolated ${dev.short}`, 'warn', `${dev.short} was not part of this incident. Unnecessary isolation disrupts staff without improving security.`);
    return R(true, 'warn', `${dev.short} isolated`, 'This system showed no signs of compromise. Its users are now offline.');
  }
  if (action === 'reconnect' && dev && s.devices[target] === 'isolated') {
    const was = ctx.flag<string>(`was:${target}`) as DeviceStatus | undefined;
    s.devices[target] = was && was !== 'isolated' ? was : 'normal';
    return R(true, 'info', `${dev.short} reconnected`, `${dev.short} is back on the network.`);
  }
  return R(false, 'info', 'Not relevant', 'That action is not relevant to the current incident.');
}

/* ---------------- evidence, files and reports ---------------- */
/** The evidence ids a computer can legitimately offer right now (anti-tamper allowlist). */
export function collectableOn(s: GameState, profileId: string): Set<string> {
  const p = PROFILE_BY_ID[profileId], out = new Set<string>();
  if (!p) return out;
  Object.values(p.fileEvidence).forEach(id => out.add(id));
  Object.values(pagesFor(s, p)).forEach(pg => pg.evidenceId && out.add(pg.evidenceId));
  const m = missionForProfile(s, p);
  if (m) {
    const def = MISSIONS[m], rt = s.missions[m];
    def.records(s, rt).filter(r => !p.recordFilter || p.recordFilter(r)).forEach(r => out.add(r.id));
    def.software?.(s, rt).notices.forEach(n => n.evidenceId && out.add(n.evidenceId));
  }
  return out;
}

export function collectEvidence(s: GameState, profileId: string, evId: string, events: GameEvent[]): ActionResult {
  const ev = EVIDENCE_BY_ID[evId];
  if (!ev || !collectableOn(s, profileId).has(evId)) return { ok: false, tone: 'warn', title: 'Not collected', message: 'That item is not available on this computer.' };
  const rt = s.missions[ev.mission];
  if (rt.status !== 'active') return { ok: false, tone: 'info', title: 'Case closed', message: 'This belongs to an incident that is no longer open.' };
  if (rt.evidence[evId] != null) return { ok: false, tone: 'info', title: 'Already collected', message: `“${ev.title}” is already in your evidence inventory.` };
  makeCtx(s, ev.mission, events).collect(evId);
  events.push({ type: 'sfx', name: 'collect' });
  return { ok: true, tone: 'good', title: 'Evidence collected', message: ev.title };
}

export function fileOpened(s: GameState, profileId: string, path: string, events: GameEvent[]) {
  if (!PROFILE_BY_ID[profileId] || typeof path !== 'string' || path.length > 200) return;
  const rt = activeRt(s); if (!rt) return;
  const key = `${profileId}:${path}`;
  if (!rt.opened.includes(key)) rt.opened.push(key);
  MISSIONS[rt.id].onFile?.(makeCtx(s, rt.id, events), profileId, path);
}

export function computerOpened(s: GameState, profileId: string) {
  const rt = activeRt(s); if (!rt) return;
  const key = `${profileId}:`;
  if (!rt.opened.includes(key)) rt.opened.push(key);
}

export function isValidFs(fs: unknown): fs is FsDir {
  if (!fs || typeof fs !== 'object' || (fs as FsDir).type !== 'dir') return false;
  let n = 0;
  const walk = (d: unknown, depth: number): boolean => {
    if (depth > 12 || ++n > 3000 || !d || typeof d !== 'object') return false;
    const node = d as FsNode;
    if (node.type === 'file') return typeof node.d === 'string' && node.d.length < 300000;
    if (node.type !== 'dir' || !node.c || typeof node.c !== 'object') return false;
    return Object.entries(node.c).every(([k, v]) => k.length < 120 && walk(v, depth + 1));
  };
  return walk(fs, 0);
}

export function fsChanged(s: GameState, profileId: string, fs: unknown, bin: unknown, events: GameEvent[]) {
  if (!PROFILE_BY_ID[profileId] || !isValidFs(fs) || !Array.isArray(bin) || bin.length > 200) return;
  s.pcFs[profileId] = { fs, bin };
  const rt = activeRt(s); if (!rt) return;
  MISSIONS[rt.id].onFsChange?.(makeCtx(s, rt.id, events), profileId, (p) => fsExists(fs, p));
}

export function submitReport(s: GameState, raw: Record<string, unknown>, events: GameEvent[]): ActionResult {
  const rt = activeRt(s);
  const bad = (m: string): ActionResult => ({ ok: false, tone: 'warn', title: 'Report not accepted', message: m });
  if (!rt || raw.missionId !== rt.id) return bad('There is no open incident for this report.');
  const def = MISSIONS[rt.id];
  const pick = (k: keyof typeof REPORT_OPTIONS) => { const v = String(raw[k] ?? ''); return REPORT_OPTIONS[k].some(o => o.id === v) ? v : ''; };
  const rep: ReportSubmission = {
    actor: pick('actor'), motivation: pick('motivation'), classification: pick('classification'), vector: pick('vector'), trend: pick('trend'),
    evidence: (Array.isArray(raw.evidence) ? raw.evidence : []).map(String).filter(id => rt.evidence[id] != null).slice(0, 40),
    measures: (Array.isArray(raw.measures) ? raw.measures : []).map(String).filter(id => def.measures.some(m => m.id === id)),
    notes: String(raw.notes ?? '').slice(0, 600), t: s.clock
  };
  if (!rep.actor || !rep.motivation || !rep.classification || !rep.vector || !rep.trend) return bad('Every conclusion field must be completed.');
  rep.evidence = [...new Set(rep.evidence)]; rep.measures = [...new Set(rep.measures)];
  rt.report = rep;
  rt.score = scoreMission(def, s, rt, rep);
  rt.status = 'reported';
  const ctx = makeCtx(s, rt.id, events);
  def.onReported?.(ctx);
  s.timeline = s.timeline.filter(e => !e.id.startsWith(rt.id + '-'));
  if (s.phone.ringing) s.phone.ringing = null;
  ctx.wa('wa-alex', 'Alex', `Report for “${def.title}” received. Come and find me in the Security Operations Room for your review.`);
  ctx.notify('📋', 'Alex Reyes', 'Report received — come see me for your review.', 'whatsapp', 'wa-alex');
  const idx = MISSION_ORDER.indexOf(rt.id), next = MISSION_ORDER[idx + 1];
  if (next) { s.missions[next].status = 'available'; ctx.schedule(`start-${next}`, NEXT_MISSION_DELAY); }
  else ctx.schedule('final', NEXT_MISSION_DELAY);
  events.push({ type: 'missionReported', mission: rt.id });
  events.push({ type: 'sfx', name: 'success' });
  return { ok: true, tone: 'good', title: 'Report submitted', message: `Score: ${rt.score.total}/100. Talk to Alex for the full review.` };
}

/* ---------------- dialogue ---------------- */
export function talk(s: GameState, npc: NpcId) {
  const def = currentDef(s);
  const rt = s.currentMission ? s.missions[s.currentMission] : null;
  if (def && rt && (rt.status === 'active' || rt.status === 'reported')) {
    const node = def.dialogue(npc, s, rt);
    if (rt.status === 'active') rt.talked[npc] = (rt.talked[npc] || 0) + 1;
    if (node) return node;
  }
  return null;
}
export function choose(s: GameState, npc: NpcId, choice: string, events: GameEvent[]) {
  const rt = activeRt(s); if (!rt) return null;
  return MISSIONS[rt.id].choose(makeCtx(s, rt.id, events), npc, choice);
}

/* ---------------- phone ---------------- */
export function phoneRead(s: GameState, kind: string, id: string) {
  if (kind === 'wa' && s.phone.wa[id]) s.phone.wa[id].unread = 0;
  if (kind === 'sms' && s.phone.sms[id]) s.phone.sms[id].unread = 0;
  if (kind === 'calls') s.phone.missedUnseen = 0;
}
export function phoneText(s: GameState, kind: string, id: string, text: string) {
  const c = kind === 'wa' ? s.phone.wa[id] : kind === 'sms' ? s.phone.sms[id] : null;
  const t = String(text || '').trim().slice(0, 300);
  if (!c || !t) return;
  c.messages.push({ from: 'You', text: t, time: gameTime(s.clock), me: true }); c.updated = s.clock;
}
export function phoneReply(s: GameState, kind: string, id: string, replyId: string, events: GameEvent[]) {
  const c = kind === 'wa' ? s.phone.wa[id] : kind === 'sms' ? s.phone.sms[id] : null;
  if (!c) return;
  const reply = c.replies.find(r => r.id === replyId);
  if (!reply) return;
  const before = c.messages.length;
  c.replies = [];
  const m = s.currentMission;
  if (m) MISSIONS[m].reply(makeCtx(s, m, events), kind as 'wa' | 'sms', id, replyId);
  if (c.messages.length === before) c.messages.push({ from: 'You', text: reply.label, time: gameTime(s.clock), me: true });
  c.unread = 0;
}
export function notesUpdate(s: GameState, notes: unknown) {
  if (!Array.isArray(notes)) return;
  s.phone.userNotes = notes.slice(0, 50).filter(n => n && typeof n === 'object').map((n: Record<string, unknown>) => ({
    id: String(n.id ?? '').slice(0, 40), title: String(n.title ?? '').slice(0, 120), body: String(n.body ?? '').slice(0, 4000), date: String(n.date ?? '').slice(0, 30)
  })).filter(n => n.id && !n.id.startsWith('m-')) as Note[];
}

function recordCall(s: GameState, contact: string, kind: 'incoming' | 'outgoing' | 'missed') {
  const p = PEOPLE[contact as NpcId];
  s.phone.calls.unshift({ name: p ? p.name : contact, number: p ? p.number : '', kind, time: gameTime(s.clock), t: s.clock });
  if (s.phone.calls.length > 30) s.phone.calls.length = 30;
  if (kind === 'missed') s.phone.missedUnseen++;
}

export function answerCall(s: GameState, callId: string, events: GameEvent[]) {
  const r = s.phone.ringing;
  if (!r || r.callId !== callId) return null;
  s.phone.ringing = null;
  recordCall(s, r.contact, 'incoming');
  const m = s.currentMission; if (!m) return null;
  return MISSIONS[m].call?.(makeCtx(s, m, events), 'answered', { callId }) ?? null;
}
export function declineCall(s: GameState, callId: string, events: GameEvent[], timedOut = false) {
  const r = s.phone.ringing;
  if (!r || r.callId !== callId) return;
  s.phone.ringing = null;
  recordCall(s, r.contact, 'missed');
  events.push({ type: 'call', name: timedOut ? 'missed' : 'declined' });
  const m = s.currentMission; if (!m) return;
  MISSIONS[m].call?.(makeCtx(s, m, events), 'declined', { callId });
}
export function callStarted(s: GameState, name: string, events: GameEvent[]): { lines: DialogueLine[]; callId: string } {
  const nm = String(name || '').slice(0, 60);
  const npc = (Object.keys(PEOPLE) as NpcId[]).find(k => nm.toLowerCase().includes(PEOPLE[k].name.split(' ')[0].toLowerCase()) || nm.includes(PEOPLE[k].number));
  recordCall(s, npc || nm, 'outgoing');
  const m = s.currentMission;
  const r = m && s.missions[m].status === 'active' ? MISSIONS[m].call?.(makeCtx(s, m, events), 'started', { name: nm }) : null;
  if (r) return r;
  if (npc) {
    const ctxLine = s.currentMission && s.missions[s.currentMission].status === 'active' ? 'I’m in the middle of something — come and find me in person, or message me.' : 'All quiet here. Talk soon!';
    return { callId: '', lines: [{ who: npc, text: `Hi, it’s ${PEOPLE[npc].name.split(' ')[0]}. ${ctxLine}` }] };
  }
  return { callId: '', lines: [{ who: 'narrator', text: 'The number you dialled is not available. (Calls in this simulation reach Nexus colleagues only.)' }] };
}
export function callEnded(s: GameState, callId: string, completed: boolean, events: GameEvent[]) {
  const m = s.currentMission; if (!m || !callId) return;
  MISSIONS[m].call?.(makeCtx(s, m, events), 'ended', { callId, completed: !!completed });
}

/* ---------------- derived metrics ---------------- */
const label = (v: number) => v >= 85 ? 'Good' : v >= 60 ? 'Fair' : v >= 35 ? 'Poor' : 'Critical';
export function health(s: GameState) {
  let security = 100;
  for (const d of NET) {
    const st = s.devices[d.id];
    if (st === 'compromised') security -= 16; else if (st === 'suspicious') security -= 7;
  }
  for (const c of Object.values(s.connections)) if (c.malicious && c.status === 'active' && s.missions[c.mission as MissionId]?.status === 'active') security -= 8;
  for (const a of Object.values(s.accounts)) if (a.compromised && a.status === 'active' && !a.credentialsReset && s.missions[a.mission as MissionId]?.status === 'active') security -= 6;
  let availability = 100;
  for (const d of NET) {
    const st = s.devices[d.id];
    if (st === 'isolated' || st === 'offline') availability -= d.weight;
    else if (st === 'compromised' && d.owner !== 'shared') availability -= Math.round(d.weight / 2);
  }
  for (const c of Object.values(s.connections)) if (c.critical && c.status === 'blocked') availability -= 30;
  let trust = 100;
  for (const m of MISSION_IDS) for (const p of s.missions[m].penalties) {
    if (p.kind === 'accusation') trust -= p.points * 3; else if (p.kind === 'disruption') trust -= p.points;
  }
  const clamp = (v: number) => Math.max(3, Math.min(100, Math.round(v)));
  security = clamp(security); availability = clamp(availability); trust = clamp(trust);
  return { security, availability, trust, securityLabel: label(security), availabilityLabel: label(availability), trustLabel: label(trust) };
}

/* ---------------- view models for device iframes ---------------- */
export function missionForProfile(s: GameState, p: PcProfileDef): MissionId | null {
  const cur = s.currentMission;
  if (cur && (p.missions === 'all' || p.missions.includes(cur)) && s.missions[cur].status !== 'locked') return cur;
  const list = (p.missions === 'all' ? MISSION_ORDER : p.missions).filter(m => s.missions[m].status === 'active' || s.missions[m].status === 'reported');
  return list.length ? list[list.length - 1] : null;
}

/** Per-mission overrides for shared pages (the policy library serves different evidence per case). */
const POLICY_EVIDENCE: Partial<Record<MissionId, string>> = { m2: 'e2-policy' };
export function pagesFor(s: GameState, p: PcProfileDef) {
  if (p.id !== 'soc-ws') return p.pages;
  const m = s.currentMission, ev = m && s.missions[m].status === 'active' ? POLICY_EVIDENCE[m] : undefined;
  const pages = { ...p.pages };
  if (pages['intranet.nexus.local/policies']) pages['intranet.nexus.local/policies'] = { ...pages['intranet.nexus.local/policies'], evidenceId: ev };
  return pages;
}

export function profilePayload(s: GameState, profileId: string) {
  const p = PROFILE_BY_ID[profileId];
  const snap = fsFor(s, profileId);
  return { id: p.id, name: p.name, user: p.user, role: p.role, fs: snap.fs, bin: snap.bin, apps: p.apps, fileEvidence: p.fileEvidence, pages: pagesFor(s, p), homeUrl: p.homeUrl, openApp: p.openApp, greeting: p.greeting };
}

const SEV_LABEL = { critical: 'Critical', high: 'High', medium: 'Medium', info: 'Info' } as const;
const CONN_TONE = (c: { status: string; malicious: boolean; critical: boolean }) => c.status === 'blocked' ? 'isolated' : c.malicious ? 'bad' : 'good';

export function pcViewModel(s: GameState, profileId: string) {
  const p = PROFILE_BY_ID[profileId];
  const m = missionForProfile(s, p);
  const def = m ? MISSIONS[m] : null, rt = m ? s.missions[m] : null;
  const active = !!rt && rt.status === 'active';
  const contained = !!(def && rt && def.contained(s, rt));
  const conns = Object.values(s.connections).filter(c => m && c.mission === m && rt!.status !== 'locked');
  const devices = NET.map(d => {
    const st = s.devices[d.id];
    const dc = conns.filter(c => c.from === d.id);
    const actions = d.id === 'ext' || d.id === 'soc-ws' || !active ? [] :
      st === 'isolated' ? [{ action: 'reconnect', target: d.id, label: 'Reconnect to network', confirm: `Reconnect ${d.short} to the network?` }]
        : [{ action: 'isolate', target: d.id, label: 'Isolate from network', confirm: `Isolate ${d.short} from the network?${d.critical ? ' This is a core device.' : ''}` }];
    return {
      id: d.id, name: d.name, short: d.short, kind: d.kind, role: d.role, status: st, statusLabel: STATUS_LABEL[st], x: d.x, y: d.y,
      details: [['IP address', d.ip], ['Location', ({ soc: 'Security Operations', server: 'Server Room', office: 'Employee Office', gov: 'Government Data Centre', corridor: 'External' } as const)[d.room]], ['Critical', d.critical ? 'Yes — essential service' : 'No']],
      conns: dc.map(c => ({ label: c.label, state: c.status === 'blocked' ? 'Blocked' : c.malicious ? 'Suspicious' : 'Allowed', tone: CONN_TONE(c),
        buttons: !active ? [] : c.status === 'blocked' ? [{ action: 'allow-conn', target: c.id, label: 'Allow connection' }] : [{ action: 'block-conn', target: c.id, label: 'Block connection', confirm: c.critical ? `Block ${c.label}? This is an essential service.` : '' }] })),
      actions,
      showInCentre: st !== 'normal' || (def ? d.id in def.devices : false) || d.id === 'firewall'
    };
  });
  const cut = (id: string) => s.devices[id] === 'isolated' || s.devices[id] === 'offline';
  const links = BASE_LINKS.map(([a, b]) => ({ a, b, state: cut(a) || cut(b) ? 'cut' : s.devices[b] === 'compromised' ? 'bad' : 'ok', label: '' }));
  for (const c of conns) {
    if (c.from === 'emp-pc-02' || c.from === 'emp-pc-03' || c.from === 'gov-data' || c.from === 'grid-mon' || c.from === 'vpn') {
      if (c.critical) continue;
      links.push({ a: c.from, b: 'ext', state: c.status === 'blocked' ? 'blocked' : c.malicious ? 'bad' : 'ok', label: c.status === 'blocked' ? 'blocked' : c.malicious ? 'suspicious' : '' });
    }
  }
  const h = health(s);
  const objective = !def || !rt ? 'No active incident. Explore the office and talk to Alex.' : rt.status === 'reported' ? 'Report submitted. Talk to Alex for your review.' : def.objective(s, rt);
  const accounts = Object.values(s.accounts).filter(a => a.mission === 'all' || a.mission === m).map(a => ({
    name: a.name, user: a.user, mfa: a.mfa ? 'On' : 'Off',
    status: a.status === 'active' ? (a.compromised && !a.credentialsReset ? 'Active · at risk' : 'Active') : a.status === 'disabled' ? 'Disabled' : 'Restricted',
    tone: a.status === 'active' ? (a.compromised && !a.credentialsReset ? 'bad' : 'good') : a.status === 'disabled' ? 'offline' : 'warn'
  }));
  return {
    mission: def && rt ? { title: `${def.codename} — ${def.title}`, status: rt.status, statusLabel: rt.status === 'reported' ? 'Reported' : contained ? 'Contained' : 'Active incident', tone: rt.status === 'reported' || contained ? 'good' : 'bad', objective }
      : { title: 'Monitoring', status: 'idle', statusLabel: 'No incident', tone: 'neutral', objective },
    health: h,
    alerts: def && rt && active ? def.alerts(s, rt).map(a => ({ ...a, sevLabel: SEV_LABEL[a.sev] })) : [],
    devices, links,
    records: def && rt ? def.records(s, rt).filter(r => !p.recordFilter || p.recordFilter(r)) : [],
    controls: def && rt && active ? def.controls(s, rt, profileId) : [],
    backups: def && rt && def.backups ? def.backups(s, rt) : [],
    software: def && rt && def.software ? def.software(s, rt) : { installed: [], packages: [], history: [], notices: [] },
    report: def && rt && p.apps.includes('report') ? {
      missionId: m, title: `${def.codename} — ${def.title}`, submitted: rt.status === 'reported', score: rt.score?.total ?? 0, incidentActive: !contained,
      options: { ...REPORT_OPTIONS, measures: def.measures },
      evidence: Object.keys(rt.evidence).sort((a, b) => rt.evidence[a] - rt.evidence[b]).map(id => ({ id, title: EVIDENCE_BY_ID[id]?.title ?? id, source: EVIDENCE_BY_ID[id]?.source ?? '' })),
      actions: rt.actions.map(a => a.label)
    } : null,
    collected: rt ? Object.keys(rt.evidence) : [],
    accounts
  };
}

/* ---------------- phone view model (HTML-escaped: the templates insert raw HTML) ---------------- */
export const escHtml = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const PHONE_PHOTOS = [
  { id: 'p1', url: photo('#0f766e', '#1e3a8a', 'Nexus HQ — team day') },
  { id: 'p2', url: photo('#7c3aed', '#db2777', 'Substation tour') },
  { id: 'p3', url: photo('#ea580c', '#b45309', 'Wind farm visit') },
  { id: 'p4', url: photo('#334155', '#0f172a', 'Server room B') }
];

export function phoneViewModel(s: GameState) {
  const e = escHtml;
  const wa = Object.values(s.phone.wa).sort((a, b) => b.updated - a.updated).map(c => {
    const last = c.messages[c.messages.length - 1];
    return { id: c.id, name: e(c.name), avatar: e(c.avatar), time: last ? e(last.time) : '', unread: c.unread,
      lastMsg: last ? e((last.me ? 'You: ' : c.id === 'wa-team' ? last.from + ': ' : '') + last.text) : '',
      messages: c.messages.map(m => ({ sender: e(m.me ? 'You' : m.from), text: e(m.text), time: e(m.time), isMe: m.me })) };
  });
  const sms = Object.values(s.phone.sms).sort((a, b) => b.updated - a.updated).map(t => ({
    id: t.id, contactName: e(t.name), phoneNumber: e(t.number), initial: e(t.initial), color: t.color, unread: t.unread > 0,
    messages: t.messages.map(m => ({ role: m.me ? 'sent' : 'received', text: e(m.text), time: e(m.time) }))
  }));
  const contacts = Object.values(PEOPLE).map(p => ({ id: p.id, name: e(p.name), number: e(p.number), initial: e(p.initial), color: p.color }));
  const def = currentDef(s), rt = s.currentMission ? s.missions[s.currentMission] : null;
  const notes: { id: string; title: string; body: string; date: string }[] = [];
  if (def && rt) {
    const ev = Object.keys(rt.evidence).map(id => '• ' + (EVIDENCE_BY_ID[id]?.title ?? id));
    notes.push({ id: 'm-case', title: e(`Case notes — ${def.title}`), body: e(`Objective: ${rt.status === 'reported' ? 'Report submitted — see Alex.' : def.objective(s, rt)}\n\nEvidence collected (${ev.length}):\n${ev.join('\n') || '—'}`), date: 'Auto' });
  }
  for (const m of MISSION_ORDER) {
    const r = s.missions[m];
    if (r.status === 'reported' && r.score) notes.push({ id: `m-score-${m}`, title: e(`${MISSIONS[m].title} — ${r.score.total}/100`), body: e(MISSIONS[m].inspiration.title), date: 'Report' });
  }
  for (const n of s.phone.userNotes) notes.push({ id: e(n.id), title: e(n.title), body: e(n.body), date: e(n.date) });
  const recents = s.phone.calls.map(c => {
    const p = Object.values(PEOPLE).find(x => x.name === c.name);
    const arrow = c.kind === 'incoming' ? '↙ Incoming' : c.kind === 'outgoing' ? '↗ Outgoing' : '↙ Missed';
    return [e(c.name), e(c.number), p?.color ?? '#64748b', e(p?.initial ?? '?'), `${arrow} · ${e(c.time)}`, c.kind === 'missed' ? 'color:var(--danger);' : ''];
  });
  const replies = { wa: {} as Record<string, Reply[]>, sms: {} as Record<string, Reply[]> };
  for (const c of Object.values(s.phone.wa)) if (c.replies.length) replies.wa[c.id] = c.replies;
  for (const t of Object.values(s.phone.sms)) if (t.replies.length) replies.sms[t.id] = t.replies;
  const badges = {
    whatsapp: Object.values(s.phone.wa).reduce((a, c) => a + c.unread, 0),
    messages: Object.values(s.phone.sms).reduce((a, c) => a + c.unread, 0),
    phone: s.phone.missedUnseen
  };
  return { wa, sms, contacts, notes, photos: PHONE_PHOTOS, recents, badges, replies };
}

export const phoneBadgeTotal = (s: GameState) =>
  Object.values(s.phone.wa).reduce((a, c) => a + c.unread, 0) + Object.values(s.phone.sms).reduce((a, c) => a + c.unread, 0) + s.phone.missedUnseen;

/** Room → alert level for the mini-map / HUD (labels, never colour alone). */
export function roomAlerts(s: GameState) {
  const out: Record<string, 'alert' | 'warn' | 'ok'> = { soc: 'ok', server: 'ok', office: 'ok', gov: 'ok' };
  for (const d of NET) {
    if (d.room === 'corridor') continue;
    const st = s.devices[d.id];
    if (st === 'compromised') out[d.room] = 'alert';
    else if (st === 'suspicious' && out[d.room] !== 'alert') out[d.room] = 'warn';
  }
  return out;
}

export function objectiveText(s: GameState) {
  if (!s.started) return '';
  if (s.finished) return 'All incidents closed. Talk to Alex for your performance report.';
  const def = currentDef(s), rt = s.currentMission ? s.missions[s.currentMission] : null;
  if (!def || !rt) return 'Look around the office and meet your colleagues. Your SOC workstation is in the Security Operations Room (top left).';
  if (rt.status === 'reported') {
    const next = MISSION_ORDER[MISSION_ORDER.indexOf(rt.id) + 1];
    return next ? 'Report submitted. Talk to Alex for your review — the next incident may arrive at any moment.' : 'Report submitted. Talk to Alex for your review.';
  }
  return def.objective(s, rt);
}
export function hintText(s: GameState) {
  const rt = activeRt(s); if (!rt) return 'Walk to Alex (Security Operations Room, top left) and press E.';
  return MISSIONS[rt.id].hint(s, rt);
}

/** Summary used by the final report. */
export function finalTotals(s: GameState) {
  const per = MISSION_ORDER.map(m => ({ id: m, def: MISSIONS[m], rt: s.missions[m], total: s.missions[m].score?.total ?? 0 }));
  return { per, total: per.reduce((a, p) => a + p.total, 0), max: per.length * 100 };
}
