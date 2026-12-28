# Three Knocks

**[Try the demo](https://mhdryn121.github.io/three-knocks/)** (one minute, nothing to install)

A personal agent that starts each day with three chances to interrupt you, and has to earn each one back.

It lives on a Fly.io Sprite and reads your GitHub notifications through a Sprites connector. Most of them it handles or saves for one evening note. When something can't wait, it knocks: it opens an issue in a private repository of yours, says why now, and says what it will do if you don't answer.

- 👍 **Worth it:** it gets the knock back, and one mistake is unpicked from its jumper.
- 👎 **Not worth it:** it loses a knock tomorrow, and the mistake is knitted into its jumper.
- **No answer for two hours:** it follows its own plan.

![The assistant at the door in a very ugly jumper, after three knocks that were not worth it](screenshot.jpg)

## Why

An AI agent helped me enter a contest. It kept stopping to ask me things, and we missed the deadline. The questions weren't the problem. The problem was that asking cost the agent nothing. So this one pays.

## How it decides

1. **What would waiting cost?** Stakes from 0 to 10, multiplied by how much is lost if you only read about it in the evening note.
2. **What is a knock worth right now?** The agent works backwards from the evening to find what each remaining knock is worth if it saves it. Knocks are dear in the morning and when few are left, and cheaper near the evening. After three days it uses your own history instead of its starting guess.
3. It knocks only if 1 is more than 2.

It also learns which kinds of question you turn down, and asks those less. With no knocks left, only an emergency gets through, on credit from tomorrow.

The idea of limiting an agent's interruptions isn't new: see [Ask Less, Ask Better](https://arxiv.org/pdf/2610.24411). The parts added here are the changing price, earning knocks back, and the jumper. All of it is in [`public/doorman.js`](public/doorman.js), and the demo page runs that same file.

## How it uses Sprites

| Feature | Use |
|---|---|
| GitHub connector | Reads notifications, opens and closes the knock issues, reads your 👍 or 👎. The code never holds a token. |
| Two services on one Sprite | `http` is the public demo with made-up days. `door` is the real page, private to you. The demo has no access to your data. |
| Disk that lasts | The agent's memory is one file, written so that going to sleep halfway can't damage it. |
| Sleep and wake | It sleeps when nobody needs it. A small GitHub Action rings the public page to wake it. |
| OpenRouter connector (optional) | A model can adjust a score by up to 3 points. It can never choose an action, so a notification that gives it orders gets nowhere. |

## Set it up

You need a Fly.io account and a private GitHub repository for the knocks, such as `you/knocks`.

1. In the Sprites dashboard, add the **GitHub** connector and give your Sprite access to it.
2. Inside the Sprite (Sprites 2, Node 20 or newer, nothing else to install):

   ```sh
   git clone https://github.com/YOU/three-knocks && cd three-knocks
   npm test
   sprite-env service register http --port 8080 --protocol http --cwd "$PWD" -- node server.js --demo
   sprite-env service register door --port 3000 --protocol http --cwd "$PWD" \
     --env KNOCKS_REPO=you/knocks --env TZ=America/New_York -- node server.js
   ```

3. From your computer, make only the demo public: `fly sprites config update -o YOUR-ORG YOUR-SPRITE --url-auth public`
4. To be told about knocks by email or phone, turn on updates about your own activity in your GitHub notification settings, because the knocks are opened in your name.
5. To wake the Sprite on a schedule, set the repository variable `SPRITE_URL` to the public address.

Try the demo without a Sprite: `npm run demo`, then open http://localhost:8080.

The demo page also runs on any plain web host, because the made-up days are played in the browser. `.github/workflows/pages.yml` puts a copy on GitHub Pages, so the demo stays up when the Sprite doesn't.

| Setting | Meaning |
|---|---|
| `KNOCKS_REPO` | Where it knocks. Required. |
| `KNOCKS_MARK_READ=1` | Let it mark handled notifications as read. Off by default. |
| `KNOCKS_MODEL` | An OpenRouter model name. Off by default, because models can cost money. |

## What it can and can't do

It opens and closes issues in the one repository you name. It never replies to people, merges, deletes or pays. "Handled" means logged, and marked as read if you allow it.

Built with Claude Code during Hack-mas 2026. MIT licence.
