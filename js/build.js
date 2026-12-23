'use strict';
/* Building: walls, floors, ramps and roofs on a grid. Each piece is made of tiles that can be removed. */

const OFF = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // directions: 0 +x, 1 +z, 2 -x, 3 -z
const TILE_W = CELL / 3, TILE_H = LVL / 3, HC = CELL / 2, RISE = LVL / CELL, CONE_H = 2;
const KIND = { wall: { hp: 150, tiles: 9 }, floor: { hp: 140, tiles: 4 }, ramp: { hp: 140, tiles: 3 }, cone: { hp: 140, tiles: 4 } };
const BUILD_NAMES = { wall: 'Wall', ramp: 'Ramp', floor: 'Floor', cone: 'Roof' };
const FULL = k => (1 << KIND[k].tiles) - 1;

/* ---------- piece textures: one per team and damage level ---------- */
function drawPieces(g, team, lvl) {
  const blue = team === 'p', R = seeded(blue ? 11 : 23), pk = a => a[R() * a.length | 0];
  const brick = blue ? ['#2f6fe0', '#3b7bea', '#2861c9', '#4a88f0'] : ['#e0663a', '#d4582e', '#ea7a4c', '#c94e27'];
  const wood = blue ? ['#e9c188', '#e0b274', '#f0cd99', '#d8a764'] : ['#e5ad74', '#da9d62', '#edbb86', '#d09055'];
  const acc = blue ? '#2f6fe0' : '#e0592c', dk = blue ? '#1d438f' : '#86311a', cream = '#fbeed2';
  const Q = (x, y, f) => { g.save(); g.beginPath(); g.rect(x, y, 512, 512); g.clip(); g.translate(x, y); f(); g.restore(); };
  const cracks = (n, holes) => {
    const q = seeded(77 + lvl * 13);
    for (let k = 0; k < holes; k++) { const x = q() * 440 + 20, y = q() * 440 + 20, s = 24 + q() * 34; g.fillStyle = '#33263f'; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = s * (.6 + q() * .5); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r * .8); } g.fill(); }
    g.strokeStyle = '#33263f'; g.lineJoin = 'round';
    for (let k = 0; k < n; k++) { let x = q() * 512, y = q() * 512, a = q() * TAU; g.lineWidth = 3 + q() * 4; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 6; i++) { a += (q() - .5) * 1.7; x += Math.cos(a) * 42; y += Math.sin(a) * 42; g.lineTo(x, y); } g.stroke(); }
  };
  const cr = () => { if (lvl === 1) cracks(6, 1); if (lvl === 2) cracks(14, 8); };
  Q(0, 0, () => { // brick wall
    g.fillStyle = cream; g.fillRect(0, 0, 512, 512);
    const rows = 12, h = 512 / rows, w = 512 / 6;
    for (let r = 0; r < rows; r++) for (let c = -1; c < 7; c++) { const x = c * w + (r % 2 ? w / 2 : 0), y = r * h; g.fillStyle = pk(brick); g.fillRect(x + 2.5, y + 3, w - 5, h - 6); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x + 2.5, y + 3, w - 5, 5); g.fillStyle = 'rgba(20,10,50,.2)'; g.fillRect(x + 2.5, y + h - 9, w - 5, 6); }
    g.fillStyle = 'rgba(25,15,55,.3)'; for (const q of [170.7, 341.3]) { g.fillRect(q - 2, 0, 4, 512); g.fillRect(0, q - 2, 512, 4); }
    g.save(); g.translate(256, 256); g.scale(.8, 1); g.fillStyle = cream; g.beginPath(); g.moveTo(0, -78); g.lineTo(78, 0); g.lineTo(0, 78); g.lineTo(-78, 0); g.fill(); g.strokeStyle = dk; g.lineWidth = 6; g.stroke(); g.fillStyle = dk;
    if (blue) { g.fillRect(-18, -22, 36, 54); for (const x of [-24, -6, 12]) g.fillRect(x, -36, 12, 18); }
    else { for (let k = 0; k < 8; k++) { g.save(); g.rotate(k * TAU / 8); g.fillRect(-8, -40, 16, 20); g.restore(); } g.beginPath(); g.arc(0, 0, 28, 0, TAU); g.fill(); g.fillStyle = cream; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill(); }
    g.restore(); cr();
  });
  const planks = (n, len) => { const w = 512 / n; for (let c = 0; c < n; c++) { let y = -R() * len; while (y < 512) { g.fillStyle = pk(wood); g.fillRect(c * w + 1.5, y + 1.5, w - 3, len - 3); g.fillStyle = 'rgba(120,70,30,.22)'; for (let k = 0; k < 3; k++) g.fillRect(c * w + 8 + R() * (w - 16), y + 10 + R() * 30, 2.5, len * .4 + R() * len * .3); g.fillStyle = '#6b4a35'; for (const q of [.28, .72]) { g.beginPath(); g.arc(c * w + w * q, y + 12, 3.2, 0, TAU); g.arc(c * w + w * q, y + len - 12, 3.2, 0, TAU); g.fill(); } y += len; } } };
  Q(512, 0, () => { g.fillStyle = '#7d5438'; g.fillRect(0, 0, 512, 512); planks(8, 260); g.fillStyle = acc; g.fillRect(243, 0, 26, 512); g.fillRect(0, 243, 512, 26); g.fillStyle = cream; g.fillRect(253, 0, 6, 512); g.fillRect(0, 253, 512, 6); cr(); });
  Q(0, 512, () => { g.fillStyle = '#7d5438'; g.fillRect(0, 0, 512, 512); planks(9, 330); for (const y of [90, 260, 430]) for (const x of [85, 256, 427]) { g.strokeStyle = acc; g.lineWidth = 24; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(x - 44, y + 34); g.lineTo(x, y - 8); g.lineTo(x + 44, y + 34); g.stroke(); } cr(); });
  Q(512, 512, () => { // roof tiles
    g.fillStyle = dk; g.fillRect(0, 0, 512, 512); const n = 12, w = 512 / n, h = 62;
    for (let r = 7; r >= 0; r--) for (let c = 0; c < n; c++) { const y = r * h - 34, x = c * w; g.fillStyle = pk(brick); g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + w - 2, y); g.lineTo(x + w - 2, y + h - 4); g.arc(x + w / 2, y + h - 4, w / 2 - 2, 0, Math.PI); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + w * .3, y, 6, h + 8); g.strokeStyle = dk; g.lineWidth = 3; g.stroke(); }
    cr();
    [cream, acc, wood[1], '#7d5438'].forEach((c, k) => { g.fillStyle = c; g.fillRect(k * 128, 440, 128, 72); });
  });
}
const PMAT = {};
for (const team of ['p', 'b']) PMAT[team] = [0, 1, 2].map(l => new THREE.MeshToonMaterial({ gradientMap: toonRamp, map: canvasTex(1024, 1024, g => drawPieces(g, team, l)), side: THREE.DoubleSide, shadowSide: THREE.FrontSide }));

