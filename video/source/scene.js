import * as THREE from 'three';
import { drawText, textWidth } from './font.js';

THREE.ColorManagement.enabled = false;
const W = 720, H = 1280, DUR = 32.1;

// ---------- palette ----------
const C = {
  navy: 0x1b2340, navy2: 0x2a3558, white: 0xeef4fd, light: 0xc9d8ee, blue: 0x9db8e6, steel: 0xaab6c8,
  yellow: 0xffc928, brown: 0x6b3f22, wood: 0x8a5634, cyan: 0x5fe3f2, green: 0x2f6b4f,
  violet: 0x9a6bff, ivory: 0xfff1d6, amber: 0xff9a2e, dark: 0x141a2e,
};
const css = (h) => '#' + h.toString(16).padStart(6, '0');
const HUD = { navy: '#141b33', navyA: 'rgba(20,27,51,0.92)', yellow: '#ffc928', cyan: '#5fe3f2', white: '#eef4fd',
  orange: '#ff8a3d', violet: '#b48cff', dim: '#5b6a93', green: '#7dffa8' };

// ---------- helpers ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const ease = (a, b, t) => smooth((t - a) / (b - a));
const backOut = (t) => { t = clamp(t); const s = 1.9; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
const fract = (x) => x - Math.floor(x);

// ---------- renderer / post ----------
const glCanvas = document.createElement('canvas');
glCanvas.width = W; glCanvas.height = H;
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.localClippingEnabled = true;

const rtColor = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtNormal = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
rtNormal.depthTexture = new THREE.DepthTexture(W, H);

const postMat = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms: { tColor: { value: rtColor.texture }, tNormal: { value: rtNormal.texture }, tDepth: { value: rtNormal.depthTexture },
    res: { value: new THREE.Vector2(W, H) }, near: { value: 1 }, far: { value: 200 }, flash: { value: 0 }, wipe: { value: 0 } },
  vertexShader: `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`,
  fragmentShader: `
    precision highp float;
    in vec2 vUv; out vec4 outColor;
    uniform sampler2D tColor, tNormal, tDepth; uniform vec2 res; uniform float near, far, flash, wipe;
    const float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
    float lin(vec2 uv){ float z = texture(tDepth, uv).x*2.-1.; return (2.*near*far)/(far+near-z*(far-near)); }
    void main(){
      vec2 px = 1./res;
      float d = lin(vUv); vec3 n = texture(tNormal, vUv).xyz*2.-1.;
      float de = 0., ne = 0.;
      vec2 offs[4] = vec2[4](vec2(2.,0.),vec2(-2.,0.),vec2(0.,2.),vec2(0.,-2.));
      for(int i=0;i<4;i++){
        vec2 u = vUv + offs[i]*px;
        float d2 = lin(u); vec3 n2 = texture(tNormal, u).xyz*2.-1.;
        de = max(de, (d2-d)/min(d,d2));
        ne = max(ne, 1.-dot(n,n2));
      }
      float edge = max(step(0.06, de), step(0.45, ne));
      vec3 c = texture(tColor, vUv).rgb;
      vec2 cell = floor(gl_FragCoord.xy/2.);
      int bi = int(mod(cell.x,4.)) + int(mod(cell.y,4.))*4;
      float th = B[bi]/16. - 0.47;
      float lv = 6.;
      c = floor(c*lv + 0.5 + th*0.95)/lv;
      c = mix(c, vec3(0.07,0.09,0.17), edge*0.92);
      // retro dissolve wipe: dither pattern swallows the frame
      float w = step(B[bi]/16., wipe);
      c = mix(c, mix(vec3(0.62,0.72,0.9), vec3(0.11,0.14,0.26), step(0.5, fract((cell.x+cell.y)*0.25))), w*0.85);
      c += flash*vec3(0.55,0.45,1.0);
      outColor = vec4(c,1.);
    }`,
  depthTest: false, depthWrite: false,
});
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// ---------- scene ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(C.navy);
const camera = new THREE.PerspectiveCamera(32, W / H, 1, 200);
postMat.uniforms.near.value = camera.near; postMat.uniforms.far.value = camera.far;

const gradTex = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 195, 195, 195, 255, 255, 255, 255, 255]), 3, 1);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;

scene.add(new THREE.AmbientLight(0xffffff, 0.5 * Math.PI));
const sun = new THREE.DirectionalLight(0xffffff, 0.56 * Math.PI); sun.position.set(12, 22, 14); scene.add(sun);
const uvLight = new THREE.PointLight(C.violet, 0, 6, 1.5); uvLight.position.set(0, 6.4, 0); scene.add(uvLight);

const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const opaqueMeshes = [];
const transpMeshes = [];

