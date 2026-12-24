'use strict';
/* The cast. Mason and VOLT-7 live in fighter.js; here are three friends, drawn from life and dressed for the square. */

const lin = h => { if (Array.isArray(h)) return h; _bc.setHex(h); return [_bc.r, _bc.g, _bc.b]; };
const blend = (a, b, t) => { const p = lin(a), q = lin(b); return p.map((v, k) => lerp(v, q[k], clamp(t, 0, 1))); };
const css = h => '#' + h.toString(16).padStart(6, '0');
// rings from [y, half width, half depth, colour]; v runs from the lowest to the highest one
const rings = (l, o) => { const y = l.map(r => r[0]), a = Math.min(...y), b = Math.max(...y); return l.map(([y, r, q, c]) => ({ y, r, q, c, v: (y - a) / (b - a), ...(o ? o(y) : null) })); };
const area = (x, y, w, h) => ({ u: [x / 1024, (x + w) / 1024], uv: [1 - (y + h) / 1024, 1 - y / 1024] }); // a rectangle of the texture, in pixels
const TORSO = { u: [0, 1], uv: [.502, .998] };
const spineW = y => y < 1.12 ? joint(y, 1.04, 'spine', 'hips', .06) : joint(y, 1.2, 'chest', 'spine', .07);
// loose hems follow the thighs a little, so the knees don't cut through the cloth
const hemW = (lo, hi, k) => (x, y) => { if (y > hi) return spineW(y); const a = k * smooth(hi, lo, y) * smooth(0, .08, Math.abs(x)); return [[BI.hips, 1 - a], [x > 0 ? BI.thR : BI.thL, a]]; };
const armW = L => y => joint(y, 1.15, 'ua' + L, 'fa' + L, .045), legW = (L, s) => y => joint(y, .51, 'th' + L, 'sh' + L, s);
const round = r => () => [r, r], circle = (n, f) => Array.from({ length: n }, (_, k) => f(k / n * TAU));
const lock = (w, h) => t => { const k = Math.min(1, .5 + 2 * t) * Math.pow(Math.max(0, 1 - Math.pow(t, 3.4)), .8); return [w * k + .0004, h * k + .0004]; }; // full at the root, pointed at the tip
const shape = (g, col, p) => { g.fillStyle = col; g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 4) g.quadraticCurveTo(p[k], p[k + 1], p[k + 2], p[k + 3]); g.fill(); };
const stroke = (g, col, w, p) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 4) g.quadraticCurveTo(p[k], p[k + 1], p[k + 2], p[k + 3]); g.stroke(); };
const SILVER = 0xb4c0d0;

