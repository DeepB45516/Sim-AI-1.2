import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { world } from './components/GameCanvas';
import { prefersReducedMotion } from './services/device';
import { act, getState, setUi, updateSettings } from './store/gameStore';
import './styles.css';

// Respect the OS reduced-motion preference on first launch.
if (prefersReducedMotion() && !localStorage.getItem('cybodude.cybercrisis.settings')) updateSettings({ reducedMotion: true });
document.documentElement.classList.toggle('reduced-motion', getState().game.settings.reducedMotion);

// Development-only debug handle (stripped from production builds).
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__cy = { getState, act, setUi, world };

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
