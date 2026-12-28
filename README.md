# Three Knocks

**[Open the door](https://mhdryn121.github.io/three-knocks/)** (nothing to install, and no AI key needed to try it)

Every website is getting its own assistant, and every one of them will want your attention. Three Knocks is an assistant that starts the day with three chances to interrupt you and has to earn each one back. Any other agent site can ask it first: *is this worth interrupting my visitor for?*

- **Worth it:** it gets the knock back, and one mistake is unpicked from its jumper.
- **Not worth it:** it loses a knock tomorrow, and the mistake is knitted into its jumper.
- **Everything else** waits for one evening note, or needs no person at all.

![The assistant at the door in its jumper, with a knock waiting for an answer](screenshot.jpg)

## Why

An AI agent helped me enter a contest. It kept stopping to ask me things, and we missed the deadline. The questions weren't the problem. The problem was that asking cost the agent nothing. So this one pays.

On an open agentic web that problem multiplies: dozens of sites, each with an agent, each with "just one question". A shared, cheap way to say "not now" has to exist before that happens.

## Who may do what

| | Talks with you | Scores things | Can make the door knock | Can say a knock was worth it |
|---|---|---|---|---|
| `three_knocks_assistant` | yes | no | no | no |
| `doorkeeper` | no | yes | only if the rules agree | no |
| Fixed rules ([`doorman.js`](public/doorman.js)) | no | no | decides | no |
| You | | | | **yes, only you** |

The agent that wants your attention doesn't get to say how important it is, and no agent marks its own homework. This isn't only written in their instructions: each agent simply has no tool for the rest. See [`three_knocks.hocon`](public/three_knocks.hocon).

## How it decides

A knock has a price. It rises as knocks run out and falls as the evening comes, because a knock you don't use today is worth nothing tonight. The price is worked out backwards from the evening: what could still come up today, and what would a knock be worth then? In a test over 4,000 simulated days this does at least as well as every fixed threshold tried.

A thing knocks only when waiting for the evening note would cost you more than the knock. After three days the door uses your own history, and it learns which kinds of things you don't want to hear about. An emergency can borrow a knock from tomorrow, also at night.

The idea of limiting an agent's interruptions isn't new: see [Ask Less, Ask Better](https://arxiv.org/pdf/2610.24411). The parts added here are the changing price, earning knocks back, sharing the door between sites, and the jumper.

## Use it from your own agent site

Three Knocks follows the [open agentic web specification](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md).

1. Add `https://mhdryn121.github.io/three-knocks/three_knocks` to your agent's `tools`.
2. Add `https://mhdryn121.github.io` to `allowed_peers` in your `agent-manifest.json`.
3. Tell your agent: *Before you interrupt the visitor with a question they didn't ask for, ask Three Knocks whether it is worth it, and follow the answer.*

Your agent gets a verdict (`knock`, `evening note` or `no person needed`), the price and the reason. It runs in your visitor's browser on their key, uses a normal day at a fresh door, and never sees what a visitor keeps on this page. The visitor is asked once before your site contacts this one and can allow it for the visit.

To avoid even that question, copy [`doorman.js`](public/doorman.js). It has no dependencies:

```js
import { weigh } from './doorman.js';
weigh({ stakes: 1 }, 12).verdict;            // 'evening note': "Would you like our newsletter?" at noon
weigh({ stakes: 8, hours: 1 }, 12).verdict;  // 'knock': "Your seat is gone in an hour"
```

## Run it and change it

It is a static site: any web server will do for the folder `public/`. To let other sites call your local copy, use the server from the [agentic-web repository](https://github.com/cognizant-ai-labs/agentic-web):

```shell
git clone https://github.com/cognizant-ai-labs/agentic-web ../agentic-web
node ../agentic-web/skills/agentify-website/scripts/serve_site.mjs public --port 8080
npm test        # the rules, the door and the agents' permissions
npm run build   # after changing three_knocks.hocon or agent-manifest.json
```

| File | What it is |
|---|---|
| `public/doorman.js` | The rules |
| `public/door.js` | Your own door, kept in your browser |
| `public/three_knocks.hocon` | The two agents. The build turns it into `three_knocks.network.json` |
| `public/actions.js`, `site-actions.js` | What this page's agents can do |
| `public/bridge/bridge-actions.js` | The one thing other sites' agents can do |
| `public/runtime/` | The reference browser runtime from the agentic-web repository, unchanged ([Apache-2.0](public/runtime/LICENSE.txt)) |

## Limits

- The scores come from an AI model, so they can be wrong. The buttons are how you correct them.
- The assistant sends your messages, and what is at your door, to the AI provider you choose. Leave out anything private.
- The door can't watch your inbox or remind you later. It sorts what you or your assistant bring.
- Another site's agent has to choose to ask. Nothing can force it to.
- Each calling site starts from a normal day. Sharing one budget across every site would mean tracking people between sites, so it doesn't.

MIT license, except `public/runtime/`.
