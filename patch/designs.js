// The patches on the wall. Each one is drawn in millimetres, the way a digitizer would lay it out.
import { line, words } from './font.js';
import { Thread, satin, fill, merrow, poly, text, arcText, ring, stroke, curve, resample } from './digitize.js';

export const INK = { cream: '#fff0d2', black: '#17161a', red: '#ff3b1c', blue: '#1c46f2', gold: '#ffb400', green: '#04714a', pink: '#ff74b1', sky: '#8ed2f5', white: '#ffffff' };
const A = Math.PI;
const base = (w, h, out, colors) => ({ w, h, out, colors, th: new Thread() });
const centre = (laid, w) => (w - laid.width) / 2;
const inset = (out, k, w, h) => { const cx = w / 2, cy = h / 2; return out.map(([x, y]) => [cx + (x - cx) * (1 - (2 * k) / w), cy + (y - cy) * (1 - (2 * k) / h)]); };

export const shapes = {
  arch(w, h, r = 9) { const o = [], R = w / 2; for (let i = 0; i <= 40; i++) { const a = A + (i / 40) * A; o.push([R + R * Math.cos(a), R + R * Math.sin(a)]); } for (let i = 0; i <= 10; i++) { const a = (i / 10) * (A / 2); o.push([w - r + r * Math.cos(a), h - r + r * Math.sin(a)]); } for (let i = 0; i <= 10; i++) { const a = A / 2 + (i / 10) * (A / 2); o.push([r + r * Math.cos(a), h - r + r * Math.sin(a)]); } return o; },
  shield(w, h) { return poly.soft([[0, 0], [w / 2, h * 0.045], [w, 0], [w, h * 0.55], [w * 0.8, h * 0.82], [w / 2, h], [w * 0.2, h * 0.82], [0, h * 0.55]], 9, 8); },
  hex(w, h) { return poly.soft([[w * 0.25, 0], [w * 0.75, 0], [w, h / 2], [w * 0.75, h], [w * 0.25, h], [0, h / 2]], 9, 8); },
  bubble(w, h) { return poly.soft([[0, 0], [w, 0], [w, h * 0.76], [w * 0.46, h * 0.76], [w * 0.24, h], [w * 0.24, h * 0.76], [0, h * 0.76]], 7.5, 8); },
  kite(w, h) { return poly.soft([[w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]], 11, 10); },
};

// how wide the cloth is between two heights, a little in from the rim
function room(out, y0, y1, rim) {
  let L = -1e9, R = 1e9;
  for (let k = 0; k <= 8; k++) { const y = y0 + ((y1 - y0) * k) / 8, xs = []; for (let i = 0; i < out.length; i++) { const a = out[i], b = out[(i + 1) % out.length]; if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); } if (xs.length > 1) { L = Math.max(L, Math.min(...xs) + rim); R = Math.min(R, Math.max(...xs) - rim); } }
  return [L, R];
}
export const WORD_COLORS = [[INK.red, INK.cream, INK.black], [INK.blue, INK.gold, INK.cream], [INK.cream, INK.red, INK.black], [INK.pink, INK.black, INK.black], [INK.black, INK.pink, INK.red], [INK.sky, INK.red, INK.black], [INK.gold, INK.black, INK.red], [INK.black, INK.cream, INK.gold], [INK.pink, INK.red, INK.cream], [INK.blue, INK.pink, INK.red]];
export const WORD_SHAPES = ['round', 'slab', 'shield', 'hex', 'arch', 'slab'];
const caption = (t, d, str, boxW, h, y, c, k) => { const l = words(str, boxW, h, k); text(t, l.cols, centre(l, d.w), y, c, { bulge: 0.24, gap: 0.3 }); };
// evenly cut pieces of a line
function dashes(t, pts, on, off, w, c) { const P = resample(pts, 0.25, false), a = Math.round(on / 0.25), b = Math.round(off / 0.25); for (let i = 0; i + a * 0.6 < P.length; i += a + b) stroke(t, P.slice(i, i + a + 1), w, c, { bulge: 0.3 }); }

