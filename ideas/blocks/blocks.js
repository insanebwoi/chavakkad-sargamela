// A result (1, 2, 3, A, B, C) built from toy blocks, each with a picture of a Sargamela item. ?r=1&w=1500&h=1950
import * as THREE from 'three';
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import { ICONS } from './icons.js';
const q = new URLSearchParams(location.search);
const W = +q.get('w') || 1500, H = +q.get('h') || 1950, R = q.get('r') || '1';

// s = square block; a b c d = a quarter-round corner at the top left, top right, bottom right, bottom left; / = a slope
const SHAPES = {
  1: ['/s.', '.s.', '.s.', '.s.', 'sss'],
  2: ['asb', '..s', 'asc', 's..', 'sss'],
  3: ['ssb', '..s', '.ss', '..s', 'ssc'],
  A: ['asb', 's.s', 'sss', 's.s', 's.s'],
  B: ['ssb', 's.s', 'ss*', 's.s', 'ssc'],
  C: ['asb', 's..', 's..', 's..', 'dsc'],
};
const C = { red: '#e8453f', green: '#1e9e5a', blue: '#1d4fa8', purple: '#6a35a0', pink: '#c4207c', yellow: '#ffc62b', white: '#fff6e2', sky: '#2fa8dc', orange: '#f5821f' };
const SETS = { 1: ['red', 'blue', 'green', 'purple', 'white', 'pink', 'sky'], 2: ['yellow', 'blue', 'red', 'white', 'purple', 'orange', 'pink'], 3: ['yellow', 'blue', 'white', 'green', 'purple', 'red', 'sky'] };
SETS.A = SETS[1]; SETS.B = SETS[2]; SETS.C = SETS[3];
const ORDER = { 1: ['star', 'mic', 'book', 'pencil', 'quiz', 'palette', 'note', 'idea'], 2: ['note', 'book', 'mic', 'pencil', 'moon', 'palette', 'speech', 'letter', 'nib', 'idea', 'quiz'] };
const pics = ORDER[R] || ['mic', 'book', 'moon', 'pencil', 'note', 'palette', 'letter', 'speech', 'nib', 'idea', 'star', 'quiz', 'mosque'];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setClearColor(0, 0);
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;
const key = new THREE.DirectionalLight('#fff4e0', 1.75);
key.position.set(-3.4, 5, 10);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 });
key.shadow.radius = 12; key.shadow.blurSamples = 25; key.shadow.bias = -0.0004;
scene.add(key, new THREE.AmbientLight('#ffffff', 0.42));

const S = 0.985, r = 0.1, D = 0.8, B = 0.045; // block size, corner radius, depth, bevel
function outline(kind) {
  const h = S / 2 - B, s = new THREE.Shape();
  const big = 2 * h - r;
  const rad = { tl: r, tr: r, br: r, bl: r };
  if (kind === 'a') rad.tl = big; if (kind === 'b') rad.tr = big; if (kind === 'c') rad.br = big; if (kind === 'd') rad.bl = big;
  if (kind === '*') { rad.tr = r; rad.br = r; }
  if (kind === '/') { s.moveTo(-h, -h); s.lineTo(h, -h); s.lineTo(h, h); s.closePath(); return s; }
  s.moveTo(-h + rad.bl, -h); s.lineTo(h - rad.br, -h);
  s.absarc(h - rad.br, -h + rad.br, rad.br, -Math.PI / 2, 0);
  s.lineTo(h, h - rad.tr); s.absarc(h - rad.tr, h - rad.tr, rad.tr, 0, Math.PI / 2);
  s.lineTo(-h + rad.tl, h); s.absarc(-h + rad.tl, h - rad.tl, rad.tl, Math.PI / 2, Math.PI);
  s.lineTo(-h, -h + rad.bl); s.absarc(-h + rad.bl, -h + rad.bl, rad.bl, Math.PI, Math.PI * 1.5);
  return s;
}
const SHIFT = { a: [0.07, -0.07, 0.72], b: [-0.07, -0.07, 0.72], c: [-0.07, 0.07, 0.72], d: [0.07, 0.07, 0.72], '/': [0.17, -0.17, 0.46] };
async function face(name, tile) {
  const light = ['white', 'yellow'].includes(tile);
  const f = tile === 'white' ? C.blue : tile === 'yellow' ? '#5b2a92' : '#ffffff';
  const a = tile === 'white' ? C.red : tile === 'yellow' ? C.red : '#ffd34a';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100">${ICONS[name](f, a, C[tile])}</svg>`;
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
  if (name === 'letter') { await document.fonts.load('62px Dhikk', 'അ'); g.fillStyle = f; g.font = '340px Dhikk'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('അ', 256, 268); }
  else { const im = new Image(); im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg); await im.decode(); g.drawImage(im, 0, 0, 512, 512); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
const group = new THREE.Group();
const rows = SHAPES[R], used = {};
let n = 0;
for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
  const kind = rows[y][x];
  if (kind === '.') continue;
  const near = [used[`${x - 1},${y}`], used[`${x},${y - 1}`], used[`${x + 1},${y - 1}`], used[`${x - 1},${y - 1}`]];
  const set = SETS[R];
  let tile; for (let i = 0; i < set.length; i++) { tile = set[(n * 3 + i) % set.length]; if (!near.includes(tile)) break; }
  used[`${x},${y}`] = tile;
  const geo = new THREE.ExtrudeGeometry(outline(kind), { depth: D - 2 * B, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelSegments: 6, curveSegments: 48 });
  geo.translate(0, 0, -(D / 2 - B));
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: C[tile], roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.28 }));
  m.castShadow = m.receiveShadow = true;
  const b = new THREE.Group();
  b.add(m);
  const [dx, dy, k] = SHIFT[kind] || [0, 0, 0.78];
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(S * k, S * k), new THREE.MeshPhysicalMaterial({ map: await face(pics[n % pics.length], tile), transparent: true, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }));
  pic.position.set(dx, dy, D / 2 + 0.002);
  pic.receiveShadow = true;
  b.add(pic);
  b.position.set(x - 1, 2 - y, ((n * 37) % 5) * 0.018);
  b.rotation.z = (((n * 53) % 7) - 3) * 0.006; // stacked by hand, not by a machine
  group.add(b);
  n++;
}
group.rotation.set(0.1, -0.36, 0);
scene.add(group);
const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.3, color: '#3a2200' }));
wall.position.z = -0.95; wall.receiveShadow = true; scene.add(wall);
const cam = new THREE.PerspectiveCamera(20, W / H, 0.1, 100);
cam.position.set(0.12, -0.1, 18.4); cam.lookAt(0.12, -0.1, 0);
renderer.render(scene, cam);
document.title = 'done';
