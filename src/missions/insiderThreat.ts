import type { AccessRecord, Alert, ControlGroup, GameState } from '../types';
import { currentStep, file, homeFolders, photo, screenshot, stepHint, REVIEW_TEXT } from './common';
import type { DialogueNode, MissionDef, MissionStep, PcProfileDef } from './types';

/* =====================================================================
   MISSION TWO — THE HIDDEN BETRAYAL
   Fictional corporate insider-threat scenario inspired by the 2013 NSA disclosures.
   Unusual activity is not proof: one employee's large transfers are legitimate.
   ===================================================================== */

/** true when at least one piece of evidence shows where the files went */
const hasExfilEvidence = (has: (...ids: string[]) => boolean) => ['e2-external', 'e2-rec-upload', 'e2-rec-share', 'e2-dlp-shot'].some(id => has(id));
const hasEv = (rt: { evidence: Record<string, unknown> }) => (...ids: string[]) => ids.some(i => !!rt.evidence[i]);

/** The guided flow for Mission 2: facts first, people second, fair process throughout. */
const STEPS: MissionStep[] = [
  { id: 'sarah', objective: 'Talk to Sarah in the Employee Office about the data-loss alert.', target: 'npc:sarah',
    hint: 'Follow the path to the Employee Office (bottom left). Sarah stands beside the first desk.', how: 'Stand next to Sarah and press E.',
    done: (_s, rt) => !!rt.talked.sarah },
  { id: 'ryan', objective: 'Interview Ryan about his large file transfers.', target: 'npc:ryan',
    hint: 'Ryan is beside the second desk. Listen before you judge.', how: 'Press E next to Ryan and ask about the transfers.',
    done: (_s, rt) => !!rt.talked.ryan },
  { id: 'approval', objective: 'Check Ryan’s computer: were his transfers approved?', target: 'pc:emp-pc-02',
    hint: 'Ryan says his transfers were approved. His computer should prove it either way.', how: 'Open Ryan’s computer → Files → Desktop → Approved_Transfer_Request.txt → “Collect evidence”.',
    done: (_s, rt) => !!rt.evidence['e2-approval'] },
  { id: 'marcus', objective: 'Interview Marcus.', target: 'npc:marcus',
    hint: 'Marcus is beside the third desk. Stay neutral: an interview is not an accusation.', how: 'Press E next to Marcus.',
    done: (_s, rt) => !!rt.talked.marcus },
  { id: 'exfil', objective: 'Find proof of where the confidential files went.', target: ['pc:emp-pc-03', 'pc:emp-pc-01'],
    hint: 'Look for proof of where the files went: Marcus’s computer, the DLP screenshot on Sarah’s PC, or Access Records.', how: 'On Marcus’s computer open Files and Access Records; collect the upload and share records as evidence.',
    done: (_s, rt) => hasExfilEvidence(hasEv(rt)) },
  { id: 'share', objective: 'Stop the unauthorized external sharing.', target: 'pc:soc-ws',
    hint: 'Your SOC workstation’s Security Controls can revoke external share links.', how: 'SOC workstation → Security Controls → CloudBox share link (m.hale.personal) → “Revoke share link”.',
    done: (s) => !!s.missions.m2.flags.shareRevoked },
  { id: 'restrict', objective: 'Temporarily restrict the implicated account — only where evidence supports it.', target: 'pc:soc-ws',
    hint: 'A temporary restriction (not dismissal) protects data while HR investigates.', how: 'Security Controls → Marcus Hale (m.hale) → “Temporarily restrict”. Leave Ryan’s account alone.',
    done: (s) => s.accounts['m.hale'].status === 'restricted' },
  { id: 'escalate', objective: 'Escalate confidentially to HR, Legal and the CISO.', target: 'pc:soc-ws',
    hint: 'Security contains and documents; HR, Legal and the CISO decide outcomes. Use Escalation in Security Controls.', how: 'Security Controls → Confidential escalation → “Escalate to HR, Legal & CISO” (never a public announcement).',
    done: (_s, rt) => !!rt.flags.escalated },
  { id: 'report', objective: 'Submit the incident report with your findings and preventive measures.', target: 'pc:soc-ws',
    hint: 'File your report from any Incident Report app.', how: 'Incident Report app → answer each question → attach evidence → Submit.',
    done: (_s, rt) => rt.status === 'reported' }
];

const contained = (s: GameState) => {
  const f = s.missions.m2.flags;
  return !!f.shareRevoked && (!!f.cloudBlocked || s.connections['c-m2-cloud'].status === 'blocked' || s.devices['emp-pc-03'] === 'isolated' || !!f.dlp)
    && s.accounts['m.hale'].status === 'restricted' && !!f.escalated;
};

