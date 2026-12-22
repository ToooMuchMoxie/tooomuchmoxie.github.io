// Tooo Much Moxie: the gold record that turns into the Table, and back.
// One WebGL scene in the hero. Scroll moves it (setProgress 0 to 1):
//   0     the gold record, standing, spinning
//   0-1   the record breaks into gold dust, and the dust settles into the Table
//   1     the Table, with a gold record seated on its own platter at the head
// Scroll back and it all runs in reverse. If anything fails, the page keeps
// its portrait hero and nothing else changes.
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import * as F from './table-fit.js';

const GOLD = new THREE.Color('#d4a72c');
const WARM = new THREE.Color('#ff9d3c');
const WHITE_GOLD = new THREE.Color('#fff1c4');

function grooveTexture() {
  // Concentric grooves for the record face, used as a roughness map.
  const s = 1024, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#7a7a7a';
  g.fillRect(0, 0, s, s);
  const cx = s / 2;
  for (let r = s * 0.2; r < s * 0.495; r += 2.2) {
    const v = 90 + Math.floor(Math.random() * 70);
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.lineWidth = 1.1;
    g.beginPath();
    g.arc(cx, cx, r, 0, Math.PI * 2);
    g.stroke();
  }
  // A few wider gaps between "tracks"
  g.strokeStyle = '#2a2a2a';
  g.lineWidth = 5;
  [0.27, 0.33, 0.39, 0.45].forEach((f) => { g.beginPath(); g.arc(cx, cx, s * f, 0, Math.PI * 2); g.stroke(); });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return t;
}

function labelTexture() {
  const s = 1024, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const cx = s / 2;
  g.fillStyle = '#0c0b09';
  g.beginPath(); g.arc(cx, cx, cx, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#c9a227';
  g.lineWidth = 6;
  g.beginPath(); g.arc(cx, cx, cx - 18, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cx, cx - 34, 0, Math.PI * 2); g.stroke();

  // Curved title around the top
  g.fillStyle = '#e8c766';
  g.font = '700 74px "Bodoni Moda", Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const text = 'TOOO MUCH MOXIE';
  const radius = cx - 110;
  const spread = Math.PI * 0.95;
  for (let i = 0; i < text.length; i++) {
    const a = -Math.PI / 2 - spread / 2 + (spread * (i + 0.5)) / text.length;
    g.save();
    g.translate(cx + Math.cos(a) * radius, cx + Math.sin(a) * radius);
    g.rotate(a + Math.PI / 2);
    g.fillText(text[i], 0, 0);
    g.restore();
  }
  g.font = '600 34px "Instrument Sans", Arial, sans-serif';
  g.fillStyle = '#b8ab90';
  g.fillText('THE TRILOGY  ·  49 TRACKS', cx, cx + 250);
  g.fillText('NO MIDDLEMAN', cx, cx + 300);
  // Spindle hole
  g.fillStyle = '#000';
  g.beginPath(); g.arc(cx, cx, 34, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#a67c44';
  g.lineWidth = 4;
  g.beginPath(); g.arc(cx, cx, 34, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function makeRecord() {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  group.add(spin);

  const geo = new THREE.CylinderGeometry(2.6, 2.6, 0.06, 160, 1);
  geo.rotateX(Math.PI / 2);
  const grooves = grooveTexture();
  const face = new THREE.MeshPhysicalMaterial({
    color: GOLD, metalness: 1, roughness: 0.38, roughnessMap: grooves,
    clearcoat: 0.5, clearcoatRoughness: 0.18, transparent: true,
  });
  const edge = new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.22, transparent: true });
  // CylinderGeometry groups: 0 side, 1 top cap, 2 bottom cap
  spin.add(new THREE.Mesh(geo, [edge, face, face]));

  const labelMat = new THREE.MeshStandardMaterial({ map: labelTexture(), metalness: 0.25, roughness: 0.55, transparent: true });
  const labelGeo = new THREE.CircleGeometry(0.98, 96);
  const front = new THREE.Mesh(labelGeo, labelMat);
  front.position.z = 0.032;
  const back = new THREE.Mesh(labelGeo, labelMat);
  back.position.z = -0.032;
  back.rotation.y = Math.PI;
  spin.add(front, back);
  return { group, spin, mats: [face, edge, labelMat] };
}

function makeDust(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 26;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 16;
    pos[i * 3 + 2] = -22 + Math.random() * 28;
    seed[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uTravel: { value: 0 }, uPR: { value: 1 },
      uGold: { value: GOLD.clone() }, uWarm: { value: WARM.clone() }, uHeat: { value: 0 },
      uMouse: { value: new THREE.Vector2() }, uDay: { value: 0 },
    },
    vertexShader: /* glsl */`
      attribute float aSeed;
      uniform float uTime, uTravel, uPR;
      uniform vec2 uMouse;
      varying float vA;
      varying float vSeed;
      void main() {
        vec3 p = position;
        // Drift toward the camera; scrolling pushes it faster.
        p.z = mod(p.z + 22.0 + uTime * 0.35 + uTravel, 28.0) - 22.0;
        p.x += sin(uTime * 0.25 + aSeed * 6.28) * 0.35 + uMouse.x * (p.z + 22.0) * 0.03;
        p.y += cos(uTime * 0.2 + aSeed * 6.28) * 0.35 + uMouse.y * (p.z + 22.0) * 0.03;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = mix(0.6, 2.2, aSeed);
        gl_PointSize = size * uPR * (26.0 / -mv.z);
        // Fade in far away, fade out right at the lens.
        vA = smoothstep(-22.0, -12.0, p.z) * (1.0 - smoothstep(3.0, 6.0, p.z));
        vSeed = aSeed;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uGold, uWarm;
      uniform float uHeat, uTime, uDay;
      varying float vA;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, d);
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + vSeed * 2.0) + vSeed * 40.0);
        vec3 col = mix(uGold, uWarm, uHeat * vSeed);
        // Day: deeper bronze-gold, drawn over the light page instead of glowing.
        col = mix(col, vec3(0.62, 0.43, 0.12), uDay * 0.7);
        float a = glow * glow * vA * twinkle * (0.55 + uHeat * 0.35);
        gl_FragColor = vec4(col, a * mix(1.0, 1.25, uDay));
      }`,
  });
  return new THREE.Points(geo, mat);
}


