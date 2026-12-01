import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { drawText as pixText } from './font.js';

THREE.ColorManagement.enabled = false;
const RW = 360, RH = 640, DUR = 57.6;

// ---------------- palette (taken from the reference) ----------------
const C = {
  bg: 0x262a46, red: 0xe2513b, gold: 0xf2b544, blue: 0x4c6fd8, cream: 0xf4ead2, white: 0xf7f7fb,
  slate: 0x8d93a8, slateD: 0x4a4f66, navy: 0x2e3350, mint: 0x5ec98f, mintD: 0x3e9e6c, teal: 0x2b8f8c, tealL: 0x3aa9a3,
  copper: 0xe0893e, violet: 0x9a6bff, resin: 0xf6dc9a, tile: 0xefe2c4, tileD: 0xd9c9a6, silver: 0xc9cfdc, amber: 0xff9a3a,
};
const UI = { cream: '#f6ead0', red: '#d9433a', blue: '#3b5fc9', black: '#1c1c26', gold: '#f2b544', goldD: '#c98a2a',
  white: '#ffffff', violet: '#7a4dff', green: '#2f9a5f', grey: '#8d93a8', navy: '#1b1e33', mint: '#3fae74' };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const ease = (a, b, t) => smooth((t - a) / (b - a));
const backOut = (t) => { t = clamp(t); const s = 1.7; return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2); };
const fract = (x) => x - Math.floor(x);
const I = Math.round;

// ---------------- renderer + post (low-res pixel art) ----------------
const glCanvas = document.createElement('canvas'); glCanvas.width = RW; glCanvas.height = RH;
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.localClippingEnabled = true;
// colour pass rendered at 2x then box-filtered in the post shader (softer, cleaner pixels)
const SS = 2;
const rtColor = new THREE.WebGLRenderTarget(RW * SS, RH * SS, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
rtColor.depthTexture = new THREE.DepthTexture(RW * SS, RH * SS, THREE.UnsignedIntType);
const rtNormal = new THREE.WebGLRenderTarget(RW, RH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
rtNormal.depthTexture = new THREE.DepthTexture(RW, RH, THREE.UnsignedIntType);
const postMat = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  uniforms: { tColor: { value: rtColor.texture }, tCDepth: { value: rtColor.depthTexture }, tNormal: { value: rtNormal.texture }, tDepth: { value: rtNormal.depthTexture },
    res: { value: new THREE.Vector2(RW, RH) }, near: { value: 1.0 }, far: { value: 300 }, wipe: { value: 0 },
    focus: { value: 20 }, dof: { value: 1 }, dark: { value: 0 }, bgTint: { value: new THREE.Color(0x232745) } },
  vertexShader: `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.,1.); }`,
  fragmentShader: `
    precision highp float;
    in vec2 vUv; out vec4 outColor;
    uniform sampler2D tColor, tCDepth, tNormal, tDepth; uniform vec2 res; uniform float near, far, wipe, focus, dof, dark; uniform vec3 bgTint;
    const float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
    float lin(float z){ z = z*2.-1.; return (2.*near*far)/(far+near-z*(far-near)); }
    float dN(vec2 uv){ return lin(texture(tDepth, uv).x); }
    void main(){
      vec2 px = 1./res;
      float d = dN(vUv);
      // depth of field: blur only what is behind the focus distance
      float coc = clamp((d - focus*1.15)/(focus*0.8), 0., 1.) * dof;
      vec3 c = vec3(0.); float wsum = 0.;
      for(int i=0;i<16;i++){
        float a = float(i)*2.39996; float r = sqrt(float(i)+0.5)/4.*coc*5.;
        vec2 o = vec2(cos(a), sin(a))*r*px;
        float dd = lin(texture(tCDepth, vUv+o).x);
        float w = (dd > focus*1.1 || i==0) ? 1. : 0.15;
        c += texture(tColor, vUv+o).rgb*w; wsum += w;
      }
      c /= wsum;
      // far background darkens toward navy in close-ups (like the reference)
      float far01 = clamp((d - focus*1.08)/(focus*0.45), 0., 1.);
      c = mix(c, bgTint*0.95 + c*0.18, far01*dark*0.94);
      // outlines (depth + normals), coloured instead of pure black
      vec3 n = texture(tNormal, vUv).xyz*2.-1.;
      // robust edges: a neighbour only counts if the pixel after it agrees (kills single-pixel raster noise)
      float edge = 0.; float cnt = 0.;
      vec2 offs[4] = vec2[4](vec2(1.,0.),vec2(-1.,0.),vec2(0.,1.),vec2(0.,-1.));
      for(int i=0;i<4;i++){
        vec2 u1 = vUv + offs[i]*px, u2 = vUv + offs[i]*px*2.;
        float d1 = dN(u1), d2 = dN(u2); vec3 n1 = texture(tNormal, u1).xyz*2.-1., n2 = texture(tNormal, u2).xyz*2.-1.;
        float de = min((d1-d)/min(d,d1), (d2-d)/min(d,d2));
        float ne = min(1.-dot(n,n1), 1.-dot(n,n2));
        float e = max(step(0.09, de), step(0.75, ne));
        float any1 = max(step(0.09, abs(d1-d)/min(d,d1)), step(0.75, 1.-dot(n,n1)));
        cnt += any1; edge = max(edge, e);
      }
      if (cnt > 3.5) edge = 0.;
      edge *= (1.-coc);
      c = mix(c, c*0.28 + vec3(0.06,0.05,0.12), edge*0.85);
      // gentle posterize + ordered dither for the pixel-art banding
      vec2 cell = floor(gl_FragCoord.xy);
      int bi = int(mod(cell.x,4.)) + int(mod(cell.y,4.))*4;
      float th = B[bi]/16. - 0.47;
      float lv = 26.;
      c = floor(c*lv + 0.5 + th*0.12)/lv;
      float w = step(B[bi]/16. + 0.03, wipe);
      c = mix(c, vec3(0.965,0.918,0.816), w);
      outColor = vec4(c,1.);
    }`,
  depthTest: false, depthWrite: false,
});
const postScene = new THREE.Scene(); const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// ---------------- scene ----------------
const scene = new THREE.Scene(); scene.background = new THREE.Color(C.bg);
const camera = new THREE.PerspectiveCamera(34, RW / RH, 1.0, 300);
scene.add(new THREE.HemisphereLight(0xcdd8ff, 0x6a4a40, 0.42 * Math.PI));
const key = new THREE.DirectionalLight(0xfff1dc, 0.95 * Math.PI); key.position.set(9, 20, 14); scene.add(key);
const rim = new THREE.DirectionalLight(0x9fb4ff, 0.35 * Math.PI); rim.position.set(-14, 8, -12); scene.add(rim);
const uvLight = new THREE.PointLight(C.violet, 0, 7, 1.3); uvLight.position.set(0, 8.4, 0); scene.add(uvLight);

const opaque = [], transp = [];
const mat = (color, o = {}) => new THREE.MeshPhongMaterial({ color, shininess: o.shininess ?? 38, specular: o.specular ?? 0x3a3a3a, ...o });
const basic = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
function addMesh(parent, geo, m, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); parent.add(mesh);
  (m.transparent ? transp : opaque).push(mesh); return mesh;
}
const rbox = (p, x0, y0, z0, x1, y1, z1, m, r = 0.18) => {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0; r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const mesh = addMesh(p, new RoundedBoxGeometry(w, h, d, 3, Math.max(0.001, r)), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  if (!m.transparent && r > 0.05 && w > 0.4 && h > 0.4 && d > 0.4) { // solid core fills hairline seams of the rounded mesh
    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.9 * r, h - 0.9 * r, d - 0.9 * r), m); mesh.add(core); opaque.push(core); }
  return mesh;
};
const cyl = (p, r, h, m, x, y, z, seg = 28) => addMesh(p, new THREE.CylinderGeometry(r, r, h, seg), m, x, y, z);

