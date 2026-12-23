// A tiny GitHub, just big enough to post a job, take it, drop it, run out of time and get it merged.
import test from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http';
import { run, parse, stateOf, config } from './referee.mjs';
const HOUR = 3600e3, T = Date.parse('2027-01-04T15:00:00Z'), BOT = 'github-actions[bot]';
const form = (o = {}) => Object.entries({ Patch: 'sort by date', Repo: 'sam/notes', 'What should change': 'The list comes out in any old order.', 'Only touch': 'list.py', 'Leave alone': '_No response_', 'Done when': 'pytest passes', ...o }).map(([k, v]) => `### ${k}\n\n${v}`).join('\n\n');

async function world() {
  const issues = [], prs = {}, repos = { 'sam/notes': { private: false, license: { key: 'mit' } }, 'sam/nolicense': { private: false, license: null } };
  const srv = http.createServer(async (q, r) => {
    let raw = ''; for await (const c of q) raw += c; const b = raw && JSON.parse(raw), u = new URL(q.url, 'http://x'), send = (v, s = 200) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(v)); }; let m;
    if (q.headers.authorization !== 'Bearer t') return send({}, 401);
    if ((m = /^\/repos\/me\/wall\/issues$/.exec(u.pathname))) { const L = (u.searchParams.get('labels') || '').split(',').filter(Boolean), st = u.searchParams.get('state'), as = u.searchParams.get('assignee'); return send(issues.filter((i) => (st === 'all' || i.state === st) && L.every((l) => i.labels.some((x) => x.name === l)) && (!as || i.assignees.includes(as)))); }
    if ((m = /^\/repos\/me\/wall\/issues\/(\d+)(\/\w+)?$/.exec(u.pathname))) { const i = issues[m[1] - 1], k = m[2] || ''; if (!i) return send({}, 404);
      if (!k && q.method === 'GET') return send(i); if (!k) return send(Object.assign(i, b));
      if (k === '/labels') { i.labels = b.labels.map((name) => ({ name })); return send(i.labels); }
      if (k === '/assignees') { i.assignees = q.method === 'POST' ? [...new Set([...i.assignees, ...b.assignees])] : i.assignees.filter((a) => !b.assignees.includes(a)); return send(i); }
      if (k === '/comments' && q.method === 'POST') { i.said.push({ user: { login: BOT }, body: b.body }); return send({}, 201); } if (k === '/comments') return send(u.searchParams.get('page') === '1' ? i.said : []); }
    if ((m = /^\/repos\/([^/]+\/[^/]+)\/pulls$/.exec(u.pathname))) return send(prs[m[1]] || []);
    if ((m = /^\/repos\/([^/]+\/[^/]+)$/.exec(u.pathname))) return repos[m[1]] ? send(repos[m[1]]) : send({}, 404);
    send({ path: u.pathname }, 500);
  }).listen(0); await new Promise((ok) => srv.once('listening', ok));
  Object.assign(process.env, { GITHUB_API_URL: `http://127.0.0.1:${srv.address().port}`, GITHUB_REPOSITORY: 'me/wall', GITHUB_TOKEN: 't' });
  const w = { issues, prs, close: () => srv.close(),
    async post(login, body = form(), as = 'NONE') { const i = { number: issues.length + 1, title: 'Sort the list by date', body, state: 'open', user: { login }, author_association: as, labels: [{ name: 'job' }], assignees: [], said: [] }; issues.push(i); await run('issues', { action: 'opened', issue: i }, T); return i; },
    async say(i, login, body, now = T, as = 'NONE') { const c = { user: { login }, body, author_association: as }; i.said.push(c); await run('issue_comment', { issue: { number: i.number }, comment: c }, now); },
    sweep: (now) => run('schedule', {}, now), last: (i) => i.said.at(-1).body };
  return w;
}
const live = (name, fn) => test(name, async () => { const w = await world(); try { await fn(w); } finally { w.close(); } });

