import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

delete process.env.DATABASE_URL;
process.env.SITE_URL = 'https://www.nastown.com';
process.env.CHAT_DAILY_LIMIT = '12';
const store = await import('../src/db/store.js');
const { toPublicPricing } = await import('../src/pricing.js');
const { recommendNas, findNasUnits, runTool } = await import('../src/chat-tools.js');
const { default: chat, byMention, readMessages } = await import('../src/chat-routes.js');
const { trimSiteText } = await import('../src/chat-knowledge.js');
const { chatBlocks, inlineParts, safeHref } = await import('../../client/src/lib/chatText.js');
const { derive, INITIAL_ANSWERS } = await import('../../client/src/lib/nas/configure.js');

const realFetch = globalThis.fetch;
const SECRET = 'sk-test-secret';
let sent;
let replies;
let server;
let base;
let P;

const message = (text) => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }] });
const call = (name, args) => ({ status: 'completed', output: [{ type: 'reasoning', id: 'r1', encrypted_content: 'x' }, { type: 'function_call', call_id: 'c1', name, arguments: JSON.stringify(args) }] });
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const post = (body, ip = '10.0.0.1') => realFetch(`${base}/api/chat`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body) });
const ask = (content, ip) => post({ messages: [{ role: 'user', content }] }, ip);

before(async () => {
  await store.init();
  P = await toPublicPricing();
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', chat);
  await new Promise((done) => { server = app.listen(0, done); });
  base = `http://127.0.0.1:${server.address().port}`;
  globalThis.fetch = async (url, options) => {
    if (String(url).endsWith('/llms.txt')) return new Response('# NASTOWN\n\n## NAS units and prices (x)\n\n- old price\n\n## Services\n\n- [AMC](https://www.nastown.com/services/amc)');
    sent.push({ url: String(url), headers: options.headers, body: JSON.parse(options.body) });
    return replies.shift()();
  };
});
beforeEach(() => { sent = []; replies = []; process.env.OPENAI_API_KEY = SECRET; });
after(() => { globalThis.fetch = realFetch; server.close(); });

test('recommendations use real prices and open the same build in the configurator', async () => {
  for (const args of [
    { use: 'photos', capacity_tb: 20 }, { use: 'videos', capacity_tb: 40 }, { use: 'business', budget_inr: 250000 },
    { use: 'home', capacity_tb: 8, budget_inr: 150000 }, { use: 'surveillance', capacity_tb: 30 }, { use: 'home', budget_inr: 100000, brand: 'Synology' },
  ]) {
    const { result, cards } = await recommendNas(args);
    assert.ok(cards.length >= 1 && cards.length <= 3, JSON.stringify(args) + JSON.stringify(result));
    for (const card of cards) {
      const q = new URL(card.href, 'https://x').searchParams;
      const m = P.models.find((x) => x.slug === q.get('model'));
      const d = derive({ ...INITIAL_ANSWERS, targetTB: Number(q.get('target')), raid: q.get('raid'), raidAuto: false, modelId: m.id, autoPick: false, use: q.get('use'), driveLine: q.get('line') }, P);
      assert.equal(d.build.model.slug, m.slug, card.title);
      const [, n, cap, line] = card.detail.match(/^(\d+) × (\d+) TB (.+?) ·/);
      assert.equal(card.price, m.quote + P.hddPricing[cap][line].quote * n);
      assert.equal(d.build.totalQuote, card.price, card.title);
      if (args.budget_inr) assert.ok(card.price <= args.budget_inr);
      if (args.brand) assert.equal(m.brand, args.brand);
    }
  }
});

test('surveillance recommendations use surveillance drives and video ones fast networks', async () => {
  assert.match((await recommendNas({ use: 'surveillance', capacity_tb: 30 })).cards[0].detail, /SkyHawk/);
  for (const o of (await recommendNas({ use: 'videos', capacity_tb: 20 })).result.options) assert.match(o.network, /2\.5GbE|10GbE/);
});

test('tools survive bad input and never return floor prices', async () => {
  assert.ok((await recommendNas({ use: 'home' })).result.error);
  assert.ok((await recommendNas({ use: 'home', capacity_tb: 900 })).result.error);
  assert.ok((await recommendNas({ use: '__proto__', capacity_tb: -5, budget_inr: 1 })).result.error);
  assert.ok((await runTool('constructor', '{}')).result.error);
  assert.ok((await runTool('recommend_nas', '{bad')).result.error);
  assert.ok((await runTool('recommend_nas', 'null')).result.error);
  const all = JSON.stringify([await findNasUnits({}), await recommendNas({ use: 'photos', capacity_tb: 20 })]);
  assert.ok(!/"min"|minPrice|floor/i.test(all));
  assert.equal((await findNasUnits({ models: ['Synology DS925+'] })).cards[0].href, '/products/synology-ds925-');
});

