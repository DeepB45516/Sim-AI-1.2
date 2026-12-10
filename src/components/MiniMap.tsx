import { useEffect, useRef } from 'react';
import { PEOPLE } from '../missions/common';
import { COLS, FURNITURE, GRID, NPC_SPOTS, ROOMS, ROWS, TILE } from '../game/map';
import { roomAlerts } from '../services/missionEngine';
import { getState } from '../store/gameStore';
import { questNpc, world } from './GameCanvas';


/** Live mini-map: rooms, player, NPCs, computers and incident rooms (icons + labels, no hidden information). */
export default function MiniMap({ large = false }: { large?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const c = cv.getContext('2d')!;
    let raf = 0;
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      const W = cv.width, H = cv.height, s = Math.min(W / COLS, H / ROWS);
      const ox = (W - COLS * s) / 2, oy = (H - ROWS * s) / 2;
      const g = getState().game, alerts = roomAlerts(g), quest = questNpc(g);
      c.clearRect(0, 0, W, H);
      c.fillStyle = 'rgba(2,6,23,.85)'; c.fillRect(0, 0, W, H);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const cell = GRID[y][x]; if (cell === 'wall') continue;
        c.fillStyle = cell === 'corridor' || cell === 'door' || cell === 'entrance' ? '#334155' : '#1e293b';
        c.fillRect(ox + x * s, oy + y * s, s + 0.5, s + 0.5);
      }
      const pulse = g.settings.reducedMotion ? 0.7 : 0.5 + 0.5 * Math.sin(t / 300);
      for (const r of ROOMS) {
        const a = alerts[r.id];
        const x = ox + r.x0 * s, y = oy + r.y0 * s, w = (r.x1 - r.x0 + 1) * s, h = (r.y1 - r.y0 + 1) * s;
        c.strokeStyle = a === 'alert' ? `rgba(239,68,68,${0.5 + pulse * 0.5})` : a === 'warn' ? '#f97316' : r.accent; c.lineWidth = a === 'ok' ? 1 : 2;
        c.setLineDash(a === 'warn' ? [4, 3] : []); c.strokeRect(x + 1, y + 1, w - 2, h - 2); c.setLineDash([]);
        const mark = a === 'alert' ? ' ⚠' : a === 'warn' ? ' !' : '';
        c.font = `700 ${large ? 12 : Math.max(7, s * 0.85)}px Segoe UI`; c.textAlign = 'center';
        // the full name when it fits, else the short name, else nothing
        const label = [large ? r.name : r.short, r.short].map(n => n + mark).find(n => c.measureText(n).width < w - 2);
        if (label) { c.fillStyle = '#cbd5e1'; c.fillText(label, x + w / 2, y + h / 2 + 3); }
      }
      // computers
      for (const f of FURNITURE) if (f.kind === 'monitor' && f.device) {
        c.fillStyle = '#38bdf8'; c.fillRect(ox + (f.x + 0.25) * s, oy + (f.y + 0.2) * s, s * 0.6, s * 0.5);
      }
      // NPCs
      for (const n of NPC_SPOTS) {
        c.fillStyle = PEOPLE[n.id].color; c.beginPath(); c.arc(ox + n.x * s, oy + n.y * s, Math.max(2.5, s * 0.42), 0, Math.PI * 2); c.fill();
        if (quest === n.id) { c.fillStyle = '#facc15'; c.font = `900 ${Math.max(9, s)}px Segoe UI`; c.fillText('!', ox + n.x * s, oy + (n.y - 1) * s); }
        if (large) { c.fillStyle = '#e2e8f0'; c.font = '600 10px Segoe UI'; c.fillText(PEOPLE[n.id].name.split(' ')[0], ox + n.x * s, oy + (n.y + 1.4) * s); }
      }
      // route to the current objective
      if (world.path.length > 1) {
        c.strokeStyle = 'rgba(250,204,21,.85)'; c.lineWidth = large ? 3 : 1.6; c.setLineDash(large ? [6, 5] : [3, 2.5]);
        c.beginPath(); world.path.forEach((q, i) => { const X = ox + q.x / TILE * s, Y = oy + q.y / TILE * s; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.stroke(); c.setLineDash([]);
      }
      const tg = world.guide;
      if (tg && tg.kind === 'place') {
        const X = ox + tg.x / TILE * s, Y = oy + tg.y / TILE * s, R = Math.max(4, s * 0.8) * (1 + 0.25 * pulse);
        c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.45 : R; c.lineTo(X + Math.cos(a) * rr, Y + Math.sin(a) * rr); }
        c.closePath(); c.fillStyle = '#facc15'; c.fill(); c.strokeStyle = '#1c1917'; c.lineWidth = 1; c.stroke();
        if (large) { c.fillStyle = '#fde68a'; c.font = '700 11px Segoe UI'; c.fillText(tg.label, X, Y + R + 13); }
      }
      // player
      const px = ox + (world.player.x / TILE) * s, py = oy + (world.player.y / TILE) * s;
      c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, Math.max(3, s * 0.55), 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#14b8a6'; c.lineWidth = 2; c.stroke();
      if (large) { c.fillStyle = '#fff'; c.font = '700 10px Segoe UI'; c.fillText('You', px, py - 9); }
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [large]);
  return <canvas ref={ref} width={large ? 880 : 220} height={large ? 600 : 150} className={large ? 'minimap large' : 'minimap'} role="img" aria-label="Mini-map of the office showing rooms, people, computers and incident locations" />;
}
