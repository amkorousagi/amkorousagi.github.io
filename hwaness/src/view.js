// 게임 상태를 읽어 3D로 그린다. 규칙은 바꾸지 않는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ARENA, FOES, PLAYER } from './data.js';
import { aimedFoe } from './sim.js';
import { glyphs, GRID } from './glyphs.js';
import { C, add, box, ball, cyl, mat, makeFoe, makePlayer, makeCity, paintBroken } from './models.js';

const MAX = 320, LITTER = 170, tmp = new THREE.Object3D(), col = new THREE.Color(), V = new THREE.Vector3();
const COL = { exact: new THREE.Color(C.yellow), off: new THREE.Color(0xfff1c2), old: new THREE.Color(0xe9dcc6) };
const out = (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2; // 살짝 튀어나왔다 돌아오는 곡선

function glyphBlocks() {
  const cell = 128, cv = document.createElement('canvas'); cv.width = cv.height = GRID * cell;
  const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#1d1a1a'; c.font = '104px "Black Han Sans", "Apple SD Gothic Neo", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  glyphs.forEach((ch, i) => c.fillText(ch, (i % GRID + 0.5) * cell, (Math.floor(i / GRID) + 0.54) * cell));
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.55 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + cell) / ${GRID}.0;`);
  };
  const g = new RoundedBoxGeometry(1, 1, 1, 1, 0.1); g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2));
  const im = new THREE.InstancedMesh(g, m, MAX); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  return im;
}
const cellOf = new Map(glyphs.map((ch, i) => [ch, [i % GRID, GRID - 1 - Math.floor(i / GRID)]]));

export function createView(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(C.red); scene.fog = new THREE.Fog(C.red, 62, 100);
  const cam = new THREE.PerspectiveCamera(30, 1, 1, 160);
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0xe8a48c, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.3); sun.position.set(-16, 30, 14); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -26, near: 1, far: 80 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; scene.add(sun);

  // 빨간 바탕 위에 뜬 거리 한 판
  add(scene, box(62, 2.4, 50, 1.1), C.paper, 0, -1.2, -5); add(scene, box(62.6, 1.4, 50.6, 0.7), C.deep, 0, -2.6, -5);
  const flat = (w, d, color, x, z, y = 0.02) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color)); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };
  flat(38, 25.5, C.road, 0, 0); flat(7, 47, C.road, 0, -4.5, 0.015); flat(60, 7, C.road, 0, 1, 0.016);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { flat(0.75, 3, C.plaster, -2.8 + i * 1.12, s * 8.6, 0.03); flat(3, 0.75, C.plaster, s * 12.4, -1.8 + i * 1.12, 0.03); }
  for (let i = -2; i <= 2; i++) { flat(1.5, 0.2, C.plaster, i * 3.4, 1, 0.03); }
  const city = makeCity(scene);

  const blocks = glyphBlocks(); scene.add(blocks);
  const player = makePlayer(); scene.add(player.g);
  const aim = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 3), new THREE.MeshBasicMaterial({ color: C.ink })); aim.rotation.x = Math.PI / 2; const aimG = new THREE.Group(); aimG.add(aim); aim.position.set(0, 0.1, 1.7); scene.add(aimG);
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.02, 40), new THREE.MeshBasicMaterial({ color: C.yellow, depthTest: false, transparent: true, opacity: 0.9 })); spot.rotation.x = -Math.PI / 2; scene.add(spot);
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 6), new THREE.MeshBasicMaterial({ color: C.red, transparent: true })); mark.rotation.x = -Math.PI / 2; mark.visible = false; scene.add(mark);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ color: C.red, transparent: true, side: 2, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  const pool = (n, geo, color, o) => { const m = new THREE.InstancedMesh(geo, o ? new THREE.MeshBasicMaterial({ color, ...o }) : mat(color), n); m.count = 0; m.frustumCulled = false; m.castShadow = !o; scene.add(m); return m; };
  const drops = pool(120, new THREE.OctahedronGeometry(0.3), C.ink), dropsIn = pool(120, new THREE.TorusGeometry(0.42, 0.06, 6, 18), C.yellow);
  const bubs = pool(140, box(1.05, 0.62, 0.28, 0.14), 0xffffff), bubMark = pool(140, box(0.6, 0.14, 0.32, 0.05), C.blue);
  const paint = pool(200, new THREE.CircleGeometry(1, 20), C.yellow, { transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const bits = pool(300, box(0.2, 0.2, 0.2, 0.03), 0xffffff); bits.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(900), 3);
  const lanes = pool(12, new THREE.PlaneGeometry(1, 1), C.red, { transparent: true, opacity: 0.35, depthWrite: false });

  let shiftX = 0, shiftZ = 0, foes = new Map(), crowd = [], litter = [], particles = [], helpers = [], shake = 0, T = 0, talkOpen = 0, ringT = 9, zoom = 1, aspect = 1, ended = 0, ratio = Math.min(self.devicePixelRatio || 1, 2), slow = 0;
  const focus = new THREE.Vector3(0, 0, 0);
  const burst = (x, y, z, n, color, sp = 6) => { for (let i = 0; i < n && particles.length < 300; i++) { const a = Math.random() * 6.28, s = sp * (0.4 + Math.random()); particles.push({ x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 3 + Math.random() * 6, l: 0.5 + Math.random() * 0.4, c: color }); } };
  const dropLitter = (ch, x, y, z, vx, vy, vz, size) => { if (litter.length >= LITTER) litter.shift(); litter.push({ ch, x, y, z, vx, vy, vz, size, rx: 0, ry: Math.random() * 6, rz: 0, wx: (Math.random() - 0.5) * 16, wz: (Math.random() - 0.5) * 16, t: 0 }); };

  function reset() {
    foes.forEach((f) => scene.remove(f.m.g)); crowd.forEach((c) => scene.remove(c.m.g)); helpers.forEach((h) => scene.remove(h.g));
    foes = new Map(); crowd = []; litter = []; particles = []; helpers = []; ended = 0;
    city.forEach((b) => { b.t = b.zone < 0 ? 0 : -1; b.g.visible = false; if (b.pad) b.pad.visible = true; });
  }

  function onEvent(e, g) {
    if (e.type === 'fire') { if (e.from === 'player') talkOpen = 1; }
    else if (e.type === 'hit') { const f = foes.get(e.id); if (f) { f.flash = 0.06; f.squash = 0.12; } burst(e.x, 1.2, e.z, e.exact ? 3 : 1, e.exact ? C.yellow : 0xffffff, 4); }
    else if (e.type === 'fixed') {
      const f = foes.get(e.id); if (!f) return;
      foes.delete(e.id); if (f.m.reset) f.m.reset(); if (e.foe !== 'boss') paintBroken(f.m.g, false);
      burst(e.x, 1.2, e.z, e.foe === 'boss' ? 90 : 12, C.yellow, e.foe === 'boss' ? 13 : 6);
      const s = f.m.g.position, top = Math.random() < 0.65, k = Math.random() * 2 - 1;
      crowd.push({ m: f.m, t: 0, x: s.x, z: s.z, tx: top ? k * 18 : (k < 0 ? -1 : 1) * 19.6, tz: top ? -13.2 - Math.random() * 0.6 : (Math.random() * 2 - 1) * 11, seed: Math.random() * 9, boss: e.foe === 'boss' });
      if (crowd.length > 26) crowd.find((c) => !c.leave).leave = 0.01;
    }
    else if (e.type === 'litter') dropLitter(e.ch, e.x, 1.2, e.z, e.vx, 2 + Math.random() * 4, e.vz, e.size);
    else if (e.type === 'hurt') { shake = 0.5; burst(g.p.x, 1.4, g.p.z, 12, C.red, 7); }
    else if (e.type === 'yell') { shake = 0.9; ringT = 0; ring.position.set(e.x, 0.15, e.z); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28; dropLitter('야!'[i % 2], e.x + Math.cos(a), 1.5, e.z + Math.sin(a), Math.cos(a) * 15, 5, Math.sin(a) * 15, 0.95); } litter.forEach((l) => { const dx = l.x - e.x, dz = l.z - e.z, d = Math.hypot(dx, dz) || 1; if (d < 12 && l.t > 0.1) { l.vx += (dx / d) * 12; l.vz += (dz / d) * 12; l.vy = 5 + Math.random() * 4; l.t = 0.3; } }); }
    else if (e.type === 'build') { city.forEach((b) => { if (b.zone === e.stage) b.t = 0; }); shake = 0.35; }
    else if (e.type === 'change') { shake = 0.7; burst(e.x, 4, e.z, 50, C.sky, 12); }
    else if (e.type === 'info') burst(e.x, 1, e.z, 3, C.yellow, 3);
    else if (e.type === 'dash') shake = Math.max(shake, 0.2);
    else if (e.type === 'win') { city.forEach((b) => { if (b.t < 0) b.t = 0; }); shake = 1; }
  }

  function put(im, i, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) { tmp.position.set(x, y, z); tmp.rotation.set(rx, ry, rz); tmp.scale.set(sx, sy, sz); tmp.updateMatrix(); im.setMatrixAt(i, tmp.matrix); }
  const done = (im, n) => { im.count = Math.min(n, im.instanceMatrix.count); im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; };

  // 느린 기기에서는 해상도부터, 그래도 느리면 그림자를 줄인다
  function adapt(dt) {
    slow = dt > 0.024 ? slow + 1 : Math.max(0, slow - 2); if (slow < 50) return; slow = 0;
    if (ratio > 1) { ratio = Math.max(1, ratio - 0.5); R.setPixelRatio(ratio); } else if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  }
  function sync(g, dt) {
    adapt(dt);
    T += dt; const p = g.p, frozen = g.phase === 'choose', adt = frozen ? 0 : dt;
    // 주인공
    const P = player, sp = Math.hypot(p.mx, p.mz), gt = g.t;
    P.g.position.set(p.x, 0, p.z); const look = p.roll > 0 ? Math.atan2(p.rx, p.rz) : Math.atan2(p.ax, p.az);
    let d = look - P.g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); P.g.rotation.y += d * Math.min(1, dt * 18);
    P.walk(P, gt * 11, p.roll > 0 ? 0 : Math.min(1, sp));
    if (p.roll > 0) { P.b.rotation.x = (1 - p.roll / PLAYER.rollTime) * Math.PI * 2; P.b.position.y = 0.55; } else P.b.rotation.x = 0;
    P.b.scale.setScalar(p.roll > 0 ? 0.9 : 1.15);
    talkOpen = Math.max(0, talkOpen - dt * 9); const rage = p.rage / PLAYER.rage;
    P.mouth.scale.set(0.7 + talkOpen * 0.7, 0.25 + talkOpen * 1.3, 0.4); P.head.rotation.x = p.gasp ? 0.35 + Math.sin(T * 9) * 0.12 : -talkOpen * 0.22; P.torso.rotation.x = p.gasp ? 0.4 : 0;
    P.skull.material.color.setHex(C.skin).lerp(col.setHex(0xe02812), rage * 0.85); P.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * (0.05 + rage * 0.5 + talkOpen * 0.2); });
    P.arms.forEach((a, i) => { if (p.gasp) { a.a.rotation.set(-0.7, 0, 0); a.f.rotation.set(-0.4, 0, 0); } else if (p.talking) { a.a.rotation.set(-1.3 + Math.sin(gt * 13 + i * 2) * 0.45, 0, (i ? 1 : -1) * 0.4); a.f.rotation.set(-0.7, 0, 0); } else { a.a.rotation.set(Math.sin(gt * 11 + i * 3.14) * 0.7 * sp, 0, (i ? 1 : -1) * 0.12); a.f.rotation.set(-0.3, 0, 0); } });
    const hit = p.inv > 0 && p.roll <= 0 && g.phase === 'play' && Math.floor(T * 9) % 2 === 0; // 숨기지 않고 바닥 원과 크기로만 알린다
    P.g.scale.setScalar(hit ? 1.12 : 1); spot.material.color.setHex(hit ? C.red : C.yellow);
    if (g.phase === 'lost') { ended += dt; P.b.rotation.x = -Math.min(1.5, ended * 4); P.b.position.y = 0.25; }
    if (rage >= 1 && !frozen && particles.length < 300 && Math.random() < 0.3) particles.push({ x: p.x + (Math.random() - 0.5) * 0.5, y: 2.5, z: p.z, vx: 0, vz: 0, vy: 7, l: 0.4, c: 0xffffff });
    spot.position.set(p.x, 0.05, p.z); aimG.position.set(p.x, 0.05, p.z); aimG.rotation.y = Math.atan2(p.ax, p.az); aimG.visible = g.phase === 'play';

    // 지금 겨눈 불량
    const tg = g.phase === 'play' ? aimedFoe(g, p.ax, p.az) : null; mark.visible = !!tg; if (tg) { mark.position.set(tg.x, 0.07, tg.z); mark.scale.setScalar(tg.r * 1.6 + Math.sin(T * 9) * 0.06); mark.rotation.z = T * 2; }

    // 불량
    for (const f of g.foes) {
      let q = foes.get(f.id); if (!q) { q = { m: makeFoe(f.type, f.seed), born: 0, flash: 0, squash: 0, on: false }; foes.set(f.id, q); scene.add(q.m.g); }
      q.born += dt; q.flash -= dt; q.squash = Math.max(0, q.squash - dt); const m = q.m, s = Math.min(1, q.born * 3.5);
      m.g.position.set(f.x, 0, f.z); let a = f.ang - m.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); m.g.rotation.y += a * Math.min(1, dt * 12);
      m.g.scale.set(s * (1 + q.squash), s * (1 - q.squash * 1.2), s * (1 + q.squash));
      m.anim(f.stun > 0 ? f.seed * 9 : gt + f.seed * 9, f);
      if (f.stun > 0) m.g.rotation.y += Math.sin(T * 40) * 0.06;
      const on = q.flash > 0; if (on !== q.on) { q.on = on; if (f.type === 'boss') { m.bp.emissive.setHex(on ? 0xffffff : 0); m.bp.emissiveIntensity = 0.45; } else paintBroken(m.g, true, on); }
    }
    foes.forEach((q, id) => { if (!g.foes.some((f) => f.id === id)) { scene.remove(q.m.g); foes.delete(id); } });
    // 고쳐진 시민은 손을 흔들고 길가로 간다
    crowd = crowd.filter((c) => {
      c.t += adt; const go = c.t > 0.9 && !c.boss, dx = c.tx - c.x, dz = c.tz - c.z, l = Math.hypot(dx, dz);
      if (go && l > 0.3) { const v = Math.min(l, 6.5 * adt); c.x += (dx / l) * v; c.z += (dz / l) * v; c.m.g.rotation.y = Math.atan2(dx, dz); } else c.m.g.rotation.y = Math.atan2(p.x - c.x, p.z - c.z);
      c.m.happy(T + c.seed); if (c.leave) c.leave += adt; const s = c.leave ? Math.max(0, 1 - c.leave * 2) : c.t < 0.35 ? 1 + Math.sin((c.t / 0.35) * Math.PI) * 0.35 : 1;
      c.m.g.position.set(c.x, 0, c.z); c.m.g.scale.setScalar(s * (c.m.type === 'car' && c.t > 1 ? 0.85 : 1)); if (s <= 0) { scene.remove(c.m.g); return false; } return true;
    });

    // 글자 블록: 날아가는 말 + 바닥에 쌓인 말
    let n = 0; const cells = blocks.geometry.attributes.cell;
    const block = (ch, x, y, z, s, rx, ry, rz, c) => { if (n >= MAX) return; put(blocks, n, x, y, z, s, s, s, rx, ry, rz); const k = cellOf.get(ch) || [0, 0]; cells.setXY(n, k[0], k[1]); blocks.instanceColor.setXYZ(n, c.r, c.g, c.b); n++; };
    for (const w of g.words) block(w.ch, w.x, 1.25 + Math.sin(w.life * 9) * 0.12, w.z, w.size * 1.45, -0.75, Math.sin(w.id * 2.1) * 0.25, Math.sin(w.id) * 0.2, w.type ? COL.exact : COL.off);
    litter = litter.filter((l) => {
      l.t += adt; const h = l.size * 0.6;
      if (l.y > h || Math.abs(l.vy) > 0.1 || Math.hypot(l.vx, l.vz) > 0.05) {
        l.vy -= 26 * adt; l.x += l.vx * adt; l.y += l.vy * adt; l.z += l.vz * adt; l.rx += l.wx * adt; l.rz += l.wz * adt;
        if (l.y < h) { l.y = h; l.vy = l.vy < -2 ? -l.vy * 0.42 : 0; l.vx *= 0.66; l.vz *= 0.66; l.wx *= 0.5; l.wz *= 0.5; if (!l.vy) { l.rx = Math.round(l.rx / 1.5708) * 1.5708; l.rz = Math.round(l.rz / 1.5708) * 1.5708; l.wx = l.wz = 0; if (Math.hypot(l.vx, l.vz) < 0.4) l.vx = l.vz = 0; } }
      } else if (Math.hypot(l.x - p.x, l.z - p.z) < 0.75) { l.vx = (l.x - p.x) * 6; l.vz = (l.z - p.z) * 6; l.vy = 2.5; l.wx = 4; }
      const life = 7, s = l.t > life ? 1 - (l.t - life) * 2 : 1; if (s <= 0) return false;
      col.copy(COL.exact).lerp(COL.old, Math.min(1, l.t * 1.2)); block(l.ch, l.x, l.y, l.z, l.size * (1.2 - Math.min(0.35, l.t * 0.3)) * s, l.rx, l.ry, l.rz, col); return true;
    });
    cells.needsUpdate = true; done(blocks, n);

    g.drops.forEach((q, i) => { const y = 0.75 + Math.sin(T * 5 + q.id) * 0.15; put(drops, i, q.x, y + 0.25, q.z, 1.45, 1.8, 1.45, 0, T * 3, 0); put(dropsIn, i, q.x, y + 0.25, q.z, 1.5, 1.5, 1.5, 1.2, 0, T * 2); }); done(drops, Math.min(120, g.drops.length)); done(dropsIn, Math.min(120, g.drops.length));
    g.bubbles.slice(0, 140).forEach((b, i) => { const w = Math.sin(T * 12 + b.id) * 0.15; put(bubs, i, b.x, 1.1, b.z, 1, 1, 1, -0.7, 0, w); put(bubMark, i, b.x, 1.1, b.z, 1, 1, 1, -0.7, 0, w); }); done(bubs, Math.min(140, g.bubbles.length)); done(bubMark, bubs.count);
    g.paint.slice(-200).forEach((q, i) => put(paint, i, q.x, 0.04 + (i % 20) * 0.001, q.z, q.r * Math.min(1, q.life * 2), q.r * Math.min(1, q.life * 2), 1, -Math.PI / 2)); done(paint, Math.min(200, g.paint.length));
    let ln = 0; for (const f of g.foes) if (f.mode === 'aim' && ln < 12) { const L = 14, a = Math.atan2(f.dx, f.dz); tmp.position.set(f.x + (f.dx * L) / 2, 0.06, f.z + (f.dz * L) / 2); tmp.rotation.set(-Math.PI / 2, 0, a, 'XYZ'); tmp.scale.set(f.r * 2, L, 1); tmp.updateMatrix(); lanes.setMatrixAt(ln++, tmp.matrix); } done(lanes, ln);
    particles = particles.filter((q) => { q.l -= dt; q.vy -= 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; return q.l > 0 && q.y > 0; });
    particles.forEach((q, i) => { put(bits, i, q.x, q.y, q.z, Math.min(1, q.l * 3), undefined, undefined, q.l * 9, q.l * 7, 0); col.setHex(q.c); bits.instanceColor.setXYZ(i, col.r, col.g, col.b); }); done(bits, particles.length);

    g.helpers.forEach((h, i) => { if (!helpers[i]) { const m = makeFoe('agent', 0.1); paintBroken(m.g, false); m.g.scale.setScalar(0.5); scene.add(m.g); helpers[i] = m; } const m = helpers[i]; m.g.position.set(h.x, 0.5 + Math.sin(T * 4 + i) * 0.15, h.z); m.g.rotation.y = Math.atan2(p.ax, p.az); m.anim(T); });
    for (const b of city) if (b.t >= 0 && b.t < 3) { b.t += dt; const k = Math.min(1, Math.max(0, (b.t - b.delay) / 0.75)); b.g.visible = k > 0; if (b.pad) b.pad.visible = k <= 0; const y = k <= 0 ? 0.001 : out(k); b.g.scale.set(0.8 + 0.2 * k, y, 0.8 + 0.2 * k); }
    ringT += dt; ring.visible = ringT < 0.55; if (ring.visible) { ring.scale.setScalar(1 + ringT * 25); ring.material.opacity = 1 - ringT / 0.55; }

    // 카메라
    shake = Math.max(0, shake - dt * 1.9);
    focus.lerp(V.set(p.x * (aspect < 1 ? 0.96 : 0.55) + shiftX, 0, p.z * (aspect < 1 ? 0.7 : 0.5) - 1.2 + shiftZ), Math.min(1, dt * (aspect < 1 ? 7 : 4)));
    const far = (aspect < 1 ? 1.28 : aspect < 1.4 ? 1.08 : 0.95) * zoom, sh = shake * shake * 1.1;
    cam.position.set(focus.x + (Math.random() - 0.5) * sh, 26 * far + (Math.random() - 0.5) * sh, focus.z + 31 * far); cam.lookAt(focus.x, 0, focus.z - 1.5);
    R.render(scene, cam);
  }
  return {
    sync, onEvent, reset, renderer: R,
    // 첫 화면에서 제목이 가리지 않는 쪽으로 거리를 민다
    shift(on) { shiftX = on && aspect >= 1 ? -8 : 0; shiftZ = on && aspect < 1 ? 7 : 0; zoom = on ? 1.12 : 1; if (on) focus.set(shiftX, 0, shiftZ); },
    buildAll() { city.forEach((b) => { b.t = 0; }); },
    resize(w, h) { aspect = w / h; R.setPixelRatio(ratio); R.setSize(w, h, false); cam.aspect = aspect; cam.updateProjectionMatrix(); },
    // 화면 좌표(-1~1)를 바닥 위치로
    ground(nx, ny) { const o = cam.position.clone(), d = V.set(nx, ny, 0.5).unproject(cam).sub(o).normalize().clone(), t = (1 - o.y) / d.y; return { x: o.x + d.x * t, z: o.z + d.z * t }; },
    screen(x, y, z) { const v = V.set(x, y, z).project(cam); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }; },
  };
}
