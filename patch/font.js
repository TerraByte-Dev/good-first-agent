// A stroke font made for satin stitch. Every letter is a list of columns; a column is a list of rungs
// [lx, ly, rx, ry]. The needle zigzags between the two rails, so letters can be any width or height
// while the strokes stay the same thickness (a real satin column can't be stretched either).

const lerp = (a, b, t) => a + (b - a) * t;

// straight column between two rungs
const bar = (a, b) => [a, b];

// one rounded corner of a bowl. (x, y) is the outer corner of the box, sx/sy point into the box.
// The inner rail keeps the stroke thickness even when the letter is tight, so counters never close up.
function corner(x, y, sx, sy, R, v, t, a0, a1, flip) {
  const n = 10, out = [], ri = Math.max(0.12 * Math.min(v, t), Math.min(R - v, R - t));
  const ox = x + sx * R, oy = y + sy * R, ix = x + sx * (v + ri), iy = y + sy * (t + ri);
  for (let i = 0; i <= n; i++) {
    const a = lerp(a0, a1, i / n), c = Math.cos(a), s = Math.sin(a);
    const o = [ox + R * c, oy + R * s], k = [ix + ri * c, iy + ri * s];
    out.push(flip ? [k[0], k[1], o[0], o[1]] : [o[0], o[1], k[0], k[1]]);
  }
  return out;
}

const PI = Math.PI;

