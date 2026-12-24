'use strict';
/* Building: walls, floors, ramps and roofs on a grid. A cell holds a floor and, on top of it, a ramp or a roof; every piece can be edited. */

const OFF = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // directions: 0 +x, 1 +z, 2 -x, 3 -z
const TILE_W = CELL / 3, TILE_H = LVL / 3, HC = CELL / 2, RISE = LVL / CELL, CONE_H = 2;
const KIND = { wall: { hp: 150, tiles: 9, t: 4 }, floor: { hp: 140, tiles: 4, t: 3.5 }, ramp: { hp: 140, tiles: 9, t: 3.5 }, cone: { hp: 140, tiles: 4, t: 3.5 } }; // t: seconds to full strength
const BUILD_NAMES = { wall: 'Wall', ramp: 'Ramp', floor: 'Floor', cone: 'Roof' };
const FULL = k => (1 << KIND[k].tiles) - 1;

/* ---------- edited shapes ---------- */
// ramps: patches with the plane y = a + bx·x + bz·z. They all start climbing towards -z; "end" is where the top edge faces, in quarter turns
const RAMPS = (() => {
  const H = HC, W = TILE_W, up = (x0, x1, z0, z1, h0, h1, d) => { const [ox, oz] = OFF[d], k = h1 - h0, bx = ox * k / (x1 - x0), bz = oz * k / (z1 - z0); return { x0, x1, z0, z1, bx, bz, a: h0 - bx * (ox > 0 ? x0 : x1) - bz * (oz > 0 ? z0 : z1), d }; };
  const flat = (x0, x1, z0, z1, h) => ({ x0, x1, z0, z1, bx: 0, bz: 0, a: h, d: -1 }), flip = l => l.map(q => ({ ...q, x0: -q.x1, x1: -q.x0, bx: -q.bx, d: q.d === 0 ? 2 : q.d === 2 ? 0 : q.d }));
  const l = LVL / 4, u = LVL / 5, L = [up(-H, W - H, W - H, H, 0, 2 * l, 3), flat(-H, W - H, -H, W - H, 2 * l), up(W - H, H, -H, W - H, 2 * l, LVL, 0)];
  const U = [up(-H, W - H, W - H, H, 0, 2 * u, 3), flat(-H, W - H, -H, W - H, 2 * u), up(W - H, H - W, -H, W - H, 2 * u, 3 * u, 0), flat(H - W, H, -H, W - H, 3 * u), up(H - W, H, W - H, H, 3 * u, LVL, 1)];
  const of = (q, end) => Object.assign(q, { end });
  return [of([up(-H, H, -H, H, 0, LVL, 3)], 0), of([up(-H, 0, -H, H, 0, LVL, 3)], 0), of([up(0, H, -H, H, 0, LVL, 3)], 0), of(L, 1), of(flip(L), 3), of(U, 2), of(flip(U), 2)]; // whole, left half, right half, L and U turning right or left
})();
const RING = [0, 1, 2, 5, 8, 7, 6, 3]; // outer tiles of the 3x3 grid, clockwise
function rampForm(p, path) { // the tiles you drag across decide where the ramp goes
  if (path.length < 2) return null;
  const a = path[0], b = path[path.length - 1], turn = k => (k + p.dir + 1) % 4, way = (u, v) => { const x = v % 3 - u % 3, z = (v / 3 | 0) - (u / 3 | 0); return Math.abs(x) > Math.abs(z) ? (x > 0 ? 0 : 2) : z > 0 ? 1 : 3; };
  if (path.includes(4)) return { form: 0, dir: turn(way(a, b)) }; // through the centre: a whole ramp facing that way
  let n = 0; for (let k = 1; k < path.length; k++) n += (RING.indexOf(path[k]) - RING.indexOf(path[k - 1]) + 12) % 8 - 4; // steps around the edge, with their sign
  const g = Math.sign(n), i = RING.indexOf(a); if (!g) return null;
  let c = 0; for (let k = 1; k < Math.abs(n); k++) if ((i + g * k + 16) % 2 === 0) c++; // corners turned
  return { form: Math.min(c, 2) * 2 + (g > 0 ? 1 : 2), dir: turn(way(a, RING[(i + g + 8) % 8])) };
}
// walls: the three tiles of a corner leave a diagonal cut. Mask: [column, row] of the corner
const WEDGE = { 200: [0, 2], 416: [2, 2], 11: [0, 0], 38: [2, 0] };
const wallSolid = (mask, c, r, u, v) => { if (!(mask >> (r * 3 + c) & 1)) return true; const w = WEDGE[mask]; return !!w && (c !== w[0] || r !== w[1]) && (w[0] - 1) * (u - .5) + (w[1] - 1) * (v - .5) <= 0; };
// roofs: the selected corners stay up, level with the tip
const cornerH = (mask, t) => mask >> t & 1 ? CONE_H : 0;
const SIDES = [[1, 3, 1, 0], [0, 2, -1, 0], [2, 3, 0, 1], [0, 1, 0, -1]]; // each side: its two corners and where it faces
function coneY(mask, x, z) { const ax = Math.abs(x), az = Math.abs(z), m = Math.max(ax, az), [a, b] = SIDES[ax >= az ? (x > 0 ? 0 : 1) : z > 0 ? 2 : 3], u = m < 1e-6 ? .5 : ((ax >= az ? z : x) / m + 1) / 2; return CONE_H + m / HC * (lerp(cornerH(mask, a), cornerH(mask, b), u) - CONE_H); }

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
    const wd = WEDGE[mask], half = (c, r) => !!wd && (mask >> (r * 3 + c) & 1) && (c !== wd[0] || r !== wd[1]), has = (c, r) => c >= 0 && c < 3 && r >= 0 && r < 3 && (!(mask >> (r * 3 + c) & 1) || half(c, r)), t = .14, d = .165;
    if (wd) for (const [c, r] of [[1, wd[1]], [wd[0], 1]]) { // half tiles, with the frame along the diagonal
      const X = u => -HC + (c + u) * TILE_W, Y = v => (r + v) * TILE_H, fu = wd[0] ? 0 : 1, fv = wd[1] ? 0 : 1, A = [X(1 - fu), Y(fv)], B = [X(fu), Y(1 - fv)], C = [X(fu), Y(fv)], U = z => q => uvWall(z > 0 ? (q[0] + HC) / CELL : 1 - (q[0] + HC) / CELL, q[1] / LVL);
      for (const z of [.11, -.11]) { const f = U(z), a = [...A, z], b = [...B, z], c_ = [...C, z]; tri(a, b, c_, [0, 0, z], f(a), f(b), f(c_)); }
      const n = [fu ? -TILE_H : TILE_H, fv ? -TILE_W : TILE_W], l = Math.hypot(...n), nx = n[0] / l, ny = n[1] / l, a = [A[0] - nx * t, A[1] - ny * t], b = [B[0] - nx * t, B[1] - ny * t]; // n: out of the wall, towards the corner
      for (const z of [d, -d]) quad([...A, z], [...B, z], [...b, z], [...a, z], [0, 0, z], P_TRIM);
      quad([...A, d], [...B, d], [...B, -d], [...A, -d], [nx, ny, 0], P_TRIM); quad([...a, d], [...b, d], [...b, -d], [...a, -d], [-nx, -ny, 0], P_TRIM);
    }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (has(c, r) && !half(c, r)) {
      const x0 = -HC + c * TILE_W, x1 = x0 + TILE_W, y0 = r * TILE_H, y1 = y0 + TILE_H;
      box(x0, y0, -.11, x1, y1, .11, (q, h) => h[2] ? uvWall(h[2] > 0 ? (q[0] + HC) / CELL : 1 - (q[0] + HC) / CELL, q[1] / LVL) : P_TRIM);
      const l = c ? 0 : .004, f = c < 2 ? 0 : .004; // the end posts stick out a hair: no overlapping faces with the edge of a floor
      if (!has(c - 1, r)) box(x0 - l, y0, -d, x0 + t, y1, d, P_TRIM); if (!has(c + 1, r)) box(x1 - t, y0, -d, x1 + f, y1, d, P_TRIM);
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
    const E = .012; // tiny inset on the edge of the cell: no overlapping faces with walls and floors
    for (const q of RAMPS[mask]) {
      const Y = (x, z, o) => [x, q.a + q.bx * x + q.bz * z + o, z], at = v => Math.abs(Math.abs(v) - HC) < .001 ? v - Math.sign(v) * E : v;
      const slab = (x0, x1, z0, z1, lo, hi, Ut, Us) => {
        quad(Y(x0, z0, hi), Y(x1, z0, hi), Y(x1, z1, hi), Y(x0, z1, hi), [0, 1, 0], Ut); quad(Y(x0, z0, lo), Y(x1, z0, lo), Y(x1, z1, lo), Y(x0, z1, lo), [0, -1, 0], Us);
        quad(Y(x0, z0, lo), Y(x0, z0, hi), Y(x0, z1, hi), Y(x0, z1, lo), [-1, 0, 0], Us); quad(Y(x1, z0, lo), Y(x1, z0, hi), Y(x1, z1, hi), Y(x1, z1, lo), [1, 0, 0], Us);
        quad(Y(x0, z0, lo), Y(x1, z0, lo), Y(x1, z0, hi), Y(x0, z0, hi), [0, 0, -1], Us); quad(Y(x0, z1, lo), Y(x1, z1, lo), Y(x1, z1, hi), Y(x0, z1, hi), [0, 0, 1], Us);
      };
      const x0 = at(q.x0), x1 = at(q.x1), z0 = at(q.z0), z1 = at(q.z1), d = q.d < 0 ? 3 : q.d, along = d === 0 || d === 2, R = (a, b, c, e, ...o) => along ? slab(c, e, a, b, ...o) : slab(a, b, c, e, ...o); // R: across, then along the climb
      slab(x0, x1, z0, z1, -.22, 0, v => { const a = (d === 3 ? v[0] : d === 1 ? -v[0] : d === 0 ? v[2] : -v[2]) / CELL + .5, b = (d === 3 ? -v[2] : d === 1 ? v[2] : d === 0 ? v[0] : -v[0]) / CELL + .5; return uvRamp(a, b); }, P_WOOD);
      const a0 = along ? z0 : x0, a1 = along ? z1 : x1, c0 = along ? x0 : z0, c1 = along ? x1 : z1;
      if (q.d >= 0) { const n = Math.round((c1 - c0) / CELL * 9); for (let k = 0; k < n; k++) { const m = lerp(c0, c1, (k + .5) / n); R(a0, a1, m - .04, m + .04, -.02, .045, P_WOOD, P_DARK); } R(a0, a0 + .16, c0, c1, -.3, .09, P_TEAM, P_TEAM); R(a1 - .16, a1, c0, c1, -.3, .09, P_TEAM, P_TEAM); }
      else { if (x0 !== q.x0) slab(x0, x0 + .16, z0, z1, -.3, .09, P_TEAM, P_TEAM); if (x1 !== q.x1) slab(x1 - .16, x1, z0, z1, -.3, .09, P_TEAM, P_TEAM); if (z0 !== q.z0) slab(x0, x1, z0, z0 + .16, -.3, .09, P_TEAM, P_TEAM); if (z1 !== q.z1) slab(x0, x1, z1 - .16, z1, -.3, .09, P_TEAM, P_TEAM); }
    }
  } else if (kind === 'quarter') { // a quarter of a roof as it would look with that selection: for the edit grid
    const g = mask >> 2, t = mask & 3, sx = t & 1 ? 1 : -1, sz = t & 2 ? 1 : -1, P = (x, z) => [x, coneY(g, x, z), z], K = P(sx * HC, sz * HC), O = P(0, 0);
    for (const M of [P(sx * HC, 0), P(0, sz * HC)]) for (const o of [0, -.17]) { const q = v => [v[0], v[1] + o, v[2]]; tri(q(K), q(M), q(O), [0, o ? -1 : 1, 0], P_TRIM, P_TRIM, P_TRIM); }
  } else {
    const E = HC - .012, dn = q => [q[0], q[1] - .17, q[2]], K = t => [t & 1 ? E : -E, cornerH(mask, t), t & 2 ? E : -E], O = [0, CONE_H, 0]; // inset like the ramps: the eaves never overlap the edge of a floor in the same cell
    for (const [a, b, sx, sz] of SIDES) {
      const A = K(a), B = K(b), U = q => uvRoof(((sx ? q[2] : q[0]) + HC) / CELL, 1 - Math.abs(sx ? q[0] : q[2]) / HC);
      tri(A, B, O, [0, 1, 0], U(A), U(B), U(O)); tri(dn(A), dn(B), dn(O), [0, -1, 0], P_WOOD, P_WOOD, P_WOOD); quad(A, B, dn(B), dn(A), [sx, 0, sz], P_TRIM);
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
  return [...e((s.dir + 2) % 4).map(q => nid(q[0], q[1], L)), ...e((s.dir + RAMPS[s.mask || 0].end) % 4).map(q => nid(q[0], q[1], L + 1))];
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
  can(s) { return !!s && this.inside(s) && !this.map.has(slotKey(s)) && this.supported(s); },
  link(p) { for (const n of p.nodes = slotNodes(p)) { let set = this.nodes.get(n); if (!set) this.nodes.set(n, set = new Set()); set.add(p); } },
  unlink(p) { for (const n of p.nodes) { const s = this.nodes.get(n); if (s) { s.delete(p); if (!s.size) this.nodes.delete(n); } } },
  place(a, s) {
    if (!this.can(s)) return null;
    const P = slotPose(s), H = KIND[s.k].hp, p = { ...s, dir0: s.dir, key: slotKey(s), team: a.team, mask: 0, max: H, hp: H * .6, grow: H * .4, age: 0, lvl: 0, doom: 0, x: P.x, y: P.y, z: P.z, cs: Math.cos(P.ry), sn: Math.sin(P.ry), nodes: [], boxes: [] };
    p.mesh = new THREE.Mesh(pieceGeo(p.k, 0), PMAT[p.team][0]); p.mesh.position.set(P.x, P.y, P.z); p.mesh.rotation.y = P.ry; p.mesh.castShadow = p.mesh.receiveShadow = true; scene.add(p.mesh);
    this.map.set(p.key, p); this.list.push(p);
    this.link(p);
    if (p.k === 'ramp' || p.k === 'cone') { const c = p.i + ',' + p.j; let l = this.slopes.get(c); if (!l) this.slopes.set(c, l = []); l.push(p); }
    this.shape(p);
    this.eject(p, a); if (this.onPlace) this.onPlace(p, a);
    return p;
  },
  shape(p) { // collision boxes, following the tiles that are left
    const B = p.boxes = [], { x, y, z } = p;
    if (p.k === 'wall') {
      const add = (c0, c1, r0, r1) => { const a = -HC + c0 * TILE_W, b = -HC + c1 * TILE_W, y0 = y + r0 * TILE_H, y1 = y + r1 * TILE_H; if (p.ax === 'z') B.push({ x0: x + a, x1: x + b, y0, y1, z0: z - .15, z1: z + .15 }); else B.push({ x0: x - .15, x1: x + .15, y0, y1, z0: z - b, z1: z - a }); };
      if (!p.mask) return add(0, 3, 0, 3);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3;) { if (p.mask >> (r * 3 + c) & 1) { c++; continue; } let e = c; while (e < 3 && !(p.mask >> (r * 3 + e) & 1)) e++; add(c, e, r, r + 1); c = e; }
      const w = WEDGE[p.mask]; if (w) for (const [c, r] of [[1, w[1]], [w[0], 1]]) for (let k = 0; k < 4; k++) { const h = .5 - (w[0] - 1) * ((k + .5) / 4 - .5); if (w[1]) add(c + k / 4, c + (k + 1) / 4, r, r + h); else add(c + k / 4, c + (k + 1) / 4, r + 1 - h, r + 1); } // the diagonal, in steps
    } else if (p.k === 'floor') {
      const add = (x0, z0, x1, z1) => B.push({ x0: x + x0, x1: x + x1, y0: y - .16, y1: y + .05, z0: z + z0, z1: z + z1 });
      if (!p.mask) return add(-HC, -HC, HC, HC);
      for (let t = 0; t < 4; t++) if (!(p.mask >> t & 1)) { const c = t % 2, r = t >> 1; add(-HC + c * HC, -HC + r * HC, c * HC, r * HC); }
    }
  },
  eject(p, by) { // a freshly placed piece pushes out whoever is inside it
    const slope = p.k === 'ramp' || p.k === 'cone', below = slope && p.L && this.get({ ...p, L: p.L - 1 }), spiral = below && below.k === 'ramp', stuck = a => this.list.some(q => q.boxes.some(b => a.hits(b)));
    for (const a of this.actors) {
      if (!a.alive) continue;
      for (const b of p.boxes) if (a.hits(b)) {
        if (p.k === 'floor') { if (a.pos.y > b.y0 - 1) { a.pos.y = b.y1; a.vel.y = Math.max(0, a.vel.y); } else { a.pos.y = Math.max(0, b.y0 - a.h - .01); a.vel.y = Math.min(0, a.vel.y); } }
        else if (p.ax === 'x') a.pos.x = a.pos.x < p.x ? b.x0 - BODY_R - .01 : b.x1 + BODY_R + .01; else a.pos.z = a.pos.z < p.z ? b.z0 - BODY_R - .01 : b.z1 + BODY_R + .01;
      }
      if (!slope) continue; const y = a.pos.y, s = this.slopeY(p, a.pos.x, a.pos.z), c = a.crouched; if (!(s > y && s - y < (a === by && (!a.ground || spiral) ? 3.2 : a.h + .45))) continue; // whoever builds it in mid-jump always ends up on top
      a.pos.y = s; if (stuck(a)) { a.crouched = true; if (stuck(a)) { a.pos.y = y; a.crouched = c; continue; } } /* low ceiling: crouching, or still below */ a.vel.y = Math.max(0, a.vel.y);
    }
  },
  patch(p, lx, lz) { for (const q of RAMPS[p.mask]) if (lx >= q.x0 && lx <= q.x1 && lz >= q.z0 && lz <= q.z1) return q; return null; },
  slopeY(p, x, z) { // height of the sloped surface at that point, or NaN
    const dx = x - p.x, dz = z - p.z, lx = dx * p.cs - dz * p.sn, lz = dx * p.sn + dz * p.cs;
    if (lx < -HC || lx > HC || lz < -HC || lz > HC) return NaN;
    if (p.k === 'cone') return p.y + coneY(p.mask, lx, lz);
    const q = this.patch(p, lx, lz); return q ? p.y + q.a + q.bx * lx + q.bz * lz : NaN;
  },
  slopeDir(p, x, z, out) { // how steep it is there, along x and z
    const dx = x - p.x, dz = z - p.z, lx = dx * p.cs - dz * p.sn, lz = dx * p.sn + dz * p.cs; let gx = 0, gz = 0;
    if (p.k === 'cone') { const e = .02, M = HC - e, X = clamp(lx, -M, M), Z = clamp(lz, -M, M); gx = (coneY(p.mask, X + e, Z) - coneY(p.mask, X - e, Z)) / (2 * e); gz = (coneY(p.mask, X, Z + e) - coneY(p.mask, X, Z - e)) / (2 * e); }
    else { const q = this.patch(p, lx, lz); if (q) { gx = q.bx; gz = q.bz; } }
    out[0] = gx * p.cs + gz * p.sn; out[1] = -gx * p.sn + gz * p.cs;
  },
  slopesAt(x, z) { return this.slopes.get(Math.floor(x / CELL) + ',' + Math.floor(z / CELL)) || NONE; },

  // where a ray hits the piece, and which tile. With "grid" the holes count too: it's the edit grid
  hit(p, ox, oy, oz, dx, dy, dz, max, grid) {
    ox -= p.x; oy -= p.y; oz -= p.z;
    const lx = ox * p.cs - oz * p.sn, lz = ox * p.sn + oz * p.cs, ex = dx * p.cs - dz * p.sn, ez = dx * p.sn + dz * p.cs, E = 1e-6;
    let t = -1, tile = -1;
    if (p.k === 'wall') {
      if (Math.abs(ez) > E) { t = -(lz - Math.sign(lz) * (p.mask ? 0 : .12)) / ez; if (t < 0) t = -lz / ez; const x = lx + ex * t, y = oy + dy * t; if (t > 0 && t < max && x >= -HC && x <= HC && y >= 0 && y <= LVL) { const u = (x + HC) / TILE_W, v = y / TILE_H, c = Math.min(2, Math.floor(u)), r = Math.min(2, Math.floor(v)); if (grid || !p.mask || wallSolid(p.mask, c, r, u - c, v - r)) tile = r * 3 + c; } }
    } else if (p.k === 'floor') {
      if (Math.abs(dy) > E) { t = -(oy + .05) / dy; const x = lx + ex * t, z = lz + ez * t; if (t > 0 && t < max && x >= -HC && x <= HC && z >= -HC && z <= HC) { tile = (z > 0 ? 2 : 0) + (x > 0 ? 1 : 0); if (!grid && p.mask >> tile & 1) tile = -1; } }
    } else if (p.k === 'ramp') {
      let best = max; for (const q of RAMPS[grid ? 0 : p.mask]) {
        const den = dy - q.bx * ex - q.bz * ez; if (Math.abs(den) < E) continue; const s = (q.a + q.bx * lx + q.bz * lz - oy) / den; if (s <= 0 || s >= best) continue;
        const x = lx + ex * s, z = lz + ez * s; if (x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1) { best = t = s; tile = Math.min(2, Math.floor((z + HC) / TILE_W)) * 3 + Math.min(2, Math.floor((x + HC) / TILE_W)); }
      }
    } else {
      let best = max; for (const [a, b, sx, sz] of SIDES) { // the plane through the tip and the two corners of each side
        const ha = cornerH(p.mask, a) - CONE_H, hb = cornerH(p.mask, b) - CONE_H, go = (ha + hb) / 2 / HC, si = (hb - ha) / 2 / HC, gx = sx ? sx * go : si, gz = sz ? sz * go : si;
        const den = dy - gx * ex - gz * ez; if (Math.abs(den) < E) continue; const s = (CONE_H + gx * lx + gz * lz - oy) / den; if (s <= 0 || s >= best) continue;
        const x = lx + ex * s, z = lz + ez * s, m = sx * x + sz * z; if (m >= -.001 && m <= HC && m >= Math.abs(x) - .001 && m >= Math.abs(z) - .001) { best = t = s; tile = (z > 0 ? 2 : 0) + (x > 0 ? 1 : 0); }
      }
    }
    HIT.t = t; HIT.tile = tile; return tile >= 0;
  },
  ray(o, d, max, filter) {
    let best = max, bp = null, bt = -1;
    for (const p of this.list) {
      const cx = p.x - o.x, cy = p.y + 2 - o.y, cz = p.z - o.z, along = cx * d.x + cy * d.y + cz * d.z; // quick rejection with a sphere
      if (along < -4 || along > best + 4 || cx * cx + cy * cy + cz * cz - along * along > 17) continue;
      if (filter && !filter(p)) continue;
      if (this.hit(p, o.x, o.y, o.z, d.x, d.y, d.z, best)) { best = HIT.t; bp = p; bt = HIT.tile; }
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
    this.unlink(p);
    const c = p.i + ',' + p.j, l = this.slopes.get(c); if (l && l.includes(p)) { l.splice(l.indexOf(p), 1); if (!l.length) this.slopes.delete(c); }
  },
  settle() { // whatever is no longer connected to the ground collapses
    const seen = new Set(), q = [];
    for (const p of this.list) if (p.L === 0 && !p.doom) { seen.add(p); q.push(p); }
    while (q.length) { const p = q.pop(), cnt = new Map(); for (const n of p.nodes) for (const o of this.nodes.get(n)) { if (o === p || o.doom || seen.has(o)) continue; const c = (cnt.get(o) || 0) + 1; cnt.set(o, c); if (c === 2) { seen.add(o); q.push(o); } } }
    for (const p of this.list) if (!seen.has(p) && !p.doom) p.doom = .1 + p.L * .05 + Math.random() * .08;
  },
  edit(p, mask, dir = p.dir) { // for ramps the mask is the shape and dir where it starts climbing; false if nothing would be left
    if (p.dead || (p.k !== 'ramp' && mask === FULL(p.k))) return false;
    p.mask = mask; if (p.k === 'ramp') { this.unlink(p); p.dir = dir; this.link(p); const r = slotPose(p).ry; p.cs = Math.cos(r); p.sn = Math.sin(r); p.mesh.rotation.y = r; }
    p.mesh.geometry = pieceGeo(p.k, mask); this.shape(p); this.eject(p); if (p.k === 'ramp') this.settle(); if (this.onEdit) this.onEdit(p); return true;
  },
  clear() { while (this.list.length) this.drop(this.list[this.list.length - 1]); },
  update(dt) {
    Preview.tick(dt);
    for (let k = this.list.length - 1; k >= 0; k--) {
      const p = this.list[k]; if (!p) continue; p.age += dt;
      if (p.grow > 0) { const g = Math.min(p.grow, p.max * .4 / KIND[p.k].t * dt); p.grow -= g; p.hp += g; }
      if (p.age < .3) { const a = clamp(p.age / .17, 0, 1), s = a < 1 ? .72 + .34 * a : 1.06 - .06 * clamp((p.age - .17) / .1, 0, 1); p.mesh.scale.setScalar(s); } else if (!p.set) { p.set = true; p.mesh.scale.setScalar(1); }
      if (p.shake > 0) { p.shake -= dt; const a = Math.max(0, p.shake) * .35; p.mesh.position.set(p.x + rnd(-a, a), p.y, p.z + rnd(-a, a)); }
      if (p.doom) { p.doom -= dt; if (p.doom <= 0) { p.doom = .001; if (this.onBreak) this.onBreak(p, true); this.drop(p); } }
    }
  }
};
const NONE = [], HIT = { t: 0, tile: -1 };

/* ---------- where the chosen piece goes: the crosshair decides ---------- */
const _ao = V(), _ad = V();
function aimSlot(a, kind, rot = 0, hold = false) { // hold: the click is being held down, so a filled cell never moves the piece somewhere else
  const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), { x, y, z } = a.pos, o = a.aimFrom(_ao), v = a.aimDir(_ad);
  const i0 = Math.floor(x / CELL), j0 = Math.floor(z / CELL), L0 = Math.floor((y + .25) / LVL), Lf = Math.floor((y + .4 * LVL) / LVL);
  const d = Math.abs(fx) > Math.abs(fz) ? (fx > 0 ? 0 : 2) : (fz > 0 ? 1 : 3), [ox, oz] = OFF[d], ni = i0 + ox, nj = j0 + oz;
  const edge = d === 0 ? (i0 + 1) * CELL - x : d === 2 ? x - i0 * CELL : d === 1 ? (j0 + 1) * CELL - z : z - j0 * CELL; // distance from the edge in front
  const on = Build.slopesAt(x, z).find(p => { const h = y - Build.slopeY(p, x, z); return p.k === 'ramp' && p.mask < 3 && p.dir === d && h > -.6 && h < 2.2; }); // the ramp being climbed, even in mid-jump
  const taken = s => Build.map.has(slotKey(s)), ok = s => Build.inside(s) && !taken(s) && Build.supported(s), first = (...l) => hold && taken(l[0]) ? l[0] : l.find(ok) || l[0];
  const h = Build.ray(o, v, 12), far = n => (edge + n * CELL - ox * (o.x - x) - oz * (o.z - z)) / (ox * v.x + oz * v.z), open = t => !h || h.t > t + .2; // far: how long the line of sight is up to the front edge of the cell, or of the next one

  if (kind === 'wall') {
    const W = (n, c, L) => ({ k: 'wall', ax: ox ? 'x' : 'z', i: i0 + ox * n + (ox ? (ox > 0 ? 1 : 0) : c), j: j0 + oz * n + (oz ? (oz > 0 ? 1 : 0) : c), L }); // n: how many cells ahead, c: beside
    if (on) { const l = [W(1, 0, on.L + 1), W(0, 0, on.L), W(0, 0, on.L + 1)]; return first(...(hold ? l.slice(0, 2) : l)); } // going up: in front of the next ramp, or of this one
    const spot = n => { const t = far(n), q = ox ? o.z + v.z * t - j0 * CELL : o.x + v.x * t - i0 * CELL; return { n, t, c: q < -.9 ? -1 : q > CELL + .9 ? 1 : 0, y: o.y + v.y * t }; }, lev = q => clamp(Math.floor(q.y / LVL), Math.max(0, L0 - 1), L0 + 1);
    let q = spot(edge < .3 ? 1 : 0); if (!q.n && open(q.t) && taken(W(0, q.c, lev(q)))) q = spot(1); // looking through a window: beyond it
    if (hold && q.c) return null; // turning on the spot with the click held only closes the own cell
    let L = lev(q); if (taken(W(q.n, q.c, L)) && q.y - L * LVL > LVL * (hold ? .75 : .5)) L++; // already there, and looking at its top half: one level up
    return first(W(q.n, q.c, L), W(q.n, 0, L), W(q.n, 0, L0));
  }
  if (kind === 'ramp') {
    const R = (i, j, L) => ({ k: 'ramp', i, j, L, dir: (d + rot) % 4 }); if (on) return R(ni, nj, on.L + 1);
    const under = Lf && Build.get(R(i0, j0, Lf - 1)); if (under && under.k === 'ramp' && ok(R(i0, j0, Lf))) return R(i0, j0, Lf); // a ramp right below: going up in a tight spiral
    if (a.pitch > .6 && Build.supported(R(i0, j0, L0 + 1))) return first(R(i0, j0, L0 + 1), R(ni, nj, L0 + 1));
    if (!open(far(0))) return first(R(i0, j0, Lf), R(i0, j0, L0)); // a wall in front: it goes up inside the own cell
    return edge > CELL * .64 ? first(R(i0, j0, Lf), R(ni, nj, Lf), R(ni, nj, L0)) : first(R(ni, nj, Lf), R(ni, nj, L0), R(ni, nj, Math.max(0, Lf - 1)));
  }
  // floors and roofs follow the same rules, so both always fit in the same cell, in any order
  const P = (i, j, L) => ({ k: kind, i, j, L });
  if (h && (h.p.k === 'floor' || h.p.k === 'cone') && h.p.k !== kind && Math.abs(h.p.i - i0) < 2 && Math.abs(h.p.j - j0) < 2 && Math.abs(h.p.L - L0) < 2) { const s = P(h.p.i, h.p.j, h.p.L); if (hold || !taken(s)) return s; } // looking at one of the two: the other goes right there
  if (on) return Build.map.has(slotKey(wallOf(i0, j0, on.L + 1, d))) ? first(P(i0, j0, on.L + 1), P(ni, nj, on.L + 1)) : first(P(ni, nj, on.L + 1), P(i0, j0, on.L + 1), P(ni, nj, on.L)); // with a wall right ahead, on this side of it
  if (a.pitch > .32 && Build.supported(P(i0, j0, L0 + 1))) return first(P(i0, j0, L0 + 1), P(ni, nj, L0 + 1)); // overhead
  const q = a.put; if (q && !q.p.dead && Math.hypot(x - q.x, z - q.z) < 1 && Math.abs(wrapA(a.yaw - q.yaw)) < .35 && Math.abs(a.pitch - q.pitch) < .35) { const s = P(q.p.i, q.p.j, q.p.L); if (q.p.k === kind ? hold && q.two : (q.p.k === 'floor' || q.p.k === 'cone') && (hold || ok(s))) return s; } // one of the two has just been put down from here: the other joins it
  let t = 4.2 / Math.max(.2, Math.hypot(v.x, v.z)); const g = (Lf * LVL + .05 - o.y) / v.y; if (g > 0) t = Math.min(t, g); if (h) t = Math.min(t, h.t - .05); // where the line of sight meets the ground, stopping at a wall
  return first(P(clamp(Math.floor((o.x + v.x * t) / CELL), i0 - 1, i0 + 1), clamp(Math.floor((o.z + v.z * t) / CELL), j0 - 1, j0 + 1), Lf), P(ni, nj, Lf), P(i0, j0, Lf), P(ni, nj, L0));
}