function toon(color, extra = {}) { return new THREE.MeshToonMaterial({ color, gradientMap: gradTex, ...extra }); }
function addMesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m);
  (mat.transparent ? transpMeshes : opaqueMeshes).push(m);
  return m;
}
// box by min/max extents
function boxMM(parent, x0, y0, z0, x1, y1, z1, mat) {
  return addMesh(parent, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}
function cyl(parent, r, h, mat, x, y, z, seg = 14) { return addMesh(parent, new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z); }

// floor (wood table)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), toon(C.wood)); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.01;
scene.add(floor); opaqueMeshes.push(floor);
// planks
for (let i = -12; i <= 12; i++) { const p = boxMM(scene, -200, -0.01, i * 8 - 0.12, 200, 0.0, i * 8 + 0.12, toon(C.brown)); }

// ---------- printer base (hollow chassis) ----------
const base = new THREE.Group(); scene.add(base);
const mWhite = toon(C.white), mLight = toon(C.light), mBlue = toon(C.blue), mYellow = toon(C.yellow),
  mNavy = toon(C.navy2), mDark = toon(C.dark), mSteel = toon(C.steel), mGreen = toon(C.green), mCyan = toon(C.cyan),
  mBrown = toon(C.brown);
boxMM(base, -5.5, 0, -5, 5.5, 0.4, 5, mLight);              // bottom
boxMM(base, -5.5, 0, 4.6, 5.5, 6, 5, mWhite);               // front wall
boxMM(base, -5.5, 0, -5, 5.5, 6, -4.6, mWhite);             // back wall
boxMM(base, -5.5, 0, -5, -5.1, 6, 5, mWhite);               // left wall
boxMM(base, 5.1, 0, -5, 5.5, 6, 5, mWhite);                 // right wall
boxMM(base, -5.5, 5.6, -5, -4.0, 6.0, 5, mWhite);           // deck bars
boxMM(base, 4.0, 5.6, -5, 5.5, 6.0, 5, mWhite);
boxMM(base, -4.0, 5.6, 3.0, 4.0, 6.0, 5, mWhite);
boxMM(base, -4.0, 5.6, -5, 4.0, 6.0, -3.0, mWhite);
boxMM(base, -5.6, 0, 4.9, 5.6, 0.5, 5.15, mBlue);           // foot stripe
boxMM(base, -5.6, 5.9, 4.9, 5.6, 6.1, 5.15, mYellow);       // top stripe
// front touch screen + buttons
boxMM(base, 1.6, 2.0, 4.95, 4.4, 4.2, 5.12, mDark);
const screenMat = new THREE.MeshBasicMaterial({ color: C.cyan });
boxMM(base, 1.8, 2.2, 5.08, 4.2, 4.0, 5.16, screenMat);
for (let i = 0; i < 3; i++) cyl(base, 0.22, 0.3, mYellow, -4.0 + i * 0.8, 1.6, 5.1).rotation.x = Math.PI / 2;
// vent slots
for (let i = 0; i < 7; i++) boxMM(base, -4.4 + i * 0.5, 3.0, 5.0, -4.15 + i * 0.5, 4.6, 5.14, mNavy);

// ---------- parts that assemble ----------
const parts = [];
function part(name, t, anchor, build) { const g = new THREE.Group(); scene.add(g); build(g); parts.push({ name, t, g, anchor }); return g; }

part('UV LED ARRAY', 4.3, [3.2, 1.8, 2.4], (g) => {
  boxMM(g, -3.7, 1.4, -2.7, 3.7, 1.65, 2.7, mGreen);
  const led = toon(C.yellow), ledTop = new THREE.MeshBasicMaterial({ color: C.violet });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const x = -3.0 + i * 1.2, z = -1.95 + j * 1.3;
    boxMM(g, x - 0.28, 1.65, z - 0.28, x + 0.28, 1.95, z + 0.28, led);
    boxMM(g, x - 0.16, 1.95, z - 0.16, x + 0.16, 2.05, z + 0.16, ledTop);
  }
  for (let i = 0; i < 3; i++) boxMM(g, -3.4 + i * 2.6, 1.65, 2.2, -2.6 + i * 2.6, 1.9, 2.55, mDark);
});
part('COLLIMATOR LENS', 4.9, [3.6, 3.7, 2.6], (g) => {
  boxMM(g, -3.85, 3.4, -2.85, 3.85, 3.7, 2.85, toon(0xbfefff));
  for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.6 + i * 0.6, 0.05, 4, 32), mCyan);
    r.rotation.x = Math.PI / 2; r.position.set(0, 3.72, 0); g.add(r); opaqueMeshes.push(r); }
  for (const [x, z] of [[-3.7, -2.7], [3.7, -2.7], [-3.7, 2.7], [3.7, 2.7]]) boxMM(g, x - 0.25, 0.4, z - 0.25, x + 0.25, 3.4, z + 0.25, mSteel);
});
// LCD with live mask texture
const lcdCanvas = document.createElement('canvas'); lcdCanvas.width = 140; lcdCanvas.height = 92;
const lcdCtx = lcdCanvas.getContext('2d');
const lcdTex = new THREE.CanvasTexture(lcdCanvas); lcdTex.magFilter = lcdTex.minFilter = THREE.NearestFilter;
const lcdMat = new THREE.MeshBasicMaterial({ map: lcdTex });
part('8K MONO LCD', 5.5, [-3.9, 5.95, 2.9], (g) => {
  boxMM(g, -4.0, 5.6, -3.0, 4.0, 5.95, 3.0, mDark);
  const scr = addMesh(g, new THREE.PlaneGeometry(7.0, 4.6), lcdMat, 0, 5.96, 0); scr.rotation.x = -Math.PI / 2;
  boxMM(g, 3.0, 5.6, 2.6, 3.9, 5.97, 2.95, mYellow); // ribbon connector
});
// Vat
let fepMesh, resinMesh, uvBeam;
part('RESIN VAT + FEP', 6.1, [4.3, 7.4, 3.2], (g) => {
  const wallMat = toon(C.light, { transparent: true, opacity: 0.38, depthWrite: false });
  boxMM(g, -4.3, 6.0, 3.0, 4.3, 7.7, 3.2, wallMat);
  boxMM(g, -4.3, 6.0, -3.2, 4.3, 7.7, -3.0, wallMat);
  boxMM(g, -4.3, 6.0, -3.0, -4.1, 7.7, 3.0, wallMat);
  boxMM(g, 4.1, 6.0, -3.0, 4.3, 7.7, 3.0, wallMat);
  // opaque rim + frame
  boxMM(g, -4.45, 7.7, -3.35, 4.45, 7.95, -3.0, mYellow); boxMM(g, -4.45, 7.7, 3.0, 4.45, 7.95, 3.35, mYellow);
  boxMM(g, -4.45, 7.7, -3.0, -4.1, 7.95, 3.0, mYellow); boxMM(g, 4.1, 7.7, -3.0, 4.45, 7.95, 3.0, mYellow);
  boxMM(g, -4.45, 6.0, -3.35, 4.45, 6.25, -3.0, mSteel); boxMM(g, -4.45, 6.0, 3.0, 4.45, 6.25, 3.35, mSteel);
  boxMM(g, -4.45, 6.0, -3.0, -4.1, 6.25, 3.0, mSteel); boxMM(g, 4.1, 6.0, -3.0, 4.45, 6.25, 3.0, mSteel);
  for (const s of [-1, 1]) cyl(g, 0.25, 0.4, mYellow, s * 4.75, 7.0, 0).rotation.z = Math.PI / 2; // thumb screws
  const fepGeo = new THREE.PlaneGeometry(8.2, 6.0, 40, 30); fepGeo.rotateX(-Math.PI / 2);
  fepMesh = addMesh(g, fepGeo, toon(0x9fe9f5, { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), 0, 6.06, 0);
  fepMesh.userData.base = fepGeo.attributes.position.array.slice();
});
part('DENTAL MODEL RESIN', 6.7, [-4.0, 6.9, 3.0], (g) => {
  resinMesh = boxMM(g, -4.1, 6.07, -3.0, 4.1, 7.0, 3.0, toon(C.ivory, { transparent: true, opacity: 0.55, depthWrite: false }));
  uvBeam = boxMM(g, -3.5, 6.07, -2.3, 3.5, 7.4, 2.3, new THREE.MeshBasicMaterial({ color: C.violet, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
});
part('Z AXIS + LEADSCREW', 7.3, [0.9, 12, -3.4], (g) => {
  boxMM(g, -1.0, 6.0, -5.0, 1.0, 18.0, -3.9, mWhite);
  boxMM(g, -1.0, 6.0, -3.95, -0.7, 18.0, -3.6, mSteel); boxMM(g, 0.7, 6.0, -3.95, 1.0, 18.0, -3.6, mSteel);
  const screw = cyl(g, 0.13, 11.6, mYellow, 0, 12.0, -3.4, 8);
  for (let i = 0; i < 28; i++) cyl(g, 0.2, 0.08, mYellow, 0, 6.4 + i * 0.4, -3.4, 8);
  boxMM(g, -0.6, 17.5, -3.8, 0.6, 18.0, -3.0, mNavy);
});
part('STEPPER MOTOR', 7.9, [1.3, 18.8, -4.0], (g) => {
  boxMM(g, -1.3, 18.0, -5.0, 1.3, 19.8, -2.8, mNavy);
  boxMM(g, -1.35, 19.8, -5.05, 1.35, 20.1, -2.75, mYellow);
  cyl(g, 0.4, 0.3, mYellow, 0, 20.25, -3.9);
});
// carriage + arm + plate (moves)
const carriage = new THREE.Group();
const modelGroup = new THREE.Group();
part('BUILD PLATE', 8.4, [3.6, 0.15, 2.3], (g) => {
  g.add(carriage);
  boxMM(carriage, -1.2, 1.3, -3.6, 1.2, 2.9, -2.6, mNavy);            // carriage block
  boxMM(carriage, -0.55, 1.9, -2.7, 0.55, 2.4, -0.4, mWhite);          // arm
  boxMM(carriage, -1.2, 0.3, -1.2, 1.2, 1.0, 1.2, mSteel);             // plate holder
  boxMM(carriage, -0.5, 1.0, -0.5, 0.5, 2.0, 0.5, mSteel);
  cyl(carriage, 0.45, 0.5, mYellow, 0, 2.6, 0);                       // knob
  cyl(carriage, 0.2, 0.6, mYellow, 1.6, 0.6, 0).rotation.z = Math.PI / 2;
  boxMM(carriage, -3.5, 0.0, -2.3, 3.5, 0.3, 2.3, toon(0xdfe6f0));      // plate (bottom at local y=0)
  boxMM(carriage, -3.55, 0.25, -2.35, 3.55, 0.32, 2.35, mYellow);
  carriage.add(modelGroup);
});

// ---------- dental models (hang upside-down under the plate) ----------
const modelMat = toon(C.ivory, { clippingPlanes: [clipPlane], side: THREE.DoubleSide });
const arches = [];
const crowns = [];
const ARCH = { Rx: 1.15, Rz: 1.25, b: 0.38, baseH: 0.85 };
function buildArch(cx, cz) {
  const sh = new THREE.Shape();
  const N = 24;
  for (let i = 0; i <= N; i++) { const th = -Math.PI / 2 + Math.PI * i / N; const x = cx + (ARCH.Rx + ARCH.b) * Math.sin(th), z = cz + (ARCH.Rz + ARCH.b) * Math.cos(th); i ? sh.lineTo(x, z) : sh.moveTo(x, z); }
  for (let i = N; i >= 0; i--) { const th = -Math.PI / 2 + Math.PI * i / N; sh.lineTo(cx + (ARCH.Rx - ARCH.b) * Math.sin(th), cz + (ARCH.Rz - ARCH.b) * Math.cos(th)); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: ARCH.baseH, bevelEnabled: false });
  geo.rotateX(Math.PI / 2);
  addMesh(modelGroup, geo, modelMat);
  const teeth = [];
  const spec = [[0.17, 1.05], [0.17, 1.0], [0.2, 1.3], [0.23, 1.05], [0.24, 1.0], [0.3, 0.95], [0.31, 0.9]];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const th = s * (8 + i * 11.8) * Math.PI / 180;
    const x = cx + ARCH.Rx * Math.sin(th), z = cz + ARCH.Rz * Math.cos(th);
    const [r, len] = spec[i];
    addMesh(modelGroup, new THREE.CylinderGeometry(r * 0.85, r, len, 10), modelMat, x, -ARCH.baseH - len / 2, z);
    const cap = addMesh(modelGroup, new THREE.SphereGeometry(r, 10, 6), modelMat, x, -ARCH.baseH - len, z); cap.scale.y = 0.6;
    teeth.push({ x, z, r, len });
  }
  arches.push({ cx, cz, teeth });
}
buildArch(-1.65, -1.05); buildArch(1.65, -1.05);
for (let i = 0; i < 6; i++) {
  const x = -2.75 + i * 1.1, z = 1.45;
  cyl(modelGroup, 0.05, 0.5, modelMat, x, -0.25, z, 6);
  cyl(modelGroup, 0.06, 0.5, modelMat, x + 0.18, -0.25, z, 6);
  addMesh(modelGroup, new THREE.CylinderGeometry(0.27, 0.31, 0.6, 12), modelMat, x, -0.8, z);
  const cap = addMesh(modelGroup, new THREE.SphereGeometry(0.31, 12, 6), modelMat, x, -1.1, z); cap.scale.y = 0.5;
  crowns.push({ x, z });
}
const PTOT = 2.4, LAYERS = 480;

// slice test in plate-local coords at depth d below plate
function inside(x, z, d) {
  for (const a of arches) {
    const dx = x - a.cx, dz = z - a.cz;
    if (d <= ARCH.baseH) {
      if (dz >= -0.02) {
        const eo = dx * dx / ((ARCH.Rx + ARCH.b) ** 2) + dz * dz / ((ARCH.Rz + ARCH.b) ** 2);
        const ei = dx * dx / ((ARCH.Rx - ARCH.b) ** 2) + dz * dz / ((ARCH.Rz - ARCH.b) ** 2);
        if (eo <= 1 && ei >= 1) return true;
      }
    } else for (const t of a.teeth) {
      const dd = d - ARCH.baseH; let rr = t.r;
      if (dd > t.len) { const k = (dd - t.len) / (0.6 * t.r); if (k > 1) continue; rr = t.r * Math.sqrt(1 - k * k); }
      if ((x - t.x) ** 2 + (z - t.z) ** 2 <= rr * rr) return true;
    }
  }
  for (const c of crowns) {
    const r2 = (x - c.x) ** 2 + (z - c.z) ** 2;
    if (d <= 0.5) { if (r2 < 0.012 || (x - c.x - 0.18) ** 2 + (z - c.z) ** 2 < 0.012) return true; }
    else if (d <= 1.1) { if (r2 <= 0.3 * 0.3) return true; }
    else { const k = (d - 1.1) / 0.155; if (k <= 1 && r2 <= 0.31 * 0.31 * (1 - k * k)) return true; }
  }
  return false;
}
function drawMask(ctx, x0, y0, w, h, cell, d, on, off) {
  const nx = Math.floor(w / cell), ny = Math.floor(h / cell);
  ctx.fillStyle = on;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px = -3.5 + 7.0 * (i + 0.5) / nx, pz = -2.3 + 4.6 * (j + 0.5) / ny;
    if (inside(px, pz, d)) ctx.fillRect(x0 + i * cell, y0 + j * cell, cell, cell);
    else if (off && ((i + j) % 2 === 0)) { ctx.fillStyle = off; ctx.fillRect(x0 + i * cell, y0 + j * cell, cell, cell); ctx.fillStyle = on; }
  }
}

// ---------- lid ----------
const lid = new THREE.Group(); scene.add(lid);
const lidMat = toon(C.amber, { transparent: true, opacity: 0.78, depthWrite: false });
boxMM(lid, -5.45, 6.1, 4.75, 5.45, 20.5, 4.95, lidMat); boxMM(lid, -5.45, 6.1, -4.95, 5.45, 20.5, -4.75, lidMat);
boxMM(lid, -5.45, 6.1, -4.75, -5.25, 20.5, 4.75, lidMat); boxMM(lid, 5.25, 6.1, -4.75, 5.45, 20.5, 4.75, lidMat);
boxMM(lid, -5.45, 20.5, -4.95, 5.45, 20.8, 4.95, toon(0xd86a1a));
boxMM(lid, -5.5, 6.0, -5.0, 5.5, 6.25, 5.0, toon(0xd86a1a)).scale.set(1, 1, 1);
boxMM(lid, -1.5, 20.8, -0.4, 1.5, 21.2, 0.4, mYellow);

// ---------- timeline / state ----------
const SEG = { title: [0, 3.2], lid: [3.2, 4.1], f1: [4.1, 9.0], f2: [9.0, 13.0], f3: [13.0, 18.0], f4: [18.0, 23.0], f5: [23.0, 27.2], fin: [27.2, DUR] };
const P0 = 9.8, P1 = 22.4, CYC = 0.8;
function printState(t) {
  let printed = 0, lift = 0, expose = 0, fep = 0, plateY = 13.5, phase = 'idle', cyc = 0;
  if (t < 9.0) plateY = 13.5;
  else if (t < P0) { plateY = lerp(13.5, 6.1, ease(9.0, P0, t)); phase = 'home'; }
  else if (t < P1) {
    const u = (t - P0) / (P1 - P0); printed = PTOT * (u * 0.85 + 0.15 * u * u);
    cyc = (t - P0) / CYC; const p = fract(cyc);
    if (p < 0.55) { expose = p < 0.05 ? p / 0.05 : 1; phase = 'expose'; }
    else if (p < 0.85) {
      const q = (p - 0.55) / 0.3; lift = Math.sin(Math.PI * q) * 0.9; phase = 'peel';
      fep = q < 0.3 ? lift * 0.8 : Math.max(0, Math.sin(Math.PI * 0.3) * 0.9 * Math.exp(-(q - 0.3) * 14) * Math.cos((q - 0.3) * 40));
    } else phase = 'settle';
    plateY = 6.1 + printed + lift;
  } else {
    printed = PTOT; plateY = lerp(6.1 + PTOT, 14.0, ease(P1, P1 + 1.4, t)); phase = t < P1 + 1.4 ? 'raise' : 'done';
  }
  const layer = Math.min(LAYERS, Math.round(printed / PTOT * LAYERS));
  return { printed, lift, expose, fep, plateY, phase, layer, cyc };
}

// camera keyframes [t, target, yawDeg, pitchDeg, dist, offsetPx]
const CAM = [
  [0.0, [0, 10, 0], 38, 20, 60, 30],
  [3.2, [0, 10, 0], 30, 22, 54, 30],
  [4.1, [0, 4, 0.5], 12, 60, 46, 70],
  [8.6, [0, 7, 0], 26, 46, 50, 70],
  [9.6, [0, 7.6, 0], 32, 20, 32, 90],
  [13.0, [0, 7.8, 0], 40, 15, 29, 90],
  [13.8, [0, 8.0, 0], 34, 9, 24, 290],
  [18.0, [0, 8.0, 0], 24, 8, 23, 290],
  [18.8, [0.4, 7.0, 0], 38, 12, 18, 290],
  [22.6, [0.4, 7.2, 0], 28, 10, 18, 290],
  [23.4, [0, 11.6, 0], 30, 2, 24, 110],
  [24.2, [0, 12.4, 0], 38, -11, 25, 110],
  [27.0, [0, 12.4, 0], -34, -10, 25, 110],
  [27.9, [0, 10.2, 0], 32, 24, 62, 90],
  [32.2, [0, 10.2, 0], 40, 22, 60, 90],
];
function camAt(t) {
  let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const a = CAM[i], b = CAM[i + 1]; const u = smooth((t - a[0]) / (b[0] - a[0]));
  const L = (k) => lerp(a[k], b[k], u);
  const tg = a[1].map((v, k) => lerp(v, b[1][k], u));
  const yaw = L(2) * Math.PI / 180, pit = L(3) * Math.PI / 180, d = L(4);
  const p = [tg[0] + d * Math.cos(pit) * Math.sin(yaw), tg[1] + d * Math.sin(pit), tg[2] + d * Math.cos(pit) * Math.cos(yaw)];
  return { p, l: tg, off: L(5) };
}

// ---------- 2D HUD ----------
const out = document.getElementById('out');
const ctx = out.getContext('2d');
ctx.imageSmoothingEnabled = false;

function panel(x, y, w, h, border = HUD.yellow, fill = HUD.navyA) {
  x = Math.round(x / 2) * 2; y = Math.round(y / 2) * 2;
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = border; ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y + h - 2, w, 2); ctx.fillRect(x, y, 2, h); ctx.fillRect(x + w - 2, y, 2, h);
}
function pline(x0, y0, x1, y1, col, th = 2) {
  ctx.fillStyle = col; const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2);
  for (let i = 0; i <= n; i++) { const u = n ? i / n : 0; ctx.fillRect(Math.round(lerp(x0, x1, u) / 2) * 2, Math.round(lerp(y0, y1, u) / 2) * 2, th, th); }
}
function ring(cx, cy, r, col) { ctx.fillStyle = col; const n = Math.ceil(r * 3); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ctx.fillRect(Math.round((cx + Math.cos(a) * r) / 2) * 2, Math.round((cy + Math.sin(a) * r) / 2) * 2, 2, 2); } }
function project(v) {
  const p = new THREE.Vector3(...v).project(camera);
  return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, p.z];
}
function typed(str, t0, t, cps = 38) { const n = Math.floor((t - t0) * cps); return n <= 0 ? '' : str.slice(0, n); }
function label(text, anchor, lx, ly, t, t0, col = HUD.yellow) {
  if (t < t0) return;
  const a = project(anchor); const k = clamp((t - t0) / 0.25);
  const w = textWidth(text, 2) + 16, h = 26;
  const bx = lx - w / 2, by = ly - h / 2;
  const tx = lerp(lx, a[0], k), ty = lerp(ly, a[1], k);
  pline(lx, ly + (a[1] < ly ? -h / 2 : h / 2), tx, ty, col);
  if (k >= 1) { ring(a[0], a[1], 5 + 2 * Math.sin(t * 8), col); ctx.fillStyle = col; ctx.fillRect(Math.round(a[0] / 2) * 2 - 2, Math.round(a[1] / 2) * 2 - 2, 4, 4); }
  panel(bx, by, w, h, col);
  drawText(ctx, typed(text, t0, t, 60), bx + 8, by + 6, 2, col);
}
function factBanner(n, l1, l2, t0, t) {
  const k = clamp((t - t0) / 0.2);
  const y = lerp(-80, 26, backOut(k));
  panel(28, y, 664, 72, HUD.yellow, 'rgba(14,19,38,0.95)');
  drawText(ctx, typed(`FACT ${n}: ${l1}`, t0 + 0.1, t, 45), 44, y + 14, 2, HUD.yellow);
  drawText(ctx, typed(l2, t0 + 0.1 + (l1.length + 9) / 45, t, 45), 44, y + 42, 2, HUD.white);
}
function stamp(text, t0, t, col = HUD.cyan, y = 560, dur = 1.7) {
  if (t < t0 || t > t0 + dur) return;
  const u = t - t0; const s = u < 0.12 ? 7 : 5;
  if (u > dur - 0.25 && Math.floor(u * 20) % 2) return;
  const w = textWidth(text, s) + 40, h = 7 * s + 30;
  panel(360 - w / 2, y - h / 2, w, h, HUD.white, 'rgba(14,19,38,0.95)');
  ctx.fillStyle = col; ctx.fillRect(Math.round((360 - w / 2) / 2) * 2 + 6, Math.round((y - h / 2) / 2) * 2 + 6, w - 12, 2);
  drawText(ctx, text, 360, y - 7 * s / 2, s, col, 'center', '#000000');
  // sparkle burst
  if (u < 0.6) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + 0.3; const r = 40 + u * 420; const x = 360 + Math.cos(a) * r * 1.2, yy = y + Math.sin(a) * r * 0.5; ctx.fillStyle = i % 2 ? HUD.yellow : HUD.white; ctx.fillRect(Math.round(x / 2) * 2, Math.round(yy / 2) * 2, 6, 2); ctx.fillRect(Math.round(x / 2) * 2 + 2, Math.round(yy / 2) * 2 - 2, 2, 6); }
}
function gauge(cx, cy, val, max, lbl) {
  ctx.fillStyle = '#0b1022'; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
  ring(cx, cy, 34, HUD.white); ring(cx, cy, 28, HUD.dim);
  for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.75 + i / 8 * Math.PI * 1.5; pline(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, cx + Math.cos(a) * 27, cy + Math.sin(a) * 27, HUD.white); }
  const a = Math.PI * 0.75 + clamp(val / max) * Math.PI * 1.5;
  pline(cx, cy, cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, HUD.yellow);
  drawText(ctx, String(Math.round(val)), cx, cy + 12, 1, HUD.white, 'center');
  drawText(ctx, lbl, cx, cy + 42, 1, HUD.white, 'center');
}
function bottomHud(t, gVal, gMax, gLbl, l1, l2a, l2b, barText, barK, barCol = HUD.cyan) {
  const y = 1062;
  panel(28, y, 664, 150, HUD.dim, 'rgba(14,19,38,0.94)');
  gauge(96, y + 66, gVal, gMax, gLbl);
  panel(150, y + 16, 520, 34, HUD.dim, '#0d1328'); drawText(ctx, l1, 162, y + 26, 2, HUD.yellow);
  panel(150, y + 58, 254, 34, HUD.dim, '#0d1328'); drawText(ctx, l2a, 160, y + 68, 2, HUD.white);
  panel(414, y + 58, 256, 34, HUD.dim, '#0d1328'); drawText(ctx, l2b, 424, y + 68, 2, HUD.white);
  ctx.fillStyle = '#0d1328'; ctx.fillRect(150, y + 102, 520, 30);
  ctx.fillStyle = barCol; ctx.fillRect(152, y + 104, Math.round(516 * clamp(barK) / 2) * 2, 26);
  drawText(ctx, barText, 410, y + 110, 2, '#0b1022', 'center');
  if (clamp(barK) < 0.5) drawText(ctx, barText, 410, y + 110, 2, HUD.white, 'center');
}
function monitor(t, st, mode) {
  const x = 28, y = 720, w = 664, h = 470;
  panel(x, y, w, h, HUD.dim, 'rgba(14,19,38,0.95)');
  drawText(ctx, 'LIVE LAYER MONITOR', x + 18, y + 16, 2, HUD.cyan);
  let status = 'MASK -> CURE', scol = HUD.cyan;
  if (mode === 'peel') { if (t < 20.4) { status = 'SUCTION -> STRESS!'; scol = HUD.orange; } else { status = 'RELEASE OK'; scol = HUD.green; } }
  drawText(ctx, status, x + w - 18, y + 16, 2, scol, 'right');
  // screen
  const sx = x + 16, sy = y + 44, sw = 448, sh = 380;
  ctx.fillStyle = '#05070f'; ctx.fillRect(sx, sy, sw, sh);
  ctx.fillStyle = '#ffc928'; ctx.fillRect(sx, sy, sw, 2); ctx.fillRect(sx, sy + sh - 2, sw, 2); ctx.fillRect(sx, sy, 2, sh); ctx.fillRect(sx + sw - 2, sy, 2, sh);
  const d = Math.max(0.01, st.printed);
  const on = st.expose > 0.5 ? (Math.floor(t * 12) % 2 ? '#f3ecff' : '#c9a8ff') : '#5a4a8a';
  drawMask(ctx, sx + 4, sy + 26, sw - 8, sh - 34, 4, d, on, '#0e1430');
  // peel stress overlay
  if (mode === 'peel' && t < 20.4 && st.phase === 'peel') {
    for (let i = 0; i < 26; i++) { const yy = sy + 30 + ((i * 37 + Math.floor(t * 30) * 13) % (sh - 40)); ctx.fillStyle = i % 2 ? 'rgba(255,138,61,0.7)' : 'rgba(255,255,255,0.35)'; ctx.fillRect(sx + 4, Math.round(yy / 2) * 2, sw - 8, 2); }
  }
  for (let yy = sy; yy < sy + sh; yy += 4) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(sx, yy, sw, 2); }
  drawText(ctx, `L${String(st.layer).padStart(4, '0')}`, sx + 12, sy + 10, 2, HUD.yellow);
  drawText(ctx, st.expose > 0.5 ? 'UV ON' : (st.phase === 'peel' ? 'PEEL..' : 'WAIT'), sx + sw - 12, sy + 10, 2, st.expose > 0.5 ? HUD.violet : HUD.white, 'right');
  // right column
  const rx = x + 476, rw = 172;
  panel(rx, y + 44, rw, 96, HUD.yellow, '#0d1328');
  drawText(ctx, 'ACTIVE LAYER', rx + rw / 2, y + 56, 2, HUD.white, 'center');
  drawText(ctx, `L${String(st.layer).padStart(4, '0')}/${LAYERS}`, rx + rw / 2, y + 84, 2, HUD.yellow, 'center');
  drawText(ctx, `Z ${(st.layer * 0.05).toFixed(2)}MM`, rx + rw / 2, y + 112, 2, HUD.white, 'center');
  panel(rx, y + 150, rw, 90, HUD.cyan, '#0d1328');
  drawText(ctx, 'UV 405NM', rx + rw / 2, y + 162, 2, HUD.cyan, 'center');
  // scrolling pulse waveform
  let prev = null;
  for (let i = 0; i < 70; i++) {
    const tt = t - (70 - i) * 0.02; const s2 = printState(tt);
    const yy = y + 222 - (s2.expose > 0.5 ? 30 : 0) - Math.sin(i * 1.7 + t * 30) * 2;
    const xx = rx + 14 + i * 2;
    if (prev) pline(prev[0], prev[1], xx, yy, HUD.cyan); prev = [xx, yy];
  }
  panel(rx, y + 250, rw, 174, mode === 'peel' && t < 20.4 ? HUD.orange : HUD.yellow, '#0d1328');
  if (mode === 'peel') {
    drawText(ctx, 'Z LIFT 6MM', rx + rw / 2, y + 262, 2, HUD.white, 'center');
    const k = clamp(st.lift / 0.9);
    ctx.fillStyle = '#1b2340'; ctx.fillRect(rx + 16, y + 290, rw - 32, 18);
    ctx.fillStyle = t < 20.4 ? HUD.orange : HUD.green; ctx.fillRect(rx + 16, y + 290, Math.round((rw - 32) * k / 2) * 2, 18);
    drawText(ctx, t < 20.4 ? 'PEELING' : 'REFLOW OK', rx + rw / 2, y + 318, 2, t < 20.4 ? HUD.orange : HUD.green, 'center');
  } else {
    drawText(ctx, 'EXPOSE 2.0S', rx + rw / 2, y + 262, 2, HUD.white, 'center');
    const p = st.phase === 'expose' ? fract(st.cyc) / 0.55 : 0;
    for (let i = 0; i < 4; i++) { ctx.fillStyle = p > i / 4 ? HUD.yellow : '#1b2340'; ctx.fillRect(rx + 22 + i * 34, y + 288, 24, 22); }
    drawText(ctx, st.expose > 0.5 ? 'CURING!' : 'LIFT..', rx + rw / 2, y + 318, 2, HUD.yellow, 'center');
  }
  drawText(ctx, '50UM LAYER -> 8K MASK 7680X4320', x + 18, y + h - 30, 2, HUD.white);
}

