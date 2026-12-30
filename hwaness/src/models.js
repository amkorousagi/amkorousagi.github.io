// 모형 만들기. 불량은 파란 덩어리, 고쳐지면 자기 색을 찾는다.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const C = { red: 0xe23a24, deep: 0xb92716, paper: 0xf7efe2, plaster: 0xfffaf0, ink: 0x1d1a1a, blue: 0x2450d8, sky: 0x8fb4ff, yellow: 0xffc91f, skin: 0xffc9a0, road: 0xd9cdbb, green: 0x4f9e5b };
const cache = new Map();
export const mat = (color, o = {}) => {
  const k = color + JSON.stringify(o);
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o }));
  return cache.get(k);
};
const geo = new Map(), G = (k, f) => { if (!geo.has(k)) geo.set(k, f()); return geo.get(k); };
export const box = (w, h, d, r = 0.08) => G(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
export const ball = (r) => G(`s${r}`, () => new THREE.SphereGeometry(r, 20, 14));
export const cyl = (a, b, h, n = 20) => G(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
export const cap = (r, l) => G(`p${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 5, 12));
const tor = (r, t, a = Math.PI * 2) => G(`t${r},${t},${a}`, () => new THREE.TorusGeometry(r, t, 8, 24, a));

export function add(parent, g, color, x = 0, y = 0, z = 0, o) {
  const m = new THREE.Mesh(g, typeof color === 'number' ? mat(color, o) : color);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; m.userData.color = typeof color === 'number' ? color : null;
  parent.add(m); return m;
}
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// 파랗게 칠했다가 원래 색으로 돌린다. 눈·입은 그대로 둔다.
export function paintBroken(root, on, flash) {
  root.traverse((m) => {
    if (!m.isMesh || m.userData.color == null || m.userData.keep) return;
    const c = m.userData.color, lum = ((c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
    m.material = flash ? mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.7 }) : on ? mat(lum > 0.72 ? C.sky : lum > 0.35 ? 0x3f6cf0 : C.blue) : mat(c);
  });
}
function face(p, y, z, s = 1) {
  for (const k of [-1, 1]) { const e = add(p, ball(0.075 * s), C.ink, k * 0.17 * s, y, z); e.userData.keep = true; e.castShadow = false; }
}
function person(shirt, pants, hair, s = 1) {
  const g = new THREE.Group(), b = grp(g); b.scale.setScalar(s);
  const legs = [-1, 1].map((k) => { const l = grp(b, k * 0.17, 0.55, 0); add(l, cap(0.14, 0.3), pants, 0, -0.26, 0); add(l, box(0.26, 0.16, 0.4), C.ink, 0, -0.48, 0.06); return l; });
  const torso = grp(b, 0, 0.55, 0); add(torso, cap(0.33, 0.35), shirt, 0, 0.38, 0);
  const arms = [-1, 1].map((k) => { const a = grp(torso, k * 0.4, 0.66, 0); add(a, cap(0.1, 0.26), shirt, 0, -0.18, 0); const f = grp(a, 0, -0.36, 0); add(f, cap(0.09, 0.22), C.skin, 0, -0.16, 0); return { a, f }; });
  const head = grp(torso, 0, 1.12, 0); const skull = add(head, ball(0.4), C.skin);
  add(head, G('hair', () => new THREE.SphereGeometry(0.44, 20, 12, 0, 6.3, 0, 1.5)), hair, 0, 0.05, -0.05).rotation.x = -0.35;
  face(head, 0.02, 0.37);
  return { g, b, legs, arms, torso, head, skull };
}
const SHIRTS = [0xe85d3f, 0xf2b632, 0x3f9d8f, 0xef8fa3, 0x6f5bb5, 0xffffff], HAIR = [0x2b211d, 0x6b3f22, 0x1d1a1a, 0xc98a3a];
const walk = (m, t, k = 1) => { m.legs.forEach((l, i) => (l.rotation.x = Math.sin(t + i * Math.PI) * 0.8 * k)); m.b.position.y = Math.abs(Math.cos(t)) * 0.08 * k; };
const wave = (m, t) => { m.arms.forEach((a, i) => { a.a.rotation.set(0, 0, i ? 2.6 : 0.1); a.f.rotation.set(0, 0, i ? Math.sin(t * 9) * 0.5 : 0); }); };

export function makeFoe(type, seed) {
  const n = Math.floor(seed * 997), shirt = SHIRTS[n % SHIRTS.length], hair = HAIR[n % HAIR.length];
  let m;
  if (type === 'elbow') {
    m = person(shirt, 0x3a4a63, hair, 1.1);
    const w = grp(m.torso, 0, 0.45, 0.72); w.rotation.x = -0.5; add(w, tor(0.3, 0.055), C.ink); add(w, box(0.56, 0.07, 0.06), C.ink);
    m.anim = (t) => { walk(m, t * 8); m.arms.forEach((a, i) => { const k = i ? 1 : -1; a.a.rotation.set(-0.7 + Math.sin(t * 7 + i) * 0.5, 0, k * (1.1 + Math.sin(t * 5) * 0.3)); a.f.rotation.set(2.3 + Math.sin(t * 11 + i * 2) * 0.5, 0, k * 1.5); }); m.head.rotation.z = Math.sin(t * 6) * 0.25; };
  } else if (type === 'roll') {
    m = person(shirt, 0x6b5a48, hair, 1.0);
    add(m.head, tor(0.41, 0.06), 0xffffff, 0, 0.12, 0).rotation.x = 1.45;
    m.anim = (t) => { m.b.position.y = 0.75; m.b.rotation.x = t * 11; m.torso.position.y = -0.35; m.torso.rotation.x = 0.7; m.legs.forEach((l) => { l.position.y = -0.3; l.rotation.x = -2.1; }); m.arms.forEach((a) => a.a.rotation.set(-1.5, 0, 0)); };
    m.reset = () => { m.b.rotation.x = 0; m.torso.position.y = 0.55; m.torso.rotation.x = 0; m.legs.forEach((l) => (l.position.y = 0.55)); };
  } else if (type === 'copy' || type === 'mini') {
    const s = type === 'mini' ? 0.8 : 1.1; m = person(0xf2b632, 0x8a3f2b, 0x2b211d, s);
    const ghosts = type === 'copy' ? [-1, 1].map((k) => { const q = person(0xf2b632, 0x8a3f2b, 0x2b211d, s); q.g.position.set(k * 0.42, 0, -0.25); m.g.add(q.g); return q; }) : [];
    m.anim = (t) => { [m, ...ghosts].forEach((q) => { walk(q, t * 9); q.arms.forEach((a, i) => { a.a.rotation.set(Math.sin(t * 9 + i * Math.PI) * 0.9, 0, 0); a.f.rotation.set(-0.5, 0, 0); }); }); ghosts.forEach((q, i) => { q.g.position.x = (i ? 1 : -1) * (0.45 + Math.sin(t * 13) * 0.12); }); };
    m.reset = () => ghosts.forEach((q) => (q.g.visible = false));
  } else if (type === 'agent') {
    const g = new THREE.Group(), b = grp(g); m = { g, b };
    add(b, box(1.15, 0.85, 0.75, 0.2), 0xf4efe6, 0, 0.95, 0); add(b, box(1.3, 0.95, 0.9, 0.22), 0xf4efe6, 0, 1.95, 0);
    const scr = add(b, box(1.02, 0.66, 0.1, 0.1), C.ink, 0, 1.95, 0.42); scr.userData.keep = true;
    const eyes = [-1, 1].map((k) => { const e = add(b, tor(0.13, 0.045, Math.PI), new THREE.MeshBasicMaterial({ color: C.yellow }), k * 0.25, 1.98, 0.49); return e; });
    add(b, tor(0.12, 0.04, Math.PI), new THREE.MeshBasicMaterial({ color: C.yellow }), 0, 1.84, 0.49).rotation.z = Math.PI;
    add(b, cyl(0.04, 0.04, 0.35), C.ink, 0, 2.55, 0); add(b, ball(0.13), C.red, 0, 2.78, 0);
    const wh = [-1, 1].map((k) => { const w = add(b, cyl(0.32, 0.32, 0.22), C.ink, k * 0.52, 0.34, 0); w.rotation.z = Math.PI / 2; return w; });
    const th = grp(b, 0.75, 1.0, 0.1); add(th, box(0.34, 0.3, 0.3, 0.1), 0xf4efe6); add(th, box(0.13, 0.32, 0.14, 0.06), 0xf4efe6, -0.08, 0.24, 0);
    m.anim = (t) => { b.rotation.z = Math.sin(t * 4) * 0.07; th.position.y = 1.1 + Math.abs(Math.sin(t * 5)) * 0.3; eyes.forEach((e) => (e.scale.y = Math.sin(t * 2.3) > 0.96 ? 0.1 : 1)); wh.forEach((w) => (w.rotation.x = t * 5)); };
  } else if (type === 'car') {
    const g = new THREE.Group(), b = grp(g); m = { g, b }; const paint = SHIRTS[n % 4];
    add(b, box(1.7, 0.6, 3.1, 0.22), paint, 0, 0.68, 0); add(b, box(1.45, 0.6, 1.6, 0.24), 0xfdf6ea, 0, 1.2, -0.15);
    const g1 = add(b, box(1.25, 0.38, 0.08), C.ink, 0, 1.2, 0.66); g1.rotation.x = -0.25;
    for (const k of [-1, 1]) { add(b, box(0.05, 0.36, 1.2), C.ink, k * 0.72, 1.2, -0.15); const l = add(b, ball(0.16), new THREE.MeshBasicMaterial({ color: 0xffe9a0 }), k * 0.55, 0.72, 1.52); l.castShadow = false; }
    const wh = []; for (const x of [-1, 1]) for (const z of [-1, 1]) { const w = add(b, cyl(0.36, 0.36, 0.26), C.ink, x * 0.82, 0.36, z * 0.95); w.rotation.z = Math.PI / 2; wh.push(w); }
    m.anim = (t, f) => { const a = f && f.mode === 'aim'; b.position.x = a ? Math.sin(t * 70) * 0.06 : 0; b.rotation.x = f && f.mode === 'dash' ? -0.09 : a ? 0.06 : 0; wh.forEach((w) => (w.rotation.x = t * 14)); };
  } else { // 설계도 거인
    const g = new THREE.Group(), b = grp(g); m = { g, b }; b.scale.setScalar(1.25);
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#2450d8'; c.fillRect(0, 0, 256, 256); c.strokeStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i <= 256; i += 32) { c.lineWidth = 2; c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 256); c.moveTo(0, i); c.lineTo(256, i); c.stroke(); }
    c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(48, 60, 160, 130); c.beginPath(); c.arc(128, 125, 44, 0, 7); c.moveTo(48, 60); c.lineTo(208, 190); c.stroke();
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const bp = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8 });
    m.bp = bp; add(b, box(2.6, 1.9, 1.5, 0.12), bp, 0, 1.9, 0);
    const head = grp(b, 0, 3.45, 0); add(head, box(1.5, 1.1, 1.2, 0.12), bp); for (const k of [-1, 1]) add(head, box(0.3, 0.16, 0.1), new THREE.MeshBasicMaterial({ color: C.yellow }), k * 0.36, 0.08, 0.6).rotation.z = k * 0.35;
    const mouth = add(head, box(0.8, 0.12, 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 0, -0.3, 0.6);
    const arms = [-1, 1].map((k) => { const a = grp(b, k * 1.6, 2.6, 0); add(a, box(0.6, 1.3, 0.6, 0.1), bp, 0, -0.5, 0); const r = add(a, cyl(0.42, 0.42, 1.3), 0xffffff, 0, -1.3, 0.2); r.rotation.z = Math.PI / 2; return a; });
    const legs = [-1, 1].map((k) => { const l = grp(b, k * 0.65, 1.0, 0); add(l, box(0.75, 1.0, 0.85, 0.1), bp, 0, -0.45, 0); return l; });
    m.anim = (t, f) => { const ch = f && f.mode === 'change', aim = f && f.mode === 'aim'; legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 5 + i * Math.PI) * 0.45)); arms.forEach((a, i) => { a.rotation.x = aim ? -2.4 : Math.sin(t * 5 + i * Math.PI) * 0.5; a.rotation.z = ch ? (i ? 1 : -1) * 1.4 : (i ? 1 : -1) * 0.15; }); head.rotation.y = ch ? t * 14 : Math.sin(t * 2) * 0.3; mouth.scale.y = 1 + Math.abs(Math.sin(t * 9)) * 1.6; b.position.y = Math.abs(Math.sin(t * 5)) * 0.1; };
  }
  m.type = type;
  m.happy = (t) => {
    if (m.arms && m.legs) { walk(m, t * 9, 0.4); wave(m, t); if (m.head) m.head.rotation.z = Math.sin(t * 4) * 0.1; m.b.position.y = Math.abs(Math.sin(t * 5)) * 0.25; }
    else { m.b.position.x = 0; m.b.rotation.set(0, 0, Math.sin(t * 6) * 0.05); m.b.position.y = Math.abs(Math.sin(t * 5)) * 0.15; }
  };
  if (type !== 'boss') paintBroken(m.g, true);
  return m;
}

export function makePlayer() {
  const m = person(C.ink, 0x4a4f5c, 0x2b211d, 1.15);
  add(m.torso, box(0.42, 0.1, 0.06), C.yellow, 0, 0.5, 0.31);
  add(m.head, tor(0.45, 0.05, Math.PI), C.yellow, 0, 0.02, 0); for (const k of [-1, 1]) add(m.head, cyl(0.17, 0.17, 0.16), C.yellow, k * 0.44, -0.02, 0).rotation.z = Math.PI / 2;
  const mic = add(m.head, cyl(0.025, 0.025, 0.42), C.ink, 0.32, -0.2, 0.26); mic.rotation.set(1.2, 0, 0.6); add(m.head, ball(0.08), C.yellow, 0.16, -0.24, 0.46);
  const mouth = add(m.head, ball(0.15), 0x7a1712, 0, -0.17, 0.34); mouth.scale.z = 0.4; mouth.castShadow = false;
  m.skull.material = new THREE.MeshStandardMaterial({ color: C.skin, roughness: 0.7 });
  m.brows = [-1, 1].map((k) => { const b = add(m.head, box(0.17, 0.05, 0.05), C.ink, k * 0.17, 0.15, 0.37); b.rotation.z = k * 0.4; return b; });
  m.mouth = mouth; m.walk = walk;
  return m;
}

const sign = (text, bg, fg) => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const c = cv.getContext('2d');
  c.fillStyle = bg; c.fillRect(0, 0, 512, 112); c.fillStyle = fg; c.font = '72px "Black Han Sans", "Apple SD Gothic Neo", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 62, 480);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
};
// 아직 안 지은 자리: 바닥에 파란 선으로 그린 계획
const planMat = (name, w, d) => {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round((512 * d) / w); const c = cv.getContext('2d'), H = cv.height;
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 512, H); c.strokeStyle = '#2450d8'; c.lineWidth = 7; c.setLineDash([26, 16]); c.strokeRect(14, 14, 484, H - 28);
  c.fillStyle = '#2450d8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '66px "Black Han Sans", "Apple SD Gothic Neo", sans-serif'; c.fillText(name || '빈 자리', 256, H / 2 - 16, 440);
  c.font = '34px "Black Han Sans", "Apple SD Gothic Neo", sans-serif'; c.fillText('아직 안 지어짐', 256, H / 2 + 44);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 });
};
// [구역, x, z, 폭, 높이, 깊이, 색, 간판]
const LOTS = [
  [0, -18, -17.5, 7, 6, 5, 0xf2b632, '팔꿈치 정형외과', '#ffffff', '#c22a16'], [0, -10.4, -17.5, 6, 4.2, 5, 0xef8fa3, '숨고르기 카페', '#4b2a20', '#ffe9c4'], [0, -21, -24, 7, 10, 5, 0x3f9d8f],
  [1, 10.4, -17.5, 6, 4.6, 5, 0x3f9d8f, '구르기 태권도', '#ffffff', '#1d1a1a'], [1, 18, -17.5, 7, 6.6, 5, 0xf7e3bd, '복붙 인쇄소', '#1d1a1a', '#ffc91f'], [1, 21, -24, 7, 11, 5, 0x6f5bb5],
  [2, -25, -8, 5, 5, 7, 0xe88b52], [2, -25, 1, 5, 7, 6, 0xf7e3bd], [2, -25, 9.5, 5, 3.6, 7, 0x3f9d8f], [2, 25, -8, 5, 7, 7, 0xef8fa3], [2, 25, 1, 5, 4.4, 6, 0xf2b632], [2, 25, 9.5, 5, 3.4, 7, 0x6f5bb5],
  [3, 0, -19, 13, 7.5, 6, 0xfff6e6, '설계도 역', '#2450d8', '#ffffff'], [3, -11, -25, 7, 13, 5, 0xe88b52], [3, 11, -25, 7, 12, 5, 0xef8fa3],
];
export function makeCity(scene) {
  const lots = LOTS.map(([zone, x, z, w, h, d, color, name, bg, fg], i) => {
    const pad = add(scene, box(w, 0.16, d, 0.06), C.plaster, x, 0.08, z);
    const plan = add(pad, new THREE.PlaneGeometry(w - 0.5, d - 0.5), planMat(name, w, d), 0, 0.09, 0); plan.rotation.x = -Math.PI / 2; plan.castShadow = false;
    const g = grp(scene, x, 0, z); g.visible = false;
    add(g, box(w, h, d, 0.15), color, 0, h / 2, 0); add(g, box(w + 0.35, 0.35, d + 0.35, 0.1), C.plaster, 0, h, 0);
    const front = Math.abs(x) > 23 ? 'x' : 'z', s = x > 0 ? -1 : 1, len = front === 'x' ? d : w, cols = Math.max(2, Math.round(len / 1.7));
    const put = (u, y, a, b, c, off = 0) => front === 'x' ? add(g, box(0.12, b, a, 0.03), c, s * (w / 2 + 0.03 + off), y, u) : add(g, box(a, b, 0.12, 0.03), c, u, y, d / 2 + 0.03 + off);
    for (let r = 0; r * 1.8 + 3.6 < h; r++) for (let k = 0; k < cols; k++) put((k - (cols - 1) / 2) * (len / cols), r * 1.8 + 3.3, (len / cols) * 0.58, 1, (i + r * 3 + k * 7) % 4 ? 0x4d6b87 : 0xffe08a);
    put(0, 0.95, len * 0.8, 1.5, 0x4a3a35);
    for (let k = 0; k < 5; k++) { const a = put((k - 2) * len * 0.17, 1.98, len * 0.17, 0.12, k % 2 ? 0xffffff : C.red, 0.35); a.scale[front === 'x' ? 'x' : 'z'] = 7; a.rotation[front === 'x' ? 'z' : 'x'] = front === 'x' ? -s * 0.3 : 0.3; }
    if (name) { const b = add(g, new THREE.BoxGeometry(Math.min(w * 0.94, 6.4), 1.4, 0.25), C.ink, 0, h + 0.95, d / 2 - 0.1); const side = b.material; b.material = [side, side, side, side, sign(name, bg, fg), side]; }
    else { add(g, cyl(0.6, 0.6, 1), 0x8a5a3c, w * 0.2, h + 0.7, 0); add(g, cyl(0.05, 0.75, 0.5), C.red, w * 0.2, h + 1.4, 0); }
    return { zone, g, pad, t: -1, delay: (i % 3) * 0.35 };
  });
  const props = [];
  const prop = (zone, x, z, build) => { const g = grp(scene, x, 0, z); g.visible = false; build(g); props.push({ zone, g, t: -1, delay: 0.5 + props.length % 5 * 0.12 }); };
  const tree = (g) => { add(g, cyl(0.14, 0.2, 1.3), 0x7a5236, 0, 0.65, 0); add(g, ball(0.95), C.green, 0, 1.9, 0); add(g, ball(0.65), 0x66b36f, 0.45, 2.5, 0.1); };
  const lamp = (g) => { add(g, cyl(0.07, 0.1, 3.2), C.ink, 0, 1.6, 0); add(g, ball(0.28), 0xfff0b8, 0, 3.3, 0, { emissive: 0xffe08a, emissiveIntensity: 0.8 }); };
  const bench = (g) => { add(g, box(1.8, 0.14, 0.6), 0xb5713f, 0, 0.55, 0); add(g, box(1.8, 0.5, 0.12), 0xb5713f, 0, 0.95, -0.25); for (const k of [-1, 1]) add(g, box(0.12, 0.5, 0.5), C.ink, k * 0.7, 0.25, 0); };
  [[-14.5, -14], [-7, -14]].forEach(([x, z]) => prop(0, x, z, tree)); prop(0, -11, -13.9, bench);
  [[14.5, -14], [7, -14]].forEach(([x, z]) => prop(1, x, z, tree)); prop(1, 11, -13.9, bench);
  for (const s of [-1, 1]) { prop(2, s * 20.4, -9, lamp); prop(2, s * 20.4, 0, tree); prop(2, s * 20.4, 9, lamp); prop(-1, s * 14, 15, bench); prop(-1, s * 3.6, -14, lamp); prop(-1, s * 20.4, 13.5, tree); }
  return [...lots, ...props];
}
