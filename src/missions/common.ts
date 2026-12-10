import type { AccountState, ConnectionState, DeviceStatus, MissionId, Option, RoomId } from '../types';
import type { FsDir, FsFile, MissionStep, NpcId } from './types';
import type { GameState, MissionRuntime } from '../types';

/* ---------------- Guided steps ---------------- */
export const currentStep = (steps: MissionStep[], s: GameState, rt: MissionRuntime) => steps.find(st => !st.done(s, rt)) ?? steps[steps.length - 1];
export const stepHint = (st: MissionStep, s: GameState, rt: MissionRuntime) => typeof st.hint === 'function' ? st.hint(s, rt) : st.hint;
export const REVIEW_TEXT = 'Incident closed. Talk to Alex for your review.';

/* ---------------- Network inventory (shared by every mission) ---------------- */
export interface NetDevice {
  id: string; name: string; short: string; kind: string; role: string; ip: string;
  x: number; y: number; owner: MissionId | 'shared'; weight: number; room: RoomId; critical?: boolean;
}
export const NET: NetDevice[] = [
  { id: 'ext', name: 'Internet', short: 'Internet', kind: 'External', role: 'Public internet and partner networks.', ip: '—', x: 50, y: 8, owner: 'shared', weight: 0, room: 'corridor' },
  { id: 'firewall', name: 'Perimeter Firewall FW-01', short: 'Firewall FW-01', kind: 'Network security', role: 'Filters all traffic entering and leaving Nexus.', ip: '10.0.0.1', x: 50, y: 26, owner: 'shared', weight: 40, room: 'server', critical: true },
  { id: 'vpn', name: 'VPN Gateway VPN-GW-01', short: 'VPN-GW-01', kind: 'Remote access', role: 'Remote access for staff and contractors.', ip: '10.0.0.5', x: 82, y: 26, owner: 'shared', weight: 12, room: 'server' },
  { id: 'router', name: 'Core Router RT-01', short: 'Core Router', kind: 'Network', role: 'Connects every internal network segment.', ip: '10.0.0.254', x: 50, y: 44, owner: 'shared', weight: 45, room: 'server', critical: true },
  { id: 'soc-ws', name: 'SOC Workstation SOC-WS-01', short: 'SOC-WS-01', kind: 'Workstation', role: 'Security Operations workstation (you).', ip: '10.10.1.10', x: 16, y: 44, owner: 'shared', weight: 6, room: 'soc' },
  { id: 'fin-srv', name: 'Finance Server FIN-SRV-01', short: 'FIN-SRV-01', kind: 'Server', role: 'Finance file share: payroll, supplier payments, reports.', ip: '10.20.5.14', x: 10, y: 66, owner: 'm1', weight: 12, room: 'server' },
  { id: 'file-srv', name: 'File Server FILE-SRV-02', short: 'FILE-SRV-02', kind: 'Server', role: 'Company-wide file shares and project folders.', ip: '10.20.5.15', x: 28, y: 66, owner: 'm1', weight: 14, room: 'server' },
  { id: 'backup-srv', name: 'Backup Vault BKP-VAULT-01', short: 'BKP-VAULT-01', kind: 'Backup storage', role: 'Nightly backups with an offline copy.', ip: '10.20.9.2', x: 46, y: 66, owner: 'm1', weight: 6, room: 'server' },
  { id: 'gov-data', name: 'Government Data Server GOV-DATA-01', short: 'GOV-DATA-01', kind: 'Server', role: 'Citizen permit records shared with the regional government.', ip: '10.40.1.20', x: 64, y: 66, owner: 'm3', weight: 12, room: 'gov' },
  { id: 'grid-mon', name: 'Grid Monitoring GRID-MON-02', short: 'GRID-MON-02', kind: 'Critical infrastructure', role: 'Live telemetry for 40,000 homes — must stay online.', ip: '10.40.2.8', x: 82, y: 66, owner: 'm3', weight: 40, room: 'gov', critical: true },
  { id: 'emp-pc-01', name: 'Sarah’s PC EMP-PC-01', short: 'EMP-PC-01', kind: 'Workstation', role: 'Sarah Khan — Project coordinator.', ip: '10.30.1.21', x: 10, y: 88, owner: 'm2', weight: 4, room: 'office' },
  { id: 'emp-pc-02', name: 'Ryan’s PC EMP-PC-02', short: 'EMP-PC-02', kind: 'Workstation', role: 'Ryan Patel — Finance analyst (audit liaison).', ip: '10.30.1.22', x: 28, y: 88, owner: 'm2', weight: 4, room: 'office' },
  { id: 'emp-pc-03', name: 'Marcus’s PC EMP-PC-03', short: 'EMP-PC-03', kind: 'Workstation', role: 'Marcus Hale — Grid resilience analyst (Project Lantern).', ip: '10.30.1.23', x: 46, y: 88, owner: 'm2', weight: 4, room: 'office' },
  { id: 'hr-app', name: 'HR Application HR-APP-01', short: 'HR-APP-01', kind: 'Server', role: 'Human resources system.', ip: '10.40.3.4', x: 82, y: 88, owner: 'm3', weight: 6, room: 'gov' },
  { id: 'gov-term', name: 'Government Security Terminal GOV-TERM-01', short: 'GOV-TERM-01', kind: 'Workstation', role: 'Liaison security terminal.', ip: '10.40.1.5', x: 64, y: 88, owner: 'shared', weight: 3, room: 'gov' }
];
export const NET_BY_ID: Record<string, NetDevice> = Object.fromEntries(NET.map(d => [d.id, d]));
export const BASE_LINKS: [string, string][] = [
  ['ext', 'firewall'], ['ext', 'vpn'], ['firewall', 'router'], ['vpn', 'router'], ['router', 'soc-ws'],
  ['router', 'fin-srv'], ['router', 'file-srv'], ['router', 'backup-srv'], ['router', 'gov-data'], ['router', 'grid-mon'],
  ['router', 'emp-pc-01'], ['router', 'emp-pc-02'], ['router', 'emp-pc-03'], ['router', 'hr-app'], ['router', 'gov-term']
];
export const initialDevices = (): Record<string, DeviceStatus> => Object.fromEntries(NET.map(d => [d.id, 'normal' as DeviceStatus]));