/* ---------- geometry: generated once per shape and reused ---------- */
const uvq = (qx, qy) => (a, b) => [(qx * 512 + 3 + a * 506) / 1024, 1 - (qy * 512 + 3 + (1 - b) * 506) / 1024];
const uvWall = uvq(0, 0), uvFloor = uvq(1, 0), uvRamp = uvq(0, 1), uvRoof = (a, b) => [(515 + a * 506) / 1024, 1 - (515 + (1 - b) * 428) / 1024];
const patch = k => [(512 + 64 + k * 128) / 1024, 1 - 988 / 1024], P_TRIM = patch(0), P_TEAM = patch(1), P_WOOD = patch(2), P_DARK = patch(3);
const GEO = new Map();
function pieceGeo(kind, mask) {
  const id = kind + mask; if (GEO.has(id)) return GEO.get(id);
  const p = [], n = [], u = [], A = V(), B = V();
  const tri = (a, b, c, hint, ua, ub, uc) => { A.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); B.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]); A.cross(B).normalize(); if (A.x * hint[0] + A.y * hint[1] + A.z * hint[2] < 0) { [b, c, ub, uc] = [c, b, uc, ub]; A.negate(); } p.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) n.push(A.x, A.y, A.z); u.push(...ua, ...ub, ...uc); };
  const quad = (a, b, c, d, h, U) => { const f = Array.isArray(U) ? () => U : U; tri(a, b, c, h, f(a), f(b), f(c)); tri(a, c, d, h, f(a), f(c), f(d)); };
  const box = (x0, y0, z0, x1, y1, z1, U) => { // U: a function (point, face) or a fixed colour
    const f = Array.isArray(U) ? () => U : U, F = (a, b, c, d, h) => quad(a, b, c, d, h, q => f(q, h));
    F([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]); F([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]);
    F([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]); F([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    F([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); F([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]);
  };
  if (kind === 'wall') {
    const has = (c, r) => c >= 0 && c < 3 && r >= 0 && r < 3 && !(mask >> (r * 3 + c) & 1), t = .14, d = .165;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (has(c, r)) {
      const x0 = -HC + c * TILE_W, x1 = x0 + TILE_W, y0 = r * TILE_H, y1 = y0 + TILE_H;
      box(x0, y0, -.11, x1, y1, .11, (q, h) => h[2] ? uvWall(h[2] > 0 ? (q[0] + HC) / CELL : 1 - (q[0] + HC) / CELL, q[1] / LVL) : P_TRIM);
      if (!has(c - 1, r)) box(x0, y0, -d, x0 + t, y1, d, P_TRIM); if (!has(c + 1, r)) box(x1 - t, y0, -d, x1, y1, d, P_TRIM);
      if (!has(c, r - 1)) box(x0, y0, -d, x1, y0 + t, d, P_TRIM); if (!has(c, r + 1)) box(x0, y1 - t, -d, x1, y1, d, P_TRIM);
    }
  } else if (kind === 'floor') {
    const has = (c, r) => c >= 0 && c < 2 && r >= 0 && r < 2 && !(mask >> (r * 2 + c) & 1), t = .15;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) if (has(c, r)) {
      const x0 = -HC + c * HC, x1 = x0 + HC, z0 = -HC + r * HC, z1 = z0 + HC;
      const I = .012, l = has(c - 1, r) ? 0 : I, rr = has(c + 1, r) ? 0 : I, b = has(c, r - 1) ? 0 : I, f = has(c, r + 1) ? 0 : I; // tiny inset: no overlapping faces at the edges
      box(x0 + l, -.16, z0 + b, x1 - rr, .05, z1 - f, (q, h) => h[1] ? uvFloor((q[0] + HC) / CELL, 1 - (q[2] + HC) / CELL) : P_TRIM);
      const E = (a, b, c_, d) => box(a, -.2, b, c_, .065, d, P_TEAM);
      if (!has(c - 1, r)) E(x0, z0, x0 + t, z1); if (!has(c + 1, r)) E(x1 - t, z0, x1, z1); if (!has(c, r - 1)) E(x0, z0, x1, z0 + t); if (!has(c, r + 1)) E(x0, z1 - t, x1, z1);
    }
  } else if (kind === 'ramp') {
    const P = (x, s, o) => [x, LVL * s + o, HC - CELL * s], has = c => c >= 0 && c < 3 && !(mask >> c & 1), up = [0, 1, .8], dn = [0, -1, -.8];
    const beam = (x0, x1, s0, s1, lo, hi, Ut, Us) => { quad(P(x0, s0, hi), P(x1, s0, hi), P(x1, s1, hi), P(x0, s1, hi), up, Ut); quad(P(x0, s0, lo), P(x1, s0, lo), P(x1, s1, lo), P(x0, s1, lo), dn, Us); quad(P(x0, s0, lo), P(x0, s0, hi), P(x0, s1, hi), P(x0, s1, lo), [-1, 0, 0], Us); quad(P(x1, s0, lo), P(x1, s0, hi), P(x1, s1, hi), P(x1, s1, lo), [1, 0, 0], Us); quad(P(x0, s0, lo), P(x1, s0, lo), P(x1, s0, hi), P(x0, s0, hi), [0, 0, 1], Us); quad(P(x0, s1, lo), P(x1, s1, lo), P(x1, s1, hi), P(x0, s1, hi), [0, 0, -1], Us); };
    for (let c = 0; c < 3; c++) if (has(c)) {
      const x0 = -HC + c * TILE_W, x1 = x0 + TILE_W, u0 = x0 + (has(c - 1) ? 0 : .012), u1 = x1 - (has(c + 1) ? 0 : .012);
      beam(u0, u1, .003, .997, -.22, 0, q => uvRamp((q[0] + HC) / CELL, q[1] / LVL), P_WOOD);
      for (let k = 0; k < 9; k++) { const s = (k + .5) / 9; beam(u0, u1, s - .008, s + .008, -.02, .045, P_WOOD, P_DARK); }
      if (!has(c - 1)) beam(x0, x0 + .16, 0, 1, -.3, .09, P_TEAM, P_TEAM); if (!has(c + 1)) beam(x1 - .16, x1, 0, 1, -.3, .09, P_TEAM, P_TEAM);
    }
  } else {
    const has = (c, r) => !(mask >> (r * 2 + c) & 1), dn = q => [q[0], q[1] - .17, q[2]];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) if (has(c, r)) {
      const sx = c ? 1 : -1, sz = r ? 1 : -1, K = [HC * sx, 0, HC * sz], O = [0, CONE_H, 0], MX = [HC * sx, 0, 0], MZ = [0, 0, HC * sz];
      const ux = q => uvRoof((q[2] + HC) / CELL, 1 - Math.abs(q[0]) / HC), uz = q => uvRoof((q[0] + HC) / CELL, 1 - Math.abs(q[2]) / HC);
      tri(K, MX, O, [sx, 1, 0], ux(K), ux(MX), ux(O)); tri(K, MZ, O, [0, 1, sz], uz(K), uz(MZ), uz(O));
      for (const [a, b] of [[K, MX], [K, MZ]]) tri(dn(a), dn(b), dn(O), [0, -1, 0], P_WOOD, P_WOOD, P_WOOD);
      quad(K, MX, dn(MX), dn(K), [sx, 0, 0], P_TRIM); quad(K, MZ, dn(MZ), dn(K), [0, 0, sz], P_TRIM);
      if (!has(c, 1 - r)) quad(MX, O, dn(O), dn(MX), [0, 0, -sz], P_TRIM); if (!has(1 - c, r)) quad(MZ, O, dn(O), dn(MZ), [-sx, 0, 0], P_TRIM);
    }
    if (!mask) box(-.13, CONE_H - .12, -.13, .13, CONE_H + .22, .13, P_TRIM);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  GEO.set(id, g); return g;
}

/* ---------- positions on the grid ---------- */
const slotKey = s => (s.k === 'wall' ? 'w' + s.ax : s.k === 'floor' ? 'f' : 'm') + s.i + ',' + s.j + ',' + s.L;
const nid = (i, j, L) => (i + 32) + (j + 32) * 64 + L * 4096;
function slotNodes(s) {
  const { i, j, L } = s;
  if (s.k === 'wall') return s.ax === 'z' ? [nid(i, j, L), nid(i + 1, j, L), nid(i, j, L + 1), nid(i + 1, j, L + 1)] : [nid(i, j, L), nid(i, j + 1, L), nid(i, j, L + 1), nid(i, j + 1, L + 1)];
  if (s.k !== 'ramp') return [nid(i, j, L), nid(i + 1, j, L), nid(i, j + 1, L), nid(i + 1, j + 1, L)];
  const e = d => d === 0 ? [[i + 1, j], [i + 1, j + 1]] : d === 2 ? [[i, j], [i, j + 1]] : d === 1 ? [[i, j + 1], [i + 1, j + 1]] : [[i, j], [i + 1, j]];
  return [...e((s.dir + 2) % 4).map(q => nid(q[0], q[1], L)), ...e(s.dir).map(q => nid(q[0], q[1], L + 1))];
}
function slotPose(s) { // centre of the base and rotation
  const x = s.k === 'wall' && s.ax === 'x' ? s.i * CELL : (s.i + .5) * CELL, z = s.k === 'wall' && s.ax === 'z' ? s.j * CELL : (s.j + .5) * CELL;
  return { x, y: s.L * LVL, z, ry: s.k === 'wall' ? (s.ax === 'x' ? Math.PI / 2 : 0) : s.k === 'ramp' ? [-Math.PI / 2, Math.PI, Math.PI / 2, 0][s.dir] : 0 };
}

const Build = {
  map: new Map(), list: [], nodes: new Map(), slopes: new Map(), actors: [], onPlace: null, onBreak: null, onEdit: null,
  get(s) { return this.map.get(slotKey(s)); },
  inside(s) {
    if (s.L < 0 || s.L >= MAXL) return false;
    const mi = s.k === 'wall' && s.ax === 'x' ? HALF : HALF - 1, mj = s.k === 'wall' && s.ax === 'z' ? HALF : HALF - 1;
    return s.i >= -HALF && s.i <= mi && s.j >= -HALF && s.j <= mj;
  },
  supported(s) {
    if (s.L === 0) return true;
    const cnt = new Map();
    for (const n of slotNodes(s)) { const set = this.nodes.get(n); if (set) for (const p of set) if (!p.doom) { const c = (cnt.get(p) || 0) + 1; if (c >= 2) return true; cnt.set(p, c); } }
    return false;
  },
  can(a, s) { return !!s && this.inside(s) && !this.map.has(slotKey(s)) && (a.mats > 0 || a.free) && this.supported(s); },
  place(a, s) {
    if (!this.can(a, s)) return null;
    const P = slotPose(s), H = KIND[s.k].hp, p = { ...s, key: slotKey(s), team: a.team, mask: 0, max: H, hp: H * .55, grow: H * .45, age: 0, lvl: 0, doom: 0, x: P.x, y: P.y, z: P.z, cs: Math.cos(P.ry), sn: Math.sin(P.ry), nodes: slotNodes(s), boxes: [] };
    p.mesh = new THREE.Mesh(pieceGeo(p.k, 0), PMAT[p.team][0]); p.mesh.position.set(P.x, P.y, P.z); p.mesh.rotation.y = P.ry; p.mesh.castShadow = p.mesh.receiveShadow = true; scene.add(p.mesh);
    this.map.set(p.key, p); this.list.push(p);
    for (const n of p.nodes) { let set = this.nodes.get(n); if (!set) this.nodes.set(n, set = new Set()); set.add(p); }
    if (p.k === 'ramp' || p.k === 'cone') { const c = p.i + ',' + p.j; let l = this.slopes.get(c); if (!l) this.slopes.set(c, l = []); l.push(p); }
    this.shape(p); if (!a.free) a.mats--;
    this.eject(p); if (this.onPlace) this.onPlace(p, a);
    return p;
  },
  shape(p) { // collision boxes, following the tiles that are left
    const B = p.boxes = [], { x, y, z } = p;
    if (p.k === 'wall') {
      const add = (c0, c1, r0, r1) => { const a = -HC + c0 * TILE_W, b = -HC + c1 * TILE_W, y0 = y + r0 * TILE_H, y1 = y + r1 * TILE_H; if (p.ax === 'z') B.push({ x0: x + a, x1: x + b, y0, y1, z0: z - .15, z1: z + .15 }); else B.push({ x0: x - .15, x1: x + .15, y0, y1, z0: z - b, z1: z - a }); };
      if (!p.mask) return add(0, 3, 0, 3);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3;) { if (p.mask >> (r * 3 + c) & 1) { c++; continue; } let e = c; while (e < 3 && !(p.mask >> (r * 3 + e) & 1)) e++; add(c, e, r, r + 1); c = e; }
    } else if (p.k === 'floor') {
      const add = (x0, z0, x1, z1) => B.push({ x0: x + x0, x1: x + x1, y0: y - .16, y1: y + .05, z0: z + z0, z1: z + z1 });
      if (!p.mask) return add(-HC, -HC, HC, HC);
      for (let t = 0; t < 4; t++) if (!(p.mask >> t & 1)) { const c = t % 2, r = t >> 1; add(-HC + c * HC, -HC + r * HC, c * HC, r * HC); }
    }
  },
  eject(p) { // a freshly placed piece pushes out whoever is inside it
    for (const a of this.actors) {
      if (!a.alive) continue;
      for (const b of p.boxes) if (a.hits(b)) {
        if (p.k === 'floor') { if (a.pos.y > b.y0 - 1) { a.pos.y = b.y1; a.vel.y = Math.max(0, a.vel.y); } else { a.pos.y = Math.max(0, b.y0 - a.h - .01); a.vel.y = Math.min(0, a.vel.y); } }
        else if (p.ax === 'x') a.pos.x = a.pos.x < p.x ? b.x0 - BODY_R - .01 : b.x1 + BODY_R + .01; else a.pos.z = a.pos.z < p.z ? b.z0 - BODY_R - .01 : b.z1 + BODY_R + .01;
      }
      if (p.k === 'ramp' || p.k === 'cone') { const s = this.slopeY(p, a.pos.x, a.pos.z); if (s > a.pos.y && s - a.pos.y < a.h + .25) { a.pos.y = s; a.vel.y = Math.max(0, a.vel.y); } }
    }
  },
  slopeY(p, x, z) { // height of the sloped surface at that point, or NaN
    const dx = x - p.x, dz = z - p.z, lx = dx * p.cs - dz * p.sn, lz = dx * p.sn + dz * p.cs;
    if (lx < -HC || lx > HC || lz < -HC || lz > HC) return NaN;
    if (p.k === 'ramp') { if (p.mask >> Math.min(2, Math.floor((lx + HC) / TILE_W)) & 1) return NaN; return p.y + RISE * (HC - lz); }
    if (p.mask >> ((lz > 0 ? 2 : 0) + (lx > 0 ? 1 : 0)) & 1) return NaN;
    return p.y + CONE_H * (1 - Math.max(Math.abs(lx), Math.abs(lz)) / HC);
  },
  slopeDir(p, x, z, out) { if (p.k === 'ramp') { out[0] = OFF[p.dir][0] * RISE; out[1] = OFF[p.dir][1] * RISE; } else { const dx = x - p.x, dz = z - p.z, g = CONE_H / HC; if (Math.abs(dx) > Math.abs(dz)) { out[0] = -Math.sign(dx) * g; out[1] = 0; } else { out[0] = 0; out[1] = -Math.sign(dz) * g; } } },
  slopesAt(x, z) { return this.slopes.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || NONE; },

  // where a ray hits the piece, and which tile (even one already removed)
  hit(p, ox, oy, oz, dx, dy, dz, max) {
    ox -= p.x; oy -= p.y; oz -= p.z;
    const lx = ox * p.cs - oz * p.sn, lz = ox * p.sn + oz * p.cs, ex = dx * p.cs - dz * p.sn, ez = dx * p.sn + dz * p.cs, E = 1e-6;
    let t = -1, tile = -1;
    if (p.k === 'wall') {
      if (Math.abs(ez) > E) { t = -(lz - Math.sign(lz) * (p.mask ? 0 : .12)) / ez; if (t < 0) t = -lz / ez; const x = lx + ex * t, y = oy + dy * t; if (t > 0 && t < max && x >= -HC && x <= HC && y >= 0 && y <= LVL) tile = Math.min(2, Math.floor(y / TILE_H)) * 3 + Math.min(2, Math.floor((x + HC) / TILE_W)); }
    } else if (p.k === 'floor') {
      if (Math.abs(dy) > E) { t = -(oy + .05) / dy; const x = lx + ex * t, z = lz + ez * t; if (t > 0 && t < max && x >= -HC && x <= HC && z >= -HC && z <= HC) tile = (z > 0 ? 2 : 0) + (x > 0 ? 1 : 0); }
    } else if (p.k === 'ramp') {
      const den = dy + RISE * ez; if (Math.abs(den) > E) { t = -(oy + RISE * lz - LVL / 2) / den; const x = lx + ex * t, z = lz + ez * t; if (t > 0 && t < max && x >= -HC && x <= HC && z >= -HC && z <= HC) tile = Math.min(2, Math.floor((x + HC) / TILE_W)); }
    } else {
      const g = CONE_H / HC; let best = max;
      for (let q = 0; q < 4; q++) { const sx = q === 0 ? 1 : q === 1 ? -1 : 0, sz = q === 2 ? 1 : q === 3 ? -1 : 0, den = dy + g * (sx * ex + sz * ez); if (Math.abs(den) < E) continue; const s = (CONE_H - oy - g * (sx * lx + sz * lz)) / den; if (s <= 0 || s >= best) continue; const x = lx + ex * s, z = lz + ez * s, m = sx * x + sz * z; if (m >= -.001 && m <= HC && m >= Math.abs(x) - .001 && m >= Math.abs(z) - .001) { best = s; t = s; tile = (z > 0 ? 2 : 0) + (x > 0 ? 1 : 0); } }
    }
    HIT.t = t; HIT.tile = tile; return tile >= 0;
  },
  ray(o, d, max, filter) {
    let best = max, bp = null, bt = -1;
    for (const p of this.list) {
      const cx = p.x - o.x, cy = p.y + 2 - o.y, cz = p.z - o.z, along = cx * d.x + cy * d.y + cz * d.z; // quick rejection with a sphere
      if (along < -4 || along > best + 4 || cx * cx + cy * cy + cz * cz - along * along > 17) continue;
      if (filter && !filter(p)) continue;
      if (this.hit(p, o.x, o.y, o.z, d.x, d.y, d.z, best) && !(p.mask >> HIT.tile & 1)) { best = HIT.t; bp = p; bt = HIT.tile; }
    }
    return bp ? { t: best, p: bp, tile: bt } : null;
  },
  damage(p, d) {
    if (p.dead) return; p.hp -= d; p.shake = .12;
    if (p.hp <= 0) return this.destroy(p);
    this.look(p);
  },
  look(p) { const q = (p.hp + p.grow) / p.max, l = q < .36 ? 2 : q < .72 ? 1 : 0; if (l !== p.lvl) { p.lvl = l; p.mesh.material = PMAT[p.team][l]; } },
  destroy(p, quiet) { if (p.dead) return; if (!quiet && this.onBreak) this.onBreak(p); this.drop(p); this.settle(); },
  drop(p) {
    p.dead = true; scene.remove(p.mesh); this.map.delete(p.key); this.list.splice(this.list.indexOf(p), 1);
    for (const n of p.nodes) { const s = this.nodes.get(n); if (s) { s.delete(p); if (!s.size) this.nodes.delete(n); } }
    const c = p.i + ',' + p.j, l = this.slopes.get(c); if (l && l.includes(p)) { l.splice(l.indexOf(p), 1); if (!l.length) this.slopes.delete(c); }
  },
  settle() { // whatever is no longer connected to the ground collapses
    const seen = new Set(), q = [];
    for (const p of this.list) if (p.L === 0 && !p.doom) { seen.add(p); q.push(p); }
    while (q.length) { const p = q.pop(), cnt = new Map(); for (const n of p.nodes) for (const o of this.nodes.get(n)) { if (o === p || o.doom || seen.has(o)) continue; const c = (cnt.get(o) || 0) + 1; cnt.set(o, c); if (c === 2) { seen.add(o); q.push(o); } } }
    for (const p of this.list) if (!seen.has(p) && !p.doom) p.doom = .1 + p.L * .05 + Math.random() * .08;
  },
  edit(p, mask) {
    if (p.dead) return; if (mask === FULL(p.k)) { this.destroy(p); return; }
    p.mask = mask; p.mesh.geometry = pieceGeo(p.k, mask); this.shape(p); this.eject(p); if (this.onEdit) this.onEdit(p);
  },
  clear() { while (this.list.length) this.drop(this.list[this.list.length - 1]); },
  update(dt) {
    for (let k = this.list.length - 1; k >= 0; k--) {
      const p = this.list[k]; if (!p) continue; p.age += dt;
      if (p.grow > 0) { const g = Math.min(p.grow, p.max * .2 * dt); p.grow -= g; p.hp += g; }
      if (p.age < .3) { const a = clamp(p.age / .17, 0, 1), s = a < 1 ? .72 + .34 * a : 1.06 - .06 * clamp((p.age - .17) / .1, 0, 1); p.mesh.scale.setScalar(s); } else if (!p.set) { p.set = true; p.mesh.scale.setScalar(1); }
      if (p.shake > 0) { p.shake -= dt; const a = Math.max(0, p.shake) * .35; p.mesh.position.set(p.x + rnd(-a, a), p.y, p.z + rnd(-a, a)); }
      if (p.doom) { p.doom -= dt; if (p.doom <= 0) { p.doom = .001; if (this.onBreak) this.onBreak(p, true); this.drop(p); } }
    }
  }
};
const NONE = [], HIT = { t: 0, tile: -1 };

