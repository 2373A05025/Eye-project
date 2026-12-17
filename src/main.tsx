import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/common/ErrorBoundary.tsx';
import './index.css';

// Lightweight global delegated button click pulse (works for all dynamic & static buttons)
if (typeof document !== 'undefined') {
  const triggerButtonPulse = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return;
    const btn = target.closest('button, [role="button"]') as HTMLElement | null;
    if (!btn) return;
    if ((btn as HTMLButtonElement).disabled || btn.getAttribute('aria-disabled') === 'true') return;

    const pulseClass = btn.classList.contains('eyeguard-signin-btn')
      ? 'is-signin-pulsing'
      : 'is-btn-pulsing';

    btn.classList.remove('is-btn-pulsing', 'is-signin-pulsing');
    // Force reflow so rapid consecutive clicks replay the keyframe cleanly
    void btn.offsetWidth;
    btn.classList.add(pulseClass);

    const clearPulse = () => btn.classList.remove(pulseClass);
    btn.addEventListener('animationend', clearPulse, { once: true });
    window.setTimeout(clearPulse, 700);
  };

  document.addEventListener('pointerdown', (e) => triggerButtonPulse(e.target), { passive: true });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        triggerButtonPulse(e.target);
      }
    },
    { passive: true }
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
