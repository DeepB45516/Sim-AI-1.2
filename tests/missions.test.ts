import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/missions/index';
import type { GameEvent } from '../src/missions/types';
import {
  answerCall, choose, collectEvidence, createInitialState, fsFor, declineCall, fsChanged, performAction, phoneReply,
  startMission, submitReport, talk, tick
} from '../src/services/missionEngine';
import type { GameState, MissionId } from '../src/types';

const ev: GameEvent[] = [];
function fresh(m: MissionId) {
  const s = createInitialState(); s.started = true; s.introDone = true;
  startMission(s, m, ev);
  return s;
}
const act = (s: GameState, profile: string, action: string, target = '') => performAction(s, profile, action, target, ev);
const collect = (s: GameState, profile: string, ...ids: string[]) => ids.forEach(id => expect(collectEvidence(s, profile, id, ev).ok, `collect ${id} on ${profile}`).toBe(true));
const report = (s: GameState, m: MissionId, over: Partial<Record<string, unknown>> = {}) => {
  const def = MISSIONS[m];
  return submitReport(s, { missionId: m, ...def.answers, evidence: Object.keys(s.missions[m].evidence), measures: def.goodMeasures, notes: '', ...over }, ev);
};

describe('Mission 1 — Digital Hostage (ransomware)', () => {
  function playWell() {
    const s = fresh('m1');
    talk(s, 'david'); choose(s, 'david', 'record', ev);
    collect(s, 'srv-ctrl', 'e1-ransom', 'e1-encrypted', 'e1-vpnlog', 'e1-backup', 'e1-sysinfo', 'e1-intel');
    for (const [a, t] of [['isolate', 'fin-srv'], ['preserve', ''], ['disable-account', 'j.morris'], ['reset-creds', 'j.morris'], ['mfa-policy', ''],
      ['remove-threat', 'fin-srv'], ['verify-backup', 'bkp-0613'], ['restore-backup', 'bkp-0613'], ['reconnect', 'fin-srv']]) act(s, 'srv-ctrl', a, t);
    return s;
  }
  it('optimal play contains the incident and scores 100', () => {
    const s = playWell();
    expect(MISSIONS.m1.contained(s, s.missions.m1)).toBe(true);
    const r = report(s, 'm1');
    expect(r.ok).toBe(true);
    const sc = s.missions.m1.score!;
    expect(sc.deductions).toEqual([]);
    expect(sc.total).toBe(100);
    expect(s.missions.m1.status).toBe('reported');
    expect(s.missions.m2.status).toBe('available');
    expect(s.timeline.some(e => e.id === 'start-m2')).toBe(true);
  });
  it('removing malware before revoking access fails; paying ransom and clearing logs are penalised', () => {
    const s = fresh('m1');
    act(s, 'srv-ctrl', 'isolate', 'fin-srv');
    expect(act(s, 'srv-ctrl', 'remove-threat', 'fin-srv').ok).toBe(false);
    act(s, 'srv-ctrl', 'pay-ransom'); act(s, 'srv-ctrl', 'clear-logs');
    const ids = s.missions.m1.penalties.map(p => p.id);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    report(s, 'm1', { actor: 'hacktivist', classification: 'cyber-terrorism', evidence: [] });
    expect(s.missions.m1.score!.total).toBeLessThan(40);
  });
  it('restoring the infected backup is penalised', () => {
    const s = fresh('m1');
    act(s, 'srv-ctrl', 'isolate', 'fin-srv'); act(s, 'srv-ctrl', 'disable-account', 'j.morris'); act(s, 'srv-ctrl', 'remove-threat', 'fin-srv');
    act(s, 'srv-ctrl', 'restore-backup', 'bkp-0614');
    expect(s.missions.m1.penalties.some(p => p.id === 'restore-infected')).toBe(true);
  });
  it('time pressure: ransomware spreads only when timers are enabled', () => {
    const on = fresh('m1'); tick(on, 400000, ev);
    expect(on.devices['file-srv']).toBe('compromised');
    const off = createInitialState({ timers: false }); off.started = true; off.introDone = true; startMission(off, 'm1', ev); tick(off, 400000, ev);
    expect(off.devices['file-srv']).not.toBe('compromised');
  });
  it('deleting the VPN log (FS change) costs points and restoring it removes the penalty', () => {
    const s = fresh('m1');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const fs = structuredClone(fsFor(s, 'srv-ctrl').fs) as { c: Record<string, any> };
    const dir = fs.c.Documents.c['FIN-SRV-01'];
    const log = dir.c['VPN_Access_Log.txt']; delete dir.c['VPN_Access_Log.txt'];
    fsChanged(s, 'srv-ctrl', fs, [{ name: 'VPN_Access_Log.txt' }], ev);
    expect(s.missions.m1.penalties.some(p => p.id === 'logs-deleted')).toBe(true);
    dir.c['VPN_Access_Log.txt'] = log;
    fsChanged(s, 'srv-ctrl', fs, [], ev);
    expect(s.missions.m1.penalties.some(p => p.id === 'logs-deleted')).toBe(false);
  });
});