export const STATUS_LABEL: Record<DeviceStatus, string> = {
  normal: 'Normal', compromised: 'Compromised', suspicious: 'Suspicious', offline: 'Offline', isolated: 'Isolated', protected: 'Protected'
};

/* ---------------- Accounts & external connections ---------------- */
export const initialAccounts = (): Record<string, AccountState> => {
  const a = (id: string, name: string, role: string, mission: MissionId | 'all', extra: Partial<AccountState> = {}): AccountState =>
    ({ id, name, user: id, role, mission, status: 'active', mfa: true, credentialsReset: false, sessionsRevoked: false, compromised: false, ...extra });
  return Object.fromEntries([
    a('a.reyes', 'Alex Reyes', 'Security manager', 'all'),
    a('d.osei', 'David Osei', 'System engineer', 'all'),
    a('j.morris', 'Jordan Morris', 'Former contractor (contract ended 14 days ago)', 'm1', { mfa: false }),
    a('s.khan', 'Sarah Khan', 'Project coordinator', 'm2'),
    a('r.patel', 'Ryan Patel', 'Finance analyst — audit liaison', 'm2'),
    a('m.hale', 'Marcus Hale', 'Grid resilience analyst (Project Lantern)', 'm2'),
    a('svc-netpulse', 'NetPulse service account', 'Monitoring software service account', 'm3'),
    a('j.okafor', 'James Okafor', 'Government liaison officer', 'all')
  ].map(x => [x.id, x]));
};

export const initialConnections = (): Record<string, ConnectionState> => {
  const c = (id: string, label: string, from: string, mission: MissionId, malicious: boolean, critical = false): ConnectionState => ({ id, label, from, status: 'active', malicious, critical, mission });
  return Object.fromEntries([
    c('c-m1-vpn', 'Remote session j.morris ⇐ 203.0.113.77', 'vpn', 'm1', true),
    c('c-m2-cloud', 'Upload → cloudbox.example (personal storage)', 'emp-pc-03', 'm2', true),
    c('c-m2-audit', 'Transfer → audit.kestrel-assurance.example', 'emp-pc-02', 'm2', false),
    c('c-m3-c2', 'Beacon → cdn-telemetry-sync.example', 'gov-data', 'm3', true),
    c('c-m3-c2b', 'Beacon → cdn-telemetry-sync.example', 'grid-mon', 'm3', true),
    c('c-m3-grid', 'Telemetry → grid-ops.nexus-energy.example (essential)', 'grid-mon', 'm3', false, true)
  ].map(x => [x.id, x]));
};

