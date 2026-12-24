'use strict';
/* Third-person camera, player controls and match flow. */

const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- over-the-shoulder camera ---------- */
const CORNERS = [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const _cr = V(), _cu = V(), _cp = V(), _cb = V(), _cq = V(), _cl2 = V(), _co = new THREE.Object3D();
const Cam = {
  dist: 3.3, shake: 0, rec: 0, intro: 0, deadT: 0, sa: 0, se: .3, src: V(), dir: V(0, 0, -1), from: V(), fromQ: new THREE.Quaternion(),
  // the chosen field of view is for a 16:9 screen; in narrow windows it widens vertically
  base() { const v = 2 * Math.atan(Math.tan(SET.fov * Math.PI / 360) * 9 / 16); return Math.max(v, 2 * Math.atan(.6 / camera.aspect)) * 180 / Math.PI; },
  lens(f) { if (Math.abs(camera.fov - f) > .01) { camera.fov = f; camera.updateProjectionMatrix(); } },
  hit(o, d, max) { const w = rayWorld(o, d, max), h = Build.ray(o, d, w.t); return h ? h.t : w.t; },
  // aim point: above the right shoulder, moved towards the body if there is a wall beside it
  aim(m) {
    const a = m.adsT; dirOf(m.yaw, clamp(m.pitch + this.rec, -1.5, 1.5), this.dir); _cr.set(Math.cos(m.yaw), 0, -Math.sin(m.yaw)); _cu.crossVectors(_cr, this.dir);
    const P = _cp.set(m.pos.x, m.viewY + m.viewH, m.pos.z), sh = lerp(.68, .6, a), up = lerp(.34, .22, a);
    this.src.copy(P).addScaledVector(_cr, clamp(this.hit(P, _cr, sh + .28) - .28, -.05, sh)); this.src.y += clamp(this.hit(P, AXY, up + .28) - .28, 0, up);
  },
  follow(m, dt) {
    this.aim(m); const a = m.adsT, want = lerp(3.35, 2.25, a) + this.intro * this.intro * 9; _cb.copy(this.dir).negate();
    let t = want; for (const [i, j] of CORNERS) { _cq.copy(this.src).addScaledVector(_cr, i * .2).addScaledVector(_cu, j * .2); t = Math.min(t, this.hit(_cq, _cb, t)); }
    t = Math.max(.1, t < want ? t - .14 : t); this.dist = t < this.dist ? t : damp(this.dist, t, 8, dt);
    this.rec = damp(this.rec, 0, 9, dt); this.shake = Math.max(0, this.shake - dt * 2.6); this.intro = Math.max(0, this.intro - dt * .75);
    const s = CALM ? 0 : this.shake * this.shake * .035, n = uTime.value * 38;
    camera.position.copy(this.src).addScaledVector(this.dir, -this.dist);
    camera.rotation.set(clamp(m.pitch + this.rec, -1.5, 1.5) + Math.sin(n) * s, m.yaw + Math.sin(n * 1.31 + 2) * s, Math.sin(n * .83 + 4) * s);
    this.lens(this.base() * lerp(1, m.weapon === 2 ? .88 : .74, a) * (1 + (CALM ? 0 : .07) * m.runT));
    const f = smooth(.5, 1.15, this.dist); m.fig.u.fade.value = f; m.fig.gun.visible = f > .35; if (m.fig.scarf) m.fig.scarf.mesh.visible = f > .35 && m.alive; camera.updateMatrixWorld();
  },
  // after an elimination, go and look at who won the round
  spectate(f, dt) {
    const way = (a, e, o) => o.set(-Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); f.chest(_cp);
    if (!this.deadT) { // picks the angle with the most free space around the winner
      this.from.copy(camera.position); this.fromQ.copy(camera.quaternion); let best = 0;
      for (const e of [.22, .6, 1.05]) for (let k = 0; k < 12; k++) { const a = f.yaw + .45 + k * TAU / 12, d = this.hit(_cp, way(a, e, _cb), 5); if (d > best + .3) { best = d; this.sa = a; this.se = e; } }
    }
    this.deadT += dt; way(this.sa + this.deadT * .1, this.se, _cb); const d = Math.max(.9, this.hit(_cp, _cb, 4.8) - .3), k = smooth(.25, 1.5, this.deadT);
    _cq.copy(_cp).addScaledVector(_cb, d); camera.position.lerpVectors(this.from, _cq, k);
    _co.position.copy(camera.position); _cl2.copy(_cp).sub(camera.position); _co.lookAt(_cq.copy(camera.position).sub(_cl2)); camera.quaternion.copy(this.fromQ).slerp(_co.quaternion, smooth(.1, 1.1, this.deadT)); this.lens(this.base()); camera.updateMatrixWorld();
  }
};

/* ---------- mouse and keyboard ---------- */
const Input = { down: new Set(), fire: false, ads: false, tapFire: 0, tapJump: false, x: innerWidth / 2, y: innerHeight / 2, lock: false, noLock: false };
const held = a => Input.down.has(SET.keys[a]);
const letGo = () => { Input.down.clear(); Input.fire = Input.ads = Input.tapJump = false; Input.tapFire = 0; };

function grab(again) { // lock the cursor; if the browser refuses, retry once, then play with a free cursor
  if (document.pointerLockElement === cv) return;
  const fail = () => { if (Input.lock) return; if (!again) setTimeout(() => { if (Game.running() && !Input.lock) grab(true); }, 1350); else { Input.noLock = true; UI.tip('The cursor stays free here: move it to the edges to turn', 5); } };
  const ask = o => { try { const p = o ? cv.requestPointerLock(o) : cv.requestPointerLock(); return p && p.then ? p : new Promise((ok, no) => setTimeout(() => document.pointerLockElement === cv ? ok() : no(), 300)); } catch (e) { return Promise.reject(e); } };
  if (!cv.requestPointerLock) { again = true; fail(); return; }
  ask({ unadjustedMovement: true }).catch(e => e && e.name === 'NotSupportedError' ? ask() : Promise.reject(e)).catch(fail);
}
document.addEventListener('pointerlockchange', () => { Input.lock = document.pointerLockElement === cv; if (Input.lock) Input.noLock = false; else if (Game.running()) Game.pause(); });
addEventListener('mousemove', e => { Input.x = e.clientX; Input.y = e.clientY; if (Game.running() && Math.abs(e.movementX) < 500 && Math.abs(e.movementY) < 500) Player.look(e.movementX, e.movementY); });
addEventListener('mousedown', e => {
  Input.x = e.clientX; Input.y = e.clientY;
  if (UI.capturing && e.button !== 0 && e.button !== 2) { e.preventDefault(); UI.capture('Mouse' + e.button); return; }
  if (!Game.running()) return;
  e.preventDefault(); Sfx.init();
  if (e.button === 0) { Input.fire = true; if (Player.live && !Game.me.build && !Game.me.edit) Input.tapFire = .35; Player.click(); } else if (e.button === 2) { Input.ads = true; Player.alt(); } else { Input.down.add('Mouse' + e.button); Player.key('Mouse' + e.button); }
});
addEventListener('mouseup', e => { if (e.button === 0) { Input.fire = false; Player.release(); } else if (e.button === 2) Input.ads = false; else Input.down.delete('Mouse' + e.button); });
addEventListener('contextmenu', e => { if (Game.running() || e.target === cv) e.preventDefault(); });
addEventListener('wheel', e => { if (!Game.running()) return; e.preventDefault(); Player.wheel(e.deltaY); }, { passive: false });
addEventListener('keydown', e => {
  if (UI.capturing) { e.preventDefault(); UI.capture(e.code); return; }
  if (!Game.running()) return;
  if (e.code === 'Escape') { Game.pause(); return; }
  if (e.metaKey) return;
  if (Object.values(SET.keys).includes(e.code) || e.code === 'Tab') e.preventDefault();
  if (e.repeat) return; Input.down.add(e.code); Player.key(e.code);
});
addEventListener('keyup', e => Input.down.delete(e.code));
addEventListener('blur', () => { letGo(); if (Game.running()) Game.pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && Game.running()) Game.pause(); });