/* ---------- what all three share: head, arms, shoes ---------- */
const FACE = p => [clamp(256 - (p.z > .03 ? (p.x < 0 ? -.13 : .13) : p.x) * 1600, 52, 460) / 1024, 1 - clamp(688 - p.y * 1600, 532, 940) / 1024];
function head(S, o) {
  const H = BI.head, sk = o.skin, warm = blend(sk, 0x9c3a2c, .2);
  S.loft([[1.42, .084, 0], [1.5, .073, .004], [1.56, .07, .006], [1.6, .066, .002], [1.64, .046, -.01]].map(([y, r, z]) => ({ y, r, z, w: joint(y, 1.6, 'head', 'neck', .05) })), { c: sk });
  S.blob(0, 1.685, -.004, o.w, o.h, .25, 0xffffff, H, { e: .9, su: 36, sv: 26, uv: FACE, f: p => { if (p.z > 0) p.z *= .9; if (p.y < 0) { const k = Math.pow(-p.y / (o.h / 2), o.jaw); p.x *= 1 - o.chin * k + o.angle * Math.exp(-Math.pow((p.y + .088) / .032, 2)); const b = smooth(-.02, .09, p.z), l = smooth(0, -.12, p.y); p.x *= 1 - .2 * b * l; p.z *= 1 - .12 * k - .3 * b * l; p.y += .062 * smooth(-.07, .08, p.z) * l; if (p.z < 0) p.z -= .017 * k; } } });
  for (const s of [1, -1]) { S.blob(s * (o.w / 2 + .002), 1.682, .012, .03, .07, .046, sk, H); S.blob(s * (o.w / 2 + .008), 1.684, .004, .024, .044, .026, warm, H); }
  const n = o.nose; S.tube([[0, 1.722, -.114], [0, 1.695, -.129], [0, 1.666, -.147], [0, 1.65, -.142]], t => [lerp(.0085, n, t), lerp(.008, .013, t)], sk, H, { n: 7, seg: 8, from: [0, 1.68, 0] });
  S.blob(0, 1.657, -.143, n * 1.9, .026, .026, sk, H); for (const s of [1, -1]) S.blob(s * n * .95, 1.654, -.131, .018, .018, .026, sk, H);
}
function paintHead(g, o) { // the face in millimetres, seen from the front: 0,0 is the middle of the head and y goes down
  g.save(); g.fillStyle = css(o.skin); g.fillRect(40, 520, 432, 432); g.beginPath(); g.rect(40, 520, 432, 432); g.clip(); g.transform(1.6, 0, 0, 1.6, 256, 688); g.lineCap = g.lineJoin = 'round';
  const glow = (x, y, r, c) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  for (const s of [-1, 1]) glow(s * 58, 30, 34, o.blush); glow(0, 24, 24, o.blush);
  if (o.stubble) { glow(0, 116, 52, o.stubble); glow(0, 48, 22, o.stubble); }
  for (const [x, y, r] of o.dots || []) { g.fillStyle = o.dot; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  for (const s of [-1, 1]) {
    const X = x => s * x, k = o.open, top = [X(28), -4, X(45), -8 - 26 * k, X(66), -9], low = [X(49), -6 + 15 * k, X(28), -4];
    if (!o.shades) {
      g.save(); g.beginPath(); g.moveTo(top[0], top[1]); g.quadraticCurveTo(top[2], top[3], top[4], top[5]); g.quadraticCurveTo(...low); g.clip();
      g.fillStyle = '#efe9e4'; g.fillRect(X(48) - 30, -40, 60, 60); g.fillStyle = o.iris[0]; g.beginPath(); g.arc(X(46.5), -10, 12, 0, TAU); g.fill(); g.fillStyle = o.iris[1]; g.beginPath(); g.arc(X(46.5), -8, 8.4, 0, TAU); g.fill(); g.fillStyle = '#17101a'; g.beginPath(); g.arc(X(46.5), -10, 5.6, 0, TAU); g.fill();
      g.fillStyle = 'rgba(40,20,40,.26)'; g.fillRect(X(48) - 30, -42, 60, 25 + 6 * (1 - k)); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(46.5) - 4, -13, 3, 0, TAU); g.fill(); g.restore();
      stroke(g, '#2a1a20', 3.4, top); stroke(g, o.fold, 1.4, [top[0], top[1], ...low.slice(0, 2), top[4], top[5]]); stroke(g, o.fold, 1.5, [X(31), -17 - 5 * k, X(47), -17 - 20 * k, X(66), -18]);
    }
    const b = o.brow, y = b.y || 0; shape(g, b.c, [X(17), y - 30 + b.tilt, X(18), y - 38 + b.tilt, X(22), y - 40 + b.tilt - b.t * .5, X(50), y - 40 - b.arch - b.t, X(79), y - 34, X(52), y - 36 - b.arch * .5, X(17), y - 30 + b.tilt]);
  }
  const m = o.mouth, L = -m.w, R = m.w, up = m.smile; shape(g, m.up, [L, 62, -12, 60 - m.full * .6, -5, 58 - m.full * .5, 0, 60 - m.full * .3, 5, 58 - m.full * .5, 12, 60 - m.full * .6, R, 62 - up, 0, 68, L, 62]);
  shape(g, m.low, [L, 62, 0, 67, R, 62 - up, R * .55, 68 + m.full, 0, 68.5 + m.full, L * .55, 68 + m.full, L, 62]); stroke(g, m.line, 2, [L - 1, 61.5, 0, 67.5, R + 1, 61 - up]);
  stroke(g, o.fold, 1.6, [-9, 80 + m.full * .4, 0, 83 + m.full * .4, 9, 80 + m.full * .4]); g.restore();
}
function arm(S, s, skin) { // bare arm and hand
  const L = s > 0 ? 'R' : 'L', x = .205 * s, H = BI['ha' + L], w = armW(L);
  S.loft([[1.36, .05], [1.27, .058], [1.2, .054], [1.15, .049], [1.1, .053], [1.04, .048], [.95, .037], [.9, .035]].map(([y, r]) => ({ x, y, r, w: w(y) })), { c: skin });
  S.blob(x, .855, 0, .07, .11, .082, skin, H, { e: .75 }); S.blob(x, .815, -.026, .078, .054, .07, skin, H, { e: .6 }); S.blob(x - s * .036, .858, -.038, .03, .066, .036, skin, H, { e: .8, rx: .4 });
}
function sleeve(S, s, l, o) { // short and wide, dropped off the shoulder
  const w = armW(s > 0 ? 'R' : 'L'); S.loft(rings([[1.453, .0004], [1.452, .02], [1.445, .038], [1.427, .055], [1.4, .067], [1.36, .078], [1.3, .09], ...l], y => ({ x: s * (.205 + .006 * smooth(1.4, 1.2, y)), w: w(y) })), o);
}
function sneaker(S, s, c) {
  const F = BI['ft' + (s > 0 ? 'R' : 'L')], x = .1 * s;
  S.blob(x, .016, -.052, .126, .034, .314, c.sole, F, { e: .42, e2: .78 }); S.blob(x, .046, -.05, .132, .05, .31, c.mid, F, { e: .5, e2: .8 });
  S.blob(x, .088, -.03, .108, .124, .262, c.up, F, { e: .72, e2: .8, f: p => { if (p.y > 0) p.y *= 1 - .52 * smooth(-.01, -.12, p.z); } });
  S.blob(x, .072, -.146, .112, .068, .104, c.toe, F, { e: .7 }); S.blob(x, .1, .078, .094, .1, .056, c.heel, F, { e: .6 }); S.blob(x, .135, -.03, .07, .06, .05, c.up, F, { e: .6, rx: -.4 });
  for (const q of [1, -1]) S.blob(x + q * .05, .084, -.028, .014, .046, .13, c.side, F, { e: .5, rx: -.18 });
  for (let k = 0; k < 4; k++) S.blob(x, .137 - k * .012, -.062 - k * .021, .064, .011, .012, c.lace, F, { e: .5, su: 8, sv: 6 });
}
const TEE = [[.85, .15, .115], [.838, .198, .16], [.86, .202, .163], [.95, .197, .155], [1.05, .194, .149], [1.15, .198, .148], [1.25, .207, .15], [1.34, .217, .148], [1.395, .222, .139], [1.425, .213, .129], [1.448, .182, .116], [1.467, .134, .104], [1.48, .108, .097], [1.49, .09, .088]];
const TANK = [[.97, .168, .131], [1.07, .168, .129], [1.13, .17, .129], [1.2, .18, .132], [1.28, .196, .138], [1.35, .208, .139], [1.405, .21, .132], [1.445, .188, .115], [1.472, .13, .095], [1.489, .081, .077]];
function onChest(body, e, x, y) { // how far forward the cloth is at that point
  let k = 1; while (k < body.length - 1 && body[k + 1][0] < y) k++; const [a, b] = [body[k], body[Math.min(k + 1, body.length - 1)]], t = clamp((y - a[0]) / (b[0] - a[0] || 1), 0, 1), r = lerp(a[1], b[1], t), q = lerp(a[2], b[2], t);
  return -q * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(x) / r), 2 / e)), e / 2);
}
const chain = (S, body, e, w, y0, y1) => S.tube(Array.from({ length: 19 }, (_, k) => { const t = (k / 18 * 2 - 1) * Math.PI / 2, x = w * Math.sin(t), y = lerp(y0, y1, Math.pow(Math.cos(t), 1.15)); return [x, y, onChest(body, e, x, y) - .005]; }), round(.0046), SILVER, [[BI.chest, 1]], { n: 48, seg: 6, from: [0, 1.3, 0] });
const nape = p => { if (p.y < 0 && p.z > 0) { const l = smooth(0, -.12, p.y), b = smooth(0, .09, p.z); p.x *= 1 - .2 * b * l; p.z *= 1 - .24 * l; p.y += .05 * b * l; } }; // the hairline rises at the back of the neck
// natural curls: every strand winds up on itself, darker where it comes out and lighter on the crest
function curls(S, o) {
  const R = seeded(o.seed), H = BI.head, [cy, cz] = o.c, [hw, hh, hd] = o.size, n = V(), a = V(), b = V(), from = [0, cy - .04, cz];
  const shade = q => (x, y, z) => blend(o.dark, o.light, smooth(.9, 1.2, Math.hypot(x / hw, (y - cy) / hh, (z - cz) / hd)) * .8 + q);
  S.blob(0, 1.706, .026, o.w, .262, .238, (x, y) => blend(o.skin, o.dark, smooth(o.fade[0], o.fade[1], y)), H, { e: .9, su: 24, sv: 18, f: nape }); // short sides that fade into the skin
  S.blob(0, cy, cz, hw * 1.78, hh * 1.8, hd * 1.78, o.dark, H, { su: 24, sv: 16, f: p => { if (p.z < 0) p.z *= lerp(1, .62, smooth(o.line - cy, o.line - cy - .05, p.y)); } });
  for (let k = 0; k < o.n; k++) {
    const az = k * 2.39996, c = Math.cos(az), lim = lerp(o.side, c > 0 ? o.front : o.back, c * c), th = lim * Math.pow((k + .5) / o.n, .54), low = smooth(1.15, 2.3, th), side = th > Math.PI / 2, fly = k < o.fly;
    const out = side ? 1 : Math.sin(th), W = lerp(hw, o.w / 2 - .002, low), Z = lerp(hd, .122, low), px = Math.sin(az) * out * W, py = cy + (side ? (Math.PI / 2 - th) * .1 : Math.cos(th) * hh), pz = lerp(cz, .02, low) - c * out * Z;
    n.set(px / W + (R() - .5) * 1.1, (py - cy) / hh * .8 + (R() - .5) * 1.1, (pz - cz) / Z + (R() - .5) * 1.1).normalize(); a.set(n.z, 0, -n.x); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); b.crossVectors(n, a);
    const r = o.r * (.7 + R() * .65) * lerp(1, .6, low) * (fly ? 1.15 : 1), p0 = R() * TAU, turn = (R() < .5 ? -1 : 1) * (.95 + R() * .55) * TAU, P = [], up = (fly ? .032 : .014 + R() * .012) * lerp(1, .4, low);
    for (let j = 0; j < 9; j++) { const u = j / 8, q = p0 + turn * u, h = -.01 + (up + .01) * u, e = r * (1 - .55 * u); P.push([px + n.x * h + (a.x * Math.cos(q) + b.x * Math.sin(q)) * e, py + n.y * h + (a.y * Math.cos(q) + b.y * Math.sin(q)) * e, pz + n.z * h + (a.z * Math.cos(q) + b.z * Math.sin(q)) * e]); }
    const t = o.t * (fly ? .5 : .75 + R() * .5) * lerp(1, .75, low); S.tube(P, lock(t, t * .85), shade((R() - .5) * .34), H, { n: 13, seg: 6, from });
  }
  for (const [x, y, r, d, w = 1] of o.fringe) { // rings on the forehead
    const z = q => -.1 - .024 * Math.sqrt(Math.max(0, 1 - Math.pow(q / .125, 2))), P = [[x - d * r * 1.5, y + r * 1.5, z(x) + .03], [x - d * r * .75, y + r * 1.28, z(x) - .004]];
    for (let j = 0; j < 8; j++) { const u = j / 7, q = Math.PI / 2 - d * 1.12 * TAU * u, e = r * (1 - .32 * u), X = x + Math.cos(q) * e; P.push([X, y + Math.sin(q) * e, z(X) - .008 - .007 * u]); }
    S.tube(P, lock(o.t * w, o.t * .8 * w), shade(-.05 + R() * .25), H, { n: 17, seg: 6, from });
  }
}

