import { NET_BY_ID, STATUS_LABEL } from '../missions/common';
import { MISSIONS } from '../missions/index';
import { activeRt, performAction } from '../services/missionEngine';
import { act, toast, useStore } from '../store/gameStore';

const PANELS: Record<string, { title: string; icon: string; devices: string[]; physical: boolean; text: string }> = {
  racks: { title: 'Server racks', icon: '🗄️', devices: ['fin-srv', 'file-srv', 'backup-srv'], physical: true, text: 'Rack A holds the finance, file and backup servers. Each server has a labelled network cable you can unplug to isolate it physically.' },
  router: { title: 'Core router & perimeter firewall', icon: '🛜', devices: ['firewall', 'vpn', 'router'], physical: false, text: 'Core network equipment. Pulling these cables would disconnect the whole company — use the Network Monitor on a computer for targeted blocking.' },
  grid: { title: 'Grid monitoring wall', icon: '⚡', devices: ['grid-mon'], physical: false, text: 'Live telemetry for 40,000 homes and two hospitals. Grid operations must always see this feed.' },
  govrack: { title: 'Government segment servers', icon: '🏛️', devices: ['gov-data', 'hr-app'], physical: true, text: 'GOV-DATA-01 stores citizen permit records. HR-APP-01 runs human resources.' },
  cabinet: { title: 'Records cabinet', icon: '🗃️', devices: [], physical: false, text: 'Paper files: building fire-safety plan, old desk-allocation charts, a box of spare keyboards and the 2025 office party photos. Nothing digital is stored here.' },
  videowall: { title: 'SOC video wall', icon: '📺', devices: [], physical: false, text: 'The video wall mirrors the Security Centre. Use your SOC workstation for details and actions.' }
};

export default function DevicePanel({ id, onClose }: { id: string; onClose: () => void }) {
  const g = useStore(s => s.game);
  const p = PANELS[id];
  if (!p) return null;
  const rt = activeRt(g);
  const alerts = rt ? MISSIONS[rt.id].alerts(g, rt) : [];
  const conns = Object.values(g.connections).filter(c => p.devices.includes(c.from) && rt && c.mission === rt.id);
  const run = (action: string, target: string) => {
    const r = act((s, ev) => performAction(s, 'soc-ws', action, target, ev));
    toast(r.tone, r.title, r.message);
  };
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal panel" role="dialog" aria-modal="true" aria-label={p.title} onClick={e => e.stopPropagation()}>
        <header><h2>{p.icon} {p.title}</h2><button className="btn ghost" onClick={onClose}>✕ Close <kbd>Esc</kbd></button></header>
        <p className="muted">{p.text}</p>
        {p.devices.length > 0 && <div className="panel-devices">
          {p.devices.map(d => { const st = g.devices[d], n = NET_BY_ID[d]; return (
            <div key={d} className={`pdev st-${st}`}>
              <div className="pdev-h"><b>{n.short}</b><span className={`chip ${st}`}>{STATUS_LABEL[st]}</span></div>
              <small>{n.role}</small>
              <div className="leds" aria-hidden>{Array.from({ length: 8 }, (_, i) => <i key={i} className={st} style={{ animationDelay: `${i * 0.13}s` }} />)}</div>
              {p.physical && rt && (st === 'isolated'
                ? <button className="btn" onClick={() => run('reconnect', d)}>🔌 Plug network cable back in</button>
                : <button className="btn" onClick={() => { if (confirm(`Unplug the network cable of ${n.short}? It will be isolated from the network.`)) run('isolate', d); }}>✂️ Unplug network cable (isolate)</button>)}
            </div>
          ); })}
        </div>}
        {conns.length > 0 && <><h3>Connections seen here</h3><ul className="plist">{conns.map(c => <li key={c.id}><span className={`chip ${c.status === 'blocked' ? 'isolated' : c.malicious ? 'compromised' : 'normal'}`}>{c.status === 'blocked' ? 'Blocked' : c.malicious ? 'Suspicious' : 'Allowed'}</span> {c.label}</li>)}</ul></>}
        {id === 'videowall' && <><h3>Live alerts</h3>{alerts.length ? <ul className="plist">{alerts.map((a, i) => <li key={i}><span className={`chip ${a.sev}`}>{a.sev.toUpperCase()}</span> {a.text}</li>)}</ul> : <p className="muted">No active alerts.</p>}</>}
      </div>
    </div>
  );
}