const M = {
  red: mat(C.red, { shininess: 60, specular: 0x555555 }), gold: mat(C.gold, { shininess: 70, specular: 0x665533 }),
  blue: mat(C.blue), cream: mat(C.cream, { shininess: 20 }), white: mat(C.white), slate: mat(C.slate, { shininess: 60 }),
  slateD: mat(C.slateD, { shininess: 50 }), navy: mat(C.navy), mint: mat(C.mint), mintD: mat(C.mintD), copper: mat(C.copper, { shininess: 80 }),
  silver: mat(C.silver, { shininess: 90, specular: 0x777777 }), teal: mat(C.teal, { shininess: 5 }), tealL: mat(C.tealL, { shininess: 5 }),
  tile: mat(C.tile, { shininess: 10 }), tileD: mat(C.tileD, { shininess: 5 }),
};

// ---------------- environment: teal lab wall, lit mirror, tiled counter ----------------
rbox(scene, -40, -1.6, -10, 40, 0, 10, M.tile, 0.1);
for (let i = -20; i <= 20; i++) rbox(scene, i * 2 - 0.04, -0.03, -10, i * 2 + 0.04, 0.01, 10, M.tileD, 0.01);
for (let i = -5; i <= 5; i++) rbox(scene, -40, -0.03, i * 2 - 0.04, 40, 0.01, i * 2 + 0.04, M.tileD, 0.01);
rbox(scene, -40, -1.6, -10.6, 40, 44, -10, M.teal, 0.05);
for (let i = 0; i < 9; i++) rbox(scene, -40, 2 + i * 4.6, -10.05, 40, 2.2 + i * 4.6, -9.95, M.tealL, 0.02);
// mirror with bulbs behind the printer
rbox(scene, -9, 7, -10.0, 9, 30, -9.5, M.gold, 0.4);
rbox(scene, -8.2, 7.8, -9.6, 8.2, 29.2, -9.3, mat(0x9cc9d6, { shininess: 100, specular: 0x999999 }), 0.2);
rbox(scene, -8.2, 15, -9.32, 8.2, 16.2, -9.28, mat(0xbfe3ec), 0.02);
const bulbs = [];
for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const b = addMesh(scene, new THREE.SphereGeometry(0.55, 14, 10), basic(0xfff2b8), s * 8.9, 9 + i * 3.8, -9.2); bulbs.push(b); }
// shelf + bottles
rbox(scene, -18, 15, -10, -10.5, 15.5, -7.4, M.gold, 0.1);
[[-16.6, C.blue, 2.4], [-14.3, C.red, 3.0], [-12, C.mint, 2.2]].forEach(([x, c, h]) => {
  cyl(scene, 0.85, h, mat(c, { shininess: 70 }), x, 15.5 + h / 2, -8.7); cyl(scene, 0.45, 0.7, M.navy, x, 15.5 + h + 0.35, -8.7);
  rbox(scene, x - 0.86, 15.5 + h * 0.3, -8.7, x + 0.86, 15.5 + h * 0.62, -7.83, M.cream, 0.05);
});
rbox(scene, 10.5, 15, -10, 18, 15.5, -7.4, M.gold, 0.1);
[[12, C.gold, 2.0], [14.2, C.cream, 2.8], [16.4, C.blue, 2.2]].forEach(([x, c, h]) => {
  cyl(scene, 0.85, h, mat(c, { shininess: 70 }), x, 15.5 + h / 2, -8.7); cyl(scene, 0.45, 0.7, M.navy, x, 15.5 + h + 0.35, -8.7);
});
// wash & cure station
rbox(scene, 8.5, 0, -5, 15, 7.4, 2, mat(C.blue, { shininess: 50 }), 0.6);
rbox(scene, 9.3, 1.6, 1.8, 14.2, 5.8, 2.15, M.navy, 0.3);
cyl(scene, 2.4, 3.2, mat(C.amber, { transparent: true, opacity: 0.65, depthWrite: false }), 11.75, 9.0, -1.5);
// tray of finished models
rbox(scene, -15, 0, -1.5, -8.5, 0.45, 4, M.navy, 0.2);

// ---------------- printer shell (becomes glass for the cut-away) ----------------
const shellMats = [mat(C.red, { shininess: 60, specular: 0x555555 }), mat(C.gold, { shininess: 70, specular: 0x665533 }), mat(C.navy), mat(C.white)];
const [sR, sG, sN, sW] = shellMats;
const shell = new THREE.Group(); scene.add(shell);
rbox(shell, -5, 0, -4.6, 5, 7.6, 4.6, sR, 0.6);
rbox(shell, -5.08, 6.2, -4.68, 5.08, 7.0, 4.68, sG, 0.4);
rbox(shell, 1.4, 2.2, 4.4, 4.0, 4.8, 4.72, sN, 0.3);
rbox(shell, -3.9, 2.6, 4.45, -2.9, 3.6, 4.72, sW, 0.45);
const screenM = basic(0x7ee3f0); const screen = rbox(shell, 1.65, 2.45, 4.6, 3.75, 4.55, 4.76, screenM, 0.15);
for (const [x, z] of [[-4.2, -3.8], [4.2, -3.8], [-4.2, 3.8], [4.2, 3.8]]) cyl(scene, 0.4, 0.3, M.navy, x, -0.05, z);
// deck (always visible), with the projection window
const deck = new THREE.Group(); scene.add(deck);
rbox(deck, -5.15, 7.62, -4.75, -2.8, 8.0, 4.75, M.cream, 0.15); rbox(deck, 2.8, 7.62, -4.75, 5.15, 8.0, 4.75, M.cream, 0.15);
rbox(deck, -2.9, 7.62, 2.0, 2.9, 8.0, 4.75, M.cream, 0.15); rbox(deck, -2.9, 7.62, -4.75, 2.9, 8.0, -2.0, M.cream, 0.15);
addMesh(deck, new THREE.BoxGeometry(5.6, 0.06, 4.0), mat(0xbfefff, { transparent: true, opacity: 0.35, depthWrite: false }), 0, 7.8, 0);
rbox(deck, -3.1, 8.0, -2.55, 3.1, 8.1, -2.2, M.red, 0.04); rbox(deck, -3.1, 8.0, 2.2, 3.1, 8.1, 2.55, M.red, 0.04);
rbox(scene, -4.7, 0, -4.3, 4.7, 0.3, 4.3, M.slateD, 0.1);

// ---------------- light engine ----------------
const engine = new THREE.Group(); scene.add(engine);
const LED = new THREE.Vector3(-2.4, 1.35, 0);
rbox(engine, -3.0, 0.3, -0.7, -1.8, 0.9, 0.7, M.copper, 0.12);
for (let i = 0; i < 7; i++) rbox(engine, -3.25, 0.3, -0.78 + i * 0.26, -1.55, 0.98, -0.68 + i * 0.26, M.silver, 0.04);
rbox(engine, -2.8, 0.95, -0.5, -2.0, 1.25, 0.5, M.gold, 0.1);
const ledEm = rbox(engine, -2.62, 1.22, -0.32, -2.18, 1.42, 0.32, basic(0x5a4a8a), 0.08);
const fan = new THREE.Group(); fan.position.set(-2.4, 0.78, 1.2); engine.add(fan);
addMesh(fan, new THREE.TorusGeometry(0.6, 0.1, 8, 28), M.navy);
addMesh(fan, new THREE.CylinderGeometry(0.62, 0.62, 0.1, 28), M.slateD, 0, 0, -0.08).rotation.x = Math.PI / 2;
const blades = new THREE.Group(); fan.add(blades);
for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.rotation.z = i / 5 * Math.PI * 2; blades.add(g);
  const b = rbox(g, -0.12, 0.1, -0.03, 0.12, 0.55, 0.03, M.blue, 0.03); b.rotation.y = 0.5; }
