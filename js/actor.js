'use strict';
/* Movement and state of the two fighters: same rules for the player and the bot. */

const BODY_R = .34, GRAV = 25, JUMP = 8.4, RUN = 7.1, STEP = .58, SLAB = .2, MATS = 80;
const _sl = [0, 0];

class Actor {
  constructor(team, kind, name) {
    this.team = team; this.name = name; this.fig = new Fighter(kind); this.free = false;
    this.pos = V(); this.vel = V(); this.cmd = { x: 0, z: 0, jump: false, crouch: false, fire: false, ads: false };
    this.stats = { shots: 0, hits: 0, dmg: 0, built: 0, heads: 0 };
    this.spawn(0, 0, 0);
  }
  spawn(x, z, yaw) {
    this.pos.set(x, 0, z); this.vel.set(0, 0, 0);
    Object.assign(this, {
      yaw, pitch: 0, hp: 100, sh: 100, mats: MATS, weapon: 1, build: null, edit: null, ammo: WEAPONS.map(w => w.mag), fireCd: 0, reload: 0, reloadMax: 1, swap: 0, swing: 0, swingHit: false,
      pump: 0, kick: 0, flick: 0, bloom: 0, alive: true, ground: true, crouched: false, onSlope: null, slopeX: 0, slopeZ: 0, coyote: 0, jumpBuf: 0, sinceFire: 9, hurtT: 0, landed: 0, viewY: 0, viewH: 1.55, adsT: 0, stepD: 0
    });
    Object.assign(this.cmd, { x: 0, z: 0, jump: false, crouch: false, fire: false, ads: false });
    this.fig.setVisible(true); this.fig.u.flash.value = 0; if (this.fig.scarf) this.fig.scarf.cold = true;
  }
  get h() { return this.crouched ? 1.2 : 1.8; }
  eye(o) { return o.set(this.pos.x, this.pos.y + this.h - .22, this.pos.z); }
  chest(o) { return o.set(this.pos.x, this.pos.y + this.h * .62, this.pos.z); }
  hits(b) { const p = this.pos; return p.x + BODY_R > b.x0 && p.x - BODY_R < b.x1 && p.y + this.h > b.y0 && p.y < b.y1 && p.z + BODY_R > b.z0 && p.z - BODY_R < b.z1; }

  /* true if the body is stuck inside the thickness of a ramp or a roof */
  slab() { for (const p of Build.slopesAt(this.pos.x, this.pos.z)) { const s = Build.slopeY(p, this.pos.x, this.pos.z); if (s - this.pos.y > STEP && this.pos.y + this.h > s - SLAB) return s; } return 0; }

