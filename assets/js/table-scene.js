// Tooo Much Moxie: the Table and the gold record, one WebGL scene in the hero.
// The Table builds itself piece by piece (setProgress 0 to 1), then the gold
// record lands at the head of the table and keeps spinning. If anything here
// fails, the page keeps its portrait hero and nothing else changes.
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';
import * as F from './table-fit.js';

const GOLD = new THREE.Color('#d4a72c');
const WARM = new THREE.Color('#ff9d3c');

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
    clearcoat: 0.5, clearcoatRoughness: 0.18,
  });
  const edge = new THREE.MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.22 });
  // CylinderGeometry groups: 0 side, 1 top cap, 2 bottom cap
  spin.add(new THREE.Mesh(geo, [edge, face, face]));

  const labelMat = new THREE.MeshStandardMaterial({ map: labelTexture(), metalness: 0.25, roughness: 0.55 });
  const labelGeo = new THREE.CircleGeometry(0.98, 96);
  const front = new THREE.Mesh(labelGeo, labelMat);
  front.position.z = 0.032;
  const back = new THREE.Mesh(labelGeo, labelMat);
  back.position.z = -0.032;
  back.rotation.y = Math.PI;
  spin.add(front, back);
  return { group, spin };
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

const easeExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

// Builds the Table to the sizes in table-fit.js. Each piece gets its moment in
// the build: [start, end] of the scroll, and where it flies in from.
function makeTable() {
  const inner = new THREE.Group();
  const pieces = [];
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0x0e0d0b, metalness: 0.2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.07 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x15120e, metalness: 0.15, roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.24 });
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

  function piece(obj, t0, t1, from = [0, 0, 0], rot = [0, 0, 0], grow = 0.6) {
    obj.userData.home = obj.position.clone();
    obj.userData.rot = obj.rotation.clone();
    pieces.push({ obj, t0, t1, from: new THREE.Vector3(...from), rot: new THREE.Vector3(...rot), grow });
    inner.add(obj);
    return obj;
  }

  // Soft shadow on the floor
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 4.2),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0.2, -2.02, -0.3);
  piece(shadow, 0, 0.25, [0, 0, 0], [0, 0, 0], 0.15);

  // Legs, each with a gold foot
  [[-2.55, 0.88], [2.55, 0.88], [-2.55, -0.88], [2.55, -0.88]].forEach(([x, z], i) => {
    const leg = new THREE.Group();
    leg.add(box(0.17, 1.86, 0.17, lacquer));
    const foot = box(0.21, 0.07, 0.21, gold);
    foot.position.y = -0.895;
    leg.add(foot);
    leg.position.set(x, -1.07, z);
    piece(leg, 0.02 + i * 0.035, 0.3 + i * 0.035, [0, -3.4, 0], [0, 0, (i % 2 ? -1 : 1) * 0.5]);
  });

  // The frame under the top
  const apron = box(5.5, 0.26, 2.0, lacquer);
  apron.position.set(0, -0.27, 0);
  piece(apron, 0.18, 0.42, [0, 2.6, 0], [0, 0.4, 0]);

  // The top: black lacquer
  const top = box(6.0, 0.14, 2.4, lacquer);
  top.position.set(0, -0.07, 0);
  piece(top, 0.3, 0.55, [0, 4.2, 0.6], [0.7, 0, 0], 0.85);

  // Gold edge banding, one side at a time
  const bands = [
    [box(6.08, 0.1, 0.04, gold), [0, -0.07, 1.22], [0, 0, 3.2]],
    [box(6.08, 0.1, 0.04, gold), [0, -0.07, -1.22], [0, 0, -3.2]],
    [box(0.04, 0.1, 2.48, gold), [3.02, -0.07, 0], [3.2, 0, 0]],
    [box(0.04, 0.1, 2.48, gold), [-3.02, -0.07, 0], [-3.2, 0, 0]],
  ];
  bands.forEach(([m, p, f], i) => { m.position.set(...p); piece(m, 0.45 + i * 0.03, 0.66 + i * 0.03, f, [0, 0, 0], 1); });

  // A thin gold inlay set in from the edge
  const inlay = new THREE.Group();
  const iw = 5.6, idp = 2.0;
  [[iw, 0.012, 0.025, 0, idp / 2], [iw, 0.012, 0.025, 0, -idp / 2], [0.025, 0.012, idp, iw / 2, 0], [0.025, 0.012, idp, -iw / 2, 0]]
    .forEach(([w, h, d, x, z]) => { const m = box(w, h, d, gold); m.position.set(x, 0.006, z); inlay.add(m); });
  piece(inlay, 0.56, 0.72, [0, 0.6, 0], [0, 0, 0], 0.2);

  // Three chairs along the far side, facing you. The near side stays open: a seat for you.
  [-1.8, 0, 1.8].forEach((x, i) => {
    const ch = new THREE.Group();
    const seat = box(0.86, 0.07, 0.8, wood); seat.position.y = -0.86; ch.add(seat);
    [[-0.38, -0.36], [0.38, -0.36], [-0.38, 0.36], [0.38, 0.36]].forEach(([lx, lz]) => {
      const l = box(0.06, 1.14, 0.06, wood); l.position.set(lx, -1.43, lz); ch.add(l);
    });
    const back = box(0.86, 0.95, 0.06, wood); back.position.set(0, -0.35, -0.37); ch.add(back);
    const rail = box(0.9, 0.05, 0.08, gold); rail.position.set(0, 0.15, -0.37); ch.add(rail);
    ch.position.set(x, 0, -1.62);
    piece(ch, 0.56 + i * 0.06, 0.8 + i * 0.06, [0, 1.2, -4.2], [0, (i - 1) * 0.9, 0], 0.7);
  });

  // The stand at the head of the table
  const stand = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 48), gold); base.position.y = 0.02; stand.add(base);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.46, 24), gold); post.position.y = 0.27; stand.add(post);
  stand.position.set(2.6, 0, 0);
  piece(stand, 0.7, 0.8, [0, 1.6, 0], [0, 0, 0], 0.3);

  // The gold record lands last and keeps spinning
  const { group: record, spin } = makeRecord();
  record.scale.setScalar(0.55);
  record.position.set(2.6, 0.5 + 2.6 * 0.55, 0);
  record.rotation.set(-F.TILT_X * 0.8, -F.TURN_Y * 0.75, 0);
  piece(record, 0.74, 0.97, [3.2, 5.2, -3], [1.4, 2.2, 0.6], 0.5);

  inner.position.set(-F.CENTER[0], -F.CENTER[1], -F.CENTER[2]);
  return { inner, pieces, spin };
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

  const table = new THREE.Group();
  const { inner, pieces, spin } = makeTable();
  table.add(inner);
  scene.add(table);
  const dust = makeDust(phone ? 600 : 1500);
  scene.add(dust);

  let fit = F.layout(1.6, 800), w = 1, h = 1, textRight = opts.textRight || 0.56;
  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
  let progress = 0, boost = 0, time = 0, landed = 0, day = false;

  // Night: black and gold, lit warm from the dark. Day: soft daylight on the same table.
  function setTheme(t) {
    day = t === 'day';
    renderer.toneMappingExposure = day ? 0.95 : 1.05;
    key.color.set(day ? 0xfff4e0 : 0xffe2a8);
    key.intensity = day ? 2.8 : 2.2;
    rim.intensity = day ? 0.6 : 1.2;
    amb.color.set(day ? 0xfff1dc : 0x2a2016);
    amb.intensity = day ? 1.3 : 0.7;
    const m = dust.material;
    m.uniforms.uDay.value = day ? 1 : 0;
    m.blending = day ? THREE.NormalBlending : THREE.AdditiveBlending;
    m.needsUpdate = true;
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
    dust.material.uniforms.uPR.value = renderer.getPixelRatio();
    // Same switch point as the page layout, which goes by the window's shape
    fit = F.layout(camera.aspect, h, textRight, innerWidth / innerHeight < 1.1);
  }

  function place() {
    for (const pc of pieces) {
      const e = easeExpo(clamp01((progress - pc.t0) / (pc.t1 - pc.t0)));
      const o = pc.obj;
      o.visible = e > 0.001;
      if (!o.visible) continue;
      const k = 1 - e;
      o.position.copy(o.userData.home).addScaledVector(pc.from, k);
      o.rotation.set(o.userData.rot.x + pc.rot.x * k, o.userData.rot.y + pc.rot.y * k, o.userData.rot.z + pc.rot.z * k);
      const base = o === pieces[pieces.length - 1].obj ? 0.55 : 1;
      o.scale.setScalar(base * (pc.grow + (1 - pc.grow) * e));
    }
  }

  function tick(dt) {
    dt = Math.min(dt, 0.05);
    time += dt;
    mouseS.lerp(mouse, Math.min(1, dt * 3));

    place();
    table.position.set(fit.x, fit.y, 0);
    table.scale.setScalar(fit.s);
    table.rotation.set(F.TILT_X - mouseS.y * F.PARALLAX.rx, F.TURN_Y + mouseS.x * F.PARALLAX.ry, 0);

    boost *= Math.exp(-dt * 1.6);
    spin.rotation.z -= dt * (0.6 + boost);
    // A short flare of light when the record lands
    const land = clamp01((progress - 0.9) / 0.07);
    landed += ((land >= 1 ? 1 : 0) - landed) * Math.min(1, dt * 2);
    torch.intensity = (day ? 9 : 22) + (land > 0 && land < 1 ? 18 * Math.sin(land * Math.PI) : 0);
    torch.position.set(fit.x + mouseS.x * 5, fit.y + mouseS.y * 3, 5);

    const u = dust.material.uniforms;
    u.uTime.value = time;
    u.uTravel.value = progress * 6;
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
    kick() { boost = Math.min(boost + 7, 14); },
    setTheme,
    setTextRight(f) { textRight = f; w = 0; size(); },
    resize() { w = 0; size(); },
  };
}
