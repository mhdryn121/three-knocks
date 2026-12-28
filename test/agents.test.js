// Runs the published agents with the page's real runtime and a scripted model. No AI provider is called.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkSchema, validateData } from '../public/runtime/actions.js';
import { AgentNetwork, validateNetwork } from '../public/runtime/kernel.js';
import { registerActions } from '../public/site-actions.js';
import { registerActions as registerShared } from '../public/bridge/bridge-actions.js';
import { door } from '../public/door.js';

const json = async (name) => JSON.parse(await readFile(new URL(`../public/${name}`, import.meta.url), 'utf8'));
const collect = (register) => { const found = {}; register({ register: (a) => { found[a.name] = a; } }); return found; };
const own = collect(registerActions), shared = collect(registerShared);
const network = await json('three_knocks.network.json'), manifest = await json('agent-manifest.json');
const tools = Object.fromEntries(network.tools.filter((t) => t.instructions).map((t) => [t.name, t.tools]));

test('the published files belong together', () => {
  assert.deepEqual(Object.keys(own).sort(), [...manifest.actions.agentTools].sort());
  assert.equal(manifest.networks[0].front_man, network.tools[0].name);
  assert.deepEqual(manifest.networks[0].sample_queries, network.metadata.sample_queries);
});

test('the one that talks to you cannot knock, and nobody can grade a knock', () => {
  assert.deepEqual(tools.three_knocks_assistant, ['doorkeeper', 'website_read_the_door']);
  assert.ok(!tools.doorkeeper.includes('website_read_the_door'));
  for (const action of Object.values(own)) assert.doesNotMatch(JSON.stringify(Object.keys(action.inputSchema.properties)), /answer|worth|waste|grade/);
});

test('other sites get one read, open to all, that keeps nothing', async () => {
  assert.deepEqual(Object.keys(shared), ['weigh_interruption']);
  const { effect, availability, callerOrigins, execute, inputSchema } = shared.weigh_interruption;
  assert.deepEqual([effect, availability, callerOrigins], ['read', 'bridge', ['*']]);
  assert.deepEqual(inputSchema, own.weigh_interruption.inputSchema);
  const before = JSON.stringify(door.state);
  const seat = { what: 'The seat is gone in an hour without a passport number', kind: 'travel', stakes: 8, hours_until_too_late: 1, needs_person: true };
  assert.equal((await execute({ ...seat, hour: 12 })).verdict, 'knock');
  assert.equal((await execute({ ...seat, hour: 12, knocks_left: 0 })).verdict, 'evening note');
  assert.equal((await execute({ what: 'Newsletter?', kind: 'shopping', stakes: 1, needs_person: true, hour: 12 })).verdict, 'evening note');
  assert.equal(JSON.stringify(door.state), before);
});

test('the runtime accepts the network and every action', () => {
  validateNetwork(new AgentNetwork(network, 'three_knocks'));
  for (const action of [...Object.values(own), ...Object.values(shared)]) checkSchema(action.inputSchema);
  const leak = { what: 'A leak', kind: 'home', stakes: 8, needs_person: true };
  validateData(own.bring_to_the_door.inputSchema, { things: [leak] });
  for (const bad of [{ things: [] }, { things: [{ ...leak, stakes: 11 }] }, { things: [{ ...leak, kind: 'gossip' }] }, { things: [{ ...leak, answer: 'worth' }] }]) {
    assert.throws(() => validateData(own.bring_to_the_door.inputSchema, bad));
  }
});

test('what the assistant brings shows up at the same door the page uses', () => {
  let drawn = 0; door.changed = () => { drawn++; };
  const done = own.bring_to_the_door.execute({ things: [{ what: 'The boiler is leaking', kind: 'home', stakes: 8, hours_until_too_late: 2, needs_person: true, plan: 'I’d turn off the water.' }] });
  assert.equal(done.decided[0].decision, 'knock');
  assert.equal(own.read_the_door.execute({}).things_today[0].what, 'The boiler is leaking');
  assert.equal(drawn, 1);
});
