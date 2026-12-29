import { Component, Suspense, lazy, useCallback, useRef, useState } from 'react';
import { Bot } from 'lucide-react';

const ChatPanel = lazy(() => import('./ChatPanel.jsx'));

class PanelBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() { return this.state.failed ? null : this.props.children; }
}

export default function ChatWidget({ quiet = false }) {
  const [open, setOpen] = useState(false);
  const button = useRef(null);
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
  }, []);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="group fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex items-center gap-2.5 rounded-full sm:right-5 sm:bottom-5"
      >
        <span className={`${quiet ? 'sr-only sm:not-sr-only' : ''}`}>
          <span className="block max-w-44 rounded-2xl rounded-br-md border border-line bg-raised px-3.5 py-2 text-left text-[0.8125rem] leading-snug font-medium text-fg shadow-[0_10px_24px_-12px_rgb(15_23_42/0.4)] sm:max-w-52 sm:text-sm">I can help you choose the best NAS</span>
        </span>
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-white shadow-[0_10px_24px_-8px_rgb(58_103_255/0.7)] transition-transform group-hover:scale-105 sm:size-14">
          <Bot className="size-6.5 sm:size-7.5" aria-hidden />
        </span>
      </button>
      {open && <PanelBoundary><Suspense fallback={null}><ChatPanel onClose={close} /></Suspense></PanelBoundary>}
    </>
  );
}