/* ---------- the player ---------- */
const EDIT_TIP = { wall: 'Drag over the tiles to cut away', floor: 'Drag over the tiles to cut away', ramp: 'Drag across the tiles: the ramp follows', cone: 'Pick the corners to raise' };
const Player = {
  cd: 0, wh: 0, whT: 0, told: {},
  get live() { return Game.state === 'play' && !Game.paused && Game.me.alive; },
  look(dx, dy) { const m = Game.me; if (!m.alive) return; const k = .0021 * SET.sens * lerp(1, SET.ads, m.adsT); m.yaw = wrapA(m.yaw - dx * k); m.pitch = clamp(m.pitch - dy * k * (SET.invert ? -1 : 1), -1.42, 1.35); },
  cmd(dt) {
    const m = Game.me, c = m.cmd, f = held('fwd') - held('back'), r = held('right') - held('left'), l = Math.hypot(f, r) || 1, s = Math.sin(m.yaw), q = Math.cos(m.yaw);
    if (Input.noLock && !Input.lock) { const u = Input.x / innerWidth * 2 - 1, w = Input.y / innerHeight * 2 - 1, e = (t, a) => Math.sign(t) * smooth(a, 1, Math.abs(t)); this.look(e(u, .72) * 1100 * dt, e(w, .78) * 600 * dt); } // free cursor: turn at the screen edges
    c.x = (-s * f + q * r) / l; c.z = (-q * f - s * r) / l; c.jump = held('jump') || Input.tapJump; c.sprint = held('sprint'); c.crouch = held('crouch'); if (m.sinceFire === 0) Input.tapFire = 0; // a quick click counts as a shot even if the weapon isn't ready yet
    c.fire = Input.fire || Input.tapFire > 0; c.ads = Input.ads; Input.tapFire = Math.max(0, Input.tapFire - dt); Input.tapJump = false;
    this.cd -= dt; this.whT -= dt; if (this.whT < -.2) this.wh = 0;
    if (m.edit) this.paint(); else if (m.build && this.holding) this.place();
  },
  get holding() { return Input.fire || (SET.quick && held(Game.me.build)); },
  key(code) {
    const act = Object.keys(SET.keys).find(a => SET.keys[a] === code), m = Game.me; if (act === 'jump') Input.tapJump = true; if (!act || !this.live) return;
    if (act[0] === 'w' && act.length === 2) { this.leaveEdit(); if (m.build || m.weapon !== +act[1]) Sfx.ui('click', .5); m.select(+act[1]); }
    else if (BUILD_NAMES[act]) { this.leaveEdit(); if (m.build !== act) Game.rot = 0; m.build = act; m.flick = Math.max(m.flick, .4); if (SET.quick) this.place(true); }
    else if (act === 'edit') { if (m.edit) this.confirm(); else this.edit(); }
    else if (act === 'reload') { if (m.build === 'ramp') { Game.rot = (Game.rot + 1) % 4; Sfx.ui('tile'); } else if (!m.build && !m.edit) startReload(m); }
  },
  wheel(d) { const m = Game.me; if (!this.live || this.whT > 0) return; this.wh += d; if (Math.abs(this.wh) < 30) return; const s = Math.sign(this.wh); this.wh = 0; this.whT = .11; this.leaveEdit(); m.select(m.build ? m.weapon : (m.weapon + s + 4) % 4); Sfx.ui('click', .5); },
  click() { if (!this.live) return; const m = Game.me; if (m.edit) { m.edit.mode = -1; this.paint(); } else if (m.build) { this.cd = 0; this.place(true); } },
  release() { const e = Game.me.edit; if (!e || e.mode < 0) return; e.mode = -2; if (!SET.release) return; if (this.change(e)) this.confirm(); else if (e.p.k === 'ramp') { e.path.length = 0; e.sel = 0; } },
  alt() { // right click: puts an edited piece back as it was, or puts the pieces away
    const m = Game.me, e = m.edit; if (!this.live) return; if (e) { this.leaveEdit(); if (!e.p.dead && (e.p.mask || e.p.dir !== e.p.dir0)) Build.edit(e.p, 0, e.p.dir0); m.flick = 1; m.build = e.back; Input.ads = false; } else if (m.build) { m.select(m.weapon); Input.ads = false; }
  },
  place(click) {
    const m = Game.me; if (!this.live || (this.cd > 0 && !click)) return; const s = aimSlot(m, m.build, Game.rot, !click), p = Build.place(m, s);
    if (p) { const q = m.put; m.put = { p, two: !!q && q.p.k !== p.k && q.p.i === p.i && q.p.j === p.j && q.p.L === p.L, x: m.pos.x, z: m.pos.z, yaw: m.yaw, pitch: m.pitch }; m.flick = 1; m.stats.built++; this.cd = .05; Preview.placed(p); } else if (click && s && !Build.supported(s)) { UI.tip('Nothing to hold it up here'); Sfx.ui('no'); }
  },
  edit() { // your nearest piece under the crosshair, even where it has holes
    const m = Game.me, o = Cam.src, d = Cam.dir; let best = 8.5, p = null; for (const q of Build.list) if (q.team === m.team && Build.hit(q, o.x, o.y, o.z, d.x, d.y, d.z, best, true)) { best = HIT.t; p = q; }
    if (!p) { UI.tip('Aim at one of your own pieces up close to edit it'); Sfx.ui('no'); return; }
    m.edit = { p, sel: p.k === 'ramp' ? 0 : p.mask, path: [], hover: -1, mode: -2, back: m.build }; m.build = null; m.flick = 1; Sfx.ui('edit'); if (Input.fire) m.edit.mode = -1;
    if ((this.told[p.k] = (this.told[p.k] || 0) + 1) < 3) UI.tip(EDIT_TIP[p.k], 2.2); // the first couple of times
  },
  paint() {
    const e = Game.me.edit, o = Cam.src, d = Cam.dir; if (e.p.dead || Game.me.pos.distanceTo(_cp.set(e.p.x, e.p.y + 1, e.p.z)) > 11) { this.leaveEdit(); return; }
    e.hover = Build.hit(e.p, o.x, o.y, o.z, d.x, d.y, d.z, 40, true) ? HIT.tile : -1; if (e.hover < 0 || !Input.fire || e.mode === -2) return;
    if (e.p.k === 'ramp') { // the ramp follows the path you drag; going back over it undoes it
      const l = e.path; if (e.mode === -1) { l.length = 0; e.mode = 1; } const i = l.indexOf(e.hover); if (i >= 0 && i === l.length - 1) return; if (i < 0) l.push(e.hover); else l.length = i + 1; e.sel = l.reduce((a, t) => a | 1 << t, 0); Sfx.ui('tile'); return;
    }
    const b = 1 << e.hover; if (e.mode === -1) e.mode = e.sel & b ? 0 : 1; const n = e.mode ? e.sel | b : e.sel & ~b; if (n !== e.sel) { e.sel = n; Sfx.ui('tile'); }
  },
  change(e) { // what confirming would do: the new shape (and direction, for ramps), or null if nothing changes
    if (e.p.k !== 'ramp') return e.sel === e.p.mask ? null : [e.sel]; const f = rampForm(e.p, e.path); return f && (f.form !== e.p.mask || f.dir !== e.p.dir) ? [f.form, f.dir] : null;
  },
  confirm() {
    const m = Game.me, e = m.edit, c = !e.p.dead && this.change(e); if (c && e.p.k !== 'ramp' && e.sel === FULL(e.p.k)) { e.sel = e.p.mask; UI.tip(e.p.k === 'cone' ? 'At least one corner has to stay down' : 'At least one tile has to stay'); Sfx.ui('no'); return; }
    this.leaveEdit(); m.build = e.back; m.swap = .1; if (c) { Build.edit(e.p, ...c); m.flick = 1; } // back to whatever you were holding
  },
  leaveEdit() { if (Game.me.edit) { Game.me.edit = null; Preview.tiles(null); } },
  marks() { // piece preview, and a warning if something covers the barrel
    const m = Game.me, on = this.live, ed = on ? m.edit : null; Game.look = null;
    if (on && m.build) { const s = aimSlot(m, m.build, Game.rot, this.holding), mine = s && (s.k === 'cone' || s.k === 'ramp') && Math.floor(m.pos.x / CELL) === s.i && Math.floor(m.pos.z / CELL) === s.j && Math.abs(s.L * LVL - m.pos.y) < 1.5; Preview.show(s && !Build.map.has(slotKey(s)) ? s : null, Build.can(s), mine); }
    else if (ed && (ed.p.k === 'ramp' || ed.p.k === 'cone')) { const { k, i, j, L, dir } = ed.p, f = k === 'cone' ? { form: ed.sel, dir } : rampForm(ed.p, ed.path) || { form: ed.p.mask, dir }; Preview.show({ k, i, j, L, dir: f.dir, mask: f.form }, true); } else Preview.show(null);
    if (ed) Preview.tiles(ed.p, ed.sel, ed.hover); else Preview.tiles(null);
    Game.aimAt = ''; if (!on || ed) return;
    const h = castAll(Cam.src, Cam.dir, 160, m); if (h.piece && h.t < 8) Game.look = h.piece; if (m.build) return; if (h.actor) Game.aimAt = 'foe'; if (WEAPONS[m.weapon].melee) return;
    _cq.copy(Cam.src).addScaledVector(Cam.dir, h.t); const e = m.eye(_cp), v = _cb.copy(_cq).sub(e), l = v.length(); v.multiplyScalar(1 / l); const n = castAll(e, v, l, m); if (n.kind && !n.actor && n.t < l - .4) Game.aimAt = 'block';
  }
};