function shadowTexture() {
  const s = 256, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(0,0,0,0.75)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.35)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}


const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// The Table at real proportions: 1 unit is 40 cm.
// 2.4 m long, 1 m wide, 76 cm high, a 4.5 cm top; chairs with a 45 cm seat.
export const T = { L: 6.0, W: 2.5, H: 1.9, top: 0.11, leg: 0.19, inset: 0.2 };

function makeTable() {
  const rig = new THREE.Group();
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x0e0d0b, metalness: 0.2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07, transparent: true });
  const wood = new THREE.MeshStandardMaterial({ color: 0x17130e, metalness: 0.12, roughness: 0.42, transparent: true });
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.24, transparent: true });
  const mats = [lacquer, wood, gold];
  const add = (geo, mat, x, y, z, parent = rig) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const { L, W, H, top, leg, inset } = T;

  // Top, with a gold band on its edge and a thin gold inlay set in from it
  add(box(L, top, W), lacquer, 0, -top / 2, 0);
  add(box(L + 0.03, top + 0.012, 0.03), gold, 0, -top / 2, W / 2 + 0.012);
  add(box(L + 0.03, top + 0.012, 0.03), gold, 0, -top / 2, -W / 2 - 0.012);
  add(box(0.03, top + 0.012, W + 0.03), gold, L / 2 + 0.012, -top / 2, 0);
  add(box(0.03, top + 0.012, W + 0.03), gold, -L / 2 - 0.012, -top / 2, 0);
  const iL = L - 0.5, iW = W - 0.5;
  [[iL, 0.022, 0, iW / 2], [iL, 0.022, 0, -iW / 2]].forEach(([w, d, x, z]) => add(box(w, 0.006, d), gold, x, 0.003, z));
  [[iL / 2], [-iL / 2]].forEach(([x]) => add(box(0.022, 0.006, iW), gold, x, 0.003, 0));

  // Frame under the top, and four legs with gold feet
  add(box(L - 2 * inset - 0.1, 0.25, W - 2 * inset - 0.1), lacquer, 0, -top - 0.125, 0);
  const lx = L / 2 - inset - leg / 2, lz = W / 2 - inset - leg / 2, legH = H - top;
  [[-lx, lz], [lx, lz], [-lx, -lz], [lx, -lz]].forEach(([x, z]) => {
    add(box(leg, legH - 0.06, leg), lacquer, x, -top - (legH - 0.06) / 2, z);
    add(box(leg + 0.04, 0.06, leg + 0.04), gold, x, -H + 0.03, z);
  });

  // Three chairs on the far side, tucked in. The near side stays open: a seat for you.
  const seatY = -H + 1.125, seat = 1.1;
  [-2.0, 0, 2.0].forEach((x) => {
    const c = new THREE.Group();
    c.position.set(x, 0, -W / 2 - 0.3);
    rig.add(c);
    add(box(seat, 0.12, seat), wood, 0, seatY - 0.06, 0, c);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => add(box(0.1, 1.125 - 0.12, 0.1), wood, sx * (seat / 2 - 0.07), -H + (1.125 - 0.12) / 2, sz * (seat / 2 - 0.07), c));
    const backH = 1.125;
    add(box(seat, backH, 0.1), wood, 0, seatY + backH / 2, -seat / 2 + 0.05, c);
    add(box(seat + 0.04, 0.06, 0.14), gold, 0, seatY + backH + 0.03, -seat / 2 + 0.05, c);
  });

  // The head of the table: a gold platter on a low plinth, with the record seated on it
  const hx = L / 2 - 1.05;
  add(box(1.5, 0.12, 1.5), lacquer, hx, 0.06, 0);
  add(box(1.54, 0.02, 1.54), gold, hx, 0.13, 0);
  add(new THREE.CylinderGeometry(0.66, 0.66, 0.03, 64), gold, hx, 0.155, 0);
  const small = makeRecord();
  small.group.scale.setScalar(0.6 / 2.6);
  small.group.rotation.x = -Math.PI / 2;              // lie flat, label up
  small.group.position.set(hx, 0.185, 0);
  rig.add(small.group);
  mats.push(...small.mats);

  // Soft shadow on the floor (kept out of the dust)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(L + 2.4, W + 2.2),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, -H - 0.01, -0.3);
  shadow.userData.noDust = true;
  rig.add(shadow);
  mats.push(shadow.material);

  return { rig, mats, smallSpin: small.spin };
}

