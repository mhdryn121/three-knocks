// What the door can be asked, described once for this page's assistant and for other sites' assistants.
import { KINDS, MOST } from './door.js';
import { NOTE } from './doorman.js';

const WEEK = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const THING = {
  what: { type: 'string', minLength: 1, maxLength: 160, description: 'What it is, in the person’s own words, with any deadline. Leave out names, emails and numbers that identify someone.' },
  kind: { type: 'string', enum: KINDS, description: 'The nearest kind.' },
  stakes: { type: 'number', minimum: 0, maximum: 10, description: 'What is lost if the person never hears of it. 0 nothing, 2 a small annoyance, 4 an hour or a little money, 6 a day, real money, or a place or chance that will go to someone else, 8 lasting harm to money, work or a relationship, 10 danger.' },
  deadline: { type: 'string', enum: ['none', 'today', 'tomorrow', ...WEEK.slice(1), WEEK[0], 'later'], description: 'The last day that hearing of it still helps, as they said it. The door knows the time and works out what is left. "later" is more than a week away. "none" only when no day, time or hurry is mentioned.' },
  deadline_time: { type: 'string', maxLength: 5, description: 'The clock time on that day, if they gave one, on the 24-hour clock: "at four" in the afternoon is 16:00.' },
  hours_left: { type: 'number', minimum: 0, maximum: 168, description: 'Only when they gave a length of time instead of a clock time: 1 for "within the hour".' },
  needs_person: { type: 'boolean', description: 'False only for a chore that an assistant can finish alone. True when they must choose or act, and for anything meant for them to see, such as news from family.' },
};
const required = ['what', 'kind', 'stakes', 'deadline', 'needs_person'];

/** Worked out here because AI models are not told the time and are poor at clock sums. Null means no deadline, and a time it can’t read gives NaN. */
export function hoursLeft({ deadline, deadline_time: time = `${NOTE}:00`, hours_left: left }, { weekday, hour }) {
  if (left !== undefined) return left;
  if (deadline === 'none') return null;
  if (deadline === 'later') return 14 * 24;
  const named = WEEK.indexOf(deadline), days = named < 0 ? Number(deadline === 'tomorrow') : (named - weekday + 7) % 7;
  const [h, m] = time.split(':').map(Number), hours = days * 24 + h + m / 60 - hour;
  return hours < 0 && named >= 0 ? hours + 7 * 24 : hours;
}

/** What an agent says about a thing, as the door keeps it. */
export const thing = (said, clock) => ({ title: said.what, kind: said.kind, stakes: said.stakes, hours: hoursLeft(said, clock), human: said.needs_person, plan: said.plan });

export const WEIGH = {
  name: 'weigh_interruption',
  description: 'Ask what the door would do with one thing: "knock" (worth interrupting the person now), "evening note" (tell them later, all at once) or "no person needed". Gives the worth, the price of a knock and the reason, or ok false with a reason. Changes nothing. Call it when someone only asks whether something is worth an interruption.',
  effect: 'read',
  inputSchema: {
    type: 'object', additionalProperties: false, required,
    properties: {
      ...THING,
      knocks_left: { type: 'integer', minimum: 0, maximum: 3, description: 'How many of today’s three interruptions the asking assistant still has. Leave it out if unknown.' },
    },
  },
};

export const BRING = {
  name: 'bring_to_the_door',
  description: `Bring one or more things to the door, all in one call, at most ${MOST}. The door's own rules decide which ones knock, and the page shows it at once. Call it only when the visitor asks to sort, bring or handle things. The visitor can undo it on the page. Returns each decision with its reason, or ok false with a reason.`,
  effect: 'write',
  inputSchema: {
    type: 'object', additionalProperties: false, required: ['things'],
    properties: { things: { type: 'array', minItems: 1, maxItems: MOST, items: {
      type: 'object', additionalProperties: false, required,
      properties: { ...THING, plan: { type: 'string', maxLength: 160, description: 'What will happen if the person says nothing, in one short sentence, such as "The seat goes to someone else." You cannot act for them.' } },
    } } },
  },
};

export const READ = {
  name: 'read_the_door',
  description: 'Read the door on this page: knocks left today and tomorrow, the price of a knock now, how many wasted knocks are on the jumper, and each thing brought today with its decision and reason. Changes nothing. Call it before answering about the door, and again in each turn that needs it: the visitor also uses the page.',
  effect: 'read',
  inputSchema: { type: 'object', additionalProperties: false, properties: {} },
};
