'use strict';
/* Rendering: toon light, ink outlines, glow and colour grading. */

THREE.ColorManagement.legacyMode = false;

const renderer = new THREE.WebGLRenderer({ antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.LinearEncoding; // the "comp" pass does the final conversion
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const cv = renderer.domElement;
cv.id = 'cv';
document.body.prepend(cv);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(80, 1, .15, 900);
camera.rotation.order = 'YXZ';
scene.add(camera);

const SUN_DIR = V(-.52, .74, .43).normalize();
scene.fog = new THREE.Fog(0xf3d9b8, 70, 640);
scene.add(new THREE.HemisphereLight(0xa8c6ff, 0xd9a27c, .74));
const sun = new THREE.DirectionalLight(0xffedc9, 1.16);
sun.castShadow = true;
Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 10, far: 230 });
sun.shadow.bias = -.0005;
sun.shadow.normalBias = .05;
sun.position.copy(SUN_DIR).multiplyScalar(120);
scene.add(sun, sun.target);

/* ---------- materials ---------- */
const uTime = { value: 0 };
const toonRamp = (() => {
  const n = 256, a = new Uint8Array(n);
  for (let k = 0; k < n; k++) { const x = k / (n - 1) * 2 - 1; a[k] = 255 * (smooth(.02, .07, x) * .64 + smooth(.4, .46, x) * .36); }
  const t = new THREE.DataTexture(a, n, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
})();
const toon = (o = {}) => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp, ...o });

function canvasTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); }
  return t;
}

/* ---------- merging simple shapes into one coloured geometry ---------- */
const _bc = new THREE.Color(), _bm = new THREE.Matrix4(), _bm2 = new THREE.Matrix4(), _bn = new THREE.Matrix3(),
  _bv = V(), _bq = new THREE.Quaternion(), _be = new THREE.Euler(0, 0, 0, 'YXZ'), _bp = V(), _bs = V();
const BOX_G = new THREE.BoxGeometry(1, 1, 1), CYL_G = {};
class Bake {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.M = new THREE.Matrix4(); }
  at(x, y, z, ry = 0, rx = 0, rz = 0) { this.M.compose(_bp.set(x, y, z), _bq.setFromEuler(_be.set(rx, ry, rz)), _bs.set(1, 1, 1)); return this; }
  add(g, m, col) {
    const P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3;
    _bm2.copy(this.M); if (m) _bm2.multiply(m);
    _bn.getNormalMatrix(_bm2);
    let r, gg, bb;
    if (Array.isArray(col)) [r, gg, bb] = col; // linear values, even above 1 for lights
    else { _bc.setHex(col); r = _bc.r; gg = _bc.g; bb = _bc.b; }
    for (let k = 0; k < P.count; k++) {
      _bv.fromBufferAttribute(P, k).applyMatrix4(_bm2); this.p.push(_bv.x, _bv.y, _bv.z);
      _bv.fromBufferAttribute(N, k).applyMatrix3(_bn).normalize(); this.n.push(_bv.x, _bv.y, _bv.z);
      this.c.push(r, gg, bb);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k));
    else for (let k = 0; k < P.count; k++) this.i.push(b + k);
    return this;
  }
  put(g, x, y, z, sx, sy, sz, col, ry = 0, rx = 0, rz = 0) {
    return this.add(g, _bm.compose(_bp.set(x, y, z), _bq.setFromEuler(_be.set(rx, ry, rz)), _bs.set(sx, sy, sz)), col);
  }
  box(x, y, z, w, h, d, col, ry, rx, rz) { return this.put(BOX_G, x, y, z, w, h, d, col, ry, rx, rz); }
  cyl(x, y, z, rt, rb, h, col, seg = 12, ry, rx, rz) {
    const k = seg + ':' + (rt / Math.max(rb, 1e-4)).toFixed(3);
    const g = CYL_G[k] || (CYL_G[k] = new THREE.CylinderGeometry(rt / Math.max(rb, 1e-4), 1, 1, seg));
    return this.put(g, x, y, z, rb, h, rb, col, ry, rx, rz);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i);
    return g;
  }
  mesh(mat, cast = true, receive = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = cast; m.receiveShadow = receive; return m; }
}

/* ---------- full-screen passes ---------- */
const QUAL = {
  alta: { dpr: 1.6, msaa: 4, shadow: 2048, ao: 1, bloom: 1, fxaa: 1 },
  media: { dpr: 1.1, msaa: 4, shadow: 1536, ao: 0, bloom: 1, fxaa: 1 },
  bassa: { dpr: .8, msaa: 0, shadow: 1024, ao: 0, bloom: 0, fxaa: 1 }
};
const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsMesh = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const m = new THREE.Mesh(g); m.frustumCulled = false; fsScene.add(m); return m;
})();
const FS_V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fsMat = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, defines, vertexShader: FS_V, fragmentShader: 'precision highp float;varying vec2 u;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
function pass(mat, target) { fsMesh.material = mat; renderer.setRenderTarget(target); renderer.render(fsScene, fsCam); }