/* ---------- match ---------- */
const NOTE = { p: { team: 'p' }, b: { team: 'b' } };
const Game = {
  state: 'menu', paused: false, mode: 'duello', score: { me: 0, bot: 0 }, round: 1, clock: 0, tm: 0, slow: 0, rot: 0, aimAt: '', look: null, back: 0, me: null, bot: null,
  running() { return !this.paused && (this.state === 'count' || this.state === 'play' || this.state === 'after'); },
  start() {
    const d = this.mode = SET.mode, m = this.me; this.score = { me: 0, bot: 0 }; this.round = 1; this.clock = 0;
    m.stats = { shots: 0, hits: 0, dmg: 0, built: 0, heads: 0 }; this.newRound();
  },
  newRound() {
    const train = this.mode !== 'duello', m = this.me, b = this.bot; Build.clear(); FX.clear(); this.rot = 0; this.back = 0; this.slow = 0;
    m.spawn(2.5, 27.5, 0); b.spawn(train ? 2.5 : -2.5, train ? 11 : -27.5, Math.PI); new Brain(b, m, SET.diff, train);
    this.state = 'count'; this.tm = train ? .01 : 3; this.paused = false; Cam.dist = 3.35; Cam.intro = CALM ? 0 : 1; Cam.deadT = Cam.rec = Cam.shake = 0;
    letGo(); if (camera.view) camera.clearViewOffset(); UI.hideMenu(); $('hud').hidden = false; UI.score(); m.draw(.016); b.draw(.016); Cam.follow(m, .016); if (!train) { UI.banner('3', 'Round ' + this.round, .95, 'n'); Sfx.ui('beep'); }
  },
  down(t) {
    FX.burst(t); t.fig.setVisible(false); Sfx.at('down', t.pos); t.build = t.edit = null;
    if (this.mode !== 'duello') { this.back = 1.4; return; }
    const win = t === this.bot; this.score[win ? 'me' : 'bot']++; this.state = 'after'; this.tm = 2.9; this.slow = CALM ? 0 : .55; UI.score();
    UI.banner(win ? 'Round won' : 'Round lost', `${this.score.me} to ${this.score.bot}`, 2.6, win ? 'win' : 'lose'); setTimeout(() => Sfx.ui(win ? 'round' : 'lose'), 350);
  },
  finish() { this.state = 'end'; $('hud').hidden = true; if (document.exitPointerLock) document.exitPointerLock(); const w = this.score.me > this.score.bot; Shot.set(w ? 'me' : 'bot'); UI.results(); Sfx.ui(w ? 'win' : 'lose'); $('again').focus({ preventScroll: true }); },
  pause() { if (!this.running()) return; this.paused = true; letGo(); if (document.exitPointerLock) document.exitPointerLock(); $('clearB').hidden = this.mode === 'duello'; $('pauseS').textContent = this.mode === 'duello' ? `Round ${this.round}: ${this.score.me} to ${this.score.bot}` : 'Training'; $('hud').hidden = true; UI.view('pause'); $('resume').focus({ preventScroll: true }); },
  resume() { this.paused = false; letGo(); UI.hideMenu(); $('hud').hidden = false; UI.labels(); grab(); },
  menu() { this.state = 'menu'; this.paused = false; $('hud').hidden = true; Shot.set(''); UI.view('main'); },

  sim(dt) { // one game step, without drawing
    const m = this.me, b = this.bot;
    if (this.state === 'count') { m.still(); b.still(); const k = Math.ceil(this.tm); this.tm -= dt; if (this.tm <= 0) { this.state = 'play'; if (this.mode === 'duello') { UI.banner('Build!', '', .9, 'via'); Sfx.ui('go'); Sfx.ui('bell', .5); } else UI.banner('Training', 'Nobody shoots back: try ramps and edits', 2.4); } else if (Math.ceil(this.tm) !== k) { UI.banner(String(Math.ceil(this.tm)), 'Round ' + this.round, .95, 'n'); Sfx.ui('beep'); } }
    else {
      if (this.state === 'play') this.clock += dt; else { this.tm -= dt; if (this.tm <= 0) { if (Math.max(this.score.me, this.score.bot) >= SET.goal) return this.finish(); this.round++; return this.newRound(); } }
      if (m.alive) { Cam.aim(m); if (m.brain) m.brain.update(dt); else Player.cmd(dt); }
      if (b.alive) { if (m.alive) b.brain.update(dt); else b.still(); }
      if (this.back > 0) { this.back -= dt; if (this.back <= 0) { const p = m.pos, s = p.z > 0 ? -1 : 1; b.spawn(clamp(p.x + rnd(-6, 6), -30, 30), clamp(p.z + s * 14, -30, 30), 0); FX.dust(b.pos, 8); } }
    }
    m.update(dt); b.update(dt); Build.update(dt); m.draw(dt); b.draw(dt); FX.update(dt);
  },
  frame(dt) {
    if (this.running()) {
      if (this.slow > 0) { this.slow -= dt; dt *= .3; } this.sim(dt); if (!this.running()) return;
      const m = this.me; if (m.alive || this.mode !== 'duello') Cam.follow(m, dt); else Cam.spectate(this.bot, dt); Player.marks(); UI.frame(dt);
    } else if (this.state === 'menu' || this.state === 'end') Shot.frame(dt);
  }
};

