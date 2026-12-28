import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { Doorman, freshState, FULL, NOTE } from '../public/doorman.js';
import { judge } from './judge.js';

const PATIENCE = 2; // hours a knock waits for an answer before the agent follows its own plan

/** Reads your GitHub notifications, decides which deserve a knock, and knocks by opening an issue in your own repository. */
export class Agent {
  constructor({ github, repo, file, now = () => new Date(), judging = {}, markRead = false }) {
    Object.assign(this, { github, repo, file, now, judging, markRead });
    let saved = null; try { saved = JSON.parse(readFileSync(file, 'utf8')); } catch { /* first run */ }
    this.memory = saved ?? { door: freshState(), seen: {}, noteSent: null };
    this.door = new Doorman(this.memory.door);
  }

  save() {
    mkdirSync(path.dirname(this.file), { recursive: true });
    writeFileSync(this.file + '.new', JSON.stringify(this.memory));
    renameSync(this.file + '.new', this.file); // a Sprite can go to sleep at any moment, so never leave half a file
  }

  /** One round: morning, answers, new arrivals, evening note. Rounds never overlap. */
  tick() { return this.round = (this.round ?? Promise.resolve()).catch(() => {}).then(() => this.work()); }

  async work() {
    const now = this.now(), hour = now.getHours() + now.getMinutes() / 60, day = dayOf(now);
    this.door.startDay(day);
    await this.readAnswers(now);
    for (const thread of await this.github('GET', '/notifications?per_page=50')) {
      if (thread.repository?.full_name === this.repo || this.memory.seen[thread.id] === thread.updated_at) continue;
      const matter = { id: `${thread.id}@${thread.updated_at}`, repo: thread.repository?.full_name, link: linkTo(thread), ...await judge(thread, this.judging) };
      const m = this.door.receive(matter, hour);
      if (m.state === 'open') {
        try { await this.knock(m, now); } catch (e) { this.takeBack(m); this.save(); throw e; }
      }
      this.memory.seen[thread.id] = thread.updated_at;
      this.save(); // after each one, so a restart never knocks twice for the same thing
      if (m.state === 'handled' && this.markRead) await this.github('PATCH', `/notifications/threads/${thread.id}`);
    }
    if (hour >= NOTE && this.memory.noteSent !== day) await this.sendNote(day);
    this.save();
  }

  async knock(m, now) {
    const { knocks } = this.door.state, nth = FULL - knocks;
    const issue = await this.github('POST', `/repos/${this.repo}/issues`, {
      title: `Knock ${m.borrowed ? 'on credit' : `${nth} of ${FULL}`}: ${m.title}`,
      body: [`**${m.repo}** (${m.link})`, m.why, `**If you say nothing:** ${m.plan}`,
        'React 👍 if this was worth knocking for. I get the knock back.\nReact 👎 if it wasn’t. I lose one tomorrow, and it goes on the sweater.'].join('\n\n'),
    });
    m.issue = issue.number; m.link ??= issue.html_url; m.until = now.getTime() + PATIENCE * 3600e3;
  }

  /** GitHub refused the knock, so it never happened. The next round tries again. */
  takeBack(m) {
    const s = this.door.state;
    s.matters.splice(s.matters.indexOf(m), 1);
    if (m.borrowed) s.tomorrow++; else s.knocks++;
  }

  async readAnswers(now) {
    for (const m of this.door.state.matters.filter((x) => x.state === 'open')) {
      const { reactions = {} } = await this.github('GET', `/repos/${this.repo}/issues/${m.issue}`);
      const answer = reactions['-1'] ? 'waste' : reactions['+1'] ? 'worth' : now.getTime() > m.until ? 'silent' : null;
      if (answer) await this.answer(m.id, answer);
    }
  }

  async answer(id, answer) {
    const m = this.door.answer(id, answer);
    if (!m) return null;
    this.save();
    await this.github('PATCH', `/repos/${this.repo}/issues/${m.issue}`, { state: 'closed' });
    return m;
  }

  async sendNote(day) {
    const { matters } = this.door.state, sum = this.door.summary();
    const list = (state) => matters.filter((m) => m.state === state).map((m) => `- [${plain(m.title)}](${m.link}) in ${m.repo}`).join('\n') || '- Nothing';
    const issue = await this.github('POST', `/repos/${this.repo}/issues`, {
      title: `Under the door, ${day}: ${sum.all} things came up, I knocked ${sum.knocked} times`,
      body: `### These can wait, but they need you\n${list('noted')}\n\n### I handled these\n${list('handled')}`,
    });
    this.memory.noteSent = day; this.save();
    await this.github('PATCH', `/repos/${this.repo}/issues/${issue.number}`, { state: 'closed' });
  }
}

const dayOf = (d) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-');
const plain = (s) => s.replace(/[[\]\\`<>@]/g, ' ');
const linkTo = (t) => String(t.subject?.url ?? t.repository?.html_url ?? '').replace('https://api.github.com/repos/', 'https://github.com/').replace('/pulls/', '/pull/');