  move(dt) {
    const c = this.cmd, p = this.pos, v = this.vel;
    // crouch, and stand up only if there is room above
    if (c.crouch) this.crouched = true;
    else if (this.crouched) { this.crouched = false; if (this.near.some(b => this.hits(b)) || this.slab()) this.crouched = true; }
    const sp = RUN * (this.crouched ? .5 : this.adsT > .5 ? .62 : 1) * (this.speedMul || 1), wx = c.x * sp - v.x, wz = c.z * sp - v.z, l = Math.hypot(wx, wz), a = (this.ground ? 78 : 27) * dt;
    if (l <= a) { v.x += wx; v.z += wz; } else { v.x += wx / l * a; v.z += wz / l * a; }
    this.coyote = this.ground ? .1 : this.coyote - dt; this.jumpBuf = c.jump ? .1 : this.jumpBuf - dt;
    if (this.jumpBuf > 0 && this.coyote > 0) { v.y = JUMP; this.jumpBuf = this.coyote = 0; this.ground = false; this.onSlope = null; Sfx.at('jump', p); }
    v.y -= GRAV * dt; if (v.y < -32) v.y = -32;

    const was = this.ground, fall = v.y;
    let ox = p.x, bad = this.slab(); p.x += v.x * dt; this.solve('x', v.x); if (!bad && this.slab()) { p.x = ox; v.x *= .2; }
    let oz = p.z; bad = this.slab(); p.z += v.z * dt; this.solve('z', v.z); if (!bad && this.slab()) { p.z = oz; v.z *= .2; }
    const L = EDGE - .5; if (p.x > L) { p.x = L; v.x = 0; } if (p.x < -L) { p.x = -L; v.x = 0; } if (p.z > L) { p.z = L; v.z = 0; } if (p.z < -L) { p.z = -L; v.z = 0; }
    p.y += v.y * dt; this.ground = false; this.solve('y', v.y);

    // sloped surfaces
    this.onSlope = null; this.slopeX = this.slopeZ = 0; let top = -1, tp = null;
    for (const q of Build.slopesAt(p.x, p.z)) {
      const s = Build.slopeY(q, p.x, p.z); if (!(s >= 0)) continue;
      if (s - p.y > STEP) { if (v.y > 0 && p.y + this.h > s - SLAB && p.y + this.h < s + .6) { p.y = s - SLAB - this.h; v.y = 0; } continue; }
      if (s > top) { top = s; tp = q; }
    }
    if (tp && (p.y <= top || (was && fall <= 0 && p.y - top < .34 && !this.ground))) { p.y = top; if (v.y < 0) v.y = 0; this.ground = true; this.onSlope = tp; Build.slopeDir(tp, p.x, p.z, _sl); this.slopeX = _sl[0]; this.slopeZ = _sl[1]; }
    if (p.y <= 0) { p.y = 0; if (v.y < 0) v.y = 0; this.ground = true; }
    if (this.ground && !was && fall < -4) { this.landed = -fall; if (fall < -7) { FX.dust(p, Math.min(8, -fall * .5)); Sfx.at('land', p, Math.min(1, -fall / 16)); } }
    if (this.ground) { this.stepD += Math.hypot(v.x, v.z) * dt; if (this.stepD > (this.crouched ? 1.5 : 2.15)) { this.stepD = 0; Sfx.at('step', p, this.crouched ? .25 : 1); } }
  }
  solve(ax, v) {
    const p = this.pos;
    for (const b of this.near) {
      if (!this.hits(b)) continue;
      if (ax === 'y') { if (v <= 0) { p.y = b.y1; this.vel.y = 0; this.ground = true; } else { p.y = b.y0 - this.h - .001; this.vel.y = 0; } continue; }
      const up = b.y1 - p.y; // low steps are climbed automatically
      if (up > 0 && up <= STEP && this.vel.y < 5) { const oy = p.y; p.y = b.y1; if (this.near.some(o => o !== b && this.hits(o))) p.y = oy; else continue; }
      if (ax === 'x') { p.x = v > 0 ? b.x0 - BODY_R - .001 : v < 0 ? b.x1 + BODY_R + .001 : p.x < (b.x0 + b.x1) / 2 ? b.x0 - BODY_R - .001 : b.x1 + BODY_R + .001; this.vel.x = 0; }
      else { p.z = v > 0 ? b.z0 - BODY_R - .001 : v < 0 ? b.z1 + BODY_R + .001 : p.z < (b.z0 + b.z1) / 2 ? b.z0 - BODY_R - .001 : b.z1 + BODY_R + .001; this.vel.z = 0; }
    }
  }
  update(dt) {
    if (!this.alive) return;
    this.near = []; const { x, y, z } = this.pos;
    for (const q of Build.list) for (const b of q.boxes) if (b.x0 < x + 1.5 && b.x1 > x - 1.5 && b.z0 < z + 1.5 && b.z1 > z - 1.5 && b.y0 < y + 3.5 && b.y1 > y - 2.5) this.near.push(b);
    const n = Math.max(1, Math.ceil(dt * 120)); for (let k = 0; k < n; k++) this.move(dt / n);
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
    Object.assign(P, { yaw: this.yaw, pitch: this.pitch, vel: this.vel, ground: this.ground, slopeX: this.slopeX, slopeZ: this.slopeZ, crouch: this.crouched, hold: b ? 4 : this.weapon, ready: this.sinceFire < 1.6 || this.adsT > .2 || this.reload > 0, ads: this.adsT > .5, kick: this.kick, swing: this.swing, pump: this.pump, reload: this.reload > 0 ? 1 - this.reload / this.reloadMax : 0, flick: this.flick });
    if (this.landed) { P.landed = this.landed; this.landed = 0; }
    this.fig.pose(P, dt);
  }
  select(w) { if (this.build || this.edit) { this.build = this.edit = null; if (this.weapon !== w) this.swap = .22; else this.swap = .1; } else if (w !== this.weapon) this.swap = w === 2 ? .3 : .22; if (w !== this.weapon) { this.reload = 0; this.swing = 0; } this.weapon = w; this.bloom = 0; }
}