// Points spread evenly over a set of meshes, by surface area.
function sampleSurface(meshes, count, toLocal) {
  const tris = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  let total = 0;
  for (const m of meshes) {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
    const p = g.attributes.position;
    const mat = new THREE.Matrix4().multiplyMatrices(toLocal, m.matrixWorld);
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i).applyMatrix4(mat);
      b.fromBufferAttribute(p, i + 1).applyMatrix4(mat);
      c.fromBufferAttribute(p, i + 2).applyMatrix4(mat);
      const area = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).length() / 2;
      if (area <= 0) continue;
      total += area;
      tris.push([a.clone(), b.clone(), c.clone(), total]);
    }
  }
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = Math.random() * total;
    let lo = 0, hi = tris.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (tris[mid][3] < r) lo = mid + 1; else hi = mid; }
    const [A, B, C] = tris[lo];
    let u = Math.random(), v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    out[i * 3] = A.x + (B.x - A.x) * u + (C.x - A.x) * v;
    out[i * 3 + 1] = A.y + (B.y - A.y) * u + (C.y - A.y) * v;
    out[i * 3 + 2] = A.z + (B.z - A.z) * u + (C.z - A.z) * v;
  }
  return out;
}

// Pair the two shapes left to right, so the dust flows across rather than tangling.
function pairByX(from, to, count) {
  const order = (arr) => Array.from({ length: count }, (_, i) => i).sort((i, j) => (arr[i * 3] + Math.random() * 0.4) - (arr[j * 3] + Math.random() * 0.4));
  const fi = order(from), ti = order(to);
  const f = new Float32Array(count * 3), t = new Float32Array(count * 3);
  for (let k = 0; k < count; k++) for (let d = 0; d < 3; d++) { f[k * 3 + d] = from[fi[k] * 3 + d]; t[k * 3 + d] = to[ti[k] * 3 + d]; }
  return [f, t];
}