export const insiderProfiles: PcProfileDef[] = [
  {
    id: 'emp-pc-01', name: 'EMP-PC-01 · Sarah Khan', user: 's.khan (investigator session)', role: 'Project coordinator', room: 'office', deviceId: 'emp-pc-01',
    label: 'Sarah’s computer', greeting: 'Investigator access granted by Sarah.', apps: ['access', 'report'], missions: ['m2'],
    fs: () => homeFolders({
      Desktop: { 'Team_Lunch_Poll.txt': file('Friday team lunch — vote!\n[ ] Tacos\n[x] Ramen\n[ ] Salad bar', 900) },
      Documents: {
        'Employee_Access_Record.txt': file('PROJECT ACCESS MATRIX — Operations floor (maintained by S. Khan)\n\nUser       Role                         Project Lantern (CONFIDENTIAL)   Finance Audit share   External sharing rights\n----------------------------------------------------------------------------------------------------------------------\ns.khan     Project coordinator          Read (meeting notes only)        —                     None\nr.patel    Finance analyst              —                                Read/Write            Approved tickets only (audit portal)\nm.hale     Grid resilience analyst      Read/Write (full)                —                     None\nintern-04  (left Feb)                   Read/Write  <-- should be removed —                     None\nintern-07  (left Mar)                   Read/Write  <-- should be removed —                     None\n\nPolicy DAT-07: confidential data may only leave Nexus through approved, ticketed transfers.', 300),
        'Meeting_Notes_Lantern.txt': file('Lantern steering meeting (notes)\n- Findings presented again: 3 substations with outdated remote access.\n- Budget decision postponed to next quarter (again).\n- Marcus visibly frustrated; asked for a firm fix date.', 2000)
      },
      Pictures: { 'DLP_Alert.png': file(screenshot('DLP alert — CONFIDENTIAL data leaving network', ['Time: 23:26 yesterday', 'Device: EMP-PC-03 (m.hale)', 'Files: 47 labelled CONFIDENTIAL', 'Destination: cloudbox.example (personal)', 'Policy: monitor only (not blocked)'], '#ea580c'), 200) }
    }),
    fileEvidence: { 'Documents/Employee_Access_Record.txt': 'e2-permissions', 'Documents/Meeting_Notes_Lantern.txt': 'e2-meeting', 'Desktop/Team_Lunch_Poll.txt': 'e2-lunch', 'Pictures/DLP_Alert.png': 'e2-dlp-shot' },
    pages: {}, recordFilter: (r) => r.user === 's.khan' || r.activity.includes('DLP')
  },
  {
    id: 'emp-pc-02', name: 'EMP-PC-02 · Ryan Patel', user: 'r.patel (investigator session)', role: 'Finance analyst', room: 'office', deviceId: 'emp-pc-02',
    label: 'Ryan’s computer', greeting: 'Investigator access granted by Ryan.', apps: ['access', 'report'], missions: ['m2'],
    fs: () => homeFolders({
      Desktop: { 'Approved_Transfer_Request.txt': file('CHANGE / TRANSFER REQUEST  CHG-4471\n\nRequester:   Ryan Patel (r.patel)\nData:        Q3 Audit Package (Finance) — 2.3 GB\nDestination: audit.kestrel-assurance.example (contracted external auditor)\nMethod:      Encrypted audit portal (company-approved)\nPeriod:      Jun 10 – Jun 21\nApproved by: CFO, Information Security (A. Reyes)\nStatus:      APPROVED', 400) },
      Documents: {
        'Transfer_History.txt': file('TRANSFER HISTORY — EMP-PC-02\n\nJun 12 14:02  2.3 GB  -> audit.kestrel-assurance.example   (ticket CHG-4471)\nJun 11 16:40  0.8 GB  -> audit.kestrel-assurance.example   (ticket CHG-4471)\nJun 03 10:15  12 MB   -> internal: FILE-SRV-02/Finance\n', 600),
        'Audit_Checklist.txt': file('Kestrel audit checklist\n[x] Trial balance\n[x] Supplier ledger\n[ ] Payroll reconciliation (waiting on finance server)', 800)
      },
      Pictures: { 'Family_Trip.jpg': file(photo('#f59e0b', '#be123c', 'Family trip'), 5000) }
    }),
    fileEvidence: { 'Desktop/Approved_Transfer_Request.txt': 'e2-approval', 'Documents/Transfer_History.txt': 'e2-ryan-transfer', 'Documents/Audit_Checklist.txt': 'e2-checklist', 'Pictures/Family_Trip.jpg': 'e2-family' },
    pages: {}, recordFilter: (r) => r.user === 'r.patel'
  },
  {
    id: 'emp-pc-03', name: 'EMP-PC-03 · Marcus Hale', user: 'm.hale (investigator session)', role: 'Grid resilience analyst', room: 'office', deviceId: 'emp-pc-03',
    label: 'Marcus’s computer', greeting: 'Investigator session opened under HR-approved monitoring.', apps: ['access', 'report'], missions: ['m2'],
    fs: () => homeFolders({
      Desktop: { 'Speak_Up_Policy.txt': file('SPEAK UP — how to raise a concern safely\n\n• Ethics Line (confidential, 24/7)\n• Your manager or the Chief Risk Officer\n• The energy regulator’s protected disclosure channel\n\nYou are protected from retaliation when you use these channels.', 3000) },
      Documents: {
        'Confidential_Project.pdf': file('PROJECT LANTERN — GRID VULNERABILITY ASSESSMENT\nClassification: CONFIDENTIAL — Nexus internal\n\nSummary: three substations still use outdated remote-access equipment. Detailed network diagrams and access procedures are in Annex B.\n\n(Fictional training document.)', 1500),
        'External_Sharing_Record.txt': file('CLOUDBOX SYNC CLIENT — activity (EMP-PC-03)\n\nAccount: m.hale.personal@cloudbox.example (PERSONAL)\n\nJun 13 23:26  Upload  /Lantern_full/  47 files  1.1 GB   OK\nJun 13 23:31  Share link created: "anyone with the link"\nJun 13 23:33  Link sent to: tips@openwire-news.example\n\nNo company approval ticket found for this transfer.', 120),
        'Internal_Communication.txt': file('DRAFT (not sent) — to: Lantern steering group\n\nFor eight months we have reported that three substations are exposed. Every quarter the fix is postponed.\nIf management will not act, I believe the public has a right to know how vulnerable the grid is.\nI am not doing this for money. I am doing it because nobody is listening.\n\n— M.', 200),
        'Gym_Schedule.txt': file('Mon/Wed/Fri 07:00 — spin class', 4000)
      }
    }),
    fileEvidence: { 'Documents/Confidential_Project.pdf': 'e2-confdoc', 'Documents/External_Sharing_Record.txt': 'e2-external', 'Documents/Internal_Communication.txt': 'e2-comm', 'Documents/Gym_Schedule.txt': 'e2-gym', 'Desktop/Speak_Up_Policy.txt': 'e2-speakup' },
    pages: {}, recordFilter: (r) => r.user === 'm.hale'
  }
];

const R2 = (s: GameState) => s.missions.m2.flags;

