// One paint job in, one rectangle of pixels out. Runs in a worker, on the page, or in Node.
import { Cloth, loops, rgb } from './render.js';
import { designs } from './designs.js';
import { poster, hookSide, seam, ribbon, spot } from './poster.js';

export function design(j) { return j.kind === 'poster' ? poster(j.w, j.h, j.lines, j.small, j.colors, j.k) : designs[j.name](j); }

export function work(j) {
  if (j.kind === 'loops') return { w: j.size, h: j.size, px: loops(j.size, j.hex, j.opt) };
  if (j.kind === 'ribbon') return { w: j.size, h: j.size, px: ribbon(j.size, j.hex) };
  if (j.kind === 'seam') { const d = seam(j.w, j.hex), c = new Cloth(Math.ceil(j.w * j.ppm), Math.ceil(d.h * j.ppm), j.ppm, d.colors); c.sew(d.th, 0, d.th.n, { width: 0.9 }); return { w: c.w, h: c.h, px: c.px }; }
  if (j.kind === 'spot') { const d = spot(j.n, j.hex), c = new Cloth(Math.ceil(d.w * j.ppm), Math.ceil(d.h * j.ppm), j.ppm, d.colors); c.sew(d.th); return { w: c.w, h: c.h, px: c.px }; }
  const pad = j.kind === 'poster' ? 0 : 1, p = j.ppm; let d = design(j);
  const W = Math.ceil((d.w + 2 * pad) * p), H = Math.ceil((d.h + 2 * pad) * p), y0 = j.y0 || 0, y1 = Math.min(H, j.y1 || H);
  const back = j.side === 'back'; if (back) { const [t, k] = j.hooks; d = hookSide({ ...d, colors: [...d.colors.slice(0, 3), t, k] }, { border: j.border, clip: j.kind === 'poster' ? [0, 0, d.w, d.h] : null }); d.colors.length = 5; }
  const c = new Cloth(W, y1 - y0, p, d.colors.map((v) => v || '#000000')); c.ox = pad; c.oy = pad - y0 / p; c.y0 = y0;
  c.twill(d.out, back ? d.colors[3] : d.colors[0]); c.sew(d.th);
  return { w: W, h: y1 - y0, y0, H, px: c.px };
}
export { Cloth };
