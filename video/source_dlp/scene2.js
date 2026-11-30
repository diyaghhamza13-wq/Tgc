import * as THREE from 'three';
import { drawText, textWidth } from './font.js';

THREE.ColorManagement.enabled = false;
const W = 720, H = 1280, DUR = 57.6;

// ---------------- palette ----------------
const C = {
  bg: 0x1d2036, white: 0xf1f3f8, light: 0xcfd6e4, grey: 0x8b95ab, dark: 0x2b3147, navy: 0x222842,
  gold: 0xf0b13c, red: 0xd8343a, blue: 0x2c56c8, teal: 0x2f8f8a, tealD: 0x267570, wood: 0xa0673a, woodD: 0x7a4b28,
  green: 0x2f7a55, cyan: 0x8fe6f0, violet: 0x9b6bff, resin: 0xf0cfa0, amber: 0xff8f2a, copper: 0xd9853b, silver: 0xc4ccd8,
};
const UI = { cream: '#f6ead0', cream2: '#efe0bf', red: '#d8343a', blue: '#2c56c8', black: '#1a1a22', gold: '#f0b13c',
  white: '#ffffff', violet: '#8a55ff', green: '#2f9a5f', grey: '#8b95ab', navy: '#141831' };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const ease = (a, b, t) => smooth((t - a) / (b - a));
const backOut = (t) => { t = clamp(t); const s = 1.7; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
const fract = (x) => x - Math.floor(x);
const R2 = (v) => Math.round(v / 2) * 2;

// ---------------- renderer + post ----------------
const glCanvas = document.createElement('canvas'); glCanvas.width = W; glCanvas.height = H;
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
    res: { value: new THREE.Vector2(W, H) }, near: { value: 0.3 }, far: { value: 300 }, flash: { value: 0 }, wipe: { value: 0 }, vig: { value: 0.35 } },
  vertexShader: `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`,
  fragmentShader: `
    precision highp float;
    in vec2 vUv; out vec4 outColor;
    uniform sampler2D tColor, tNormal, tDepth; uniform vec2 res; uniform float near, far, flash, wipe, vig;
    const float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
    float lin(vec2 uv){ float z = texture(tDepth, uv).x*2.-1.; return (2.*near*far)/(far+near-z*(far-near)); }
    void main(){
      vec2 px = 1./res;
      float d = lin(vUv); vec3 n = texture(tNormal, vUv).xyz*2.-1.;
      float de = 0., ne = 0.;
      vec2 offs[4] = vec2[4](vec2(2.,0.),vec2(-2.,0.),vec2(0.,2.),vec2(0.,-2.));
      for(int i=0;i<4;i++){ vec2 u = vUv + offs[i]*px; float d2 = lin(u); vec3 n2 = texture(tNormal, u).xyz*2.-1.;
        de = max(de, (d2-d)/min(d,d2)); ne = max(ne, 1.-dot(n,n2)); }
      float edge = max(step(0.05, de), step(0.4, ne));
      vec3 c = texture(tColor, vUv).rgb;
      vec2 q = vUv - 0.5; c *= 1. - vig*dot(q,q)*1.6;
      vec2 cell = floor(gl_FragCoord.xy/2.);
      int bi = int(mod(cell.x,4.)) + int(mod(cell.y,4.))*4;
      float th = B[bi]/16. - 0.47;
      float lv = 8.;
      c = floor(c*lv + 0.5 + th*0.9)/lv;
      c = mix(c, vec3(0.09,0.09,0.15), edge*0.9);
      float w = step(B[bi]/16., wipe);
      c = mix(c, vec3(0.96,0.92,0.82), w);
      c += flash*vec3(0.6,0.45,1.0);
      outColor = vec4(c,1.);
    }`,
  depthTest: false, depthWrite: false,
});
const postScene = new THREE.Scene(); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// ---------------- scene basics ----------------
const scene = new THREE.Scene(); scene.background = new THREE.Color(C.bg);
const camera = new THREE.PerspectiveCamera(34, W / H, 0.3, 300);
const gradTex = new THREE.DataTexture(new Uint8Array([110, 110, 110, 255, 175, 175, 175, 255, 225, 225, 225, 255, 255, 255, 255, 255]), 4, 1);
gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;
scene.add(new THREE.AmbientLight(0xffffff, 0.48 * Math.PI));
const sun = new THREE.DirectionalLight(0xfff4e0, 0.6 * Math.PI); sun.position.set(10, 24, 16); scene.add(sun);
const uvLight = new THREE.PointLight(C.violet, 0, 7, 1.4); uvLight.position.set(0, 8.4, 0); scene.add(uvLight);

