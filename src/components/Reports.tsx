import { optionLabel } from '../missions/common';
import { MISSIONS } from '../missions/index';
import { finalTotals } from '../services/missionEngine';
import { rankFor } from '../services/scoringEngine';
import { useStore } from '../store/gameStore';
import type { MissionId } from '../types';
import { PLATFORM_URL } from './Menus';

const ICON = { good: '✓', warn: '◐', bad: '✗', info: 'i' } as const;

export function MissionFeedback({ mission, onClose }: { mission: MissionId; onClose: () => void }) {
  const g = useStore(s => s.game);
  const def = MISSIONS[mission], rt = g.missions[mission], sc = rt.score, rep = rt.report;
  if (!sc || !rep) return null;
  return (
    <div className="modal-back">
      <div className="modal feedback" role="dialog" aria-modal="true" aria-label={`Review: ${def.title}`}>
        <header><h2>📋 Alex’s review — {def.title}</h2><button className="btn ghost" onClick={onClose} autoFocus>✕ Close <kbd>Esc</kbd></button></header>
        <div className="fb-top">
          <div className="score-ring" style={{ ['--p' as string]: sc.total }} aria-label={`Score ${sc.total} out of 100`}><b>{sc.total}</b><small>/ 100</small></div>
          <table className="score-table"><tbody>
            {sc.lines.map(l => <tr key={l.key}><td>{l.correct === true ? '✓' : l.correct === false ? (l.points ? '◐' : '✗') : '•'} {l.label}</td><td className="num">{l.points}/{l.max}</td></tr>)}
            {sc.deductions.map((d, i) => <tr key={i} className="ded"><td>− {d.text}</td><td className="num">−{d.points}</td></tr>)}
          </tbody></table>
        </div>
        <h3>Your conclusions</h3>
        <ul className="concl">
          {(['actor', 'motivation', 'classification', 'vector', 'trend'] as const).map(k => (
            <li key={k} className={sc.correct[k] ? 'good' : 'bad'}><b>{sc.correct[k] ? '✓' : '✗'} {k[0].toUpperCase() + k.slice(1)}:</b> {optionLabel(k, rep[k])}{!sc.correct[k] && <> → <i>{optionLabel(k, def.answers[k])}</i></>}</li>
          ))}
        </ul>
        <h3>Feedback</h3>
        <ul className="fb-list">{sc.feedback.map((f, i) => <li key={i} className={f.tone}><span aria-hidden>{ICON[f.tone]}</span> {f.text}</li>)}</ul>
        <h3>Your actions</h3>
        <ul className="fb-list">{rt.actions.length ? rt.actions.map((a, i) => <li key={i} className={a.tone}><span aria-hidden>{ICON[a.tone]}</span> <b>{a.label}.</b> {a.feedback}</li>) : <li className="info">No containment actions were taken.</li>}</ul>
        <h3>Real-world inspiration: {def.inspiration.title}</h3>
        <p>{def.inspiration.text}</p>
        <p className="muted small">This mission was a fictional adaptation, not an exact historical recreation.</p>
        <h3>Linked learning</h3>
        <ul className="sections">{def.sections.map(s => <li key={s.id}><b>{s.id}</b> {s.text}</li>)}</ul>
      </div>
    </div>
  );
}

export function PerformanceReport({ onClose, onRestart }: { onClose: () => void; onRestart: () => void }) {
  const g = useStore(s => s.game);
  const { per, total, max } = finalTotals(g);
  const rank = rankFor(total, max);
  const strengths: string[] = [], improve: string[] = [];
  const done = per.filter(p => p.rt.score);
  const allCorrect = (k: 'actor' | 'motivation' | 'classification' | 'vector' | 'trend') => done.length > 0 && done.every(p => p.rt.score!.correct[k]);
  const names = { actor: 'Identifying threat actors (1.2.1)', motivation: 'Understanding attacker motivation (1.2.2)', classification: 'Classifying cyber incidents (1.2.3)', vector: 'Recognising attack vectors (1.2.4)', trend: 'Relating incidents to threat trends (1.2.5)' } as const;
  (Object.keys(names) as (keyof typeof names)[]).forEach(k => (allCorrect(k) ? strengths : improve).push(names[k]));
  const def = done.reduce((a, p) => a + p.rt.score!.defense, 0), defMax = Math.max(1, done.length) * 20;
  (def / defMax >= 0.7 ? strengths : improve).push('Proportionate containment and recovery');
  const evq = done.reduce((a, p) => a + p.rt.score!.evidence, 0);
  (evq / (Math.max(1, done.length) * 10) >= 0.7 ? strengths : improve).push('Selecting relevant evidence');
  const penalties = per.flatMap(p => p.rt.penalties);
  if (penalties.some(p => p.kind === 'accusation')) improve.push('Investigating before accusing anyone publicly');
  return (
    <div className="modal-back">
      <div className="modal final" role="dialog" aria-modal="true" aria-label="Final performance report">
        <header><h2>🏆 Final performance report</h2><button className="btn ghost" onClick={onClose}>✕ Close</button></header>
        <div className="final-top">
          <div className="score-ring big" style={{ ['--p' as string]: rank.pct }}><b>{total}</b><small>/ {max}</small></div>
          <div><div className="rank">{rank.title}</div><div className="muted">{rank.pct}% overall</div>
            <div className="rank-scale"><span>Elite Cyber Defender ≥ 90%</span><span>Cyber Defender ≥ 75%</span><span>Junior Security Analyst ≥ 60%</span><span>Cybersecurity Trainee &lt; 60%</span></div></div>
        </div>
        <table className="score-table wide"><thead><tr><th>Mission</th><th>Actor</th><th>Motive</th><th>Class</th><th>Vector</th><th>Trend</th><th>Defence</th><th>Evidence</th><th>Score</th></tr></thead><tbody>
          {per.map(p => { const s = p.rt.score; return (
            <tr key={p.id}><td>{p.def.title}</td>
              {s ? <>{s.lines.slice(0, 5).map(l => <td key={l.key} className="num">{l.points}/{l.max}</td>)}<td className="num">{s.defense}/20</td><td className="num">{s.evidence}/10</td><td className="num"><b>{s.total}</b></td></> : <td colSpan={8}>Not completed</td>}
            </tr>); })}
        </tbody></table>
        <div className="two-col">
          <div><h3>Strengths</h3><ul className="fb-list">{strengths.length ? strengths.map(s => <li key={s} className="good">✓ {s}</li>) : <li className="info">Keep practising — every review is a chance to improve.</li>}</ul></div>
          <div><h3>To improve</h3><ul className="fb-list">{improve.length ? improve.map(s => <li key={s} className="warn">◐ {s}</li>) : <li className="good">✓ Nothing major — excellent work.</li>}</ul></div>
        </div>
        <h3>What these incidents teach</h3>
        <p className="final-teach">Cybercrime seeks profit (Digital Hostage). Insider incidents can stem from conviction rather than greed — and must be investigated fairly (The Hidden Betrayal). State-sponsored actors often aim to spy, not to destroy, which makes their operations cyber espionage rather than cyber warfare (The Silent Enemy).</p>
        <div className="menu-row"><button className="btn" onClick={onRestart}>⟲ Play again</button><a className="btn primary" href={PLATFORM_URL}>← Back to Cybodude platform</a></div>
      </div>
    </div>
  );
}
