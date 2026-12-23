// The big one: a patch wider than the screen it is stuck on, and the hook side you see when it lifts.
import { fit, line, words } from './font.js';
import { Thread, fill, merrow, poly, text, hash, resample, stroke } from './digitize.js';

// w, h: the screen in millimetres. The patch runs off the top and the left; its bottom right corner is on screen.
export function poster(w, h, lines, small, colors, k = {}) {
  const o = Object.assign({ edge: 6.5, r: 17, v: 15, t: 11, padX: 9, padT: 10, gap: 6, cap: 6.4, capGap: 8, capW: 0.5, off: 40, border: 4.6, let: 3.6 }, k);
  const X1 = w - o.edge, Y1 = h - o.edge, out = poly.rrect(-o.off, -o.off, X1 + o.off, Y1 + o.off, o.r), th = new Thread(1 << 16);
  fill(th, [poly.rrect(-o.off, -o.off, X1 + o.off - 1, Y1 + o.off - 1, o.r - 1)], 0, { angle: 0.32 });
  const box = X1 - 2 * o.padX, base = small && !o.top ? o.cap + o.capGap + o.border + 4.2 : o.border + (o.top ? 5 : 8), y = o.padT + (small && o.top ? o.cap + o.capGap * 0.7 : 0), lh = (Y1 - y - base - o.gap * (lines.length - 1)) / lines.length;
  lines.forEach((s, i) => { const l = fit(s, box, lh, o.v, o.t, o.let); text(th, l.cols, o.padX, y + i * (lh + o.gap), 1, { bulge: 0.2, foam: 2.6 }); });
  if (small) { const l = words(small, box * o.capW, o.cap, { max: 0.215, open: 0.32, gap: 0.8 }); text(th, l.cols, o.padX, o.top ? o.padT : Y1 - o.border - 4.2 - o.cap, 1, { bulge: 0.24, gap: 0.3 }); }
  merrow(th, out, 2, { w: o.border });
  return { w, h, out, colors, th };
}

// The other side: rows of little nylon hooks, turned alternately, and the same rolled edge.
export function hookSide(d, { border = 3.1, tape = 3, hook = 4, dx = 1.75, dy = 1.35, clip = null } = {}) {
  const th = new Thread(1 << 14); th.obj++;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of d.out) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  if (clip) { x0 = Math.max(x0, clip[0]); y0 = Math.max(y0, clip[1]); x1 = Math.min(x1, clip[2]); y1 = Math.min(y1, clip[3]); }
  const P = d.out, inside = (x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  let n = 0;
  for (let y = Math.ceil(y0 / dy) * dy, r = Math.round(y / dy); y < y1; y += dy, r++) for (let x = Math.ceil(x0 / dx) * dx + (r & 1 ? dx / 2 : 0); x < x1; x += dx) {
    if (!inside(x, y)) continue; const e = (hash(n * 3 + 1) - 0.5) * 0.24, s = r & 1 ? 1 : -1, l = 0.86 + hash(n * 3 + 2) * 0.2; n++; th.obj++;
    th.add(x - s * l * 0.5, y + 0.2 + e, x + s * l * 0.5, y - 0.2 + e, hook, 0.6, 0.55, 3);
  }
  merrow(th, d.out, 2, { w: border });
  return { ...d, th, tape };
}

// the outside edges of several strokes taken as one shape: fill a fine grid, then walk round it
function around(polys, g = 0.5) {
  const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const P of polys) for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 -= g; y0 -= g; const W = Math.ceil((x1 - x0) / g) + 2, H = Math.ceil((y1 - y0) / g) + 2, on = (i, j) => i >= 0 && j >= 0 && i < W && j < H && cell[j * W + i], cell = new Uint8Array(W * H), next = new Map(), loops = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + (i + 0.5) * g, y = y0 + (j + 0.5) * g; if (polys.some((P) => inside(P, x, y))) cell[j * W + i] = 1; }
  const go = (a, b, c, d) => { const k = a + ',' + b; (next.get(k) || next.set(k, []).get(k)).push([c, d]); };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (on(i, j)) { if (!on(i, j - 1)) go(i, j, i + 1, j); if (!on(i + 1, j)) go(i + 1, j, i + 1, j + 1); if (!on(i, j + 1)) go(i + 1, j + 1, i, j + 1); if (!on(i - 1, j)) go(i, j + 1, i, j); }
  for (const [k, l] of next) while (l.length) { const o = [k.split(',').map(Number)]; let p = l.pop(); while (p[0] !== o[0][0] || p[1] !== o[0][1]) { o.push(p); const q = next.get(p[0] + ',' + p[1]); p = q.pop(); } let v = o.map(([a, b]) => [x0 + a * g, y0 + b * g]); for (let n = 0; n < 3; n++) v = v.map((p, i) => { const a = v[(i + v.length - 1) % v.length], b = v[(i + 1) % v.length]; return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4]; }); loops.push([...v, v[0]]); }
  return loops;
}
// where a patch will go: its edge and its number, tacked out on the bare wall
export function spot(n, hex) {
  const w = 92, th = new Thread(1 << 12);
  const tack = (pts, on, off, wd) => { const P = resample(pts, 0.25, false), k = Math.max(1, Math.round((P.length * 0.25) / (on + off))), step = P.length / k, a = Math.round((step * on) / (on + off)); for (let q = 0; q < k; q++) { const i = Math.round(q * step), d = P.slice(i, i + a + 1); if (d.length > 2) stroke(th, d, wd, 0, { bulge: 0.42 }); } };
  const e = poly.ellipse(w / 2, w / 2, w / 2 - 2, w / 2 - 2, 160); e.push(e[0]); tack(e, 5.2, 3.1, 1.7);
  const s = String(n), l = line(s, { w: s.length > 2 ? 19 : 27, h: 48, v: s.length > 2 ? 7.4 : 10.4, t: 9.4, gap: 4.6 }), x = (w - l.width) / 2, y = (w - 48) / 2;
  for (const o of around(l.cols.map((c) => [...c.map((q) => [q[0] + x, q[1] + y]), ...c.slice().reverse().map((q) => [q[2] + x, q[3] + y])]))) tack(o, 3.5, 2, 1.4);
  return { w, h: w, out: [], colors: [hex], th };
}

// a zigzag seam, as long as you like
export function seam(w, hex, { step = 2.6, h = 5.2 } = {}) {
  const th = new Thread(1 << 12); let up = false; for (let x = -step; x < w + step; x += step) { th.obj++; th.add(x, up ? 1 : 1 + h, x + step * 0.96, up ? 1 + h : 1, 0, 0.4, 0.5, 3); up = !up; }
  return { w, h: h + 2, out: [], colors: [hex], th };
}
// the satin ribbon a care label is printed on
export function ribbon(N, hex) {
  const px = new Uint8ClampedArray(N * N * 4), c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (let y = 0; y < N; y++) { const row = 0.975 + hash(y * 77 + 5) * 0.03; for (let x = 0; x < N; x++) { const tie = (x + y * 5) % 8 === 0 ? 0.935 : 1, v = row * tie * (0.985 + hash(x * 4099 + y * 131) * 0.02) * (y & 1 ? 1 : 0.978), i = (y * N + x) * 4; for (let k = 0; k < 3; k++) px[i + k] = c[k] * v; px[i + 3] = 255; } }
  return px;
}