/* ---------------- People ---------------- */
export interface Person { id: NpcId; name: string; role: string; number: string; color: string; avatar: string; initial: string }
export const PEOPLE: Record<NpcId, Person> = {
  alex: { id: 'alex', name: 'Alex Reyes', role: 'Security Manager', number: '+1 (555) 010-4410', color: '#0f9d8a', avatar: '🛡️', initial: 'A' },
  david: { id: 'david', name: 'David Osei', role: 'System Engineer', number: '+1 (555) 010-4422', color: '#2563eb', avatar: '🖥️', initial: 'D' },
  sarah: { id: 'sarah', name: 'Sarah Khan', role: 'Project Coordinator', number: '+1 (555) 010-4431', color: '#db2777', avatar: '📋', initial: 'S' },
  ryan: { id: 'ryan', name: 'Ryan Patel', role: 'Finance Analyst', number: '+1 (555) 010-4437', color: '#ea580c', avatar: '📊', initial: 'R' },
  marcus: { id: 'marcus', name: 'Marcus Hale', role: 'Grid Resilience Analyst', number: '+1 (555) 010-4449', color: '#7c3aed', avatar: '⚡', initial: 'M' },
  james: { id: 'james', name: 'James Okafor', role: 'Government Liaison Officer', number: '+1 (555) 010-4460', color: '#b45309', avatar: '🏛️', initial: 'J' }
};

/* ---------------- Report options (shared; answers are kept in mission files) ---------------- */
export const REPORT_OPTIONS: Record<'actor' | 'motivation' | 'classification' | 'vector' | 'trend', Option[]> = {
  actor: [
    { id: 'script-kiddie', label: 'Unskilled opportunistic hacker' },
    { id: 'hacktivist', label: 'Hacktivist group' },
    { id: 'organized', label: 'Organized cybercriminal group' },
    { id: 'insider-malicious', label: 'Intentional (malicious) insider' },
    { id: 'insider-negligent', label: 'Negligent insider (accidental)' },
    { id: 'nation-state', label: 'Nation-state-sponsored group' },
    { id: 'terrorist', label: 'Cyber terrorist group' }
  ],
  motivation: [
    { id: 'financial', label: 'Financial gain' },
    { id: 'ideological', label: 'Ideological / personal conviction' },
    { id: 'espionage', label: 'Intelligence gathering (espionage)' },
    { id: 'disruption', label: 'Disruption or sabotage' },
    { id: 'revenge', label: 'Personal revenge / grievance' },
    { id: 'fame', label: 'Fame or thrill-seeking' }
  ],
  classification: [
    { id: 'cybercrime', label: 'Cybercrime' },
    { id: 'cyber-espionage', label: 'Cyber espionage (state-sponsored)' },
    { id: 'cyber-warfare', label: 'Cyber warfare' },
    { id: 'cyber-terrorism', label: 'Cyber terrorism' },
    { id: 'insider-disclosure', label: 'Unauthorized information disclosure (insider incident)' },
    { id: 'hacktivism', label: 'Hacktivism' }
  ],
  vector: [
    { id: 'phishing', label: 'Phishing email' },
    { id: 'vpn-creds', label: 'Compromised VPN / remote-access credentials' },
    { id: 'usb', label: 'Malicious USB device' },
    { id: 'misuse', label: 'Misuse of legitimate access privileges' },
    { id: 'supply-chain', label: 'Software supply chain compromise' },
    { id: 'web-vuln', label: 'Unpatched public web application' },
    { id: 'vishing', label: 'Social engineering phone call' }
  ],
  trend: [
    { id: 'ransomware', label: 'Ransomware & digital extortion' },
    { id: 'insider', label: 'Insider threats & data exfiltration' },
    { id: 'supply-chain', label: 'Supply chain attacks & advanced persistent threats (APTs)' },
    { id: 'deepfake', label: 'AI-generated deepfakes & voice cloning' },
    { id: 'iot', label: 'IoT botnets' },
    { id: 'cryptojacking', label: 'Cryptojacking' }
  ]
};
export const optionLabel = (field: keyof typeof REPORT_OPTIONS, id: string) => REPORT_OPTIONS[field].find(o => o.id === id)?.label ?? id;

