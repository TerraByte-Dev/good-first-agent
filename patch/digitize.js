// Turns shapes into thread. All units are millimetres.
// A stitch is 9 numbers: x0, y0, x1, y1, colour index, lift (how high it sits), crown (how much it bulges), kind, object.
// kind: 0 satin, 1 fill, 2 border, 3 running stitch

export const S = 9;
export const KIND = { satin: 0, fill: 1, border: 2, run: 3 };

export class Thread {
  constructor(cap = 4096) { this.a = new Float32Array(cap * S); this.n = 0; this.obj = 0; }
  add(x0, y0, x1, y1, c, lift, crown, kind) {
    if (this.n * S + S > this.a.length) { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; }
    const i = this.n++ * S, a = this.a;
    a[i] = x0; a[i + 1] = y0; a[i + 2] = x1; a[i + 3] = y1; a[i + 4] = c; a[i + 5] = lift; a[i + 6] = crown; a[i + 7] = kind; a[i + 8] = this.obj;
  }
}

export const hash = (i) => { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

// satin: zigzag between two rails
export function satin(th, rungs, c, { gap = 0.33, lift = 0.35, pull = 0.12, bulge = 0.2, jitter = 0.05, foam = 1.1 } = {}) {
  // arc length on the longer rail so outside curves stay covered
  const seg = [0]; let len = 0;
  for (let i = 1; i < rungs.length; i++) {
    const p = rungs[i - 1], q = rungs[i];
    len += Math.max(Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(q[2] - p[2], q[3] - p[3]));
    seg.push(len);
  }
  if (len < 0.01) return;
  const n = Math.max(2, Math.round(len / gap)); let k = 1; th.obj++;
  const at = (s) => {
    while (k < seg.length - 1 && seg[k] < s) k++;
    const d = seg[k] - seg[k - 1] || 1, t = (s - seg[k - 1]) / d, p = rungs[k - 1], q = rungs[k];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, p[3] + (q[3] - p[3]) * t];
  };
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const r = at((i / n) * len), w = Math.hypot(r[2] - r[0], r[3] - r[1]) || 1;
    const ux = (r[2] - r[0]) / w, uy = (r[3] - r[1]) / w;
    const j0 = (hash(th.n * 2 + 1) - 0.5) * 2 * jitter - pull, j1 = (hash(th.n * 2 + 2) - 0.5) * 2 * jitter - pull;
    const L = [r[0] + ux * j0, r[1] + uy * j0], Rr = [r[2] - ux * j1, r[3] - uy * j1];
    const crown = Math.min(foam, w * bulge);
    if (i % 2 === 0) th.add(L[0], L[1], Rr[0], Rr[1], c, lift, crown, 0);
    else th.add(Rr[0], Rr[1], L[0], L[1], c, lift, crown, 0);
    prev = r;
  }
}

