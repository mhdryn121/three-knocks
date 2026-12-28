// What this page's own assistant can do at the door. There is no action for "worth it" or "not worth it": only the person can say that.
import { door } from './door.js';
import { READ, BRING, WEIGH, thing } from './actions.js';

export function registerActions(actions) {
  actions.register({ ...READ, execute: () => door.read() });
  actions.register({ ...BRING, execute: ({ things }) => door.bring(things.map(thing)) });
  actions.register({ ...WEIGH, execute: ({ hour, knocks_left, ...rest }) => door.weigh({ ...thing(rest), hour, knocks_left }) });
}
