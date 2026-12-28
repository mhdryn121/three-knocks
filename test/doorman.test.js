import test from 'node:test';
import assert from 'node:assert/strict';
import { Doorman, freshState, prices, costOfWaiting, FULL, BOTHER } from '../public/doorman.js';

const matter = (over = {}) => ({ id: String(Math.random()), kind: 'form', title: 'x', stakes: 10, hours: 2, human: true, plan: 'y', ...over });
const on = (day = 'mon') => { const d = new Doorman(freshState()); d.startDay(day); return d; };

test('a knock gets dearer as they run out and cheaper as the evening comes', () => {
  const v = [1, 2, 4, 6, 9], morning = prices(v, 0.7, 13), evening = prices(v, 0.7, 1);
  assert.ok(morning[1] > morning[2] && morning[2] > morning[3], String(morning));
  assert.ok(morning[1] > evening[1]);
  assert.equal(prices(v, 0.7, 0)[3], BOTHER, 'even a spare knock at closing time costs the owner something');
  assert.equal(morning[0], Infinity);
});

test('the price is the best possible policy: no fixed threshold does better on the same days', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const values = [1, 1, 2, 2, 3, 4, 5, 6, 8, 9], rate = 0.7, steps = 52;
  const table = Array.from({ length: steps + 1 }, (_, t) => prices(values, rate, t / 4));
  const days = Array.from({ length: 4000 }, () => Array.from({ length: steps }, () => (rnd() < rate / 4 ? values[Math.floor(rnd() * values.length)] : null)));
  const run = (ask) => days.reduce((sum, day) => { let k = FULL; day.forEach((v, i) => { if (v !== null && k && v > ask(k, steps - 1 - i)) { sum += v - BOTHER; k--; } }); return sum; }, 0) / days.length;
  const ours = run((k, t) => table[t][k]);
  for (let fixed = 3; fixed < 9; fixed += 0.5) assert.ok(ours >= run(() => fixed) - 0.02, `fixed ${fixed}`);
});

test('things it can do alone never become a knock, however big', () => {
  const d = on();
  assert.equal(d.receive(matter({ human: false }), 9).state, 'handled');
  assert.equal(d.state.knocks, FULL);
});

test('waiting is free when the deadline is far away', () => {
  assert.equal(costOfWaiting(2, 10), 1);
  assert.ok(costOfWaiting(200, 10) < costOfWaiting(15, 10));
  assert.equal(on().receive(matter({ hours: 200 }), 9).state, 'noted');
});

test('a good knock is given back and unpicks the sweater', () => {
  const d = on(); d.state.sweater = [0, 1];
  const m = d.receive(matter(), 10);
  assert.equal(m.state, 'open'); assert.equal(d.state.knocks, 2);
  d.answer(m.id, 'worth');
  assert.equal(d.state.knocks, 3); assert.equal(d.state.sweater.length, 1);
});

test('a wasted knock costs one tomorrow, but never the last one', () => {
  const d = on();
  for (let i = 0; i < 3; i++) d.answer(d.receive(matter({ kind: 'k' + i }), 10).id, 'waste');
  assert.equal(d.state.sweater.length, 3);
  d.startDay('tue');
  assert.equal(d.state.knocks, 1);
  d.startDay('wed');
  assert.equal(d.state.knocks, FULL, 'one good night’s sleep and it starts again');
});

test('silence spends the knock and nothing else', () => {
  const d = on(), m = d.receive(matter(), 10);
  d.answer(m.id, 'silent');
  assert.equal(d.state.knocks, 2); assert.equal(d.state.tomorrow, FULL); assert.equal(d.state.sweater.length, 0);
});

test('it learns which kinds of question you do not want', () => {
  const d = on(), ask = () => d.receive(matter({ kind: 'colour', stakes: 7 }), 19.5);
  let knocks = 0;
  for (let i = 0; i < 12; i++) { d.state.knocks = 3; const m = ask(); if (m.state !== 'open') break; knocks++; d.answer(m.id, 'waste'); }
  assert.ok(knocks >= 1 && knocks <= 5, `asked ${knocks} times before it stopped`);
});

test('with no knocks left only an emergency gets through, on credit', () => {
  const d = on(); d.state.knocks = 0;
  assert.equal(d.receive(matter({ stakes: 8 }), 12).state, 'noted');
  const m = d.receive(matter({ stakes: 10 }), 12);
  assert.equal(m.state, 'open'); assert.ok(m.borrowed); assert.equal(d.state.tomorrow, 2);
  d.answer(m.id, 'worth');
  assert.equal(d.state.knocks, 0, 'a borrowed knock is not paid out twice');
});

test('an answer counts once', () => {
  const d = on(), m = d.receive(matter(), 10);
  d.answer(m.id, 'worth');
  assert.equal(d.answer(m.id, 'worth'), null);
  assert.equal(d.answer('nope', 'worth'), null);
});
