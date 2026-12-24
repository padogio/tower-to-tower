'use strict';
/* Screens, settings and in-game HUD. */

const ICON = {
  w0: '<svg viewBox="0 0 64 32"><path d="M4 25 40 11l2 5L6 30z"/><path d="m36 5 11-4 9 20-11 5z"/></svg>',
  w1: '<svg viewBox="0 0 64 32"><path d="M2 11h9V8h26v3h20v6H38v3h-5l2 10h-7l-2-10h-6l-3 8h-6l2-9H2z"/></svg>',
  w2: '<svg viewBox="0 0 64 32"><path d="m2 14 12-4h17V8h31v4H34v2h24v5H31l-4 2H17l-4 7H6l3-8H2z"/></svg>',
  w3: '<svg viewBox="0 0 64 32"><path d="M10 8h32v4h11v5H42v3h-9a7.5 7.5 0 1 1-13 0h-3l-3 9H7l3-10z"/></svg>',
  wall: '<svg viewBox="0 0 32 32"><path d="M3 5h12v6H3zM17 5h12v6H17zM3 13h5v6H3zM10 13h12v6H10zM24 13h5v6h-5zM3 21h12v6H3zM17 21h12v6H17z"/></svg>',
  ramp: '<svg viewBox="0 0 32 32"><path d="M3 27 29 6v21z"/></svg>', floor: '<svg viewBox="0 0 32 32"><path d="m3 20 9-9h17l-9 9zM3 22h17v3H3zM22 21l7-7v3l-7 7z"/></svg>', cone: '<svg viewBox="0 0 32 32"><path d="M16 6 31 23H1zM3 25h26v2H3z"/></svg>'
};

