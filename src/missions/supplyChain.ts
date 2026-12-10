import type { AccessRecord, Alert, ControlGroup, GameState } from '../types';
import { currentStep, dir, file, homeFolders, photo, screenshot, stepHint } from './common';
import type { DialogueLine, DialogueNode, MissionDef, MissionStep, PcProfileDef, SoftwareView } from './types';

/* =====================================================================
   MISSION THREE — THE SILENT ENEMY
   Fictional adaptation inspired by the 2020 SolarWinds supply chain compromise.
   Teaches: supply chain compromise, APTs, and why espionage ≠ cyber warfare.
   ===================================================================== */

const D = 'Documents/NetPulse_Investigation';
const INSTALLS: Record<string, { system: string; device: string; version: string; trojan: boolean }> = {
  'np-gov': { system: 'GOV-DATA-01', device: 'gov-data', version: '8.4.2', trojan: true },
  'np-grid': { system: 'GRID-MON-02', device: 'grid-mon', version: '8.4.2', trojan: true },
  'np-hr': { system: 'HR-APP-01', device: 'hr-app', version: '8.3.9', trojan: false }
};
const F3 = (s: GameState) => s.missions.m3.flags;
const agentSafe = (s: GameState, id: string) => !!F3(s)[`suspended:${id}`] || (!!F3(s).installed843 && !F3(s).hotfix);
const c2Blocked = (s: GameState) => s.connections['c-m3-c2'].status === 'blocked' && s.connections['c-m3-c2b'].status === 'blocked';
const essentialUp = (s: GameState) => s.devices['grid-mon'] !== 'isolated' && s.devices['grid-mon'] !== 'offline' && s.connections['c-m3-grid'].status === 'active';
const usedTerm = (rt: { opened: string[] }) => rt.opened.some(p => p.startsWith('gov-term'));

/** The guided flow for Mission 3: precise containment that keeps the grid online. */
const STEPS: MissionStep[] = [
  { id: 'call', objective: 'Answer James’s call about suspicious infrastructure activity.', target: 'phone',
    hint: 'Your phone is ringing. Open it (P or the Phone button) and answer. Missed it? Call James back from Recents.', how: 'Press P → tap the green Answer button, or Phone → Recents → James.',
    done: (_s, rt) => !!rt.flags.briefed || !!rt.talked.james },
  { id: 'james', objective: 'Go to the Government Data Centre and talk to James.', target: 'npc:james',
    hint: 'Follow the path to the Government Data Centre (bottom right). James is waiting inside.', how: 'Stand next to James and press E.',
    done: (_s, rt) => !!rt.talked.james || usedTerm(rt) },
  { id: 'term', objective: 'Examine the government security terminal.', target: 'pc:gov-term',
    hint: 'The government security terminal is on the desk on the right side of the Government Data Centre.', how: 'Stand in front of the desk and press E; read Security Centre and Threat Intelligence.',
    done: (_s, rt) => usedTerm(rt) },
  { id: 'c2', objective: 'Block the unknown domain both systems keep calling.', target: 'pc:gov-term',
    hint: 'Both affected hosts talk to the same unknown domain. The Network Monitor or Security Controls can block it.', how: 'Security Controls → cdn-telemetry-sync.example → “Block at firewall & DNS”. Keep the grid telemetry feed allowed.',
    done: (s) => c2Blocked(s) },
  { id: 'suspend', objective: 'Suspend only the tampered NetPulse agents.', target: 'pc:gov-term',
    hint: 'Software Update Manager: verify each NetPulse installation. Suspend only the tampered ones.', how: 'Software Update Manager → “Verify integrity” on each NetPulse install → “Suspend software” only where the hash does not match.',
    done: (s) => agentSafe(s, 'np-gov') && agentSafe(s, 'np-grid') },
  { id: 'install', objective: 'Verify and install the genuine replacement package.', target: 'pc:gov-term',
    hint: (_s, rt) => rt.flags.hotfix ? 'The “hotfix” from the SMS was fake. Remove it and install the verified 8.4.3 package instead.' : 'Only one replacement package matches the vendor notice. Verify before you install.',
    how: 'Software Update Manager → “Verify package” on 8.4.3 → “Approve & install on affected systems”. Ignore the 8.4.4 “hotfix”.',
    done: (_s, rt) => !!rt.flags.installed843 && !rt.flags.hotfix },
  { id: 'grid', objective: 'Make sure grid telemetry is back online.', target: 'pc:gov-term',
    hint: '40,000 homes rely on GRID-MON-02. Reconnect it and allow its telemetry feed.', how: 'Network Monitor → GRID-MON-02 → “Reconnect to network”; Security Controls → grid-ops feed → “Re-enable telemetry feed”.',
    done: (s) => essentialUp(s) },
  { id: 'cert', objective: 'Coordinate with James and the national CERT.', target: 'pc:gov-term',
    hint: 'This campaign hits other organizations too — coordinate with James and the national CERT.', how: 'Security Controls → Government liaison / national CERT → “Coordinate with James & national CERT”. No public attribution.',
    done: (_s, rt) => !!rt.flags.escalated },
  { id: 'report', objective: 'Submit the incident report. Choose the classification the evidence supports.', target: ['pc:gov-term', 'pc:soc-ws'],
    hint: 'Think carefully: who benefits from quietly reading records — is that crime, warfare, terrorism or espionage?', how: 'Incident Report app → answer each question → attach evidence → Submit.',
    done: (_s, rt) => rt.status === 'reported' }
];

const contained = (s: GameState) => c2Blocked(s) && agentSafe(s, 'np-gov') && agentSafe(s, 'np-grid') && !!F3(s).installed843 && !F3(s).hotfix && essentialUp(s) && !!F3(s).escalated;

