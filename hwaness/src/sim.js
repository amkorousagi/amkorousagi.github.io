// 순수 게임 로직. 같은 시드 + 같은 입력 = 같은 결과.
import { ARENA, PLAYER, VOICE, AUTO, FOES, IDLE_SAYS, STAGES, UPGRADES, xpFor } from './data.js';

export const DT = 1 / 60;

export function createGame(seed = 1) {
  return {
    seed: seed >>> 0, t: 0, nextId: 1, phase: 'play', stage: 0, fixedInStage: 0, spawned: 0, spawnT: 1.2, rest: 0,
    p: { x: 0, z: 2, hp: PLAYER.hp, maxHp: PLAYER.hp, breath: PLAYER.breath, rage: 0, roll: 0, rollCd: 0, rx: 0, rz: 1,
      inv: 0, ax: 0, az: -1, mx: 0, mz: 0, talking: false, gasp: false, paintT: 0, target: null },
    foes: [], words: [], bubbles: [], drops: [], paint: [], helpers: [],
    up: Object.fromEntries(Object.keys(UPGRADES).map((k) => [k, 0])),
    xp: 0, lvl: 0, choices: null, say: { text: '', i: 0, type: null, wait: 0 }, lastSay: '',
    stats: { syll: 0, hits: 0, exact: 0, fixed: 0, hurt: 0, yell: 0, said: [] },
    events: [],
  };
}

function rnd(g) { // mulberry32
  g.seed = (g.seed + 0x6d2b79f5) >>> 0;
  let a = g.seed;
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}
const pick = (g, a) => a[Math.floor(rnd(g) * a.length)];
const emit = (g, type, d = {}) => g.events.push({ type, ...d });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const topicOf = (type) => (type && FOES[type].like) || type;

export function spawn(g, type, x, z) {
  if (x === undefined) {
    const side = Math.floor(rnd(g) * 4), u = rnd(g) * 2 - 1;
    x = side < 2 ? u * ARENA.w : (side === 2 ? -1 : 1) * (ARENA.w + 2);
    z = side < 2 ? (side ? 1 : -1) * (ARENA.h + 2) : u * ARENA.h;
  }
  const d = FOES[type], hp = d.hp * (type === 'boss' ? 1 : STAGES[g.stage].tough || 1);
  const f = { id: g.nextId++, type, x, z, hp, maxHp: hp, r: d.r, kx: 0, kz: 0, ang: 0, stun: 0,
    mode: 'walk', mt: 1 + rnd(g) * 1.5, dx: 0, dz: 0, seed: rnd(g), phase: 0, ghost: 0.35 };
  g.foes.push(f);
  emit(g, 'spawn', { id: f.id, foe: type, x, z });
  return f;
}

function mixPick(g, mix) {
  let r = rnd(g) * Object.values(mix).reduce((a, b) => a + b, 0);
  for (const k in mix) if ((r -= mix[k]) <= 0) return k;
  return Object.keys(mix)[0];
}

export function nearest(list, x, z, max = 1e9, skip) {
  let best = null, bd = max;
  for (const f of list) {
    if (skip && skip.includes(f.id)) continue;
    const d = Math.hypot(f.x - x, f.z - z) - f.r;
    if (d < bd) { bd = d; best = f; }
  }
  return best;
}

// 겨눈 방향에 가장 가까운 불량. 말할 주제를 정한다.
export function aimedFoe(g, ax, az) {
  let best = null, bs = 1e9;
  for (const f of g.foes) {
    const dx = f.x - g.p.x, dz = f.z - g.p.z, d = Math.hypot(dx, dz) || 1;
    const off = Math.acos(clamp((dx * ax + dz * az) / d, -1, 1)) - Math.atan2(f.r, d);
    if (off > 0.6 || d > 18) continue;
    const s = Math.max(0, off) * 14 + d * 0.5;
    if (s < bs) { bs = s; best = f; }
  }
  return best;
}

