import { useEffect, useState } from 'react';

const SCENES = [
  { cap: 'Nexus Energy & Infrastructure Corporation — powering 1.2 million homes.', art: 'exterior' },
  { cap: 'Inside headquarters, the morning shift begins.', art: 'office' },
  { cap: 'Staff get on with their day…', art: 'people' },
  { cap: '…while the servers hum along. All systems normal.', art: 'servers' },
  { cap: 'Today a new cybersecurity officer starts work.', art: 'arrive' },
  { cap: '', art: 'title' }
] as const;
const SCENE_MS = 2400;

function Art({ kind }: { kind: typeof SCENES[number]['art'] }) {
  switch (kind) {
    case 'exterior': return (
      <svg viewBox="0 0 800 450" className="intro-art" aria-hidden>
        <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b1a3a" /><stop offset="1" stopColor="#f97316" stopOpacity=".55" /></linearGradient></defs>
        <rect width="800" height="450" fill="url(#sky)" />
        <circle cx="640" cy="330" r="60" fill="#fbbf24" opacity=".8" />
        {[120, 220, 660, 720].map((x, i) => <g key={i} className="pylon"><path d={`M${x} 360 L${x + 14} 200 L${x + 28} 360 Z`} fill="none" stroke="#94a3b8" strokeWidth="3" /><path d={`M${x - 10} 230 H${x + 38}`} stroke="#94a3b8" strokeWidth="3" /></g>)}
        <path d="M134 225 Q400 270 674 225" stroke="#64748b" strokeWidth="1.5" fill="none" />
        <rect x="280" y="170" width="240" height="190" rx="6" fill="#1e293b" /><rect x="300" y="120" width="200" height="60" rx="4" fill="#334155" />
        {Array.from({ length: 24 }, (_, i) => <rect key={i} x={298 + (i % 6) * 36} y={190 + Math.floor(i / 6) * 40} width="24" height="22" rx="2" fill="#fde68a" opacity={i % 5 ? 0.85 : 0.25} className="win" style={{ animationDelay: `${i * 0.07}s` }} />)}
        <text x="400" y="156" textAnchor="middle" fill="#5eead4" fontFamily="Segoe UI" fontWeight="800" fontSize="20">NEXUS</text>
        <rect y="360" width="800" height="90" fill="#0f172a" />
      </svg>);
    case 'office': return (
      <svg viewBox="0 0 800 450" className="intro-art zoom" aria-hidden>
        <rect width="800" height="450" fill="#1c2a3d" />
        <rect x="0" y="0" width="800" height="70" fill="#5b6578" /><rect x="60" y="20" width="300" height="60" fill="#020617" />
        {Array.from({ length: 8 }, (_, i) => <rect key={i} x={70 + i * 36} y={28} width="30" height="44" fill={i % 3 ? '#0e7490' : '#155e75'} className="screen" />)}
        <rect x="430" y="40" width="80" height="40" fill="#f8fafc" />
        {[120, 330, 540].map(x => <g key={x}><rect x={x} y="220" width="150" height="40" rx="6" fill="#8b6b4a" /><rect x={x + 55} y="196" width="40" height="26" rx="3" fill="#0f172a" /><rect x={x + 59} y="200" width="32" height="18" fill="#38bdf8" /></g>)}
      </svg>);
    case 'people': return (
      <svg viewBox="0 0 800 450" className="intro-art" aria-hidden>
        <rect width="800" height="450" fill="#6b5a46" />
        {[[160, '#db2777'], [400, '#f8fafc'], [640, '#7c3aed']].map(([x, c], i) => <g key={i} className="bob" style={{ animationDelay: `${i * 0.3}s` }}>
          <rect x={+x - 90} y="250" width="180" height="40" rx="6" fill="#8b6b4a" /><rect x={+x - 25} y="222" width="50" height="30" rx="3" fill="#0f172a" /><rect x={+x - 20} y="226" width="40" height="20" fill="#38bdf8" />
          <rect x={+x - 22} y="300" width="44" height="56" rx="14" fill={c as string} /><circle cx={+x} cy="290" r="20" fill="#e0ac69" /><path d={`M${+x - 20} 285 A20 20 0 0 1 ${+x + 20} 285`} fill="#3b2f2f" /></g>)}
      </svg>);
    case 'servers': return (
      <svg viewBox="0 0 800 450" className="intro-art" aria-hidden>
        <rect width="800" height="450" fill="#1d2430" />
        {Array.from({ length: 6 }, (_, r) => <g key={r}><rect x={70 + r * 115} y="70" width="90" height="300" rx="8" fill="#111827" stroke="#374151" strokeWidth="3" />
          {Array.from({ length: 12 }, (_, i) => <g key={i}><rect x={82 + r * 115} y={84 + i * 23} width="66" height="16" fill="#0b1220" /><circle cx={140 + r * 115} cy={92 + i * 23} r="3" fill="#22c55e" className="led" style={{ animationDelay: `${(i * 7 + r * 3) % 10 / 10}s` }} /></g>)}</g>)}
        <text x="400" y="420" textAnchor="middle" fill="#86efac" fontFamily="Consolas" fontSize="18">● ALL SYSTEMS NORMAL</text>
      </svg>);
    case 'arrive': return (
      <svg viewBox="0 0 800 450" className="intro-art" aria-hidden>
        <rect width="800" height="450" fill="#363d4b" /><rect x="300" y="0" width="200" height="450" fill="#3a4150" />
        <rect x="330" y="370" width="140" height="60" rx="8" fill="#0f766e" /><text x="400" y="405" textAnchor="middle" fill="#ccfbf1" fontFamily="Segoe UI" fontWeight="700" fontSize="14">WELCOME</text>
        <g className="walk-in"><ellipse cx="400" cy="330" rx="26" ry="8" fill="#000" opacity=".3" /><rect x="380" y="262" width="40" height="60" rx="14" fill="#0f766e" /><circle cx="400" cy="245" r="20" fill="#c68b59" /><path d="M380 240 A20 20 0 0 1 420 240" fill="#1f1b16" /><rect x="395" y="275" width="10" height="12" fill="#fbbf24" /></g>
      </svg>);
    case 'title': return (
      <div className="intro-title"><div className="title-logo">⛨</div><h1>CYBODUDE</h1><h2>Cyber Crisis: Identify &amp; Defend</h2></div>);
  }
}

export default function Intro({ onDone, reduced }: { onDone: () => void; reduced: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (i >= SCENES.length) { onDone(); return; }
    const t = setTimeout(() => setI(i + 1), i === SCENES.length - 1 ? 2600 : SCENE_MS);
    return () => clearTimeout(t);
  }, [i, onDone]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); onDone(); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onDone]);
  const sc = SCENES[Math.min(i, SCENES.length - 1)];
  return (
    <div className={`intro ${reduced ? 'reduced' : ''}`} role="region" aria-label="Introduction">
      <div className="intro-stage" key={i}><Art kind={sc.art} /></div>
      {sc.cap && <div className="intro-cap" aria-live="polite">{sc.cap}</div>}
      <div className="intro-progress" aria-hidden>{SCENES.map((_, j) => <i key={j} className={j <= i ? 'on' : ''} />)}</div>
      <button className="btn ghost intro-skip" onClick={onDone} autoFocus>Skip intro <kbd>Esc</kbd></button>
    </div>
  );
}
