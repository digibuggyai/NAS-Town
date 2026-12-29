import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { reducedMotion } from '../lib/motion.js';
import { playRobotSound } from '../lib/robotSound.js';

const ChatPanel = lazy(() => import('./ChatPanel.jsx'));

class PanelBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() { return this.state.failed ? null : this.props.children; }
}

const LINE = 'I can help you choose the best NAS';
const GREETED = 'nastown.greeted';
const MAX_GREETINGS = 3;
const FIRST_AFTER = 4000;
const NEXT_AFTER = 40000;
const STAY = 5000;
const LETTER = 45;

const greetings = () => {
  try { return Number(sessionStorage.getItem(GREETED)) || 0; } catch { return 0; }
};
const setGreetings = (n) => {
  try { sessionStorage.setItem(GREETED, String(n)); } catch { void 0; }
};

function useGreeting(enabled) {
  const [letters, setLetters] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    let timer;
    const later = (run, ms) => { timer = setTimeout(run, ms); };
    const hide = () => {
      setLetters(0);
      if (greetings() < MAX_GREETINGS) later(greet, NEXT_AFTER);
    };
    const type = (n) => {
      setLetters(n);
      if (n < LINE.length) later(() => type(n + 1), LETTER);
      else later(hide, STAY);
    };
    const greet = () => {
      if (document.hidden) return later(greet, FIRST_AFTER);
      setGreetings(greetings() + 1);
      playRobotSound();
      return type(reducedMotion() ? LINE.length : 1);
    };
    if (greetings() < MAX_GREETINGS) later(greet, greetings() ? NEXT_AFTER : FIRST_AFTER);
    return () => { clearTimeout(timer); setLetters(0); };
  }, [enabled]);
  return letters;
}

function Robot({ awake }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`size-6.5 sm:size-7.5 ${awake ? 'robot-awake' : ''}`}>
      <path className="robot-antenna" d="M12 8V4H8" />
      <rect width="16" height="12" x="4" y="8" rx="2" />
      <path d="M2 14h2M20 14h2" />
      <path className="robot-eyes" d="M9 13v2M15 13v2" />
    </svg>
  );
}

export default function ChatWidget({ quiet = false }) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const letters = useGreeting(!open && !quiet);
  const awake = letters > 0;
  const show = () => {
    setGreetings(MAX_GREETINGS);
    setOpen(true);
  };
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  }, []);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={LINE}
        className="group fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 rounded-full sm:right-5 sm:bottom-5"
      >
        {awake && (
          <span aria-hidden className="robot-bubble absolute right-0 bottom-[calc(100%+0.625rem)] w-max max-w-[calc(100vw-2rem)] rounded-2xl rounded-br-md border border-line bg-raised px-3.5 py-2 text-left text-sm leading-snug font-medium text-fg shadow-[0_10px_24px_-12px_rgb(15_23_42/0.4)] sm:right-[calc(100%+0.625rem)] sm:bottom-2">
            <span className="invisible">{LINE}_</span>
            <span className="absolute inset-0 px-3.5 py-2">{LINE.slice(0, letters)}<span className="robot-cursor text-accent">_</span></span>
          </span>
        )}
        <span className="relative grid size-12 place-items-center rounded-full bg-accent text-white shadow-[0_10px_24px_-8px_rgb(58_103_255/0.7)] transition-transform group-hover:scale-105 sm:size-14">
          {awake && <span aria-hidden className="robot-ring absolute inset-0 rounded-full border-2 border-accent" />}
          <Robot awake={awake} />
        </span>
      </button>
      {open && <PanelBoundary><Suspense fallback={null}><ChatPanel onClose={close} /></Suspense></PanelBoundary>}
    </>
  );
}
