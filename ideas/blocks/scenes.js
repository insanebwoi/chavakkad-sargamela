// 3D pictures for the five certificate ideas: ?s=balloon|podium|dome|mic&r=1&w=…&h=…
import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
const q = new URLSearchParams(location.search);
const W = +q.get('w') || 1500, H = +q.get('h') || 1800, R = q.get('r') || '1', which = q.get('s');
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(W, H); renderer.setClearColor(0, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.VSMShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture;
const cam = new THREE.PerspectiveCamera(22, W / H, 0.1, 200);
const sun = new THREE.DirectionalLight('#fff3df', 1.7);
sun.position.set(-4, 8, 10); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 });
sun.shadow.radius = 10; sun.shadow.blurSamples = 25; sun.shadow.bias = -0.0005;
scene.add(sun, new THREE.AmbientLight('#fff', 0.35));
scene.environmentIntensity = 0.5;
const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.25, ...o });
const add = (geo, m, p = [0, 0, 0], parent = scene) => { const x = new THREE.Mesh(geo, m); x.position.set(...p); x.castShadow = x.receiveShadow = true; parent.add(x); return x; };
function rounded(w, h, d, r = 0.1, b = 0.06) {
  const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5);
  return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 6, curveSegments: 20 }).translate(0, 0, -(d / 2 - b));
}
function label(text, color, font = '800 400px Poppins') {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = color; g.font = font; g.textAlign = 'center'; const m = g.measureText(text); g.fillText(text, 256, 256 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
const plate = (text, color, size, p, parent, font) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat('#fff', { map: label(text, color, font), transparent: true })); m.position.set(...p); m.receiveShadow = true; parent.add(m); return m; };
const BRIGHT = ['#e8453f', '#1e9e5a', '#1d4fa8', '#6a35a0', '#c4207c', '#ffc62b', '#2fa8dc', '#f5821f'];
function confetti(n, box, z, avoid = () => false) {
  for (let i = 0; i < n; i++) {
    const p = [box[0] + rnd() * (box[2] - box[0]), box[1] + rnd() * (box[3] - box[1]), z + rnd() * 1.5]; if (avoid(p)) continue;
    const round = rnd() < 0.35;
    const c = add(round ? new THREE.CylinderGeometry(0.09, 0.09, 0.02, 24) : new THREE.BoxGeometry(0.12, 0.26, 0.02), mat(BRIGHT[Math.floor(rnd() * 8)], { side: THREE.DoubleSide }), p);
    c.rotation.set(rnd() * 6, rnd() * 6, rnd() * 6); c.castShadow = false;
  }
}

if (which === 'balloon') {
  const P = () => new THREE.Path();
  const L = (...p) => { const a = P(); a.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) a.lineTo(p[i], p[i + 1]); return a; };
  const arc = (x, y, r, a0, a1, cw, ry = r) => P().absellipse(x, y, r, ry, a0, a1, cw);
  const pi = Math.PI;
  const LINES = {
    1: [L(-1, 1.05, 0.12, 1.95), L(0.12, 1.95, 0.12, -2)],
    2: [arc(0, 0.95, 1.05, pi, -0.55, true), L(0.9, 0.4, -1.05, -2), L(-1.05, -2, 1.15, -2)],
    3: [arc(-0.05, 1.03, 0.98, pi * 0.88, -pi / 2, true), arc(-0.05, -1.0, 1.08, pi / 2, -pi * 0.88, true)],
    A: [L(-1.25, -2, 0, 2), L(0, 2, 1.25, -2), L(-0.75, -0.75, 0.75, -0.75)],
    B: [L(-0.95, 2, -0.95, -2), arc(-0.15, 1.03, 0.98, pi / 2, -pi / 2, true), arc(-0.15, -0.97, 1.05, pi / 2, -pi / 2, true), L(-0.95, 2, -0.15, 2), L(-0.95, 0.05, -0.15, 0.05), L(-0.95, -2, -0.15, -2)],
    C: [arc(0.1, 0, 1.3, pi * 0.24, pi * 1.76, false, 2)],
  }[R];
  const tone = { 1: '#ffb81f', 2: '#28b36c', 3: '#2f86ff', A: '#ffb81f', B: '#28b36c', C: '#2f86ff' }[R];
  scene.environmentIntensity = 1.05;
  const foil = new THREE.MeshPhysicalMaterial({ color: tone, metalness: 0.62, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 });
  const big = new THREE.Group(); const r0 = 0.62;
  for (const p of LINES) {
    const pts = p.getSpacedPoints(60).map((v) => new THREE.Vector3(v.x, v.y, 0));
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 160, r0, 48);
    // creases of a foil balloon: small folds that fade away from each end
    const pos = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const t = uv.getX(i), a = uv.getY(i) * pi * 2, c = curve.getPointAt(Math.min(1, Math.max(0, t)));
      const edge = Math.exp(-t * 16) + Math.exp(-(1 - t) * 16);
      const k = 1 + 0.012 * Math.sin(a * 9) * edge * Math.min(1, t * 14, (1 - t) * 14);
      v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(k).add(c); pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); add(g, foil, [0, 0, 0], big);
    for (const e of [pts[0], pts.at(-1)]) add(new THREE.SphereGeometry(r0 * 0.995, 64, 48), foil, e.toArray(), big);
  }
  big.scale.z = 0.86; big.rotation.set(0.05, -0.3, -0.04); big.position.set(0, 0.75, 0); scene.add(big);
  const string = (x, y, x1, y1, w = 0.012) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, y], [x + (x1 - x) * 0.2 + 0.14, y - 0.9], [x + (x1 - x) * 0.6 - 0.1, (y + y1) / 2 - 0.3], [x1, y1]].map(([a, b]) => new THREE.Vector3(a, b, -0.3))), 60, w, 8), mat('#8a94a6')).castShadow = false;
  string(0.1, -1.85, 0.25, -5);
  [[-2.05, 1.9, '#e8453f', 0.62], [2.0, 2.45, '#c4207c', 0.5], [2.15, 0.15, '#2fa8dc', 0.68], [-1.95, -0.55, '#6a35a0', 0.55], [1.75, -1.65, '#ff8a2a', 0.44]].forEach(([x, y, c, s], i) => {
    const g = new THREE.SphereGeometry(s, 64, 48), p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const yy = p.getY(j) / s; const k = yy < 0 ? 1 - 0.2 * yy * yy : 1; p.setX(j, p.getX(j) * k); p.setZ(j, p.getZ(j) * k); p.setY(j, p.getY(j) * 1.17); }
    g.computeVertexNormals();
    add(g, mat(c, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }), [x, y, -0.6 + (i % 2) * 0.5]);
    add(new THREE.ConeGeometry(0.09, 0.13, 20), mat(c), [x, y - s * 1.2, -0.6 + (i % 2) * 0.5]);
    string(x, y - s * 1.24, 0.25 + (i - 2) * 0.05, -5);
  });
  confetti(46, [-2.9, -2.6, 2.9, 3.9], -2.2);
  cam.position.set(0, 0.1, 21); cam.lookAt(0, 0.1, 0);
}