const opaque = [], transp = [];
const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: gradTex, ...extra });
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
function addMesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m);
  (mat.transparent ? transp : opaque).push(m); return m;
}
const boxMM = (p, x0, y0, z0, x1, y1, z1, mat) => addMesh(p, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const cyl = (p, r, h, mat, x, y, z, seg = 16) => addMesh(p, new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z);

const M = {
  white: toon(C.white), light: toon(C.light), grey: toon(C.grey), dark: toon(C.dark), navy: toon(C.navy), gold: toon(C.gold),
  red: toon(C.red), blue: toon(C.blue), green: toon(C.green), copper: toon(C.copper), silver: toon(C.silver),
  cyan: toon(C.cyan), wood: toon(C.wood), woodD: toon(C.woodD), teal: toon(C.teal), tealD: toon(C.tealD),
};

// ---------------- lab environment ----------------
boxMM(scene, -40, -1.4, -10, 40, 0, 10, M.wood);
for (let i = -6; i <= 6; i++) boxMM(scene, -40, -0.02, i * 1.6 - 0.04, 40, 0.0, i * 1.6 + 0.04, M.woodD);
boxMM(scene, -40, -1.6, 9.9, 40, 0.0, 10.3, M.woodD);
boxMM(scene, -40, -1.4, -10.6, 40, 44, -10, M.teal);
for (let i = 0; i < 16; i++) boxMM(scene, -40, i * 2.8 - 0.05, -10.02, 40, i * 2.8 + 0.05, -9.98, M.tealD);
for (let i = -14; i <= 14; i++) boxMM(scene, i * 2.8 - 0.05, -1.4, -10.02, i * 2.8 + 0.05, 44, -9.98, M.tealD);
// shelf + bottles
boxMM(scene, -17, 14, -10, -6, 14.4, -7.2, M.wood);
[[-15.5, C.resin, 2.2], [-13.2, C.grey, 2.6], [-11, 0xf08a9a, 2.0], [-8.7, C.amber, 2.4]].forEach(([x, c, h]) => {
  cyl(scene, 0.8, h, toon(c), x, 14.4 + h / 2, -8.6); cyl(scene, 0.45, 0.6, M.dark, x, 14.4 + h + 0.3, -8.6);
  boxMM(scene, x - 0.81, 14.4 + h * 0.3, -8.6 + 0.1, x + 0.81, 14.4 + h * 0.6, -7.8, M.white);
});
// wash & cure station on the right
boxMM(scene, 8.0, 0, -4.5, 14.5, 7.5, 2.5, M.light); boxMM(scene, 8.0, 7.5, -4.5, 14.5, 7.9, 2.5, M.grey);
boxMM(scene, 9.0, 2.0, 2.5, 13.5, 6.0, 2.6, M.dark); cyl(scene, 2.4, 3.0, toon(C.amber, { transparent: true, opacity: 0.7, depthWrite: false }), 11.25, 9.4, -1.0);
// tray of finished models on the left
boxMM(scene, -13.5, 0, -1.5, -7.5, 0.3, 3.5, M.navy);

// ---------------- printer: shell (fades out for cut-away) ----------------
const shellMats = [toon(C.white), toon(C.red), toon(C.light), toon(C.dark)];
const shell = new THREE.Group(); scene.add(shell);
const [sW, sR, sL, sD] = shellMats;
boxMM(shell, -5, 0, 4.2, 5, 7.6, 4.6, sW); boxMM(shell, -5, 0, -4.6, 5, 7.6, -4.2, sW);
boxMM(shell, -5, 0, -4.2, -4.6, 7.6, 4.2, sW); boxMM(shell, 4.6, 0, -4.2, 5, 7.6, 4.2, sW);
boxMM(shell, -5.05, 6.6, 4.45, 5.05, 7.0, 4.7, sR);                       // red stripe
boxMM(shell, 1.8, 2.4, 4.5, 4.2, 4.6, 4.7, sD); boxMM(shell, 2.0, 2.6, 4.62, 4.0, 4.4, 4.72, basic(0x6fd8e8)); // touchscreen
boxMM(shell, -4.2, 1.0, 4.5, -3.4, 1.8, 4.7, sL);                          // power button plate
for (const [x, z] of [[-4.5, -4.1], [4.5, -4.1], [-4.5, 4.1], [4.5, 4.1]]) cyl(scene, 0.35, 0.3, M.dark, x, -0.05, z); // feet (always)
// top deck (always visible) with projection window
const deck = new THREE.Group(); scene.add(deck);
boxMM(deck, -5, 7.6, -4.6, -2.8, 8.0, 4.6, M.white); boxMM(deck, 2.8, 7.6, -4.6, 5, 8.0, 4.6, M.white);
boxMM(deck, -2.8, 7.6, 2.0, 2.8, 8.0, 4.6, M.white); boxMM(deck, -2.8, 7.6, -4.6, 2.8, 8.0, -2.0, M.white);
addMesh(deck, new THREE.BoxGeometry(5.6, 0.08, 4.0), toon(C.cyan, { transparent: true, opacity: 0.35, depthWrite: false }), 0, 7.8, 0);
const heaterMat = toon(C.red);
boxMM(deck, -3.1, 8.0, -2.5, 3.1, 8.08, -2.2, heaterMat); boxMM(deck, -3.1, 8.0, 2.2, 3.1, 8.08, 2.5, heaterMat);
boxMM(scene, -4.8, 0, -4.2, 4.8, 0.3, 4.2, M.grey); // inner floor

// ---------------- light engine ----------------
const engine = new THREE.Group(); scene.add(engine);
// UV LED + heat sink + fan
const LED = new THREE.Vector3(-2.4, 1.35, 0);
boxMM(engine, -3.0, 0.3, -0.7, -1.8, 0.9, 0.7, M.copper);
for (let i = 0; i < 7; i++) boxMM(engine, -3.2, 0.3, -0.75 + i * 0.25, -1.6, 0.95, -0.67 + i * 0.25, M.silver);
const ledBody = boxMM(engine, -2.75, 0.95, -0.45, -2.05, 1.25, 0.45, M.gold);
const ledEmitter = boxMM(engine, -2.6, 1.25, -0.3, -2.2, 1.4, 0.3, basic(0x5a4a8a));
const fan = new THREE.Group(); fan.position.set(-2.4, 0.75, 1.15); engine.add(fan);
addMesh(fan, new THREE.CylinderGeometry(0.62, 0.62, 0.12, 20), M.dark).rotation.x = Math.PI / 2;
const blades = new THREE.Group(); fan.add(blades);
for (let i = 0; i < 5; i++) { const b = boxMM(blades, -0.08, 0, 0.0, 0.08, 0.5, 0.06, M.light); b.position.set(0, 0, 0.1); b.geometry.translate(0, 0.25, 0); b.rotation.z = i / 5 * Math.PI * 2; b.rotation.y = 0.5; }
cyl(fan, 0.16, 0.2, M.gold, 0, 0, 0.12).rotation.x = Math.PI / 2;
// DMD board
const DMD = new THREE.Vector3(-4.25, 3.5, 0);
boxMM(engine, -4.6, 2.2, -1.4, -4.45, 4.8, 1.4, M.green);
boxMM(engine, -4.45, 2.85, -0.7, -4.3, 4.15, 0.7, M.dark);
const dmdWin = boxMM(engine, -4.3, 3.15, -0.42, -4.22, 3.85, 0.42, basic(0x8a7ab8));
for (let i = 0; i < 5; i++) boxMM(engine, -4.45, 2.35, -1.2 + i * 0.55, -4.35, 2.6, -0.9 + i * 0.55, M.gold);
// projection lens barrel
const LENS0 = new THREE.Vector3(-3.6, 3.5, 0), LENS1 = new THREE.Vector3(-1.4, 3.5, 0);
const lensG = new THREE.Group(); engine.add(lensG);
cyl(lensG, 0.62, 2.2, M.dark, -2.5, 3.5, 0, 20).rotation.z = Math.PI / 2;
for (const x of [-3.55, -2.5, -1.45]) cyl(lensG, 0.68, 0.16, M.gold, x, 3.5, 0, 20).rotation.z = Math.PI / 2;
for (const x of [-3.65, -1.35]) cyl(lensG, 0.5, 0.06, basic(0xbff4ff), x, 3.5, 0, 20).rotation.z = Math.PI / 2;
boxMM(lensG, -3.45, 0.3, -0.75, -3.2, 2.9, -0.5, M.grey); boxMM(lensG, -1.8, 0.3, -0.75, -1.55, 2.9, -0.5, M.grey);
// fold mirror
const MIRROR = new THREE.Vector3(0, 3.5, 0);
const mir = new THREE.Group(); mir.position.copy(MIRROR); mir.rotation.z = Math.PI / 4; engine.add(mir);
boxMM(mir, -1.3, -0.12, -1.1, 1.3, 0.0, 1.1, M.dark); boxMM(mir, -1.2, 0.0, -1.0, 1.2, 0.05, 1.0, basic(0xe8f6ff));
boxMM(engine, -0.2, 0.3, -0.9, 0.2, 2.6, -0.6, M.grey); boxMM(engine, -0.2, 0.3, 0.6, 0.2, 2.6, 0.9, M.grey);
// UV cone from mirror up to the window
const coneGeo = new THREE.CylinderGeometry(2.4 * Math.SQRT2, 0.75 * Math.SQRT2, 4.3, 4, 1, true); coneGeo.rotateY(Math.PI / 4); coneGeo.scale(1, 1, 1.6 / 2.4);
const cone = addMesh(scene, coneGeo, basic(C.violet, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, 5.75, 0);
// electronics
boxMM(engine, 2.6, 0.3, -3.6, 4.4, 2.6, -1.2, M.light); for (let i = 0; i < 5; i++) boxMM(engine, 2.7 + i * 0.35, 1.0, -1.2, 2.85 + i * 0.35, 2.2, -1.12, M.dark);
boxMM(engine, 2.4, 0.3, 0.6, 4.4, 0.45, 3.8, M.green);
for (let i = 0; i < 4; i++) boxMM(engine, 2.7 + (i % 2) * 0.9, 0.45, 1.0 + i * 0.6, 3.3 + (i % 2) * 0.9, 0.7, 1.4 + i * 0.6, M.dark);
boxMM(engine, 2.6, 0.45, 3.1, 3.0, 1.2, 3.5, M.gold);

// projected slice image on the window
const projCanvas = document.createElement('canvas'); projCanvas.width = 120; projCanvas.height = 80;
const projCtx = projCanvas.getContext('2d');
const projTex = new THREE.CanvasTexture(projCanvas); projTex.magFilter = projTex.minFilter = THREE.NearestFilter;
const projPlane = addMesh(scene, new THREE.PlaneGeometry(4.8, 3.2), basic(0xffffff, { map: projTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 8.1, 0);
projPlane.rotation.x = -Math.PI / 2;

// ---------------- vat ----------------
const vat = new THREE.Group(); scene.add(vat);
const vatWall = toon(0x454d66);
boxMM(vat, -3.2, 8.0, -2.4, 3.2, 9.8, -2.2, vatWall); boxMM(vat, -3.2, 8.0, -2.2, -3.0, 9.8, 2.2, vatWall); boxMM(vat, 3.0, 8.0, -2.2, 3.2, 9.8, 2.2, vatWall);
boxMM(vat, -3.2, 8.0, 2.2, 3.2, 9.8, 2.4, toon(C.light, { transparent: true, opacity: 0.3, depthWrite: false }));
boxMM(vat, -3.35, 9.8, -2.55, 3.35, 10.0, 2.55, M.gold).scale.set(1, 1, 1);
boxMM(vat, -3.35, 8.0, 2.3, 3.35, 8.25, 2.55, M.dark);
for (const s of [-1, 1]) cyl(vat, 0.22, 0.4, M.gold, s * 3.5, 9.0, 0).rotation.z = Math.PI / 2;
const fepGeo = new THREE.PlaneGeometry(6.0, 4.4, 36, 26); fepGeo.rotateX(-Math.PI / 2);
const fep = addMesh(vat, fepGeo, toon(0xa8eef7, { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), 0, 8.06, 0);
fep.userData.base = fepGeo.attributes.position.array.slice();
const resin = boxMM(vat, -3.0, 8.08, -2.2, 3.0, 9.25, 2.2, toon(C.resin, { transparent: true, opacity: 0.28, depthWrite: false }));

// ---------------- Z axis ----------------
const zax = new THREE.Group(); scene.add(zax);
boxMM(zax, -1.0, 8.0, -4.5, 1.0, 21.5, -3.4, M.white);
boxMM(zax, -1.0, 8.0, -3.45, -0.65, 21.5, -3.15, M.silver); boxMM(zax, 0.65, 8.0, -3.45, 1.0, 21.5, -3.15, M.silver);
cyl(zax, 0.16, 12.8, M.silver, 0, 14.6, -3.0, 10);
for (let i = 0; i < 30; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.04, 4, 10), M.grey); r.rotation.x = Math.PI / 2; r.position.set(0, 8.6 + i * 0.42, -3.0); zax.add(r); opaque.push(r); }
boxMM(zax, -1.3, 21.5, -4.7, 1.3, 23.4, -2.3, M.navy); boxMM(zax, -1.35, 23.4, -4.75, 1.35, 23.6, -2.25, M.gold);
boxMM(zax, -0.9, 22.0, -2.32, 0.9, 22.9, -2.25, M.gold);
const coupler = cyl(zax, 0.3, 0.5, M.gold, 0, 21.3, -3.0, 10);
// carriage + plate
const carriage = new THREE.Group(); scene.add(carriage);
boxMM(carriage, -1.2, 1.4, -3.3, 1.2, 3.4, -2.5, M.navy);
cyl(carriage, 0.35, 0.8, M.gold, 0, 2.4, -3.0, 10);
const forceSensor = boxMM(carriage, -0.55, 1.8, -2.5, 0.55, 2.7, -1.9, M.red);
boxMM(carriage, -0.45, 2.0, -1.9, 0.45, 2.5, 0.0, M.white);
boxMM(carriage, -1.0, 0.3, -0.9, 1.0, 1.0, 0.9, M.silver); boxMM(carriage, -0.4, 1.0, -0.4, 0.4, 2.0, 0.4, M.silver);
cyl(carriage, 0.4, 0.5, M.gold, 0, 2.7, 0);
boxMM(carriage, -2.4, 0.0, -1.6, 2.4, 0.3, 1.6, toon(0xdde3ec));
boxMM(carriage, -2.45, 0.24, -1.65, 2.45, 0.32, 1.65, M.gold);
const modelGroup = new THREE.Group(); carriage.add(modelGroup);

// ---------------- dental models ----------------
const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const modelMat = toon(0xfbf2dc, { clippingPlanes: [clipPlane], side: THREE.DoubleSide });
const ARCH = { cx: 0, cz: -1.0, Rx: 1.3, Rz: 1.25, b: 0.36, baseH: 0.8 };
const teeth = [], crowns = [];
{
  const { cx, cz, Rx, Rz, b, baseH } = ARCH; const sh = new THREE.Shape(); const N = 24;
  for (let i = 0; i <= N; i++) { const th = -Math.PI / 2 + Math.PI * i / N; const x = cx + (Rx + b) * Math.sin(th), z = cz + (Rz + b) * Math.cos(th); i ? sh.lineTo(x, z) : sh.moveTo(x, z); }
  for (let i = N; i >= 0; i--) { const th = -Math.PI / 2 + Math.PI * i / N; sh.lineTo(cx + (Rx - b) * Math.sin(th), cz + (Rz - b) * Math.cos(th)); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: baseH, bevelEnabled: false }); geo.rotateX(Math.PI / 2);
  addMesh(modelGroup, geo, modelMat);
  const spec = [[0.17, 1.0], [0.16, 0.95], [0.2, 1.2], [0.22, 1.0], [0.23, 0.95], [0.29, 0.9], [0.3, 0.85]];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const th = s * (8 + i * 11.8) * Math.PI / 180; const x = cx + Rx * Math.sin(th), z = cz + Rz * Math.cos(th); const [r, len] = spec[i];
    addMesh(modelGroup, new THREE.CylinderGeometry(r * 0.85, r, len, 10), modelMat, x, -baseH - len / 2, z);
    addMesh(modelGroup, new THREE.SphereGeometry(r, 10, 6), modelMat, x, -baseH - len, z).scale.y = 0.6;
    teeth.push({ x, z, r, len });
  }
  for (const x of [-1.85, 1.85]) {
    const z = 1.0;
    cyl(modelGroup, 0.05, 0.5, modelMat, x - 0.1, -0.25, z, 6); cyl(modelGroup, 0.05, 0.5, modelMat, x + 0.1, -0.25, z, 6);
    addMesh(modelGroup, new THREE.CylinderGeometry(0.27, 0.31, 0.6, 12), modelMat, x, -0.8, z);
    addMesh(modelGroup, new THREE.SphereGeometry(0.31, 12, 6), modelMat, x, -1.1, z).scale.y = 0.5;
    crowns.push({ x, z });
  }
}
const PTOT = 2.25, LAYERS = 460;
function inside(x, z, d) {
  const { cx, cz, Rx, Rz, b, baseH } = ARCH;
  if (d <= baseH) {
    const dx = x - cx, dz = z - cz;
    if (dz >= -0.02 && dx * dx / ((Rx + b) ** 2) + dz * dz / ((Rz + b) ** 2) <= 1 && dx * dx / ((Rx - b) ** 2) + dz * dz / ((Rz - b) ** 2) >= 1) return true;
  } else for (const t of teeth) {
    const dd = d - baseH; let rr = t.r;
    if (dd > t.len) { const k = (dd - t.len) / (0.6 * t.r); if (k > 1) continue; rr = t.r * Math.sqrt(1 - k * k); }
    if ((x - t.x) ** 2 + (z - t.z) ** 2 <= rr * rr) return true;
  }
  for (const c of crowns) {
    const r2 = (x - c.x) ** 2 + (z - c.z) ** 2;
    if (d <= 0.5) { if ((x - c.x + 0.1) ** 2 + (z - c.z) ** 2 < 0.01 || (x - c.x - 0.1) ** 2 + (z - c.z) ** 2 < 0.01) return true; }
    else if (d <= 1.1) { if (r2 <= 0.09) return true; }
    else { const k = (d - 1.1) / 0.155; if (k <= 1 && r2 <= 0.096 * (1 - k * k)) return true; }
  }
  return false;
}
function drawMask(ctx, x0, y0, w, h, cell, d, on, off) {
  const nx = Math.floor(w / cell), ny = Math.floor(h / cell);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px = -2.4 + 4.8 * (i + 0.5) / nx, pz = -1.6 + 3.2 * (j + 0.5) / ny;
    if (inside(px, pz, d)) { ctx.fillStyle = on; ctx.fillRect(x0 + i * cell, y0 + j * cell, cell, cell); }
    else if (off && (i + j) % 2 === 0) { ctx.fillStyle = off; ctx.fillRect(x0 + i * cell, y0 + j * cell, cell, cell); }
  }
}