export const designs = {
  // Keys: five fingers
  fingers() {
    const w = 62, h = 76, d = base(w, h, shapes.arch(w, h), [INK.red, INK.cream, INK.black]), t = d.th;
    fill(t, [inset(d.out, 1, w, h)], 0, { angle: 0.35 });
    const H = [27, 38, 43, 37, 24], kw = 8.1, gap = 1.5, x0 = (w - (5 * kw + 4 * gap)) / 2, y1 = 53.8;
    H.forEach((k, i) => { const x = x0 + i * (kw + gap), y = y1 - k, R = kw / 2, col = []; for (let q = 0; q <= 8; q++) { const a = (q / 8) * (A / 2) * 0.92 + 0.12, hw = R * Math.sin(a); col.push([x + R - hw, y + R - R * Math.cos(a), x + R + hw, y + R - R * Math.cos(a)]); } col.push([x, y1, x + kw, y1]); satin(t, col, 1); });
    caption(t, d, 'FIVE FINGERS', 47, 9.4, 57.4, 2);
    merrow(t, d.out, 2); return d;
  },
  // icon-pop: two colours
  two() {
    const w = 70, h = 70, d = base(w, h, poly.ellipse(35, 35, 35), [INK.blue, INK.pink, INK.cream, INK.black]), t = d.th;
    const half = (s) => { const o = []; for (let i = 0; i <= 50; i++) { const a = -A / 2 + s * (i / 50) * A; o.push([35 + 34 * Math.cos(a), 35 + 34 * Math.sin(a)]); } return o; };
    fill(t, [half(-1)], 0, { angle: 0 }); fill(t, [half(1)], 1, { angle: A / 2 });
    const l = line('2', { w: 27, h: 42, v: 10.5, t: 9.6 }); text(t, l.cols, 35 - 13.5, 14, 2, { bulge: 0.16 });
    merrow(t, d.out, 3); return d;
  },
  // tapmap: list my maps
  map() {
    const w = 76, h = 67, d = base(w, h, shapes.hex(w, h), [INK.sky, INK.black, INK.red, INK.cream]), t = d.th;
    fill(t, [inset(d.out, 1, w, h)], 0, { angle: 0.8 });
    const P = curve([19, 50], [31, 63], [31, 26], [45, 41]).concat(curve([45, 41], [51, 47], [57, 43], [56, 34.5]).slice(1));
    dashes(t, P, 5, 2.7, 2.7, 1);
    stroke(t, [[11, 38.5], [18.6, 46.1]], 3, 1, { bulge: 0.3 }); stroke(t, [[18.6, 38.5], [11, 46.1]], 3, 1, { bulge: 0.3 });
    const cx = 56, cy = 18.5, R = 8;
    satin(t, [[cx - R * 0.95, cy + 2.6, cx + R * 0.95, cy + 2.6], [cx - 5.2, cy + 8, cx + 5.2, cy + 8], [cx - 0.5, cy + 15, cx + 0.5, cy + 15]], 2, { bulge: 0.2 });
    ring(t, cx, cy, 2.9, R, 2, { a0: A * 0.87, a1: A * 2.13, opt: { bulge: 0.2 } }); ring(t, cx, cy, 0.1, 3.2, 3, { opt: { bulge: 0.2 } });
    const l = words('MY MAPS', 28.5, 9.6, { max: 0.24 }); text(t, l.cols, 17, 12.5, 1, { bulge: 0.22, gap: 0.3 });
    merrow(t, d.out, 1); return d;
  },
  // hold-the-spin: spin something new
  spin() {
    const w = 72, h = 72, c = 36, d = base(w, h, poly.ellipse(c, c, 36), [INK.black, INK.cream, INK.red]), t = d.th, R = 22.5;
    fill(t, [poly.ellipse(c, c, 35)], 0, { angle: 0.2 });
    for (const k of [1, 0.74, 0.4]) { const e = poly.ellipse(c, c, R * k, R, 80); e.push(e[0]); stroke(t, e, 1.2, 1, { bulge: 0.4 }); }
    stroke(t, [[c, c - R], [c, c + R]], 1.2, 1, { bulge: 0.4 });
    for (const y of [-0.62, -0.2, 0.24, 0.66]) { const q = Math.sqrt(1 - y * y) * R, e = poly.ellipse(c, c + y * R, q, q * 0.2, 70); e.push(e[0]); stroke(t, e, 1.2, 1, { bulge: 0.4 }); }
    // two arrows, two opinions
    for (const s of [0, A]) { const r0 = 27.2, a0 = -A * 0.86 + s, a1 = -A * 0.2 + s, pts = []; for (let i = 0; i <= 30; i++) { const a = a0 + ((a1 - a0) * i) / 30; pts.push([c + r0 * Math.cos(a), c + r0 * Math.sin(a)]); } stroke(t, pts, 2.1, 2, { bulge: 0.3 }); const e = pts[30], n = [Math.cos(a1), Math.sin(a1)], f = [-n[1], n[0]]; satin(t, [[e[0] + n[0] * 3.1, e[1] + n[1] * 3.1, e[0] - n[0] * 3.1, e[1] - n[1] * 3.1], [e[0] + f[0] * 5.4 + n[0] * 0.2, e[1] + f[1] * 5.4 + n[1] * 0.2, e[0] + f[0] * 5.4 - n[0] * 0.2, e[1] + f[1] * 5.4 - n[1] * 0.2]], 2, { bulge: 0.3 }); }
    merrow(t, d.out, 2); return d;
  },
  // sidemic: say it from a pipe
  say() {
    const w = 78, h = 62, d = base(w, h, shapes.bubble(w, h), [INK.cream, INK.red, INK.black]), t = d.th;
    fill(t, [inset(d.out, 1, w, h)], 0, { angle: 0 });
    const l = words('SAY IT', 60, 27, { max: 0.25, open: 0.44, gap: 0.42 }); text(t, l.cols, centre(l, w), 10, 1, { bulge: 0.18 });
    merrow(t, d.out, 2); return d;
  },
  // TerraPlayer: play flac
  flac() {
    const w = 78, h = 78, c = 39, d = base(w, h, poly.ellipse(c, c, 39), [INK.black, INK.pink, INK.black, INK.cream]), t = d.th;
    fill(t, [poly.ellipse(c, c, 38)], 0, { angle: 0 });
    ring(t, c, c, 30.2, 36, 0, { opt: { bulge: 0.12 } }); ring(t, c, c, 24.4, 29.9, 0, { a0: 0.7, a1: 0.7 + A * 2, opt: { bulge: 0.12 } }); ring(t, c, c, 19.4, 24.1, 0, { a0: 2, a1: 2 + A * 2, opt: { bulge: 0.12 } });
    fill(t, [poly.ellipse(c, c, 19.2)], 1, { angle: 0.6 });
    arcText(t, line('PLAY FLAC', { w: 4.5, h: 6.4, v: 1.35, t: 1.25, gap: 1 }), 6.4, c, c, 9.9, 2, { opt: { bulge: 0.24, gap: 0.3 } });
    ring(t, c, c, 0.1, 2.9, 3); stroke(t, curve([c - 11, c + 8.6], [c - 5, c + 15.4], [c + 5, c + 15.4], [c + 11, c + 8.6]), 1.7, 2);
    merrow(t, d.out, 0); return d;
  },
  // resume-pipeline: one electrician
  bolt() {
    const w = 56, h = 78, d = base(w, h, poly.rrect(0, 0, w, h, 11), [INK.blue, INK.gold, INK.cream]), t = d.th;
    fill(t, [inset(d.out, 1, w, h)], 0, { angle: 0.25 });
    satin(t, [[33.5, 8, 40, 8], [12, 35.5, 30.5, 28]], 1, { bulge: 0.12 }); satin(t, [[24.5, 32.5, 44.5, 28.6], [20, 60, 20.8, 59.6]], 1, { bulge: 0.12 });
    caption(t, d, 'SPARKY', 41, 9.4, 62, 2, { max: 0.25, open: 0.34 });
    merrow(t, d.out, 2); return d;
  },
  // Keys: save the loop as .mid
  loop() {
    const w = 80, h = 50, d = base(w, h, poly.rrect(0, 0, w, h, 15), [INK.pink, INK.black, INK.cream]), t = d.th;
    fill(t, [inset(d.out, 1, w, h)], 0, { angle: 0 });
    const cx = 19.5, cy = 25.5; ring(t, cx, cy, 5, 11, 1, { a0: -0.35, a1: 4.55, opt: { bulge: 0.18 } }); satin(t, [[cx - 0.6, cy - 14.6, cx - 0.6, cy - 1.6], [cx + 7.8, cy - 8.2, cx + 7.8, cy - 8]], 1, { bulge: 0.2 });
    const a = words('SAVE', 36, 15.4, { max: 0.24, open: 0.36 }), b = words('THE LOOP', 36, 12.6, { max: 0.24, open: 0.34 }); text(t, a.cols, 35.5, 8.6, 1, { bulge: 0.2 }); text(t, b.cols, 35.5, 27.6, 1, { bulge: 0.22 });
    merrow(t, d.out, 1); return d;
  },
  // tapmap: run the tests on every push
  tick() {
    const w = 66, h = 75, d = base(w, h, shapes.shield(w, h), [INK.green, INK.pink, INK.cream]), t = d.th;
    fill(t, [inset(d.out, 1, w, h)], 0, { angle: -0.5 });
    satin(t, [[12, 37.5, 18.6, 29.6], [28.6, 55, 30, 41.4]], 1, { bulge: 0.16 }); satin(t, [[28.8, 55, 24, 47.2], [57, 25.6, 49.6, 18.2]], 1, { bulge: 0.16 });
    caption(t, d, 'EVERY PUSH', 45, 8, 7.8, 2);
    merrow(t, d.out, 2); return d;
  },
  // any job at all: its words fill the cloth from edge to edge
  word({ words: say = '', seed = 0 }) {
    const list = say.toUpperCase().replace(/[^A-Z0-9.,:!'\-+/#%? ]/g, '').split(/\s+/).filter(Boolean).flatMap(cut), rows = [];
    for (const v of list) { const l = rows[rows.length - 1]; if (l && l.length + v.length < 5 && rows.length > 0) rows[rows.length - 1] = l + ' ' + v; else rows.push(v); }
    while (rows.length > 3) { let k = 0; for (let i = 1; i + 1 < rows.length; i++) if (rows[i].length + rows[i + 1].length < rows[k].length + rows[k + 1].length) k = i; rows.splice(k, 2, rows[k] + ' ' + rows[k + 1]); }
    const n = Math.max(1, rows.length), long = Math.max(3, ...rows.map((r) => r.length)), kind = WORD_SHAPES[seed % WORD_SHAPES.length], colors = WORD_COLORS[(seed * 7 + 3) % WORD_COLORS.length];
    let w, h, out, top, bot;
    if (kind === 'round') { w = h = 84; out = poly.ellipse(42, 42, 42); top = n === 1 ? 26 : n === 2 ? 17 : 13; bot = top; }
    else if (kind === 'shield') { w = 80; h = 90; out = shapes.shield(w, h); top = 11; bot = n === 1 ? 44 : n === 2 ? 33 : 24; }
    else if (kind === 'hex') { w = 94; h = 82; out = shapes.hex(w, h); top = n === 1 ? 25 : 14; bot = top; }
    else if (kind === 'arch') { w = 76; h = 88; out = shapes.arch(w, h, 11); top = n === 1 ? 34 : 19; bot = n === 1 ? 24 : 10; }
    else { w = clampN(long * 11 + 24, 74, 108); h = [44, 60, 78][n - 1]; out = poly.rrect(0, 0, w, h, 13); top = bot = 9.5; }
    const d = base(w, h, out, colors), t = d.th, gap = n === 3 ? 3.4 : 4.2, lh = (h - top - bot - gap * (n - 1)) / n;
    fill(t, [inset(out, 1, w, h)], 0, { angle: [0.3, 0, -0.5, 0.8][seed % 4] }); d.from = t.n; d.chalk = [];
    rows.forEach((r, i) => { const y = top + i * (lh + gap), [L, R] = room(out, y, y + lh, kind === 'slab' ? 8.5 : 6.8), l = words(r, R - L, lh, { max: 0.27, open: 0.4, gap: 0.42 }); const x = (L + R) / 2 - l.width / 2; text(t, l.cols, x, y, 1, { bulge: 0.19, foam: 1.5 }); for (const c of l.cols) for (let k = 1; k < c.length; k++) { const a = c[k - 1], b = c[k]; d.chalk.push([[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[2] + x, b[3] + y], [a[2] + x, a[3] + y]]); } });
    d.edge = t.n; merrow(t, out, 2); d.rows = rows; return d;
  },
};
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
// a very long word goes over two or three lines, the way a sign painter would do it
function cut(w) { if (w.length < 12) return [w]; const n = w.length < 19 ? 2 : 3, k = Math.ceil(w.length / n), o = []; for (let i = 0; i < w.length; i += k) o.push(w.slice(i, i + k) + (i + k < w.length ? '-' : '')); return o; }
