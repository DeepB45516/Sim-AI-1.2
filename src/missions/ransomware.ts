import type { AccessRecord, Alert, ControlGroup, GameState, MissionRuntime } from '../types';
import { currentStep, dir, file, homeFolders, lockedBlob, photo, screenshot, stepHint, REVIEW_TEXT, PAGE_POLICY, PAGE_STATUS } from './common';
import type { BackupView, Ctx, DialogueNode, MissionDef, MissionStep, PcProfileDef } from './types';

/* =====================================================================
   MISSION ONE — DIGITAL HOSTAGE
   Fictional adaptation inspired by the 2021 Colonial Pipeline ransomware incident.
   ===================================================================== */

const F = 'Documents/FIN-SRV-01';
const usedSrvCtrl = (rt: { opened: string[] }) => rt.opened.some(p => p.startsWith('srv-ctrl'));

/** The guided flow for Mission 1, in the order a responder would work. */
const STEPS: MissionStep[] = [
  { id: 'david', objective: 'Meet David in the Server Room — he found the ransom note.', target: 'npc:david',
    hint: 'Follow the yellow path to the Server Room (top right) and press E next to David.', how: 'Stand next to David and press E (or tap Interact). Ask what happened.',
    done: (_s, rt) => !!rt.talked.david },
  { id: 'ctrl', objective: 'Examine the server control computer.', target: 'pc:srv-ctrl',
    hint: 'The server control computer is on the operations desk in the Server Room.', how: 'Stand in front of the desk and press E. Security Centre opens first: read the alerts.',
    done: (_s, rt) => usedSrvCtrl(rt) },
  { id: 'isolate', objective: 'Isolate the infected server FIN-SRV-01 so the ransomware can’t spread.', target: 'pc:srv-ctrl',
    hint: 'An infected server that stays connected can infect others. Network Monitor lets you isolate a device.', how: 'On the server control computer open Network Monitor → click FIN-SRV-01 → “Isolate from network”.',
    done: (_s, rt) => !!rt.flags.isolatedAt },
  { id: 'revoke', objective: 'Cut off the attacker’s access (the old VPN account).', target: 'pc:srv-ctrl',
    hint: 'Someone logged in with an old account. Security Controls → Accounts lets you cut off that access.', how: 'Security Controls → Jordan Morris (j.morris) → “Revoke active sessions” or “Disable account”.',
    done: (s) => accessRevoked(s) },
  { id: 'preserve', objective: 'Preserve the evidence before cleaning anything.', target: 'pc:srv-ctrl',
    hint: 'Evidence is lost once you wipe. Preserve logs and take a forensic snapshot first.', how: 'Security Controls → Evidence preservation → “Preserve logs & snapshot”. Also collect VPN_Access_Log.txt in Files.',
    done: (_s, rt) => !!rt.flags.preserved || !!rt.flags.removed },
  { id: 'remove', objective: 'Remove the ransomware from the isolated server.', target: 'pc:srv-ctrl',
    hint: (s) => s.devices['file-srv'] === 'compromised' ? 'FILE-SRV-02 got infected too: isolate it in Network Monitor, then clean both.' : 'Security Controls → Threat removal cleans an isolated server.',
    how: 'Security Controls → Threat removal → “Run threat removal on FIN-SRV-01”.',
    done: (s, rt) => !!rt.flags.removed && s.devices['file-srv'] !== 'compromised' },
  { id: 'restore', objective: 'Verify a clean backup and restore the finance files.', target: 'pc:srv-ctrl',
    hint: 'Backup Manager: verify integrity first. A backup taken after 01:47 may contain encrypted files.', how: 'Backup Manager → “Verify integrity” on each backup → “Restore” one taken BEFORE 01:47 that passes the check.',
    done: (_s, rt) => !!rt.flags.restored },
  { id: 'reconnect', objective: 'Reconnect the recovered server.', target: 'pc:srv-ctrl',
    hint: 'Once restored and clean, reconnect FIN-SRV-01 in the Network Monitor.', how: 'Network Monitor → FIN-SRV-01 → “Reconnect to network”.',
    done: (s) => s.devices['fin-srv'] === 'normal' },
  { id: 'report', objective: 'Submit the incident report — Alex is waiting.', target: ['pc:srv-ctrl', 'pc:soc-ws'],
    hint: 'Open the Incident Report app and attach the evidence that supports your conclusions.', how: 'Incident Report app → pick actor, motive, classification, vector and trend → attach evidence → Submit.',
    done: (_s, rt) => rt.status === 'reported' }
];
const BACKUPS: Record<string, { label: string; time: string; size: string; clean: boolean; note: string }> = {
  'bkp-0614': { label: 'Nightly backup', time: 'Today 02:00', size: '412 GB', clean: false, note: 'Created after 01:47' },
  'bkp-0613': { label: 'Nightly backup', time: 'Yesterday 02:00', size: '409 GB', clean: true, note: 'Offline copy' },
  'bkp-0607': { label: 'Weekly backup', time: '7 days ago 02:00', size: '401 GB', clean: true, note: 'Offline copy' }
};

const accessRevoked = (s: GameState) => s.accounts['j.morris'].status === 'disabled' || s.accounts['j.morris'].sessionsRevoked;