// ---------------- lid (hinged at the back) ----------------
const lidPivot = new THREE.Group(); lidPivot.position.set(0, 24.2, -4.7); scene.add(lidPivot);
const lidMat = toon(C.amber, { transparent: true, opacity: 0.72, depthWrite: false });
const lidFrame = toon(0xc8641a);
const L = new THREE.Group(); L.position.set(0, -24.2, 4.7); lidPivot.add(L);
boxMM(L, -5, 8.0, 4.4, 5, 24.0, 4.6, lidMat); boxMM(L, -5, 8.0, -4.6, -4.8, 24.0, 4.4, lidMat); boxMM(L, 4.8, 8.0, -4.6, 5, 24.0, 4.4, lidMat);
boxMM(L, -5, 8.0, -4.7, 5, 24.0, -4.5, lidMat);
boxMM(L, -5.05, 24.0, -4.7, 5.05, 24.3, 4.65, lidFrame); boxMM(L, -5.05, 8.0, 4.4, 5.05, 8.3, 4.65, lidFrame);
boxMM(L, -1.6, 24.3, 3.2, 1.6, 24.6, 4.0, M.white);

// ---------------- DMD macro scene (far away) ----------------
const MX = 90;
const macro = new THREE.Group(); macro.position.set(MX, 0, 0); scene.add(macro);
boxMM(macro, -10, -1.0, -7, 10, -0.6, 7, M.green);
for (let i = 0; i < 9; i++) boxMM(macro, -8 + i * 2, -0.6, 5.6, -7.2 + i * 2, -0.3, 6.6, M.gold);
boxMM(macro, -6.6, -0.6, -4.8, 6.6, 0.4, 4.8, toon(0x3a3f55));
boxMM(macro, -5.6, 0.4, -3.8, 5.6, 0.55, 3.8, M.gold);
boxMM(macro, -5.2, 0.4, -3.4, 5.2, 0.6, 3.4, M.navy);
const MC = 12, MR = 8, PITCH = 0.82, MSIZE = 0.68;
const mirrors = [];
const mOn = toon(0xb9c2dc), mOnGlow = toon(0xf1eaff, { emissive: 0x5a3aa8 }), mOff = toon(0x4a4e6c);
for (let j = 0; j < MR; j++) for (let i = 0; i < MC; i++) {
  const x = (i - (MC - 1) / 2) * PITCH, z = (j - (MR - 1) / 2) * PITCH;
  cyl(macro, 0.07, 0.5, M.grey, x, 0.85, z, 6);
  const g = new THREE.Group(); g.position.set(x, 1.15, z); macro.add(g);
  const m = addMesh(g, new THREE.BoxGeometry(MSIZE, 0.06, MSIZE), mOff);
  mirrors.push({ g, m, i, j, x, z });
}
const inBeam = addMesh(macro, new THREE.BoxGeometry(11, 0.02, 7.6), basic(C.violet, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 1.25, 0);
const diag = new THREE.Vector3(1, 0, 1).normalize();
function mirrorPattern(k, i, j) {
  // three slices of the arch, sampled on the 12x8 mirror grid
  const d = [0.4, 1.0, 1.5][k % 3];
  const px = -2.4 + 4.8 * (i + 0.5) / MC, pz = -1.6 + 3.2 * (j + 0.5) / MR;
  return inside(px, pz, d) || inside(px + 0.15, pz, d) || inside(px, pz + 0.15, d);
}

// ---------------- timeline ----------------
const S = { // [start, end]
  title: [0, 4.2], s1: [4.2, 10.6], s2: [10.6, 16.6], s3: [16.6, 22.6], s4: [22.6, 30.2], s5: [30.2, 36.4],
  s6: [36.4, 42.4], s7: [42.4, 48.4], chain: [48.4, 52.4], real: [52.4, 54.9], loop: [54.9, DUR],
};
const CYC = 2.4;
function printState(t) {
  const tt = t >= S.loop[0] ? t - S.loop[0] : t;        // the ending loops back to the opening shot
  const done = tt > S.real[0] + 0.6 && t < S.loop[0];
  let printed = PTOT * (0.42 + 0.48 * clamp(tt / S.real[0]));
  const c = tt / CYC, p = fract(c);
  let expose = 0, lift = 0, fepD = 0, phase = 'settle';
  if (!done) {
    if (p < 0.42) { expose = clamp(p / 0.03) * clamp((0.42 - p) / 0.02); phase = 'expose'; }
    else if (p < 0.84) { const q = (p - 0.42) / 0.42; lift = Math.sin(Math.PI * q) * 1.1; phase = 'peel';
      fepD = q < 0.28 ? lift * 0.75 : Math.max(0, Math.sin(Math.PI * 0.28) * 1.1 * 0.75 * Math.exp(-(q - 0.28) * 12) * Math.cos((q - 0.28) * 36)); }
  }
  let plateY = 8.1 + printed + lift;
  if (done) { printed = PTOT; plateY = lerp(8.1 + PTOT, 13.5, ease(S.real[0] + 0.6, S.real[1], t)); }
  const layer = Math.round(printed / PTOT * LAYERS);
  return { printed, lift, expose, fepD, plateY, phase, layer, p, c, done, tt };
}

// camera keys: [t, target, yaw, pitch, dist, offsetPx (+ = content up)]
const MXV = [MX, 1.2, 0];
const CAM = [
  [0.0, [0, 11, 0], 22, 14, 54, -60],
  [3.6, [0, 11, 0], 28, 15, 50, -60],
  [4.6, [0, 9.4, 0], 26, 8, 17, -70],
  [10.4, [0, 9.5, 0], 14, 6, 16, -70],
  [11.2, [0.3, 8.8, 0], 34, 24, 19, -170],
  [16.4, [0.3, 8.8, 0], 22, 22, 18, -170],
  [17.4, [-2.6, 1.8, 0], 22, 22, 14, -190],
  [22.4, [-2.6, 1.8, 0], 34, 20, 13, -190],
  [22.6, MXV, 18, 58, 19, -170],
  [30.0, MXV, 32, 50, 16, -170],
  [30.2, [-2.0, 3.9, 0], 8, 10, 17, -170],
  [36.2, [-1.8, 4.6, 0], 22, 12, 19, -170],
  [37.0, [0, 8.9, 0], 24, 16, 12.5, -170],
  [42.2, [0, 8.9, 0], 36, 14, 12, -170],
  [43.0, [0, 15, -2.6], 34, 10, 26, -150],
  [48.2, [0, 15, -2.6], 24, 8, 25, -150],
  [49.0, [0, 9, 0], 8, 6, 46, -150],
  [52.2, [0, 9, 0], 2, 6, 45, -150],
  [54.9, [0, 11, 0], 22, 14, 62, -110],
  [58.0, [0, 11, 0], 22 + 6 * 3.1 / 3.6, 14, 62 - 4 * 3.1 / 3.6, -110],
];
function camAt(t) {
  if (t >= S.loop[0]) { const k = CAM[0], k2 = CAM[1], u = smooth((t - S.loop[0]) / 3.6); return camFrom(k, k2, u); }
  let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const a = CAM[i], b = CAM[i + 1]; return camFrom(a, b, smooth((t - a[0]) / (b[0] - a[0])));
}
function camFrom(a, b, u) {
  const tg = a[1].map((v, k) => lerp(v, b[1][k], u)); const L = (k) => lerp(a[k], b[k], u);
  const yaw = L(2) * Math.PI / 180, pit = L(3) * Math.PI / 180, d = L(4);
  return { p: [tg[0] + d * Math.cos(pit) * Math.sin(yaw), tg[1] + d * Math.sin(pit), tg[2] + d * Math.cos(pit) * Math.cos(yaw)], l: tg, off: L(5) };
}

// ---------------- 2D overlay ----------------
const out = document.getElementById('out'); const ctx = out.getContext('2d'); ctx.imageSmoothingEnabled = false;
function rect(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(R2(x), R2(y), R2(w), R2(h)); }
function frame(x, y, w, h, col, th = 2) { rect(x, y, w, th, col); rect(x, y + h - th, w, th, col); rect(x, y, th, h, col); rect(x + w - th, y, th, h, col); }
function pline(x0, y0, x1, y1, col, th = 2, dash = 0, off = 0) {
  ctx.fillStyle = col; const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 2);
  for (let i = 0; i <= n; i++) { if (dash && Math.floor((i + off) / dash) % 2) continue; const u = n ? i / n : 0; ctx.fillRect(R2(lerp(x0, x1, u)), R2(lerp(y0, y1, u)), th, th); }
}
function stripes(x, y, w, h) { // barber-pole stripes
  for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) { const k = Math.floor((i + j) / 6) % 3; ctx.fillStyle = k === 0 ? UI.red : k === 1 ? UI.white : UI.blue; ctx.fillRect(R2(x) + i, R2(y) + j, 2, 2); }
}
function project(v) { const p = new THREE.Vector3(...v).project(camera); return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, p.z]; }
const typed = (s, t0, t, cps = 40) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps)));
const popK = (t, t0) => backOut((t - t0) / 0.3);

