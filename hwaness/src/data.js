// 게임 수치와 문구. 규칙은 sim.js, 그림은 view.js.
export const ARENA = { w: 17, h: 11.5 };

export const PLAYER = {
  r: 0.6, hp: 7, speed: 6.4, talkSpeed: 4.6,
  breath: 100, drain: 27, regen: 42, gaspUntil: 45,
  rollTime: 0.38, rollSpeed: 16, rollCd: 1.1, inv: 1.5, shoveR: 4.5, shove: 17, shoveStun: 0.55,
  rage: 100, rageHit: 30, rageTalk: 2.2,
};
// 저절로 말하기. range 안의 불량을 고르고, 숨이 stop 밑이면 쉬었다가 resume(최대 숨의 비율)까지 차면 다시 말한다. swap은 상대를 바꾸는 거리 차.
export const AUTO = { range: 15, stop: 6, resume: 0.55, swap: 2 };
export const VOICE = { gap: 0.085, space: 0.05, speed: 18, life: 0.85, dmg: 1, off: 0.55, exact: 1.5 };

// 불량 유형. says는 이 유형을 겨눴을 때 쏟아내는 말.
export const FOES = {
  elbow: { name: '팔꿈치 운전자', hp: 9, r: 0.7, speed: 2.5, xp: 1, says: [
    '운전자 팔꿈치가 이상해요!', '팔이 왜 반대로 꺾여!', '핸들은 앞에 있잖아!', '팔꿈치는 바깥으로 접히라고!', '손이 등 뒤에 가 있어!' ] },
  roll: { name: '무한 구르기', hp: 7, r: 0.65, speed: 4.3, xp: 1, says: [
    '구르기가 안 멈춰!', '한 바퀴만 굴러!', '내가 직접 굴러 볼게 봐!', '구르고 나면 일어나야지!', '어깨부터 닿아야 된다고!' ] },
  agent: { name: '완료했습니다 봇', hp: 12, r: 0.75, speed: 1.9, xp: 2, says: [
    '완료는 무슨 완료야!', '돌려는 보고 말하는 거야?', '하나도 안 고쳐졌잖아!', '스크린샷 찍어서 보여 줘!', '어디를 고쳤는지 말해!' ] },
  car: { name: '과속 차량', hp: 17, r: 1.15, speed: 1.6, xp: 2, says: [
    '도시가 빨리 지나가서 안 보여요!', '속도를 절반으로 줄여!', '신호는 왜 안 지켜!', '차가 너무 빨라!', '브레이크 어디 갔어!' ] },
  copy: { name: '복붙 시민', hp: 14, r: 0.85, speed: 2.1, xp: 1, says: [
    '똑같은 사람이 왜 둘이야!', '복사 좀 그만해!', '얼굴이라도 다르게 해!', '한 명만 남겨!', '옷 색이라도 바꿔!' ] },
  mini: { name: '복붙 조각', hp: 5, r: 0.5, speed: 3.4, xp: 1, like: 'copy' },
  boss: { name: '설계도', hp: 1300, r: 2.1, speed: 1.5, xp: 0, says: [
    '아까 설계도 얘기한 건 잊고!', '거리 하나부터 하라고!', '빼라고 한 건 빼!', '도시 전체 말고 여기만!', '처음부터 다시 말할게 들어!' ] },
};
export const IDLE_SAYS = ['거기 말고 여기!', '그리고 또 있어!', '아니 잠깐만 들어 봐!'];

export const STAGES = [
  { name: '첫 번째 골목', quota: 12, cap: 5, every: 1.35, mix: { elbow: 5, roll: 2 } },
  { name: '시장 앞', quota: 22, cap: 7, every: 1.15, tough: 1.1, mix: { elbow: 4, roll: 4, agent: 3 } },
  { name: '큰길', quota: 32, cap: 12, every: 0.88, tough: 1.55, mix: { elbow: 3, roll: 3, agent: 2, car: 3, copy: 1 } },
  { name: '역 광장', quota: 42, cap: 18, every: 0.7, tough: 2.1, mix: { elbow: 3, roll: 4, agent: 3, car: 2, copy: 4 } },
  { name: '설계도', boss: true, cap: 9, every: 1.9, tough: 2, mix: { elbow: 3, roll: 3, agent: 1 } },
];

export const UPGRADES = {
  auto: { name: '알아서 말하기', desc: '자동 공격. 누르지 않아도 가까운 불량에게 말한다', max: 1 },
  long: { name: '그리고, 그리고', desc: '숨이 40% 길어진다', max: 4 },
  fast: { name: '빨리빨리', desc: '말이 22% 빨라진다', max: 4 },
  loud: { name: '크게 말할게', desc: '글자가 커지고 45% 더 세게 고친다', max: 4 },
  twice: { name: '진짜 진짜', desc: '글자가 한 갈래 더 나간다', max: 3 },
  bounce: { name: '아니 그게 아니라', desc: '맞은 글자가 옆 불량으로 한 번 더 튄다', max: 3 },
  exact: { name: '콕 집어서', desc: '맞는 말로 고칠 때 효과가 커진다', max: 3 },
  roll: { name: '직접 보여 줄게', desc: '구르기로 부딪쳐도 고친다. 더 자주 구른다', max: 3 },
  paint: { name: '그림판', desc: '지나간 자리에 색을 칠해 닿은 불량을 고친다', max: 3 },
  helper: { name: '부하 에이전트', desc: '대신 말해 주는 봇. 둘까지만 된다', max: 2 },
  candy: { name: '목캔디', desc: '멘탈을 2칸 채우고 최대치를 1칸 늘린다', max: 5 },
};
export const xpFor = (lvl) => 5 + lvl * 4;
