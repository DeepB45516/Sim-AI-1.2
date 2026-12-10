/* Generates the illustrated dialogue portraits (public/portraits/*.svg).
 * Original anime-style bust art for the fictional cast: layered hair with gradients and a highlight ring,
 * glossy eyes, soft face shading, rim light and outfit details. Run: node scripts/make-portraits.mjs
 * A picture you add with the same name as .webp/.png/.jpg takes priority over these. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'portraits');
const LINE = '#2a1d28';

/* ---------- colour helpers ---------- */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
const dark = (a, t) => mix(a, '#000000', t);
const light = (a, t) => mix(a, '#ffffff', t);

/* ---------- the cast ---------- */
const CAST = {
  alex: { f: true, theme: '#0f9d8a', skin: '#f5cfaa', hair: '#5b3a28', eye: '#7c4a1e', hairStyle: 'bun', outfit: 'suit', cloth: '#4b5568', acc: ['headset'] },
  david: { f: false, theme: '#2563eb', skin: '#9a6035', hair: '#1d1713', eye: '#3f2a14', hairStyle: 'buzz', outfit: 'polo', cloth: '#3b82f6', acc: ['lanyard'] },
  sarah: { f: true, theme: '#db2777', skin: '#fbd9b8', hair: '#b4441b', eye: '#15803d', hairStyle: 'ponytail', outfit: 'blouse', cloth: '#ec4899', acc: ['glasses'] },
  ryan: { f: false, theme: '#ea580c', skin: '#d29a63', hair: '#1f1813', eye: '#4a2c12', hairStyle: 'short', outfit: 'shirt', cloth: '#f1f5f9', tie: '#1e40af', acc: ['tie'] },
  marcus: { f: false, theme: '#7c3aed', skin: '#ffe0c0', hair: '#c98a2b', eye: '#2563eb', hairStyle: 'curly', outfit: 'hoodie', cloth: '#8b5cf6', acc: ['glasses'] },
  james: { f: false, theme: '#b45309', skin: '#74432a', hair: '#17110d', eye: '#2b1a0e', hairStyle: 'short', outfit: 'suit', cloth: '#1e3a8a', tie: '#7f1d1d', acc: ['tie', 'earpiece'], neat: true },
  'player-male': { f: false, theme: '#0f766e', skin: '#f2c9a5', hair: '#2b2335', eye: '#0ea5e9', hairStyle: 'swoop', outfit: 'jacket', cloth: '#14b8a6', acc: ['badge'] },
  'player-female': { f: true, theme: '#0f766e', skin: '#f2c9a5', hair: '#2b2335', eye: '#0ea5e9', hairStyle: 'swoopLong', outfit: 'jacket', cloth: '#14b8a6', acc: ['badge'] }
};

