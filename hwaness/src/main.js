// 입력, 화면 전환, 한 프레임 돌리기.
import { createGame, step, choose, maxBreath, nearest, aimedFoe, topicOf, DT } from './sim.js';
import { STAGES, UPGRADES, PLAYER, xpFor, FOES } from './data.js';
import { botInput } from './bot.js';
import { glyphs } from './glyphs.js';
import * as audio from './audio.js';

const $ = (id) => document.getElementById(id), body = document.body;
const store = { get(k) { try { return localStorage.getItem('hwaness.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('hwaness.' + k, v); } catch { /* 저장이 막혀도 게임은 된다 */ } } };
const keys = new Set(), mouse = { x: 0, y: -0.3, down: false, used: false }, once = { roll: false, yell: false };
const touch = matchMedia('(pointer:coarse)').matches;
const sticks = { L: null, R: null };
let g, view, screen = 'title', acc = 0, last = 0, endT = 0, muted = store.get('mute') === '1';

function show(s) { screen = s; body.dataset.screen = s; if (s !== 'play') { mouse.down = false; keys.clear(); sticks.L = sticks.R = null; drawSticks(); } }
const clearOnce = () => { once.roll = once.yell = false; };
function newGame(seed) { g = createGame(seed); view.reset(); acc = 0; clearOnce(); $('live').textContent = ''; $('hp').textContent = ''; $('banner').className = ''; }
// 첫 화면 시연은 다 지어진 거리에서 봇이 논다
function demoGame(seed) { newGame(seed); g.stage = 3; g.up.twice = 1; g.up.long = 2; g.p.hp = g.p.maxHp = 30; g.xp = -1e9; for (let i = 0; i < 480; i++) step(g, botInput(g, 0.95)); g.events.length = 0; view.buildAll(); view.shift(true); }
function begin() { audio.start(); audio.mute(muted); newGame((Math.random() * 1e9) | 0); view.shift(false); show('play'); audio.music(0); banner(`${STAGES[0].name}부터 고치자`); }
function banner(t) { const b = $('banner'); b.textContent = t; b.className = ''; void b.offsetWidth; b.className = 'on'; }
function title() { audio.music(-1); demoGame(20261230); show('title'); $('play').focus?.({ preventScroll: true }); }

function input() {
  const k = (...a) => a.some((c) => keys.has(c)), i = { mx: 0, mz: 0, ax: 0, az: 0, talk: false, auto: false, roll: once.roll, yell: once.yell };
  i.mx = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0); i.mz = (k('KeyS', 'ArrowDown') ? 1 : 0) - (k('KeyW', 'ArrowUp') ? 1 : 0);
  if (sticks.L) { i.mx = sticks.L.dx / 50; i.mz = sticks.L.dy / 50; }
  // 처음에는 누르는 동안만 말한다. 자동 공격을 얻으면 직접 겨눌 때 말고는 저절로 말한다
  if (sticks.R && Math.hypot(sticks.R.dx, sticks.R.dy) > 14) { i.talk = true; i.ax = sticks.R.dx; i.az = sticks.R.dy; }
  else if (mouse.down) { const q = view.ground(mouse.x, mouse.y); i.talk = true; i.ax = q.x - g.p.x; i.az = q.z - g.p.z; }
  else if (g.up.auto) i.auto = true;
  else if (sticks.R || k('KeyJ', 'Enter')) { const f = nearest(g.foes, g.p.x, g.p.z, 16); i.talk = true; if (f) { i.ax = f.x - g.p.x; i.az = f.z - g.p.z; } }
  else if (mouse.used) { const q = view.ground(mouse.x, mouse.y); i.ax = q.x - g.p.x; i.az = q.z - g.p.z; }
  return i;
}

const lastHit = { t: 0 }, tips = {};
function events(live) {
  for (const e of g.events) {
    view.onEvent(e, g);
    if (e.type === 'level') { live ? cards() : choose(g, 0); }
    if (!live) continue;
    const s = audio.sfx;
    if (e.type === 'fire') audio.syllable(e.ch, g.p.rage, e.from === 'helper' ? 1.9 : 1, e.from === 'helper' ? 0.3 : 0.85);
    else if (e.type === 'hit') { if (performance.now() - lastHit.t > 45) { lastHit.t = performance.now(); s.hit(e.exact); } }
    else if (e.type === 'stage') { const st = STAGES[e.stage]; banner(st.boss ? '아까 설계도 얘기한 건 잊고…' : `됐다. 다음은 ${st.name}`); audio.music(e.stage); }
    else if (e.type === 'boss') banner('설계도가 나타났다');
    else if (e.type === 'change') banner(e.phase === 1 ? '설계도가 바뀌었다' : '설계도가 또 바뀌었다');
    else if (e.type === 'claim') s.papers();
    else if (e.type === 'win' || e.type === 'lose') { audio.music(-1); endT = performance.now() + 2600; }
    if (e.type === 'upgrade' && e.key === 'auto') banner('이제 저절로 말한다');
    if (e.type === 'gasp') banner('숨 좀 쉬고!');
    if (e.type === 'fixed' && !tips.drop) { tips.drop = 1; banner('떨어진 정보를 주우세요'); }
    if (g.p.rage >= PLAYER.rage && !tips.rage) { tips.rage = 1; banner(touch ? '화가 찼다. “야!!!”로 밀어내기' : '화가 찼다. Space로 밀어내기'); }
    s[e.type]?.();
  }
  g.events.length = 0;
}

function cards() {
  const wrap = $('cards').lastElementChild; wrap.textContent = '';
  g.choices.forEach((k, i) => {
    const u = UPGRADES[k], b = document.createElement('button'), n = document.createElement('b'), d = document.createElement('span'), m = document.createElement('small');
    b.type = 'button'; n.textContent = u.name; d.textContent = u.desc; m.textContent = `${touch ? '' : `${i + 1}번 키 · `}${g.up[k]}/${u.max}단계`; b.append(n, d, m); b.onclick = () => take(i); wrap.append(b);
  });
  show('cards'); setTimeout(() => { cardsReady = true; }, 280); cardsReady = false;
}
let cardsReady = false;
function take(i) { if (screen === 'cards' && cardsReady && choose(g, i)) { show('play'); clearOnce(); } }

function hud() {
  const p = g.p, st = STAGES[g.stage], hp = $('hp');
  if (hp.childElementCount !== p.maxHp) hp.innerHTML = '<i></i>'.repeat(p.maxHp);
  [...hp.children].forEach((e, i) => { e.className = i < p.hp ? 'on' : ''; });
  $('mind').setAttribute('aria-label', `멘탈 ${p.hp}/${p.maxHp}`);
  const boss = g.foes.find((f) => f.type === 'boss');
  $('zone').textContent = st.name; $('count').textContent = st.boss ? (boss ? `${Math.ceil((boss.hp / boss.maxHp) * 100)}%` : '') : `${g.fixedInStage}/${st.quota}`;
  $('prog').style.transform = `scaleX(${st.boss ? (boss ? boss.hp / boss.maxHp : 0) : Math.min(1, g.fixedInStage / st.quota)})`;
  const br = p.breath / maxBreath(g); $('breath').style.transform = `scaleX(${br})`; $('breath').parentElement.className = br < 0.25 || p.gasp ? 'low' : '';
  $('rage').style.transform = `scaleX(${p.rage / PLAYER.rage})`; const full = p.rage >= PLAYER.rage; $('ragebox').className = full ? 'full' : ''; $('tYell').classList.toggle('full', full);
  $('info').querySelector('u').style.transform = `scaleX(${Math.min(1, g.xp / xpFor(g.lvl))})`;
  const l = $('live'), t = p.gasp ? '헉… 헉…' : g.say.text.slice(0, g.say.i); if (l.textContent !== t) l.textContent = t;
  const f = aimedFoe(g, p.ax, p.az), who = $('who'), off = p.talking && f && g.say.type !== topicOf(f.type);
  l.className = off || !g.say.type ? '' : 'exact';
  const w = !f ? '' : off ? `${FOES[f.type].name}에겐 딴 얘기. 끊고 다시!` : p.talking ? `${FOES[f.type].name}에게 딱 맞는 말` : `${FOES[f.type].name} 겨눔`; if (who.textContent !== w) who.textContent = w; who.className = off ? 'off' : '';
}

function finish() {
  const win = g.phase === 'won', s = g.stats, e = $('end'), sec = Math.round(g.t), time = `${Math.floor(sec / 60)}분 ${sec % 60}초`;
  const best = Number(store.get('best')) || 0; if (win && (!best || sec < best)) store.set('best', sec);
  e.querySelector('h2').textContent = win ? '거리 완성' : '말문이 막혔다';
  e.querySelector('.lead').textContent = win ? (best && sec >= best ? `최고 기록은 ${Math.floor(best / 60)}분 ${best % 60}초입니다.` : '최고 기록입니다. 이제 다음 거리를 시키면 됩니다.') : `${STAGES[g.stage].name}에서 멈췄습니다. ${g.up.auto ? '숨을 고르는 동안은 말이 멈추니 거리를 벌리고, 위험하면 구르세요.' : '첫 보상에서 “알아서 말하기”를 고르면 누르지 않아도 말합니다.'}`;
  const acc2 = s.hits ? Math.round((s.exact / s.hits) * 100) : 0;
  e.querySelector('.nums').innerHTML = [[time, '걸린 시간'], [s.fixed, '고친 불량'], [s.syll, '쏟아낸 글자'], [acc2 + '%', '맞는 지적']].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');
  $('log').textContent = s.said.join(' ') || '아무 말도 하지 않았습니다.';
  show('end'); $('again').focus({ preventScroll: true });
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
  if (screen === 'paused') return;
  const demo = screen === 'title';
  if (demo || screen === 'play') {
    acc += dt;
    while (acc >= DT) {
      acc -= DT; step(g, demo || self.hwaness?.auto ? botInput(g, 0.95) : input()); if (!demo) clearOnce();
      events(!demo); if (!demo && screen !== 'play') break;
    }
    if (demo && (g.phase === 'won' || g.phase === 'lost')) demoGame((g.seed + 1) | 0);
    if (!demo && (g.phase === 'won' || g.phase === 'lost') && now >= endT) finish();
  }
  view.sync(g, screen === 'end' ? 0 : dt);
  if (!demo) hud();
}

function drawSticks() { for (const s of ['L', 'R']) { const e = $('stick' + s), t = sticks[s]; e.className = t ? 'stick on' : 'stick'; if (t) { e.style.left = t.x + 'px'; e.style.top = t.y + 'px'; e.firstElementChild.style.transform = `translate(${t.dx}px,${t.dy}px)`; } } }
function bind() {
  const c = $('c');
  const at = (e) => { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = 1 - (e.clientY / innerHeight) * 2; mouse.used = true; };
  c.addEventListener('pointerdown', (e) => {
    if (screen !== 'play') return; e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch { /* 이미 떨어진 손가락 */ }
    if (e.pointerType === 'touch') { const s = e.clientX < innerWidth / 2 ? 'L' : 'R'; if (!sticks[s]) sticks[s] = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; drawSticks(); }
    else { at(e); if (e.button === 2) once.roll = true; else mouse.down = true; }
  });
  c.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') return at(e);
    for (const s of ['L', 'R']) { const t = sticks[s]; if (t?.id === e.pointerId) { let dx = e.clientX - t.x, dy = e.clientY - t.y; const d = Math.hypot(dx, dy), m = Math.min(1, 50 / (d || 1)); t.dx = dx * m; t.dy = dy * m; } } drawSticks();
  });
  const up = (e) => { if (e.pointerType !== 'touch') { if (e.button !== 2) mouse.down = false; return; } for (const s of ['L', 'R']) if (sticks[s]?.id === e.pointerId) sticks[s] = null; drawSticks(); };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (screen === 'cards' && /^(Digit|Numpad)[1-3]$/.test(e.code)) return take(Number(e.code.at(-1)) - 1);
    if (e.code === 'Escape' || e.code === 'KeyP') { if (screen === 'play') pause(); else if (screen === 'paused') resume(); return; }
    if (screen !== 'play') return;
    if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
    if (e.repeat) return; keys.add(e.code);
    if (e.code.startsWith('Shift')) once.roll = true; if (e.code === 'Space') once.yell = true;
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { if (screen === 'play') pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && screen === 'play') pause(); });
  $('tRoll').onpointerdown = () => { once.roll = true; }; $('tYell').onpointerdown = () => { once.yell = true; };
  $('play').onclick = begin; $('again').onclick = begin; $('resume').onclick = resume; $('pause').onclick = pause; $('quit').onclick = title; $('home').onclick = title;
  $('mute').onclick = (e) => { muted = !muted; store.set('mute', muted ? '1' : '0'); audio.mute(muted); label(); e.currentTarget.blur(); };
  const size = () => view.resize(innerWidth, innerHeight); addEventListener('resize', size); size();
}
const label = () => { $('mute').textContent = muted ? '소리 켜기' : '소리 끄기'; };
function pause() { if (g.phase === 'won' || g.phase === 'lost') return; audio.music(-1); show('paused'); $('resume').focus({ preventScroll: true }); }
function resume() { show('play'); audio.start(); audio.music(g.stage); last = performance.now(); }

async function boot() {
  const btn = $('play');
  try {
    const [{ createView }] = await Promise.all([import('./view.js'), Promise.race([document.fonts.load('40px "Black Han Sans"', glyphs.join('') + '팔꿈치정형외과숨고르기카페구태권도복붙인쇄소설계역'), new Promise((r) => setTimeout(r, 4000))]).catch(() => {})]);
    view = createView($('c'));
  } catch (e) { console.error(e); btn.textContent = '3D 화면을 열 수 없습니다'; return; }
  bind(); label(); title(); btn.disabled = false; btn.textContent = '말하기 시작'; requestAnimationFrame(frame);
  if (['localhost', '127.0.0.1'].includes(location.hostname)) self.hwaness = { get g() { return g; }, step, view, botInput, FOES, keys, once, mouse, skip(sec) { for (let i = 0; i < sec * 60 && g.phase !== 'won' && g.phase !== 'lost'; i++) { g.p.hp = g.p.maxHp; step(g, botInput(g, 0.95)); g.events.forEach((e) => view.onEvent(e, g)); g.events.length = 0; } return g.stage; } }; // 로컬 점검용
}
boot();
