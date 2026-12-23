import { drawPeel, span, clamp } from './peel.js';
import { paint, onto, lanes } from './paint.js';
import * as sound from './sound.js';
import { machine } from './sew.js';

const $ = (s, r = document) => r.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const { config, jobs } = globalThis.DATA, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dpr = Math.min(2, Math.max(1, devicePixelRatio || 1)), hand = $('#hand'), g = hand.getContext('2d'), root = document.documentElement;
const C = { gold: '#ffb400', green: '#04714a', pink: '#ff8fc0', ink: '#17161a', cream: '#fff0d2' }, HOOKS = ['#17161a', '#8d8a96'];
let W = innerWidth, H = innerHeight;

// ---------- the loop ----------
const live = new Set(); let frame = 0, last = 0;
function tick(t) { frame = 0; const dt = Math.min(0.04, (t - last) / 1000 || 0.016); last = t; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); let gone = false; for (const s of [...live].sort((a, b) => a.z - b.z)) if (s.step(dt, t) === false) { live.delete(s); gone = true; } if (live.size || (gone && !big)) go(); }
function go() { if (!frame) { frame = requestAnimationFrame(tick); } }
function add(s) { live.add(s); go(); }
function sizeHand() { W = innerWidth; H = innerHeight; hand.width = Math.round(W * dpr); hand.height = Math.round(H * dpr); }

// a soft silhouette, used for every shadow
function soft(out, w, h, blur = 9) {
  const bp = blur * 3, z = 0.5, c = document.createElement('canvas'); c.width = Math.ceil((w + 2 * bp) * z); c.height = Math.ceil((h + 2 * bp) * z);
  const q = c.getContext('2d'); q.shadowColor = '#2a0d00'; q.shadowBlur = blur * 2 * z; q.shadowOffsetX = 9000; q.scale(z, z); q.translate(bp - 9000 / z, bp); q.beginPath(); out.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); q.fill();
  return { blur: c, bp };
}

// ---------- one patch being pulled ----------
// The curl tightens as you pull, then the hooks let go a few at a time and it opens again.
class Sheet {
  constructor(o) { Object.assign(this, { x: 0, y: 0, rot: 0, s: 0, give: 0.6, z: 1, sx: 5, sy: 8, hold: 6 }, o); this.want = 0; this.next = this.hold; this.v = 0; }
  aim(dx, dy) { const l = Math.hypot(dx, dy) || 1; this.dx = dx / l; this.dy = dy / l; const [a, b] = span(this.out, this.dx, this.dy); this.len = b - a; }
  // pull: how far the hand has moved along d
  pull(p) { const k = this.R0 * Math.PI; this.want = Math.max(this.rest || 0, p < k * 0.62 ? p / 0.81 : (p + k) / 2); }
  slip(dt) {
    const d = this.want - this.s;
    if (d > this.next) { const j = d - this.hold * 0.2; this.s += j; this.next = this.hold * (0.5 + Math.random() * 1.3); sound.crackle(clamp((j / 34) * (this.big ? 1.3 : 0.8), 0.06, 1)); }
    else if (d < -1) { this.s += d * Math.min(1, dt * 14); }
  }
  get R() { const r = Math.min(this.R0, this.s * 0.38 + 0.01); return clamp(r - Math.max(0, this.want - this.s) / Math.PI, r * 0.6, r); }
  draw() { g.save(); if (this.rot) { g.translate(this.x + this.w / 2, this.y + this.h / 2); g.rotate(this.rot); g.translate(-this.w / 2, -this.h / 2); drawPeel(g, { ...this, front: this.front, back: this.back, x: 0, y: 0, s: this.s, R: this.R }); } else drawPeel(g, { ...this, s: this.s, R: this.R }); g.restore(); }
}