// ---------- frame render ----------
function renderAt(t) {
  const st = printState(t);
  // parts assembly
  for (const p of parts) {
    const u = (t - p.t) / 0.45;
    p.g.visible = t >= p.t;
    p.g.position.y = t < p.t + 0.45 ? (1 - backOut(u)) * 7 : 0;
  }
  // resin fill
  if (resinMesh) { const k = ease(6.7, 7.3, t); resinMesh.scale.y = Math.max(0.01, k); resinMesh.position.y = 6.07 + (7.0 - 6.07) / 2 * Math.max(0.01, k); }
  // carriage
  carriage.position.y = st.plateY;
  clipPlane.constant = -(st.plateY - st.printed) + 0.002;
  // UV
  const uvOn = st.expose * (0.85 + 0.15 * Math.sin(t * 60));
  uvLight.intensity = uvOn * 9;
  uvBeam.material.opacity = uvOn * 0.13;
  uvBeam.scale.y = 1; uvBeam.position.y = 6.07 + (7.4 - 6.07) / 2;
  // FEP flex
  const arr = fepMesh.geometry.attributes.position.array, b0 = fepMesh.userData.base;
  for (let i = 0; i < arr.length; i += 3) {
    const x = b0[i], z = b0[i + 2];
    const fall = Math.exp(-((x * x) / 14 + (z * z) / 6));
    arr[i + 1] = b0[i + 1] + st.fep * fall;
  }
  fepMesh.geometry.attributes.position.needsUpdate = true;
  // LCD mask texture
  lcdCtx.fillStyle = '#0a0d18'; lcdCtx.fillRect(0, 0, 140, 92);
  if (st.expose > 0.3) drawMask(lcdCtx, 0, 0, 140, 92, 1, Math.max(0.01, st.printed), '#f2ecff', null);
  else if (t > 5.5 && t < 9.8) { lcdCtx.fillStyle = '#1d2a55'; for (let i = 0; i < 140; i += 4) lcdCtx.fillRect(i, 0, 1, 92); }
  lcdTex.needsUpdate = true;
  screenMat.color.setHex(st.expose > 0.5 ? C.violet : C.cyan);
  // lid
  const lk = ease(3.2, 4.0, t);
  lid.position.y = lk * 30; lid.visible = lk < 0.99;
  // camera
  const cm = camAt(t);
  camera.position.set(...cm.p); camera.lookAt(...cm.l);
  const k = cm.off; camera.setViewOffset(W, H + 2 * k, 0, 2 * k, W, H);
  camera.updateMatrixWorld();

  // pass 1: color
  renderer.setRenderTarget(rtColor); renderer.setClearColor(C.navy, 1); renderer.render(scene, camera);
  // pass 2: normals + depth (opaque only)
  const sv = [];
  for (const m of transpMeshes) { sv.push(m.visible); m.visible = false; }
  for (const m of opaqueMeshes) {
    if (!m.userData.nmat) m.userData.nmat = new THREE.MeshNormalMaterial({ clippingPlanes: m.material.clippingPlanes, side: m.material.side });
    m.userData.mat = m.material; m.material = m.userData.nmat;
  }
  const bg = scene.background; scene.background = null;
  renderer.setRenderTarget(rtNormal); renderer.setClearColor(0x8080ff, 1); renderer.render(scene, camera);
  scene.background = bg;
  for (const m of opaqueMeshes) m.material = m.userData.mat;
  transpMeshes.forEach((m, i) => (m.visible = sv[i]));
  // post
  postMat.uniforms.flash.value = (t > 10.5 && t < 10.75 ? (10.75 - t) * 1.2 : 0) + (t > 3.95 && t < 4.25 ? (4.25 - t) * 1.5 : 0);
  postMat.uniforms.wipe.value = t < 3.5 ? 0 : t < 3.8 ? ease(3.5, 3.8, t) : 1 - ease(3.8, 4.1, t);
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);

  // ---- composite + HUD ----
  ctx.drawImage(glCanvas, 0, 0);
  hud(t, st);
}

