// Peeling a stiff patch off a wall, drawn in plain 2D canvas.
// The sheet leaves the wall along a straight line, bends round a cylinder of radius R and comes back over itself.
// Everything is measured along d, the direction it is being pulled: x' = 0 at the edge that lifts first.

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// how far a set of outline points reaches along d
export function span(out, dx, dy) { let a = 1e9, b = -1e9; for (const [x, y] of out) { const v = x * dx + y * dy; if (v < a) a = v; if (v > b) b = v; } return [a, b]; }

export function drawPeel(g, P) {
  // P: { front, back, blur, w, h, x, y, dpr, out, dx, dy, s, R, lean }
  const { front, back, blur, w, h, x, y, dx, dy, s, R } = P, [x0] = span(P.out, dx, dy), a = Math.atan2(dy, dx), D = Math.hypot(w, h) * 1.2;
  const top = Math.min(Math.PI, s / R), S = x0 + s; // S: the contact line; top: how far round the cylinder the lifted edge has got
  const local = () => { g.translate(x, y); g.rotate(a); };          // x' axis is now along d, origin at the patch's own origin
  const img = (im) => { g.rotate(-a); g.drawImage(im, 0, 0, w, h); };
  const band = (p0, p1) => { g.beginPath(); g.rect(p0, -D, p1 - p0, D * 2); g.clip(); };

  // shadow on the wall where the patch still sits
  { const t = P.tmp || (P.tmp = document.createElement('canvas')), z = blur.width / (w + 2 * P.bp); if (t.width !== blur.width) { t.width = blur.width; t.height = blur.height; }
    const q = t.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'; q.drawImage(blur, 0, 0); q.globalCompositeOperation = 'destination-in';
    q.setTransform(z, 0, 0, z, P.bp * z, P.bp * z); q.rotate(a); const f = q.createLinearGradient(S - R * 0.2, 0, S + R * 1.4, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); q.fillStyle = f; q.fillRect(-D * 2, -D * 2, D * 5, D * 4);
    g.save(); g.globalAlpha = 0.5; g.drawImage(t, x + P.sx - P.bp, y + P.sy - P.bp, w + 2 * P.bp, h + 2 * P.bp); g.restore(); }
  // shadow the lifted part throws on the wall behind the fold
  if (s > 2) { g.save(); local(); const q = Math.min(R * 1.5, s); band(S - q * 1.15, S); const gr = g.createLinearGradient(S - q * 1.15, 0, S, 0); gr.addColorStop(0, 'rgba(60,20,0,0)'); gr.addColorStop(1, 'rgba(60,20,0,.42)'); g.globalAlpha = 1;
    // only as wide as the patch is here, and its sides go soft the further out they get
    const [e0, e1] = chord(P, a, S), far = S - q * 1.15; g.fillStyle = gr; g.globalAlpha = 0.19; for (let k = 0; k < 7; k++) { const n = q * (k * 0.17 - 0.12); g.beginPath(); g.moveTo(S, e0); g.lineTo(S, e1); g.lineTo(far, e1 - n); g.lineTo(far, e0 + n); g.closePath(); g.fill(); } g.restore(); }

  // the part still stuck down
  g.save(); local(); band(S, S + D * 3); img(front); g.restore();

  // the front, bending up
  const N = clamp(Math.round(R / 5), 6, 18), half = Math.min(top, Math.PI / 2);
  for (let i = 0; i < N; i++) {
    const t0 = (half * i) / N, t1 = (half * (i + 1)) / N, p0 = S - R * Math.sin(t1), p1 = S - R * Math.sin(t0), m0 = S - R * t1, m1 = S - R * t0;
    if (p1 - p0 < 0.02) continue; g.save(); local(); band(p0 - 0.35, p1 + 0.35); g.translate(p0, 0); g.scale((p1 - p0) / (m1 - m0), 1); g.translate(-m0, 0); img(front);
    shade(g, P.out, 0.5 * Math.sin((t0 + t1) / 2), 0); g.restore();
  }
  if (top > Math.PI / 2) {
    const reach = s - Math.PI * R; // how much lies flat on top
    // shadow of the lifted flap on the patch and wall under it
    g.save(); local(); band(S - R, S + D * 2); g.globalAlpha = clamp(s / (R * 4), 0.18, 0.55); const o = R * 0.42; // light from the top left
    g.rotate(-a); g.translate(o * 0.62, o * 0.8); g.rotate(a); const c = 2 * S - Math.PI * R; g.translate(c, 0); g.scale(-1, 1); g.rotate(-a); g.drawImage(blur, -P.bp, -P.bp, w + 2 * P.bp, h + 2 * P.bp); g.restore();
    // the back, coming over the top of the roll
    for (let i = 0; i < N; i++) {
      const A = Math.PI / 2, t0 = A + ((top - A) * i) / N, t1 = A + ((top - A) * (i + 1)) / N, p0 = S - R * Math.sin(t0), p1 = S - R * Math.sin(t1), m0 = S - R * t0, m1 = S - R * t1;
      if (p1 - p0 < 0.02) continue; g.save(); local(); band(p0 - 0.35, p1 + 0.35); g.translate(p0, 0); g.scale((p1 - p0) / (m1 - m0), 1); g.translate(-m0, 0); img(back);
      const n = -Math.cos((t0 + t1) / 2); shade(g, P.out, 0.62 * (1 - n), 0.3 * Math.exp(-(((n - 0.62) / 0.2) ** 2))); g.restore();
    }
    if (reach > 0) { g.save(); local(); band(S - 0.35, S + D * 2); g.translate(2 * S - Math.PI * R, 0); g.scale(-1, 1); img(back); g.restore(); }
  }
}

// lighten or darken this strip of the sheet and nothing under it
function shade(g, out, dark, light) {
  if (dark <= 0.01 && light <= 0.01) return;
  g.globalCompositeOperation = 'source-atop'; g.beginPath(); out.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  if (dark > 0.01) { g.fillStyle = `rgba(20,4,10,${dark.toFixed(3)})`; g.fill(); }
  if (light > 0.01) { g.fillStyle = `rgba(255,246,230,${light.toFixed(3)})`; g.fill(); }
}

// where the contact line enters and leaves the patch, in y'
function chord(P, a, S) {
  const c = Math.cos(a), n = Math.sin(a), out = P.out; let lo = 1e9, hi = -1e9;
  for (let i = 0; i < out.length; i++) { const A = out[i], B = out[(i + 1) % out.length], u = A[0] * c + A[1] * n - S, v = B[0] * c + B[1] * n - S; if ((u <= 0) !== (v <= 0)) { const t = u / (u - v), X = A[0] + (B[0] - A[0]) * t, Y = A[1] + (B[1] - A[1]) * t, q = -X * n + Y * c; if (q < lo) lo = q; if (q > hi) hi = q; } }
  return lo > hi ? [0, 0] : [lo, hi];
}
export { chord, clamp, TAU };
