import crypto from 'node:crypto';
import { Router } from 'express';
import { instructions } from './chat-knowledge.js';
import { TOOLS, loadEngine, runTool } from './chat-tools.js';
import { rateLimit } from './rate-limit.js';

const ENDPOINT = 'https://api.openai.com/v1/responses';
const MAX_ROUNDS = 4;
const MAX_CALLS = 4;
const HISTORY = 12;
const LIMITS = { user: 800, assistant: 3000 };
const DAY = 24 * 60 * 60 * 1000;

const key = () => process.env.OPENAI_API_KEY?.trim();
const model = () => process.env.OPENAI_MODEL?.trim() || 'gpt-6-luna';
const dailyMax = () => {
  const n = Number(process.env.CHAT_DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : 1000;
};

const OFFLINE = 'Our chat assistant is not available right now. Please message us on WhatsApp and our team will help you.';
const salt = process.env.AUTH_SECRET || crypto.randomBytes(32).toString('hex');
const visitorId = (ip) => crypto.createHmac('sha256', salt).update(`chat:${ip}`).digest('hex').slice(0, 32);

export function readMessages(body) {
  const list = body?.messages;
  if (!Array.isArray(list) || !list.length || list.length > 60) return null;
  const recent = list.slice(-HISTORY);
  const out = [];
  for (const m of recent) {
    if (!m || !Object.hasOwn(LIMITS, m.role) || typeof m.content !== 'string') return null;
    const content = m.content.trim();
    if (!content || content.length > LIMITS[m.role]) return null;
    out.push({ role: m.role, content });
  }
  while (out.length && out[0].role !== 'user') out.shift();
  return out.length && out[out.length - 1].role === 'user' ? out : null;
}

async function ask(input, system, visitor, allowTools) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { authorization: `Bearer ${key()}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model: model(),
      instructions: system,
      input,
      tools: TOOLS,
      tool_choice: allowTools ? 'auto' : 'none',
      reasoning: { effort: 'low' },
      max_output_tokens: 4000,
      store: false,
      safety_identifier: visitor,
    }),
    signal: AbortSignal.timeout(40000),
  });
  if (!res.ok) {
    const detail = await res.json().catch(() => null);
    throw new Error(`OpenAI ${res.status} ${detail?.error?.code ?? detail?.error?.type ?? ''}`.trim());
  }
  return res.json();
}

const textOf = (output) => output
  .filter((item) => item.type === 'message')
  .flatMap((item) => item.content ?? [])
  .map((part) => (part.type === 'output_text' ? part.text : part.type === 'refusal' ? part.refusal : ''))
  .join('')
  .trim();

export function byMention(cards, text) {
  const name = (c) => c.title.split(' ').slice(1).join(' ');
  const place = (c) => {
    const at = [name(c), name(c).replace(/-\d+G$/, '')].map((n) => text.indexOf(n)).filter((i) => i >= 0);
    return at.length ? Math.min(...at) : Infinity;
  };
  return cards.map((c) => [place(c), c]).sort(([a], [b]) => (a === b ? 0 : a - b)).map(([, c]) => c);
}

export async function answer(messages, visitor) {
  const system = await instructions();
  const input = [...messages];
  let cards = [];
  for (let round = 1; round <= MAX_ROUNDS; round++) {
    const reply = await ask(input, system, visitor, round < MAX_ROUNDS);
    const output = Array.isArray(reply.output) ? reply.output : [];
    const calls = reply.status === 'completed' ? output.filter((item) => item.type === 'function_call') : [];
    if (!calls.length) {
      const text = textOf(output);
      if (!text) throw new Error(`empty reply (${reply.status} ${reply.incomplete_details?.reason ?? ''})`);
      return { reply: text.slice(0, LIMITS.assistant), cards: byMention(cards, text) };
    }
    input.push(...output);
    const results = await Promise.all(calls.map((call, i) => (i < MAX_CALLS
      ? runTool(call.name, call.arguments)
      : { result: { error: 'Too many lookups at once.' }, cards: [] })));
    results.forEach(({ result }, i) => input.push({ type: 'function_call_output', call_id: calls[i].call_id, output: JSON.stringify(result) }));
    const found = results.flatMap((r) => r.cards);
    if (found.length) cards = [...new Map(found.map((c) => [c.href, c])).values()].slice(0, 3);
  }
  throw new Error('no answer after the last round');
}

const router = Router();
const burstLimit = rateLimit({ windowMs: 5 * 60 * 1000, max: 15, message: 'You are sending messages quickly. Please wait a few minutes, or message us on WhatsApp.' });
const visitorLimit = rateLimit({ windowMs: DAY, max: 80, message: 'You have reached today\'s chat limit. Please message us on WhatsApp and our team will help you.' });
let siteCount = { day: '', used: 0 };

function withinDailyBudget() {
  const day = new Date().toISOString().slice(0, 10);
  if (siteCount.day !== day) siteCount = { day, used: 0 };
  siteCount.used += 1;
  return siteCount.used <= dailyMax();
}

router.get('/chat', async (_req, res) => {
  const ready = Boolean(key()) && await loadEngine().then(() => true, () => false);
  res.set('Cache-Control', 'no-store').json({ enabled: ready });
});

router.post('/chat', burstLimit, visitorLimit, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const messages = readMessages(req.body);
  if (!messages) return res.status(400).json({ error: `Please send a message of up to ${LIMITS.user} characters.` });
  if (!key()) return res.status(503).json({ error: OFFLINE });
  if (!withinDailyBudget()) return res.status(503).json({ error: OFFLINE });
  try {
    res.json(await answer(messages, visitorId(req.ip)));
  } catch (e) {
    console.error('[chat]', e.message);
    res.status(502).json({ error: OFFLINE });
  }
});

export default router;