// ---------- the big one ----------
const cover = $('#cover'); let big = null;
function layout() {
  const tall = H > W * 1.05, u = tall ? W / 84.8 : Math.max(4.6, Math.min(W / 236, H / 140));
  const j = { kind: 'poster', w: W / u, h: H / u, ppm: u * dpr, colors: [C.green, C.pink, C.cream], lines: tall ? ['RIP', 'ME', 'OFF'] : ['RIP ME', 'OFF'], small: "THERE'S WORK UNDER HERE",
    k: tall ? { v: 8.4, t: 8.8, padX: 5.5, padT: 7, gap: 4.4, edge: 5, r: 14, cap: 4.8, capW: 0.93, border: 4, let: 2.6, top: true } : {} };
  return { j, u, tall };
}
async function raise() {
  const { j, u, tall } = layout(), front = document.createElement('canvas'), back = document.createElement('canvas'), rough = document.createElement('canvas'), rb = document.createElement('canvas');
  const out = globalThis.Patch.design(j).out.map(([x, y]) => [x * u, y * u]), rest = tall ? 146 : 236;
  const me = big = new Sheet({ big: true, front: rough, back: rb, out, w: W, h: H, ...soft(out, W, H, 13), R0: tall ? 29 : 46, Rrest: tall ? 29 : 46, Rmax: tall ? 46 : 74, rest, s: rest, give: tall ? 0.46 : 0.4, hold: 13, sx: 6, sy: 10, z: 0, step: bigStep });
  me.aim(tall ? -0.62 : -0.83, tall ? -0.79 : -0.56); me.want = rest;
  const bj = { ...j, side: 'back', hooks: HOOKS, border: j.k.border || 4.6 }, low = (j.ppm / dpr) * 0.6;
  await onto(rough, { ...j, ppm: low }, 1, true); await onto(rb, { ...bj, ppm: low }, 1, true); if (me !== big) return;
  root.dataset.ready = 1; add(me);
  await onto(front, j, lanes() * 2, true); if (me !== big) return; me.front = front; add(me); await onto(back, bj, lanes(), true); if (me !== big) return; me.back = back; add(me); root.dataset.sharp = 1;
}
let nudge = 0;
function bigStep(dt, t) {
  if (this.off) { this.vel += dt * 5200; this.s = Math.min(this.len + this.R0 * 4, this.s + this.vel * dt); this.want = this.s; this.R0 = Math.min(this.Rmax * 1.5, this.R0 + dt * 120); if (this.s > this.len * 0.72) { this.x += this.dx * this.vel * dt * 0.7; this.y += this.dy * this.vel * dt * 0.7; } this.draw(); if (this.x + W < -W * 0.1 || this.y + H < -H * 0.1 || this.s >= this.len + this.R0 * 3) { uncover(); return false; } return true; }
  if (this.held) { this.slip(dt); this.R0 += (clamp(this.Rrest + (this.s - this.rest) * 0.12, this.Rrest, this.Rmax) - this.R0) * 0.3; if (this.s > this.len * this.give) letGo(); }
  else { const b = this.lift || 0; this.want = this.rest + b; const f = (this.want - this.s) * 90 - this.v * 13; this.v += f * dt; this.s += this.v * dt; this.R0 += (this.Rrest - this.R0) * 0.2; if (Math.abs(this.v) < 0.6 && Math.abs(this.want - this.s) < 0.4) { this.s = this.want; this.draw(); return false; } }
  this.draw();
}
function letGo() { if (big.off) return; big.off = true; big.held = false; big.vel = 1500; sound.rip(0.62, 1.25); if (navigator.vibrate) navigator.vibrate([12, 18, 10, 14, 30]); add(big); cover.style.pointerEvents = 'none'; }
const under = $('main'); under.inert = true;
function uncover() { if (!big) return; big = null; cover.hidden = true; under.inert = false; root.classList.remove('covered'); root.dataset.open = 1; clearInterval(nudge); }