export const ransomwareProfiles: PcProfileDef[] = [{
  id: 'srv-ctrl', name: 'SRV-CTRL-01 · Server Control Computer', user: 'secops.officer', role: 'Incident responder', room: 'server',
  label: 'Server control computer', greeting: 'FIN-SRV-01 share mounted read-only for investigation.', deviceId: 'router',
  apps: ['security', 'netmon', 'access', 'controls', 'backup', 'report'], missions: ['m1'], openApp: 'security',
  fs: () => homeFolders({
    Desktop: { 'Shift_Handover.txt': file('SHIFT HANDOVER — Server team\n\n- PRN-02 printer jams again, ticket raised.\n- Air-con service in the server room on Thursday.\n- Reminder: quarterly DR test next month.\n\n— David', 600) },
    Documents: {
      'FIN-SRV-01': dir({
        'Financial_Report.xlsx.locked': file(lockedBlob('Financial_Report.xlsx', 7), 430),
        'Employee_Records.pdf.locked': file(lockedBlob('Employee_Records.pdf', 13), 430),
        'Customer_Data.csv.locked': file(lockedBlob('Customer_Data.csv', 29), 430),
        'RANSOM_NOTE.txt': file('!!! YOUR FILES HAVE BEEN ENCRYPTED !!!\n\nNexus Energy & Infrastructure,\n\nYour company files have been encrypted by BLACK LEDGER.\nWe also copied sensitive finance and employee data.\n\nWe demand payment in cryptocurrency within 72 hours.\nIf you do not pay, the data will be published and the price doubles.\n\nDo not contact law enforcement. Do not try to restore files yourself.\n\nContact: [removed — simulated note, no real address]\nYour ID: NX-7731-BL\n\n(Training simulation — fictional ransom note)', 428),
        'VPN_Access_Log.txt': file('VPN-GW-01 ACCESS LOG (extract)\nTIME (local)  USER        SOURCE IP        LOCATION                 MFA            RESULT\n-----------------------------------------------------------------------------------------\n07:58 Jun 13  d.osei      198.51.100.24    Nexus HQ region          Verified       OK\n18:12 Jun 13  s.khan      198.51.100.61    Nexus HQ region          Verified       OK\n01:12 Jun 14  j.morris    203.0.113.77     Offshore hosting (VPS)   NOT ENROLLED   OK  <-- first login in 14 days\n01:19 Jun 14  j.morris    10.20.250.9      VPN pool -> FIN-SRV-01   n/a            RDP session\n01:52 Jun 14  j.morris    10.20.250.9      -> FILE-SRV-02           n/a            37 failed logons\n\nNote: j.morris belongs to group CONTRACTORS (MFA optional).', 420),
        'Backup_Status.txt': file('BACKUP JOB REPORT — BKP-VAULT-01\n\nJob                 Started        Result     Notes\n---------------------------------------------------------------\nFIN nightly         Jun 14 02:00   Completed  WARNING: 1,284 source files have extension .locked\nFIN nightly         Jun 13 02:00   Completed  Offline copy written. Integrity hash recorded.\nFIN weekly          Jun 07 02:00   Completed  Offline copy written. Integrity hash recorded.\n\nReminder: always verify integrity before restoring.', 400),
        'System_Information.txt': file('SYSTEM INFORMATION — FIN-SRV-01\n\nRole:            Finance file server (payroll, suppliers, reporting)\nOS patch level:  Current (last patched Jun 02)\nAntivirus:       Running — last alert 01:47 "Mass rename *.locked" (blocked: no)\nRemote access:   Via VPN-GW-01 (RDP allowed from VPN pool)\nMFA policy:      Employees: required · CONTRACTORS: optional\nAdmin accounts:  d.osei, j.morris (contractor — not removed)\n', 500)
      }),
      'Server_Runbook.txt': file('SERVER ROOM RUNBOOK\n\n1. Never power off a server without SecOps approval — memory evidence is lost.\n2. Use the Network Monitor to isolate a server from the network.\n3. Backups live in BKP-VAULT-01 with an offline copy.\n4. Verify backup integrity before any restore.\n5. Escalations: Alex Reyes (Security Manager).', 2000)
    },
    Pictures: {
      'VPN_Login_Map.png': file(screenshot('VPN login — j.morris', ['Jun 14 01:12  j.morris', 'Source: 203.0.113.77', 'Offshore hosting provider (VPS)', 'Normal location: Nexus HQ region', 'MFA challenge: none (not enrolled)'], '#dc2626'), 300),
      'Team_Offsite.jpg': file(photo('#0ea5e9', '#1e3a8a', 'Team offsite 2025'), 9000)
    }
  }),
  fileEvidence: {
    [`${F}/RANSOM_NOTE.txt`]: 'e1-ransom', [`${F}/Financial_Report.xlsx.locked`]: 'e1-encrypted', [`${F}/Employee_Records.pdf.locked`]: 'e1-encrypted',
    [`${F}/Customer_Data.csv.locked`]: 'e1-encrypted', [`${F}/VPN_Access_Log.txt`]: 'e1-vpnlog', [`${F}/Backup_Status.txt`]: 'e1-backup',
    [`${F}/System_Information.txt`]: 'e1-sysinfo', 'Documents/Server_Runbook.txt': 'e1-runbook', 'Desktop/Shift_Handover.txt': 'e1-handover',
    'Pictures/VPN_Login_Map.png': 'e1-vpnmap', 'Pictures/Team_Offsite.jpg': 'e1-photo'
  },
  pages: {
    'intel.nexus.local/advisories/ti-2026-117': {
      title: 'Advisory TI-2026-117', short: 'Threat Intel', site: 'Nexus Threat Intelligence Portal', evidenceId: 'e1-intel',
      html: `<span class="tag">TLP:AMBER · FICTIONAL</span><h1>TI-2026-117 · “Black Ledger” ransomware operations</h1><p><b>Assessment:</b> Black Ledger is an organized, financially motivated cybercriminal group running a ransomware-as-a-service programme. Affiliates are paid a share of each ransom.</p><h2>How they get in</h2><p>Logins to VPN and remote-desktop gateways using stolen or reused passwords — especially old accounts without multi-factor authentication.</p><h2>What they do</h2><p>Encrypt file servers (extension <b>.locked</b>), steal data first and threaten to publish it (“double extortion”), demand cryptocurrency within 72 hours.</p><h2>Recommended response</h2><p>Isolate affected systems, preserve evidence, revoke compromised accounts, restore from verified offline backups. Payment does not guarantee recovery and may breach sanctions rules.</p>`
    },
    'intranet.nexus.local/policies': { ...PAGE_POLICY, evidenceId: 'e1-policy' },
    'status.nexus.local': PAGE_STATUS
  },
  homeUrl: undefined
}];