/* ---------- drawing ---------- */
function portrait(id, c) {
  const defs = [];
  const grad = (gid, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1) => {
    defs.push(`<linearGradient id="${gid}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map(([o, col, op = 1]) => `<stop offset="${o}" stop-color="${col}" stop-opacity="${op}"/>`).join('')}</linearGradient>`);
    return `url(#${gid})`;
  };
  const rgrad = (gid, stops, cx = 0.5, cy = 0.5, r = 0.5, fx = cx, fy = cy) => {
    defs.push(`<radialGradient id="${gid}" cx="${cx}" cy="${cy}" r="${r}" fx="${fx}" fy="${fy}">${stops.map(([o, col, op = 1]) => `<stop offset="${o}" stop-color="${col}" stop-opacity="${op}"/>`).join('')}</radialGradient>`);
    return `url(#${gid})`;
  };
  defs.push('<filter id="blur8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8"/></filter>');
  defs.push('<filter id="blur3" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>');
  defs.push('<filter id="blur18" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>');
  defs.push(`<filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#000" flood-opacity=".35"/></filter>`);

  const skinS = dark(c.skin, 0.2), skinD = dark(c.skin, 0.34);
  const hairL = light(c.hair, 0.32), hairS = dark(c.hair, 0.45);
  const clothS = dark(c.cloth, 0.3), clothL = light(c.cloth, 0.15);
  const out = [];

  /* background: themed studio light, out-of-focus office lights */
  out.push(`<rect width="512" height="512" fill="${rgrad('bg', [[0, light(c.theme, 0.25)], [0.55, dark(c.theme, 0.35)], [1, dark(c.theme, 0.78)]], 0.5, 0.36, 0.75)}"/>`);
  const bokeh = [[70, 90, 38, 0.18], [440, 70, 30, 0.16], [470, 220, 46, 0.12], [40, 260, 26, 0.14], [400, 330, 22, 0.12], [120, 170, 16, 0.2], [360, 140, 14, 0.22]];
  out.push(`<g filter="url(#blur8)">${bokeh.map(([x, y, r, o]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${light(c.theme, 0.6)}" opacity="${o}"/>`).join('')}</g>`);
  out.push(`<g opacity=".08" stroke="#fff" stroke-width="2">${[96, 192, 288, 384].map(x => `<line x1="${x}" y1="0" x2="${x}" y2="300"/>`).join('')}<line x1="0" y1="150" x2="512" y2="150"/></g>`);
  out.push(`<ellipse cx="256" cy="300" rx="190" ry="150" fill="#000" opacity=".25" filter="url(#blur18)"/>`);

  /* back hair (behind head and shoulders) */
  const hairFill = grad('hair', [[0, hairL], [0.42, c.hair], [1, hairS]]);
  if (c.hairStyle === 'ponytail')
    out.push(`<path d="M300 150 C380 150 400 240 380 330 C366 392 340 430 318 452 C330 400 336 350 326 300 C316 250 296 210 286 180 Z" fill="${hairFill}" stroke="${LINE}" stroke-width="3"/>`,
      `<path d="M330 210 C352 260 352 330 332 400" stroke="${hairS}" stroke-width="3" fill="none" opacity=".6"/><path d="M314 200 C340 250 344 320 326 380" stroke="${hairL}" stroke-width="2" fill="none" opacity=".5"/>`);
  if (c.hairStyle === 'swoopLong' || (c.f && c.hairStyle === 'bun'))
    out.push(`<path d="M160 200 C150 270 160 330 178 372 L210 372 C196 320 192 260 196 210 Z M352 200 C362 270 352 330 334 372 L302 372 C316 320 320 260 316 210 Z" fill="${hairFill}" stroke="${LINE}" stroke-width="3" opacity="${c.hairStyle === 'bun' ? 0 : 1}"/>`);
  out.push(`<ellipse cx="256" cy="206" rx="${c.hairStyle === 'curly' ? 108 : 98}" ry="${c.hairStyle === 'curly' ? 104 : 96}" fill="${hairS}"/>`);
  if (c.hairStyle === 'bun') out.push(`<circle cx="256" cy="104" r="44" fill="${hairFill}" stroke="${LINE}" stroke-width="3"/><path d="M226 92 C240 78 272 78 286 92 M222 110 C240 124 274 124 290 108" stroke="${hairS}" stroke-width="3" fill="none" opacity=".7"/><path d="M236 84 C248 76 262 76 272 82" stroke="#fff" stroke-width="4" opacity=".3" fill="none" stroke-linecap="round"/>`);

  /* torso and outfit */
  const torso = 'M28 512 C36 440 104 404 196 388 L316 388 C408 404 476 440 484 512 Z';
  const clothFill = grad('cloth', [[0, clothL], [0.5, c.cloth], [1, clothS]], 0, 0, 1, 0.4);
  out.push(`<g filter="url(#drop)"><path d="${torso}" fill="${clothFill}" stroke="${LINE}" stroke-width="3"/></g>`);
  // neck
  out.push(`<path d="M222 300 C224 340 220 372 210 396 C240 414 272 414 302 396 C292 372 288 340 290 300 Z" fill="${grad('neck', [[0, skinD], [0.45, skinS], [1, c.skin]])}" stroke="${LINE}" stroke-width="3"/>`);
  const shirtW = '#f3f4f6';
  if (c.outfit === 'suit' || c.outfit === 'shirt') {
    out.push(`<path d="M206 392 L256 470 L306 392 C288 404 224 404 206 392 Z" fill="${c.outfit === 'shirt' ? c.cloth : shirtW}" stroke="${LINE}" stroke-width="2.5"/>`);
    out.push(`<path d="M210 390 L238 430 L256 402 Z M302 390 L274 430 L256 402 Z" fill="${light(shirtW, 0.4)}" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>`);
    if (c.outfit === 'shirt') out.push(`<path d="M256 402 L256 512" stroke="${dark(c.cloth, 0.2)}" stroke-width="2"/>${[450, 490].map(y => `<circle cx="262" cy="${y}" r="3" fill="${dark(c.cloth, 0.25)}"/>`).join('')}`);
  }
  if (c.acc.includes('tie')) out.push(`<path d="M246 416 L266 416 L262 432 L250 432 Z" fill="${light(c.tie, 0.15)}" stroke="${LINE}" stroke-width="2.5"/><path d="M250 432 L262 432 L272 500 L256 512 L240 500 Z" fill="${grad('tie', [[0, light(c.tie, 0.2)], [1, dark(c.tie, 0.25)]], 0, 0, 1, 0)}" stroke="${LINE}" stroke-width="2.5"/><path d="M252 446 L266 470 M248 470 L262 494" stroke="#fff" stroke-width="2" opacity=".18"/>`);
  if (c.outfit === 'suit') {
    out.push(`<path d="M196 390 C204 420 222 452 240 512 L150 512 C160 470 174 430 196 390 Z" fill="${clothS}" opacity=".55"/>`);
    out.push(`<path d="M200 389 L226 452 L214 462 L238 512 M312 389 L286 452 L298 462 L274 512" fill="none" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>`);
    out.push(`<path d="M202 394 L224 448" stroke="#fff" stroke-width="2" opacity=".25"/><path d="M402 430 C430 450 452 476 462 512" stroke="#fff" stroke-width="3" opacity=".12" fill="none"/>`);
    if (!c.acc.includes('tie')) out.push(`<path d="M232 440 C244 452 268 452 280 440" stroke="${LINE}" stroke-width="2" fill="none" opacity=".4"/>`);
  }
  if (c.outfit === 'polo') {
    out.push(`<path d="M214 388 L256 414 L238 440 Z M298 388 L256 414 L274 440 Z" fill="${light(c.cloth, 0.3)}" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>`);
    out.push(`<path d="M256 414 L256 478" stroke="${LINE}" stroke-width="2.5"/>${[436, 460].map(y => `<circle cx="262" cy="${y}" r="3.5" fill="#fff" stroke="${LINE}" stroke-width="1.5"/>`).join('')}`);
  }
  if (c.outfit === 'blouse') {
    out.push(`<path d="M210 392 C226 430 286 430 302 392 C290 402 222 402 210 392 Z" fill="${dark(c.skin, 0.12)}" stroke="${LINE}" stroke-width="2.5"/>`);
    out.push(`<path d="M204 390 C214 420 236 436 256 440 C276 436 298 420 308 390" fill="none" stroke="${light(c.cloth, 0.5)}" stroke-width="7" stroke-linecap="round"/><path d="M204 390 C214 420 236 436 256 440 C276 436 298 420 308 390" fill="none" stroke="${LINE}" stroke-width="2"/>`);
    out.push(`<circle cx="256" cy="454" r="6" fill="#fde68a" stroke="${LINE}" stroke-width="2"/>`);
  }
  if (c.outfit === 'hoodie') {
    out.push(`<path d="M178 400 C170 352 226 338 256 338 C286 338 342 352 334 400 C310 384 286 380 256 380 C226 380 202 384 178 400 Z" fill="${clothS}" stroke="${LINE}" stroke-width="3"/>`);
    out.push(`<path d="M238 398 C236 424 234 446 232 470 M274 398 C276 424 278 446 280 470" stroke="${light(c.cloth, 0.75)}" stroke-width="4" stroke-linecap="round"/><rect x="226" y="466" width="12" height="16" rx="3" fill="#e5e7eb" stroke="${LINE}" stroke-width="1.5"/><rect x="274" y="466" width="12" height="16" rx="3" fill="#e5e7eb" stroke="${LINE}" stroke-width="1.5"/>`);
  }
  if (c.outfit === 'jacket') {
    out.push(`<path d="M204 388 C216 372 238 368 250 372 L252 420 Z M308 388 C296 372 274 368 262 372 L260 420 Z" fill="${clothS}" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>`);
    out.push(`<path d="M256 404 L256 512" stroke="#e2e8f0" stroke-width="4"/><path d="M256 404 L256 512" stroke="${LINE}" stroke-width="1.2" stroke-dasharray="3 3"/>`);
    out.push(`<path d="M120 440 C150 420 180 414 200 412" stroke="#fff" stroke-width="3" opacity=".18" fill="none"/>`);
  }
  if (c.acc.includes('lanyard')) out.push(`<path d="M222 396 C228 430 240 456 250 470 M290 396 C284 430 272 456 262 470" stroke="#dc2626" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="232" y="466" width="48" height="40" rx="5" fill="#f8fafc" stroke="${LINE}" stroke-width="2.5"/><rect x="238" y="472" width="14" height="16" rx="2" fill="${light(c.theme, 0.3)}"/><rect x="256" y="474" width="18" height="3" fill="#94a3b8"/><rect x="256" y="481" width="14" height="3" fill="#cbd5e1"/><rect x="238" y="494" width="36" height="5" rx="1" fill="${c.theme}"/>`);
  if (c.acc.includes('badge')) out.push(`<g transform="rotate(-6 330 470)"><rect x="312" y="448" width="42" height="34" rx="5" fill="#f8fafc" stroke="${LINE}" stroke-width="2.5"/><rect x="317" y="453" width="12" height="14" rx="2" fill="${c.theme}"/><rect x="333" y="455" width="16" height="3" fill="#94a3b8"/><rect x="333" y="462" width="12" height="3" fill="#cbd5e1"/><rect x="317" y="472" width="32" height="5" rx="1" fill="${c.cloth}"/></g>`);

  /* head: ears, face, shading */
  const jw = c.f ? 0 : 7;                    // men: slightly broader jaw
  const face = `M170 212 C168 160 204 122 256 122 C308 122 344 160 342 212 C342 254 ${334 + jw / 2} ${284 + jw} ${306 + jw} ${312 + jw / 2} C${290 + jw / 2} 328 272 ${338 + jw / 3} 256 ${338 + jw / 3} C240 ${338 + jw / 3} ${222 - jw / 2} 328 ${206 - jw} ${312 + jw / 2} C${178 - jw / 2} ${284 + jw} 170 254 170 212 Z`;
  defs.push(`<clipPath id="faceClip"><path d="${face}"/></clipPath>`);
  for (const s of [-1, 1]) {
    const ex = 256 + s * 86;
    out.push(`<path d="M${ex} 222 C${ex + s * 22} 214 ${ex + s * 26} 254 ${ex + s * 4} 268 C${ex - s * 2} 262 ${ex - s * 4} 232 ${ex} 222 Z" fill="${c.skin}" stroke="${LINE}" stroke-width="3"/><path d="M${ex + s * 4} 232 C${ex + s * 14} 234 ${ex + s * 14} 252 ${ex + s * 5} 258" stroke="${skinD}" stroke-width="3" fill="none" opacity=".6"/>`);
  }
  out.push(`<path d="${face}" fill="${rgrad('skin', [[0, light(c.skin, 0.12)], [0.6, c.skin], [1, skinS]], 0.4, 0.38, 0.65)}"/>`);
  out.push(`<g clip-path="url(#faceClip)">
    <path d="M300 150 C350 190 350 280 300 340 L360 360 L360 120 Z" fill="${skinS}" opacity=".45" filter="url(#blur8)"/>
    <ellipse cx="256" cy="348" rx="70" ry="22" fill="${skinD}" opacity=".35" filter="url(#blur8)"/>
    <ellipse cx="${206}" cy="${286}" rx="20" ry="10" fill="#ff6b81" opacity="${c.f ? 0.32 : 0.16}" filter="url(#blur3)"/>
    <ellipse cx="${306}" cy="${286}" rx="20" ry="10" fill="#ff6b81" opacity="${c.f ? 0.32 : 0.16}" filter="url(#blur3)"/>
  </g>`);
  out.push(`<path d="${face}" fill="none" stroke="${LINE}" stroke-width="3.2"/>`);
  out.push(`<path d="M334 200 C340 240 332 280 310 306" stroke="#fff" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/>`);   // rim light

  /* eyes and brows */
  const ey = 252;
  defs.push(`<linearGradient id="iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${dark(c.eye, 0.6)}"/><stop offset=".45" stop-color="${c.eye}"/><stop offset="1" stop-color="${light(c.eye, 0.55)}"/></linearGradient>`);
  for (const s of [-1, 1]) {
    const ex = 256 + s * 45, K = 1.22, X = d => ex + s * d * K;       // d > 0 points outward; K scales the eye
    const Y = d => ey + d * K;
    const white = `M${X(-25)} ${Y(2)} C${X(-18)} ${Y(-17)} ${X(16)} ${Y(-22)} ${X(27)} ${Y(-6)} C${X(22)} ${Y(13)} ${X(-14)} ${Y(19)} ${X(-25)} ${Y(2)} Z`;
    const cid = `eye${s}`;
    defs.push(`<clipPath id="${cid}"><path d="${white}"/></clipPath>`);
    out.push(`<path d="${white}" fill="#fbf7f4"/>`);
    out.push(`<g clip-path="url(#${cid})">
      <ellipse cx="${X(1)}" cy="${Y(1)}" rx="${15.5 * K}" ry="${20 * K}" fill="url(#iris)" stroke="${dark(c.eye, 0.7)}" stroke-width="1.8"/>
      <ellipse cx="${X(1)}" cy="${Y(1)}" rx="${10.5 * K}" ry="${14 * K}" fill="none" stroke="${dark(c.eye, 0.4)}" stroke-width="1.2" opacity=".6"/>
      <ellipse cx="${X(1)}" cy="${Y(2)}" rx="${6.5 * K}" ry="${9.5 * K}" fill="${dark(c.eye, 0.85)}"/>
      <ellipse cx="${X(1)}" cy="${Y(10)}" rx="${10 * K}" ry="${5 * K}" fill="${light(c.eye, 0.75)}" opacity=".5"/>
      <path d="M${X(-30)} ${Y(-32)} L${X(32)} ${Y(-32)} L${X(32)} ${Y(-8)} C${X(10)} ${Y(-16)} ${X(-10)} ${Y(-14)} ${X(-30)} ${Y(-3)} Z" fill="#000" opacity=".24"/>
      <ellipse cx="${X(-5)}" cy="${Y(-7)}" rx="${6 * K}" ry="${5 * K}" fill="#fff"/><circle cx="${X(7)}" cy="${Y(9)}" r="${2.6 * K}" fill="#fff" opacity=".9"/>
    </g>`);
    // upper lash line (heavier with a flick for the women), lower lid
    out.push(`<path d="M${X(-26)} ${Y(2)} C${X(-18)} ${Y(-19)} ${X(16)} ${Y(-25)} ${X(28)} ${Y(-7)}${c.f ? ` L${X(36)} ${Y(-13)}` : ''}" stroke="#231a22" stroke-width="${c.f ? 6.5 : 5.5}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
    if (c.f) out.push(`<path d="M${X(24)} ${Y(-12)} L${X(34)} ${Y(-20)} M${X(15)} ${Y(-18)} L${X(21)} ${Y(-27)}" stroke="#231a22" stroke-width="2.6" stroke-linecap="round"/>`);
    out.push(`<path d="M${X(-18)} ${Y(14)} C${X(-4)} ${Y(19)} ${X(12)} ${Y(15)} ${X(22)} ${Y(5)}" stroke="${dark(c.skin, 0.5)}" stroke-width="1.8" fill="none" opacity=".75" stroke-linecap="round"/>`);
    // brow
    out.push(`<path d="M${X(-20)} ${Y(-36)} C${X(-6)} ${Y(c.f ? -43 : -41)} ${X(12)} ${Y(-43)} ${X(25)} ${Y(-36)}" stroke="${dark(c.hair, 0.25)}" stroke-width="${c.f ? 4 : 6.5}" fill="none" stroke-linecap="round"/>`);
  }
  // nose and mouth
  out.push(`<path d="M259 278 C263 288 262 294 255 296" stroke="${skinD}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".8"/><circle cx="252" cy="283" r="2.2" fill="#fff" opacity=".5"/>`);
  if (c.f) out.push(`<path d="M240 312 C248 318 264 318 272 312 C266 322 246 322 240 312 Z" fill="#d9707a" opacity=".85"/>`);
  out.push(`<path d="M238 311 C248 319 264 319 274 311" stroke="${dark(c.skin, 0.6)}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M250 326 C254 328 260 328 263 326" stroke="${skinD}" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/>`);

  /* front hair */
  const skull = 'M166 238 C160 160 200 106 256 104 C312 106 352 160 346 238';
  /* tips run right → left, alternating lock tips (low) and valleys (high). Each edge is a cubic curve bent the
   * same way, so every lock is a curved, pointed strand that sweeps in the style's direction. */
  const fringeFrom = (tips, sweep) => {
    let d = skull, [px, py] = [346, 238];
    for (const [x, y] of tips) {
      const dx = x - px, dy = y - py, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      const bend = len * 0.28 * sweep;
      d += ` C${(px + dx * 0.3 + nx * bend).toFixed(1)} ${(py + dy * 0.3 + ny * bend).toFixed(1)} ${(px + dx * 0.75 + nx * bend * 0.6).toFixed(1)} ${(py + dy * 0.75 + ny * bend * 0.6).toFixed(1)} ${x} ${y}`;
      px = x; py = y;
    }
    return d + ' L166 238 Z';
  };
  const FRINGES = {
    // [tips], sweep (+1 bends locks one way, -1 the other)
    bun: [[[340, 280], [326, 186], [312, 232], [290, 170], [270, 214], [246, 160], [226, 206], [204, 166], [190, 214], [178, 180], [168, 296]], 1],
    ponytail: [[[338, 282], [326, 196], [314, 236], [296, 174], [282, 222], [262, 166], [256, 212], [250, 166], [230, 222], [216, 174], [198, 236], [186, 196], [170, 282]], 0.8],
    short: [[[342, 224], [332, 178], [318, 196], [300, 156], [284, 186], [262, 148], [244, 182], [222, 152], [206, 188], [188, 164], [176, 206], [170, 226]], 1],
    buzz: [[[340, 210], [330, 176], [298, 160], [256, 154], [214, 160], [182, 176], [172, 210]], 0.2],
    curly: [[[342, 230], [336, 190], [256, 160], [176, 190], [170, 230]], 0.2],
    swoop: [[[344, 240], [334, 196], [322, 244], [304, 180], [290, 232], [270, 168], [252, 220], [232, 160], [214, 206], [196, 158], [184, 200], [174, 172], [170, 214]], -1],
    swoopLong: [[[344, 286], [334, 196], [322, 244], [304, 180], [290, 232], [270, 168], [252, 220], [232, 160], [214, 206], [196, 158], [184, 200], [174, 172], [168, 284]], -1]
  };
  let [tips, sweep] = FRINGES[c.hairStyle];
  if (c.neat) tips = tips.map(([x, y]) => [x, y - 8]);
  const fringe = fringeFrom(tips, sweep);
  // the fringe casts a soft shadow on the forehead
  out.push(`<g clip-path="url(#faceClip)"><path d="${fringe}" transform="translate(0 12)" fill="${skinD}" opacity=".5" filter="url(#blur3)"/></g>`);
  if (c.hairStyle === 'curly') {
    const curls = [];
    for (let i = 0; i < 9; i++) { const a = Math.PI * (1.05 + i * 0.1); curls.push([256 + Math.cos(a) * 92, 200 + Math.sin(a) * 92, 26]); }
    for (let i = 0; i < 6; i++) curls.push([196 + i * 24, 172 + (i % 2) * 10, 22]);
    out.push(`<path d="${fringe}" fill="${hairFill}" stroke="${LINE}" stroke-width="3"/>`);
    out.push(curls.map(([x, y, r]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${hairFill}" stroke="${LINE}" stroke-width="2.5"/><path d="M${(x - r * 0.5).toFixed(1)} ${(y - r * 0.2).toFixed(1)} a${r * 0.5} ${r * 0.5} 0 0 1 ${r * 0.8} ${-r * 0.2}" stroke="${hairL}" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>`).join(''));
  } else {
    out.push(`<path d="${fringe}" fill="${hairFill}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>`);
    if (c.hairStyle === 'buzz') out.push(`<path d="${fringe}" fill="url(#stipple)" opacity=".6"/>`);
    defs.push(`<clipPath id="hairClip"><path d="${fringe}"/></clipPath>`);
    // strand lines and the glossy highlight ring
    const strands = tips.filter((_, i) => i % 2 === 0).map(([x, y]) => `<path d="M${(256 + (x - 256) * 0.35).toFixed(0)} 112 Q${((x + 256) / 2).toFixed(0)} ${(y - 50).toFixed(0)} ${x} ${y - 4}" stroke="${hairS}" stroke-width="2.4" fill="none" opacity=".55"/>`).join('');
    out.push(`<g clip-path="url(#hairClip)">${c.hairStyle === 'buzz' ? '' : strands}
      <path d="M178 160 C210 126 302 126 334 160" stroke="#fff" stroke-width="${c.hairStyle === 'buzz' ? 6 : 11}" opacity=".28" fill="none" stroke-linecap="round" filter="url(#blur3)"/>
      <path d="M196 150 C226 130 286 130 316 150" stroke="#fff" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/></g>`);
  }
  if (c.hairStyle === 'buzz') defs.push(`<pattern id="stipple" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="${hairL}"/><circle cx="6" cy="6" r="1" fill="${hairS}"/></pattern>`);
  if (c.hairStyle === 'bun') out.push(`<path d="M172 214 C164 252 170 290 186 312 C186 280 184 250 188 222 Z M338 214 C346 252 340 292 326 314 C326 282 328 252 324 222 Z" fill="${hairFill}" stroke="${LINE}" stroke-width="2.5"/>`);

  /* accessories over the head */
  if (c.acc.includes('glasses')) {
    for (const s of [-1, 1]) {
      const ex = 256 + s * 44;
      out.push(`<rect x="${ex - 37}" y="${ey - 32}" width="74" height="58" rx="19" fill="#e0f2fe" fill-opacity=".1" stroke="${dark(c.cloth, 0.55)}" stroke-width="4"/><path d="M${ex - 20} ${ey + 14} L${ex + 4} ${ey - 22}" stroke="#fff" stroke-width="5" opacity=".28" stroke-linecap="round"/>`);
    }
    out.push(`<path d="M248 ${ey - 8} C252 ${ey - 13} 260 ${ey - 13} 264 ${ey - 8}" stroke="${dark(c.cloth, 0.55)}" stroke-width="4" fill="none"/><path d="M182 ${ey - 14} L168 ${ey - 18} M330 ${ey - 14} L344 ${ey - 18}" stroke="${dark(c.cloth, 0.55)}" stroke-width="4"/>`);
  }
  if (c.acc.includes('headset')) {
    out.push(`<path d="M160 236 C150 140 200 92 256 90 C312 92 362 140 352 236" stroke="#262a35" stroke-width="13" fill="none" stroke-linecap="round"/><path d="M168 200 C170 136 210 100 256 98" stroke="#6b7280" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>`);
    for (const s of [-1, 1]) {
      const x = 256 + s * 96;
      out.push(`<rect x="${x - 18}" y="206" width="36" height="62" rx="16" fill="${grad('cup' + s, [[0, '#4b5260'], [1, '#1b1f29']])}" stroke="${LINE}" stroke-width="3"/><rect x="${x - 10}" y="216" width="20" height="42" rx="9" fill="none" stroke="${c.theme}" stroke-width="3" opacity=".9"/>`);
    }
    out.push(`<path d="M166 262 C176 300 204 318 228 318" stroke="#262a35" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="232" cy="318" r="8" fill="${c.theme}" stroke="${LINE}" stroke-width="2.5"/><circle cx="232" cy="318" r="14" fill="${light(c.theme, 0.4)}" opacity=".35" filter="url(#blur3)"/>`);
  }
  if (c.acc.includes('earpiece')) out.push(`<circle cx="345" cy="246" r="6" fill="#111827" stroke="${LINE}" stroke-width="2"/><path d="M346 252 ${Array.from({ length: 9 }, (_, i) => `Q${350 + (i % 2 ? 6 : -2)} ${258 + i * 9} ${347} ${262 + i * 9}`).join(' ')}" stroke="#d1d5db" stroke-width="2.5" fill="none" opacity=".85"/>`);

  /* final grade: soft vignette and a touch of light from the top */
  out.push(`<rect width="512" height="512" fill="${rgrad('vig', [[0.6, '#000', 0], [1, '#000', 0.45]], 0.5, 0.45, 0.72)}"/>`);
  out.push(`<rect width="512" height="200" fill="${grad('top', [[0, '#fff', 0.1], [1, '#fff', 0]])}"/>`);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="66 48 380 380" width="512" height="512" role="img" aria-label="${id} portrait"><defs>${defs.join('')}</defs>${out.join('\n')}</svg>\n`;
}

mkdirSync(OUT, { recursive: true });
for (const [id, c] of Object.entries(CAST)) { writeFileSync(join(OUT, `${id}.svg`), portrait(id, c)); console.log('wrote', `${id}.svg`); }