const UI = (() => {
  const v = new THREE.Vector3(), cache = {}, set = (id, val) => { if (cache[id] !== val) { cache[id] = val; $(id).textContent = val; } };
  const css = (id, p, val) => { const k = id + p; if (cache[k] !== val) { cache[k] = val; $(id).style.setProperty(p, val); } };
  let markT = 0, foeT = 0, banT = 0, dirT = 0, dirA = 0, tipT = 0, back = 'main', cap = null;
  const toScreen = p => { v.copy(p).project(camera); return v.z < 1 ? [(v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight] : null; };

  /* ----- HUD ----- */
  $('weps').innerHTML = WEAPONS.map((w, k) => `<div class="slot" id="s${k}"><b id="k${k}"></b>${ICON['w' + k]}<span>${w.name}</span></div>`).join('');
  $('blds').innerHTML = Object.keys(BUILD_NAMES).map(k => `<div class="slot b" id="b_${k}"><b id="kb_${k}"></b>${ICON[k]}<span>${BUILD_NAMES[k]}</span></div>`).join('');
  function labels() { for (let k = 0; k < 4; k++) $('k' + k).textContent = keyLabel(SET.keys['w' + k]); for (const k in BUILD_NAMES) $('kb_' + k).textContent = keyLabel(SET.keys[k]); }
  function score() { const pip = (n, c) => SET.goal > 10 ? '' : Array.from({ length: SET.goal }, (_, k) => `<i class="${k < n ? c : ''}"></i>`).join(''); $('pMe').innerHTML = pip(Game.score.me, 'on'); $('pBot').innerHTML = pip(Game.score.bot, 'on'); $('nMe').textContent = Game.score.me; $('nBot').textContent = Game.score.bot; $('rnd').textContent = Game.mode === 'duello' ? 'Round ' + Game.round : 'Training'; $('score').classList.toggle('train', Game.mode !== 'duello'); }
  function banner(a, b = '', t = 1.6, cls = '') { const e = $('ban'); e.className = 'on ' + cls; e.innerHTML = ''; const h = document.createElement('strong'); h.textContent = a; e.append(h); if (b) { const s = document.createElement('span'); s.textContent = b; e.append(s); } banT = t; }
  function tip(t, s = 1.3) { set('tip', t); $('tip').classList.add('on'); tipT = s; }
  function pop(text, at, cls) { const s = toScreen(at); if (!s) return; const d = document.createElement('div'); d.className = 'num ' + cls; d.textContent = text; d.style.left = s[0] + rnd(-16, 16) + 'px'; d.style.top = s[1] - 14 + 'px'; $('nums').append(d); setTimeout(() => d.remove(), 750); }
  function hit(d, head, shield, at, kill) { pop(d, at, head ? 'head' : shield ? 'sh' : ''); const m = $('mark'); m.className = 'on' + (kill ? ' kill' : head ? ' head' : ''); markT = kill ? .35 : .13; foeT = 3; Sfx.ui(head ? 'head' : 'hit'); }
  function hurtBy(by, d) { comp.uniforms.hurt.value = Math.min(.7, comp.uniforms.hurt.value + .2 + d * .006); Sfx.ui('hurt', .8); const m = Game.me; dirA = Math.atan2(-(by.pos.x - m.pos.x), -(by.pos.z - m.pos.z)) - m.yaw; dirT = 1; Cam.shake = Math.min(1, Cam.shake + d * .012); }

  function frame(dt) {
    const m = Game.me, f = Game.bot, w = WEAPONS[m.weapon], bl = m.build || (m.edit && 'edit');
    if (cache.live !== m.alive) { cache.live = m.alive; $('hud').classList.toggle('dead', !m.alive); }
    set('tSh', Math.ceil(m.sh)); set('tHp', Math.ceil(m.hp)); css('bSh', 'width', m.sh + '%'); css('bHp', 'width', m.hp + '%');
    const en = m.energy < 99.5; if (cache.en !== en) { cache.en = en; $('en').classList.toggle('on', en); } if (en) css('bEn', 'width', m.energy.toFixed(1) + '%');
    const q = Game.look; if (cache.pz !== !!q) { cache.pz = !!q; $('pz').className = q ? 'on' : ''; } if (q) { css('bPz', 'width', (q.hp / q.max * 100).toFixed(1) + '%'); set('tPz', Math.ceil(q.hp)); }
    for (let k = 0; k < 4; k++) { const on = !bl && m.weapon === k; if (cache['s' + k] !== on) { cache['s' + k] = on; $('s' + k).classList.toggle('on', on); } }
    for (const k in BUILD_NAMES) { const on = m.build === k; if (cache['b' + k] !== on) { cache['b' + k] = on; $('b_' + k).classList.toggle('on', on); } }
    set('ammo', w.melee ? '' : m.reload > 0 && !w.shells ? '…' : m.ammo[m.weapon]); set('mag', w.melee ? '' : '/ ' + w.mag);
    const h = GFX.h ? innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360) : 600, gap = bl ? 0 : w.melee ? 7 : clamp(Math.tan(curSpread(m)) * h, 3, 130);
    css('cross', '--g', gap.toFixed(1) + 'px'); const cls = bl ? 'dot' : m.weapon === 2 ? 'ring' : 'bars'; const c2 = cls + (Game.aimAt === 'foe' ? ' foe' : Game.aimAt === 'block' ? ' block' : ''); if (cache.cr !== c2) { cache.cr = c2; $('cross').className = c2; }
    if (markT > 0) { markT -= dt; if (markT <= 0) $('mark').className = ''; }
    if (banT > 0) { banT -= dt; if (banT <= 0) $('ban').className = ''; }
    if (tipT > 0) { tipT -= dt; if (tipT <= 0) $('tip').classList.remove('on'); }
    const u = comp.uniforms; u.hurt.value = damp(u.hurt.value, 0, 5, dt); u.low.value = damp(u.low.value, m.alive && m.sh <= 0 && m.hp < 40 ? 1 : 0, 4, dt); u.grey.value = damp(u.grey.value, m.alive ? 0 : 1, 3, dt);
    dirT = Math.max(0, dirT - dt * 1.1); css('dir', 'opacity', dirT.toFixed(2)); if (dirT > 0) css('dir', 'transform', `translate(-50%,-50%) rotate(${(-dirA * 57.3).toFixed(1)}deg)`);
    foeT -= dt; const s = foeT > 0 && f.alive ? toScreen(v2.copy(f.fig.headPos).setY(f.fig.headPos.y + .42)) : null; css('foe', 'display', s ? 'block' : 'none'); if (s) { css('foe', 'transform', `translate(${s[0].toFixed(0)}px,${s[1].toFixed(0)}px) translate(-50%,-100%)`); css('fSh', 'width', f.sh / 2 + '%'); css('fHp', 'width', f.hp / 2 + '%'); }
  }
  const v2 = new THREE.Vector3();

  /* ----- menu ----- */
  function view(n) { document.querySelectorAll('#menu [data-view]').forEach(e => { e.hidden = e.dataset.view !== n; }); $('menu').hidden = false; $('menu').dataset.on = n; $('panel').scrollTop = 0; }
  function hideMenu() { $('menu').hidden = true; }
  const seg = (id, key, after) => { const e = $(id), paint = () => e.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v) === String(SET[key]))); e.addEventListener('click', q => { const b = q.target.closest('button'); if (!b) return; SET[key] = typeof SET[key] === 'number' ? +b.dataset.v : b.dataset.v; paint(); saveSettings(); Sfx.init(); Sfx.ui('click'); if (after) after(); }); paint(); };
  const modeRows = () => { const d = SET.mode === 'duello'; $('rowDiff').hidden = $('rowGoal').hidden = !d; $('modeNote').textContent = d ? `Eliminate ${CAST[SET.foe].name} to win the round. Builds are cleared between rounds.` : 'A target that never shoots back. Good for learning ramps and edits.'; };
  seg('segMode', 'mode', modeRows); seg('segDiff', 'diff'); seg('segGoal', 'goal'); seg('segQ', 'quality', () => { GFX.scale = 1; setupTargets(); }); modeRows();
  /* ----- characters ----- */
  const PL = [['whoMe', 'me', 'hMe'], ['whoBot', 'foe', 'hBot']];
  function names() { for (const [id, k, h] of PL) { const e = $(id); e.querySelector('strong').textContent = $(h).textContent = CAST[SET[k]].name; e.querySelector('span').innerHTML = Object.keys(CAST).map(c => `<i class="${c === SET[k] ? 'on' : ''}"></i>`).join(''); } modeRows(); }
  $('cast').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.w, K = Object.keys(CAST), a = k === 'me' ? Game.me : Game.bot; SET[k] = K[(K.indexOf(SET[k]) + +b.dataset.s + K.length) % K.length]; a.wear(SET[k]); FX.dust(a.pos, 9); saveSettings(); names(); Sfx.init(); Sfx.ui('click'); });
  function plates() { // the plates follow the fighters' feet, without covering the panel or each other
    if ($('menu').hidden || $('menu').dataset.on !== 'main') return;
    const t = $('tower').getBoundingClientRect(), wide = innerWidth > 640, [a, b] = PL.map(([id], n) => { const e = $(id), p = (n ? Game.bot : Game.me).pos, s = toScreen(v2.set(p.x, 0, p.z)) || [innerWidth / 2, innerHeight]; return { e, x: s[0], y: s[1] + 18, w: e.offsetWidth, h: e.offsetHeight }; });
    const d = (a.w + b.w) / 2 + 10, lo = (wide ? t.right + 12 : 6) + a.w / 2, hi = innerWidth - 6 - b.w / 2, mid = (a.x + b.x) / 2, half = Math.max(d, b.x - a.x) / 2;
    a.x = Math.max(lo, Math.min(mid - half, hi - d)); b.x = Math.min(hi, Math.max(mid + half, a.x + d));
    a.y = b.y = wide ? Math.min(innerHeight - a.h - 12, Math.max(a.y, b.y)) : 20;
    if (hi - lo < d) { a.x = b.x = (lo - a.w / 2 + hi + b.w / 2) / 2; a.y -= a.h + 18; } // no room side by side: one above the other
    for (const q of [a, b]) css(q.e.id, 'transform', `translate(${(q.x - q.w / 2).toFixed(1)}px,${q.y.toFixed(1)}px)`);
  }
  names();
  const range = (id, key, f, after) => { const e = $(id), o = $(id + 'V'), p = () => { o.textContent = f(SET[key]); }; e.value = SET[key]; p(); e.addEventListener('input', () => { SET[key] = +e.value; p(); saveSettings(); if (after) after(); }); };
  range('rSens', 'sens', x => x.toFixed(2)); range('rAds', 'ads', x => x.toFixed(2)); range('rFov', 'fov', x => x + '°'); range('rVol', 'vol', x => Math.round(x * 100) + '%', () => Sfx.volume());
  for (const [id, k] of [['cInv', 'invert'], ['cRel', 'release'], ['cQuick', 'quick']]) { $(id).checked = SET[k]; $(id).addEventListener('change', e => { SET[k] = e.target.checked; saveSettings(); }); }
  function keysUI() { $('keys').innerHTML = Object.entries(ACTIONS).map(([a, [n]]) => `<div><span>${n}</span><button type="button" id="key_${a}" data-a="${a}">${keyLabel(SET.keys[a])}</button></div>`).join(''); $('keysMini').innerHTML = [['fwd', 'left', 'back', 'right'], ['jump'], ['sprint'], ['crouch'], ['wall', 'ramp', 'floor', 'cone'], ['edit'], ['reload'], ['w0', 'w1', 'w2', 'w3']].map((g, i) => `<li><span>${g.map(a => `<kbd>${keyLabel(SET.keys[a])}</kbd>`).join('')}</span>${['move', 'jump, climb onto ledges', 'sprint', 'crouch, slide while running', 'wall, ramp, floor, roof', 'edit the piece you’re aiming at', 'reload or rotate the ramp', 'hammer and guns'][i]}</li>`).join('') + '<li><span><kbd>Click</kbd><kbd>Right click</kbd></span>shoot or build, aim</li>'; labels(); }
  $('keys').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (cap) keysUI(); cap = b.dataset.a; const q = $('key_' + cap); q.textContent = 'Press a key'; q.classList.add('wait'); });
  function capture(code) { if (!cap) return false; if (code !== 'Escape') { const other = Object.keys(SET.keys).find(a => a !== cap && SET.keys[a] === code); if (other) SET.keys[other] = SET.keys[cap]; SET.keys[cap] = code; saveSettings(); } const a = cap; cap = null; keysUI(); $('key_' + a).focus(); return true; }
  $('keyReset').addEventListener('click', () => { for (const a in ACTIONS) SET.keys[a] = ACTIONS[a][1]; cap = null; saveSettings(); keysUI(); });
  for (const id of ['toSet1', 'toSet2']) $(id).addEventListener('click', () => { back = $('menu').dataset.on; view('settings'); });
  $('setBack').addEventListener('click', () => { cap = null; view(back); });
  keysUI();
  function results() {
    const s = Game.me.stats, win = Game.score.me > Game.score.bot, t = Math.round(Game.clock);
    $('endT').textContent = win ? 'You win' : CAST[SET.foe].name + ' wins'; $('endS').textContent = `${Game.score.me} to ${Game.score.bot} against ${CAST[SET.foe].name} on ${$('segDiff').querySelector(`[data-v=${SET.diff}]`).textContent}`;
    $('endG').innerHTML = [['Damage dealt', s.dmg], ['Accuracy', s.shots ? Math.round(s.hits / s.shots * 100) + '%' : '—'], ['Headshots', s.heads], ['Pieces built', s.built], ['Match time', Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    view('end');
  }
  return { frame, plates, score, banner, tip, pop, hit, hurt: hurtBy, view, hideMenu, capture, results, labels, get capturing() { return !!cap; } };
})();