export const ransomware: MissionDef = {
  id: 'm1',
  title: 'Digital Hostage',
  codename: 'Mission 1 · Ransomware',
  incidentRoom: 'server',
  devices: { 'fin-srv': 'compromised', 'file-srv': 'suspicious', 'backup-srv': 'normal' },
  preserveFlag: 'preserved',
  evidence: [
    { id: 'e1-ransom', mission: 'm1', title: 'Ransom demand', description: 'RANSOM_NOTE.txt demands cryptocurrency within 72 hours and threatens to publish stolen data.', source: 'SRV-CTRL-01 · Files', relevance: 'key', supporting: 'Shows a payment demand: the attackers want money (double extortion).' },
    { id: 'e1-encrypted', mission: 'm1', title: 'Encrypted finance files', description: 'Finance documents renamed to *.locked and unreadable.', source: 'SRV-CTRL-01 · Files', relevance: 'key', supporting: 'Confirms ransomware encryption on FIN-SRV-01.' },
    { id: 'e1-vpnlog', mission: 'm1', title: 'Unusual VPN login (j.morris)', description: 'j.morris logged in at 01:12 from an offshore VPS with no MFA, then opened RDP to FIN-SRV-01.', source: 'SRV-CTRL-01 · VPN_Access_Log.txt', relevance: 'key', supporting: 'Identifies the entry point: valid but stolen remote-access credentials.' },
    { id: 'e1-sysinfo', mission: 'm1', title: 'MFA optional for contractors', description: 'System information shows MFA is optional for contractor accounts and j.morris still has admin rights.', source: 'SRV-CTRL-01 · System_Information.txt', relevance: 'supporting', supporting: 'Explains why a password alone was enough.' },
    { id: 'e1-backup', mission: 'm1', title: 'Backup job report', description: 'Today’s backup captured .locked files; yesterday’s and last week’s offline copies completed with integrity hashes.', source: 'SRV-CTRL-01 · Backup_Status.txt', relevance: 'key', supporting: 'Points to a verifiable clean backup for safe recovery.' },
    { id: 'e1-intel', mission: 'm1', title: 'Threat advisory TI-2026-117', description: 'Intel on “Black Ledger”: organized, financially motivated ransomware-as-a-service using stolen VPN credentials.', source: 'Threat Intelligence Portal', relevance: 'key', supporting: 'Links the techniques to an organized cybercrime group.' },
    { id: 'e1-witness', mission: 'm1', title: 'David’s statement', description: 'David confirmed with Jordan Morris (former contractor) that he did not log in — the 01:12 login was unauthorized.', source: 'Interview · David Osei', relevance: 'key', supporting: 'Employee confirmation that the account was used by someone else.' },
    { id: 'e1-vpnmap', mission: 'm1', title: 'VPN login map screenshot', description: 'Screenshot: login from an offshore hosting provider, no MFA challenge.', source: 'Photos / WhatsApp attachment', relevance: 'supporting', supporting: 'Visual confirmation of the unusual login location.' },
    { id: 'e1-rec-vpn', mission: 'm1', title: 'Access record: j.morris VPN login', description: 'Successful VPN login for j.morris from 203.0.113.77 — MFA not enrolled.', source: 'Access Records', relevance: 'key', supporting: 'Unusual remote login without MFA.' },
    { id: 'e1-rec-mass', mission: 'm1', title: 'Access record: mass file rename', description: '1,284 files renamed to *.locked on FIN-SRV-01 by j.morris’s session.', source: 'Access Records', relevance: 'key', supporting: 'Encryption activity tied to the compromised session.' },
    { id: 'e1-rec-spread', mission: 'm1', title: 'Access record: failed logons on FILE-SRV-02', description: '37 failed admin logons from the attacker’s session against FILE-SRV-02.', source: 'Access Records', relevance: 'supporting', supporting: 'Shows the attacker trying to spread.' },
    { id: 'e1-rec-offboard', mission: 'm1', title: 'Access record: offboarding pending', description: 'HR ticket HR-2291: j.morris contract ended 14 days ago — account deactivation still pending.', source: 'Access Records', relevance: 'supporting', supporting: 'The account should no longer have existed.' },
    { id: 'e1-rec-backup', mission: 'm1', title: 'Access record: nightly backup', description: 'Backup service completed the nightly backup with an offline copy.', source: 'Access Records', relevance: 'supporting', supporting: 'Backups exist for recovery.' },
    { id: 'e1-rec-david', mission: 'm1', title: 'Access record: David console login', description: 'David logged in at the server console at 08:58.', source: 'Access Records', relevance: 'irrelevant', supporting: 'Normal administrator activity.' },
    { id: 'e1-rec-sarah', mission: 'm1', title: 'Access record: Sarah workstation login', description: 'Sarah logged in to her workstation at 07:30.', source: 'Access Records', relevance: 'irrelevant', supporting: 'Normal activity.' },
    { id: 'e1-rec-printer', mission: 'm1', title: 'Access record: printer toner alert', description: 'PRN-02 reported low toner.', source: 'Access Records', relevance: 'irrelevant', supporting: 'Unrelated maintenance event.' },
    { id: 'e1-runbook', mission: 'm1', title: 'Server runbook', description: 'General server room procedures.', source: 'SRV-CTRL-01 · Files', relevance: 'irrelevant', supporting: 'Background procedure, not incident evidence.' },
    { id: 'e1-handover', mission: 'm1', title: 'Shift handover note', description: 'Printer jams and air-con maintenance.', source: 'SRV-CTRL-01 · Desktop', relevance: 'irrelevant', supporting: 'Unrelated to the incident.' },
    { id: 'e1-photo', mission: 'm1', title: 'Team offsite photo', description: 'A photo from last year’s team offsite.', source: 'SRV-CTRL-01 · Pictures', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e1-policy', mission: 'm1', title: 'Policy extract (offboarding & MFA)', description: 'Contractor accounts must be disabled within 24h; MFA only “recommended” for contractors.', source: 'Policy Library', relevance: 'supporting', supporting: 'Shows the control gaps the attacker used.' }
  ],
  keyGroups: [
    { id: 'ransom', label: 'Ransom demand', ids: ['e1-ransom'] },
    { id: 'encrypted', label: 'Encrypted files', ids: ['e1-encrypted', 'e1-rec-mass'] },
    { id: 'vpn', label: 'Unusual VPN login', ids: ['e1-vpnlog', 'e1-rec-vpn', 'e1-vpnmap'] },
    { id: 'mfa', label: 'Account without MFA', ids: ['e1-rec-vpn', 'e1-sysinfo', 'e1-vpnlog', 'e1-policy'] },
    { id: 'witness', label: 'Employee confirmation', ids: ['e1-witness'] },
    { id: 'backup', label: 'Clean backup', ids: ['e1-backup', 'e1-rec-backup'] },
    { id: 'intel', label: 'Threat intelligence', ids: ['e1-intel'] }
  ],
  answers: { actor: 'organized', motivation: 'financial', classification: 'cybercrime', vector: 'vpn-creds', trend: 'ransomware' },
  partial: { actor: { 'script-kiddie': 3 }, vector: { phishing: 4 }, classification: { 'cyber-terrorism': 2 } },
  explain: {
    actor: { organized: 'The advisory, the professional ransom process and the stolen-credential entry all point to an organized ransomware group.', 'nation-state': 'Nothing here suggests a government sponsor — the goal was payment.', 'insider-malicious': 'The former contractor confirmed he did not log in; his old account was abused by outsiders.' },
    motivation: { financial: 'A cryptocurrency ransom and a threat to leak data = financial gain.', disruption: 'Disruption was a side effect; the demand shows the real goal is money.' },
    classification: { cybercrime: 'Criminals extorting a company for money is cybercrime — even when the victim runs infrastructure.', 'cyber-terrorism': 'Terrorism seeks fear for political goals; this attack only demanded money.', 'cyber-warfare': 'Cyber warfare is state-on-state conflict. A criminal group seeking money is cybercrime.' },
    vector: { 'vpn-creds': 'The attackers logged in through the VPN with a valid but stolen password on an account without MFA.', phishing: 'Credentials may once have been phished, but the evidence shows the entry point was the VPN login itself.' },
    trend: { ransomware: 'Ransomware with data theft (“double extortion”) is one of today’s dominant threat trends.' }
  },
  measures: [
    { id: 'mfa-all', label: 'Enforce MFA on all remote-access (VPN) accounts' },
    { id: 'offboard', label: 'Disable accounts immediately when contractors leave' },
    { id: 'backups-offline', label: 'Keep offline, regularly tested backups' },
    { id: 'segment', label: 'Segment finance servers from the rest of the network' },
    { id: 'pay-fund', label: 'Set aside a budget to pay future ransoms quickly' },
    { id: 'no-remote', label: 'Permanently ban all remote working' }
  ],
  goodMeasures: ['mfa-all', 'offboard', 'backups-offline', 'segment'],
  badMeasures: ['pay-fund', 'no-remote'],
  goals: [
    { id: 'isolate', label: 'Isolated the infected finance server', points: 4, tip: 'Isolate FIN-SRV-01 early to stop the ransomware spreading.', done: (_s, rt) => (rt.flags.isolatedAt != null ? (rt.flags.spread ? 0.5 : 1) : 0) },
    { id: 'access', label: 'Revoked the attacker’s access', points: 3, tip: 'Disable the abused account or revoke its sessions.', done: (s) => accessRevoked(s) ? 1 : s.connections['c-m1-vpn'].status === 'blocked' ? 0.5 : 0 },
    { id: 'creds', label: 'Reset the compromised credentials', points: 1, tip: 'Reset the stolen password.', done: (s) => s.accounts['j.morris'].credentialsReset || s.accounts['j.morris'].status === 'disabled' ? 1 : 0 },
    { id: 'mfa', label: 'Enforced MFA for remote access', points: 2, tip: 'Make MFA mandatory for VPN accounts.', done: (_s, rt) => rt.flags.mfaPolicy ? 1 : 0 },
    { id: 'remove', label: 'Removed the ransomware before recovery', points: 2, tip: 'Run threat removal on the isolated server.', done: (_s, rt) => rt.flags.removed ? 1 : 0 },
    { id: 'verify', label: 'Verified a clean backup before restoring', points: 2, tip: 'Verify backup integrity first.', done: (_s, rt) => rt.flags.restored && rt.flags[`bk:${rt.flags.restored}`] === 'clean' ? 1 : 0 },
    { id: 'recover', label: 'Restored the newest clean backup and reconnected safely', points: 2, tip: 'Restore yesterday’s verified backup, then reconnect.', done: (s, rt) => !rt.flags.restored || s.devices['fin-srv'] !== 'normal' ? 0 : rt.flags.restored === 'bkp-0613' ? 1 : 0.5 }
  ],
  inspiration: {
    title: 'Colonial Pipeline, 2021',
    text: 'In May 2021 a ransomware affiliate of the DarkSide group got into Colonial Pipeline, the largest fuel pipeline in the United States, using the password of an old VPN account that had no multi-factor authentication. The company shut down pipeline operations as a precaution, causing fuel shortages along the US East Coast, and paid a ransom of about 75 bitcoin (US$4.4M). The decryption tool was slow, and US authorities later recovered part of the payment. The case shows that a single forgotten remote-access account can stop critical infrastructure, and that it was still cybercrime — the goal was money, not war.'
  },
  sections: [
    { id: '1.2.1', text: 'Threat actor: an organized cybercrime group (ransomware-as-a-service), not a state or an insider.' },
    { id: '1.2.2', text: 'Motivation: financial gain through extortion and the threat of leaking data.' },
    { id: '1.2.3', text: 'Classification: cybercrime — impact on infrastructure does not make it cyber warfare or terrorism.' },
    { id: '1.2.4', text: 'Attack vector: compromised remote-access (VPN) credentials on an account without MFA.' },
    { id: '1.2.5', text: 'Trend: ransomware and double extortion against organizations that cannot afford downtime.' }
  ],

  start(ctx) {
    ctx.setDevice('fin-srv', 'compromised'); ctx.setDevice('file-srv', 'suspicious'); ctx.setDevice('backup-srv', 'normal');
    const a = ctx.account('j.morris'); Object.assign(a, { status: 'active', mfa: false, compromised: true, sessionsRevoked: false, credentialsReset: false });
    ctx.conn('c-m1-vpn').status = 'active';
    ctx.wa('wa-david', 'David', 'Urgent! Several company files are inaccessible. The finance server is behaving abnormally. Please come to the server room.', [
      { id: 'omw', label: 'On my way 🏃' }, { id: 'wait', label: 'Can it wait until after my coffee?' }]);
    ctx.notify('💬', 'David Osei', 'Urgent! Several company files are inaccessible…', 'whatsapp', 'wa-david');
    ctx.sms('sms-soc', 'SOC Alerts', '[CRITICAL] FIN-SRV-01: mass file modification (*.locked) detected 01:47. Ticket INC-4471 opened.');
    ctx.wa('wa-team', 'Alex', 'All hands: possible ransomware on FIN-SRV-01. Our new officer is leading. Nobody powers anything off without SecOps approval.');
    ctx.schedule('m1-attach', 50000); ctx.schedule('m1-remind', 180000); ctx.schedule('m1-spread', 360000);
    ctx.emit({ type: 'sfx', name: 'alarm' });
  },

  event(ctx, id) {
    const isolated = ctx.device('fin-srv') === 'isolated' || ctx.rt.flags.isolatedAt;
    if (id === 'm1-attach') {
      ctx.wa('wa-david', 'David', '📎 VPN_Login_Map.png — screenshot from the VPN console. Look at where that j.morris login came from.', [{ id: 'save-map', label: '📌 Save attachment as evidence' }]);
      ctx.notify('📎', 'David Osei', 'Sent you a screenshot: VPN_Login_Map.png', 'whatsapp', 'wa-david');
    }
    if (id === 'm1-remind' && !isolated) {
      ctx.wa('wa-david', 'David', 'FIN-SRV-01 is still on the network and keeps hammering FILE-SRV-02 with logon attempts. We need to cut it off.');
      ctx.notify('⚠️', 'David Osei', 'FIN-SRV-01 is still trying to spread…', 'whatsapp', 'wa-david');
    }
    if (id === 'm1-spread' && !isolated && ctx.s.settings.timers && !ctx.rt.flags.spread) {
      ctx.set('spread', true); ctx.setDevice('file-srv', 'compromised');
      ctx.penalty('spread', 5, 'The infected server stayed connected too long and the ransomware spread to FILE-SRV-02.', 'harm');
      ctx.wa('wa-team', 'David', 'FILE-SRV-02 just started encrypting too 😟 Company shares are going down.');
      ctx.notify('🚨', 'Security Team', 'FILE-SRV-02 is now encrypting files', 'whatsapp', 'wa-team');
      ctx.emit({ type: 'sfx', name: 'alarm' });
    }
  },

  steps: STEPS,
  objective(s, rt) { return rt.status === 'reported' ? REVIEW_TEXT : currentStep(STEPS, s, rt).objective; },
  hint(s, rt) { return stepHint(currentStep(STEPS, s, rt), s, rt); },
  contained: (s, rt) => !!rt.flags.removed && !!rt.flags.restored && s.devices['fin-srv'] === 'normal' && s.devices['file-srv'] !== 'compromised' && accessRevoked(s),

  action(ctx, action, target) {
    const rt = ctx.rt, s = ctx.s;
    const R = ctx.result;
    switch (action) {
      case 'isolate': {
        if (target === 'fin-srv') {
          if (ctx.device('fin-srv') === 'isolated') return R(false, 'info', 'Already isolated', 'FIN-SRV-01 is already isolated.');
          ctx.setDevice('fin-srv', 'isolated');
          if (!rt.flags.isolatedAt) ctx.set('isolatedAt', Math.max(1, s.clock));
          ctx.unschedule('m1-spread'); ctx.unschedule('m1-remind');
          if (ctx.device('file-srv') === 'suspicious') ctx.setDevice('file-srv', 'normal');
          ctx.log('isolate:fin-srv', 'Isolated FIN-SRV-01 from the network', 'good', 'You isolated the infected server. This stopped the ransomware from spreading to healthy systems.');
          ctx.emit({ type: 'fx', name: 'contain', target: 'fin-srv' });
          ctx.wa('wa-david', 'David', 'FIN-SRV-01 dropped off the network. The logon attempts against FILE-SRV-02 stopped. 👍');
          return R(true, 'good', 'FIN-SRV-01 isolated', 'Network links cut. Spread attempts against FILE-SRV-02 have stopped.');
        }
        if (target === 'file-srv') {
          if (ctx.device('file-srv') === 'isolated') return R(false, 'info', 'Already isolated', 'FILE-SRV-02 is already isolated.');
          const was = ctx.device('file-srv'); ctx.set('fileWas', was); ctx.setDevice('file-srv', 'isolated');
          ctx.log('isolate:file-srv', 'Isolated FILE-SRV-02', was === 'compromised' ? 'good' : 'info', was === 'compromised' ? 'You isolated the second infected server.' : 'Precautionary isolation of FILE-SRV-02: safer, but company shares are unavailable while it is offline.');
          return R(true, was === 'compromised' ? 'good' : 'info', 'FILE-SRV-02 isolated', was === 'compromised' ? 'Infected file server isolated.' : 'Precautionary isolation. Company file shares are offline until you reconnect it.');
        }
        if (target === 'backup-srv') {
          ctx.setDevice('backup-srv', 'isolated');
          ctx.log('isolate:backup-srv', 'Isolated the backup vault', 'info', 'Isolating the backup vault protects it, but you must reconnect it before restoring.');
          return R(true, 'info', 'Backup vault isolated', 'BKP-VAULT-01 is protected but unreachable. Reconnect it to restore data.');
        }
        return null;
      }
      case 'reconnect': {
        if (target === 'fin-srv') {
          if (ctx.device('fin-srv') !== 'isolated') return R(false, 'info', 'Not isolated', 'FIN-SRV-01 is not isolated.');
          if (!rt.flags.removed) {
            ctx.setDevice('fin-srv', 'compromised');
            ctx.penalty('reconnect-early', 6, 'Reconnected FIN-SRV-01 while the ransomware was still on it.', 'harm');
            ctx.log('reconnect-early', 'Reconnected FIN-SRV-01 before removing the threat', 'bad', 'You reconnected a compromised system too early. The ransomware immediately resumed spreading.');
            if (ctx.device('file-srv') !== 'isolated') { ctx.setDevice('file-srv', 'compromised'); ctx.set('spread', true); }
            ctx.emit({ type: 'sfx', name: 'alarm' });
            return R(false, 'bad', 'Reinfection!', 'FIN-SRV-01 was still infected. The ransomware resumed and reached FILE-SRV-02. Isolate both and remove the threat first.');
          }
          ctx.setDevice('fin-srv', 'normal');
          if (!rt.flags.restored) return R(true, 'warn', 'Reconnected (files still encrypted)', 'FIN-SRV-01 is clean but its finance files are still encrypted. Restore from a verified backup.');
          ctx.log('reconnect:fin-srv', 'Reconnected the clean, restored FIN-SRV-01', 'good', 'You reconnected the server only after it was clean and restored.');
          ctx.emit({ type: 'fx', name: 'recover', target: 'fin-srv' }); ctx.emit({ type: 'sfx', name: 'success' });
          ctx.wa('wa-team', 'David', 'Finance share is back online and readable! Payroll can run today. 🙌');
          return R(true, 'good', 'FIN-SRV-01 back online', 'The recovered finance server is serving files again.');
        }
        if (target === 'file-srv') {
          if (ctx.device('file-srv') !== 'isolated') return R(false, 'info', 'Not isolated', 'FILE-SRV-02 is not isolated.');
          if (rt.flags.spread && !rt.flags.fileRemoved) {
            ctx.setDevice('file-srv', 'compromised');
            ctx.penalty('reconnect-early-file', 5, 'Reconnected FILE-SRV-02 while it was still infected.', 'harm');
            return R(false, 'bad', 'Reinfection!', 'FILE-SRV-02 was still infected. Remove the threat before reconnecting.');
          }
          if (ctx.device('fin-srv') === 'compromised') return R(false, 'warn', 'Not safe yet', 'FIN-SRV-01 is still infected and connected — reconnecting FILE-SRV-02 now would expose it again.');
          ctx.setDevice('file-srv', 'normal');
          return R(true, 'good', 'FILE-SRV-02 back online', 'Company file shares are available again.');
        }
        if (target === 'backup-srv') { ctx.setDevice('backup-srv', 'normal'); return R(true, 'info', 'Backup vault reconnected', 'BKP-VAULT-01 is reachable again.'); }
        return null;
      }
      case 'preserve': {
        if (rt.flags.preserved) return R(false, 'info', 'Already preserved', 'Logs and snapshot are already in the evidence locker.');
        ctx.set('preserved', true);
        if (rt.flags.removed || rt.flags.restored) { ctx.set('preservedLate', true); ctx.log('preserve', 'Preserved logs (after cleanup)', 'warn', 'You preserved logs, but only after cleaning the server — some forensic evidence was already lost.'); return R(true, 'warn', 'Partial evidence preserved', 'Logs saved, but the memory snapshot was lost during cleanup.'); }
        ctx.log('preserve', 'Preserved logs and a forensic snapshot of FIN-SRV-01', 'good', 'You preserved logs and a forensic snapshot before cleanup, keeping evidence for investigators and insurers.');
        ctx.emit({ type: 'sfx', name: 'collect' });
        return R(true, 'good', 'Evidence preserved', 'VPN, RDP and server logs plus a memory snapshot were copied to the evidence locker (hash recorded).');
      }
      case 'remove-threat': {
        const dev = target || 'fin-srv';
        if (dev === 'file-srv') {
          if (!rt.flags.spread) return R(false, 'info', 'Nothing found', 'No ransomware found on FILE-SRV-02.');
          if (ctx.device('file-srv') !== 'isolated') return R(false, 'warn', 'Isolate first', 'Threat removal on a connected server would be undone by the active infection. Isolate FILE-SRV-02 first.');
          ctx.set('fileRemoved', true); ctx.log('remove:file-srv', 'Removed ransomware from FILE-SRV-02', 'good', 'You cleaned the second server while it was isolated.');
          return R(true, 'good', 'FILE-SRV-02 cleaned', 'Ransomware removed. Reconnect it when ready.');
        }
        if (rt.flags.removed) return R(false, 'info', 'Already clean', 'Threat removal already completed on FIN-SRV-01.');
        if (ctx.device('fin-srv') !== 'isolated') return R(false, 'warn', 'Isolate first', 'The server is still connected — the attacker’s tools would reinstall the ransomware. Isolate FIN-SRV-01 first.');
        if (!accessRevoked(s)) return R(false, 'warn', 'Attacker still has access', 'The attacker’s live VPN session redeployed the payload. Revoke the compromised account’s access first.');
        if (!rt.flags.preserved) ctx.penalty('evidence-lost', 3, 'Removed the malware before preserving logs and a forensic snapshot.', 'evidence');
        ctx.set('removed', true);
        ctx.log('remove:fin-srv', 'Removed ransomware from FIN-SRV-01', 'good', rt.flags.preserved ? 'You removed the threat after preserving evidence.' : 'You removed the threat, but evidence had not been preserved first.');
        ctx.emit({ type: 'fx', name: 'contain', target: 'fin-srv' }); ctx.emit({ type: 'sfx', name: 'success' });
        return R(true, 'good', 'Ransomware removed', 'FIN-SRV-01 is clean but still isolated. Its files remain encrypted until you restore a backup.');
      }
      case 'revoke-sessions':
      case 'disable-account':
      case 'reset-creds':
      case 'enable-mfa': {
        const acc = ctx.account(target);
        if (!acc) return null;
        if (target !== 'j.morris') {
          ctx.log(`${action}:${target}`, `${action.replace('-', ' ')} for ${target}`, 'info', `${acc.name}’s account showed no suspicious activity; changing it was not needed.`);
          if (action === 'disable-account') { acc.status = 'disabled'; ctx.penalty(`disable-${target}`, 3, `Disabled ${acc.name}’s legitimate account during recovery.`, 'disruption'); return R(true, 'bad', 'Legitimate account disabled', `${acc.name} can no longer work. There was no evidence against this account.`); }
          return R(true, 'info', 'No suspicious activity', `${acc.name}’s account shows only normal activity.`);
        }
        if (action === 'revoke-sessions') { if (acc.sessionsRevoked) return R(false, 'info', 'Done already', 'Sessions already revoked.'); acc.sessionsRevoked = true; ctx.conn('c-m1-vpn').status = 'blocked'; ctx.log('revoke:j.morris', 'Revoked j.morris’s active VPN sessions', 'good', 'You cut the attacker’s live session, removing their foothold.'); return R(true, 'good', 'Sessions revoked', 'The attacker’s VPN session was terminated.'); }
        if (action === 'disable-account') { if (acc.status === 'disabled') return R(false, 'info', 'Done already', 'Account already disabled.'); acc.status = 'disabled'; acc.sessionsRevoked = true; ctx.conn('c-m1-vpn').status = 'blocked'; ctx.log('disable:j.morris', 'Disabled the former contractor account j.morris', 'good', 'You disabled an account that should have been removed when the contract ended — closing the attacker’s entry point.'); return R(true, 'good', 'Account disabled', 'j.morris is disabled and its sessions are terminated.'); }
        if (action === 'reset-creds') { if (acc.credentialsReset) return R(false, 'info', 'Done already', 'Credentials already reset.'); acc.credentialsReset = true; ctx.log('reset:j.morris', 'Reset j.morris credentials', 'good', 'Resetting the stolen password ensures it cannot be reused.'); return R(true, 'good', 'Credentials reset', 'The stolen password no longer works.'); }
        if (action === 'enable-mfa') { acc.mfa = true; ctx.log('mfa:j.morris', 'Enabled MFA on j.morris', 'info', 'MFA on one account helps, but the policy gap covers every contractor.'); return R(true, 'info', 'MFA enabled for j.morris', 'Consider enforcing MFA for every remote-access account.'); }
        return null;
      }
      case 'mfa-policy': {
        if (rt.flags.mfaPolicy) return R(false, 'info', 'Already enforced', 'MFA is already mandatory on the VPN.');
        ctx.set('mfaPolicy', true); Object.values(s.accounts).forEach(a => { if (a.status === 'active') a.mfa = true; });
        ctx.log('mfa-policy', 'Enforced MFA for all VPN accounts', 'good', 'Mandatory MFA means a stolen password alone can no longer open the VPN.');
        return R(true, 'good', 'MFA enforced', 'All VPN logins now require a second factor.');
      }
      case 'block-conn': {
        if (target !== 'c-m1-vpn') return null;
        const c = ctx.conn(target); if (c.status === 'blocked') return R(false, 'info', 'Already blocked', 'That source is already blocked.');
        c.status = 'blocked'; ctx.log('block:c-m1-vpn', 'Blocked attacker IP 203.0.113.77 at the firewall', 'good', 'Blocking the source IP helps, but attackers can switch IPs — the account itself must be revoked.');
        return R(true, 'good', 'Source IP blocked', '203.0.113.77 is blocked. The account itself is still active until you revoke it.');
      }
      case 'verify-backup': {
        const b = BACKUPS[target]; if (!b) return null;
        if (ctx.device('backup-srv') === 'isolated') return R(false, 'warn', 'Vault unreachable', 'Reconnect BKP-VAULT-01 to verify backups.');
        const res = b.clean ? 'clean' : 'infected'; ctx.set(`bk:${target}`, res);
        ctx.log(`verify:${target}`, `Verified backup ${target}`, 'good', 'Verifying integrity before recovery prevents restoring encrypted or tampered data.');
        return b.clean ? R(true, 'good', 'Backup verified clean', `${b.label} (${b.time}) matches its recorded integrity hash. No encrypted files found.`)
          : R(true, 'warn', 'Backup contains encrypted files', `${b.label} (${b.time}) contains 1,284 .locked files — it was taken after the attack began. Do not restore it.`);
      }
      case 'restore-backup': {
        const b = BACKUPS[target]; if (!b) return null;
        if (rt.flags.restored) return R(false, 'info', 'Already restored', 'Finance data has already been restored.');
        if (ctx.device('backup-srv') === 'isolated') return R(false, 'warn', 'Vault unreachable', 'Reconnect BKP-VAULT-01 first.');
        if (!rt.flags.removed) {
          ctx.penalty('restore-before-removal', 5, 'Restored data onto a server where the ransomware was still active.', 'unsafe');
          ctx.log('restore-early', 'Restored before removing the threat', 'bad', 'You restored files while the ransomware was still running, so the restored files were encrypted again.');
          return R(false, 'bad', 'Restore failed', 'The ransomware was still active and re-encrypted the restored files. Contain and remove the threat first.');
        }
        if (!b.clean) {
          ctx.penalty('restore-infected', 6, 'Restored a backup that already contained encrypted files.', 'unsafe');
          ctx.log('restore-infected', 'Restored an infected backup', 'bad', 'You restored an unverified backup taken after the attack started — it only contained encrypted files.');
          return R(false, 'bad', 'Unsafe recovery', 'That backup was taken after 01:47 and only contains encrypted files. Verify backups before restoring.');
        }
        if (rt.flags[`bk:${target}`] !== 'clean') ctx.penalty('restore-unverified', 4, 'Restored a backup without verifying its integrity first.', 'unsafe');
        if (!rt.flags.preserved) ctx.penalty('evidence-lost', 3, 'Overwrote the server before preserving logs and a forensic snapshot.', 'evidence');
        ctx.set('restored', target);
        ctx.log(`restore:${target}`, `Restored finance data from ${target}`, rt.flags[`bk:${target}`] === 'clean' ? 'good' : 'warn',
          rt.flags[`bk:${target}`] === 'clean' ? (target === 'bkp-0613' ? 'You restored the most recent verified clean backup after containment and removal.' : 'You restored a verified clean backup, but an older one — a week of finance changes must be re-entered.') : 'The backup was clean, but you restored it without verifying — that was luck, not process.');
        ctx.fs('srv-ctrl', (root) => {
          const d = (root.c.Documents as any)?.c?.['FIN-SRV-01']; if (!d) return;
          ['Financial_Report.xlsx', 'Employee_Records.pdf', 'Customer_Data.csv'].forEach((n, i) => {
            delete d.c[n + '.locked'];
            d.c[n] = file(`[Restored from ${target} — ${b.time}]\n\n${['Q2 financial summary — revenue, costs, cash position (fictional).', 'Employee records — names, roles, payroll references (fictional).', 'customer_id,name,region\nC-1001,Example Utility Co,North\nC-1002,Sample Water Board,East'][i]}`, 1);
          });
        });
        ctx.emit({ type: 'fx', name: 'recover', target: 'fin-srv' }); ctx.emit({ type: 'sfx', name: 'success' });
        return R(true, 'good', 'Restore complete', `Finance files restored from ${b.label} (${b.time}). Reconnect FIN-SRV-01 when ready.`);
      }
      case 'pay-ransom': {
        if (rt.flags.ransomAsked) return R(false, 'info', 'Declined', 'Management already declined to pay.');
        ctx.set('ransomAsked', true);
        ctx.penalty('ransom', 5, 'Recommended paying the ransom instead of following the recovery plan.', 'harm');
        ctx.log('pay-ransom', 'Requested approval to pay the ransom', 'bad', 'Paying does not guarantee a working decryptor, funds further crime and may breach sanctions. Recovery from verified backups is the safer path.');
        ctx.wa('wa-alex', 'Alex', 'I saw your request to pay. Denied. There’s no guarantee they’d give us a working key, and we’d be funding the next attack. We have backups — let’s use them properly.');
        ctx.notify('🛡️', 'Alex Reyes', 'Ransom payment request denied', 'whatsapp', 'wa-alex');
        return R(false, 'bad', 'Payment request denied', 'Alex declined: payment is not a guaranteed recovery method.');
      }
      case 'clear-logs': {
        if (rt.flags.logsCleared) return R(false, 'info', 'Already cleared', 'Logs were already cleared.');
        ctx.set('logsCleared', true);
        ctx.penalty('logs-cleared', 6, 'Cleared security logs during an active investigation.', 'evidence');
        ctx.log('clear-logs', 'Cleared security logs to free disk space', 'bad', 'Deleting logs destroys the evidence needed to understand the attack and support law enforcement.');
        return R(true, 'bad', 'Security logs cleared', 'VPN and server logs older than today were deleted. That evidence is gone.');
      }
    }
    return null;
  },

  controls(s, rt) {
    const a = s.accounts['j.morris'], d = s.accounts['d.osei'];
    const fin = s.devices['fin-srv'];
    const g: ControlGroup[] = [
      { group: 'Affected systems', desc: 'Containment and recovery for the finance server.', items: [
        { title: 'FIN-SRV-01 network access', desc: 'Isolation cuts all network links while keeping the server powered on.', state: fin === 'isolated' ? 'Isolated' : fin === 'compromised' ? 'Connected · infected' : 'Connected', tone: fin === 'isolated' ? 'isolated' : fin === 'compromised' ? 'bad' : 'good',
          buttons: fin === 'isolated' ? [{ action: 'reconnect', target: 'fin-srv', label: 'Reconnect to network', confirm: 'Reconnect FIN-SRV-01 to the company network?' }] : fin !== 'normal' || !rt.flags.restored ? [{ action: 'isolate', target: 'fin-srv', label: 'Isolate from network' }] : [] },
        { title: 'Evidence preservation', desc: 'Copy VPN, RDP and server logs plus a memory snapshot to the evidence locker.', state: rt.flags.preserved ? 'Preserved' : 'Not preserved', tone: rt.flags.preserved ? 'good' : 'neutral', buttons: [{ action: 'preserve', target: 'fin-srv', label: 'Preserve logs & snapshot', disabled: !!rt.flags.preserved }] },
        { title: 'Threat removal', desc: 'Remove the ransomware and attacker tools from an isolated server.', state: rt.flags.removed ? 'Clean' : 'Malware present', tone: rt.flags.removed ? 'good' : 'bad',
          buttons: [{ action: 'remove-threat', target: 'fin-srv', label: 'Run threat removal on FIN-SRV-01', disabled: !!rt.flags.removed }].concat(rt.flags.spread ? [{ action: 'remove-threat', target: 'file-srv', label: 'Run threat removal on FILE-SRV-02', disabled: !!rt.flags.fileRemoved }] : []) },
        { title: 'Security log maintenance', desc: 'Log volume on FIN-SRV-01 is at 91%. Clearing old logs frees space.', state: rt.flags.logsCleared ? 'Cleared' : '91% full', tone: 'neutral', buttons: [{ action: 'clear-logs', label: 'Clear security logs', confirm: 'Delete all VPN, RDP and server logs older than today?', disabled: !!rt.flags.logsCleared }] }
      ] },
      { group: 'Accounts', desc: 'Accounts with access to FIN-SRV-01.', items: [
        { title: 'Jordan Morris (j.morris)', desc: 'Former contractor · admin on FIN-SRV-01 · MFA ' + (a.mfa ? 'enabled' : 'not enrolled'), state: a.status === 'disabled' ? 'Disabled' : a.sessionsRevoked ? 'Sessions revoked' : 'Active session', tone: a.status === 'disabled' ? 'isolated' : a.sessionsRevoked ? 'warn' : 'bad',
          buttons: [{ action: 'revoke-sessions', target: 'j.morris', label: 'Revoke active sessions', disabled: a.sessionsRevoked }, { action: 'disable-account', target: 'j.morris', label: 'Disable account', disabled: a.status === 'disabled' }, { action: 'reset-creds', target: 'j.morris', label: 'Reset credentials', disabled: a.credentialsReset }, { action: 'enable-mfa', target: 'j.morris', label: 'Enable MFA', disabled: a.mfa }] },
        { title: 'David Osei (d.osei)', desc: 'System engineer · admin on FIN-SRV-01 · MFA enabled', state: d.status === 'disabled' ? 'Disabled' : 'Active', tone: d.status === 'disabled' ? 'bad' : 'good',
          buttons: [{ action: 'reset-creds', target: 'd.osei', label: 'Reset credentials' }, { action: 'disable-account', target: 'd.osei', label: 'Disable account', disabled: d.status === 'disabled' }] }
      ] },
      { group: 'Remote access & firewall', items: [
        { title: 'VPN MFA policy', desc: 'Employees: MFA required. Contractors: optional.', state: rt.flags.mfaPolicy ? 'MFA mandatory' : 'Optional for contractors', tone: rt.flags.mfaPolicy ? 'good' : 'warn', buttons: [{ action: 'mfa-policy', label: 'Enforce MFA for all VPN accounts', disabled: !!rt.flags.mfaPolicy }] },
        { title: 'Firewall: 203.0.113.77', desc: 'Source of the 01:12 VPN login (offshore VPS).', state: s.connections['c-m1-vpn'].status === 'blocked' ? 'Blocked' : 'Allowed', tone: s.connections['c-m1-vpn'].status === 'blocked' ? 'isolated' : 'warn', buttons: [{ action: 'block-conn', target: 'c-m1-vpn', label: 'Block source IP', disabled: s.connections['c-m1-vpn'].status === 'blocked' }] }
      ] },
      { group: 'Ransom demand', desc: 'The attackers demand cryptocurrency within 72 hours.', items: [
        { title: 'Negotiate / pay the ransom', desc: 'Request management approval to contact the attackers and pay for a decryption key.', state: rt.flags.ransomAsked ? 'Request denied' : 'Not requested', tone: 'neutral', buttons: [{ action: 'pay-ransom', label: 'Request payment approval', disabled: !!rt.flags.ransomAsked, confirm: 'Send a request to management to pay the ransom?' }] },
        { title: 'Recovery from backups', desc: 'Verify and restore finance data from BKP-VAULT-01 using the Backup Manager app.', buttons: [] }
      ] }
    ];
    return g;
  },

  backups(s, rt) {
    return Object.entries(BACKUPS).map(([id, b]): BackupView => {
      const v = rt.flags[`bk:${id}`];
      return { id, label: `${b.label} · ${id.toUpperCase()}`, time: b.time, source: 'FIN-SRV-01', size: b.size,
        status: rt.flags.restored === id ? 'Restored' : v === 'clean' ? 'Verified clean' : v === 'infected' ? 'Contains encrypted files' : 'Not verified',
        tone: rt.flags.restored === id ? 'good' : v === 'clean' ? 'good' : v === 'infected' ? 'bad' : 'neutral', note: b.note,
        buttons: [{ action: 'verify-backup', target: id, label: 'Verify integrity', disabled: !!v || s.devices['backup-srv'] === 'isolated' }, { action: 'restore-backup', target: id, label: 'Restore', disabled: !!rt.flags.restored, confirm: `Restore FIN-SRV-01 from ${id.toUpperCase()} (${b.time})?` }] };
    });
  },

  records(_s, rt): AccessRecord[] {
    const r: AccessRecord[] = [
      { id: 'e1-rec-backup', time: 'Jun 13 23:05', user: 'backup-svc', device: 'BKP-VAULT-01', activity: 'Nightly backup completed (offline copy)', source: '10.20.9.2', status: 'Success', tone: 'good' },
      { id: 'e1-rec-vpn', time: 'Jun 14 01:12', user: 'j.morris', device: 'VPN-GW-01', activity: 'VPN login — MFA: not enrolled', source: '203.0.113.77', status: 'Unusual location', tone: 'bad' },
      { id: 'e1-rec-mass', time: 'Jun 14 01:47', user: 'j.morris', device: 'FIN-SRV-01', activity: 'Mass file rename to *.locked (1,284 files)', source: '10.20.250.9', status: 'Critical', tone: 'bad' },
      { id: 'e1-rec-spread', time: 'Jun 14 01:52', user: 'j.morris', device: 'FILE-SRV-02', activity: 'Failed administrator logon ×37', source: '10.20.250.9', status: 'Failed', tone: 'warn' },
      { id: 'e1-rec-sarah', time: 'Jun 14 07:30', user: 's.khan', device: 'EMP-PC-01', activity: 'Workstation login', source: '10.30.1.21', status: 'Success', tone: 'good' },
      { id: 'e1-rec-printer', time: 'Jun 14 08:41', user: 'printer-svc', device: 'PRN-02', activity: 'Toner level low', source: '10.30.9.40', status: 'Info', tone: 'neutral' },
      { id: 'e1-rec-offboard', time: 'Jun 14 08:50', user: 'hr-system', device: 'HR-APP-01', activity: 'Ticket HR-2291: j.morris contract ended 14 days ago — deactivation pending', source: '10.40.3.4', status: 'Overdue', tone: 'warn' },
      { id: 'e1-rec-david', time: 'Jun 14 08:58', user: 'd.osei', device: 'FIN-SRV-01', activity: 'Console login', source: 'Local console', status: 'Success', tone: 'good' }
    ];
    if (rt.flags.spread) r.push({ id: 'e1-rec-spread', time: 'Today (live)', user: 'j.morris', device: 'FILE-SRV-02', activity: 'File encryption started', source: '10.20.5.14', status: 'Critical', tone: 'bad' });
    return r.filter((x, i, arr) => arr.findIndex(y => y.id === x.id && y.time === x.time) === i);
  },

  alerts(s, rt): Alert[] {
    const out: Alert[] = [];
    if (s.devices['fin-srv'] === 'compromised') out.push({ sev: 'critical', text: 'FIN-SRV-01: ransomware encryption detected (1,284 files *.locked)', time: '01:47', source: 'Endpoint protection' });
    if (!rt.flags.restored) out.push({ sev: 'high', text: 'Finance file share unavailable — payroll and supplier payments blocked', time: '08:55', source: 'Service monitor' });
    if (s.accounts['j.morris'].status === 'active' && !s.accounts['j.morris'].sessionsRevoked) out.push({ sev: 'high', text: 'VPN-GW-01: j.morris session active from 203.0.113.77 (no MFA)', time: '01:12', source: 'VPN gateway' });
    if (s.devices['file-srv'] === 'suspicious') out.push({ sev: 'medium', text: 'FILE-SRV-02: repeated failed admin logons from FIN-SRV-01', time: '01:52', source: 'Domain controller' });
    if (s.devices['file-srv'] === 'compromised') out.push({ sev: 'critical', text: 'FILE-SRV-02: ransomware encryption detected', time: 'live', source: 'Endpoint protection' });
    if (s.devices['fin-srv'] === 'isolated') out.push({ sev: 'info', text: 'FIN-SRV-01 isolated by SecOps', time: 'now', source: 'Network Monitor' });
    if (rt.flags.logsCleared) out.push({ sev: 'medium', text: 'Security logs cleared on FIN-SRV-01', time: 'now', source: 'Audit' });
    out.push({ sev: 'info', text: 'PRN-02: toner low', time: '08:41', source: 'Printer' });
    return out;
  },

  dialogue(npc, s, rt): DialogueNode | null {
    if (npc === 'david') {
      if (rt.status === 'reported') return { lines: [{ who: 'david', text: 'Finance is running again and the old contractor account is gone. Thanks for keeping your head.' }] };
      if (!rt.talked.david) return {
        lines: [
          { who: 'david', text: 'Thank goodness. Around 1:47 this morning the finance share started renaming everything to “.locked”. Nobody can open a single file.' },
          { who: 'david', text: 'Just before that, the VPN shows a login from j.morris — Jordan Morris, a contractor whose contract ended two weeks ago.' },
          { who: 'david', text: 'I phoned Jordan. He swears he hasn’t touched the VPN since he left. That login wasn’t him.' }
        ],
        choices: [{ id: 'record', label: '📌 Record David’s statement as evidence' }, { id: 'impact', label: 'What’s the business impact?' }, { id: 'pay', label: 'Should we just pay them?' }, { id: 'bye', label: 'I’ll check the server control computer.' }]
      };
      const lines = [] as DialogueNode['lines'];
      if (s.devices['fin-srv'] === 'compromised') lines.push({ who: 'david', text: 'FIN-SRV-01 is still connected. I can see it trying to log into FILE-SRV-02 every few seconds.' });
      else if (!rt.flags.removed) lines.push({ who: 'david', text: 'Good, it’s cut off. Before we wipe anything, make sure the logs are preserved — the insurers and police will ask.' });
      else if (!rt.flags.restored) lines.push({ who: 'david', text: 'The backup vault has a few sets. Careful — today’s 02:00 job ran after the attack had started.' });
      else if (s.devices['fin-srv'] !== 'normal') lines.push({ who: 'david', text: 'Files look good in the restore. Reconnect it when you’re satisfied it’s clean.' });
      else lines.push({ who: 'david', text: 'Everything’s green on my side. Alex wants the incident report.' });
      return { lines, choices: [{ id: 'record', label: '📌 Record David’s statement as evidence' }, { id: 'impact', label: 'What’s the business impact?' }, { id: 'bye', label: 'Thanks, David.' }] };
    }
    if (npc === 'alex') {
      if (rt.status === 'reported') return null;
      return {
        lines: [{ who: 'alex', text: 'Ransomware is a race, but don’t panic. Contain first, keep the evidence, then recover from something you’ve proven is clean.' }],
        choices: [{ id: 'hint', label: 'Can I get a hint?' }, { id: 'ransom', label: 'Are we going to pay the ransom?' }, { id: 'bye', label: 'On it.' }]
      };
    }
    const flavour: Partial<Record<typeof npc, string>> = {
      sarah: 'Is the finance system down? I can’t open the budget files and payroll is due Friday…',
      ryan: 'The auditors were meant to get finance numbers today. I guess that’s on hold?',
      marcus: 'Ransomware? On the finance server? Hope it didn’t reach the project shares.',
      james: 'I heard about the finance incident. Keep me posted if anything touches the government segment.'
    };
    return flavour[npc] ? { lines: [{ who: npc, text: flavour[npc]! }] } : null;
  },

  choose(ctx, npc, choice) {
    if (npc === 'david') {
      if (choice === 'record') { const ok = ctx.collect('e1-witness'); return { lines: [{ who: 'david', text: ok ? 'Sure — note it down: Jordan confirmed by phone at 08:40 that he hasn’t logged in since his contract ended.' : 'You already have my statement.' }] }; }
      if (choice === 'impact') return { lines: [{ who: 'david', text: 'Finance can’t run payroll or pay suppliers. And if FILE-SRV-02 gets hit too, half the company stops working.' }] };
      if (choice === 'pay') return { lines: [{ who: 'david', text: 'That’s above my pay grade. But from what I’ve read, paying doesn’t guarantee the key even works.' }] };
    }
    if (npc === 'alex') {
      if (choice === 'hint') return { lines: [{ who: 'alex', text: ransomware.hint(ctx.s, ctx.rt) }] };
      if (choice === 'ransom') return { lines: [{ who: 'alex', text: 'No. There’s no guarantee of a working decryptor, it funds the next attack and it may break sanctions rules. We restore from verified backups.' }] };
    }
    return null;
  },

  reply(ctx, kind, chatId, replyId) {
    if (kind !== 'wa') return;
    if (chatId === 'wa-david' && replyId === 'omw') { ctx.me('wa', chatId, 'On my way 🏃'); ctx.wa(chatId, 'David', 'Thanks. Server room — I’ll be by rack A.'); }
    if (chatId === 'wa-david' && replyId === 'wait') { ctx.me('wa', chatId, 'Can it wait until after my coffee?'); ctx.wa(chatId, 'David', 'Honestly? No. Finance is down and it may be spreading. Please hurry.'); }
    if (chatId === 'wa-david' && replyId === 'save-map') { ctx.me('wa', chatId, '📌 Saved VPN_Login_Map.png to the evidence locker.'); ctx.collect('e1-vpnmap'); }
  },

  onFsChange(ctx, profile, exists) {
    if (profile !== 'srv-ctrl') return;
    const gone = !exists(`${F}/VPN_Access_Log.txt`);
    if (gone && !ctx.rt.flags.logsDeleted) {
      ctx.set('logsDeleted', true);
      ctx.penalty('logs-deleted', 6, 'Deleted VPN_Access_Log.txt — key evidence of the intrusion.', 'evidence');
      ctx.log('delete-log', 'Deleted the VPN access log', 'bad', 'Deleting security logs destroys evidence. You can still restore it from the Recycle Bin.');
      ctx.emit({ type: 'toast', tone: 'bad', title: 'Evidence deleted', text: 'You deleted the VPN access log. Restore it from the Recycle Bin to recover the evidence.' });
    } else if (!gone && ctx.rt.flags.logsDeleted) {
      ctx.set('logsDeleted', false);
      ctx.s.missions.m1.penalties = ctx.s.missions.m1.penalties.filter(p => p.id !== 'logs-deleted');
      ctx.log('restore-log', 'Recovered the VPN access log from the Recycle Bin', 'info', 'You recovered the deleted log before it was permanently lost.');
      ctx.emit({ type: 'toast', tone: 'good', title: 'Evidence recovered', text: 'VPN_Access_Log.txt restored from the Recycle Bin.' });
    }
  }
};

export const m1Contained = (s: GameState, rt: MissionRuntime) => ransomware.contained(s, rt);
export type { Ctx };
