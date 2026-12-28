import { Doorman, freshState, weigh, OPENS, NOTE, FULL } from './doorman.js';
import { door as mine, clockText as time, KINDS } from './door.js';
import { drawJumper } from './jumper.js';
import { DAYS } from './days.js';

const $ = (id) => document.getElementById(id);
const count = (n, one, many = one + 's') => `${n === 0 ? 'no' : n} ${n === 1 ? one : many}`;
const show = (...ids) => { for (const id of ['intro', 'own', 'knock', 'evening', 'log']) $(id).hidden = !ids.includes(id); };

$('snow').innerHTML = Array.from({ length: 34 }, (_, i) => `<circle class="flake" cx="${70 + (i * 97) % 380}" cy="${50 + (i * 61) % 350}" r="${2 + (i % 3)}"/>`).join('');

let drawn = null;
function drawDoor(s) {
  [...document.querySelectorAll('.knocker')].forEach((k, i) => k.classList.toggle('spent', i >= s.knocks));
  $('knocks-left').textContent = `${s.knocks} ${s.knocks === 1 ? 'knock' : 'knocks'} left`;
  if (drawn !== String(s.sweater)) { drawJumper($('stitches'), s.sweater); drawn = String(s.sweater); }
  const n = s.sweater.length;
  $('door-text').textContent = `The assistant waits at the door. Its jumper shows ${count(n, 'wasted knock')}.`;
  $('mouth').setAttribute('d', n < 2 ? 'M242 206 Q260 218 278 206' : n < 4 ? 'M244 210 L276 210' : 'M242 214 Q260 202 278 214');
}

const SAID = { handled: 'Handled.', noted: 'For tonight’s note.', worth: 'You said it was worth it.', waste: 'You said it wasn’t worth it.', silent: 'You said nothing, so I followed my plan.', open: 'Waiting for you.' };
function drawList(matters, said = SAID) {
  $('list').replaceChildren(...[...matters].reverse().map((m) => {
    const li = document.createElement('li'), b = document.createElement('b'), span = document.createElement('span');
    b.textContent = m.title; span.textContent = `${time(m.at)}. ${said[m.state]} ${m.state === 'noted' || m.state === 'handled' ? m.why : ''}`;
    li.append(b, span); return li;
  }));
}

function drawKnock(m) {
  $('knock-when').textContent = time(m.at);
  $('knock-title').textContent = m.title; $('knock-why').textContent = m.why; $('knock-plan').textContent = m.plan; $('knock-silent').hidden = !m.plan;
  $('door').classList.remove('knocking'); void $('door').offsetWidth; $('door').classList.add('knocking');
  rap();
}

let audio = null;
function rap() {
  if (!audio) return;
  for (let i = 0; i < 3; i++) {
    const t = audio.currentTime + i * 0.32, o = audio.createOscillator(), g = audio.createGain();
    o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.09);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.14);
  }
}

let reply = () => {}; // whoever is at the door gets the answer
$('worth').onclick = () => reply('worth'); $('waste').onclick = () => reply('waste');
const wakeAudio = () => { try { audio ??= new AudioContext(); } catch { /* silent door */ } };

/* ---- a made-up day, real decisions ---- */
const HOURS_A_SECOND = 0.22, ANSWER_TIME = 15; // seconds
const madeUp = new Doorman(freshState());
madeUp.state.sweater = [0, 1];
let index = -1, hour = OPENS, next = 0, open = null, left = 0, before = 0, running = false;

function begin() {
  wakeAudio();
  index++; hour = OPENS; next = 0; before = 0; open = null;
  madeUp.startDay(index);
  drawDoor(madeUp.state); drawList([]); show('log'); $('wait').hidden = false;
  reply = (answer) => {
    if (!open) return;
    madeUp.answer(open.id, answer); open = null;
    drawDoor(madeUp.state); drawList(madeUp.state.matters); show('log');
  };
  if (!running) { running = true; requestAnimationFrame(step); }
}

function evening() {
  running = false;
  const { all, needed, knocked } = madeUp.summary(), s = madeUp.state;
  $('evening-title').textContent = `${all} things came up. I knocked ${knocked === 1 ? 'once' : `${knocked} times`}.`;
  $('evening-text').textContent = `An eager assistant would have asked you ${needed} times. The rest is in one note under the door. ${
    s.tomorrow < FULL ? `Tomorrow I get ${count(s.tomorrow, 'knock')}, because some of today’s were not worth it.` : 'Tomorrow I get three knocks again.'}`;
  show('evening', 'log'); $('next').focus();
}

