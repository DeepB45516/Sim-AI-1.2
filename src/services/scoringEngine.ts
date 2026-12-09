import { optionLabel } from '../missions/common';
import type { MissionDef, ReportKey } from '../missions/types';
import type { GameState, MissionRuntime, ReportSubmission, ScoreLine, ScoreResult, Tone } from '../types';

/** Points per report section (total 100 per mission). */
export const WEIGHTS: Record<keyof ReportKey, number> = { actor: 15, motivation: 15, classification: 15, vector: 15, trend: 10 };
export const DEFENSE_MAX = 20;
export const EVIDENCE_MAX = 10;
const FIELD_LABEL: Record<keyof ReportKey, string> = {
  actor: 'Threat actor', motivation: 'Motivation', classification: 'Classification', vector: 'Attack vector', trend: 'Threat trend'
};
const FIELDS = Object.keys(WEIGHTS) as (keyof ReportKey)[];

export function scoreMission(def: MissionDef, s: GameState, rt: MissionRuntime, rep: ReportSubmission): ScoreResult {
  const lines: ScoreLine[] = [];
  const feedback: { tone: Tone; text: string }[] = [];
  const correct = {} as ScoreResult['correct'];

  /* 1. Conclusions (70) */
  for (const k of FIELDS) {
    const chosen = rep[k], answer = def.answers[k], max = WEIGHTS[k];
    const ok = chosen === answer;
    const partial = ok ? max : Math.min(max - 1, def.partial[k]?.[chosen] ?? 0);
    correct[k] = ok;
    const ex = def.explain[k] || {};
    const note = ok ? (ex[answer] || 'Correct.') : (ex[chosen] ? `${ex[chosen]} ` : '') + `The evidence supports: ${optionLabel(k, answer)}.`;
    lines.push({ key: k, label: FIELD_LABEL[k], points: partial, max, note, correct: ok });
    feedback.push({ tone: ok ? 'good' : partial > 0 ? 'warn' : 'bad', text: `${FIELD_LABEL[k]}${ok ? '' : partial > 0 ? ' (partly right)' : ''}: ${note}` });
  }

  /* 2. Defensive response (20): mission goals (16) + prevention measures (4) */
  const goalMax = def.goals.reduce((a, g) => a + g.points, 0) || 1;
  let goalPts = 0;
  for (const g of def.goals) {
    const d = Math.max(0, Math.min(1, g.done(s, rt)));
    goalPts += d * g.points;
    feedback.push({ tone: d >= 1 ? 'good' : d > 0 ? 'warn' : 'bad', text: d >= 1 ? `${g.label}.` : d > 0 ? `${g.label} — only partly. ${g.tip}` : `Missed: ${g.label}. ${g.tip}` });
  }
  const good = rep.measures.filter(m => def.goodMeasures.includes(m)).length;
  const bad = rep.measures.filter(m => def.badMeasures.includes(m)).length;
  const measureFrac = Math.max(0, Math.min(1, good / Math.max(1, def.goodMeasures.length) - bad * 0.5));
  if (bad) feedback.push({ tone: 'bad', text: `Some recommended measures would not help: ${rep.measures.filter(m => def.badMeasures.includes(m)).map(m => def.measures.find(x => x.id === m)?.label).join('; ')}.` });
  const defense = Math.round((goalPts / goalMax) * (DEFENSE_MAX - 4) + measureFrac * 4);
  lines.push({ key: 'defense', label: 'Defensive response', points: defense, max: DEFENSE_MAX, note: `${Math.round(goalPts * 10) / 10}/${goalMax} containment goals · ${good}/${def.goodMeasures.length} sound prevention measures` });

  /* 3. Evidence quality (10): coverage of key findings, minus irrelevant attachments */
  const ev = new Set(rep.evidence);
  const covered = def.keyGroups.filter(g => g.ids.some(id => ev.has(id)));
  const irrelevant = rep.evidence.filter(id => def.evidence.find(e => e.id === id)?.relevance === 'irrelevant').length;
  const evidence = Math.max(0, Math.round((covered.length / Math.max(1, def.keyGroups.length)) * EVIDENCE_MAX) - Math.min(3, irrelevant));
  lines.push({ key: 'evidence', label: 'Evidence quality', points: evidence, max: EVIDENCE_MAX, note: `${covered.length}/${def.keyGroups.length} key findings supported${irrelevant ? ` · ${irrelevant} unrelated item(s) attached` : ''}` });
  for (const g of def.keyGroups) if (!covered.includes(g)) feedback.push({ tone: 'warn', text: `Your report did not include evidence showing: ${g.label}.` });
  if (irrelevant) feedback.push({ tone: 'warn', text: `${irrelevant} attached item(s) were unrelated to the incident. Strong reports attach only evidence that supports the conclusions.` });

  /* 4. Deductions */
  const deductions = rt.penalties.map(p => ({ text: p.text, points: p.points }));
  if (!rt.flags[def.preserveFlag]) deductions.push({ text: 'Did not preserve forensic evidence (logs, images) during the response.', points: 3 });
  if (!def.contained(s, rt)) deductions.push({ text: 'Submitted the report while the incident was still active.', points: 5 });
  const ded = deductions.reduce((a, d) => a + d.points, 0);

  const base = lines.reduce((a, l) => a + l.points, 0);
  const total = Math.max(0, Math.min(100, base - ded));
  for (const a of rt.actions) if (a.tone === 'bad') feedback.push({ tone: 'bad', text: `${a.label}: ${a.feedback}` });
  return { total, lines, deductions, feedback, correct, defense, defenseMax: DEFENSE_MAX, evidence, evidenceMax: EVIDENCE_MAX };
}

export const RANKS = [
  { min: 90, title: 'Elite Cyber Defender' },
  { min: 75, title: 'Cyber Defender' },
  { min: 60, title: 'Junior Security Analyst' },
  { min: 0, title: 'Cybersecurity Trainee' }
];
export function rankFor(total: number, max = 300) {
  const pct = max ? (total / max) * 100 : 0;
  return { pct: Math.round(pct), title: RANKS.find(r => pct >= r.min)!.title };
}