if (which === 'podium') {
  const g = new THREE.Group(); scene.add(g);
  const place = { 1: 1, 2: 2, 3: 3 }[R] || 1;
  add(new THREE.CylinderGeometry(3.5, 3.6, 0.35, 128), mat('#ffffff'), [0, -2.02, 0], g);
  add(new THREE.CylinderGeometry(3.62, 3.62, 0.12, 128), mat('#ffc62b'), [0, -2.14, 0], g);
  const steps = { 1: [0, 2.7, '#e8453f'], 2: [-1.72, 1.9, '#1d4fa8'], 3: [1.72, 1.35, '#1e9e5a'] };
  for (const [n, [x, h, c]] of Object.entries(steps)) {
    add(rounded(1.7, h, 1.9, 0.1), mat(c), [x, -1.84 + h / 2, 0], g);
    add(rounded(1.78, 0.17, 1.98, 0.05, 0.04), mat('#fff6e2'), [x, -1.84 + h + 0.05, 0], g);
    plate(n, '#ffffff', 1.45, [x, -1.84 + h / 2, 0.955], g, '800 560px Poppins');
  }
  const [px, ph] = steps[place]; const y0 = -1.84 + ph + 0.14;
  const gold = new THREE.MeshPhysicalMaterial({ color: '#ffc53a', metalness: 0.6, roughness: 0.22, clearcoat: 1 });
  const cup = new THREE.Group(); cup.position.set(px, y0, 0.1); cup.scale.setScalar(1.22); g.add(cup);
  add(rounded(0.95, 0.3, 0.95, 0.05, 0.04), mat('#3a2150'), [0, 0.15, 0], cup);
  add(new THREE.LatheGeometry([[0, 0.3], [0.38, 0.3], [0.36, 0.38], [0.14, 0.5], [0.1, 0.78], ...new THREE.SplineCurve([[0.12, 0.84], [0.34, 0.95], [0.55, 1.2], [0.65, 1.55], [0.7, 1.86]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(40).map((v) => [v.x, v.y]), [0.75, 1.9], [0.7, 1.95], [0.62, 1.88], [0, 1.6]].map(([a, b]) => new THREE.Vector2(a, b)), 96), Object.assign(gold.clone(), { side: THREE.DoubleSide }), [0, 0, 0], cup);
  for (const s of [-1, 1]) { const h = add(new THREE.TorusGeometry(0.3, 0.065, 20, 60, Math.PI * 1.25), gold, [s * 0.68, 1.48, 0], cup); h.rotation.z = s > 0 ? -Math.PI * 0.62 : Math.PI * 0.37; }
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.13 : 0.29, a = Math.PI / 2 + (i * Math.PI) / 5; st[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
  const star = add(new THREE.ExtrudeGeometry(st, { depth: 0.05, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4 }), mat('#fff'), [0, 1.46, 0.68], cup); star.rotation.x = 0.16;
  confetti(90, [-3.7, 0.2, 3.7, 4.6], -2.2, (p) => Math.abs(p[0] - px) < 1.2 && p[1] < 3);
  g.rotation.y = -0.28;
  cam.position.set(0, 4.3, 22); cam.lookAt(0, 0.9, 0);
}

if (which === 'dome') {
  // Two families of tiles turning round a centre, as inside a mosque dome. Every ring shares its corners with the next.
  const N = 16, qn = 1.2, r0 = 1.75, G = '#c9962e';
  const COL = ['#0f6b4f', '#e9dcc0', '#c9962e', '#0b4f5c', '#1c9a72', '#e9dcc0', '#0f6b4f', '#c9962e', '#0b4f5c', '#1c9a72', '#0f6b4f'];
  const g = new THREE.Group(); scene.add(g);
  const at = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  const tile = (pts, c, z = 0, inset = 0.045) => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const s = new THREE.Shape(); pts.forEach(([x, y], i) => { const d = Math.hypot(x - cx, y - cy), k = Math.max(0.2, (d - inset * 1.7) / d); s[i ? 'lineTo' : 'moveTo'](cx + (x - cx) * k, cy + (y - cy) * k); }); s.closePath();
    const metal = c === G;
    add(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelSize: 0.022, bevelThickness: 0.035, bevelSegments: 4 }), metal ? new THREE.MeshPhysicalMaterial({ color: '#d39a22', metalness: 0.3, roughness: 0.55, clearcoat: 0 }) : mat(c, { roughness: 0.75, clearcoat: 0 }), [0, 0, z], g);
  };
  for (let k = 0; k < 7; k++) for (let i = 0; i < N; i++) {
    const a = ((i + (k % 2) / 2) * 2 * Math.PI) / N, h = Math.PI / N, A = r0 * qn ** k, B = A * qn, C2 = B * qn;
    tile([at(A, a), at(B, a + h), at(C2, a), at(B, a - h)], COL[k], 0, 0.02 + 0.006 * k);
  }
  add(new THREE.CylinderGeometry(r0 * 1.2, r0 * 1.2, 0.08, 96), mat('#fdf8ec'), [0, 0, -0.02], g).rotation.x = Math.PI / 2;
  const s = new THREE.Shape(); for (let i = 0; i < 32; i++) { const r = (i % 2 ? 0.93 : 1.06) * 1.62, a = (i * Math.PI) / 16; s[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
  add(new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 5 }), new THREE.MeshPhysicalMaterial({ color: '#e0aa3a', metalness: 0.75, roughness: 0.28, clearcoat: 0.6 }), [0, 0, 0.06], g);
  add(new THREE.CylinderGeometry(1.34, 1.34, 0.12, 96), mat('#fffaf0'), [0, 0, 0.24], g).rotation.x = Math.PI / 2;
  const num = plate(R, '#0b4f3c', 2.9, [0, 0, 0.31], g); num.castShadow = false;
  sun.intensity = 1.15; scene.environmentIntensity = 0.3;
  cam.position.set(0, 0, 30.6); cam.fov = 28; cam.updateProjectionMatrix(); cam.lookAt(0, 0, 0);
}

