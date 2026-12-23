// The other half of the page: say a job in three words, hold it down, and the machine sews it.
const E = globalThis.Patch, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), $ = (s) => document.querySelector(s);

export function machine({ sound, clip, dpr, config, still }) {
  const say = $('#say'), hoop = $('#hoop'), piece = $('#piece'), needle = $('#needle'), press = $('#press'), after = $('#after'), g = piece.getContext('2d');
  let d, cloth, img, u, i = 0, seed = 0, down = false, speed = 0, done = false, raf = 0, t0 = 0, beat = 0, ready = false, shot = null, tipX = 0, tipY = 0, sx = 0, sy = 0, NH = 330, fade = null;

  function blank() {
    const words = say.value.trim() || 'your words'; d = E.design({ name: 'word', words, seed }); done = false; i = d.from; after.hidden = true; press.hidden = false; press.textContent = 'Hold it down to sew'; if (shot) { shot.remove(); shot = null; piece.style.visibility = needle.style.visibility = ''; }
    const W = innerWidth, wide = matchMedia('(min-width: 1000px) and (min-aspect-ratio: 6/5)').matches; u = wide ? Math.min(9, (W * 0.44) / (d.w + 2), Math.max(420, innerHeight * 0.74) / (d.h + 2)) : Math.min(6.1, (W - 36) / (d.w + 2), Math.max(300, innerHeight * 0.6) / (d.h + 2)); fit(); const k = u * dpr, w = Math.ceil((d.w + 2) * k), h = Math.ceil((d.h + 2) * k);
    cloth = new E.Cloth(w, h, k, d.colors); cloth.ox = cloth.oy = 1; cloth.twill(d.out, d.colors[0]); cloth.sew(d.th, 0, d.from);
    piece.width = w; piece.height = h; piece.style.width = hoop.style.width = w / dpr + 'px'; piece.style.height = hoop.style.height = h / dpr + 'px';
    // the words in chalk, for the needle to follow
    img = new ImageData(cloth.px, w, h); g.putImageData(img, 0, 0); const q = document.createElement('canvas'); q.width = w; q.height = h; const c = q.getContext('2d'); c.fillStyle = '#fff'; c.beginPath(); for (const p of d.chalk) { p.forEach(([x, y], j) => (j ? c.lineTo((x + 1) * k, (y + 1) * k) : c.moveTo((x + 1) * k, (y + 1) * k))); c.closePath(); } c.fill('nonzero');
    g.globalAlpha = 0.3; g.drawImage(q, 0, 0); g.globalAlpha = 1; cloth.px.set(g.getImageData(0, 0, w, h).data);
    NH = wide ? Math.ceil(h / dpr + 500) : 330; fade = wide ? null : 40; drawNeedle(); place(d.from); sx = tipX; sy = tipY; ready = true;
  }
  // the words always run the whole width they have
  function fit() { const c = fit.c || (fit.c = document.createElement('canvas').getContext('2d')), box = say.parentElement.clientWidth || 300; c.font = '100px Patch, Impact, sans-serif'; const w = c.measureText((say.value || say.placeholder).toUpperCase() || 'A').width / 100; say.style.fontSize = clamp((box * 0.985) / w, 34, Math.min(230, innerWidth * 0.3)).toFixed(1) + 'px'; }
  // sew up to stitch n and repaint only what changed
  function to(n) {
    n = Math.min(d.th.n, n); if (n <= i) return; const a = d.th.a, k = u * dpr; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let j = i; j < n; j++) for (let q = 0; q < 4; q += 2) { const x = (a[j * 9 + q] + 1) * k, y = (a[j * 9 + q + 1] + 1) * k; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    cloth.sew(d.th, i, n); const m = 3 * k; x0 = Math.max(0, Math.floor(x0 - m)); y0 = Math.max(0, Math.floor(y0 - m)); x1 = Math.min(piece.width, Math.ceil(x1 + m)); y1 = Math.min(piece.height, Math.ceil(y1 + m)); g.putImageData(img, 0, 0, x0, y0, x1 - x0, y1 - y0); i = n; place(n - 1);
  }
  function place(j) { const a = d.th.a, k = Math.min(j, d.th.n - 1) * 9; tipX = (a[k + 2] + 1) * u; tipY = (a[k + 3] + 1) * u; }
  const NW = 92;
  function drawNeedle() {
    needle.width = NW * dpr; needle.height = NH * dpr; needle.style.width = NW + 'px'; needle.style.height = NH + 'px'; const n = needle.getContext('2d'); n.scale(dpr, dpr); const cx = NW / 2, steel = (x, w, a = 1) => { const s = n.createLinearGradient(x - w / 2, 0, x + w / 2, 0); s.addColorStop(0, '#6f757d'); s.addColorStop(0.22, '#eef2f5'); s.addColorStop(0.42, '#ffffff'); s.addColorStop(0.68, '#a4abb4'); s.addColorStop(1, '#4b5057'); return s; };
    needle.bar = () => { n.clearRect(0, 0, NW, NH); const B = NH - 330;
      const y = B + (needle.dip || 0); // the bar and the needle go up and down together
      n.fillStyle = steel(cx, 15); n.fillRect(cx - 7.5, 0, 15, 178 + y); n.fillStyle = steel(cx, 25); n.beginPath(); n.roundRect ? n.roundRect(cx - 12.5, 160 + y, 25, 38, 4) : n.rect(cx - 12.5, 160 + y, 25, 38); n.fill(); n.fillStyle = '#5a6068'; n.beginPath(); n.arc(cx + 15, 180 + y, 6, 0, 7); n.fill(); n.fillStyle = '#c9ced4'; n.beginPath(); n.arc(cx + 14, 179 + y, 3.4, 0, 7); n.fill();
      n.fillStyle = steel(cx, 6.4); n.beginPath(); n.moveTo(cx - 3.2, 198 + y); n.lineTo(cx + 3.2, 198 + y); n.lineTo(cx + 2.7, 286 + y); n.lineTo(cx, 308 + y); n.lineTo(cx - 2.7, 286 + y); n.closePath(); n.fill(); n.fillStyle = 'rgba(20,20,24,.75)'; n.beginPath(); n.ellipse(cx, 283 + y, 1.1, 4.4, 0, 0, 7); n.fill();
      // the foot stays down on the cloth, on its own thin bar
      n.fillStyle = steel(cx - 22, 7); n.beginPath(); n.moveTo(cx - 26, 0); n.lineTo(cx - 19, 0); n.lineTo(cx - 19, B + 210); n.lineTo(cx - 15, B + 303); n.lineTo(cx - 20, B + 303); n.lineTo(cx - 26, B + 210); n.closePath(); n.fill(); n.lineWidth = 4.2; n.strokeStyle = steel(cx, 40); n.beginPath(); n.ellipse(cx, B + 306, 17, 8.5, 0, 0, 7); n.stroke();
      n.strokeStyle = d.colors[i >= d.edge ? 2 : 1]; n.lineWidth = 2; n.lineCap = 'round'; n.beginPath(); n.moveTo(cx + 24, 0); n.lineTo(cx + 24, B); n.bezierCurveTo(cx + 25, B + 90, cx + 19, 150 + y, cx + 9, 196 + y); n.quadraticCurveTo(cx + 5, 240 + y, cx, 283 + y); n.stroke();
      if (fade != null) { const at = Math.max(0, NH - 23 - tipY - fade); n.globalCompositeOperation = 'destination-in'; const f = n.createLinearGradient(0, at, 0, at + 74); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); n.fillStyle = f; n.fillRect(0, 0, NW, NH); n.globalCompositeOperation = 'source-over'; }
    };
  }
  function show() { needle.dip = done ? -34 : speed > 0.03 ? -16 + 16 * Math.sin(beat) : -26; if (needle.bar) needle.bar(); needle.style.transform = `translate(${(sx - NW / 2).toFixed(1)}px,${(sy - NH + 23).toFixed(1)}px)`; needle.style.opacity = done ? 0 : 1;
    // the needle only goes up and down. It's the cloth that moves, a jerk for every stitch
    const j = done || still ? 0 : speed; piece.style.transform = j > 0.03 ? `translate(${clamp((sx - tipX) * 0.2 * j, -6, 6).toFixed(1)}px,${clamp((sy - tipY) * 0.2 * j, -6, 6).toFixed(1)}px)` : ''; }
  function step(t) {
    const dt = Math.min(0.05, (t - t0) / 1000 || 0.016); t0 = t; speed += ((down && !done ? 1 : 0) - speed) * Math.min(1, dt * (down ? 5 : 9));
    if (speed > 0.03 && !done) {
      const edge = i >= d.edge, total = edge ? d.th.n - d.edge : d.edge - d.from, rate = total / (edge ? 1.5 : clamp(total / 620, 3.2, 6.4)); to(i + Math.max(1, Math.round(rate * speed * dt)));
      const was = Math.floor(beat / 6.2832); beat += dt * 6.2832 * 17 * (0.35 + 0.65 * speed); if (Math.floor(beat / 6.2832) !== was) { sound.stitch(speed); if (navigator.vibrate && was % 2) navigator.vibrate(4); }
      if (i >= d.th.n) finish();
    }
    { const m = 1 - Math.exp(-dt * 11); sx += (tipX - sx) * m; sy += (tipY - sy) * m; }
    show(); raf = down || speed > 0.03 ? requestAnimationFrame(step) : 0;
  }
  const run = () => { begin(); if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(step); } };
  function finish() { done = true; down = false; sound.slap(0.9); press.hidden = true; after.hidden = false; if (navigator.vibrate) navigator.vibrate([10, 30, 16]); if (!still && hoop.animate) hoop.animate([{ transform: 'scale(1.04) rotate(-1.2deg)' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,1.6,.4,1)' }); }

  hoop.addEventListener('pointerdown', (e) => { if (e.button || done) return; sound.wake(); say.blur(); down = true; hoop.setPointerCapture(e.pointerId); press.textContent = 'Keep holding'; run(); });
  const up = () => { if (!down) return; down = false; if (!done) press.textContent = i > d.from + 40 ? 'Keep going' : 'Hold it down to sew'; }; hoop.addEventListener('pointerup', up); hoop.addEventListener('pointercancel', up); hoop.addEventListener('contextmenu', (e) => { if (!shot) e.preventDefault(); });
  hoop.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !done) { e.preventDefault(); sound.wake(); down = true; press.textContent = 'Keep holding'; run(); } }); hoop.addEventListener('keyup', up);
  let wait = 0; say.addEventListener('input', () => { clearTimeout(wait); wait = setTimeout(() => { seed = [...say.value.toLowerCase()].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7); blank(); show(); }, 140); }); say.addEventListener('keydown', (e) => { if (e.key === 'Enter') say.blur(); }); say.addEventListener('focus', () => say.select());

  $('#again').onclick = () => { seed = (seed + 1) % 997; blank(); show(); };
  $('#keep').onclick = async () => {
    const N = 1200, c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'), tile = E.work({ kind: 'loops', size: 512, hex: '#04714a', opt: { contrast: 0.52 } }), s = document.createElement('canvas'); s.width = s.height = 512; s.getContext('2d').putImageData(new ImageData(tile.px, 512, 512), 0, 0); q.fillStyle = q.createPattern(s, 'repeat'); q.fillRect(0, 0, N, N);
    const k = Math.min(1000 / (d.w + 2), 1000 / (d.h + 2)), r = E.work({ kind: 'patch', name: 'word', words: say.value, seed, ppm: k }), f = document.createElement('canvas'); f.width = r.w; f.height = r.h; f.getContext('2d').putImageData(new ImageData(r.px, r.w, r.h), 0, 0); q.shadowColor = 'rgba(0,22,12,.6)'; q.shadowBlur = 34; q.shadowOffsetX = 12; q.shadowOffsetY = 22; q.drawImage(f, (N - r.w) / 2, (N - r.h) / 2);
    const url = c.toDataURL('image/png'); if (shot) shot.remove(); shot = new Image(); shot.src = url; shot.alt = `An embroidered patch that says ${say.value}`; shot.style.cssText = `position:absolute;left:50%;top:50%;width:${Math.max(piece.clientWidth, piece.clientHeight) * 1.16}px;max-width:94vw;transform:translate(-50%,-50%)`; hoop.append(shot); piece.style.visibility = 'hidden';
    try { const a = document.createElement('a'); a.href = url; a.download = (say.value.trim() || 'patch').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png'; document.body.append(a); a.click(); a.remove(); } catch {}
    press.hidden = false; press.textContent = matchMedia('(pointer: coarse)').matches ? 'Press and hold it to save' : 'Right-click it if it didn\'t save';
  };
  const form = () => `Patch: ${say.value.trim().toUpperCase()}\nRepo: \nWhat should change: \nOnly touch: \nLeave alone: \nDone when: `;
  $('#post').onclick = async () => { if (config.board) { window.open(`https://github.com/${config.board}/issues/new?template=job.yml&patch=${encodeURIComponent(say.value.trim())}`, '_blank', 'noopener'); return; } const ok = await clip(form()); $('#post').textContent = ok ? 'Copied. Paste it in #small-jobs' : 'Put it on the wall'; setTimeout(() => ($('#post').textContent = 'Put it on the wall'), 3600); };

  function begin() { if (ready) return; blank(); to(d.from + Math.round((d.edge - d.from) * 0.42)); sx = tipX; sy = tipY; show(); }
  if ('IntersectionObserver' in globalThis) { const o = new IntersectionObserver((e) => { if (e.some((v) => v.isIntersecting)) { o.disconnect(); begin(); } }, { rootMargin: '900px' }); o.observe(hoop); } else begin();
  let rs = 0, w = innerWidth; addEventListener('resize', () => { if (innerWidth === w || !ready) return; w = innerWidth; clearTimeout(rs); rs = setTimeout(() => { const at = i, fin = done; blank(); to(at); sx = tipX; sy = tipY; if (fin) { done = true; press.hidden = true; after.hidden = false; } show(); }, 250); });
}
