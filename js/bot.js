'use strict';
/* The opponent's brain. It uses the same controls as the player: no cheats, just different reflexes. */

const LEVELS = {
  facile: { react: .62, turn: 5, err: .085, gap: 1.7, build: .36, buildP: .3, dmg: .55, speed: .84, peek: 0, box: .25, climb: .55, tower: 0 },
  normale: { react: .38, turn: 8, err: .052, gap: 1.25, build: .22, buildP: .55, dmg: .75, speed: .94, peek: .3, box: .55, climb: .8, tower: .35 },
  difficile: { react: .25, turn: 12, err: .034, gap: 1, build: .13, buildP: .82, dmg: .95, speed: 1, peek: .6, box: .8, climb: .95, tower: .65 },
  esperto: { react: .16, turn: 18, err: .021, gap: .85, build: .075, buildP: 1, dmg: 1, speed: 1, peek: .9, box: 1, climb: 1, tower: .85 }
};
const dirOf = (yaw, pitch, o) => o.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
const wallOf = (i, j, L, d) => d === 0 ? { k: 'wall', ax: 'x', i: i + 1, j, L } : d === 2 ? { k: 'wall', ax: 'x', i, j, L } : d === 1 ? { k: 'wall', ax: 'z', i, j: j + 1, L } : { k: 'wall', ax: 'z', i, j, L };
const quadOf = (dx, dz) => Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 0 : 2) : (dz > 0 ? 1 : 3);
function floorBelow(x, y, z) { // height of the highest support under the feet
  let t = 0; for (const p of Build.list) for (const b of p.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y + .6 && b.y1 > t) t = b.y1;
  for (const p of Build.slopesAt(x, z)) { const s = Build.slopeY(p, x, z); if (s <= y + .8 && s > t) t = s; } return t;
}
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.6;
const _be1 = V(), _be2 = V(), _be3 = V();

class Brain {
  constructor(me, foe, level, passive) {
    this.me = me; this.foe = foe; this.L = LEVELS[level]; this.passive = passive; me.brain = this; me.dmgMul = this.L.dmg; me.speedMul = this.L.speed;
    me.aimFrom = o => me.eye(o); me.aimDir = o => dirOf(me.yaw, me.pitch, o); me.muzzleSafe = o => me.eye(o); me.recoil = r => { me.pitch += r * .5; this.shot(); };
    this.reset();
  }
  reset() { Object.assign(this, { mode: 'spinta', modeT: 0, thinkT: 0, scanT: 0, los: false, blk: null, seen: 0, lost: 0, ex: 0, ey: 0, side: 1, sideT: 0, q: [], putT: .4, hand: 0, hurtAcc: 0, boxCD: 3, wallCD: 1, burst: 0, rest: 0, stuck: 0, lx: 0, lz: 0, jumpT: 1, cdir: 0, peek: null, exit: null, head: false, threat: false, wpnT: 0, t: rnd(9), shift: 0, holdT: [0, 0, 0, 0], spin: 0, spinT: 0 }); }
  cell() { const p = this.me.pos; return [Math.floor(p.x / CELL), Math.floor(p.z / CELL), Math.floor((p.y + .3) / LVL)]; }
  put(s) { const m = this.me; if (!Build.can(s)) return null; m.build = s.k; m.edit = null; m.flick = 1; this.hand = .15; m.stats.built++; return Build.place(m, s); }
  onHurt(d) { this.hurtAcc += d; if (this.passive) return; if (this.wallCD <= 0 && Math.random() < this.L.buildP && this.mode !== 'riparo') { this.wallCD = rnd(1.1, 2.4); const [i, j, L] = this.cell(); this.q.unshift(wallOf(i, j, L, quadOf(this.foe.pos.x - this.me.pos.x, this.foe.pos.z - this.me.pos.z))); } }
  shot() { const m = this.me; if (m.weapon === 2 && this.d < 9 && this.mode === 'scontro' && Math.random() < this.L.peek * .55) { const [i, j, L] = this.cell(); this.q.push(wallOf(i, j, L, quadOf(this.dx, this.dz))); this.wallCD = 1.6; } else if (m.weapon === 2 && this.d < 9 && m.ammo[3] > 4 && Math.random() < this.L.peek * .8) { m.select(3); this.wpnT = .9; } /* pump, then rivets */ }

