// 소리는 전부 WebAudio로 만든다. 말소리는 글자의 모음에 맞춰 입 모양(포먼트)을 바꾼다.
const VOWEL = [[850, 1300], [650, 1900], [850, 1400], [600, 1900], [600, 1050], [500, 1950], [600, 1050], [480, 1900], [450, 800], [700, 1250], [560, 1700], [480, 1700], [450, 850], [350, 750], [480, 1000], [450, 1700], [330, 1900], [350, 800], [380, 1350], [340, 1900], [300, 2300]];
let ac, out, noise, muted = false, beat = 0, nextT = 0, timer;

export function start() {
  if (ac) { ac.resume(); return; }
  const AC = self.AudioContext || self.webkitAudioContext; if (!AC) return;
  ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.55;
  const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : 0.55, ac.currentTime, 0.02); }

function env(t, a, peak, dur) { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(out); return g; }
function tone(type, f0, f1, dur, peak, t = ac.currentTime) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(env(t, 0.004, peak, dur)); o.start(t); o.stop(t + dur + 0.02); }
function hiss(freq, q, dur, peak, t = ac.currentTime, type = 'bandpass') { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f); f.connect(env(t, 0.002, peak, dur)); s.start(t, Math.random() * 0.5, dur + 0.05); }

export function syllable(ch, rage, pitch = 1, vol = 1) {
  if (!ac) return;
  const t = ac.currentTime, code = ch.charCodeAt(0) - 0xac00, v = code >= 0 && code < 11172 ? VOWEL[Math.floor((code % 588) / 28)] : [700, 1200];
  const f = (165 + rage * 1.1 + Math.random() * 35) * pitch, g = env(t, 0.008, 0.5 * vol, 0.13), o = ac.createOscillator();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.12, t); o.frequency.exponentialRampToValueAtTime(f * (ch === '?' ? 1.5 : 0.86), t + 0.12);
  v.forEach((hz, i) => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = hz * (0.9 + pitch * 0.1); b.Q.value = 6; const k = ac.createGain(); k.gain.value = i ? 0.8 : 1.4; o.connect(b); b.connect(k); k.connect(g); });
  o.start(t); o.stop(t + 0.15); hiss(3200, 1, 0.025, 0.06 * vol, t);
}
export const sfx = {
  hit: (exact) => { if (ac) { tone('triangle', exact ? 620 : 240, exact ? 900 : 150, 0.07, exact ? 0.16 : 0.1); hiss(1800, 1, 0.03, 0.08); } },
  fixed: () => { if (ac) [523, 659, 880].forEach((f, i) => tone('triangle', f, f, 0.16, 0.16, ac.currentTime + i * 0.055)); },
  hurt: () => { if (ac) { tone('square', 220, 60, 0.3, 0.22); hiss(400, 0.7, 0.2, 0.3); } },
  yell: () => { if (!ac) return; for (let i = 0; i < 5; i++) setTimeout(() => syllable('야', 170, 1.1 + i * 0.05, 1.3), i * 45); tone('sawtooth', 130, 34, 0.7, 0.4); hiss(700, 0.4, 0.6, 0.4, undefined, 'lowpass'); },
  info: () => { if (ac) tone('sine', 1100 + Math.random() * 200, 1700, 0.07, 0.1); },
  roll: () => { if (ac) hiss(900, 0.8, 0.22, 0.2); },
  gasp: () => { if (ac) { hiss(1500, 1.5, 0.35, 0.25); hiss(900, 1.5, 0.3, 0.2, ac.currentTime + 0.42); } },
  level: () => { if (ac) [392, 523, 659, 784].forEach((f, i) => tone('square', f, f, 0.18, 0.07, ac.currentTime + i * 0.07)); },
  build: () => { if (ac) for (let i = 0; i < 9; i++) { const t = ac.currentTime + i * 0.13; tone('sine', 150, 50, 0.16, 0.4, t); hiss(2400, 1, 0.04, 0.12, t); } },
  papers: () => { if (ac) hiss(5000, 0.7, 0.25, 0.14); },
  rev: () => { if (ac) tone('sawtooth', 60, 190, 0.7, 0.1); },
  dash: () => { if (ac) tone('sawtooth', 280, 70, 0.5, 0.12); },
  win: () => { if (ac) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.35, 0.2, ac.currentTime + i * 0.13)); },
  lose: () => { if (ac) [392, 370, 349, 262].forEach((f, i) => tone('triangle', f, f * 0.97, 0.45, 0.2, ac.currentTime + i * 0.24)); },
};
// 박자는 구역이 올라갈수록 빨라지고 악기가 늘어난다.
export function music(level) {
  clearInterval(timer); if (!ac || level < 0) return;
  const spb = 60 / (100 + level * 7) / 4, bass = [55, 55, 65.4, 55, 73.4, 73.4, 65.4, 49];
  nextT = Math.max(nextT, ac.currentTime + 0.05);
  timer = setInterval(() => {
    if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
    while (nextT < ac.currentTime + 0.18) {
      const s = beat % 16, bar = Math.floor(beat / 16) % 8, r = bass[bar];
      if (s % 8 === 0 || (level > 1 && s === 11)) tone('sine', 120, 42, 0.18, 0.42, nextT);
      if (s % 8 === 4) hiss(1900, 0.8, 0.1, 0.13, nextT);
      if (s % 4 === 2 || level > 2) hiss(8000, 1, 0.03, 0.045, nextT);
      if ([0, 3, 6, 10, 12].includes(s)) tone('triangle', r * (s === 10 ? 2 : 1), r, 0.17, 0.3, nextT);
      if (level > 0 && [0, 7, 10].includes(s)) [6, 7.13, 8.98].forEach((m) => tone('square', r * m, r * m, 0.08, 0.018, nextT));
      nextT += spb; beat++;
    }
  }, 60);
}
