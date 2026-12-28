// The whole decision: is this worth one of today's knocks? The page, the assistant and other sites' assistants all run this file.
// It needs nothing else, so you can copy it into your own agent.

export const FULL = 3;       // knocks in a normal day
export const OPENS = 8;      // no knocking before this hour
export const NOTE = 21;      // everything else goes in one note at this hour
export const BOTHER = 3;     // what any interruption costs the owner, on the same 0 to 10 scale as stakes
export const EMERGENCY = 9;  // from here a knock may be borrowed from tomorrow
const STEP = 0.25;           // hours

// Until the door has three days of your own history, it assumes a day like this.
const USUAL_VALUES = [1, 1, 2, 2, 3, 4, 5, 6, 8, 9];
const USUAL_RATE = 0.7; // things an hour that need a person

/**
 * What a knock is worth if it is saved for later today, for each number of knocks left.
 * Works backwards from the evening: with k knocks left, the next thing worth more than the price takes one.
 */
export function prices(values, rate, hoursLeft) {
  let worth = Array(FULL + 1).fill(0);
  const chance = Math.min(1, rate * STEP);
  for (let t = Math.round(Math.max(0, hoursLeft) / STEP); t > 0; t--) {
    const later = worth;
    worth = later.map((w, k) => {
      if (k === 0) return 0;
      const saved = later[k] - later[k - 1];
      const gain = values.reduce((sum, v) => sum + Math.max(0, v - BOTHER - saved), 0) / values.length;
      return w + chance * gain;
    });
  }
  return worth.map((w, k) => (k === 0 ? Infinity : BOTHER + w - worth[k - 1]));
}

/** How much of the stakes is lost if the owner only hears about it in the evening note. */
export function costOfWaiting(hours, hoursToNote) {
  if (hours === null || hours === undefined) return 0.25;
  if (hours <= hoursToNote) return 1;
  return hours <= hoursToNote + 12 ? 0.6 : 0.2;
}

export function freshState(day = null) {
  return { day, knocks: FULL, tomorrow: FULL, trust: {}, sweater: [], matters: [], past: [] };
}

export class Doorman {
  constructor(state = freshState()) { this.state = state; }

  startDay(day) {
    const s = this.state;
    if (s.day === day) return;
    if (s.day !== null) {
      s.past.push({ day: s.day, values: s.matters.filter((m) => m.human).map((m) => m.value) });
      s.past = s.past.slice(-14);
      s.knocks = s.tomorrow;
    }
    s.day = day;
    s.tomorrow = FULL;
    s.matters = s.matters.filter((m) => m.state === 'open'); // an unanswered knock stays on the step overnight
  }

  /** Two thirds is the starting guess, so 1 means "no opinion yet". */
  trust(kind) {
    const [good, bad] = this.state.trust[kind] ?? [2, 1];
    return Math.min(1.4, Math.max(0.3, (good / (good + bad)) * 1.5));
  }

  price(hour) {
    const { past, knocks } = this.state;
    const values = past.flatMap((d) => d.values);
    const known = past.length >= 3 && values.length > 0;
    return prices(known ? values : USUAL_VALUES, known ? values.length / past.length / (NOTE - OPENS) : USUAL_RATE, NOTE - hour)[knocks];
  }

  /** matter: { id, kind, title, stakes 0-10, hours until it is too late or null, human: does it need a person?, plan } */
  receive(matter, hour) {
    const s = this.state, m = { ...matter, at: hour, value: 0, price: null };
    s.matters.push(m);
    if (!m.human) return Object.assign(m, { state: 'handled', why: 'I could do this without you.' });

    m.value = round(m.stakes * costOfWaiting(m.hours, NOTE - hour + (hour < NOTE ? 0 : 24)) * this.trust(m.kind));
    const price = this.price(hour), awake = hour >= OPENS && hour < NOTE;
    m.price = Number.isFinite(price) ? round(price) : null;
    if (awake && m.value > price) {
      s.knocks--;
      return Object.assign(m, { state: 'open', why: `Waiting would cost you ${m.value}. A knock costs ${m.price} right now.` });
    }
    if (m.value >= EMERGENCY && s.tomorrow > 1) {
      s.tomorrow--;
      return Object.assign(m, { state: 'open', borrowed: true, why: `Waiting would cost you ${m.value}, so I borrowed one of tomorrow’s knocks.` });
    }
    const why = !awake ? 'It came in while you were off duty.'
      : m.price === null ? `Worth ${m.value}, but I have no knocks left.`
        : `Worth ${m.value}. A knock costs ${m.price} right now.`;
    return Object.assign(m, { state: 'noted', why });
  }

  /** answer: 'worth', 'waste', or 'silent' when the owner never answered and the agent followed its own plan */
  answer(id, answer) {
    const s = this.state, m = s.matters.find((x) => x.id === id && x.state === 'open');
    if (!m) return null;
    m.state = answer;
    const seen = s.trust[m.kind] ??= [2, 1];
    if (answer === 'worth') {
      seen[0]++;
      s.sweater.pop();
      if (!m.borrowed) s.knocks = Math.min(FULL, s.knocks + 1);
    } else if (answer === 'waste') {
      seen[1]++;
      s.sweater.push(s.sweater.length);
      s.tomorrow = Math.max(1, s.tomorrow - 1);
    }
    return m;
  }

  summary() {
    const count = (...states) => this.state.matters.filter((m) => states.includes(m.state)).length;
    return { all: this.state.matters.length, handled: count('handled'), noted: count('noted'), knocked: count('open', 'worth', 'waste', 'silent'), needed: this.state.matters.filter((m) => m.human).length };
  }
}

const round = (x) => Math.round(x * 10) / 10;

/** The same decision as a question: what would the door do with this? Changes nothing. */
export function weigh({ stakes, hours = null, human = true, kind = 'other' }, hour, state = freshState(0)) {
  const { state: decided, value, price, why } = new Doorman(structuredClone(state)).receive({ kind, stakes, hours, human }, hour);
  return { verdict: VERDICTS[decided], worth_to_them: value, price_of_a_knock: price, why };
}
export const VERDICTS = { open: 'knock', noted: 'evening note', handled: 'no person needed' };