  update(dt) {
    const m = this.me, f = this.foe, L = this.L, c = m.cmd; m.still(); this.t += dt;
    if (!m.alive) return;
    this.dx = f.pos.x - m.pos.x; this.dz = f.pos.z - m.pos.z; this.dy = f.pos.y - m.pos.y; this.d = Math.hypot(this.dx, this.dz);
    if (this.hand > 0) { this.hand -= dt; if (this.hand <= 0) { m.build = null; m.swap = Math.max(m.swap, .07); } }
    if (this.passive) { this.dummy(dt); return; }
    for (const k of ['modeT', 'thinkT', 'scanT', 'putT', 'boxCD', 'wallCD', 'rest', 'jumpT', 'wpnT', 'sideT']) this[k] -= dt;
    this.hurtAcc = Math.max(0, this.hurtAcc - 22 * dt);

    // sight: from the eyes to the rival's head and chest
    if (this.scanT <= 0) {
      this.scanT = .07; const e = m.eye(_be1); let b = null; this.los = false;
      if (f.alive) for (const t of [f.chest(_be2), f.fig.headPos]) { const d = _be3.subVectors(t, e), l = d.length(); d.multiplyScalar(1 / l); const h = Build.ray(e, d, l); if (!h) { this.los = true; break; } b = b || h; }
      this.blk = this.los ? null : b; const q = dirOf(f.yaw, f.pitch, _be3), n = _be2.set(-this.dx, m.pos.y + .9 - f.pos.y - 1.4, -this.dz).normalize(); this.threat = f.alive && this.los && !f.build && q.dot(n) > .975;
    }
    this.seen = this.los ? this.seen + dt : 0; this.lost = this.los ? 0 : this.lost + dt;
    if (this.thinkT <= 0) { this.thinkT = rnd(.14, .26); this.think(); }
    if (this.sideT <= 0) { this.sideT = rnd(.35, 1.3); this.side = Math.random() < .5 ? -1 : 1; if (Math.random() < .12) this.side = 0; this.head = Math.random() < .25 + L.peek * .4; }

    if (this.q.length && this.putT <= 0) { const s = this.q.shift(); if (typeof s === 'function') s(); else if (this.put(s)) this.putT = L.build; }
    this[{ spinta: 'push', scontro: 'fight', salita: 'climb', riparo: 'cover', sfonda: 'breach' }[this.mode]](dt);
    if (this.peek) { this.peek.t -= dt; if (this.peek.t <= 0 || this.peek.p.dead) { if (!this.peek.p.dead && this.peek.shut) Build.edit(this.peek.p, 0); this.peek = null; } }
    this.unstick(dt); this.arms(); this.aim(dt);
  }

