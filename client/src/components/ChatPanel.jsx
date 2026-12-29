import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, MessageCircle, RotateCcw, SendHorizontal, Sparkles, X } from 'lucide-react';
import { api, formatInr } from '../lib/api.js';
import { chatBlocks, inlineParts } from '../lib/chatText.js';
import { waLink } from '../data/site.js';

const STORE = 'nastown.chat';
const MAX_INPUT = 800;
const MAX_KEPT = 40;
const STARTERS = [
  'Best NAS for photo and video editing',
  'NAS for an office of 10 people',
  'How much storage do I need?',
  'What can I do on this website?',
];

function savedChat() {
  try {
    const list = JSON.parse(sessionStorage.getItem(STORE));
    return Array.isArray(list) ? list.filter((m) => typeof m?.content === 'string' && ['user', 'assistant'].includes(m.role)) : [];
  } catch {
    return [];
  }
}

function forServer(messages) {
  return messages.slice(-12).map(({ role, content, cards }) => {
    if (role === 'user' || !cards?.length) return { role, content };
    const shown = cards.map((c) => `${c.title} (${c.detail}) ${c.price ? formatInr(c.price) : ''} ${c.priceNote}`).join('; ');
    return { role, content: `${content}\n\nOptions shown: ${shown}`.slice(0, 3000) };
  });
}

function handoff(messages) {
  const asked = messages.filter((m) => m.role === 'user').slice(-3).map((m) => m.content).join(' / ').slice(0, 400);
  return waLink(asked ? `Hi NASTOWN, I was using the chat on your website. I asked: ${asked}` : "Hi NASTOWN, I'd like help choosing a NAS.");
}

function Inline({ text, onLink }) {
  return inlineParts(text).map((p, i) => {
    if (p.type === 'bold') return <strong key={i} className="font-semibold text-fg">{p.text}</strong>;
    if (p.type === 'link' && p.internal) return <Link key={i} to={p.href} onClick={onLink} className="font-medium text-accent-strong underline underline-offset-2">{p.text}</Link>;
    if (p.type === 'link') return <a key={i} href={p.href} target="_blank" rel="noopener" className="font-medium text-accent-strong underline underline-offset-2">{p.text}</a>;
    return <span key={i}>{p.text}</span>;
  });
}