// glyph(ch, w, h, v, t): w,h = box, v = upright thickness, t = crossbar thickness
export function glyph(ch, w, h, v, t) {
  const R = Math.min(w / 2, Math.max(v, t) * 1.32, h / 4);
  const m = h * 0.5;                          // waist
  const o = Math.min(v, t) * 0.12;            // overlap so joins never gap
  const stem = (x, y0, y1) => bar([x, y0, x + v, y0], [x, y1, x + v, y1]);
  const beam = (y, x0, x1) => bar([x0, y, x0, y + t], [x1, y, x1, y + t]);
  const slant = (x0, y0, x1, y1, k = v) => bar([x0, y0, x0 + k, y0], [x1, y1, x1 + k, y1]);
  // bowls, drawn as one continuous column
  const TL = (x, y) => corner(x, y, 1, 1, R, v, t, -PI / 2, -PI, false);
  const TR = (x, y) => corner(x, y, -1, 1, R, v, t, -PI / 2, 0, false);
  const BR = (x, y) => corner(x, y, -1, -1, R, v, t, 0, PI / 2, false);
  const BL = (x, y) => corner(x, y, 1, -1, R, v, t, PI, PI / 2, false);
  const rev = (c) => c.slice().reverse();
  switch (ch) {
    case 'A': {
      const k = v * 0.98, a = v * 1.22, l0 = w / 2 - a / 2, y = h * 0.64, at = (yy) => lerp(l0, 0, yy / h), b = t * 0.8;
      return [bar([at(y) + k * 0.6, y, at(y) + k * 0.6, y + b], [w - at(y) - k * 0.6, y, w - at(y) - k * 0.6, y + b]), slant(l0, 0, 0, h, k), slant(w / 2 + a / 2 - k, 0, w - k, h, k)];
    }
    case 'B': return [
      [[v - o, 0, v - o, t], [w - R - v * 0.12, 0, w - R - v * 0.12, t], ...TR(w - v * 0.12, 0), ...BR(w - v * 0.12, m + t / 2), [v - o, m + t / 2, v - o, m - t / 2]],
      [[v - o, m - t / 2, v - o, m + t / 2], [w - R, m - t / 2, w - R, m + t / 2], ...TR(w, m - t / 2), ...BR(w, h), [v - o, h, v - o, h - t]],
      stem(0, 0, h)];
    case 'C': return [[[w, h * 0.34, w - v, h * 0.34], ...rev(TR(w, 0)), ...TL(0, 0), ...BL(0, h), ...rev(BR(w, h)), [w, h * 0.66, w - v, h * 0.66]]];
    case 'D': return [[[v - o, 0, v - o, t], ...TR(w, 0), ...BR(w, h), [v - o, h, v - o, h - t]], stem(0, 0, h)];
    case 'E': return [beam(0, v - o, w), beam(m - t / 2, v - o, w * 0.9), beam(h - t, v - o, w), stem(0, 0, h)];
    case 'F': return [beam(0, v - o, w), beam(m - t / 2, v - o, w * 0.9), stem(0, 0, h)];
    case 'G': return [[[w, h * 0.32, w - v, h * 0.32], ...rev(TR(w, 0)), ...TL(0, 0), ...BL(0, h), ...rev(BR(w, h)), [w, m, w - v, m]], beam(m, w * 0.52, w - v + o)];
    case 'H': return [beam(m - t / 2, v - o, w - v + o), stem(0, 0, h), stem(w - v, 0, h)];
    case 'I': return [stem((w - v) / 2, 0, h)];
    case 'J': return [[[w, 0, w - v, 0], ...BR(w, h), ...rev(BL(0, h)), [0, h * 0.66, v, h * 0.66]]];
    case 'K': return [slant(w - v * 1.06, 0, v * 0.55, h * 0.6, v * 1.06), slant(v * 0.98, h * 0.4, w - v * 1.06, h, v * 1.06), stem(0, 0, h)];
    case 'L': return [beam(h - t, v - o, w), stem(0, 0, h)];
    case 'M': { const k = v * 0.92; return [slant(0, 0, w / 2 - k / 2, h * 0.72, k), slant(w - k, 0, w / 2 - k / 2, h * 0.72, k), stem(0, 0, h), stem(w - v, 0, h)]; }
    case 'N': return [slant(0, 0, w - v * 1.06, h, v * 1.06), stem(0, 0, h), stem(w - v, 0, h)];
    case 'O': case '0': return [[...TL(0, 0), ...BL(0, h), ...rev(BR(w, h)), ...rev(TR(w, 0)), [w / 2, 0, w / 2, t], TL(0, 0)[0]]];
    case 'P': return [[[v - o, 0, v - o, t], ...TR(w, 0), ...BR(w, h * 0.56), [v - o, h * 0.56, v - o, h * 0.56 - t]], stem(0, 0, h)];
    case 'Q': return [[...TL(0, 0), ...BL(0, h), ...rev(BR(w, h)), ...rev(TR(w, 0)), [w / 2, 0, w / 2, t], TL(0, 0)[0]], slant(w * 0.46, h * 0.7, w - v * 0.7, h * 1.06, v)];
    case 'R': return [slant(w * 0.36, h * 0.5, w - v * 1.05, h, v * 1.05), [[v - o, 0, v - o, t], ...TR(w, 0), ...BR(w, h * 0.56), [v - o, h * 0.56, v - o, h * 0.56 - t]], stem(0, 0, h)];
    case 'S': return [[[w, h * 0.29, w - v, h * 0.29], ...rev(TR(w, 0)), ...TL(0, 0), ...corner(0, m + t / 2, 1, -1, R, v, t, PI, PI / 2, false),
      ...corner(w, m - t / 2, -1, 1, R, v, t, -PI / 2, 0, true), ...BR(w, h).map(f), ...rev(BL(0, h)).map(f), [v, h * 0.71, 0, h * 0.71]]];
    case 'T': return [stem((w - v) / 2, t - o, h), beam(0, 0, w)];
    case 'U': return [[[0, 0, v, 0], ...BL(0, h), ...rev(BR(w, h)), [w, 0, w - v, 0]]];
    case 'V': { const k = v * 1.04; return [slant(w - k, 0, w / 2 - k / 2, h, k), slant(0, 0, w / 2 - k / 2, h, k)]; }
    case 'W': { const k = v * 0.94, q = w * 0.27; return [slant(w - k, 0, w - q - k / 2, h, k), slant(w / 2 - k / 2, h * 0.24, w - q - k / 2, h, k), slant(w / 2 - k / 2, h * 0.24, q - k / 2, h, k), slant(0, 0, q - k / 2, h, k)]; }
    case 'X': { const k = v * 1.1; return [slant(w - k, 0, 0, h, k), slant(0, 0, w - k, h, k)]; }
    case 'Y': { const k = v * 1.06; return [stem((w - v) / 2, h * 0.5, h), slant(w - k, 0, w / 2 - k / 2, h * 0.58, k), slant(0, 0, w / 2 - k / 2, h * 0.58, k)]; }
    case 'Z': return [slant(w - v * 1.15, t * 0.6, 0, h - t * 0.6, v * 1.15), beam(0, 0, w), beam(h - t, 0, w)];
    case '1': return [slant((w - v) / 2 - v * 0.2, 0, 0, h * 0.24, v * 0.9), stem((w - v) / 2 + v * 0.12, 0, h)];
    case '2': return [[[0, h * 0.3, v, h * 0.3], ...rev(TL(0, 0)), ...TR(w, 0), [w, h * 0.34, w - v, h * 0.36], [v * 1.15, h - t * 0.7, 0, h - t * 0.7]], beam(h - t, 0, w)];
    case '3': return [
      [[0, h * 0.27, v, h * 0.27], ...rev(TL(0, 0)), ...TR(w * 0.97, 0), ...BR(w * 0.97, m + t / 2), [w * 0.34, m + t / 2, w * 0.34, m - t / 2]],
      [[w * 0.34, m - t / 2, w * 0.34, m + t / 2], ...TR(w, m - t / 2), ...BR(w, h), ...rev(BL(0, h)), [0, h * 0.73, v, h * 0.73]]];
    case '4': return [slant(w - v * 1.9, 0, 0, h * 0.7, v * 0.96), beam(h * 0.66, 0, w), stem(w - v * 1.3, 0, h)];
    case '5': return [beam(0, 0, w * 0.94), stem(0, 0, h * 0.5), [[v * 0.3, h * 0.4, v * 0.3, h * 0.4 + t], ...TR(w, h * 0.4), ...BR(w, h), ...rev(BL(0, h)), [0, h * 0.72, v, h * 0.72]]];
    case '6': return [[[w, h * 0.27, w - v, h * 0.27], ...rev(TR(w, 0)), ...TL(0, 0), ...BL(0, h), ...rev(BR(w, h)), ...rev(TR(w, h * 0.42)), [v * 0.8, h * 0.42, v * 0.8, h * 0.42 + t]]];
    case '7': return [slant(w - v * 1.1, t * 0.6, w * 0.16, h, v * 1.1), beam(0, 0, w)];
    case '8': return [[...TL(0, 0), ...BL(0, m + t / 2), ...rev(BR(w, m + t / 2)), ...rev(TR(w, 0)), TL(0, 0)[0]], [...TL(0, m - t / 2), ...BL(0, h), ...rev(BR(w, h)), ...rev(TR(w, m - t / 2)), TL(0, m - t / 2)[0]]];
    case '9': return [[[0, h * 0.73, v, h * 0.73], ...BL(0, h), ...rev(BR(w, h)), ...rev(TR(w, 0)), ...TL(0, 0), ...BL(0, h * 0.58), [w - v * 0.8, h * 0.58, w - v * 0.8, h * 0.58 - t]]];
    case '.': return [bar([0, h - v, v, h - v], [0, h, v, h])];
    case ',': return [bar([0, h - v, v, h - v], [-v * 0.3, h + v * 0.6, v * 0.5, h + v * 0.6])];
    case ':': return [bar([0, h * 0.24, v, h * 0.24], [0, h * 0.24 + v, v, h * 0.24 + v]), bar([0, h - v, v, h - v], [0, h, v, h])];
    case '!': return [bar([0, 0, v, 0], [v * 0.12, h * 0.68, v * 0.88, h * 0.68]), bar([0, h - v, v, h - v], [0, h, v, h])];
    case '\'': return [bar([0, 0, v, 0], [v * 0.2, h * 0.28, v * 0.8, h * 0.28])];
    case '-': return [beam(m - t / 2, 0, w)];
    case '+': return [beam(m - t / 2, 0, w), stem((w - v) / 2, m - w / 2, m + w / 2)];
    case '/': return [slant(w - v * 0.95, 0, 0, h, v * 0.95)];
    case '#': { const k = v * 0.7, b = t * 0.72; const bm = (y) => bar([0, y, 0, y + b], [w, y, w, y + b]); return [bm(h * 0.27), bm(h * 0.6), slant(w * 0.3, h * 0.08, w * 0.12, h * 0.92, k), slant(w * 0.72, h * 0.08, w * 0.54, h * 0.92, k)]; }
    case '%': return [slant(w - v * 0.8, 0, 0, h, v * 0.8), bar([0, h * 0.06, v, h * 0.06], [0, h * 0.06 + v, v, h * 0.06 + v]), bar([w - v, h * 0.94 - v, w, h * 0.94 - v], [w - v, h * 0.94, w, h * 0.94])];
    case '?': return [[[0, h * 0.28, v, h * 0.28], ...rev(TL(0, 0)), ...TR(w, 0), ...BR(w, h * 0.5), [w / 2, h * 0.5, w / 2, h * 0.5 - t]], stem((w - v) / 2, h * 0.42, h * 0.68), bar([(w - v) / 2, h - v, (w + v) / 2, h - v], [(w - v) / 2, h, (w + v) / 2, h])];
    default: return [];
  }
}
const f = (r) => [r[2], r[3], r[0], r[1]];

