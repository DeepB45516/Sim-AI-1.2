import type {
  AccessRecord, AccountState, ActionResult, Alert, ConnectionState, ControlGroup, DeviceStatus, EvidenceDef,
  GameState, MissionId, MissionRuntime, Option, PenaltyKind, Reply, RoomId, Tone
} from '../types';

export type NpcId = 'alex' | 'david' | 'sarah' | 'ryan' | 'marcus' | 'james';

export interface GameEvent {
  type: 'sfx' | 'toast' | 'evidence' | 'fx' | 'missionReported' | 'missionStart' | 'final' | 'ring' | 'call' | 'fs';
  name?: string; text?: string; tone?: Tone; title?: string; target?: string; mission?: MissionId; payload?: unknown;
}

/** Mutable working context handed to mission code. All changes are committed atomically. */
export interface Ctx {
  s: GameState;
  rt: MissionRuntime;
  mission: MissionId;
  time(): string;
  /** returns false if this action key was already logged (prevents repeat scoring) */
  log(key: string, label: string, tone: Tone, feedback: string): boolean;
  penalty(id: string, points: number, text: string, kind: PenaltyKind): void;
  flag<T extends string | number | boolean>(k: string): T | undefined;
  set(k: string, v: string | number | boolean): void;
  device(id: string): DeviceStatus;
  setDevice(id: string, st: DeviceStatus): void;
  account(id: string): AccountState;
  conn(id: string): ConnectionState;
  wa(chatId: string, from: string, text: string, replies?: Reply[]): void;
  sms(threadId: string, from: string, text: string, replies?: Reply[]): void;
  me(kind: 'wa' | 'sms', id: string, text: string): void;
  notify(icon: string, title: string, text: string, app: 'whatsapp' | 'messages' | 'phone' | 'notes' | 'system', chatId?: string): void;
  schedule(id: string, delayMs: number): void;
  unschedule(prefix: string): void;
  collect(evId: string): boolean;
  has(...evIds: string[]): boolean;
  fs(profile: string, mut: (root: FsDir) => void): void;
  emit(e: GameEvent): void;
  result(ok: boolean, tone: Tone, title: string, message: string): ActionResult;
}

export interface FsDir { type: 'dir'; c: Record<string, FsNode> }
export interface FsFile { type: 'file'; d: string; m: number }
export type FsNode = FsDir | FsFile;

export interface PcPage { title: string; short?: string; site?: string; html: string; evidenceId?: string }
export interface PcProfileDef {
  id: string; name: string; user: string; role: string; room: RoomId;
  label: string; greeting: string;
  apps: string[];
  missions: MissionId[] | 'all';
  /** builds the starting file system for this computer */
  fs: () => FsDir;
  fileEvidence: Record<string, string>;
  pages: Record<string, PcPage>;
  homeUrl?: string;
  openApp?: string;
  deviceId: string;
  /** limits Access Records shown on this computer (e.g. an employee PC only shows its own user) */
  recordFilter?: (r: AccessRecord) => boolean;
}

/** Where the guide path leads: 'npc:<id>', 'pc:<profile>', 'panel:<id>', 'phone', or several (the nearest is used). */
export type GuideTarget = string | string[] | null;
export interface MissionStep {
  id: string;
  objective: string;
  /** first-level hint (shown on request or after a while) */
  hint: string | ((s: GameState, rt: MissionRuntime) => string);
  /** second-level hint: exactly what to do once there */
  how?: string;
  target: GuideTarget | ((s: GameState, rt: MissionRuntime) => GuideTarget);
  done(s: GameState, rt: MissionRuntime): boolean;
}
export interface DialogueLine { who: NpcId | 'player' | 'narrator'; text: string }
export interface DialogueChoice { id: string; label: string }
export interface DialogueNode { lines: DialogueLine[]; choices?: DialogueChoice[] }

export interface ReportKey { actor: string; motivation: string; classification: string; vector: string; trend: string }
export interface DefenseGoal { id: string; label: string; points: number; done: (s: GameState, rt: MissionRuntime) => number /* 0..1 */; tip: string }
export interface KeyGroup { id: string; label: string; ids: string[] }

export interface BackupView { id: string; label: string; time: string; source: string; size: string; status: string; tone: string; note?: string; buttons: { action: string; target?: string; label: string; confirm?: string; disabled?: boolean }[] }
export interface SoftwareView {
  installed: { id: string; name: string; version: string; system: string; status: string; tone: string; verify: string; vtone: string; buttons: BackupView['buttons'] }[];
  packages: { id: string; name: string; version: string; source: string; hash?: string; status: string; tone: string; buttons: BackupView['buttons'] }[];
  history: { time: string; text: string }[];
  notices: { title: string; from: string; body: string; time: string; evidenceId?: string }[];
}

export interface MissionDef {
  id: MissionId;
  title: string;
  codename: string;
  inspiration: { title: string; text: string };
  sections: { id: string; text: string }[];
  incidentRoom: RoomId;
  devices: Record<string, DeviceStatus>;
  evidence: EvidenceDef[];
  keyGroups: KeyGroup[];
  answers: ReportKey;
  partial: Partial<Record<keyof ReportKey, Record<string, number>>>;
  explain: Partial<Record<keyof ReportKey, Record<string, string>>>;
  measures: Option[];
  goodMeasures: string[];
  badMeasures: string[];
  goals: DefenseGoal[];
  start(ctx: Ctx): void;
  event(ctx: Ctx, id: string): void;
  /** The guided flow: ordered steps; the first unfinished one is the current objective. */
  steps: MissionStep[];
  objective(s: GameState, rt: MissionRuntime): string;
  hint(s: GameState, rt: MissionRuntime): string;
  contained(s: GameState, rt: MissionRuntime): boolean;
  action(ctx: Ctx, action: string, target: string, profile: string): ActionResult | null;
  controls(s: GameState, rt: MissionRuntime, profile: string): ControlGroup[];
  records(s: GameState, rt: MissionRuntime): AccessRecord[];
  alerts(s: GameState, rt: MissionRuntime): Alert[];
  backups?(s: GameState, rt: MissionRuntime): BackupView[];
  software?(s: GameState, rt: MissionRuntime): SoftwareView;
  /** evidence-preservation flag names checked by the scoring engine */
  preserveFlag: string;
  dialogue(npc: NpcId, s: GameState, rt: MissionRuntime): DialogueNode | null;
  choose(ctx: Ctx, npc: NpcId, choice: string): DialogueNode | null;
  reply(ctx: Ctx, kind: 'wa' | 'sms', chatId: string, replyId: string): void;
  onFile?(ctx: Ctx, profile: string, path: string): void;
  onFsChange?(ctx: Ctx, profile: string, exists: (path: string) => boolean): void;
  call?(ctx: Ctx, kind: 'answered' | 'declined' | 'ended' | 'started', info: { callId?: string; name?: string; completed?: boolean }): { lines: DialogueLine[]; callId: string } | null;
  onReported?(ctx: Ctx): void;
}
