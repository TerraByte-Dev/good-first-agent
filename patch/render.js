// Lays thread down one stitch at a time and lights every pixel of it. No graphics card, no libraries:
// it writes into a plain RGBA byte array, so it runs the same in Node, a phone or a CI job.
import { S, hash } from './digitize.js';

const LUT = new Uint8ClampedArray(4097);
for (let i = 0; i <= 4096; i++) { const l = i / 4096; LUT[i] = 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * Math.pow(l, 1 / 2.4) - 0.055) + 0.5; }
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
export const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
export const LIGHT = norm([-0.5, -0.66, 0.72]);

export class Cloth {
  // w,h in pixels; ppm = pixels per millimetre
  constructor(w, h, ppm, colors, light = LIGHT) {
    this.w = w; this.h = h; this.ppm = ppm; this.px = new Uint8ClampedArray(w * h * 4);
    this.top = new Uint16Array(w * h); this.sv = new Float32Array(w * h); this.so = new Uint16Array(w * h); // who is on top here, and whose shadow already fell here
    this.setColors(colors); this.setLight(light); this.ox = 0; this.oy = 0; this.y0 = 0; // y0: rows above this band
  }
  setColors(colors) { this.lin = colors.map((c) => rgb(c).map(lin)); this.raw = colors.map(rgb); }
  setLight(L) { this.L = L; const H = norm([L[0], L[1], L[2] + 1]); this.H = H; }

