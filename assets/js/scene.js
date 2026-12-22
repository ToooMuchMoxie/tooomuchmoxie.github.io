// Tooo Much Moxie: the gold record and the gold dust.
// One fixed WebGL canvas behind the page. If anything here fails, the page
// keeps its photo hero and nothing else changes.
import * as THREE from './three.module.min.js';
import { RoomEnvironment } from './RoomEnvironment.js';

const GOLD = new THREE.Color('#d4a72c');
const WARM = new THREE.Color('#ff9d3c');
const KEY = new THREE.Color(0xffe2a8);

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
      uMouse: { value: new THREE.Vector2() },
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
      uniform float uHeat, uTime;
      varying float vA;
      varying float vSeed;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, d);
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.0 + vSeed * 2.0) + vSeed * 40.0);
        vec3 col = mix(uGold, uWarm, uHeat * vSeed);
        gl_FragColor = vec4(col, glow * glow * vA * twinkle * (0.55 + uHeat * 0.35));
      }`,
  });
  return new THREE.Points(geo, mat);
}

export function start(canvas, opts = {}) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small, alpha: true, powerPreference: 'high-performance' });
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

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  const key = new THREE.DirectionalLight(0xffe2a8, 2.4);
  key.position.set(-4, 5, 6);
  scene.add(key, new THREE.AmbientLight(0x2a2016, 0.6));
  // Follows the pointer, so the gold catches light where you point.
  const torch = new THREE.PointLight(0xffd27a, 26, 14, 1.6);
  torch.position.set(2, 1, 4);
  scene.add(torch);

  const { group: record, spin } = makeRecord();
  scene.add(record);
  const dust = makeDust(small ? 650 : 1700);
  scene.add(dust);

  const hero = document.querySelector('.hero');
  const heat = document.getElementById('messiah');
  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
  let w = 0, h = 0, scrollS = scrollY, travel = 0, heatS = 0, kick = 0;
  // Where the record sits, worked out from what the camera can see.
  const fit = { x: 0, y: 0, s: 1, stacked: false };

  function layout() {
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const halfW = halfH * camera.aspect;
    fit.stacked = camera.aspect < 1.1;
    let r;
    if (fit.stacked) {
      // Phones and tall screens: centered, in the top part of the hero, above the headline.
      r = Math.min(halfW * 0.78, halfH * 0.28);
      fit.x = 0;
      fit.y = halfH * 0.4;
    } else {
      // Wide screens: centered in the right half, with room to spare on every side.
      r = Math.min(halfH * (h < 500 ? 0.62 : 0.72), halfW * 0.4);
      fit.x = halfW * 0.52;
      fit.y = -halfH * 0.06;
    }
    fit.s = r / 2.6;
  }

  let lastW = 0, lastH = 0;
  function size() {
    const nw = innerWidth, nh = innerHeight;
    // Phones resize the window when the address bar slides; ignore small height changes.
    if (nw === lastW && Math.abs(nh - lastH) < 140) return;
    lastW = w = nw; lastH = h = nh;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dust.material.uniforms.uPR.value = renderer.getPixelRatio();
    layout();
  }
  size();
  addEventListener('resize', size);
  addEventListener('orientationchange', () => setTimeout(() => { lastW = 0; size(); }, 200));
  addEventListener('pointermove', (e) => {
    mouse.set((e.clientX / w) * 2 - 1, -((e.clientY / h) * 2 - 1));
  }, { passive: true });
  // A touch or click gives the record a spin.
  addEventListener('pointerdown', (e) => {
    mouse.set((e.clientX / w) * 2 - 1, -((e.clientY / h) * 2 - 1));
    kick = Math.min(kick + 5, 12);
  }, { passive: true });

  const clock = new THREE.Clock();
  let running = true, raf = 0;

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // Inertia: the scene trails the scroll a little, like it has weight.
    const prev = scrollS;
    scrollS += (scrollY - scrollS) * Math.min(1, dt * 4.5);
    const vel = (scrollS - prev) / Math.max(h, 1);
    travel += Math.abs(vel) * 9 + kick * dt * 0.8;
    mouseS.lerp(mouse, Math.min(1, dt * 3));

    const heroH = hero ? hero.offsetHeight : h;
    const hp = Math.min(Math.max(scrollS / heroH, 0), 1.6);

    // Record: whole and in view in the hero, then it rises and falls back into depth.
    record.position.x = fit.x + hp * (fit.stacked ? 0 : 1.2) + mouseS.x * 0.12;
    record.position.y = fit.y + hp * 3.4 + mouseS.y * 0.1;
    record.position.z = -hp * 7;
    record.scale.setScalar(fit.s);
    record.rotation.x = (fit.stacked ? -0.16 : -0.22) + mouseS.y * 0.12 + hp * 0.6;
    record.rotation.y = (fit.stacked ? 0.12 : 0.3) + mouseS.x * 0.18 - hp * 0.4;
    kick *= Math.exp(-dt * 2.2);
    spin.rotation.z -= dt * (0.35 + kick + Math.min(Math.abs(vel) * 120, 6));
    record.visible = hp < 1.55;

    torch.position.set(mouseS.x * 6, mouseS.y * 4, 4.5);

    // Warm the dust while The Black Messiah section is on screen.
    let target = 0;
    if (heat) {
      const r = heat.getBoundingClientRect();
      target = r.top < h * 0.8 && r.bottom > h * 0.2 ? 1 : 0;
    }
    heatS += (target - heatS) * Math.min(1, dt * 1.5);

    const u = dust.material.uniforms;
    u.uTime.value = t;
    u.uTravel.value = travel;
    u.uHeat.value = heatS;
    u.uMouse.value.copy(mouseS);
    key.color.copy(KEY).lerp(WARM, heatS * 0.6);

    // Small camera drift; the camera looks straight ahead so the framing math holds.
    camera.position.x = mouseS.x * 0.15;
    camera.position.y = mouseS.y * 0.1;
    camera.lookAt(camera.position.x, camera.position.y, 0);
    renderer.render(scene, camera);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && running) { cancelAnimationFrame(raf); running = false; }
    else if (!document.hidden && !running) { running = true; clock.getDelta(); frame(); }
  });

  // First frame must succeed before the page switches to the 3D look.
  frame();
  if (shaderFailed) {
    cancelAnimationFrame(raf);
    renderer.dispose();
    throw new Error('shader failed');
  }
  if (opts.onReady) opts.onReady();
  return { renderer };
}