function Reply({ message, onLink }) {
  return (
    <div className="max-w-[92%]">
      <div className="space-y-2 rounded-2xl rounded-tl-md bg-surface px-4 py-3 text-[0.9375rem] leading-relaxed text-body [overflow-wrap:anywhere]">
        {chatBlocks(message.content).map((b, i) => (b.type === 'list'
          ? <ul key={i} className="list-disc space-y-1 pl-5">{b.items.map((t, j) => <li key={j}><Inline text={t} onLink={onLink} /></li>)}</ul>
          : <p key={i}><Inline text={b.text} onLink={onLink} /></p>))}
      </div>
      {message.cards?.length > 0 && (
        <ul className="mt-2 space-y-2">
          {message.cards.map((c) => (
            <li key={c.href}>
              <Link to={c.href} onClick={onLink} className="block rounded-2xl border border-line bg-raised p-3.5 transition-colors hover:border-accent">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-fg">{c.title}</span>
                  <span className="shrink-0 font-semibold text-fg">{formatInr(c.price)}</span>
                </span>
                <span className="mt-1 block text-[0.8125rem] leading-snug text-muted">{c.detail}</span>
                <span className="mt-2 flex items-center justify-between gap-3 text-[0.8125rem]">
                  <span className="text-subtle">{c.priceNote}</span>
                  <span className="inline-flex shrink-0 items-center gap-1 font-medium text-accent-strong">{c.action} <ArrowRight className="size-3.5" aria-hidden /></span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ChatPanel({ onClose }) {
  const [messages, setMessages] = useState(savedChat);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const input = useRef(null);
  const log = useRef(null);
  const chat = useRef(0);

  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    try { sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-MAX_KEPT))); } catch { void 0; }
  }, [messages]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [messages, busy, error]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function send(text) {
    const content = text.trim().slice(0, MAX_INPUT);
    if (!content || busy) return;
    const mine = chat.current;
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setDraft('');
    setError(null);
    setBusy(true);
    try {
      const { reply, cards } = await api.chat(forServer(next));
      if (mine === chat.current) setMessages([...next, { role: 'assistant', content: reply, cards }]);
    } catch (e) {
      if (mine !== chat.current) return;
      setMessages(messages);
      setDraft(content);
      setError(e.message);
    } finally {
      if (mine === chat.current) setBusy(false);
    }
  }

  function restart() {
    chat.current += 1;
    setMessages([]);
    setDraft('');
    setError(null);
    setBusy(false);
    input.current?.focus();
  }

  const onLink = (e) => {
    if (window.innerWidth < 640 || e.currentTarget.pathname === '/tools/configurator') onClose();
  };

  return (
    <section
      role="dialog"
      aria-label="NASTOWN assistant"
      className="fixed inset-x-0 bottom-0 z-[55] flex h-[min(88dvh,44rem)] flex-col overflow-hidden rounded-t-3xl border border-line bg-raised shadow-[0_24px_60px_-20px_rgb(15_23_42/0.45)] sm:inset-x-auto sm:right-5 sm:bottom-5 sm:h-[min(80dvh,40rem)] sm:w-[25rem] sm:rounded-3xl"
    >
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-white"><Sparkles className="size-4.5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[0.9375rem] font-semibold text-fg">NASTOWN assistant</h2>
          <p className="text-xs text-muted">AI help with choosing a NAS</p>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={restart} aria-label="Start a new chat" title="Start a new chat" className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg"><RotateCcw className="size-4" aria-hidden /></button>
        )}
        <button type="button" onClick={onClose} aria-label="Close chat" className="grid size-10 place-items-center rounded-full text-muted hover:bg-surface hover:text-fg"><X className="size-5" aria-hidden /></button>
      </header>

      <div ref={log} role="log" aria-live="polite" aria-busy={busy} className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4">
        <Reply message={{ content: 'Hi! Tell me what you do and how much you need to store, and I will suggest a NAS that fits. You can also ask me anything about this website.' }} onLink={onLink} />
        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {STARTERS.map((s) => (
              <button key={s} type="button" disabled={busy} onClick={() => send(s)} className="min-h-10 rounded-full border border-line-strong px-3.5 py-2 text-left text-sm text-body transition-colors hover:border-accent hover:text-accent-strong">{s}</button>
            ))}
          </div>
        )}
        {messages.map((m, i) => (m.role === 'user'
          ? <p key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-tr-md bg-accent-strong px-4 py-2.5 text-[0.9375rem] leading-relaxed whitespace-pre-wrap text-white [overflow-wrap:anywhere]">{m.content}</p>
          : <Reply key={i} message={m} onLink={onLink} />))}
        {busy && (
          <p className="flex w-fit items-center gap-1.5 rounded-2xl rounded-tl-md bg-surface px-4 py-3.5">
            <span className="sr-only">Finding an answer</span>
            {[0, 1, 2].map((i) => <span key={i} aria-hidden className="size-2 animate-pulse rounded-full bg-subtle" style={{ animationDelay: `${i * 180}ms` }} />)}
          </p>
        )}
        {error && (
          <div role="alert" className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-body">
            <p>{error}</p>
            <a href={handoff(draft ? [...messages, { role: 'user', content: draft }] : messages)} target="_blank" rel="noopener" className="btn btn-primary btn-sm mt-3"><MessageCircle className="size-4" aria-hidden /> Open WhatsApp</a>
          </div>
        )}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(draft); }} className="border-t border-line px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex items-end gap-2">
          <textarea
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); } }}
            rows={1}
            maxLength={MAX_INPUT}
            aria-label="Your message"
            placeholder="Type your question"
            className="field max-h-32 min-h-11 flex-1 resize-none !py-2.5 !text-base [field-sizing:content]"
          />
          <button type="submit" disabled={busy || !draft.trim()} aria-label="Send message" className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-white transition-opacity disabled:opacity-40"><SendHorizontal className="size-5" aria-hidden /></button>
        </div>
        <p className="mt-2 text-xs leading-snug text-muted">
          AI can make mistakes. Please don’t share personal details.{' '}
          <Link to="/privacy" onClick={onLink} className="underline underline-offset-2">Privacy</Link>{' · '}
          <a href={handoff(messages)} target="_blank" rel="noopener" className="underline underline-offset-2">Talk to a person</a>
        </p>
      </form>
    </section>
  );
}