/* ---------- where the chosen piece goes, from position and aim ---------- */
function aimSlot(a, kind, rot = 0, hold = false) {
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), { x, y, z } = a.pos, pt = a.pitch;
  const i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL), L0 = Math.floor((y + .25) / LVL), Lf = Math.floor((y + .4 * LVL) / LVL);
  const d = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 0 : 2) : (fz > 0 ? 1 : 3), ni = i0 + OFF[d][0], nj = j0 + OFF[d][1];
  const edge = d === 0 ? (i0 + 1) * CELL - x : d === 2 ? x - i0 * CELL : d === 1 ? (j0 + 1) * CELL - z : z - j0 * CELL; // distance from the edge in front
  const r = a.onSlope && a.onSlope.k === 'ramp' && a.onSlope.dir === d ? a.onSlope : null;
  const ok = s => Build.inside(s) && !Build.map.has(slotKey(s)) && Build.supported(s);
  const first = (...l) => hold && Build.map.has(slotKey(l[0])) ? l[0] : l.find(ok) || l[0]; // no fallback cells while the click is held down
  if (kind === 'wall') {
    const next = edge < .3, ci = next ? ni : i0, cj = next ? nj : j0, dist = edge + (next ? CELL : 0);
    const at = L => d === 0 ? { k: 'wall', ax: 'x', i: ci + 1, j: cj, L } : d === 2 ? { k: 'wall', ax: 'x', i: ci, j: cj, L } : d === 1 ? { k: 'wall', ax: 'z', i: ci, j: cj + 1, L } : { k: 'wall', ax: 'z', i: ci, j: cj, L };
    let L = clamp(Math.floor((y + 1.35 + Math.tan(clamp(pt, -1.2, 1.2)) * dist) / LVL), Math.max(0, L0 - 1), L0 + 1);
    if (Build.map.has(slotKey(at(L))) && pt > .12) L++;
    return first(at(L), at(L0));
  }
  if (kind === 'ramp') {
    const own = L => ({ k: 'ramp', i: i0, j: j0, L, dir: (d + rot) % 4 }), nx = L => ({ k: 'ramp', i: ni, j: nj, L, dir: (d + rot) % 4 });
    if (r) return nx(r.L + 1);
    return edge > CELL * .64 ? first(own(Lf), nx(Lf), nx(L0)) : first(nx(Lf), nx(L0), nx(Math.max(0, Lf - 1)));
  }
  const own = L => ({ k: kind, i: i0, j: j0, L }), nx = L => ({ k: kind, i: ni, j: nj, L });
  if (pt > (kind === 'cone' ? .32 : .5)) return first(own(L0 + 1), nx(L0 + 1));
  if (pt < -.7) return first(own(Lf), nx(Lf));
  if (r) return first(nx(r.L + 1), own(r.L + 1), nx(r.L));
  return first(nx(Lf), own(Lf), nx(L0));
}