/* ---------- menu shot: the two fighters in the square, with their towers ---------- */
const Shot = {
  who: '', t: 0,
  set(who) {
    this.who = who; const m = Game.me, b = Game.bot; Build.clear(); FX.clear(); Preview.show(null); Preview.tiles(null); comp.uniforms.hurt.value = comp.uniforms.low.value = comp.uniforms.grey.value = 0;
    m.spawn(who === 'bot' ? -30 : -.95, 16.2, Math.PI + .12); b.spawn(who === 'me' ? 30 : who === 'bot' ? .1 : 1.1, 15.7, who ? Math.PI + .36 : Math.PI - .06); if (who === 'me') { m.pos.x = .1; m.yaw = Math.PI - .15; } b.weapon = 2; m.fig.u.fade.value = 1; m.fig.gun.visible = true;
    const P = (t, s) => Build.place(NOTE[t], s), W = (t, ax, i, j, L) => P(t, { k: 'wall', ax, i, j, L });
    if (who !== 'bot') { W('p', 'z', -2, 1, 0); W('p', 'x', -2, 0, 0); P('p', { k: 'ramp', i: -2, j: 0, L: 0, dir: 2 }); W('p', 'z', -2, 1, 1); P('p', { k: 'floor', i: -2, j: 0, L: 1 }); W('p', 'x', -2, 0, 1); P('p', { k: 'cone', i: -2, j: 0, L: 2 }); const q = Build.get({ k: 'wall', ax: 'z', i: -2, j: 1, L: 1 }); if (q) Build.edit(q, 16); }
    if (who !== 'me') { W('b', 'z', 1, 0, 0); W('b', 'x', 2, -1, 0); P('b', { k: 'floor', i: 1, j: -1, L: 1 }); W('b', 'z', 1, 0, 1); P('b', { k: 'ramp', i: 1, j: -1, L: 1, dir: 0 }); W('b', 'z', 1, 0, 2); P('b', { k: 'floor', i: 1, j: -1, L: 2 }); P('b', { k: 'cone', i: 1, j: -1, L: 3 }); const q = Build.get({ k: 'wall', ax: 'z', i: 1, j: 0, L: 1 }); if (q) Build.edit(q, 1 << 3 | 1 << 5); }
    for (const p of Build.list) { p.grow = 0; p.hp = p.max; p.age = 1; p.mesh.scale.setScalar(1); }
  },
  frame(dt) {
    this.t += dt; const m = Game.me, b = Game.bot; m.sinceFire = b.sinceFire = this.who ? 0 : 9; /* at ease while you choose */ if (this.who === 'me') m.cmd.jump = Math.sin(this.t * 2.2) > .96; m.update(dt); b.update(dt); Build.update(dt); m.draw(dt); b.draw(dt); FX.update(dt);
    const e = $('tower').getBoundingClientRect(), wide = innerWidth > 640, sh = wide ? (e.right) / 2 : 0, u = CALM ? 0 : (Input.x / innerWidth - .5) * .35, w = CALM ? 0 : Math.sin(this.t * .3) * .12;
    camera.position.set(.1 + u + w, 1.12, 21.4); camera.rotation.set(this.who ? .055 : .036, u * .06, 0); const f = clamp(38 * Math.max(1, .95 / ((innerWidth - sh * 2) / innerHeight)), 38, 72); if (camera.fov !== f) camera.fov = f;
    camera.setViewOffset(innerWidth, innerHeight, -sh, wide ? 0 : innerHeight * .2, innerWidth, innerHeight); camera.updateMatrixWorld(); UI.plates();
  }
};