/* ---------------- Virtual file-system helpers (PC template format) ---------------- */
const T0 = Date.UTC(2026, 5, 14, 9, 0);
export const dir = (c: Record<string, FsDir | FsFile> = {}): FsDir => ({ type: 'dir', c });
export const file = (d: string, minutesAgo = 60): FsFile => ({ type: 'file', d, m: T0 - minutesAgo * 60000 });
export const lockedBlob = (name: string, seed: number) => {
  const ch = '▒░▓█¤§ÆØ#%&@$*!?<>{}[]~^=+|ÿþÐÞ';
  let out = `[ENCRYPTED BY BLACK LEDGER — original file: ${name}]\n\n`;
  let x = seed;
  for (let i = 0; i < 900; i++) { x = (x * 1103515245 + 12345) & 0x7fffffff; out += ch[x % ch.length]; if (i % 60 === 59) out += '\n'; }
  return out + '\n\n[This file cannot be opened. See RANSOM_NOTE.txt]';
};
/** Standard home folders so every computer still feels like the supplied PC template. */
export const homeFolders = (extra: { Desktop?: Record<string, FsDir | FsFile>; Documents?: Record<string, FsDir | FsFile>; Pictures?: Record<string, FsDir | FsFile>; Downloads?: Record<string, FsDir | FsFile> }) =>
  dir({ Desktop: dir(extra.Desktop || {}), Documents: dir(extra.Documents || {}), Downloads: dir(extra.Downloads || {}), Pictures: dir(extra.Pictures || {}) });

/** Builds a small fictional "screenshot" as an SVG data URL (works in Photos apps). */
export function screenshot(title: string, lines: string[], accent = '#dc2626', chart?: number[]): string {
  const W = 640, H = 400;
  const rows = lines.map((l, i) => `<text x="34" y="${132 + i * 30}" font-family="Consolas,monospace" font-size="17" fill="#e2e8f0">${escXml(l)}</text>`).join('');
  const bars = chart ? chart.map((v, i) => `<rect x="${360 + i * 20}" y="${330 - v * 1.6}" width="13" height="${v * 1.6}" rx="2" fill="${accent}" opacity=".85"/>`).join('') : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1424"/><stop offset="1" stop-color="#14233b"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/><rect width="${W}" height="56" fill="#0f2747"/><circle cx="28" cy="28" r="9" fill="${accent}"/><text x="48" y="35" font-family="Segoe UI,Arial" font-size="20" font-weight="700" fill="#fff">${escXml(title)}</text><rect x="20" y="72" width="600" height="2" fill="${accent}" opacity=".6"/>${rows}${bars}<text x="34" y="384" font-family="Segoe UI,Arial" font-size="12" fill="#64748b">Simulated training screenshot · Nexus Energy &amp; Infrastructure (fictional)</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
export const photo = (a: string, b: string, label: string) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="640" height="400" fill="url(#g)"/><circle cx="500" cy="110" r="60" fill="#fff" opacity=".18"/><path d="M0 320 Q200 230 420 310 T640 290 V400 H0Z" fill="#fff" opacity=".16"/><text x="30" y="370" font-family="Segoe UI,Arial" font-size="22" fill="#fff" opacity=".85">${escXml(label)}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
};
function escXml(s: string) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!)); }

/* ---------------- Intranet pages shared by several computers ---------------- */
export const PAGE_STATUS = {
  title: 'IT Service Status', short: 'IT Status', site: 'Nexus IT Service Desk',
  html: `<h1>IT service status</h1><table><tr><th>Service</th><th>Status</th></tr><tr><td>Email</td><td>Operational</td></tr><tr><td>Printing (PRN-02)</td><td>Degraded — toner low</td></tr><tr><td>Cafeteria ordering</td><td>Operational</td></tr><tr><td>Canteen Wi-Fi</td><td>Maintenance Thursday 18:00</td></tr></table><p>Report problems to the service desk on extension 4400.</p>`
};
export const PAGE_POLICY = {
  title: 'Security Policies', short: 'Policies', site: 'Nexus Policy Library',
  html: `<h1>Information security policies (extract)</h1><h2>ACC-04 Contractor offboarding</h2><p>Contractor accounts must be disabled within 24 hours of contract end. HR raises an offboarding ticket; IT completes deactivation.</p><h2>REM-02 Remote access</h2><p>Multi-factor authentication (MFA) is mandatory for employees. <b>For contractor accounts MFA is “recommended” pending the 2026 rollout.</b></p><h2>DAT-07 External sharing</h2><p>Confidential data may only be shared externally through approved, ticketed transfers. Personal cloud storage is not permitted for company data.</p><h2>SPK-01 Speak up</h2><p>Staff who have concerns about safety, wrongdoing or ignored risks can raise them confidentially through the Ethics Line or directly with the regulator. Retaliation is prohibited.</p>`,
};