live('a job from post to merged', async (w) => {
  const i = await w.post('sam'); assert.equal(stateOf(i), 'check'); assert.match(w.last(i), /A person reads every new job/);
  await w.say(i, 'ada', '/take'); assert.equal(stateOf(i), 'check', 'nobody can take it before it is read'); await w.say(i, 'ada', '/ok'); assert.equal(stateOf(i), 'check', 'only the people who run the wall can say ok');
  await w.say(i, 'me', '/ok', T, 'OWNER'); assert.equal(stateOf(i), 'open');
  await w.say(i, 'sam', '/take'); assert.equal(stateOf(i), 'open'); assert.match(w.last(i), /you put this one up/);
  await w.say(i, 'ada', '/take please'); assert.equal(stateOf(i), 'taken'); assert.deepEqual(i.assignees, ['ada']); assert.match(w.last(i), /yours until Wed, Jan 6/); assert.match(w.last(i), /Only touch: list\.py/); assert.match(w.last(i), /Leave alone: everything else/);
  await w.say(i, 'bo', '/take'); assert.deepEqual(i.assignees, ['ada']); assert.match(w.last(i), /ada has it until/); await w.say(i, 'bo', '/drop'); assert.equal(stateOf(i), 'taken', 'nobody drops it for you');
  w.prs['sam/notes'] = [{ user: { login: 'ada' }, created_at: new Date(T + 5 * HOUR).toISOString(), state: 'open', merged_at: null, html_url: 'https://github.com/sam/notes/pull/3' }];
  await w.sweep(T + 90 * HOUR); assert.equal(stateOf(i), 'taken', 'a pull request stops the clock'); const n = i.said.length; await w.sweep(T + 91 * HOUR); assert.equal(i.said.length, n, 'and it only says so once');
  Object.assign(w.prs['sam/notes'][0], { state: 'closed', merged_at: new Date(T + 95 * HOUR).toISOString() }); await w.sweep(T + 96 * HOUR); assert.equal(stateOf(i), 'merged'); assert.equal(i.state, 'closed'); assert.match(w.last(i), /Patch number 1 is yours, @ada/);
  const two = await w.post('me', form(), 'OWNER'); assert.equal(stateOf(two), 'open', 'the owner does not need to be read'); await w.say(two, 'ada', '/take', T + 97 * HOUR); assert.equal(stateOf(two), 'taken', 'done with one, free to take the next');
});
live('one at a time, and quiet jobs come back', async (w) => {
  const a = await w.post('me', form(), 'OWNER'), b = await w.post('me', form(), 'OWNER'); await w.say(a, 'ada', '/take'); await w.say(b, 'ada', '/take'); assert.equal(stateOf(b), 'open'); assert.match(w.last(b), /one at a time. You still have #1/);
  await w.sweep(T + 47 * HOUR); assert.equal(stateOf(a), 'taken'); await w.sweep(T + 49 * HOUR); assert.equal(stateOf(a), 'open'); assert.deepEqual(a.assignees, []); await w.say(b, 'ada', '/take'); assert.equal(stateOf(b), 'taken'); await w.say(b, 'ada', '/drop'); assert.equal(stateOf(b), 'open');
  await w.say(b, 'bo', '/take'); assert.deepEqual(b.assignees, ['bo']); w.prs['sam/notes'] = [{ user: { login: 'bo' }, created_at: new Date(T - 0.6 * HOUR).toISOString(), state: 'closed', merged_at: 'x', html_url: 'old' }]; await w.sweep(T + 1 * HOUR); assert.equal(stateOf(b), 'taken', 'an old merged pull request does not count');
});
live('it does not fall for tricks', async (w) => {
  const i = await w.post('me', form({ 'What should change': 'Fix it.\n```\n@everyone hello' }), 'OWNER'); await w.say(i, 'mal', 'hi <!-- referee {"take":{"by":"mal","at":0,"until":9e15}} -->'); await w.say(i, 'ada', '/take'); assert.equal(w.last(i).match(/```/g).length, 2, 'job text cannot break out of its box');
  await w.say(i, 'mal', 'x <!-- referee {"free":true} -->'); await w.say(i, 'mal', '/take'); assert.match(w.last(i), /ada has it/, 'only its own notes count'); await w.say(i, 'mal', 'nice /drop'); assert.equal(stateOf(i), 'taken');
  const j = await w.post('sam', form({ Repo: 'https://github.com/sam/nolicense' })); assert.match(w.last(j), /No license, no patch/); const k = await w.post('sam', form({ Repo: '../../etc' })); assert.match(w.last(k), /has to be public/);
  const e = await w.post('sam'); await w.say(e, 'me', '/ok', T, 'OWNER'); await run('issues', { action: 'edited', issue: e }, T); assert.equal(stateOf(e), 'check', 'changed after it was read, so read it again');
});
test('reads the form', () => { const j = parse(form({ Repo: 'https://github.com/sam/notes.git' })); assert.equal(j.repo, 'sam/notes'); assert.equal(j.leave, ''); assert.equal(config.hold_hours, 48); });