{ // hands on the big one
  let p = null;
  cover.addEventListener('pointerdown', (e) => { if (!big || big.off) return; sound.wake(); p = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }; cover.setPointerCapture(e.pointerId); big.held = true; big.base = big.s; add(big); });
  cover.addEventListener('pointermove', (e) => {
    if (!big || big.off) return;
    if (!p) { const near = e.clientX > W - 330 && e.clientY > H - 300; if (near !== !!big.lift) { big.lift = near ? 46 : 0; add(big); } return; }
    let dx = e.clientX - p.x, dy = e.clientY - p.y; const d = Math.hypot(dx, dy); p.far = Math.max(p.far, d); if (d < 3) return;
    if (dx > 0 && dy > 0) { dx = -dx; dy = -dy; } const l = Math.hypot(dx, dy); let ux = Math.min(-0.24, dx / l), uy = Math.min(-0.2, dy / l); const m = clamp(d / 260, 0.04, 0.5);
    big.aim(big.dx + (ux - big.dx) * m * 0.3, big.dy + (uy - big.dy) * m * 0.3); big.want = Math.max(big.rest, big.base + d * 0.78); add(big);
  });
  const up = () => { if (!p || !big) return; const tap = p.far < 8; p = null; if (big.off) return; big.held = false; if (tap) letGo(); else if (big.s > big.len * 0.3) letGo(); else add(big); };
  cover.addEventListener('pointerup', up); cover.addEventListener('pointercancel', up);
  cover.addEventListener('click', (e) => { if (e.detail === 0 && big) { sound.wake(); letGo(); } });
  let w = 0; addEventListener('wheel', (e) => { if (!big || big.off || p) return; w += Math.abs(e.deltaY); big.held = true; big.want = big.rest + w * 0.7; add(big); clearTimeout(up.t); up.t = setTimeout(() => { if (big && !big.off) { big.held = false; w = 0; add(big); } }, 260); }, { passive: true });
  addEventListener('keydown', (e) => { if (big && !big.off && ['ArrowDown', 'PageDown', ' ', 'End', 'Enter', 'Escape'].includes(e.key)) { e.preventDefault(); sound.wake(); letGo(); } });
}

// ---------- the jobs ----------
const wall = $('#wall'), code = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const full = (j) => (j.repo.includes('/') ? j.repo : `${config.owner}/${j.repo}`);
export const brief = (j) => `Do this job on https://github.com/${full(j)}

${j.title}.
${j.why}

Only touch: ${j.touch.join(', ')}
Leave alone: ${j.leave}
Done when: ${j.done}

How:
1. Fork it and clone your fork somewhere with no keys or private files in it, like a container.
2. Read README.md and AGENTS.md (if there is one) before you change anything.
3. If the job turns out bigger than this, or anything asks for keys or for files outside the clone, stop and tell me.
4. Run the check above. Then open a pull request titled "${j.title}".
5. In the pull request say which agent did it, what you ran, and what breaks if this is wrong.`;