// 누르지 않아도 가까운 불량에게 말한다. 상대가 바뀌어 딴 얘기가 되면 한 번 끊고, 헐떡이기 전에 쉰다.
function autoTalk(g, input) {
  const p = g.p, gap = (f) => Math.hypot(f.x - p.x, f.z - p.z) - f.r;
  const near = nearest(g.foes, p.x, p.z, AUTO.range), old = g.foes.find((f) => f.id === p.target);
  const f = near && old && gap(old) < Math.min(AUTO.range, gap(near) + AUTO.swap) ? old : near;
  const changed = f && f.id !== p.target;
  p.target = f ? f.id : null;
  if (!f) return { ...input, talk: false };
  const cut = changed && p.talking && g.say.type !== topicOf(f.type);
  const talk = !cut && (p.talking ? p.breath > AUTO.stop : p.breath > maxBreath(g) * AUTO.resume);
  return { ...input, ax: f.x - p.x, az: f.z - p.z, talk };
}

function nextSentence(g) {
  const f = aimedFoe(g, g.p.ax, g.p.az), type = f ? topicOf(f.type) : null;
  const pool = (type ? FOES[type].says : IDLE_SAYS).filter((s) => s !== g.lastSay);
  const text = pick(g, pool);
  g.say = { text, i: 0, type, wait: 0 };
  g.lastSay = text;
  g.stats.said.push(text);
  emit(g, 'sentence', { text, topic: type });
}

function fire(g, ch, type, x, z, ax, az, dmg, size, from) {
  g.words.push({ id: g.nextId++, ch, type, x, z, vx: ax * VOICE.speed, vz: az * VOICE.speed, dmg, size,
    life: VOICE.life, bounce: g.up.bounce, hit: [] });
  emit(g, 'fire', { ch, x, z, ax, az, from });
}

function talk(g, input, dt) {
  const p = g.p;
  const want = input.talk && !p.gasp && p.roll <= 0;
  if (!want) {
    if (p.talking) { p.talking = false; g.say = { text: '', i: 0, type: null, wait: 0.06 }; emit(g, 'stop'); }
    p.breath = Math.min(maxBreath(g), p.breath + PLAYER.regen * dt);
    if (p.gasp && p.breath >= PLAYER.gaspUntil) p.gasp = false;
    g.say.wait = Math.max(0, g.say.wait - dt);
    return;
  }
  p.talking = true;
  p.breath -= PLAYER.drain * dt;
  p.rage = Math.min(PLAYER.rage, p.rage + PLAYER.rageTalk * dt);
  if (p.breath <= 0) { p.breath = 0; p.gasp = true; p.talking = false; emit(g, 'gasp'); return; }
  const s = g.say;
  s.wait -= dt;
  if (s.wait > 0) return;
  if (s.i >= s.text.length) { nextSentence(g); }
  const c = g.say, ch = c.text[c.i++], speed = 1.22 ** g.up.fast;
  if (ch === ' ') { c.wait += VOICE.space / speed; return; }
  c.wait += VOICE.gap / speed;
  g.stats.syll++;
  const dmg = VOICE.dmg * 1.45 ** g.up.loud, size = 0.62 * 1.16 ** g.up.loud, n = 1 + g.up.twice;
  for (let k = 0; k < n; k++) {
    const a = (k - (n - 1) / 2) * 0.17 + (rnd(g) - 0.5) * 0.05, cs = Math.cos(a), sn = Math.sin(a);
    const ax = p.ax * cs - p.az * sn, az = p.ax * sn + p.az * cs;
    fire(g, ch, c.type, p.x + ax * 0.8, p.z + az * 0.8, ax, az, dmg * (n > 1 ? 0.75 : 1), size, 'player');
  }
}
export const maxBreath = (g) => PLAYER.breath * (1 + 0.4 * g.up.long);