describe('Mission 2 — The Hidden Betrayal (insider threat)', () => {
  it('fair, evidence-based investigation scores 100', () => {
    const s = fresh('m2');
    talk(s, 'sarah'); talk(s, 'ryan'); talk(s, 'marcus');
    collect(s, 'emp-pc-03', 'e2-external', 'e2-comm', 'e2-rec-bulk');
    collect(s, 'emp-pc-01', 'e2-permissions', 'e2-dlp-shot');
    collect(s, 'emp-pc-02', 'e2-approval');
    collect(s, 'soc-ws', 'e2-policy');
    for (const [p, a, t] of [['soc-ws', 'preserve', ''], ['soc-ws', 'revoke-share', ''], ['soc-ws', 'block-cloud', ''], ['soc-ws', 'restrict', 'm.hale'],
      ['soc-ws', 'escalate', ''], ['soc-ws', 'least-priv', ''], ['soc-ws', 'clear-fp', 'r.patel']]) act(s, p, a, t);
    expect(MISSIONS.m2.contained(s, s.missions.m2)).toBe(true);
    report(s, 'm2');
    expect(s.missions.m2.score!.deductions).toEqual([]);
    expect(s.missions.m2.score!.total).toBe(100);
  });
  it('accusing publicly, punishing the false positive and restricting without evidence are penalised', () => {
    const s = fresh('m2');
    act(s, 'soc-ws', 'restrict', 'm.hale');
    expect(s.missions.m2.flags.restrictedEarly).toBe(true);
    act(s, 'soc-ws', 'restrict', 'r.patel');
    act(s, 'soc-ws', 'announce');
    const kinds = s.missions.m2.penalties.map(p => p.kind);
    expect(kinds).toContain('accusation');
    expect(act(s, 'soc-ws', 'escalate').ok).toBe(false); // needs evidence first
  });
  it('gossip in the team chat can be answered confidentially', () => {
    const s = fresh('m2');
    tick(s, 125000, ev);
    const chat = s.phone.wa['wa-team'];
    expect(chat.replies.length).toBeGreaterThan(0);
    phoneReply(s, 'wa', 'wa-team', 'confidential', ev);
    expect(chat.messages.some(m => m.me)).toBe(true);
    expect(chat.replies).toEqual([]);
  });
});

describe('Mission 3 — The Silent Enemy (supply chain)', () => {
  function playWell() {
    const s = fresh('m3');
    const call = answerCall(s, 'call-james-1', ev);
    expect(call?.lines.length).toBeGreaterThan(2);
    collect(s, 'gov-term', 'e3-updates', 'e3-netlog', 'e3-vendor', 'e3-infra', 'e3-intel', 'e3-rec-beacon', 'e3-rec-collect', 'e3-cert');
    for (const [a, t] of [['verify-install', 'np-gov'], ['verify-install', 'np-grid'], ['verify-install', 'np-hr'], ['suspend', 'np-gov'], ['suspend', 'np-grid'],
      ['block-conn', 'c2-domain'], ['verify-pkg', 'pkg-843'], ['install-pkg', 'pkg-843'], ['svc-reset', ''], ['preserve', ''], ['escalate', '']]) act(s, 'gov-term', a, t);
    return s;
  }
  it('targeted containment keeps the grid online and scores 100', () => {
    const s = playWell();
    expect(s.devices['grid-mon']).not.toBe('isolated');
    expect(MISSIONS.m3.contained(s, s.missions.m3)).toBe(true);
    report(s, 'm3');
    expect(s.missions.m3.score!.total).toBe(100);
  });
  it('classifying as cyber warfare earns partial credit with an explanation', () => {
    const s = playWell();
    report(s, 'm3', { classification: 'cyber-warfare' });
    const line = s.missions.m3.score!.lines.find(l => l.key === 'classification')!;
    expect(line.points).toBe(6);
    expect(line.note).toMatch(/espionage/i);
  });
  it('isolating the grid, shutting everything down and installing the fake hotfix are penalised', () => {
    const s = fresh('m3');
    act(s, 'gov-term', 'isolate', 'grid-mon');
    act(s, 'gov-term', 'shutdown-all');
    act(s, 'gov-term', 'install-pkg', 'pkg-844');
    act(s, 'gov-term', 'hack-back');
    const ids = s.missions.m3.penalties.map(p => p.id);
    expect(ids).toEqual(expect.arrayContaining(['grid-isolated', 'shutdown-all', 'install-unverified', 'hack-back']));
  });
  it('a declined call leaves a callback and a missed call record', () => {
    const s = fresh('m3');
    declineCall(s, 'call-james-1', ev);
    expect(s.phone.callbacks.james).toBe('call-james-1');
    expect(s.phone.calls[0].kind).toBe('missed');
    expect(s.phone.missedUnseen).toBe(1);
  });
  it('an unanswered call times out as missed', () => {
    const s = fresh('m3');
    tick(s, 26000, ev);
    expect(s.phone.ringing).toBeNull();
    expect(s.phone.callbacks.james).toBe('call-james-1');
  });
});

describe('Game flow', () => {
  it('runs all three missions in sequence and reaches the final report', () => {
    const s = createInitialState(); s.started = true; s.introDone = true;
    s.timeline.push({ id: 'start-m1', at: 1000 });
    tick(s, 1000, ev);
    expect(s.currentMission).toBe('m1');
    report(s, 'm1');
    tick(s, 10000, ev);
    expect(s.currentMission).toBe('m2');
    report(s, 'm2');
    tick(s, 10000, ev);
    expect(s.currentMission).toBe('m3');
    report(s, 'm3');
    tick(s, 10000, ev);
    expect(s.finished).toBe(true);
  });
  it('the clock does not advance before the game starts', () => {
    const s = createInitialState();
    tick(s, 5000, ev);
    expect(s.clock).toBe(0);
  });
});
