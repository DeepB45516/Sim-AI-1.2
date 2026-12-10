export type MissionId = 'm1' | 'm2' | 'm3';
export const MISSION_IDS: MissionId[] = ['m1', 'm2', 'm3'];

export type DeviceStatus = 'normal' | 'compromised' | 'suspicious' | 'offline' | 'isolated' | 'protected';
export type Tone = 'good' | 'bad' | 'warn' | 'info';
export type RoomId = 'soc' | 'server' | 'office' | 'gov' | 'corridor'
  | 'meeting' | 'comms' | 'cafe' | 'storage' | 'hr' | 'power' | 'lobby';

export interface EvidenceDef {
  id: string;
  mission: MissionId;
  title: string;
  description: string;
  source: string;
  /** hidden from the player-facing UI */
  relevance: 'key' | 'supporting' | 'irrelevant';
  supporting: string;
  image?: string;
}

export interface ActionLog { key: string; label: string; tone: Tone; feedback: string; t: number }
export type PenaltyKind = 'harm' | 'disruption' | 'accusation' | 'evidence' | 'unsafe';
export interface Penalty { id: string; points: number; text: string; kind: PenaltyKind }

export interface ReportSubmission {
  actor: string; motivation: string; classification: string; vector: string; trend: string;
  evidence: string[]; measures: string[]; notes: string; t: number;
}

export interface ScoreLine { key: string; label: string; points: number; max: number; note: string; correct?: boolean }
export interface ScoreResult {
  total: number;
  lines: ScoreLine[];
  deductions: { text: string; points: number }[];
  feedback: { tone: Tone; text: string }[];
  correct: Record<'actor' | 'motivation' | 'classification' | 'vector' | 'trend', boolean>;
  defense: number; defenseMax: number;
  evidence: number; evidenceMax: number;
}

export interface MissionRuntime {
  id: MissionId;
  status: 'locked' | 'available' | 'active' | 'reported';
  startedAt: number;
  flags: Record<string, string | number | boolean>;
  evidence: Record<string, number>;
  actions: ActionLog[];
  penalties: Penalty[];
  opened: string[];
  talked: Record<string, number>;
  report?: ReportSubmission;
  score?: ScoreResult;
}

export interface PhoneMsg { from: string; text: string; time: string; me: boolean }
export interface Reply { id: string; label: string }
export interface WaChat { id: string; name: string; avatar: string; unread: number; messages: PhoneMsg[]; replies: Reply[]; updated: number; number: string }
export interface SmsThread { id: string; name: string; number: string; initial: string; color: string; unread: number; messages: PhoneMsg[]; replies: Reply[]; updated: number }
export interface CallRecord { name: string; number: string; kind: 'incoming' | 'outgoing' | 'missed'; time: string; t: number }
export interface Note { id: string; title: string; body: string; date: string }
export interface PendingCall { callId: string; contact: string; at: number }

export interface PhoneState {
  wa: Record<string, WaChat>;
  sms: Record<string, SmsThread>;
  calls: CallRecord[];
  missedUnseen: number;
  userNotes: Note[];
  /** callId waiting to ring (set by mission engine) */
  ringing: PendingCall | null;
  /** contact id -> callId the player should call back */
  callbacks: Record<string, string>;
  /** call scripts already completed */
  callsDone: string[];
}

export interface HudNotification { id: string; icon: string; title: string; text: string; app: 'whatsapp' | 'messages' | 'phone' | 'notes' | 'system'; chatId?: string; t: number }

export interface Settings {
  music: number; sfx: number; muted: boolean;
  reducedMotion: boolean;
  displayMode: 'auto' | 'mobile' | 'ipad';
  controls: 'auto' | 'touch' | 'keyboard';
  hints: boolean; timers: boolean;
  /** spoken character voices (browser speech synthesis) and the player's own voice */
  voices: boolean; playerVoice: 'female' | 'male';
  /** yellow guide path to the next objective */
  guide: boolean;
}

export interface AccountState {
  id: string; name: string; user: string; role: string; mission: MissionId | 'all';
  status: 'active' | 'disabled' | 'restricted';
  mfa: boolean; credentialsReset: boolean; sessionsRevoked: boolean; compromised: boolean;
}

export interface ConnectionState { id: string; label: string; from: string; status: 'active' | 'blocked'; malicious: boolean; critical: boolean; mission: MissionId | 'all' }

export interface FsSnapshot { fs: unknown; bin: unknown[] }

export interface TimelineEvent { id: string; at: number }

export interface GameState {
  version: number;
  started: boolean;
  introDone: boolean;
  finished: boolean;
  clock: number;
  currentMission: MissionId | null;
  missions: Record<MissionId, MissionRuntime>;
  player: { x: number; y: number; dir: Dir };
  devices: Record<string, DeviceStatus>;
  accounts: Record<string, AccountState>;
  connections: Record<string, ConnectionState>;
  pcFs: Record<string, FsSnapshot>;
  phone: PhoneState;
  notifications: HudNotification[];
  timeline: TimelineEvent[];
  seen: Record<string, boolean>;
  settings: Settings;
}

export type Dir = 'up' | 'down' | 'left' | 'right';

export interface Option { id: string; label: string }

export interface ControlButton { action: string; target?: string; label: string; confirm?: string; disabled?: boolean; primary?: boolean }
export interface ControlItem { title: string; desc?: string; state?: string; tone?: string; buttons: ControlButton[] }
export interface ControlGroup { group: string; desc?: string; items: ControlItem[] }

export interface AccessRecord { id: string; time: string; user: string; device: string; activity: string; source: string; status: string; tone: 'good' | 'warn' | 'bad' | 'neutral' }
export interface Alert { sev: 'critical' | 'high' | 'medium' | 'info'; text: string; time: string; source?: string }

export interface ActionResult { ok: boolean; tone: Tone; title: string; message: string }
