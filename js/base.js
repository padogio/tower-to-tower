'use strict';
/* Constants, maths and settings used by every other file. */

const CELL = 5, LVL = 4, HALF = 8, MAXL = 11, EDGE = HALF * CELL; // 16x16 grid of 5 m cells, 4 m levels
const TAU = Math.PI * 2;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wrapA = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = id => document.getElementById(id);

// repeatable random numbers: the square looks the same in every match
function seeded(s) {
  return () => {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- controls and settings ---------- */
const ACTIONS = {
  fwd: ['Forward', 'KeyW'], left: ['Left', 'KeyA'], back: ['Back', 'KeyS'], right: ['Right', 'KeyD'],
  jump: ['Jump', 'Space'], sprint: ['Sprint', 'ShiftLeft'], crouch: ['Crouch / slide', 'KeyX'], // not Ctrl: Ctrl+W closes the browser tab
  wall: ['Wall', 'KeyQ'], ramp: ['Ramp', 'KeyE'], floor: ['Floor', 'KeyC'], cone: ['Roof', 'KeyV'],
  edit: ['Edit piece', 'KeyG'], reload: ['Reload / rotate', 'KeyR'],
  w0: ['Hammer', 'Digit1'], w1: ['Nail gun', 'Digit2'], w2: ['Pump gun', 'Digit3'], w3: ['Rivet gun', 'Digit4']
};
const DIFFS = ['facile', 'normale', 'difficile', 'esperto'];
const SET = {
  me: 'mason', foe: 'volt', mode: 'duello', diff: 'normale', goal: 5, sens: 1, ads: .7, fov: 80, quality: 'alta', vol: .7,
  invert: false, release: true, quick: false, keys: Object.fromEntries(Object.entries(ACTIONS).map(([k, v]) => [k, v[1]]))
};
const SAVE_KEY = 'torre-a-torre-2';
function applySettings(o) {
  if (!o || typeof o !== 'object') return;
  for (const k in SET) {
    if (k === 'keys') { if (o.keys) for (const a in SET.keys) if (typeof o.keys[a] === 'string') SET.keys[a] = o.keys[a]; }
    else if (typeof o[k] === typeof SET[k]) SET[k] = o[k];
  }
  if (o.keys && !o.keys.sprint) { // saved before sprinting existed: no two actions on the same key
    const k = SET.keys, free = () => ['ShiftLeft', 'KeyX', 'KeyZ', 'KeyB', 'KeyH'].find(c => !Object.values(k).includes(c)); k.sprint = ''; if (k.crouch === 'ShiftLeft') k.crouch = ''; k.sprint = free(); k.crouch = k.crouch || free();
  }
  if (!DIFFS.includes(SET.diff)) SET.diff = 'normale';
}
try {
  const old = JSON.parse(localStorage.getItem('torre1v1') || 'null'); // preferences saved by the first version
  if (old) applySettings({ diff: old.diff, sens: old.sens });
  applySettings(JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'));
} catch (_) { /* browser storage not available */ }
function saveSettings() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SET)); } catch (_) { /* nothing */ } }

function keyLabel(code) {
  if (!code) return '—';
  const M = { Space: 'Space', ShiftLeft: 'L Shift', ShiftRight: 'R Shift', ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', Tab: 'Tab', CapsLock: 'Caps Lock', Enter: 'Enter', Backspace: 'Backspace', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Mouse1: 'Middle click', Mouse3: 'Mouse 4', Mouse4: 'Mouse 5' };
  return M[code] || code.replace(/^Key|^Digit/, '').replace('Numpad', 'Num ');
}

/* ---------- 3D check ---------- */
const CAN3D = (() => { try { return !!(window.THREE && document.createElement('canvas').getContext('webgl2')); } catch (_) { return false; } })();
if (!CAN3D) {
  document.getElementById('broken').hidden = false;
  document.getElementById('menu').hidden = true;
  throw new Error('WebGL 2 or three.js is not available');
}