function step(now) {
  if (!running) return;
  const passed = Math.min(0.25, (now - (before || now)) / 1000); before = now;
  if (open) {
    left -= passed; $('wait').firstElementChild.style.transform = `scaleX(${Math.max(0, left / ANSWER_TIME)})`;
    if (left <= 0) reply('silent');
  } else {
    hour = Math.min(NOTE, hour + passed * HOURS_A_SECOND);
    const { name, matters } = DAYS[index % DAYS.length];
    $('clock').textContent = `${name}, ${time(hour)}`;
    if (next < matters.length && matters[next][0] <= hour) {
      const [at, kind, title, stakes, hours, human, plan] = matters[next];
      const m = madeUp.receive({ id: `${index}-${next++}`, kind, title, stakes, hours, human, plan }, at);
      drawDoor(madeUp.state); drawList(madeUp.state.matters);
      if (m.state === 'open') { open = m; left = ANSWER_TIME; drawKnock(m); show('knock', 'log'); $('worth').focus({ preventScroll: true }); }
    } else if (hour >= NOTE) evening();
  }
  requestAnimationFrame(step);
}
$('start').onclick = $('next').onclick = begin;

/* ---- your own day ---- */
const MINE = { ...SAID, handled: 'This one doesn’t need you.', noted: 'For your evening note.' };
let knocking = null;

function drawMine() {
  running = false; open = null;
  const s = mine.state, knock = s.matters.find((m) => m.state === 'open');
  drawDoor(s); drawList(s.matters, MINE);
  $('clock').textContent = s.matters.length ? 'At your door today' : 'Nothing at your door yet';
  $('undo').hidden = !mine.before; $('wait').hidden = true; $('night').hidden = !mine.clock().night;
  if (knock && knock.id !== knocking) drawKnock(knock);
  knocking = knock?.id ?? null;
  reply = (answer) => { if (mine.answer(knocking, answer)) $('said').textContent = answer === 'worth' ? 'Thank you. The knock is given back.' : 'Sorry. That one goes on the jumper, and tomorrow starts with one knock less.'; };
  show('own', 'log', ...(knock ? ['knock'] : []));
}
function openMine() { wakeAudio(); mine.wake(); drawMine(); $('thing').elements.title.focus(); }
mine.changed = drawMine; // also when the assistant brings something

$('try').onclick = $('mine').onclick = openMine;
$('undo').onclick = () => { mine.undo(); $('said').textContent = 'Undone.'; };
$('over').onclick = () => { mine.startOver(); $('said').textContent = 'The door is as good as new.'; };
$('thing').elements.kind.replaceChildren(...KINDS.map((k) => new Option(k === 'other' ? 'something else' : k, k)));
$('thing').onsubmit = (event) => {
  event.preventDefault();
  const { title, stakes, hours, kind, human } = event.target.elements;
  const done = mine.bring([{ title: title.value, stakes: Number(stakes.value), hours: hours.value ? Number(hours.value) : null, kind: kind.value, human: human.checked }]);
  $('said').textContent = done.ok ? { knock: 'It knocks.', 'evening note': 'It waits for your evening note.', 'no person needed': 'It doesn’t need you.' }[done.decided[0].decision] : done.reason;
  if (done.ok) title.value = '';
};

/* ---- what another site's assistant hears ---- */
const ASKS = [
  ['Would you like our newsletter?', { stakes: 1 }],
  ['How did we do today? Rate us from 1 to 5', { stakes: 0 }],
  ['Your seat is gone in an hour unless you give a passport number', { stakes: 8, hours: 1 }],
  ['Shall I sort these by price?', { stakes: 1, human: false }],
];
$('asks').replaceChildren(...ASKS.map(([title, thing]) => {
  const li = document.createElement('li'), b = document.createElement('b'), said = document.createElement('span'), { verdict, why } = weigh(thing, 12);
  b.textContent = title; said.textContent = `${{ knock: 'Yes, ask now.', 'evening note': 'Not now. Mention it at the end.', 'no person needed': 'Don’t ask, just do it.' }[verdict]} ${why}`;
  li.append(b, said); return li;
}));
$('address').textContent = new URL('three_knocks', location.href).href; $('origin').textContent = location.origin;

if (mine.used) { mine.wake(); drawMine(); } else { $('sweater-text').textContent = 'It already wears two from last week.'; drawDoor(madeUp.state); show('intro'); }