cyl(fan, 0.17, 0.2, M.gold, 0, 0, 0.05).rotation.x = Math.PI / 2;
const DMD = new THREE.Vector3(-4.25, 3.5, 0);
rbox(engine, -4.62, 2.2, -1.4, -4.45, 4.8, 1.4, M.mint, 0.05);
rbox(engine, -4.47, 2.85, -0.72, -4.3, 4.15, 0.72, M.slateD, 0.08);
const dmdWin = rbox(engine, -4.32, 3.15, -0.42, -4.22, 3.85, 0.42, basic(0x9a8acc), 0.03);
for (let i = 0; i < 5; i++) cyl(engine, 0.11, 0.3, M.gold, -4.4, 2.5, -1.1 + i * 0.55, 10).rotation.z = Math.PI / 2;
const LENS0 = new THREE.Vector3(-3.6, 3.5, 0), LENS1 = new THREE.Vector3(-1.4, 3.5, 0);
cyl(engine, 0.62, 2.2, M.slateD, -2.5, 3.5, 0).rotation.z = Math.PI / 2;
for (const x of [-3.55, -2.5, -1.45]) cyl(engine, 0.7, 0.18, M.gold, x, 3.5, 0).rotation.z = Math.PI / 2;
for (const x of [-3.66, -1.34]) cyl(engine, 0.5, 0.05, mat(0xcff6ff, { shininess: 120, specular: 0xffffff }), x, 3.5, 0).rotation.z = Math.PI / 2;
rbox(engine, -3.45, 0.3, -0.75, -3.2, 2.9, -0.5, M.slate, 0.06); rbox(engine, -1.8, 0.3, -0.75, -1.55, 2.9, -0.5, M.slate, 0.06);
const MIRROR = new THREE.Vector3(0, 3.5, 0);
const mir = new THREE.Group(); mir.position.copy(MIRROR); mir.rotation.z = Math.PI / 4; engine.add(mir);
rbox(mir, -1.3, -0.14, -1.1, 1.3, 0.0, 1.1, M.slateD, 0.06);
addMesh(mir, new THREE.BoxGeometry(2.3, 0.04, 2.0), mat(0xeef8ff, { shininess: 140, specular: 0xffffff }), 0, 0.02, 0);
rbox(engine, -0.2, 0.3, -0.95, 0.2, 2.6, -0.65, M.slate, 0.06); rbox(engine, -0.2, 0.3, 0.65, 0.2, 2.6, 0.95, M.slate, 0.06);
const coneGeo = new THREE.CylinderGeometry(2.4 * Math.SQRT2, 0.75 * Math.SQRT2, 4.3, 4, 1, true); coneGeo.rotateY(Math.PI / 4); coneGeo.scale(1, 1, 1.6 / 2.4);
const cone = addMesh(scene, coneGeo, basic(C.violet, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 0, 5.75, 0);
rbox(engine, 2.5, 0.3, -3.7, 4.4, 2.6, -1.2, M.slate, 0.2);
for (let i = 0; i < 5; i++) rbox(engine, 2.7 + i * 0.35, 0.9, -1.25, 2.85 + i * 0.35, 2.2, -1.12, M.navy, 0.04);
rbox(engine, 2.4, 0.3, 0.5, 4.4, 0.48, 3.9, M.mint, 0.05);
for (let i = 0; i < 3; i++) cyl(engine, 0.22, 0.6, M.gold, 2.8 + i * 0.6, 0.78, 3.3, 14);
for (let i = 0; i < 3; i++) rbox(engine, 2.7 + i * 0.55, 0.48, 1.0, 3.1 + i * 0.55, 0.68, 1.6, M.navy, 0.04);
const projCanvas = document.createElement('canvas'); projCanvas.width = 120; projCanvas.height = 80;
const projCtx = projCanvas.getContext('2d');
const projTex = new THREE.CanvasTexture(projCanvas); projTex.magFilter = projTex.minFilter = THREE.NearestFilter;
const projPlane = addMesh(scene, new THREE.PlaneGeometry(4.8, 3.2), basic(0xffffff, { map: projTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 8.12, 0);
projPlane.rotation.x = -Math.PI / 2;

// ---------------- vat ----------------
const vat = new THREE.Group(); scene.add(vat);
rbox(vat, -3.25, 8.0, -2.45, 3.25, 9.8, -2.2, M.slateD, 0.08); rbox(vat, -3.25, 8.0, -2.3, -3.0, 9.8, 2.3, M.slateD, 0.08); rbox(vat, 3.0, 8.0, -2.3, 3.25, 9.8, 2.3, M.slateD, 0.08);
addMesh(vat, new THREE.BoxGeometry(6.3, 1.8, 0.12), mat(0xdfeeff, { transparent: true, opacity: 0.25, depthWrite: false, shininess: 120, specular: 0xffffff }), 0, 8.9, 2.32);
rbox(vat, -3.4, 9.8, -2.6, 3.4, 10.05, -2.2, M.gold, 0.08); rbox(vat, -3.4, 9.8, 2.2, 3.4, 10.05, 2.6, M.gold, 0.08);
rbox(vat, -3.4, 9.8, -2.2, -3.0, 10.05, 2.2, M.gold, 0.08); rbox(vat, 3.0, 9.8, -2.2, 3.4, 10.05, 2.2, M.gold, 0.08);
rbox(vat, -3.4, 8.0, 2.2, 3.4, 8.25, 2.6, M.slateD, 0.08);
for (const s of [-1, 1]) cyl(vat, 0.24, 0.45, M.gold, s * 3.55, 9.0, 0).rotation.z = Math.PI / 2;
const fepGeo = new THREE.PlaneGeometry(6.0, 4.4, 36, 26); fepGeo.rotateX(-Math.PI / 2);
const fep = addMesh(vat, fepGeo, mat(0xbdf2fa, { transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, shininess: 120 }), 0, 8.06, 0);
fep.userData.base = fepGeo.attributes.position.array.slice();
addMesh(vat, new THREE.BoxGeometry(6.0, 1.15, 4.4), mat(C.resin, { transparent: true, opacity: 0.32, depthWrite: false }), 0, 8.66, 0);

// ---------------- Z axis ----------------
const zax = new THREE.Group(); scene.add(zax);
rbox(zax, -1.0, 7.9, -4.5, 1.0, 21.6, -3.45, M.cream, 0.3);
for (const x of [-0.8, 0.8]) cyl(zax, 0.11, 13.4, M.blue, x, 14.8, -3.25, 12);
cyl(zax, 0.16, 12.8, M.gold, 0, 14.7, -3.0, 12);
for (let i = 0; i < 30; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.045, 6, 14), mat(0xc98a2a)); r.rotation.x = Math.PI / 2; r.position.set(0, 8.6 + i * 0.42, -3.0); zax.add(r); opaque.push(r); }
// motor: grey can + gold collar (like the reference motor)
cyl(zax, 1.15, 0.5, M.gold, 0, 21.85, -3.2);
cyl(zax, 1.1, 1.9, M.slate, 0, 23.05, -3.2);
cyl(zax, 1.12, 0.25, M.slateD, 0, 24.1, -3.2);
cyl(zax, 0.35, 0.3, M.gold, 0, 24.35, -3.2);
for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cyl(zax, 0.06, 1.9, M.slateD, Math.cos(a) * 1.11, 23.05, -3.2 + Math.sin(a) * 1.11, 6); }
// carriage + plate
const carriage = new THREE.Group(); scene.add(carriage);
rbox(carriage, -1.25, 1.3, -3.35, 1.25, 3.4, -2.45, M.blue, 0.25);
cyl(carriage, 0.36, 0.8, M.gold, 0, 2.35, -3.0, 14);
const forceSensor = rbox(carriage, -0.6, 1.8, -2.5, 0.6, 2.75, -1.85, M.red, 0.15);
rbox(carriage, -0.5, 1.95, -1.9, 0.5, 2.55, 0.1, M.cream, 0.2);
rbox(carriage, -1.0, 0.3, -0.9, 1.0, 1.0, 0.9, M.silver, 0.2); rbox(carriage, -0.42, 0.95, -0.42, 0.42, 2.0, 0.42, M.silver, 0.1);
cyl(carriage, 0.42, 0.55, M.gold, 0, 2.75, 0);
rbox(carriage, -2.45, 0.0, -1.65, 2.45, 0.34, 1.65, M.silver, 0.12);
const modelGroup = new THREE.Group(); carriage.add(modelGroup);

