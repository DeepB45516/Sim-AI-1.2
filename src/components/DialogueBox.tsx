import { useEffect, useRef, useState } from 'react';
import { LOOKS, drawPortrait } from '../game/characters';
import { PEOPLE } from '../missions/common';
import type { DialogueChoice, NpcId } from '../missions/types';
import { getState, type DialogueState } from '../store/gameStore';
import { VOICES, playerVoice, speak, stopSpeaking } from '../services/voice';

function Portrait({ who }: { who: NpcId | 'player' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext('2d')!; let raf = 0;
    const bg = who === 'player' ? '#0f766e' : PEOPLE[who].color;
    const loop = (t: number) => { drawPortrait(c, LOOKS[who], 112, t, bg); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [who]);
  return <canvas ref={ref} width={112} height={112} className="portrait" aria-hidden />;
}

/** Bottom dialogue box: typewriter text (instant with reduced motion), numbered choices, keyboard friendly. */
export default function DialogueBox({ d, reduced, onNext, onChoose }: { d: DialogueState; reduced: boolean; onNext: () => void; onChoose: (c: DialogueChoice) => void }) {
  const line = d.node.lines[Math.min(d.idx, d.node.lines.length - 1)];
  const last = d.idx >= d.node.lines.length - 1;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduced) { setShown(line.text.length); return; }
    setShown(0);
    const id = setInterval(() => setShown(n => { if (n >= line.text.length) { clearInterval(id); return n; } return n + 2; }), 16);
    return () => clearInterval(id);
  }, [line, reduced]);
  const done = shown >= line.text.length;
  const who = line.who === 'narrator' ? null : line.who;
  const name = who === 'player' ? 'You' : who ? PEOPLE[who].name : 'Narrator';
  const role = who === 'player' ? 'Cybersecurity Officer' : who ? PEOPLE[who].role : '';
  // speak each line in the speaker's male or female voice
  useEffect(() => {
    const s = getState().game.settings;
    if (!s.voices || s.muted) return;
    speak(line.text, line.who === 'player' ? playerVoice(s.playerVoice) : VOICES[line.who]);
  }, [line]);
  useEffect(() => stopSpeaking, []);
  const advance = () => { if (!done) setShown(line.text.length); else onNext(); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ') {
        if (last && done && d.node.choices?.length) return;
        e.preventDefault(); advance();
      }
      if (last && done && d.node.choices) {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= d.node.choices.length) { e.preventDefault(); onChoose(d.node.choices[n - 1]); }
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  return (
    <div className="dialogue" role="dialog" aria-label={`Conversation with ${name}`}>
      <div className="dlg-inner">
        {who ? <Portrait who={who} /> : <div className="portrait narrator">🎬</div>}
        <div className="dlg-body">
          <div className="dlg-name"><b>{name}</b><small>{role}</small></div>
          <p className="dlg-text" aria-live="polite" onClick={advance}>{line.text.slice(0, shown)}{!done && <span className="caret">▍</span>}</p>
          {last && done && d.node.choices?.length ? (
            <div className="dlg-choices">
              {d.node.choices.map((c, i) => <button key={c.id} className="choice" onClick={() => onChoose(c)} autoFocus={i === 0}><kbd>{i + 1}</kbd>{c.label}</button>)}
            </div>
          ) : (
            <button className="dlg-next" onClick={advance} autoFocus>{done ? (last ? 'Close' : 'Next') : 'Skip'} <kbd>E</kbd></button>
          )}
        </div>
      </div>
    </div>
  );
}