export const supplyProfiles: PcProfileDef[] = [{
  id: 'gov-term', name: 'GOV-TERM-01 · Government Security Terminal', user: 'liaison.secops', role: 'Joint security operations', room: 'gov', deviceId: 'gov-term',
  label: 'Government security terminal', greeting: 'Restricted government segment. All actions are audited.', apps: ['security', 'netmon', 'access', 'controls', 'updates', 'report'], missions: ['m3'], openApp: 'security',
  fs: () => homeFolders({
    Desktop: { 'Canteen_Menu.txt': file('This week in the canteen: lentil soup, grilled vegetables, fruit salad.', 2000) },
    Documents: {
      'NetPulse_Investigation': dir({
        'Software_Update_History.txt': file('SOFTWARE UPDATE HISTORY — Government segment\n\nDate        System        Software              Version   Source                               Signature\n-----------------------------------------------------------------------------------------------------------\nJan 15      HR-APP-01     NetPulse Monitor      8.3.9     updates.meridian-systems.example      Valid\nMar 03 02:14 GOV-DATA-01  NetPulse Monitor      8.4.2     updates.meridian-systems.example      Valid (!)\nMar 03 02:16 GRID-MON-02  NetPulse Monitor      8.4.2     updates.meridian-systems.example      Valid (!)\n\nHR-APP-01 is excluded from automatic updates (change freeze) and still runs 8.3.9.', 900),
        'Network_Connection_Log.txt': file('OUTBOUND CONNECTIONS — firewall FW-01 (extract)\n\nSource        Process            Destination                          Pattern            Size\n--------------------------------------------------------------------------------------------\nGRID-MON-02   gridtelemetry.exe  grid-ops.nexus-energy.example        continuous         normal (essential)\nGOV-DATA-01   netpulse.exe       cdn-telemetry-sync.example           every 60 min       4–12 KB encoded\nGRID-MON-02   netpulse.exe       cdn-telemetry-sync.example           every 60 min       4–12 KB encoded\nHR-APP-01     netpulse.exe       updates.meridian-systems.example     daily              normal\n\nFirst beacon to cdn-telemetry-sync.example: Mar 05 (two days after the 8.4.2 update).\nNo connection to that domain before Mar 05.', 700),
        'Vendor_Security_Notice.txt': file('MERIDIAN SYSTEMS — SECURITY NOTICE MSA-2026-03\n\nWe have identified that NetPulse Monitor build 8.4.2 was tampered with inside our build environment.\nThe build carries our valid code-signing signature.\n\nIndicators: outbound connections to cdn-telemetry-sync.example; process netpulse.exe.\n\nRecommended actions:\n 1. Suspend NetPulse 8.4.2 agents (do NOT shut down host systems).\n 2. Block cdn-telemetry-sync.example at firewall and DNS.\n 3. Preserve logs for investigators.\n 4. Install 8.4.3 ONLY from the official portal and verify:\n    SHA-256 7f3a…c91e\n 5. Rotate credentials of the NetPulse service account.\n\nMeridian will never send hotfixes by e-mail.', 300),
        'Infrastructure_Status.txt': file('INFRASTRUCTURE STATUS — Government Data Centre\n\nGRID-MON-02   Live grid telemetry for 40,000 homes and two hospitals. ESSENTIAL — must stay online.\nGOV-DATA-01   Citizen permit records (regional government). Important; short outage acceptable.\nHR-APP-01     Human resources. Not time-critical.\n\nNo service disruption or data deletion observed.', 1200),
        'Threat_Intelligence_Report.txt': file('NATIONAL CERT — THREAT INTELLIGENCE REPORT (fictional) · TLP:AMBER\n\nCampaign:      “SILENT HERON”\nAssessment:    Highly likely state-sponsored advanced persistent threat (APT)\nObjective:     Long-term intelligence gathering from government and energy organizations\nTechniques:    Trojanized software updates (supply chain), low-and-slow encoded beacons, selective data collection\nImpact so far: No destructive actions observed. Victims: 3 agencies, 2 utilities.\n\nAttribution to a specific country is a government decision and has not been made public.', 600),
        'Printer_Maintenance.txt': file('Printer GOV-PRN-1 maintenance scheduled for Friday.', 3000)
      })
    },
    Pictures: {
      'Beacon_Pattern.png': file(screenshot('Outbound beacons — netpulse.exe', ['Destination: cdn-telemetry-sync.example', 'Interval: every 60 minutes', 'Started: Mar 05', 'Hosts: GOV-DATA-01, GRID-MON-02'], '#f59e0b', [8, 9, 8, 10, 9, 8, 11, 9, 10, 8, 9, 10, 9, 8]), 400),
      'Server_Hall.jpg': file(photo('#334155', '#0f172a', 'Server hall B'), 8000)
    }
  }),
  fileEvidence: {
    [`${D}/Software_Update_History.txt`]: 'e3-updates', [`${D}/Network_Connection_Log.txt`]: 'e3-netlog', [`${D}/Vendor_Security_Notice.txt`]: 'e3-vendor',
    [`${D}/Infrastructure_Status.txt`]: 'e3-infra', [`${D}/Threat_Intelligence_Report.txt`]: 'e3-intel', [`${D}/Printer_Maintenance.txt`]: 'e3-printer',
    'Desktop/Canteen_Menu.txt': 'e3-canteen', 'Pictures/Beacon_Pattern.png': 'e3-beacon', 'Pictures/Server_Hall.jpg': 'e3-hall'
  },
  pages: {
    'intel.nexus.local/advisories/silent-heron': {
      title: 'CERT advisory — Silent Heron', short: 'CERT Advisory', site: 'Nexus Threat Intelligence Portal', evidenceId: 'e3-cert',
      html: `<span class="tag">TLP:AMBER · FICTIONAL</span><h1>National CERT relay: “Silent Heron” supply chain campaign</h1><p>Multiple government and energy organizations received a trojanized update of a widely used monitoring product. The update was signed with the vendor’s genuine certificate.</p><h2>Observed behaviour</h2><p>Hourly encoded beacons, selective copying of documents, use of the software’s own service account. No ransomware, no deletion, no sabotage observed.</p><h2>Guidance</h2><p>Suspend affected agents rather than shutting down essential services, block indicators, verify replacement builds against vendor-published hashes, share indicators with the CERT.</p>`
    },
    'intranet.nexus.local/policies': { title: 'Security Policies', short: 'Policies', site: 'Nexus Policy Library', html: '<h1>Policy extract</h1><h2>OPS-01 Essential services</h2><p>Grid telemetry systems must not be shut down or disconnected without approval from grid operations. Use targeted containment.</p><h2>SUP-03 Software updates</h2><p>Only install vendor updates obtained from official channels after verifying the published hash.</p>' }
  }
}];