// natural width of a letter as a share of the "normal" width
export const WIDE = { A: 1.16, M: 1.36, W: 1.46, I: 'v', '.': 'v', ',': 'v', ':': 'v', '!': 'v', '\'': 'v', '1': 0.66, ' ': 0.42, '-': 0.56, '/': 0.8, '#': 1.1, T: 0.98, L: 0.88, F: 0.92, E: 0.94, J: 0.88 };

// layout a line of text. Returns { cols, width }
export function line(text, { w, h, v, t = v, gap = v * 0.42 }) {
  let x = 0; const cols = [];
  for (const ch of text.toUpperCase()) {
    const k = WIDE[ch] ?? 1, cw = k === 'v' ? v : w * k;
    if (ch !== ' ') for (const c of glyph(ch, cw, h, v, t)) if (c.length) cols.push(c.map((r) => [r[0] + x, r[1], r[2] + x, r[3]]));
    x += cw + (ch === ' ' ? 0 : gap);
  }
  return { cols, width: x - gap };
}

// width a line would take
export function measure(text, o) { return line(text, o).width; }

// fit text into a box: solves the letter width so the line is exactly boxW wide
export function fit(text, boxW, h, v, t = v, gap = v * 0.42) {
  let fixed = 0, units = 0;
  for (const ch of text.toUpperCase()) { const k = WIDE[ch] ?? 1; if (k === 'v') fixed += v; else units += k; if (ch !== ' ') fixed += gap; }
  const w = Math.max(v * 1.5, (boxW - fixed + gap) / Math.max(units, 0.001));
  return line(text, { w, h, v, t, gap });
}

// the same, but it also picks a stroke that leaves the counters open however tight the letters get
export function words(text, boxW, h, { max = 0.23, open = 0.3, gap = 0.78 } = {}) {
  let v = h * max, l;
  for (let i = 0; i < 12; i++) { let fixed = 0, units = 0; for (const ch of text.toUpperCase()) { const k = WIDE[ch] ?? 1; if (k === 'v') fixed += v; else units += k; if (ch !== ' ') fixed += v * gap; } const w = (boxW - fixed + v * gap) / Math.max(units, 0.001); l = line(text, { w: Math.max(w, v * 1.4), h, v, t: Math.min(v * 0.94, h * 0.2), gap: v * gap }); if (v <= w * open || v < 0.5) break; v = Math.max(0.5, Math.min(v * 0.96, w * open)); }
  return l;
}