function topBar(t, tag, tagCol, zoom, layer) {
  // tag (left)
  const tw = textWidth(tag, 3) + 30;
  rect(18, 30, tw + 4, 46, UI.black); rect(20, 32, tw, 42, tagCol); frame(24, 36, tw - 8, 34, 'rgba(255,255,255,0.55)');
  drawText(ctx, tag, 20 + tw / 2, 43, 3, UI.white, 'center', null, 1);
  // gauge (center): magnification on a log scale
  const cx = 384, cy = 88; ctx.fillStyle = UI.gold; ctx.beginPath(); ctx.arc(cx, cy, 60, Math.PI, 0); ctx.fill();
  ctx.fillStyle = UI.cream; ctx.beginPath(); ctx.arc(cx, cy, 50, Math.PI, 0); ctx.fill(); rect(cx - 64, cy, 128, 8, UI.gold);
  for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; pline(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38, cx + Math.cos(a) * 46, cy + Math.sin(a) * 46, UI.black); }
  const ang = Math.PI + clamp(Math.log10(zoom) / Math.log10(3000)) * Math.PI + Math.sin(t * 9) * 0.03;
  pline(cx, cy - 2, cx + Math.cos(ang) * 40, cy + Math.sin(ang) * 40, UI.red, 4);
  rect(cx - 5, cy - 6, 10, 10, UI.black);
  // counter (right)
  rect(496, 32, 206, 44, UI.black); rect(500, 36, 198, 36, UI.gold); rect(578, 40, 116, 28, UI.navy);
  drawText(ctx, 'LAYER', 506, 46, 2, UI.black, 'left', null, 1);
  const s = String(layer).padStart(4, '0'); for (let i = 0; i < 4; i++) drawText(ctx, s[i], 590 + i * 26, 46, 2, i === 0 && layer < 1000 ? UI.grey : UI.white, 'left', null, 1);
}
function header(t, t0, num, title, sub, subCol = UI.red) {
  const k = popK(t, t0); const y = lerp(-140, 104, k);
  const x = 28, w = 664, h = 106;
  rect(x - 2, y - 2, w + 4, h + 4, UI.black); rect(x, y, w, h, UI.gold); rect(x + 6, y + 6, w - 12, h - 12, UI.cream);
  stripes(x + 8, y + 8, 14, h - 16); stripes(x + w - 22, y + 8, 14, h - 16);
  const s = title.length > 24 ? 3 : 4;
  drawText(ctx, title, 360, y + (s === 4 ? 18 : 22), s, UI.black, 'center', null, s === 4 ? 2 : 1);
  drawText(ctx, typed(sub, t0 + 0.25, t, 45), 360, y + 70, 2, subCol, 'center', null, 1);
  if (num) { const cx = x + 12, cy = y + 4; ctx.fillStyle = UI.gold; ctx.beginPath(); ctx.arc(cx, cy, 22, 0, 7); ctx.fill(); ctx.fillStyle = UI.red; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 7); ctx.fill();
    drawText(ctx, String(num), cx + 1, cy - 9, 3, UI.white, 'center', null, 1); }
  return y + h;
}
function subBanner(t, t0, text, y, col = UI.blue) {
  if (t < t0) return; const k = clamp((t - t0) / 0.2); const w = textWidth(text, 2) + 36;
  const ww = w * k; rect(360 - ww / 2 - 2, y - 2, ww + 4, 40, UI.black); rect(360 - ww / 2, y, ww, 36, UI.gold); rect(360 - ww / 2 + 4, y + 4, ww - 8, 28, UI.cream);
  if (k >= 1) drawText(ctx, typed(text, t0 + 0.15, t, 50), 360, y + 11, 2, col, 'center', null, 1);
}
function label(text, anchor, lx, ly, t, t0, tab = UI.red, t1 = 1e9) {
  if (t < t0 || t > t1) return;
  const a = project(anchor); if (a[2] > 1) return;
  const k = clamp((t - t0) / 0.25); const w = textWidth(text, 2) + 30, h = 30;
  const bx = lx - w / 2, by = ly - h / 2;
  const ex = lerp(lx, a[0], k), ey = lerp(ly, a[1], k);
  const sx = a[0] < bx ? bx : a[0] > bx + w ? bx + w : lx, sy = a[1] < by ? by : by + h;
  pline(sx, sy, ex, ey, UI.black, 2); pline(sx + 2, sy, ex + 2, ey, 'rgba(255,255,255,0.6)', 2);
  if (k >= 1) { rect(a[0] - 5, a[1] - 5, 10, 10, UI.black); rect(a[0] - 3, a[1] - 3, 6, 6, UI.white); }
  rect(bx - 2, by - 2, w + 4, h + 4, UI.black); rect(bx, by, w, h, UI.white); rect(bx, by, 10, h, tab);
  drawText(ctx, typed(text, t0, t, 60), bx + 18, by + 8, 2, UI.black, 'left', null, 1);
}
function beam(p0, p1, t, on, col = UI.violet) {
  const a = project(p0), b = project(p1); if (a[2] > 1 || b[2] > 1) return;
  const o = -t * 30;
  pline(a[0], a[1], b[0], b[1], on ? 'rgba(160,110,255,0.45)' : 'rgba(120,110,160,0.25)', 8);
  if (on) pline(a[0], a[1], b[0], b[1], '#f1e8ff', 2, 5, o);
}
function chip(x, y, text, col, k) {
  if (k <= 0) return; const w = textWidth(text, 2) + 20; const yy = y + (1 - backOut(k)) * 30;
  rect(x - 2, yy - 2, w + 4, 34, UI.black); rect(x, yy, w, 30, col); drawText(ctx, text, x + 10, yy + 8, 2, UI.white, 'left', null, 1); return w;
}
function slicePanel(t, st, x, y) {
  rect(x - 2, y - 2, 248, 198, UI.black); rect(x, y, 244, 194, UI.gold); rect(x + 4, y + 4, 236, 186, UI.cream);
  drawText(ctx, `SLICE L${String(st.layer).padStart(4, '0')}`, x + 14, y + 12, 2, UI.black, 'left', null, 1);
  rect(x + 12, y + 36, 220, 144, '#05060c');
  drawMask(ctx, x + 14, y + 38, 216, 140, 4, st.printed, st.expose > 0.5 ? '#f3ecff' : '#4a3d78', '#121528');
}