/* ---------- "chalk" preview and edit grid ---------- */
const Preview = (() => {
  const mk = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const ok = mk(0xfff6df, .3), bad = mk(0xff3b2f, .28), lok = mk(0xffffff, .95), lbad = mk(0xff5a48, .95);
  const edges = {}, H = HC, X = [[-H, -H, H, -H], [H, -H, H, H], [H, H, -H, H], [-H, H, -H, -H]]; // chalk strokes: thick outline, thin tiles
  const LINES = {
    wall: () => [[-H, 0, 0, H, 0, 0], [H, 0, 0, H, LVL, 0], [H, LVL, 0, -H, LVL, 0], [-H, LVL, 0, -H, 0, 0], ...[1, 2].flatMap(k => [[-H + k * TILE_W, 0, 0, -H + k * TILE_W, LVL, 0, 1], [-H, k * TILE_H, 0, H, k * TILE_H, 0, 1]])],
    floor: () => [...X.map(q => [q[0], .06, q[1], q[2], .06, q[3]]), [0, .06, -H, 0, .06, H, 1], [-H, .06, 0, H, .06, 0, 1]],
    ramp: () => [[-H, 0, H, H, 0, H], [-H, LVL, -H, H, LVL, -H], [-H, 0, H, -H, LVL, -H], [H, 0, H, H, LVL, -H], ...[1, 2].map(k => [-H + k * TILE_W, 0, H, -H + k * TILE_W, LVL, -H, 1])],
    cone: () => [...X.map(q => [q[0], 0, q[1], q[2], 0, q[3]]), ...X.map(q => [q[0], 0, q[1], 0, CONE_H, 0])]
  };
  const edgeOf = k => edges[k] || (edges[k] = (() => { const b = new Bake(), q = new THREE.Quaternion(), M = new THREE.Matrix4(); for (const [x, y, z, u, v, w, thin] of LINES[k]()) { const d = V(u - x, v - y, w - z), L = d.length(), t = thin ? .035 : .085; q.setFromUnitVectors(AXZ, d.multiplyScalar(1 / L)); M.compose(V((x + u) / 2, (y + v) / 2, (z + w) / 2), q, V(t, t, L + (thin ? 0 : t))); b.add(BOX_G, M, 0xffffff); } return b.geo(); })());
  const m = new THREE.Mesh(BOX_G, ok), l = new THREE.Mesh(BOX_G, lok); l.renderOrder = 6; m.add(l); m.visible = false; m.renderOrder = 5; scene.add(m);
  const tIdle = mk(0x8fd0ff, .3), tHover = mk(0xffffff, .55), tSel = mk(0xff5a3c, .5), tSelH = mk(0xff8a5c, .72);
  const tiles = Array.from({ length: 9 }, () => { const q = new THREE.Mesh(BOX_G, tIdle); q.visible = false; q.renderOrder = 6; scene.add(q); return q; });
  return {
    show(s, valid) { if (!s) { m.visible = false; return; } const P = slotPose(s); m.geometry = pieceGeo(s.k, 0); l.geometry = edgeOf(s.k); m.material = valid ? ok : bad; l.material = valid ? lok : lbad; m.position.set(P.x, P.y, P.z); m.rotation.y = P.ry; m.visible = true; },
    tiles(p, sel, hover) { tiles.forEach((q, t) => { if (!p || t >= KIND[p.k].tiles) { q.visible = false; return; } q.geometry = pieceGeo(p.k, FULL(p.k) ^ (1 << t)); const s = sel >> t & 1; q.material = s ? (t === hover ? tSelH : tSel) : t === hover ? tHover : tIdle; q.position.set(p.x, p.y, p.z); q.rotation.y = Math.atan2(p.sn, p.cs); q.visible = true; }); }
  };
})();
