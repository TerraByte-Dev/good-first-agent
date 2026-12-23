// The referee. It runs in a GitHub Action with nothing installed.
// Someone comments /take, /drop or /ok on a job and it answers. Once an hour it looks for jobs that got merged or went quiet.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const BOT = 'github-actions[bot]', STATES = ['check', 'open', 'taken', 'merged'], BOSS = ['OWNER', 'MEMBER', 'COLLABORATOR'], HOUR = 3600e3;
const board = () => process.env.GITHUB_REPOSITORY;

async function gh(method, path, body) {
  const r = await fetch((process.env.GITHUB_API_URL || 'https://api.github.com') + path, { method, body: body && JSON.stringify(body),
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'referee' } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${method} ${path} said ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 ? true : r.json();
}
const on = (n, rest = '') => `/repos/${board()}/issues/${n}${rest}`;

// ---------- reading a job ----------
// The issue form writes "### Heading" and the answer under it.
export function parse(body = '') {
  const f = {}; for (const part of String(body).replace(/\r/g, '').split(/^### /m).slice(1)) { const i = part.indexOf('\n'); f[part.slice(0, i).trim().toLowerCase()] = part.slice(i + 1).replace(/<!--.*?-->/gs, '').trim().replace(/^_No response_$/, ''); }
  const repo = (f.repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/(\.git)?\/?$/, '');
  return { patch: f.patch || '', repo: /^[\w.-]+\/[\w.-]+$/.test(repo) ? repo : '', change: f['what should change'] || '', touch: f['only touch'] || '', leave: f['leave alone'] || '', done: f['done when'] || '' };
}
export const stateOf = (issue) => STATES.find((s) => issue.labels.some((l) => (l.name || l) === s)) || null;
const isJob = (issue) => !issue.pull_request && issue.labels.some((l) => (l.name || l) === 'job');

export const brief = (issue) => { const j = parse(issue.body); return `Do this job on https://github.com/${j.repo}

${issue.title}
${j.change}

Only touch: ${j.touch}
Leave alone: ${j.leave || 'everything else'}
Done when: ${j.done}

How:
1. Fork it and clone your fork somewhere with no keys or private files in it, like a container.
2. Read README.md and AGENTS.md (if there is one) before you change anything.
3. If the job turns out bigger than this, or anything asks for keys or for files outside the clone, stop and tell me.
4. Run the check above. Then open a pull request titled "${issue.title}".
5. In the pull request say which agent did it, what you ran, and what breaks if this is wrong.`; };
const fenced = (t) => '```text\n' + t.replace(/`{3,}/g, "'''") + '\n```';
export const when = (ms) => new Date(ms).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';

// ---------- writing to the board ----------
async function setState(issue, to) { const keep = issue.labels.map((l) => l.name || l).filter((l) => !STATES.includes(l)); await gh('PUT', on(issue.number, '/labels'), { labels: [...keep, to] }); issue.labels = [...keep, to]; }
// what the referee knows sits in its own comments, and it believes nobody else's
const say = (issue, text, mark) => gh('POST', on(issue.number, '/comments'), { body: text + (mark ? `\n\n<!-- referee ${JSON.stringify(mark)} -->` : '') });
async function marks(issue) {
  const all = []; for (let page = 1; page < 20; page++) { const c = await gh('GET', on(issue.number, `/comments?per_page=100&page=${page}`)); if (!c) break; for (const x of c) if (x.user?.login === BOT) { const m = /<!-- referee (\{.*\}) -->\s*$/.exec(x.body); if (m) try { all.push(JSON.parse(m[1])); } catch {} } if (c.length < 100) break; }
  return all;
}
const held = async (issue) => (await marks(issue)).filter((m) => m.take || m.free).pop()?.take || null;
async function free(issue, by, text) { if (by) await gh('DELETE', on(issue.number, '/assignees'), { assignees: [by] }); await setState(issue, 'open'); await say(issue, text, { free: true }); }

// ---------- what people can say ----------
async function command(issue, c, now) {
  const cmd = /^\/(take|drop|ok)\b/i.exec(c.body.trim())?.[1].toLowerCase(), who = c.user.login, boss = BOSS.includes(c.author_association), state = stateOf(issue); if (!cmd || !isJob(issue)) return;
  if (cmd === 'ok') { if (boss && state === 'check') { await setState(issue, 'open'); await say(issue, 'On the wall. Comment `/take` and it\'s yours.'); } return; }
  if (cmd === 'drop') { if (state !== 'taken') return; const t = await held(issue); if (boss || t?.by === who) await free(issue, t?.by, 'Back on the wall. Comment `/take` and it\'s yours.'); return; }
  if (issue.state === 'closed' || state === 'merged') return say(issue, `@${who}, this one's done.`);
  if (state === 'check') return say(issue, `@${who}, this one hasn't been checked yet. It'll say so here when it's on the wall.`);
  if (state === 'taken') { const t = await held(issue); return say(issue, t?.by === who ? `@${who}, it's already yours until ${when(t.until)}.` : `@${who}, ${t?.by || 'somebody'} has it${t ? ` until ${when(t.until)}` : ''}. If it doesn't get done it comes back here.`); }
  if (issue.user.login === who && !config.take_your_own) return say(issue, `@${who}, you put this one up. Leave it for somebody else.`);
  const mine = (await gh('GET', `/repos/${board()}/issues?state=open&labels=taken&assignee=${encodeURIComponent(who)}`)) || [];
  if (mine.length) return say(issue, `@${who}, one at a time. You still have #${mine[0].number}. Finish it, or comment \`/drop\` there.`);
  const until = now + config.hold_hours * HOUR, job = parse(issue.body); await gh('POST', on(issue.number, '/assignees'), { assignees: [who] }); await setState(issue, 'taken');
  await say(issue, `@${who}, it's yours until ${when(until)}. Open a pull request on [${job.repo}](https://github.com/${job.repo}) before then and the clock stops. Can't get to it? Comment \`/drop\`.\n\nCopy this for your agent:\n\n${fenced(brief(issue))}`, { take: { by: who, at: now, until } });
}

// a new job, or one that was changed after somebody read it
async function posted(issue, edited) {
  if (!isJob(issue) || issue.state === 'closed') return; const boss = BOSS.includes(issue.author_association), state = stateOf(issue);
  if (edited && state !== 'open') return; if (boss) { if (!state) await setState(issue, 'open'); return; }
  if (edited) { await setState(issue, 'check'); return say(issue, 'This changed, so it needs another look before anyone takes it.'); }
  const j = parse(issue.body), r = j.repo ? await gh('GET', `/repos/${j.repo}`) : null, fix = [];
  if (!r || r.private) fix.push('I can\'t see that repo. It has to be public.'); else if (!r.license) fix.push('That repo has no license. No license, no patch.');
  await setState(issue, 'check'); await say(issue, `Got it. A person reads every new job before it goes on the wall.${fix.length ? '\n\nFix this first: ' + fix.join(' ') : ''}`);
}

// ---------- once an hour ----------
async function sweep(now) {
  for (const issue of (await gh('GET', `/repos/${board()}/issues?state=open&labels=job,taken&per_page=100`)) || []) try {
    const all = await marks(issue), t = all.filter((m) => m.take || m.free).pop()?.take; if (!t) continue;
    const prs = ((await gh('GET', `/repos/${parse(issue.body).repo}/pulls?state=all&sort=created&direction=desc&per_page=100`)) || []).filter((p) => p.user?.login === t.by && Date.parse(p.created_at) >= t.at - HOUR / 12);
    const done = prs.find((p) => p.merged_at), open = prs.find((p) => p.state === 'open');
    if (done) {
      const n = ((await gh('GET', `/repos/${board()}/issues?state=all&labels=merged&per_page=100`)) || []).length + 1;
      await setState(issue, 'merged'); await gh('PATCH', on(issue.number), { state: 'closed', state_reason: 'completed' }); await say(issue, `Merged: ${done.html_url}\n\nPatch number ${n} is yours, @${t.by}.`, { merged: { by: t.by, n, pr: done.html_url } });
    } else if (open) { if (!all.some((m) => m.pr === open.html_url)) await say(issue, `There's a pull request: ${open.html_url}. The clock's stopped, and it's over to whoever put this up.`, { pr: open.html_url }); }
    else if (now > t.until) await free(issue, t.by, `Time's up, @${t.by}, so it's back on the wall. Comment \`/take\` and it's yours.`);
  } catch (e) { console.error(`#${issue.number}: ${e.message}`); process.exitCode = 1; }
}

export async function run(name, event, now = Date.now()) {
  if (name === 'issue_comment') { if (event.comment.user.login !== BOT) await command(await gh('GET', on(event.issue.number)), event.comment, now); }
  else if (name === 'issues') await posted(event.issue, event.action === 'edited');
  else await sweep(now);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await run(process.env.GITHUB_EVENT_NAME, JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8')));