// ---------------- dental models ----------------
const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const modelMat = mat(0xfaf3e2, { clippingPlanes: [clipPlane], side: THREE.DoubleSide, shininess: 45, specular: 0x4a4a4a });
const gumMat = mat(0xf1b6a6, { clippingPlanes: [clipPlane], side: THREE.DoubleSide, shininess: 30 });
const ARCH = { cx: 0, cz: -1.0, Rx: 1.3, Rz: 1.25, b: 0.36, baseH: 0.8 };
const teeth = [], crowns = [];
{
  const { cx, cz, Rx, Rz, b, baseH } = ARCH; const sh = new THREE.Shape(); const N = 28;
  for (let i = 0; i <= N; i++) { const th = -Math.PI / 2 + Math.PI * i / N; const x = cx + (Rx + b) * Math.sin(th), z = cz + (Rz + b) * Math.cos(th); i ? sh.lineTo(x, z) : sh.moveTo(x, z); }
  for (let i = N; i >= 0; i--) { const th = -Math.PI / 2 + Math.PI * i / N; sh.lineTo(cx + (Rx - b) * Math.sin(th), cz + (Rz - b) * Math.cos(th)); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth: baseH - 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 2 }); geo.rotateX(Math.PI / 2); geo.translate(0, -0.05, 0);
  addMesh(modelGroup, geo, gumMat);
  const spec = [[0.17, 1.0], [0.16, 0.95], [0.2, 1.2], [0.22, 1.0], [0.23, 0.95], [0.29, 0.9], [0.3, 0.85]];
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const th = s * (8 + i * 11.8) * Math.PI / 180; const x = cx + Rx * Math.sin(th), z = cz + Rz * Math.cos(th); const [r, len] = spec[i];
    addMesh(modelGroup, new THREE.CylinderGeometry(r * 0.85, r, len, 16), modelMat, x, -baseH - len / 2, z);
    addMesh(modelGroup, new THREE.SphereGeometry(r, 16, 10), modelMat, x, -baseH - len, z).scale.y = 0.6;
    teeth.push({ x, z, r, len });
  }
  for (const x of [-1.85, 1.85]) {
    const z = 1.0;
    cyl(modelGroup, 0.05, 0.5, modelMat, x - 0.1, -0.25, z, 8); cyl(modelGroup, 0.05, 0.5, modelMat, x + 0.1, -0.25, z, 8);
    addMesh(modelGroup, new THREE.CylinderGeometry(0.27, 0.31, 0.6, 18), modelMat, x, -0.8, z);
    addMesh(modelGroup, new THREE.SphereGeometry(0.31, 18, 8), modelMat, x, -1.1, z).scale.y = 0.5;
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

// ---------------- lid ----------------
const lidPivot = new THREE.Group(); lidPivot.position.set(0, 25.0, -4.7); scene.add(lidPivot);
const L = new THREE.Group(); L.position.set(0, -25.0, 4.7); lidPivot.add(L);
const lidMat = mat(0xffc070, { transparent: true, opacity: 0.22, depthWrite: false, shininess: 120, specular: 0xffffff });
addMesh(L, new RoundedBoxGeometry(10, 16.8, 9.3, 3, 0.6), lidMat, 0, 16.6, 0);
rbox(L, -5.05, 24.8, -4.7, 5.05, 25.2, 4.7, M.gold, 0.15);
rbox(L, -1.6, 25.2, 3.1, 1.6, 25.55, 4.0, M.cream, 0.15);

// ---------------- DMD macro scene ----------------
const MX = 90;
const macro = new THREE.Group(); macro.position.set(MX, 0, 0); scene.add(macro);
rbox(macro, -11, -1.0, -8, 11, -0.6, 8, M.mint, 0.1);
for (let i = 0; i < 9; i++) rbox(macro, -8 + i * 2, -0.6, 5.6, -7.2 + i * 2, -0.3, 6.6, M.gold, 0.1);
for (let i = 0; i < 6; i++) cyl(macro, 0.4, 0.8, M.gold, -9 + i * 0.9, -0.2, -6.5, 16);
rbox(macro, -6.6, -0.6, -4.8, 6.6, 0.4, 4.8, M.slateD, 0.3);
rbox(macro, -5.6, 0.35, -3.8, 5.6, 0.55, 3.8, M.gold, 0.1);
rbox(macro, -5.2, 0.4, -3.4, 5.2, 0.62, 3.4, M.navy, 0.05);
const MC = 12, MR = 8, PITCH = 0.82, MSIZE = 0.68;
const mirrors = [];
const mOn = mat(0xd4d9e8, { shininess: 140, specular: 0xffffff }), mGlow = mat(0xf3eeff, { emissive: 0x6a48c8, shininess: 140, specular: 0xffffff }), mOff = mat(0x5a5f7c, { shininess: 90, specular: 0x888888 });
for (let j = 0; j < MR; j++) for (let i = 0; i < MC; i++) {
  const x = (i - (MC - 1) / 2) * PITCH, z = (j - (MR - 1) / 2) * PITCH;
  cyl(macro, 0.07, 0.5, M.slate, x, 0.87, z, 8);
  const g = new THREE.Group(); g.position.set(x, 1.15, z); macro.add(g);
  const m = rbox(g, -MSIZE / 2, -0.03, -MSIZE / 2, MSIZE / 2, 0.03, MSIZE / 2, mOff, 0.02);
  mirrors.push({ g, m, i, j, x, z });
}
const inBeam = addMesh(macro, new THREE.BoxGeometry(11, 0.02, 7.6), basic(C.violet, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 0, 1.3, 0);
const diag = new THREE.Vector3(1, 0, 1).normalize();
function mirrorPattern(k, i, j) {
  const d = [0.4, 1.0, 1.5][((k % 3) + 3) % 3];
  const px = -2.4 + 4.8 * (i + 0.5) / MC, pz = -1.6 + 3.2 * (j + 0.5) / MR;
  return inside(px, pz, d) || inside(px + 0.15, pz, d) || inside(px, pz + 0.15, d);
}

// ---------------- timeline ----------------
const S = { title: [0, 4.2], s1: [4.2, 10.6], s2: [10.6, 16.6], s3: [16.6, 22.6], s4: [22.6, 30.2], s5: [30.2, 36.4],
  s6: [36.4, 42.4], s7: [42.4, 48.4], chain: [48.4, 52.4], real: [52.4, 54.9], loop: [54.9, DUR] };
const CYC = 2.4;
function printState(t) {
  const tt = t >= S.loop[0] ? t - S.loop[0] : t;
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

// camera keys: [t, target, yaw, pitch, dist, offsetPx(low-res; + = content up), focusDist]
const MXV = [MX, 1.2, 0];
const CAM = [
  [0.0, [0, 11.0, 0], 20, 12, 50, -45],
  [3.6, [0, 11.0, 0], 27, 13, 46, -45],
  [4.6, [0, 9.4, 0], 26, 8, 17, -35],
  [10.4, [0, 9.5, 0], 14, 6, 16, -35],
  [11.2, [0.3, 8.8, 0], 34, 24, 19, -85],
  [16.4, [0.3, 8.8, 0], 22, 22, 18, -85],
  [17.4, [-2.6, 1.8, 0], 22, 22, 14, -95],
  [22.4, [-2.6, 1.8, 0], 34, 20, 13, -95],
  [22.6, MXV, 18, 58, 19, -85],
  [30.0, MXV, 32, 50, 16, -85],
  [30.2, [-2.0, 3.9, 0], 8, 10, 17, -85],
  [36.2, [-1.8, 4.6, 0], 22, 12, 19, -85],
  [37.0, [0, 8.9, 0], 24, 16, 12.5, -85],
  [42.2, [0, 8.9, 0], 36, 14, 12, -85],
  [43.0, [0, 15, -2.6], 34, 10, 26, -75],
  [48.2, [0, 15, -2.6], 24, 8, 25, -75],
  [49.0, [0, 10.5, 0], 8, 6, 54, -60],
  [52.2, [0, 10.5, 0], 2, 6, 52, -60],
  [54.9, [0, 11.0, 0], 20, 12, 50, -45],
];
function camAt(t) {
  if (t >= S.loop[0]) return camFrom(CAM[0], CAM[1], smooth((t - S.loop[0]) / 3.6));
  let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const a = CAM[i], b = CAM[i + 1]; return camFrom(a, b, smooth((t - a[0]) / (b[0] - a[0])));
}
function camFrom(a, b, u) {
  const tg = a[1].map((v, k) => lerp(v, b[1][k], u)); const L2 = (k) => lerp(a[k], b[k], u);
  const yaw = L2(2) * Math.PI / 180, pit = L2(3) * Math.PI / 180, d = L2(4);
  return { p: [tg[0] + d * Math.cos(pit) * Math.sin(yaw), tg[1] + d * Math.sin(pit), tg[2] + d * Math.cos(pit) * Math.cos(yaw)], l: tg, off: L2(5), focus: d };
}

// ---------------- UI drawing (360x640, pixel-crisp text) ----------------
const ui = document.createElement('canvas'); ui.width = RW; ui.height = RH;
const ctx = ui.getContext('2d'); ctx.imageSmoothingEnabled = false;
const out = document.getElementById('out'); const octx = out.getContext('2d'); octx.imageSmoothingEnabled = false;
const tcache = new Map();
function textImg(text, font, color) {
  const k = font + '|' + color + '|' + text; let c = tcache.get(k); if (c) return c;
  const m = document.createElement('canvas').getContext('2d'); m.font = font;
  const w = Math.ceil(m.measureText(text).width) + 4; const fs = parseInt(font.match(/(\d+)px/)[1]);
  c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.ceil(fs * 1.5);
  const x = c.getContext('2d'); x.font = font; x.fillStyle = color; x.textBaseline = 'alphabetic'; x.fillText(text, 2, Math.ceil(fs * 1.12));
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 3; i < p.length; i += 4) p[i] = p[i] > 120 ? 255 : 0;
  x.putImageData(d, 0, 0); c.fs = fs; tcache.set(k, c); return c;
}
function text(str, x, y, font, color, align = 'left', shadow = null) {
  if (!str) return 0; const im = textImg(str, font, color); let xx = x;
  if (align === 'center') xx = x - (im.width - 4) / 2; else if (align === 'right') xx = x - (im.width - 4);
  if (shadow) ctx.drawImage(textImg(str, font, shadow), I(xx - 1), I(y - im.fs * 0.12 + 1));
  ctx.drawImage(im, I(xx - 2), I(y - im.fs * 0.12)); return im.width - 4;
}
const tw = (str, font) => textImg(str, font, '#000').width - 4;
const F = { title: (s) => `${s}px Alfa`, sub: (s) => `800 ${s}px Inter`, lab: '800 8px Inter' };
function rect(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(I(x), I(y), I(w), I(h)); }
function frame(x, y, w, h, col) { rect(x, y, w, 1, col); rect(x, y + h - 1, w, 1, col); rect(x, y, 1, h, col); rect(x + w - 1, y, 1, h, col); }
function pline(x0, y0, x1, y1, col, th = 1, dash = 0, off = 0) {
  ctx.fillStyle = col; const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
  for (let i = 0; i <= n; i++) { if (dash && Math.floor((i + off) / dash) % 2) continue; const u = n ? i / n : 0; ctx.fillRect(I(lerp(x0, x1, u)), I(lerp(y0, y1, u)), th, th); }
}
function disc(cx, cy, r, col) { ctx.fillStyle = col; for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.6)); ctx.fillRect(I(cx - w), I(cy + y), w * 2 + 1, 1); } }
function stripes(x, y, w, h, ph = 0) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = Math.floor((i + j + ph) / 3) % 4; ctx.fillStyle = k === 0 ? UI.red : k === 2 ? UI.blue : UI.white; ctx.fillRect(I(x) + i, I(y) + j, 1, 1); }
}
function project(v) { const p = new THREE.Vector3(...v).project(camera); return [(p.x * 0.5 + 0.5) * RW, (-p.y * 0.5 + 0.5) * RH, p.z]; }
const typed = (s, t0, t, cps = 40) => s.slice(0, Math.max(0, Math.floor((t - t0) * cps)));
const popK = (t, t0) => backOut((t - t0) / 0.3);