// 불량을 고친다. topic이 맞으면 더 잘 고쳐진다.
export function fix(g, f, dmg, topic, x = f.x, z = f.z) {
  if (f.hp <= 0) return;
  const exact = topic != null && topic === topicOf(f.type);
  const mul = topic === undefined ? 1 : exact ? VOICE.exact + 0.5 * g.up.exact : VOICE.off;
  f.hp -= dmg * mul;
  if (topic !== undefined) { g.stats.hits++; if (exact) g.stats.exact++; }
  emit(g, 'hit', { id: f.id, x, z, exact, soft: topic === undefined });
  if (f.type === 'boss') {
    const ph = f.hp < f.maxHp / 3 ? 2 : f.hp < (f.maxHp * 2) / 3 ? 1 : 0;
    if (ph > f.phase && f.hp > 0) { f.phase = ph; f.mode = 'change'; f.mt = 1.1; emit(g, 'change', { x: f.x, z: f.z, phase: ph }); }
  }
  if (f.hp > 0) return;
  g.stats.fixed++;
  emit(g, 'fixed', { id: f.id, foe: f.type, x: f.x, z: f.z });
  for (let i = 0; i < FOES[f.type].xp; i++) g.drops.push({ id: g.nextId++, x: f.x + (rnd(g) - 0.5) * 1.4, z: f.z + (rnd(g) - 0.5) * 1.4, t: 0 });
  if (f.type === 'copy') for (const s of [-1, 1]) spawn(g, 'mini', f.x + s * 0.9, f.z + (rnd(g) - 0.5));
  if (f.type === 'boss') { g.phase = 'won'; emit(g, 'win'); }
  else if (f.type !== 'mini') g.fixedInStage++;
}

function hurt(g, x, z) {
  const p = g.p;
  if (p.inv > 0 || p.roll > 0 || g.phase !== 'play') return;
  p.hp--; p.inv = PLAYER.inv; g.stats.hurt++;
  p.rage = Math.min(PLAYER.rage, p.rage + PLAYER.rageHit);
  for (const f of g.foes) { // 맞으면 둘레를 밀어내 빠져나갈 틈을 준다
    const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (f.type === 'boss' || d > PLAYER.shoveR + f.r) continue;
    f.kx += (dx / d) * PLAYER.shove; f.kz += (dz / d) * PLAYER.shove; f.stun = Math.max(f.stun, PLAYER.shoveStun);
    if (f.mode !== 'walk') { f.mode = 'walk'; f.mt = 1; }
  }
  emit(g, 'hurt', { x, z });
  if (p.hp <= 0) { g.phase = 'lost'; emit(g, 'lose'); }
}

function yell(g) {
  const p = g.p;
  if (p.rage < PLAYER.rage) return;
  p.rage = 0; g.stats.yell++;
  p.inv = Math.max(p.inv, 0.6);
  g.bubbles.length = 0;
  for (const f of g.foes) {
    const dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || 1;
    if (d > 13) continue;
    const k = (f.type === 'boss' ? 7 : 26) * (1 - d / 18);
    f.kx += (dx / d) * k; f.kz += (dz / d) * k; f.stun = Math.max(f.stun, f.type === 'boss' ? 0.7 : 1.5);
    if (f.mode !== 'change') { f.mode = 'walk'; f.mt = 1; }
  }
  emit(g, 'yell', { x: p.x, z: p.z });
}

function movePlayer(g, input, dt) {
  const p = g.p;
  let m = Math.hypot(input.mx, input.mz);
  const mx = m > 1 ? input.mx / m : input.mx, mz = m > 1 ? input.mz / m : input.mz;
  m = Math.min(1, m);
  const a = Math.hypot(input.ax, input.az);
  if (a > 0.001) { p.ax = input.ax / a; p.az = input.az / a; }
  p.inv = Math.max(0, p.inv - dt);
  p.rollCd = Math.max(0, p.rollCd - dt);
  if (input.roll && p.rollCd <= 0 && p.roll <= 0) {
    p.roll = PLAYER.rollTime; p.rollCd = PLAYER.rollCd * 0.8 ** g.up.roll;
    if (m > 0.1) { p.rx = mx / m; p.rz = mz / m; } else { p.rx = p.ax; p.rz = p.az; }
    p.rollHit = [];
    emit(g, 'roll');
  }
  if (p.roll > 0) {
    p.roll -= dt; p.mx = p.rx; p.mz = p.rz;
    p.x += p.rx * PLAYER.rollSpeed * dt; p.z += p.rz * PLAYER.rollSpeed * dt;
    if (g.up.roll) for (const f of [...g.foes]) if (!p.rollHit.includes(f.id) && Math.hypot(f.x - p.x, f.z - p.z) < f.r + 1) {
      p.rollHit.push(f.id); fix(g, f, 6 * g.up.roll); f.kx += p.rx * 9; f.kz += p.rz * 9;
    }
  } else {
    const sp = p.talking ? PLAYER.talkSpeed : PLAYER.speed;
    p.mx = mx; p.mz = mz;
    p.x += mx * sp * dt; p.z += mz * sp * dt;
  }
  p.x = clamp(p.x, -ARENA.w, ARENA.w); p.z = clamp(p.z, -ARENA.h, ARENA.h);
  if (g.up.paint && (m > 0.1 || p.roll > 0) && (p.paintT -= dt) <= 0) {
    p.paintT = 0.13;
    const q = { id: g.nextId++, x: p.x, z: p.z, r: 0.85 + 0.15 * g.up.paint, life: 1.6 + 0.6 * g.up.paint };
    g.paint.push(q); emit(g, 'paint', q);
  }
}