/* ---------- Pado: boxy tee, double-knee jeans, chain, bandana in the pocket ---------- */
const PADO = {
  skin: 0xc9a492, w: .224, h: .308, jaw: 2.7, chin: .31, angle: .05, nose: .0155, open: .8, iris: ['#2a1a16', '#4a3227'], fold: '#9a7260', blush: 'rgba(196,92,76,.20)', brow: { c: '#2b201d', t: 8, tilt: 3, arch: 2, y: 2 },
  mouth: { w: 25, full: 9.5, smile: 1.5, up: '#9a6a62', low: '#b58279', line: '#5e3536' }, stubble: 'rgba(80,60,58,.13)'
};
function buildPado() {
  const S = new Skin(), B = BI, tee = 0xe9dfcd, jean = 0x7288ae;
  S.loft(rings(TEE), { seg: 32, e: .86, c: 0xffffff, ...TORSO, w: hemW(.84, .98, .42) });
  S.loft(rings([[1.468, .104, .096], [1.476, .113, .105], [1.494, .104, .098], [1.497, .084, .08]]), { seg: 24, c: 0xd9cdb6, w: [[B.chest, .8], [B.neck, .2]] });
  chain(S, TEE, .86, .1, 1.474, 1.404);
  S.loft(rings([[.795, .02, .045], [.815, .052, .078], [.842, .098, .1], [.872, .14, .113], [.91, .163, .122], [.95, .168, .128], [.99, .15, .12]]), { seg: 24, c: jean, w: [[B.hips, 1]] });
  S.tube([[.155, .85, -.1], [.19, .755, -.06], [.2, .715, .01], [.186, .765, .075], [.15, .85, .115]], round(.0052), SILVER, [[B.hips, .55], [B.thR, .45]], { n: 26, seg: 5, from: [0, .8, 0] });
  for (const s of [1, -1]) {
    const L = s > 0 ? 'R' : 'L', x = .1 * s, w = legW(L, .08);
    S.loft(rings([[.95, .06, .06], [.935, .096, .106], [.86, .103, .12], [.76, .102, .12], [.66, .099, .115], [.57, .097, .111], [.51, .096, .11], [.42, .096, .11], [.32, .097, .112], [.22, .098, .115], [.165, .095, .112], [.135, .102, .121], [.105, .098, .117], [.075, .104, .126], [.066, .088, .106]], y => ({ x: x - s * .014 * smooth(.66, .84, y), z: y < .5 ? .012 : 0, w: w(y) })), { seg: 22, c: 0xffffff, ...area(512, 524, 256, 486) });
    sneaker(S, s, { sole: 0xa97b52, mid: 0xf4eee2, up: 0xe9e6df, toe: 0xbdb9b2, heel: 0x3a62b8, side: 0x8f98a8, lace: 0xffffff });
    sleeve(S, s, [[1.25, .098], [1.206, .104], [1.2, .099, .099, 0xc9bca2], [1.215, .06, .06, 0x81735f]], { c: tee }); arm(S, s, PADO.skin);
  }
  S.loft([[.965, .036], [.963, .043], [.947, .043], [.945, .036]].map(([y, r]) => ({ x: -.205, y, r })), { c: SILVER, w: [[B.faL, 1]] }); S.blob(-.248, .955, 0, .014, .034, .034, 0x23303f, B.faL, { e: .6 });
  head(S, PADO);
  curls(S, { seed: 5, skin: PADO.skin, w: .24, dark: 0x29201e, light: 0x5d4d45, fade: [1.605, 1.665], c: [1.8, .01], size: [.122, .097, .128], line: 1.785, n: 132, fly: 6, r: .0225, t: .0098, front: 1.4, side: 2.35, back: 2.7,
    fringe: [[-.094, 1.79, .016, 1], [-.074, 1.774, .019, -1], [-.05, 1.785, .02, 1], [-.032, 1.768, .019, 1], [-.006, 1.779, .021, -1], [.014, 1.764, .018, 1], [.038, 1.776, .02, -1], [.058, 1.765, .017, -1], [.077, 1.779, .018, 1], [.095, 1.792, .015, -1], [-.018, 1.794, .018, 1], [.026, 1.793, .019, 1], [-.062, 1.758, .01, 1, .6], [-.012, 1.756, .012, -1, .6], [.044, 1.755, .011, 1, .6]] });
  return S.geo();
}
function paintPado(g) {
  g.fillStyle = '#e9dfcd'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#d6cab2'; g.fillRect(0, 486, 1024, 6); g.lineCap = 'round'; g.textAlign = 'center';
  for (const [a, b, c, d, e, f] of [[70, 210, 110, 250, 128, 330], [442, 210, 402, 250, 384, 330], [582, 210, 622, 250, 640, 330], [954, 210, 914, 250, 896, 330], [560, 470, 600, 440, 590, 390], [980, 470, 940, 440, 950, 390]]) stroke(g, '#d3c7ae', 7, [a, b, c, d, e, f]);
  const T = (x, f) => { g.save(); g.translate(x, 0); g.scale(1.18, 1); f(); g.restore(); }, F = '"Helvetica Neue",Arial,sans-serif';
  T(768, () => { g.fillStyle = '#2b2a35'; g.font = '700 30px ' + F; g.fillText('Tower Club', 0, 200); g.font = '500 15px ' + F; g.fillText('build, edit, repeat', 0, 223); });
  T(256, () => { // back print: a tower and the name
    g.fillStyle = '#3560bd'; g.fillRect(-38, 128, 76, 108); for (const x of [-46, -14, 18]) g.fillRect(x, 96, 28, 34); g.fillRect(-46, 118, 92, 16); g.fillStyle = '#e9dfcd'; g.beginPath(); g.moveTo(-14, 236); g.lineTo(-14, 200); g.arc(0, 200, 14, Math.PI, 0); g.lineTo(14, 236); g.fill();
    g.fillStyle = '#2b2a35'; g.font = '900 82px "Arial Black",Impact,sans-serif'; g.fillText('PADO', 0, 312); g.font = '700 17px ' + F; g.fillText('TOWER CLUB  1V1', 0, 340);
  });
  // jeans: the front is at x=704, seams at 640 and at the edges
  const R = seeded(9); g.save(); g.beginPath(); g.rect(512, 516, 256, 500); g.clip(); g.fillStyle = '#7288ae'; g.fillRect(512, 516, 256, 500); for (let k = 0; k < 420; k++) { g.fillStyle = R() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(30,45,90,.08)'; g.fillRect(512 + R() * 256, 516 + R() * 480, 1.6, 14 + R() * 50); }
  const worn = (x, y, w, h, a) => { g.save(); g.translate(x, y); g.scale(1, h / w); const q = g.createRadialGradient(0, 0, 0, 0, 0, w); q.addColorStop(0, `rgba(222,232,244,${a})`); q.addColorStop(1, 'rgba(222,232,244,0)'); g.fillStyle = q; g.fillRect(-w, -w, w * 2, w * 2); g.restore(); };
  worn(704, 690, 50, 200, .62); worn(576, 640, 44, 170, .5); worn(704, 935, 40, 70, .3);
  g.fillStyle = 'rgba(70,98,150,.38)'; g.fillRect(662, 648, 84, 176); g.strokeStyle = '#cfa56c'; g.lineWidth = 2.4; g.setLineDash([7, 4]); g.strokeRect(665, 651, 78, 170); g.strokeRect(670, 656, 68, 160);
  for (const x of [636, 644, 516, 764]) { g.beginPath(); g.moveTo(x, 516); g.lineTo(x, 1010); g.stroke(); } g.beginPath(); g.moveTo(512, 992); g.lineTo(768, 992); g.stroke(); g.setLineDash([]); g.fillStyle = '#55698f'; g.fillRect(512, 1000, 256, 16); g.restore();
  paintHead(g, PADO);
}

/* ---------- Porchi: open-collar shirt, burgundy knit on the shoulders, pleated trousers ---------- */
const PORCHI = {
  skin: 0xbd9482, w: .224, h: .312, jaw: 2.3, chin: .37, angle: .03, nose: .0168, open: .62, iris: ['#4a4a30', '#8c8760'], fold: '#92664f', blush: 'rgba(190,70,54,.26)', brow: { c: '#54402f', t: 7, tilt: 9, arch: 1, y: 4 },
  mouth: { w: 23, full: 12, smile: 0, up: '#9c6a61', low: '#bd8c84', line: '#64383a' }, stubble: 'rgba(84,62,50,.2)', dot: 'rgba(104,58,40,.6)',
  dots: [[-62, 20, 1.6], [-52, 27, 1.9], [-44, 19, 1.4], [-68, 33, 1.5], [-57, 38, 1.3], [-36, 30, 1.4], [47, 22, 1.5], [58, 29, 1.7], [66, 20, 1.3], [40, 33, 1.4], [62, 44, 2.1], [36, 57, 2], [-6, 14, 1.2], [7, 18, 1.2]]
};
function buildPorchi() {
  const S = new Skin(), B = BI, blue = 0x9fb7de, wine = 0x74283a, wineD = 0x571c2b, pants = 0xdccfb8, suede = 0x74503a, gold = 0xd9b45e, skin = PORCHI.skin;
  S.loft(rings([[.95, .15, .116], [.98, .176, .136], [1.01, .178, .138], [1.07, .172, .132], [1.13, .172, .13], [1.2, .18, .132], [1.28, .194, .136], [1.35, .207, .137], [1.405, .21, .131], [1.445, .188, .115], [1.472, .13, .095], [1.488, .082, .078]], y => ({ w: spineW(y) })), { seg: 30, e: .87, c: 0xffffff, ...TORSO });
  S.loft(rings([[.795, .02, .045], [.815, .052, .078], [.842, .098, .1], [.872, .14, .113], [.91, .163, .122], [.95, .168, .128], [.975, .163, .124]]), { seg: 24, c: pants, w: [[B.hips, 1]] });
  S.loft(rings([[.945, .15, .11], [.947, .174, .135], [.985, .173, .134], [.987, .15, .11]]), { seg: 24, e: .9, c: suede, w: [[B.hips, 1]] }); S.blob(0, .966, -.136, .05, .044, .014, gold, B.hips, { e: .4 }); S.blob(0, .966, -.141, .03, .024, .012, suede, B.hips, { e: .4 });
  for (const s of [1, -1]) {
    const L = s > 0 ? 'R' : 'L', x = .1 * s, ax = .205 * s, F = B['ft' + L], aw = armW(L), w = legW(L, .07);
    S.loft(rings([[.95, .06, .06], [.935, .092, .104], [.86, .102, .117], [.76, .099, .114], [.66, .094, .107], [.57, .09, .1], [.51, .088, .098], [.42, .086, .096], [.32, .084, .094], [.22, .082, .093], [.155, .082, .094], [.15, .068, .078]], y => ({ x: x - s * .014 * smooth(.66, .84, y), z: y < .5 ? .012 : 0, w: w(y) })), { seg: 22, c: 0xffffff, ...area(512, 524, 256, 486) });
    S.loft([[.08, .044], [.13, .047], [.19, .052]].map(([y, r]) => ({ x, y, r, z: .01, w: joint(y, .13, 'sh' + L, 'ft' + L, .04) })), { c: 0xf0e9dc });
    S.blob(x, .014, -.05, .116, .028, .296, 0x33241f, F, { e: .42, e2: .78 }); S.blob(x, .02, .058, .1, .04, .08, 0x33241f, F, { e: .42 }); S.blob(x, .064, -.045, .108, .1, .284, suede, F, { e: .74, e2: .82, f: p => { if (p.y > 0) p.y *= 1 - .3 * smooth(-.02, -.12, p.z); } });
    S.blob(x, .1, -.072, .092, .024, .042, 0x5a3b29, F, { e: .5, rx: -.3 }); S.blob(x, .112, -.075, .034, .012, .02, 0x452c1e, F, { e: .5, rx: -.3 });
    S.loft([[1.453, .0004], [1.452, .016], [1.444, .036], [1.426, .052], [1.395, .063], [1.34, .069], [1.27, .07], [1.2, .071], [1.13, .071]].map(([y, r]) => ({ x: ax, y, r, w: aw(y) })), { c: blue });
    S.loft([[1.15, .062], [1.147, .079], [1.088, .08], [1.084, .05]].map(([y, r]) => ({ x: ax, y, r, w: aw(y) })), { c: 0xb9cbe8 }); arm(S, s, skin);
    S.tube([[0, 1.478, .088], [s * .064, 1.498, .062], [s * .096, 1.502, 0], [s * .088, 1.484, -.068], [s * .058, 1.432, -.13]], t => { const k = Math.sin(Math.PI * Math.min(1, .3 + t * .5)); return t >= 1 ? [.004, .003] : [.026 * k + .012 * t, .0065]; }, 0xb4c8e8, [[B.chest, .85], [B.neck, .15]], { n: 12, seg: 8, from: [0, 1.36, 0] });
    // the knit: over the shoulders, tied on the chest
    S.tube([[s * .06, 1.46, .13], [s * .15, 1.482, .07], [s * .178, 1.48, -.02], [s * .14, 1.43, -.12], [s * .07, 1.352, -.162], [s * .012, 1.318, -.172]], t => [lerp(.052, .028, t), lerp(.03, .024, t)], wine, [[B.chest, 1]], { n: 16, seg: 10, from: [0, 1.2, 0] });
    S.tube([[s * -.005, 1.318, -.176], [s * .026, 1.27, -.178], [s * .046, 1.2, -.166], [s * .056, 1.12, -.152]], t => t <= 0 || t >= 1 ? [.008, .006] : [lerp(.026, .036, t), .018], wine, [[B.chest, .8], [B.spine, .2]], { n: 10, seg: 10, from: [0, 1.2, 0] });
    S.blob(s * .057, 1.112, -.151, .07, .036, .038, wineD, [[B.chest, .8], [B.spine, .2]], { e: .5 });
  }
  S.blob(0, 1.316, -.186, .062, .056, .05, wineD, B.chest, { e: .7 });
  const back = { e: .55, e2: .5, su: 28, sv: 18, uv: p => [clamp(896 + p.x * 660, 782, 1010) / 1024, 1 - clamp(640 - p.y * 600, 530, 750) / 1024], f: p => { p.x *= 1 - .16 * smooth(.02, -.18, p.y); p.z -= p.x * p.x * 1.7 + .02 * smooth(-.02, -.18, p.y); } };
  S.blob(0, 1.322, .15, .352, .35, .058, 0xffffff, [[B.chest, .9], [B.spine, .1]], back); S.blob(0, 1.158, .13, .29, .036, .056, wineD, [[B.chest, .8], [B.spine, .2]], { e: .5, su: 24, f: p => { p.z -= p.x * p.x * 1.7; } });
  S.loft([[.966, .036], [.964, .042], [.944, .042], [.942, .036]].map(([y, r]) => ({ x: -.205, y, r })), { c: suede, w: [[B.faL, 1]] }); S.blob(-.247, .954, 0, .014, .034, .034, gold, B.faL, { e: .8 }); S.blob(-.254, .954, 0, .008, .024, .024, 0xf5efe2, B.faL, { e: .8 });
  head(S, PORCHI); parted(S, B.head); return S.geo();
}
function parted(S, H) { // parted in the middle, falling on both sides of the forehead; short around the ears
  const R = seeded(31), j = q => (R() - .5) * q, from = [0, 1.72, .01], dark = 0x48392f, light = 0x8d745c;
  const shade = q => (x, y, z) => blend(dark, light, smooth(.108, .17, Math.hypot(x, (y - 1.752) * 1.12, z)) * .72 + .16 * smooth(1.8, 1.73, y) + q);
  S.blob(0, 1.71, .028, .239, .262, .236, (x, y) => blend(PORCHI.skin, dark, smooth(1.615, 1.665, y)), H, { e: .9, su: 24, sv: 18, f: nape }); S.blob(0, 1.778, .012, .246, .184, .262, dark, H, { su: 24, sv: 16, f: p => { if (p.z < 0) p.z *= lerp(1, .55, smooth(.062, .03, p.y)); } });
  for (const s of [1, -1]) {
    for (let k = 0; k < 17; k++) { // from the temple to the nape
      const t = k / 16, f = lerp(.7, 3.02, t), dx = Math.sin(f), dz = -Math.cos(f), z0 = lerp(-.08, .092, t), y0 = 1.863 + .012 * Math.sin(Math.PI * t), ye = (f < 1.57 ? lerp(1.752, 1.717, (f - .7) / .87) : lerp(1.717, 1.652, (f - 1.57) / 1.45)) + j(.018), jx = j(.012), b = .142 + j(.008);
      S.tube([[s * .004, y0, z0], [s * (.026 + .03 * dx), y0 + .018 + j(.008), lerp(z0, dz * .08, .5)], [s * dx * .112 + jx, 1.836 + j(.008), lerp(z0, dz * .118, .85)], [s * dx * b + jx, 1.792 + j(.01), dz * (b + .004)], [s * dx * (b - .004) + jx, lerp(1.792, ye, .55), dz * b], [s * dx * .121 + jx + j(.01), ye, dz * .132]], lock(.027, .0125), shade(j(.26)), H, { n: 13, seg: 7, from });
    }
    for (let k = 0; k < 6; k++) { // the curtain
      const q = k / 5, w = .012 * q; S.tube([[s * .004, 1.856, -.07 + .02 * q], [s * (.026 + w), 1.884 + j(.006), -.108 + .024 * q], [s * (.058 + w * 1.6) + j(.006), 1.866 + j(.006), -.134 + .026 * q], [s * (.088 + w * 2) + j(.006), 1.826, -.138 + .03 * q], [s * (.105 + w * 1.7), 1.784, -.127 + .032 * q], [s * (.099 + w * 1.6) + j(.008), 1.75 + j(.014), -.119 + .03 * q]], lock(.0215, .0115), shade(.04 + j(.26)), H, { n: 13, seg: 7, from });
    }
  }
  for (const [x, dx, y, w] of [[.03, .03, 1.782, .0085], [.046, .026, 1.768, .007], [-.05, -.032, 1.776, .0075]]) S.tube([[x * .3, 1.86, -.09], [x, 1.874, -.13], [x + dx * .7, 1.834, -.14], [x + dx * .8, (y + 1.83) / 2, -.138], [x + dx * 1.5, y, -.132]], lock(w, w * .8), shade(.12), H, { n: 12, seg: 6, from });
}
function paintPorchi(g) {
  const line = '#7f95bf';
  g.fillStyle = '#9fb7de'; g.fillRect(0, 0, 1024, 512); g.lineCap = 'round'; g.lineJoin = 'round';
  g.fillStyle = 'rgba(255,255,255,.16)'; for (let x = 0; x < 1024; x += 14) g.fillRect(x, 0, 5, 512); // fine stripes
  stroke(g, line, 4, [20, 96, 256, 120, 492, 96]); g.fillStyle = '#92aad2'; g.fillRect(240, 110, 32, 402); stroke(g, line, 4, [240, 110, 238, 300, 236, 512]); stroke(g, line, 4, [272, 110, 274, 300, 276, 512]);
  for (const [a, b, c, d, e, f] of [[80, 220, 120, 260, 130, 350], [432, 220, 392, 260, 382, 350], [590, 230, 640, 270, 650, 360], [946, 230, 896, 270, 886, 360], [600, 480, 640, 440, 700, 430], [936, 480, 896, 440, 836, 430]]) stroke(g, '#889ec8', 7, [a, b, c, d, e, f]);
  g.fillStyle = css(PORCHI.skin); g.beginPath(); g.moveTo(768 - 66, 0); g.lineTo(768 - 6, 214); g.lineTo(768 + 8, 214); g.lineTo(768 + 66, 0); g.fill(); g.fillStyle = 'rgba(120,64,44,.24)'; g.fillRect(764, 60, 6, 130);
  stroke(g, line, 6, [768 - 66, 0, 768 - 34, 116, 768 - 6, 214]); stroke(g, line, 6, [768 + 66, 0, 768 + 38, 116, 768 + 8, 214]); stroke(g, line, 4, [752, 214, 752, 360, 752, 512]); stroke(g, line, 4, [786, 200, 786, 360, 786, 512]);
  for (const y of [250, 322, 394, 466]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(769, y, 6.5, 0, TAU); g.fill(); g.fillStyle = line; g.fillRect(767, y - 1, 4, 2); }
  g.strokeStyle = line; g.lineWidth = 4; g.strokeRect(836, 214, 62, 74); g.beginPath(); g.moveTo(836, 230); g.lineTo(898, 230); g.stroke();
  // trousers: crease at the front (x=704) and pleats under the belt
  g.fillStyle = '#dccfb8'; g.fillRect(512, 516, 256, 500); g.fillStyle = 'rgba(255,250,240,.5)'; g.fillRect(692, 516, 11, 500); g.fillStyle = '#bfb196'; g.fillRect(703, 516, 4, 500); g.fillRect(574, 516, 4, 500);
  for (const x of [676, 732]) { g.beginPath(); g.moveTo(x - 4, 516); g.lineTo(x + 4, 516); g.lineTo(x, 660); g.fill(); } g.fillStyle = '#c3b599'; g.fillRect(512, 974, 256, 5); g.fillRect(638, 516, 3, 460);
  // the knit: cables
  g.fillStyle = '#74283a'; g.fillRect(776, 520, 248, 240); for (let c = 0; c < 7; c++) { const x = 794 + c * 34; for (let y = 512; y < 764; y += 22) { stroke(g, '#571c2b', 4, [x - 9, y, x - 10, y + 14, x + 9, y + 22]); stroke(g, '#8e3c50', 4, [x + 9, y, x + 10, y + 12, x + 1, y + 11]); } g.fillStyle = '#571c2b'; g.fillRect(x + 15, 512, 3, 252); }
  paintHead(g, PORCHI);
}

/* ---------- Sam: sunglasses, open camp-collar shirt, tank top, wide shorts ---------- */
const SAM = {
  skin: 0xa47b6c, w: .232, h: .3, jaw: 2.5, chin: .33, angle: .04, nose: .0185, shades: true, fold: '#6b4a3d', blush: 'rgba(150,62,50,.14)', brow: { c: '#1f191d', t: 9, tilt: 5, arch: 4, y: -9 },
  mouth: { w: 25.5, full: 12.5, smile: 2.5, up: '#7d5550', low: '#ae7a7b', line: '#452529' }, stubble: 'rgba(48,34,34,.13)', dot: 'rgba(50,28,24,.75)', dots: [[17, 47, 1.7]]
};
const SHIRT = [[.848, .17, .13], [.836, .204, .166], [.86, .207, .168], [.95, .202, .16], [1.05, .198, .153], [1.15, .201, .151], [1.25, .21, .153], [1.34, .22, .151], [1.395, .225, .142], [1.425, .216, .132], [1.448, .186, .119], [1.468, .138, .108], [1.48, .114, .102]];
function buildSam() {
  const S = new Skin(), B = BI, green = 0x2a7a62, white = 0xf0ece4, short = 0xe0d5c0, skin = SAM.skin, e = .86, w = hemW(.84, .98, .42);
  S.loft(rings([[.95, .15, .116], [.99, .168, .13], [1.07, .166, .127], [1.13, .168, .127], [1.2, .178, .13], [1.28, .194, .136], [1.35, .206, .137], [1.405, .208, .13], [1.445, .186, .113], [1.472, .128, .093], [1.488, .08, .076]], y => ({ w: spineW(y) })), { seg: 28, e: .88, c: white });
  S.loft(rings(TANK, y => ({ w: spineW(y) })), { seg: 22, e: .88, arc: [.04, .46], c: 0xffffff, ...area(512, 710, 512, 300) });
  S.loft(rings(SHIRT.slice(1)), { seg: 30, e, arc: [.325, 1.175], c: 0xffffff, ...TORSO, w }); S.loft(rings(SHIRT.map(([y, r, q]) => [y, r - .007, q - .007])), { seg: 30, e, arc: [.325, 1.175], c: 0x1b5646, flip: true, w });
  for (const q of [.325, 1.175]) S.tube(SHIRT.slice(1).map(([y, r, d]) => [-spow(Math.cos(q * TAU), e) * (r - .003), y, -spow(Math.sin(q * TAU), e) * (d - .003)]), () => [.0085, .0055], green, w, { n: 22, seg: 6, from: [0, 1.1, 0] });
  chain(S, TANK, .88, .092, 1.476, 1.384); S.blob(0, 1.37, onChest(TANK, .88, 0, 1.37) - .006, .02, .03, .01, SILVER, B.chest, { e: .5 });
  S.loft(rings([[.795, .02, .045], [.815, .052, .078], [.842, .098, .1], [.872, .14, .113], [.91, .163, .122], [.95, .168, .128], [.985, .172, .134], [.99, .15, .12]]), { seg: 24, c: short, w: [[B.hips, 1]] }); for (const s of [1, -1]) S.tube([[s * .005, .968, -.137], [s * .014, .945, -.139], [s * .018, .915, -.136]], round(.0036), green, [[B.hips, 1]], { n: 6, seg: 5, from: [0, .93, 0] });
  for (const s of [1, -1]) {
    const L = s > 0 ? 'R' : 'L', x = .1 * s, lw = legW(L, .06), aw = armW(L);
    S.loft([[.95, .06, .06], [.935, .096, .108], [.86, .108, .125], [.76, .11, .13], [.66, .112, .134], [.605, .114, .137], [.598, .108, .13, 0xbfb196], [.62, .07, .08, 0x786a57]].map(([y, r, q, c]) => ({ x: x + s * (.008 * smooth(.8, .66, y) - .014 * smooth(.7, .84, y)), y, r, q, c, w: [[B['th' + L], 1]] })), { seg: 22, c: short });
    S.loft([[.7, .07], [.6, .068], [.55, .064], [.51, .061], [.46, .058], [.4, .063], [.34, .064], [.27, .055], [.2, .046], [.14, .042]].map(([y, r]) => ({ x, y, r, z: y < .5 ? .008 + .012 * Math.sin(clamp((.5 - y) / .3, 0, 1) * Math.PI) : 0, w: lw(y) })), { c: skin });
    const sock = (a, b, c, k) => S.loft([[a, .044 + a * .05], [a + .001, .05 + a * .055 + k], [b - .001, .05 + b * .055 + k], [b, .044 + b * .05]].map(([y, r]) => ({ x, y, r, z: .011, w: joint(y, .13, 'sh' + L, 'ft' + L, .04) })), { c });
    sock(.1, .285, white, 0); sock(.24, .252, green, .002); sock(.216, .228, green, .002);
    sneaker(S, s, { sole: 0xa97b52, mid: 0xeee6d6, up: 0x2f7d66, toe: 0x24604f, heel: 0xe9ddc4, side: 0xe9ddc4, lace: 0xf6f1e6 });
    sleeve(S, s, [[1.25, .1], [1.215, .107]], { c: 0xffffff, ...area(512, 524, 512, 176) }); S.loft([[1.215, .107, green], [1.209, .102, green], [1.225, .062, 0x17463a]].map(([y, r, c]) => ({ x: s * .211, y, r, c, w: aw(y) })), {});
    S.tube([[0, 1.492, .096], [s * .072, 1.497, .068], [s * .114, 1.488, 0], [s * .116, 1.45, -.082], [s * .104, 1.392, -.138], [s * .09, 1.345, -.155]], t => t >= 1 ? [.005, .003] : [lerp(.02, .043, smooth(0, .75, t)) * (1 - .55 * smooth(.8, 1, t)), .006], 0x31876d, [[B.chest, .9], [B.neck, .1]], { n: 14, seg: 8, from: [0, 1.34, 0] });
    arm(S, s, skin);
  }
  [0xd97b62, 0xe9ddc4].forEach((c, k) => { for (let i = 0; i < 9; i++) { const a = (i + k * .5) / 9 * TAU; S.blob(-.205 + Math.cos(a) * .041, .966 - k * .017, Math.sin(a) * .041, .015, .015, .015, c, B.faL, { su: 7, sv: 5 }); } });
  head(S, SAM); shades(S, B.head);
  curls(S, { seed: 12, skin, w: .242, dark: 0x17141a, light: 0x47434c, fade: [1.63, 1.735], c: [1.804, .012], size: [.119, .088, .124], line: 1.81, n: 124, fly: 5, r: .0215, t: .0092, front: 1.2, side: 1.95, back: 2.2,
    fringe: [[-.094, 1.79, .015, 1], [-.08, 1.777, .015, -1], [-.06, 1.792, .017, 1], [-.038, 1.806, .018, -1], [-.014, 1.816, .017, 1], [.014, 1.817, .018, -1], [.038, 1.806, .018, 1], [.06, 1.793, .017, -1], [.08, 1.778, .015, 1], [.095, 1.79, .015, -1], [.002, 1.795, .019, 1, .55], [-.016, 1.802, .013, -1, .5]] });
  return S.geo();
}
function shades(S, H) { // thin metal frame, lenses that go from smoky blue to clear
  const y = 1.686, z = -.156;
  for (const s of [1, -1]) {
    const cx = s * .0565, bend = d => d * .14 + Math.max(0, d) * d * 2.6, turn = p => [p[0], p[1], p[2] + bend((p[0] - cx) * s)];
    S.blob(cx, y, z, .094, .066, .005, (a, b) => b > y ? blend(0x7f93ab, 0x33506f, (b - y) / .026) : blend(0x7f93ab, 0xa89c98, (y - b) / .028), H, { e: .36, su: 24, sv: 16, f: p => { p.z += bend(p.x * s); } });
    for (const [o, w] of [[-.018, .0065], [-.004, .003]]) S.tube([[cx + o - .012, y - .024, z - .0036], [cx + o, y, z - .0036], [cx + o + .012, y + .024, z - .0036]].map(turn), () => [w, .0008], 0xdfe9f2, H, { n: 4, seg: 5, from: [cx, y, 0] });
    S.tube([[-1, -.62], [-1, .62], [-.84, 1], [.84, 1], [1, .62], [1, -.62], [.84, -1], [-.84, -1]].map(([a, b]) => turn([cx + a * .0475, y + b * .0335, z])), round(.002), 0x8f9aab, H, { n: 44, seg: 5, closed: true, from: [cx, y, 0] });
    S.tube([[s * .104, y + .02, z + .02], [s * .121, y + .018, -.09], [s * .125, y + .012, 0], [s * .123, y - .008, .045]], round(.0023), 0x8f9aab, H, { n: 10, seg: 5, from: [0, y, 0] });
  }
  S.tube([[-.0105, y + .012, z - .001], [0, y + .016, z - .003], [.0105, y + .012, z - .001]], round(.002), 0x8f9aab, H, { n: 6, seg: 5, from: [0, 1.7, 0] });
}
function leaves(g, x0, y0, w, h, n, seed) { // palm leaves scattered on emerald
  const R = seeded(seed), deep = '#1f5f4d'; g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = '#2a7a62'; g.fillRect(x0, y0, w, h);
  const leaf = (x, y, a, s, c) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = c; for (let k = 0; k < 7; k++) for (const q of [-1, 1]) { const t = k / 6, l = 34 * Math.sin(Math.PI * (.22 + t * .66)); g.save(); g.translate(0, -46 + t * 78); g.rotate(q * (.75 + t * .25)); g.beginPath(); g.ellipse(0, -l * .55, 5.4, l * .6, 0, 0, TAU); g.fill(); g.restore(); } g.fillRect(-1.6, -58, 3.2, 112); g.restore(); };
  const G = Math.sqrt(w * h / n); for (const [c, s] of [[deep, 1.12], ['#e9ddc4', .84]]) for (let y = 0; y < h + G; y += G) for (let x = 0; x < w + G; x += G) leaf(x0 + x + (R() - .5) * G * .7 + (c === deep ? G * .5 : 0), y0 + y + (R() - .5) * G * .7, R() * TAU, s * (.85 + R() * .35), c);
  for (let k = 0; k < n * .7; k++) { const x = x0 + R() * w, y = y0 + R() * h; g.fillStyle = '#d97b62'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + Math.cos(i / 5 * TAU) * 7, y + Math.sin(i / 5 * TAU) * 7, 6, 0, TAU); g.fill(); } g.fillStyle = '#ebc77c'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); }
  g.restore();
}
function paintSam(g) {
  leaves(g, 0, 0, 1024, 512, 34, 3); leaves(g, 512, 516, 512, 188, 12, 8);
  // tank top, front half only: 768 is the middle of the chest
  g.fillStyle = css(SAM.skin); g.fillRect(512, 706, 512, 308); g.fillStyle = '#f0ece4'; g.beginPath(); g.moveTo(512, 1014); g.lineTo(512, 800); g.quadraticCurveTo(640, 790, 654, 706); g.lineTo(700, 706); g.quadraticCurveTo(706, 806, 768, 808); g.quadraticCurveTo(830, 806, 836, 706); g.lineTo(882, 706); g.quadraticCurveTo(896, 790, 1024, 800); g.lineTo(1024, 1014); g.fill();
  g.fillStyle = 'rgba(150,140,120,.22)'; for (let x = 516; x < 1024; x += 11) g.fillRect(x, 812, 3, 200); g.strokeStyle = '#d2cabb'; g.lineWidth = 5; g.beginPath(); g.moveTo(700, 706); g.quadraticCurveTo(706, 806, 768, 808); g.quadraticCurveTo(830, 806, 836, 706); g.stroke();
  paintHead(g, SAM);
}

