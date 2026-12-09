import type { Settings } from '../types';

/** Detects whether the player is on a phone-sized touch device. */
export function detectMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const ua = /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent);
  return (coarse && small) || (ua && small);
}
export function detectTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return (window.matchMedia?.('(pointer: coarse)').matches ?? false) || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/** Which phone template to show: mobile template on phones, iPad template on larger screens (overridable). */
export function phoneVariant(settings: Settings): 'mobile' | 'ipad' {
  if (settings.displayMode === 'mobile') return 'mobile';
  if (settings.displayMode === 'ipad') return 'ipad';
  return detectMobile() ? 'mobile' : 'ipad';
}
export function useTouchControls(settings: Settings): boolean {
  if (settings.controls === 'touch') return true;
  if (settings.controls === 'keyboard') return false;
  return detectTouch();
}
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
}