  // twill under the thread, inside a polygon
  twill(outline, hex, { chalk = 0 } = {}) {
    const { w, h, px, ppm } = this, c = rgb(hex).map(lin), P = outline.map(([x, y]) => [(x + this.ox) * ppm, (y + this.oy) * ppm]);
    let y0 = h, y1 = 0; for (const p of P) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(h - 1, Math.ceil(y1));
    const pd = Math.max(3.2, 0.62 * ppm), f = (Math.PI * 2) / pd;
    for (let y = y0; y <= y1; y++) {
      const xs = [];
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if ((a[1] <= y + 0.5) !== (b[1] <= y + 0.5)) xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - 0.5)); x <= Math.min(w - 1, Math.floor(xs[k + 1] - 0.5)); x++) {
        const Y = y + this.y0, d = Math.sin((x * 0.72 + Y) * f), e = Math.sin((x - Y * 0.6) * f * 1.9);
        let s = 0.62 + 0.3 * d + 0.12 * e * (d > -0.2 ? 1 : 0.2) + (hash(x * 92821 + Y * 68917) - 0.5) * 0.12;
        const i = (y * w + x) * 4;
        px[i] = LUT[Math.min(4096, Math.max(0, c[0] * s * 4096)) | 0]; px[i + 1] = LUT[Math.min(4096, Math.max(0, c[1] * s * 4096)) | 0]; px[i + 2] = LUT[Math.min(4096, Math.max(0, c[2] * s * 4096)) | 0]; px[i + 3] = 255;
      }
    }
  }

  // draw stitches from..to
  sew(th, from = 0, to = th.n, { width = 0.42, gain = 1, shadow = 1 } = {}) {
    const a = th.a;
    for (let n = from; n < to; n++) {
      const i = n * S, kind = a[i + 7];
      this.one((a[i] + this.ox) * this.ppm, (a[i + 1] + this.oy) * this.ppm, (a[i + 2] + this.ox) * this.ppm, (a[i + 3] + this.oy) * this.ppm,
        a[i + 4] | 0, a[i + 6] * this.ppm, kind, (kind === 2 ? width * 1.42 : kind === 1 ? width * 0.98 : width) * this.ppm * 0.5, n, gain, shadow, a[i + 8] | 0);
    }
  }

  one(x0, y0, x1, y1, ci, crown, kind, r, id, gain, shadow, ob) {
    const { w, h, px, L, H } = this, col = this.lin[ci];
    let dx = x1 - x0, dy = y1 - y0; const len = Math.hypot(dx, dy); if (len < 0.3) return;
    dx /= len; dy /= len;
    // ---- soft shadow first: thrown away from the light, and a little all round where thread meets cloth
    const sh = Math.min(crown * 0.5 + r * 0.7, 9 * r) * shadow;
    if (sh > 0.5) this.shade(x0 - L[0] * sh * 0.9, y0 - L[1] * sh * 0.9, dx, dy, len, r * 1.6 + sh * 0.7, kind === 1 ? 0.3 : 0.52, ob);
    // ---- the thread
    const R = r + 0.6, ex = 0.5;
    const pad = R + 1, X0 = Math.min(x0, x1) - pad, X1 = Math.max(x0, x1) + pad, Y0 = Math.max(0, Math.floor(Math.min(y0, y1) - pad)), Y1 = Math.min(h - 1, Math.ceil(Math.max(y0, y1) + pad));
    if (X1 < 0 || X0 > w) return;
    const tone = 0.93 + hash(id * 3 + 11) * 0.14;
    const cr = col[0] * tone, cg = col[1] * tone, cb = col[2] * tone;
    const twist = r > 1.5, pitch = r * 3.6, ph = hash(id * 5 + 3) * 6.28;
    const Hx = H[0], Hy = H[1], Hz = H[2], Lx = L[0], Ly = L[1], Lz = L[2];
    const sheen = kind === 1 ? 0.34 : kind === 2 ? 0.3 : 0.46;
    for (let y = Y0; y <= Y1; y++) {
      const py = y + 0.5 - y0; let lo = X0, hi = X1;
      // |d| <= R
      if (Math.abs(dy) > 1e-4) { const c = py * dx, a = (c - R) / dy, b = (c + R) / dy; lo = Math.max(lo, x0 + Math.min(a, b)); hi = Math.min(hi, x0 + Math.max(a, b)); } else if (Math.abs(py * dx) > R) continue;
      // -ex <= t <= len+ex
      if (Math.abs(dx) > 1e-4) { const c = py * dy, a = (-ex - c) / dx, b = (len + ex - c) / dx; lo = Math.max(lo, x0 + Math.min(a, b)); hi = Math.min(hi, x0 + Math.max(a, b)); } else if (py * dy < -ex || py * dy > len + ex) continue;
      let xa = Math.max(0, Math.ceil(lo - 0.5)), xb = Math.min(w - 1, Math.floor(hi - 0.5));
      for (let x = xa; x <= xb; x++) {
        const qx = x + 0.5 - x0, d = -qx * dy + py * dx, t = qx * dx + py * dy;
        const ad = Math.abs(d); let cov = r + 0.5 - ad; if (cov <= 0) continue; if (cov > 1) cov = 1;
        const u = Math.min(1, Math.max(0, t / len)), v = Math.max(-0.98, Math.min(0.98, d / r));
        // slope of the thread as it climbs out of the cloth, over the padding and back down
        const m = 2 * u - 1; let slope;
        if (kind === 2) slope = -crown * m / Math.sqrt(Math.max(0.06, 1 - m * m)) * 2 / len;
        else { const m3 = m * m * m; slope = -crown * 4 * m3 * 2 / len - (kind === 1 ? m3 * m * m * 0.55 : m3 * m * m * m * m * 0.7); }
        if (slope > 2.4) slope = 2.4; else if (slope < -2.4) slope = -2.4;
        // tangent, with the twist of the plies in it
        let tx = dx, ty = dy, tz = slope, k = 1;
        const cv = Math.sqrt(1 - v * v);
        if (twist) { const s = Math.sin((t / pitch) * 6.2832 + v * 1.7 + ph); k = 0.9 + 0.1 * s; tx += -dy * 0.16 * s; ty += dx * 0.16 * s; tz += 0.1 * s * cv; }
        const tl = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz); tx *= tl; ty *= tl; tz *= tl;
        // normal: across the round of the thread, leaning with the slope
        const nl = 1 / Math.sqrt(1 + slope * slope), nx = -dy * v - dx * slope * nl * cv, ny = dx * v - dy * slope * nl * cv, nz = nl * cv;
        let df = nx * Lx + ny * Ly + nz * Lz; if (df < 0) df = 0;
        const th = tx * Hx + ty * Hy + tz * Hz, sn = Math.sqrt(Math.max(0, 1 - th * th));
        let sp = sn * sn; sp *= sp; sp *= sp; const wide = sp; sp *= sp; sp *= sp; // ^8 and ^32
        const nh = Math.max(0, nx * Hx + ny * Hy + nz * Hz);
        const lit = (0.24 + 0.8 * df) * k * (0.62 + 0.38 * cv) * gain;
        const s1 = sheen * wide * 0.5 * nh * k, s2 = sheen * sp * nh * nh * nh * 0.62 * k;
        let R1 = cr * (lit + s1 * 1.5) + s2 * (0.35 + 0.65 * cr) + s1 * 0.03, G1 = cg * (lit + s1 * 1.5) + s2 * (0.35 + 0.65 * cg) + s1 * 0.03, B1 = cb * (lit + s1 * 1.5) + s2 * (0.35 + 0.65 * cb) + s1 * 0.03;
        const q0 = y * w + x, i = q0 * 4; if (cov > 0.5) this.top[q0] = ob;
        const r8 = LUT[R1 >= 1 ? 4096 : (R1 * 4096) | 0], g8 = LUT[G1 >= 1 ? 4096 : (G1 * 4096) | 0], b8 = LUT[B1 >= 1 ? 4096 : (B1 * 4096) | 0];
        if (cov >= 1 || px[i + 3] === 0) { px[i] = r8; px[i + 1] = g8; px[i + 2] = b8; const al = cov * 255; if (al > px[i + 3]) px[i + 3] = al; }
        else { const q = 1 - cov; px[i] = px[i] * q + r8 * cov; px[i + 1] = px[i + 1] * q + g8 * cov; px[i + 2] = px[i + 2] * q + b8 * cov; if (px[i + 3] < 255) px[i + 3] = Math.max(px[i + 3], cov * 255); }
      }
    }
  }

  // darken a soft capsule
  shade(x0, y0, dx, dy, len, R, amt, ob) {
    const { w, h, px, top, sv, so } = this, x1 = x0 + dx * len, y1 = y0 + dy * len;
    const X0 = Math.min(x0, x1) - R, X1 = Math.max(x0, x1) + R, Y0 = Math.max(0, Math.floor(Math.min(y0, y1) - R)), Y1 = Math.min(h - 1, Math.ceil(Math.max(y0, y1) + R));
    if (X1 < 0 || X0 > w) return; const iR = 1 / R;
    for (let y = Y0; y <= Y1; y++) {
      const py = y + 0.5 - y0; let lo = X0, hi = X1;
      if (Math.abs(dy) > 1e-4) { const c = py * dx, a = (c - R) / dy, b = (c + R) / dy; lo = Math.max(lo, x0 + Math.min(a, b)); hi = Math.min(hi, x0 + Math.max(a, b)); } else if (Math.abs(py * dx) > R) continue;
      if (Math.abs(dx) > 1e-4) { const c = py * dy, a = (-R - c) / dx, b = (len + R - c) / dx; lo = Math.max(lo, x0 + Math.min(a, b)); hi = Math.min(hi, x0 + Math.max(a, b)); }
      const xa = Math.max(0, Math.ceil(lo - 0.5)), xb = Math.min(w - 1, Math.floor(hi - 0.5));
      for (let x = xa; x <= xb; x++) {
        const p = y * w + x, i = p * 4; if (px[i + 3] === 0 || top[p] === ob) continue;
        const qx = x + 0.5 - x0, t = qx * dx + py * dy, d = -qx * dy + py * dx, e = t < 0 ? -t : t > len ? t - len : 0;
        const q = Math.sqrt(d * d + e * e) * iR; if (q >= 1) continue;
        const s = amt * (1 - q * q), was = so[p] === ob ? sv[p] : 0; if (s <= was) continue;
        const f = (1 - s) / (1 - was); so[p] = ob; sv[p] = s;
        px[i] *= f; px[i + 1] *= f; px[i + 2] *= f;
      }
    }
  }
}

