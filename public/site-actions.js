// What this page's own assistant can do at the door. There is no action for "worth it" or "not worth it": only the person can say that.
import { door } from './door.js';
import { READ, BRING, WEIGH, thing } from './actions.js';

export function registerActions(actions) {
  actions.register({ ...READ, execute: () => door.read() });
  actions.register({ ...BRING, execute({ things }) { const clock = door.clock(); return door.bring(things.map((t) => thing(t, clock))); } });
  actions.register({ ...WEIGH, execute: ({ knocks_left, ...said }) => door.weigh({ ...thing(said, door.clock()), knocks_left }) });
}
