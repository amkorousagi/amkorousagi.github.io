// 혼자 노는 봇. 난이도 검사와 첫 화면 시연에 쓴다. skill 0~1.
import { ARENA } from './data.js';
import { nearest, maxBreath, choose } from './sim.js';

export function botInput(g, skill = 1) {
  const p = g.p, inp = { mx: 0, mz: 0, ax: 0, az: 0, talk: false, roll: false, yell: false };
  if (g.phase === 'choose') { const a = g.choices.indexOf('auto'); choose(g, a >= 0 ? a : Math.floor(g.t * 7) % g.choices.length); return inp; }
  let danger = 0;
  const away = (x, z, reach, w) => {
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 0.1;
    if (d < reach) { const k = w * (1 - d / reach); inp.mx += (dx / d) * k; inp.mz += (dz / d) * k; if (d < reach * 0.38) danger++; }
  };
  for (const f of g.foes) away(f.x, f.z, 4.5 + f.r * 1.4, 2);
  if (skill > 0.4) for (const b of g.bubbles) away(b.x + b.vx * 0.2, b.z + b.vz * 0.2, 2.8, 2.2);
  inp.mx -= (p.x / ARENA.w) ** 3 * 1.6; inp.mz -= (p.z / ARENA.h) ** 3 * 1.6;
  const d = g.drops[0] && nearest(g.drops.map((q) => ({ ...q, r: 0 })), p.x, p.z);
  if (d) { const l = Math.hypot(d.x - p.x, d.z - p.z) || 1; inp.mx += ((d.x - p.x) / l) * 0.7; inp.mz += ((d.z - p.z) / l) * 0.7; }
  inp.mx += Math.cos(g.t * 0.7) * 0.25; inp.mz += Math.sin(g.t * 0.7) * 0.25;
  const f = nearest(g.foes, p.x, p.z, 15);
  if (f) {
    const wob = Math.sin(g.t * 5.3) * (1 - skill) * 0.7, dx = f.x - p.x, dz = f.z - p.z;
    inp.ax = dx * Math.cos(wob) - dz * Math.sin(wob); inp.az = dx * Math.sin(wob) + dz * Math.cos(wob);
    inp.talk = p.talking ? p.breath > 6 : p.breath > maxBreath(g) * 0.55;
  }
  inp.roll = danger > 0 && skill > 0.4;
  inp.yell = danger > 0;
  return inp;
}