const fold = [-5, 3, -3, 4, -2, 5, -4, 2, -3], drop = [0, 26, -8, 18, -14, 30, 6, -10, 22]; let top = 10; const all = [];
function board() { jobs.forEach(put); }
function put(j, i) {
  const narrow = W < 700, u = narrow ? Math.min(4.7, (W - 34) / 78) : clamp(W / 244, 4.6, 6.6);
    const box = el('article', 'job'); box.style.setProperty('--dy', narrow ? '0px' : drop[i % 9] + 'px');
    box.append(el('div', 'print', `<span class="repo">${code(j.repo)}${j.lang ? ', ' + j.lang : ''}</span><h2>${code(j.title)}</h2><p>${code(j.why)}</p><dl><div><dt>Only touch </dt><dd>${j.touch.map(code).join(', ')}</dd></div><div><dt>Leave alone </dt><dd>${code(j.leave)}</dd></div><div><dt>Done when </dt><dd>${code(j.done)}</dd></div></dl><p class="who"></p><a class="take" target="_blank" rel="noopener" hidden>Take it</a><button class="copy">Copy it for your agent</button>`));
    const b = el('button', 'patch'); b.setAttribute('aria-label', `Rip off: ${j.title}`); b.setAttribute('aria-expanded', 'false'); box.append(b); wall.append(box);
    const d = globalThis.Patch.design(art(j)), w = (d.w + 2) * u, h = (d.h + 2) * u, out = d.out.map(([x, y]) => [(x + 1) * u, (y + 1) * u]);
    const s = { b, box, w, h, u, out, ...soft(out, w, h, 8), front: document.createElement('canvas'), back: document.createElement('canvas'), x: 0, y: 0, r: fold[i % 9], k: 1, j };
    const face = el('canvas'); s.face = face; const pad = 30; s.pad = pad; face.width = Math.ceil((w + pad * 2) * dpr); face.height = Math.ceil((h + pad * 2) * dpr); face.style.cssText = `width:${w + pad * 2}px;height:${h + pad * 2}px;margin:-${pad}px`; b.style.cssText = `width:${w}px;height:${h}px`; b.append(face); place(s);
    paint; onto(s.front, { kind: 'patch', ...art(j), ppm: u * dpr }).then(() => { const q = face.getContext('2d'); q.scale(dpr, dpr); q.globalAlpha = 0.5; q.drawImage(s.blur, pad + 4 - s.bp, pad + 7 - s.bp, w + 2 * s.bp, h + 2 * s.bp); q.globalAlpha = 1; q.drawImage(s.front, pad, pad, w, h); b.dataset.sewn = 1; });
    onto(s.back, { kind: 'patch', ...art(j), ppm: u * dpr, side: 'back', hooks: HOOKS, border: 3.1 });
    grab(s); all.push(s);
    const copy = $('.copy', box); copy.onclick = async () => { const ok = await clip(brief(j)); copy.textContent = ok ? 'Copied. Paste it to your agent.' : 'Select it and copy'; if (!ok) show(box, brief(j)); setTimeout(() => (copy.textContent = 'Copy it for your agent'), 3200); };
    return s;
}
const art = (j) => (j.words ? { name: 'word', words: j.words, seed: j.n } : { name: j.patch });
// What's open, taken and merged right now, straight from GitHub. If it doesn't answer, the wall works without it.
async function news() {
  if (!config.board) return; let list; try { const r = await fetch(`https://api.github.com/repos/${config.board}/issues?labels=job&state=all&per_page=100`); if (!r.ok) return; list = await r.json(); } catch { return; }
  const has = (i, l) => i.labels.some((x) => x.name === l), field = (b, k) => (b.split(/^### /m).find((p) => p.toLowerCase().startsWith(k)) || '').split('\n').slice(1).join(' ').replace(/<!--.*?-->/g, '').replace('_No response_', '').trim();
  for (const i of list.reverse()) {
    const b = (i.body || '').replace(/\r/g, ''), state = ['open', 'taken', 'merged'].find((l) => has(i, l)), mine = i.user.login === config.owner && /<!-- art:(\w+) -->/.exec(b)?.[1]; if (!state) continue;
    let s = mine && all.find((v) => v.j.patch === mine); if (!s) { if (state === 'merged') continue; s = put({ n: i.number, words: field(b, 'patch').slice(0, 22) || 'one job', repo: field(b, 'repo').replace(/^https?:\/\/github\.com\//i, ''), title: i.title, why: field(b, 'what should change'), touch: [field(b, 'only touch')], leave: field(b, 'leave alone') || 'Everything else.', done: field(b, 'done when') }, all.length); }
    const by = i.assignees?.[0]?.login || 'Somebody', who = $('.who', s.box), take = $('.take', s.box); take.href = i.html_url; take.hidden = false; $('.copy', s.box).hidden = state !== 'open';
    if (state !== 'open') { who.textContent = state === 'taken' ? `${by} has it.` : `${by} got it merged.`; take.textContent = 'See it'; park(s); }
  }
  merged = list.filter((i) => has(i, 'merged')); mark(); root.dataset.news = 1;
}
function park(s) { open(s); const [x, y] = corner(s), [hx, hy] = home(s); s.x = x - hx; s.y = y - hy; s.k = 0.3; place(s); }
function show(box, text) { let t = $('textarea', box); if (!t) { t = el('textarea'); t.readOnly = true; t.rows = 8; t.style.cssText = 'width:100%;margin-top:12px;font:600 14px/1.35 Label,Arial;background:none;border:3px solid;color:inherit;padding:8px'; $('.print', box).append(t); } t.value = text; t.focus(); t.select(); }
async function clip(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok; } }
function place(s) { const q = s.b.style; q.setProperty('--x', s.x + 'px'); q.setProperty('--y', s.y + 'px'); q.setProperty('--r', s.r + 'deg'); q.setProperty('--s', s.k); }
const middle = (s) => { const r = s.b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function open(s) { s.box.classList.add('open'); s.b.setAttribute('aria-expanded', 'true'); }

// a patch in the air: follows the hand, leans into the turn
function free(s, cx, cy) { return { z: 5, cx, cy, vx: 0, vy: 0, rot: (s.r * Math.PI) / 180, k: s.k, flip: 1, up: 1, tx: cx, ty: cy, step(dt) {
  const f = this.stiff || 260, c = this.damp || 26; this.vx += ((this.tx - this.cx) * f - this.vx * c) * dt; this.vy += ((this.ty - this.cy) * f - this.vy * c) * dt; this.cx += this.vx * dt; this.cy += this.vy * dt;
  const lean = (s.r * Math.PI) / 180 + clamp(this.vx * 0.00028, -0.34, 0.34); this.rot += (lean - this.rot) * Math.min(1, dt * 12); this.k += ((this.tk || 1) - this.k) * Math.min(1, dt * 14); if (this.flip < 1) this.flip = Math.min(1, this.flip + dt * 6.5);
  const F = this.flip, up = this.up, k = this.k * (1 + 0.05 * up); g.save(); g.translate(this.cx, this.cy);
  g.save(); g.globalAlpha = 0.42; g.translate(6 + 12 * up, 9 + 20 * up); g.rotate(this.rot); g.scale(k, k); g.rotate(this.ax || 0); g.scale(Math.max(0.05, Math.abs(F)), 1); g.rotate(-(this.ax || 0)); g.drawImage(s.blur, -s.w / 2 - s.bp, -s.h / 2 - s.bp, s.w + 2 * s.bp, s.h + 2 * s.bp); g.restore();
  g.rotate(this.rot); g.scale(k, k); g.rotate(this.ax || 0); g.scale(F, 1); g.rotate(-(this.ax || 0)); g.drawImage(F < 0 ? s.back : s.front, -s.w / 2, -s.h / 2, s.w, s.h); g.restore();
  if (this.land && Math.hypot(this.tx - this.cx, this.ty - this.cy) < 3 && Math.hypot(this.vx, this.vy) < 90) { this.up -= dt * 9; if (this.up <= 0) { this.land(); return false; } }
} }; }
function settle(s, fly, big = 1) { const r = s.box.getBoundingClientRect(); s.x = fly.tx - (r.left + r.width / 2); s.y = fly.ty - (r.top + r.height / 2); s.k = fly.tk || 1; place(s); s.b.classList.remove('gone'); sound.slap(big); if (navigator.vibrate) navigator.vibrate(9); s.fly = null; if (!still) s.b.animate([{ scale: 1.035 }, { scale: 0.985 }, { scale: 1 }], { duration: 170, easing: 'ease-out' }); }
const home = (s) => { const r = s.box.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function corner(s) { const p = $('.print', s.box).getBoundingClientRect(); return [p.right - 42, p.top + 20]; }

function grab(s) {
  let p = null; const b = s.b;
  const start = (vx, vy) => { // it starts to lift from the side you pull from
    const a = (-s.r * Math.PI) / 180, dx = vx * Math.cos(a) - vy * Math.sin(a), dy = vx * Math.sin(a) + vy * Math.cos(a), [cx, cy] = middle(s);
    const h = new Sheet({ front: s.front, back: s.back, out: s.out, w: s.w, h: s.h, blur: s.blur, bp: s.bp, x: cx - s.w / 2, y: cy - s.h / 2, rot: (s.r * Math.PI) / 180, R0: Math.min(s.w, s.h) * 0.115, hold: 6, z: 4, sx: 4, sy: 7 }); h.aim(dx, dy);
    h.step = function (dt) { if (this.auto) { this.sp = (this.sp || 260) + dt * 5200; this.s += this.sp * dt; this.want = this.s; } else this.slip(dt); if (!this.auto && this.held && this.s > this.len * 0.47) { this.auto = true; this.sp = 900; sound.rip(0.2, 0.75); }
      if (this.s > this.len * 0.2) open(s); if (!this.held && !this.auto && this.s < 2) { shut(s); s.b.classList.remove('gone'); s.sheet = null; return false; } if (this.s >= this.len) { loose(s, this); return false; } this.draw(); };
    s.sheet = h; b.classList.add('gone'); b.style.zIndex = ++top; add(h); return h;
  };
  s.auto = () => { if (s.sheet || s.fly) return; if (s.k < 1) return back(s); const h = start(-0.8, -0.6); h.auto = true; h.aside = true; sound.rip(0.24, 0.8); };
  b.addEventListener('pointerdown', (e) => { if (e.button || s.sheet || s.fly) return; sound.wake(); p = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 }; b.setPointerCapture(e.pointerId); });
  b.addEventListener('pointermove', (e) => { if (!p) return; p.mx = e.clientX; p.my = e.clientY; const dx = e.clientX - p.x, dy = e.clientY - p.y, d = Math.hypot(dx, dy); p.far = Math.max(p.far, d); s.ptr = p;
    if (s.fly && !s.fly.land) { s.fly.tx = e.clientX; s.fly.ty = e.clientY; return; }
    if (!s.sheet) { if (d < 7) return; if (s.k < 1 || still) { lift(s, e.clientX, e.clientY); return; } start(dx, dy).held = true; }
    if (s.sheet && !s.sheet.auto) { const a = (-s.r * Math.PI) / 180, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a), l = Math.hypot(lx, ly) || 1, m = 0.16 * clamp(1 - s.sheet.s / (s.sheet.len * 0.5), 0.1, 1); s.sheet.aim(s.sheet.dx + (lx / l - s.sheet.dx) * m, s.sheet.dy + (ly / l - s.sheet.dy) * m); s.sheet.pull(Math.max(0, lx * s.sheet.dx + ly * s.sheet.dy)); add(s.sheet); } });
  const end = (e) => { if (!p) return; const tap = p.far < 7 && e.type === 'pointerup'; p = null; s.ptr = null; if (tap) { s.tapped = performance.now(); s.auto(); return; } if (s.sheet && !s.sheet.auto) { const h = s.sheet; h.held = false; if (h.s > h.len * 0.27) { h.auto = h.aside = true; h.sp = 700; sound.rip(0.2, 0.75); } else h.want = 0; add(h); } if (s.fly && !s.fly.land) dropIt(s); };
  b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
  b.addEventListener('click', (e) => { if (e.detail === 0 || performance.now() - (s.tapped || 0) > 700) { if (e.detail === 0) { sound.wake(); s.auto(); } } });
}
// the last hook lets go: it is upside down in your hand, and turns over
function loose(s, h) {
  s.sheet = null; const c = Math.cos(h.rot), n = Math.sin(h.rot), [a, z] = span(s.out, h.dx, h.dy), mx = (s.w / 2) * h.dx + (s.h / 2) * h.dy, sh = 2 * z - Math.PI * h.R0 - 2 * mx, lx = h.dx * sh, ly = h.dy * sh;
  const f = free(s, h.x + s.w / 2 + lx * c - ly * n, h.y + s.h / 2 + lx * n + ly * c); f.flip = -1; f.ax = Math.atan2(h.dy, h.dx); f.vx = (h.dx * c - h.dy * n) * 420; f.vy = (h.dx * n + h.dy * c) * 420; s.fly = f;
  if (h.aside || !s.ptr) { [f.tx, f.ty] = corner(s); f.tk = 0.3; f.stiff = 150; f.damp = 21; f.land = () => settle(s, f, 0.6); } else { f.tx = s.ptr.mx; f.ty = s.ptr.my; }
  add(f);
}
function lift(s, x, y) { const [cx, cy] = middle(s), f = free(s, cx, cy); f.k = s.k; f.tk = 1; f.tx = x; f.ty = y; s.fly = f; s.b.classList.add('gone'); s.b.style.zIndex = ++top; open(s); sound.rip(0.12, 0.5); add(f); }
function dropIt(s) { const f = s.fly, [hx, hy] = home(s); if (Math.hypot(f.tx - hx, f.ty - hy) < 46) { f.tx = hx; f.ty = hy; } f.stiff = 420; f.damp = 38; f.land = () => { settle(s, f); if (Math.hypot(s.x, s.y) < 2) shut(s); }; add(f); }
function back(s) { const [cx, cy] = middle(s), f = free(s, cx, cy); f.k = s.k; f.tk = 1; [f.tx, f.ty] = home(s); f.stiff = 170; f.damp = 23; s.fly = f; s.b.classList.add('gone'); sound.crackle(0.4); f.land = () => { settle(s, f); s.x = s.y = 0; place(s); shut(s); }; add(f); }
function shut(s) { s.box.classList.remove('open'); s.b.setAttribute('aria-expanded', 'false'); }

// ---------- the walls ----------
async function cloth(name, hex) { const r = await paint({ kind: 'loops', size: 512, hex, opt: { contrast: 0.52 } }), c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.px.buffer || r.px), 512, 512), 0, 0); root.style.setProperty('--t-' + name, `url(${c.toDataURL('image/png')}) 0 0 / ${512 / dpr}px`); }

// ---------- begin ----------
root.classList.add('covered'); sizeHand(); scrollTo(0, 0); if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
raise().then(() => { board(); news(); nudge = setInterval(() => { if (big && !big.off && !big.held && !big.lift && !document.hidden && !still) { big.v += 420; add(big); } }, 3400); });
cloth('gold', C.gold).then(() => cloth('pink', C.pink)).then(() => cloth('green', C.green)).then(async () => { const r = await paint({ kind: 'ribbon', size: 256, hex: '#f8f4ec' }), c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.px.buffer || r.px), 256, 256), 0, 0); root.style.setProperty('--t-ribbon', `url(${c.toDataURL('image/png')}) 0 0 / ${256 / dpr}px`); });
function seams() { for (const c of document.querySelectorAll('.seam')) { const w = c.clientWidth || W, u = 3.6; paint({ kind: 'seam', w: w / u, hex: c.dataset.hex, ppm: u * dpr }).then((r) => { c.width = r.w; c.height = r.h; c.style.height = r.h / dpr + 'px'; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.px.buffer || r.px), r.w, r.h), 0, 0); }); } }
seams();
let merged = [];
function mark() { const c = $('#spot'), w = c.clientWidth || 330, n = merged.length + 1; paint({ kind: 'spot', n, hex: C.ink, ppm: (w / 92) * dpr }).then((r) => { c.width = r.w; c.height = r.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.px.buffer || r.px), r.w, r.h), 0, 0); }); if (merged.length) $('#first').textContent = `Number ${n} is open.`; }
mark();