function hud(t, st) {
  // title
  if (t < 3.6) {
    const k = clamp(t / 0.25); const y = lerp(-200, 28, backOut(k));
    panel(28, y, 664, 168, HUD.cyan, 'rgba(10,14,30,0.95)');
    drawText(ctx, 'HOW DOES A', 360, y + 18, 3, HUD.white, 'center');
    drawText(ctx, 'DENTAL 3D PRINTER', 360, y + 54, 5, HUD.cyan, 'center', '#0b4a63');
    drawText(ctx, 'PRINT A TOOTH?', 360, y + 112, 4, HUD.yellow, 'center', '#6b3f22');
    panel(28, y + 176, 664, 32, HUD.dim, 'rgba(10,14,30,0.95)');
    drawText(ctx, 'MSLA RESIN + 405NM UV LCD MASKING', 360, y + 186, 2, HUD.yellow, 'center');
    const dots = '.'.repeat(1 + Math.floor(t * 3) % 3);
    bottomHud(t, 0, 480, 'LAYER', t < 1.6 ? 'FILE: UPPER_ARCH.STL' : 'SLICING 480 LAYERS' + dots, 'Z:0.00MM', 'UV:OFF',
      t < 1.6 ? 'LOADING FILE' + dots : 'SLICING' + dots, clamp(t / 3.2));
    return;
  }
  if (t < SEG.f1[0]) { bottomHud(t, 0, 480, 'LAYER', 'OPENING UV LID..', 'Z:0.00MM', 'UV:OFF', 'READY', 1); return; }
  // FACT 1 - assembly
  if (t < SEG.f1[1]) {
    factBanner(1, '405NM UV HARDENS RESIN', 'LIQUID -> SOLID IN ~2 SECONDS!', SEG.f1[0], t);
    let cur = null; for (const p of parts) if (t >= p.t) cur = p;
    if (cur) {
      const a = project(cur.anchor);
      const lx = a[0] < 360 ? 170 : 550; label(cur.name, cur.anchor, lx, 900, t, cur.t + 0.35);
    }
    const n = parts.filter((p) => t >= p.t).length;
    const pc = Math.min(64, Math.round(lerp(0, 64, ease(4.2, 8.8, t))));
    panel(28, 1070, 664, 120, HUD.dim, 'rgba(14,19,38,0.94)');
    gauge(96, 1128, n, parts.length, 'PARTS');
    drawText(ctx, 'MSLA PRINTER ASSEMBLY', 160, 1090, 2, HUD.cyan);
    ctx.fillStyle = '#0d1328'; ctx.fillRect(160, 1120, 510, 26);
    ctx.fillStyle = HUD.cyan; ctx.fillRect(162, 1122, Math.round(506 * pc / 64 / 2) * 2, 22);
    drawText(ctx, `PARTS ${String(pc).padStart(3, '0')} / 064`, 160, 1160, 2, HUD.white);
    if (t > 8.5) stamp('PRINTER READY!', 8.5, t, HUD.yellow, 640, 0.55);
    return;
  }
  // FACT 2 - LCD mask
  if (t < SEG.f2[1]) {
    factBanner(2, '8K MONO LCD = UV STENCIL', '22UM PIXELS, A WHOLE LAYER AT ONCE!', SEG.f2[0], t);
    if (t > 9.6) { label('8K MONO LCD', [-3.9, 5.95, 2.9], 170, 880, t, 10.0); label('405NM UV', [1.0, 6.6, 1.4], 560, 880, t, 10.4, HUD.violet); }
    stamp('LEVEL LOCK!', P0 - 0.05, t, HUD.cyan, 520, 0.9);
    stamp('UV FLASH!', 10.9, t, HUD.violet, 520, 1.5);
    const status = t < P0 ? 'HOMING Z..' : `PRINTING  L${String(st.layer).padStart(4, '0')}`;
    bottomHud(t, st.layer, LAYERS, 'LAYER', status, `Z:${(st.layer * 0.05).toFixed(2)}MM`, st.expose > 0.5 ? 'UV:405NM' : 'UV:OFF',
      st.expose > 0.5 ? 'EXPOSING 2.0S' : (st.phase === 'peel' ? 'PEEL + LIFT' : 'SETTLING'), st.phase === 'expose' ? fract(st.cyc) / 0.55 : 0,
      st.expose > 0.5 ? HUD.violet : HUD.cyan);
    return;
  }
  // FACT 3 - layers
  if (t < SEG.f3[1]) {
    factBanner(3, '50UM LAYERS', 'THINNER THAN A HUMAN HAIR (70UM)!', SEG.f3[0], t);
    label('CURED LAYER', [-1.65, st.plateY - st.printed + 0.05, 0.6], 170, 640, t, 13.9);
    label('LIQUID RESIN', [3.2, 6.9, 2.0], 560, 640, t, 14.3, HUD.cyan);
    monitor(t, st, 'cure');
    stamp('LAYER CURED!', 15.0, t, HUD.yellow, 500, 1.4);
    return;
  }
  // FACT 4 - peel
  if (t < SEG.f4[1]) {
    factBanner(4, 'FEP FILM PEEL', 'PLATE LIFTS 6MM SO RESIN REFLOWS!', SEG.f4[0], t);
    label('FEP FILM', [-2.5, 6.06 + st.fep * 0.5, 2.4], 170, 640, t, 18.7, HUD.cyan);
    label(t < 20.4 ? 'SUCTION FORCE' : 'RESIN REFLOW', [0.5, 6.1 + st.fep, 1.0], 540, 640, t, 19.0, t < 20.4 ? HUD.orange : HUD.green);
    monitor(t, st, 'peel');
    stamp('PEEL OK!', 20.4, t, HUD.green, 480, 1.5);
    return;
  }
  // FACT 5 - full plate
  if (t < SEG.f5[1]) {
    factBanner(5, 'TIME = HEIGHT, NOT PART COUNT', '2 ARCHES + 6 CROWNS, SAME 38 MIN!', SEG.f5[0], t);
    stamp('FULL PLATE!', 23.7, t, HUD.yellow, 600, 1.6);
    if (t > 25.2) { label('2 DENTAL ARCHES', [-1.65, st.plateY - 1.2, -0.2], 190, 860, t, 25.3); label('6 CROWNS', [1.0, st.plateY - 0.9, 1.45], 540, 860, t, 25.6, HUD.cyan); }
    bottomHud(t, LAYERS, LAYERS, 'LAYER', 'PRINT DONE  00:38:12', 'Z:24.00MM', `L${LAYERS}/${LAYERS}`, '100% COMPLETE', 1, HUD.green);
    return;
  }
  // Final overview
  const t0 = SEG.fin[0];
  const k = clamp((t - t0) / 0.2);
  panel(28, lerp(-60, 26, backOut(k)), 664, 40, HUD.cyan, 'rgba(14,19,38,0.95)');
  drawText(ctx, 'DENTAL 3D PRINTER: MSLA SYSTEM', 360, lerp(-60, 26, backOut(k)) + 12, 2, HUD.cyan, 'center');
  const L = [
    ['STEPPER MOTOR', [1.3, 19.0, -3.9], 150, 140], ['Z LEADSCREW', [0, 15, -3.4], 560, 140],
    ['BUILD PLATE', [3.5, st.plateY + 0.15, 2.3], 580, 360], ['DENTAL MODELS', [-2.2, st.plateY - 1.6, 1.4], 160, 330],
    ['RESIN VAT', [4.3, 7.6, 3.2], 590, 820], ['FEP FILM', [-3.0, 6.1, 3.0], 140, 610],
    ['8K MONO LCD', [-3.95, 5.9, 3.0], 150, 890], ['TOUCH SCREEN', [3.0, 3.1, 5.1], 560, 960],
  ];
  L.forEach((l, i) => label(l[0], l[1], l[2], l[3], t, t0 + 0.4 + i * 0.32, i % 2 ? HUD.cyan : HUD.yellow));
  bottomHud(t, LAYERS, LAYERS, 'LAYER', 'PRINT DONE  00:38:12', 'Z:24.00MM', 'L480/480', 'WASH -> UV POST-CURE', 1, HUD.green);
}

window.renderAt = (t) => { renderAt(t); return true; };
window.grab = () => out.toDataURL('image/png');
window.DUR = DUR;
window.ready = true;