if (which === 'mic') {
  const m = new THREE.Group(); scene.add(m);
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#000';
  for (let y = 0; y < 34; y++) for (let x = 0; x < 34; x++) { g.beginPath(); g.arc((x + (y % 2) / 2) * 30.12, y * 30.12, 10.5, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.5); t.anisotropy = 16;
  const cm = t.clone(); cm.colorSpace = THREE.SRGBColorSpace;
  scene.environmentIntensity = 0.95;
  add(new THREE.SphereGeometry(1.42, 128, 96), new THREE.MeshPhysicalMaterial({ color: '#ffd257', map: cm, bumpMap: t, bumpScale: 6, metalness: 0.75, roughness: 0.3 }), [0, 2.35, 0], m);
  add(new THREE.TorusGeometry(1.36, 0.17, 32, 120), new THREE.MeshPhysicalMaterial({ color: '#ffb52b', metalness: 0.9, roughness: 0.18, clearcoat: 1 }), [0, 2.12, 0], m).rotation.x = Math.PI / 2;
  add(new THREE.LatheGeometry([[0.0, 1.15], [0.95, 1.2], [1.05, 1.05], [0.92, 0.7], [0.72, -0.8], [0.6, -4.4], [0.5, -4.6], [0, -4.6]].map(([a, b]) => new THREE.Vector2(a, b)), 96), Object.assign(mat('#e0246f', { roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }), { side: THREE.DoubleSide }), [0, 0, 0], m);
  const cube = new THREE.Group(); cube.position.set(0, -0.55, 0); cube.rotation.y = 0.12; m.add(cube);
  add(rounded(2.35, 2.35, 2.35, 0.22, 0.12), mat('#eef0fb', { roughness: 0.35, clearcoat: 0.6 }), [0, 0, 0], cube);
  plate(R, '#1d2f86', 2.2, [0, 0, 1.185], cube, '800 640px Poppins');
  m.rotation.set(0.24, -0.42, -0.3);
  cam.position.set(0, -0.3, 27); cam.lookAt(0, -0.3, 0);
}
renderer.render(scene, cam);
document.title = 'done';