function topBar(t, tag, tagCol, zoom, layer) {
  // hanging string + tag
  pline(60, 6, 180, 0, '#0f1020'); pline(60, 6, 40, 22, '#0f1020'); pline(60, 6, 110, 22, '#0f1020'); rect(58, 4, 4, 4, '#0f1020');
  const tf = F.title(12); const w = tw(tag, tf) + 16;
  rect(7, 21, w + 2, 20, '#0f1020'); rect(8, 22, w, 18, tagCol); frame(10, 24, w - 4, 14, 'rgba(255,255,255,0.6)');
  text(tag, 8 + w / 2, 27, tf, UI.white, 'center');
  // gauge
  const cx = 186, cy = 46; disc(cx, cy, 31, '#0f1020'); disc(cx, cy, 30, UI.gold); disc(cx, cy, 25, UI.cream); rect(cx - 32, cy, 64, 12, 'rgba(0,0,0,0)');
  ctx.clearRect(0, 0, 0, 0);
  rect(cx - 33, cy + 1, 66, 14, '#0f1020'); rect(cx - 32, cy + 1, 64, 12, UI.gold); rect(cx - 30, cy + 3, 60, 1, UI.goldD);
  for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; pline(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18, cx + Math.cos(a) * 23, cy + Math.sin(a) * 23, UI.black); }
  for (let i = 8; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; pline(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19, cx + Math.cos(a) * 23, cy + Math.sin(a) * 23, UI.red); }
  const ang = Math.PI + (0.06 + 0.88 * clamp(Math.log10(zoom) / Math.log10(3000))) * Math.PI + Math.sin(t * 11) * 0.025;
  pline(cx, cy, cx + Math.cos(ang) * 21, cy + Math.sin(ang) * 21, UI.red, 2); rect(cx - 2, cy - 2, 5, 5, UI.black);
  // counter
  rect(246, 23, 108, 20, '#0f1020'); rect(247, 24, 106, 18, UI.gold); rect(286, 27, 64, 12, UI.navy);
  text('LAYER', 252, 29, F.sub(8), UI.black);
  const s = String(layer).padStart(4, '0'); for (let i = 0; i < 4; i++) pixText(ctx, s[i], 293 + i * 14, 29, 1, i === 0 ? UI.grey : UI.cream);
}
function header(t, t0, num, title, sub, subCol = UI.red) {
  const k = popK(t, t0); const y = lerp(-70, 54, k);
  const x = 14, w = 332, h = 56;
  rect(x - 1, y - 1, w + 2, h + 2, '#0f1020'); rect(x, y, w, h, UI.gold); rect(x + 3, y + 3, w - 6, h - 6, UI.cream);
  rect(x + 3, y + h - 5, w - 6, 2, '#e3d2ad');
  stripes(x + 4, y + 4, 7, h - 8, t * 12); stripes(x + w - 11, y + 4, 7, h - 8, t * 12);
  let size = 17; while (tw(title, F.title(size)) > 290 && size > 11) size--;
  text(title, 180, y + 10, F.title(size), UI.black, 'center');
  text(typed(sub, t0 + 0.25, t, 45), 180, y + 34, F.sub(9), subCol, 'center');
  if (num) { const cx = x + 6, cy = y + 2; disc(cx, cy, 11, '#0f1020'); disc(cx, cy, 10, UI.gold); disc(cx, cy, 8, UI.red); text(String(num), cx, cy - 7, F.title(11), UI.white, 'center'); }
}
function subBanner(t, t0, str, y, col = UI.blue) {
  if (t < t0) return; const k = clamp((t - t0) / 0.2); const w = tw(str, F.sub(9)) + 22; const ww = Math.max(6, w * k);
  rect(180 - ww / 2 - 1, y - 1, ww + 2, 20, '#0f1020'); rect(180 - ww / 2, y, ww, 18, UI.gold); rect(180 - ww / 2 + 2, y + 2, ww - 4, 14, UI.cream);
  if (k >= 1) text(typed(str, t0 + 0.15, t, 50), 180, y + 4, F.sub(9), col, 'center');
}
function label(str, anchor, lx, ly, t, t0, tab = UI.red, t1 = 1e9) {
  if (t < t0 || t > t1) return;
  const a = project(anchor); if (a[2] > 1) return;
  const k = clamp((t - t0) / 0.25); const w = tw(str, F.lab) + 14, h = 14;
  const bx = lx - w / 2, by = ly - h / 2;
  const ex = lerp(lx, a[0], k), ey = lerp(ly, a[1], k);
  const sx = a[0] < bx ? bx : a[0] > bx + w ? bx + w : lx, sy = a[1] < by ? by + 1 : by + h - 1;
  pline(sx, sy, ex, ey, '#11121c');
  if (k >= 1) { rect(a[0] - 2, a[1] - 2, 5, 5, '#11121c'); rect(a[0] - 1, a[1] - 1, 3, 3, UI.white); }
  rect(bx - 1, by - 1, w + 2, h + 2, '#11121c'); rect(bx, by, w, h, UI.white); rect(bx, by, 4, h, tab);
  text(typed(str, t0, t, 60), bx + 8, by + 3, F.lab, UI.black);
}
function beam(p0, p1, t, on) {
  const a = project(p0), b = project(p1); if (a[2] > 1 || b[2] > 1) return;
  pline(a[0], a[1], b[0], b[1], on ? 'rgba(160,110,255,0.45)' : 'rgba(120,110,160,0.22)', 4);
  if (on) pline(a[0], a[1], b[0], b[1], '#f1e8ff', 1, 3, -t * 20);
}
function spinArcs(center, r, t, col = UI.red, speed = 6) { // red dashed motion circles (as in the reference)
  const c = project(center); if (c[2] > 1) return;
  const e = project([center[0] + r, center[1], center[2]]); const R = Math.max(8, Math.hypot(e[0] - c[0], e[1] - c[1]));
  ctx.fillStyle = col;
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2 + t * speed; if (i % 8 > 4) continue; ctx.fillRect(I(c[0] + Math.cos(a) * R), I(c[1] + Math.sin(a) * R * 0.55), 2, 1); }
}
function arrowV(p, up, t, col = UI.blue) {
  const a = project(p); if (a[2] > 1) return; const dir = up ? -1 : 1; const bob = Math.sin(t * 8) * 2;
  for (let i = 0; i < 14; i++) rect(a[0], a[1] + dir * i + bob, 2, 1, col);
  for (let i = 0; i < 5; i++) { rect(a[0] - i, a[1] + dir * (14 - i) + bob, 1, 1, col); rect(a[0] + 1 + i, a[1] + dir * (14 - i) + bob, 1, 1, col); }
}
function chip(x, y, str, col, k) {
  if (k <= 0) return 0; const w = tw(str, F.sub(9)) + 12; const yy = y + (1 - backOut(k)) * 14;
  rect(x - 1, yy - 1, w + 2, 18, '#0f1020'); rect(x, yy, w, 16, col); rect(x, yy + 13, w, 3, 'rgba(0,0,0,0.25)');
  text(str, x + 6, yy + 3, F.sub(9), UI.white); return w;
}
function slicePanel(st, x, y) {
  rect(x - 1, y - 1, 124, 100, '#0f1020'); rect(x, y, 122, 98, UI.gold); rect(x + 2, y + 2, 118, 94, UI.cream);
  text(`SLICE L${String(st.layer).padStart(4, '0')}`, x + 8, y + 5, F.sub(8), UI.black);
  rect(x + 6, y + 18, 110, 74, '#07080f');
  drawMask(ctx, x + 7, y + 19, 108, 72, 2, st.printed, st.expose > 0.5 ? '#f3ecff' : '#4a3d78', '#121528');
}