function makeMorph(from, to, count) {
  const geo = new THREE.BufferGeometry();
  const [f, t] = pairByX(from, to, count);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) seed[i] = Math.random();
  geo.setAttribute('position', new THREE.BufferAttribute(f, 3));
  geo.setAttribute('aTo', new THREE.BufferAttribute(t, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 4;   // the dust flies out a little on the way
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uMorph: { value: 0 }, uTime: { value: 0 }, uPR: { value: 1 }, uDay: { value: 0 }, uShow: { value: 0 },
      uGold: { value: GOLD.clone() }, uHot: { value: WHITE_GOLD.clone() },
    },
    vertexShader: /* glsl */`
      attribute vec3 aTo;
      attribute float aSeed;
      uniform float uMorph, uTime, uPR;
      varying float vHot;
      varying float vSeed;
      void main() {
        // Each grain leaves at its own moment, so the record crumbles from one side.
        float t = clamp((uMorph - aSeed * 0.3) / 0.7, 0.0, 1.0);
        float e = t * t * (3.0 - 2.0 * t);
        float mid = sin(3.14159265 * e);
        vec3 p = mix(position, aTo, e);
        vec3 dir = normalize(vec3(sin(aSeed * 91.7), cos(aSeed * 53.1) * 0.7 + 0.3, sin(aSeed * 27.3)));
        p += dir * mid * (0.6 + aSeed * 1.8);
        p.x += mid * 0.35 * sin(uTime * 0.9 + aSeed * 31.0);
        p.y += mid * 0.35 * cos(uTime * 0.8 + aSeed * 17.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = mix(0.8, 2.0, aSeed) * (1.0 + mid * 1.2) * uPR * (16.0 / -mv.z);
        vHot = mid;
        vSeed = aSeed;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uGold, uHot;
      uniform float uDay, uShow, uTime;
      varying float vHot;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, d);
        float twinkle = 0.7 + 0.3 * sin(uTime * (2.0 + vSeed * 3.0) + vSeed * 50.0);
        // Grains glow brighter while they travel, like Igloo's particles do.
        vec3 col = mix(uGold, uHot, vHot * 0.7);
        col = mix(col, vec3(0.55, 0.38, 0.1), uDay * 0.75);
        float a = glow * glow * twinkle * uShow * (0.35 + vHot * 0.65);
        gl_FragColor = vec4(col, a * mix(1.0, 1.4, uDay));
      }`,
  });
  return new THREE.Points(geo, mat);
}