/* ---------- start ---------- */
Build.onPlace = p => { FX.place(p); if (Game.running()) Sfx.at('place', p); };
Build.onBreak = (p, soft) => { FX.crash(p, soft); Sfx.at('crash', p, soft ? .55 : 1); };
Build.onEdit = p => { if (Game.running()) Sfx.at('edit', p); };

Game.me = new Actor('p', SET.me); Game.bot = new Actor('b', SET.foe); Build.actors = [Game.me, Game.bot];
Object.assign(Game.me, { aimFrom: o => o.copy(Cam.src), aimDir: o => o.copy(Cam.dir), muzzleSafe: o => Game.me.eye(o), recoil: r => { Cam.rec += r * .8; Game.me.pitch = clamp(Game.me.pitch + r * .35, -1.42, 1.35); Cam.shake = Math.min(1, Cam.shake + r * 6); } });

const press = (id, f) => $(id).addEventListener('click', () => { Sfx.init(); Sfx.ui('click'); f(); });
press('go', () => { Game.start(); grab(); }); press('again', () => { Game.start(); grab(); }); press('home', () => Game.menu()); press('quit', () => Game.menu()); press('resume', () => Game.resume());
press('clearB', () => { Build.clear(); Game.resume(); });
press('fs', () => { const d = document; try { const p = d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => { $('fs').hidden = true; }); } catch (_) { $('fs').hidden = true; } });
document.addEventListener('fullscreenchange', () => { $('fs').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });

