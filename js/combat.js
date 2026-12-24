'use strict';
/* Weapons, hits, damage and visual effects. */

const WEAPONS = [
  { name: 'Hammer', melee: true, dmg: 20, build: 75, rate: .56, range: 2.6, mag: 0, spread: 0 }, // twice the damage to builds on the marked spot
  { name: 'Nail gun', dmg: 30, head: 1.5, build: 30, rate: .18, mag: 30, reload: 2, pellets: 1, spread: .007, add: .0034, max: .034, move: .011, rec: .0052, kick: .75, fall: [45, 110, .6] },
  { name: 'Pump gun', dmg: 10, head: 1.75, build: 5.5, rate: .95, mag: 5, reload: .5, shells: true, pellets: 10, spread: .05, add: 0, max: .05, move: .008, rec: .03, kick: 2.2, fall: [7, 24, .28] },
  { name: 'Rivet gun', dmg: 17, head: 1.5, build: 18, rate: .08, mag: 32, reload: 1.55, pellets: 1, spread: .017, add: .0028, max: .058, move: .012, rec: .0032, kick: .5, fall: [16, 45, .45] }
];
const falloff = (w, d) => lerp(1, w.fall[2], smooth(w.fall[0], w.fall[1], d));

/* ---------- rays ---------- */
function raySphere(o, d, cx, cy, cz, r) { const x = o.x - cx, y = o.y - cy, z = o.z - cz, b = x * d.x + y * d.y + z * d.z, c = x * x + y * y + z * z - r * r, h = b * b - c; if (h < 0) return -1; const t = -b - Math.sqrt(h); return t > 0 ? t : -1; }
function rayPill(o, d, x, y0, y1, z, r) { // vertical capsule
  const ax = o.x - x, az = o.z - z, a = d.x * d.x + d.z * d.z, b = ax * d.x + az * d.z, c = ax * ax + az * az - r * r; let t = -1;
  if (a > 1e-7) { const h = b * b - a * c; if (h >= 0) { t = (-b - Math.sqrt(h)) / a; const y = o.y + d.y * t; if (t > 0 && y >= y0 && y <= y1) return t; } }
  const t1 = raySphere(o, d, x, y0, z, r), t2 = raySphere(o, d, x, y1, z, r); return t1 < 0 ? t2 : t2 < 0 ? t1 : Math.min(t1, t2);
}
function rayWorld(o, d, max) {
  let t = max, k = null; if (d.y < -1e-5) { const q = -o.y / d.y; if (q > 0 && q < t) { t = q; k = 'suolo'; } }
  for (const b of World.boxes) { let a = 0, z = t, ok = true; for (const [p, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) { if (Math.abs(v) < 1e-7) { if (p < lo || p > hi) { ok = false; break; } continue; } let q = (lo - p) / v, w = (hi - p) / v; if (q > w) [q, w] = [w, q]; if (q > a) a = q; if (w < z) z = w; if (a > z) { ok = false; break; } } if (ok && a > 0 && a < t) { t = a; k = 'casa'; } }
  return { t, k };
}
function castAll(o, d, max, self) {
  const w = rayWorld(o, d, max), h = Build.ray(o, d, w.t), out = { t: h ? h.t : w.t, piece: h ? h.p : null, kind: h ? 'pezzo' : w.k, actor: null, head: false };
  for (const a of Build.actors) {
    if (a === self || !a.alive) continue;
    const H = a.fig.headPos, th = raySphere(o, d, H.x, H.y, H.z, .205), tb = rayPill(o, d, a.pos.x, a.pos.y + .3, a.pos.y + a.h - .52, a.pos.z, .31);
    if (th > 0 && th < out.t && (tb < 0 || th <= tb + .12)) { out.t = th; out.actor = a; out.head = true; out.piece = null; out.kind = 'corpo'; } else if (tb > 0 && tb < out.t) { out.t = tb; out.actor = a; out.head = false; out.piece = null; out.kind = 'corpo'; }
  }
  return out;
}
const lineClear = (a, b) => { const d = _cl.subVectors(b, a), L = d.length(); d.multiplyScalar(1 / L); return !Build.ray(a, d, L); };
const _cl = V(), _d1 = V(), _d2 = V(), _p1 = V(), _p2 = V(), _r1 = V(), _u1 = V();

/* ---------- shooting ---------- */
function curSpread(a) {
  const w = WEAPONS[a.weapon]; if (w.melee) return 0;
  const mv = Math.min(1.3, Math.hypot(a.vel.x, a.vel.z) / RUN) * w.move + (a.ground ? 0 : w.move * 1.3);
  if (!w.shells && a.ground && mv < w.move * .1 && a.sinceFire > .4) return 0; // standing still, the first shot goes exactly where you aim
  return Math.min(w.max + mv, w.spread + a.bloom + mv) * lerp(1, w.shells ? .84 : .42, a.adsT) * (a.crouched ? .8 : 1);
}
function startReload(a) { const w = WEAPONS[a.weapon]; if (a.reload > 0 || w.melee || a.ammo[a.weapon] >= w.mag) return; a.reload = a.reloadMax = w.reload; Sfx.at('reload', a.pos); }
function updateWeapon(a, dt) {
  const w = WEAPONS[a.weapon]; for (let k = 0; k < a.cool.length; k++) a.cool[k] -= dt; /* each weapon has its own: after the pump gun you can switch and keep shooting */ a.swap = Math.max(0, a.swap - dt); a.sinceFire += dt; a.bloom = Math.max(0, a.bloom - dt * (a.sinceFire > .14 ? .13 : .018));
  if (a.reload > 0) { a.reload -= dt; if (a.reload <= 0) { if (w.shells) { a.ammo[a.weapon]++; Sfx.at('shell', a.pos); if (a.ammo[a.weapon] < w.mag) a.reload = a.reloadMax = w.reload; else { a.pump = 1; Sfx.at('pump', a.pos); } } else { a.ammo[a.weapon] = w.mag; Sfx.at('ready', a.pos); } } }
  if (a.swing > 0) { a.swing = Math.max(0, a.swing - dt / w.rate); if (!a.swingHit && a.swing < .66) { a.swingHit = true; meleeHit(a); } }
  if (!a.cmd.fire || a.build || a.edit || a.climb || a.swap > 0 || a.cool[a.weapon] > 0) return;
  if (w.melee) { a.swing = 1; a.swingHit = false; a.cool[0] = w.rate; a.sinceFire = 0; Sfx.at('swing', a.pos); return; }
  if (a.ammo[a.weapon] <= 0) { startReload(a); return; }
  if (a.reload > 0) { if (!w.shells) return; a.reload = 0; }
  fireGun(a, w);
}
// the shot starts from the crosshair, then we check that nothing blocks the barrel
function fireGun(a, w) {
  a.ammo[a.weapon]--; a.cool[a.weapon] = w.rate; a.sinceFire = 0; a.stats.shots++;
  const s = curSpread(a), o = a.aimFrom(_p1), base = a.aimDir(_d1).clone(), src = a.muzzleSafe(_p2).clone();
  _r1.set(-base.z, 0, base.x).normalize(); _u1.crossVectors(_r1, base).normalize(); const R = _r1.clone(), U = _u1.clone(), O = o.clone();
  let tot = 0, head = false, who = null, at = null; const broke = new Map();
  for (let k = 0; k < w.pellets; k++) {
    const an = Math.random() * TAU, rr = w.pellets > 1 ? s * Math.sqrt((k + Math.random()) / w.pellets) : s * Math.sqrt(Math.random()) * (Math.random() < .5 ? .6 : 1);
    const d = base.clone().addScaledVector(R, Math.cos(an) * rr).addScaledVector(U, Math.sin(an) * rr).normalize();
    let h = castAll(O, d, 220, a), end = O.clone().addScaledVector(d, h.t);
    const d2 = _d2.subVectors(end, src), L = d2.length(); d2.multiplyScalar(1 / (L || 1));
    const n = castAll(src, d2, L + .05, a); if (n.kind && n.t < L - .3) { h = n; end = src.clone().addScaledVector(d2, n.t); }
    const dist = src.distanceTo(end), f = falloff(w, dist);
    if (k < 5) FX.tracer(a.fig.muzzle, end, a.team);
    if (h.actor) { tot += w.dmg * f * (h.head ? w.head : 1); head = head || h.head; who = h.actor; at = end; if (k < 3) FX.spark(end, 3, 0xffe9b0); }
    else if (h.piece) { broke.set(h.piece, (broke.get(h.piece) || 0) + w.build * f); if (k < 5) FX.spark(end, 2, h.piece.team === 'p' ? 0x7fa8f5 : 0xf0a070); }
    else if (h.kind) { if (k < 5) FX.spark(end, 2, 0xf0dcb8); }
  }
  for (const [p, d] of broke) Build.damage(p, d);
  if (broke.size) Sfx.at('chip', [...broke.keys()][0]);
  if (who) hurt(who, tot, head, a, at);
  a.bloom = Math.min(w.max, a.bloom + w.add); a.kick = Math.min(2.4, a.kick + w.kick); if (w.shells) a.pump = 1;
  if (a.recoil) a.recoil(w.rec); FX.flash(a); Sfx.at(['', 'rifle', 'pumpgun', 'smg'][a.weapon], a.pos, 1);
  if (w.shells) setTimeout(() => Sfx.at('pump', a.pos), 240);
}
function meleeHit(a) {
  const w = WEAPONS[0], o = a.eye(_p1).clone(), s = a.aimFrom(_p2).clone(), l = a.aimDir(_d1).clone(), d = s.addScaledVector(l, castAll(s, l, w.range + 1.2, a).t).sub(o).normalize(); let h = castAll(o, d, w.range, a); // it lands where the crosshair points
  if (!h.piece && !h.actor) for (const e of [.35, -.35]) { const q = d.clone().applyAxisAngle(AXY, e), n = castAll(o, q, w.range, a); if (n.actor || n.piece) { h = n; break; } }
  const end = o.addScaledVector(d, h.t);
  if (h.actor) { hurt(h.actor, w.dmg, false, a, end); Sfx.at('smash', a.pos); FX.spark(end, 6, 0xffe9b0); }
  else if (h.piece) { const p = h.piece, two = a.brain ? Math.random() < a.brain.L.peek * .4 : FX.weak(p, end); Build.damage(p, w.build * (two ? 2 : 1)); if (!a.brain) FX.mark(p, o, d, two); if (two) Sfx.at('crit', a.pos); Sfx.at('smash', a.pos); FX.spark(end, 8, h.piece.team === 'p' ? 0x7fa8f5 : 0xf0a070); }
  else if (h.kind) { Sfx.at('smash', a.pos, .5); FX.spark(end, 5, 0xf0dcb8); }
}
function hurt(t, d, head, by, at) {
  if (!t.alive || Game.state !== 'play') return;
  d = Math.round(d * (by.dmgMul || 1)); if (d < 1) return;
  const had = t.sh > 0, s = Math.min(t.sh, d); t.sh -= s; t.hp -= d - s; t.hurtT = .16; t.lastBy = by;
  by.stats.hits++; by.stats.dmg += d; if (head) by.stats.heads++;
  if (had && t.sh <= 0) { Sfx.at('shield', t.pos); FX.shatter(t); }
  if (t.brain) t.brain.onHurt(d, by); if (by === Game.me) UI.hit(d, head, had, at, t.hp <= 0); if (t === Game.me) UI.hurt(by, d);
  if (t.hp <= 0) { t.hp = 0; t.alive = false; Game.down(t, by); }
}

/* ---------- effects ---------- */
const FX = (() => {
  const O = new THREE.Object3D(), C = new THREE.Color();
  const pool = (geo, mat, n, cast) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = !!cast; m.count = 0; m.setColorAt(0, C.setHex(0xffffff)); scene.add(m); return { m, l: [], n }; };
  const im = new THREE.MeshToonMaterial({ gradientMap: toonRamp });
  const chips = pool(BOX_G, im, 520, true), puffs = pool(new THREE.IcosahedronGeometry(1, 2), im, 170), tr = pool(BOX_G, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), 90);
  const add = (p, o) => { if (p.l.length >= p.n) p.l.shift(); p.l.push(o); return o; };
  const chip = (x, y, z, vx, vy, vz, s, col, life, o = {}) => add(chips, { x, y, z, vx, vy, vz, sx: s * rnd(.6, 1.3), sy: s * rnd(.4, 1), sz: s * rnd(.6, 1.3), rx: rnd(TAU), ry: rnd(TAU), w: rnd(-12, 12), col, t: life, T: life, g: 18, ...o });
  const puff = (x, y, z, s, col, life = .5, v = .8) => add(puffs, { x, y, z, vx: rnd(-v, v), vy: rnd(.1, v), vz: rnd(-v, v), s, col, t: life, T: life });
  const star = (() => { const p = []; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, b = (k + 1) / 8 * TAU, r = k % 2 ? .11 : .3, q = k % 2 ? .3 : .11; p.push(0, 0, 0, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * q, Math.sin(b) * q, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return g; })();
  // the spot to hit with the hammer: it shows up after the first hit and moves every time you get it
  const spot = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: canvasTex(128, 128, g => { const c = (r, w, f) => { g.beginPath(); g.arc(64, 64, r, 0, TAU); if (w) { g.lineWidth = w; g.strokeStyle = f; g.stroke(); } else { g.fillStyle = f; g.fill(); } }; c(46, 24, '#231942'); c(46, 13, '#ffc629'); c(17, 0, '#231942'); c(11, 0, '#fff3d9'); }) })), wk = { p: null, at: V(), t: 0 }; spot.renderOrder = 7; spot.visible = false; scene.add(spot);
  const flashes = new Map(), PAL = { p: [0x2f6fe0, 0x4a88f0, 0xfbeed2, 0x2861c9], b: [0xe0663a, 0xea7a4c, 0xfbeed2, 0xc94e27] }, WOOD = [0xe5b77f, 0xd8a164, 0xefca97];
  return {
    chip, puff,
    dust(p, n) { for (let k = 0; k < n; k++) { const a = rnd(TAU); add(puffs, { x: p.x + Math.cos(a) * .3, y: p.y + .1, z: p.z + Math.sin(a) * .3, vx: Math.cos(a) * 2.2, vy: .5, vz: Math.sin(a) * 2.2, s: rnd(.1, .2), col: 0xf3e2c4, t: .4, T: .4 }); } },
    spark(p, n, col) { for (let k = 0; k < n; k++) chip(p.x, p.y, p.z, rnd(-3, 3), rnd(0, 4), rnd(-3, 3), .07, col, rnd(.25, .5)); puff(p.x, p.y, p.z, .13, 0xfff2d8, .22, .3); },
    tracer(a, b, team) { const d = a.distanceTo(b); if (d < 1.2) return; add(tr, { a: a.clone(), d: b.clone().sub(a).normalize(), L: d, s: 0, t: 1, team }); },
    flash(a) { let m = flashes.get(a); if (!m) { m = new THREE.Mesh(star, new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.6, 1.8), side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false })); scene.add(m); flashes.set(a, m); } m.userData.t = .055; m.position.copy(a.fig.muzzle); m.rotation.z = rnd(TAU); m.scale.setScalar(a.weapon === 2 ? 1.7 : 1.05); puff(a.fig.muzzle.x, a.fig.muzzle.y, a.fig.muzzle.z, a.weapon === 2 ? .16 : .08, 0xfff2d8, .28, .5); },
    place(p) { const n = p.k === 'wall' ? 7 : 6; for (let k = 0; k < n; k++) puff(p.x + (p.k === 'wall' ? p.cs * rnd(-HC, HC) : rnd(-HC, HC)), p.y + rnd(0, .4), p.z + (p.k === 'wall' ? -p.sn * rnd(-HC, HC) : rnd(-HC, HC)), rnd(.1, .22), 0xfff2d8, .38, .9); },
    crash(p, soft) {
      const pal = p.k === 'wall' || p.k === 'cone' ? PAL[p.team] : [...WOOD, PAL[p.team][0]], n = soft ? 12 : 20;
      for (let k = 0; k < n; k++) { const u = rnd(-HC, HC), w = rnd(-HC, HC); let x, y, z; if (p.k === 'wall') { x = p.x + p.cs * u; z = p.z - p.sn * u; y = p.y + rnd(.2, LVL); } else { x = p.x + u; z = p.z + w; y = p.k === 'floor' ? p.y : (Build.slopeY(p, x, z) || p.y); } chip(x, y, z, rnd(-3, 3), rnd(-1, 4), rnd(-3, 3), rnd(.16, .42), pick(pal), rnd(.7, 1.3)); if (k % 4 === 0) puff(x, y, z, rnd(.14, .3), 0xf3dfbd, rnd(.35, .6), 1.6); }
    },
    shatter(a) { const c = a.fig.headPos; for (let k = 0; k < 14; k++) { const q = rnd(TAU); chip(c.x + Math.cos(q) * .4, a.pos.y + rnd(.6, 1.7), c.z + Math.sin(q) * .4, Math.cos(q) * 3.4, rnd(1, 4), Math.sin(q) * 3.4, .1, 0x9fdcff, .6); } },
    burst(a) { // the loser falls apart into mosaic tiles
      const pal = CAST[a.kind].pal;
      for (let k = 0; k < 150; k++) { const q = rnd(TAU), r = Math.sqrt(Math.random()) * .4, y = rnd(0, a.h); chip(a.pos.x + Math.cos(q) * r, a.pos.y + y, a.pos.z + Math.sin(q) * r, Math.cos(q) * rnd(1, 5) + a.vel.x * .3, rnd(2, 9), Math.sin(q) * rnd(1, 5) + a.vel.z * .3, rnd(.07, .16), pick(pal), rnd(.9, 1.9), { sy: .05, g: 11 }); }
      for (let k = 0; k < 14; k++) puff(a.pos.x + rnd(-.6, .6), a.pos.y + rnd(.1, 1.7), a.pos.z + rnd(-.6, .6), rnd(.09, .24), 0xfff2d8, rnd(.3, .6), 3);
    },
    weak: (p, at) => wk.p === p && wk.at.distanceTo(at) < .4,
    mark(p, o, d, moved) {
      wk.t = 3; if (p.dead) { wk.p = null; return; } if (wk.p === p && !moved) return; wk.p = null; const q = V();
      for (let k = 0; k < 12 && !wk.p; k++) { const a = rnd(TAU), r = rnd(.2, .34); q.copy(d).applyAxisAngle(AXY, Math.cos(a) * r); q.y += Math.sin(a) * r; q.normalize(); const h = castAll(o, q, WEAPONS[0].range - .1, Game.me); if (h.piece === p) { wk.p = p; wk.at.copy(o).addScaledVector(q, h.t); } }
    },
    clear() { chips.l.length = puffs.l.length = tr.l.length = 0; wk.p = null; },
    update(dt) {
      wk.t -= dt; spot.visible = !!wk.p && !wk.p.dead && wk.t > 0 && Game.me.weapon === 0 && !Game.me.build && !Game.me.edit; if (!spot.visible) wk.p = null; else { spot.position.copy(camera.position).sub(wk.at).setLength(.25).add(wk.at); spot.quaternion.copy(camera.quaternion); spot.scale.setScalar(1 + Math.sin(wk.t * 11) * .09); }
      const L = chips.l; for (let k = L.length - 1; k >= 0; k--) { const c = L[k]; c.t -= dt; if (c.t <= 0) { L.splice(k, 1); continue; } c.vy -= c.g * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.w * dt; c.ry += c.w * .7 * dt; if (c.y < .05 && c.vy < 0) { c.y = .05; c.vy *= -.35; c.vx *= .6; c.vz *= .6; c.w *= .5; } }
      L.forEach((c, k) => { O.position.set(c.x, c.y, c.z); O.rotation.set(c.rx, c.ry, 0); const f = Math.min(1, c.t / (c.T * .35)); O.scale.set(c.sx * f, c.sy * f, c.sz * f); O.updateMatrix(); chips.m.setMatrixAt(k, O.matrix); chips.m.setColorAt(k, C.setHex(c.col)); });
      const P = puffs.l; for (let k = P.length - 1; k >= 0; k--) { const c = P[k]; c.t -= dt; if (c.t <= 0) { P.splice(k, 1); continue; } c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vx *= 1 - 3 * dt; c.vz *= 1 - 3 * dt; }
      O.rotation.set(0, 0, 0); P.forEach((c, k) => { const u = 1 - c.t / c.T, f = u < .3 ? .5 + u / .3 * .5 : 1 - Math.pow((u - .3) / .7, 2); O.position.set(c.x, c.y, c.z); O.scale.setScalar(Math.max(.001, c.s * f)); O.updateMatrix(); puffs.m.setMatrixAt(k, O.matrix); puffs.m.setColorAt(k, C.setHex(c.col)); });
      const R = tr.l; for (let k = R.length - 1; k >= 0; k--) { R[k].s += 260 * dt; if (R[k].s - 5 > R[k].L) R.splice(k, 1); }
      R.forEach((r, k) => { const a = Math.max(0, r.s - 5), b = Math.min(r.L, r.s), l = Math.max(.01, b - a); O.position.copy(r.a).addScaledVector(r.d, a + l / 2); O.quaternion.setFromUnitVectors(AXZ, r.d); O.scale.set(.028, .028, l); O.updateMatrix(); tr.m.setMatrixAt(k, O.matrix); tr.m.setColorAt(k, r.team === 'p' ? C.setRGB(4.5, 3.6, 1.6) : C.setRGB(5, 2, .8)); });
      for (const q of [chips, puffs, tr]) { q.m.count = q.l.length; q.m.instanceMatrix.needsUpdate = true; if (q.m.instanceColor) q.m.instanceColor.needsUpdate = true; }
      for (const [a, m] of flashes) { m.userData.t -= dt; m.visible = m.userData.t > 0 && a.alive; if (m.visible) { const z = m.rotation.z; m.quaternion.copy(camera.quaternion); m.rotateZ(z || 1); } }
    }
  };
})();
