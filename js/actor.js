'use strict';
/* Movement and state of the two fighters: same rules for the player and the bot. */

const BODY_R = .34, GRAV = 25, JUMP = 8.4, RUN = 6.4, SPRINT = 8.9, STEP = .58, SLAB = .2, REACH = 2.1; // REACH: the highest ledge you can pull yourself onto, measured from the feet
const _sl = [0, 0];

class Actor {
  constructor(team, kind) {
    this.team = team; this.wear(kind);
    this.pos = V(); this.vel = V(); this.cmd = {}; this.near = [];
    this.stats = { shots: 0, hits: 0, dmg: 0, built: 0, heads: 0 };
    this.spawn(0, 0, 0);
  }
  wear(kind) { if (this.fig) this.fig.dispose(); this.kind = kind; this.name = CAST[kind].name; this.fig = new Fighter(kind, this.team); }
  spawn(x, z, yaw) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0);
    Object.assign(this, {
      yaw, pitch: 0, hp: 100, sh: 100, weapon: 1, build: null, edit: null, ammo: WEAPONS.map(w => w.mag), cool: WEAPONS.map(() => 0), reload: 0, reloadMax: 1, swap: 0, swing: 0, swingHit: false,
      pump: 0, kick: 0, flick: 0, bloom: 0, alive: true, ground: true, crouched: false, onSlope: null, slopeX: 0, slopeZ: 0, coyote: 0, jumpBuf: 0, sinceFire: 9, hurtT: 0, landed: 0, viewY: 0, viewH: 1.55, adsT: 0, stepD: 0,
      energy: 100, tired: 0, sprint: false, runT: 0, slide: false, slid: false, airT: 0, climb: null, put: null, keys: ''
    });
    this.still();
    this.fig.setVisible(true); this.fig.u.flash.value = 0; if (this.fig.scarf) this.fig.scarf.cold = true;
  }
  still() { Object.assign(this.cmd, { x: 0, z: 0, jump: false, sprint: false, crouch: false, fire: false, ads: false }); }
  get h() { return this.crouched ? 1.2 : 1.8; }
  eye(o) { return o.set(this.pos.x, this.pos.y + this.h - .22, this.pos.z); }
  chest(o) { return o.set(this.pos.x, this.pos.y + this.h * .62, this.pos.z); }
  hits(b) { const p = this.pos; return p.x + BODY_R > b.x0 && p.x - BODY_R < b.x1 && p.y + this.h > b.y0 && p.y < b.y1 && p.z + BODY_R > b.z0 && p.z - BODY_R < b.z1; }

  get stuck() { return this.near.some(b => this.hits(b)); }
  /* already inside a piece (one has just been built or edited there): out by the shortest way */
  free() {
    const p = this.pos; for (const b of this.near) if (b.y1 - p.y > STEP && this.hits(b)) {
      let ax = 'y', d = b.y1 - p.y; for (const [a, k] of [['y', b.y0 - this.h - .001 - p.y], ['x', b.x0 - BODY_R - .001 - p.x], ['x', b.x1 + BODY_R + .001 - p.x], ['z', b.z0 - BODY_R - .001 - p.z], ['z', b.z1 + BODY_R + .001 - p.z]]) if (Math.abs(k) < Math.abs(d)) { ax = a; d = k; } p[ax] += d;
    }
  }
  /* true if the body is stuck inside the thickness of a ramp or a roof */
  slab() { for (const p of Build.slopesAt(this.pos.x, this.pos.z)) { const s = Build.slopeY(p, this.pos.x, this.pos.z); if (s - this.pos.y > STEP && this.pos.y + this.h > s - SLAB) return s; } return 0; }

  /* sprinting uses up energy; crouching at speed turns into a slide */
  pace(dt) {
    const c = this.cmd, v = this.vel, s = Math.hypot(v.x, v.z), ahead = -c.x * Math.sin(this.yaw) - c.z * Math.cos(this.yaw);
    if (c.sprint && this.keys !== 's') this.reload = 0; this.keys = c.sprint ? 's' : ''; // starting to sprint interrupts the reload
    this.back = ahead < -.5; this.airT = this.ground ? 0 : this.airT + dt;
    if (!c.crouch || this.airT > .3) this.slid = false; /* landing at speed with the key still down starts a new slide */ else if (!this.slid && this.ground && s > RUN * .8) { this.slid = this.slide = true; const k = Math.max(1, RUN * 1.2 / s); v.x *= k; v.z *= k; Sfx.at('slide', this.pos); }
    if (this.slide && (!c.crouch || s < RUN * .5 || this.airT > .3)) this.slide = false;
    this.sprint = c.sprint && ahead > .5 && !this.slide && !this.crouched && !this.build && !this.edit && !c.fire && !c.ads && this.reload <= 0 && this.energy > (this.sprint ? 0 : 12);
    if (this.sprint) { this.energy = Math.max(0, this.energy - 20 * dt); this.tired = .8; } else if ((this.tired -= dt) <= 0) this.energy = Math.min(100, this.energy + 28 * dt);
    this.runT = damp(this.runT, this.sprint || this.slide ? 1 : 0, 7, dt);
  }
  /* in the air against a low enough edge: pull yourself up */
  grab(b, dx, dz) {
    const p = this.pos, top = b.y1 + .01, up = top - p.y; if (this.ground || up < STEP || up > REACH || this.vel.y > 7 || dx * this.cmd.x + dz * this.cmd.z < .4) return false;
    const X = p.x + dx * (BODY_R + .2), Z = p.z + dz * (BODY_R + .2), hit = (o, x, y0, z) => o !== b && x + BODY_R > o.x0 && x - BODY_R < o.x1 && y0 + 1.2 > o.y0 && y0 < o.y1 && z + BODY_R > o.z0 && z - BODY_R < o.z1;
    if (this.near.some(o => hit(o, X, top + .01, Z) || (o.y0 > p.y + 1 && hit(o, p.x, top + .01, p.z)))) return false; // no room, not even crouching
    for (const q of Build.slopesAt(X, Z)) { const s = Build.slopeY(q, X, Z); if (s > top + .3 && s - SLAB < top + 1.2) return false; }
    this.climb = { y: top, dx, dz, d: BODY_R + .2 }; this.vel.set(0, 0, 0); this.slide = false; Sfx.at('grab', p); return true;
  }
  pull(dt) {
    const k = this.climb, p = this.pos; this.crouched = true; // back on your feet as soon as there is room
    if (p.y < k.y) p.y = Math.min(k.y, p.y + 8 * dt); else { const s = Math.min(k.d, 5.5 * dt); p.x += k.dx * s; p.z += k.dz * s; k.d -= s; if (k.d <= 0) { this.climb = null; this.ground = true; this.vel.set(k.dx * RUN * .7, 0, k.dz * RUN * .7); } }
  }

  move(dt) {
    const c = this.cmd, p = this.pos, v = this.vel, x0 = p.x, y0 = p.y, z0 = p.z; if (this.climb) { this.pull(dt); return; }
    // crouch, and stand up only if there is room above
    if (c.crouch || this.slide) this.crouched = true;
    else if (this.crouched) { this.crouched = false; if (this.stuck || this.slab()) this.crouched = true; }
    const s = Math.hypot(v.x, v.z), sp = (this.sprint ? SPRINT : RUN * (this.crouched ? .5 : this.adsT > .5 ? .62 : this.back ? .88 : 1)) * (this.speedMul || 1);
    if (this.slide && this.ground) { // friction, slope and a little steering
      const q = clamp(s - (4.2 + (this.slopeX * v.x + this.slopeZ * v.z) / (s || 1) * 17) * dt, 0, 12.5), w = Math.atan2(v.z, v.x) + (c.x || c.z ? clamp(wrapA(Math.atan2(c.z, c.x) - Math.atan2(v.z, v.x)), -2 * dt, 2 * dt) : 0); v.x = Math.cos(w) * q; v.z = Math.sin(w) * q;
    } else {
      const k = !this.ground && s > sp && c.x * v.x + c.z * v.z > 0 ? s - 3 * dt : sp, wx = c.x * k - v.x, wz = c.z * k - v.z, l = Math.hypot(wx, wz), a = (this.ground ? 78 : 27) * dt; // the speed you jump with is kept in the air
      if (l <= a) { v.x += wx; v.z += wz; } else { v.x += wx / l * a; v.z += wz / l * a; }
    }
    this.coyote = this.ground ? .1 : this.coyote - dt; this.jumpBuf = c.jump ? .1 : this.jumpBuf - dt;
    if (this.jumpBuf > 0 && this.coyote > 0) { v.y = JUMP * (this.sprint ? 1.07 : 1); this.jumpBuf = this.coyote = 0; this.ground = this.slide = false; this.onSlope = null; Sfx.at('jump', p); }
    v.y -= GRAV * dt; if (v.y < -32) v.y = -32;

    const was = this.ground, fall = v.y;
    let ox = p.x, bad = this.slab(); p.x += v.x * dt; this.solve('x', v.x); if (this.climb) return; if (!bad && this.slab()) { p.x = ox; v.x *= .2; }
    let oz = p.z; bad = this.slab(); p.z += v.z * dt; this.solve('z', v.z); if (this.climb) return; if (!bad && this.slab()) { p.z = oz; v.z *= .2; }
    const L = EDGE - .5; if (p.x > L) { p.x = L; v.x = 0; } if (p.x < -L) { p.x = -L; v.x = 0; } if (p.z > L) { p.z = L; v.z = 0; } if (p.z < -L) { p.z = -L; v.z = 0; }
    p.y += v.y * dt; this.ground = false; this.solve('y', v.y);

    // sloped surfaces
    this.onSlope = null; this.slopeX = this.slopeZ = 0; let top = -1, tp = null;
    for (const q of Build.slopesAt(p.x, p.z)) {
      const s = Build.slopeY(q, p.x, p.z); if (!(s >= 0)) continue;
      if (s - p.y > STEP) { if (v.y > 0 && p.y + this.h > s - SLAB && p.y + this.h < s + .6) { p.y = s - SLAB - this.h; v.y = 0; } continue; }
      if (s > top) { top = s; tp = q; }
    }
    if (tp && (p.y <= top || (was && fall <= 0 && p.y - top < STEP && !this.ground))) { p.y = top; if (v.y < 0) v.y = 0; this.ground = true; this.onSlope = tp; Build.slopeDir(tp, p.x, p.z, _sl); this.slopeX = _sl[0]; this.slopeZ = _sl[1]; }
    if (this.onSlope) { const low = () => this.near.some(b => b.y0 > p.y + .9 && this.hits(b)); if (low()) { this.crouched = true; if (low()) { p.set(x0, y0, z0); v.x *= .2; v.z *= .2; } } } // the slope pushes the head against something: crouch, or stop there
    if (p.y <= 0) { p.y = 0; if (v.y < 0) v.y = 0; this.ground = true; }
    if (this.ground && !was && fall < -4) { this.landed = -fall; if (fall < -7) { FX.dust(p, Math.min(8, -fall * .5)); Sfx.at('land', p, Math.min(1, -fall / 16)); } }
    if (this.ground && !this.slide) { this.stepD += Math.hypot(v.x, v.z) * dt; if (this.stepD > (this.crouched ? 1.5 : 2.15)) { this.stepD = 0; Sfx.at('step', p, this.crouched ? .25 : 1); } }
  }
  solve(ax, v) {
    const p = this.pos;
    for (const b of this.near) {
      if (!this.hits(b)) continue;
      if (ax === 'y') { if (v <= 0 && b.y1 - p.y < this.h * .6) { p.y = b.y1; this.vel.y = 0; this.ground = true; } else { p.y = b.y0 - this.h - .001; this.vel.y = 0; } continue; }
      const up = b.y1 - p.y; // low steps are climbed automatically
      if (up > 0 && up <= STEP && this.vel.y < 5) { const oy = p.y; p.y = b.y1; if (this.near.some(o => o !== b && this.hits(o))) p.y = oy; else continue; }
      if (this.grab(b, ax === 'x' ? Math.sign(v) : 0, ax === 'z' ? Math.sign(v) : 0)) { if (ax === 'x') p.x = v > 0 ? b.x0 - BODY_R - .001 : b.x1 + BODY_R + .001; else p.z = v > 0 ? b.z0 - BODY_R - .001 : b.z1 + BODY_R + .001; return; }
      if (ax === 'x') { p.x = v > 0 ? b.x0 - BODY_R - .001 : v < 0 ? b.x1 + BODY_R + .001 : p.x < (b.x0 + b.x1) / 2 ? b.x0 - BODY_R - .001 : b.x1 + BODY_R + .001; this.vel.x = 0; }
      else { p.z = v > 0 ? b.z0 - BODY_R - .001 : v < 0 ? b.z1 + BODY_R + .001 : p.z < (b.z0 + b.z1) / 2 ? b.z0 - BODY_R - .001 : b.z1 + BODY_R + .001; this.vel.z = 0; }
    }
  }
  update(dt) {
    if (!this.alive) return;
    this.near = []; const { x, y, z } = this.pos;
    for (const q of Build.list) for (const b of q.boxes) if (b.x0 < x + 1.5 && b.x1 > x - 1.5 && b.z0 < z + 1.5 && b.z1 > z - 1.5 && b.y0 < y + 3.5 && b.y1 > y - 2.5) this.near.push(b);
    if (!this.climb) this.free(); this.pace(dt); const n = Math.max(1, Math.ceil(dt * 120)); for (let k = 0; k < n; k++) this.move(dt / n);
    this.adsT = damp(this.adsT, this.cmd.ads && !this.build && !this.edit && this.weapon > 0 && this.reload <= 0 ? 1 : 0, 15, dt);
    this.hurtT = Math.max(0, this.hurtT - dt); this.fig.u.flash.value = clamp(this.hurtT * 6 - .5, 0, .8);
    this.flick = Math.max(0, this.flick - dt * 5); this.kick = damp(this.kick, 0, 13, dt); this.pump = Math.max(0, this.pump - dt * 2.2);
    updateWeapon(this, dt);
    const dy = this.pos.y - this.viewY; this.viewY = Math.abs(dy) > 1.6 ? this.pos.y - Math.sign(dy) * 1.6 : damp(this.viewY, this.pos.y, this.ground ? 20 : 45, dt); this.viewH = damp(this.viewH, this.crouched ? 1.08 : 1.55, 14, dt);
  }
  draw(dt) {
    if (!this.alive) return;
    const b = this.build || this.edit, P = this.P || (this.P = { pos: V() });
    P.pos.copy(this.pos); P.pos.y = this.viewY;
    Object.assign(P, { yaw: this.yaw, pitch: this.pitch, vel: this.vel, ground: this.ground, slopeX: this.slopeX, slopeZ: this.slopeZ, crouch: this.crouched, hold: b ? 4 : this.weapon, ready: !this.sprint && (this.sinceFire < 1.6 || this.adsT > .2 || this.reload > 0), slide: this.slide, ads: this.adsT > .5, kick: this.kick, swing: this.swing, pump: this.pump, reload: this.reload > 0 ? 1 - this.reload / this.reloadMax : 0, flick: this.flick });
    if (this.landed) { P.landed = this.landed; this.landed = 0; }
    this.fig.pose(P, dt);
  }
  select(w) { if (this.build || this.edit) { this.build = this.edit = null; if (this.weapon !== w) this.swap = .22; else this.swap = .1; } else if (w !== this.weapon) this.swap = w === 2 ? .3 : .22; if (w !== this.weapon) { this.reload = 0; this.swing = 0; } this.weapon = w; this.bloom = 0; }
}