function shoot(g, x, z, ax, az, speed) {
  g.bubbles.push({ id: g.nextId++, x, z, vx: ax * speed, vz: az * speed, r: 0.42, life: 5 });
}

function moveFoe(g, f, dt) {
  const p = g.p, d = FOES[f.type];
  f.ghost = Math.max(0, f.ghost - dt);
  f.x += f.kx * dt; f.z += f.kz * dt;
  const drag = Math.exp(-5 * dt); f.kx *= drag; f.kz *= drag;
  if (f.stun > 0) { f.stun -= dt; keepIn(f); return; }
  let dx = p.x - f.x, dz = p.z - f.z; const dist = Math.hypot(dx, dz) || 1; dx /= dist; dz /= dist;
  f.mt -= dt;
  let vx = dx, vz = dz, sp = d.speed;
  if (f.type === 'roll') { const w = Math.sin(g.t * 2.6 + f.seed * 20) * 0.8; vx = dx - dz * w; vz = dz + dx * w; }
  if (f.type === 'agent') {
    if (dist < 7) { vx = -dx * 0.6 - dz * 0.6; vz = -dz * 0.6 + dx * 0.6; } else if (dist < 9.5) { vx = -dz * 0.7; vz = dx * 0.7; }
    if (f.mt <= 0 && Math.abs(f.x) < ARENA.w && Math.abs(f.z) < ARENA.h) { f.mt = 2.6 + f.seed; shoot(g, f.x + dx, f.z + dz, dx, dz, 5.6); emit(g, 'claim', { id: f.id, x: f.x, z: f.z }); }
  }
  if (f.type === 'car') {
    if (f.mode === 'walk' && f.mt <= 0 && dist < 15) { f.mode = 'aim'; f.mt = 0.85; emit(g, 'rev', { id: f.id }); }
    if (f.mode === 'aim') { sp = 0; if (f.mt > 0.3) { f.dx = dx; f.dz = dz; } if (f.mt <= 0) { f.mode = 'dash'; f.mt = 0.75; emit(g, 'dash', { id: f.id }); } }
    if (f.mode === 'dash') { vx = f.dx; vz = f.dz; sp = 19; if (f.mt <= 0) { f.mode = 'walk'; f.mt = 1.6 + f.seed; } }
  }
  if (f.type === 'boss') {
    if (f.mode === 'change') { sp = 0; if (f.mt <= 0) { f.mode = 'walk'; f.mt = 0.8; } }
    else if (f.mode === 'walk' && f.mt <= 0) {
      const r = rnd(g);
      if (r < 0.45) { // 수정본 뿌리기
        const n = 10 + f.phase * 4, o = rnd(g) * 6.28;
        for (let i = 0; i < n; i++) { const a = o + (i / n) * Math.PI * 2; shoot(g, f.x + Math.cos(a) * 2, f.z + Math.sin(a) * 2, Math.cos(a), Math.sin(a), 5.2 + f.phase * 0.5); }
        f.mt = 2.3 - f.phase * 0.35; emit(g, 'papers', { x: f.x, z: f.z });
      } else if (r < 0.75) { for (let i = -1; i <= 1; i++) { const c = Math.cos(i * 0.25), s = Math.sin(i * 0.25); shoot(g, f.x + dx * 2, f.z + dz * 2, dx * c - dz * s, dx * s + dz * c, 8); } f.mt = 1.5 - f.phase * 0.2; emit(g, 'papers', { x: f.x, z: f.z }); }
      else { f.mode = 'aim'; f.mt = 0.9; emit(g, 'rev', { id: f.id }); }
    }
    if (f.mode === 'aim') { sp = 0; if (f.mt > 0.35) { f.dx = dx; f.dz = dz; } if (f.mt <= 0) { f.mode = 'dash'; f.mt = 0.7; emit(g, 'dash', { id: f.id }); } }
    if (f.mode === 'dash') { vx = f.dx; vz = f.dz; sp = 15; if (f.mt <= 0) { f.mode = 'walk'; f.mt = 1.3; } }
  }
  f.x += vx * sp * dt; f.z += vz * sp * dt;
  if (f.mode === 'aim') f.ang = Math.atan2(f.dx, f.dz); else if (sp) f.ang = Math.atan2(vx, vz);
  keepIn(f);
  if (f.ghost <= 0 && dist < f.r + PLAYER.r - 0.12) { hurt(g, f.x, f.z); if (f.mode !== 'dash') { f.kx -= dx * 8; f.kz -= dz * 8; } }
}
function keepIn(f) { f.x = clamp(f.x, -ARENA.w - 2.5, ARENA.w + 2.5); f.z = clamp(f.z, -ARENA.h - 2.5, ARENA.h + 2.5); }

