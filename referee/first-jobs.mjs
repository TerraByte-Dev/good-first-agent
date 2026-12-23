// Puts the nine jobs in jobs.json on the board, once. It skips any that are already there. Needs gh, signed in.
import { execFileSync } from 'node:child_process'; import { readFileSync } from 'node:fs';
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')), { board, owner } = read('../config.json'), jobs = read('../jobs.json');
const gh = (path, body) => JSON.parse(execFileSync('gh', ['api', path, ...(body ? ['--input', '-'] : [])], { input: body && JSON.stringify(body), encoding: 'utf8' }));
const there = gh(`repos/${board}/issues?labels=job&state=all&per_page=100`).map((i) => i.body || '');
for (const j of jobs) {
  if (there.some((b) => b.includes(`<!-- art:${j.patch} -->`))) { console.log('already up:', j.title); continue; }
  const body = Object.entries({ Patch: `${j.title}\n<!-- art:${j.patch} -->`, Repo: `${owner}/${j.repo}`, 'What should change': j.why, 'Only touch': j.touch.join(', '), 'Leave alone': j.leave, 'Done when': j.done }).map(([k, v]) => `### ${k}\n\n${v}`).join('\n\n');
  console.log(`#${gh(`repos/${board}/issues`, { title: j.title, body, labels: ['job'] }).number}`, j.title);
}
