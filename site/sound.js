// Every sound here is made on the spot. Hook and loop tearing is just thousands of tiny snaps,
// so a rip is a cloud of clicks: more hooks letting go at once, more clicks.
let ac = null, out = null, grain = null, muted = false;
export function wake() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
  const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return null;
  try { ac = new C(); setup(ac, ac.destination); } catch { ac = null; } return ac;
}
export function setup(c, dest) {
  ac = c; out = c.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 5; out.attack.value = 0.002; out.release.value = 0.09; const v = c.createGain(); v.gain.value = 0.85; out.connect(v); v.connect(dest);
  const n = Math.round(c.sampleRate * 1.5), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; grain = b;
}
const pick = (a, b) => a + Math.random() * (b - a);
function burst(t, dur, f, q, vol, type = 'bandpass') {
  const s = ac.createBufferSource(), g = ac.createGain(), k = ac.createBiquadFilter(); s.buffer = grain; k.type = type; k.frequency.value = f; k.Q.value = q;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.0008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(k); k.connect(g); g.connect(out); s.start(t, Math.random() * 1.2, dur + 0.02);
}
// amount: how much let go just now, 0 to 1
export function crackle(amount, over = 0.05) {
  if (!ac || muted || ac.state !== 'running') return; const t = ac.currentTime, n = Math.min(26, 3 + Math.round(amount * 34));
  for (let i = 0; i < n; i++) burst(t + Math.random() * over, pick(0.003, 0.014), pick(900, 5200) * (0.8 + amount * 0.5), pick(0.8, 3.2), pick(0.1, 0.42) * (0.45 + amount));
  burst(t, over + 0.05, pick(420, 760), 0.7, 0.1 * (0.4 + amount));
}
// it lets go completely
export function rip(dur = 0.42, big = 1) {
  if (!ac || muted || ac.state !== 'running') return; const t = ac.currentTime, n = Math.round(dur * 330 * big);
  for (let i = 0; i < n; i++) { const u = Math.pow(Math.random(), 0.85); burst(t + u * dur, pick(0.003, 0.016), pick(800, 4200) * (1 + u * 0.9), pick(0.7, 3), pick(0.12, 0.46) * (0.55 + 0.45 * Math.sin(u * Math.PI))); }
  burst(t, dur + 0.12, 620, 0.5, 0.2 * big); burst(t + dur * 0.92, 0.09, 180, 0.8, 0.5 * big, 'lowpass');
}
export function slap(big = 1) {
  if (!ac || muted || ac.state !== 'running') return; const t = ac.currentTime; burst(t, 0.09, 210, 0.7, 0.95 * big, 'lowpass'); burst(t, 0.03, 1500, 0.6, 0.3 * big); for (let i = 0; i < 9; i++) burst(t + Math.random() * 0.05, 0.006, pick(1500, 4500), 1.6, 0.12);
}
// one needle stroke
export function stitch(power = 1) {
  if (!ac || muted || ac.state !== 'running') return; const t = ac.currentTime; burst(t, 0.028, 150 + 40 * power, 1.1, 0.5, 'lowpass'); burst(t + 0.004, 0.012, 2300, 1.4, 0.16); burst(t + 0.017, 0.01, 3600, 2.2, 0.07);
}
export function mute(v) { muted = v; }
