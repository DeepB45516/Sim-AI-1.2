import { useState } from 'react';
import { EVIDENCE_BY_ID, MISSIONS, MISSION_ORDER } from '../missions/index';
import { gameTime } from '../services/missionEngine';
import { useStore } from '../store/gameStore';
import type { MissionId } from '../types';

/** Evidence the player chose to collect. Relevance is never shown — the player decides what matters. */
export default function EvidenceInventory({ onClose }: { onClose: () => void }) {
  const g = useStore(s => s.game);
  const avail = MISSION_ORDER.filter(m => g.missions[m].status === 'active' || g.missions[m].status === 'reported');
  const [tab, setTab] = useState<MissionId | null>(g.currentMission ?? avail[avail.length - 1] ?? null);
  const [sel, setSel] = useState<string | null>(null);
  const rt = tab ? g.missions[tab] : null;
  const ids = rt ? Object.keys(rt.evidence).sort((a, b) => rt.evidence[a] - rt.evidence[b]) : [];
  const cur = sel && ids.includes(sel) ? EVIDENCE_BY_ID[sel] : ids[0] ? EVIDENCE_BY_ID[ids[0]] : null;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal evidence" role="dialog" aria-modal="true" aria-label="Evidence inventory" onClick={e => e.stopPropagation()}>
        <header><h2>🗂️ Evidence inventory</h2><button className="btn ghost" onClick={onClose}>✕ Close <kbd>Esc</kbd></button></header>
        <div className="tabs" role="tablist">
          {avail.length ? avail.map(m => <button key={m} role="tab" aria-selected={tab === m} className={tab === m ? 'on' : ''} onClick={() => { setTab(m); setSel(null); }}>{MISSIONS[m].title} <small>({Object.keys(g.missions[m].evidence).length})</small></button>) : <span className="muted">No incident yet.</span>}
        </div>
        {ids.length ? (
          <div className="ev-grid">
            <ul className="ev-list">
              {ids.map(id => { const e = EVIDENCE_BY_ID[id]; return (
                <li key={id}><button className={cur?.id === id ? 'on' : ''} onClick={() => setSel(id)}><b>{e.title}</b><small>{e.source}</small></button></li>
              ); })}
            </ul>
            {cur && <article className="ev-detail">
              <h3>{cur.title}</h3>
              <dl><dt>Source</dt><dd>{cur.source}</dd><dt>Collected</dt><dd>{gameTime(rt!.evidence[cur.id])}</dd></dl>
              <p>{cur.description}</p>
              <p className="muted small">Attach the items that support your conclusions when you write the incident report. Not everything you collect has to be used.</p>
            </article>}
          </div>
        ) : <div className="empty">Nothing collected yet for this incident. Open files, records and messages, then press <b>Collect evidence</b> on items you think matter.</div>}
      </div>
    </div>
  );
}