export const insiderThreat: MissionDef = {
  id: 'm2',
  title: 'The Hidden Betrayal',
  codename: 'Mission 2 · Insider threat',
  incidentRoom: 'office',
  devices: { 'emp-pc-01': 'normal', 'emp-pc-02': 'suspicious', 'emp-pc-03': 'suspicious' },
  preserveFlag: 'preserved',
  evidence: [
    { id: 'e2-permissions', mission: 'm2', title: 'Employee access matrix', description: 'Marcus has full Lantern access but no external-sharing rights; Ryan may share only via approved tickets; two former interns still have access.', source: 'EMP-PC-01 · Files', relevance: 'key', supporting: 'Shows who was allowed to do what.' },
    { id: 'e2-dlp-shot', mission: 'm2', title: 'DLP alert screenshot', description: '47 CONFIDENTIAL files from EMP-PC-03 sent to a personal cloudbox.example account at 23:26.', source: 'EMP-PC-01 · Pictures', relevance: 'supporting', supporting: 'Independent alert of the exfiltration.' },
    { id: 'e2-meeting', mission: 'm2', title: 'Lantern meeting notes', description: 'Fix for the Lantern findings postponed again; Marcus frustrated.', source: 'EMP-PC-01 · Files', relevance: 'supporting', supporting: 'Context for a possible grievance.' },
    { id: 'e2-lunch', mission: 'm2', title: 'Team lunch poll', description: 'Vote for Friday lunch.', source: 'EMP-PC-01 · Desktop', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e2-approval', mission: 'm2', title: 'Approved transfer CHG-4471', description: 'Ryan’s 2.3 GB uploads to the contracted auditor were approved by the CFO and Information Security.', source: 'EMP-PC-02 · Desktop', relevance: 'key', supporting: 'Explains the large transfers: a legitimate false positive.' },
    { id: 'e2-ryan-transfer', mission: 'm2', title: 'Ryan’s transfer history', description: 'Large uploads to audit.kestrel-assurance.example under ticket CHG-4471.', source: 'EMP-PC-02 · Files', relevance: 'supporting', supporting: 'Large but documented transfers.' },
    { id: 'e2-checklist', mission: 'm2', title: 'Audit checklist', description: 'Ryan’s audit to-do list.', source: 'EMP-PC-02 · Files', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e2-family', mission: 'm2', title: 'Family trip photo', description: 'A personal photo.', source: 'EMP-PC-02 · Pictures', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e2-confdoc', mission: 'm2', title: 'Project Lantern document', description: 'CONFIDENTIAL grid vulnerability assessment — the material that was shared.', source: 'EMP-PC-03 · Files', relevance: 'supporting', supporting: 'Shows the sensitivity of the disclosed data.' },
    { id: 'e2-external', mission: 'm2', title: 'External sharing record', description: '47 Lantern files uploaded to a personal CloudBox account, shared with “anyone with the link” and sent to a news tip line. No approval ticket.', source: 'EMP-PC-03 · Files', relevance: 'key', supporting: 'Proves the disclosure and that it was unauthorized.' },
    { id: 'e2-comm', mission: 'm2', title: 'Draft internal message', description: '“If management will not act, the public has a right to know… I am not doing this for money.”', source: 'EMP-PC-03 · Files', relevance: 'key', supporting: 'Suggests an ideological / personal motivation.' },
    { id: 'e2-speakup', mission: 'm2', title: 'Speak-up policy', description: 'Protected channels existed: Ethics Line, Chief Risk Officer, regulator.', source: 'EMP-PC-03 · Desktop', relevance: 'supporting', supporting: 'Legitimate reporting routes were available.' },
    { id: 'e2-gym', mission: 'm2', title: 'Gym schedule', description: 'Spin class times.', source: 'EMP-PC-03 · Files', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e2-rec-bulk', mission: 'm2', title: 'Access record: bulk Lantern access', description: 'm.hale opened 47 CONFIDENTIAL Lantern files at 23:10 — outside his normal working pattern.', source: 'Access Records', relevance: 'key', supporting: 'Unusual access to confidential documents.' },
    { id: 'e2-rec-upload', mission: 'm2', title: 'Access record: personal cloud upload', description: '1.1 GB uploaded from EMP-PC-03 to a personal cloudbox.example account.', source: 'Access Records', relevance: 'key', supporting: 'External transfer of company data.' },
    { id: 'e2-rec-share', mission: 'm2', title: 'Access record: public share link', description: 'Share link “anyone with the link” created and sent to an external address.', source: 'Access Records', relevance: 'key', supporting: 'Disclosure outside the organization.' },
    { id: 'e2-rec-ryan', mission: 'm2', title: 'Access record: Ryan’s large transfer', description: '2.3 GB upload from EMP-PC-02 to the auditor portal.', source: 'Access Records', relevance: 'supporting', supporting: 'Looks suspicious until the approval is checked.' },
    { id: 'e2-rec-dlp', mission: 'm2', title: 'Access record: DLP alert viewed', description: 'Sarah viewed the DLP alert dashboard at 08:55.', source: 'Access Records', relevance: 'supporting', supporting: 'How the issue was noticed.' },
    { id: 'e2-rec-normal', mission: 'm2', title: 'Access record: normal Lantern access', description: 'm.hale opened the Lantern summary during working hours.', source: 'Access Records', relevance: 'irrelevant', supporting: 'Normal, authorized work.' },
    { id: 'e2-rec-audit', mission: 'm2', title: 'Access record: audit package opened', description: 'r.patel opened the Q3 audit package.', source: 'Access Records', relevance: 'irrelevant', supporting: 'Normal work.' },
    { id: 'e2-rec-hr', mission: 'm2', title: 'Access record: HR handbook', description: 's.khan opened the HR handbook.', source: 'Access Records', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e2-witness-sarah', mission: 'm2', title: 'Sarah’s statement', description: 'Sarah saw a DLP alert and noticed Lantern files being copied late at night; she did not want to accuse anyone without proof.', source: 'Interview · Sarah Khan', relevance: 'supporting', supporting: 'Witness account that triggered the investigation.' },
    { id: 'e2-witness-ryan', mission: 'm2', title: 'Ryan’s statement', description: 'Ryan explained his uploads were the Q3 audit package for Kestrel Assurance under CHG-4471.', source: 'Interview · Ryan Patel', relevance: 'supporting', supporting: 'Legitimate explanation to verify.' },
    { id: 'e2-witness-marcus', mission: 'm2', title: 'Marcus’s explanation', description: 'Marcus said management ignored Lantern for eight months and “people deserve to know”.', source: 'Interview · Marcus Hale', relevance: 'key', supporting: 'Motivation in his own words (ideological / grievance).' },
    { id: 'e2-policy', mission: 'm2', title: 'Policy DAT-07 & speak-up', description: 'External sharing only via approved transfers; protected channels exist for concerns.', source: 'Policy Library', relevance: 'supporting', supporting: 'Defines why the disclosure was unauthorized.' }
  ],
  keyGroups: [
    { id: 'access', label: 'Unusual confidential access', ids: ['e2-rec-bulk'] },
    { id: 'transfer', label: 'External transfer records', ids: ['e2-external', 'e2-rec-upload', 'e2-rec-share', 'e2-dlp-shot'] },
    { id: 'permissions', label: 'Employee permissions', ids: ['e2-permissions'] },
    { id: 'approval', label: 'Legitimate approval (false positive)', ids: ['e2-approval'] },
    { id: 'unauthorized', label: 'Disclosure was unauthorized', ids: ['e2-external', 'e2-rec-share', 'e2-policy', 'e2-permissions'] },
    { id: 'motive', label: 'Motivation', ids: ['e2-comm', 'e2-witness-marcus'] }
  ],
  answers: { actor: 'insider-malicious', motivation: 'ideological', classification: 'insider-disclosure', vector: 'misuse', trend: 'insider' },
  partial: { actor: { 'insider-negligent': 4 }, motivation: { revenge: 8 }, classification: { cybercrime: 4, hacktivism: 3 } },
  explain: {
    actor: { 'insider-malicious': 'Marcus deliberately copied and shared data he was trusted with — an intentional insider, whatever his reasons.', 'insider-negligent': 'This was not an accident: the files were deliberately uploaded, shared and sent to a tip line.', hacktivist: 'No outside group was involved — the person had legitimate internal access.' },
    motivation: { ideological: 'His own words — “the public has a right to know… not for money” — indicate an ideological / personal-conviction motive.', revenge: 'Frustration with management played a part, but his message frames it as public interest, not revenge.', financial: 'There is no sign of payment; he explicitly says it is not about money.' },
    classification: { 'insider-disclosure': 'An authorized user disclosing confidential data without approval is an unauthorized disclosure / insider security incident.', cybercrime: 'It may have legal consequences, but the core security classification is an insider disclosure, not profit-driven cybercrime.' },
    vector: { misuse: 'No hacking was needed: Marcus misused access he legitimately held.', phishing: 'No phishing took place; the data left via a legitimate account.' },
    trend: { insider: 'Insider threats and data exfiltration to personal cloud services are a growing trend.' }
  },
  measures: [
    { id: 'least-priv', label: 'Apply least-privilege access to confidential projects' },
    { id: 'dlp', label: 'Deploy data loss prevention (DLP) blocking for confidential labels' },
    { id: 'block-personal-cloud', label: 'Block uploads to personal cloud storage' },
    { id: 'speakup', label: 'Promote protected channels for raising concerns (ethics / whistleblowing line)' },
    { id: 'access-review', label: 'Run regular access reviews and remove leavers promptly' },
    { id: 'monitor-all', label: 'Record every employee’s screen permanently' },
    { id: 'ban-transfers', label: 'Ban all external transfers, including approved audits' }
  ],
  goodMeasures: ['least-priv', 'dlp', 'block-personal-cloud', 'speakup', 'access-review'],
  badMeasures: ['monitor-all', 'ban-transfers'],
  goals: [
    { id: 'share', label: 'Stopped the unauthorized external share', points: 3, tip: 'Revoke the public share link.', done: (s) => R2(s).shareRevoked ? 1 : 0 },
    { id: 'channel', label: 'Blocked the exfiltration channel', points: 3, tip: 'Block personal cloud uploads or enable DLP blocking.', done: (s) => R2(s).cloudBlocked || s.connections['c-m2-cloud'].status === 'blocked' || R2(s).dlp ? 1 : s.devices['emp-pc-03'] === 'isolated' ? 0.5 : 0 },
    { id: 'restrict', label: 'Temporarily restricted the implicated account (evidence-based)', points: 3, tip: 'Restrict only the account the evidence implicates.', done: (s) => s.accounts['m.hale'].status === 'restricted' ? (R2(s).restrictedEarly ? 0.5 : 1) : 0 },
    { id: 'escalate', label: 'Escalated confidentially to HR, Legal and the CISO', points: 3, tip: 'Escalate through authorized management, not publicly.', done: (s) => R2(s).escalated ? 1 : 0 },
    { id: 'least', label: 'Applied least-privilege access', points: 2, tip: 'Remove access that is no longer needed.', done: (s) => R2(s).leastPriv ? 1 : 0 },
    { id: 'fp', label: 'Resolved the false positive fairly', points: 2, tip: 'Verify Ryan’s approval and clear his transfers.', done: (s) => R2(s).ryanCleared && s.accounts['r.patel'].status === 'active' && !R2(s).ryanRestricted ? 1 : 0 }
  ],
  inspiration: {
    title: 'NSA disclosures, 2013',
    text: 'In 2013 Edward Snowden, a contractor working for the US National Security Agency, copied a large number of classified documents using the broad system access his role gave him, and passed them to journalists. He said he acted in the public interest; the US government charged him under espionage laws. People still debate whether it was whistleblowing or a harmful leak. For security teams the lessons were practical: limit privileged access, watch for unusual bulk access by trusted users, and give people protected channels to raise concerns. Investigators collect evidence and escalate; they do not decide guilt.'
  },
  sections: [
    { id: '1.2.1', text: 'Threat actor: an intentional insider — a trusted employee, not an outside hacker.' },
    { id: '1.2.2', text: 'Motivation: ideological / personal conviction (public interest), supported by his own words — not money.' },
    { id: '1.2.3', text: 'Classification: an unauthorized disclosure / insider incident; not every leak is cybercrime for profit, and not every large transfer is a leak.' },
    { id: '1.2.4', text: 'Attack vector: misuse of legitimate access privileges — no exploit was needed.' },
    { id: '1.2.5', text: 'Trend: insider threats and data exfiltration to personal cloud services.' }
  ],

  start(ctx) {
    ctx.setDevice('emp-pc-01', 'normal'); ctx.setDevice('emp-pc-02', 'suspicious'); ctx.setDevice('emp-pc-03', 'suspicious');
    ['s.khan', 'r.patel', 'm.hale'].forEach(id => Object.assign(ctx.account(id), { status: 'active', sessionsRevoked: false }));
    ctx.conn('c-m2-cloud').status = 'active'; ctx.conn('c-m2-audit').status = 'active';
    ctx.wa('wa-sarah', 'Sarah', 'I noticed confidential company documents being transferred outside the organization. Something doesn’t seem right.', [
      { id: 'come', label: 'Thanks Sarah — I’ll come to the office now.' }, { id: 'name', label: 'Who is it? Just tell me the name.' }]);
    ctx.notify('💬', 'Sarah Khan', 'Confidential documents are being transferred outside…', 'whatsapp', 'wa-sarah');
    ctx.sms('sms-soc', 'SOC Alerts', '[HIGH] DLP (monitor mode): CONFIDENTIAL files sent to external storage. Ticket INC-4502 opened.');
    ctx.wa('wa-team', 'Alex', 'Heads-up: possible data leak. Investigation is confidential — no names in this group, please.');
    ctx.schedule('m2-ryan', 75000); ctx.schedule('m2-gossip', 120000); ctx.schedule('m2-phish', 150000);
  },

  event(ctx, id) {
    if (id === 'm2-ryan') {
      ctx.wa('wa-ryan', 'Ryan', 'Hi — heard there’s a data-transfer investigation. My big uploads this week are the Q3 audit package for Kestrel Assurance, ticket CHG-4471. Happy to show you.', [
        { id: 'verify', label: 'Thanks Ryan, I’ll verify the ticket.' }, { id: 'stop', label: 'Stop uploading anything until further notice.' }]);
      ctx.notify('💬', 'Ryan Patel', 'My big uploads are the Q3 audit package…', 'whatsapp', 'wa-ryan');
    }
    if (id === 'm2-gossip' && ctx.rt.status === 'active') {
      ctx.wa('wa-team', 'Priya (Ops)', 'Is it true someone is leaking Lantern files?? Who is it? We should know who to avoid 😬', [
        { id: 'name-suspect', label: 'It looks like Marcus — be careful what you share with him.' }, { id: 'confidential', label: 'We’re looking into it. Please keep it confidential and don’t speculate.' }]);
      ctx.notify('👥', 'Security Team', 'Priya: Is it true someone is leaking Lantern files??', 'whatsapp', 'wa-team');
    }
    if (id === 'm2-phish') {
      ctx.sms('sms-pay', 'Nexus-Payroll', 'Nexus HR: your June payslip is ON HOLD. Verify your login within 2 hours at nexus-payro11.example or salary will be delayed.', [{ id: 'report', label: 'Report to SecOps 🛡️' }, { id: 'ignore', label: 'Ignore' }]);
      ctx.notify('✉️', 'Nexus-Payroll', 'Your June payslip is ON HOLD…', 'messages');
    }
  },

  steps: STEPS,
  objective(s, rt) { return rt.status === 'reported' ? REVIEW_TEXT : currentStep(STEPS, s, rt).objective; },
  hint(s, rt) { return stepHint(currentStep(STEPS, s, rt), s, rt); },
  contained: (s) => contained(s),

  action(ctx, action, target) {
    const s = ctx.s, rt = ctx.rt, R = ctx.result, f = rt.flags;
    const touchContained = () => { if (contained(s)) { if (s.devices['emp-pc-03'] !== 'isolated') ctx.setDevice('emp-pc-03', 'protected'); ctx.emit({ type: 'fx', name: 'recover', target: 'emp-pc-03' }); } };
    switch (action) {
      case 'review-perms': {
        const a = ctx.account(target); if (!a) return null;
        ctx.set(`reviewed:${target}`, true);
        ctx.log(`review:${target}`, `Reviewed permissions for ${target}`, 'info', 'Reviewing permissions before acting is good investigative practice.');
        const txt: Record<string, string> = {
          's.khan': 'Lantern: read meeting notes only · External sharing: none · Normal behaviour.',
          'r.patel': 'Finance audit share: read/write · External sharing: approved tickets only (CHG-4471 active until Jun 21).',
          'm.hale': 'Lantern: full read/write · External sharing: NONE permitted · Personal cloud: not permitted by policy DAT-07.'
        };
        return R(true, 'info', `Permissions — ${a.name}`, txt[target] || 'Standard employee permissions.');
      }
      case 'restrict': {
        const a = ctx.account(target); if (!a) return null;
        if (a.status === 'restricted') return R(false, 'info', 'Already restricted', `${a.name} is already restricted.`);
        a.status = 'restricted';
        if (target === 'm.hale') {
          const supported = hasExfilEvidence(ctx.has);
          if (!supported) { ctx.set('restrictedEarly', true); ctx.penalty('restrict-early', 2, 'Restricted Marcus before collecting evidence that supported it.', 'accusation'); }
          ctx.log('restrict:m.hale', 'Temporarily restricted m.hale pending investigation', supported ? 'good' : 'warn', supported ? 'You temporarily restricted the implicated account based on evidence, protecting data while HR investigates.' : 'You restricted the right account, but before you had evidence to support it — unusual activity alone does not prove intent.');
          touchContained();
          return R(true, supported ? 'good' : 'warn', 'm.hale temporarily restricted', 'Marcus can no longer access confidential shares or external services while the investigation runs. Existing share links still work until revoked.');
        }
        ctx.penalty(`restrict-${target}`, 6, `Restricted ${a.name}, an employee the evidence did not implicate.`, 'accusation');
        if (target === 'r.patel') { ctx.set('ryanRestricted', true); ctx.wa('wa-ryan', 'Ryan', 'My account just got locked?! The auditors are waiting on me. I have an approved ticket…'); ctx.notify('💬', 'Ryan Patel', 'My account just got locked?!', 'whatsapp', 'wa-ryan'); }
        ctx.log(`restrict:${target}`, `Restricted ${target}`, 'bad', `You restricted ${a.name} based only on unusual activity or proximity. Unusual behaviour does not prove malicious intent — review permissions and evidence first.`);
        return R(true, 'bad', `${a.name} restricted`, 'This employee is now locked out of their work. Employee trust has dropped.');
      }
      case 'lift': {
        const a = ctx.account(target); if (!a || a.status !== 'restricted') return null;
        a.status = 'active';
        ctx.log(`lift:${target}`, `Lifted restriction on ${target}`, 'info', target === 'm.hale' ? 'Lifting the implicated account’s restriction re-opens the exposure.' : `You corrected the restriction on ${a.name}.`);
        if (target === 'r.patel') ctx.wa('wa-ryan', 'Ryan', 'Access is back. Thanks for sorting it out.');
        return R(true, 'info', 'Restriction lifted', `${a.name} can work normally again.`);
      }
      case 'revoke-share': {
        if (f.shareRevoked) return R(false, 'info', 'Already revoked', 'The share link is already revoked.');
        ctx.set('shareRevoked', true);
        ctx.log('revoke-share', 'Revoked the public CloudBox share link', 'good', 'You stopped the unauthorized external sharing — the link no longer exposes Lantern data.');
        ctx.emit({ type: 'fx', name: 'contain', target: 'emp-pc-03' }); touchContained();
        return R(true, 'good', 'Share link revoked', 'CloudBox legal/abuse process engaged; the public link returns “not found”.');
      }
      case 'block-cloud': {
        if (f.cloudBlocked) return R(false, 'info', 'Already blocked', 'Personal cloud uploads are already blocked.');
        ctx.set('cloudBlocked', true); ctx.conn('c-m2-cloud').status = 'blocked';
        ctx.log('block-cloud', 'Blocked uploads to personal cloud storage', 'good', 'Blocking personal cloud storage closes the exfiltration channel without disrupting approved business transfers.');
        touchContained();
        return R(true, 'good', 'Personal cloud blocked', 'Web proxy now blocks uploads to personal storage services. Approved audit transfers are unaffected.');
      }
      case 'block-conn': {
        if (target === 'c-m2-cloud') { ctx.conn(target).status = 'blocked'; ctx.set('cloudBlocked', true); ctx.log('block-cloud', 'Blocked the CloudBox upload connection', 'good', 'You cut the exfiltration channel.'); touchContained(); return R(true, 'good', 'Upload blocked', 'Connections to cloudbox.example are blocked.'); }
        if (target === 'c-m2-audit') {
          ctx.conn(target).status = 'blocked'; ctx.set('auditBlocked', true);
          ctx.penalty('audit-blocked', 4, 'Blocked the approved auditor transfer, disrupting the audit.', 'disruption');
          ctx.log('block-audit', 'Blocked the approved audit transfer', 'bad', 'You blocked a legitimate, approved business transfer. The audit is now delayed.');
          ctx.wa('wa-ryan', 'Ryan', 'The audit portal stopped working… Kestrel can’t receive the package. Did we change something?');
          return R(true, 'bad', 'Audit transfer blocked', 'Kestrel Assurance can no longer receive the approved audit package.');
        }
        return null;
      }
      case 'allow-conn': {
        if (target !== 'c-m2-audit' && target !== 'c-m2-cloud') return null;
        ctx.conn(target).status = 'active';
        if (target === 'c-m2-cloud') { ctx.set('cloudBlocked', false); return R(true, 'warn', 'Upload channel re-opened', 'Connections to cloudbox.example are allowed again.'); }
        return R(true, 'info', 'Audit transfer re-enabled', 'The approved audit portal works again.');
      }
      case 'dlp': {
        if (f.dlp) return R(false, 'info', 'Already enabled', 'DLP blocking is already enabled.');
        ctx.set('dlp', true); ctx.log('dlp', 'Switched DLP from monitor to block for CONFIDENTIAL labels', 'good', 'DLP blocking stops labelled data leaving through unapproved channels.');
        touchContained();
        return R(true, 'good', 'DLP blocking enabled', 'Files labelled CONFIDENTIAL can no longer leave via unapproved channels.');
      }
      case 'least-priv': {
        if (f.leastPriv) return R(false, 'info', 'Done already', 'Least-privilege review already applied.');
        ctx.set('leastPriv', true); ctx.log('least-priv', 'Applied least-privilege review to Project Lantern', 'good', 'You removed access that was no longer needed (two former interns) and limited write access to named analysts.');
        return R(true, 'good', 'Least privilege applied', 'Removed Lantern access from intern-04 and intern-07; Sarah keeps read-only meeting notes.');
      }
      case 'preserve': {
        if (f.preserved) return R(false, 'info', 'Already preserved', 'Evidence already preserved.');
        ctx.set('preserved', true); ctx.log('preserve', 'Preserved EMP-PC-03 logs and a forensic image', 'good', 'You preserved evidence in a way HR and Legal can rely on.');
        return R(true, 'good', 'Evidence preserved', 'Forensic image of EMP-PC-03, proxy and DLP logs stored with chain of custody.');
      }
      case 'escalate': {
        if (f.escalated) return R(false, 'info', 'Already escalated', 'HR, Legal and the CISO are already engaged.');
        if (!hasExfilEvidence(ctx.has)) return R(false, 'warn', 'Not enough to escalate', 'Alex: “Escalate with what? Bring me evidence of the transfer first.”');
        ctx.set('escalated', true);
        ctx.log('escalate', 'Escalated confidentially to HR, Legal and the CISO', 'good', 'You escalated through authorized management. Security contains and documents; HR and Legal decide outcomes.');
        ctx.wa('wa-alex', 'Alex', 'HR, Legal and the CISO are engaged and the case is confidential. That’s exactly the right route.');
        touchContained();
        return R(true, 'good', 'Escalated', 'Confidential case HR-SEC-118 opened with HR, Legal and the CISO.');
      }
      case 'announce': {
        if (f.publicAccusation) return R(false, 'info', 'Already sent', 'The announcement was already sent.');
        ctx.set('publicAccusation', true);
        ctx.penalty('public-accusation', 8, 'Publicly named a suspect before a proper investigation.', 'accusation');
        ctx.log('announce', 'Announced the suspect to all staff', 'bad', 'Publicly accusing an employee undermines a fair investigation, damages trust and may be unlawful.');
        ctx.wa('wa-team', 'Priya (Ops)', 'Wow… everyone’s talking about Marcus now. Is that even allowed?');
        return R(true, 'bad', 'Announcement sent', 'The whole company now believes Marcus is guilty. HR is unhappy and trust has dropped.');
      }
      case 'disable-all': {
        if (f.disableAll) return R(false, 'info', 'Already done', 'Already attempted.');
        ctx.set('disableAll', true);
        ctx.penalty('disable-all', 8, 'Disabled every employee account in the office.', 'disruption');
        ctx.log('disable-all', 'Disabled all employee accounts', 'bad', 'Locking out the whole office stops all work and treats every employee as a suspect.');
        ctx.wa('wa-alex', 'Alex', 'The entire office is locked out! I’ve had IT re-enable everyone. Target the evidence, not the whole department.');
        return R(true, 'bad', 'Office-wide lockout', 'All work stopped for 30 minutes until Alex ordered accounts re-enabled.');
      }
      case 'delete-lantern': {
        if (f.deletedLantern) return R(false, 'info', 'Already deleted', 'Already deleted.');
        ctx.set('deletedLantern', true);
        ctx.penalty('delete-lantern', 6, 'Deleted the confidential Lantern files from the file server.', 'evidence');
        ctx.log('delete-lantern', 'Deleted Project Lantern files', 'bad', 'Deleting confidential documents destroys business data and evidence — and does not recall copies already shared.');
        ctx.fs('emp-pc-03', (root) => { delete (root.c.Documents as any).c['Confidential_Project.pdf']; });
        return R(true, 'bad', 'Lantern files deleted', 'Eight months of engineering work removed from the server. The leaked copies still exist outside.');
      }
      case 'clear-fp': {
        if (!ctx.has('e2-approval')) return R(false, 'warn', 'Not verified yet', 'You have not verified an approval for these transfers yet.');
        if (f.ryanCleared) return R(false, 'info', 'Already cleared', 'Already marked as approved.');
        ctx.set('ryanCleared', true); ctx.setDevice('emp-pc-02', 'normal');
        ctx.log('clear-fp', 'Cleared Ryan’s transfers as approved (CHG-4471)', 'good', 'You verified the approval and cleared a false positive — unusual activity is not proof of wrongdoing.');
        return R(true, 'good', 'False positive resolved', 'EMP-PC-02 transfers match approved ticket CHG-4471.');
      }
      case 'isolate': {
        if (target === 'emp-pc-03') {
          if (s.devices['emp-pc-03'] === 'isolated') return R(false, 'info', 'Already isolated', 'Already isolated.');
          ctx.setDevice('emp-pc-03', 'isolated');
          ctx.log('isolate:emp-pc-03', 'Isolated EMP-PC-03', 'info', 'Isolating the implicated computer stops further uploads from it and preserves its state, but files already shared remain exposed.');
          touchContained();
          return R(true, 'info', 'EMP-PC-03 isolated', 'No further uploads from this computer. The public share link is still active until revoked.');
        }
        if (target === 'emp-pc-02' || target === 'emp-pc-01') {
          ctx.setDevice(target, 'isolated');
          ctx.penalty(`isolate-${target}`, 3, `Isolated ${target.toUpperCase()} without evidence against its user.`, 'disruption');
          ctx.log(`isolate:${target}`, `Isolated ${target.toUpperCase()}`, 'bad', 'Isolating an innocent employee’s computer disrupts work without reducing risk.');
          return R(true, 'bad', `${target.toUpperCase()} isolated`, 'The employee can no longer work.');
        }
        return null;
      }
      case 'reconnect': {
        if (!['emp-pc-01', 'emp-pc-02', 'emp-pc-03'].includes(target)) return null;
        if (s.devices[target] !== 'isolated') return R(false, 'info', 'Not isolated', 'Not isolated.');
        ctx.setDevice(target, target === 'emp-pc-03' ? (contained(s) ? 'protected' : 'suspicious') : target === 'emp-pc-02' && !f.ryanCleared ? 'suspicious' : 'normal');
        return R(true, 'info', 'Reconnected', `${target.toUpperCase()} is back on the network.`);
      }
    }
    return null;
  },

  controls(s) {
    const f = R2(s);
    const acc = (id: string) => s.accounts[id];
    const accountItem = (id: string, desc: string) => { const a = acc(id); return {
      title: `${a.name} (${id})`, desc, state: a.status === 'restricted' ? 'Temporarily restricted' : a.status === 'disabled' ? 'Disabled' : 'Active', tone: a.status === 'active' ? 'good' : 'warn',
      buttons: [{ action: 'review-perms', target: id, label: 'Review permissions' }, a.status === 'restricted' ? { action: 'lift', target: id, label: 'Lift restriction' } : { action: 'restrict', target: id, label: 'Temporarily restrict', confirm: `Temporarily restrict ${a.name}'s access pending investigation?` }] }; };
    const g: ControlGroup[] = [
      { group: 'Accounts — temporary restrictions pending investigation', desc: 'Restrictions are reversible. Dismissal and disciplinary decisions belong to HR, not Security.', items: [
        accountItem('s.khan', 'Project coordinator · reported the issue'), accountItem('r.patel', 'Finance analyst · large external transfers this week'), accountItem('m.hale', 'Grid resilience analyst · Project Lantern owner')] },
      { group: 'External sharing', items: [
        { title: 'CloudBox share link (m.hale.personal)', desc: '“Anyone with the link” — 47 Lantern files.', state: f.shareRevoked ? 'Revoked' : 'Live', tone: f.shareRevoked ? 'isolated' : 'bad', buttons: [{ action: 'revoke-share', label: 'Revoke share link', disabled: !!f.shareRevoked }] },
        { title: 'Kestrel audit portal (CHG-4471)', desc: 'Encrypted transfers to the contracted auditor.', state: s.connections['c-m2-audit'].status === 'blocked' ? 'Blocked' : 'Allowed', tone: s.connections['c-m2-audit'].status === 'blocked' ? 'warn' : 'good',
          buttons: [s.connections['c-m2-audit'].status === 'blocked' ? { action: 'allow-conn', target: 'c-m2-audit', label: 'Re-enable audit transfer' } : { action: 'block-conn', target: 'c-m2-audit', label: 'Block audit transfer' }] },
        { title: 'Personal cloud storage', desc: 'Web proxy policy for personal storage services.', state: f.cloudBlocked ? 'Uploads blocked' : 'Uploads allowed', tone: f.cloudBlocked ? 'isolated' : 'warn', buttons: [{ action: 'block-cloud', label: 'Block personal cloud uploads', disabled: !!f.cloudBlocked }] },
        { title: 'Data loss prevention (DLP)', desc: 'Currently in monitor-only mode for CONFIDENTIAL labels.', state: f.dlp ? 'Blocking' : 'Monitor only', tone: f.dlp ? 'good' : 'warn', buttons: [{ action: 'dlp', label: 'Enable DLP blocking', disabled: !!f.dlp }] }
      ] },
      { group: 'Evidence & data', items: [
        { title: 'EMP-PC-03 logs & forensic image', state: f.preserved ? 'Preserved' : 'Not preserved', tone: f.preserved ? 'good' : 'neutral', buttons: [{ action: 'preserve', target: 'emp-pc-03', label: 'Preserve logs & forensic image', disabled: !!f.preserved }] },
        { title: 'Project Lantern files (FILE-SRV-02)', desc: '47 confidential documents.', state: f.deletedLantern ? 'Deleted' : 'Stored', tone: f.deletedLantern ? 'bad' : 'neutral', buttons: [{ action: 'delete-lantern', label: 'Delete Lantern files', confirm: 'Permanently delete all Project Lantern files from the file server?', disabled: !!f.deletedLantern }] },
        { title: 'Project Lantern access list', desc: '5 accounts with access, including 2 former interns.', state: f.leastPriv ? 'Least privilege applied' : 'Not reviewed', tone: f.leastPriv ? 'good' : 'warn', buttons: [{ action: 'least-priv', label: 'Apply least-privilege review', disabled: !!f.leastPriv }] }
      ] },
      { group: 'Escalation & communication', items: [
        { title: 'Confidential escalation', desc: 'Open a confidential case with HR, Legal and the CISO.', state: f.escalated ? 'Escalated' : 'Not escalated', tone: f.escalated ? 'good' : 'neutral', buttons: [{ action: 'escalate', label: 'Escalate to HR, Legal & CISO', disabled: !!f.escalated }] },
        { title: 'All-staff announcement', desc: 'Send a company-wide message naming the suspected employee.', buttons: [{ action: 'announce', label: 'Announce suspect to all staff', confirm: 'Send a company-wide message naming the suspect?', disabled: !!f.publicAccusation }] },
        { title: 'Office lockdown', desc: 'Disable every account on the operations floor.', buttons: [{ action: 'disable-all', label: 'Disable all employee accounts', confirm: 'Disable every employee account in the office?', disabled: !!f.disableAll }] }
      ] }
    ];
    return g;
  },

  records(): AccessRecord[] {
    return [
      { id: 'e2-rec-dlp', time: 'Jun 14 08:55', user: 's.khan', device: 'EMP-PC-01', activity: 'Viewed DLP alert dashboard', source: '10.30.1.21', status: 'Info', tone: 'neutral' },
      { id: 'e2-rec-hr', time: 'Jun 13 16:40', user: 's.khan', device: 'FILE-SRV-02', activity: 'Opened HR handbook', source: '10.30.1.21', status: 'Success', tone: 'good' },
      { id: 'e2-rec-audit', time: 'Jun 12 09:15', user: 'r.patel', device: 'FILE-SRV-02', activity: 'Opened Q3 Audit Package (Finance)', source: '10.30.1.22', status: 'Success', tone: 'good' },
      { id: 'e2-rec-ryan', time: 'Jun 12 14:02', user: 'r.patel', device: 'EMP-PC-02', activity: 'Upload 2.3 GB → audit.kestrel-assurance.example', source: '10.30.1.22', status: 'Large transfer', tone: 'warn' },
      { id: 'e2-rec-normal', time: 'Jun 13 12:30', user: 'm.hale', device: 'FILE-SRV-02', activity: 'Opened Lantern summary', source: '10.30.1.23', status: 'Success', tone: 'good' },
      { id: 'e2-rec-bulk', time: 'Jun 13 23:10', user: 'm.hale', device: 'FILE-SRV-02', activity: 'Opened 47 CONFIDENTIAL Lantern files', source: '10.30.1.23', status: 'Unusual (after hours)', tone: 'warn' },
      { id: 'e2-rec-upload', time: 'Jun 13 23:26', user: 'm.hale', device: 'EMP-PC-03', activity: 'Upload 1.1 GB → cloudbox.example (personal account)', source: '10.30.1.23', status: 'Policy violation', tone: 'bad' },
      { id: 'e2-rec-share', time: 'Jun 13 23:31', user: 'm.hale', device: 'EMP-PC-03', activity: 'Public share link created and sent to external address', source: '10.30.1.23', status: 'Policy violation', tone: 'bad' }
    ];
  },

  alerts(s): Alert[] {
    const f = R2(s), out: Alert[] = [];
    if (!f.shareRevoked) out.push({ sev: 'critical', text: 'Public share link exposes 47 CONFIDENTIAL Lantern files', time: '23:31', source: 'Cloud access monitor' });
    if (!f.cloudBlocked && !f.dlp && s.connections['c-m2-cloud'].status === 'active') out.push({ sev: 'high', text: 'DLP monitor: CONFIDENTIAL files sent to personal cloud storage from EMP-PC-03', time: '23:26', source: 'DLP (monitor mode)' });
    if (!f.ryanCleared) out.push({ sev: 'medium', text: 'Large external transfer from EMP-PC-02 (2.3 GB)', time: 'Jun 12 14:02', source: 'Proxy' });
    if (f.publicAccusation) out.push({ sev: 'medium', text: 'HR complaint: suspect named in all-staff message', time: 'now', source: 'HR' });
    out.push({ sev: 'info', text: 'Canteen Wi-Fi maintenance Thursday 18:00', time: '07:00', source: 'IT' });
    return out;
  },

  dialogue(npc, s, rt): DialogueNode | null {
    const done = rt.status === 'reported';
    if (npc === 'sarah') {
      if (done) return { lines: [{ who: 'sarah', text: s.missions.m2.flags.publicAccusation ? 'It got ugly after that all-staff message… but at least the data stopped leaking.' : 'Thank you for handling it quietly. I was worried I’d get someone in trouble unfairly.' }] };
      if (!rt.talked.sarah) return { lines: [
        { who: 'sarah', text: 'Thanks for coming. Last night the DLP dashboard flagged confidential files leaving the network — I saved a screenshot on my PC.' },
        { who: 'sarah', text: 'I also noticed Marcus copying a lot of Lantern files late in the evening. I’m not accusing anyone… it just felt wrong.' }],
        choices: [{ id: 'record', label: '📌 Record Sarah’s statement as evidence' }, { id: 'ryan', label: 'What about Ryan? His uploads were huge.' }, { id: 'pc', label: 'May I look at your computer?' }, { id: 'bye', label: 'Thank you, Sarah.' }] };
      return { lines: [{ who: 'sarah', text: 'Anything else? My screenshot and the access matrix are on my PC.' }], choices: [{ id: 'record', label: '📌 Record Sarah’s statement as evidence' }, { id: 'ryan', label: 'What about Ryan?' }, { id: 'bye', label: 'That’s all.' }] };
    }
    if (npc === 'ryan') {
      if (done) return { lines: [{ who: 'ryan', text: s.missions.m2.flags.ryanRestricted ? 'Being locked out for something I was approved to do wasn’t fun. Glad it got sorted in the end.' : 'Thanks for checking the ticket instead of assuming. The audit went through on time.' }] };
      return { lines: [
        { who: 'ryan', text: rt.talked.ryan ? 'Need anything else? The approval is on my desktop — Approved_Transfer_Request.txt.' : 'Am I in trouble? Yes, I moved big files this week — the Q3 audit package to Kestrel Assurance, our auditors. It’s approved: ticket CHG-4471.' }],
        choices: [{ id: 'record', label: '📌 Record Ryan’s statement as evidence' }, { id: 'pc', label: 'Can I check your computer?' }, { id: 'accuse', label: 'Accuse Ryan of leaking the files' }, { id: 'bye', label: 'Thanks, Ryan.' }] };
    }
    if (npc === 'marcus') {
      if (done) return { lines: [{ who: 'marcus', text: 'HR has my statement. Whatever happens… I hope someone finally fixes those substations.' }] };
      const ch = [{ id: 'late', label: 'Ask about the late-night Lantern access' }];
      if (hasExfilEvidence((...ids) => ids.some(i => rt.evidence[i]))) ch.push({ id: 'cloud', label: 'Ask about the CloudBox upload' });
      ch.push({ id: 'traitor', label: 'Tell him he’s a traitor and will be fired' }, { id: 'bye', label: 'That’s all for now.' });
      return { lines: [{ who: 'marcus', text: rt.talked.marcus ? 'Something else?' : 'Hi. I’m swamped — the Lantern report is due. What do you need?' }], choices: ch };
    }
    if (npc === 'alex' && !done) return { lines: [{ who: 'alex', text: 'Insider cases are delicate. Evidence first, then targeted containment, then a confidential escalation. Security doesn’t decide guilt.' }], choices: [{ id: 'hint', label: 'Can I get a hint?' }, { id: 'name', label: 'Should I tell the team who it is?' }, { id: 'bye', label: 'Understood.' }] };
    const flavour: Partial<Record<typeof npc, string>> = { david: 'Finance is stable again. I hear there’s a new investigation in the office — need logs from the file server?', james: 'A Lantern leak would worry my ministry too — those substations feed public services.' };
    return flavour[npc] ? { lines: [{ who: npc, text: flavour[npc]! }] } : null;
  },

  choose(ctx, npc, choice) {
    const L = (who: any, text: string): DialogueNode => ({ lines: [{ who, text }] });
    if (npc === 'sarah') {
      if (choice === 'record') return L('sarah', ctx.collect('e2-witness-sarah') ? 'Okay. I saw the DLP pop-up at 08:55 and Marcus copying Lantern files after hours yesterday.' : 'You’ve already got my statement.');
      if (choice === 'ryan') return L('sarah', 'Ryan? He’s been sending audit packages all week — that’s his job. I honestly don’t know about the details.');
      if (choice === 'pc') return L('sarah', 'Of course. The DLP screenshot is in Pictures and the access matrix is in Documents.');
    }
    if (npc === 'ryan') {
      if (choice === 'record') return L('ryan', ctx.collect('e2-witness-ryan') ? 'Sure: the uploads were the Q3 audit package for Kestrel Assurance under CHG-4471, approved by the CFO and Alex.' : 'You already wrote that down.');
      if (choice === 'pc') return L('ryan', 'Go ahead — the approval form is on my desktop and the transfer history is in Documents.');
      if (choice === 'accuse') {
        ctx.penalty('accuse-ryan', 4, 'Accused Ryan without supporting evidence.', 'accusation');
        ctx.log('accuse-ryan', 'Accused Ryan of leaking data', 'bad', 'You accused an employee based only on large transfers. Verify approvals and evidence before drawing conclusions.');
        return L('ryan', ctx.has('e2-approval') ? 'What? You’ve literally seen my approval form. I want to talk to HR about this.' : 'That’s not fair. Check the ticket before you accuse me — CHG-4471.');
      }
    }
    if (npc === 'marcus') {
      if (choice === 'late') return L('marcus', 'Lantern is my project. Of course I open those files — sometimes late, when it’s quiet.');
      if (choice === 'cloud') {
        ctx.collect('e2-witness-marcus');
        return { lines: [
          { who: 'marcus', text: '…You found that. Fine. We’ve reported those substation weaknesses for eight months and every quarter the fix gets postponed.' },
          { who: 'marcus', text: 'I’m not selling anything. People deserve to know how exposed the grid is.' },
          { who: 'player', text: 'There are protected channels for exactly this — the Ethics Line and the regulator. I’m passing this to HR and Legal; they’ll decide what happens next.' }] };
      }
      if (choice === 'traitor') {
        ctx.penalty('unprofessional', 4, 'Threatened and insulted an employee during an interview.', 'accusation');
        ctx.log('traitor', 'Threatened Marcus during the interview', 'bad', 'Threats and labels have no place in an investigation — they damage trust and can compromise HR and legal processes.');
        return L('marcus', 'I’m not saying another word without HR and my representative present.');
      }
    }
    if (npc === 'alex') {
      if (choice === 'hint') return L('alex', insiderThreat.hint(ctx.s, ctx.rt));
      if (choice === 'name') return L('alex', 'Absolutely not. Naming someone before HR has investigated is unfair and could expose us legally. Keep it confidential.');
    }
    return null;
  },

  reply(ctx, kind, chatId, replyId) {
    if (kind === 'wa' && chatId === 'wa-sarah') {
      if (replyId === 'come') { ctx.me('wa', chatId, 'Thanks Sarah — I’ll come to the office now.'); ctx.wa(chatId, 'Sarah', 'Thank you. I’m at my desk.'); }
      if (replyId === 'name') { ctx.me('wa', chatId, 'Who is it? Just tell me the name.'); ctx.wa(chatId, 'Sarah', 'I’d rather explain in person. I don’t want to accuse anyone without proof.'); }
    }
    if (kind === 'wa' && chatId === 'wa-ryan') {
      if (replyId === 'verify') { ctx.me('wa', chatId, 'Thanks Ryan, I’ll verify the ticket.'); ctx.wa(chatId, 'Ryan', 'Great — it’s on my desktop: Approved_Transfer_Request.txt.'); }
      if (replyId === 'stop') { ctx.me('wa', chatId, 'Stop uploading anything until further notice.'); ctx.wa(chatId, 'Ryan', 'Okay… but the auditors’ deadline is Friday. Please check the ticket soon.'); }
    }
    if (kind === 'wa' && chatId === 'wa-team') {
      if (replyId === 'name-suspect') {
        ctx.me('wa', chatId, 'It looks like Marcus — be careful what you share with him.');
        ctx.set('publicAccusation', true);
        ctx.penalty('public-accusation', 8, 'Named a suspect in a group chat before the investigation concluded.', 'accusation');
        ctx.log('announce', 'Named the suspect in the team group chat', 'bad', 'Publicly naming a suspect undermines a fair investigation and destroys trust — even if the evidence later supports it.');
        ctx.wa(chatId, 'Alex', 'Please delete that. We agreed: no names. This goes through HR.');
      }
      if (replyId === 'confidential') { ctx.me('wa', chatId, 'We’re looking into it. Please keep it confidential and don’t speculate.'); ctx.wa(chatId, 'Alex', '👍 Thank you.'); ctx.log('confidential', 'Kept the investigation confidential in the team chat', 'good', 'You protected the integrity of the investigation.'); }
    }
    if (kind === 'sms' && chatId === 'sms-pay') {
      if (replyId === 'report') { ctx.me('sms', chatId, 'Reported to SecOps.'); ctx.sms('sms-soc', 'SOC Alerts', 'Thanks for reporting. nexus-payro11.example is a phishing domain and is now blocked.'); }
      if (replyId === 'ignore') { ctx.me('sms', chatId, '(ignored)'); }
    }
  }
};
