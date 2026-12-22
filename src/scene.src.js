// 첫 화면의 3D 공장 안. 고른 부품, 재질, 수량에 따라 돌아가는 기계와 줄 위의 부품이 바뀐다.
// 모양은 모두 코드로 만들고 바깥 모델 파일은 쓰지 않는다. 단위 1은 약 1미터이고 부품만 크게 그렸다.
// 고친 뒤에는 src 폴더에서 npm install, npm run build 를 실행한다. 결과는 www/scene.js 이다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const C = { teal: 0x0d7f78, deep: 0x0a4f4c, red: 0xe2432a, white: 0xf4f5f1, pale: 0xdfe5e1, gray: 0x9aa6a4, dark: 0x25302f, floor: 0x9fb8ae, wood: 0xcfa36c, card: 0xc89a62, skin: 0xe8b590 };
const METAL = [{ color: '#e6eaec', metalness: 0.7, roughness: 0.45 }, { color: '#a4b0b7', metalness: 0.78, roughness: 0.24 }, { color: '#f0b850', metalness: 0.72, roughness: 0.3 }, { color: '#24282b', metalness: 0, roughness: 0.42 }];
const MACHINE = [-4.5, -1.1, 2.3];            // 선반, 기어 절삭기, 머시닝센터의 자리
const ROUTE = [[0], [0, 1], [2], [0, 2]];     // 축, 기어, 하우징, 플랜지가 거치는 기계
const GAP = [8.8, 1.5, 0.74], STACK = [1, 7, 24];   // 수량마다 부품 사이 거리, 쌓인 상자 수
const BELT = 0.62, SPEED = 0.42, END = 5.15, TOP = 0.93;