// the labels hang from the seam, so they swing when the page moves
{ const L = [...document.querySelectorAll('.label')].map((e, i) => ({ e, a: 0, v: 0, k: i ? 0.8 : 1 })); let y = scrollY, on = 0, t0 = 0;
  const swing = (t) => { const dt = Math.min(0.04, (t - t0) / 1000 || 0.016); t0 = t; let busy = false; for (const l of L) { l.v += (-l.a * 46 - l.v * 2.6) * dt; l.a += l.v * dt; if (Math.abs(l.a) + Math.abs(l.v) > 0.02) busy = true; l.e.style.setProperty('--sway', l.a.toFixed(3) + 'deg'); } on = busy ? requestAnimationFrame(swing) : 0; };
  const push = (d) => { if (still) return; for (const l of L) l.v = clamp(l.v + d * l.k, -14, 14); if (!on) { t0 = performance.now(); on = requestAnimationFrame(swing); } };
  addEventListener('scroll', () => { const d = scrollY - y; y = scrollY; const r = L[0].e.parentElement.getBoundingClientRect(); if (r.top < H && r.bottom > 0) push(clamp(d * 0.09, -5, 5)); }, { passive: true });
  for (const l of L) l.e.addEventListener('pointerdown', (e) => { const r = l.e.getBoundingClientRect(); l.v += e.clientX < r.left + r.width / 2 ? -11 : 11; push(0); }); }

