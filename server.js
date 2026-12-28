import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { Agent } from './lib/agent.js';
import { connect } from './lib/github.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const ROUND = 5 * 60 * 1000;

/** Without an agent this only serves the demo page, so the public service has nothing private to give away. */
export function createServer(agent = null) {
  return http.createServer(async (req, res) => {
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'" });
      res.end(body);
    };
    try {
      const url = new URL(req.url, 'http://door');
      if (url.pathname === '/api/state' && req.method === 'GET') {
        return agent ? send(200, JSON.stringify({ door: agent.door.state, trouble: agent.trouble ?? null })) : send(200, JSON.stringify({ demo: true }));
      }
      if (url.pathname === '/api/answer' && req.method === 'POST' && agent) {
        const from = req.headers.origin && new URL(req.headers.origin).host;
        if (from !== req.headers.host || !req.headers['content-type']?.startsWith('application/json')) return send(403, '{}');
        let text = ''; for await (const part of req) { text += part; if (text.length > 2000) return send(413, '{}'); }
        const { id, answer } = JSON.parse(text);
        if (!['worth', 'waste'].includes(answer)) return send(400, '{}');
        return send(await agent.answer(id, answer) ? 200 : 404, '{}');
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, '{}');
      const file = path.join(PUBLIC, path.normalize(url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
      const type = TYPES[path.extname(file)];
      if (!file.startsWith(PUBLIC + path.sep) || !type) return send(404, 'Not found', 'text/plain');
      return send(200, await readFile(file), type);
    } catch (e) {
      if (e.code !== 'ENOENT') console.error(e.message);
      return send(e.code === 'ENOENT' ? 404 : e instanceof SyntaxError || e instanceof URIError ? 400 : 502, 'That did not work.', 'text/plain');
    }
  });
}

async function openDoor() {
  const repo = process.env.KNOCKS_REPO;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '')) throw new Error('Set KNOCKS_REPO to a private repository of yours, like you/knocks. I knock by opening issues there.');
  const model = process.env.KNOCKS_MODEL; // off unless you name one, because models cost money
  const agent = new Agent({
    repo, github: await connect('github'), markRead: process.env.KNOCKS_MARK_READ === '1',
    judging: model ? { model, ask: await connect('openrouter') } : {},
    file: path.join(process.env.KNOCKS_HOME ?? path.join(os.homedir(), '.three-knocks'), 'state.json'),
  });
  const round = () => agent.tick().then(() => { agent.trouble = null; }, (e) => { agent.trouble = e.message; console.error('Round failed:', e.message); });
  setInterval(round, ROUND);
  round();
  return agent;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const demo = process.argv.includes('--demo'), port = Number(process.env.PORT ?? (demo ? 8080 : 3000));
  try {
    createServer(demo ? null : await openDoor()).listen(port, '0.0.0.0', () => console.log(`Three Knocks ${demo ? 'demo' : 'door'} on port ${port}`));
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
