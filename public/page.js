import { Doorman, freshState, OPENS, NOTE, FULL } from './doorman.js';
import { drawJumper } from './jumper.js';
import { DAYS } from './days.js';

const $ = (id) => document.getElementById(id);
const count = (n, one, many = one + 's') => `${n === 0 ? 'no' : n} ${n === 1 ? one : many}`;
const time = (h) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
const show = (...ids) => { for (const id of ['intro', 'knock', 'evening', 'log']) $(id).hidden = !ids.includes(id); };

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
function drawList(matters) {
  $('list').replaceChildren(...[...matters].reverse().map((m) => {
    const li = document.createElement('li'), b = document.createElement('b'), span = document.createElement('span');
    b.textContent = m.title; span.textContent = `${time(m.at)}. ${SAID[m.state]} ${m.state === 'noted' || m.state === 'handled' ? m.why : ''}`;
    li.append(b, span); return li;
  }));
}

function drawKnock(m) {
  $('knock-when').textContent = `${time(m.at)}${m.repo ? `, ${m.repo}` : ''}`;
  $('knock-title').textContent = m.title; $('knock-why').textContent = m.why; $('knock-plan').textContent = m.plan;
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

/* ---- the demo: a made-up day, real decisions ---- */
const HOURS_A_SECOND = 0.22, ANSWER_TIME = 15; // seconds

function demo() {
  const door = new Doorman(freshState());
  door.state.sweater = [0, 1];
  $('sweater-text').textContent = 'It already wears two mistakes from last week.';
  drawDoor(door.state); show('intro');
  let index = -1, hour = OPENS, next = 0, open = null, left = 0, before = 0, running = false;

  const begin = () => {
    index++; hour = OPENS; next = 0; before = 0; running = true;
    door.startDay(index);
    drawDoor(door.state); drawList([]); show('log');
  };
  const reply = (answer) => {
    if (!open) return;
    door.answer(open.id, answer); open = null;
    drawDoor(door.state); drawList(door.state.matters); show('log');
  };
  const evening = () => {
    running = false;
    const { all, needed, knocked } = door.summary(), s = door.state;
    $('evening-title').textContent = `${all} things came up. I knocked ${knocked === 1 ? 'once' : `${knocked} times`}.`;
    $('evening-text').textContent = `An eager assistant would have asked you ${needed} times. The rest is in one note under the door. ${
      s.tomorrow < FULL ? `Tomorrow I get ${count(s.tomorrow, 'knock')}, because some of today’s were not worth it.` : 'Tomorrow I get three knocks again.'}`;
    show('evening', 'log'); $('next').focus();
  };
  const step = (now) => {
    const passed = Math.min(0.25, (now - (before || now)) / 1000); before = now;
    if (running && open) {
      left -= passed; $('wait').firstElementChild.style.transform = `scaleX(${Math.max(0, left / ANSWER_TIME)})`;
      if (left <= 0) reply('silent');
    } else if (running) {
      hour = Math.min(NOTE, hour + passed * HOURS_A_SECOND);
      const { name, matters } = DAYS[index % DAYS.length];
      $('clock').textContent = `${name}, ${time(hour)}`;
      if (next < matters.length && matters[next][0] <= hour) {
        const [at, kind, title, stakes, hours, human, plan] = matters[next];
        const m = door.receive({ id: `${index}-${next++}`, kind, title, stakes, hours, human, plan }, at);
        drawDoor(door.state); drawList(door.state.matters);
        if (m.state === 'open') { open = m; left = ANSWER_TIME; drawKnock(m); show('knock', 'log'); $('worth').focus({ preventScroll: true }); }
      } else if (hour >= NOTE) evening();
    }
    requestAnimationFrame(step);
  };
  $('start').onclick = () => { try { audio = new AudioContext(); } catch { /* silent door */ } begin(); };
  $('next').onclick = begin;
  $('worth').onclick = () => reply('worth'); $('waste').onclick = () => reply('waste');
  requestAnimationFrame(step);
}

/* ---- the real door: only its owner can open this page ---- */
function real() {
  let current = null;
  const refresh = async () => {
    try {
      const { door, trouble } = await (await fetch('api/state')).json(), open = door.matters.find((m) => m.state === 'open');
      drawDoor(door); drawList(door.matters);
      $('clock').textContent = door.day ?? 'Waking up'; $('wait').hidden = true;
      $('trouble').textContent = trouble ? `Something went wrong: ${trouble}` : ''; $('trouble').hidden = !trouble;
      if (open && open.id !== current) drawKnock(open);
      current = open?.id ?? null; show('log', ...(open ? ['knock'] : []));
    } catch { $('trouble').textContent = 'I can’t reach the Sprite. I’ll keep trying.'; $('trouble').hidden = false; show('log'); }
  };
  const reply = async (answer) => {
    await fetch('api/answer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: current, answer }) }).catch(() => {});
    refresh();
  };
  $('worth').onclick = () => reply('worth'); $('waste').onclick = () => reply('waste');
  refresh(); setInterval(refresh, 5000);
}

const mode = await fetch('api/state').then((r) => r.json()).catch(() => ({ demo: true }));
if (mode.demo) demo(); else real();