  think() {
    const m = this.me, L = this.L, busy = this.modeT > 0;
    if (this.mode === 'riparo' && busy) return;
    if (this.hurtAcc > 38 && this.boxCD <= 0 && m.ground && !m.onSlope && Math.random() < L.box) return this.box();
    if (this.mode === 'salita' && busy && this.dy > -1.5) return;
    if (this.dy > 2.3 && this.d < 34) { if (Math.random() < L.climb) return this.rise(rnd(3, 6)); }
    if (!this.los && this.blk && this.d < 14 && this.lost > .3) { if (this.mode !== 'sfonda') { this.mode = 'sfonda'; this.modeT = rnd(1.2, 2.4); } else if (this.lost > 4) { this.lost = 1; if (Math.random() < .5) this.rise(rnd(2, 4)); else { this.home = this.cell(); this.leave(); } } /* neither can see the other: change position */ return; }
    if (this.d > 17) { if (this.mode !== 'salita' && this.threat && Math.random() < L.climb * .35) return this.rise(rnd(1.4, 2.6)); this.mode = 'spinta'; return; }
    if (this.mode === 'scontro' && this.dy > -1 && Math.random() < L.climb * .035) return this.rise(rnd(1, 2)); // look for height
    this.mode = 'scontro';
  }
  rise(t) { this.mode = 'salita'; this.modeT = t; this.cdir = quadOf(this.dx, this.dz); this.spin = this.d < 16 && Math.random() < this.L.tower ? pick([1, 3]) : 0; this.spinT = 0; if (this.spin) this.modeT += 1.5; }
  box() {
    const [i, j, L] = this.cell(), d = quadOf(this.dx, this.dz); this.mode = 'riparo'; this.modeT = rnd(2.4, 4); this.boxCD = rnd(7, 12); this.exit = null;
    this.q = [d, (d + 1) % 4, (d + 3) % 4, (d + 2) % 4].map(e => wallOf(i, j, L, e)); this.q.push({ k: 'cone', i, j, L: L + 1 }); this.home = [i, j, L]; this.peeked = 0;
  }