/* ---------- the list ---------- */
const CAST = { // pal: the colours a knocked-out fighter bursts into
  mason: { name: 'Mason', build: buildMason, paint: paintMason, cloth: { col: 0xe0532f }, pal: [0x2f6fe0, 0xffc629, 0xfff0d6, 0xe0532f, 0x2e3f74] },
  volt: { name: 'VOLT-7', build: buildRobot, paint: paintRobot, pal: [0xf0642c, 0x35304a, 0xfff0d6, 0xffc629, 0x8e97b0] },
  pado: { name: 'Pado', build: buildPado, paint: paintPado, cloth: { col: 0x3560bd, trim: 0xf2ead8, n: 5, len: .062, w: .034, off: [-.012, .02], at: [.092, -.03, .15], bone: 'hips' }, pal: [0xe9dfcd, 0x7288ae, 0x2b211f, 0xc9a492, 0x3560bd] },
  porchi: { name: 'Porchi', build: buildPorchi, paint: paintPorchi, pal: [0x9fb7de, 0x74283a, 0xdccfb8, 0x8d745c, 0x74503a] },
  sam: { name: 'Sam', build: buildSam, paint: paintSam, pal: [0x2a7a62, 0xe9ddc4, 0xd97b62, 0xa47b6c, 0x1a171c] }
};
const WARDROBE = new Map();
function dress(kind) { // model and texture, made once per character
  const K = CAST[kind]; if (!WARDROBE.has(kind)) WARDROBE.set(kind, { geo: K.build(), tex: canvasTex(1024, 1024, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); K.paint(g); }), cloth: K.cloth });
  return WARDROBE.get(kind);
}
if (!CAST[SET.me]) SET.me = 'mason'; if (!CAST[SET.foe]) SET.foe = 'volt';
