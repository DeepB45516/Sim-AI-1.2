import { useEffect, useRef, useState } from 'react';
import { stepInfo } from '../game/guide';
import { VOICES, speak } from '../services/voice';
import { playSfx, useStore } from '../store/gameStore';
import { world } from './GameCanvas';

/** Game time on one step before Alex offers a hint, and before she spells it out. */
export const COACH_AFTER = [30_000, 75_000];

/** Ask for the next hint level from anywhere (HUD button, H key). */
export const requestHint = () => window.dispatchEvent(new Event('cy-hint'));

/**
 * The hint coach: when the player stays on the same step for a while (or asks), Alex steps in.
 * Level 1 explains the idea; level 2 says exactly where to go and what to click, and the guide path gets stronger.
 * The timer uses the game clock, so it pauses in menus and dialogue and never rushes anyone reading.
 */
export default function HintCoach() {
  const g = useStore(s => s.game);
  const dialogue = useStore(s => s.ui.dialogue);
  const overlay = useStore(s => s.ui.overlay);
  // Alex stays quiet while a dialogue, report or menu is open, and once every incident is closed
  const blocked = !!dialogue || !!overlay || g.finished;
  const info = stepInfo(g);
  const key = info?.key ?? '';
  // per-step timer; re-keying is idempotent, so a repeated render can't undo it
  const track = useRef({ key: '', since: 0, level: 0 });
  if (track.current.key !== key) track.current = { key, since: g.clock, level: 0 };
  // the card on screen belongs to one step: a new step hides it automatically
  const [card, setCard] = useState({ key: '', level: 0 });
  const shown = card.key === key ? card.level : 0;
  const setShown = (level: number) => setCard({ key, level });
  useEffect(() => { world.hintLevel = track.current.level; });

  const raise = (to: number, auto: boolean) => {
    if (!info || to <= track.current.level) { setShown(Math.max(1, track.current.level)); return; }
    track.current.level = to; world.hintLevel = to; setShown(to);
    playSfx('notify');
    const s = g.settings;
    if (s.voices && !s.muted) speak(auto && to === 1 ? `Need a hand? ${info.hint}` : to === 1 ? info.hint : info.how || info.hint, VOICES.alex);
  };

  // automatic levels
  useEffect(() => {
    if (!info || !g.settings.hints || blocked) return;
    const stuck = g.clock - track.current.since;
    if (stuck >= COACH_AFTER[1] && track.current.level < 2) raise(2, true);
    else if (stuck >= COACH_AFTER[0] && track.current.level < 1) raise(1, true);
  });
  // manual requests
  useEffect(() => {
    const h = () => raise(Math.min(2, track.current.level + 1), false);
    window.addEventListener('cy-hint', h);
    return () => window.removeEventListener('cy-hint', h);
  });

  if (!info || !shown || blocked) return null;
  const tg = world.guide;
  const where = tg ? (tg.kind === 'phone' ? 'Open your phone with P or the Phone button.' : `Follow the yellow arrows to ${tg.room}: ${tg.label.charAt(0).toLowerCase() + tg.label.slice(1)}.`) : '';
  return (
    <aside className={`coach level-${shown}`} role="status" aria-live="polite">
      <div className="coach-avatar" aria-hidden>🛡️</div>
      <div className="coach-body">
        <b>Alex <small>{shown === 1 ? 'Hint' : 'Step by step'}{info.total ? ` · step ${info.index} of ${info.total}` : ''}</small></b>
        <p>{info.hint}</p>
        {shown >= 2 && info.how && <p className="coach-how">👉 {info.how}</p>}
        {shown >= 2 && where && <p className="coach-where">🧭 {where}</p>}
        <div className="coach-actions">
          {shown < 2 && <button className="btn small" onClick={() => raise(2, false)}>Show me exactly</button>}
          <button className="btn ghost small" onClick={() => setShown(0)}>Got it</button>
        </div>
      </div>
    </aside>
  );
}