// even-odd scanline fill in rows of running stitches (tatami)
export function fill(th, polys, c, { angle = 0, gap = 0.36, len = 3.4, lift = 0.05, crown = 0.12, step = [0, 0.34, 0.67], inset = 0, wobble = null } = {}) {
  const ca = Math.cos(-angle), sa = Math.sin(-angle), cb = Math.cos(angle), sb = Math.sin(angle);
  const rot = polys.map((p) => p.map(([x, y]) => [x * ca - y * sa, x * sa + y * ca]));
  let y0 = 1e9, y1 = -1e9;
  for (const p of rot) for (const q of p) { if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
  let row = Math.ceil(y0 / gap), flip = false; th.obj++;
  for (; row * gap <= y1; row++) {
    const y = row * gap + 1e-4, xs = [];
    for (const p of rot) for (let i = 0, m = p.length; i < m; i++) {
      const a = p[i], b = p[(i + 1) % m];
      if ((a[1] <= y) !== (b[1] <= y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
    }
    xs.sort((a, b) => a - b);
    const off = step[((row % step.length) + step.length) % step.length] * len;
    for (let i = 0; i + 1 < xs.length; i += 2) {
      let a = xs[i] + inset, b = xs[i + 1] - inset;
      if (b - a < 0.25) continue;
      const pts = [a];
      let g = Math.ceil((a - off + 0.6) / len) * len + off;
      for (; g < b - 0.6; g += len) pts.push(g + (hash((row * 7919) ^ Math.round(g * 13)) - 0.5) * 0.16);
      pts.push(b);
      if (flip) pts.reverse();
      for (let j = 1; j < pts.length; j++) {
        let ya = y, yb = y;
        if (wobble) { ya += wobble(pts[j - 1], y); yb += wobble(pts[j], y); }
        th.add(pts[j - 1] * cb - ya * sb, pts[j - 1] * sb + ya * cb, pts[j] * cb - yb * sb, pts[j] * sb + yb * cb, c, lift, crown, 1);
      }
      flip = !flip;
    }
  }
}

// running stitch along a polyline
export function run(th, pts, c, { len = 2.4, gapLen = 0, lift = 0.2, crown = 0.12 } = {}) {
  th.obj++; const P = resample(pts, 0.2, false); let i = 0; const step = Math.max(1, Math.round(len / 0.2)), skip = Math.round(gapLen / 0.2);
  while (i < P.length - 1) { const j = Math.min(P.length - 1, i + step); th.add(P[i][0], P[i][1], P[j][0], P[j][1], c, lift, crown, 3); i = j + skip; }
}

// evenly spaced points along a line
export function resample(pts, d, closed) {
  const P = closed ? [...pts, pts[0]] : pts, out = [P[0].slice()]; let need = d;
  for (let i = 1; i < P.length; i++) {
    let [ax, ay] = P[i - 1]; const [bx, by] = P[i]; let L = Math.hypot(bx - ax, by - ay);
    while (L >= need) { const t = need / L; ax += (bx - ax) * t; ay += (by - ay) * t; out.push([ax, ay]); L -= need; need = d; }
    need -= L;
  }
  return out;
}

// merrowed edge: thick slanted thread rolled over the rim
export function merrow(th, outline, c, { w = 3.1, gap = 0.52, slant = 0.9, lift = 0.5 } = {}) {
  th.obj++; let P = resample(outline, gap, true); const n = P.length, k = Math.max(1, Math.round(slant / gap));
  const N = P.map((_, i) => { const a = P[(i + n - 2) % n], b = P[(i + 2) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  // make normals point inward
  let area = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
  const s = area > 0 ? 1 : -1;
  for (let q = 0; q < n + k * 2; q++) { // runs past the start so the join is buried
    const i = q % n, a = P[i], j = (i + k) % n, b = P[j], m = N[j];
    const e = (hash(i * 31 + 7) - 0.5) * 0.12;
    th.add(a[0] - s * N[i][0] * 0.25, a[1] - s * N[i][1] * 0.25, b[0] + s * m[0] * (w + e), b[1] + s * m[1] * (w + e), c, lift, w * 0.5, 2);
  }
}

// ---------- shapes ----------
export const poly = {
  rrect(x, y, w, h, r, n = 14) {
    const out = [], add = (cx, cy, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + (i / n) * Math.PI / 2; out.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
    add(x + w - r, y + r, -Math.PI / 2); add(x + w - r, y + h - r, 0); add(x + r, y + h - r, Math.PI / 2); add(x + r, y + r, Math.PI);
    return out;
  },
  ellipse(cx, cy, rx, ry = rx, n = 96) { const o = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return o; },
  // any polygon with its corners rounded (a merrow machine can't turn a sharp corner)
  soft(pts, r, n = 9) {
    const out = [], m = pts.length;
    for (let i = 0; i < m; i++) {
      const p = pts[(i + m - 1) % m], q = pts[i], s = pts[(i + 1) % m];
      const l1 = Math.hypot(p[0] - q[0], p[1] - q[1]), l2 = Math.hypot(s[0] - q[0], s[1] - q[1]);
      const d1 = [(p[0] - q[0]) / l1, (p[1] - q[1]) / l1], d2 = [(s[0] - q[0]) / l2, (s[1] - q[1]) / l2];
      const cos = d1[0] * d2[0] + d1[1] * d2[1], ang = Math.acos(Math.max(-1, Math.min(1, cos)));
      const t = Math.min(r / Math.tan(ang / 2), l1 * 0.48, l2 * 0.48);
      const a = [q[0] + d1[0] * t, q[1] + d1[1] * t], b = [q[0] + d2[0] * t, q[1] + d2[1] * t];
      for (let k = 0; k <= n; k++) { const u = k / n, v = 1 - u; out.push([v * v * a[0] + 2 * u * v * q[0] + u * u * b[0], v * v * a[1] + 2 * u * v * q[1] + u * u * b[1]]); }
    }
    return out;
  },
  move(p, dx, dy, k = 1) { return p.map(([x, y]) => [x * k + dx, y * k + dy]); },
};

export function text(th, cols, x, y, c, opt) { for (const r of cols) satin(th, r.map((q) => [q[0] + x, q[1] + y, q[2] + x, q[3] + y]), c, opt); }

// split long straight columns so they can bend
export function subdivide(col, d = 1.4) {
  const out = [col[0]];
  for (let i = 1; i < col.length; i++) {
    const p = col[i - 1], q = col[i], l = Math.max(Math.hypot(q[0] - p[0], q[1] - p[1]), Math.hypot(q[2] - p[2], q[3] - p[3])), n = Math.max(1, Math.ceil(l / d));
    for (let k = 1; k <= n; k++) { const t = k / n; out.push(p.map((v, j) => v + (q[j] - v) * t)); }
  }
  return out;
}

// text bent round a circle. up = true reads along the top, false along the bottom
export function arcText(th, laid, h, cx, cy, r, c, { up = true, mid = -Math.PI / 2, opt } = {}) {
  const { cols, width } = laid;
  for (const col of cols) {
    const bent = subdivide(col).map((q) => { const o = []; for (let k = 0; k < 4; k += 2) { const x = q[k] - width / 2, y = q[k + 1]; const R = up ? r + h - y : r + y, a = up ? mid + x / (r + h / 2) : -mid - x / (r + h / 2); o.push(cx + R * Math.cos(a), cy + R * Math.sin(a)); } return o; });
    satin(th, bent, c, opt);
  }
}

// a satin ring (radial stitches), the thing that makes a record look like a record
export function ring(th, cx, cy, r0, r1, c, { a0 = 0, a1 = Math.PI * 2, opt } = {}) {
  const n = Math.max(12, Math.round(((a1 - a0) * r1) / 1.5)), col = [];
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, x = Math.cos(a), y = Math.sin(a); col.push([cx + r1 * x, cy + r1 * y, cx + r0 * x, cy + r0 * y]); }
  satin(th, col, c, opt);
}

// satin along an open path, constant width
export function stroke(th, pts, w, c, opt) {
  const P = resample(pts, 0.8, false), n = P.length, col = [];
  for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; col.push([P[i][0] + (nx * w) / 2, P[i][1] + (ny * w) / 2, P[i][0] - (nx * w) / 2, P[i][1] - (ny * w) / 2]); }
  satin(th, col, c, opt);
}

export const curve = (a, b, c, d, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]; });
