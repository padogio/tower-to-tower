'use strict';
/* The square: grid floor, houses with arcades, towers, crane, hills, sea and sky. */

const World = { boxes: [], tick: [] };
{
  const R = seeded(20261223);
  const rr = (a, b) => a + R() * (b - a), rp = a => a[R() * a.length | 0];
  const statics = new Bake(), M = toon();
  const PLASTER = [0xf2c086, 0xf8dfa8, 0xe8a276, 0xeebb93, 0xdf9a82, 0xf3dcc0, 0xe2b466, 0xf0cfa0];
  const SHUT = [0x2f8577, 0x3f73b8, 0x9a5638, 0x5d8f52, 0x34658f];
  const TILE = [0xc9623b, 0xbb5630, 0xd77a48], STONE = 0xe3d2b0, DARK = 0x4a3040, GLASS = 0x5b6f92;

  /* ----- floor ----- */
  const paving = canvasTex(512, 512, (g, S) => {
    const N = 8, b = S / N; // bricks laid in a basket-weave pattern
    const cols = ['#d9b499', '#d2ab8f', '#debca2', '#cda588', '#d7b196'];
    g.fillStyle = '#b48d75'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < 3; k++) {
      g.fillStyle = cols[(i * 7 + j * 3 + k * 5) % 5];
      if ((i + j) % 2) g.fillRect(i * b + 1.5, j * b + k * b / 3 + 1.5, b - 3, b / 3 - 3); else g.fillRect(i * b + k * b / 3 + 1.5, j * b + 1.5, b / 3 - 3, b - 3);
    }
    const w = 17; // travertine bands: they mark the building grid
    g.fillStyle = '#f4e8cc'; g.fillRect(0, 0, S, w); g.fillRect(0, S - w, S, w); g.fillRect(0, 0, w, S); g.fillRect(S - w, 0, w, S);
    g.strokeStyle = '#c9ab86'; g.lineWidth = 2;
    for (let k = 1; k < 4; k++) { const q = k * S / 4; g.beginPath(); g.moveTo(q, 0); g.lineTo(q, w); g.moveTo(q, S - w); g.lineTo(q, S); g.moveTo(0, q); g.lineTo(w, q); g.moveTo(S - w, q); g.lineTo(S, q); g.stroke(); }
    g.strokeRect(w, w, S - 2 * w, S - 2 * w);
  });
  {
    const p = [], n = [], u = [], c = [], ix = [], K = 11, col = new THREE.Color();
    for (let i = -K; i < K; i++) for (let j = -K; j < K; j++) {
      const inside = i >= -HALF && i < HALF && j >= -HALF && j < HALF, b = p.length / 3;
      col.setHex(inside ? 0xffffff : 0xd8c3b4).multiplyScalar(inside ? rr(.93, 1.03) : rr(.86, .94));
      for (const [a, d] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push((i + a) * CELL, 0, (j + d) * CELL); n.push(0, 1, 0); u.push(a, d); c.push(col.r, col.g, col.b); }
      ix.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, toon({ map: paving })); m.receiveShadow = true; scene.add(m);
  }
  const decal = (tex, x, z, r) => {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, .012, z); m.receiveShadow = true; scene.add(m);
  };
  // inlaid rosette in the centre
  decal(canvasTex(1024, 1024, (g, S) => {
    const c = S / 2, ring = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(c, c, r * c, 0, TAU); g.fill(); };
    ring(1, '#f6ead0'); ring(.95, '#b4573a'); ring(.92, '#f6ead0');
    for (let k = 0; k < 48; k++) { g.save(); g.translate(c, c); g.rotate(k * TAU / 48); g.fillStyle = k % 2 ? '#3f74c9' : '#e08a4f'; g.fillRect(-17, -.905 * c, 34, 42); g.restore(); }
    ring(.81, '#e9c9a0'); ring(.79, '#f6ead0');
    const star = (n, R1, R2, a, b, off) => { for (let k = 0; k < n; k++) for (const s of [-1, 1]) { const t = k * TAU / n + off; g.fillStyle = s < 0 ? a : b; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(t) * R1 * c, c - Math.cos(t) * R1 * c); g.lineTo(c + Math.sin(t + s * TAU / n / 2) * R2 * c, c - Math.cos(t + s * TAU / n / 2) * R2 * c); g.fill(); } };
    star(16, .74, .4, '#e6b98d', '#cf8d62', TAU / 32); star(8, .76, .3, '#2f62b8', '#6a9be4', TAU / 16); star(8, .72, .24, '#b4573a', '#e78c5c', 0);
    ring(.27, '#f6ead0'); ring(.245, '#2b3f73'); g.fillStyle = '#f6ead0';
    const tw = (x, w, h) => { g.fillRect(x - w / 2, c + 62 - h, w, h); for (let k = 0; k < 3; k++) g.fillRect(x - w / 2 - 5 + k * (w + 10 - 11) / 2, c + 62 - h - 15, 11, 18); };
    tw(c - 30, 40, 118); tw(c + 32, 34, 86);
  }), 0, 0, 7.2);
  const pad = (a, b) => canvasTex(512, 512, (g, S) => {
    const c = S / 2; g.fillStyle = a; g.fillRect(0, 0, S, S); g.strokeStyle = '#fbf0d8'; g.lineWidth = 26; g.beginPath(); g.arc(c, c, c * .82, 0, TAU); g.stroke();
    g.fillStyle = b; g.beginPath(); g.arc(c, c, c * .6, 0, TAU); g.fill(); g.fillStyle = '#fbf0d8';
    for (let k = 0; k < 4; k++) { g.save(); g.translate(c, c); g.rotate(k * TAU / 4); g.beginPath(); g.moveTo(-26, -70); g.lineTo(0, -128); g.lineTo(26, -70); g.fill(); g.restore(); }
  });
  decal(pad('#3f7ae0', '#2a56b0'), 2.5, 27.5, 2.1); decal(pad('#ec7a44', '#bf5226'), -2.5, -27.5, 2.1);

  /* ----- recurring shapes ----- */
  const roofG = (() => { // gable roof, ridge along x
    const A = [-.5, 0, .5], B = [.5, 0, .5], C = [.5, 0, -.5], D = [-.5, 0, -.5], E = [-.5, 1, 0], F = [.5, 1, 0];
    const p = [A, B, F, A, F, E, C, D, E, C, E, F, B, C, F, D, A, E, A, D, C, A, C, B].flat();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  })();
  const archShape = (w, h) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); return s; };
  const archFill = new THREE.ShapeGeometry(archShape(2.1, 3.3), 10);
  const archRim = (() => { const s = archShape(2.6, 3.55); s.holes.push(new THREE.Path(archShape(2.1, 3.3).getPoints(10).reverse())); return new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false, curveSegments: 10 }); })();
  const slitFill = new THREE.ShapeGeometry(archShape(.7, 1.9), 6);
  const ball = new THREE.SphereGeometry(1, 14, 10), blob = new THREE.IcosahedronGeometry(1, 1), cone8 = new THREE.ConeGeometry(1, 1, 8);

  /* ----- houses around the square ----- */
  function house(cx, cz, ry, w, h, d) {
    const B = statics.at(cx, 0, cz, ry), wall = rp(PLASTER), sh = rp(SHUT), roof = rp(TILE);
    B.box(0, h / 2, -d / 2, w, h, d, wall);
    B.box(0, .45, .06, w + .02, .9, .16, 0xb99a80);
    B.box(0, 4.05, .06, w + .06, .26, .2, STONE);
    B.box(0, h - .12, .1, w + .3, .36, .4, STONE);
    const rh = rr(1.7, 2.6);
    B.put(roofG, 0, h + .05, -d / 2, w + .7, rh, d + 1.5, roof);
    B.box(rr(-w * .3, w * .3), h + rh * .8, -d * .68, .8, 1.9, .8, wall);
    const na = Math.max(2, Math.floor(w / 3.1)), portico = R() < .62, aw = rp([0xd4553a, 0x3a72c8, 0x2f8577, 0xe0a32e]);
    for (let k = 0; k < na; k++) {
      const x = (k + .5) * w / na - w / 2;
      if (portico) { B.put(archFill, x, 0, .1, 1, 1, 1, DARK); B.put(archRim, x, 0, .02, 1, 1, 1, STONE); }
      else if (k % 2) { B.box(x, 1.25, .08, 1.3, 2.5, .12, 0x8a5638); B.box(x, 2.62, .1, 1.7, .22, .26, STONE); }
      else {
        B.box(x, 1.75, .07, 2.1, 1.7, .1, GLASS); B.box(x, .85, .12, 2.3, .16, .3, STONE);
        for (let q = 0; q < 6; q++) B.box(x - 1.15 + q * .46, 3.12, .72, .46, .07, 1.45, q % 2 ? 0xfff2d8 : aw, 0, .42);
      }
    }
    const fl = Math.floor((h - 4.6) / 3), nw = Math.max(2, Math.floor(w / 2.7));
    for (let f = 0; f < fl; f++) {
      const y = 4.7 + f * 3 + (h - 4.6 - fl * 3) / 2, balc = f === 0 && R() < .35;
      for (let k = 0; k < nw; k++) {
        const x = (k + .5) * w / nw - w / 2, lit = R() < .13, closed = R() < .16;
        B.box(x, y + 1.02, .05, 1.26, 1.9, .12, STONE);
        if (closed) B.box(x, y + 1, .12, 1, 1.62, .08, sh);
        else {
          B.box(x, y + 1, .09, .96, 1.58, .08, lit ? [2.4, 1.45, .55] : GLASS);
          B.box(x, y + 1, .13, .07, 1.58, .06, 0xfff2d8); B.box(x, y + 1.25, .13, .96, .07, .06, 0xfff2d8);
          for (const s of [-1, 1]) B.box(x + s * .93, y + 1, .13, .56, 1.66, .07, sh, s * -.28);
        }
        B.box(x, y + .06, .18, 1.5, .14, .36, STONE);
        if (!balc && !closed && R() < .3) { B.box(x, y + .3, .38, 1.1, .26, .28, 0xa8553a); for (let q = 0; q < 5; q++) B.put(blob, x - .44 + q * .22, y + .5, .4, .17, .17, .17, rp([0xe34f4f, 0xf07fa0, 0xffd34d, 0x5d9a48]), q); }
      }
      if (balc) { B.box(0, y - .12, .6, w * .62, .18, 1.2, STONE); B.box(0, y + .85, 1.15, w * .62, .08, .08, 0x3a3142); for (let q = 0; q <= 10; q++) B.box((q / 10 - .5) * w * .61, y + .4, 1.15, .06, .9, .06, 0x3a3142); }
    }
    const hw = w / 2 * Math.abs(Math.cos(ry)) + d / 2 * Math.abs(Math.sin(ry)), hd = w / 2 * Math.abs(Math.sin(ry)) + d / 2 * Math.abs(Math.cos(ry));
    const mx = cx - Math.sin(ry) * d / 2, mz = cz - Math.cos(ry) * d / 2;
    World.boxes.push({ x0: mx - hw, y0: 0, z0: mz - hd, x1: mx + hw, y1: h, z1: mz + hd });
  }
  const FRONT = EDGE + 5.5;
  for (let s = 0; s < 4; s++) {
    let x = -EDGE - 4.5;
    while (x < EDGE + 3) {
      let w = rr(7, 11.5); if (x + w > EDGE + 1.5) w = EDGE + 4.5 - x;
      const m = x + w / 2, h = rr(10.5, 17.5), d = rr(8, 10), back = rr(0, .8);
      if (!(s === 0 && Math.abs(m) < 6)) {
        if (s === 0) house(m, -FRONT - back, 0, w, h, d); if (s === 1) house(FRONT + back, m, -Math.PI / 2, w, h, d);
        if (s === 2) house(-m, FRONT + back, Math.PI, w, h, d); if (s === 3) house(-FRONT - back, -m, Math.PI / 2, w, h, d);
      }
      x += w;
    }
  }

  /* ----- towers ----- */
  const flags = [];
  function tower(x, z, s, h, col, o = {}) {
    const B = statics.at(x, 0, z, o.ry || 0, o.rx || 0, o.rz || 0), dark = new THREE.Color(col).multiplyScalar(.8).getHex();
    B.cyl(0, h / 2, 0, s * .66, s * .74, h, col, 4, Math.PI / 4);
    for (let y = 7; y < h - 5; y += 6.5) { B.box(0, y, 0, s + .22, .3, s + .22, STONE); for (let k = 0; k < 4; k++) B.put(slitFill, Math.sin(k * TAU / 4) * (s * .5 + .06), y + 1.6, Math.cos(k * TAU / 4) * (s * .5 + .06), 1, 1, 1, DARK, k * TAU / 4); }
    B.box(0, h + .2, 0, s + .9, .5, s + .9, STONE); B.box(0, h + 1, 0, s + 1.3, 1.2, s + 1.3, col); B.box(0, h - .35, 0, s + .45, .6, s + .45, dark);
    const n = Math.max(3, Math.round(s / 1.5)), e = s + 1.3;
    for (let k = 0; k < n; k++) for (let q = 0; q < 4; q++) { const t = (k + .5) / n * e - e / 2, a = q * TAU / 4; B.box(Math.cos(a) * t + Math.sin(a) * (e / 2 - .25), h + 2.2, -Math.sin(a) * t + Math.cos(a) * (e / 2 - .25), e / n * .56, 1.25, .5, col, a); }
    if (o.belfry) { B.box(0, h + 4, 0, s * .62, 4.6, s * .62, col); for (let k = 0; k < 4; k++) B.put(archFill, Math.sin(k * TAU / 4) * (s * .31 + .05), h + 2.3, Math.cos(k * TAU / 4) * (s * .31 + .05), .72, .95, 1, DARK, k * TAU / 4); B.cyl(0, h + 8, 0, .01, s * .52, 3.6, rp(TILE), 4, Math.PI / 4); }
    if (o.flag) { B.cyl(0, h + 5.4, 0, .07, .09, 7.4, 0x5a4250, 6); flags.push([x, h + 8.1, z, o.flag]); }
  }
  tower(0, -54, 8.4, 33, 0xd9a878, { belfry: 1 });           // clock tower
  tower(-27, -61, 6.2, 47, 0xc98f68, { flag: 0x2f6fe0 });
  tower(-39, -60, 5.4, 36, 0xd4aa80, { rz: .062, flag: 0xffc629 }); // the leaning tower
  tower(30, -62, 7, 40, 0xdcbd92, { flag: 0xe8622f });
  tower(60, -28, 6.4, 44, 0xc99570, { flag: 0xe8622f });
  tower(62, 22, 5.6, 34, 0xdcbd92, { belfry: 1 });
  tower(44, 61, 6.8, 42, 0xd09f77, { flag: 0xffc629 });
  tower(-12, 62, 5.6, 37, 0xdab589, { flag: 0x2f6fe0 });
  tower(-61, 34, 7, 45, 0xc68e66, { flag: 0x2f6fe0 });
  tower(-62, -14, 5.4, 31, 0xdcbd92, { belfry: 1 });
  World.boxes.push({ x0: -4.4, y0: 0, z0: -58.4, x1: 4.4, y1: 34, z1: -49.6 });

  /* ----- clock showing the real time ----- */
  {
    const face = new THREE.Mesh(new THREE.CircleGeometry(2.7, 40), new THREE.MeshBasicMaterial({ fog: true, map: canvasTex(512, 512, (g, S) => {
      const c = S / 2; g.fillStyle = '#fff6df'; g.fillRect(0, 0, S, S); g.strokeStyle = '#2b2350'; g.lineWidth = 26; g.beginPath(); g.arc(c, c, c - 13, 0, TAU); g.stroke();
      for (let k = 0; k < 60; k++) { g.save(); g.translate(c, c); g.rotate(k * TAU / 60); g.fillStyle = k % 15 ? '#2b2350' : '#d4553a'; const w = k % 5 ? 4 : 16; g.fillRect(-w / 2, -c + 38, w, k % 5 ? 16 : 46); g.restore(); }
    }) }));
    face.position.set(0, 26.4, -49.52); scene.add(face);
    const hand = (w, l, col) => { const g = new THREE.BoxGeometry(w, l, .12); g.translate(0, l * .4, 0); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col })); m.position.set(0, 26.4, -49.4); scene.add(m); return m; };
    const hh = hand(.3, 1.6, 0x2b2350), mm = hand(.2, 2.3, 0x2b2350);
    let next = 0;
    World.tick.push(t => { if (t < next) return; next = t + 5; const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; mm.rotation.z = -m * TAU / 60; hh.rotation.z = -(d.getHours() % 12 + m / 60) * TAU / 12; });
  }

  /* ----- edge of the arena: bollards, chains, street lamps, bunting ----- */
  {
    const B = statics.at(0, 0, 0), E = EDGE + 1;
    for (let s = 0; s < 4; s++) for (let k = -8; k <= 8; k++) {
      const t = k * CELL * (E / EDGE), x = s === 0 ? t : s === 1 ? E : s === 2 ? t : -E, z = s === 0 ? -E : s === 1 ? t : s === 2 ? E : t;
      B.cyl(x, .5, z, .24, .32, 1, STONE, 8); B.put(ball, x, 1.08, z, .27, .22, .27, STONE);
      if (k < 8) for (let q = 0; q < 6; q++) { const u = (q + .5) / 6, y = .86 - Math.sin(u * Math.PI) * .3, l = CELL * E / EDGE; const hz = s % 2 === 0; B.box(hz ? x + u * l : x, y, hz ? z : z + u * l, hz ? l / 6 : .07, .07, hz ? .07 : l / 6, 0x5a4250); }
    }
    const P = EDGE + 3.4, glow = [3.4, 2.1, .85], pal = [0x2f6fe0, 0xfff2d8, 0xe8622f, 0xffc629];
    const posts = []; for (let s = 0; s < 4; s++) for (let k = 0; k < 4; k++) { const t = -P + k * P / 2; posts.push(s === 0 ? [t, -P] : s === 1 ? [P, t] : s === 2 ? [-t, P] : [-P, -t]); }
    posts.forEach(([x, z], n) => {
      B.cyl(x, .3, z, .2, .34, .6, 0x3d3150, 8); B.cyl(x, 3.4, z, .08, .12, 6.4, 0x3d3150, 8); B.put(ball, x, 6.9, z, .36, .4, .36, glow); B.cyl(x, 7.35, z, .05, .4, .3, 0x3d3150, 8);
      const [x2, z2] = posts[(n + 1) % posts.length], L = Math.hypot(x2 - x, z2 - z), a = Math.atan2(x2 - x, z2 - z), N = 26;
      const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.34, 0, 0, .34, 0, -.85, 0, 0, 0, .34, 0, 0, -.34, 0, -.85, 0], 3)); tri.computeVertexNormals();
      for (let k = 0; k < N; k++) { const u = (k + .5) / N, y = 6.5 - Math.sin(u * Math.PI) * 1.5; B.box(lerp(x, x2, u), y, lerp(z, z2, u), .04, .04, L / N * 1.03, 0x5a4250, a, -Math.cos(u * Math.PI) * -.18); B.put(tri, lerp(x, x2, u), y, lerp(z, z2, u), 1, 1, 1, pal[k % 4], a); }
    });
    // building materials stacked outside the play area
    const brick = [0xd9633a, 0xc9552f, 0xe57a4c];
    for (const [x, z] of [[-42.8, -43], [43, 42.6], [42.8, -20], [-43, 14], [18, 43], [-20, -43]]) {
      B.box(x, .1, z, 1.7, .2, 1.3, 0xb98a52);
      for (let y = 0; y < 5; y++) for (let k = 0; k < 4; k++) for (let q = 0; q < 2; q++) if (y < 4 || k < 2) B.box(x - .6 + k * .4, .32 + y * .22, z - .3 + q * .6, .37, .19, .56, rp(brick));
    }
    for (const [x, z] of [[-41.9, 21], [42.2, 9], [8, -42.6], [-9, 42.4]]) { B.cyl(x, .55, z, .42, .42, 1.1, 0xa9683c, 12); B.cyl(x, .3, z, .45, .45, .1, 0x4a3b45, 12); B.cyl(x, .85, z, .45, .45, .1, 0x4a3b45, 12); }
  }

  /* ----- construction crane, turning slowly ----- */
  {
    const Y = 0xffc629, base = new Bake(), arm = new Bake(), lattice = (B, len, s, put) => { for (let k = 0; k < len / s; k++) { const y = (k + .5) * s; for (const a of [-1, 1]) for (const b of [-1, 1]) put(B, a, b, y, s); put(B, 0, 0, y, s, k % 2 ? 1 : -1); } };
    lattice(base, 56, 2.2, (B, a, b, y, s, x) => { if (x) for (let q = 0; q < 4; q++) B.box(Math.sin(q * TAU / 4) * .9, y, Math.cos(q * TAU / 4) * .9, 2.75, .13, .13, Y, q * TAU / 4, 0, x * .88); else B.box(a * .9, y, b * .9, .24, s, .24, Y); });
    lattice(arm, 40, 2.2, (B, a, b, y, s, x) => { if (x) B.box(0, .8, -y, .12, 2.4, .12, Y, 0, x * .85); else if (b > 0) B.box(a * .7, 0, -y, .2, .2, s, Y); else B.box(0, 1.6, -y, .2, .2, s, Y); });
    arm.box(0, .1, 7, 1.7, .5, 14, Y); arm.box(0, -1, 12, 2.6, 2.6, 3, 0x8b8496); arm.box(0, 3.4, 0, .5, 6, .5, Y); arm.box(1.6, -.8, -1, 1.7, 2, 2, 0xfff2d8); arm.box(1.6, -.6, -2.03, 1.4, 1.1, .1, GLASS);
    arm.box(0, 4.2, -14, .1, .1, 28.6, 0x3d3150, 0, -.17); arm.box(0, 4.6, 6, .1, .1, 13, 0x3d3150, 0, .33);
    arm.box(0, -9, -27, .07, 18, .07, 0x3d3150); arm.box(0, -18.4, -27, 2.4, .2, 1.8, 0xb98a52); arm.box(0, -17.5, -27, 2, 1.6, 1.4, 0xd9633a);
    const b = base.mesh(M, false), a = arm.mesh(M, false); b.position.set(74, -6, -70); a.position.set(74, 50.5, -70); scene.add(b, a);
    World.tick.push(t => { a.rotation.y = 2.4 + Math.sin(t * .045) * 1.1; });
  }

  /* ----- hills, lower town, cypresses, sea ----- */
  const h2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
  const fbm = (x, z) => vn(x, z) * .52 + vn(x * 2.1 + 7, z * 2.1) * .27 + vn(x * 4.3, z * 4.3 + 3) * .14 + vn(x * 8.7, z * 8.7) * .07;
  const land = (x, z) => {
    const r = Math.hypot(x, z), west = smooth(.1, .8, -x / r);
    return -.2 - smooth(84, 190, r) * 30 + smooth(140, 380, r) * (fbm(x * .009, z * .009) * 78 - 18) * (1 - west) + smooth(330, 600, r) * fbm(x * .006 + 4, z * .006) * 90 * (1 - west) - west * smooth(130, 300, r) * 22;
  };
  {
    const A = 128, RR = [40, 60, 78, 90, 104, 120, 138, 158, 180, 205, 232, 262, 295, 330, 370, 415, 465, 520, 580, 650, 730], p = [], c = [], ix = [], col = new THREE.Color(), pal = [0x7d9c4c, 0xa9ad55, 0xe2c069, 0x8fae55, 0xc9b45e, 0x678a45];
    RR.forEach(r => { for (let k = 0; k <= A; k++) { const a = k / A * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; p.push(x, land(x, z), z); col.setHex(r < 95 ? 0xb9ab6e : pal[Math.floor(vn(x * .022 + 50, z * .022) * 5.99)]).multiplyScalar(.9 + vn(x * .06, z * .06) * .2); c.push(col.r, col.g, col.b); } });
    for (let q = 0; q < RR.length - 1; q++) for (let k = 0; k < A; k++) { const a = q * (A + 1) + k, b = a + A + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, M));
    const sea = new THREE.Mesh(new THREE.CircleGeometry(880, 64), new THREE.ShaderMaterial({ uniforms: { t: uTime, sun: { value: SUN_DIR }, fog: { value: new THREE.Color(0xf3d9b8) } }, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: `
varying vec3 w;uniform float t;uniform vec3 sun,fog;
void main(){vec2 p=w.xz*.09;float a=sin(p.x*1.3+p.y*.7+t*.5)+sin(p.x*-.6+p.y*1.7-t*.4)+sin(p.x*2.3-p.y*1.1+t*.7)*.6;
  vec3 c=mix(vec3(.02,.17,.33),vec3(.05,.33,.45),smoothstep(-.4,.5,a));c=mix(c,vec3(.75,.85,.8),smoothstep(1.75,1.95,a)*.7);
  vec3 v=normalize(w-cameraPosition);float g=pow(max(dot(reflect(v,vec3(0.,1.,0.)),sun),0.),40.);c+=vec3(1.6,1.1,.6)*g*step(.3,a);
  float d=distance(w,cameraPosition);c=mix(c,fog,smoothstep(120.,800.,d)*.85);gl_FragColor=vec4(c,1.);}` }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -36; scene.add(sea);
  }
  {
    const B = new Bake();
    for (let k = 0; k < 74; k++) { // the town below the square
      const a = k * 2.39996, r = 88 + (k % 9) * 7.5 + rr(-2, 2), x = Math.sin(a) * r, z = Math.cos(a) * r, y = land(x, z); if (y < -33) continue;
      const w = rr(6, 10), d = rr(6, 9), h = rr(5, 11); B.at(x, y - 2, z, rr(0, TAU));
      B.box(0, h / 2 + 1, 0, w, h + 2, d, rp(PLASTER)); B.put(roofG, 0, h + 2, 0, w + .8, rr(1.5, 2.6), d + .9, rp(TILE));
      for (const s of [-1, 1]) for (let q = 0; q < 3; q++) B.box((q - 1) * w * .3, h - .6, s * d / 2, .9, 1.4, .12, R() < .2 ? [2.2, 1.4, .6] : GLASS);
    }
    for (let k = 0; k < 9; k++) { const a = rr(-.9, 2.8), r = rr(230, 390), x = Math.sin(a) * r, z = Math.cos(a) * r, y = land(x, z); B.at(x, y - 1, z, rr(0, 3)); B.box(0, 4, 0, 15, 8, 10, rp(PLASTER)); B.put(roofG, 0, 8, 0, 16.5, 3.4, 11.6, rp(TILE)); B.box(9, 6, 0, 6, 12, 6, 0xd4aa80); B.put(cone8, 9, 13.2, 0, 4.8, 2.6, 4.8, rp(TILE)); }
    scene.add(B.mesh(M, false));
    // cypresses and umbrella pines
    const cy = new Bake(), pi = new Bake();
    cy.cyl(0, .5, 0, .12, .16, 1, 0x6e4a35, 5); cy.put(new THREE.SphereGeometry(1, 8, 9), 0, 4.6, 0, .95, 4.1, .95, 0x3e6b45);
    pi.cyl(0, 3, 0, .2, .34, 6, 0x8a5b3f, 6); for (const [x, y, z, s] of [[0, 6.9, 0, 2.7], [1.5, 6.5, .6, 1.8], [-1.4, 6.6, -.7, 1.9]]) pi.put(blob, x, y, z, s, s * .42, s, 0x5c8a4a);
    const plant = (geo, list) => { const m = new THREE.InstancedMesh(geo, M, list.length), o = new THREE.Object3D(); list.forEach(([x, z, s], k) => { o.position.set(x, land(x, z) - .3, z); o.scale.setScalar(s); o.rotation.y = k; o.updateMatrix(); m.setMatrixAt(k, o.matrix); }); m.frustumCulled = false; scene.add(m); };
    const L1 = [], L2 = [];
    for (let k = 0; k < 900 && L1.length < 330; k++) { const a = rr(0, TAU), r = 84 + Math.pow(R(), 1.5) * 330, x = Math.sin(a) * r, z = Math.cos(a) * r; if (land(x, z) > -32 && (vn(x * .03, z * .03) > .52 || r < 120)) L1.push([x, z, rr(.8, 1.7)]); }
    for (let k = 0; k < 400 && L2.length < 80; k++) { const a = rr(0, TAU), r = rr(95, 260), x = Math.sin(a) * r, z = Math.cos(a) * r; if (land(x, z) > -33) L2.push([x, z, rr(1, 1.7)]); }
    plant(cy.geo(), L1); plant(pi.geo(), L2);
  }
  scene.add(statics.mesh(M));

  /* ----- flags on the towers ----- */
  {
    const fm = toon({ side: THREE.DoubleSide });
    fm.onBeforeCompile = s => { s.uniforms.uT = uTime; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position;float fw=position.x*.42;transformed.z+=sin(position.x*1.7-uT*5.)*fw;transformed.y+=sin(position.x*1.1-uT*3.6)*fw*.3;'); };
    for (const [x, y, z, col] of flags) {
      const B = new Bake(), G = new THREE.PlaneGeometry(3.6, .72, 12, 1); G.translate(1.8, 0, 0);
      [col, 0xfff2d8, col].forEach((c, k) => B.put(G, 0, (1 - k) * .72, 0, 1, 1, 1, c));
      const m = B.mesh(fm, false, false); m.position.set(x, y, z); m.rotation.y = -.5; scene.add(m);
    }
  }

  /* ----- swallows ----- */
  {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, 0, 0, .5, -1.3, 0, .35, 0, 0, -.5, 1.3, 0, .35, 0, 0, .5], 3));
    const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x2b2350, side: THREE.DoubleSide }), 14), o = new THREE.Object3D(); m.frustumCulled = false; scene.add(m);
    World.tick.push(t => { for (let k = 0; k < 14; k++) { const a = t * (.16 + k % 3 * .03) + k * 1.7, r = 26 + k % 5 * 9; o.position.set(Math.cos(a) * r + (k % 2 ? 22 : -22), 34 + k % 4 * 4 + Math.sin(t * .6 + k) * 3, Math.sin(a) * r - 20); o.rotation.set(0, -a - Math.PI, Math.sin(t * 9 + k) * .55); o.scale.set(.8, 1, .8); o.updateMatrix(); m.setMatrixAt(k, o.matrix); } m.instanceMatrix.needsUpdate = true; });
  }

  /* ----- sky ----- */
  {
    const C = h => new THREE.Color(h);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(850, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { t: uTime, sun: { value: SUN_DIR }, a: { value: C(0xf6dcb6) }, b: { value: C(0x9fd4ea) }, c: { value: C(0x3f8fdc) } },
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}',
      fragmentShader: `varying vec3 d;uniform float t;uniform vec3 sun,a,b,c;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
float F(vec2 p){float s=0.,k=.5;for(int i=0;i<5;i++){s+=n(p)*k;p=p*2.07+vec2(3.1,1.7);k*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);
  vec3 q=mix(a,b,smoothstep(.0,.24,y));q=mix(q,c,smoothstep(.16,.8,y));
  float s=max(dot(v,sun),0.);q+=vec3(1.,.7,.36)*(pow(s,5.)*.16+pow(s,40.)*.3);q=mix(q,vec3(7.,5.8,3.8),smoothstep(.9984,.9990,s));
  vec2 p=v.xz/(y+.16)*1.15+vec2(t*.004,0.);float m=F(p),m2=F(p+sun.xz*.1);
  float cov=smoothstep(.535,.575,m)*smoothstep(.015,.12,v.y),l=clamp((m-m2)*7.+.62,0.,1.);
  l=smoothstep(.3,.36,l)*.55+smoothstep(.62,.68,l)*.45;
  q=mix(q,mix(vec3(.62,.6,.78),vec3(1.12,1.03,.93),l),cov*.94);
  gl_FragColor=vec4(q,1.);}` }));
    sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  }
}
