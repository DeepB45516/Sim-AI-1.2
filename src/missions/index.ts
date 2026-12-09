import type { EvidenceDef, GameState, MissionId } from '../types';
import { MISSION_IDS } from '../types';
import { dir, file, homeFolders, PAGE_POLICY, PAGE_STATUS, photo } from './common';
import { insiderProfiles, insiderThreat } from './insiderThreat';
import { ransomware, ransomwareProfiles } from './ransomware';
import { supplyChain, supplyProfiles } from './supplyChain';
import type { DialogueNode, MissionDef, NpcId, PcProfileDef } from './types';

/** Mission registry — add a new mission by appending a MissionDef (see README “Adding a mission”). */
export const MISSIONS: Record<MissionId, MissionDef> = { m1: ransomware, m2: insiderThreat, m3: supplyChain };
export const MISSION_ORDER: MissionId[] = MISSION_IDS;

/* The player's own SOC workstation: every mission tool, shared intelligence pages. */
const socProfile: PcProfileDef = {
  id: 'soc-ws', name: 'SOC-WS-01 · Security Operations Workstation', user: 'officer', role: 'Cybersecurity officer', room: 'soc', deviceId: 'soc-ws',
  label: 'Your SOC workstation', greeting: 'Security platform connected.', missions: 'all', openApp: 'security',
  apps: ['security', 'netmon', 'access', 'controls', 'backup', 'updates', 'report'],
  fs: () => homeFolders({
    Desktop: { 'Welcome_Officer.txt': file('Welcome to Nexus Energy & Infrastructure, Officer.\n\nYour workstation has every security tool:\n • Security Centre – alerts, device status, organization health\n • Network Monitor – live network diagram with containment actions\n • Access Records – logins, file access and transfers\n • Security Controls – accounts, MFA, connections\n • Backup Manager / Software Update Manager\n • Incident Report – submit your conclusions to Alex\n\nEvidence lives on the affected computers around the building. Collect what supports your conclusions — not everything you see is relevant.\n\n— Alex Reyes, Security Manager', 30) },
    Documents: { 'Incident_Response_Checklist.txt': file('INCIDENT RESPONSE — QUICK CHECKLIST\n\n1. Identify: what is happening, which systems, since when?\n2. Contain: stop the spread with the least disruption.\n3. Preserve: keep logs and evidence before cleaning up.\n4. Eradicate: remove the threat and the way it got in.\n5. Recover: restore from known-good sources and verify.\n6. Report: actor, motivation, classification, vector, trend.\n7. Learn: recommend prevention.', 600), 'Shift_Rota.txt': file('SOC shift rota — week 24\nMon–Fri day shift: Officer (you)\nNights: outsourced MSSP', 3000) },
    Pictures: { 'Team_Photo.jpg': file(photo('#0f766e', '#1e3a8a', 'Nexus security team'), 5000) }
  }),
  fileEvidence: {},
  pages: {
    'intel.nexus.local/advisories/ti-2026-117': ransomwareProfiles[0].pages['intel.nexus.local/advisories/ti-2026-117'],
    'intel.nexus.local/advisories/silent-heron': supplyProfiles[0].pages['intel.nexus.local/advisories/silent-heron'],
    'intranet.nexus.local/policies': { ...PAGE_POLICY, evidenceId: undefined },
    'status.nexus.local': PAGE_STATUS
  },
  homeUrl: undefined
};

export const PROFILES: PcProfileDef[] = [socProfile, ...ransomwareProfiles, ...insiderProfiles, ...supplyProfiles];
export const PROFILE_BY_ID: Record<string, PcProfileDef> = Object.fromEntries(PROFILES.map(p => [p.id, p]));

export const ALL_EVIDENCE: EvidenceDef[] = MISSION_ORDER.flatMap(m => MISSIONS[m].evidence);
export const EVIDENCE_BY_ID: Record<string, EvidenceDef> = Object.fromEntries(ALL_EVIDENCE.map(e => [e.id, e]));

/** Dialogue when an NPC has nothing mission-specific to say (before, between and after missions). */
export function idleDialogue(npc: NpcId, s: GameState): DialogueNode {
  const cur = s.currentMission;
  if (npc === 'alex') {
    if (s.finished) return { lines: [{ who: 'alex', text: 'You handled three very different crises this week. Your full performance report is ready whenever you want to see it.' }], choices: [{ id: 'final', label: '📊 Show my performance report' }, { id: 'bye', label: 'Thanks, Alex.' }] };
    if (cur && s.missions[cur].status === 'reported') return { lines: [{ who: 'alex', text: 'I’ve read your report. Want to go through it together?' }], choices: [{ id: 'review', label: '📋 Review my report' }, { id: 'bye', label: 'Later.' }] };
    return { lines: [{ who: 'alex', text: 'Keep your eyes on the Security Centre. Something always comes up.' }] };
  }
  const idle: Record<NpcId, string> = {
    alex: '',
    david: 'Server room’s quiet. I like it quiet.',
    sarah: 'Busy week! Let me know if you need anything from the project office.',
    ryan: 'Numbers, numbers, numbers. Good luck out there.',
    marcus: 'Grid resilience never sleeps.',
    james: 'The government side is calm today. I’ll call you if that changes.'
  };
  return { lines: [{ who: npc, text: idle[npc] }] };
}

export type { MissionDef, PcProfileDef };
export { dir };