const brightMat = fsMat({ t: { value: null }, px: { value: new THREE.Vector2() } }, `
uniform sampler2D t;uniform vec2 px;
void main(){vec3 c=vec3(0.);
  for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=min(texture2D(t,u+o*px).rgb,vec3(14.));float l=max(s.r,max(s.g,s.b));c+=s*max(l-1.15,0.)/max(l,1e-4);}
  gl_FragColor=vec4(c*.25,1.);}`);
const downMat = fsMat({ t: { value: null }, px: { value: new THREE.Vector2() } }, `
uniform sampler2D t;uniform vec2 px;
void main(){gl_FragColor=vec4((texture2D(t,u+px*vec2(-1.,-1.)).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb+texture2D(t,u+px).rgb+texture2D(t,u).rgb*4.)*.125,1.);}`);
const upMat = fsMat({ t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } }, `
uniform sampler2D t,b;uniform vec2 px;
void main(){vec3 c=texture2D(t,u).rgb*4.;
  c+=(texture2D(t,u+px*vec2(1.,0.)).rgb+texture2D(t,u-px*vec2(1.,0.)).rgb+texture2D(t,u+px*vec2(0.,1.)).rgb+texture2D(t,u-px*vec2(0.,1.)).rgb)*2.;
  c+=texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb;
  gl_FragColor=vec4(c/16.+texture2D(b,u).rgb,1.);}`);

const comp = fsMat({
  tC: { value: null }, tD: { value: null }, tB: { value: null }, px: { value: new THREE.Vector2() },
  near: { value: .1 }, far: { value: 900 }, ang: { value: .001 }, lw: { value: 1 }, bloom: { value: 1 },
  hurt: { value: 0 }, low: { value: 0 }, grey: { value: 0 }, expo: { value: 1 }
}, `
uniform sampler2D tC,tD,tB;uniform vec2 px;uniform float near,far,ang,lw,bloom,hurt,low,grey,expo;
float W(vec2 p){float d=texture2D(tD,p).x;return (far-d*(far-near))/(near*far);} // 1/distanza: varia in modo lineare sui piani
vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;
  float n=1.-.0576/(p-.52);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
void main(){
  vec3 c=texture2D(tC,u).rgb;
  vec2 e=px*lw;
  float w0=W(u),l=W(u-vec2(e.x,0.)),r=W(u+vec2(e.x,0.)),d=W(u-vec2(0.,e.y)),t=W(u+vec2(0.,e.y));
  float a=ang*lw,z=1./w0,zn=1./max(w0,max(max(l,r),max(d,t)));
  vec2 lap=abs(vec2(l+r,d+t)-2.*w0)/w0;
  vec2 tn=vec2(r-l,t-d)/(2.*w0*a);
  vec2 cr=lap/a/(1.+tn*tn);
  float sil=smoothstep(.03,.09,max(lap.x,lap.y))*(1.-smoothstep(60.,330.,zn));
  float crease=smoothstep(.55,1.15,max(cr.x,cr.y))*(1.-smoothstep(18.,75.,z))*.62;
  float line=max(sil,crease);
  #ifdef AO
  float rad=clamp(.6*w0/ang,4.,110.),ao=0.;
  float rot=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*1.5708;
  for(int i=0;i<8;i++){float f=(float(i)+.6)/8.,an=rot+float(i)*2.39996;vec2 o=vec2(cos(an),sin(an))*rad*f;
    float A=W(u+o*px),B=W(u-o*px),k=f*rad*ang;
    float m=max(abs(A-w0),abs(B-w0))/w0;
    ao+=clamp((A+B-2.*w0)/w0/k*.75,0.,1.)*(1.-smoothstep(.5*w0,1.1*w0,m));}
  ao=min(ao/8.*1.5,.75)*(1.-smoothstep(50.,140.,z));
  c*=mix(vec3(1.),vec3(.42,.3,.5),ao);
  #endif
  c=mix(c,c*.1+vec3(.022,.009,.04),line*.92);
  #ifdef BLOOM
  c+=texture2D(tB,u).rgb*bloom;
  #endif
  c=tone(c*expo);
  float L=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(L),c,1.14-grey*.95);
  c=max(c,0.);
  c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  c=mix(c,c*c*(3.-2.*c),.16);
  vec2 q=u-.5;float v=dot(q,q);
  c*=1.-v*.32;
  float edge=smoothstep(.14,.5,v+.06);
  c=mix(c,vec3(.78,.08,.1),edge*clamp(hurt+low*.35,0.,.75));
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`);

