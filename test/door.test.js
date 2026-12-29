import test from 'node:test';
import assert from 'node:assert/strict';
import { Door } from '../public/door.js';
import { weigh } from '../public/doorman.js';

const shelf = () => { const kept = {}; return { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };
const at = (day, hour) => () => new Date(2027, 0, day, hour);
const dentist = { title: 'The dentist has a free slot at four', kind: 'health', stakes: 8, hours: 4 };
const sale = { title: 'A shop has a sale', kind: 'shopping', stakes: 0 };
const permit = { title: 'Renew the parking permit', kind: 'home', stakes: 6, hours: 96, human: false };

test('of a whole day, only what matters knocks, and what matters most goes first', () => {
  const door = new Door(shelf(), at(5, 10)), done = door.bring([sale, permit, dentist]);
  assert.deepEqual(Object.fromEntries(done.decided.map((d) => [d.what, d.decision])), { [dentist.title]: 'knock', [sale.title]: 'evening note', [permit.title]: 'no person needed' });
  assert.equal(done.decided[0].what, dentist.title);
  assert.equal(done.knocks_left, 2);
});

test('a bad list changes nothing at all', () => {
  const door = new Door(shelf(), at(5, 10));
  for (const bad of [{ title: ' ' }, { title: 'x', stakes: 11 }, { title: 'x', stakes: 'lots' }, { title: 'x', stakes: 3, hours: -1 }]) {
    const done = door.bring([dentist, { stakes: 3, ...bad }]);
    assert.equal(done.ok, false); assert.ok(done.reason);
  }
  assert.equal(door.state.matters.length, 0);
  assert.equal(door.state.knocks, 3);
  assert.equal(door.bring(Array(61).fill(sale)).ok, false);
});

test('weighing changes nothing, on the door or on the shelf', () => {
  const s = shelf(), door = new Door(s, at(5, 10));
  door.bring([sale]);
  const before = JSON.stringify([door.state, s.getItem('three-knocks')]);
  assert.equal(door.weigh({ stakes: 9, hours: 1 }).verdict, 'knock');
  assert.equal(JSON.stringify([door.state, s.getItem('three-knocks')]), before);
});

test('undo puts the door back as it was, but not after an answer', () => {
  const door = new Door(shelf(), at(5, 10));
  door.bring([dentist]); door.undo();
  assert.equal(door.state.matters.length, 0); assert.equal(door.state.knocks, 3);
  door.bring([dentist]);
  door.answer(door.state.matters[0].id, 'waste'); door.undo();
  assert.equal(door.state.sweater.length, 1);
});

test('the door remembers: a wasted knock costs one the next day', () => {
  const s = shelf(), door = new Door(s, at(5, 10));
  door.bring([dentist]); door.answer(door.state.matters[0].id, 'waste');
  const tomorrow = new Door(s, at(6, 10));
  assert.equal(tomorrow.read().knocks_left_today, 2);
  assert.equal(tomorrow.read().wasted_knocks_on_its_jumper, 1);
});

test('a broken shelf means a fresh door, not a broken page', () => {
  assert.equal(new Door({ getItem: () => '{oops', setItem() {} }, at(5, 10)).state.knocks, 3);
  const full = new Door({ getItem: () => null, setItem() { throw new Error('full'); } }, at(5, 10));
  assert.equal(full.bring([dentist]).ok, true);
});

test('at night the visitor’s door works as if it were morning, and says so', () => {
  const door = new Door(shelf(), at(5, 23));
  assert.equal(door.bring([dentist]).decided[0].decision, 'knock');
  assert.match(door.read().note_about_time, /night/);
});

test('the rules by themselves let only an emergency knock at night', () => {
  assert.equal(weigh({ stakes: 6, hours: 2 }, 23).verdict, 'evening note');
  for (const hour of [21, 23, 3, 7.9]) assert.equal(weigh({ stakes: 10, hours: 1 }, hour).verdict, 'knock', String(hour));
  assert.equal(weigh({ stakes: 0 }, 12).verdict, 'evening note');
});
