'use strict';
/* Sounds synthesised on the fly: no files to load. */

const Sfx = (() => {
  let ac = null, out = null, nz = null; const last = {}, plucks = new Map();
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; }
    const comp_ = ac.createDynamicsCompressor(); comp_.threshold.value = -16; comp_.ratio.value = 5; out = ac.createGain(); out.gain.value = SET.vol; out.connect(comp_); comp_.connect(ac.destination);
    nz = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nz.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  }
  const env = (g, t, v, a, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, v), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
  const noise = (N, t, v, d, type, f0, f1 = f0, q = .8, a = .002) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nz; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); env(g, t, v, a, d); s.connect(f); f.connect(g); g.connect(N); s.start(t, Math.random() * .6); s.stop(t + a + d + .03); };
  const tone = (N, t, v, d, type, f0, f1 = f0, a = .002) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); env(g, t, v, a, d); o.connect(g); g.connect(N); o.start(t); o.stop(t + a + d + .03); };
  const pluck = (N, t, v, f) => { // plucked string, like a mandolin
    let b = plucks.get(f); if (!b) { const sr = ac.sampleRate, n = Math.round(sr / f), L = Math.round(sr * 1.1); b = ac.createBuffer(1, L, sr); const d = b.getChannelData(0); for (let k = 0; k < n; k++) d[k] = Math.random() * 2 - 1; for (let k = n; k < L; k++) d[k] = (d[k - n] + d[Math.max(0, k - n - 1)]) * .4975; plucks.set(f, b); }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(N); s.start(t);
  };
  const S = {
    step: (N, t) => { noise(N, t, .09, .05, 'lowpass', 900, 300); tone(N, t, .05, .05, 'sine', 130, 70); },
    jump: (N, t) => noise(N, t, .07, .13, 'bandpass', 500, 1300, 1), land: (N, t) => { tone(N, t, .3, .13, 'sine', 130, 45); noise(N, t, .13, .09, 'lowpass', 700, 200); },
    rifle: (N, t) => { noise(N, t, .34, .07, 'highpass', 1500, 700); noise(N, t, .3, .13, 'lowpass', 2300, 300); tone(N, t, .34, .09, 'triangle', 240, 60); tone(N, t + .012, .06, .04, 'square', 1900, 1300); },
    smg: (N, t) => { noise(N, t, .22, .05, 'bandpass', 2100, 900, .7); tone(N, t, .22, .06, 'triangle', 300, 90); },
    pumpgun: (N, t) => { noise(N, t, .65, .3, 'lowpass', 3000, 180); noise(N, t, .28, .06, 'highpass', 2000, 900); tone(N, t, .6, .22, 'sine', 160, 36); },
    pump: (N, t) => { noise(N, t, .16, .04, 'bandpass', 1500, 900, 2.5); noise(N, t + .13, .2, .045, 'bandpass', 2200, 1300, 2.5); },
    reload: (N, t) => { noise(N, t, .12, .04, 'bandpass', 1300, 800, 3); noise(N, t + .19, .1, .05, 'bandpass', 900, 600, 3); }, ready: (N, t) => { noise(N, t, .18, .04, 'bandpass', 2400, 1500, 3); tone(N, t + .04, .05, .05, 'square', 1500, 1200); }, shell: (N, t) => { noise(N, t, .13, .035, 'bandpass', 1900, 1100, 4); tone(N, t, .06, .05, 'triangle', 620, 420); },
    slide: (N, t) => { noise(N, t, .2, .55, 'bandpass', 1500, 420, .8, .03); noise(N, t, .1, .3, 'highpass', 3200, 1600); }, grab: (N, t) => { tone(N, t, .22, .07, 'sine', 170, 90); noise(N, t + .1, .13, .13, 'bandpass', 700, 1500, 1.2); }, crit: (N, t) => { tone(N, t, .2, .16, 'triangle', 1320, 1310); tone(N, t + .05, .16, .2, 'triangle', 1980, 1970); },
    swing: (N, t) => noise(N, t + .06, .2, .2, 'bandpass', 380, 1500, 1.4, .06), smash: (N, t) => { tone(N, t, .5, .16, 'sine', 190, 42); noise(N, t, .34, .12, 'lowpass', 2100, 350); tone(N, t, .1, .22, 'triangle', 1150, 1090); },
    chip: (N, t) => { noise(N, t, .13, .05, 'bandpass', 1700, 800, 1.6); tone(N, t, .07, .04, 'triangle', 480, 260); },
    place: (N, t) => { const k = 1 + Math.random() * .12; tone(N, t, .26, .07, 'triangle', 330 * k, 210 * k); tone(N, t + .05, .2, .08, 'triangle', 500 * k, 330 * k); noise(N, t, .13, .06, 'bandpass', 1100, 600, 1.2); },
    crash: (N, t) => { noise(N, t, .42, .38, 'lowpass', 2600, 220); for (let k = 0; k < 5; k++) tone(N, t + k * .045 + Math.random() * .03, .13, .07, 'triangle', 200 + Math.random() * 420, 110); },
    edit: (N, t) => { tone(N, t, .11, .05, 'triangle', 900, 1250); noise(N, t, .05, .03, 'highpass', 3000); }, tile: (N, t) => tone(N, t, .08, .03, 'triangle', 1250, 1500),
    hit: (N, t) => { tone(N, t, .15, .05, 'triangle', 1050, 820); noise(N, t, .07, .02, 'highpass', 4000); }, head: (N, t) => { tone(N, t, .17, .22, 'triangle', 1760, 1740); tone(N, t, .11, .3, 'sine', 2640, 2630); }, hurt: (N, t) => { tone(N, t, .32, .13, 'sawtooth', 190, 80); noise(N, t, .2, .07, 'lowpass', 1200, 400); },
    shield: (N, t) => { for (const f of [2100, 2790, 3560, 4400]) tone(N, t + Math.random() * .03, .07, .28, 'sine', f, f * .93); noise(N, t, .16, .14, 'highpass', 3500); },
    down: (N, t) => { tone(N, t, .5, .32, 'sine', 330, 48); noise(N, t, .4, .35, 'lowpass', 3000, 200); for (let k = 0; k < 9; k++) tone(N, t + .07 + k * .04, .06, .08, 'triangle', 800 + Math.random() * 1500, 700); },
    beep: (N, t) => tone(N, t, .16, .11, 'triangle', 620), go: (N, t) => { tone(N, t, .2, .34, 'triangle', 930); tone(N, t, .1, .34, 'triangle', 1395); }, no: (N, t) => tone(N, t, .09, .07, 'square', 170, 140), click: (N, t) => tone(N, t, .09, .04, 'triangle', 720, 900),
    bell: (N, t) => { for (const [f, v, d] of [[262, .16, 2.6], [524, .1, 2], [627, .08, 1.6], [786, .06, 1.2], [1048, .05, .9]]) tone(N, t, v, d, 'sine', f, f * .998, .004); },
    win: (N, t) => { [392, 494, 587, 784, 587, 784, 988].forEach((f, k) => { for (const o of [0, .055]) pluck(N, t + k * .125 + o, .34, f); }); }, lose: (N, t) => { [440, 415, 349, 294].forEach((f, k) => pluck(N, t + k * .2, .36, f)); }, round: (N, t) => { [587, 784, 988].forEach((f, k) => pluck(N, t + k * .09, .32, f)); }
  };
  const GAP = { step: .05, chip: .05, place: .04, crash: .06, hit: .04 };
  function play(n, v, pan) { if (!ac || SET.vol <= 0 || !S[n]) return; const t = ac.currentTime; if (GAP[n] && t - (last[n] || 0) < GAP[n]) return; last[n] = t; const g = ac.createGain(), p = ac.createStereoPanner(); g.gain.value = v; p.pan.value = pan; g.connect(p); p.connect(out); S[n](g, t + .004); setTimeout(() => p.disconnect(), 3500); }
  return {
    init, ui: (n, v = 1) => play(n, v, 0), volume() { if (out) out.gain.value = SET.vol; },
    at(n, p, v = 1) { const dx = p.x - camera.position.x, dy = p.y - camera.position.y, dz = p.z - camera.position.z, d = Math.hypot(dx, dy, dz); if (d > 70) return; const y = camera.rotation.y; play(n, v / (1 + Math.max(0, d - 4) * .11), clamp((dx * Math.cos(y) - dz * Math.sin(y)) / (d + 2) * 1.05, -.85, .85)); }
  };
})();