// ---------- the wall: the soft side of hook and loop, as a tile ----------
// Thousands of little nylon loops, all brushed roughly one way. The average colour is exactly the one asked for.
export function loops(size, hex, { density = 1, seed = 1, len = 11, contrast = 1, lay = 0.6 } = {}) {
  const N = size, px = new Uint8ClampedArray(N * N * 4), c = rgb(hex).map(lin), buf = new Float32Array(N * N).fill(0.6), T = Math.PI * 2;
  let sd = seed * 7919; const rnd = () => hash(sd++), total = Math.round((N * N / 13) * density);
  for (let k = 0; k < total; k++) {
    const z = k / total, turn = (rnd() < 0.5 ? -1 : 1) * (0.2 + rnd() * 0.34), n = Math.round(len * (0.6 + rnd() * 0.8)), lift = 0.74 + 0.3 * z + (rnd() - 0.5) * 0.3;
    let x = rnd() * N, y = rnd() * N, a = lay + (rnd() - 0.5) * 3.4 - turn * n * 0.5;
    for (let s = 0; s < n; s++) {
      const u = s / (n - 1), up = Math.sin(u * Math.PI); a += turn; x += Math.cos(a) * 0.9; y += Math.sin(a) * 0.9;
      const lit = lift * (0.8 + 0.26 * up) * (0.92 + 0.2 * Math.max(0, 0.35 - Math.sin(a) * 0.7 - Math.cos(a) * 0.4)), xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const q = (((yi + j) % N + N) % N) * N + (((xi + i) % N + N) % N), v = Math.min(1, (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * 1.7); buf[q] = buf[q] * (1 - v) + lit * v; }
      const q = (((yi + 2) % N + N) % N) * N + (((xi + 1) % N + N) % N); buf[q] *= 0.93;
    }
  }
  let m = 0; for (let i = 0; i < N * N; i++) m += buf[i]; m /= N * N;
  for (let i = 0; i < N * N; i++) { const s = 1 + (buf[i] / m - 1) * contrast, hot = Math.max(0, s - 1.12) * 0.22; for (let k = 0; k < 3; k++) px[i * 4 + k] = LUT[Math.min(4096, Math.max(0, (c[k] * s + hot) * 4096)) | 0]; px[i * 4 + 3] = 255; }
  return px;
}
