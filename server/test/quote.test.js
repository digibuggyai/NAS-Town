import { test } from 'node:test';
import assert from 'node:assert/strict';
import { finalQuote } from '../../client/src/lib/nas/configure.js';

const P = { amcRate: { quote: 0.1 } };
const lines = () => [
  { key: 'nas', qty: 1, rate: 50000, quote: 50000, floor: 45000, basis: '' },
  { key: 'hdd', qty: 4, rate: 20000, quote: 80000, floor: 72000, basis: '' },
  { key: 'hardware', quote: 130000, floor: 117000, subtotal: true },
  { key: 'install', qty: 1, rate: 5000, quote: 5000, floor: 4000, basis: '' },
  { key: 'amc', quote: 13000, floor: 11700, basis: '' },
  { key: 'total', quote: 148000, floor: 132700, total: true },
];
const price = { nas: 50000, hdd: 80000, ram: 0, nic: 0, hardware: 130000, install: 5000, amc: 13000, total: 148000, perTB: 1480 };
const quote = (edits) => finalQuote(lines(), price, edits, P);
const line = (q, key) => q.lines.find((l) => l.key === key);

test('no edits keeps the list price', () => {
  const q = quote({});
  assert.equal(q.price.total, 148000);
  assert.equal(q.edited, false);
  assert.deepEqual(q.belowFloor, []);
});

test('an edited drive price is multiplied and updates hardware, AMC and total', () => {
  const q = quote({ hdd: 19000 });
  assert.equal(line(q, 'hdd').quote, 76000);
  assert.equal(q.price.hardware, 126000);
  assert.equal(q.price.amc, 12600);
  assert.equal(q.price.total, 143600);
  assert.equal(line(q, 'total').quote, q.price.total);
  assert.equal(q.price.perTB, 1436);
  assert.equal(q.edited, true);
});

test('an edited AMC replaces the percentage', () => {
  const q = quote({ amc: 12000 });
  assert.equal(q.price.amc, 12000);
  assert.equal(line(q, 'amc').basis, 'First year');
  assert.equal(q.price.total, 147000);
});

test('only lines under their floor are flagged', () => {
  assert.deepEqual(quote({ nas: 45000 }).belowFloor, []);
  assert.deepEqual(quote({ nas: 44999 }).belowFloor.map((l) => l.key), ['nas']);
  assert.deepEqual(quote({ nas: 40000, hdd: 17000 }).belowFloor.map((l) => l.key), ['nas', 'hdd', 'amc']);
});

test('saving the same price is not an edit and the original lines are untouched', () => {
  const original = lines();
  assert.equal(finalQuote(original, price, { nas: 50000 }, P).edited, false);
  finalQuote(original, price, { nas: 1 }, P);
  assert.deepEqual(original, lines());
});

test('an empty estimate stays empty', () => {
  assert.deepEqual(finalQuote([], null, {}, P), { lines: [], price: null, edited: false, belowFloor: [] });
});
