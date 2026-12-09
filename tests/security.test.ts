import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../src/missions/types';
import { INBOUND_SCHEMAS, validateInbound } from '../src/services/deviceBridge';
import {
  collectEvidence, createInitialState, escHtml, isValidFs, performAction, phoneText, phoneViewModel, startMission, submitReport
} from '../src/services/missionEngine';
import { isValidSave } from '../src/services/saveManager';
import { rankFor } from '../src/services/scoringEngine';

const ev: GameEvent[] = [];
const game = () => { const s = createInitialState(); s.started = true; s.introDone = true; return s; };

describe('iframe bridge validation', () => {
  const ok = { __cybodude: 1, sid: 'abc', type: 'EVIDENCE_COLLECTED', payload: { evidenceId: 'e1-ransom' } };
  it('accepts a well-formed message from the right frame', () => {
    expect(validateInbound(ok, 'abc', true)).toEqual({ type: 'EVIDENCE_COLLECTED', payload: { evidenceId: 'e1-ransom' } });
  });
  it('rejects wrong source, wrong session id, unknown types and bad payloads', () => {
    expect(validateInbound(ok, 'abc', false)).toBeNull();
    expect(validateInbound({ ...ok, sid: 'zzz' }, 'abc', true)).toBeNull();
    expect(validateInbound({ ...ok, type: 'SET_SCORE' }, 'abc', true)).toBeNull();
    expect(validateInbound({ ...ok, payload: { evidenceId: 42 } }, 'abc', true)).toBeNull();
    expect(validateInbound({ ...ok, __cybodude: 0 }, 'abc', true)).toBeNull();
    expect(validateInbound('EVIDENCE_COLLECTED', 'abc', true)).toBeNull();
  });
  it('has a schema for every message the device bridges send', () => {
    for (const t of ['DEVICE_READY', 'DEFENSE_ACTION', 'EVIDENCE_COLLECTED', 'FILE_OPENED', 'FS_CHANGED', 'INCIDENT_REPORT_SUBMITTED', 'PHONE_READ', 'PHONE_TEXT', 'PHONE_REPLY', 'NOTES_UPDATE', 'CALL_ANSWERED', 'CALL_DECLINED', 'CALL_STARTED', 'CALL_ENDED'])
      expect(INBOUND_SCHEMAS[t], t).toBeTypeOf('function');
  });
});

describe('the parent game stays authoritative', () => {
  it('evidence can only be collected where it actually exists', () => {
    const s = game(); startMission(s, 'm1', ev);
    expect(collectEvidence(s, 'emp-pc-01', 'e1-ransom', ev).ok).toBe(false); // wrong computer
    expect(collectEvidence(s, 'srv-ctrl', 'e3-vendor', ev).ok).toBe(false);  // other mission
    expect(collectEvidence(s, 'srv-ctrl', 'made-up', ev).ok).toBe(false);
    expect(collectEvidence(s, 'srv-ctrl', 'e1-ransom', ev).ok).toBe(true);
    expect(collectEvidence(s, 'srv-ctrl', 'e1-ransom', ev).ok).toBe(false);  // no duplicates
  });
  it('actions from computers without access to the incident are refused', () => {
    const s = game(); startMission(s, 'm1', ev);
    const r = performAction(s, 'emp-pc-01', 'isolate', 'fin-srv', ev);
    expect(r.ok).toBe(false);
    expect(s.devices['fin-srv']).toBe('compromised');
  });
  it('reports cannot attach evidence that was never collected or use unknown options', () => {
    const s = game(); startMission(s, 'm1', ev);
    collectEvidence(s, 'srv-ctrl', 'e1-ransom', ev);
    const bad = submitReport(s, { missionId: 'm1', actor: 'hacker-god', motivation: 'financial', classification: 'cybercrime', vector: 'vpn-creds', trend: 'ransomware', evidence: [], measures: [] }, ev);
    expect(bad.ok).toBe(false);
    submitReport(s, { missionId: 'm1', actor: 'organized', motivation: 'financial', classification: 'cybercrime', vector: 'vpn-creds', trend: 'ransomware', evidence: ['e1-ransom', 'e1-vpnlog'], measures: ['nope'] }, ev);
    expect(s.missions.m1.report!.evidence).toEqual(['e1-ransom']);
    expect(s.missions.m1.report!.measures).toEqual([]);
  });
  it('rejects malformed file systems', () => {
    expect(isValidFs({ type: 'dir', c: {} })).toBe(true);
    expect(isValidFs({ type: 'file', d: 'x', m: 0 })).toBe(false);
    expect(isValidFs({ type: 'dir', c: { a: { type: 'weird' } } })).toBe(false);
    expect(isValidFs(null)).toBe(false);
  });
});

describe('phone rendering safety', () => {
  it('escapes user and mission text before it reaches the template HTML', () => {
    const s = game(); startMission(s, 'm1', ev);
    phoneText(s, 'wa', 'wa-david', '<img src=x onerror=alert(1)>');
    const vm = phoneViewModel(s);
    const david = vm.wa.find(c => c.id === 'wa-david')!;
    expect(david.messages[david.messages.length - 1].text).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(escHtml(`"'&`)).toBe('&quot;&#39;&amp;');
  });
  it('mobile and tablet share one phone state', () => {
    const s = game(); startMission(s, 'm1', ev);
    expect(phoneViewModel(s)).toEqual(phoneViewModel(structuredClone(s)));
    expect(phoneViewModel(s).badges.whatsapp).toBeGreaterThan(0);
  });
});

describe('saves and ranks', () => {
  it('validates save files', () => {
    expect(isValidSave(game())).toBe(true);
    expect(isValidSave({ version: 1 })).toBe(false);
    expect(isValidSave(null)).toBe(false);
  });
  it('maps totals to ranks', () => {
    expect(rankFor(285).title).toBe('Elite Cyber Defender');
    expect(rankFor(240).title).toBe('Cyber Defender');
    expect(rankFor(180).title).toBe('Junior Security Analyst');
    expect(rankFor(100).title).toBe('Cybersecurity Trainee');
  });
});
