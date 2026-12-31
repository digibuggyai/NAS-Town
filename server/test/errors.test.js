import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { errorHandler } from '../src/errors.js';

let server;
let base;
const realError = console.error;

before(async () => {
  const app = express();
  app.use(express.json({ limit: '1kb' }));
  app.post('/echo', (req, res) => res.json(req.body));
  app.get('/item/:id', (req, res) => res.json({ id: req.params.id }));
  app.get('/crash', () => { throw new Error('secret database detail'); });
  app.use(errorHandler);
  await new Promise((done) => { server = app.listen(0, done); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => { console.error = realError; server.close(); });

const post = (body, type = 'application/json') => fetch(`${base}/echo`, { method: 'POST', headers: { 'content-type': type }, body });

test('broken JSON is a 400 and does not repeat the input', async () => {
  const res = await post('{"password":"hunter2"');
  assert.equal(res.status, 400);
  assert.deepEqual(await res.json(), { error: 'That request could not be read.' });
});

test('an oversized body is a 413', async () => {
  const res = await post(JSON.stringify({ text: 'x'.repeat(2000) }));
  assert.equal(res.status, 413);
  assert.deepEqual(await res.json(), { error: 'That request is too large.' });
});

test('an unsupported charset is a 415', async () => {
  assert.equal((await post('{}', 'application/json; charset=made-up')).status, 415);
});

test('a badly encoded address is a 400', async () => {
  assert.equal((await fetch(`${base}/item/%E0%A4%A`)).status, 400);
});

test('a real crash stays a 500, is logged and leaks nothing', async () => {
  const logged = [];
  console.error = (e) => logged.push(e);
  const res = await fetch(`${base}/crash`);
  console.error = realError;
  assert.equal(res.status, 500);
  assert.deepEqual(await res.json(), { error: 'Something went wrong on our side.' });
  assert.equal(logged.length, 1);
});

test('a valid request still works', async () => {
  assert.deepEqual(await (await post('{"a":1}')).json(), { a: 1 });
});
