/* Parent side of the iframe bridge.
 * - each iframe gets a random session id (sid) in its URL hash
 * - inbound messages must come from that iframe's window, carry the sid,
 *   use an allowlisted type and pass a per-type schema check
 * - the parent game stays authoritative: messages are requests, never state */

export const OUTBOUND_TYPES = ['LOAD_DEVICE_PROFILE', 'SYNC_GAME_STATE', 'SYNC_PHONE', 'OPEN_APPLICATION', 'NEW_NOTIFICATION', 'NEW_MESSAGE',
  'INCOMING_CALL', 'ACCEPT_CALL', 'DECLINE_CALL', 'CALL_SCRIPT', 'ACTION_RESULT', 'SETTINGS', 'CLOSE_OVERLAYS'] as const;
export type OutboundType = typeof OUTBOUND_TYPES[number];

const str = (v: unknown, max = 200) => typeof v === 'string' && v.length <= max;
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Allowlist of messages a device may send, each with a schema check. */
export const INBOUND_SCHEMAS: Record<string, (p: Record<string, unknown>) => boolean> = {
  DEVICE_READY: (p) => str(p.kind, 10),
  DEFENSE_ACTION: (p) => str(p.action, 40) && str(p.target ?? '', 60),
  EVIDENCE_COLLECTED: (p) => str(p.evidenceId, 60),
  FILE_OPENED: (p) => str(p.path, 200),
  FS_CHANGED: (p) => obj(p.fs) && Array.isArray(p.bin),
  INCIDENT_REPORT_SUBMITTED: (p) => str(p.missionId, 4) && ['actor', 'motivation', 'classification', 'vector', 'trend'].every(k => str(p[k], 40))
    && Array.isArray(p.evidence) && Array.isArray(p.measures) && str(p.notes ?? '', 2000),
  PHONE_READ: (p) => str(p.kind, 6) && str(p.id ?? '', 60),
  PHONE_TEXT: (p) => str(p.kind, 4) && str(p.id, 60) && str(p.text, 400),
  PHONE_REPLY: (p) => str(p.kind, 4) && str(p.id, 60) && str(p.replyId, 40),
  NOTES_UPDATE: (p) => Array.isArray(p.notes) && p.notes.length <= 60,
  CALL_ANSWERED: (p) => str(p.callId, 60),
  CALL_DECLINED: (p) => str(p.callId, 60),
  CALL_STARTED: (p) => str(p.name, 80),
  CALL_ENDED: (p) => str(p.callId ?? '', 60)
};

export interface BridgeMessage { type: string; payload: Record<string, unknown> }

/** Pure validation, exported for unit tests. */
export function validateInbound(data: unknown, sid: string, sourceOk: boolean): BridgeMessage | null {
  if (!sourceOk || !obj(data)) return null;
  if (data.__cybodude !== 1 || data.sid !== sid || typeof data.type !== 'string') return null;
  const check = INBOUND_SCHEMAS[data.type];
  const payload = obj(data.payload) ? data.payload : {};
  if (!check) return null;
  try { if (!check(payload)) return null; } catch { return null; }
  return { type: data.type, payload };
}

export function newSid() {
  const a = new Uint8Array(12);
  (globalThis.crypto || ({} as Crypto)).getRandomValues?.(a);
  return Array.from(a, b => b.toString(16).padStart(2, '0')).join('') || String(Math.random()).slice(2);
}

export function templateUrl(kind: 'pc' | 'mobile' | 'ipad', sid: string, profile = '') {
  const base = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './';
  const po = typeof location !== 'undefined' ? location.origin : '';
  return `${base}templates/integrated/${kind}.html#sid=${encodeURIComponent(sid)}&po=${encodeURIComponent(po)}&profile=${encodeURIComponent(profile)}`;
}

export class DeviceBridge {
  readonly sid = newSid();
  private iframe: HTMLIFrameElement | null = null;
  private listener = (e: MessageEvent) => {
    const msg = validateInbound(e.data, this.sid, !!this.iframe && e.source === this.iframe.contentWindow);
    if (msg) this.handler(msg.type, msg.payload);
  };
  private listening = false;
  constructor(private handler: (type: string, payload: Record<string, unknown>) => void) {}
  /** Start accepting messages (idempotent; safe with React StrictMode double effects). */
  start() { if (!this.listening) { window.addEventListener('message', this.listener); this.listening = true; } }
  attach(iframe: HTMLIFrameElement | null) { if (iframe) this.iframe = iframe; }
  send(type: OutboundType, payload: unknown = {}) {
    const w = this.iframe?.contentWindow;
    // sandboxed iframes have an opaque origin, so '*' is the only usable targetOrigin;
    // the message is delivered to this specific window and scoped by sid.
    if (w) w.postMessage({ __cybodude: 1, sid: this.sid, type, payload }, '*');
  }
  stop() { window.removeEventListener('message', this.listener); this.listening = false; }
}