/* ---------- "chalk" preview and edit grid ---------- */
const Preview = (() => {
  const mk = (c, o, thru) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: !thru, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const ok = mk(0xfff6df, .3), bad = mk(0xff3b2f, .28), lok = mk(0xffffff, .95), lbad = mk(0xff5a48, .95), xok = mk(0xffffff, .34, true), xbad = mk(0xff5a48, .3, true), done = mk(0xffffff, 0, true);
  const edges = {}, H = HC, X = [[0, 1], [1, 3], [3, 2], [2, 0]], cx = t => t & 1 ? H : -H, cz = t => t & 2 ? H : -H; // chalk strokes: thick outline, thin tiles
  const LINES = {
    wall: () => [[-H, 0, 0, H, 0, 0], [H, 0, 0, H, LVL, 0], [H, LVL, 0, -H, LVL, 0], [-H, LVL, 0, -H, 0, 0], ...[1, 2].flatMap(k => [[-H + k * TILE_W, 0, 0, -H + k * TILE_W, LVL, 0, 1], [-H, k * TILE_H, 0, H, k * TILE_H, 0, 1]])],
    floor: () => [...X.map(([a, b]) => [cx(a), .06, cz(a), cx(b), .06, cz(b)]), [0, .06, -H, 0, .06, H, 1], [-H, .06, 0, H, .06, 0, 1]],
    ramp: g => { const l = new Map(); for (const q of RAMPS[g]) { const C = [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]], P = c => [c[0], q.a + q.bx * c[0] + q.bz * c[1], c[1]]; C.forEach((a, k) => { const b = C[(k + 1) % 4]; l.set([a, b].map(String).sort().join('|'), [...P(a), ...P(b)]); }); } return [...l.values(), ...(g ? [] : [1, 2].map(k => [-H + k * TILE_W, 0, H, -H + k * TILE_W, LVL, -H, 1]))]; },
    cone: g => X.flatMap(([a, b]) => [[cx(a), cornerH(g, a), cz(a), cx(b), cornerH(g, b), cz(b)], [cx(a), cornerH(g, a), cz(a), 0, CONE_H, 0]])
  };
  const edgeOf = (k, g) => edges[k + g] || (edges[k + g] = (() => { const b = new Bake(), q = new THREE.Quaternion(), M = new THREE.Matrix4(); for (const [x, y, z, u, v, w, thin] of LINES[k](g)) { const d = V(u - x, v - y, w - z), L = d.length(), t = thin ? .035 : .085; q.setFromUnitVectors(AXZ, d.multiplyScalar(1 / L)); M.compose(V((x + u) / 2, (y + v) / 2, (z + w) / 2), q, V(t, t, L + (thin ? 0 : t))); b.add(BOX_G, M, 0xffffff); } return b.geo(); })());
  const m = new THREE.Mesh(BOX_G, ok), l = new THREE.Mesh(BOX_G, lok), x = new THREE.Mesh(BOX_G, xok), f = new THREE.Mesh(BOX_G, done); l.renderOrder = x.renderOrder = f.renderOrder = 6; m.add(l, x); m.visible = f.visible = false; m.renderOrder = 5; scene.add(m, f); // x: faint strokes that show through whatever is in front
  const tIdle = mk(0x8fd0ff, .3), tHover = mk(0xffffff, .55), tSel = mk(0xff5a3c, .5), tSelH = mk(0xff8a5c, .72), tKeep = mk(0xffc629, .6), tKeepH = mk(0xffe08a, .8); // red: what you cut away, yellow: where a ramp goes or a roof stays up
  const tiles = Array.from({ length: 9 }, () => { const q = new THREE.Mesh(BOX_G, tIdle); q.visible = false; q.renderOrder = 6; scene.add(q); return q; }), step = new THREE.BoxGeometry(TILE_W * .9, .05, TILE_W * Math.hypot(1, RISE) * .9), tilt = new THREE.Quaternion().setFromAxisAngle(AXX, Math.atan(RISE));
  let hid = null, t = 0;
  return {
    show(s, valid, soft) { // soft: fainter, for a piece that would end up around you
      if (!s) { m.visible = false; return; } ok.opacity = bad.opacity = soft ? .09 : .3; lok.opacity = lbad.opacity = soft ? .38 : .95; xok.opacity = xbad.opacity = soft ? .12 : .34; const P = slotPose(s), g = s.mask || 0; m.geometry = pieceGeo(s.k, g); l.geometry = x.geometry = edgeOf(s.k, g); m.material = valid ? ok : bad; l.material = valid ? lok : lbad; x.material = valid ? xok : xbad; m.position.set(P.x, P.y, P.z); m.rotation.y = P.ry; m.visible = true; },
    placed(p) { f.geometry = edgeOf(p.k, p.mask); f.position.copy(p.mesh.position); f.rotation.y = p.mesh.rotation.y; t = .32; }, // a quick outline, visible even if the piece ended up behind another
    tick(dt) { t = Math.max(0, t - dt); f.visible = t > 0; done.opacity = t / .32 * .8; },
    tiles(p, sel, hover) {
      const r = p && p.k === 'ramp', keep = p && (r || p.k === 'cone'), h = keep ? p : null; if (hid !== h) { if (hid) hid.mesh.visible = true; if (h) h.mesh.visible = false; hid = h; } // while a ramp or a roof is being redrawn only its preview is visible
      tiles.forEach((q, t) => {
        if (!p || t >= KIND[p.k].tiles) { q.visible = false; return; }
        const s = sel >> t & 1; q.material = s ? (t === hover ? (keep ? tKeepH : tSelH) : keep ? tKeep : tSel) : t === hover ? tHover : tIdle; q.quaternion.setFromAxisAngle(AXY, Math.atan2(p.sn, p.cs)); q.position.set(p.x, p.y, p.z); q.visible = true;
        if (r) { const u = (t % 3 - 1) * TILE_W, w = ((t / 3 | 0) - 1) * TILE_W; q.geometry = step; q.quaternion.multiply(tilt); q.position.x += u * p.cs + w * p.sn; q.position.z += w * p.cs - u * p.sn; q.position.y += LVL / 2 - RISE * w + .12; }
        else q.geometry = p.k === 'cone' ? pieceGeo('quarter', sel * 4 + t) : pieceGeo(p.k, FULL(p.k) ^ (1 << t));
      });
    }
  };
})();