function moveWords(g, dt) {
  for (const w of g.words) {
    w.x += w.vx * dt; w.z += w.vz * dt; w.life -= dt;
    for (const f of g.foes) {
      if (f.hp <= 0 || w.hit.includes(f.id) || Math.hypot(f.x - w.x, f.z - w.z) > f.r + w.size * 0.62) continue;
      w.hit.push(f.id);
      const sp = Math.hypot(w.vx, w.vz) || 1, push = f.type === 'boss' ? 0.1 : f.type === 'car' ? 0.6 : 1.7;
      f.kx += (w.vx / sp) * push; f.kz += (w.vz / sp) * push;
      fix(g, f, w.dmg, w.type, w.x, w.z);
      const n = w.bounce > 0 && nearest(g.foes.filter((q) => q.hp > 0), w.x, w.z, 9, w.hit);
      if (n) { const dx = n.x - w.x, dz = n.z - w.z, d = Math.hypot(dx, dz) || 1; w.bounce--; w.vx = (dx / d) * sp; w.vz = (dz / d) * sp; w.life = 0.6; w.type = topicOf(n.type); }
      else { w.dead = true; emit(g, 'litter', { ch: w.ch, x: w.x, z: w.z, vx: -w.vx * 0.25, vz: -w.vz * 0.25, size: w.size }); }
      break;
    }
    if (!w.dead && w.life <= 0) { w.dead = true; emit(g, 'litter', { ch: w.ch, x: w.x, z: w.z, vx: w.vx * 0.45, vz: w.vz * 0.45, size: w.size }); }
  }
  g.words = g.words.filter((w) => !w.dead);
}

function director(g, dt) {
  const st = STAGES[g.stage];
  if (g.rest > 0) { g.rest -= dt; return; }
  if (!st.boss && g.fixedInStage >= st.quota) {
    if (g.foes.length) return; // 남은 조각까지 고쳐야 다음으로
    emit(g, 'build', { stage: g.stage });
    g.stage++; g.fixedInStage = 0; g.spawned = 0; g.rest = 3.2; g.bubbles.length = 0;
    g.p.hp = Math.min(g.p.maxHp, g.p.hp + 1);
    emit(g, 'stage', { stage: g.stage });
    return;
  }
  if (st.boss && !g.spawned) { g.spawned = 1; g.spawnT = 5; const b = spawn(g, 'boss', 0, -ARENA.h - 2); b.mt = 2.5; emit(g, 'boss'); return; }
  g.spawnT -= dt;
  if (g.spawnT <= 0 && g.foes.length < st.cap && (st.boss || g.spawned < st.quota)) {
    spawn(g, mixPick(g, st.mix)); g.spawned++; g.spawnT = st.every * (0.7 + rnd(g) * 0.6);
  }
}