// ---------------- frame ----------------
let lastShellOpaque = true;
function renderAt(t) {
  const st = printState(t);
  const cut = t < S.loop[0] ? ease(16.6, 17.6, t) * (1 - ease(52.4, 53.4, t)) : 0;
  const op = 1 - cut * 0.85; const opaqueShell = op > 0.98;
  for (const m of shellMats) { m.transparent = !opaqueShell; m.opacity = op; m.depthWrite = opaqueShell; if (opaqueShell !== lastShellOpaque) m.needsUpdate = true; }
  lastShellOpaque = opaqueShell;
  const lidOpen = t < S.loop[0] ? ease(3.7, 4.7, t) * (1 - ease(52.6, 54.0, t)) : 0;
  lidPivot.rotation.x = -lidOpen * 1.75;
  carriage.position.y = st.plateY;
  clipPlane.constant = -(st.plateY - st.printed) + 0.002;
  const uv = st.expose * (0.85 + 0.15 * Math.sin(t * 50));
  uvLight.intensity = uv * 8; cone.material.opacity = uv * 0.16;
  ledEm.material.color.setHex(uv > 0.3 ? 0xf2eaff : 0x5a4a8a);
  dmdWin.material.color.setHex(uv > 0.3 ? 0xd9c8ff : 0x9a8acc);
  screenM.color.setHex(uv > 0.3 ? 0xc6a8ff : 0x7ee3f0);
  blades.rotation.z = t * 14;
  bulbs.forEach((b, i) => b.material.color.setHex((Math.floor(t * 3) + i) % 4 ? 0xfff2b8 : 0xffd36a));
  const arr = fep.geometry.attributes.position.array, b0 = fep.userData.base;
  for (let i = 0; i < arr.length; i += 3) { const x = b0[i], z = b0[i + 2]; arr[i + 1] = b0[i + 1] + st.fepD * Math.exp(-(x * x / 6 + z * z / 3)); }
  fep.geometry.attributes.position.needsUpdate = true;
  projCtx.fillStyle = '#000'; projCtx.fillRect(0, 0, 120, 80);
  if (uv > 0.3) drawMask(projCtx, 0, 0, 120, 80, 1, st.printed, '#c8b0ff', null);
  projTex.needsUpdate = true;
  const patK = Math.floor(st.c);
  for (const m of mirrors) {
    const on = mirrorPattern(patK, m.i, m.j), prev = mirrorPattern(patK - 1, m.i, m.j);
    m.g.quaternion.setFromAxisAngle(diag, lerp(prev ? 0.36 : -0.36, on ? 0.36 : -0.36, backOut(clamp(st.p / 0.05))));
    m.m.material = on ? (uv > 0.3 ? mGlow : mOn) : mOff;
  }
  inBeam.material.opacity = uv * 0.12;
  // camera
  const cm = camAt(t); camera.position.set(...cm.p); camera.lookAt(...cm.l);
  const k = cm.off; if (k >= 0) camera.setViewOffset(RW, RH + 2 * k, 0, 2 * k, RW, RH); else camera.setViewOffset(RW, RH - 2 * k, 0, 0, RW, RH);
  camera.updateMatrixWorld();
  postMat.uniforms.focus.value = cm.focus;
  const wide = t < S.title[1] - 0.3 || t > S.loop[0] + 0.1 || (t > S.real[0] + 0.3 && t < S.loop[0]);
  postMat.uniforms.dark.value = wide ? 0 : 1;
  postMat.uniforms.dof.value = wide ? 0.6 : 1;
  // passes
  renderer.setRenderTarget(rtColor); renderer.render(scene, camera);
  const hid = []; for (const m of transp) { hid.push(m.visible); m.visible = false; }
  const sv = []; if (!opaqueShell) shell.traverse((o) => { if (o.isMesh) { sv.push([o, o.visible]); o.visible = false; } });
  for (const m of opaque) { if (!m.userData.nmat) m.userData.nmat = new THREE.MeshNormalMaterial({ clippingPlanes: m.material.clippingPlanes, side: m.material.side }); m.userData.mat = m.material; m.material = m.userData.nmat; }
  const bg = scene.background; scene.background = null;
  renderer.setRenderTarget(rtNormal); renderer.setClearColor(0x8080ff, 1); renderer.render(scene, camera);
  scene.background = bg;
  for (const m of opaque) m.material = m.userData.mat;
  transp.forEach((m, i) => (m.visible = hid[i])); sv.forEach(([o, v]) => (o.visible = v));
  let w = 0; for (const c of [4.2, 22.6, 30.2, 54.9]) w = Math.max(w, 1 - Math.abs(t - c) / 0.3);
  postMat.uniforms.wipe.value = clamp(w);
  renderer.setRenderTarget(null); renderer.render(postScene, postCam);
  ctx.clearRect(0, 0, RW, RH); ctx.drawImage(glCanvas, 0, 0);
  overlay(t, st);
  octx.drawImage(ui, 0, 0, 720, 1280);
}

