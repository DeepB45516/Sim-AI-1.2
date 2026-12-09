/* Character voices with the browser's built-in speech synthesis (free, offline where the OS has voices).
 * Each character has a gender, a preferred voice slot, pitch and rate, so two male characters still sound different
 * even when the system has only one male voice. */
import type { NpcId } from '../missions/types';

export type Gender = 'female' | 'male';
export interface VoiceProfile { gender: Gender; slot: number; pitch: number; rate: number }

export const VOICES: Record<NpcId | 'narrator', VoiceProfile> = {
  alex: { gender: 'female', slot: 0, pitch: 1.0, rate: 1.0 },     // Security Manager: calm, steady
  sarah: { gender: 'female', slot: 1, pitch: 1.15, rate: 1.07 },  // Project Coordinator: brighter, quicker
  david: { gender: 'male', slot: 0, pitch: 0.9, rate: 1.0 },      // System Engineer
  ryan: { gender: 'male', slot: 1, pitch: 1.05, rate: 1.08 },     // Finance Analyst: younger, faster
  marcus: { gender: 'male', slot: 2, pitch: 0.98, rate: 0.97 },   // Grid Resilience Analyst
  james: { gender: 'male', slot: 3, pitch: 0.78, rate: 0.93 },    // Government Liaison: deep, measured
  narrator: { gender: 'female', slot: 2, pitch: 0.95, rate: 1.0 }
};
export const playerVoice = (g: Gender): VoiceProfile => ({ gender: g, slot: 4, pitch: 1, rate: 1.02 });

/* Name hints for common system voices (Windows, macOS, Android, Chrome, Edge). */
const FEMALE = /female|woman|zira|aria|jenny|sonia|libby|hazel|susan|samantha|karen|moira|tessa|victoria|fiona|serena|allison|ava|kate|catherine|natasha|clara|emma|michelle|heera|neerja|google uk english female|google us english/i;
const MALE = /\bmale\b|\bman\b|david|mark|guy|ryan|george|daniel|alex\b|fred|oliver|thomas|james|arthur|aaron|tom\b|rishi|ravi|prabhat|christopher|eric|roger|brian|william|google uk english male/i;

export function pickVoice(p: VoiceProfile, all: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const en = all.filter(v => /^en/i.test(v.lang));
  const pool = en.length ? en : all;
  if (!pool.length) return null;
  const want = pool.filter(v => (p.gender === 'female' ? FEMALE.test(v.name) && !/\bmale\b/i.test(v.name) : MALE.test(v.name) && !/female/i.test(v.name)));
  const list = want.length ? want : pool;
  // local voices first: they start instantly and work offline
  list.sort((a, b) => Number(b.localService) - Number(a.localService));
  return list[p.slot % list.length];
}

/** Without a matching voice, push the pitch further so gender still reads. */
export function tune(p: VoiceProfile, v: SpeechSynthesisVoice | null) {
  const matched = !!v && (p.gender === 'female' ? FEMALE.test(v.name) : MALE.test(v.name));
  const pitch = matched ? p.pitch : p.gender === 'female' ? Math.min(2, p.pitch * 1.35) : Math.max(0.1, p.pitch * 0.7);
  return { pitch, rate: p.rate };
}

const supported = () => typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
let voices: SpeechSynthesisVoice[] = [];
if (supported()) {
  const load = () => { voices = window.speechSynthesis.getVoices(); };
  load(); window.speechSynthesis.addEventListener?.('voiceschanged', load);
}

/** Speaks one line, interrupting anything still playing. Text is spoken, never treated as markup. */
export function speak(text: string, p: VoiceProfile, volume = 1) {
  if (!supported() || !text.trim()) return;
  try {
    const s = window.speechSynthesis; s.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[*_#>`]/g, ''));
    const v = pickVoice(p, voices.length ? voices : s.getVoices());
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
    const t = tune(p, v); u.pitch = t.pitch; u.rate = t.rate; u.volume = Math.max(0, Math.min(1, volume));
    s.speak(u);
  } catch { /* speech is optional */ }
}
export function stopSpeaking() { if (supported()) try { window.speechSynthesis.cancel(); } catch { /* ignore */ } }
