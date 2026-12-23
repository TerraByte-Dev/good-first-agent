// Sends paint jobs to a few workers. If the page isn't allowed to start one, paints here in small bites instead.
const E = globalThis.Patch;
let pool = null, tried = false; const wait = [], flight = new Map(); let id = 0;

function start() {
  tried = true;
  try {
    const src = document.getElementById('engine').textContent + ';onmessage=(e)=>{const r=Patch.work(e.data.j);postMessage({id:e.data.id,r},[r.px.buffer])}';
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })), n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
    pool = Array.from({ length: n }, () => {
      const w = new Worker(url); w.busy = false;
      w.onmessage = (e) => { const f = flight.get(e.data.id); flight.delete(e.data.id); w.busy = false; f.ok(e.data.r); next(); };
      w.onerror = () => { const lost = [...flight.values()].map((f) => f.item); flight.clear(); pool = null; wait.unshift(...lost); next(); };
      return w;
    });
  } catch { pool = null; }
}
function next() {
  if (pool) { for (const w of pool) { if (w.busy || !wait.length) continue; const it = wait.shift(), k = ++id; w.busy = true; flight.set(k, { ok: it.ok, item: it }); w.postMessage({ id: k, j: it.j }); } }
  else if (wait.length && !next.t) next.t = setTimeout(() => { next.t = 0; const it = wait.shift(); it.ok(E.work(it.j)); next(); }, 0);
}
export function paint(j, first) { if (!tried) start(); return new Promise((ok) => { const it = { j, ok }; first ? wait.unshift(it) : wait.push(it); next(); }); }
export const lanes = () => (pool ? pool.length : 1);

// paint a whole patch onto a canvas, in bands when it is big; resolves when every band is down
export function onto(canvas, j, bands = 1, first = false) {
  const pad = j.kind === 'poster' ? 0 : 1, d = j.kind === 'poster' ? j : E.design(j), W = Math.ceil((d.w + 2 * pad) * j.ppm), H = Math.ceil((d.h + 2 * pad) * j.ppm);
  canvas.width = W; canvas.height = H; const g = canvas.getContext('2d'), list = [];
  for (let i = 0; i < bands; i++) { const y0 = Math.floor((H * i) / bands), y1 = Math.floor((H * (i + 1)) / bands); list.push(paint({ ...j, y0, y1 }, first).then((r) => g.putImageData(new ImageData(new Uint8ClampedArray(r.px.buffer || r.px), r.w, r.h), 0, y0))); }
  return Promise.all(list).then(() => canvas);
}