// ---------------- frame ----------------
let lastShellOpaque = true;
function renderAt(t) {
  const st = printState(t);
  const tt = st.tt;
  // shell fade (cut-away from step 3 to the chain)
  const cut = t < S.loop[0] ? ease(16.6, 17.6, t) * (1 - ease(52.4, 53.4, t)) : 0;
  const op = 1 - cut * 0.88;
  const opaqueShell = op > 0.98;
  for (const m of shellMats) { m.transparent = !opaqueShell; m.opacity = op; m.depthWrite = opaqueShell; if (opaqueShell !== lastShellOpaque) m.needsUpdate = true; }
  lastShellOpaque = opaqueShell;
  // lid
  const lidOpen = t < S.loop[0] ? ease(3.7, 4.7, t) * (1 - ease(52.6, 54.0, t)) : 0;
  lidPivot.rotation.x = -lidOpen * 1.75;
  // carriage & models
  carriage.position.y = st.plateY;
  clipPlane.constant = -(st.plateY - st.printed) + 0.002;
  // UV on
  const uv = st.expose * (0.85 + 0.15 * Math.sin(t * 50));
  uvLight.intensity = uv * 8;
  cone.material.opacity = uv * 0.16;
  ledEmitter.material.color.setHex(uv > 0.3 ? 0xf2eaff : 0x5a4a8a);
  dmdWin.material.color.setHex(uv > 0.3 ? 0xd9c8ff : 0x8a7ab8);
  blades.rotation.z = t * 14;
  // FEP flex
  const arr = fep.geometry.attributes.position.array, b0 = fep.userData.base;
  for (let i = 0; i < arr.length; i += 3) { const x = b0[i], z = b0[i + 2]; arr[i + 1] = b0[i + 1] + st.fepD * Math.exp(-(x * x / 6 + z * z / 3)); }
  fep.geometry.attributes.position.needsUpdate = true;
  // projected image on the window
  projCtx.clearRect(0, 0, 120, 80); projCtx.fillStyle = '#000'; projCtx.fillRect(0, 0, 120, 80);
  if (uv > 0.3) drawMask(projCtx, 0, 0, 120, 80, 1, st.printed, '#c8b0ff', null);
  projTex.needsUpdate = true;
  // DMD mirrors
  const patK = Math.floor(st.c);
  for (const m of mirrors) {
    const on = mirrorPattern(patK, m.i, m.j);
    const target = (on ? 1 : -1) * 0.36;
    const flip = clamp((st.p) / 0.05);                 // mirrors snap at the start of each cycle
    const prev = (mirrorPattern(patK - 1, m.i, m.j) ? 1 : -1) * 0.36;
    m.g.quaternion.setFromAxisAngle(diag, lerp(prev, target, backOut(flip)));
    m.m.material = on ? (uv > 0.3 ? mOnGlow : mOn) : mOff;
  }
  inBeam.material.opacity = uv * 0.12;
  // camera
  const cm = camAt(t); camera.position.set(...cm.p); camera.lookAt(...cm.l);
  const k = cm.off; if (k >= 0) camera.setViewOffset(W, H + 2 * k, 0, 2 * k, W, H); else camera.setViewOffset(W, H - 2 * k, 0, 0, W, H);
  camera.updateMatrixWorld();
  // render passes
  renderer.setRenderTarget(rtColor); renderer.render(scene, camera);
  const hidden = [];
  for (const m of transp) { hidden.push(m.visible); m.visible = false; }
  const shellHide = !opaqueShell; const shellVis = [];
  if (shellHide) shell.traverse((o) => { if (o.isMesh) { shellVis.push([o, o.visible]); o.visible = false; } });
  for (const m of opaque) { if (!m.userData.nmat) m.userData.nmat = new THREE.MeshNormalMaterial({ clippingPlanes: m.material.clippingPlanes, side: m.material.side }); m.userData.mat = m.material; m.material = m.userData.nmat; }
  const bg = scene.background; scene.background = null;
  renderer.setRenderTarget(rtNormal); renderer.setClearColor(0x8080ff, 1); renderer.render(scene, camera);
  scene.background = bg;
  for (const m of opaque) m.material = m.userData.mat;
  transp.forEach((m, i) => (m.visible = hidden[i])); shellVis.forEach(([o, v]) => (o.visible = v));
  // transitions: cream dither wipe at scene jumps
  const wipes = [4.2, 22.6, 30.2, 54.9];
  let w = 0; for (const c of wipes) w = Math.max(w, 1 - Math.abs(t - c) / 0.3);
  postMat.uniforms.wipe.value = clamp(w);
  postMat.uniforms.flash.value = 0;
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  ctx.drawImage(glCanvas, 0, 0);
  overlay(t, st);
}