export function start(canvas, opts = {}) {
  const phone = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !phone, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  let shaderFailed = false;
  renderer.debug.onShaderError = () => { shaderFailed = true; };

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(F.FOV, 1, 0.1, 100);
  camera.position.set(0, 0, F.CAM_Z);

  const key = new THREE.DirectionalLight(0xffe2a8, 2.2);
  key.position.set(-4, 6, 6);
  const rim = new THREE.DirectionalLight(0xffc46b, 1.2);
  rim.position.set(5, 3, -6);
  const amb = new THREE.AmbientLight(0x2a2016, 0.7);
  scene.add(key, rim, amb);
  const torch = new THREE.PointLight(0xffd27a, 22, 16, 1.6);
  torch.position.set(2, 1, 5);
  scene.add(torch);

  // stage: placed and sized by table-fit.js, turns a little with the pointer
  const stage = new THREE.Group();
  scene.add(stage);
  const tableRig = new THREE.Group();          // the Table's resting angle
  tableRig.rotation.set(F.TILT_X, F.TURN_Y, 0);
  stage.add(tableRig);
  const { rig, mats: tableMats, smallSpin } = makeTable();
  rig.position.set(-F.CENTER[0], -F.CENTER[1], -F.CENTER[2]);
  tableRig.add(rig);

  const big = makeRecord();                     // the record you see first
  big.group.scale.setScalar(F.BIG_RECORD / 2.6);
  big.group.position.set(...F.BIG_AT);
  big.group.rotation.set(-0.12, -0.32, 0);
  stage.add(big.group);

  // Sample both shapes in the stage's own space, then build the dust between them.
  stage.updateMatrixWorld(true);
  const toLocal = new THREE.Matrix4();          // stage sits at the origin right now
  const tableMeshes = [];
  rig.traverse((o) => { if (o.isMesh && !o.userData.noDust) tableMeshes.push(o); });
  const recordMeshes = [];
  big.group.traverse((o) => { if (o.isMesh) recordMeshes.push(o); });
  const COUNT = phone ? 7000 : 16000;
  const morph = makeMorph(sampleSurface(recordMeshes, COUNT, toLocal), sampleSurface(tableMeshes, COUNT, toLocal), COUNT);
  stage.add(morph);

  const dust = makeDust(phone ? 400 : 1100);
  scene.add(dust);

  let fit = F.layout(1.6, 800), w = 1, h = 1, textRight = opts.textRight || 0.56;
  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
  let progress = 0, progS = 0, boost = 0, time = 0, day = false;

  // Night: black and gold, lit warm from the dark. Day: soft daylight on the same table.
  function setTheme(t) {
    day = t === 'day';
    renderer.toneMappingExposure = day ? 0.95 : 1.05;
    key.color.set(day ? 0xfff4e0 : 0xffe2a8);
    key.intensity = day ? 2.8 : 2.2;
    rim.intensity = day ? 0.6 : 1.2;
    amb.color.set(day ? 0xfff1dc : 0x2a2016);
    amb.intensity = day ? 1.3 : 0.7;
    for (const m of [dust.material, morph.material]) {
      m.uniforms.uDay.value = day ? 1 : 0;
      m.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending;
      m.needsUpdate = true;
    }
  }

  function size() {
    const nw = canvas.clientWidth || innerWidth, nh = canvas.clientHeight || innerHeight;
    // Phones: ignore the address bar sliding in and out
    if (nw === w && Math.abs(nh - h) < 140 && phone) return;
    w = nw; h = nh;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dust.material.uniforms.uPR.value = morph.material.uniforms.uPR.value = renderer.getPixelRatio();
    // Same switch point as the page layout, which goes by the window's shape
    fit = F.layout(camera.aspect, h, textRight, innerWidth / innerHeight < 1.1);
  }

  function setOpacity(list, o) { for (const m of list) { m.opacity = o; m.depthWrite = o > 0.5; } }

  function tick(dt) {
    dt = Math.min(dt, 0.05);
    time += dt;
    mouseS.lerp(mouse, Math.min(1, dt * 3));
    // A little weight: the scene trails the scroll, then catches up.
    progS += (progress - progS) * Math.min(1, dt * 6);
    const m = smooth(0.06, 0.86, progS);          // 0 record, 1 Table

    const recordOn = 1 - smooth(0.0, 0.16, m);
    const tableOn = smooth(0.84, 1.0, m);
    big.group.visible = recordOn > 0.002;
    rig.visible = tableOn > 0.002;
    setOpacity(big.mats, recordOn);
    setOpacity(tableMats, tableOn);
    big.group.scale.setScalar((F.BIG_RECORD / 2.6) * (1 + (1 - recordOn) * 0.06));
    const mu = morph.material.uniforms;
    mu.uMorph.value = m;
    mu.uTime.value = time;
    mu.uShow.value = smooth(0.0, 0.05, m) * (1 - smooth(0.95, 1.0, m)) + 0.06 * (m > 0.999 || m < 0.001 ? 0 : 1);
    morph.visible = mu.uShow.value > 0.001;

    stage.position.set(fit.x, fit.y, 0);
    stage.scale.setScalar(fit.s);
    stage.rotation.set(-mouseS.y * F.PARALLAX.rx, mouseS.x * F.PARALLAX.ry, 0);

    boost *= Math.exp(-dt * 1.6);
    big.spin.rotation.z -= dt * (0.6 + boost + Math.abs(progress - progS) * 20);
    smallSpin.rotation.z -= dt * (0.9 + boost);
    torch.intensity = (day ? 9 : 22) + Math.sin(Math.PI * m) * 14;
    torch.position.set(fit.x + mouseS.x * 5, fit.y + mouseS.y * 3, 5);

    const u = dust.material.uniforms;
    u.uTime.value = time;
    u.uTravel.value = progS * 6;
    u.uMouse.value.copy(mouseS);

    camera.position.x = mouseS.x * F.PARALLAX.cam;
    camera.position.y = mouseS.y * F.PARALLAX.cam * 0.7;
    camera.lookAt(camera.position.x, camera.position.y, 0);
    renderer.render(scene, camera);
  }

  setTheme(opts.theme || 'night');
  size();
  addEventListener('resize', size);
  addEventListener('orientationchange', () => { w = 0; setTimeout(size, 250); });
  addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.set(clamp01((e.clientX - r.left) / r.width) * 2 - 1, -(clamp01((e.clientY - r.top) / r.height) * 2 - 1));
  }, { passive: true });

  // The first frame must draw before the page switches to the 3D look.
  tick(0.016);
  const gl = renderer.getContext();
  if (shaderFailed || gl.isContextLost()) {
    renderer.dispose();
    throw new Error('3D could not start');
  }

  return {
    tick,
    setProgress(p) { progress = clamp01(p); },
    jump(p) { progress = progS = clamp01(p); },
    kick() { boost = Math.min(boost + 7, 14); },
    setTheme,
    setTextRight(f) { textRight = f; w = 0; size(); },
    resize() { w = 0; size(); },
  };
}

export { makeTable, makeRecord, makeMorph, sampleSurface };
