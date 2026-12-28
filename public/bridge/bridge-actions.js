// What any other site's assistant may ask: "is this worth interrupting my visitor for?" It runs in a hidden frame here,
// uses a normal day at a fresh door, and never touches what a visitor keeps on the page.
import { Door } from '../door.js';
import { WEIGH, thing } from '../actions.js';

export function registerActions(actions) {
  actions.register({
    ...WEIGH, availability: 'bridge', callerOrigins: ['*'],
    execute({ hour, knocks_left, ...rest }) {
      const now = new Date();
      return new Door().weigh({ ...thing(rest), hour: hour ?? now.getHours() + now.getMinutes() / 60, knocks_left });
    },
  });
}
