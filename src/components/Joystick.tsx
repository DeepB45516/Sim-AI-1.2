import { useRef, useState } from 'react';
import { input } from '../game/engine';

/** Virtual joystick for touch devices (feeds the same input object as the keyboard). */
export default function Joystick() {
  const base = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pid = useRef<number | null>(null);
  const R = 46;
  const update = (cx: number, cy: number) => {
    const r = base.current!.getBoundingClientRect();
    let dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > R) { dx = dx / len * R; dy = dy / len * R; }
    setKnob({ x: dx, y: dy });
    input.joy = { x: dx / R, y: dy / R };
  };
  const end = () => { pid.current = null; setKnob({ x: 0, y: 0 }); input.joy = { x: 0, y: 0 }; };
  return (
    <div className="joystick" ref={base} role="application" aria-label="Movement joystick"
      onPointerDown={e => { pid.current = e.pointerId; (e.target as HTMLElement).setPointerCapture(e.pointerId); update(e.clientX, e.clientY); }}
      onPointerMove={e => { if (pid.current === e.pointerId) update(e.clientX, e.clientY); }}
      onPointerUp={end} onPointerCancel={end}>
      <div className="knob" style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }} />
    </div>
  );
}