function overlay(t, st) {
  const P = (v) => v; // readability helper
  const isExp = st.expose > 0.5;
  // ---- title (and the loop ending) ----
  if (t < S.title[1] || t >= S.loop[0]) {
    const t0 = t < S.title[1] ? 0 : S.loop[0];
    topBar(t, 'REAL SIZE', UI.red, 1, st.layer);
    const k = popK(t, t0 + 0.05); const y = lerp(-260, 112, k);
    rect(26, y - 2, 668, 214, UI.black); rect(28, y, 664, 210, UI.gold); rect(36, y + 8, 648, 194, UI.cream);
    for (let i = 0; i < 14; i++) { ctx.fillStyle = Math.floor(t * 4 + i) % 2 ? '#fff3b0' : UI.gold; ctx.beginPath(); ctx.arc(52 + i * 47, y + 8, 5, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(52 + i * 47, y + 202, 5, 0, 7); ctx.fill(); }
    stripes(44, y + 18, 14, 174); stripes(662, y + 18, 14, 174);
    drawText(ctx, 'HOW DOES A', 360, y + 26, 4, UI.black, 'center', null, 2);
    drawText(ctx, 'DENTAL 3D', 360, y + 72, 6, UI.red, 'center', '#7a1e22', 2);
    drawText(ctx, 'PRINTER WORK?', 360, y + 132, 5, UI.black, 'center', null, 2);
    const by = y + 220; rect(60, by, 600, 40, UI.black); rect(62, by + 2, 596, 36, UI.red);
    drawText(ctx, 'DLP: 1 UV FLASH = 1 WHOLE LAYER', 360, by + 13, 2, UI.white, 'center', null, 1);
    return;
  }
  // ---- step 1: build plate ----
  if (t < S.s1[1]) {
    topBar(t, '3x ZOOM', UI.blue, 3, st.layer);
    header(t, S.s1[0], 1, 'THE TOOTH GROWS UPSIDE DOWN', 'IT HANGS FROM THE BUILD PLATE');
    subBanner(t, S.s1[0] + 1.2, 'EACH LAYER = 50 µM (HALF A HAIR)', 236);
    label('BUILD PLATE', [2.4, st.plateY + 0.15, 1.6], 540, 470, t, 5.6);
    label('DENTAL ARCH', [1.3, st.plateY - 1.1, 0.4], 180, 980, t, 6.2);
    label(st.phase === 'peel' ? 'LIFT: NEW RESIN FLOWS IN' : 'NEW LAYER CURES HERE', [0.0, 8.15 + st.lift * 0.4, 0.6], 420, 1110, t, 7.0, UI.blue);
    return;
  }
  // ---- step 2: vat ----
  if (t < S.s2[1]) {
    topBar(t, '4x ZOOM', UI.blue, 4, st.layer);
    header(t, S.s2[0], 2, 'A TRAY OF LIQUID RESIN', 'ITS CLEAR FILM FLOOR LETS THE UV IN');
    subBanner(t, S.s2[0] + 1.2, 'NON-STICK FILM: THE LAYER PEELS OFF', 236);
    label('RESIN VAT', [3.2, 9.9, 2.4], 560, 440, t, 11.4);
    label('PHOTO-RESIN', [2.2, 9.0, 2.2], 170, 470, t, 11.9, UI.gold);
    label('CLEAR FEP FILM', [-1.5, 8.07 + st.fepD * 0.3, 1.8], 190, 1040, t, 12.6, UI.blue);
    label('HEATER ~30°C', [-2.4, 8.05, 2.35], 520, 1110, t, 13.4);
    return;
  }
  // ---- step 3: UV LED ----
  if (t < S.s3[1]) {
    topBar(t, '4x ZOOM', UI.blue, 4, st.layer);
    header(t, S.s3[0], 3, 'WHERE DOES THE UV COME FROM?', 'A POWERFUL UV LED: 385-405 NM', UI.violet);
    subBanner(t, S.s3[0] + 1.4, 'INVISIBLE LIGHT THAT HARDENS RESIN', 236);
    beam([LED.x, 1.4, 0], [DMD.x + 0.05, DMD.y, 0], t, isExp);
    label('UV LED', [-2.4, 1.35, 0.3], 560, 470, t, 17.6, UI.violet);
    label('HEAT SINK', [-3.1, 0.6, 0.6], 170, 1030, t, 18.3, UI.grey);
    label('COOLING FAN', [-2.4, 0.75, 1.25], 520, 1110, t, 18.9, UI.blue);
    label(isExp ? 'LED ON: EXPOSING' : 'LED OFF: PLATE LIFTS', [-4.25, 3.5, 0], 200, 440, t, 19.6, isExp ? UI.violet : UI.grey);
    return;
  }
  // ---- step 4: DMD ----
  if (t < S.s4[1]) {
    topBar(t, '2000x ZOOM', UI.blue, 2000, st.layer);
    header(t, S.s4[0], 4, 'WHO DRAWS THE TOOTH SHAPE?', 'A DMD CHIP: ~2 MILLION TINY MIRRORS');
    subBanner(t, S.s4[0] + 1.4, '1 MIRROR = 1 PIXEL, FLIPS ±12°', 236);
    const on = mirrors.find((m) => mirrorPattern(Math.floor(st.c), m.i, m.j)) || mirrors[40];
    const off = mirrors.find((m) => !mirrorPattern(Math.floor(st.c), m.i, m.j));
    if (isExp) for (const m of mirrors) if (mirrorPattern(Math.floor(st.c), m.i, m.j)) {
      const a = project([MX + m.x, 1.2, m.z]); pline(a[0], a[1], a[0] + 50, a[1] - 120, 'rgba(200,170,255,0.55)', 2, 4, -t * 30);
    }
    label('ON: LIGHT -> LENS', [MX + on.x, 1.2, on.z], 200, 450, t, 23.6, UI.violet);
    label('OFF: LIGHT DUMPED', [MX + off.x, 1.2, off.z], 520, 1070, t, 24.4, UI.grey);
    label('PATTERN = THIS LAYER', [MX + 4.6, 0.5, 3.4], 470, 1140, t, 25.6, UI.blue);
    subBanner(t, 26.8, 'MIRRORS FLIP THOUSANDS OF TIMES/S', 1186, UI.red);
    return;
  }
  // ---- step 5: lens + mirror ----
  if (t < S.s5[1]) {
    topBar(t, '3x ZOOM', UI.blue, 3, st.layer);
    header(t, S.s5[0], 5, 'THE LENS SHARPENS THE IMAGE', 'A 45° MIRROR BOUNCES IT UP');
    subBanner(t, S.s5[0] + 1.4, 'EACH PIXEL LANDS ~50-65 µM WIDE', 236);
    beam([LED.x, 1.4, 0], [DMD.x + 0.05, DMD.y, 0], t, isExp);
    beam([DMD.x + 0.05, DMD.y, 0], [LENS0.x, 3.5, 0], t, isExp);
    beam([LENS1.x, 3.5, 0], [MIRROR.x - 0.1, 3.5, 0], t, isExp);
    beam([MIRROR.x, 3.6, 0], [0, 8.0, 0], t, isExp);
    label('PROJECTION LENS', [-2.5, 4.1, 0.5], 200, 1060, t, 30.8, UI.blue);
    label('FOLD MIRROR 45°', [0.6, 4.0, 0.6], 520, 1130, t, 31.6, UI.gold);
    label('DMD CHIP', [-4.3, 3.5, 0.3], 160, 450, t, 32.4, UI.red);
    label('TO THE VAT', [0, 7.8, 1.2], 540, 440, t, 33.2, UI.violet);
    return;
  }
  // ---- step 6: one flash = one layer ----
  if (t < S.s6[1]) {
    topBar(t, '10x ZOOM', UI.blue, 10, st.layer);
    header(t, S.s6[0], 6, 'ONE FLASH = ONE WHOLE LAYER', 'UV TURNS LIQUID INTO SOLID IN ~1-2 S', UI.violet);
    subBanner(t, S.s6[0] + 1.4, 'THE WHOLE SLICE CURES AT ONCE', 236);
    label(isExp ? 'UV IMAGE ON THE FILM' : 'FILM PEELS AWAY', [0.4, 8.1, 0.9], 470, 1100, t, 37.2, isExp ? UI.violet : UI.blue);
    label('CURED, STUCK TO LAST LAYER', [-0.9, st.plateY - st.printed + 0.15, 0.4], 360, 440, t, 38.0, UI.gold);
    slicePanel(t, st, 30, 980);
    return;
  }
  // ---- step 7: Z axis ----
  if (t < S.s7[1]) {
    topBar(t, '2x ZOOM', UI.blue, 2, st.layer);
    header(t, S.s7[0], 7, 'WHAT LIFTS THE PLATE?', 'STEPPER MOTOR + BALL SCREW');
    subBanner(t, S.s7[0] + 1.4, 'MOVES IN STEPS OF A FEW MICRONS', 236);
    label('STEPPER MOTOR', [1.3, 22.4, -3.0], 540, 380, t, 43.2, UI.red);
    label('BALL SCREW', [0.15, 17.5, -3.0], 170, 470, t, 43.9, UI.grey);
    label('FORCE SENSOR', [0.55, st.plateY + 2.3, -2.2], 540, 880, t, 44.7, UI.red);
    label('FEELS EACH PEEL', [0.55, st.plateY + 2.3, -2.2], 520, 940, t, 45.4, UI.blue);
    // little force graph
    const gx = 40, gy = 1060; rect(gx - 2, gy - 2, 300, 140, UI.black); rect(gx, gy, 296, 136, UI.cream);
    drawText(ctx, 'PEEL FORCE', gx + 12, gy + 10, 2, UI.black, 'left', null, 1);
    rect(gx + 12, gy + 34, 272, 90, '#101326');
    let prev = null;
    for (let i = 0; i < 68; i++) { const s2 = printState(t - (67 - i) * 0.07); let f = s2.phase === 'peel' ? Math.max(0, Math.sin(Math.PI * clamp((s2.p - 0.42) / 0.12))) : 0;
      const x = gx + 16 + i * 4, y = gy + 116 - f * 70; if (prev) pline(prev[0], prev[1], x, y, f > 0.6 ? '#ff6a5a' : '#7de0ff'); prev = [x, y]; }
    return;
  }
  // ---- chain ----
  if (t < S.chain[1]) {
    topBar(t, 'CUT-AWAY', UI.blue, 1, st.layer);
    header(t, S.chain[0], 0, 'THE WHOLE CHAIN', 'LIGHT -> IMAGE -> SOLID LAYER', UI.blue);
    beam([LED.x, 1.4, 0], [DMD.x + 0.05, DMD.y, 0], t, isExp);
    beam([DMD.x + 0.05, DMD.y, 0], [LENS0.x, 3.5, 0], t, isExp);
    beam([LENS1.x, 3.5, 0], [MIRROR.x - 0.1, 3.5, 0], t, isExp);
    beam([MIRROR.x, 3.6, 0], [0, 8.0, 0], t, isExp);
    const items = [['UV LED', '#7a4dff'], ['DMD', UI.red], ['LENS', UI.blue], ['MIRROR', '#3a8fa0'], ['RESIN', '#c98a3a'], ['PLATE', UI.green]];
    let x = 36, y = 1090;
    items.forEach(([s, c], i) => {
      const k = clamp((t - S.chain[0] - 0.4 - i * 0.35) / 0.3);
      if (i === 3) { x = 36; y = 1150; }
      const w = chip(x, y, s, c, k); if (!w) return; x += w + 10;
      if (i !== 2 && i !== 5 && k >= 1) { drawText(ctx, '>', x + 2, y + 8, 2, UI.white, 'left', UI.black, 1); x += 24; }
    });
    return;
  }
  // ---- real speed / summary ----
  topBar(t, 'REAL SIZE', UI.red, 1, st.layer);
  header(t, S.real[0], 0, 'A FULL ARCH IN ~30-60 MIN', 'THEN: WASH IN ALCOHOL + UV POST-CURE', UI.blue);
  if (t > S.real[0] + 0.8) subBanner(t, S.real[0] + 0.8, 'PRINT DONE! 460 / 460 LAYERS', 236, UI.green);
}

window.renderAt = (t) => { renderAt(t); return true; };
window.grab = () => out.toDataURL('image/png');
window.DUR = DUR;
window.ready = true;
