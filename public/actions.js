// What the door can be asked, described once for this page's assistant and for other sites' assistants.
import { KINDS, MOST } from './door.js';

const THING = {
  what: { type: 'string', minLength: 1, maxLength: 160, description: 'What it is, in the person’s own words, with any deadline. Leave out names, emails and numbers that identify someone.' },
  kind: { type: 'string', enum: KINDS, description: 'The nearest kind.' },
  stakes: { type: 'number', minimum: 0, maximum: 10, description: 'What is lost if the person never hears of it. 0 nothing, 2 a small annoyance, 4 an hour or a little money, 6 a day or real money, 8 lasting harm to money, work or a relationship, 10 danger.' },
  hours_until_too_late: { type: 'number', minimum: 0, maximum: 8760, description: 'Hours from now until hearing of it no longer helps. Leave it out when there is no deadline.' },
  needs_person: { type: 'boolean', description: 'True only when a choice or act of this very person is needed. False when an assistant could simply do it or drop it.' },
};
const required = ['what', 'kind', 'stakes', 'needs_person'];

export const thing = ({ what, kind, stakes, hours_until_too_late: hours = null, needs_person: human, plan }) => ({ title: what, kind, stakes, hours, human, plan });

export const WEIGH = {
  name: 'weigh_interruption',
  description: 'Ask what the door would do with one thing: "knock" (worth interrupting the person now), "evening note" (tell them later, all at once) or "no person needed". Gives the worth, the price of a knock and the reason. Changes nothing. Call it when someone only asks whether something is worth an interruption.',
  effect: 'read',
  inputSchema: {
    type: 'object', additionalProperties: false, required,
    properties: {
      ...THING,
      hour: { type: 'number', minimum: 0, maximum: 23.99, description: 'The person’s local hour, such as 14.5. Leave it out to use their clock.' },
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
      properties: { ...THING, plan: { type: 'string', maxLength: 160, description: 'What you suggest if the person stays silent, in one short sentence.' } },
    } } },
  },
};

export const READ = {
  name: 'read_the_door',
  description: 'Read the door on this page: knocks left today and tomorrow, the price of a knock now, how many wasted knocks are on the jumper, and each thing brought today with its decision and reason. Changes nothing. Call it before answering about the door, and again in each turn that needs it: the visitor also uses the page.',
  effect: 'read',
  inputSchema: { type: 'object', additionalProperties: false, properties: {} },
};