  go(x, z) { const l = Math.hypot(x, z); if (l > .01) { this.me.cmd.x = x / l; this.me.cmd.z = z / l; } }
  push(dt) { // zigzag forward, with a wall in front when under fire
    const a = Math.atan2(this.dx, this.dz) + Math.sin(this.t * 1.7) * .55; this.go(Math.sin(a), Math.cos(a)); this.me.cmd.sprint = this.d > 15 && this.me.reload <= 0;
    if (this.threat && this.wallCD <= 0 && Math.random() < this.L.buildP * dt * 5) { this.wallCD = rnd(1, 2.2); const [i, j, L] = this.cell(), d = quadOf(this.dx, this.dz); this.q.push(wallOf(i + OFF[d][0], j + OFF[d][1], L, d)); }
    if (this.jumpT <= 0 && Math.random() < dt * .5) { this.me.cmd.jump = true; this.jumpT = 1; }
  }
  fight(dt) {
    const m = this.me, want = m.weapon === 2 ? 4 : m.weapon === 3 ? 8 : 13, u = this.dx / (this.d || 1), v = this.dz / (this.d || 1), fw = this.d > want + 2 ? 1 : this.d < want - 2 ? -.8 : 0;
    let x = u * fw - v * this.side, z = v * fw + u * this.side; const l = Math.hypot(x, z) || 1;
    if (m.pos.y > 2.5 && this.dy > -2.5) { const nx = m.pos.x + x / l * 1.1, nz = m.pos.z + z / l * 1.1; if (floorBelow(nx, m.pos.y, nz) < m.pos.y - 2.5) { this.side = -this.side; x = z = 0; } } // don't fall off its own tower
    this.go(x, z);
    if (this.jumpT <= 0 && this.los && Math.random() < dt * (this.d < 9 ? 1.6 : .6)) { m.cmd.jump = true; this.jumpT = rnd(.7, 1.6); }
    if (this.jumpT < .2 && this.d > 10 && this.side === 0) m.cmd.crouch = true;
  }
  tower(dt, r, i, j) { // a tower on a single cell: at the top of each ramp two walls, a floor and the next ramp, a quarter turn further on
    const m = this.me, L = r ? r.L + 1 : Math.floor((m.pos.y + (m.ground ? .3 : 1.6)) / LVL), cx = (i + .5) * CELL - m.pos.x, cz = (j + .5) * CELL - m.pos.z, along = e => HC - OFF[e][0] * cx - OFF[e][1] * cz; // along: how far into the cell, in that direction
    const e = Build.get({ k: 'ramp', i, j, L }); if (L >= MAXL - 2 || (this.spinT += dt) > 2.2 || (e && !r && m.ground && m.pos.y < Build.slopeY(e, m.pos.x, m.pos.z) - 1)) { this.spin = 0; return; } // too high, or something is in the way
    if (r) { const [ox, oz] = OFF[r.dir]; this.cdir = (r.dir + this.spin) % 4; this.go(ox + (ox ? 0 : clamp(cx, -.6, .6)), oz + (oz ? 0 : clamp(cz, -.6, .6))); if (along(r.dir) < 3.2) return; if (m.ground && this.jumpT <= 0) { m.cmd.jump = true; this.jumpT = .7; } }
    const d = this.cdir, back = r ? r.dir : (d + 4 - this.spin) % 4, low = L && Build.get({ k: 'ramp', i, j, L: L - 1 }), on = low && low.k === 'ramp';
    if (!r && along(d) > (on ? 3.6 : 2.6)) { this.go(cx, cz); return; }
    if (this.putT > 0 || this.q.length) return;
    const l = [...(on ? [wallOf(i, j, L, back)] : []), wallOf(i, j, L, d), ...(L ? [{ k: 'floor', i, j, L }] : []), { k: 'ramp', i, j, L, dir: d }], s = l.find(s => !Build.get(s)); // whatever is missing, in this order
    if (!s) this.go(OFF[d][0], OFF[d][1]); /* all there: about to land on the new ramp */ else if (this.put(s)) { this.putT = this.L.build; if (s.k === 'ramp') this.spinT = 0; } else this.spin = 0;
    if (this.dy < -LVL * 1.6 && this.d < 12) this.modeT = 0;
  }
  climb(dt) { // ramp, wall in front, and up it goes
    const m = this.me, r = m.onSlope && m.onSlope.k === 'ramp' ? m.onSlope : null, i = Math.floor(m.pos.x / CELL), j = Math.floor(m.pos.z / CELL);
    if (this.spin) return this.tower(dt, r, i, j);
    if (!r && m.ground && Math.random() < dt * 2) this.cdir = quadOf(this.dx, this.dz);
    const d = this.cdir, ni = i + OFF[d][0], nj = j + OFF[d][1], L = r && r.dir === d ? r.L + 1 : Math.floor((m.pos.y + 1.6) / LVL);
    if (ni < -HALF || ni >= HALF || nj < -HALF || nj >= HALF || L >= MAXL - 1) { this.cdir = quadOf(-m.pos.x, -m.pos.z); if (this.cdir === d) this.cdir = (d + 1) % 4; if (L >= MAXL - 1) this.modeT = 0; return; }
    if (this.putT <= 0) {
      const s = { k: 'ramp', i: ni, j: nj, L, dir: d }, e = Build.get(s);
      if (!e) { if (this.put(s)) this.putT = this.L.build; } else if (e.k !== 'ramp' || e.dir !== d) { if (e.team === m.team) Build.destroy(e); else if (Math.random() < dt * 4) this.cdir = (d + (Math.random() < .5 ? 1 : 3)) % 4; }
      else { const w = wallOf(ni, nj, L, d); if (!Build.get(w) && Math.random() < this.L.buildP * .5) { if (this.put(w)) this.putT = this.L.build; } }
    }
    const lat = OFF[d][0] ? (j + .5) * CELL - m.pos.z : (i + .5) * CELL - m.pos.x; this.go(OFF[d][0] + (OFF[d][0] ? 0 : clamp(lat, -.8, .8)), OFF[d][1] + (OFF[d][0] ? clamp(lat, -.8, .8) : 0));
    if (this.dy < -2 && this.d < 9) this.modeT = 0;
  }
  cover(dt) { // boxed in: reload, then open a window to shoot
    const m = this.me, [i, j, L] = this.home, hx = (i + .5) * CELL - m.pos.x, hz = (j + .5) * CELL - m.pos.z;
    if (this.exit) { this.exit.t -= dt; this.go(this.exit.x - m.pos.x, this.exit.z - m.pos.z); if (this.exit.t <= 0) { this.mode = 'spinta'; this.modeT = 0; this.exit = null; } return; }
    if (Math.hypot(hx, hz) > .5) this.go(hx, hz);
    for (let e = 0; e < 4; e++) { const w = wallOf(i, j, L, e); if (Build.get(w)) this.holdT[e] = this.L.react * rnd(.7, 1.5) / (.35 + this.L.buildP); else if ((this.holdT[e] -= dt) <= 0 && !this.q.length) { this.q.push(w); this.holdT[e] = 1; } } // a broken wall goes back up, unless you take its place first
    if (this.q.length) return;
    const need = [1, 2, 3].find(w => m.ammo[w] < WEAPONS[w].mag * .5); if (need && m.reload <= 0 && !this.los) { if (m.weapon !== need) { m.select(need); this.wpnT = 1.4; } else startReload(m); }
    if (!this.peek && m.reload <= 0 && this.peeked < 2 && this.modeT < 2.6 && Math.random() < this.L.peek * dt * 4) { if (this.open(rnd(.9, 1.5), true)) this.peeked++; }
    if (this.modeT <= .1 && !this.peek) this.leave();
  }
  leave() { // open a door towards the rival and go out
    const [i, j, L] = this.home, d = quadOf(this.dx, this.dz), p = Build.get(wallOf(i, j, L, d)); if (p && p.team === this.me.team) Build.edit(p, 1 << 1 | 1 << 4);
    this.mode = 'riparo'; this.modeT = 2; this.q.length = 0; this.exit = { x: (i + .5 + OFF[d][0] * .85) * CELL, z: (j + .5 + OFF[d][1] * .85) * CELL, t: 1.1 };
  }
  open(t, shut) { // remove the tile on the line of fire from one of its own walls
    const m = this.me, e = m.eye(_be1), d = this.foe.chest(_be2).sub(e), l = d.length(); d.multiplyScalar(1 / l); const h = Build.ray(e, d, Math.min(l, 7)); if (!h || h.p.team !== m.team || h.p.k !== 'wall') return false;
    Build.edit(h.p, h.p.mask | 1 << h.tile); this.peek = { p: h.p, t, shut }; m.build = 'wall'; this.hand = .12; return true;
  }
  breach(dt) { // the rival is behind a wall: knock it down
    const m = this.me, b = this.blk; if (this.los || !b || b.p.dead) { this.mode = 'scontro'; return; }
    if (b.p.team === m.team) { if (Math.random() < dt * 5 && !this.peek && !this.open(1.4, this.L.peek > .5)) Build.destroy(b.p); return; }
    const u = this.dx / (this.d || 1), v = this.dz / (this.d || 1); if (b.t > 1.9) this.go(u - v * this.side * .3, v + u * this.side * .3); else this.go(-v * this.side * .4, u * this.side * .4);
  }
  unstick(dt) {
    const m = this.me, mv = Math.hypot(m.pos.x - this.lx, m.pos.z - this.lz); this.lx = m.pos.x; this.lz = m.pos.z;
    if (Math.hypot(m.cmd.x, m.cmd.z) > .5 && mv < RUN * dt * .22) this.stuck += dt; else this.stuck = Math.max(0, this.stuck - dt * 2);
    if (this.stuck > .28 && m.ground && this.jumpT <= .4) { m.cmd.jump = true; this.jumpT = .75; }
    if (this.stuck > .75) { // a piece blocks the way: open it if it's its own, otherwise change direction
      this.stuck = .1; const o = _be1.set(m.pos.x, m.pos.y + .8, m.pos.z), h = Build.ray(o, _be2.set(m.cmd.x, 0, m.cmd.z).normalize(), 1.6);
      if (h && h.p.team === m.team) { if (h.p.k === 'wall') Build.edit(h.p, h.p.mask | 1 << 1 | 1 << 4 | 1 << h.tile); else Build.destroy(h.p); } else if (h) { this.smash = .9; this.smashAt = h.p; } else { this.side = -this.side || 1; this.cdir = (this.cdir + 1) % 4; }
    }
  }
  arms() { // right weapon for the distance
    const m = this.me; if (this.wpnT > 0 || m.build || m.reload > 0 && !this.los) return; this.wpnT = .3; const d = Math.hypot(this.d, this.dy), near = this.blk && this.blk.t < 2.3 && this.blk.p.team !== m.team && this.mode === 'sfonda';
    let w = near || (this.smashAt && !this.smashAt.dead) ? 0 : d < 7.5 ? 2 : d < 16 ? 3 : 1; if (w && m.ammo[w] === 0 && this.los) w = [2, 3, 1].find(k => m.ammo[k] > 0) || w;
    if (w !== m.weapon) m.select(w); else if (w && (m.ammo[w] === 0 || (!this.los && this.lost > .7 && m.ammo[w] < WEAPONS[w].mag * .6))) startReload(m);
  }
  aim(dt) {
    const m = this.me, f = this.foe, L = this.L, e = m.eye(_be1), k = 2.6, sig = L.err * (1 + Math.hypot(f.vel.x, f.vel.z) / 8 + (f.ground ? 0 : .35) + Math.max(0, .5 - this.seen) * 1.6);
    this.ex += -this.ex * k * dt + sig * Math.sqrt(2 * k * dt) * gauss(); this.ey += -this.ey * k * dt + sig * .6 * Math.sqrt(2 * k * dt) * gauss();
    let t = this.head && this.d < 22 ? _be2.copy(f.fig.headPos) : f.chest(_be2), wall = false;
    if (this.smash > 0) { this.smash -= dt; if (this.smashAt && !this.smashAt.dead) { t = _be2.set(m.pos.x + m.cmd.x * 2, m.pos.y + 1.2, m.pos.z + m.cmd.z * 2); wall = true; } else this.smashAt = null; } else if (this.smashAt) this.smashAt = null;
    if (!wall && !this.los && this.blk && this.mode === 'sfonda' && this.blk.p.team !== m.team) wall = true;
    const x = t.x - e.x, y = t.y - e.y, z = t.z - e.z, h = Math.hypot(x, z), ty = Math.atan2(-x, -z) + (wall ? 0 : this.ex), tp = Math.atan2(y, h) + (wall ? 0 : this.ey), q = 1 - Math.exp(-L.turn * dt), dy = wrapA(ty - m.yaw), dp = tp - m.pitch;
    m.yaw = wrapA(m.yaw + clamp(dy * q, -11 * dt, 11 * dt)); m.pitch = clamp(m.pitch + dp * q, -1.45, 1.45);
    if (m.build || !f.alive) return;
    const ok = Math.abs(dy) < Math.max(.05, .5 / h) && Math.abs(dp) < Math.max(.05, .6 / h), w = WEAPONS[m.weapon];
    if (wall) { m.cmd.fire = ok || w.melee; return; }
    if (!this.los || this.seen < L.react) { this.burst = 0; return; }
    if (this.d > 15 && !w.shells) m.cmd.ads = true;
    if (w.melee) { m.cmd.fire = this.d < 2.6; return; }
    if (!ok || this.rest > 0) return;
    if (this.burst <= 0) this.burst = w.shells ? .05 : rnd(.35, .95); m.cmd.fire = true; this.burst -= dt; if (this.burst <= 0) this.rest = (w.shells ? rnd(.05, .3) : rnd(.18, .5)) * L.gap;
  }
  dummy(dt) { const m = this.me; this.sideT -= dt; if (this.sideT <= 0) { this.sideT = rnd(1, 2.4); this.side = pick([-1, 0, 1]); } m.yaw = wrapA(m.yaw + clamp(wrapA(Math.atan2(-this.dx, -this.dz) - m.yaw), -4 * dt, 4 * dt)); m.cmd.x = Math.cos(m.yaw) * this.side * .6; m.cmd.z = -Math.sin(m.yaw) * this.side * .6; }
}