function overlay(t, st) {
  const isExp = st.expose > 0.5;
  if (t < S.title[1] || t >= S.loop[0]) {
    const t0 = t < S.title[1] ? 0 : S.loop[0];
    topBar(t, 'REAL SIZE', UI.red, 1, st.layer);
    const k = popK(t, t0 + 0.05); const y = lerp(-140, 70, k);
    const x = 56, w = 248, h = 104;
    rect(x - 1, y - 1, w + 2, h + 2, '#0f1020'); rect(x, y, w, h, UI.red); rect(x + 3, y + 3, w - 6, h - 6, UI.cream);
    for (let i = 0; i < 13; i++) { const lit = (Math.floor(t * 4) + i) % 2; rect(x + 8 + i * 18.5, y + 1, 3, 1, lit ? '#fff3b0' : UI.white); rect(x + 8 + i * 18.5, y + h - 2, 3, 1, lit ? '#fff3b0' : UI.white); }
    frame(x + 5, y + 5, w - 10, h - 10, UI.red);
    text('HOW DOES A', 180, y + 12, F.title(17), UI.black, 'center');
    text('DENTAL 3D PRINTER', 180, y + 38, F.title(19), UI.red, 'center');
    text('WORK?', 180, y + 66, F.title(19), UI.black, 'center');
    const by = y + h + 2; const bw = 232;
    ctx.fillStyle = '#0f1020'; ctx.fillRect(180 - bw / 2 - 8, by - 1, bw + 16, 18);
    rect(180 - bw / 2 - 7, by, bw + 14, 16, UI.red);
    rect(180 - bw / 2 - 12, by + 3, 6, 10, UI.red); rect(180 + bw / 2 + 6, by + 3, 6, 10, UI.red);
    text('DLP: 1 UV FLASH = 1 WHOLE LAYER', 180, by + 3, F.sub(9), UI.white, 'center');
    return;
  }
  if (t < S.s1[1]) {
    topBar(t, '3x ZOOM', UI.blue, 3, st.layer);
    header(t, S.s1[0], 1, 'IT GROWS UPSIDE DOWN', 'THE TEETH HANG FROM THE BUILD PLATE');
    subBanner(t, S.s1[0] + 1.2, 'EACH LAYER = 50 µM, HALF A HAIR', 116);
    label('BUILD PLATE', [2.45, st.plateY + 0.17, 1.65], 280, 230, t, 5.6);
    label('DENTAL ARCH', [1.3, st.plateY - 1.1, 0.4], 90, 500, t, 6.2);
    label(st.phase === 'peel' ? 'LIFT: FRESH RESIN FLOWS IN' : 'NEW LAYER CURES HERE', [0.0, 8.15 + st.lift * 0.4, 0.6], 210, 560, t, 7.0, UI.blue);
    if (st.phase === 'peel') arrowV([2.9, st.plateY + 0.6, 1.6], st.p < 0.63, t);
    return;
  }
  if (t < S.s2[1]) {
    topBar(t, '4x ZOOM', UI.blue, 4, st.layer);
    header(t, S.s2[0], 2, 'A TRAY OF LIQUID RESIN', 'A CLEAR FILM FLOOR LETS THE UV IN');
    subBanner(t, S.s2[0] + 1.2, 'NON-STICK FILM: EACH LAYER PEELS OFF', 116);
    label('RESIN VAT', [3.3, 9.95, 2.4], 280, 215, t, 11.4);
    label('PHOTO-RESIN', [2.2, 8.9, 2.2], 85, 235, t, 11.9, UI.gold);
    label('CLEAR FEP FILM', [-1.5, 8.07 + st.fepD * 0.3, 1.8], 95, 520, t, 12.6, UI.blue);
    label('HEATER ~30°C', [-2.4, 8.05, 2.4], 260, 560, t, 13.4);
    return;
  }
  if (t < S.s3[1]) {
    topBar(t, '4x ZOOM', UI.blue, 4, st.layer);
    header(t, S.s3[0], 3, 'WHERE DOES THE UV COME FROM?', 'A POWERFUL UV LED: 385-405 NM', UI.violet);
    subBanner(t, S.s3[0] + 1.4, 'INVISIBLE LIGHT THAT HARDENS RESIN', 116);
    beam([LED.x, 1.4, 0], [DMD.x + 0.05, DMD.y, 0], t, isExp);
    spinArcs([-2.4, 0.78, 1.25], 0.75, t, UI.red, 9);
    label('UV LED', [-2.4, 1.35, 0.3], 280, 235, t, 17.6, UI.violet);
    label('HEAT SINK', [-3.1, 0.6, 0.7], 80, 520, t, 18.3, UI.grey);
    label('COOLING FAN', [-2.4, 0.75, 1.3], 260, 560, t, 18.9, UI.blue);
    label(isExp ? 'LED ON: EXPOSING' : 'LED OFF: PLATE LIFTS', [-4.25, 3.5, 0], 100, 220, t, 19.6, isExp ? UI.violet : UI.grey);
    return;
  }
  if (t < S.s4[1]) {
    topBar(t, '2000x ZOOM', UI.blue, 2000, st.layer);
    header(t, S.s4[0], 4, 'WHO DRAWS THE TOOTH SHAPE?', 'A DMD CHIP: ~2 MILLION TINY MIRRORS');
    subBanner(t, S.s4[0] + 1.4, '1 MIRROR = 1 PIXEL, FLIPS ±12°', 116);
    const pk = Math.floor(st.c);
    const on = mirrors.find((m) => mirrorPattern(pk, m.i, m.j)) || mirrors[40];
    const off = mirrors.find((m) => !mirrorPattern(pk, m.i, m.j));
    if (isExp) for (const m of mirrors) if (mirrorPattern(pk, m.i, m.j)) { const a = project([MX + m.x, 1.2, m.z]); pline(a[0], a[1], a[0] + 24, a[1] - 60, 'rgba(210,185,255,0.6)', 1, 3, -t * 20); }
    label('ON: LIGHT -> LENS', [MX + on.x, 1.2, on.z], 100, 225, t, 23.6, UI.violet);
    label('OFF: LIGHT DUMPED', [MX + off.x, 1.2, off.z], 260, 535, t, 24.4, UI.grey);
    label('PATTERN = THIS LAYER', [MX + 4.6, 0.5, 3.4], 235, 570, t, 25.6, UI.blue);
    subBanner(t, 26.8, 'MIRRORS FLIP THOUSANDS OF TIMES/S', 596, UI.red);
    return;
  }
  if (t < S.s5[1]) {
    topBar(t, '3x ZOOM', UI.blue, 3, st.layer);
    header(t, S.s5[0], 5, 'THE LENS SHARPENS THE IMAGE', 'A 45° MIRROR BOUNCES IT UP');
    subBanner(t, S.s5[0] + 1.4, 'EACH PIXEL LANDS ~50-65 µM WIDE', 116);
    beam([LED.x, 1.4, 0], [DMD.x + 0.05, DMD.y, 0], t, isExp); beam([DMD.x + 0.05, DMD.y, 0], [LENS0.x, 3.5, 0], t, isExp);
    beam([LENS1.x, 3.5, 0], [MIRROR.x - 0.1, 3.5, 0], t, isExp); beam([MIRROR.x, 3.6, 0], [0, 8.0, 0], t, isExp);
    label('PROJECTION LENS', [-2.5, 4.15, 0.5], 100, 530, t, 30.8, UI.blue);
    label('FOLD MIRROR 45°', [0.6, 4.0, 0.6], 260, 565, t, 31.6, UI.gold);
    label('DMD CHIP', [-4.3, 3.5, 0.3], 80, 225, t, 32.4);
    label('TO THE VAT', [0, 7.8, 1.2], 270, 220, t, 33.2, UI.violet);
    return;
  }
  if (t < S.s6[1]) {
    topBar(t, '10x ZOOM', UI.blue, 10, st.layer);
    header(t, S.s6[0], 6, 'ONE FLASH = ONE WHOLE LAYER', 'UV TURNS LIQUID TO SOLID IN ~1-2 S', UI.violet);
    subBanner(t, S.s6[0] + 1.4, 'THE WHOLE SLICE CURES AT ONCE', 116);
    label(isExp ? 'UV IMAGE ON THE FILM' : 'FILM PEELS AWAY', [0.4, 8.1, 0.9], 250, 555, t, 37.2, isExp ? UI.violet : UI.blue);
    label('CURED, STUCK TO LAST LAYER', [-0.9, st.plateY - st.printed + 0.15, 0.4], 180, 225, t, 38.0, UI.gold);
    slicePanel(st, 14, 494);
    return;
  }
  if (t < S.s7[1]) {
    topBar(t, '2x ZOOM', UI.blue, 2, st.layer);
    header(t, S.s7[0], 7, 'WHAT LIFTS THE PLATE?', 'A STEPPER MOTOR + BALL SCREW');
    subBanner(t, S.s7[0] + 1.4, 'IT MOVES IN STEPS OF A FEW MICRONS', 116);
    if (st.phase === 'peel') { spinArcs([0, 23.0, -3.2], 1.5, t, UI.red, st.p < 0.63 ? 8 : -8); arrowV([1.6, st.plateY + 0.8, 1.0], st.p < 0.63, t); }
    label('STEPPER MOTOR', [1.1, 23.0, -2.6], 270, 175, t, 43.2, UI.red);
    label('BALL SCREW', [0.15, 17.5, -3.0], 85, 230, t, 43.9, UI.gold);
    label('FORCE SENSOR', [0.6, st.plateY + 2.3, -2.2], 270, 440, t, 44.7, UI.red);
    label('FEELS EACH PEEL', [0.6, st.plateY + 2.3, -2.2], 260, 470, t, 45.4, UI.blue);
    const gx = 16, gy = 520; rect(gx - 1, gy - 1, 152, 72, '#0f1020'); rect(gx, gy, 150, 70, UI.gold); rect(gx + 2, gy + 2, 146, 66, UI.cream);
    text('PEEL FORCE', gx + 8, gy + 5, F.sub(8), UI.black); rect(gx + 6, gy + 18, 138, 46, '#101326');
    let prev = null;
    for (let i = 0; i < 68; i++) { const s2 = printState(t - (67 - i) * 0.07); const f = s2.phase === 'peel' ? Math.max(0, Math.sin(Math.PI * clamp((s2.p - 0.42) / 0.12))) : 0;
      const x = gx + 8 + i * 2, y = gy + 60 - f * 36; if (prev) pline(prev[0], prev[1], x, y, f > 0.6 ? '#ff6a5a' : '#7de0ff'); prev = [x, y]; }
    return;
  }
  if (t < S.chain[1]) {
    topBar(t, 'CUT-AWAY', UI.blue, 1, st.layer);
    header(t, S.chain[0], 0, 'THE WHOLE CHAIN', 'LIGHT -> IMAGE -> SOLID LAYER', UI.blue);
    beam([LED.x, 1.4, 0], [DMD.x + 0.05, DMD.y, 0], t, isExp); beam([DMD.x + 0.05, DMD.y, 0], [LENS0.x, 3.5, 0], t, isExp);
    beam([LENS1.x, 3.5, 0], [MIRROR.x - 0.1, 3.5, 0], t, isExp); beam([MIRROR.x, 3.6, 0], [0, 8.0, 0], t, isExp);
    const items = [['UV LED', '#7a4dff'], ['DMD', UI.red], ['LENS', UI.blue], ['MIRROR', '#3a8fa0'], ['RESIN', '#c98a2a'], ['PLATE', UI.mint]];
    // centred two rows of chips
    const rows = [items.slice(0, 3), items.slice(3)];
    rows.forEach((row, r) => {
      const widths = row.map(([s]) => tw(s, F.sub(9)) + 12); const total = widths.reduce((a, b) => a + b, 0) + (row.length - 1) * 16;
      let x = 180 - total / 2; const y = 116 + r * 24;
      row.forEach(([s, c], i) => { const idx = r * 3 + i; const k = clamp((t - S.chain[0] - 0.4 - idx * 0.35) / 0.3);
        chip(x, y, s, c, k); x += widths[i];
        if (k >= 1 && idx < 5) text('>', x + 4, y + 3, F.sub(10), UI.white, 'left', '#0f1020'); x += 16; });
    });
    return;
  }
  topBar(t, 'REAL SIZE', UI.red, 1, st.layer);
  header(t, S.real[0], 0, 'A FULL ARCH IN ~30-60 MIN', 'THEN: WASH IN ALCOHOL + UV POST-CURE', UI.blue);
  if (t > S.real[0] + 0.8) subBanner(t, S.real[0] + 0.8, 'PRINT DONE! 460 / 460 LAYERS', 116, UI.green);
}

window.renderAt = (t) => { renderAt(t); return true; };
window.grab = () => out.toDataURL('image/png');
window.DUR = DUR;
(async () => { await document.fonts.load('20px Alfa'); await document.fonts.load('800 9px Inter'); window.ready = true; })();