const fxaa = fsMat({ t: { value: null }, px: { value: new THREE.Vector2() } }, `
uniform sampler2D t;uniform vec2 px;
void main(){vec4 m=texture2D(t,u);
  float a=texture2D(t,u+px*vec2(-1.,-1.)).a,b=texture2D(t,u+px*vec2(1.,-1.)).a,c=texture2D(t,u+px*vec2(-1.,1.)).a,d=texture2D(t,u+px).a;
  float lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));
  if(hi-lo<max(.04,hi*.12)){gl_FragColor=vec4(m.rgb,1.);return;}
  vec2 k=vec2(-((a+b)-(c+d)),(a+c)-(b+d));
  float q=max((a+b+c+d)*.03125,.0078125),s=1./(min(abs(k.x),abs(k.y))+q);
  k=clamp(k*s,-8.,8.)*px;
  vec4 A=.5*(texture2D(t,u+k*(-.16667))+texture2D(t,u+k*.16667));
  vec4 B=A*.5+.25*(texture2D(t,u-k*.5)+texture2D(t,u+k*.5));
  gl_FragColor=vec4((B.a<lo||B.a>hi)?A.rgb:B.rgb,1.);}`);

const GFX = { q: null, rt: null, out: null, dn: [], up: [], scale: 1, w: 0, h: 0 };
function setupTargets() {
  const q = GFX.q = QUAL[SET.quality] || QUAL.alta;
  const dpr = Math.min(window.devicePixelRatio || 1, q.dpr) * GFX.scale;
  const W = Math.max(2, Math.round(innerWidth * dpr)), H = Math.max(2, Math.round(innerHeight * dpr));
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  GFX.w = W; GFX.h = H;
  [GFX.rt, GFX.out, ...GFX.dn, ...GFX.up].forEach(t => { if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } });
  GFX.rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: q.msaa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
  GFX.out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  GFX.dn = []; GFX.up = [];
  if (q.bloom) for (let k = 0, w = W >> 1, h = H >> 1; k < 5; k++, w >>= 1, h >>= 1) {
    const mk = () => new THREE.WebGLRenderTarget(Math.max(2, w), Math.max(2, h), { type: THREE.HalfFloatType, depthBuffer: false });
    GFX.dn.push(mk()); if (k < 4) GFX.up.push(mk());
  }
  comp.defines = {}; if (q.ao) comp.defines.AO = 1; if (q.bloom) comp.defines.BLOOM = 1; comp.needsUpdate = true;
  if (sun.shadow.mapSize.x !== q.shadow) { sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', setupTargets);

function drawFrame() {
  const { rt, out, dn, up, q, w, h } = GFX;
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  if (q.bloom) {
    brightMat.uniforms.t.value = rt.texture; brightMat.uniforms.px.value.set(1 / w, 1 / h); pass(brightMat, dn[0]);
    for (let k = 1; k < dn.length; k++) { downMat.uniforms.t.value = dn[k - 1].texture; downMat.uniforms.px.value.set(1 / dn[k - 1].width, 1 / dn[k - 1].height); pass(downMat, dn[k]); }
    let prev = dn[dn.length - 1];
    for (let k = up.length - 1; k >= 0; k--) { upMat.uniforms.t.value = prev.texture; upMat.uniforms.b.value = dn[k].texture; upMat.uniforms.px.value.set(1 / prev.width, 1 / prev.height); pass(upMat, up[k]); prev = up[k]; }
    comp.uniforms.tB.value = up[0].texture;
  }
  const c = comp.uniforms;
  c.tC.value = rt.texture; c.tD.value = rt.depthTexture; c.px.value.set(1 / w, 1 / h);
  c.near.value = camera.near; c.far.value = camera.far;
  c.ang.value = 2 * Math.tan(camera.fov * Math.PI / 360) / h;
  c.lw.value = Math.max(1, h / 1000);
  c.bloom.value = .2;
  if (q.fxaa) { pass(comp, out); fxaa.uniforms.t.value = out.texture; fxaa.uniforms.px.value.set(1 / w, 1 / h); pass(fxaa, null); }
  else pass(comp, null);
}

/* If the computer struggles, the resolution drops by itself instead of stuttering. */
const PERF = { acc: 0, n: 0, cool: 3 };
function watchPerf(dtRaw) {
  if (document.hidden || !document.hasFocus() || dtRaw > .25) return; // in the background the browser slows down on purpose
  PERF.acc += dtRaw; PERF.n++; PERF.cool -= dtRaw;
  if (PERF.acc < 1.5) return;
  const ms = PERF.acc / PERF.n * 1000; PERF.acc = PERF.n = 0;
  if (PERF.cool > 0) return;
  if (ms > 24 && GFX.scale > .55) { GFX.scale = Math.max(.55, GFX.scale * .84); setupTargets(); PERF.cool = 2; }
}