test('the NAS named first in the reply is the first card', () => {
  const cards = ['QNAP TS-433-4G', 'QNAP TS-462-4G', 'QNAP TS-664-8G'].map((title) => ({ title }));
  assert.deepEqual(byMention(cards, 'Take the TS-462. The TS-433-4G is cheaper.').map((c) => c.title), ['QNAP TS-462-4G', 'QNAP TS-433-4G', 'QNAP TS-664-8G']);
});

test('messages are checked before anything is sent', async () => {
  assert.equal(readMessages({}), null);
  assert.equal(readMessages({ messages: [{ role: 'system', content: 'x' }] }), null);
  assert.equal(readMessages({ messages: [{ role: '__proto__', content: 'x' }] }), null);
  assert.equal(readMessages({ messages: [{ role: 'user', content: 'x'.repeat(801) }] }), null);
  assert.equal(readMessages({ messages: [{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }] }), null);
  assert.deepEqual(readMessages({ messages: [{ role: 'user', content: ' hi ', extra: 1 }] }), [{ role: 'user', content: 'hi' }]);
  assert.equal((await post({ messages: [{ role: 'developer', content: 'x' }] })).status, 400);
  assert.equal(sent.length, 0);
});

test('a tool call is run and answered with cards', async () => {
  replies = [() => json(call('recommend_nas', { use: 'photos', capacity_tb: 20, budget_inr: null, brand: null, bays: null })), () => json(message('Take this one.'))];
  const res = await ask('NAS for photos');
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.reply, 'Take this one.');
  assert.ok(data.cards.length);
  const [first, second] = sent;
  assert.equal(first.body.store, false);
  assert.match(first.body.safety_identifier, /^[0-9a-f]{32}$/);
  assert.ok(!JSON.stringify(first.body).includes('10.0.0.1'));
  assert.ok(first.body.instructions.includes('/services/amc') && !first.body.instructions.includes('old price'));
  assert.deepEqual(second.body.input.slice(1).map((i) => i.type), ['reasoning', 'function_call', 'function_call_output']);
});

test('OpenAI failures and a missing key give a safe message', async () => {
  replies = [() => json({ error: { code: 'invalid_api_key', message: `bad key ${SECRET}` } }, 401), () => json({ status: 'incomplete', output: [] })];
  for (const ip of ['10.0.0.2', '10.0.0.3']) {
    const res = await ask('hello', ip);
    const text = await res.text();
    assert.equal(res.status, 502);
    assert.match(text, /WhatsApp/);
    assert.ok(!text.includes(SECRET) && !text.includes('invalid_api_key'));
  }
  delete process.env.OPENAI_API_KEY;
  assert.equal((await ask('hello', '10.0.0.4')).status, 503);
  assert.deepEqual(await (await realFetch(`${base}/api/chat`)).json(), { enabled: false });
});

test('endless tool calls stop', async () => {
  replies = Array.from({ length: 10 }, () => () => json(call('find_nas_units', { models: null, brand: null, min_bays: null, max_price_inr: null })));
  assert.equal((await ask('loop', '10.0.0.5')).status, 502);
  assert.equal(sent.length, 4);
  assert.equal(sent[3].body.tool_choice, 'none');
});

test('per-visitor and whole-site limits hold', async () => {
  const statuses = [];
  for (let i = 0; i < 16; i++) statuses.push((await post({}, '10.0.0.6')).status);
  assert.equal(statuses[14], 400);
  assert.equal(statuses[15], 429);
  replies = Array.from({ length: 30 }, () => () => json(message('ok')));
  const day = [];
  for (let i = 0; i < 14; i++) day.push((await ask('hi', `10.0.1.${i}`)).status);
  assert.ok(day.includes(200) && day.at(-1) === 503);
});

test('site text keeps pages, drops old prices and shortens links', () => {
  const out = trimSiteText('# NASTOWN\n\n## NAS units and prices (GST)\n- ₹1\n\n## Services\n- [A](https://nastown.com/a) https://other.com/b', 'https://nastown.com');
  assert.ok(!out.includes('₹1') && out.includes('[A](/a)') && out.includes('https://other.com/b'));
});

test('chat text only links to our own pages and WhatsApp', () => {
  assert.equal(safeHref('https://www.nastown.com/rent').href, '/rent');
  assert.ok(safeHref('/tools/configurator?model=a&target=20&raid=RAID5').internal);
  assert.equal(safeHref('https://wa.me/919560111954').internal, false);
  for (const bad of ['javascript:alert(1)', '//evil.com', 'https://evil.com', 'https://www.nastown.com.evil.com/x', 'https://www.nastown.com//evil.com', 'https://wa.me/123', '/\\evil.com', 'data:text/html,x']) assert.equal(safeHref(bad), null, bad);
  assert.deepEqual(inlineParts('See [this](https://evil.com) **now**').map((p) => p.type), ['text', 'text', 'text', 'bold']);
  assert.deepEqual(chatBlocks('Hi\n\n- a\n- b\nBye').map((b) => b.type), ['text', 'list', 'text']);
});