function rollChoices(g) {
  const pool = Object.keys(UPGRADES).filter((k) => g.up[k] < UPGRADES[k].max), out = [];
  if (g.lvl === 1 && !g.up.auto) out.push(pool.splice(pool.indexOf('auto'), 1)[0]); // 첫 보상에는 자동 공격이 꼭 나온다
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rnd(g) * pool.length), 1)[0]);
  return out;
}
export function choose(g, i) {
  if (g.phase !== 'choose' || !g.choices[i]) return false;
  const k = g.choices[i];
  g.up[k]++;
  if (k === 'candy') { g.p.maxHp++; g.p.hp = Math.min(g.p.maxHp, g.p.hp + 2); }
  if (k === 'helper') g.helpers.push({ id: g.nextId++, x: g.p.x, z: g.p.z, t: 0, i: 0, text: '제가 고칠게요!' });
  g.choices = null; g.phase = 'play';
  g.p.inv = Math.max(g.p.inv, 0.5);
  emit(g, 'upgrade', { key: k });
  return true;
}

export function step(g, input, dt = DT) {
  if (g.phase !== 'play') return g;
  g.t += dt;
  if (input.auto && g.up.auto) input = autoTalk(g, input); else g.p.target = null;
  movePlayer(g, input, dt);
  if (input.yell) yell(g);
  talk(g, input, dt);
  director(g, dt);
  for (const f of g.foes) if (f.hp > 0) moveFoe(g, f, dt);
  for (let i = 0; i < g.foes.length; i++) for (let j = i + 1; j < g.foes.length; j++) { // 겹치지 않게 밀기
    const a = g.foes[i], b = g.foes[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 0.01, o = (a.r + b.r) * 0.95 - d;
    if (o > 0) { const wa = b.r / (a.r + b.r), u = Math.min(o, 6 * dt); a.x -= (dx / d) * u * wa; a.z -= (dz / d) * u * wa; b.x += (dx / d) * u * (1 - wa); b.z += (dz / d) * u * (1 - wa); }
  }
  moveWords(g, dt);
  for (const b of g.bubbles) {
    b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
    if (Math.hypot(b.x - g.p.x, b.z - g.p.z) < b.r + PLAYER.r - 0.1 && g.p.roll <= 0) { b.life = 0; hurt(g, b.x, b.z); }
  }
  g.bubbles = g.bubbles.filter((b) => b.life > 0 && Math.abs(b.x) < ARENA.w + 3 && Math.abs(b.z) < ARENA.h + 3);
  for (const q of g.paint) {
    q.life -= dt;
  }
  if (g.paint.length) for (const f of g.foes) if (f.hp > 0 && g.paint.some((q) => q.life > 0 && Math.hypot(q.x - f.x, q.z - f.z) < q.r + f.r)) {
    f.paint = (f.paint || 0) + dt; if (f.paint > 0.3) { f.paint = 0; fix(g, f, 1.1 * g.up.paint); }
  }
  g.paint = g.paint.filter((q) => q.life > 0);
  g.helpers.forEach((h, k) => {
    const a = g.t * 1.4 + k * Math.PI, tx = g.p.x + Math.cos(a) * 2.2, tz = g.p.z + Math.sin(a) * 2.2, e = 1 - Math.exp(-6 * dt);
    h.x += (tx - h.x) * e; h.z += (tz - h.z) * e; h.t -= dt;
    const f = nearest(g.foes.filter((q) => q.hp > 0), h.x, h.z, 10);
    if (f && h.t <= 0) {
      const ch = h.text[h.i++ % h.text.length]; h.t = ch === ' ' ? 0.7 : 0.24;
      if (ch !== ' ') { const dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz) || 1; fire(g, ch, topicOf(f.type), h.x, h.z, dx / d, dz / d, 0.8, 0.45, 'helper'); }
    }
  });
  g.foes = g.foes.filter((f) => f.hp > 0);
  for (const d of g.drops) {
    d.t += dt;
    const dx = g.p.x - d.x, dz = g.p.z - d.z, l = Math.hypot(dx, dz) || 1;
    if (d.t > 0.35 && l < 4.2) { const s = (5.5 - l) * 5 * dt; d.x += (dx / l) * s; d.z += (dz / l) * s; }
    if (l < 0.9 && d.t > 0.25) { d.dead = true; g.xp++; emit(g, 'info', { x: d.x, z: d.z }); }
  }
  g.drops = g.drops.filter((d) => !d.dead);
  if (g.phase === 'play' && g.xp >= xpFor(g.lvl)) {
    g.xp -= xpFor(g.lvl); g.lvl++;
    g.choices = rollChoices(g);
    if (g.choices.length) { g.phase = 'choose'; emit(g, 'level', { lvl: g.lvl }); }
  }
  return g;
}
