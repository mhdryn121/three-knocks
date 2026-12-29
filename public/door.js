// The visitor's own door, kept in this browser. The form, the buttons and the assistant all go through here.
import { Doorman, freshState, weigh, VERDICTS, OPENS, NOTE, FULL } from './doorman.js';

export const KINDS = ['work', 'money', 'home', 'family', 'health', 'travel', 'shopping', 'news', 'other'];
export const MOST = 20; // things in one go
const KEY = 'three-knocks', TITLE = 160, ROOM = 60; // things kept in one day

export class Door {
  constructor(storage = null, now = () => new Date()) {
    this.storage = storage; this.now = now; this.changed = () => {};
    let saved = null;
    try { saved = JSON.parse(storage?.getItem(KEY) ?? 'null'); } catch { /* unreadable, so start fresh */ }
    this.used = saved !== null;
    this.doorman = new Doorman(saved ?? freshState());
  }

  get state() { return this.doorman.state; }

  /** At night the door would only take notes, which is no way to try it, so it works as if the day just began. */
  clock() {
    const d = this.now(), hour = d.getHours() + d.getMinutes() / 60, night = hour < OPENS || hour >= NOTE;
    return { day: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, weekday: d.getDay(), hour: night ? OPENS : hour, night };
  }

  wake() {
    const clock = this.clock();
    this.doorman.startDay(clock.day);
    return clock;
  }

  save() {
    this.used = true;
    try { this.storage?.setItem(KEY, JSON.stringify(this.state)); } catch { /* private window: the door forgets when it closes */ }
    this.changed();
  }

  /** Bring things to the door. What matters most goes first, because every knock makes the next one dearer. */
  bring(things) {
    const { hour } = this.wake();
    for (const { title, stakes, hours } of things) {
      if (!title?.trim()) return no('Each thing needs a few words saying what it is.');
      if (!(stakes >= 0 && stakes <= 10)) return no(`Say how bad it is to miss “${title.trim()}”, from 0 to 10.`);
      if (hours != null && !(hours >= 0)) return no(passed(title.trim(), hour));
    }
    if (this.state.matters.length + things.length > ROOM) return no(`The door keeps ${ROOM} things a day, and it is full. Start over to make room.`);
    this.before = structuredClone(this.state);
    const worth = (t) => weigh(t, hour, this.state).worth_to_them;
    const decided = [...things].sort((a, b) => worth(b) - worth(a)).map((t) => {
      this.state.next = (this.state.next ?? 0) + 1;
      return this.doorman.receive({ id: String(this.state.next), kind: KINDS.includes(t.kind) ? t.kind : 'other', title: t.title.trim().slice(0, TITLE), stakes: t.stakes, hours: t.hours ?? null, human: t.human !== false, plan: t.plan?.trim().slice(0, TITLE) || '' }, hour);
    });
    this.save();
    return { ok: true, decided: decided.map(tell), knocks_left: this.state.knocks };
  }

  /** What the door would do, without doing it. Another assistant can give the knocks it has left. */
  weigh({ hour, knocks_left: knocks, ...thing }) {
    const clock = this.wake();
    if (thing.hours != null && !(thing.hours >= 0)) return no(passed(thing.title, clock.hour));
    return weigh(thing, hour ?? clock.hour, { ...this.state, knocks: knocks ?? this.state.knocks });
  }

  /** Only the page's two buttons call this. No assistant can: it would be marking its own homework. */
  answer(id, answer) {
    this.before = null;
    const m = this.doorman.answer(id, answer);
    if (m) this.save();
    return m;
  }

  undo() {
    if (!this.before) return;
    this.doorman.state = this.before; this.before = null;
    this.save();
  }

  startOver() {
    this.doorman = new Doorman(freshState()); this.before = null;
    this.wake(); this.save();
  }

  /** Everything the page shows, as plain data for the assistant. */
  read() {
    const { hour, night } = this.wake(), s = this.state, price = this.doorman.price(hour);
    return {
      time_at_the_door: clockText(hour), note_about_time: night ? 'It is night, so the door works as if it were eight in the morning.' : null,
      knocks_left_today: s.knocks, knocks_tomorrow: s.tomorrow, full_day: FULL, price_of_a_knock_now: Number.isFinite(price) ? Math.round(price * 10) / 10 : null,
      wasted_knocks_on_its_jumper: s.sweater.length, things_today: s.matters.map(tell),
    };
  }
}

const no = (reason) => ({ ok: false, reason });
const passed = (title, hour) => `The deadline for “${title}” has passed or can’t be read: it is ${clockText(hour)} at the door. Use the 24-hour clock, such as 16:00, or deadline none.`;
const ANSWERS = { worth: 'knock, and the person said it was worth it', waste: 'knock, and the person said it was not worth it', silent: 'knock, not answered' };
const tell = (m) => ({ what: m.title, decision: VERDICTS[m.state] ?? ANSWERS[m.state], ...(m.state === 'open' && { waiting_for_an_answer: true }), why: m.why });
export const clockText = (h) => `${Math.floor(h)}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

/** The page's one door. */
export const door = new Door(typeof localStorage === 'undefined' ? null : localStorage);