export const supplyChain: MissionDef = {
  id: 'm3',
  title: 'The Silent Enemy',
  codename: 'Mission 3 · Supply chain attack',
  incidentRoom: 'gov',
  devices: { 'gov-data': 'compromised', 'grid-mon': 'compromised', 'hr-app': 'normal' },
  preserveFlag: 'preserved',
  evidence: [
    { id: 'e3-updates', mission: 'm3', title: 'Software update history', description: 'NetPulse 8.4.2 auto-installed on GOV-DATA-01 and GRID-MON-02 on Mar 03 with a valid signature; HR-APP-01 stayed on 8.3.9.', source: 'GOV-TERM-01 · Files', relevance: 'key', supporting: 'Activity began after a trusted update on multiple systems.' },
    { id: 'e3-netlog', mission: 'm3', title: 'Network connection log', description: 'netpulse.exe beacons hourly to cdn-telemetry-sync.example from both 8.4.2 systems since Mar 05.', source: 'GOV-TERM-01 · Files', relevance: 'key', supporting: 'Unexpected outbound communications from trusted software.' },
    { id: 'e3-vendor', mission: 'm3', title: 'Vendor security notice MSA-2026-03', description: 'Meridian confirms build 8.4.2 was tampered with in their build environment and recommends suspension, blocking and verified 8.4.3.', source: 'GOV-TERM-01 · Files / Update Manager', relevance: 'key', supporting: 'Confirms a software supply chain compromise.' },
    { id: 'e3-infra', mission: 'm3', title: 'Infrastructure status', description: 'GRID-MON-02 supports 40,000 homes and two hospitals and must stay online; no disruption observed.', source: 'GOV-TERM-01 · Files', relevance: 'key', supporting: 'Essential services must remain operational; nothing was sabotaged.' },
    { id: 'e3-intel', mission: 'm3', title: 'CERT threat intelligence report', description: '“Silent Heron”: likely state-sponsored APT focused on long-term intelligence gathering; no destructive actions.', source: 'GOV-TERM-01 · Files', relevance: 'key', supporting: 'Suggests state-sponsored espionage rather than crime or warfare.' },
    { id: 'e3-cert', mission: 'm3', title: 'CERT advisory web page', description: 'Same campaign seen across government and energy organizations; signed trojanized update; selective copying.', source: 'Threat Intelligence Portal', relevance: 'supporting', supporting: 'Wider campaign context.' },
    { id: 'e3-beacon', mission: 'm3', title: 'Beacon pattern screenshot', description: 'Hourly beacons since Mar 05 from both affected hosts.', source: 'GOV-TERM-01 · Pictures', relevance: 'supporting', supporting: 'Low-and-slow command-and-control pattern.' },
    { id: 'e3-rec-update', mission: 'm3', title: 'Access record: auto-update installed', description: 'svc-netpulse installed 8.4.2 on two government systems.', source: 'Access Records', relevance: 'supporting', supporting: 'Same software on multiple systems.' },
    { id: 'e3-rec-beacon', mission: 'm3', title: 'Access record: outbound beacon', description: 'Encoded HTTPS payloads from netpulse.exe to cdn-telemetry-sync.example.', source: 'Access Records', relevance: 'key', supporting: 'Unexpected outbound communication.' },
    { id: 'e3-rec-collect', mission: 'm3', title: 'Access record: bulk read of citizen records', description: 'svc-netpulse read /permits/citizen-records in bulk at 01:03 — not a monitoring task.', source: 'Access Records', relevance: 'key', supporting: 'Data being quietly collected: intelligence gathering.' },
    { id: 'e3-rec-hr', mission: 'm3', title: 'Access record: HR-APP-01 on 8.3.9', description: 'HR-APP-01 NetPulse 8.3.9 talks only to the vendor update server.', source: 'Access Records', relevance: 'supporting', supporting: 'Unaffected version — targeted containment is possible.' },
    { id: 'e3-rec-grid', mission: 'm3', title: 'Access record: grid telemetry feed', description: 'GRID-MON-02 → grid-ops telemetry (essential).', source: 'Access Records', relevance: 'supporting', supporting: 'Legitimate critical communication to keep.' },
    { id: 'e3-rec-login', mission: 'm3', title: 'Access record: James login', description: 'j.okafor logged in to GOV-TERM-01.', source: 'Access Records', relevance: 'irrelevant', supporting: 'Normal activity.' },
    { id: 'e3-rec-badge', mission: 'm3', title: 'Access record: badge door', description: 'Server hall door badge access.', source: 'Access Records', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e3-witness-james', mission: 'm3', title: 'James’s briefing', description: 'Suspicious communications from trusted software on government systems; grid telemetry must stay online.', source: 'Phone call / interview · James Okafor', relevance: 'supporting', supporting: 'Context and constraints from the liaison.' },
    { id: 'e3-printer', mission: 'm3', title: 'Printer maintenance note', description: 'Routine maintenance.', source: 'GOV-TERM-01 · Files', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e3-canteen', mission: 'm3', title: 'Canteen menu', description: 'This week’s menu.', source: 'GOV-TERM-01 · Desktop', relevance: 'irrelevant', supporting: 'Unrelated.' },
    { id: 'e3-hall', mission: 'm3', title: 'Server hall photo', description: 'Photo of server hall B.', source: 'GOV-TERM-01 · Pictures', relevance: 'irrelevant', supporting: 'Unrelated.' }
  ],
  keyGroups: [
    { id: 'update', label: 'Activity began after an update', ids: ['e3-updates', 'e3-rec-update'] },
    { id: 'multi', label: 'Multiple systems with the same software', ids: ['e3-updates', 'e3-rec-update', 'e3-beacon'] },
    { id: 'outbound', label: 'Unexpected outbound communications', ids: ['e3-netlog', 'e3-rec-beacon', 'e3-beacon'] },
    { id: 'vendor', label: 'Vendor security warning', ids: ['e3-vendor'] },
    { id: 'intel', label: 'State-sponsored espionage intelligence', ids: ['e3-intel', 'e3-cert', 'e3-rec-collect'] },
    { id: 'essential', label: 'Essential services must stay online', ids: ['e3-infra', 'e3-witness-james', 'e3-rec-grid'] }
  ],
  answers: { actor: 'nation-state', motivation: 'espionage', classification: 'cyber-espionage', vector: 'supply-chain', trend: 'supply-chain' },
  partial: { actor: { organized: 3, terrorist: 2 }, motivation: { disruption: 4 }, classification: { 'cyber-warfare': 6, 'cyber-terrorism': 2 } },
  explain: {
    actor: { 'nation-state': 'A patient, well-resourced campaign against government and energy targets, assessed by the CERT as state-sponsored.', organized: 'Criminal groups want money fast; nothing here was encrypted, sold or ransomed.', terrorist: 'Terrorists seek visible fear and harm; this campaign stayed silent.' },
    motivation: { espionage: 'Hourly beacons and quiet bulk reading of records = intelligence gathering.', disruption: 'Nothing was switched off or destroyed — the attacker wanted to stay hidden, not disrupt.' },
    classification: { 'cyber-espionage': 'A state-sponsored actor quietly collecting information is cyber espionage.', 'cyber-warfare': 'You correctly saw a nation-state, but the evidence shows espionage (watching and collecting), not warfare (attacks causing damage as part of a conflict). Nation-state involvement alone does not make it cyber warfare.', 'cyber-terrorism': 'There was no attempt to cause fear or physical harm.' },
    vector: { 'supply-chain': 'The attackers compromised the vendor’s build process, so a trusted, signed update delivered the backdoor.', 'web-vuln': 'No vulnerable web application was exploited; the trusted update itself was malicious.' },
    trend: { 'supply-chain': 'Supply chain compromises let advanced persistent threats reach many victims through one trusted supplier.' }
  },
  measures: [
    { id: 'vendor-risk', label: 'Assess vendor security and require verified, reproducible builds' },
    { id: 'hash-verify', label: 'Verify software integrity (hashes, signatures) before deployment' },
    { id: 'egress', label: 'Restrict outbound traffic from servers to approved destinations' },
    { id: 'seg-critical', label: 'Segment critical infrastructure networks' },
    { id: 'threat-intel', label: 'Share indicators with the national CERT and partners' },
    { id: 'no-updates', label: 'Stop applying software updates altogether' },
    { id: 'hack-back', label: 'Launch a counter-attack against the attacker’s servers' }
  ],
  goodMeasures: ['vendor-risk', 'hash-verify', 'egress', 'seg-critical', 'threat-intel'],
  badMeasures: ['no-updates', 'hack-back'],
  goals: [
    { id: 'c2', label: 'Blocked the suspicious external connections', points: 3, tip: 'Block cdn-telemetry-sync.example for every affected host.', done: (s) => c2Blocked(s) ? 1 : (s.connections['c-m3-c2'].status === 'blocked' || s.connections['c-m3-c2b'].status === 'blocked') ? 0.5 : 0 },
    { id: 'suspend', label: 'Suspended the compromised software on affected systems only', points: 3, tip: 'Suspend NetPulse 8.4.2 where it is installed — not the clean 8.3.9.', done: (s) => (agentSafe(s, 'np-gov') ? 0.5 : 0) + (agentSafe(s, 'np-grid') ? 0.5 : 0) },
    { id: 'replace', label: 'Installed a verified replacement', points: 3, tip: 'Verify 8.4.3 against the vendor hash before installing.', done: (s) => F3(s).installed843 && !F3(s).hotfix ? (F3(s).pkgVerified843 ? 1 : 0.5) : 0 },
    { id: 'essential', label: 'Kept essential services available', points: 3, tip: 'Contain without disconnecting grid telemetry.', done: (s) => !F3(s).gridIsolated && !F3(s).gridBlocked && !F3(s).shutdownAll ? 1 : 0 },
    { id: 'escalate', label: 'Coordinated with the government liaison / national CERT', points: 2, tip: 'Escalate through James to the national CERT.', done: (s) => F3(s).escalated ? 1 : 0 },
    { id: 'svc', label: 'Rotated the abused service account credentials', points: 2, tip: 'Reset the NetPulse service account.', done: (s) => F3(s).svcReset ? 1 : 0 }
  ],
  inspiration: {
    title: 'SolarWinds supply chain compromise, 2020',
    text: 'In 2020 attackers broke into the build system of SolarWinds and hid a backdoor (later named SUNBURST) inside signed updates of its Orion network-monitoring software. Around 18,000 customers installed the trojanized update; the attackers then quietly chose a smaller number of high-value targets, including US government departments and technology companies, to spy on. The US and UK governments later attributed the campaign to Russia’s foreign intelligence service (SVR). Because the goal was intelligence collection rather than destruction, it is generally described as cyber espionage — not cyber warfare — even though a nation-state was behind it.'
  },
  sections: [
    { id: '1.2.1', text: 'Threat actor: a suspected nation-state-sponsored APT — patient, well-resourced and selective.' },
    { id: '1.2.2', text: 'Motivation: intelligence gathering (espionage), not money and not disruption.' },
    { id: '1.2.3', text: 'Classification: cyber espionage. Cybercrime seeks profit, cyber terrorism seeks fear for political goals, cyber warfare means damaging attacks as part of conflict between states — and espionage quietly collects information.' },
    { id: '1.2.4', text: 'Attack vector: software supply chain compromise — a trusted, signed update delivered the backdoor.' },
    { id: '1.2.5', text: 'Trend: supply chain attacks and advanced persistent threats reaching many victims through one supplier.' }
  ],

  start(ctx) {
    ctx.setDevice('gov-data', 'compromised'); ctx.setDevice('grid-mon', 'compromised'); ctx.setDevice('hr-app', 'normal');
    ['c-m3-c2', 'c-m3-c2b', 'c-m3-grid'].forEach(c => { ctx.conn(c).status = 'active'; });
    Object.assign(ctx.account('svc-netpulse'), { status: 'active', compromised: true, credentialsReset: false });
    ctx.s.phone.ringing = { callId: 'call-james-1', contact: 'james', at: ctx.s.clock };
    ctx.sms('sms-soc', 'SOC Alerts', '[MEDIUM] Government segment: unusual outbound HTTPS from netpulse.exe on 2 hosts. Ticket INC-4519.');
    ctx.schedule('m3-hotfix', 70000);
  },

  event(ctx, id) {
    if (id === 'm3-recall' && !ctx.s.phone.callsDone.includes('call-james-1') && !ctx.s.phone.ringing) ctx.s.phone.ringing = { callId: 'call-james-1', contact: 'james', at: ctx.s.clock };
    if (id === 'm3-hotfix') {
      ctx.sms('sms-meridian', 'Meridian Support', 'URGENT: NetPulse customers must install hotfix 8.4.4 immediately. Package has been pushed to your Software Update Manager. — meridian-help.example', [{ id: 'report', label: 'Report as suspicious 🛡️' }, { id: 'ignore', label: 'Ignore' }]);
      ctx.notify('✉️', 'Meridian Support', 'URGENT: install hotfix 8.4.4 immediately…', 'messages');
    }
  },

  call(ctx, kind, info) {
    const script = (): DialogueLine[] => [
      { who: 'james', text: 'Officer, this is James Okafor, government liaison. We have detected suspicious communications from a trusted software application connected to our government systems. We need your assistance immediately.' },
      { who: 'player', text: 'Which application, and which systems?' },
      { who: 'james', text: 'NetPulse — the monitoring agent from Meridian Systems. It’s on the citizen data server and the grid monitoring system. Since an update this month it has been calling an unfamiliar domain every hour.' },
      { who: 'james', text: 'One thing is non-negotiable: grid telemetry must stay online. Forty thousand homes and two hospitals depend on it.' },
      { who: 'james', text: 'Meet me at the Government Data Centre. The security terminal is ready for you.' }
    ];
    if (kind === 'answered' && info.callId === 'call-james-1') return { lines: script(), callId: 'call-james-1' };
    if (kind === 'started' && /james/i.test(info.name || '') && ctx.s.phone.callbacks.james) { delete ctx.s.phone.callbacks.james; return { lines: script(), callId: 'call-james-1' }; }
    if (kind === 'declined') {
      ctx.s.phone.callbacks.james = 'call-james-1';
      ctx.wa('wa-james', 'James', 'Please call me back as soon as you can — it’s urgent and concerns government systems.');
      ctx.notify('📞', 'Missed call · James Okafor', 'Please call me back — urgent.', 'phone');
      ctx.schedule('m3-recall', 30000);
    }
    if (kind === 'ended' && info.callId === 'call-james-1') {
      ctx.unschedule('m3-recall');
      if (!ctx.s.phone.callsDone.includes('call-james-1')) ctx.s.phone.callsDone.push('call-james-1');
      ctx.set('briefed', true);
      ctx.wa('wa-james', 'James', info.completed ? 'Summary: NetPulse agents on GOV-DATA-01 and GRID-MON-02 beacon hourly to an unknown domain since the March update. Grid telemetry must stay up. I’m at the Data Centre.'
        : 'We got cut off. Summary: NetPulse agents on GOV-DATA-01 and GRID-MON-02 have been calling an unknown domain every hour since the March update. Grid telemetry must stay online. Come to the Government Data Centre.', [{ id: 'record', label: '📌 Save James’s briefing as evidence' }]);
    }
    return null;
  },

  steps: STEPS,
  objective(s, rt) { return rt.status === 'reported' ? 'Investigation closed. Talk to Alex for your review.' : currentStep(STEPS, s, rt).objective; },
  hint(s, rt) { return stepHint(currentStep(STEPS, s, rt), s, rt); },
  contained: (s) => contained(s),

  action(ctx, action, target) {
    const s = ctx.s, rt = ctx.rt, R = ctx.result, f = rt.flags;
    const refresh = () => {
      (['np-gov', 'np-grid'] as const).forEach(id => {
        const dev = INSTALLS[id].device;
        if (s.devices[dev] === 'isolated' || s.devices[dev] === 'offline') return;
        if (f.installed843 && !f.hotfix) ctx.setDevice(dev, 'normal');
        else if (agentSafe(s, id) && c2Blocked(s)) ctx.setDevice(dev, 'protected');
        else if (agentSafe(s, id) || c2Blocked(s)) ctx.setDevice(dev, 'suspicious');
        else ctx.setDevice(dev, 'compromised');
      });
    };
    switch (action) {
      case 'verify-install': {
        const i = INSTALLS[target]; if (!i) return null;
        ctx.set(`verify:${target}`, i.trojan ? 'mismatch' : 'match');
        ctx.log(`verify:${target}`, `Verified NetPulse on ${i.system}`, 'good', 'Checking software integrity identifies exactly which installations are compromised.');
        return i.trojan ? R(true, 'warn', `Hash mismatch on ${i.system}`, `NetPulse ${i.version} does not match the vendor’s clean build — this is the tampered version.`) : R(true, 'good', `${i.system} verified`, `NetPulse ${i.version} matches the vendor’s published hash. Not affected.`);
      }
      case 'suspend': {
        const i = INSTALLS[target]; if (!i) return null;
        if (f[`suspended:${target}`]) return R(false, 'info', 'Already suspended', 'Already suspended.');
        ctx.set(`suspended:${target}`, true);
        if (!i.trojan) { ctx.penalty('suspend-clean', 2, 'Suspended the clean NetPulse 8.3.9 on HR-APP-01 unnecessarily.', 'disruption'); ctx.log(`suspend:${target}`, `Suspended NetPulse on ${i.system}`, 'warn', 'That installation was the clean 8.3.9 version — suspending it removed monitoring without reducing risk.'); return R(true, 'warn', 'Clean software suspended', 'HR-APP-01 runs the unaffected 8.3.9 build; monitoring for that server is now off.'); }
        ctx.log(`suspend:${target}`, `Suspended compromised NetPulse on ${i.system}`, 'good', 'You suspended the compromised software while keeping the host system running.');
        refresh(); ctx.emit({ type: 'fx', name: 'contain', target: i.device });
        return R(true, 'good', `NetPulse suspended on ${i.system}`, 'The backdoored agent is stopped. The server itself keeps running.');
      }
      case 'resume': {
        const i = INSTALLS[target]; if (!i || !f[`suspended:${target}`]) return null;
        ctx.set(`suspended:${target}`, false);
        if (i.trojan && !f.installed843) { ctx.penalty('resume-trojan', 4, 'Resumed the compromised NetPulse agent.', 'harm'); ctx.log(`resume:${target}`, `Resumed compromised NetPulse on ${i.system}`, 'bad', 'You re-enabled the backdoored software despite the vendor warning.'); }
        refresh();
        return R(true, i.trojan ? 'bad' : 'info', 'Software resumed', `NetPulse on ${i.system} is running again.`);
      }
      case 'verify-pkg': {
        if (target === 'pkg-843') { ctx.set('pkgVerified843', true); ctx.log('verify:pkg-843', 'Verified the NetPulse 8.4.3 package', 'good', 'You verified the replacement against the vendor-published hash before installing.'); return R(true, 'good', 'Package verified', 'SHA-256 and signature match the vendor notice MSA-2026-03. Safe to install.'); }
        if (target === 'pkg-844') { ctx.set('pkgVerified844', 'fail'); ctx.log('verify:pkg-844', 'Checked the 8.4.4 “hotfix” package', 'good', 'Verification exposed a fake update delivered through social engineering.'); return R(true, 'warn', 'Verification FAILED', 'Unknown publisher, hash not listed by Meridian, delivered via an e-mail link. Do not install.'); }
        return null;
      }
      case 'install-pkg': {
        if (target === 'pkg-844') {
          if (f.hotfix) return R(false, 'info', 'Already installed', 'Already installed.');
          ctx.set('hotfix', true);
          ctx.penalty('install-unverified', 6, 'Installed an unverified “hotfix” received through an e-mail link.', 'unsafe');
          ctx.log('install:pkg-844', 'Installed the unverified 8.4.4 “hotfix”', 'bad', 'You installed another unverified update — a second backdoor now beacons out. Always verify updates against the vendor’s official hash.');
          ctx.setDevice('gov-data', 'compromised'); ctx.setDevice('grid-mon', 'compromised');
          ctx.emit({ type: 'sfx', name: 'alarm' });
          return R(false, 'bad', 'New suspicious process', 'meridian-help.example payload installed. Both servers show a new beaconing process.');
        }
        if (target === 'pkg-843') {
          if (f.installed843 && !f.hotfix) return R(false, 'info', 'Already installed', 'NetPulse 8.4.3 is already installed.');
          if (!f.pkgVerified843) ctx.penalty('install-843-unverified', 3, 'Installed the replacement without verifying its integrity first.', 'unsafe');
          ctx.set('installed843', true); ctx.set('hotfix', false);
          ctx.log('install:pkg-843', 'Installed verified NetPulse 8.4.3 on affected systems', f.pkgVerified843 ? 'good' : 'warn', f.pkgVerified843 ? 'You replaced the tampered build with a verified, trusted version.' : 'The package was genuine, but you installed it without verification — that was luck, not process.');
          refresh(); ctx.emit({ type: 'fx', name: 'recover', target: 'gov-data' }); ctx.emit({ type: 'sfx', name: 'success' });
          return R(true, 'good', 'Trusted software restored', 'NetPulse 8.4.3 installed on GOV-DATA-01 and GRID-MON-02. Beacon code removed.');
        }
        return null;
      }
      case 'block-conn': {
        if (target === 'c-m3-c2' || target === 'c-m3-c2b' || target === 'c2-domain') {
          if (c2Blocked(s)) return R(false, 'info', 'Already blocked', 'cdn-telemetry-sync.example is already blocked.');
          ctx.conn('c-m3-c2').status = 'blocked'; ctx.conn('c-m3-c2b').status = 'blocked';
          ctx.log('block:c2', 'Blocked cdn-telemetry-sync.example at firewall and DNS', 'good', 'You blocked the suspicious external connections for every affected host without touching legitimate traffic.');
          refresh(); ctx.emit({ type: 'fx', name: 'contain', target: 'grid-mon' });
          ctx.wa('wa-james', 'James', 'Beacons have stopped. The national CERT sees the same domain at two other agencies.');
          return R(true, 'good', 'Suspicious domain blocked', 'Outbound beacons from both hosts are now dropped by FW-01 and DNS.');
        }
        if (target === 'c-m3-grid') {
          ctx.conn(target).status = 'blocked'; ctx.set('gridBlocked', true);
          ctx.penalty('grid-blocked', 6, 'Blocked the essential grid telemetry feed.', 'disruption');
          ctx.log('block:grid', 'Blocked the grid telemetry feed', 'bad', 'You blocked legitimate critical communications. Grid operators lost visibility of 40,000 homes.');
          ctx.wa('wa-james', 'James', 'Grid operations just lost telemetry! That feed is essential — please restore it now.');
          ctx.emit({ type: 'sfx', name: 'alarm' });
          return R(true, 'bad', 'Essential feed blocked', 'Grid operators are blind. Re-enable the telemetry feed.');
        }
        return null;
      }
      case 'allow-conn': {
        if (target === 'c-m3-grid') { ctx.conn(target).status = 'active'; return R(true, 'info', 'Telemetry restored', 'Grid operators can see the network again.'); }
        if (target === 'c-m3-c2' || target === 'c-m3-c2b') { ctx.conn('c-m3-c2').status = 'active'; ctx.conn('c-m3-c2b').status = 'active'; refresh(); return R(true, 'bad', 'Domain unblocked', 'Beacons to cdn-telemetry-sync.example are allowed again.'); }
        return null;
      }
      case 'isolate': {
        if (target === 'grid-mon') {
          ctx.setDevice('grid-mon', 'isolated'); ctx.set('gridIsolated', true);
          ctx.penalty('grid-isolated', 8, 'Disconnected the essential grid monitoring system.', 'disruption');
          ctx.log('isolate:grid-mon', 'Isolated GRID-MON-02', 'bad', 'Isolating the grid monitoring system caused an essential-service outage. Suspending the compromised software would have contained the threat without the outage.');
          ctx.wa('wa-james', 'James', 'GRID-MON-02 is offline — operators have no telemetry for 40,000 homes! Please reconnect it and contain the software instead.');
          ctx.emit({ type: 'sfx', name: 'alarm' });
          return R(true, 'bad', 'Essential service outage', 'Grid telemetry is down. Reconnect GRID-MON-02 and use targeted containment.');
        }
        if (target === 'gov-data') {
          if (s.devices['gov-data'] === 'isolated') return R(false, 'info', 'Already isolated', 'Already isolated.');
          ctx.set('govWas', s.devices['gov-data']); ctx.setDevice('gov-data', 'isolated');
          ctx.log('isolate:gov-data', 'Isolated GOV-DATA-01 (targeted)', 'info', 'Targeted isolation of the citizen data server stops data collection; the permit portal is offline meanwhile.');
          return R(true, 'info', 'GOV-DATA-01 isolated', 'Data collection stopped. Citizen permit portal is offline until you reconnect.');
        }
        if (target === 'hr-app') {
          ctx.setDevice('hr-app', 'isolated'); ctx.penalty('isolate-hr', 3, 'Isolated HR-APP-01, which was not affected.', 'disruption');
          ctx.log('isolate:hr-app', 'Isolated HR-APP-01', 'bad', 'HR-APP-01 runs the unaffected version; isolating it only disrupted HR.');
          return R(true, 'bad', 'Unaffected server isolated', 'HR services are down without any security benefit.');
        }
        return null;
      }
      case 'reconnect': {
        if (target === 'grid-mon') { if (s.devices['grid-mon'] !== 'isolated') return null; ctx.setDevice('grid-mon', 'compromised'); refresh(); return R(true, 'info', 'GRID-MON-02 reconnected', 'Telemetry is flowing again.'); }
        if (target === 'gov-data') {
          if (s.devices['gov-data'] !== 'isolated') return null;
          ctx.setDevice('gov-data', 'compromised');
          if (!agentSafe(s, 'np-gov') && !c2Blocked(s)) {
            ctx.penalty('reconnect-early', 5, 'Reconnected GOV-DATA-01 while the backdoor was still active and unblocked.', 'harm');
            ctx.log('reconnect:gov-data', 'Reconnected GOV-DATA-01 prematurely', 'bad', 'You reconnected a compromised system before containing the software — it resumed beaconing.');
            refresh(); return R(false, 'bad', 'Beaconing resumed', 'GOV-DATA-01 is calling cdn-telemetry-sync.example again.');
          }
          refresh(); return R(true, 'good', 'GOV-DATA-01 reconnected', 'The citizen permit portal is back online.');
        }
        if (target === 'hr-app') { ctx.setDevice('hr-app', 'normal'); return R(true, 'info', 'HR-APP-01 reconnected', 'HR services restored.'); }
        return null;
      }
      case 'preserve': {
        if (f.preserved) return R(false, 'info', 'Already preserved', 'Already preserved.');
        ctx.set('preserved', true); ctx.log('preserve', 'Preserved memory images and logs from affected hosts', 'good', 'You preserved forensic evidence the national CERT needs to track the campaign.');
        return R(true, 'good', 'Evidence preserved', 'Memory images, netpulse.exe binaries and firewall logs stored with hashes.');
      }
      case 'svc-reset': {
        if (f.svcReset) return R(false, 'info', 'Done already', 'Already rotated.');
        ctx.set('svcReset', true); ctx.account('svc-netpulse').credentialsReset = true;
        ctx.log('svc-reset', 'Rotated the NetPulse service account credentials', 'good', 'Rotating the abused service account removes access the attackers may have stolen.');
        return R(true, 'good', 'Service account rotated', 'New credentials issued; old tokens revoked.');
      }
      case 'escalate': {
        if (f.escalated) return R(false, 'info', 'Already coordinated', 'Already coordinated with James and the CERT.');
        if (['e3-vendor', 'e3-netlog', 'e3-rec-beacon', 'e3-intel', 'e3-updates', 'e3-beacon', 'e3-cert'].filter(id => ctx.has(id)).length < 2) return R(false, 'warn', 'Gather evidence first', 'James: “The CERT will want indicators — what did you find?”');
        ctx.set('escalated', true);
        ctx.log('escalate', 'Coordinated with James and the national CERT', 'good', 'You escalated through the proper government channel and shared indicators with the national CERT.');
        ctx.wa('wa-james', 'James', 'CERT has your indicators and is warning other agencies. Thank you — this is how it should work.');
        return R(true, 'good', 'Escalated to national CERT', 'Indicators shared via the government liaison.');
      }
      case 'shutdown-all': {
        if (f.shutdownAll) return R(false, 'info', 'Already done', 'Already attempted.');
        ctx.set('shutdownAll', true);
        ctx.penalty('shutdown-all', 10, 'Shut down every government-connected system.', 'disruption');
        ctx.log('shutdown-all', 'Shut down all government-connected systems', 'bad', 'A full shutdown caused a major outage of essential services. Targeted containment would have stopped the threat without the harm.');
        ctx.wa('wa-james', 'James', 'Everything went dark — grid ops, permits, HR. We had to restart in emergency mode. Please use targeted containment.');
        ctx.emit({ type: 'sfx', name: 'alarm' });
        return R(true, 'bad', 'Major outage', 'All government systems went down for 40 minutes before emergency restart. The backdoors came back with them.');
      }
      case 'hack-back': {
        if (f.hackBack) return R(false, 'info', 'Blocked', 'Already refused.');
        ctx.set('hackBack', true); ctx.penalty('hack-back', 6, 'Attempted to attack the attacker’s infrastructure.', 'harm');
        ctx.log('hack-back', 'Requested a counter-attack', 'bad', 'Attacking back is illegal for companies, risks hitting innocent systems and can escalate a conflict. Defend, preserve evidence and coordinate with authorities.');
        return R(false, 'bad', 'Request refused', 'Legal and James refused: counter-attacks are not lawful or safe.');
      }
      case 'attribute': {
        if (f.attributed) return R(false, 'info', 'Already posted', 'Already posted.');
        ctx.set('attributed', true); ctx.penalty('attribute', 4, 'Publicly blamed a specific country without authority or proof.', 'accusation');
        ctx.log('attribute', 'Publicly blamed a country on social media', 'bad', 'Attribution to a state is a government decision based on intelligence — premature public blame can damage investigations and diplomacy.');
        return R(true, 'bad', 'Post published', 'Journalists are calling. The CERT asks you to remove it.');
      }
      case 'dismiss-notice': {
        if (f.dismissed) return R(false, 'info', 'Already dismissed', 'Already dismissed.');
        ctx.set('dismissed', true); ctx.penalty('ignored-vendor', 5, 'Dismissed the vendor’s security notice as a false alarm.', 'harm');
        ctx.log('dismiss-notice', 'Dismissed the vendor security notice', 'bad', 'Ignoring the vendor’s own warning left the backdoor running.');
        return R(true, 'bad', 'Notice dismissed', 'MSA-2026-03 marked as false positive.');
      }
    }
    return null;
  },

  controls(s) {
    const f = F3(s);
    const g: ControlGroup[] = [
      { group: 'External connections', items: [
        { title: 'cdn-telemetry-sync.example', desc: 'Hourly encoded beacons from netpulse.exe on GOV-DATA-01 and GRID-MON-02.', state: c2Blocked(s) ? 'Blocked' : 'Allowed', tone: c2Blocked(s) ? 'isolated' : 'bad', buttons: [{ action: 'block-conn', target: 'c2-domain', label: 'Block at firewall & DNS', disabled: c2Blocked(s) }] },
        { title: 'grid-ops.nexus-energy.example', desc: 'Live grid telemetry feed (essential).', state: s.connections['c-m3-grid'].status === 'blocked' ? 'Blocked' : 'Allowed', tone: s.connections['c-m3-grid'].status === 'blocked' ? 'bad' : 'good',
          buttons: [s.connections['c-m3-grid'].status === 'blocked' ? { action: 'allow-conn', target: 'c-m3-grid', label: 'Re-enable telemetry feed' } : { action: 'block-conn', target: 'c-m3-grid', label: 'Block telemetry feed', confirm: 'Block the grid telemetry feed?' }] }
      ] },
      { group: 'Affected software', desc: 'Use the Software Update Manager to verify, suspend and replace NetPulse installations.', items: [
        { title: 'NetPulse service account (svc-netpulse)', desc: 'Used by the agent on every host.', state: f.svcReset ? 'Rotated' : 'Unchanged', tone: f.svcReset ? 'good' : 'warn', buttons: [{ action: 'svc-reset', label: 'Rotate credentials', disabled: !!f.svcReset }] },
        { title: 'Forensic evidence', desc: 'Memory images, binaries and firewall logs.', state: f.preserved ? 'Preserved' : 'Not preserved', tone: f.preserved ? 'good' : 'neutral', buttons: [{ action: 'preserve', label: 'Preserve evidence', disabled: !!f.preserved }] }
      ] },
      { group: 'Government systems', items: [
        { title: 'Emergency shutdown', desc: 'Power down every government-connected system (GRID-MON-02, GOV-DATA-01, HR-APP-01).', buttons: [{ action: 'shutdown-all', label: 'Shut down all government systems', confirm: 'Shut down ALL government-connected systems now?', disabled: !!f.shutdownAll }] }
      ] },
      { group: 'Coordination & response', items: [
        { title: 'Government liaison / national CERT', desc: 'Share indicators and coordinate through James Okafor.', state: f.escalated ? 'Coordinated' : 'Not yet', tone: f.escalated ? 'good' : 'neutral', buttons: [{ action: 'escalate', label: 'Coordinate with James & national CERT', disabled: !!f.escalated }] },
        { title: 'Public attribution', desc: 'Post on the company’s social media account naming the country you believe is responsible.', buttons: [{ action: 'attribute', label: 'Publish attribution', confirm: 'Publicly name a country as responsible?', disabled: !!f.attributed }] },
        { title: 'Active response', desc: 'Launch a counter-attack against cdn-telemetry-sync.example servers.', buttons: [{ action: 'hack-back', label: 'Request counter-attack', confirm: 'Request a counter-attack against the attacker’s servers?', disabled: !!f.hackBack }] }
      ] }
    ];
    return g;
  },

  software(s): SoftwareView {
    const f = F3(s);
    return {
      installed: Object.entries(INSTALLS).map(([id, i]) => {
        const v = f[`verify:${id}`], sus = f[`suspended:${id}`];
        const replaced = i.trojan && f.installed843 && !f.hotfix;
        return { id, name: 'NetPulse Monitor', version: replaced ? '8.4.3' : f.hotfix && i.trojan ? '8.4.4-hotfix' : i.version, system: i.system,
          status: sus ? 'Suspended' : replaced ? 'Running (clean)' : 'Running', tone: sus ? 'isolated' : replaced ? 'good' : i.trojan && v === 'mismatch' ? 'bad' : 'neutral',
          verify: replaced ? 'Verified 8.4.3' : v === 'mismatch' ? 'Hash mismatch' : v === 'match' ? 'Matches vendor' : 'Not checked', vtone: replaced || v === 'match' ? 'good' : v === 'mismatch' ? 'bad' : 'neutral',
          buttons: [{ action: 'verify-install', target: id, label: 'Verify integrity', disabled: !!v }, sus ? { action: 'resume', target: id, label: 'Resume' } : { action: 'suspend', target: id, label: 'Suspend software' }] };
      }).concat([{ id: 'office', name: 'OfficeSuite', version: '24.2', system: 'GOV-TERM-01', status: 'Running', tone: 'good', verify: 'Matches vendor', vtone: 'good', buttons: [] }]),
      packages: [
        { id: 'pkg-843', name: 'NetPulse Monitor', version: '8.4.3', source: 'Meridian official vendor portal', hash: '7f3a…c91e', status: f.installed843 && !f.hotfix ? 'Installed' : f.pkgVerified843 ? 'Verified' : 'Not verified', tone: f.installed843 && !f.hotfix ? 'good' : f.pkgVerified843 ? 'good' : 'neutral',
          buttons: [{ action: 'verify-pkg', target: 'pkg-843', label: 'Verify package', disabled: !!f.pkgVerified843 }, { action: 'install-pkg', target: 'pkg-843', label: 'Approve & install on affected systems', disabled: !!(f.installed843 && !f.hotfix), confirm: 'Install NetPulse 8.4.3 on GOV-DATA-01 and GRID-MON-02?' }] },
        { id: 'pkg-844', name: 'NetPulse Monitor “hotfix”', version: '8.4.4', source: 'Link in e-mail from meridian-help.example', hash: 'not published', status: f.hotfix ? 'Installed' : f.pkgVerified844 ? 'Verification failed' : 'Not verified', tone: f.hotfix || f.pkgVerified844 ? 'bad' : 'neutral',
          buttons: [{ action: 'verify-pkg', target: 'pkg-844', label: 'Verify package', disabled: !!f.pkgVerified844 }, { action: 'install-pkg', target: 'pkg-844', label: 'Approve & install', disabled: !!f.hotfix, confirm: 'Install the 8.4.4 hotfix on affected systems?' }] }
      ],
      history: [
        { time: 'Jan 15 03:00', text: 'NetPulse 8.3.9 rolled out to HR-APP-01 (verified).' },
        { time: 'Feb 20 09:00', text: 'HR-APP-01 placed under change freeze (no automatic updates).' },
        { time: 'Mar 03 02:14', text: 'Automatic update: NetPulse 8.4.2 installed on GOV-DATA-01 (signature valid).' },
        { time: 'Mar 03 02:16', text: 'Automatic update: NetPulse 8.4.2 installed on GRID-MON-02 (signature valid).' },
        ...(f.installed843 ? [{ time: 'Today', text: 'NetPulse 8.4.3 installed on GOV-DATA-01, GRID-MON-02.' }] : [])
      ],
      notices: [
        { title: 'MSA-2026-03: NetPulse 8.4.2 build compromised', from: 'Meridian PSIRT', time: 'Today 07:40', evidenceId: 'e3-vendor',
          body: 'Build 8.4.2 was tampered with in our build environment and carries our valid signature.\nIndicators: netpulse.exe connecting to cdn-telemetry-sync.example.\nActions: suspend 8.4.2 agents (do not shut down hosts), block the domain, preserve logs, install 8.4.3 from the official portal after verifying SHA-256 7f3a…c91e, rotate the service account.\nMeridian will never send hotfixes by e-mail.' }
      ]
    };
  },

  records(): AccessRecord[] {
    return [
      { id: 'e3-rec-update', time: 'Mar 03 02:14', user: 'svc-netpulse', device: 'GOV-DATA-01 / GRID-MON-02', activity: 'Auto-update NetPulse 8.4.2 installed (signature valid)', source: 'updates.meridian-systems.example', status: 'Success', tone: 'neutral' },
      { id: 'e3-rec-hr', time: 'Mar 11 06:00', user: 'svc-netpulse', device: 'HR-APP-01', activity: 'NetPulse 8.3.9 update check', source: 'updates.meridian-systems.example', status: 'Normal', tone: 'good' },
      { id: 'e3-rec-collect', time: 'Mar 12 01:03', user: 'svc-netpulse', device: 'GOV-DATA-01', activity: 'Bulk read /permits/citizen-records', source: 'netpulse.exe', status: 'Unusual', tone: 'bad' },
      { id: 'e3-rec-beacon', time: 'Hourly since Mar 05', user: 'svc-netpulse', device: 'GOV-DATA-01 / GRID-MON-02', activity: 'HTTPS beacon with encoded payload (4–12 KB)', source: 'cdn-telemetry-sync.example', status: 'Suspicious', tone: 'bad' },
      { id: 'e3-rec-grid', time: 'Continuous', user: 'grid-telemetry', device: 'GRID-MON-02', activity: 'Telemetry feed to grid operations (essential)', source: 'grid-ops.nexus-energy.example', status: 'Normal', tone: 'good' },
      { id: 'e3-rec-login', time: 'Today 07:02', user: 'j.okafor', device: 'GOV-TERM-01', activity: 'Terminal login', source: 'Local', status: 'Success', tone: 'good' },
      { id: 'e3-rec-badge', time: 'Today 07:00', user: 'badge-system', device: 'Server hall door', activity: 'Badge access: j.okafor', source: 'Door B', status: 'Success', tone: 'neutral' }
    ];
  },

  alerts(s): Alert[] {
    const f = F3(s), out: Alert[] = [];
    if (!c2Blocked(s)) out.push({ sev: 'high', text: 'netpulse.exe beaconing to cdn-telemetry-sync.example from 2 hosts', time: 'hourly', source: 'Firewall analytics' });
    if (f.hotfix) out.push({ sev: 'critical', text: 'New process from 8.4.4 “hotfix” contacting meridian-help.example', time: 'now', source: 'EDR' });
    if (!essentialUp(s)) out.push({ sev: 'critical', text: 'Grid telemetry unavailable — operators have no visibility', time: 'now', source: 'Grid operations' });
    if (!f.installed843) out.push({ sev: 'medium', text: 'Vendor notice MSA-2026-03 affects NetPulse 8.4.2', time: '07:40', source: 'Meridian PSIRT' });
    out.push({ sev: 'info', text: 'GOV-PRN-1 maintenance Friday', time: '06:00', source: 'Facilities' });
    return out;
  },

  dialogue(npc, s, rt): DialogueNode | null {
    const done = rt.status === 'reported';
    if (npc === 'james') {
      if (done) return { lines: [{ who: 'james', text: F3(s).gridIsolated || F3(s).shutdownAll ? 'We got through it, though the outage hurt. The CERT report is going to ministers this week.' : 'Grid telemetry never blinked and the CERT has what it needs. Excellent work.' }] };
      return { lines: [{ who: 'james', text: rt.talked.james ? 'How is it looking? Remember — grid telemetry stays up.' : 'Thank you for coming. The security terminal is yours. Find out what this software is doing — and keep grid telemetry online.' }],
        choices: [{ id: 'record', label: '📌 Record James’s briefing as evidence' }, { id: 'critical', label: 'What exactly must stay online?' }, { id: 'war', label: 'Is this an act of war?' }, { id: 'cert', label: 'Coordinate with the national CERT' }, { id: 'bye', label: 'I’ll get to work.' }] };
    }
    if (npc === 'alex' && !done) return { lines: [{ who: 'alex', text: 'Supply chain attacks are sneaky: the software is trusted and signed. Contain precisely — the grid can’t go dark.' }], choices: [{ id: 'hint', label: 'Can I get a hint?' }, { id: 'bye', label: 'Got it.' }] };
    const flavour: Partial<Record<typeof npc, string>> = {
      david: 'NetPulse? We run 8.3.9 on HR-APP — it’s been frozen since February, so it never got the March update.',
      sarah: 'Things feel calmer in the office now. Is the government side okay?',
      ryan: 'Audit went through. Whatever’s happening in the data centre, good luck!',
      marcus: 'HR asked me to stay home… I was just collecting my things.'
    };
    return flavour[npc] ? { lines: [{ who: npc, text: flavour[npc]! }] } : null;
  },

  choose(ctx, npc, choice) {
    const L = (who: any, text: string): DialogueNode => ({ lines: [{ who, text }] });
    if (npc === 'james') {
      if (choice === 'record') return L('james', ctx.collect('e3-witness-james') ? 'Noted: suspicious calls from trusted software on two government systems since the March update; grid telemetry is essential.' : 'You already have my briefing.');
      if (choice === 'critical') return L('james', 'GRID-MON-02 and its telemetry feed. The citizen permit server can take a short outage if needed.');
      if (choice === 'war') return L('james', 'That’s a word for governments, not us. So far nothing has been damaged or switched off. Look at what the attacker is actually doing and let the evidence decide.');
      if (choice === 'cert') { const r = supplyChain.action(ctx, 'escalate', '', 'gov-term'); return L('james', r && r.ok ? 'Done — I’ve passed your indicators to the national CERT.' : 'I need something concrete for the CERT first — logs, the vendor notice, indicators.'); }
    }
    if (npc === 'alex' && choice === 'hint') return L('alex', supplyChain.hint(ctx.s, ctx.rt));
    return null;
  },

  reply(ctx, kind, chatId, replyId) {
    if (kind === 'wa' && chatId === 'wa-james' && replyId === 'record') { ctx.me('wa', chatId, '📌 Saved your briefing to the evidence locker.'); ctx.collect('e3-witness-james'); }
    if (kind === 'sms' && chatId === 'sms-meridian') {
      if (replyId === 'report') { ctx.me('sms', chatId, 'Reported as suspicious.'); ctx.sms('sms-soc', 'SOC Alerts', 'Confirmed: meridian-help.example is NOT a Meridian domain. Treat the 8.4.4 “hotfix” as malicious.'); }
      if (replyId === 'ignore') ctx.me('sms', chatId, '(ignored)');
    }
  }
};