export function start(canvas, { still = false, onLost, sign = '' } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const small = canvas.clientWidth < 700, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(25, 1, 0.5, 90);
  scene.background = new THREE.Color('#e6eeea'); scene.fog = new THREE.Fog('#e6eeea', 30, 58);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.36; pm.dispose();
  scene.add(new THREE.HemisphereLight('#ffffff', '#9fb3aa', 0.82));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.5); sun.position.set(-7, 11, 9); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.radius = 3; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 34 }); scene.add(sun);

  const mats = new Map(), mat = (color, roughness = 0.6, extra) => { const k = color + '/' + roughness + JSON.stringify(extra || 0); if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness, ...extra })); return mats.get(k); };
  const M = (m) => (typeof m === 'number' ? mat(m) : m);
  const add = (g, m, x, y, z, p = scene, cast = true) => { const o = new THREE.Mesh(g, M(m)); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p, cast) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p, cast);
  const soft = (w, h, d, m, x, y, z, p, r = 0.05) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, p);
  const tube = (r, h, m, x, y, z, p, axis, r2 = r, n = 24) => { const o = add(new THREE.CylinderGeometry(r2, r, h, n), m, x, y, z, p); if (axis === 'x') o.rotation.z = -Math.PI / 2; if (axis === 'z') o.rotation.x = Math.PI / 2; return o; };
  const group = (x, y, z, p = scene, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g; };
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const board = (w, h, f, x, y, z, p, extra) => add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: paint(Math.round(w * 300), Math.round(h * 300), f), roughness: 0.7, ...extra }), x, y, z, p, false);
  const word = (g, t, x, y, size, color, font = 'Gugi', align = 'center') => { g.fillStyle = color; g.font = `${font === 'Gugi' ? 400 : 700} ${size}px "${font}","Pretendard Variable",sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const steel = mat(0xc2cac9, 0.32, { metalness: 0.85 }), iron = mat(C.dark, 0.5), glow = (c, k) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: 0.5 });
  const moving = new Set(), machinesCut = [], live = (g) => { moving.add(g); return g; };

  /* 바닥과 안전선 */
  soft(15.2, 0.3, 10.6, 0xaebdb6, 0, -0.17, 0.1, scene, 0.06); box(15, 0.02, 10.4, mat(C.floor, 0.5), 0, -0.01, 0.1, scene, false);
  for (let i = -2; i <= 2; i++) box(0.012, 0.004, 10.4, 0x86a096, i * 3, 0.004, 0.1, scene, false); for (const z of [-2, 1.3]) box(15, 0.004, 0.012, 0x86a096, 0, 0.004, z, scene, false);
  const line = mat(0xffffff, 0.6); for (const z of [3.5, 5.2]) box(14.6, 0.006, 0.09, line, 0, 0.008, z, scene, false);
  for (let i = 0; i < 7; i++) { const a = add(new THREE.CircleGeometry(0.17, 3), line, -6 + i * 2, 0.012, 4.35, scene, false); a.rotation.set(-Math.PI / 2, 0, Math.PI); }
  for (let i = 0; i < 21; i++) { const s = box(0.24, 0.006, 0.12, i % 2 ? mat(C.dark, 0.6) : mat(C.red, 0.6), -5.75 + i * 0.43, 0.009, -1.72, scene, false); s.rotation.y = 0.4; }
  for (const x of [-5.95, 3.4]) box(0.07, 0.006, 1.42, mat(C.red, 0.6), x, 0.008, -1.05, scene, false);

  /* 뒤쪽 벽과 창밖, 오른쪽 벽 */
  const back = group(0, 0, -5.05), wall = mat(0xf7f8f4, 0.9), sash = mat(C.deep, 0.5);
  const sky = add(new THREE.PlaneGeometry(14.9, 3), new THREE.MeshBasicMaterial({ fog: false, map: paint(1560, 314, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#a9d3e6'); s.addColorStop(1, '#eef7f3'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 7; i++) for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(90 + i * 230 + k * 22, 90 + (i % 3) * 34 + Math.sin(k * 2) * 7, 30, 16 + (k % 3) * 5, 0, 0, 7); g.fill(); }
    g.fillStyle = '#b9cfcb'; for (let i = 0; i < 22; i++) g.fillRect(i * 74, h - 150 - (i * 47 % 70), 60, 300);
    g.fillStyle = '#6fa287'; for (let i = 0; i < 60; i++) { g.beginPath(); g.arc(i * 27, h - 50 - (i * 31 % 26), 34, 0, 7); g.fill(); } }) }), 0, 2.65, -0.12, back, false);
  box(15, 1.35, 0.2, wall, 0, 0.67, 0, back); box(15, 0.95, 0.2, wall, 0, 4.42, 0, back); box(15, 0.22, 0.06, mat(C.teal, 0.6), 0, 1.02, 0.11, back, false);
  for (const x of [-7.4, -3.7, 0, 3.7, 7.4]) box(0.42, 4.9, 0.3, wall, x, 2.45, 0.02, back);
  for (let b = 0; b < 4; b++) { const cx = -5.55 + b * 3.7; for (let i = 0; i <= 4; i++) box(0.055, 2.6, 0.09, sash, cx - 1.64 + i * 0.82, 2.65, 0, back); for (let i = 0; i <= 3; i++) box(3.3, 0.055, 0.09, sash, cx, 1.36 + i * 0.86, 0, back); box(3.3, 0.06, 0.32, wall, cx, 1.36, 0.12, back); }
  add(new THREE.PlaneGeometry(14.8, 2.6), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.13, roughness: 0.05, depthWrite: false }), 0, 2.65, 0.01, back, false);
  board(4.2, 0.68, (g, w, h) => { g.fillStyle = '#0a4f4c'; g.fillRect(0, 0, w, h); word(g, sign, w / 2, h / 2 + 6, h * 0.62, '#ffffff'); }, 0, 5.42, 0.14, back); soft(4.36, 0.84, 0.14, mat(C.deep, 0.5), 0, 5.42, 0.05, back, 0.04); for (const x of [-1.6, 1.6]) box(0.1, 0.3, 0.1, sash, x, 4.95, 0, back);
  const right = group(7.5, 0, 0.1, scene, -Math.PI / 2);
  box(10.4, 4.9, 0.2, wall, 0, 2.45, -0.02, right); box(10.4, 0.22, 0.06, mat(C.teal, 0.6), 0, 1.02, 0.1, right, false);
  // 하역문, 시계, 게시판, 소화기, 전기함
  box(2.9, 3.1, 0.1, mat(C.deep, 0.5), 3.6, 1.55, 0.07, right); for (let i = 0; i < 12; i++) box(2.66, 0.21, 0.07, mat(0xe9ecea, 0.55), 3.6, 0.18 + i * 0.245, 0.13, right, false); box(2.66, 0.12, 0.09, mat(C.red, 0.5), 3.6, 0.1, 0.14, right, false);
  board(0.9, 0.4, (g, w, h) => { g.fillStyle = '#e2432a'; g.fillRect(0, 0, w, h); word(g, '출고', w / 2, h / 2 + 4, 74, '#fff'); }, 3.6, 3.42, 0.11, right);
  tube(0.36, 0.07, mat(0xffffff, 0.5), -0.2, 3.55, 0.12, right, 'z', 0.36, 40); add(new THREE.TorusGeometry(0.36, 0.035, 8, 40), sash, -0.2, 3.55, 0.15, right); for (const [l, a] of [[0.2, 1], [0.28, -0.6]]) { const hand = box(0.03, l, 0.02, iron, -0.2 + Math.sin(a) * l / 2, 3.55 + Math.cos(a) * l / 2, 0.17, right, false); hand.rotation.z = -a; }
  board(1.7, 1.1, (g, w, h) => { g.fillStyle = '#d9c39a'; g.fillRect(0, 0, w, h); const notes = ['작업 순서', '점검표', '도면']; notes.forEach((t, i) => { const x = 26 + i * 160; g.fillStyle = ['#fff', '#fdf3c8', '#eaf5f2'][i]; g.fillRect(x, 40, 138, 210); word(g, t, x + 69, 70, 27, '#25302f', 'Pretendard Variable'); g.fillStyle = '#9aa6a4'; for (let k = 0; k < 6; k++) g.fillRect(x + 16, 104 + k * 22, 60 + (k * 37 + i * 20) % 46, 5); }); }, -0.2, 2.2, 0.1, right); box(1.8, 1.2, 0.05, sash, -0.2, 2.2, 0.07, right);
  soft(0.8, 1.5, 0.3, mat(0xbfcac6, 0.45), -3.9, 1.95, 0.2, right); box(0.03, 0.2, 0.04, iron, -3.6, 1.95, 0.37, right); board(0.24, 0.24, (g, w, h) => { g.fillStyle = '#f5c945'; g.fillRect(0, 0, w, h); g.fillStyle = '#25302f'; g.beginPath(); g.moveTo(42, 8); g.lineTo(18, 40); g.lineTo(34, 40); g.lineTo(28, 64); g.lineTo(56, 28); g.lineTo(38, 28); g.fill(); }, -3.95, 2.35, 0.36, right);
  tube(0.11, 0.5, mat(C.red, 0.35), 1.05, 0.62, 0.26, right); tube(0.05, 0.12, iron, 1.05, 0.93, 0.26, right);

  /* 천장: 보, 등, 이동 레일과 호이스트 */
  const beam = mat(0xdde4e0, 0.6);
  for (const x of [-7.3, 7.25]) for (const z of [-4.75, 5.1]) if (!(x < 0 && z > 0)) box(0.24, 5, 0.24, beam, x, 2.5, z);
  for (const z of [-3.4, -0.1]) { box(14.7, 0.1, 0.26, mat(C.red, 0.5), 0, 4.95, z); box(14.7, 0.22, 0.06, mat(C.red, 0.5), 0, 5.06, z); }
  const lampMat = glow('#fffdf2', 0.9);
  for (const x of [-4.6, -1.1, 2.4, 5.7]) { for (const s of [-1, 1]) box(0.012, 0.55, 0.012, iron, x, 4.85, 1.2 + s * 0.5, scene, false); soft(0.24, 0.09, 1.7, mat(0xffffff, 0.5), x, 4.56, 1.2, scene, 0.03); box(0.17, 0.02, 1.6, lampMat, x, 4.51, 1.2, scene, false); }
  const crane = live(group(-3, 0, 0)); box(0.3, 0.26, 3.5, mat(C.red, 0.5), 0, 4.78, -1.75, crane); soft(0.5, 0.34, 0.6, mat(C.dark, 0.5), 0, 4.5, -2.35, crane); board(0.42, 0.17, (g, w, h) => { g.fillStyle = '#25302f'; g.fillRect(0, 0, w, h); word(g, '1톤', w / 2, h / 2 + 2, 38, '#fff', 'Pretendard Variable'); }, 0, 4.5, -2.04, crane);
  const hook = live(group(0, 4.3, -2.35, crane)); for (const s of [-1, 1]) box(0.014, 1, 0.014, iron, s * 0.06, -0.5, 0, hook); soft(0.2, 0.2, 0.14, mat(0xf5c945, 0.5), 0, -1.05, 0, hook); { const h = add(new THREE.TorusGeometry(0.09, 0.024, 8, 20, 4.4), steel, 0, -1.25, 0, hook); h.rotation.z = 2.6; }
  // 바람 통하는 관
  tube(0.24, 14.6, mat(0xcfd8d6, 0.35, { metalness: 0.6 }), 0, 4.55, -4.55, scene, 'x', 0.24, 28); for (let i = 0; i < 9; i++) tube(0.265, 0.07, steel, -6.4 + i * 1.6, 4.55, -4.55, scene, 'x', 0.265, 28);

  /* 안전 울타리와 보행 통로. 로봇, 크레인, 컨베이어는 울타리 안에서만, 운반차는 낮은 난간 건너편에서만 다닌다. 사람은 그 사이에만 세운다 */
  const safe = mat(0xf2b51d, 0.5), wire = mat(0x6d7f7b, 0.5);
  const fence = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), g = group(ax, 0, az, scene, -Math.atan2(bz - az, bx - ax)), n = Math.round(l / 1.6); for (let i = 0; i <= n; i++) box(0.07, 1.06, 0.07, safe, l * i / n, 0.53, 0, g); for (const y of [0.14, 1]) box(l, 0.05, 0.04, safe, l / 2, y, 0, g); for (let i = 1; i < l / 0.2; i++) box(0.012, 0.86, 0.012, wire, i * 0.2, 0.57, 0, g, false); for (const y of [0.42, 0.7]) box(l, 0.012, 0.012, wire, l / 2, y, 0, g, false); };
  fence(-6.75, 1.32, 3.35, 1.32); fence(-6.75, -4.2, -6.75, 1.32); fence(4.75, -3.6, 4.75, 0.12);
  box(12.6, 0.005, 0.62, mat(0x5fb08f, 0.6), -0.6, 0.006, 3.0, scene, false); for (const z of [2.67, 3.33]) box(12.6, 0.007, 0.06, safe, -0.6, 0.008, z, scene, false);
  for (let i = 0; i < 9; i++) box(0.09, 0.46, 0.09, safe, -6.9 + i * 1.575, 0.23, 3.42, scene); for (const y of [0.24, 0.43]) box(12.6, 0.07, 0.05, safe, -0.6, y, 3.42, scene);

  /* 부품 모양 */
  const merge = (list) => mergeGeometries(list.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); n.clearGroups(); return n; }));
  const lathe = (pts, n = 48) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), n);
  const holed = (shape, depth, bevel = 0.012) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 28 }); g.translate(0, 0, -depth / 2); return g; };
  const ring = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
  const shaftG = lathe([[0, -0.42], [0.085, -0.42], [0.1, -0.405], [0.1, -0.2], [0.135, -0.2], [0.135, -0.06], [0.2, -0.06], [0.205, -0.05], [0.205, 0.05], [0.2, 0.06], [0.15, 0.06], [0.15, 0.24], [0.13, 0.25], [0.13, 0.27], [0.095, 0.27], [0.095, 0.405], [0.08, 0.42], [0, 0.42]]); shaftG.rotateX(Math.PI / 2);
  const gearS = new THREE.Shape(), teeth = 20; for (let i = 0; i < teeth; i++) { const a = i / teeth * Math.PI * 2, s = Math.PI * 2 / teeth; [[0.255, 0], [0.262, 0.2], [0.325, 0.33], [0.325, 0.6], [0.262, 0.73]].forEach(([r, t], k) => { const b = a + s * t; gearS[i + k ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); }); } gearS.closePath(); gearS.holes.push(ring(0, 0, 0.085)); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; gearS.holes.push(ring(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.038)); }
  const gearG = merge([holed(gearS, 0.13), (() => { const s = new THREE.Shape(); s.absarc(0, 0, 0.12, 0, Math.PI * 2); s.holes.push(ring(0, 0, 0.085)); return holed(s, 0.24, 0.008); })()]);
  const flS = new THREE.Shape(); flS.absarc(0, 0, 0.32, 0, Math.PI * 2); flS.holes.push(ring(0, 0, 0.1)); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; flS.holes.push(ring(Math.cos(a) * 0.245, Math.sin(a) * 0.245, 0.034)); }
  const flangeG = merge([holed(flS, 0.085), (() => { const s = new THREE.Shape(); s.absarc(0, 0, 0.165, 0, Math.PI * 2); s.holes.push(ring(0, 0, 0.1)); const g = holed(s, 0.22, 0.01); g.translate(0, 0, 0.13); return g; })()]);
  const hs = new THREE.Shape(); hs.moveTo(-0.3, -0.2).lineTo(0.3, -0.2).lineTo(0.3, 0.1).lineTo(0.16, 0.25).lineTo(-0.16, 0.25).lineTo(-0.3, 0.1).closePath(); hs.holes.push(ring(0, 0.03, 0.135)); for (const [x, y] of [[-0.23, -0.13], [0.23, -0.13], [-0.215, 0.085], [0.215, 0.085]]) hs.holes.push(ring(x, y, 0.028));
  const foot = new THREE.Shape(); foot.moveTo(-0.42, -0.17).lineTo(0.42, -0.17).lineTo(0.42, 0.17).lineTo(-0.42, 0.17).closePath(); for (const x of [-0.36, 0.36]) for (const y of [-0.1, 0.1]) foot.holes.push(ring(x, y, 0.03)); const footG = holed(foot, 0.07, 0.008); footG.rotateX(-Math.PI / 2); footG.translate(0, -0.22, 0);
  const houseG = merge([holed(hs, 0.3), footG]);
  const PART = [shaftG, gearG, houseG, flangeG], LIFT = [0.205, 0.33, 0.265, 0.33], metal = METAL.map((m) => new THREE.MeshStandardMaterial({ ...m, envMapIntensity: 2 }));
  // 줄 위에서는 받침에 세워 앞면이 보이게 한다
  const COUNT = 14, parts = Array.from({ length: COUNT }, () => { const g = live(group(0, TOP, BELT)); soft(0.5, 0.05, 0.36, mat(C.deep, 0.5), 0, 0.025, 0, g, 0.015); const m = add(PART[0], metal[0], 0, 0.3, 0, g); return { g, m }; });
  const held = live(group(0, 0, 0)), heldMesh = add(PART[0], metal[0], 0, 0, 0, held);

  /* 가공기 세 대 */
  const names = ['선반', '기어 절삭기', '머시닝센터'];
  const machines = MACHINE.map((x, i) => {
    const g = group(x, 0, -3.35), shell = mat(C.white, 0.42), dark = mat(0x2b3a39, 0.5), W = i === 2 ? 2.7 : 2.5, H = i === 2 ? 2.5 : 2.15;
    soft(W, 0.3, 1.9, dark, 0, 0.15, 0, g, 0.03); soft(W, 0.62, 1.8, shell, 0, 0.55, 0, g); soft(W, 0.5, 1.8, shell, 0, H - 0.2, 0, g); box(W - 0.1, H - 0.4, 0.1, shell, 0, H / 2, -0.82, g); soft(0.42, H - 0.5, 1.8, shell, -W / 2 + 0.21, H / 2 + 0.05, 0, g); soft(0.72, H - 0.5, 1.8, shell, W / 2 - 0.36, H / 2 + 0.05, 0, g);
    box(W + 0.01, 0.15, 1.82, mat(C.teal, 0.5), 0, H - 0.42, 0, g, false);
    board(1.5, 0.27, (c, w, h) => { c.fillStyle = '#f4f5f1'; c.fillRect(0, 0, w, h); word(c, names[i], w / 2, h / 2 + 4, 60, '#0a4f4c'); }, -0.15, H - 0.17, 0.905, g);
    // 안쪽: 불빛, 물림쇠, 날
    const inner = new THREE.MeshStandardMaterial({ color: '#7d8c8a', emissive: '#eafff6', emissiveIntensity: 0.05, roughness: 0.6 }), iw = W - 1.14, ix = -0.15; box(iw, H - 1.35, 0.03, inner, ix, H / 2 + 0.1, -0.7, g, false); box(iw, 0.04, 1.5, mat(0x566361, 0.4), ix, 0.87, 0.05, g, false);
    const lamp = new THREE.PointLight('#dffff2', 0, 3.4, 1.6); lamp.position.set(ix, H - 0.75, 0.3); g.add(lamp);
    const spin = live(group(i === 2 ? ix : ix - iw / 2 + 0.2, i === 2 ? H - 0.75 : 1.32, -0.1, g));
    if (i === 2) { tube(0.17, 0.42, steel, 0, 0, 0, spin); tube(0.09, 0.2, iron, 0, -0.28, 0, spin); tube(0.035, 0.24, steel, 0, -0.48, 0, spin); soft(1, 0.12, 0.7, steel, ix, 0.98, 0, g, 0.02); soft(0.44, 0.2, 0.4, mat(C.teal, 0.5), ix, 1.12, 0, g, 0.02); }
    else { tube(0.26, 0.2, steel, 0, 0, 0, spin, 'x', 0.26, 30); for (let k = 0; k < 3; k++) { const a = k * 2.094; box(0.14, 0.13, 0.1, iron, 0.14, Math.cos(a) * 0.15, Math.sin(a) * 0.15, spin); } tube(0.09, 0.44, metal[0], 0.36, 0, 0, spin, 'x'); if (i) { const t = live(group(ix + 0.25, 1.62, -0.1, g)); tube(0.15, 0.26, iron, 0, 0, 0, t, 'z', 0.15, 10); t.userData.cut = 1; machinesCut.push(t); } else { soft(0.32, 0.4, 0.3, iron, ix + 0.3, 1.2, 0.05, g, 0.03); box(0.3, 0.05, 0.07, steel, ix + 0.08, 1.36, 0.02, g); } }
    // 문은 로봇이 오면 옆으로 열린다
    const door = live(group(ix, H / 2 + 0.03, 0.86, g)), glass = new THREE.MeshStandardMaterial({ color: '#bfe5dc', transparent: true, opacity: 0.2, roughness: 0.06, depthWrite: false }), dw = iw + 0.06, dh = H - 1.2;
    for (const s of [-1, 1]) { box(0.1, dh, 0.06, dark, s * (dw / 2 - 0.05), 0, 0, door); box(dw, 0.1, 0.06, dark, 0, s * (dh / 2 - 0.05), 0, door); } add(new THREE.PlaneGeometry(dw - 0.2, dh - 0.2), glass, 0, 0, 0, door, false); tube(0.022, 0.4, steel, dw / 2 - 0.05, 0, 0.07, door);
    // 조작반과 경광등
    const panel = group(W / 2 - 0.36, H / 2 + 0.22, 0.93, g); soft(0.52, 0.72, 0.07, dark, 0, 0, 0, panel, 0.03);
    const screen = new THREE.MeshStandardMaterial({ map: paint(220, 170, (c, w, h) => { c.fillStyle = '#062c2b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6ff0cf'; c.lineWidth = 4; c.strokeRect(20, 26, 90, 70); c.beginPath(); c.arc(65, 61, 22, 0, 7); c.stroke(); c.fillStyle = '#6ff0cf'; for (let k = 0; k < 5; k++) c.fillRect(130, 28 + k * 18, 34 + (k * 29) % 42, 7); c.fillStyle = '#f5c945'; c.fillRect(20, 122, 120, 16); }), emissive: '#ffffff', roughness: 0.4 }); screen.emissiveMap = screen.map; screen.emissiveIntensity = 0.5; add(new THREE.PlaneGeometry(0.42, 0.32), screen, 0, 0.14, 0.037, panel, false);
    for (let k = 0; k < 8; k++) box(0.06, 0.05, 0.02, k === 7 ? mat(C.red, 0.5) : mat(0xc9d2cf, 0.5), -0.15 + (k % 4) * 0.1, -0.13 - (k >> 2) * 0.09, 0.045, panel, false);
    const lights = ['#ff3b22', '#ffb21c', '#1fe08a'].map((c, k) => { const m = glow(c, 0.05); tube(0.065, 0.12, m, W / 2 - 0.4, H + 0.5 - k * 0.13, -0.2, g, null, 0.065, 18); return m; }); tube(0.02, 0.2, steel, W / 2 - 0.4, H + 0.1, -0.2, g);
    return { x, g, spin, door, dw, inner, lamp, lights, screen, on: 0, axis: i === 2 ? 'y' : 'x', i };
  });

  /* 로봇과 바닥 레일 */
  const rail = -1.05; for (const s of [-1, 1]) box(8.9, 0.07, 0.09, steel, -1.25, 0.06, rail + s * 0.24); soft(9.1, 0.05, 0.86, mat(0x5e6d6a, 0.6), -1.25, 0.02, rail, scene, 0.01);
  const bot = live(group(0, 0, rail)), red = mat(C.red, 0.36); soft(0.86, 0.2, 0.74, iron, 0, 0.2, 0, bot, 0.03); tube(0.32, 0.18, iron, 0, 0.39, 0, bot, null, 0.27, 32);
  const waist = live(group(0, 0.48, 0, bot)); tube(0.27, 0.3, red, 0, 0.14, 0, waist, null, 0.22, 32); soft(0.4, 0.42, 0.34, red, 0, 0.42, 0, waist, 0.09); tube(0.17, 0.5, iron, 0, 0.5, 0, waist, 'x', 0.17, 28);
  const L1 = 1.08, L2 = 1.08, arm1 = live(group(0, 0.5, 0, waist)), arm2 = live(group(0, L1, 0, arm1)), wrist = live(group(0, 0, L2, arm2));
  soft(0.24, L1 + 0.2, 0.26, red, 0, L1 / 2, 0, arm1, 0.1); tube(0.15, 0.4, iron, 0, L1, 0, arm1, 'x', 0.15, 28); soft(0.21, 0.24, L2, red, 0, 0, L2 / 2, arm2, 0.09); soft(0.26, 0.28, 0.34, red, 0, 0.02, 0.02, arm2, 0.09); tube(0.1, 0.26, iron, 0, 0, 0, wrist, 'x', 0.1, 20);
  tube(0.065, 0.18, steel, 0, -0.13, 0, wrist); soft(0.3, 0.07, 0.16, iron, 0, -0.24, 0, wrist, 0.02); const jaws = [-1, 1].map((s) => { const j = live(group(s * 0.14, -0.34, 0, wrist)); box(0.04, 0.17, 0.11, steel, 0, 0, 0, j); return j; });
  { const c = new THREE.CatmullRomCurve3([[0.13, 0.3, -0.2], [0.24, 0.8, -0.3], [0.2, 1.3, -0.22], [0.12, 1.6, -0.12]].map((p) => new THREE.Vector3(...p))); add(new THREE.TubeGeometry(c, 24, 0.032, 8), iron, 0, 0, 0, waist); }
  const reach = (x, y, z) => {   // 손끝이 (x,y,z)에 닿게 팔을 굽힌다
    const dx = x - bot.position.x, dz = z - rail, r = Math.max(0.5, Math.hypot(dx, dz)), h = y + 0.42 - 0.98, d = Math.min(L1 + L2 - 0.02, Math.hypot(r, h)); waist.rotation.y = Math.atan2(dx, dz);
    const a = Math.atan2(h, r), b = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)), e = Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2)); arm1.rotation.x = Math.PI / 2 - a - b; arm2.rotation.x = Math.PI / 2 - e; wrist.rotation.x = -arm1.rotation.x - arm2.rotation.x;
  };

  /* 컨베이어 */
  const belt = group(0, 0, BELT), x0 = -5.7, len = END - x0, mid = (END + x0) / 2; for (const s of [-1, 1]) { soft(len, 0.17, 0.07, mat(C.teal, 0.45), mid, TOP - 0.06, s * 0.36, belt, 0.02); box(len, 0.02, 0.03, steel, mid, TOP + 0.09, s * 0.38, belt); }
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { box(0.08, TOP - 0.1, 0.08, mat(0xb4c0bc, 0.4), x0 + 0.4 + i * 1.43, (TOP - 0.1) / 2, s * 0.32, belt); if (s > 0) box(0.06, 0.06, 0.6, mat(0xb4c0bc, 0.4), x0 + 0.4 + i * 1.43, 0.3, 0, belt); }
  const beltTex = paint(64, 32, (g) => { g.fillStyle = '#36423f'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#47544f'; g.fillRect(0, 0, 5, 32); }); beltTex.wrapS = THREE.RepeatWrapping; beltTex.repeat.set(len / 0.3, 1); const bp = add(new THREE.PlaneGeometry(len, 0.62), new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.8 }), mid, TOP, 0, belt, false); bp.rotation.x = -Math.PI / 2; live(bp);
  for (const x of [x0, END]) tube(0.075, 0.64, steel, x, TOP - 0.075, 0, belt, 'z');
  // 줄 중간의 카메라 검사 문
  const gate = group(3.75, 0, BELT); for (const s of [-1, 1]) soft(0.5, 2.05, 0.13, mat(C.white, 0.4), 0, 1.02, s * 0.53, gate); soft(0.56, 0.36, 1.24, mat(C.teal, 0.4), 0, 2.12, 0, gate); tube(0.1, 0.24, iron, 0, 1.85, 0, gate); const scan = new THREE.MeshBasicMaterial({ color: '#7dffd9', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }); const sheet = add(new THREE.PlaneGeometry(0.85, 0.86), scan, 0, 1.38, 0, gate, false); sheet.rotation.y = Math.PI / 2; live(sheet);
  board(0.46, 0.24, (g, w, h) => { g.fillStyle = '#f4f5f1'; g.fillRect(0, 0, w, h); word(g, '검사', w / 2, h / 2 + 4, 52, '#0a4f4c'); }, 0, 1.75, 0.6, gate); const ok = glow('#1fe08a', 0.2); tube(0.06, 0.08, ok, 0, 2.36, 0.3, gate); live(gate.children[gate.children.length - 1]);

  /* 포장대, 상자 더미 */
  const pack = group(6.15, 0, BELT); soft(1.5, 0.08, 1.3, mat(C.wood, 0.6), 0, 0.82, 0, pack); for (const x of [-0.65, 0.65]) for (const z of [-0.55, 0.55]) box(0.07, 0.8, 0.07, steel, x, 0.4, z, pack);
  const open = group(-0.35, 0.86, 0, pack), card = mat(C.card, 0.85), inside = mat(0xa77c49, 0.9); box(0.7, 0.02, 0.6, inside, 0, 0.01, 0, open); for (const s of [-1, 1]) { box(0.02, 0.34, 0.6, card, s * 0.35, 0.17, 0, open); box(0.7, 0.34, 0.02, card, 0, 0.17, s * 0.3, open); const f = box(0.7, 0.02, 0.24, card, 0, 0.36, s * 0.41, open); f.rotation.x = s * 0.5; } tube(0.09, 0.07, mat(0xd8b98d, 0.6), 0.5, 0.9, 0.35, pack); soft(0.3, 0.16, 0.22, mat(C.red, 0.5), 0.5, 0.94, -0.3, pack);
  const boxG = merge([new RoundedBoxGeometry(0.52, 0.36, 0.46, 1, 0.012)]), tape = merge([new THREE.BoxGeometry(0.07, 0.364, 0.464), new THREE.BoxGeometry(0.524, 0.07, 0.03)]);
  const pallet = (x, z, p = scene) => { const g = group(x, 0, z, p); for (let i = 0; i < 5; i++) box(1.2, 0.03, 0.17, mat(C.wood, 0.8), 0, 0.14, -0.42 + i * 0.21, g); for (const s of [-0.5, 0, 0.5]) box(0.12, 0.1, 1, mat(0xb58a55, 0.8), s, 0.07, 0, g); return g; };
  const piles = [pallet(5.65, 2.45), pallet(6.3, -1.35)], boxes = []; for (let i = 0; i < 24; i++) { const k = i % 12, p = piles[i < 12 ? 0 : 1], g = live(group(-0.27 + (k % 2) * 0.54, 0.34 + Math.floor(k / 4) * 0.37, -0.24 + ((k >> 1) % 2) * 0.48, p)); add(boxG, card, 0, 0, 0, g); add(tape, mat(0xe8d2ad, 0.6), 0, 0, 0, g, false); g.userData.size = 0; boxes.push(g); }

  /* 자재 선반: 봉과 판 */
  const rack = group(5.55, 0, -4.25); for (const x of [-1.25, 1.25]) for (const z of [-0.4, 0.4]) box(0.09, 3, 0.09, mat(C.teal, 0.5), x, 1.5, z, rack);
  const stock = new THREE.MeshStandardMaterial(METAL[0]);
  [0.4, 1.25, 2.1, 2.9].forEach((y, k) => { for (const z of [-0.4, 0.4]) box(2.6, 0.09, 0.06, mat(C.red, 0.5), 0, y, z, rack); box(2.5, 0.03, 0.82, mat(0xb4c0bc, 0.5), 0, y + 0.05, 0, rack);
    if (k === 0) for (let i = 0; i < 7; i++) box(0.9, 0.05, 0.66, stock, -0.65, y + 0.1 + i * 0.058, 0, rack); if (k === 0) for (let i = 0; i < 3; i++) soft(0.4, 0.34, 0.5, mat([0x3a8f88, 0xe8ece9, 0xe07a4e][i], 0.6), 0.2 + i * 0.45, y + 0.24, 0, rack);
    if (k === 1 || k === 2) for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) tube(0.065, 2.2, stock, 0, y + 0.13 + r * 0.112, -0.32 + r * 0.065 + i * 0.13, rack, 'x', 0.065, 14);
    if (k === 3) for (let i = 0; i < 5; i++) soft(0.42, 0.3 + (i % 2) * 0.08, 0.5, i % 2 ? card : mat(0x3a8f88, 0.6), -0.98 + i * 0.49, y + 0.24, 0, rack, 0.02); });

  /* 앞쪽 검사대: 돌정반, 3차원 측정기, 화면 */
  const lab = group(2.1, 0, 2.05); for (const x of [-0.95, 0.95]) for (const z of [-0.35, 0.35]) box(0.13, 0.62, 0.13, mat(0x5e6d6a, 0.5), x, 0.31, z, lab); soft(2.3, 0.24, 0.98, mat(0x46524f, 0.22), 0, 0.74, 0, lab, 0.03);
  const bridge = live(group(0, 0.86, 0, lab)); for (const s of [-1, 1]) soft(0.16, 0.95, 0.16, mat(C.white, 0.4), 0, 0.47, s * 0.4, bridge, 0.03); soft(0.24, 0.2, 1.06, mat(C.white, 0.4), 0, 0.98, 0, bridge); const probe = live(group(0, 0.7, 0, bridge)); soft(0.18, 0.56, 0.16, mat(C.teal, 0.4), 0, 0.2, 0, probe, 0.03); tube(0.02, 0.24, steel, 0, -0.18, 0, probe); add(new THREE.SphereGeometry(0.035, 14, 10), mat(C.red, 0.3), 0, -0.31, 0, probe);
  const tested = live(group(-0.15, 0.87, 0, lab)), testedMesh = add(PART[0], metal[0], 0, 0.2, 0, tested); tested.scale.setScalar(0.95);
  const desk = group(3.95, 0, 1.95); soft(0.85, 0.06, 0.8, mat(C.white, 0.5), 0, 0.82, 0, desk); for (const x of [-0.36, 0.36]) box(0.06, 0.8, 0.6, steel, x, 0.4, 0, desk); soft(0.7, 0.46, 0.05, iron, 0, 1.24, -0.2, desk, 0.02); box(0.06, 0.2, 0.05, iron, 0, 0.94, -0.22, desk); soft(0.44, 0.02, 0.16, mat(0xc9d2cf, 0.5), 0, 0.86, 0.12, desk, 0.01);
  add(new THREE.PlaneGeometry(0.62, 0.38), new THREE.MeshBasicMaterial({ map: paint(310, 190, (g, w, h) => { g.fillStyle = '#f7fbf9'; g.fillRect(0, 0, w, h); g.fillStyle = '#0d7f78'; g.fillRect(0, 0, w, 30); word(g, '치수 검사', 12, 17, 20, '#fff', 'Pretendard Variable', 'left'); for (let i = 0; i < 5; i++) { g.fillStyle = '#9aa6a4'; g.fillRect(16, 48 + i * 27, 80, 8); g.fillRect(118, 48 + i * 27, 60, 8); g.fillStyle = '#1fae74'; g.beginPath(); g.arc(250, 52 + i * 27, 8, 0, 7); g.fill(); } }) }), 0, 1.24, -0.172, desk, false);

  /* 고른 부품을 크게 보여주는 견본대 */
  const show = group(-1.55, 0, 2.15); tube(0.62, 0.1, mat(0xffffff, 0.5), 0, 0.05, 0, show, null, 0.6, 48); tube(0.5, 0.62, mat(C.teal, 0.45), 0, 0.4, 0, show, null, 0.44, 48); tube(0.56, 0.07, mat(0xffffff, 0.4), 0, 0.74, 0, show, null, 0.56, 48); const turn = live(group(0, 0.78, 0, show)), sample = add(PART[0], metal[0], 0, 0.6, 0, turn); sample.scale.setScalar(1.55);

  /* 무인 운반차 */
  const agv = live(group(0, 0, 4.35)); soft(1.35, 0.26, 0.86, mat(C.white, 0.4), 0, 0.24, 0, agv, 0.08); box(1.37, 0.05, 0.87, mat(C.teal, 0.5), 0, 0.27, 0, agv); for (const x of [-0.42, 0.42]) for (const z of [-0.36, 0.36]) tube(0.1, 0.08, iron, x, 0.1, z, agv, 'z'); soft(1.15, 0.05, 0.74, iron, 0, 0.4, 0, agv, 0.02); const eye = glow('#1fe08a', 1.4); box(0.03, 0.05, 0.5, eye, -0.69, 0.3, 0, agv, false); for (const [x, y, z] of [[-0.27, 0.61, -0.02], [0.28, 0.61, 0.02], [0, 0.97, 0]]) { add(boxG, card, x, y, z, agv); add(tape, mat(0xe8d2ad, 0.6), x, y, z, agv, false); }

  /* 자재 수레 */
  const cart = group(-5.8, 0, 2.3, scene, 0.12); soft(1.3, 0.08, 0.7, mat(C.teal, 0.5), 0, 0.34, 0, cart); for (const x of [-0.5, 0.5]) for (const z of [-0.25, 0.25]) tube(0.09, 0.06, iron, x, 0.1, z, cart, 'z'); for (const z of [-0.28, 0.28]) box(0.05, 0.75, 0.05, steel, -0.62, 0.7, z, cart); tube(0.025, 0.6, steel, -0.62, 1.07, 0, cart, 'z'); for (let i = 0; i < 9; i++) tube(0.06, 1.15, stock, 0.05, 0.44 + Math.floor(i / 5) * 0.11, -0.24 + (i % 5) * 0.12, cart, 'x', 0.06, 14);

  /* 일하는 사람 */
  const people = []; const person = (x, z, ry, shirt, hair, pose) => {
    const g = live(group(x, 0, z, scene, ry)), pants = mat(0x33474a, 0.8), top = mat(shirt, 0.75), skin = mat(C.skin, 0.7);
    for (const s of [-1, 1]) { soft(0.14, 0.76, 0.17, pants, s * 0.09, 0.44, 0, g, 0.06); soft(0.15, 0.1, 0.27, iron, s * 0.09, 0.05, 0.04, g, 0.04); }
    const body = live(group(0, 0.8, 0, g)); soft(0.42, 0.6, 0.25, top, 0, 0.3, 0, body, 0.1); box(0.425, 0.05, 0.255, mat(0xf4f5f1, 0.6), 0, 0.2, 0, body, false); const head = live(group(0, 0.78, 0, body)); tube(0.055, 0.1, skin, 0, -0.14, 0, head); const h = add(new THREE.SphereGeometry(0.135, 24, 18), skin, 0, 0, 0, head); h.scale.set(0.95, 1.1, 1);
    const cap = add(new THREE.SphereGeometry(0.15, 24, 12, 0, 6.2832, 0, 1.45), mat(hair, 0.5), 0, 0.025, -0.005, head); cap.scale.y = 1.05; soft(0.2, 0.02, 0.14, mat(hair, 0.5), 0, 0.045, 0.16, head, 0.01); box(0.21, 0.045, 0.02, mat(0x3f5a5a, 0.2), 0, 0.005, 0.125, head, false);
    const arms = [-1, 1].map((s) => { const a = live(group(s * 0.25, 0.53, 0, body)); soft(0.115, 0.36, 0.13, top, 0, -0.15, 0, a, 0.05); const f = group(0, -0.32, 0, a); f.rotation.x = -0.75; soft(0.095, 0.3, 0.1, top, 0, -0.12, 0, f, 0.045); add(new THREE.SphereGeometry(0.058, 12, 10), skin, 0, -0.3, 0, f); return a; });
    const p = { g, body, head, arms, pose, t: rnd() * 9 }; people.push(p); return p;
  };
  const desk2 = group(-3.05, 0, 1.85); soft(0.9, 0.9, 0.34, mat(C.white, 0.45), 0, 0.45, 0, desk2, 0.04); const top2 = soft(0.96, 0.05, 0.44, mat(C.teal, 0.5), 0, 0.95, 0.02, desk2, 0.02); top2.rotation.x = 0.28; for (let k = 0; k < 6; k++) box(0.08, 0.03, 0.07, k === 5 ? mat(C.red, 0.5) : mat(0xe9ecea, 0.5), -0.3 + k * 0.12, 0.975, 0.06, desk2, false);
  person(-3.05, 2.4, Math.PI, C.teal, C.white, 'panel'); person(3.95, 2.6, Math.PI, C.teal, C.white, 'check'); person(6.72, 1.62, Math.PI, 0xd9793f, C.white, 'pack'); person(-4.5, 2.4, -0.7, C.teal, 0xf5c945, 'read');
  const clip = live(group(-0.02, 0.2, 0.36, people[3].body)); const pad = box(0.27, 0.35, 0.015, mat(C.wood, 0.7), 0, 0.12, 0, clip); pad.rotation.x = -0.9; const sheetP = box(0.23, 0.3, 0.012, mat(0xffffff, 0.8), 0, 0.128, -0.008, clip); sheetP.rotation.x = -0.9;
  // 화분과 쓰레기통
  for (const [x, z] of [[-6.8, -4.4], [6.9, -2.6]]) { tube(0.2, 0.42, mat(0xffffff, 0.5), x, 0.21, z, scene, null, 0.26); for (let i = 0; i < 11; i++) { const a = i * 0.57, l = add(new THREE.SphereGeometry(0.17, 8, 6), mat(i % 2 ? 0x3f8f68 : 0x57a97f, 0.8), x + Math.cos(a * 2) * 0.17, 0.62 + i * 0.075, z + Math.sin(a * 2) * 0.17); l.scale.set(1, 0.6, 1); } }

  /* 움직이지 않는 부품은 재질별로 한 덩어리로 합친다 */
  scene.updateMatrixWorld(true);
  const bake = (root, keep) => { const lots = new Map(), inv = root.matrixWorld.clone().invert(); const walk = (n) => { if (n !== root && moving.has(n)) return; if (n.isMesh && n !== root && !keep.has(n) && !n.material.transparent) { const k = n.material.uuid + n.castShadow; if (!lots.has(k)) lots.set(k, []); lots.get(k).push(n); } n.children.forEach(walk); }; walk(root);
    for (const list of lots.values()) { if (list.length < 2) continue; const whole = new THREE.Mesh(merge(list.map((m) => m.geometry.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld)))), list[0].material); whole.castShadow = list[0].castShadow; whole.receiveShadow = true; list.forEach((m) => m.removeFromParent()); root.add(whole); } };
  const keep = new Set([sample, testedMesh, heldMesh, ...parts.map((p) => p.m)]); bake(scene, keep); moving.forEach((g) => { if (!g.isMesh) bake(g, keep); });

  /* 고른 것 */
  let pick = { part: 0, metal: 0, qty: 1 }, time = still ? 3.1 : 0, spawn = 0, botX = MACHINE[0], botWant = MACHINE[0], pop = 1;
  const setPart = () => {
    const g = PART[pick.part], m = metal[pick.metal], l = LIFT[pick.part], face = pick.part === 0 ? Math.PI / 2 : 0;
    for (const p of parts) { p.m.geometry = g; p.m.material = m; p.m.position.y = 0.05 + l; p.m.rotation.y = face; }
    heldMesh.geometry = g; heldMesh.material = m; heldMesh.rotation.y = face; heldMesh.position.y = -l * 0.35;
    testedMesh.geometry = g; testedMesh.material = m; testedMesh.position.y = l; testedMesh.rotation.y = face; sample.geometry = g; sample.material = m; sample.position.y = l * 1.55 + 0.03; stock.setValues(METAL[pick.metal]); stock.needsUpdate = true;
    const r = ROUTE[pick.part]; botWant = MACHINE[r[r.length - 1]]; pop = 0;
  };
  const smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const step = (dt) => {
    time += dt; pop = Math.min(1, pop + dt * 2.2); const gap = GAP[pick.qty], period = gap / SPEED, cyc = Math.min(period, 4.4), k = 1 - Math.exp(-dt * 5), r = ROUTE[pick.part];
    botX += Math.max(-dt * 3.4, Math.min(dt * 3.4, botWant - botX)); const there = Math.abs(botWant - botX) < 0.05; bot.position.x = botX;
    machines.forEach((m) => { const on = r.includes(m.i) ? 1 : 0; m.on += (on - m.on) * k; m.inner.emissiveIntensity = 0.04 + m.on * 0.75; m.lamp.intensity = m.on * 7; m.lights[2].emissiveIntensity = 0.05 + m.on * 2.2; m.lights[1].emissiveIntensity = 0.05 + (1 - m.on) * 1.5; m.screen.emissiveIntensity = 0.15 + m.on * 0.75; m.spin.rotation[m.axis] += dt * 17 * m.on; });
    machinesCut.forEach((c) => { c.rotation.z += dt * 9 * machines[1].on; });
    // 줄 위의 부품. 로봇이 놓는 자리(drop)에서 생겨 상자 앞에서 사라진다
    if (!still || dt) spawn += there ? dt * SPEED : 0; const ph = ((spawn % gap) + gap) % gap, drop = botX + 0.05;
    parts.forEach((p, i) => { const x = drop + ph + i * gap; p.g.visible = there && x < END - 0.05 && x >= drop; p.g.position.x = x; const s = Math.min(1, (END - x) * 4); p.g.scale.setScalar(Math.max(0.01, s) * (0.6 + 0.4 * smooth(pop))); });
    let near = 9; parts.forEach((p) => { if (p.g.visible) near = Math.min(near, Math.abs(p.g.position.x - 3.75)); }); scan.opacity = near < 0.5 ? 0.42 : 0.13; ok.emissiveIntensity = near < 0.25 ? 2.6 : 0.2;
    // 로봇: 놓는 순간이 ph=0 이 되도록 맞춘 한 바퀴
    const left = (gap - ph) / SPEED, t = left < cyc * 0.72 ? 1 - left / cyc : ph / SPEED < cyc * 0.28 ? ph / SPEED / cyc : 0.28, inZ = -2.72, outZ = BELT, hi = 1.95, lowIn = 1.22, lowOut = TOP + 0.38;
    let z = inZ + 0.75, y = hi, carry = false, grip = 1, yaw = 0;   // t: 0 놓기, .1 들기, .28 기다림, .45 집기, .6 들기, .9 돌기, 1 놓기
    if (!there) { y = 1.9; z = rail - 0.9; } else if (t < 0.12) { y = lowOut + (hi - lowOut) * smooth(t / 0.12); z = outZ; } else if (t <= 0.28) { yaw = 1 - smooth((t - 0.12) / 0.16); z = inZ + 0.75; } else if (t < 0.45) { const s = smooth((t - 0.28) / 0.17); z = inZ + 0.75 * (1 - s); y = hi - 0.4 - (hi - 0.4 - lowIn) * s; if (s < 0.3) y = hi + (y - hi) * (s / 0.3); } else if (t < 0.62) { const s = smooth((t - 0.45) / 0.17); carry = true; z = inZ + 0.75 * s; y = lowIn + (hi - lowIn) * s * s; } else if (t < 0.88) { yaw = smooth((t - 0.62) / 0.26); carry = true; z = inZ + 0.75; } else { y = hi - (hi - lowOut) * smooth((t - 0.88) / 0.12); z = outZ; carry = true; }
    if (yaw > 0 && yaw <= 1 && t > 0.1 && t < 0.9 && there) { const a = Math.PI * (1 - yaw), rad = (Math.abs(inZ + 0.75 - rail)) * (1 - yaw) + (outZ - rail) * yaw; reach(botX + Math.sin(a) * rad, hi, rail + Math.cos(a) * rad); } else reach(botX + 0.0001, y, z);
    grip = carry ? 0.1 : 0.16; jaws.forEach((j, i) => { j.position.x += ((i ? 1 : -1) * grip - j.position.x) * Math.min(1, k * 3); }); held.visible = carry; if (carry) { wrist.updateWorldMatrix(true, false); held.position.setFromMatrixPosition(wrist.matrixWorld); held.position.y -= 0.42; }
    machines.forEach((m) => { const open = there && Math.abs(m.x - botX) < 0.1 && t > 0.26 && t < 0.66 ? 1 : 0; m.slide = (m.slide || 0) + (open - (m.slide || 0)) * (still ? 1 : 1 - Math.exp(-dt * 11)); m.door.scale.x = 1 - m.slide * 0.74; m.door.position.x = -0.15 - m.slide * m.dw * 0.37; });
    beltTex.offset.x = -(time * SPEED / 0.3) % 1;
    // 나머지 움직임
    crane.position.x = -1 + Math.sin(time * 0.16) * 3.6; hook.rotation.x = Math.sin(time * 1.1) * 0.03; bridge.position.x = Math.sin(time * 0.7) * 0.5 - 0.15; probe.position.y = 0.79 + Math.sin(time * 1.9) * 0.1; probe.position.z = Math.sin(time * 0.43) * 0.14; turn.rotation.y = time * 0.45 + 0.5; sample.scale.setScalar(1.55 * (0.7 + 0.3 * smooth(pop)));
    const lane = (time * 0.62 + 6) % 25, ax = lane < 12.4 ? 6.2 - lane : lane < 12.5 ? -6.2 : -6.2 + (lane - 12.5); agv.position.x = Math.max(-6.2, Math.min(6.2, ax));
    boxes.forEach((b, i) => { const want = i < STACK[pick.qty] ? 1 : 0; b.userData.size += (want - b.userData.size) * Math.min(1, dt * (5 - i * 0.12)); if (still) b.userData.size = want; b.visible = b.userData.size > 0.03; b.scale.setScalar(Math.max(0.01, b.userData.size)); });
    people.forEach((p) => { const u = time + p.t, a = p.arms, w = Math.sin(u * 2.1); p.body.rotation.x = 0.05 + Math.sin(u * 0.9) * 0.02; p.head.rotation.y = Math.sin(u * 0.55) * 0.3; p.head.rotation.x = 0.16; if (p.pose === 'panel') { a[0].rotation.x = -0.5 + w * 0.1; a[1].rotation.x = -0.42; } else if (p.pose === 'pack') { a[0].rotation.x = -0.75 + w * 0.22; a[1].rotation.x = -0.75 - w * 0.22; } else if (p.pose === 'check') { a[0].rotation.x = -0.45; a[1].rotation.x = -0.7 + w * 0.12; } else { a[0].rotation.x = a[1].rotation.x = -0.52; p.head.rotation.x = 0.36; p.head.rotation.y = 0; } });
  };

  /* 카메라와 손동작 */
  const target = new THREE.Vector3(0.35, 1.6, 0), BASE = -0.42; let yaw = 0, pitch = 0, wantYaw = 0, wantPitch = 0, hx = 0, hy = 0, intro = still ? 1 : 0, wide = true, dist = 25, follow = 0;
  const place = () => { const e = 1 - (1 - intro) ** 3, a = BASE + yaw + (1 - e) * 0.3, p = 0.42 + pitch + (1 - e) * 0.14, r = dist + (1 - e) * 5; target.x = (wide ? 0.35 : 1) + botX * follow;   // 좁은 화면에서는 일하는 기계 쪽을 본다
    camera.position.set(target.x + Math.sin(a) * Math.cos(p) * r, target.y + Math.sin(p) * r, target.z + Math.cos(a) * Math.cos(p) * r); camera.lookAt(target); };
  let frame = 0, last = 0, visible = true, dead = false, quality = 1, slow = 0, count = 0, free = false;
  const draw = () => { if (dead) return; place(); renderer.render(scene, camera); count++; };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || free) return; wide = w > 860; follow = !wide ? 0.22 : w < 1250 ? 0.17 : 0; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, wide ? 1.75 : 2) * quality); renderer.setSize(w, h, false); const a = w / h; camera.aspect = a; dist = wide ? Math.max(27.5, 46 / a) : Math.max(27, 25.5 / a); target.y = wide ? 1.6 : 1.7; camera.setViewOffset(w, h, wide ? -w * 0.205 : 0, wide ? 0 : h * 0.05, w, h); camera.updateProjectionMatrix(); };
  const loop = (now) => { frame = 0; const gap = last ? now - last : 16, dt = Math.min(0.06, gap / 1000); last = now; slow = gap > 40 && gap < 400 ? slow + 1 : Math.max(0, slow - 0.2); if (slow > 12 && quality > 0.55) { quality *= 0.82; slow = 0; size(); }   // 느린 기기에서는 화질을 낮춘다
    intro = Math.min(1, intro + dt / 2.4); const k = 1 - Math.exp(-dt * 6); yaw += (wantYaw + hx * 0.05 - yaw) * k; pitch += (wantPitch + hy * 0.025 - pitch) * k; step(dt); draw(); wake(); };
  const wake = () => { if (!still && visible && !dead && !document.hidden && !frame) frame = requestAnimationFrame(loop); };
  const calm = () => { if (still) { botX = botWant; pop = 1; yaw = wantYaw; pitch = wantPitch; for (let i = 0; i < 30; i++) step(0); machines.forEach((m) => { const on = ROUTE[pick.part].includes(m.i) ? 1 : 0; m.on = on; }); step(0); draw(); } else wake(); };
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: wantYaw, pitch: wantPitch, id: e.pointerId }; if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); if (drag && drag.id === e.pointerId) { wantYaw = Math.max(-0.35, Math.min(0.5, drag.yaw - (e.clientX - drag.x) / r.width * 1.5)); if (e.pointerType === 'mouse') wantPitch = Math.max(-0.2, Math.min(0.35, drag.pitch + (e.clientY - drag.y) / r.height * 0.7)); if (still) calm(); } else if (e.pointerType === 'mouse' && !still) { hx = -((e.clientX - r.left) / r.width - 0.5) * 2; hy = ((e.clientY - r.top) / r.height - 0.5) * 2; } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, () => { drag = null; });
  canvas.addEventListener('webglcontextlost', () => { dead = true; if (onLost) onLost(); });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); }); new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; wake(); }).observe(canvas); new ResizeObserver(() => { size(); draw(); }).observe(canvas);
  setPart(); botX = botWant; pop = 1; spawn = GAP[1] * 0.35; size(); step(0); if (still) calm(); else { draw(); wake(); }
  return {
    set(part, m, qty) { const changed = part !== pick.part || m !== pick.metal; pick = { part, metal: m, qty }; if (changed) setPart(); calm(); },
    // 사람과 움직이는 것 사이의 가장 가까운 거리. 자리를 옮긴 뒤 s초 동안 돌려 보고 확인할 때 쓴다.
    clearance(s = 45) {
      const parts2 = (g) => { const l = []; g.traverseVisible((o) => { if (o.isMesh) l.push(o); }); return l; }, bound = (o) => { o.geometry.boundingBox || o.geometry.computeBoundingBox(); return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); };
      const gap = (a, b) => Math.hypot(...['x', 'y', 'z'].map((k) => Math.max(0, a.min[k] - b.max[k], b.min[k] - a.max[k])));
      const risk = { robot: () => [bot, held], crane: () => [crane], agv: () => [agv], belt: () => parts.map((p) => p.g), probe: () => [bridge], door: () => machines.map((m) => m.door) }, best = {};
      for (let i = 0; i < s * 12; i++) { step(1 / 12); scene.updateMatrixWorld(true); const who = people.map((p) => parts2(p.g).map(bound)); for (const [name, get] of Object.entries(risk)) for (const g of get()) if (g.visible) for (const o of parts2(g)) { const b = bound(o); who.forEach((w, n) => w.forEach((a) => { const d = gap(a, b); if (!best[name] || d < best[name][0]) best[name] = [+d.toFixed(2), n]; })); } }
      return best;
    },
    get frames() { return count; }, get calls() { return renderer.info.render.calls; }, get triangles() { return renderer.info.render.triangles; },
    run(s) { for (let i = 0; i < s * 30; i++) step(1 / 30); intro = 1; draw(); },
    shot(w, h, d, ox) { free = wide = true; follow = 0; intro = 1; yaw = pitch = 0; renderer.setPixelRatio(1); renderer.setSize(w * 2, h * 2, false); camera.aspect = w / h; dist = d; camera.setViewOffset(w, h, -w * ox, 0, w, h); camera.updateProjectionMatrix(); draw(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(canvas, 0, 0, w, h); free = false; size(); draw(); return c.toDataURL('image/jpeg', 0.86); },
  };
}