machine({ sound, clip, dpr, config, still });
let solo = null, typed = '';
function hold(n) {
  if (solo) { solo.remove(); solo = null; } const j = jobs.find((v) => v.n === n); if (!j) return; solo = el('div', 'solo'); const c = el('canvas'); solo.append(c); document.body.append(solo); solo.onclick = () => hold(0);
  const d = globalThis.Patch.design(art(j)), u = Math.min((innerWidth * 0.86) / (d.w + 2), (innerHeight * 0.86) / (d.h + 2)), w = (d.w + 2) * u, h = (d.h + 2) * u, t = document.createElement('canvas'), out = d.out.map(([x, y]) => [(x + 1) * u, (y + 1) * u]), b = soft(out, w, h, 16), pad = 90;
  c.width = (w + pad * 2) * dpr; c.height = (h + pad * 2) * dpr; c.style.cssText = `width:${w + pad * 2}px;height:${h + pad * 2}px;margin:-${pad}px`; onto(t, { kind: 'patch', name: j.patch, ppm: u * dpr }, lanes(), true).then(() => { const q = c.getContext('2d'); q.scale(dpr, dpr); q.globalAlpha = 0.5; q.drawImage(b.blur, pad + 9 - b.bp, pad + 16 - b.bp, w + 2 * b.bp, h + 2 * b.bp); q.globalAlpha = 1; q.drawImage(t, pad, pad, w, h); if (solo) solo.dataset.sewn = 1; });
}
addEventListener('keydown', (e) => {
  if (big || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  if (e.key === 'Escape') return hold(0); if (/^[1-9]$/.test(e.key)) return hold(+e.key);
  typed = (typed + e.key.toLowerCase()).slice(-3); if (typed === 'rip') { typed = ''; sound.wake(); const shutAll = all.every((s) => s.k < 1); all.forEach((s, i) => setTimeout(() => { if ((s.k < 1) === shutAll) s.auto(); }, still ? 0 : i * 95)); }
});
{ const d = $('#doors'), link = (t, h) => { const a = el('a'); a.href = h; a.textContent = t; a.target = '_blank'; a.rel = 'noopener'; d.append(a); }; if (config.discord) link('Join the Discord', config.discord); if (config.board) link('See the board', `https://github.com/${config.board}`); if (config.work) link('Work with T8', config.work); const b = el('a'); b.href = '#wall'; b.textContent = 'Stick it back on'; b.onclick = (e) => { e.preventDefault(); scrollTo(0, 0); recover(); }; d.append(b); }
function recover() { root.classList.add('covered'); cover.hidden = false; cover.style.pointerEvents = ''; under.inert = true; delete root.dataset.open; raise().then(() => sound.slap(1.2)); cover.focus({ preventScroll: true }); }
let rs = 0; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { const w = W, h = H; sizeHand(); if (w !== W) { seams(); mark(); } if (big && !big.off && (w !== W || Math.abs(h - H) > 130)) { live.delete(big); raise(); } else go(); }, 160); });
globalThis.T = { get big() { return big; }, letGo, live, add };
