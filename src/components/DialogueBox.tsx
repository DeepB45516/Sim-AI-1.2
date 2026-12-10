import { useEffect, useRef, useState } from 'react';
import { LOOKS, drawPortrait } from '../game/characters';
import { PEOPLE } from '../missions/common';
import type { DialogueChoice, NpcId } from '../missions/types';
import { getState, type DialogueState } from '../store/gameStore';
import { VOICES, playerVoice, speak, stopSpeaking } from '../services/voice';

/* Portrait images: drop a picture named after the character into public/portraits/ (see the README there),
 * e.g. alex.png or alex.webp, and it replaces the drawn portrait. Without one, the drawn portrait is used. */
// your own pictures (webp/png/jpg) win over the bundled illustrated portraits (svg)
const EXTS = ['webp', 'png', 'jpg', 'jpeg', 'svg'];
const found = new Map<string, string | null>();          // id -> image url, or null when there is none
const waiting = new Map<string, Promise<string | null>>();
function findPortrait(id: string): Promise<string | null> {
  if (found.has(id)) return Promise.resolve(found.get(id)!);
  let p = waiting.get(id);
  if (!p) {
    p = (async () => {
      for (const ext of EXTS) {
        const url = `portraits/${id}.${ext}`;
        const ok = await new Promise<boolean>(res => { const im = new Image(); im.onload = () => res(im.naturalWidth > 0); im.onerror = () => res(false); im.src = url; });
        if (ok) { found.set(id, url); return url; }
      }
      found.set(id, null); return null;
    })();
    waiting.set(id, p);
  }
  return p;
}
/** Look for every portrait once, early, so the first conversation already shows the right picture. */
export function preloadPortraits() { for (const id of ['alex', 'david', 'sarah', 'ryan', 'marcus', 'james', 'player-female', 'player-male', 'player', 'narrator']) void findPortrait(id); }
/** Your character: player.png (any format) if you added one, otherwise the portrait matching your chosen voice. */
async function playerPortrait(): Promise<string | null> {
  const own = await findPortrait('player');
  return own ?? findPortrait(`player-${getState().game.settings.playerVoice}`);
}

function Portrait({ who, talking }: { who: NpcId | 'player' | 'narrator'; talking: boolean }) {
  const [img, setImg] = useState<string | null | undefined>(who === 'player' ? undefined : found.get(who));
  useEffect(() => { let live = true; (who === 'player' ? playerPortrait() : findPortrait(who)).then(u => { if (live) setImg(u); }); return () => { live = false; }; }, [who]);
  if (img) return <div className={`portrait photo ${talking ? 'talking' : ''}`} aria-hidden><img src={img} alt="" draggable={false} /></div>;
  if (img === undefined) return <div className="portrait" aria-hidden />;      // still checking (a few ms)
  if (who === 'narrator') return <div className="portrait narrator" aria-hidden>🎬</div>;
  return <DrawnPortrait who={who} />;
}

function DrawnPortrait({ who }: { who: NpcId | 'player' }) {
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
        <Portrait key={who ?? 'narrator'} who={who ?? 'narrator'} talking={!done && !reduced} />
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
