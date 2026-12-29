import { Component, Suspense, lazy, useCallback, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';

const ChatPanel = lazy(() => import('./ChatPanel.jsx'));

class PanelBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() { return this.state.failed ? null : this.props.children; }
}

export default function ChatWidget() {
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
        aria-label="Ask the NASTOWN assistant"
        className="fixed right-4 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+3.75rem)] z-30 grid size-12 place-items-center rounded-full bg-accent text-white shadow-[0_10px_24px_-8px_rgb(58_103_255/0.7)] transition-transform hover:scale-105 sm:right-5 sm:bottom-[5.5rem] sm:size-14"
      >
        <Sparkles className="size-5.5 sm:size-6" aria-hidden />
      </button>
      {open && <PanelBoundary><Suspense fallback={null}><ChatPanel onClose={close} /></Suspense></PanelBoundary>}
    </>
  );
}