let lastT = performance.now();
function loop() {
  requestAnimationFrame(loop); const now = performance.now(), raw = Math.min(.5, (now - lastT) / 1000); lastT = now; watchPerf(raw);
  uTime.value = now / 1000; for (const f of World.tick) f(uTime.value);
  Game.frame(Math.min(raw, .05)); drawFrame();
}
function boot(d) {
  setupTargets(); $('go').disabled = false; $('go').textContent = 'Play'; Game.menu();
  if (d && d.m) { const q = d.m; SET.mode = q.mode; Game.start(); Game.score = q.score; Game.round = q.round; Game.clock = q.clock; Object.assign(Game.me.stats, q.stats); UI.score(); Game.pause(); }
  loop();
  const rest = Object.keys(CAST), idle = window.requestIdleCallback || (f => setTimeout(f, 200)), next = () => { const k = rest.shift(); if (k) { dress(k); idle(next); } }; idle(next); // the other characters get dressed while the menu is idle
}
const HOT = window.claude && window.claude.hot;
if (HOT && HOT.snapshot) HOT.snapshot(() => ['count', 'play', 'after'].includes(Game.state) ? { m: { mode: Game.mode, score: Game.score, round: Game.round, clock: Game.clock, stats: Game.me.stats } } : {});
if (HOT && HOT.ready) HOT.ready(boot); else boot((HOT && HOT.data) || {});
