// 배구 게임 공용 엔진 v2 — 서버(Node)와 브라우저가 같은 파일을 씀
// 단위: 미터(m), 초(s). x: 네트가 0, 왼쪽 팀 음수 / y: 바닥에서 위로
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VolleyCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const C = {
    HALF: 9.0,        // 한쪽 코트 길이 9 m
    NET_H: 1.80,      // 네트 상단 높이(원작 화면 비율: 선수 키의 약 1.5배)
    NET_LOW: 0.90,    // 네트 하단 높이
    G: 9.81,          // 중력 가속도
    BR: 0.105,        // 공 반지름(지름 21 cm)
    DRAG: 0.022,      // 공기저항 계수 k (가속도 = -k|v|v)
    LIMIT: 13.5,      // 선수 이동 한계(엔드라인 뒤)
    NEAR_NET: 1.7,    // 이 거리 안이면 리시브 → 블로킹
    SERVE_X: 11.0,     // 서브 시작 위치(뒤로 13 m까지 물러날 수 있음)
    WIN: 12,          // 12점 선승(2점 차)
    SUB: 4,           // 공 충돌 계산 세분화
    SPEED: 1.15,      // 게임 진행 배속
  };

  // 역할: 0 윙스파이커, 1 미들블로커, 2 세터(항상 자동)
  // speed 최고 속도(m/s), acc 가속(m/s²), jump 점프 높이(m), reach 선 채로 손 끝 높이(m), h 키(m)
  const ROLES = [
    { key: 'WS', label: '윙스파이커', speed: 7.0, acc: 10000, jump: 1.9, reach: 1.75, h: 1.35, power: 1.12, home: 6.0 },
    { key: 'MB', label: '미들블로커', speed: 6.4, acc: 10000, jump: 1.85, reach: 1.88, h: 1.45, power: 1.0, home: 2.6 },
    { key: 'SE', label: '세터', speed: 6.8, acc: 10000, jump: 1.25, reach: 1.7, h: 1.3, power: 0.8, home: 1.6 },
  ];
  // 기본 캐릭터 6명(포지션별 2명). 능력치는 포지션 기본값에 곱하는 배율, look은 화면용(머리 모양·색, 피부)
  // 기본 캐릭터 6명(포지션별 2명). 등급은 모두 C.
  // mul: 포지션 기본값에 곱하는 배율, def: 수비력(리시브 정확도), look: 화면용, trait: 특성(경기에 실제로 적용), bt: 돌파 단계마다 오르는 능력치
  const CHARS = [
    { id: 0, name: '정강윤', role: 0, grade: 'C', cm: 184, pers: '열혈', num: 7, bday: '3월 14일', motto: '한 방이면 충분해',
      quote: '"다 받아 내 봐. 그다음 걸로 끝낼 테니까."', story: '언제나 정면 승부를 고집하는 윙스파이커. 연습 중에 공을 터뜨린 적이 있다는 소문이 있다. 무뚝뚝해 보이지만 동료의 실수에는 관대하다.',
      desc: '강한 스파이크', mul: { speed: 1.0, jump: 1.0, reach: 1.0, power: 1.04 }, def: 100,
      trait: { id: 'smash', name: '강타', desc: '<b>PERFECT</b> 스파이크의 공 속도가 빨라진다.' },
      bt: ['power', 'jump'], look: { hair: ['spiky', '#b8463a'], skin: 0 } },
    { id: 1, name: '박서진', role: 0, grade: 'C', cm: 178, pers: '침착', num: 9, bday: '9월 2일', motto: '먼저 가 있으면 이긴다',
      quote: '"공보다 먼저 도착하면 돼."', story: '팀에서 가장 빠른 발을 가진 윙스파이커. 말수가 적고 늘 경기장 구석에서 몸을 푼다. 상대의 빈 곳을 찾아내는 눈이 좋아서, 화려한 스파이크보다 정확한 코스 공략을 즐긴다.',
      desc: '가장 빠른 발 · 높은 점프', mul: { speed: 1.06, jump: 1.03, reach: 0.98, power: 0.97 }, def: 104,
      trait: { id: 'dash', name: '질주', desc: '<b>슬라이딩</b> 거리가 늘어난다.' },
      bt: ['speed', 'def'], look: { hair: ['short', '#2a2230'], skin: 1 } },
    { id: 2, name: '윤태오', role: 1, grade: 'C', cm: 196, pers: '듬직', num: 12, bday: '11월 20일', motto: '여기는 못 지나가',
      quote: '"네트 앞은 내 집이야."', story: '큰 키와 긴 팔로 네트를 지키는 미들블로커. 느긋한 성격이라 경기 중에도 표정 변화가 거의 없다. 블로킹으로 점수를 내면 그제야 작게 주먹을 쥔다.',
      desc: '큰 키 · 넓은 블로킹', mul: { speed: 1.0, jump: 1.0, reach: 1.02, power: 1.0 }, def: 96,
      trait: { id: 'wall', name: '철벽', desc: '<b>블로킹</b> 범위가 넓어진다.' },
      bt: ['reach', 'def'], look: { hair: ['short', '#3a2a22'], skin: 2 } },
    { id: 3, name: '최도현', role: 1, grade: 'C', cm: 190, pers: '장난꾸러기', num: 14, bday: '5월 5일', motto: '빠른 게 최고',
      quote: '"블로커가 뜨기 전에 끝내자!"', story: '세터와 눈빛만으로 속공을 맞추는 미들블로커. 장난이 심해서 자주 혼나지만, 경기에 들어가면 누구보다 먼저 뛰어오른다. 속공으로 득점하면 꼭 관중석을 향해 손을 흔든다.',
      desc: '빠른 속공 · 날카로운 스파이크', mul: { speed: 1.04, jump: 1.03, reach: 0.99, power: 1.05 }, def: 98,
      trait: { id: 'quick', name: '번개 속공', desc: '<b>속공</b> 스파이크의 공 속도가 빨라진다.' },
      bt: ['power', 'speed'], look: { hair: ['spiky', '#1e1a24'], skin: 0 } },
    { id: 4, name: '송하린', role: 2, grade: 'C', cm: 172, pers: '꼼꼼', num: 3, bday: '1월 27일', motto: '공은 거짓말을 안 해',
      quote: '"가장 치기 좋은 곳에 올려 줄게."', story: '공격수마다 좋아하는 높이를 전부 외우고 있는 세터. 경기가 끝나면 그날 올린 토스를 노트에 하나하나 적는다. 조용하지만 작전 시간에는 누구보다 말이 많다.',
      desc: '정확한 토스', mul: { speed: 1.0, jump: 1.0, reach: 1.0, power: 1.0 }, def: 102,
      trait: { id: 'precise', name: '정밀 토스', desc: '<b>토스</b>가 더 정확해진다.' },
      bt: ['def', 'jump'], look: { hair: ['pony', '#6b3a2a'], skin: 2 } },
    { id: 5, name: '임유나', role: 2, grade: 'C', cm: 168, pers: '활발', num: 1, bday: '7월 30일', motto: '끝까지 쫓아간다',
      quote: '"떨어지기 전까진 아직 안 끝났어!"', story: '코트 어디든 뛰어다니는 에너지 넘치는 세터. 토스보다 수비 연습을 더 좋아해서, 동료들 사이에선 세터인지 리베로인지 모르겠다는 말을 듣는다.',
      desc: '빠른 발 · 넓은 수비', mul: { speed: 1.05, jump: 1.0, reach: 0.98, power: 1.0 }, def: 108,
      trait: { id: 'guard', name: '수비 달인', desc: '리시브할 때 <b>팀 체력</b>이 덜 줄어든다.' },
      bt: ['def', 'speed'], look: { hair: ['bob', '#c9a36a'], skin: 1 } },
    { id: 6, name: '니시카와', role: 0, grade: 'S+', cm: 188, pers: '번개', num: 25, bday: '1월 2일', motto: '1%라도 좋다. 어제의 나를 뛰어넘자',
      quote: '"내가 널 증명해 줄게."', story: '세계 5대 스파이커 중 한 명. 그가 스파이크를 날리면 체육관에 천둥소리가 울린다고 하여 사람들은 그를 ‘천둥의 니시카와’라 부른다. 5대 스파이커 가운데서도 가장 뛰어난 점프력을 지닌 선수로 평가받으며, 배구를 막 시작한 유소년 선수들은 모두 그처럼 되기를 꿈꾼다. ‘안경을 벗으면 잘생겨진다’는 클리셰를 현실로 보여주는 인물이기도 하다. 평소엔 두꺼운 뿔테 안경을 쓰고 있지만, 안경을 벗으면 날카로운 눈매가 드러난다. 어린 시절 날카로운 눈빛 때문에 자주 오해를 받았던 탓에 안경을 쓰기 시작했다고 한다. 안경 디자인이 촌스러운 이유는 그의 은사가 골라줬기 때문이다.',
      desc: '번개 점프 · 높은 타점 서브', mul: { speed: 1.04, jump: 1.04, reach: 1.02, power: 1.2 }, def: 104,
      traits: [{ id: 'thunder', name: '번개 점프', desc: '점프 버튼을 길게 눌러 게이지를 채운다. <b>빛나는 구역</b>에서 떼면 번개와 함께 높이 뛰어오른다.' },
        { id: 'spark', name: '스파크', desc: '타점이 <b>4 m</b>보다 낮으면 스파이크의 위력이 오른다.' },
        { id: 'sp_nishi', name: '뇌신의 손', desc: '<b>공격력</b>이 20 오른다.' }],
      bt: ['power', 'speed'], look: { hair: ['messy', '#d8b673'], skin: 0, jersey: '#17171d', sleeveless: true } },
    // ---- S 등급(직접 설계한 스킬) ----
    { id: 7, name: '김희성', role: 1, grade: 'S', cm: 194, pers: '수호자', num: 11, bday: '6월 30일', motto: '여기서 끝낸다',
      quote: '"내 앞으로 오는 공은 전부 돌려보낸다."', story: '한국 대표 미들블로커. 손바닥이 넓어 "벽 그 자체"라 불린다. 경기 전에는 늘 붉은 머리띠를 질끈 묶는다.',
      desc: '절대방어 · 파워 백어택', mul: { speed: 1.02, jump: 1.05, reach: 1.06, power: 1.1 }, def: 106,
      traits: [
        { id: 'absdef', active: true, name: '절대 방어', desc: '발동하면 잠시 동안 팀의 모든 블로킹이 <b>킬블록</b>이 된다.' },
      ], bt: ['reach', 'power'], look: { hair: ['short', '#121016'], skin: 1, band: '#d8343a' } },
    { id: 8, name: '야마데라', role: 1, grade: 'S', cm: 194, pers: '냉정', num: 6, bday: '8월 11일', motto: 'Lock it down.',
      quote: '"한 번 받은 공격은 다시 안 통해."', story: '미국에서 온 장신 미들블로커. 상대 공격수의 버릇을 한 번 보면 잊지 않는다. 늘 성조기 색 손목 밴드를 찬다.',
      desc: '록 · 가벼운 속공', mul: { speed: 1.03, jump: 1.06, reach: 1.07, power: 1.06 }, def: 108,
      traits: [
        { id: 'lock', name: '록', desc: '첫 리시브를 받으면, 공을 넘긴 상대 선수를 <b>잠금 상태</b>로 만든다. 잠긴 선수는 랠리가 끝날 때까지 크게 약해진다.' },
      ], bt: ['reach', 'def'], look: { hair: ['short', '#1a120e'], skin: 4, wrist: '#2a5bd7' } },
    { id: 9, name: '아연', role: 2, grade: 'S', cm: 168, pers: '천재', num: 30, bday: '7월 7일', motto: '바람은 보이지 않는다',
      quote: '"내가 먼저 받으면, 공이 춤을 춰."', story: '일본 고교 최강 세터 출신. 첫 공을 직접 받은 뒤 팀원이 올린 토스에는 이상한 회전이 걸린다는 소문이 있다.',
      desc: '회오리 · 정확한 리시브', mul: { speed: 1.06, jump: 1.05, reach: 1.02, power: 1.05 }, def: 112,
      traits: [
        { id: 'chem', name: '화학반응', desc: '첫 터치를 아연이 하면 다음 <b>스파이크</b>가 더 강해진다.' },
      ], bt: ['def', 'speed'], look: { hair: ['short', '#232a4a'], skin: 2 } },
    { id: 10, name: '비올라', role: 2, grade: 'S-', cm: 172, pers: '여유', num: 4, bday: '12월 23일', motto: 'Just hit it.',
      quote: '"어디 있든 거기로 올려 줄게."', story: '미국 출신 세터. 공격수가 어디에 서 있든 정확히 그 자리로 공을 띄우는 감각을 가졌다. 토스가 좋으면 팀 전체가 기운이 난다.',
      desc: '핀포인트 · 큐어 토스', mul: { speed: 1.04, jump: 1.04, reach: 1.03, power: 1.0 }, def: 108,
      traits: [
        { id: 'farset', active: true, name: '천방지축', desc: '켜 두면 네트에서 멀리 떨어진 곳으로 토스한다.' },
        { id: 'curetoss', name: '큐어 토스', desc: '토스할 때 50% 확률로 <b>팀 체력</b>을 회복한다.' },
      ], bt: ['def', 'jump'], look: { hair: ['short', '#d7a24a'], skin: 0 } },
    { id: 11, name: '이영섭', role: 0, grade: 'S', cm: 169, pers: '완벽주의', num: 15, bday: '5월 5일', motto: '빛은 드러내지 않아도 빛난다',
      quote: '"특별한 기술? 그냥 세게, 높이 치면 돼."', story: '한국 최고의 윙스파이커. 이렇다 할 특수 기술 없이 타고난 신체 능력만으로 코트를 강타한다.',
      desc: '압도적인 신체 능력', mul: { speed: 1.08, jump: 1.1, reach: 1.04, power: 1.16 }, def: 108,
      traits: [
        { id: 'jingwang', name: '진광불휘', desc: '압도적인 신체 능력만으로 코트를 지배한다.' },
      ], bt: ['power', 'jump'], look: { hair: ['spiky', '#0e0e12'], skin: 1 } },
    { id: 12, name: '홍시', role: 0, grade: 'S', cm: 166, pers: '맹렬', num: 2, bday: '8월 15일', motto: '호랑이는 사냥감을 놓치지 않는다',
      quote: '"한 번 물면 끝까지 간다."', story: '중국 리그 득점왕 출신 윙스파이커. 강타를 받아 낸 상대를 끝까지 노리는 집요함으로 "맹호"라 불린다. 붉은 머리띠가 트레이드마크.',
      desc: '맹호 · 집요한 강타', mul: { speed: 1.05, jump: 1.07, reach: 1.03, power: 1.13 }, def: 102,
      traits: [
        { id: 'tiger', name: '호랑이 발톱', desc: '스파이크를 받은 상대에게 <b>발톱 자국</b>을 남긴다. 자국이 있는 선수는 홍시의 다음 공격을 받아 내지 못한다.' },
        { id: 'roar', name: '어흥', desc: '경기 첫 서브 때 울부짖어 상대 팀을 <b>기죽음</b> 상태로 만든다.' },
        { id: 'tigerfang', name: '맹호', desc: '상대 팀에서 <b>수비력</b>이 가장 낮은 선수에게 자국이 있으면 공격력과 점프력이 오른다.' },
      ], bt: ['power', 'speed'], look: { hair: ['short', '#0f0c0c'], skin: 1, band: '#e0262e', wrist: '#f2c230' } },
    // ---- A 등급 ----
    { id: 13, name: '류하준', role: 0, grade: 'A+', cm: 188, pers: '승부욕', num: 17, bday: '6월 12일', motto: '다음 점수도 내 거야', quote: '"한 번 더 올려 줘."', story: '대학 리그 득점 1위의 윙스파이커. 정면 강타를 좋아한다.',
      desc: '강타', mul: { speed: 1.04, jump: 1.06, reach: 1.02, power: 1.09 }, def: 102,
      traits: [{ id: 'smash', name: '강타', v: 0.06, desc: '<b>PERFECT</b> 스파이크의 공 속도가 빨라진다.' }], bt: ['power', 'jump'], look: { hair: ['spiky', '#2a1c16'], skin: 1 } },
    { id: 14, name: '오카다 하루', role: 0, grade: 'A', cm: 183, pers: '끈기', num: 15, bday: '3월 3일', motto: '지금부터가 진짜', quote: '"아직 안 끝났어!"', story: '일본에서 온 윙스파이커. 몰릴수록 더 세게 때린다.',
      desc: '투지', mul: { speed: 1.05, jump: 1.05, reach: 1.0, power: 1.07 }, def: 104,
      traits: [{ id: 'fury', active: true, name: '투지', desc: '발동하면 15초 동안 스파이크 공 속도가 8% 빨라진다. 대기 25초.' }], bt: ['speed', 'power'], look: { hair: ['short', '#3a2a50'], skin: 2 } },
    { id: 15, name: '마티아스 쾰러', role: 1, grade: 'A', cm: 199, pers: '묵묵', num: 16, bday: '9월 9일', motto: '손을 높이', quote: '"막으면 그만이야."', story: '독일 출신 미들블로커. 말없이 네트 앞을 지킨다.',
      desc: '철벽', mul: { speed: 1.0, jump: 1.05, reach: 1.05, power: 1.04 }, def: 100,
      traits: [{ id: 'wall', name: '철벽', v: 0.1, desc: '<b>블로킹</b> 범위가 넓어진다.' }], bt: ['reach', 'def'], look: { hair: ['short', '#121010'], skin: 1, wrist: '#e0262e' } },
    { id: 16, name: '제이슨 포터', role: 1, grade: 'A-', cm: 201, pers: '유쾌', num: 33, bday: '11월 11일', motto: 'Let\'s go!', quote: '"다들 힘내! 내가 있잖아!"', story: '미국 출신 미들블로커. 큰 목소리로 팀 분위기를 띄운다.',
      desc: '응원', mul: { speed: 1.01, jump: 1.04, reach: 1.05, power: 1.03 }, def: 100,
      traits: [{ id: 'cheer', active: true, name: '응원', desc: '발동하면 팀 체력을 30 회복한다. 대기 35초.' }], bt: ['reach', 'power'], look: { hair: ['short', '#8a5a32'], skin: 3 } },
    { id: 17, name: '사토 미유', role: 2, grade: 'A', cm: 170, pers: '차분', num: 6, bday: '5월 20일', motto: '한 번에 딱', quote: '"거기, 딱 거기야."', story: '일본 출신 세터. 토스 높이가 늘 일정하다.',
      desc: '정밀 토스', mul: { speed: 1.03, jump: 1.03, reach: 1.01, power: 1.0 }, def: 106,
      traits: [{ id: 'precise', name: '정밀 토스', v: 0.3, desc: '<b>토스</b>가 더 정확해진다.' }], bt: ['def', 'jump'], look: { hair: ['bob', '#1c1c28'], skin: 2 } },
    { id: 18, name: '한소율', role: 2, grade: 'A+', cm: 174, pers: '리더', num: 13, bday: '12월 1일', motto: '하나만 생각해', quote: '"지금 이 공에만 집중."', story: '한국 대표 후보 세터. 작전 지시가 정확하다.',
      desc: '집중', mul: { speed: 1.05, jump: 1.04, reach: 1.02, power: 1.0 }, def: 110,
      traits: [{ id: 'second', active: true, name: '집중', desc: '발동하면 15초 동안 팀 수비력이 12 오른다. 대기 25초.' }], bt: ['def', 'speed'], look: { hair: ['pony', '#151218'], skin: 1 } },
    // ---- B 등급 ----
    { id: 19, name: '마테오 리버스', role: 0, grade: 'B+', cm: 186, pers: '자신감', num: 23, bday: '8월 8일', motto: 'Serve first.', quote: '"서브로 끝내 볼까?"', story: '미국 출신 윙스파이커. 서브가 특기다.',
      desc: '강서브', mul: { speed: 1.03, jump: 1.03, reach: 1.01, power: 1.05 }, def: 100,
      traits: [{ id: 'serveup', name: '강서브', desc: '<b>서브</b>의 공 속도가 빨라진다.' }], bt: ['power', 'speed'], look: { hair: ['short', '#5a3a26'], skin: 4 } },
    { id: 20, name: '아르준 메타', role: 0, grade: 'B', cm: 181, pers: '성실', num: 18, bday: '4월 14일', motto: '연습은 거짓말을 안 한다', quote: '"한 번 더."', story: '인도 출신 윙스파이커. 특별한 기술은 없지만 꾸준하다.',
      desc: '안정적인 공격', mul: { speed: 1.02, jump: 1.02, reach: 1.0, power: 1.03 }, def: 102, traits: [], bt: ['power', 'def'], look: { hair: ['short', '#141010'], skin: 1 } },
    { id: 21, name: '이준서', role: 1, grade: 'B', cm: 194, pers: '든든', num: 19, bday: '10월 21일', motto: '같이 버티자', quote: '"숨 한 번 고르고 가자."', story: '한국 출신 미들블로커. 팀원을 잘 챙긴다.',
      desc: '응원', mul: { speed: 1.0, jump: 1.02, reach: 1.03, power: 1.01 }, def: 100,
      traits: [{ id: 'cheer', active: true, name: '응원', desc: '발동하면 팀 체력을 30 회복한다. 대기 35초.' }], bt: ['reach', 'def'], look: { hair: ['short', '#20181a'], skin: 0 } },
    { id: 22, name: '모리 다이치', role: 1, grade: 'B-', cm: 192, pers: '느긋', num: 20, bday: '2월 22일', motto: '천천히, 확실하게', quote: '"서두를 거 없어."', story: '일본 출신 미들블로커. 큰 키가 장점이다.',
      desc: '큰 키', mul: { speed: 0.99, jump: 1.01, reach: 1.03, power: 1.0 }, def: 98, traits: [], bt: ['reach', 'jump'], look: { hair: ['spiky', '#2c2433'], skin: 2 } },
    { id: 23, name: '린 응우옌', role: 2, grade: 'B+', cm: 169, pers: '민첩', num: 2, bday: '6월 6일', motto: '떨어뜨리지 않아', quote: '"내가 받을게!"', story: '베트남 출신 세터. 수비 범위가 넓다.',
      desc: '수비 달인', mul: { speed: 1.04, jump: 1.01, reach: 0.99, power: 1.0 }, def: 106,
      traits: [{ id: 'guard', name: '수비 달인', v: 0.15, desc: '리시브할 때 <b>팀 체력</b>이 덜 줄어든다.' }], bt: ['def', 'speed'], look: { hair: ['bob', '#100c0c'], skin: 1, band: '#e0262e' } },
    { id: 24, name: '노아 밀러', role: 2, grade: 'B-', cm: 180, pers: '침착', num: 12, bday: '3월 30일', motto: 'Keep it simple.', quote: '"평범하게, 정확하게."', story: '미국 출신 세터. 무난한 토스를 올린다.',
      desc: '무난한 토스', mul: { speed: 1.01, jump: 1.01, reach: 1.01, power: 1.0 }, def: 102, traits: [], bt: ['def', 'jump'], look: { hair: ['short', '#b57a3a'], skin: 0 } },
    // ---- S+ 비스트 ----
    { id: 25, name: '라울', role: 0, grade: 'S+', cm: 192, pers: '야수', num: 4, bday: '1월 4일', motto: '짓밟히느니 짓밟으며 살아가라.',
      quote: '"짓이겨주지."', story: '세계 5대 스파이커 중 한 명. 압도적인 파워로 상대를 찍어누른다. 단순히 힘이 좋을 뿐만 아니라 볼 컨트롤 또한 무서울 정도로 뛰어나 사이드 라인에 대포 같은 서브를 망설임 없이 꽂아 넣는다. 한때 5대 리그를 통틀어 역대 최고 이적료를 기록하고, 개인 수상 기록을 갈아치우며 전 세계 팬들의 이목을 집중시켰다. 당시 그는 5대 리그 MVP를 모두 차지하겠다고 선언한 뒤 팀을 옮겨 빅토르와 우승 경쟁을 펼쳤다. 하지만 모종의 사건으로 큰 소동을 일으켜 징계를 받았고, 이후 팬텀 리그에서 재기를 노리고 있다.',
      desc: '비스트 스파이크 · 관통', mul: { speed: 1.08, jump: 1.12, reach: 1.04, power: 1.18 }, def: 100, // 손끝 최고 높이 약 3.95 m(간신히 4 m)
      traits: [
        { id: 'beast', name: '비스트 스파이커', desc: '공중에서도 게이지가 이어서 찬다. 공의 세기는 <b>게이지</b>로만 정해진다.' },
        { id: 'frontcharge', name: '프론트 차징', desc: '게이지를 <b>90%</b> 이상 채우고 앞으로 달리며 스파이크하면 블로킹을 관통한다.' },
        { id: 'backcharge', name: '백차징', desc: '공중에서 <b>뒤쪽</b>을 눌러 게이지를 채운다. 90% 이상 채워 때리면 받은 상대가 공을 크게 튕겨 낸다.' },
        { id: 'zone', name: '사냥 구역', desc: '스파이크가 떨어질 구역이 표시된다. <b>빨간색</b>은 블로킹할 수 없고, <b>보라색</b>은 블로킹할 수 있다.' },
        { id: 'firstimpact', name: '퍼스트 임팩트', desc: '경기에서 처음으로 <b>게이지를 가득 채운</b> 스파이크는 아무도 받아 낼 수 없다.' },
        { id: 'darknight', name: '암야', desc: '지고 있으면 점수 차만큼 강해진다. 최대 <b>10점</b>까지 중첩된다.' },
        { id: 'fang', name: '비스트 팽', desc: '더 넓은 범위의 공을 스파이크할 수 있다.' },
        { id: 'pounce', name: '와일드 파운스', desc: '네트 쪽으로 달리면 게이지가 차고 점점 빨라진다. 빠를수록 <b>높이</b> 뛴다.' },
        { id: 'longtoss', name: '긴 서브 토스', desc: '<b>서브 토스</b>를 더 높이 올릴 수 있다.' },
        { id: 'lowstrike', name: '로우 스트라이크', desc: '<b>타점</b>이 낮을수록 스파이크가 빨라진다.' },
        { id: 'sp_raul', name: '야수의 다리', desc: '<b>점프력</b>이 20 오른다.' },
      ], bt: ['power', 'jump'], look: { hair: ['swept', '#cfd2d8'], skin: 2 } },
    // ---- S+ 태풍 ----
    { id: 26, name: '서사라', role: 0, grade: 'S+', cm: 180, pers: '질풍', num: 2, bday: '1월 5일', motto: '세게 쳐봤자 2점 안 나온다.',
      quote: '"뒤는 내게 맡겨."', story: '세계 5대 스파이커. 시우와 함께 경기를 치르기 위해 실력을 숨겨왔던 그녀가 마침내 본래의 실력을 드러냈다. 평소에는 상냥하지만, 시합이 시작되면 누구보다 뛰어난 실력을 보여주는 외유내강 소녀. 그녀는 미성년자의 나이로 아메리카 대륙을 중심으로 한 글로벌 배구 프로리그 LOV(League One Volleyball)에 데뷔했고, 데뷔와 동시에 팀을 우승으로 이끌었다. 이후, 연달아 MVP를 차지하며 마지막 5대 스파이커로 등극하였다. 새로운 슈퍼스타의 탄생으로 인해 세계는 지금 들끓고 있다.',
      desc: '태풍 · 돌풍 이동 · 공중 정지', mul: { speed: 1.2, jump: 1.2, reach: 0.95, power: 1.1 }, def: 100,
      traits: [
        { id: 'typhoon', active: true, name: '태풍', desc: '발동하면 잠시 동안 더 높이 뛰고 <b>공 속도</b>가 빨라진다. 직접 득점하면 지속시간이 늘어난다.' },
        { id: 'gust', name: '돌풍', desc: '<b>스파이크 버튼</b>을 누르면 공을 향해 돌진하고, 떼면 날아오른다. 멀리서 돌진할수록 높이 뛴다.' },
        { id: 'coldwind', name: '칼바람', desc: '공중에서 <b>스파이크 버튼</b>을 누르면 천천히 떨어지고, 떼면 때린다. 태풍 중에는 서브 때도 쓸 수 있고, 떨어질 곳을 고른다. 멀수록 <b>위력</b>이 커진다.' },
        { id: 'lash', name: '템페스트 래시', desc: '더 넓은 범위의 공을 스파이크할 수 있다.' },
        { id: 'stormeve', name: '폭풍전야', desc: '<b>돌풍</b>으로 뛰어오르면 상대 팀이 잠시 느려진다.' },
        { id: 'sp_sara', name: '바람길', desc: '<b>스피드</b>가 40, <b>공격력</b>이 10 오른다. 블로킹도 더 높이 뛴다.' },
      ], bt: ['speed', 'power'], btHi: ['speed', 'jump'], look: { hair: ['twin', '#141218'], skin: 0 } },
    { id: 27, name: '남재현', role: 0, grade: 'S', cm: 193, pers: '노력파', num: 10, bday: '12월 31일', motto: '쉬지 않고 움직인다.',
      quote: '"끝까지 따라간다."', story: '쉬지 않고 코트를 누비는 윙스파이커. 지칠수록 오히려 더 강해진다.',
      desc: '의지 · 파워 백어택', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'will', name: '의지', desc: '팀 체력이 <b>30%</b>보다 적으면 모든 능력치가 오른다.' },
        { id: 'powerback', v: 5, fail: 0, name: '파워 백어택', desc: '<b>어택 라인</b> 뒤에서 스파이크하면 공이 빨라진다.' },
      ], bt: ['power', 'jump'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 28, name: '한설화', role: 2, grade: 'S', cm: 190, pers: '냉철', num: 2, bday: '5월 1일', motto: '생각한 대로 움직인다.',
      quote: '"이번엔 내가 끝낸다."', story: '공격수 출신 세터. 토스하는 척하다가 직접 때려 넣는 기습이 주무기다.',
      desc: '기습', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'ambush', active: true, name: '기습', desc: '발동하면 10초 동안 토스 대신 <b>스파이크</b>한다.' },
      ], bt: ['speed', 'power'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 29, name: '오아시스', role: 0, grade: 'S', cm: 183, pers: '자유', num: 24, bday: '8월 7일', motto: '해가 뜨면 강해진다.',
      quote: '"즐기자, 그게 배구잖아."', story: '비치발리볼 출신 윙스파이커. 경기가 길어질수록 몸이 풀린다.',
      desc: '일출', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'sunrise', name: '일출', desc: '상대가 득점할수록 강해진다. <b>정오</b>에 가장 강하고, <b>일몰</b>이 오면 거의 뛰지 못한다.' },
      ], bt: ['power', 'speed'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 30, name: '아티스', role: 1, grade: 'S', cm: 218, pers: '과묵', num: 13, bday: '2월 18일', motto: '실패는 없다.',
      quote: '"...좋아, 와 봐."', story: '키 218 cm의 거구 미들블로커. 몸놀림은 느리지만 신체 능력이 압도적이다.',
      desc: '이안류', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'riptide', name: '이안류', desc: '넘어진 뒤 <b>천천히</b> 일어난다.' },
      ], bt: ['reach', 'power'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 31, name: '리시아', role: 2, grade: 'S', cm: 158, pers: '명랑', num: 24, bday: '4월 28일', motto: '즐겁게 뛰자.',
      quote: '"서브는 하늘 높이!"', story: '작은 키의 세터. 가끔 하늘 높이 솟구치는 강력한 서브를 넣는다.',
      desc: '하늘 서브 · 해 토스', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'skyserve', name: '하늘 서브', desc: '가끔 공을 하늘 높이 올려 상대 코트 앞쪽에 내리꽂는다. 받은 상대는 <b>기죽음</b> 상태가 된다.' },
        { id: 'suntoss', active: true, name: '해 토스', desc: '발동하면 잠시 동안 토스에 햇빛이 깃든다. 루카스가 때리면 <b>헬리오스</b>가 더 강해진다.' },
        { id: 'sunheal', name: '햇살 충전', desc: '리시아의 토스로 루카스가 득점하면, <b>플레어</b>로 줄어든 능력치가 회복된다.' },
      ], bt: ['def', 'speed'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 32, name: '상현', role: 1, grade: 'S', cm: 188, pers: '쇼맨', num: 7, bday: '4월 1일', motto: '남들처럼 해서는 안 된다.',
      quote: '"하이라이트 장면, 지금이야."', story: '코트 위의 스타 미들블로커. 순간 팀 전체의 분위기를 끌어올린다.',
      desc: '하이라이트', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'highlight', active: true, name: '하이라이트', desc: '발동하면 5초 동안 <b>팀 전체</b>의 모든 능력치가 오른다.' },
      ], bt: ['power', 'jump'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 33, name: '이사벨', role: 0, grade: 'S', cm: 173, pers: '승부사', num: 1, bday: '2월 4일', motto: '받아 내고 되갚는다.',
      quote: '"멋진 스파이크, 고마워."', story: '수비의 달인 윙스파이커. 상대 강타를 받아 낸 힘을 그대로 되돌려 준다.',
      desc: '패링', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'parry', name: '패링', desc: '상대 스파이크를 받으면 <b>패링 스택</b>이 쌓인다. 스택만큼 다음 공격이 강해진다.' },
      ], bt: ['def', 'power'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 34, name: 'NN', role: 2, grade: 'S', cm: 181, pers: '괴짜', num: 0, bday: '?', motto: '?',
      quote: '"...거기 서 봐."', story: '전설로 불리는 세터. 코트의 정해 둔 지점으로 아주 빠른 토스를 꽂는다.',
      desc: '저격', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'snipe', name: '저격', desc: '공격수가 <b>표시된 지점</b>에 서 있으면 아주 빠르게 토스한다.' },
      ], bt: ['speed', 'def'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 35, name: '로베르토', role: 1, grade: 'S', cm: 206, pers: '우직', num: 2, bday: '6월 2일', motto: '근육은 배신하지 않는다.',
      quote: '"오늘은 여기서 막는다."', story: '전신이 근육인 미들블로커. 블로킹이 통할수록 몸이 달아오른다.',
      desc: '갑옷', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'armor', name: '갑옷', desc: '블로킹에 공이 닿을 때마다 <b>에너지</b>가 쌓여 강해진다. 실점하면 조금 줄어든다.' },
      ], bt: ['power', 'def'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 36, name: '레온', role: 0, grade: 'S-', cm: 196, pers: '오만', num: 3, bday: '3월 17일', motto: '강할수록 더 강해진다.',
      quote: '"운이 필요하겠지?"', story: '멀리서 때릴수록 강해지는 윙스파이커.',
      desc: '프라이드', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'pride', name: '프라이드', desc: '네트에서 <b>멀리</b> 떨어질수록 스파이크가 빨라진다.' },
      ], bt: ['power', 'reach'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 37, name: '무영', role: 2, grade: 'S', cm: 186, pers: '침착', num: 9, bday: '2월 1일', motto: '차분히 최선의 수를.',
      quote: '"괜찮습니다, 맡겨 두세요."', story: '수비에 강한 세터. 직접 받아 낸 뒤에는 팀 전체의 수비가 단단해진다.',
      desc: '보호', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'guardian', name: '보호', desc: '무영이 리시브하면 <b>보호막</b>이 생긴다. 다음에 공을 받는 동료는 반드시 성공한다.' },
      ], bt: ['def', 'jump'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 38, name: '한라', role: 1, grade: 'S', cm: 182, pers: '의리', num: 7, bday: '7월 28일', motto: '강할수록 다정하게.',
      quote: '"한 수 배우겠소."', story: '수비력이 뛰어난 미들블로커. 리시브 범위가 넓고 빠르다.',
      desc: '태양 리시브', mul: { speed: 1.05, jump: 1.05, reach: 1.03, power: 1.08 }, def: 105,
      traits: [
        { id: 'sunheart', name: '태양의 마음', desc: '팀의 <b>기죽음</b> 확률이 절반으로 줄어든다.' },
        { id: 'sunrecv', name: '태양 리시브', desc: '더 넓은 범위의 공을 받고, <b>후방 수비</b>를 혼자 책임진다.' },
      ], bt: ['def', 'speed'], look: { hair: ['short', '#222'], skin: 0 } },
    // ---- 신규: 몰입·기죽음 상태와 함께 ----
    // 컨디션(원작 가이드): 흥분·방심·몰입·기죽음 — 시간이 지나면 원래대로(서브 대기 중엔 시간이 안 흐름)
    { id: 39, name: '소담', role: 2, grade: 'S-', cm: 146, pers: '수줍음', num: 8, bday: '7월 29일', motto: '작아도 끝까지 해낸다.',
      quote: '"제가… 올려 볼게요!"', story: '무술보다 배구가 좋아 진로를 바꾼 작은 세터. 공격수가 어디에 있든 정확하게 토스한다.',
      desc: '해바라기 토스 · 희망의 빛', mul: { speed: 1.04, jump: 1.0, reach: 1.0, power: 1.0 }, def: 106,
      traits: [
        { id: 'sunflower', active: true, name: '해바라기', desc: '켜 두면 공격수가 <b>서 있는 자리</b>로 토스한다. 멀수록 높게 올린다.' },
        { id: 'hope', name: '희망의 빛', desc: '실점할 때 낮은 확률로 팀 전체가 <b>몰입</b> 상태가 된다.' },
      ], bt: ['def', 'speed'], look: { hair: ['bob', '#222'], skin: 0 } },
    { id: 40, name: '클라이드', role: 1, grade: 'S-', cm: 173, pers: '마이페이스', num: 35, bday: '8월 8일', motto: '고양이가 있으면 다 괜찮아.',
      quote: '"나비야, 가자."', story: '고양이와 늘 함께 다니는 미들블로커. 말수가 적고 자기 속도대로 움직이지만, 기가 죽은 팀원 곁으로 고양이를 보내 슬쩍 분위기를 바꿔 놓는다.',
      desc: '고양이 나비 · 팀 체력 +15%', mul: { speed: 1.03, jump: 1.03, reach: 1.0, power: 1.04 }, def: 104,
      traits: [
        { id: 'butterfly', name: '나비', desc: '고양이 나비가 <b>기죽음</b> 상태를 <b>몰입</b> 상태로 바꿔 준다. 팀 체력도 늘어난다.' },
      ], bt: ['reach', 'def'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 41, name: '타니아', role: 2, grade: 'S-', cm: 167, pers: '자기중심', num: 9, bday: '10월 28일', motto: '내 박자가 정답이야.',
      quote: '"내 토스, 따라올 수 있겠어?"', story: '빠른 토스를 고집하는 세터. 동료가 따라오든 말든 자기 박자대로 올리는 탓에 처음 맞춰 보는 공격수는 늘 당황한다. 대신 그 박자를 따라잡으면 누구보다 무거운 스파이크가 나온다.',
      desc: '스피드 토스(어려움)', mul: { speed: 1.04, jump: 1.02, reach: 1.0, power: 1.0 }, def: 104,
      traits: [
        { id: 'speedtoss', name: '스피드 토스', desc: '토스가 빠르게 떨어진다. 빨리 떨어질 때 때릴수록 <b>공 속도</b>가 빨라진다.' },
      ], bt: ['speed', 'def'], look: { hair: ['pony', '#222'], skin: 0 } },
    { id: 42, name: '제니', role: 0, grade: 'S', cm: 172, pers: '열정', num: 13, bday: '5월 15일', motto: '더 멀리, 더 높이.',
      quote: '"아무도 못 닿는 곳까지 올라갈 거야."', story: '어린 시절 부상을 딛고 돌아온 리그 최연소 스파이커. 기분에 따라 경기력이 크게 흔들리지만, 한번 불이 붙으면 누구보다 높이 뛴다.',
      desc: '이카로스의 날개 · 수직 스파이크', mul: { speed: 1.0, jump: 1.06, reach: 1.0, power: 1.04 }, def: 106,
      traits: [
        { id: 'icarus', name: '이카로스의 날개', desc: '<b>최고 타점</b>을 새로 쓸 때마다 더 높이 뛸 수 있다. 기록을 깬 공은 더 빠르다.' },
        { id: 'burnship', name: 'Burn the Ship', desc: '페인트 대신 네트 바로 뒤로 <b>수직 스파이크</b>를 내리꽂는다.' },
        { id: 'charge', name: '충전', desc: '점프 버튼을 눌러 게이지를 채운다. <b>빛나는 구역</b>에서 뗄수록 높이 뛴다.' },
      ], bt: ['jump', 'power'], look: { hair: ['side', '#222'], skin: 0 } },
    { id: 43, name: '엘리오', role: 2, grade: 'S', cm: 182, pers: '쇼맨', num: 7, bday: '6월 6일', motto: '보는 사람이 즐거워야 진짜다.',
      quote: '"관중이 원하는 걸 보여 줘야지."', story: '한때 이름난 팀에서 뛰다 밀려난 세터. 쇼맨십과 팬서비스로 인기가 많고, 스스로는 속물이라 말하지만 뒤에서는 동료들을 꼼꼼히 챙긴다.',
      desc: '심연의 토스 · 하이브리드 서브', mul: { speed: 1.02, jump: 1.05, reach: 1.02, power: 1.05 }, def: 108,
      traits: [
        { id: 'abyss', name: '심연의 토스', desc: '엘리오의 토스를 <b>가파르게</b> 내리꽂을수록 공이 빨라진다.' },
        { id: 'hybrid', name: '하이브리드 플로터 서브', desc: '스파이크 서브 자세에서 가끔 <b>플로터 서브</b>를 넣는다. 슬라이딩으로 받으면 공이 튕겨 나간다.' },
      ], bt: ['power', 'def'], look: { hair: ['swept', '#222'], skin: 0 } },
    { id: 44, name: '제로', role: 2, grade: 'S', cm: 180, pers: '천재', num: 7, bday: '4월 1일', motto: '같은 실수는 두 번 하지 않는다.',
      quote: '"주인공은 이 토스를 때리는 사람이야."', story: '중학생 시절 "천재 세터"로 불리며 어느 포지션이든 잘할 거란 평을 들었다. 해외 활동을 위해 스스로 지은 이름을 쓰며, 결정적인 순간에는 공격수에게 무대를 만들어 주는 토스를 올린다.',
      desc: '스포트라이트 토스', mul: { speed: 1.04, jump: 1.05, reach: 1.02, power: 1.04 }, def: 108,
      traits: [
        { id: 'spot', active: true, name: '스포트라이트 토스', desc: '발동하면 잠시 동안 <b>빛나는 토스</b>를 올린다. 때리면 강력하지만, 놓치면 기죽음 상태가 된다.' },
      ], bt: ['def', 'jump'], look: { hair: ['curly', '#222'], skin: 0 } },
    { id: 45, name: '루카스', role: 0, grade: 'S+', cm: 183, pers: '나르시시스트', num: 24, bday: '8월 7일', motto: '팬이 있는 곳이 나의 무대!',
      quote: '"시키는 대로만 해서야 슈퍼스타라고 할 수 있겠어?"', story: '팬텀 리그 최강의 스파이커. 타고난 센스와 재능으로 무슨 일이든 평균 이상으로 해낸다. 자기중심적이고, 나르시시즘이 강하지만, 그만큼 슈퍼스타로서의 책임감도 확고하다. 팬텀 리그에서의 마지막 경기를 앞두고, 우연히 상현의 태블릿을 엿본 적 있다. 루카스는 그 안에는 수없이 지우고 다시 써 내려간 메모를 발견한다. 그리고 마지막 줄에 적힌 단어 ‘오아시스’를 본 순간, 이름에 담긴 의미를 단숨에 파악하곤, 이를 자신의 예명으로 삼는다.',
      desc: '헬리오스 · 플레어', mul: { speed: 1.04, jump: 1.06, reach: 1.02, power: 1.1 }, def: 112,
      traits: [
        { id: 'helios', name: '헬리오스', desc: '공중에서 <b>스파이크 버튼</b>을 누르면 노란 선을 따라 날아든다. 선의 <b>가운데</b>로 때릴수록 강하다.' },
        { id: 'flare', active: true, name: '플레어', desc: '발동하면 잠시 동안 모든 능력치가 크게 오른다. 대신 쓸 때마다 <b>평소 능력치</b>가 조금씩 줄어든다.' },
        { id: 'sunspot', name: '흑점 폭발', desc: '가끔 <b>흑점</b>이 폭발해 훨씬 강한 스파이크가 나간다.' },
        { id: 'longtoss', name: '긴 서브 토스', desc: '<b>서브 토스</b>를 더 높이 올릴 수 있다.' },
        { id: 'brave', name: '용맹한 심장', desc: '<b>기죽음</b> 상태 대신 <b>몰입</b> 상태가 된다.' },
        { id: 'sp_lucas', name: '태양의 활주로', desc: '<b>어택 라인</b> 뒤에서 뛰면 훨씬 오래 떠 있는다. 라인을 넘어서 뛰면 공격력이 떨어진다.' },
      ], bt: ['power', 'jump'], look: { hair: ['messy', '#222'], skin: 0 } },
    { id: 46, name: '류현', role: 0, grade: 'S+', cm: 191, pers: '수호자', num: 3, bday: '10월 3일', motto: '흔들려도 꺾이지 않는다',
      quote: '"선림을 지키겠어."', story: '선림고의 학생회장이자 전통 무술 \'선림\'의 대제자. 어린 시절 선림의 문주에게 주어져 그의 수제자로 길러졌다. 문주의 유지를 이어 선림의 무술을 계승하고자 하지만, 배구를 향한 마음이 자꾸만 커져 고민이다. 오랜 무술 수련 덕분에 그는 어떤 자세에서도 강력한 스파이크를 꽂아 넣는다. 배구를 오래 쉬었음에도 그의 스파이크는 여전히 돌처럼 묵직하다.',
      desc: '청룡 · 탑스핀 페인트 · 비상', mul: { speed: 1.03, jump: 1.06, reach: 1.03, power: 1.1 }, def: 112,
      condTend: { 2: 0.6, 3: 0.3, 1: 1.5, '-1': 0.6 }, // 컨디션 성향: 흥분↓ 방심↓↓ 몰입↑↑(오래감) 기죽음↓
      traits: [
        { id: 'dragon', name: '청룡', desc: '공중에서 <b>스파이크 버튼</b>을 누르면 멈춘 채 기를 모은다. 오래 모을수록 강하고, 끝까지 모으면 슬라이딩으로도 받을 수 없다.' },
        { id: 'topfeint', name: '탑스핀 페인트', desc: '<b>페인트</b>가 훨씬 빨리 떨어진다.' },
        { id: 'soar', name: '비상', desc: '<b>공중</b>에서 더 빠르게 움직인다.' },
        { id: 'sp_ryu', name: '용의 심장', desc: '<b>공격력</b>이 20 오른다.' },
      ], bt: ['power', 'jump'], look: { hair: ['messy', '#222'], skin: 0 } },
    { id: 47, name: '마윤석', role: 0, grade: 'S-', cm: 172, pers: '발암캐', num: 1, bday: '2월 14일', motto: '잘 사는 것이 최고의 복수다!',
      quote: '"적당히 봐주면서 할 테니까, 열심히 해 봐!"', story: '세계 5대 스파이커라고 우기며 자강고에서 청춘을 즐기는 중이라는 스파이커. 어딘가 불쌍하고 멍청해 보이지만, 배구 실력만큼은 진짜다.',
      desc: '상대 방심 유발 · 날카로운 페인트', mul: { speed: 1.02, jump: 1.02, reach: 1.0, power: 1.02 }, def: 104,
      traits: [
        { id: 'yunseok', name: '마윤석', desc: '상대 팀이 <b>방심</b>할 확률이 두 배가 된다. 페인트도 더 빨리 떨어진다.' },
      ], bt: ['power', 'speed'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 48, name: '마이크', role: 1, grade: 'S', cm: 200, pers: '열혈', num: 7, bday: '11월 11일', motto: '땀은 정직하다!',
      quote: '"준비됐지, 데이브?"', story: '쌍둥이 동생 데이브와 함께 산장을 운영한다. 허리에 타이어를 매달고 달리는 과격한 단련법으로 유명하다. 머리숱은 없지만 구레나룻만큼은 누구보다 빽빽하다.',
      desc: '타이어 — 충격이 쌓이면 각성', mul: { speed: 1.02, jump: 1.04, reach: 1.04, power: 1.06 }, def: 108,
      traits: [
        { id: 'tire', name: '타이어', desc: '허리에 타이어를 매고 뛴다. 강한 공을 받다 보면 <b>타이어</b>가 끊어지고, 모든 능력치가 오른다.' },
      ], bt: ['power', 'reach'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 49, name: '데이브', role: 0, grade: 'S', cm: 198, pers: '근육', num: 3, bday: '11월 11일', motto: '근육은 배신하지 않는다!',
      quote: '"시작하자, 마이크!"', story: '록웰 캠프가 열리는 산장의 공동 주인. 과거 배구 선수였지만 실력보다 멋진 콧수염과 우람한 체격으로 더 유명했다. 신사다운 호인이지만 아이들을 위하는 마음이 지나쳐 가끔 폭주한다.',
      desc: '몸풀기 — 가만히 있으면 푸시업', mul: { speed: 1.0, jump: 1.04, reach: 1.04, power: 1.06 }, def: 108,
      traits: [
        { id: 'pushup', name: '몸풀기', desc: '가만히 있으면 <b>푸시업</b>을 한다. 많이 할수록 강해진다.' },
      ], bt: ['power', 'def'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 50, name: '시무라', role: 2, grade: 'A+', cm: 176, pers: '침착', num: 2, bday: '', motto: '',
      quote: '"토스는 맡겨."', story: '발렌티아 스파이크스의 세터. 화려하진 않아도 실수가 적은 안정적인 토스를 올린다.',
      desc: '안정적인 세터', mul: { speed: 1.02, jump: 1.0, reach: 1.0, power: 1.0 }, def: 100, traits: [], bt: ['def', 'speed'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 51, name: '하리', role: 1, grade: 'S', cm: 174, pers: '과묵', num: 21, bday: '12월 22일', motto: '',
      quote: '"……받을게."', story: '말수가 적고 표정이 잘 변하지 않는 미들블로커. 낡은 손목 보호대만큼은 누가 뭐라 해도 버리지 않는다.',
      desc: '멸화 · 플라워 리시브', mul: { speed: 1.02, jump: 1.04, reach: 1.0, power: 1.05 }, def: 106,
      traits: [
        { id: 'myeol', active: true, name: '멸화', desc: '리시브하면 공을 넘긴 상대에게 <b>표식</b>이 남는다. 발동하면 표식이 있는 상대가 약해진다.' },
        { id: 'flower', name: '플라워 리시브', desc: '<b>수비력</b>과 <b>스피드</b>가 오르고, 더 넓은 범위의 공을 받는다.' },
        { id: 'lightstep', name: '가벼운 움직임', desc: '더 짧고 가볍게 뛰어 <b>속공</b>에 자주 참여한다.' },
        { id: 'solid', name: '솔리드 블로킹', desc: '동료로 뛸 때 <b>블로킹</b> 타이밍이 더 정확하다.' },
      ], bt: ['power', 'jump'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 52, name: '클레르', role: 1, grade: 'S', cm: 193, pers: '천재', num: 5, bday: '2월 2일', motto: '',
      quote: '"MVP는 당연히 나지."', story: '거만할 만큼 자부심이 강하지만 실력도 그만큼 뛰어난 천재 미들블로커. 라이벌에게 번번이 밀려 MVP에 집착한다.',
      desc: '오버드라이브 · 라인 샷', mul: { speed: 1.02, jump: 1.05, reach: 1.0, power: 1.05 }, def: 106,
      traits: [
        { id: 'overdrive', active: true, name: '오버드라이브', desc: '랠리마다 <b>게이지</b>가 찬다. 발동하면 팀 전체가 강해지고, 많이 모을수록 오래간다.' },
        { id: 'nettoss', name: '완벽한 이단 토스', desc: '세터 대신 <b>토스</b>할 때 공을 네트 가까이 올린다.' },
        { id: 'lineshot', name: '라인 샷', desc: '스파이크가 상대 코트 <b>끝</b>을 노린다.' },
        { id: 'solid', name: '솔리드 블로킹', desc: '동료로 뛸 때 <b>블로킹</b> 타이밍이 더 정확하다.' },
      ], bt: ['power', 'jump'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 53, name: '시프', role: 2, grade: 'S', cm: 177, pers: '완벽주의', num: 3, bday: '9월 22일', motto: '',
      quote: '"실수는 용납하지 않아."', story: '냉정하고 침착한 완벽주의자 세터. 속마음은 좀처럼 드러내지 않는다.',
      desc: '글래디우스 월 · 크라운 패스', mul: { speed: 1.02, jump: 1.03, reach: 1.0, power: 1.03 }, def: 108,
      traits: [
        { id: 'gladius', active: true, name: '글래디우스 월', desc: '발동하면 <b>팀 체력</b>을 회복하고, 12초 동안 공격력에 비례해 <b>수비력</b>이 오른다.' },
        { id: 'crown', name: '크라운 패스', desc: '<b>공격력</b>이 가장 높은 선수에게 토스한다. 자신이 가장 높으면 직접 공격한다.' },
      ], bt: ['def', 'power'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 54, name: '아이리스', role: 2, grade: 'S', cm: 188, pers: '책임감', num: 8, bday: '11월 23일', motto: '',
      quote: '"내 토스에 맞춰 줘."', story: '팀과 구단 사이에서 늘 고생하는 소심한 주장. 하지만 코트 위에서는 공격수에게 양보가 없는 까다로운 세터다.',
      desc: '나침반 토스', mul: { speed: 1.04, jump: 1.05, reach: 1.0, power: 1.05 }, def: 108,
      traits: [
        { id: 'dictator', name: '친절한 독재자', desc: '높은 토스가 빠르게 내려오다가, <b>최고 타점</b>에서 잠시 느려진다.' },
        { id: 'compass', name: '코트 위의 나침반', desc: '토스에 <b>나침반</b>이 생긴다. 바늘이 가리키는 방향으로 때릴수록 스파이크가 강해진다.' },
        { id: 'imperial', active: true, name: '임페리얼 오더', desc: '발동하면 잠시 동안 <b>나침반</b>이 3개 생긴다. 바늘이 겹칠 때 때리면 더 강하다.' },
      ], bt: ['def', 'speed'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 55, name: '크로우', role: 1, grade: 'S-', cm: 190, pers: '예민', num: 16, bday: '7월 7일', motto: '',
      quote: '"신경 거슬리게 하지 마."', story: '신경질적이고 강박적이지만, 믿는 동료에게는 누구보다 든든한 미들블로커.',
      desc: '다크 크로우', mul: { speed: 1.03, jump: 1.04, reach: 1.0, power: 1.05 }, def: 106,
      traits: [
        { id: 'darkcrow', name: '다크 크로우', desc: '스파이크하면 6초 동안 상대 팀의 <b>수비력</b>이 떨어진다.' },
        { id: 'recover', name: '빠른 회복', desc: '점수가 날 때 회복하는 <b>팀 체력</b>이 늘어난다.' },
      ], bt: ['power', 'jump'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 56, name: '정소희', role: 2, grade: 'S', cm: 178, pers: '다정', num: 2, bday: '5월 8일', motto: '',
      quote: '"걱정 마, 멈춰 있는 공처럼 올려 줄게."', story: '어린 나이에 해외에서 팀의 대들보가 된 세터. 활달하고 배려심이 많지만, 겉보기와 달리 외로움을 많이 탄다.',
      desc: '뇌운', mul: { speed: 1.03, jump: 1.02, reach: 1.0, power: 1.02 }, def: 110,
      traits: [
        { id: 'raincloud', active: true, name: '뇌운', desc: '발동하면 잠시 동안 토스에 먹구름이 깃든다. 니시카와가 <b>번개 점프</b>로 때리면 받은 상대가 감전된다.' },
        { id: 'passfeint', name: '허점을 노리는 패스 페인트', desc: '상대가 네트 앞에 몰려 있으면 가끔 토스하는 척 <b>빈자리</b>에 공을 꽂는다.' },
      ], bt: ['def', 'speed'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 57, name: '조민준', role: 0, grade: 'S-', cm: 192, pers: '긍정', num: 4, bday: '2월 29일', motto: '',
      quote: '"앞만 보고 가자!"', story: '중요한 경기마다 불행이 닥치는 불운의 스파이커. 하지만 지나간 일은 훌훌 털어 내고 금방 새로운 도전에 뛰어든다.',
      desc: '블릿츠 스핀', mul: { speed: 1.02, jump: 1.03, reach: 1.0, power: 1.03 }, def: 104,
      traits: [
        { id: 'blitz', name: '블릿츠 스핀', desc: '스파이크가 날아가다 <b>갑자기</b> 아래로 꺾인다.' },
      ], bt: ['power', 'jump'], look: { hair: ['short', '#222'], skin: 0 } },
    { id: 58, name: '백시우', role: 0, grade: 'B', cm: 180, pers: '신중', num: 12, bday: '', motto: '',
      quote: '"아직은… 잘 모르겠어."', story: '대지고 배구부의 윙스파이커. 어릴 때 미국 록웰 캠프에서 누구보다 뛰어난 재능을 인정받았다. 하지만 부모님의 다툼과 커져 가는 부담감에 배구를 놓고 어머니와 한국으로 돌아왔다. 다시 코트에 섰지만, 배구를 진심으로 대하기를 아직 망설인다.',
      desc: '균형 잡힌 스파이커', mul: { speed: 1.03, jump: 1.04, reach: 1.0, power: 1.04 }, def: 106,
      traits: [], bt: ['power', 'speed'], look: { hair: ['short', '#222'], skin: 0 } },
  ];
  // 특성 목록 정리: traits(여러 개) — 옛 캐릭터의 trait 하나도 목록으로. trait = 대표 특성(없으면 null)
  // 생김새 개성: 머리 모양(short 짧은머리·spiky 뻗친·bob 단발·pony 포니테일·long 긴 생머리·twin 양갈래·bun 똥머리·buzz 까까·mohawk 닭벼슬·curly 곱슬·swept 넘긴·side 옆으로 내린 앞머리·messy 부스스·mane 갈기),
  // bw 체격(어깨·팔다리 굵기), sleeve 팔토시 색, padCol 무릎 보호대 색 — 특히 A급 이상은 한눈에 구별되게
  const LOOKS = {
    0: { hair: ['messy', '#b8463a'] }, 1: { hair: ['short', '#2a2230'], bw: 1.05 }, 2: { hair: ['swept', '#3a2a22'] }, 3: { hair: ['spiky', '#1e1a24'], bw: 0.95 },
    6: { rig: 'nishi', hair: ['messy', '#d8b673'], bw: 0.94, shortsCol: '#16161a', trimCol: '#e9e4d6', padCol: '#1c1c22', shoeCol: '#f2f2f6', shoeAccCol: '#c9ccd6',
      pal: { line: '#1a1412', black: '#08080a', skin: '#f6e2d6', skinS: '#dcb5a6', skinF: '#e3c0ae', skinFS: '#c69a88', hairT: '#efc068', hair: '#d29a42', hairD: '#a4662a', hairS: '#8a521f', hairHi: '#f8dc98', shirt: '#1d1c20', shirtL: '#302f35', shirtD: '#121114', shirtHi: '#5b5a63', trim: '#a39a94', stripe: '#d9a04a', stripeE: '#b06f2c', shorts: '#18171b', shortsF: '#101013', shortsHi: '#4a4950', pad: '#343c44', padF: '#242a30', padHi: '#5d6974', shoe: '#333c45', shoeF: '#242b32', shoeD: '#1b2026', shoeDF: '#13171b', sole: '#eceef0', soleF: '#b9bdc2', white: '#f4f4f6', whiteF: '#c8c9ce', sockS: '#c3c6cf' } }, // 니시카와: 짙은 금발, 검은 민소매·검은 반바지(흰 줄), 흰 신발
    7: { rig: 'heesung', hair: ['swept', '#f0c860'], skin: 0, band: null, bw: 1.08, jersey: '#4d5560', sleeveCol: '#f0a028', trimCol: '#f0a028', shortsCol: '#4a525c', padCol: '#2a2e34', wrist: null,
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f8e4de', hair: '#f2cb68', shirt: '#5a6063', a1: '#eda12e', trim: '#8b8788', bot: '#4a5463', pad: '#2c3036', shoe: '#f2f2f4', sole: '#eda12e', mark: '#eda12e', sock: '#f6f5f8' } }, // 김희성: 금발, 회색 티·주황 소매, 회색 반바지(주황 줄)
    8: { rig: 'yama', hair: ['side', '#101016'], skin: 2, wrist: null, sleeve: null, bw: 1.02, hood: '#262d3c', jersey: '#2a3142', longSleeve: '#262d3c', trimCol: '#3a4256', pants: '#6a6f78', shoeCol: '#1e2028', shoeAccCol: '#8a8f98',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f6e4e1', hair: '#1c1b22', shirt: '#e6e8ec', a1: '#34475a', trim: '#8f959c', bot: '#6d756d', shoe: '#26282e', sole: '#d8dade', mark: '#8f959c', sock: '#f6f5f8' } }, // 야마데라: 검은 머리에 남색 후드, 회색 긴 바지
    9: { rig: 'ayeon', hair: ['wavy', '#3b2418'], hairTip: '#5fd36a', skin: 0, bw: 0.9, jersey: '#f4f2f2', jacket: '#8a1f3a', jacketLining: '#f4f4f8', longSleeve: '#8a1f3a', cuff: '#f4f4f8', molecule: '#a0406a', trimCol: '#8a1f3a', shortsCol: '#6a2048', hemCol: '#f4f4f8', padCol: '#2a1a22',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f9ebe2', hair: '#4a3022', h2: '#6cc05c', shirt: '#f5f0f3', a1: '#83283f', a2: '#9a3a68', trim: '#f5f0f3', bot: '#62294e', pad: '#2e2028', shoe: '#f4f2f5', sole: '#83283f', mark: '#83283f' } }, // 아연(일러스트 기준): 끝이 초록인 갈색 웨이브 / 열린 자주색 트레이닝 재킷(흰 줄), 흰 티(자주 옷깃·분자 무늬), 자주 반바지(흰 밑단)
    10: { rig: 'viola', hair: ['twinlong', '#c4a6ee'], ties: '#f28a6a', tiesAt: [[-0.15, -1.05], [-0.85, -0.92]], skin: '#fbeae4', bw: 0.88, jersey: '#f4f2f8', raglan: '#8a78d2', sleeveCol: '#8a78d2', sleeveTrim: '#6e5cbc', chestSide: '#9a88dc', trimCol: '#7a68c8', shortsCol: '#7d70c6', hemCol: '#6a5cb4', padCol: '#2c2640', shoeAccCol: '#e8b84a',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#fbece5', hair: '#c4a8ec', shirt: '#f3f1f7', a1: '#7f6cc6', a2: '#a595e0', a3: '#ec8458', gold: '#e6ad3c', trim: '#7f6cc6', bot: '#7567bb', pad: '#5d4fa0', shoe: '#f5f3fa', sole: '#7f6cc6', mark: '#e6ad3c' } }, // 비올라(일러스트 기준): 연보라 긴 생머리 + 자몽색 끈의 작은 양갈래 / 흰 티에 보라 래글런 소매·옆판, 보라 반바지, 허벅지 금빛 월계수 밴드
    11: { rig: 'youngseop', hair: ['short', '#2c2622'], skin: 0, bw: 1.08, jersey: '#141416', trimCol: '#ee6aa8', shortsCol: '#141416', padCol: '#1c1c22', shoeAccCol: '#ee6aa8',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f9e9e3', hair: '#4a4042', shirt: '#353133', a1: '#ee7fb6', bot: '#2b282a', pad: '#232124', shoe: '#2b282a', sole: '#ee7fb6', mark: '#ee7fb6', sock: '#f6f5f8' } }, // 이영섭: 단정한 짙은 갈색 머리, 검은 유니폼·분홍 줄
    12: { rig: 'hongsi', hair: ['buns', '#ee8a34'], skin: '#f9e6da', band: null, wrist: null, bw: 1.0, hs: 0.85, goggles: '#e8f25a', leaf: true, jersey: '#bfb3d8', chestTop: '#f4f2f6', chestSide: '#e8aa2a', hoodDown: '#262224', zip: '#4a4650', motif: '#1e1a1c', motif2: '#e8aa2a', bow: '#86dcd6', longSleeve: '#262224', sleeveFrom: 0, cuff: '#f2b12a', trimCol: '#f2b12a', shortsCol: '#1e1a1c', shortsPanel: '#e8aa2a', hemCol: '#1e1a1c', padCol: '#2a2224', shoeAccCol: '#f2b12a',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#fae9df', hair: '#e98a3c', shirt: '#bfb0cb', a1: '#e9b43c', a2: '#2f2a2d', a3: '#86d8ce', a4: '#8c8a94', a5: '#e8ee62', leaf: '#6cae58', bot: '#2e2a2c', pad: '#2a2628', shoe: '#2e2a2c', sole: '#e9b43c', mark: '#e9b43c' } }, // 홍시(일러스트 기준): 주황 양쪽 똥머리+드릴 컬, 머리 위 노란·연두 둥근 고글, 입에 문 풀잎 / 연보라 후드집업(가슴 위 흰색, 옆판 노랑, 지퍼, 검정 번개무늬), 검정 소매+노란 소맷단, 등에 내린 검정 후드, 민트 리본 / 검정 반바지에 노란 옆판
    13: { hair: ['spiky', '#4a2c1c'], sleeve: '#16161c' },
    14: { hair: ['bun', '#3a2a50'], bw: 0.93 },
    15: { hair: ['buzz', '#121010'], bw: 1.04, padCol: '#f4f4f8' },
    16: { hair: ['curly', '#8a5a32'], bw: 1.16 },
    17: { hair: ['twin', '#1c1c28'], bw: 0.88 },
    18: { hair: ['long', '#151218'], bw: 0.9 },
    19: { hair: ['swept', '#2a1a12'], sleeve: '#e0405a' },
    20: { hair: ['short', '#141010'] }, 21: { hair: ['side', '#20181a'], bw: 1.05 }, 22: { hair: ['bun', '#2c2433'], bw: 1.02 },
    23: { hair: ['bob', '#100c0c'], bw: 0.9 }, 24: { hair: ['short', '#b57a3a'] },
    26: { rig: 'sara', hair: ['hipony', '#1a1a2c'], ribbon: '#6f9ff0', clip: '#dfe9f8', frontLock: 3.0, face: true, skin: '#f9e7e2', bw: 0.82, fit: true, eye: '#2a2a40', jersey: '#1f2c58', fade: '#a9c6ec', fadeFrom: 0.6, numCol: '#f4f4f8', numT: 0.74, sleeveless: true, shortsCol: '#1d2a55', hemCol: '#2c3d72', trimCol: '#9cc0ea', padCol: '#dce7f5', padBig: true, wrist: '#f4f4f8', calfB: '#1a2142', shoeCol: '#1c1c22', shoeAccCol: '#f4f4f8',
      pal: { line: '#241c2a', skin: '#f8e6de', skinS: '#e6c1b8', skinF: '#e9c4bb', skinFS: '#d3a59d', hairT: '#4d4756', hair: '#2f2b38', hairD: '#15131a', hairM: '#3c3745', hairHi: '#8580a0', hairB: '#4f6f94',
        rib: '#6f9ff0', ribD: '#4d79cc', ribHi: '#b9d2ff', clip: '#e3ecfb', navy: '#1a3158', navyD: '#0c1a36', mid: '#345a80', sky: '#86abc6', dot: '#dcebf7', side: '#8ba5c0', sideL: '#ccd9e6', sideD: '#6482a4', shorts: '#0f2549', shortsM: '#23406a', shortsL: '#3f608c', stripe: '#86a1c0',
        pad: '#fbfdff', padF: '#dfe7f3', padS: '#b3cbea', padD: '#7d9fd4', white: '#f6f8fc', whiteF: '#cdd0da', sockS: '#c3cde2', sleeve: '#1b1d2c', sleeveHi: '#34384c', shoe: '#17171d', shoeF: '#101015' } }, // 서사라(일러스트팀 플레이 장면 기준): 높이 묶은 긴 남흑발 포니테일+하늘색 리본, 귀 앞 긴 옆머리, 남색 민소매(아래로 갈수록 하늘색 그라데이션·점무늬, 흰 2번), 몸에 붙는 짧은 남색 반바지, 큰 흰빛 무릎 보호대, 뒷다리 남색 종아리 슬리브, 검정·흰 줄무늬 운동화. rig: client.js의 drawSara로 따로 그림(색은 pal)
    27: { rig: 'jaehyun', hair: ['short', '#1b1d24'], skin: 1, jersey: '#2b3f73', shortsCol: '#1f2d55', trimCol: '#f2f2f6',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f8e8e4', hair: '#3a322f', shirt: '#2f2d30', a1: '#d5282a', trim: '#a5a5ad', bot: '#4b494f', shoe: '#2a282c', sole: '#d5282a', mark: '#d5282a', sock: '#f6f5f8' } },
    28: { rig: 'seolhwa', hair: ['swept', '#dfe4ec'], skin: 0, jersey: '#2d8a8a', shortsCol: '#1f5f60', trimCol: '#f2f2f6',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f8e6e1', hair: '#dcebf4', shirt: '#5b5b5f', a1: '#e8edf5', a2: '#3c4046', trim: '#55555c', bot: '#4a4b4c', shoe: '#eceff4', sole: '#55555c', mark: '#55555c', sock: '#f6f5f8' } },
    29: { rig: 'oasis', hair: ['swept', '#a9aeb6'], shadesUp: '#3a3426', skin: 4, bw: 1.12, jersey: '#8a5a3c', bare: true, sleeveless: true, trimCol: '#8a5a3c', shortsCol: '#1e1e22', waistband: '#7ed03a', hemCol: '#1e1e22', wrist: '#1e1e22',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#8d5c4a', hair: '#8a939c', shirt: '#8d5c4a', a1: '#7cc142', a2: '#b8a67c', bot: '#1c1e25', wrist: '#1b1b20', shoe: '#23262c', sole: '#7cc142', mark: '#7cc142' } }, // 오아시스(일러스트 기준): 뒤로 넘긴 은회색 머리, 머리 위에 올린 선글라스 / 상의 없이 구릿빛 근육(복근 윤곽만 은은하게), 라임색 허리 밴드의 검정 반바지, 검정 손목 밴드
    30: { rig: 'artis', hair: ['short', '#121212'], skin: 4, bw: 1.15, jersey: '#e9e9ee', shortsCol: '#3a3a42', trimCol: '#3a3a42', sleeveless: true,
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#a67a66', hair: '#26232a', shirt: '#efede9', trim: '#4c4a50', bot: '#2c292c', shoe: '#232226', sole: '#d9d6d2', mark: '#8b8890', sock: '#f6f5f8' } },
    31: { rig: 'lysia', hair: ['bob', '#8aa4f0'], hairTip: '#f2d04a', fishClip: true, skin: 0, bw: 0.94, curvy: 0.6, jersey: '#f7dcc6', crop: '#f8f8fa', swimTop: '#a07ae6', sleeveCol: '#f8f8fa', sleeveTrim: '#e6e6ec', sunPrint: true, trimCol: '#e6e6ec', shortsCol: '#a07ae6', hemCol: '#a07ae6', brief: true, sideTie: '#a07ae6', noPad: true,
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e8df', hair: '#8d9cf0', h2: '#86cdf0', shirt: '#f8f9fc', a1: '#ee6a2c', a2: '#2f9468', a3: '#7d4a30', trim: '#dfe3ee', bot: '#8a62cc', shoe: '#f7f7fb', sole: '#8a62cc', mark: '#8a62cc' } }, // 리시아(일러스트 기준): 하늘·보라빛 단발(아래쪽 노랑), 물고기 머리핀 / 앞을 묶은 해·야자수 프린트 반투명 흰 크롭 티(안에 보라 수영복 상의가 비침), 옆 끈이 있는 보라 수영복 하의(비치 발리볼 차림), 무릎 보호대 없음
    32: { rig: 'sang', hair: ['short', '#e08ab4'], hairTip: '#7ccf6a', earring: '#e0b040', skin: 0, jersey: '#1e1e24', sleeveCol: '#1e1e24', sleeveTrim: '#f0f0f4', hemLine: '#f0f0f4', swoosh: ['#7c66d8', '#f0f0f4'], trimCol: '#f0f0f4', pants: '#1e1e24', pantStripe: '#f0f0f4',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e7e0', hair: '#c96f90', h2: '#7fc06c', shirt: '#2f2c31', trim: '#f1f1f4', a1: '#7c6bc9', gold: '#e0b13c', bot: '#252327', shoe: '#f4f4f7', sole: '#7c6bc9', mark: '#2f2c31' } }, // 상현(일러스트 기준): 분홍 머리(아래쪽 초록), 금 귀걸이 / 검정 티에 흰 옷깃·소맷단·밑단, 아래 앞판 보라·흰 띠, 검정 트레이닝 바지(흰 줄 두 개)
    33: { rig: 'isabel', hair: ['bob', '#e8eef6'], hairTip: '#6ad8d0', skin: 0, bw: 0.9, jersey: '#f4f6f6', chestSide: '#7adcd2', trimCol: '#3a3a40', armTape: '#d9b88a', shortsCol: '#1e1e22', hemCol: '#1e1e22', fit: true, sleeveless: true,
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f9e9e2', hair: '#dfe7f1', h2: '#6fd4cc', shirt: '#f5f7f7', a2: '#54595f', tape: '#d2bd9a', bot: '#1b1e23', pad: '#23262b', shoe: '#f5f7f8', sole: '#6fd4cc', mark: '#6fd4cc' } }, // 이사벨(일러스트 기준): 은백색 단발(안쪽은 민트) / 흰 민소매에 민트 가슴·옆판, 회색 옷깃, 어깨·위팔 테이핑, 몸에 붙는 검정 반바지
    34: { rig: 'nn', hair: ['spiky', '#2c3f8c'], shades: '#26262c', skin: 0, jersey: '#f2eef0', chestTop: '#7a4a5c', jacket: '#2a2a2e', jacketLining: '#3a5ab8', longSleeve: '#2a2a2e', cuff: '#2a2a2e', trimCol: '#f4f4f8', pants: '#2a2a2e', pantStripe: '#9a9aa2',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e4d9', hair: '#3b4a82', shirt: '#38353a', a1: '#3a67a8', a2: '#8a5a74', trim: '#9fa1aa', bot: '#302d32', shoe: '#2c2c33', sole: '#e9ebf0', mark: '#9fa1aa' } }, // NN(일러스트 기준): 뻗친 남색 머리, 얼굴에 쓴 검은 선글라스 / 열린 검정 집업(안감 파랑), 흰·자주 티, 검정 트레이닝 바지(옆 회색 줄)
    35: { rig: 'robe', hair: ['long', '#b9a47c'], skin: 1, bw: 1.18, jersey: '#f2f2f4', chestSide: '#232326', chevron: ['#8cc4ea', '#2a3048'], pendant: '#d6a43a', trimCol: '#232326', shortsCol: '#232326', hemCol: '#3a3a40', wrist: '#232326', sleeveless: true,
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f5dfd3', hair: '#b39c74', shirt: '#f3f2f6', a1: '#86c4ea', a2: '#2a2830', gold: '#d3a436', bot: '#25252c', wrist: '#25232a', pad: '#24242a', shoe: '#f2f2f5', sole: '#2a2830', mark: '#86c4ea' } }, // 로베르토(일러스트 기준): 어깨까지 오는 모래빛 긴 머리 / 흰 민소매에 검정 옆판, 가슴의 하늘색 V자 띠와 남색 줄, 금빛 목 장식, 검정 손목 밴드, 검정 반바지
    36: { rig: 'leon', hair: ['side', '#24463a'], skin: '#f8e8e2', bw: 1.02, jersey: '#2e4434', raglanLine: '#e0a63a', sleeveTrim: '#e0a63a', hemLine: '#e0a63a', trimCol: '#e0a63a', shortsCol: '#26382a', hemCol: '#2e4434', wrist: '#202024',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f7e7e2', hair: '#2f5a4b', shirt: '#2f4536', gold: '#e6a93c', bot: '#263a2d', wrist: '#22262b', pad: '#1f2a24', shoe: '#263a2d', sole: '#f0efe8', mark: '#e6a93c' } }, // 레온(일러스트 기준): 짙은 초록 머리(한쪽으로 내린 앞머리) / 짙은 초록 티에 노란 래글런 솔기·옷깃·소맷단·밑단, 검정 손목 밴드
    37: { rig: 'muyeong', hair: ['bun', '#6ad8c2'], bunTop: true, bunTie: '#2f4fa8', skin: '#f6e6dc', bw: 1.08, jersey: '#f2f2f4', raglan: '#232326', sleeveCol: '#232326', sleeveTrim: '#232326', trimCol: '#d2d4da', necklace: true, wrist: '#232326', shortsCol: '#232326', hemCol: '#3a3a42', padCol: '#232326',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e8df', hair: '#6cdabf', shirt: '#f4f3f2', a1: '#2d2f32', a2: '#4180cc', a3: '#2f4aa0', gold: '#f0d64a', bot: '#2b2c31', wrist: '#2d3033', pad: '#26272b', shoe: '#f3f3f4', sole: '#6cdabf', mark: '#2d2f32' } }, // 무영(일러스트 기준): 민트색 머리를 정수리에 상투로 묶고(파란 끈) 앞·옆으로 흘러내린 가닥, 뒷목 웨이브 / 흰 티에 검정 래글런 반소매, 흰 V넥, 공작 깃털 무늬 원판 목걸이, 검정 손목 밴드, 다부진 체격
    38: { rig: 'halla', hair: ['hipony', '#c42c2a'], ponyBun: true, ponyLen: 1.9, ponyStreak: '#5ccfc0', hairpin: '#e0b83a', frontLock: 2.0, skin: '#fbefea', bw: 0.92, jersey: '#f6f4f0', chestTop: '#c42c2a', yokeT: 0.8, yokeEdge: '#e8c24a', sleeveCol: '#f6f4f0', sleeveTrim: '#e6e2da', trimCol: '#f4f2ee', shortsCol: '#b8241e', hemCol: '#a01e1a', shortsCloud: '#e8c24a',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e6de', hair: '#b9383a', h2: '#5fcabd', shirt: '#f7f3ea', a1: '#c23a2e', gold: '#e2c23e', bot: '#bf382c', pad: '#f4f1ec', shoe: '#f6f3ee', sole: '#c23a2e', mark: '#e2c23e' } }, // 한라(일러스트 기준): 붉은 머리를 똥머리로 묶고 아래로 길게 늘어뜨린 포니테일(안쪽 민트 가닥), 금빛 비녀와 민트 보석 장식, 한쪽 눈을 덮는 옆머리 / 흰 티에 붉은 깃판(금빛 구름 테두리)과 흰 깃, 금빛 구름 무늬 붉은 반바지
    // 일러스트팀 설정화 기준(v1.6.2)
    39: { rig: 'sodam', hair: ['bob', '#b9bdc6'], skin: 0, bw: 0.84, eye: '#e0507a', jersey: '#f6f3f5', longSleeve: '#f6f3f5', trimCol: '#f2c84a', skirt: '#f5e27a', skirtDot: '#e4f6f8', shortsCol: '#f5e27a', ties: '#e0302a', tassel: '#7cc84a', noPad: true, shoeCol: '#f6f3f5', shoeAccCol: '#f2c84a',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e8e4', hair: '#adb0b8', shirt: '#f6f2f6', gold: '#eeb450', a1: '#e0403a', trim: '#dfe4ec', leaf: '#76c83c', bot: '#f0ea8a', dot: '#e2f7f6', shoe: '#f6f3f6', sole: '#eeb450', mark: '#eeb450' } }, // 소담: 은회색 땋은 단발+빨간 끈, 흰 저고리(노란 깃)·초록 노리개, 물방울 노란 치마
    40: { rig: 'clyde', hair: ['swept', '#93a6a2'], skin: 0, bw: 1.0, band: '#1e1e22', eye: '#1a1a1e', mask: '#18181c', goggleNeck: '#cfe63e', jersey: '#3a3a40', sleeveCol: '#3a3a40', trimCol: '#9a9aa4', sleeve: '#1e1c1e', gloves: '#2a2a2e', pants: '#3a302e', shoeCol: '#1e1e22',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f4e2ea', hair: '#8a9f9f', shirt: '#3b3a40', trim: '#8d8d95', a1: '#c2dc48', guard: '#443c3c', glove: '#5a5860', bot: '#4a403d', shoe: '#26262b', sole: '#e8e8ec', mark: '#8d8d95' } }, // 클라이드: 회녹색 머리+검은 머리띠, 검은 마스크, 목에 노란 고글, 짙은 회색 티·검은 팔토시·장갑
    41: { rig: 'tania', hair: ['long', '#f2a6c6'], skin: 0, bw: 0.88, eye: '#e8d040', stripes: ['#d98ad8', '#7cc8f0'], longSleeve: '#1e1c20', gloves: '#8a4ad8', beanie: '#f0f0f2', scarf: '#1e1c20', jersey: '#d98ad8', trimCol: '#f4f4f8', shortsCol: '#f2f2f4', tights: '#1e1c20', tightsTo: 0.62, warmer: '#f4f4f6', noPad: true, shoeCol: '#f4f4f6', shoeAccCol: '#8a4ad8',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e6e6', hair: '#ee8fb0', shirt: '#de86cf', a1: '#6cc3ee', a2: '#38332f', a3: '#493a37', guard: '#38332f', glove: '#9450cc', bot: '#f1f0f6', shoe: '#f3f2f7', sole: '#d8d5e4', mark: '#9450cc' } }, // 타니아: 긴 분홍 머리, 흰 고양이 귀 비니·검은 목도리, 분홍·하늘 줄무늬 민소매+검은 팔토시, 보라 장갑, 흰 반바지·검은 스타킹·흰 레그워머
    42: { rig: 'jenny', hair: ['hipony', '#f0a2b6'], ribbon: '#5cc8d0', skin: 0, bw: 0.9, eye: '#d0303a', jersey: '#f4f4f6', chestTop: '#b8302e', sash: '#5cc8d0', sleeveCol: '#1e1e22', trimCol: '#c8302e', choker: '#1e1e22', shortsCol: '#f4f4f6', tights: '#1e1e22', tightsTo: 0.62, noPad: true, shoeAccCol: '#c8302e',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#fae7db', hair: '#eb9fae', shirt: '#f5f3f4', a1: '#b9372f', a2: '#4fa9ba', a3: '#343439', bot: '#f3f1f3', shoe: '#f5f3f4', sole: '#b9372f', mark: '#4fa9ba' } }, // 제니: 분홍 머리 높은 포니테일+청록 리본, 흰·빨강 유니폼(청록 띠, 13번), 검은 소매·초커·레깅스
    43: { rig: 'elio', hair: ['long', '#5b40b0'], skin: 0, bw: 1.0, eye: '#d0306a', jacket: '#1e1e22', jacketLining: '#d9c8a4', longSleeve: '#1e1e22', jersey: '#f4f4f6', chestSide: '#2c2f7a', trimCol: '#f2c230', shortsCol: '#2c2f7a', padCol: '#2c2f7a', shoeAccCol: '#f2c230',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f9eadd', hair: '#653ea4', shirt: '#eceaf2', a1: '#30302f', a2: '#d0bd98', gold: '#f0bf3a', bot: '#3f3c74', pad: '#33305e', shoe: '#f3f2f6', sole: '#3f3c74', mark: '#f0bf3a' } }, // 엘리오: 보라 긴 머리, 검은 재킷(베이지 안감), 흰·남색 유니폼(노란 7번), 남색 반바지(노란 줄)
    45: { rig: 'lucas', hair: ['wavy', '#c4c8d0'], skin: 4, bw: 1.04, band: '#c8e83a', jersey: '#1e1e24', sleeveless: true, cross: '#d6a43a', armTape: '#f0a830', trimCol: '#2e2e36', shortsCol: '#3a48a0', hemCol: '#3a48a0', shortsStripe: ['#f4f4f8', '#f0a030'], wrist: null,
      pal: { line: '#17121a', black: '#08080b', skin: '#8a5843', skinS: '#66392c', skinF: '#734636', skinFS: '#532d23', hairT: '#e4e4e8', hair: '#b4b4bc', hairD: '#7f7f8b', hairS: '#666673', hairHi: '#fbfbfd', band: '#c0ea58', bandD: '#8fbb38', shirt: '#1b1a1e', shirtL: '#2e2d33', shirtD: '#111013', shirtHi: '#57565f', gold: '#e6bd58', shorts: '#454468', shortsF: '#312f4b', shortsHi: '#6f6e9a', stripe: '#f4f2ee', stripeE: '#e2a355', tight: '#222226', tightF: '#17171a', tightHi: '#4c4c54', shoe: '#a8e24c', shoeF: '#83b63a', shoeD: '#6fa62c', shoeDF: '#557f22', sole: '#eef4e4', soleF: '#bcc6ac', white: '#f5f5f8', whiteF: '#c9cad2', sockS: '#c2c6d2' } }, // 루카스(일러스트 기준): 부스스한 은회색 머리에 형광 연두 머리띠, 구릿빛 피부 / 검정 민소매, 금 십자가 목걸이, 위팔의 주황 스카프 밴드, 흰·주황 옆줄의 파란 반바지
    46: { rig: 'ryu', hair: ['side', '#e6eaf0'], streak: '#3a9ae0', earring: '#e0405a', skin: 0, bw: 1.12, jersey: '#1c1c22', jacket: '#f2f2f4', jacketLining: '#e0b040', longSleeve: '#f2f2f4', cuff: '#e8b83a', beads: '#3ad0d0', belt: ['#1c1c22', null], armTape: '#f0f0f0', trimCol: '#1c1c22', pants: '#1c1c22',
      pal: { line: '#1c1722', black: '#0b0a0d', skin: '#f8e6dd', skinS: '#e0bcb0', skinF: '#e8c9bc', skinFS: '#cda396', hairT: '#ffffff', hair: '#e2e2f0', hairD: '#b0b0cc', hairS: '#9595b6', hairHi: '#ffffff', accent: '#4fb0e8', tat: '#46abdc', red: '#b8403c', gold: '#dcae4c', shirt: '#252327', shirtL: '#3a373d', shirtD: '#18161a', shirtHi: '#625e67', shorts: '#4c4549', shortsF: '#373135', shortsHi: '#756c70', pad: '#1d1b20', padF: '#131216', padHi: '#46434b', shoe: '#f6f9fc', shoeF: '#cbd5df', shoeD: '#c3d6e6', shoeDF: '#9fb2c4', sole: '#e2f1fa', soleF: '#b4c9d8', white: '#ffffff', whiteF: '#ccd3de' } }, // 류현(일러스트 기준): 흰 머리에 파란 브릿지, 붉은 술 귀걸이 / 검정 터틀넥 위에 흰 도복풍 겉옷(금빛 테두리·소맷단), 민트 염주 목걸이, 검정 허리끈, 팔 붕대, 검정 바지
    47: { rig: 'yunseok', hair: ['short', '#1c1a1e'], glasses: '#b8bcc6', skin: '#fbeee8', bw: 0.95, jersey: '#ecebf0', sleeveCol: '#ecebf0', sleeveTrim: '#dcdbe2', trimCol: '#2a2a30', shortsCol: '#1c1c22', hemCol: '#1c1c22',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f7e6e6', hair: '#262123', shirt: '#e4e4ee', trim: '#5d5a62', bot: '#17171b', pad: '#222226', shoe: '#eeeef3', sole: '#5d5a62', mark: '#5d5a62', sock: '#f6f5f8' } }, // 마윤석(일러스트 기준): 단정한 검은 머리, 은테 동그란 안경 / 수수한 흰 티(검은 목둘레), 검정 반바지
    48: { rig: 'mike', hair: ['short', '#2a2018'], knitCap: '#4f9a3a', pom: '#d8d0bc', mustache: '#141416', earring: '#e0b040', skin: 0, bw: 1.32, jersey: '#f2f2f4', sleeveless: true, jacket: '#1c1c20', jacketLining: '#3a3a40', jacketTo: 0.45, suspenders: '#141416', belt: ['#141416', '#e0a83a'], sleeve: '#1c1c20', trimCol: '#2a2a30', pants: '#24345e', pantStripe: '#c88a3a',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f6ded6', hair: '#2a2320', shirt: '#eeeef4', a1: '#4f983a', a2: '#d6cdb8', vest: '#2a2729', guard: '#28262a', gold: '#d59a3a', bot: '#2f3f68', shoe: '#2a2628', sole: '#8a5a34', mark: '#d59a3a', sock: '#f6f5f8' } }, // 마이크(일러스트 기준): 방울 달린 초록 털모자, 끝이 말린 콧수염, 금 귀걸이 / 흰 티 위에 짧은 검정 가죽 조끼, 멜빵, 금빛 버클 허리띠, 검정 팔토시, 남색 청바지(주황 스티치), 엄청난 근육
    49: { rig: 'dave', hair: ['short', '#d8b860'], knitCap: '#4a78b0', mustache: '#141416', earring: '#e0b040', skin: 0, bw: 1.32, jersey: '#f2f2f4', sleeveless: true, jacket: '#1c1c20', jacketLining: '#3a3a40', jacketTo: 0.45, suspenders: '#141416', belt: ['#141416', '#e0a83a'], sleeve: '#1c1c20', trimCol: '#2a2a30', pants: '#24345e', pantStripe: '#c88a3a',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f6ded6', hair: '#c9a55a', shirt: '#eeeef4', a1: '#4b7eae', vest: '#2a2729', guard: '#28262a', gold: '#d59a3a', bot: '#2f3f68', shoe: '#2a2628', sole: '#8a5a34', mark: '#d59a3a', sock: '#f6f5f8' } }, // 데이브(일러스트 기준): 마이크와 쌍둥이 — 파란 털모자(방울 없음), 금발, 콧수염 / 흰 티·짧은 검정 가죽 조끼·멜빵·금빛 버클 허리띠·검정 팔토시·청바지
    // 아래 8명은 임시 디자인
    51: { rig: 'hari', hair: ['pony', '#c6c6da'], flower: '#f0c838', earring: '#e0b840', skin: '#fbf0ee', bw: 0.92, curvy: 0.4, jersey: '#26262a', sleeveless: true, trimCol: '#f4f4f8', hemLine: '#f4f4f8', wrist: '#e0c050', shortsCol: '#5a5a62', hemCol: '#f4f4f8',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#fbeeea', hair: '#c3c2d8', shirt: '#38383c', a1: '#e8a8a8', gold: '#e6bf3a', bot: '#77767d', pad: '#e9e8ee', shoe: '#f4f3f7', sole: '#38383c', mark: '#e6bf3a', sock: '#f6f5f8' } }, 52: { rig: 'claire', hair: ['side', '#ecd68e'], skin: 0, bw: 1.02, jersey: '#a82222', fade: '#1e1e22', fadeFrom: 0.62, noDots: true, trimCol: '#2a2a2e', sleeveCol: '#a82222', sleeveTrim: '#a82222', sleeve: '#2a2a30', shortsCol: '#1e1e22', hemCol: '#1e1e22',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f8e6e2', hair: '#f0d288', shirt: '#2f2d30', a1: '#a01f22', trim: '#3f3d42', gold: '#cbab4c', guard: '#3a393e', bot: '#2a292c', pad: '#222125', shoe: '#29282c', sole: '#a01f22', mark: '#cbab4c', sock: '#f6f5f8' } }, // 하리(일러스트 기준): 노란 꽃으로 낮게 묶은 은보랏빛 긴 머리, 금 귀걸이 / 흰 테두리의 검정 치파오풍 민소매(21번, 흰 밑단), 금빛 팔찌, 흰 밑단 회색 반바지 // 클레르(일러스트 기준): 금발 / 위는 빨강, 아래로 검정이 되는 유니폼(금색 5번, 검정 깃), 검정 팔토시, 검정 반바지
    53: { rig: 'sif', hair: ['hipony', '#22405a'], ponyStreak: '#e6edf4', streak: '#e6edf4', skin: 0, bw: 1.0, jersey: '#f4f4f8', fade: '#2a2e5a', fadeFrom: 0.65, noDots: true, sleeveless: true, trimCol: '#6a6a78', shortsCol: '#22264a', hemCol: '#22264a',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f8e4de', hair: '#265470', h2: '#dfe9f2', shirt: '#f3f3f6', a1: '#33375f', a2: '#6b6490', trim: '#73707f', bot: '#2a3a68', pad: '#33375f', shoe: '#f1f2f6', sole: '#33375f', mark: '#73707f', sock: '#f6f5f8' } }, 54: { rig: 'iris', hair: ['bob', '#b6c6e6'], hairTip: '#5a78d6', clip: '#eef2fa', skin: 0, bw: 0.94, curvy: 0.4, jersey: '#22407a', fade: '#a6d0ee', fadeFrom: 0.55, sleeveless: true, trimCol: '#c6dcf2', sleeve: '#1c1c22', shortsCol: '#22407a', hemCol: '#3a5a9a', fit: true, stockings: '#1c1c22', padCol: '#2a2a32',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#fae8e2', hair: '#bccaf0', h2: '#6cc3ea', hairM: '#a2b0e2', hairT: '#dfe8ff', hairD: '#7788c4', hairHi: '#f6f9ff', hairB: '#6cc3ea', hairP: '#a596dc', hairW: '#fff0d8', pin: '#dfe5f4', pinD: '#566290', guardD: '#17181f', guardHi: '#5b79b4', sockD: '#1b1c25', sockHi: '#565a74', padD: '#1d202b', padHi: '#5d6680', shirt: '#1f3f78', a1: '#7fc6dc', trim: '#c9dcee', bot: '#244a7c', guard: '#2a2d3a', sock: '#2f313e', pad: '#343a4a', shoe: '#eef3fa', sole: '#4a86c8', mark: '#244a7c' } }, // 아이리스(일러스트 기준): 은빛 하늘색 단발(끝은 파랑), 은빛 머리핀 / 서사라와 같은 유니폼(8번), 검정 팔토시, 검정 긴 양말 // 시프(일러스트 기준): 흰 가닥이 섞인 짙은 청록 머리를 높이 묶음 / 위는 흰색, 아래로 남색이 되는 민소매(3번, 회색 깃), 남색 반바지, 탄탄한 체격
    55: { rig: 'crow', hair: ['side', '#14141c'], skin: 0, bw: 1.0, jersey: '#1e1e26', hoodDown: '#1e1e26', xMark: '#5a5a6c', sleeveless: true, sleeve: '#1c1c22', armTape: '#3a9ae0', trimCol: '#2e2e38', shortsCol: '#18181e', hemCol: '#2a2a34',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f8e6e2', hair: '#23262f', shirt: '#312e35', trim: '#5f5b70', tape: '#2f9bd8', guard: '#27262b', glove: '#2f2c32', bot: '#2a2830', pad: '#201f24', shoe: '#27262b', sole: '#2f9bd8', mark: '#5f5b70', sock: '#f6f5f8' } }, 56: { rig: 'sohee', hair: ['hipony', '#e8a24e'], ribbon: '#8a1f2a', ponyLen: 1.5, skin: 0, bw: 0.93, jersey: '#f2f0f2', jacket: '#a8383e', jacketLining: '#f0eef0', longSleeve: '#a8383e', cuff: '#f0e6e6', trimCol: '#f0eef0', pants: '#1e1e24', pantStripe: '#f0f0f4',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#fae9e2', hair: '#ec9d4e', shirt: '#f4f1f2', a1: '#a93a3f', a2: '#7c2229', trim: '#e2d9d6', bot: '#2a2c2f', shoe: '#f4f1f2', sole: '#a93a3f', mark: '#a93a3f', sock: '#f6f5f8' } }, // 정소희(일러스트 기준): 짙은 빨강 리본으로 높이 묶은 주황빛 금발 포니테일 / 흰 줄이 있는 빨간 트레이닝 재킷, 흰 안셔츠, 흰 줄 검정 트레이닝 바지 // 크로우(일러스트 기준): 부스스한 검은 머리 / 검정 민소매 후드(가슴에 회색 X자 줄), 검정 손등 토시, 어깨의 파란 테이핑, 검정 반바지
    57: { rig: 'minjun', hair: ['short', '#c4442a'], skin: 0, bw: 1.02, jersey: '#f2eef0', raglan: '#26262c', raglanLine: '#e0668a', chestSide: '#26262c', sleeveCol: '#26262c', sleeveTrim: '#e0668a', trimCol: '#e0668a', sleeve: '#f2f2f4', shortsCol: '#1e1e24', hemCol: '#e0668a',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', skin: '#f2d9cd', hair: '#b03730', shirt: '#efecf0', a1: '#e8688a', a2: '#343039', a3: '#3fb6d8', bot: '#38414f', pad: '#26292f', shoe: '#f3f2f5', sole: '#e8688a', mark: '#343039', sock: '#f6f5f8' } }, 58: { hair: ['side', '#eceef4'], skin: 1, bw: 1.0, jersey: '#26262c', raglan: '#f0a820', raglanLine: '#f0a820', sleeveCol: '#26262c', sleeveTrim: '#f0a820', trimCol: '#f0a820', shortsCol: '#1e1e24', shortsStripe: ['#f0a820', '#f0a820'], hemCol: '#1e1e24' }, // 조민준(일러스트 기준): 짧게 뻗친 붉은 머리 / 흰 몸판에 검정 래글런 소매·옆판, 분홍 깃·솔기·소맷단, 손목~팔뚝 흰 붕대, 검정 반바지 // 백시우(일러스트 기준): 흰 머리 / 노란 옆판·어깨선·V넥·소맷단의 검정 유니폼(12번), 노란 옆줄 검정 반바지
    50: { hair: ['side', '#2a2a30'], skin: 0, bw: 0.95, jersey: '#d8a020', shortsCol: '#1a1a22', trimCol: '#1a1a22' }, // 시무라(임시)
    44: { rig: 'zero', hair: ['pony', '#18181c'], skin: 0, bw: 0.98, eye: '#4fae5a', jacket: '#e2e0e4', jacketLining: '#7a9a3a', hoodDown: '#7a9a3a', longSleeve: '#e2e0e4', trimCol: '#7a9a3a', jersey: '#2a2236', galaxy: true, pants: '#a8a6a2', shoeCol: '#2a2a30',
      pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e8e2', hair: '#2d2926', h2: '#62a03c', shirt: '#30263c', a1: '#d6d2d4', a2: '#88a246', gold: '#e0b23c', bot: '#a7a29f', shoe: '#38363a', sole: '#e8e6e6', mark: '#88a246' } }, // 제로: 검은 머리 낮게 묶음, 초록 눈, 흰 재킷+초록 후드, 우주 무늬 검은 티, 회색 바지
    25: { rig: 'raul', hair: ['swept', '#cfd2d8'], bw: 0.96, jersey: '#17171b', pants: '#141418', shoeCol: '#121216', trimCol: '#2a2a30',
      pal: { line: '#120f16', black: '#08080b', skin: '#f3d6c4', skinS: '#d9a797', skinF: '#ddb3a2', skinFS: '#bf8f80', hairT: '#dcdbe2', hair: '#a9a9b4', hairD: '#7b7b88', hairS: '#62626f', peach: '#eab08c',
        shirt: '#1d1a1f', shirtL: '#302b30', shirtD: '#121014', shirtF: '#151317', shirtHi: '#5c5560', yoke: '#45444a', pipe: '#75747b', trim: '#77717c', trimF: '#47434c', orange: '#d98436', gold: '#e2b062',
        pants: '#1f1f22', pantsF: '#151517', pantsHi: '#515156', shoe: '#2a2a2e', shoeF: '#1c1c1f', sole: '#a3a3aa', soleF: '#74747b', white: '#f4f5f9', whiteF: '#c9ccd6' } }, // 라울: 은발, 검은 상의·긴 바지·검은 신발. rig: client.js의 drawRaul로 따로 그림(색은 pal)
  };
  // ---- 리그 팀 선수: 다른 선수와 똑같이 목록·뽑기·연습 경기에 나옴(lg: 기본 지급 6명에서만 빠짐). 이름은 모두 가상 ----
  // [키, 이름, 포지션(0 WS·1 MB·2 Se), 등급, 팀 색, 머리 모양, 머리 색, 피부]
  const NPC_LIST = [
    ['ama_mb', '루카 벨리니', 1, 'A-', '#c8743a', 'short', '#3a2a1e', 0], ['ama_se', '마르코 소렌티', 2, 'A', '#c8743a', 'swept', '#2a2026', 0], ['ama_ws', '지노 파렐리', 0, 'A', '#c8743a', 'messy', '#5a3a22', 1],
    ['can_mb', '타노 리차', 1, 'A+', '#e09a2a', 'buzz', '#1e1a1a', 1], ['can_se', '엔초 바르디', 2, 'A+', '#e09a2a', 'side', '#2a1e18', 0], ['can_ws', '로코 마시니', 0, 'A-', '#e09a2a', 'spiky', '#3a2418', 0],
    ['tir_mb', '다리오 네리', 1, 'A', '#3a2a24', 'curly', '#141012', 2], ['tir_se', '필리포 코스타', 2, 'B+', '#3a2a24', 'short', '#4a3020', 0], ['tir_ws', '니코 페레티', 0, 'A-', '#3a2a24', 'mohawk', '#2a1a14', 1],
    ['bis_mb', '알도 루소', 1, 'A-', '#c9a86a', 'swept', '#6a4a2a', 0], ['bis_se', '브루노 갈리', 2, 'A-', '#c9a86a', 'short', '#2a2226', 0], ['bis_ws', '피에로 산티', 0, 'B+', '#c9a86a', 'messy', '#d0b080', 0],
    ['jag_mb', '강태민', 1, 'C', '#3a6ab0', 'short', '#1a1a1e', 0], ['jag_se', '오세진', 2, 'C', '#3a6ab0', 'bob', '#24201e', 0],
    ['win_mb', '앙리 보네', 1, 'A', '#7a1f3a', 'swept', '#c8a060', 0], ['win_se', '루이 마르탱', 2, 'A', '#7a1f3a', 'side', '#3a2420', 0], ['win_ws', '레오 뒤부아', 0, 'A+', '#7a1f3a', 'messy', '#8a3a2a', 0],
    ['her_mb', '송민결', 1, 'B+', '#4caf50', 'short', '#1e1a18', 0], ['her_se', '채이안', 2, 'A-', '#4caf50', 'pony', '#2a2220', 0], ['her_ws', '도시헌', 0, 'A', '#4caf50', 'spiky', '#1a1a20', 0],
    ['fru_mb', '노엘 블랑', 1, 'A', '#3d6fd1', 'short', '#e0d0a0', 0], ['fru_se', '이안 포레', 2, 'A-', '#3d6fd1', 'swept', '#5a3a28', 0], ['fru_ws', '카이 모로', 0, 'A', '#3d6fd1', 'messy', '#1e1a24', 1],
    ['lan_mb', '하비에르 로하스', 1, 'A+', '#2a9ad8', 'buzz', '#1a1414', 2], ['lan_se', '디에고 바렐라', 2, 'A', '#2a9ad8', 'curly', '#2a1a14', 1], ['lan_ws', '마르셀로 리오스', 0, 'A', '#2a9ad8', 'side', '#3a2418', 1],
    ['parA_mb', '남궁현', 1, 'B+', '#6a4ac8', 'short', '#18161c', 0], ['parA_se', '서이준', 2, 'B-', '#6a4ac8', 'side', '#24202a', 0],
    ['yel_mb', '잭 콜린스', 1, 'A', '#e8c820', 'short', '#c86a2a', 0], ['yel_se', '라이언 벡', 2, 'A+', '#e8c820', 'swept', '#3a2a20', 0], ['yel_ws', '오웬 헤일', 0, 'A', '#e8c820', 'spiky', '#e8d090', 0],
    ['mus_mb', '권도윤', 1, 'A+', '#6a4a32', 'short', '#1c1816', 0], ['mus_se', '표하람', 2, 'A', '#6a4a32', 'bob', '#2a2018', 0], ['mus_ws', '진서후', 0, 'A+', '#6a4a32', 'messy', '#1a1a1e', 0],
    ['parB_mb', '육지환', 1, 'B-', '#8a5ad8', 'short', '#1a181e', 0], ['parB_se', '탁은호', 2, 'C+', '#8a5ad8', 'side', '#2a2420', 0],
    ['roc_se', '그렉 할로웨이', 2, 'B+', '#8a6a3a', 'short', '#6a4a2a', 0], ['roc_ws', '브래드 웰스', 0, 'A-', '#8a6a3a', 'swept', '#d8b060', 0],
    ['inf_mb', '다미안 크루즈', 1, 'A+', '#b02a1a', 'mohawk', '#1a1414', 1],
    // 리그 11~17
    ['red_ws', '라자냐', 0, 'A+', '#c8302a', 'messy', '#2a2026', 0], ['red_mb', '유스타키오', 1, 'A', '#c8302a', 'swept', '#c8a060', 1], ['red_se', '몬테풀치아노', 2, 'A', '#c8302a', 'messy', '#e0d0a0', 0],
    ['blu_ws', '살바토레', 0, 'A', '#2a5ac8', 'short', '#e0d0a0', 0], ['blu_mb', '엔리코', 1, 'A+', '#2a5ac8', 'curly', '#1a1a1e', 0], ['blu_se', '페델레', 2, 'A', '#2a5ac8', 'short', '#8a3a2a', 2],
    ['ylb_ws', '페피노', 0, 'A+', '#e0c020', 'side', '#8a3a2a', 0], ['ylb_mb', '부라타', 1, 'A', '#e0c020', 'buzz', '#5a3a22', 0], ['ylb_se', '페스토', 2, 'A+', '#e0c020', 'side', '#3a2a1e', 0],
    ['fai_ws', '자근형', 0, 'A', '#6ac88a', 'spiky', '#3a2a1e', 0], ['fai_mb', '박소인', 1, 'A', '#6ac88a', 'bob', '#2a2026', 0], ['fai_se', '유지', 2, 'A+', '#6ac88a', 'spiky', '#c8a060', 0],
    ['msc_ws', '벤치프레스', 0, 'A+', '#b0582a', 'swept', '#c8a060', 0], ['msc_mb', '단백질', 1, 'A+', '#b0582a', 'messy', '#e0d0a0', 1], ['msc_se', '스쿼트', 2, 'A', '#b0582a', 'swept', '#1a1a1e', 0],
    ['iro_ws', '이석기', 0, 'A', '#5a6270', 'curly', '#1a1a1e', 0], ['iro_mb', '권두팔', 1, 'A+', '#5a6270', 'short', '#8a3a2a', 0], ['iro_se', '김우석', 2, 'A', '#5a6270', 'curly', '#5a3a22', 2],
    ['art_ws', '보름', 0, 'A+', '#8a5ac8', 'buzz', '#5a3a22', 0], ['art_se', '하현', 2, 'A+', '#8a5ac8', 'spiky', '#8a3a2a', 0], ['ari_ws', '아리아', 0, 'A+', '#d880a8', 'long', '#8a3a2a', 0],
    ['bes_ws', '베스카리', 0, 'A+', '#5a8a3a', 'bob', '#2a2026', 0], ['dae_mb', '유사야', 1, 'A+', '#d8702a', 'bob', '#1e1c22', 0], ['dae_se', '이지훈', 2, 'A', '#d8702a', 'bob', '#e0d0a0', 0],
    ['lio_ws', '볼코프', 0, 'A+', '#24242c', 'messy', '#e0d0a0', 0], ['lio_mb', '유리', 1, 'A+', '#24242c', 'swept', '#1a1a1e', 1], ['lio_se', '이반', 2, 'A', '#24242c', 'messy', '#8a3a2a', 0],
    ['new_ws', '와이어트', 0, 'A+', '#3aa0b8', 'short', '#8a3a2a', 0], ['new_se', '신하은', 2, 'A', '#3aa0b8', 'bob', '#1a1a1e', 0], ['wha_ws', '프로슈토', 0, 'A+', '#2a6ab0', 'bob', '#1a1a1e', 2],
    ['wha_mb', '카치아토레', 1, 'A', '#2a6ab0', 'spiky', '#8a3a2a', 0], ['wha_se', '밀라네제', 2, 'A+', '#2a6ab0', 'bob', '#5a3a22', 0], ['bea_ws', '몽블랑', 0, 'A', '#2e2a28', 'messy', '#5a3a22', 0],
    ['bea_mb', '칼조네', 1, 'A+', '#2e2a28', 'swept', '#3a2a1e', 0], ['bea_se', '코르네토', 2, 'A+', '#2e2a28', 'messy', '#2a2026', 0],
  ];
  // 스토리에만 나오는 인물(선수 목록·뽑기·연습 경기에는 안 나옴: hide). 항상 맨 뒤에 둠
  const STORY_LIST = [
    ['sm_se', '한결', 2, 'B', '#26407a', 'side', '#5a3a28', 0], ['sm_ws', '서명고 후배', 0, 'B', '#26407a', 'short', '#1e1a1e', 0],
    ['soc_ws', '축구부 주장', 0, 'B', '#3a8a4a', 'spiky', '#1e1a18', 1], ['soc_mb', '축구부 골키퍼', 1, 'B', '#3a8a4a', 'buzz', '#1a1816', 1], ['soc_se', '축구부 막내', 2, 'B', '#3a8a4a', 'messy', '#5a3a22', 0],
    ['lib_ws', '도서부장', 0, 'B', '#6a4a7a', 'side', '#24202a', 0], ['lib_mb', '도서부원', 1, 'B', '#6a4a7a', 'curly', '#3a2a22', 0], ['lib_se', '도서부 서기', 2, 'B', '#6a4a7a', 'bob', '#2a2026', 0],
    ['clb_ws', '방송부원', 0, 'C', '#d07040', 'messy', '#6a4a2a', 0], ['clb_mb', '바둑부원', 1, 'C', '#d07040', 'short', '#18161a', 0], ['clb_se', '미술부원', 2, 'C', '#d07040', 'pony', '#8a4a3a', 0],
    ['tea_mb', '스승', 1, 'B', '#5a5248', 'swept', '#b8b8c0', 0], ['rep_ws', '기자', 0, 'B', '#6a7080', 'short', '#2a2420', 0], ['tra_ws', '전학생', 0, 'C', '#e8e4da', 'messy', '#3a2a22', 0],
    ['sm_w2', '서명고 선배', 0, 'B', '#26407a', 'side', '#2a2026', 0], ['sm_mb', '서명고 블로커', 1, 'B', '#26407a', 'buzz', '#1a1816', 0], ['sm_s2', '서명고 부세터', 2, 'B', '#26407a', 'messy', '#3a2a22', 0],
    ['han_ws', '한빛고 에이스', 0, 'B', '#d8a52a', 'spiky', '#2a2420', 0], ['han_mb', '한빛고 블로커', 1, 'B', '#d8a52a', 'short', '#18161a', 0], ['han_se', '한빛고 세터', 2, 'B', '#d8a52a', 'side', '#5a3a22', 0],
    ['kid_ws', '동네 아이', 0, 'C', '#4a9ad8', 'messy', '#2a2026', 0], ['kid_mb', '동네 형', 1, 'C', '#e07a5a', 'short', '#3a2a22', 0], ['kid_se', '동네 동생', 2, 'C', '#6ab87a', 'curly', '#5a3a28', 0], ['kid_w2', '옆 동네 대장', 0, 'C', '#8a6ac0', 'spiky', '#1e1a18', 0],
    ['fai_m2', '요정고 부원', 1, 'B', '#5aa552', 'curly', '#6a4a2a', 0], ['fai_s2', '요정고 후배', 2, 'B', '#5aa552', 'bob', '#8a5a3a', 0], ['jag_ws', '자강고 부원', 0, 'B', '#3a4252', 'buzz', '#1a1816', 0],
    ['sun_ws', '선림고 수련생', 0, 'B', '#2f5a56', 'short', '#18161a', 0], ['sun_mb', '선림고 사범', 1, 'B', '#2f5a56', 'swept', '#2a2420', 0],
    ['inf_se', '베니토 로시', 2, 'A+', '#b02a1a', 'swept', '#6a3420', 1], ['inf_w2', '인페르노 2군 에이스', 0, 'A', '#b02a1a', 'spiky', '#2a1a14', 1], ['inf_m2', '인페르노 2군 블로커', 1, 'A', '#b02a1a', 'buzz', '#1a1414', 2], ['inf_s2', '인페르노 2군 세터', 2, 'A', '#b02a1a', 'curly', '#3a2418', 0], ['inf_m1', '마테오', 1, 'A+', '#b02a1a', 'long', '#d8a860', 0],
    ['sun_se', '선림고 세터', 2, 'B', '#2f5a56', 'short', '#2a221c', 0],
  ];
  // 한결(sm_se)과 아래 FUN 선수들은 유저가 가질 수 있어서 id가 저장 기록에 남음 → 이 목록의 순서를 바꾸거나 앞(NPC_LIST 포함)에 끼워 넣지 말고, 새 선수는 반드시 맨 뒤에 넣을 것
  const STORY_KEYS = new Set(STORY_LIST.map((x) => x[0])); NPC_LIST.push(...STORY_LIST);
  const NPC = {};
  { const CM = [[184, 189, 181], [194, 199, 196], [172, 178, 175]];
    NPC_LIST.forEach(([key, name, role, grade, col, hs, hc, skin], i) => {
      const gi = ['C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S-', 'S', 'S+'].indexOf(grade), id = CHARS.length, f = 1 + 0.006 * gi;
      const caps = role === 0 ? [140 + 4.5 * gi, 135 + 1.5 * gi, 140 + 2 * gi, 140 + 2.5 * gi] : role === 1 ? [135 + 3 * gi, 135 + 2 * gi, 125 + 1.5 * gi, 150 + 3 * gi] : [115 + 3 * gi, 150 + 3 * gi, 145 + 3 * gi, 125 + 2 * gi];
      CHARS.push({ id, name, role, grade, lg: true, hide: STORY_KEYS.has(key), foot: STORY_KEYS.has(key) && key.startsWith('soc_'), cm: CM[role][i % 3], pers: '', num: (i % 14) + 2, quote: '', story: '', desc: '', traits: [],
        mul: { speed: f, jump: f, reach: 1, power: 1 + 0.009 * gi }, def: 98 + gi, caps: caps.map(Math.round), bt: role === 2 ? ['def', 'speed'] : ['power', 'jump'],
        look: { hair: [hs, hc], skin, bw: role === 1 ? 1.05 : role === 2 ? 0.95 : 1, jersey: col, shortsCol: col, trimCol: '#f4f4f8' } });
      NPC[key] = id;
    });
    // 박소인: 키 60 cm. 손끝 최고 3.5 m까지만 뜀(topMax는 화면 표시 기준이라 조금 큼)
    Object.assign(CHARS[NPC.fai_mb], { cm: 60, topMax: 3.56, caps: [156, 149, 157, 150] });
    // 유리: S급 정식 선수(리그 팀에도 그대로 나옴)
    Object.assign(CHARS[NPC.lio_mb], { grade: 'S', lg: false, cm: 185, pers: '트러블 메이커', num: 11, bday: '7월 13일', motto: '틀린 음은 다음 음으로 살린다!',
      quote: '"눈치 같은 거 볼 시간에 한 번 더 뛰어."', story: '블랙 라이온즈 2군의 미들블로커. 하고 싶은 말은 다 해서 인터뷰마다 화제가 된다. 자신을 배구로 이끈 빅토르를 뛰어넘는 것이 목표다. 록 밴드를 좋아한다.',
      desc: '페인 킬러 · 샌드맨', mul: { speed: 1.05, jump: 1.06, reach: 1.02, power: 1.1 }, def: 105, caps: [175, 150, 150, 175],
      traits: [
        { id: 'painkiller', active: true, name: '페인 킬러', desc: '발동하면 팀 전체의 <b>스피드</b>와 <b>수비력</b>이 오른다. 유리는 더 강해지지만 빨리 떨어진다.' },
        { id: 'sandman', name: '샌드맨', desc: '상대의 <b>기죽음</b> 상태가 더 오래간다.' },
        { id: 'cemetery', name: '세메트리 게이트', desc: '팀 체력이 <b>15%</b> 이하면 팀 전체의 스피드와 수비력이 오른다.' },
      ], bt: ['power', 'jump'] });
  }
  { const c = CHARS[NPC.sm_se]; Object.assign(c, { hide: false, lg: false, gift: '10-9', need: 58, maxed: true, grade: 'S+', cm: 181, pers: '다정', num: 21, motto: '아직 안 떨어졌어',
    quote: '"시우, 이번 건 진짜 높게 간다?"', story: '서명고의 세터이자 백시우의 옛 친구. 시우에게 올릴 때가 제일 재밌다고 말하곤 했다. 결승전 마지막 공을 향해 몸을 던진 날부터, 그 랠리는 아직 끝나지 않았다.',
    desc: '끝나지 않은 랠리', mul: { speed: 1.04, jump: 1.03, reach: 1.02, power: 1.0 }, def: 108, caps: [133, 165, 160, 137] /* 합 595 = S+등급에서 찍을 수 있는 최대 */, bt: ['def', 'speed'],
    traits: [
      { id: 'onlyyou', name: '너에게 올릴 때', desc: '<b>백시우</b>와 함께하면 둘 다 강해진다. 백시우가 없으면 크게 약해진다.' },
      { id: 'awaken', active: true, name: '끝나지 않은 랠리', desc: '백시우와 함께 실점할수록 게이지가 찬다. 가득 차면 백시우가 <b>각성</b>한다.' },
    ] }); }
  // 서강혁: 우리 게임 전용 S+ 미들(라울 카운터). id가 저장 기록에 남으니 새 선수는 항상 이 뒤에 넣을 것
  // [S+ 미들 공통 규칙] 새로 만들 때마다 꼭 넣을 것: sunrecv(한라와 같은 커버, 이름만 다르게) · spload(극상성) + RIVAL에 카운터하는 윙, TRIO에 팀버프 세 명 등록 · solid · 점프력 +20(SP_EX)
  const KANG = CHARS.length;
  CHARS.push({ id: KANG, name: '서강혁', role: 1, grade: 'S+', cm: 212, pers: '사냥꾼', num: 22, quote: '"한 번 물면, 안 놓는다."', motto: '맹수는 달려올 때 잡는다.',
    story: '맹수 같은 스파이커만 골라 상대해 온 미들블로커. 말수가 적고 기다리는 데 익숙하다. 네트 앞에 서면 공보다 때리는 사람의 발을 먼저 본다.',
    desc: '수렵 개시', mul: { speed: 1.05, jump: 1.06, reach: 1.03, power: 1.1 }, def: 105, caps: [201, 155, 140, 165],
    traits: [
      { id: 'hunt', active: true, name: '수렵 개시', desc: '가만히 있으면 게이지가 차고, 공을 만지면 더 빨리 찬다. 가득 차면 10초 동안 팀의 모든 블로킹이 <b>킬블록</b>이 된다.' },
      { id: 'sunrecv', name: '숲지기', desc: '더 넓은 범위의 공을 받고, <b>후방 수비</b>를 혼자 책임진다.' },
      { id: 'snare', name: '덫', desc: '손끝에 스친 공이 멀리 튕겨 나가지 않고 <b>우리 코트</b>에 높이 뜬다.' },
      { id: 'prey', name: '사냥감 표식', desc: '상대 스파이크가 블로킹에 닿을 때마다 그 선수의 <b>공격력</b>이 줄어든다.' },
      { id: 'counter', name: '역습', desc: '블로킹에 공이 닿으면 <b>다음 스파이크</b>가 빨라진다.' },
      { id: 'solid', name: '솔리드 블로킹', desc: '<b>블로킹</b>을 더 빠르게, 더 높이 뛴다.' },
      { id: 'spload', name: '극상성', desc: 'S+ 스파이커와 함께하면 팀의 스파이크가 느려진다. 단, <b>라울</b>은 예외다. 라울·서강혁·엘리오가 모이면 오히려 빨라진다.' },
      { id: 'sp_kang', name: '사냥꾼의 도약', desc: '<b>점프력</b>이 20 오른다.' },
    ], bt: ['power', 'jump'], look: { hair: ['short', '#1d1b20'], skin: 1, bw: 1.12, jersey: '#24452f', shortsCol: '#1b1f1c', trimCol: '#d8c49a', rig: 'kang',
      pal: { white: '#f1e9d6', black: '#1b1613', line: '#17120f', sock: '#2b2620', skin: '#d9a582', hair: '#3a2a22', shirt: '#46503a', vest: '#5c3a22', a1: '#d9c08e', a2: '#8a5a30', fur: '#a39a8c', scar: '#a85f4c', trim: '#d9c08e', gold: '#c99a42', guard: '#6b4326', wrist: '#6b4326', bot: '#34352a', pad: '#1b1613', shoe: '#4a2f1d', sole: '#1b1613', mark: '#2b1b10' } } });
  // 정온: 우리 게임 전용 S+ 미들(서사라 카운터). 새 선수는 항상 이 뒤에
  const JUNG = CHARS.length;
  CHARS.push({ id: JUNG, name: '한정온', role: 1, grade: 'S+', cm: 193, pers: '고요', num: 27, quote: '"괜찮아요. 곧 멎을 바람이에요."', motto: '바람은 언젠가 멎는다.',
    story: '어떤 거센 공격 앞에서도 표정과 호흡이 흐트러지지 않는 미들블로커. 이 선수가 네트 앞에 서면 체육관의 소란까지 잦아든다고 한다.',
    desc: '무풍', mul: { speed: 1.05, jump: 1.06, reach: 1.03, power: 1.06 }, def: 108, caps: [175, 170, 150, 165],
    traits: [
      { id: 'windless', active: true, name: '무풍', desc: '발동하면 10초 동안 <b>태풍</b>을 약하게 만들고, 상대가 블로킹을 뚫을 수 없게 한다. 팀 전체의 수비력도 오른다.' },
      { id: 'sunrecv', name: '물결 받기', desc: '더 넓은 범위의 공을 받고, <b>후방 수비</b>를 혼자 책임진다.' },
      { id: 'steady', name: '부동심', desc: '<b>돌풍</b>으로 때린 공은 손에 맞기만 하면 킬블록이 된다.' },
      { id: 'stillwater', name: '잔잔한 수면', desc: '우리 팀이 <b>슬라이딩</b>으로 받은 공은 튕겨 나가지 않는다.' },
      { id: 'serene', name: '평정', desc: '팀이 <b>기죽음</b>과 <b>흥분</b> 상태에 걸릴 확률이 절반으로 줄어든다.' },
      { id: 'solid', name: '솔리드 블로킹', desc: '<b>블로킹</b>을 더 빠르게, 더 높이 뛴다.' },
      { id: 'spload', name: '극상성', desc: 'S+ 스파이커와 함께하면 팀의 스파이크가 느려진다. 단, <b>서사라</b>는 예외다. 서사라·한정온·아이리스가 모이면 오히려 빨라진다.' },
      { id: 'sp_jung', name: '고요한 도약', desc: '<b>점프력</b>이 20 오른다.' },
    ], bt: ['def', 'jump'], look: { hair: ['pony', '#231c26'], skin: 0, jersey: '#f8f4f4', shortsCol: '#7a2440', trimCol: '#d8b56a', rig: 'jung',
      pal: { white: '#fbf8f8', black: '#1a1416', line: '#2a1a22', sock: '#fbf8f8', skin: '#fbe7dc', hair: '#2a2230', h2: '#5a4660', shirt: '#fbf7f6', a1: '#e3c98c', a2: '#92304f', a3: '#dba3b2', shade: '#4b4a6e', trim: '#d8b56a', gold: '#d8b56a', bot: '#7a2440', pad: '#f3dfe3', shoe: '#fbf8f8', sole: '#92304f', mark: '#92304f' } } });
  // 쿠와바라 이오리: 우리 게임 전용 S+ 미들(니시카와 카운터). 새 선수는 항상 이 뒤에
  const IORI = CHARS.length;
  CHARS.push({ id: IORI, name: '쿠와바라', role: 1, grade: 'S+', cm: 190, pers: '침착', num: 28, quote: '"쿠와바라, 쿠와바라."', motto: '벼락은 땅으로 돌려보낸다.',
    story: '세계 여자 프로 배구 리그를 다섯 시즌 연속 제패한 최고의 미들블로커. 이름은 벼락을 피할 때 외는 주문에서 왔지만, 정작 본인은 천둥소리를 좋아한다. 허리의 구리 사슬은 경기 중에도 풀지 않는다.',
    desc: '접지', mul: { speed: 1.05, jump: 1.06, reach: 1.03, power: 1.08 }, def: 100, caps: [185, 180, 145, 175],
    traits: [
      { id: 'ground', active: true, name: '접지', desc: '발동하면 10초 동안 상대가 <b>4 m</b> 이상에서 때린 스파이크가 약해진다.' },
      { id: 'sunrecv', name: '전광석화', desc: '더 넓은 범위의 공을 받고, <b>후방 수비</b>를 혼자 책임진다.' },
      { id: 'rod', name: '피뢰침', desc: '상대가 <b>4 m</b> 이상에서 스파이크하면 가끔 공의 힘이 전부 빠진다.' },
      { id: 'storage', name: '축전', desc: '높은 스파이크를 막을 때마다 <b>전기</b>가 모여 공격력이 오른다. 3개를 모으면 다음 블로킹은 킬블록이 된다.' },
      { id: 'insul', name: '절연 장갑', desc: '<b>번개 점프</b> 스파이크가 블로킹을 뚫지 못한다. 번개 서브도 안전하게 받는다.' },
      { id: 'solid', name: '솔리드 블로킹', desc: '<b>블로킹</b>을 더 빠르게, 더 높이 뛴다.' },
      { id: 'spload', name: '극상성', desc: 'S+ 스파이커와 함께하면 팀의 스파이크가 느려진다. 단, <b>니시카와</b>는 예외다. 니시카와·쿠와바라·정소희가 모이면 오히려 빨라진다.' },
      { id: 'sp_iori', name: '구름 위의 도약', desc: '<b>점프력</b>이 20 오른다.' },
    ], bt: ['power', 'jump'], look: { hair: ['bob', '#2a2228'], skin: 0, jersey: '#2b2b3d', shortsCol: '#17181d', trimCol: '#d8232f', rig: 'iori',
      pal: { white: '#f7f5f6', black: '#15151b', line: '#121218', sock: '#1f1f28', skin: '#f8ddd0', hair: '#30262c', h2: '#8a5040', shirt: '#6d6773', a1: '#2d2d42', a2: '#d8232f', red: '#d8232f', trim: '#d8232f', gold: '#c98246', silver: '#c9ced8', guard: '#1c1d23', glove: '#1c1d23', skirt: '#4a4656', bot: '#17181d', pad: '#15151b', shoe: '#2d2d42', sole: '#f7f5f6', mark: '#d8232f' } } });
  // 셀레네: 우리 게임 전용 S+ 미들(루카스 카운터). 새 선수는 항상 이 뒤에
  const SELENE = CHARS.length;
  CHARS.push({ id: SELENE, name: '셀레네', role: 1, grade: 'S+', cm: 195, pers: '느긋함', num: 29, quote: '"조금만 가릴게요. 눈부셔서."', motto: '해가 져야 달이 뜬다.',
    story: '프로 리그에서 가장 느긋하기로 이름난 미들블로커. 늘 졸린 얼굴이지만 네트 앞에서는 달라진다. 쉬는 날에는 망원경을 메고 산으로 떠난다.',
    desc: '만월', mul: { speed: 1.05, jump: 1.06, reach: 1.03, power: 1.08 }, def: 104, caps: [185, 170, 150, 175],
    traits: [
      { id: 'fullmoon', active: true, name: '만월', desc: '발동하면 10초 동안 팀 전체가 공중에서 천천히 내려온다. <b>백어택</b>도 빨라진다.' },
      { id: 'sunrecv', name: '달빛 리시브', desc: '더 넓은 범위의 공을 받고, <b>후방 수비</b>를 혼자 책임진다.' },
      { id: 'moonshade', name: '달그림자', desc: '상대의 <b>백어택</b>을 더 쉽게 킬블록한다.' },
      { id: 'tide', name: '인력', desc: '손끝에 스친 공이 <b>느리게</b> 튕겨 나간다.' },
      { id: 'syzygy', name: '삭망', desc: '킬블록하면 윙스파이커의 <b>스킬 대기시간</b>이 줄어든다. 루카스는 플레어로 줄어든 능력치도 돌아온다.' },
      { id: 'solid', name: '솔리드 블로킹', desc: '<b>블로킹</b>을 더 빠르게, 더 높이 뛴다.' },
      { id: 'spload', name: '극상성', desc: 'S+ 스파이커와 함께하면 팀의 스파이크가 느려진다. 단, <b>루카스</b>는 예외다. 루카스·셀레네·리시아가 모이면 오히려 빨라진다.' },
      { id: 'sp_selene', name: '달무리 도약', desc: '<b>점프력</b>이 20 오른다.' },
    ], bt: ['power', 'jump'], look: { hair: ['bob', '#d9deea'], skin: 0, jersey: '#f1eff6', shortsCol: '#e6e2ef', trimCol: '#e3c27a', rig: 'selene',
      pal: { white: '#ffffff', black: '#24222f', line: '#23212e', sock: '#38354c', skin: '#f8e6de', hair: '#dfe2ee', h2: '#a9aecb', inner: '#7468a8', inner2: '#463d78', ink: '#2c2a3c', eclipse: '#fff3cf', veil: '#e9e4fa', veil2: '#8f83cc', shade: '#b9b3d0', shirt: '#f4f2f8', a1: '#2c2a3c', a2: '#e3c27a', a3: '#cfc6ea', trim: '#e3c27a', gold: '#e3c27a', bot: '#eeebf5', pad: '#f1eff6', shoe: '#f6f5fa', sole: '#e3c27a', mark: '#7468a8' } } });
  // 한철: 우리 게임 전용 S+ 미들(류현 카운터). 새 선수는 항상 이 뒤에
  const HANC = CHARS.length;
  CHARS.push({ id: HANC, name: '한철', role: 1, grade: 'S+', cm: 201, pers: '우직', num: 14, quote: '"검이든 공이든, 맨손이면 된다."', motto: '차가운 쇠는 휘지 않는다.',
    story: '맨손으로 검을 막는 무술 도장의 맏제자. 매일 쇠기둥을 치며 손을 단련했다. 산에서 내려온 첫날 배구를 시작했다.',
    desc: '천근추', mul: { speed: 1.04, jump: 1.06, reach: 1.03, power: 1.08 }, def: 106, caps: [185, 175, 140, 170],
    traits: [
      { id: 'heavy', active: true, name: '천근추', desc: '발동하면 10초 동안 상대가 <b>블로킹</b>을 높이 뛰지 못한다.' },
      { id: 'sunrecv', name: '철포삼', desc: '더 넓은 범위의 공을 받고, <b>후방 수비</b>를 혼자 책임진다.' },
      { id: 'seize', name: '금나수', desc: '상대가 공중에 멈추면 함께 멈춰 기다린다. <b>청룡</b>에게 블로킹이 뚫리지 않는다.' },
      { id: 'innerflow', name: '격체전력', desc: '<b>류현</b>의 청룡 게이지가 더 빨리 모인다.' },
      { id: 'aegis', name: '호신강기', desc: '킬블록하면 <b>무영</b>의 보호막이 바로 생긴다.' },
      { id: 'solid', name: '솔리드 블로킹', desc: '<b>블로킹</b>을 더 빠르게, 더 높이 뛴다.' },
      { id: 'spload', name: '극상성', desc: 'S+ 스파이커와 함께하면 팀의 스파이크가 느려진다. 단, <b>류현</b>은 예외다. 류현·한철·무영이 모이면 오히려 빨라진다.' },
      { id: 'sp_hanc', name: '경공', desc: '<b>점프력</b>이 20 오른다.' },
    ], bt: ['power', 'jump'], look: { hair: ['short', '#1b1c22'], skin: 1, bw: 1.12, jersey: '#efe9dc', shortsCol: '#e9e3d5', trimCol: '#14151a', rig: 'hancheol',
      pal: { white: '#f2f3f5', black: '#14151a', line: '#111217', sock: '#e2b592', skin: '#e2b592', hair: '#22242c', h2: '#4a5262', shirt: '#efe9dc', a1: '#9fb0c0', a2: '#5f6f80', steel: '#c4d0da', robe: '#efe9dc', robe2: '#cfc6b4', fold: '#a89e8a', trim: '#9fb0c0', gold: '#b9c6d1', guard: '#ece6d8', wrist: '#ece6d8', bot: '#e9e3d5', pad: '#14151a', shoe: '#23262d', sole: '#9fb0c0', mark: '#5f6f80' } } });
  // 서사라를 세터로 쓸 때의 모습(alt = 원래 선수 번호). 따로 얻는 선수가 아니라 서사라가 있으면 바로 쓸 수 있고, 돌파·성장도 함께 씀. 같은 팀에는 둘 중 하나만. gift: 뽑기에 안 나옴
  // 디자인(디자인팀 사복 일러스트 기준): 윙스파이커 서사라의 look을 그대로 가져와 색만 바꿈. 옷·머리는 client.js의 CAST.saraS
  const SARA_SE = CHARS.length;
  CHARS.push({ id: SARA_SE, alt: 26, gift: 'alt', name: '서사라(세터)', nick: '서사라', role: 2, grade: 'S', cm: 180, pers: '질풍', num: 2, bday: '1월 5일', motto: '세게 쳐봤자 2점 안 나온다.', quote: '"뒤는 내게 맡겨."',
    story: '어떤 포지션이든 프로 주전급으로 뛰는 서사라가 세터로 섰다. 누구보다 먼저 공 밑에 도착한다.',
    desc: '크리티컬 토스', mul: { speed: 1.2, jump: 1.05, reach: 0.95, power: 1.05 }, def: 105, caps: [165, 160, 200, 160],
    traits: [
      { id: 'critset', name: '크리티컬 토스', desc: '토스한 공으로 <b>원</b>이 모여든다. 원이 공에 닿는 순간 때리면 <b>위력</b>이 오른다.' },
      { id: 'snowatk', name: '눈결정 투어택', desc: '가끔 토스하는 척 <b>직접 공격</b>한다. 회전과 위력이 크다.' },
      { id: 'speedset', name: '스피드 세터', desc: '<b>스피드</b>가 20 오른다. 멀리 튄 공도 따라가 토스한다.' },
    ], bt: ['speed', 'def'], look: Object.assign({}, LOOKS[26], { rig: 'saraS', hair: ['long', '#2a2228'], ribbon: '#7cc6ec', clip: '#7cc6ec', skin: '#fbeae4', jersey: '#dfe8fb', fade: '#a9c0f2', sleeveless: false, shortsCol: '#4a78cf', hemCol: '#8ccaf3', trimCol: '#ffffff',
      pal: Object.assign({}, LOOKS[26].pal, { line: '#1f1c2c', skin: '#fbeae4', skinS: '#ecc8c0', skinF: '#ebcac3', skinFS: '#d5aaa5', hairT: '#4a3d46', hair: '#2b2329', hairD: '#151218', hairHi: '#857480', hairB: '#3d4a4c', // 머리: 갈빛 도는 흑발, 끝은 거의 검정
        rib: '#7cc6ec', ribD: '#4f9fd2', ribHi: '#c9ecff', bow: '#2b3c7c', bowD: '#1b2654', bowHi: '#5068b4', cape: '#fbfbff', capeM: '#dde7fb', capeB: '#a9c1f3', capeS: '#8b9fd6', fur: '#f5f4fa', furS: '#c3c2d6', blouse: '#dcd9e8', blouseS: '#a6a2bd', blouseD: '#837f9d',
        belt: '#2d4d86', beltD: '#1c3260', beltHi: '#4d74b6', lace: '#c07c48', laceD: '#8a5230', skT: '#3f62bf', skM: '#62a2e6', skB: '#93d0f6', skS: '#3b68c4', skHi: '#c4e9ff', hem: '#f3eefd' }) }) });
  const baseId = (id) => (CHARS[id] && CHARS[id].alt != null ? CHARS[id].alt : id), sameIn = (id, lu, r) => lu.some((x, i) => i !== r && x != null && x !== id && baseId(x) === baseId(id)); // 같은 사람이 다른 포지션으로 이미 들어 있는지
  // 재미용 선수(축구부·도서부·동아리 등): 뽑기에서 나옴. [성격, 한마디, 소개]
  { const FOOTT = [{ id: 'football', name: '발로 하는 배구', desc: '손 대신 <b>발</b>로 배구한다.' }];
    const FUN = {
      soc_ws: ['열혈', '"손은 안 씁니다. 원칙이거든요."', '하루에 십 킬로미터를 뛰는 축구부의 주장. 규칙을 읽어 보니 발로 차도 된다기에 배구 대회에 나왔다. 오버헤드킥으로 스파이크한다.', FOOTT],
      soc_mb: ['투지', '"몸 던지는 건 제가 매일 하는 일이죠."', '축구부의 골문을 지키는 골키퍼. 센 공은 전부 잡겠다고 큰소리치지만, 정작 배구에서도 발부터 나간다.', FOOTT],
      soc_se: ['성실', '"패스라면 자신 있습니다!"', '축구부의 막내. 발등으로 올리는 토스가 이상할 만큼 정확하다.', FOOTT],
      lib_ws: ['분석가', '"계산은 끝났습니다."', '도서부의 부장. 상대의 공격을 책 읽듯이 읽어 낸다고 주장한다.'], lib_mb: ['과묵', '"…체육관에서는 정숙."', '도서부의 부원. 책장 정리로 다져진 팔 힘으로 네트 앞을 지킨다.'], lib_se: ['꼼꼼', '"방금 토스, 기록해 뒀어요."', '도서부의 서기. 경기 내용을 한 줄도 빠짐없이 적는다.'],
      clb_ws: ['수다', '"방금 경기, 점심 방송에 내보내도 됩니까!"', '방송부원. 스파이크를 때리면서도 중계를 멈추지 않는다.'], clb_mb: ['신중', '"다섯 수 앞까지 읽었는데…"', '바둑부원. 공은 언제나 여섯 번째 수로 온다.'], clb_se: ['감성', '"방금 그 포물선, 아름다웠어요."', '미술부원. 토스의 곡선에 집착한다.'],
      tea_mb: ['근엄', '"자세가 흐트러졌구나."', '류현을 가르친 선림의 스승. 이야기 속에서는 유언만 남겼지만, 여기서는 제자들과 한 판 더 뛴다.'], rep_ws: ['호기심', '"특종입니다!"', '배구 전문 기자. 취재하러 왔다가 선수가 모자라 코트에 섰다.'], tra_ws: ['얼떨떨', '"저 배구 처음인데요…?"', '다시 봄, 대지고에 새로 온 전학생. 굴러온 공을 주웠을 뿐이다.'] };
    for (const k in FUN) { const c = CHARS[NPC[k]], [pers, quote, story, tr] = FUN[k]; Object.assign(c, { hide: false, fun: true, pers, quote, story, desc: tr ? '발로 하는 배구' : '재미용 선수', traits: tr ? tr.map((x) => Object.assign({}, x)) : [] }); } }
  for (const ch of CHARS) if (LOOKS[ch.id]) ch.look = Object.assign({}, ch.look, LOOKS[ch.id]);
  // S- 아래 선수 그림(client.js의 castOf): 같은 팀은 같은 유니폼, 팀이 없으면 무작위(번호로 고정)
  // 팀 유니폼: [바탕, 두 번째 색, 줄, 반바지, 무늬 번호(client.js UNI), 소매, 등번호 색]
  { const UT = {
      ama: ['#c8743a', '#f3e3cf', '#5a2c18', '#5a2c18', 1, 'short', '#fff6ea'], can: ['#e09a2a', '#1e1a1a', '#1e1a1a', '#1e1a1a', 6, 'short', '#ffffff'], tir: ['#2c201c', '#d9c3a0', '#d9c3a0', '#2c201c', 3, 'short', '#2c201c'], bis: ['#c9a86a', '#6a4526', '#f7ecd6', '#6a4526', 7, 'short', '#4a2e18'],
      jag: ['#3a6ab0', '#f4f5f8', '#f4f5f8', '#24457a', 0, 'short', '#ffffff'], win: ['#7a1f3a', '#d9b25a', '#d9b25a', '#4e1226', 4, 'short', '#ffffff'], her: ['#4caf50', '#f4f7ef', '#f4f7ef', '#2d6b34', 2, 'short', '#1f4a26'], fru: ['#3d6fd1', '#a9d3f5', '#ffffff', '#264a96', 5, 'short', '#ffffff'],
      lan: ['#2a9ad8', '#0f4c78', '#f4f7fa', '#0f4c78', 1, 'none', '#ffffff'], parA: ['#6a4ac8', '#1f1a34', '#cfc4f5', '#1f1a34', 4, 'short', '#ffffff'], parB: ['#8a5ad8', '#f3eefb', '#f3eefb', '#4e2f86', 3, 'short', '#4e2f86'], yel: ['#e8c820', '#26262c', '#26262c', '#26262c', 7, 'short', '#26262c'],
      mus: ['#6a4a32', '#ead9c0', '#ead9c0', '#3e2a1c', 2, 'short', '#ead9c0'], roc: ['#8a6a3a', '#2c2a28', '#f0e3c8', '#2c2a28', 0, 'none', '#f0e3c8'], inf: ['#1c1819', '#d0301e', '#f0902a', '#1c1819', 5, 'none', '#f0902a'], red: ['#c8302a', '#f6f3f2', '#f6f3f2', '#8c1c1a', 4, 'short', '#3a1212'],
      blu: ['#2a5ac8', '#f1c33c', '#f1c33c', '#1b3a86', 0, 'short', '#f1c33c'], ylb: ['#e0c020', '#4c9a3c', '#fbf6df', '#4c9a3c', 5, 'short', '#24552a'], fai: ['#6ac88a', '#f7dcea', '#ffffff', '#3f9a66', 5, 'none', '#ffffff'], msc: ['#b0582a', '#1f1c1c', '#f3e0cc', '#1f1c1c', 1, 'none', '#ffffff'],
      iro: ['#5a6270', '#aab3c0', '#dfe4ea', '#343a45', 3, 'short', '#23272f'], art: ['#8a5ac8', '#f08ab8', '#fbe7f2', '#543290', 6, 'short', '#ffffff'], ari: ['#d880a8', '#fbf0f5', '#fbf0f5', '#a34e78', 7, 'none', '#a34e78'], bes: ['#5a8a3a', '#e8d9a8', '#e8d9a8', '#35561f', 1, 'short', '#ffffff'],
      dae: ['#2f2c33', '#f2a71e', '#f2a71e', '#2a272d', 8, 'short', '#f2a71e'], lio: ['#24242c', '#c9a03a', '#c9a03a', '#17171d', 4, 'short', '#ffffff'], new: ['#3aa0b8', '#f5f3ec', '#f0785a', '#1f6072', 2, 'short', '#1f6072'], wha: ['#2a6ab0', '#e9f3fb', '#7fc4e8', '#173f70', 5, 'short', '#ffffff'],
      bea: ['#2e2a28', '#8a5a34', '#d9b48a', '#1e1b1a', 7, 'short', '#d9b48a'], val: ['#d8a020', '#1a1a22', '#1a1a22', '#1a1a22', 1, 'short', '#1a1a22'] };
    Object.assign(UT, { sm: ['#26407a', '#f4f6fa', '#f4f6fa', '#182a54', 2, 'short', '#ffffff'], soc: ['#3a8a4a', '#f4f6f2', '#f4f6f2', '#24582e', 6, 'short', '#ffffff'], lib: ['#6a4a7a', '#efe6d6', '#efe6d6', '#443050', 3, 'short', '#443050'], clb: ['#d07040', '#f8ecd8', '#f8ecd8', '#7a3e20', 1, 'short', '#ffffff'], tea: ['#5a5248', '#2e2a26', '#c8b088', '#2e2a26', 0, 'short', '#5a5248'], rep: ['#6a7080', '#e8eaf0', '#2a2c34', '#2a2c34', 0, 'short', '#6a7080'], tra: ['#e8e4da', '#33415c', '#33415c', '#33415c', 0, 'short', '#e8e4da'], han: ['#d8a52a', '#2a2c34', '#2a2c34', '#2a2c34', 1, 'short', '#d8a52a'], kid: ['#4a9ad8', '#f4f2ea', '#f4f2ea', '#33415c', 0, 'short', '#4a9ad8'], jag: ['#3a4252', '#aab2c0', '#aab2c0', '#1e2430', 0, 'short', '#aab2c0'], sun: ['#2f5a56', '#e9dcc0', '#e9dcc0', '#1c3634', 0, 'short', '#e9dcc0'] });
    const RU = [['#e8574a', '#fff4e6', '#ffffff', '#8c2a24'], ['#2f7f7a', '#f4d35e', '#f4f6f4', '#1c4f4c'], ['#f4f5f8', '#2f6fdc', '#2f6fdc', '#2556b8'], ['#33415c', '#f08a4b', '#f08a4b', '#1f2a40'], ['#f2c14e', '#7a3b69', '#7a3b69', '#7a3b69'], ['#7fb069', '#2b3a2e', '#f4f7ef', '#2b3a2e'], ['#2a2630', '#d9334a', '#d9334a', '#8e1f2e'], ['#b8c4e0', '#4a5a90', '#ffffff', '#4a5a90']];
    { const S = CHARS[26].look.pal, L = CHARS[54].look; L.kitNum = '8'; for (const n of ['navy', 'navyD', 'mid', 'sky', 'dot', 'side', 'sideL', 'sideD', 'shorts', 'shortsM', 'shortsL', 'stripe']) L.pal[n] = S[n]; } // 아이리스: 서사라와 같은 유니폼(색을 그대로 가져와 늘 같게)
    const SK = ['#f8e4d9', '#f1d3bf', '#f5dccb', '#b98468', '#8a5a45'], teamOf = { 50: 'val' }; for (const k in NPC) teamOf[NPC[k]] = k.split('_')[0];
    for (const c of CHARS) { const lk = c.look; if (lk.rig) continue;
      if (c.id === NPC.lio_mb) { c.num = 11; c.look = Object.assign({}, lk, { rig: 'yuri', pal: { white: '#f6f5f8', black: '#252125', line: '#1d1720', sock: '#f6f5f8', skin: '#f8e6de', hair: '#d9592a', shirt: '#f4f4f6', a1: '#d3ae48', a2: '#e0662c', trim: '#b4b4bd', bot: '#29252a', pad: '#201d21', shoe: '#f4f4f6', sole: '#d3ae48', mark: '#252125' } }); continue; } // 유리: 전용 그림
      if (c.id === 58) { c.look = Object.assign({}, lk, { rig: 'siwoo', pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', skin: '#e6bda6', hair: '#e9ebf4', shirt: '#2f2c33', a1: '#f2a71e', trim: '#f2a71e', bot: '#2a272d', pad: '#1e1c21', shoe: '#f4f4f6', sole: '#f2a71e', mark: '#2f2c33' } }); continue; }
      if (c.id === NPC.sm_se) { c.look = Object.assign({}, lk, { rig: 'hangyeol', hair: ['side', '#8a5230'], pal: { white: '#f7f8fb', black: '#17161b', line: '#1b1a24', sock: '#f7f8fb', skin: '#f7ddce', hair: '#8a5230', h2: '#c98a50', shirt: '#f4f5fa', a1: '#f2a71e', a2: '#5fc0ee', a2d: '#3f9fd2', gold: '#f2a71e', wrist: '#2f2c33', trim: '#f2a71e', bot: '#2a272d', pad: '#f0f2f8', shoe: '#2a272d', sole: '#f2a71e', mark: '#f2a71e' } }); continue; } // 한결: 전용 그림
      const h = (Math.imul(c.id + 7, 2654435761) >>> 0), t = teamOf[c.id], u = t && UT[t] || (() => { const v = RU[h % RU.length]; return [...v, (h >>> 5) % 8, (h >>> 9) % 4 ? 'short' : 'none', ['#f4f5f8', '#f2c14e', '#b8c4e0', '#7fb069'].includes(v[0]) ? v[3] : '#ffffff']; })(), acc = (h >>> 12) % 11, wh = (h >>> 17) % 2;
      c.look = Object.assign({}, lk, { rig: 'gen', g: { id: c.id, role: c.role, num: c.num, pat: u[4], sl: u[5], acc, pad: (h >>> 20) % 5 ? 1 : 0, gd: lk.sleeve ? 1 : 0, bd: lk.band ? 1 : 0, wr: lk.wrist ? 1 : 0 },
        pal: { white: '#f6f5f8', black: '#17161b', line: '#1d1720', sock: '#f6f5f8', gold: '#e0b13c', tape: '#d9c19c', skin: typeof lk.skin === 'string' ? lk.skin : SK[lk.skin || 0], hair: lk.hair[1], shirt: u[0], a1: u[1], trim: u[2], bot: u[3], num: u[6], pad: (h >>> 22) % 3 ? '#232228' : u[3], shoe: wh ? '#f3f3f6' : '#2a292e', sole: u[0], mark: wh ? u[3] : u[2], guard: lk.sleeve || '#26252a', wrist: lk.wrist || '#26252a', band: lk.band || u[1] } }); } }
  for (const ch of CHARS) { ch.traits = ch.traits || (ch.trait ? [ch.trait] : []); if (!/^S/.test(ch.grade) && !ch.gift) ch.traits = ch.traits.filter((x) => !x.active); /* 액티브 스킬은 S- 이상만(스토리로 얻는 한결의 각성은 예외) */ ch.trait = ch.traits[0] || null; ch.active = ch.traits.find((x) => x.active) || null; }
  // 등급별 공 최대 속도(km/h): C- ~ S+
  const GRADES = ['C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S-', 'S', 'S+'];
  const GRADE_KMH = [130, 132, 135, 137, 140, 142, 145, 147, 150, 165, 180, 200];
  const gradeKmh = (gr) => GRADE_KMH[Math.max(0, GRADES.indexOf(gr))];
  // 등급별 최고 타점(서 있는 손끝 높이 + 점프, m)
  const GRADE_TOP = [3.0, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9, 4.0, 4.1, 4.2];
  const gradeTop = (gr) => GRADE_TOP[Math.max(0, GRADES.indexOf(gr))];
  // 공 속도 상한은 없음(능력치만큼 빨라짐). 번개 서브만 TH_CAP: 슬라이딩을 뚫어서 리시브로만 받을 수 있으므로
  // 공의 위력 = ((속도/240) + (회전수/RPM_HI))/2. RPM_HI = 기준 회전수(1200 rpm)
  // 회전수: 때린 세기(속도)와 탑스핀 정도에 비례(PERFECT 탑스핀이면 속도 210 km/h ↔ 900 rpm)
  const RPM_HI = 1200;
  // 위력에 의한 수비 실패 확률: 0.433까지 0% → 서서히 → 1.17(42.5%)부터 더 빠르게 → 2.0에 100%
  const POW_FULL = 2; // 수비 실패 100%가 되는 위력(전엔 1.3 — 최고 위력이 2.49까지 올라 스파이크 절반이 넘어서 다시 맞춤)
  const powFail = (w) => { const z = w / POW_K; return z <= 1.35 ? 0.5 * Math.max(0, z - 0.5) : Math.min(1, 0.425 + 0.575 * (w - 1.35 * POW_K) / (POW_FULL - 1.35 * POW_K)); };
  const FAIL_HANG = 1; // 수비 실패 표시: 그 틱에는 다른 몸에 부딪히지 않고 원래 속도 그대로 지나감(멈추지 않음)
  const CHEM_FAIL = 1, CHEM_FAIL_SLIDE = 0; // 화학반응 공을 받을 때 수비 실패 확률
  const POW_V = 240; // 위력에서 속도의 분모(km/h)
  const RPM_GEN = 900; // 회전수 계산용: 210 km/h 보통 스파이크 = 900 rpm
  const POW_K = 13 / 15; // 기준 회전수를 900 → 1200으로 바꾸면서 보통 스파이크(210 km/h당 900 rpm)의 위력이 13/15배가 됨. 확률·체력 기준도 같은 배율로 옮김
  const P_REF = (110 / POW_V + 110 / 210 * RPM_GEN / RPM_HI) / 2; // C- 선수(최고 110 km/h)의 PERFECT 스파이크 위력 → 받으면 체력 33
  function setPower(b, kmh, ts, rpm) {
    b.rpm = Math.round(Math.max(0, kmh / 210 * RPM_GEN * (0.55 + 0.45 * clamp(ts / 9, 0, 1.4)) + rnd(-25, 25)));
    if (rpm) b.rpm = Math.round(rpm + rnd(-25, 25)); // 회전수를 따로 정하는 스파이크(블릿츠 스핀)
    b.pow = (kmh / POW_V + b.rpm / RPM_HI) / 2; b.kmh = kmh;
  }
  // 페인트: 회전수만 정해 화면에 보임(위력은 0이라 수비 실패·체력에는 영향 없음)
  function feintRpm(g, b) { const v = hyp(b.vx, b.vy) * 3.6 * C.SPEED; setPower(b, v, b.ts || 0); const w = b.pow; b.pow = 0; b.kmh = 0; ev(g, 'pow', b.rpm, Math.round(w * 100) / 100); }
  const BT_MAX = 5;                                      // 돌파 최대 단계
  // 선수별 돌파(원작 수치). st: 단계마다 더해지는 [공격력, 수비력, 스피드, 점프력], 나머지는 [0돌파, 1 … 5돌파] 값.
  // 0돌파 값은 원작 화면에 없어서 기존 값 또는 같은 간격으로 정함.
  const BTX = {
    6: { st: [[0, 10, 0, 0], [2, 5, 0, 0], [2, 5, 0, 0], [1, 5, 3, 1], [1, 0, 2, 0]], th: [37.5, 38.3, 39.1, 40.2, 40.2, 40.2], spark: [0, 0, 3, 5, 8, 12] }, // 니시카와
    25: { st: [[2, 1, 1, 2], [1, 2, 2, 1], [2, 2, 2, 1], [0, 3, 3, 0], [0, 2, 2, 0]], bf: [53.89, 58.07, 62.25, 64.34, 64.34, 66.43], bb: [41.18, 44.15, 47.12, 48.61, 48.61, 50.09], bs: [0, 15, 25, 30, 30, 35], nA: [38, 42, 46, 46, 50, 50], nS: [27, 30, 33, 33, 36, 36] }, // 라울
    26: { st: [[5, 5, 5, 2], [5, 5, 0, 1], [5, 5, 0, 2], [5, 5, 5, 5], [5, 5, 0, 5]], cd: [12, 11, 10, 9, 8, 7], dur: [12, 13, 13, 13, 14, 15], evS: [44, 48, 52, 64, 64, 72], evT: [0.62, 0.65, 0.68, 0.78, 0.78, 0.85], cw: [55, 66, 68.75, 71.5, 74.25, 77] }, // 서사라(공격력은 단계마다 +5, 4·5돌파 점프력은 +5)
    45: { st: [[3, 5, 0, 1], [1, 5, 0, 1], [3, 0, 0, 1], [0, 2, 3, 1], [0, 3, 2, 1]], sun: [15, 20, 25, 25, 30, 35], he: [41, 43.1, 45.1, 47.2, 47.2, 47.2], cd: [7, 6, 5, 5, 4, 4], dur: [5, 6, 6, 7, 7, 8], fA: [27, 30, 30, 33, 33, 33], fD: [51, 52, 52, 53, 53, 53], fS: [30.5, 31, 31, 31.5, 31.5, 31.5], fJ: [29, 29, 29, 29, 29, 29] }, // 루카스
    46: { st: [[4, 5, 3, 4], [3, 5, 3, 2], [0, 5, 3, 1], [0, 5, 3, 2], [3, 5, 3, 1]], kv: [0, 20, 40, 80, 100, 200], kb: [30, 36, 42, 54, 60, 90], air: [100, 110, 110, 125, 145, 160] }, // 류현
    43: { st: [[2, 3, 3, 2], [3, 2, 2, 2], [0, 5, 1, 1], [2, 5, 2, 0], [3, 0, 2, 0]], ab: [24, 25.2, 26.4, 27.6, 30, 30] }, // 엘리오
    7: { st: [[0, 2, 2, 0], [2, 0, 0, 2], [0, 6, 6, 0], [2, 0, 0, 1], [3, 0, 0, 0]], cd: [10, 10, 10, 10, 10, 10], dur: [6, 6, 7, 7, 7, 7] }, // 김희성
    33: { st: [[0, 0, 0, 0], [5, 10, 2, 0], [5, 10, 0, 0], [2, 5, 0, 0], [3, 0, 0, 0]], par: [100, 110, 120, 130, 130, 130] }, // 이사벨
    31: { st: [[0, 5, 5, 0], [0, 5, 5, 0], [0, 5, 5, 0], [0, 5, 5, 0], [0, 5, 5, 0]], dur: [8, 9, 10, 10, 11, 12], cd: [20, 19, 18, 17, 16, 15] }, // 리시아(능력치는 전과 같이 단계마다 수비력·스피드 +5)
    56: { st: [[0, 5, 5, 0], [0, 5, 5, 0], [0, 5, 5, 0], [0, 5, 5, 0], [0, 5, 5, 0]], dur: [8, 9, 10, 10, 11, 12], cd: [20, 19, 18, 17, 16, 15] }, // 정소희(능력치는 전과 같이 단계마다 수비력·스피드 +5)
    [HANC]: { st: [[2, 1, 1, 2], [1, 2, 2, 1], [2, 2, 1, 1], [1, 2, 2, 1], [1, 1, 1, 2]], cd: [30, 28, 26, 24, 22, 20] }, // 한철
    [SELENE]: { st: [[2, 1, 1, 2], [1, 2, 2, 1], [2, 2, 1, 1], [1, 2, 2, 1], [1, 1, 1, 2]], cd: [30, 28, 26, 24, 22, 20] }, // 셀레네
    [IORI]: { st: [[2, 1, 1, 2], [1, 2, 2, 1], [2, 2, 1, 1], [1, 2, 2, 1], [1, 1, 1, 2]], cd: [20, 19, 18, 17, 15, 14] }, // 쿠와바라 이오리
    [JUNG]: { st: [[1, 2, 2, 2], [1, 2, 2, 1], [2, 2, 2, 1], [0, 3, 2, 1], [1, 2, 1, 1]], cd: [30, 28, 26, 24, 22, 20] }, // 한정온: 무풍 대기
    [KANG]: { st: [[2, 1, 1, 2], [1, 2, 2, 1], [2, 2, 2, 1], [0, 3, 3, 0], [0, 2, 2, 0]] }, // 서강혁: 돌파로 오르는 능력치는 라울과 똑같이(같은 돌파면 공격력이 늘 1 높게)
  };
  const btx = (cid, key, lv, d) => { const t = BTX[cid] && BTX[cid][key]; return t ? t[lv || 0] : d; };
  const btSum = (cid, lv) => { const o = [0, 0, 0, 0]; if (BTX[cid]) for (let i = 0; i < lv; i++) for (let j = 0; j < 4; j++) o[j] += BTX[cid].st[i][j]; return o; };
  // 화면에 보이는 특성별 돌파 수치. 위력은 원작 숫자가 아니라 우리 게임에서 0돌파보다 실제로 오르는 비율(atk: 지금 공격력)
  function btLines(cid, lv, atk) {
    const q = (k) => btx(cid, k, lv), L = [], up = (x) => (lv ? `+${Math.round((x - 1) * 1000) / 10}%` : '기본'), pc = (k) => up(pctUp(cid, k, lv)), fl = (k) => up(flatUp(cid, k, lv, atk));
    if (cid === 6) L.push(['천둥 스파이크', `공의 위력 ${pc('th')}`], ['스파크', `위력 +${q('spark')}%`]);
    if (cid === 25) L.push(['비스트 스파이커', `전방향 위력 최대 ${fl('bf')}`, `후방향 위력 최대 ${fl('bb')}`, `후방향 충전 속도 +${q('bs')}%`], ['암야', `최대 공격력 +${q('nA')}`, `최대 스피드 +${q('nS')}`]);
    if (cid === 26) L.push(['태풍', `대기 시간 ${q('cd')}초`, `지속 시간 ${q('dur')}초`], ['폭풍전야', `상대 팀 스피드 -${q('evS')}%`, `지속 시간 ${q('evT')}초`], ['칼바람', `공의 위력 ${fl('cw')}`]);
    if (cid === 45) L.push(['흑점 폭발', `발동 확률 ${q('sun')}%`], ['헬리오스', `최대 공의 위력 ${pc('he')}`], ['플레어', `공격력 +${q('fA')} · 수비력 +${q('fD')}`, `스피드 +${Math.round(q('fS'))} · 점프력 +${q('fJ')}`, `대기 시간 ${q('cd')}초`, `지속 시간 ${q('dur')}초`]);
    if (cid === 46) L.push(['청룡', `게이지 충전 속도 +${q('kv')}%`, `기본 충전량 ${q('kb') - 30}%`], ['비상', `공중 이동 속도 ${q('air')}%`]);
    if (cid === 43) L.push(['심연의 토스', `공의 위력 최대 +${q('ab')}%`]);
    if (cid === 56) L.push(['뇌운', `대기 시간 ${q('cd')}초`, `지속 시간 ${q('dur')}초`]);
    if (cid === 31) L.push(['해 토스', `대기 시간 ${q('cd')}초`, `지속 시간 ${q('dur')}초`]);
    if (cid === HANC) L.push(['천근추', `대기 시간 ${q('cd')}초`]);
    if (cid === SELENE) L.push(['만월', `대기 시간 ${q('cd')}초`]);
    if (cid === IORI) L.push(['접지', `대기 시간 ${q('cd')}초`]);
    if (cid === JUNG) L.push(['무풍', `대기 시간 ${q('cd')}초`]);
    if (cid === 7) L.push(['절대 방어', `대기 시간 ${q('cd')}초`, `지속 시간 ${q('dur')}초`]);
    if (cid === 33) L.push(['패링', `게이지 최대치 ${q('par')}`]);
    return L;
  }
  // 청룡(류현): 돌파할수록 기본으로 차 있는 양이 많고 빨리 참. k = 공중에서 쓴 게이지(0~1) → 실제 위력(0~1)
  const kiF = (cid, lv, k) => Math.min(1, (btx(cid, 'kb', lv, 30) - 30) / 100 + k * (1 + btx(cid, 'kv', lv, 0) / 100));
  // 공의 위력 배율: 0돌파의 특성 보너스는 지금 공 속도·위력에 이미 들어 있으므로, 돌파로 더 늘어난 만큼만 곱함
  const pctUp = (cid, key, lv) => (BTX[cid] && BTX[cid][key] ? (100 + btx(cid, key, lv)) / (100 + btx(cid, key, 0)) : 1);
  const flatUp = (cid, key, lv, atk) => (BTX[cid] && BTX[cid][key] ? (atk + btx(cid, key, lv)) / (atk + btx(cid, key, 0)) : 1);
  const BT_COST = [1, 1, 1, 1, 1];                       // 다음 단계로 가는 데 드는 조각 수(조각 1개 = 1돌파)
  const BT_STEP = 0.02;                                  // 돌파 한 단계마다 해당 능력치 +2%
  const BT_DEF = 3;                                      // 돌파 한 단계마다 수비력 +3
  const DEFAULT_LINEUP = [[0, 2, 4], [1, 3, 5]];
  // 라인업 검사: 포지션에 맞는 캐릭터 id만, 아니면 기본값
  function cleanLineup(lu, k, any) { // any: 리그 상대 팀은 원래 포지션이 아닌 자리에도 설 수 있음
    const d = DEFAULT_LINEUP[k];
    if (!Array.isArray(lu) || lu.length !== 3) return d.slice();
    const o = lu.map((id, r) => (CHARS[id] && (any || CHARS[id].role === r) ? id : d[r])); if (!any && sameIn(o[2], o, 2)) o[2] = d[2]; return o; // 서사라는 윙과 세터로 동시에 못 섬
  }
  const NAMES = [['정강윤', '윤태오', '송하린'], ['박서진', '최도현', '임유나']];
  const NUMBERS = [[7, 12, 3], [9, 14, 1]];
  const SLOT_X = [C.SERVE_X, 5.2, 2.0];   // 로테이션 자리: [맨 뒤, 가운데, 네트 앞]
  const START_ROT = [0, 2, 1];             // 맨 뒤 WS, 가운데 S, 네트 앞 MB
  const SET_SPOT = 1.5;                    // 리시브 목표(세터 자리)
  const HIT = [{ x: 3.0, y: 3.55, T: 1.5 }, { x: 0.9, y: 3.65, T: 0.9 }]; // 윙 오픈 / 미들 속공 타점

  const sgn = (v) => (v < 0 ? -1 : 1);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // 난수: 게임마다 시드를 둔 결정적 난수(서버와 휴대폰이 같은 상태에서 같은 결과를 내야 예측·되감기가 맞음)
  let RS = null; // 지금 계산 중인 게임
  function rand() {
    if (!RS) return Math.random();
    let t = (RS.rs = (RS.rs + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rnd = (a, b) => a + rand() * (b - a);
  // 기기마다 결과가 같은 수학 함수(Math.hypot·sin·cos·pow는 브라우저마다 마지막 자리가 달라 아이폰에서 예측이 어긋났음 — 더하기·곱하기·제곱근만 씀)
  const hyp = (a, b, c) => Math.sqrt(a * a + b * b + (c === undefined ? 0 : c * c));
  function dsin(x) {
    const k = Math.round(x * (2 / Math.PI)), r = (x - k * 1.5707963267341256) - k * 6.077100506506192e-11, q = ((k % 4) + 4) % 4, r2 = r * r;
    const s = r * (1 + r2 * (-1 / 6 + r2 * (1 / 120 + r2 * (-1 / 5040 + r2 * (1 / 362880 + r2 * (-1 / 39916800 + r2 / 6227020800))))));
    const co = 1 + r2 * (-0.5 + r2 * (1 / 24 + r2 * (-1 / 720 + r2 * (1 / 40320 + r2 * (-1 / 3628800 + r2 / 479001600)))));
    return q === 0 ? s : q === 1 ? co : q === 2 ? -s : -co;
  }
  const dcos = (x) => dsin(x + Math.PI / 2);
  const POW12 = [-0.0030001107669494487, 0.5341704967033033, 1.66303552540296, -5.10525918518123, 13.989156607597524, -28.47536101078123, 41.0824061344309, -40.55521750085749, 25.96094633028498, -9.689117980085253, 1.5982415745289564];
  function pow12(x) { let s = 0; for (let i = POW12.length - 1; i >= 0; i--) s = s * x + POW12[i]; return s; } // x^1.2 (0.1~1 구간, 오차 0.000002)
  const ti = (side) => (side < 0 ? 0 : 1);
  const EMPTY = { l: 0, r: 0, sp: 0, rp: 0, rh: 0, jp: 0, jh: 0 };
  const bossV = (p, gq) => (p.bs && p.bs.kmh ? p.bs.kmh * ({ PERFECT: 1, GREAT: 0.94, GOOD: 0.85, BAD: 0 })[gq] / 3.6 / C.SPEED : 0); // 리그 보스: 정해진 공 속도(m/s)
  const jumpV = (h) => Math.sqrt(2 * C.G * h);
  // 블로킹을 뺀 모든 점프는 오르내리는 중력만 JUMP_G배(높이는 그대로, 공 중력도 그대로). 특수 점프가 있는 선수(니시카와·라울·서사라·루카스·류현·제니)는 자기 점프 그대로
  const kiMul = (g, p) => (teamHas(g, p.side, 'innerflow') ? KI_FLOW : 1) * (cardL(g, p.side, 's46') && p.cid === 46 ? 2 : 1); // 청룡 게이지 속도(격체전력 · 용오름 카드)
  const HEAVY_SP = 0.7; // 만근추(한철 카드): 천근추 동안 낮아지는 상대 스파이크 점프 높이(m). 블로킹과 같음. 봇 경기에서 0.4는 아무 도움이 안 됐음
  const HEAVY_H = 0.7, KI_FLOW = 1.3; // 한철: 천근추로 낮아지는 상대 블로킹 높이(m) / 격체전력: 류현 게이지 속도
  const SPB_H = 0.25, SPB_G = 1.5; // S+ 미들(spload) 블로킹 점프: 더 높이 뛰는 높이(m, 끝까지 모았을 때) / 솟을 때만 중력·속도를 키워 꼭대기까지 걸리는 시간이 1/√1.5(약 18% 짧음), 내려올 때는 보통
  const JUMP_G = 1.2, ownJump = (p) => { const T = p.R0.T; return !!(T.thunder || T.beast || T.gust || T.helios || T.dragon || T.charge); };
  const vyN = (p) => (p.jg ? p.vy / JUMP_G : p.vy); // 정점까지 남은 시간을 보통 중력 기준 속도로 바꾼 값(블로킹 타이밍용)
  const upT = (p, h) => Math.sqrt(2 * Math.max(0, h) / ((ownJump(p) ? 1 : JUMP_G) * C.G * (p.R.grav || 1) * (p.R.hvG || 1))); // 그 높이까지 올라가는 시간(저중력 반영)

  // ===== 능력치(공격력·수비력·스피드·점프력) =====
  // 선수마다 능력치별 최대치(CAPS)가 있고, 등급별로 네 능력치 합의 상한(GRADE_SUM)이 있음.
  // 처음엔 합이 (상한 - 성장 포인트 60)이고, 코인으로 1씩 올림(최대치·등급 합 안에서). 돌파 보너스는 상한에 안 셈
  const STAT_KEYS = ['atk', 'def', 'spd', 'jmp'];
  const CAPS = {
    6: [195, 160, 160, 180], 25: [200, 155, 145, 160], 26: [180, 155, 190, 175],
    // 순서 [공격력, 수비력, 스피드, 점프력]
    27: [150, 150, 150, 150], 28: [175, 155, 165, 165], 29: [170, 150, 170, 165], 30: [185, 135, 115, 165], 31: [100, 175, 175, 135], 32: [165, 155, 160, 165],
    45: [200, 150, 160, 170], 46: [195, 160, 160, 170], 47: [155, 155, 155, 155], 48: [165, 160, 160, 160], 49: [160, 160, 160, 160], 50: [150, 145, 150, 145],
    51: [170, 115, 140, 160], 52: [175, 145, 155, 170], 53: [155, 170, 160, 160], 54: [170, 175, 180, 170], 55: [160, 150, 155, 160], 56: [155, 165, 165, 155], 57: [145, 155, 155, 160], 58: [160, 150, 150, 150],
    39: [155, 155, 155, 155], 40: [165, 160, 160, 160], 41: [155, 155, 155, 155], 42: [150, 160, 145, 160], 43: [165, 165, 155, 165], 44: [160, 165, 160, 165],
    33: [130, 200, 155, 130], 34: [160, 160, 160, 160], 35: [180, 165, 150, 165], 36: [155, 155, 155, 155], 37: [155, 180, 160, 170], 38: [170, 155, 155, 165],
    7: [170, 155, 155, 165], 8: [175, 160, 160, 160], 9: [150, 160, 160, 150], 11: [185, 160, 180, 170], 12: [165, 170, 170, 160], // S 585
    10: [155, 155, 155, 155],                                                                           // S- 575
    13: [185, 145, 150, 165], 18: [140, 180, 170, 145],                                                 // A+ 565
    14: [170, 150, 165, 160], 15: [155, 165, 135, 175], 17: [135, 170, 165, 145],                       // A 555
    16: [160, 150, 135, 170],                                                                           // A- 545
    19: [170, 140, 150, 150], 23: [125, 175, 165, 135],                                                 // B+ 535
    20: [160, 150, 150, 150], 21: [150, 150, 135, 160],                                                 // B 525
    22: [145, 145, 130, 160], 24: [130, 160, 150, 140],                                                 // B- 515
    0: [160, 130, 140, 140], 1: [140, 140, 160, 140], 2: [140, 140, 125, 155], 3: [150, 130, 150, 140], 4: [120, 150, 145, 130], 5: [115, 160, 155, 125], // C 495
  };
  const UP_POOL = 60;                                       // 코인으로 올릴 수 있는 성장 포인트(선수당)
  const gradeSum = (gr) => 485 + 10 * Math.max(0, GRADES.indexOf(gr)); // C- 485 … S+ 595
  const capsOf = (cid) => CAPS[cid] || (CHARS[cid] && CHARS[cid].caps) || [130, 130, 130, 130];
  // 처음 능력치: 최대치 × 비율. 비율은 "아무 두 능력치든 최대치까지 올려도 등급 합을 안 넘게" 정함
  // (r ≤ (등급 합 - 가장 큰 두 최대치) / (최대치 합 - 가장 큰 두 최대치)) → 최소 두 능력은 만렙 가능
  const _base = {};
  const BASE_OVR = { 33: [110, 170, 125, 110] }; // 이사벨: 기본 스피드를 낮춰 공격력·수비력·점프력은 최대치까지 찍을 수 있게(110+170+125+110 + 성장 70 = 585)
  function baseAlloc(cid) {
    if (_base[cid]) return _base[cid].slice();
    if (BASE_OVR[cid]) { _base[cid] = BASE_OVR[cid].slice(); return _base[cid].slice(); }
    if (CHARS[cid] && CHARS[cid].maxed) return (_base[cid] = capsOf(cid).slice()).slice(); // 한결: S+등급 합 한도(595)까지 다 찍은 상태로 줌(코인으로 올릴 것 없음)
    const cap = capsOf(cid), ch = CHARS[cid], G = gradeSum(ch ? ch.grade : 'C'), sc = cap.reduce((a, b) => a + b, 0);
    const top2 = cap.slice().sort((a, b) => b - a).slice(0, 2).reduce((a, b) => a + b, 0);
    const r = Math.min(0.85, (G - top2) / Math.max(1, sc - top2));
    const a = cap.map((v) => Math.floor(v * r));
    _base[cid] = a; return a.slice();
  }
  const poolOf = (cid) => { const ch = CHARS[cid]; return gradeSum(ch ? ch.grade : 'C') - baseAlloc(cid).reduce((a, b) => a + b, 0); }; // 코인으로 올릴 수 있는 포인트
  // 유저가 키우는 S+는 등급 합 595 위로 50점 더 찍을 수 있음(이오리가 공·수·점을 모두 만렙까지). CPU 팀(스토리·리그·탑)은 전처럼 poolOf까지만. 처음 값과 강화 비용은 그대로라 이미 키운 선수도 그대로 이어짐
  const SP_PTS = 50, sumMax = (cid) => { const ch = CHARS[cid], c = capsOf(cid).reduce((a, b) => a + b, 0); return Math.min(c, gradeSum(ch ? ch.grade : 'C') + (ch && ch.grade === 'S+' ? SP_PTS : 0)); };
  const poolMax = (cid) => sumMax(cid) - baseAlloc(cid).reduce((a, b) => a + b, 0);
  // 저장된 능력치가 규칙 안인지 확인(아니면 처음 값). 처음 값보다 낮을 수 없고, 최대치·등급 합을 넘을 수 없음
  function cleanAlloc(cid, a) {
    const b0 = baseAlloc(cid), cap = capsOf(cid), ch = CHARS[cid];
    if (!Array.isArray(a) || a.length !== 4) return b0;
    const v = a.map((x, i) => Math.round(Number(x) || 0));
    if (v.some((x, i) => x < b0[i] || x > cap[i]) || v.reduce((x, y) => x + y, 0) > Math.max(gradeSum(ch ? ch.grade : 'C'), sumMax(cid))) return b0;
    return v;
  }
  const allocUsed = (cid, a) => cleanAlloc(cid, a).reduce((x, y) => x + y, 0) - baseAlloc(cid).reduce((x, y) => x + y, 0);
  // 다음 1포인트 비용(코인): 많이 올릴수록 비싸짐. S+는 60포인트 다 올리면 약 3,000코인, 낮은 등급은 더 쌈
  function upCost(cid, used) { // 처음엔 싸고 갈수록 비쌈. 다 올리면 S+ 약 3,000코인(낮은 등급일수록 쌈)
    const ch = CHARS[cid], gi = Math.max(0, GRADES.indexOf(ch ? ch.grade : 'C')), P = Math.max(1, poolOf(cid)), gf = 0.4 + 0.6 * gi / (GRADES.length - 1);
    return Math.max(1, Math.round(gf * 3000 * (0.5 / P + 0.5 * (2 * used + 1) / (P * P))));
  }
  // CPU용: 처음 값 + n포인트를 최대치까지 남은 만큼 비례해서 나눔
  function autoAlloc(cid, n) {
    const a = baseAlloc(cid), cap = capsOf(cid);
    for (let left = Math.min(Math.max(poolOf(cid), poolMax(cid)), Math.round(n)), i = 0, guard = 0; left > 0 && guard < 999; guard++, i = (i + 1) % 4) {
      const room = cap.map((v, j) => v - a[j]); const best = room.indexOf(Math.max(...room)); if (room[best] <= 0) break; a[best]++; left--; void i;
    }
    return a;
  }
  // 돌파: 한 단계마다 그 선수의 돌파 능력치 두 개가 +5(상한·등급 합과 별개)
  const BT_KEY = { power: 0, def: 1, speed: 2, jump: 3, reach: 3 };
  function statVals(cid, btLv, alloc) {
    const ch = CHARS[cid], lv = clamp(Math.round(btLv || 0), 0, BT_MAX), v = cleanAlloc(cid, alloc).slice();
    if (BTX[cid]) { btSum(cid, lv).forEach((x, i) => { v[i] += x; }); return v; }
    if (ch) for (const k of ch.bt) if (BT_KEY[k] != null) { const hi = ch.btHi && ch.btHi[0] === k ? Math.max(0, lv - 2) : 0; v[BT_KEY[k]] += 5 * (lv - hi); if (hi) v[BT_KEY[ch.btHi[1]]] += 5 * hi; } // btHi: 3~5돌파에서는 앞의 능력치 대신 뒤의 능력치가 오름
    return v;
  }
  // 능력치 → 실제 성능. 170 근처부터 가파르게 오름(미분계수가 커지는 지수 느낌), 예시 선수 값에 맞춘 점들을 이은 곡선
  const curve = (pts) => (x) => {
    if (x <= pts[0][0]) return pts[0][1] + (x - pts[0][0]) * (pts[1][1] - pts[0][1]) / (pts[1][0] - pts[0][0]);
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    const n = pts.length; return pts[n - 1][1] + (x - pts[n - 1][0]) * (pts[n - 1][1] - pts[n - 2][1]) / (pts[n - 1][0] - pts[n - 2][0]);
  };
  const SHOW_KMH = 2 / 3; // 화면·설명에 보이는 속도 = 실제 계산 속도의 2/3(보이는 숫자만. 공의 움직임·위력·판정은 그대로). 특성 설명의 km 숫자도 이 배율로 적을 것
  const KMH_OF = curve([[110, 110], [140, 124], [160, 138], [170, 147], [180, 160], [195, 170], [200, 180], [215, 205], [260, 225]]);   // 공격력 → 최고 공 속도(km/h) — 215 넘으면 아주 조금씩만 오름
  const TOP_OF = curve([[110, 3.1], [140, 3.42], [160, 3.7], [175, 3.8], [180, 3.82], [195, 4.0], [210, 4.22]]);             // 점프력 → 손끝 최고 타점(m)
  const SPD0_OF = curve([[110, 6.2], [140, 6.8], [160, 7.25], [170, 7.6], [180, 8.05], [190, 8.6], [210, 9.8]]); // 공중 이동·서브 도움닫기에 쓰는 속도
  // 달리기는 원작 녹화(엘리오 약 12.7, 아연 11.2, 한기태 10.5 m/s)에 맞춤: 보통 선수 11 m/s, 빠른 선수 13 m/s대(배속 1.15 곱한 값)
  const SPD_OF = curve([[110, 8.9], [140, 9.6], [160, 10.0], [170, 10.3], [180, 10.6], [190, 11.0], [210, 11.8]]);              // 스피드 → 달리기 속도(m/s)
  const DEF_OF = curve([[110, 90], [140, 98], [160, 105], [170, 110], [180, 116], [190, 123]]);                              // 수비력 → 리시브 수비 값
  // S+ 전용 패시브: 항상 더해지는 능력치 [공격력, 수비력, 스피드, 점프력]
  const SP_EX = { 6: [20, 0, 0, 0], 25: [0, 0, 0, 20], 26: [10, 0, 40, 0], 46: [20, 0, 0, 0], [KANG]: [0, 0, 0, 20], [JUNG]: [0, 0, 0, 20], [IORI]: [0, 0, 0, 20], [SELENE]: [0, 0, 0, 20], [HANC]: [0, 0, 0, 20], [SARA_SE]: [0, 0, 20, 0] };
  const HEL_J = 0.98, HEL_G = 0.52, TH_TOP_MIN = 4.3, TH_TOP_ADD = 0.48; // 루카스 스파이크 점프 추가 높이 / 번개 점프 최소 타점·추가 높이
  function charStats(cid, btLv, alloc, extra) {
    const ch = CHARS[cid], lv = clamp(Math.round(btLv || 0), 0, BT_MAX);
    const base = ROLES[ch ? ch.role : 0];
    const sv = statVals(cid, lv, alloc); if (extra) for (let i = 0; i < 4; i++) sv[i] += extra[i] || 0; if (SP_EX[cid]) for (let i = 0; i < 4; i++) sv[i] += SP_EX[cid][i];
    const tr = ch && ch.trait ? ch.trait.id : '';
    const T = {}, TV = {}; if (ch) for (const x of ch.traits) { T[x.id] = true; TV[x.id] = x; }
    const tv = (id, d) => (TV[id] && TV[id].v != null ? TV[id].v : d);
    const smash = T.smash ? 1 + tv('smash', 0.08) + 0.01 * lv : 1;
    const reach = (ch ? ch.cm : 185) / 100 * 0.95; let top = T.zone ? Math.max(4.5, TOP_OF(sv[3] - 20)) + TOP_OF(sv[3]) - TOP_OF(sv[3] - 20) : T.helios ? TOP_OF(Math.min(sv[3], CAPS[cid] ? CAPS[cid][3] : 170)) + HEL_J : /* 루카스: 레벨·돌파·플레어로 점프력이 올라도 0돌파 만렙 높이까지만 */ TOP_OF(sv[3]); // 서 있는 손 높이는 키로, 최고 타점은 점프력으로(라울: 4.5 m, 루카스: 약 5 m — 실제 타점은 날아들며 낮아짐)
    if (ch && ch.topMax) top = Math.min(top, ch.topMax);
    const jumpH = Math.max(0.4, top - reach);
    // 돌파로 오른 공격력은 공 속도에 아주 조금만(단계당 +1.5 km/h) — 공 속도는 능력치 상한 기준으로 맞춤
    const btAtk = BTX[cid] ? btSum(cid, lv)[0] : ch && ch.bt.some((k2) => BT_KEY[k2] === 0) ? 5 * lv : 0;
    const maxKmh = Math.round((KMH_OF(sv[0] - btAtk) + 1.5 * btAtk / 5) * smash);
    // 번개 점프: 손끝 최소 4.1 m(점프력을 많이 올려 능력치 타점 +0.28 m가 더 높으면 그만큼), 번개가 안 뜬 점프는 능력치 그대로
    const thunderJ = T.thunder ? Math.max(TH_TOP_MIN, top + TH_TOP_ADD) - reach : 0; // 번개(구간 안)는 능력치와 상관없이 최소 4.1 m
    return Object.assign({}, base, {
      sv, maxKmh, top, thunderJ, speed: SPD_OF(sv[2]), spd0: SPD0_OF(sv[2]), jump: jumpH, reach, h: base.h * (ch && ch.cm < 120 ? ch.cm / 185 : 1), /* 아주 작은 선수는 몸통 판정도 작게 */ def: DEF_OF(sv[1]), bt: lv, trait: tr, T, TV,
      power: maxKmh / (36 * 3.6 * C.SPEED) * 1.03,                            // PERFECT 스파이크가 최고 공 속도에 닿는 세기
      // 특성 효과(돌파할수록 강해짐)
      grav: T.helios ? HEL_G : 1, helJ: T.helios ? HEL_J : 0, // 저중력(루카스): 높이는 점프력 170에서 약 4.7 m, 중력이 약해 오래 떠 있음
      smash, slideMul: T.dash ? 1.2 + 0.03 * lv : 1, wallMul: T.wall ? 1 + tv('wall', 0.15) + 0.02 * lv : 1,
      quickMul: T.quick ? 1.1 + 0.015 * lv : 1, setErr: T.precise ? 1 - tv('precise', 0.4) - 0.05 * lv : 1, recvCost: T.guard ? 1 - tv('guard', 0.25) - 0.03 * lv : 1,
      serveMul: T.serveup ? 1.06 : 1,
    });
  }
  function makePlayer(side, role, cid, btLv, alloc, plus) {
    const base = ROLES[role];
    const RR = charStats(cid, btLv, alloc, plus);
    const alloc0 = cleanAlloc(cid, alloc);
    const act = CHARS[cid] && CHARS[cid].active;
    return {
      side, role, cid, alloc: alloc0, plus: plus || null, R: RR, R0: RR, sk: act ? act.id : '', skT: act && act.id === 'farset' ? 1 : 0, // 천방지축은 처음부터 켜져 있음
      cdT: act ? btx(cid, 'cd', RR.bt, skillT(act.id).cd) : 0, lockT: 0, x: side * base.home, y: 0, vx: 0, vy: 0,
      state: 'run', t: 0, charge: 0, spikeT: 0, spiked: false, blocking: false,
      slideDir: -side, moveDir: 0, hitCd: 0, act: 0, stam: 100,
    };
  }

  // 로테이션: [맨 뒤(첫 서브), 가운데, 네트 앞] 역할 순서. 0·1·2가 한 번씩 있어야 함
  function cleanRot(a) { return Array.isArray(a) && a.length === 3 && [0, 1, 2].every((r) => a.map(Number).includes(r)) ? a.map(Number) : START_ROT.slice(); }
  // 서브 종류(역할별): 0 기본(서서 때림) · 1 플로터(작은 점프, 회전 없이 흔들림) · 2 스파이크(도움닫기 점프)
  const SV_NAMES = ['기본', '플로터', '스파이크'];
  function cleanSvt(a, lu) {
    return [0, 1, 2].map((r) => { const v = Array.isArray(a) ? Math.round(Number(a[r])) : NaN; if (v >= 0 && v <= 2) return v;
      const ch = CHARS[lu ? lu[r] : -1], T = ch ? ch.traits.map((q) => q.id) : [];
      return T.some((t) => t === 'thunder' || t === 'beast' || t === 'longtoss' || t === 'hybrid') ? 2 : r === 0 ? 2 : 1; }); // 기본값: 서브 특성 있거나 WS면 스파이크, 나머지 플로터
  }
  function createGame(opts) {
    opts = opts || {};
    const g = {
      players: [],
      ball: { x: 0, y: 0, vx: 0, vy: 0, lastSide: 0, lastRole: -1, spiked: false, held: true },
      touches: [0, 0], score: [0, 0],
      teamNames: opts.teamNames || ['우리팀', '상대팀'],
      rot: [cleanRot(opts.rot && opts.rot[0]), cleanRot(opts.rot && opts.rot[1])],
      state: 'serve', stateT: 0, serveSide: -1, serveStage: 0, serveQ: 0,
      ctrl: [0, 0], attacker: [-1, -1], setFor: [-1, -1], subSetter: [-1, -1],
      human: opts.human ? opts.human.slice() : [0, -1], // 팀별 사람이 조작하는 역할(-1 = CPU)
      msg: '', winner: 0, events: [], log: [], time: 0, tstam: [100, 100], tmax: [100, 100], ailv: opts.ailv ? opts.ailv.slice() : [0.8, 0.8], aceRun: [0, 0], mark: [-1, -1], firstR: [-1, -1],
    };
    g.lineup = [cleanLineup(opts.lineup && opts.lineup[0], 0, opts.anyMine), cleanLineup(opts.lineup && opts.lineup[1], 1, opts.any)];
    const btOf = (k, r) => { const a = opts.bt && opts.bt[k]; return a ? Number(a[r]) || 0 : 0; };
    g.bt = [[0, 1, 2].map((r) => btOf(0, r)), [0, 1, 2].map((r) => btOf(1, r))];
    g.svt = [cleanSvt(opts.svt && opts.svt[0], g.lineup[0]), cleanSvt(opts.svt && opts.svt[1], g.lineup[1])];
    g.st = [0, 1].map((k) => [0, 1, 2].map((r) => cleanAlloc(g.lineup[k][r], opts.st && opts.st[k] && opts.st[k][r])));
    // plus: 리그 CPU 전용 추가 능력치 [공, 수, 스, 점](유저 상한·돌파와 별개로 더해짐)
    const plusOf = (k, r) => { const a = opts.plus && opts.plus[k] && opts.plus[k][r]; return Array.isArray(a) && a.some((x) => x) ? a.slice(0, 4).map((x) => Math.round(Number(x) || 0)) : null; };
    for (const side of [-1, 1]) for (let r = 0; r < 3; r++) g.players.push(makePlayer(side, r, g.lineup[ti(side)][r], g.bt[ti(side)][r], g.st[ti(side)][r], plusOf(ti(side), r)));
    g.raid = RAID[opts.raid] ? opts.raid : null; // 레이드 보스전
    { const a = opts.cards, c = a ? [cleanCards(a[0]), cleanCards(a[1])] : null; g.cards = c && (c[0] || c[1]) ? c : null; g.cs = [0, 1].map(() => ({ run: 0, ace: 0, ft: null, sl: 0, kj: 0, kn: 0 })); g.fresh = opts.fresh || null; g.nx = 0; g.tire = !!opts.tire; } // 아레나 카드
    g.kUp = opts.kUp || null; // 팀별 스파이크·서브 최고 속도 추가(km/h, 심연의 탑 CPU: 층마다 조금씩)
    g.skill = opts.skill || null; // 팀별 판단력(0~1, 심연의 탑 CPU): 능력치가 아니라 읽기·위치 선정·받는 방법·막힐 공격 피하기가 좋아짐
    g.blkQ = opts.blkQ || null; // 팀별: 서사라 돌풍을 미리 읽고 서사라가 뜨는 순간 같이 뛸 확률(심연의 탑 CPU). 못 읽으면 평소처럼 늦게 뜀
    g.ftoss = [0, 1].map((i) => !!(Array.isArray(opts.sens) && Array.isArray(opts.sens[i]) && opts.sens[i][3])); // 전위 토스(세터 설정): 팀별
    g.sens = Array.isArray(opts.sens) ? [0, 1].map((i) => (Array.isArray(opts.sens[i]) ? [0, 1, 2].map((r) => !!opts.sens[i][r]) : null)) : null; // 센시티브 블로킹: 팀별 [윙, 미들, 세터]
    g.blkTop = opts.blkTop || null; // 팀별 블로킹 손끝 높이(m, 심연의 탑 CPU): 덜 모으고 뛰어도 이 높이까지
    g.hmax = opts.hmax || null; // 팀별 손끝 최고 높이 상한(m, 심연의 탑 CPU: 층마다 4.5~5.1) — 특성·스킬로도 못 넘음
    if (opts.cap) for (const q of g.players) { const c = opts.cap[ti(q.side)] && opts.cap[ti(q.side)][q.role]; if (c) q.topCap = c; } // 리그용 약한 선수: 손끝 최고 높이 제한
    if (opts.boss) for (const q of g.players) { const c = opts.boss[ti(q.side)] && opts.boss[ti(q.side)][q.role]; if (c) q.bs = { top: c.top || 0, kmh: c.kmh || 0, th: c.th == null ? -1 : c.th }; } // 리그 보스: 정해진 타점·공 속도·번개 확률
    // 나비(클라이드): 고양이 한 마리 + 팀 체력 최대치 +15%
    g.cat = [-1, 1].map((side) => (g.players.some((q) => q.side === side && q.R0.T.butterfly) ? { x: side * 4.5, f: side, run: 0, tx: side * 4.5, wt: 0 } : null));
    for (const k of [0, 1]) if (g.cat[k]) { g.tmax[k] = 115; g.tstam[k] = 115; }
    // 리그 규칙: ctr 카운터 리시브 · slDmg 슬라이딩도 체력 소모 · tm [우리, 상대] 체력 배율 · slFast 슬라이딩 뒤 빨리 일어남 · blkFast 블로킹 준비 빠름 · blkHigh 블로킹 점프 높음
    // cond 컨디션 확률·효과↑ · ys 마윤석 강화 · stat [공,수,스,점] 모두 추가 · rotLoss 연속 실점하면 로테이션 · tall 키(m) / sub: 상대 선수 교체 { r, at, cid, bt, st, plus }
    g.rule = opts.rule || null; g.sub = opts.sub || null; g.lossRun = [0, 0];
    if (g.rule && g.rule.tm) for (const k of [0, 1]) { g.tmax[k] = Math.round(g.tmax[k] * g.rule.tm[k]); g.tstam[k] = g.tmax[k]; }
    if (!opts.noBond) for (const q of g.players) { const e = bondOf(q.cid, g.players.some((z) => z.side === q.side && z.cid === MATE[q.cid]), q.R0.bt); if (e && !(q.cid === NPC.sm_se && cardL(g, q.side, 's133') && !g.players.some((z) => z.side === q.side && z.cid === 58))) { q.plus = e.map((v, i) => v + (q.plus ? q.plus[i] : 0)); q.R = q.R0 = charStats(q.cid, q.R0.bt, q.alloc, q.plus); } } // 백시우·한결의 호흡(스토리 경기는 세기를 따로 맞추므로 제외)
    for (const q of g.players) { const s0 = opts.siu && cleanSiu(opts.siu[ti(q.side)]); if (q.cid === 58 && s0 != null) { q.siuSp = s0 === GRADES.length - 1; const e = siuPlus(s0); q.plus = e.map((v, i) => v + (q.plus ? q.plus[i] : 0)); q.R = q.R0 = charStats(q.cid, q.R0.bt, q.alloc, q.plus); } }
    for (const q of g.players) { const sn = g.sens && g.sens[ti(q.side)] && g.sens[ti(q.side)][q.role] ? Math.round(sensCut(q.R0) / 2) : 0; if (sn) { q.plus = [0, 0, 0, 0].map((v, i) => (q.plus ? q.plus[i] : 0) + (i ? 0 : sn)); q.R = q.R0 = charStats(q.cid, q.R0.bt, q.alloc, q.plus); } } // 센시티브 블로킹: 깎인 점프력의 절반 → 공격력
    for (const q of g.players) if (q.sk === 'awaken' && !awkPair(g, q.side)) q.sk = ''; // 백시우가 없으면 스킬 없음
    for (const q of g.players) if (q.cid === 58 && !q.sk && cardL(g, q.side, 's58') && !awkPair(g, q.side)[0]) q.sk = 'awaken'; // 홀로서기(아레나 카드): 한결 없이 각성. 게이지도 백시우가 가짐
    resetRally(g);
    // 시작 카운트다운(초). 온라인은 서로 화면이 준비될 시간을 줌
    g.readyT = opts.ready == null ? 0 : opts.ready;
    g.win = opts.win > 0 ? opts.win | 0 : C.WIN; // 목표 점수(리그 1~4경기는 5점)
    if (g.readyT > 0) { g.state = 'ready'; g.stateT = 0; }
    g.rot0 = g.rot.map((r) => r.slice()); g.t0 = Date.now();
    g.rs = opts.seed != null ? opts.seed | 0 : (Math.random() * 4294967296) | 0;
    return g;
  }

  const P = (g, side, role) => g.players[ti(side) * 3 + role];
  const server = (g) => P(g, g.serveSide, g.rot[ti(g.serveSide)][0]);
  const front = (p) => -p.side; // 네트를 향하는 방향(+x 또는 -x)

  // 경기 기록(버그 추적용): [경기 시각(초), 종류, ...]. 공 터치는 누가(팀·역할·캐릭터·상태) 몇 번째로, 그때 6명 위치
  const r2_ = (v) => Math.round(v * 100) / 100;
  function L(g, ...a) { if (g.log && g.log.length < 30000) g.log.push([r2_(g.time)].concat(a)); }
  function ev(g, type, x, y, q, extra) {
    if (g.log && type !== 'start') L(g, 'E', type, g.ball.lastSide, g.ball.lastRole, r2_(x), r2_(y), q || '', extra == null ? '' : extra, g.score.join(':'));
    g.events.push([type, Math.round(x * 100) / 100, Math.round(y * 100) / 100, q || '', extra == null ? '' : extra]); }

  function resetRally(g) {
    const b = g.ball;
    if (g.sub && g.score[0] >= g.sub.at) { // 상대 선수 교체
      const u = g.sub, i = 3 + u.r; g.sub = null; g.lineup[1][u.r] = u.cid; g.bt[1][u.r] = u.bt || 0; g.st[1][u.r] = cleanAlloc(u.cid, u.st);
      g.players[i] = makePlayer(1, u.r, u.cid, u.bt || 0, g.st[1][u.r], u.plus || null); g.svt[1] = cleanSvt(null, g.lineup[1]); g.subEv = u.cid;
    }
    for (const p of g.players) {
      const slot = g.rot[ti(p.side)].indexOf(p.role);
      p.x = p.side * SLOT_X[slot];
      if (slot === 0 && p.side !== g.serveSide) p.x = p.side * 7.5; // 리시브 팀 맨 뒤는 코트 안
      Object.assign(p, { y: 0, vx: 0, vy: 0, state: 'run', t: 0, spikeT: 0, spiked: false, blocking: false, charge: 0, hitCd: 0, fell: 0, quickReq: false, tchd: false, cgOn: false, cgScale: null, cwHold: false, hover: false, cwUsed: false, aimOn: false, aimN: 0, aimD: null, gMul: 1, bup: false, hangT: 0, gustFly: false, gustX0: null, dive: false, kiOn: false, kiShot: null, kiA: false, lowG: false, outJ: false, frontJ: false, hOut: false }); // 공중에 있던 상태(칼바람 느려짐 등)가 다음 랠리로 이어지지 않게
    }
    g.touches = [0, 0]; g.tmask = [0, 0]; g.attacker = [-1, -1]; g.setFor = [-1, -1]; g.subSetter = [-1, -1];
    g.nx = 0; if (g.cards) for (const S of g.cs) { S.sl = 0; S.kj = S.kn; S.kn = 0; } // 카드
    Object.assign(b, { ovr: null, lastSide: 0, lastRole: -1, vx: 0, vy: 0, spiked: false, held: true, fromServe: false, blockKill: false, noSave: false, chemHit: false, chemArm: false, sky: false, ambush: false });
    g.bubble = [false, false]; g.freeze = null; g.gustBlk = null; g.spot = null; b.cloud = false; b.suns = false; b.sunBy = false; g.dsc = null; b.shock = false; b.speedT = false; b.abyss = 0; b.hybrid = false; g.zone = null; g.zoneCatch = null; b.eye = 0;
    Object.assign(b, { pierce: false, slideP: false, thP: false, fiP: false, hp: false, slowY: 0, bend: null, hang: 0, cmp: null, crt: null, knock: false, whirl: false, whirlAtk: false, pbFail: false, qset: false, quickAtk: false, feint: false, zone: null, nearSet: false, graze: 0, fromBlock: false, noSlide: false, pow: 0, rpm: 0, kmh: 0 }); // 공에 붙은 효과가 다음 랠리로 이어지지 않게
    for (const side of [-1, 1]) {
      const k = ti(side), first = g.rot[k][0];
      g.ctrl[k] = (side === g.serveSide && first !== 2) ? first : 0;
    }
    g.state = 'serve'; g.stateT = 0; g.serveStage = 0; g.msg = ''; b.ts = 0; b.float = false; g.svNow = -1;
    if (g.subEv != null) { ev(g, 'sub', 4, 2, g.subEv); g.subEv = null; }
    { const q = server(g); if (q.R0.T.pounce && g.human[ti(q.side)] === q.role) q.x = q.side * 13; } // 라울(사람): 엔드라인 앞까지 가속할 거리를 두고 더 뒤에서 서브
    holdBall(g);
    if (g.raid) raidRally(g);
  }
  const HOLD_X = 0.3, HOLD_Y = 1.2, holdY = (p) => Math.min(HOLD_Y, p.R.reach * 0.8); /* 아주 작은 선수(박소인)는 낮게 듦 */ // 서브 전에 공을 든 손 위치(토스도 여기서 시작 — 공이 손에서 떠남)
  function holdBall(g) {
    const s = server(g), b = g.ball;
    b.x = s.x + front(s) * HOLD_X; b.y = holdY(s); b.vx = 0; b.vy = 0;
  }

  // ---------- 탄도 계산(공기저항 포함) ----------
  function flyTo(x, y, vx, vy, T, ts) {
    const dt = 1 / 120; let t = 0; ts = ts || 0;
    while (t < T) {
      const h = Math.min(dt, T - t);
      const sp = hyp(vx, vy);
      vx -= C.DRAG * sp * vx * h; vy -= (C.G + ts + C.DRAG * sp * vy) * h;
      x += vx * h; y += vy * h; t += h;
    }
    return [x, y];
  }
  // T초 뒤 (tx, ty)에 도달하도록 공 속도 설정
  function aim(b, tx, ty, T) {
    const ts = b.ts || 0; T = clamp(T, 0.02, 6);
    let vx = (tx - b.x) / T, vy = (ty - b.y + 0.5 * (C.G + ts) * T * T) / T; const vx0 = vx, vy0 = vy;
    for (let i = 0; i < 6; i++) {
      const [ex, ey] = flyTo(b.x, b.y, vx, vy, T, ts);
      vx += (tx - ex) / T; vy += (ty - ey) / T;
    }
    if (!(Math.abs(vx) < 400 && Math.abs(vy) < 400)) { vx = vx0; vy = vy0; } // 계산이 발산하면 공기저항 없는 값으로
    b.vx = vx; b.vy = vy;
  }
  // 공이 네트(x=0)를 지날 때 높이(공기저항 포함)
  function crossY(x, y, vx, vy, ts) {
    const dt = 1 / 240; ts = ts || 0;
    for (let i = 0; i < 1200; i++) {
      const sp = hyp(vx, vy);
      vx -= C.DRAG * sp * vx * dt; vy -= (C.G + ts + C.DRAG * sp * vy) * dt;
      const nx = x + vx * dt; y += vy * dt;
      if ((nx < 0) !== (x < 0)) return y;
      x = nx;
      if (y < 0) return -1;
    }
    return -1;
  }
  // 공이 바닥에 떨어지는 x(서브 각도 찾기용)
  function landX(x, y, vx, vy, ts) {
    const dt = 1 / 240; ts = ts || 0;
    for (let i = 0; i < 2400; i++) {
      const sp = hyp(vx, vy);
      vx -= C.DRAG * sp * vx * dt; vy -= (C.G + ts + C.DRAG * sp * vy) * dt;
      x += vx * dt; y += vy * dt;
      if (y <= C.BR) return x;
    }
    return null;
  }
  // 속도 V(m/s)를 그대로 두고 각도만 바꿔 상대 코트 안(원하는 깊이에 가장 가깝게)에 넣음. 안 되면 탑스핀을 더 걸어 봄(maxTs까지). 성공하면 true
  function fixedShot(b, side, V, depth, maxTs, step, tol) { // tol: 목표에서 이만큼 안으로 떨어질 때까지 회전을 더 걸어 봄(안 되면 가장 가까운 것)
    const x0 = b.x, y0 = b.y, ts0 = b.ts || 0; let keep = null;
    for (let ts = ts0; ts <= maxTs; ts = ts < 20 ? ts + 5 : ts * 1.35) {
      let best = null;
      for (let a = -1.25; a <= 0.6; a += step || 0.02) {
        const vx = -side * dcos(a) * V, vy = dsin(a) * V;
        const cy = crossY(x0, y0, vx, vy, ts); if (cy < C.NET_H + C.BR + 0.05) continue;
        const lx = landX(x0, y0, vx, vy, ts); if (lx == null || lx * -side < 0.8 || lx * -side > 8.85) continue;
        const d = Math.abs(lx * -side - depth); if (!best || d < best.d) best = { d, vx, vy };
      }
      if (best && tol) { best.ts = ts; if (!keep || best.d < keep.d) keep = best; if (best.d > tol && ts < 45) continue; best = keep; ts = keep.ts; }
      if (best) { b.x = x0; b.y = y0; b.vx = best.vx; b.vy = best.vy; b.ts = ts; return true; }
    }
    b.x = x0; b.y = y0; if (keep) { b.vx = keep.vx; b.vy = keep.vy; b.ts = keep.ts; return true; } b.ts = ts0; return false;
  }
  // 정해진 점(코트 밖이어도)에 떨어뜨림: 되도록 빠르게, 회전으로 안 되면 속도를 줄여서
  function pointShot(b, side, V0, depth) {
    const x0 = b.x, y0 = b.y, ts0 = b.ts || 0;
    const at = (V, ts) => { let m = null; for (let a = -1.1; a <= 0.9; a += 0.02) { const vx = -side * dcos(a) * V, vy = dsin(a) * V; if (crossY(x0, y0, vx, vy, ts) < C.NET_H + C.BR + 0.05) continue; const lx = landX(x0, y0, vx, vy, ts); if (lx == null) continue; const d = Math.abs(lx * -side - depth); if (!m || d < m.d) m = { d, vx, vy, ts, sh: lx * -side < depth }; } return m; };
    let best = null;
    for (let V = V0, i = 0; i < 16; i++, V *= 0.94) {
      const hi = at(V, 160); if (!best || hi && hi.d < best.d) best = hi; if (!hi || hi.d > 0.35 && !hi.sh) continue; // 회전을 다 걸어도 더 멀리 가면 속도를 줄임
      for (let ts = ts0; ts < 160; ts = ts < 20 ? ts + 5 : ts * 1.35) { const m = at(V, ts); if (m && m.d < 0.25) { best = m; break; } best = hi; }
      break;
    }
    b.x = x0; b.y = y0; if (!best) return false; b.vx = best.vx; b.vy = best.vy; b.ts = best.ts; return true;
  }
  // 네트 위를 margin 이상 넘도록 시간 T를 늘려 가며 조준
  function aimOver(b, tx, ty, T, margin) {
    for (let i = 0; i < 16; i++) {
      aim(b, tx, ty, T);
      if ((b.x < 0) === (tx < 0)) return;
      if (crossY(b.x, b.y, b.vx, b.vy, b.ts) > C.NET_H + C.BR + margin) return;
      T *= 1.1;
    }
  }
  // 플로터 서브: 거의 수평으로 밀어 쳐서 곧게 가다가, 네트 앞에서부터 힘이 빠지며 서서히 더 떨어짐(전엔 네트를 넘는 순간 낙하 세기가 한 번에 바뀌어 꺾여 보였음). b.flat = 다 빠졌을 때의 낙하 세기
  const FLOAT_TS = -7.6, FLOAT_WOB = 4.5, FL_A = 7, FL_B = 5; // FL_A m 앞에서 시작해 네트를 FL_B m 넘은 곳에서 끝남
  const floatTs = (over, flat) => { const u = clamp((over + FL_A) / (FL_A + FL_B), 0, 1); return FLOAT_TS + (flat - FLOAT_TS) * u * u * (3 - 2 * u); }; // over: 네트를 넘은 거리(m)
  function floatServe(b, side, V0, depth, margin) {
    const lo = C.NET_H + C.BR + margin, x0 = b.x, y0 = b.y, d = 1 / 120; let a = -0.16, vx, vy, m = 0;
    const fly = (fl) => { let x = x0, y = y0, nx = vx, ny = vy, cy = null; for (let i = 0; i < 600; i++) { const sp = hyp(nx, ny); nx -= C.DRAG * sp * nx * d; ny -= (C.G + floatTs(-x * side, fl) + C.DRAG * sp * ny) * d; const px = x; x += nx * d; y += ny * d; if (cy == null && px * side > 0 && x * side <= 0) cy = y; if (y <= C.BR) break; } return [-x * side, cy]; };
    for (; a < 0.6; a += 0.02) { // 네트를 넘는 가장 낮은 각도
      vx = -side * dcos(a) * V0; vy = dsin(a) * V0; let l = -6, h = 60; for (let i = 0; i < 14; i++) { m = (l + h) / 2; if (fly(m)[0] > depth) l = m; else h = m; }
      const r = fly(m); if (r[1] != null && r[1] >= lo) break;
    }
    b.vx = vx; b.vy = vy; b.fW = b.fV = 0; b.flat = m; b.ts = floatTs(-x0 * side, m);
  }
  const flatIn = (b) => b.float && b.flat != null && b.fromServe; // 플로터 서브로 날아가는 중
  // 공이 높이 h를 내려오며 지나는 때(시간, x) — 공기저항 포함 시뮬레이션
  function predict(b, h) {
    let x = b.x, y = b.y, vx = b.vx, vy = b.vy, t = 0;
    const dt = 1 / 60;
    let ts = b.ts || 0; const fl = flatIn(b); let bd = b.bend && !b.bend.on && b.bend.read ? b.bend : null; // 블릿츠 스핀: 읽은 공이면 꺾일 것까지 예측
    for (let i = 0; i < 300; i++) {
      if (bd && x * -b.lastSide >= bd.x) { const v = hyp(vx, vy), dy = C.BR - y, dx = -b.lastSide * -dy / bd.k, d = hyp(dx, dy) || 1; vx = dx / d * v; vy = dy / d * v; bd = null; }
      if (fl) ts = floatTs(-x * b.lastSide, b.flat);
      const sp = hyp(vx, vy);
      vx -= C.DRAG * sp * vx * dt; vy -= (C.G + ts + C.DRAG * sp * vy) * dt;
      if (b.slowY && vy < -SLOW_V && y < b.slowY + 0.3 && y > b.slowY - 0.25) vy = -SLOW_V; // 친절한 독재자: 천천히 내려오는 구간까지 예측
      x += vx * dt; y += vy * dt; t += dt;
      if (vy < 0 && y <= h) return { t, x };
    }
    return { t: -1, x: b.x };
  }
  // ---------- 카드(아레나): 팀마다 { 카드 이름: 단계(1~3) }. v = 단계별 세기, t = 설명({v}에 세기), x = 3단계에서 더 붙는 효과, bad = 대가(3단계에서 절반). 이름은 임시 ----------
  const CARDS = {
    quick: { n: '속전속결', v: [15, 25, 40], t: '<b>속공시</b> 공격력 +{v}', x: '가끔 블로킹을 관통한다' },
    back: { n: '후방 포격', v: [10, 20, 30], t: '<b>백어택시</b> 공격력 +{v}', x: '더 오래 떠 있는다' },
    run: { n: '질주 본능', v: [6, 12, 18], t: '<b>도움닫기 후 점프시</b> 점프력 +{v}', x: '공 속도 +8%' },
    low: { n: '낮은 탄도', v: [6, 12, 18], t: '<b>타점 3 m 이하 스파이크시</b> 공 속도 +{v}%', x: '기준이 3.3 m로 늘어난다' },
    feint: { n: '허를 찌르다', v: [20, 35, 50], t: '<b>페인트 득점시</b> 다음 스파이크 공격력 +{v}', x: '팀 전체에 적용된다' },
    ace: { n: '연속 에이스', v: [5, 10, 15], t: '<b>서브 득점시</b> 다음 서브 속도 +{v}%', x: '3번까지 중첩된다' },
    slide: { n: '몸을 던져', v: [10, 20, 30], t: '<b>슬라이딩 리시브시</b> 그 랠리 동안 팀 공격력 +{v}', x: '슬라이딩 뒤 빨리 일어난다' },
    kill: { n: '벽의 기세', v: [5, 10, 15], t: '<b>킬블록시</b> 다음 랠리 동안 팀 점프력 +{v}', x: '팀 체력 20 회복' },
    srv: { n: '서브 대비', v: [15, 25, 40], t: '<b>상대 서브시</b> 수비력 +{v}', x: '서브 리시브에 실패하지 않는다' },
    tired: { n: '마지막 숨', v: [15, 25, 40], t: '<b>팀 체력 50% 이하시</b> 수비력 +{v}', x: '체력이 천천히 찬다' },
    behind: { n: '역전의 불씨', v: [5, 9, 14], t: '<b>지고 있을 때</b> 모든 능력치 +{v}', x: '기죽음 상태에 걸리지 않는다' },
    hot: { n: '상승 기류', v: [15, 25, 40], t: '<b>3연속 득점시</b> 실점 전까지 공격력 +{v}', x: '팀 전체가 몰입 상태가 된다' },
    mp: { n: '끝내기', v: [15, 30, 45], t: '<b>매치포인트시</b> 공격력 +{v}', x: '상대 매치포인트에도 적용된다' },
    long: { n: '장기전', v: [6, 12, 18], t: '<b>공이 네트를 5번 넘으면</b> 모든 능력치 +{v}', x: '3번으로 줄어든다' },
    skill: { n: '전력 전개', v: [10, 20, 30], t: '<b>스킬 사용 중</b> 스피드 +{v}', x: '스킬 지속시간 +25%' },
    fresh: { n: '신입의 패기', v: [8, 14, 20], t: '<b>교체로 들어온 첫 경기</b> 그 선수의 모든 능력치 +{v}', x: '두 경기 동안 이어진다' },
    sky: { n: '무거운 날개', v: [8, 14, 20], w: [10, 18, 25], t: '점프력 +{v}, 공격력 +{w}', bad: '공중 이동속도 절반', bad3: '공중 이동속도 25% 감소' },
    drain: { n: '불태우기', v: [8, 14, 20], t: '스파이크 속도 +{v}%', bad: '스파이크할 때마다 팀 체력 -5', bad3: '스파이크할 때마다 팀 체력 -2' },
    backx: { n: '후방 집착', v: [20, 35, 50], t: '<b>백어택시</b> 공격력 +{v}', bad: '어택 라인 앞에서는 공격력 -20', bad3: '어택 라인 앞에서는 공격력 -10' },
    quickx: { n: '속공 집착', v: [25, 40, 55], t: '<b>속공시</b> 공격력 +{v}', bad: '속공이 아니면 공격력 -15', bad3: '속공이 아니면 공격력 -7' },
    servex: { n: '성급한 서브', v: [10, 18, 25], t: '서브 속도 +{v}%', bad: '서브 토스가 빨리 떨어진다', bad3: '서브 토스가 조금 빨리 떨어진다' },
    wallx: { n: '굳은 벽', v: [25, 45, 70], t: '킬블록 타이밍이 {v}% 넉넉해진다', bad: '블로킹 뒤 착지하면 잠깐 못 움직인다', bad3: '착지 뒤 멈추는 시간이 절반이 된다' },
    guardx: { n: '웅크리기', v: [20, 35, 50], t: '수비력 +{v}', bad: '공격력 -15', bad3: '공격력 -7' },
    skillx: { n: '과열', v: [20, 40, 60], t: '스킬 지속시간 +{v}%', bad: '스킬이 끝나면 5초 동안 스피드 -20', bad3: '스킬이 끝나면 5초 동안 스피드 -10' },
    perfx: { n: '완벽주의', v: [20, 35, 50], t: '<b>PERFECT시</b> 공격력 +{v}', bad: 'PERFECT가 아니면 공격력 -15', bad3: 'PERFECT가 아니면 공격력 -7' },
    leadx: { n: '벼랑 끝', v: [8, 14, 20], t: '<b>지고 있을 때</b> 모든 능력치 +{v}', bad: '이기고 있을 때 모든 능력치 -5', bad3: '이기고 있을 때 모든 능력치 -2' },
    // S+ 전용(own = 선수 번호): 그 선수와 함께만 얻고, 그 선수가 팀에 있는 동안만 켜짐. 단계 없음
    s6: { own: 6, n: '낙뢰 주의보', v: [1, 1, 1], t: '<b>번개 점프</b>로 때린 스파이크를 슬라이딩으로 받을 수 없다' },
    s25: { own: 25, n: '두 번째 사냥', v: [1, 1, 1], t: '<b>퍼스트 임팩트</b>를 한 경기에 두 번 쓴다' },
    s26: { own: 26, n: '태풍의 눈', v: [1, 1, 1], t: '태풍 중 <b>4번째 점</b>에 꽂은 스파이크를 슬라이딩으로 받을 수 없다' },
    s45: { own: 45, n: '꺼지지 않는 조명', v: [1, 1, 1], t: '<b>플레어</b>를 써도 평소 능력치가 줄지 않는다' },
    s46: { own: 46, n: '용오름', v: [1, 1, 1], t: '<b>청룡</b>의 기가 두 배 빨리 모인다' },
    s58: { own: 58, n: '홀로서기', v: [1, 1, 1], t: '한결이 없어도 <b>각성</b>할 수 있다' },
    s168: { own: 168, n: '피 냄새', v: [1, 1, 1], t: '공을 만지면 <b>수렵 개시</b> 게이지가 두 배로 찬다' },
    s169: { own: 169, n: '폭풍 뒤의 고요', v: [1, 1, 1], t: '<b>무풍</b>을 켜면 상대가 쓰던 스킬이 바로 꺼진다' },
    s170: { own: 170, n: '과충전', v: [1, 1, 1], t: '전기를 <b>2개</b>만 모아도 다음 블로킹이 킬블록이 된다' },
    s171: { own: 171, n: '달의 뒷면', v: [1, 1, 1], t: '<b>만월</b> 동안 팀의 백어택이 블로킹을 관통한다' },
    s172: { own: 172, n: '만근추', v: [1, 1, 1], t: '<b>천근추</b>가 상대의 스파이크 점프에도 걸린다' },
    s133: { own: 133, n: '혼자서도 괜찮아', v: [1, 1, 1], t: '백시우가 없어도 <b>약해지지 않는다</b>' },
  };
  const cardL = (g, side, id) => { const c = g && g.cards && g.cards[ti(side)]; return c ? c[id] || 0 : 0; }, cardV = (g, side, id) => { const n = cardL(g, side, id); return n ? CARDS[id].v[n - 1] : 0; };
  const cardHurt = (g, side, id, a, b) => { const n = cardL(g, side, id); return n ? (n >= 3 ? b : a) : 0; }; // 대가: 3단계면 절반
  const cleanCards = (c) => { const o = {}; let n = 0; if (c) for (const k in CARDS) { const v = Math.min(3, Math.max(0, c[k] | 0)); if (v) { o[k] = v; n++; } } return n ? o : null; };
  function cardAdd(g, p, add) { // 능력치에 더해지는 카드
    const s = p.side, k = ti(s), c = g.cards[k]; if (!c) return; const S = g.cs[k], V1 = (id) => cardV(g, s, id), me = g.score[k], op = g.score[1 - k], w = (g.win || C.WIN) - 1;
    if (c.srv && (g.state === 'serve' && g.serveSide === -s || g.state === 'rally' && g.ball.fromServe && g.ball.lastSide === -s)) add(0, V1('srv'), 0, 0);
    if (c.tired && g.tstam[k] <= 0.5 * tmaxOf(g, k)) add(0, V1('tired'), 0, 0);
    if (me < op) { const v = V1('behind') + V1('leadx'); if (v) add(v, v, v, v); } else if (me > op && c.leadx) { const v = -cardHurt(g, s, 'leadx', 5, 2); add(v, v, v, v); }
    if (c.hot && S.run >= 3) add(V1('hot'), 0, 0, 0);
    if (c.mp && (me >= w && me > op || c.mp >= 3 && op >= w && op > me)) add(V1('mp'), 0, 0, 0);
    if (c.long && g.nx >= (c.long >= 3 ? 3 : 5)) { const v = V1('long'); add(v, v, v, v); }
    if (c.skill && p.sk && p.skT > 0) add(0, 0, V1('skill'), 0);
    if (c.fresh && g.fresh && g.fresh[k] && g.fresh[k].includes(p.role)) { const v = V1('fresh'); add(v, v, v, v); }
    if (c.slide && S.sl) add(V1('slide'), 0, 0, 0);
    if (c.kill && S.kj) add(0, 0, 0, V1('kill'));
    if (c.sky) add(CARDS.sky.w[c.sky - 1], 0, 0, V1('sky'));
    if (c.guardx) add(-cardHurt(g, s, 'guardx', 15, 7), V1('guardx'), 0, 0);
    if (p.tireT > 0) add(0, 0, -cardHurt(g, s, 'skillx', 20, 10), 0);
    if (p.cx) add(p.cx, 0, 0, 0); // 이번 스파이크에만
  }
  const cardRun = (g, p) => 0.013 * cardV(g, p.side, 'run'); // 도움닫기로 더 뛰는 높이(m): 점프력 1 = 약 1.3 cm
  const cardDur = (g, p) => 1 + (cardV(g, p.side, 'skillx') + (cardL(g, p.side, 'skill') >= 3 ? 25 : 0)) / 100; // 스킬 지속시간
  function spikeC(g, p, d, dy) { // 때리는 순간의 조건을 보고 이번 스파이크에만 더함
    const c = g.cards && g.cards[ti(p.side)]; if (!c) return spike0(g, p, d, dy);
    const b = g.ball, s = p.side, S = g.cs[ti(s)], gq = hitGrade(p), fe = p.feint && !p.R0.T.burnship, quick = !!b.qset, back = Math.abs(b.x) >= 3; let a = 0, v = 1;
    if (gq !== 'BAD' && !fe) {
      a += quick ? cardV(g, s, 'quick') + cardV(g, s, 'quickx') : -cardHurt(g, s, 'quickx', 15, 7);
      a += back ? cardV(g, s, 'back') + cardV(g, s, 'backx') : -cardHurt(g, s, 'backx', 20, 10);
      a += gq === 'PERFECT' ? cardV(g, s, 'perfx') : -cardHurt(g, s, 'perfx', 15, 7);
      if (S.ft && S.ft[p.role]) { a += cardV(g, s, 'feint'); S.ft[p.role] = 0; }
      if (c.low && b.y <= (c.low >= 3 ? 3.3 : 3)) v += cardV(g, s, 'low') / 100;
      if (c.drain) v += cardV(g, s, 'drain') / 100;
      if (c.run >= 3 && p.rbN > 0.05) v += 0.08;
    }
    if (a) { p.cx = a; refreshR(g, p); } p.cxV = v; const q0 = b.seq || 0;
    spike0(g, p, d, dy); p.cx = 0; p.cxV = 0;
    if (b.lastSide === s && b.spiked && (b.seq || 0) !== q0) { if (quick && c.quick >= 3 && rand() < 0.3) b.thP = true; if (c.drain) g.tstam[ti(s)] = Math.max(0, g.tstam[ti(s)] - cardHurt(g, s, 'drain', 5, 2)); }
  }
  function cardPoint(g, winner, why) { // 득점했을 때
    if (!g.cards) return; const b = g.ball;
    for (const s of [-1, 1]) { const k = ti(s), c = g.cards[k], S = g.cs[k], won = s === winner; if (!c) continue;
      S.run = won ? S.run + 1 : 0; S.ace = won && why === '서브 에이스' ? Math.min(c.ace >= 3 ? 3 : 1, S.ace + 1) : 0;
      if (won && c.feint && b.feint && !b.fromServe && b.lastSide === s && b.lastRole >= 0 && why !== '아웃') S.ft = c.feint >= 3 ? [1, 1, 1] : [0, 1, 2].map((r) => (r === b.lastRole ? 1 : 0));
      if (won && c.hot >= 3 && S.run === 3) for (const q of g.players) if (q.side === s) setCond(g, q, 1);
    }
  }
  // 팀 특성 도우미
  const teamHas = (g, side, id) => g.players.some((q) => q.side === side && q.R0.T[id]);
  // 액티브 스킬: 지속시간(초) 동안 켜지고, 끝나면 대기시간(초)이 지나야 다시 쓸 수 있음(경기 시작 때도 대기부터). 0초는 즉시 효과
  const SKILL_T = { farset: { dur: 0, cd: 0, toggle: true }, absdef: { dur: 6, cd: 10 }, hunt: { dur: 10, cd: 30 }, windless: { dur: 10, cd: 30 }, fullmoon: { dur: 10, cd: 30 }, heavy: { dur: 10, cd: 30 }, ground: { dur: 10, cd: 20 }, ambush: { dur: 10, cd: 35 }, highlight: { dur: 5, cd: 35 }, fury: { dur: 15, cd: 25 }, second: { dur: 15, cd: 25 }, cheer: { dur: 0, cd: 35 }, typhoon: { dur: 12, cd: 12 }, sunflower: { dur: 0, cd: 0, toggle: true }, spot: { dur: 5, cd: 20 }, flare: { dur: 6, cd: 25 },
    myeol: { dur: 0, cd: 20 }, overdrive: { dur: 10, cd: 40 }, gladius: { dur: 12, cd: 30 }, imperial: { dur: 5, cd: 12 }, raincloud: { dur: 8, cd: 20 }, suntoss: { dur: 8, cd: 20 }, painkiller: { dur: 25, cd: 15 }, awaken: { dur: 0, cd: 0 } };
  // 백시우·한결의 호흡: 만렙(0돌파) 기준 [공격력, 수비력, 스피드, 점프력]. solo 혼자(한결만 C- 수준). 함께 있어도 백시우의 등급은 오르지 않음(등급은 스토리로만) · awk 각성한 뒤(백시우 = 니시카와만큼, 한결은 up만큼 더)
  // 실제 능력치에는 「목표 - 자기 만렙」만큼 더하거나 빼므로, 덜 키웠으면 그만큼 낮고 돌파하면 그만큼 높음(혼자일 때는 돌파해도 C-)
  const BOND = { 58: { d0: [59, 0, 0, 50], with: [11, 0, 5, 11], up: [59, 40, 15, 45] }, [NPC.sm_se]: { solo: [99, 135, 130, 108], up: [0, 8, 5, 1] } }, AWK_T = 2.4, AWK_KMH = 1.1 /* 각성한 백시우의 공 속도: 니시카와의 번개 점프(+20)보다 조금 빠르게 */, AWK_PIERCE = 0.3 /* 각성한 백시우의 스파이크가 블로킹을 뚫을 확률 */, MATE = { 58: NPC.sm_se, [NPC.sm_se]: 58 };
  // 백시우의 등급(0 C- … 11 S+)은 스토리를 진행한 만큼 오름. 원래 능력치가 B(4)에 맞춰져 있어 A+까지는 한 등급마다 능력치 합 10씩, 그 위는 조금 더
  const SIU_V = [[-12, -8, -10, -10], [-9, -6, -8, -7], [-6, -4, -5, -5], [-3, -2, -3, -2], [0, 0, 0, 0], [1, 2, 1, 1], [3, 3, 2, 2], [4, 5, 2, 3], [5, 6, 3, 4], [7, 7, 3, 5], [8, 9, 4, 6], [10, 10, 5, 7]], cleanSiu = (x) => (x == null || !Number.isFinite(Number(x)) ? null : clamp(Math.round(Number(x)), 0, GRADES.length - 1));
  const siuPlus = (gi) => SIU_V[cleanSiu(gi) == null ? 4 : cleanSiu(gi)].slice(); // S+·5돌파의 스파이크 결정률(봇 경기, 같은 세터)이 5돌파 니시카와의 80%, 한결과 함께면 90%(BOND with), 각성하면 네 능력치가 니시카와의 120%쯤(BOND up. 블로킹 관통 30%)
  const bondOf = (cid, mate, lv) => { const B = BOND[cid]; if (B && mate && B.with) return B.with.slice(); const G = B && (mate ? null : B.solo); if (!G) return null; const v = statVals(cid, mate ? 0 : lv, autoAlloc(cid, poolOf(cid))); return G.map((x, i) => x - v[i]); };
  const awkEx = (g, p) => (g.noAwk && BOND[p.cid].d0) || BOND[p.cid].up; // 각성하면 더해지는 능력치(d0: 스토리 마지막 경기는 세기를 따로 맞춤)
  const PK_DUR = [25, 25, 27, 28, 30, 30], PK_CD = [15, 15, 15, 14, 14, 12], PK_G = 2.6; // 페인 킬러(유리): 돌파별 지속·대기(초), 유리가 받는 중력 배율(160% 증가)
  const IMP_CD = [12, 11, 10, 9, 8, 8], IMP_DUR = [5, 5, 5, 6, 6, 6]; // 임페리얼 오더(아이리스): 돌파별 대기·지속(0돌파 대기는 원작 값을 몰라 1초 간격으로 맞춤)
  const cdOf = (q) => (q.sk === 'painkiller' ? PK_CD[q.R0.bt] : q.sk === 'imperial' ? IMP_CD[q.R0.bt] : btx(q.cid, 'cd', q.R0.bt, skillT(q.sk).cd)), pkOn = (p) => p.sk === 'painkiller' && p.skT > 0;
  const parryMax = (p) => btx(33, 'par', p.R0.bt); // 패링 스택 한도(돌파할수록 늘어남)
  const skillT = (id) => SKILL_T[id] || { dur: 12, cd: 25 };
  const skillOn = (g, side, id) => g.players.some((q) => q.side === side && q.sk === id && q.skT > 0);
  const windUp = (g, side) => skillOn(g, side, 'windless'); // 무풍: 블로킹 관통을 막고 바닥까지 막음(킬블록이 보장되진 않음)
  const absUp = (g, side) => skillOn(g, side, 'absdef') || skillOn(g, side, 'hunt'); // 절대 방어 중(김희성·서강혁)
  const noWind = (g, p) => skillOn(g, -p.side, 'windless'); // 상대가 무풍(정온)을 켬: 태풍 +25% → +10%, 칼바람 목표 점 절반
  const huntTouch = (g, p) => { if (p.sk === 'hunt' && p.skT <= 0 && p.cdT > 0) p.cdT = Math.max(0, p.cdT - SKILL_T.hunt.cd / (cardL(g, p.side, 's168') ? 5 : 10)); }; // 수렵 개시: 직접 만질 때마다 전체의 1/10
  const slowCd = (q) => q.sk === 'overdrive' || q.sk === 'hunt'; // 팀 터치·득점으로 안 차는 스킬
  // 상대 공격이 블로커 q를 뚫는지: 퍼스트 임팩트는 누구든, 라울의 프론트 차징·빨간 구역은 라울보다 공격력이 높은 블로커는 못 뚫음. 절대 방어는 다 막음
  const pierces = (g, q) => { const b = g.ball; if (absUp(g, q.side) || windUp(g, q.side)) return false; if (b.thP && !b.fiP && q.R0.T.seize) { const a1 = P(g, b.lastSide, b.lastRole); if (a1 && a1.R0.T.dragon) return false; } if (b.thP && !b.fiP && q.R0.T.insul) { const a0 = P(g, b.lastSide, b.lastRole); if (a0 && a0.R0.T.thunder) return false; } if (b.fiP || b.thP) return true; if (!(b.pierce || b.zone === 'red')) return false; const a = P(g, b.lastSide, b.lastRole); return !(a && q.R.sv[0] > a.R.sv[0]); };
  const tmaxOf = (g, k) => (g.tmax ? g.tmax[k] : 100);
  // 컨디션(원작 가이드). 새로 걸린 컨디션이 앞의 것을 바꿈. 시간이 지나면 원래대로(서브 대기 중엔 안 흐름)
  //  1 몰입: 모든 능력치 크게 +12 — 서브 에이스, 득점, 정확한 블로킹(킬블록) 성공
  // -1 기죽음: 모든 능력치 -10 — 공격 실패(킬블록 당함·아웃), 스포트라이트 토스를 못 때림
  //  2 흥분: 공격력·스피드 +12, 수비력·점프력 -10 — 서브 에이스, 공격 실패
  //  3 방심: 스피드·수비력 크게 -15 — 5랠리 이상 공을 안 만짐(안 만질수록 확률 증가)
  const COND_T = { 1: 20, '-1': 15, 2: 15, 3: 15 };
  const COND_EX = { 1: [12, 12, 12, 12], '-1': [-10, -10, -10, -10], 2: [12, -10, 12, -10], 3: [0, -15, -15, 0] };
  function setCond(g, p, c, rally) {
    if (c === -1 && cardL(g, p.side, 'behind') >= 3 && g.score[ti(p.side)] < g.score[ti(-p.side)]) return; // 역전의 불씨 3단계
    if ((c === -1 || c === 2) && teamHas(g, p.side, 'serene') && rand() < 0.5) return; // 평정(정온)
    if (c === -1 && p.R0.T.brave) c = 1; // 용맹한 심장(루카스): 기죽음 대신 몰입
    const tend = p.R0.condTend && p.R0.condTend[c]; // 컨디션 성향(류현 등): 1보다 작으면 그만큼만 걸리고, 크면 오래감
    if (tend != null && tend < 1 && rand() >= tend) return;
    p.ctrC = false; p.cond = c; p.condT = COND_T[c] * (tend > 1 ? tend : 1) * (g.rule && g.rule.cond ? 1.3 : 1) + (c === -1 && teamHas(g, -p.side, 'sandman') ? 2 : 0) /* 샌드맨(유리) */; p.condRally = !!rally; ev(g, 'cond', p.x, p.y, c, g.players.indexOf(p)); } // rally: 그 랠리 동안만
  // 기죽음은 확률로: 태양의 마음(한라)이 팀에 있으면 확률 절반
  function dispirit(g, q, chance, rally) { if (!q) return false; if (teamHas(g, q.side, 'sunheart')) chance *= 0.5; if (rand() < chance) { setCond(g, q, -1, rally); return true; } return false; }
  // 공격 실패: 기죽음 30% · 흥분 20%
  function atkFail(g, q) { if (!q) return; if (dispirit(g, q, g.rule && g.rule.cond ? 0.5 : 0.3)) return; if (rand() < 0.2 / 0.7) setCond(g, q, 2); }
  // 상태 효과(록·발톱 자국·맹호 강화)를 반영한 능력치
  // 이카로스의 날개(제니): 손끝 최고 높이 = 경기 최고 타점 + 0.15 m(처음 3.1 m, 최대 4.2 m). 록·컨디션으로 줄어든 비율은 그대로
  const icTop = (p) => clamp((p.icMax || 3.0) + (p.icStep || 0.15), 3 + (p.icStep || 0.15), 4.2); // icStep: 스토리 4-7에서는 한 번에 30 cm씩
  function refreshR(g, p) {
    refreshR0(g, p);
    if (g.rule && g.rule.tall) p.R = Object.assign({}, p.R, { reach: p.R.reach + g.rule.tall, h: p.R.h + g.rule.tall, top: p.R.top + g.rule.tall }); // 모두 키가 커짐
    if (p.topCap && p.R.reach + p.R.jump > p.topCap) p.R = Object.assign({}, p.R, { jump: Math.max(0.4, p.topCap - p.R.reach) });
    if (p.bs && p.bs.top) { const jm = p.R0.jump > 0 ? Math.min(1, p.R.jump / p.R0.jump) : 1, h = Math.max(0.4, p.bs.top - p.R.reach); p.R = Object.assign({}, p.R, { top: p.bs.top, jump: h * jm, thunderJ: h }); }
    if (p.R0.T.icarus) { const R = p.R, jm = p.R0.jump > 0 ? Math.min(1, R.jump / p.R0.jump) : 1, top = icTop(p); p.R = Object.assign({}, R, { top, jump: Math.max(0.4, top - R.reach) * jm }); }
    if (p.R0.T.thunder) p.thK = skillOn(g, -p.side, 'ground') ? 0.5 : 1; // 접지(이오리): 번개 점프로 더해지는 공 속도가 절반(높이는 그대로)
    if (g.kUp && g.kUp[ti(p.side)]) { p.kUp = g.kUp[ti(p.side)]; p.R = Object.assign({}, p.R, { maxKmh: p.R.maxKmh + p.kUp }); }
    if (g.cards && cardL(g, -p.side, 's172') && skillOn(g, -p.side, 'heavy') && p.state !== 'blockCharge' && !p.blocking) p.R = Object.assign({}, p.R, { jump: Math.max(0.4, p.R.jump - HEAVY_SP), thunderJ: p.R.thunderJ ? Math.max(0.4, p.R.thunderJ - HEAVY_SP) : 0, top: p.R.top - HEAVY_SP }); // 만근추
    const hm = g.hmax && g.hmax[ti(p.side)];
    if (hm && p.R.reach + Math.max(p.R.jump, p.R.thunderJ || 0) > hm) { const j = Math.max(0.4, hm - p.R.reach); p.R = Object.assign({}, p.R, { jump: Math.min(p.R.jump, j), thunderJ: Math.min(p.R.thunderJ || 0, j), top: Math.min(p.R.top, hm) }); }
  }
  const isSp = (p) => (p.cid === 58 ? !!p.siuSp : !!CHARS[p.cid] && CHARS[p.cid].grade === 'S+'); // S+ 선수인지(백시우는 스토리로 오른 등급)
  // 극상성: S+ 윙과 S+ 미들이 한 팀이면 팀 전체 스파이크 속도 -15%. 그 윙을 카운터하는 미들과 짝이면 감속 없음(빨라지는 건 아래 팀버프)
  const RIVAL = { [KANG]: 25, [JUNG]: 26, [IORI]: 6, [SELENE]: 45, [HANC]: 46 }; // 미들 → 카운터하는 윙. 새 S+ 미들을 만들면 여기에도 추가
  const TRIO = [[26, JUNG, 54], [25, KANG, 43], [6, IORI, 56], [45, SELENE, 31], [46, HANC, 37]]; // 팀버프: 류현·한철·무영 / 서사라·한정온·아이리스 / 라울·서강혁·엘리오 / 니시카와·쿠와바라·정소희 / 루카스·셀레네·리시아. 두 명 +5%, 세 명 +10%
  const trioN = (g, side) => { let n = 0; for (const t of TRIO) { let c = 0; for (const q of g.players) if (q.side === side && t[q.role] === q.cid) c++; if (c > n) n = c; } return n; };
  const synK = (g, side) => { const m = g.players.find((q) => q.side === side && q.R0.T.spload), w = m && g.players.find((q) => q.side === side && q.role === 0 && isSp(q)), n = trioN(g, side); return (w && RIVAL[m.cid] !== w.cid ? 0.85 : 1) * (n >= 3 ? 1.1 : n === 2 ? 1.05 : 1); };
  function refreshR0(g, p) {
    const k = ti(p.side), R0 = p.R0;
    let sp = 1, jp = 1, pw = 1;
    if (p.wt) { sp *= 1 - 0.6 * p.wt; jp *= 1 - 0.55 * p.wt; } // 스토리: 무거운 몸(타이어 등) 0~1
    if (p.lockT > 0) { sp *= 0.45; jp *= 0.2; } // 록: 걸린 동안은 사실상 못 쓰는 수준(점프 거의 못 함, 매우 느림)
    if (g.mark && g.mark[k] === p.role) jp *= 0.95; // 발톱 자국: 점프력 -5%
    if (R0.T.tiger) { // 맹호: 수비력이 가장 낮은 상대에게 자국이 있으면 +5%
      const ok = ti(-p.side), m = g.mark ? g.mark[ok] : -1;
      if (m >= 0) { const opp = g.players.filter((q) => q.side === -p.side); const low = opp.reduce((a, q) => (q.R0.def < a.R0.def ? q : a)); if (low.role === m) { jp *= 1.05; pw *= 1.05; } }
    }
    let df = 1;
    if (p.calmT > 0) sp *= p.calmK || CALM; // 폭풍전야: 잠시 느려짐
    if (R0.T.darknight) { const d = g.score[ti(-p.side)] - g.score[k]; if (d > 0) { const m3 = 1 + 0.03 * Math.min(10, d); jp *= m3; df = m3; } } // 암야(수비력·점프력. 공격력·스피드는 아래에서 더함)
    // 능력치에 더해지는 값 [공격력, 수비력, 스피드, 점프력]: 태풍·의지·일출·하이라이트·갑옷·패링·태양 리시브
    const ex = [0, 0, 0, 0], add = (a, d, s2, j) => { ex[0] += a; ex[1] += d; ex[2] += s2; ex[3] += j; };
    if (R0.T.darknight) { const d = Math.min(10, g.score[ti(-p.side)] - g.score[k]) / 10; if (d > 0) add(Math.round(btx(p.cid, 'nA', R0.bt, 38) * d), 0, Math.round(btx(p.cid, 'nS', R0.bt, 27) * d), 0); }
    const typh = p.sk === 'typhoon' && p.skT > 0;
    if (p.sy) add(p.sy[0], p.sy[1], p.sy[2], p.sy[3]); // 스토리 특별 규칙(보스 진심 모드 등): client 쪽에서 넣음
    if (typh) add(0, 0, 0, 9); // 태풍: 점프력 +9, 공 속도 ×1.25(공격력 최대 180 기준 160 → 200 km/h)
    if (R0.T.will && g.tstam[k] < 0.3 * tmaxOf(g, k)) add(10, 10, 10, 10); // 의지: 팀 체력 30% 미만
    if (R0.T.sunrise) { // 일출: 상대 2점마다 +2(최대 5번), 상대 8~10점 정오 +15, 상대 11점부터 일몰(점프 거의 불가)
      const o = g.score[ti(-p.side)], st2 = Math.min(5, Math.floor(o / 2)) * 2; add(st2, st2, st2, st2);
      if (o >= 8 && o <= 10) add(15, 15, 15, 15);
      if (o >= 11) jp *= 0.05;
    }
    if (p.aw) add(...awkEx(g, p)); // 각성(백시우·한결)
    if (g.raid) raidAdd(g, p, add); // 레이드 보스
    if (g.players.some((q) => q.side === p.side && q.sk === 'highlight' && q.skT > 0)) add(12, 12, 12, 12); // 하이라이트: 팀 전원
    if (R0.T.armor && p.armor > 0) { const v = Math.round(p.armor * 0.2); add(v, 0, v, v); } // 갑옷: 에너지 100이면 +20
    if (R0.T.parry && p.parry > 0) add(Math.max(0, Math.round(1.82 * p.parry - 1)), 0, 0, Math.round(0.44 * p.parry + 1)); // 패링: 스택 50 = 공격력 +90·점프력 +23, 100 = +181·+45
    if (R0.T.sunrecv || R0.T.flower) add(0, 12, 8, 0); // 태양 리시브·플라워 리시브
    if (p.fmT > 0) add(-15, -15, -15, -15); // 멸화(하리)
    if (p.sk === 'hunt' && p.skT > 0) add(5, 5, 5, 5); // 수렵 개시(서강혁)
    if (teamHas(g, p.side, 'rod') && teamHas(g, p.side, 'thunder')) add(0, 15, 0, 0); // 쿠와바라 + 니시카와: 팀 전체 수비력 +15
    if (skillOn(g, p.side, 'windless')) add(0, 5, 0, 0); // 무풍(한정온): 팀 전체 수비력 +5
    if (p.volt) add(3 * p.volt, 0, 0, 0); // 축전(이오리)
    if (p.prey) add(-3 * p.prey, 0, 0, 0); // 사냥감 표식(서강혁)
    if (p.crowT > 0) add(0, -Math.round(0.2 * R0.sv[1]), 0, 0); // 다크 크로우
    { const od = g.players.find((q) => q.side === p.side && q.sk === 'overdrive' && q.skT > 0); if (od) { const c = od.odC || 0.3; add(Math.round(20 * c), 8, 8, Math.round(20 * c)); } } // 오버드라이브(클레르)
    if (skillOn(g, p.side, 'painkiller')) add(pkOn(p) ? 16 : 0, 8, 8, pkOn(p) ? 12 : 0); // 페인 킬러(유리)
    if (g.tstam[k] <= 0.15 * tmaxOf(g, k) && teamHas(g, p.side, 'cemetery')) add(0, 12, 12, 0); // 세메트리 게이트(유리)
    if (skillOn(g, p.side, 'gladius')) add(0, Math.round(0.12 * R0.sv[0]), 0, 0); // 글래디우스 월(시프)
    if (g.rule) { if (g.rule.stat) add(g.rule.stat[0], g.rule.stat[1], g.rule.stat[2], g.rule.stat[3]); if (g.rule.ys && R0.T.yunseok) add(35, 35, 35, 35); }
    if (R0.T.flare) { if (p.sk === 'flare' && p.skT > 0) add(btx(p.cid, 'fA', R0.bt, 18), btx(p.cid, 'fD', R0.bt, 18), btx(p.cid, 'fS', R0.bt, 18), btx(p.cid, 'fJ', R0.bt, 18)); else if (p.flareN) { const v = -3 * Math.min(5, p.flareN); add(v, v, v, v); } } // 플레어(루카스)
    if (p.frontJ) add(-40, 0, 0, 0); // 루카스: 어택 라인 앞에서 뛴 공격
    if (p.outJ) add(10, 0, 0, 0); // 태양의 활주로(루카스)
    if (R0.T.tire && p.tireBroken) add(15, 15, 15, 15); // 타이어(마이크): 끊어지면 각성
    if (R0.T.pushup && p.pu) { const v = Math.round(p.pu <= 100 ? p.pu * 0.16 : 16 + (p.pu - 100) * 0.05); add(v, v, v, v); } // 몸풀기(데이브)
    if (p.cond && p.condT > 0 && COND_EX[p.cond]) { const c = COND_EX[p.cond], cm = g.rule && g.rule.cond ? 1.5 : 1; add(Math.round(c[0] * cm), Math.round(c[1] * cm), Math.round(c[2] * cm), Math.round(c[3] * cm)); } // 컨디션
    if (R0.T.icarus && p.icMax > 3.2) { const v = Math.round((Math.min(p.icMax, 4.2) - 3.2) * 20); add(v, 0, 0, 0); } // 이카로스의 날개: 공격력(점프는 아래 refreshR에서 최고 타점으로)
    if (g.cards) cardAdd(g, p, add);
    const rdCap = !!(g.raid && p.side === 1); if (rdCap) ex[1] -= Math.max(0, R0.sv[1] + Math.round(ex[1]) - RAID_DEF); // 레이드 상대: 수비력은 무슨 효과를 받아도 RAID_DEF까지
    const hasEx = ex.some((v) => v !== 0);
    const tyK = typh ? (noWind(g, p) ? 1.1 : 1.25) : 1; pw *= tyK;
    if (!hasEx && sp === 1 && jp === 1 && pw === 1 && df === 1) { p.R = R0; return; }
    let B = R0;
    if (hasEx) {
      const key = ex.map((v) => Math.round(v)).join(','); p.xc = p.xc || {};
      B = p.xc[key] || (p.xc[key] = charStats(p.cid, R0.bt, p.alloc, ex.map((v, i) => Math.round(v) + (p.plus ? p.plus[i] : 0)))); // 리그 CPU 추가 능력치(R0엔 이미 들어 있음)도 함께
    }
    p.R = Object.assign({}, B, { speed: B.speed * sp, spd0: B.spd0 * sp, jump: Math.min(B.jump * jp, Math.max(B.jump, B.top - B.reach)), thunderJ: B.thunderJ, power: B.power * pw, def: rdCap ? Math.min(B.def * df, DEF_OF(RAID_DEF)) : B.def * df, maxKmh: Math.round(B.maxKmh * tyK * (p.aw && p.cid === 58 && !g.noAwk ? AWK_KMH : 1)), typh, hvG: pkOn(p) ? PK_G : 0 });
  }
  // 자리: 서브 받을 때(리시브) 코트 전체에 고르게 — 윙 7.0 m, 미들 4.2 m, 세터 1.8 m(네트에서)
  // 로테이션 자리(0 맨 뒤 · 1 가운데 · 2 네트 앞)에 따라 서는 곳이 바뀜(세터가 뒤에 있으면 리시브도 함 — 아연 같은 첫 터치 특성이 살아남)
  const RECV_X = [7.0, 4.2, 1.8];
  const slotOf = (g, p) => { const s = g.rot ? g.rot[ti(p.side)].indexOf(p.role) : p.role; return s < 0 ? p.role : s; };
  const HOME_S = [6.0, 3.6, 1.6];
  const recvX = (g, p) => RECV_X[slotOf(g, p)], defX = (g, p) => DEF_X[slotOf(g, p)], homeX = (g, p) => HOME_S[slotOf(g, p)];
  // 상대 공격 수비 자리(블로커 아닌 선수): 윙 6.8, 미들 4.6, 세터 2.4
  const DEF_X = [6.8, 4.6, 2.4];
  const ownClamp = (side, x) => (side < 0 ? clamp(x, -C.LIMIT, -0.3) : clamp(x, 0.3, C.LIMIT));

  // ---------- 역할/조작 대상 ----------
  // 공이 정말 우리 쪽으로 오는지: 이미 넘어왔거나, 우리 쪽으로 움직이면서 우리 코트에 떨어질 공(상대가 자기들끼리 주고받는 공은 아님)
  function comingTo(g, side) {
    const b = g.ball;
    if (b.held) return false;
    if (b.x * side > 0) return true;
    if (b.vx * side <= 0) return false;
    if (b.lastSide !== -side || b.spiked || b.feint) return true;
    const ld = predict(b, C.BR); return ld.t > 0 && ld.x * side > 0;
  }
  // 걸어서(슬라이딩 없이) 제때 갈 수 있는지. 블로킹하고 내려오는 중인 사람도 셈
  const runOK = (q, x, t) => !q.out && (q.state === 'run' || q.state === 'recv' || q.state === 'land' || (q.state === 'air' && q.blocking && t > 0.7)) && Math.abs(q.x - x) < q.R.speed * Math.max(0, t - (q.state === 'air' ? 0.6 : 0.1)) + 0.5;
  // 방금 블로킹으로 공을 건드린 '사람': 막 착지해서 스스로 받기 어려우니, CPU는 이 사람이 받을 거라고 믿지 않음
  const justBlk = (g, side, r) => { const b = g.ball; return !!b.fromBlock && b.lastSide === side && b.lastRole === r && g.human[ti(side)] === r; };
  // 상대 스파이크가 떠 있는 우리 블로커의 손에 걸릴 것 같은지(걸리면 공이 튀는 방향이 바뀌니 미리 몸을 날리지 않음)
  function blkWait(g, side, p) {
    const b = g.ball; if (b.x * side > 0.3 || !b.spiked || b.vx * side <= 0) return false;
    return g.players.some((q) => {
      if (q.side !== side || q === p || q.state !== 'air' || !q.blocking || pierces(g, q)) return false;
      const t = Math.max(0, (q.x - side * 0.3 - b.x) / b.vx), y = b.y + b.vy * t - 0.5 * C.G * t * t, qy = q.y + q.vy * t - 0.5 * C.G * (q.gMul || 1) * t * t;
      return y < qy + q.R.reach + 0.05 + 0.17 * q.R.wallMul + C.BR && (y > qy + q.R.h * 0.15 || absUp(g, side) || windUp(g, side));
    });
  }
  // 한라를 직접 조작하지 않을 때(CPU): 뒤를 혼자 책임지는 수비수. 체력 소모·수비 실패가 줄고, 리시브가 정확하고, 몸을 날린 뒤 빨리 일어남
  const BODY_RF = 0.93; // CPU가 몸으로 오는 공에 팔을 내밀 확률(180 km/h까지)
  const HL_COST = 0.7, HL_FAIL = 0.65, HL_Q = 0.75, HL_UP = 0.75;
  // 블로킹 담당: 로테이션에서 가장 앞(전위)에 있는 선수. 그 자리가 사람이면 사람 몫(-1). 사람이 블로킹 준비 중이면 CPU는 빠짐
  const blockerOf = (g, side) => { const k = ti(side), r = g.rot[k][2]; return r === g.human[k] ? -1 : r; };
  // 세터가 전위인 로테이션: 상대가 토스를 올리면 세터도 다른 선수처럼 블로킹하러 감
  const setterBlk = (g, p) => g.state === 'rally' && p.state !== 'set' && g.ball.lastSide === -p.side && blockerOf(g, p.side) === 2 && (g.setFor[ti(-p.side)] >= 0 || p.state === 'blockCharge' || (p.state === 'air' && p.blocking));
  const humanBlocks = (g, side) => { const h = g.human[ti(side)]; if (!(h >= 0)) return false; const q = P(g, side, h); return q.state === 'blockCharge' || (q.state === 'air' && q.blocking); };
  const solo = (g, p) => !!(p.R0.T.sunrecv && g.human[ti(p.side)] !== p.role);
  // 화학반응(아연)이 세터: 첫 터치를 아연이 해야 하므로, 걸어서 닿는 공은 윙·미들보다 먼저 맡음
  const chemGo = (g, side, x, t) => { const q = P(g, side, 2); return !!q.R0.T.chem && runOK(q, x, t); };
  function updateRoles(g, side) {
    const k = ti(side), b = g.ball;
    g.backup = g.backup || [-1, -1]; const bk0 = g.backup[k]; g.backup[k] = -1;
    if (g.state !== 'rally') return;
    if (g.attacker[k] >= 0) { g.ctrl[k] = g.attacker[k]; return; }
    const incoming = comingTo(g, side) && !(b.lastSide === side && b.fromServe);
    if (!incoming) return;
    const pr0 = predict(b, 0.8), lx = pr0.x, tt = Math.max(0, pr0.t);
    const free = (q) => !q.out && (q.state === 'run' || q.state === 'recv' || q.state === 'land');
    const cur = P(g, side, g.ctrl[k]);
    if ((cur.state === 'slide' || cur.state === 'down') && (g.human[k] !== cur.role || slideGets(g, cur))) return; // 이미 몸 날린 중. 단 사람의 슬라이딩이 공에 닿지 않을 것 같으면(너무 일찍·엉뚱한 곳) 동료가 바로 이어받음
    // 제때 갈 수 있는지(달리기 + 슬라이딩 약 2.5 m). 못 가는 사람은 맡지 않음
    const late = (q) => Math.abs(q.x - lx) > q.R.speed * tt + 2.5;
    const anyOther = [0, 1].some((r) => free(P(g, side, r)) && !late(P(g, side, r)));
    // 세터는 첫 터치를 웬만하면 양보(토스해야 하니까). 단 다른 사람이 제때 못 가면 세터가 받음
    const hq = g.human[k] === 1 ? P(g, side, 1) : null, mbBlock = hq && (hq.state === 'blockCharge' || (hq.state === 'air' && hq.blocking));
    // 세터 양보 정도는 로테이션 자리에 따라: 뒤에 있으면 다른 선수처럼 받음(첫 터치 특성이 살게), 네트 앞이면 웬만하면 양보
    const setPen = [0.3, 1.2, 2.8][slotOf(g, P(g, side, 2))];
    const blk = b.lastSide === side && b.fromBlock && [0, 1].some((r) => !justBlk(g, side, r) && runOK(P(g, side, r), lx, tt)); // 블로킹에 맞고 뜬 공: 윙·미들이 갈 수 있으면 세터는 토스 준비
    const chem = chemGo(g, side, lx, tt);
    const cost = (r) => { const q = P(g, side, r); return free(q) ? Math.abs(q.x - lx) + (r === 2 && chem ? -20 : r === 2 && anyOther ? (blk ? 20 : setPen) : 0) - (mbBlock && r === 0 ? 2.5 : 0) : 99; }; // 미들(사람)이 블로킹하면 윙이 최대한 받음
    // 느린 공(페인트·그냥 넘어온 공): 받을 CPU를 처음에 한 명 정하면 끝까지 그 사람(사람 선수가 움직일 때마다 맡는 사람이 바뀌어 섰다 갔다 하고, 세터 공을 미들이 뺏던 문제). 못 가게 됐을 때만 다시 정함
    g.slowR = g.slowR || [null, null];
    if (b.lastSide === -side && !b.spiked && !b.fromServe && !b.held) {
      let o = g.slowR[k]; const can = (r) => r !== g.human[k] && free(P(g, side, r)) && !late(P(g, side, r));
      // 윙·미들이 걸어서든 몸을 날려서든 닿으면 세터 앞의 공이라도 그 사람이 받고, 정말 못 닿을 때만 세터(첫 공을 세터가 받으면 토스할 사람이 없음)
      const rt = (q) => tt - (q.state === 'recv' ? Math.max(0, slowRt(q) - (g.time - (b.tchT || 0))) : 0), walk = (r) => r !== g.human[k] && runOK(P(g, side, r), lx, rt(P(g, side, r))), dive = (r) => { const q = P(g, side, r); return can(r) && Math.abs(q.x - lx) < q.R.speed * Math.max(0, rt(q) - 0.1) + 1.9; };
      const pickOne = (f, L) => { let c = -1; for (const r of L) if (f(r) && (c < 0 || cost(r) < cost(c))) c = r; return c; };
      if (!o || o.s !== b.seq || o.r === 2 && !chem && [0, 1].some(walk) || o.r !== 2 && chem && walk(2) || !can(o.r) && !walk(o.r)) { let c = chem ? pickOne(walk, [2]) : -1; if (c < 0) c = pickOne(walk, [0, 1]); if (c < 0) c = pickOne(dive, [0, 1]); if (c < 0) c = pickOne(walk, [2]); if (c < 0) c = pickOne(can, [0, 1, 2]); o = g.slowR[k] = c >= 0 ? { s: b.seq, r: c } : null; }
      if (o) { const h = g.human[k], me = h >= 0 && cost(h) < cost(o.r) + (g.ctrl[k] === h ? 0.6 : -0.6); g.ctrl[k] = me ? h : o.r; if (me) g.backup[k] = o.r; return; }
    } else g.slowR[k] = null;
    let best = g.ctrl[k];
    for (const r of [0, 1, 2]) if (cost(r) + 0.6 < cost(best)) best = r;
    g.ctrl[k] = best;
    // 받을 사람이 '나(사람)'여도 CPU 한 명은 늘 예상 지점으로(느린 공을 둘 다 안 받아 실점하는 일 없게)
    if (best === g.human[k]) {
      let bb = -1;
      for (const r of [0, 1, 2]) if (r !== best && cost(r) < 99 && (bb < 0 || cost(r) - (r === bk0 ? 1 : 0) < cost(bb) - (bb === bk0 ? 1 : 0))) bb = r; // 맡던 사람을 웬만하면 유지(둘이 번갈아 맡으며 왔다갔다하던 문제)
      g.backup[k] = bb;
    }
  }

  // 우리 코트에 낮게 떨어지는 공: 네트 앞이라도 리시브 버튼이 리시브로 동작
  function ownLow(g, p) {
    const b = g.ball;
    return g.state === 'rally' && b.x * p.side > 0.2 && b.y < C.NET_H + 0.4 && (b.lastSide === p.side || b.vy < 0);
  }
  // 받아 줄 사람(CPU): 블로킹 후 떨어지는 공, 몸에 맞고 뜬 공, 토스 후 스파이크가 안 된 공 등
  // 정상 흐름(세터 토스·공격수 스파이크)으로 처리되지 않는 우리 공을 가장 가까운 CPU가 받음
  function rescueRole(g, side) {
    const b = g.ball, k = ti(side), t = g.touches[k];
    if (g.state !== 'rally' || b.lastSide !== side || b.fromServe || t >= 3 || b.held) return -1;
    if (b.noSave && !b.saveOK) return -1; // 수비 실패·킬블록 공은 웬만하면 포기
    const pr = predict(b, 0.72);
    if (b.nearSet && t === 2) pr.x = side * Math.max(0.24, pr.x * side); // 네트 앞 토스가 빗나감: 네트에 붙어 떨어져도 받으러 감
    if (pr.t <= 0 || pr.x * side < 0.15 || Math.abs(pr.x) > C.LIMIT + 1.5) return -1; // 코트 밖으로 튄 공도 받으러 감
    if (t === 1 && g.attacker[k] >= 0) {
      // 세터(또는 대신 토스할 사람)가 손 높이에서 받을 수 있으면 그쪽에 맡김
      const sr = g.subSetter[k] >= 0 ? g.subSetter[k] : 2, sp = P(g, side, sr);
      if (g.human[k] === sr) return -1;
      const ps = predict(b, setY(sp));
      if (ps.t > 0 && sp.state !== 'down' && Math.abs(ps.x - sp.x) < sp.R.speed * ps.t + 0.5) return -1;
    }
    let best = -1, bd = 1e9; const chem = t === 0 && chemGo(g, side, pr.x, pr.t), noSe = t === 0 && !chem && [0, 1].some((r) => !justBlk(g, side, r) && runOK(P(g, side, r), pr.x, pr.t)); // 첫 공을 윙·미들(유저 포함)이 받을 수 있으면 세터는 빠짐. 방금 블로킹한 사람은 빼고 셈(그 사람을 믿고 세터가 빠져서 아무도 안 받던 문제)
    for (let r = 0; r < 3; r++) {
      if (r === g.human[k] || (r === 2 && noSe)) continue;
      const q = P(g, side, r);
      if (q.out || g.players.indexOf(q) === b.lastT) continue; // 같은 사람 연속 터치 금지
      if (t < 2 && g.tmask && (g.tmask[k] >> r) & 1 && r !== g.attacker[k]) continue; // 이미 만진 CPU는 다시 받지 않음(공격수 제외). 마지막(3번째) 터치는 직전 사람만 빼고 누구든
      if (t === 2 && r === g.setFor[k]) continue;     // 토스 받은 공격수는 공격
      const cur = r === g.rescueR?.[k];
      if (q.state === 'slide' && cur && (q.slideAt || 0) >= ((g.rescueAt && g.rescueAt[k]) || 0)) return r; // 이 공을 받으려고 몸 날린 사람은 그대로
      if (q.state !== 'run' && q.state !== 'recv' && q.state !== 'land') continue; // 앞서 슬라이딩해 넘어져 있는 사람은 못 감 // 이미 몸 날린 사람은 그대로(맡는 사람이 바뀌며 둘 다 놓치던 문제)
      const d = Math.abs(q.x - pr.x) - (cur ? 2.0 : 0) + (r === 2 && t === 0 ? (chem ? -20 : [0.3, 1.2, 2.8][slotOf(g, q)]) : 0); // 블로킹 후 첫 공은 세터 말고 다른 사람이(세터가 뒤에 있으면 같이)
      if (d < bd) { bd = d; best = r; }
    }
    return best;
  }

  // ---------- 선수 ----------
  const CW_T = 0.8; // 칼바람 최대 지속 시간(실제 초)
  const CALM = 0.33; // 폭풍전야: 상대 이동 속도 배율
  const CW_POW = 0.3; // 칼바람 목표 점이 하나 멀어질 때마다 공의 위력 +30%(공격력 215부터는 공 속도가 거의 안 올라서 멀리 노린 보람이 없었음). 레이드 서사라는 빼고
  const CW_SPOW = 0.05; // 태풍 중 칼바람 서브: 점이 하나 멀어질 때마다 위력(서브는 받는 쪽이 대비할 공격이 없어 스파이크보다 작게)
  const CW_ATK = 20; // 칼바람 목표 점 하나마다 붙는 공격력
  const CW_SLOW = 20; // 칼바람 중 시간이 느려지는 배율
  const CW_X = (n) => 3 + 1.85 * (n - 1); // 칼바람+태풍 목표 점 6개(첫 점 = 어택 라인. 네트에서 3·4.85·6.7·8.55 m는 코트 안, 10.4·12.25 m는 밖)
  const typhOn = (p) => p.sk === 'typhoon' && p.skT > 0;
  const cwLive = (g, p) => g.state === 'rally' || g.state === 'serve' && g.serveStage > 0 && p === server(g) && typhOn(p); // 칼바람을 쓸 수 있는 때: 랠리 중, 태풍 중인 자기 스파이크 서브
  const AIR_MOVE = 0.35, AIR_ACC = 14; // 공중 이동: 최고 속도(달리기 대비), 가속(m/s²)
  const TIRE_MAX = 600; // 타이어(마이크): 받은 공 속도 합이 이만큼이면 끊어짐(km/h)
  const FALL_T = 0.8 * C.SPEED; // 수비 실패 경직(게임 시간): 실제 0.8초, 일어나는 것까지
  function accelTo(p, target, acc, dt) {
    const dv = target - p.vx, m = acc * dt;
    p.vx += Math.abs(dv) < m ? dv : sgn(dv) * m;
  }
  // 목표 x로 감속까지 고려해 이동(넘어가지 않게)
  function steerTo(p, tx, dt, sp) {
    const R = p.R, dx = tx - p.x;
    // 가속 없이 바로 속도. 목표 근처(6 cm)에선 멈추고, 가까우면 천천히(목표가 조금씩 흔들려도 발을 동동 구르지 않게)
    const v = Math.abs(dx) < 0.06 ? 0 : sgn(dx) * Math.min(sp || R.speed, Math.abs(dx) * 6);
    accelTo(p, v, R.acc, dt);
  }
  // CPU가 방향을 바꿔도 되는지: 한쪽으로 뛰기 시작했으면 0.25초 안에는 반대로 못 돎(잠깐 멈춤) — 상황이 바뀔 때마다 좌우로 빠르게 떨던 문제
  function turnOK(g, p, d) {
    if (d === p.mvD) { p.mvL = g.time; return true; }
    if (p.mvD && g.time - (p.mvL || 0) < 0.3 && g.time - (p.mvT || 0) < 0.25) return false;
    p.mvD = d; p.mvT = p.mvL = g.time; return true;
  }
  // 토스가 올라간 공격수의 최적 타점 x
  const helBot = (g, p) => !!(p.R0.T.helios && g.human[ti(p.side)] !== p.role);
  // ---------- 도움닫기: 네트 쪽으로 이어서 달린 거리만큼 공격 점프가 높아짐(4.5 m에서 최대 +0.25 m). 서사라는 돌풍으로 돌진한 거리, 라울만 뛰는 순간의 속도 ----------
  const RUN_D = 4.5, RUN_H = 0.25, RUN_GUST = 0.4 /* 서사라: 정점에서 바로 떨어지기 시작해 때릴 땐 많이 낮아지므로 더 크게 */, RUN_BEAST = [-0.15, 0.10];
  const runBonus = (d, m) => (m || RUN_H) * clamp(d / RUN_D, 0, 1);
  const beastRun = (c) => { const v = pounceMul(c), v6 = pounceMul(0.6), v9 = pounceMul(0.9), v1 = pounceMul(1); return v <= v9 ? RUN_BEAST[0] * (1 - clamp((v - v6) / (v9 - v6), 0, 1)) : RUN_BEAST[1] * (v - v9) / (v1 - v9); }; // 라울: 게이지 60% 이하 -0.15 · 90% 0 · 100% +0.10
  function runTrack(p, dt) { // 이어서 달린 거리(멈추거나 뒤로 돌면 0)
    if (p.state === 'run' && p.vx * front(p) > 1) { if (p.rx0 == null) p.rx0 = p.x - p.vx * dt; } else p.rx0 = null;
  }
  const runDist = (p) => (p.rx0 == null ? 0 : (p.x - p.rx0) * front(p));
  function runEv(g, p, u) { if (u > 0.3) ev(g, 'runJ', p.x, 0, '', Math.round(u * 100) / 100); } // 먼지·발 구르는 소리(연출만)
  // CPU: 토스마다 한 번, 얼마나 뒤에서 달려올지 정함(실력이 높을수록 제대로). rnT = 달려올 거리, rnH = 그때 더 뛰는 높이
  function runPlan(g, p) {
    if (p.rnSeq === g.ball.seq) return; p.rnSeq = g.ball.seq; p.rnT = 0; p.rnH = 0;
    const lv = aiLv(g, p), good = rand() < clamp(0.35 + 0.5 * (lv - 0.6), 0.15, 0.85);
    p.bkP = false;
    if (p.R0.T.backcharge && g.setFor[ti(p.side)] === p.role && g.human[ti(p.side)] !== p.role) { // CPU 라울: 가끔 실제로 백차징(네트 가까이에서 떠서 뒤로 가며 채움). 뜨는 동안 90%까지 찰 수 있을 때만
      if (rand() < BOT_BACK && 0.81 * C.SPEED / (1 + btx(p.cid, 'bs', p.R0.bt, 0) / 100) < upT(p, p.R.jump)) { p.bkP = true; return; }
    }
    p.pnC = null; if (p.R0.T.beast) { // CPU 라울: 사람과 똑같이 네트 쪽으로 달리는 동안에만 게이지가 참(전엔 제자리에 서 있다가 뛰어도 공중에서 저절로 찼음). 공중에서 마저 찰 만큼을 빼고, 땅에서 채울 양만큼 뒤로 물러났다가 달려 들어옴
      const ax = attackX(g, p), f = front(p), up = upT(p, p.R.jump), T = ax.t - up, FT = 0.9 * C.SPEED, full = p.rw && p.cid === 25 || rand() < clamp(BOT_FULL + 0.25 * (lv - 1), 0.3, 0.95); if (!(ax.t > 0)) return;
      p.pnA = 0.9 * up; /* 공중에서 앞으로 날아가는 거리(초속 0.9 m 이상으로 움직여야 게이지가 참) */ for (let c = full ? 0.95 : rnd(0.1, 0.4); ; c -= 0.05) { c = Math.max(0, c); let d = 0; for (let i = 0; i < 20; i++) d += p.R.speed * pounceMul(c * (i + 0.5) / 20) * FT * c / 20; d += p.pnA; const back = Math.max(0, (p.x - (ax.x - f * d)) * f);
        if (c <= 0 || Math.abs(ax.x - f * d) < 11 && back / p.R.speed + 0.1 + c * FT <= T) { p.pnC = c; p.pnD = d; p.rnH = p.rw ? Math.max(0, beastRun(c)) : beastRun(c); /* 레이드 각성: 게이지가 덜 차도 타점은 안 깎임 */ return; } }
    }
    const ax = attackX(g, p); if (!(ax.t > 0) || p.hOut) return;
    const f = front(p), sp = p.R.speed; let d = good ? rnd(3.5, RUN_D) : rnd(0, 2); d = Math.min(d, 8.7 - Math.abs(ax.x));
    if (d < 0.5) return;
    const gu = botGust(g, p), T = ax.t - (gu ? 0.45 : upT(p, p.R.jump)), back = Math.max(0, (p.x - (ax.x - f * d)) * f); // 뒤로 물러날 거리
    if ((back + (gu ? 0 : d)) / sp + 0.12 > T) { d = Math.min(d, (T - 0.12) * sp - back); if (d < 0.5) return; } // 시간이 모자라면 갈 수 있는 만큼만
    p.rnT = d; p.rnH = runBonus(d, RUN_H + cardRun(g, p));
  }
  function runGo(g, p, dt) { // 뒤에서 기다리다가, 뛸 때에 딱 도착하게 달려 들어옴
    runPlan(g, p); const ax = attackX(g, p), f = front(p), tx = p.bkP && g.setFor[ti(p.side)] === p.role ? p.side * Math.max(0.5, Math.abs(ax.x) - p.R.spd0 * AIR_MOVE * 0.5 * (upT(p, p.R.jump) + BK_EARLY)) : ownClamp(p.side, ax.x), gu = botGust(g, p); // 백차징: 뒤로 밀려날 만큼 네트 쪽에서 뜸
    if (p.pnC != null && !p.bkP && ax.t > 0) { // 라울: 물러나는 걸음도 달려 들어올 때에 딱 맞춰서(가만히 서 있지 않음) → 게이지를 채우며 가속
      const FT = 0.9 * C.SPEED, T = ax.t - upT(p, p.R.jump + p.rnH), run = Math.max(0, p.pnC - (p.fcg || 0)) * FT, st = ax.x - f * p.pnD;
      if (T > run && !(p.fcg > 0)) { const v = clamp((st - p.x) / Math.max(0.05, T - run), -p.R.speed, p.R.speed); accelTo(p, v, p.R.acc, dt); return; }
      const v0 = p.R.speed * pounceMul(p.fcg || 0), left = (tx - f * p.pnA - p.x) * f, need = Math.max(dt, T); accelTo(p, f * clamp(left / need, v0 * 0.7, v0 * 1.25), p.R.acc, dt); if (p.vx * f > 0.3) p.fcg = Math.min(1, (p.fcg || 0) + dt / FT); return;
    }
    if (!(p.rnT > 0) || !(ax.t > 0)) return steerTo(p, tx, dt);
    const T = ax.t - upT(p, p.R.jump + p.rnH), dist = (tx - p.x) * f, st = ownClamp(p.side, ax.x - f * p.rnT);
    if (gu || T > p.rnT / p.R.speed + 0.03) return steerTo(p, st, dt);
    if (dist > 0.05 && T > dt) { p.vx = f * Math.min(p.R.speed, Math.max(1.2, dist / T)); return; }
    steerTo(p, tx, dt);
  }
  function attackX(g, p) {
    const R = p.R;
    if (helBot(g, p)) {
      const b = g.ball, lk = ((dsin(((b.seq || 0) + 5) * 37.719) * 43758.5) % 1 + 1) % 1, nz = (lk - 0.5) * 4.5 * clamp(1.7 - aiLv(g, p), 0.3, 1); // 실력이 낮을수록 가운데에서 어긋남
      let x0 = p.hOut ? 9.4 : 4.5, pr = null; const lo = p.hOut ? C.HALF + 0.12 : 3.35, hi = p.hOut ? 10.6 : 8;
      for (let i = 0; i < 3; i++) { const L = (x0 - 0.55) / HELIOS_C; pr = predict(b, R.reach + R.jump + 0.05 - L / 2 * HELIOS_S); x0 = clamp(2 * Math.abs(pr.t > 0 ? pr.x : b.x) - 0.11 + nz * (p.hOut ? 0.6 : 1), lo, hi); }
      return { x: p.side * x0, t: pr.t };
    }
    const pr = predict(g.ball, R.reach + R.jump + (p.rnSeq === g.ball.seq && g.human[ti(p.side)] !== p.role ? p.rnH || 0 : 0) - 0.05);
    return { x: (pr.t > 0 ? pr.x : g.ball.x) - front(p) * 0.22, t: pr.t };
  }
  function tickTimers(p, dt) {
    p.hitCd = Math.max(0, p.hitCd - dt);
    if (p.R0.T.pushup) { // 몸풀기(데이브): 가만히 서 있으면 1.2초마다 푸시업 1개(최대 20)
      // 0.4초 가만히 있으면 엎드려 시작. 100개까지 1초에 2개, 그 뒤로는 갈수록 느려짐(5초에 1개 → 300개 무렵 15초에 1개)
      if (p.state === 'run' && Math.abs(p.vx) < 0.05) {
        p.puW = (p.puW || 0) + dt / C.SPEED;
        if (p.puW > 0.4) { p.pushing = true; p.puT = (p.puT || 0) + dt / C.SPEED; const per = (p.pu || 0) < 100 ? 0.5 : 5 + ((p.pu || 0) - 100) * 0.05; if (p.puT >= per) { p.puT = 0; p.pu = Math.min(300, (p.pu || 0) + 1); } }
      } else { p.puW = 0; p.puT = 0; p.pushing = false; }
    }
    if (p.fell > 0) { // 수비 실패로 넘어짐: 일어날 때까지 0.8초(누구나 똑같음) 못 움직임
      if (p.y > 0) { p.vy = Math.min(0, p.vy) - C.G * dt; p.y = Math.max(0, p.y + p.vy * dt); } // 공중에서 맞았으면 바닥으로 떨어짐
      p.fell = Math.max(0, p.fell - dt); p.vx = 0; p.t = p.fell; p.state = p.fell > 0.25 ? 'down' : p.fell > 0 ? 'getup' : 'run';
    } else if (p.state === 'recv' || p.state === 'set' || p.state === 'land' || p.state === 'down') {
      p.t -= dt;
      if (p.state !== 'recv') accelTo(p, 0, 40, dt);
      if (p.t <= 0) { p.state = p.state === 'down' ? 'getup' : 'run'; p.t = (p.R0.T.riptide ? 0.6 : 0.25) * (RS && (RS.rule && RS.rule.slFast || cardL(RS, p.side, 'slide') >= 3) ? 0.4 : 1) / (pkOn(p) ? 1.5 : 1); } // 이안류: 일어나는 데 오래 걸림
    } else if (p.state === 'getup') { accelTo(p, 0, 40, dt); p.t -= dt; if (p.t <= 0) p.state = 'run'; }
    else if (p.state === 'slide') {
      if (p.hX != null) { const tl = Math.max(dt, p.hT || 0), d = p.hX - p.slideDir * 1.0 - p.x; p.vx = clamp(d / tl, -40, 40); p.hT = tl - dt; if (p.hT <= 0) p.hX = null; } // 한라: 공이 떨어질 곳에 정확히 맞춰 몸을 날림
      else p.vx = p.slideDir * 12.5 * p.R.slideMul * pow12(Math.max(0.1, p.t / 0.45)); // 처음에 확 튀어 나감(약 2.5m)
      p.t -= dt; if (p.t <= 0) { p.state = 'down'; p.t = (RS && (RS.rule && RS.rule.slFast || cardL(RS, p.side, 'slide') >= 3) ? 0.27 : 0.45) * (RS && solo(RS, p) ? HL_UP : 1) / (pkOn(p) ? 1.5 : 1); }
    }
  }

  // 사냥 구역 미리 보기(라울): 게이지를 채우는 동안 공이 떨어질 1/3 구역을 바닥에 표시
  // 사람: 공과의 상대 위치(relZone) / CPU: 충전 시작 때 구역·색을 미리 정함
  // 공이 라울의 때리는 손보다 앞이거나 바로 위면 앞 구역, 살짝 뒤면 가운데, 많이 뒤면 뒤 구역. 서브는 앞이면 가운데, 아니면 뒤
  // 뛰는 순간의 자리·속도로 타점(손과 공이 가장 가까워지는 때)을 미리 계산해 구역을 정하고, 그 점프 동안 바꾸지 않음
  function lockZone(g, p, serve) {
    const b = g.ball, f = front(p), ts = b.ts || 0, dt = 1 / 60; let x = b.x, y = b.y, vx = b.vx, vy = b.vy, px = p.x, py = p.y, pv = p.vy, best = 99, r = 0;
    for (let i = 0; i < 180 && py >= 0; i++) {
      const hx = px + f * 0.22, d = hyp(x - hx, y - (py + p.R.reach + 0.05)); if (d < best) { best = d; r = (x - hx) * f; }
      const sp = hyp(vx, vy); vx -= C.DRAG * sp * vx * dt; vy -= (C.G + ts + C.DRAG * sp * vy) * dt; x += vx * dt; y += vy * dt;
      px += p.vx * dt; if (px * p.side < 0.3) px = p.side * 0.3; pv -= C.G * dt; py += pv * dt;
    }
    return zoneOf(r, serve);
  }
  // 실제로 공을 맞힐 수 있는 자리(앞뒤 1.7 m, 시험으로 잼) 중 65%가 앞 구역(네트~3 m), 나머지 17.5%씩 가운데·뒤 구역이 되는 경계(손과 공의 앞뒤 거리, m)
  const Z_F = 1 / 3 /* CPU 라울: 1·2·3번 자리를 똑같이 */, Z_A = -0.25, Z_B = -0.49;
  const zoneOf = (r, serve) => (serve ? (r > 0 ? 1 : 2) : r > Z_A ? 0 : r < Z_B ? 2 : 1);
  function relZone(g, p, serve) {
    if (p.zLock == null && p.state === 'air') p.zLock = lockZone(g, p, serve);
    if (p.zLock != null) return p.zLock;
    const r = (g.ball.x - (p.x + front(p) * 0.22)) * front(p);
    return zoneOf(r, serve);
  }
  function zonePreview(g, p, dir, serve) {
    if (!p.R0.T.zone) return;
    const human = g.human[ti(p.side)] === p.role;
    if (!human && p.preZ == null) { { const q = rand(); p.preZ = serve ? (q < 0.5 ? 1 : 2) /* 서브는 1번 자리에 못 떨어짐(사람과 같음) */ : q < Z_F ? 0 : q < (1 + Z_F) / 2 ? 1 : 2; } p.preRed = rand() < BOT_RED; }
    const idx = human ? relZone(g, p, serve) : p.preZ;
    p.zIdx = idx;
    g.zone = [-p.side, idx, (human ? p.runUp : p.preRed) ? 1 : 0, 1]; // 마지막 1 = 미리 보기
  }
  // 충전(제니) 게이지: 니시카와처럼 0→1(0.7초)로 차고, 폭 0.16 구역(가운데 0.4~0.6 무작위) 안에서 떼면 최고 높이.
  // 구역 밖이면 구역에 가까울수록 높게(55%~95%)
  function cgStart(p) { p.cgOn = true; p.cg = 0; p.cgz = rnd(TH_LO, TH_HI); }
  function cgScaleOf(p) {
    const edge = Math.max(0, Math.abs(p.cg - p.cgz) - TH_W / 2);
    if (edge === 0) return 1;
    const e = clamp(1 - edge / 0.25, 0, 1); return 0.55 + 0.4 * e * e;
  }
  // 와일드 파운스 속도 배율: 게이지 60%까지는 아주 느리다가(0.4 → 0.6) 그 뒤로 급하게 빨라져 가득이면 1.3배
  // 라울 게이지: 방향키를 누르고 있어도 네트·엔드라인 등에 막혀 0.3초 동안 못 움직이면 끊김. 'ok' 움직이는 중 · 'hold' 잠깐 막힘(안 참) · 'cut' 끊김
  function fcMove(p, dt) {
    const d = p.fcx == null ? 9 : Math.abs(p.x - p.fcx) / dt; p.fcx = p.x;
    if (d > 0.3) { p.fcs = 0; return 'ok'; }
    p.fcs = (p.fcs || 0) + dt / C.SPEED; return p.fcs >= 0.3 ? 'cut' : 'hold';
  }
  const fcReset = (p) => { p.fcg = 0; p.fcx = null; p.fcs = 0; };
  // 라울(사람) 공중 게이지: 땅에서와 똑같은 속도로, 방향키를 누르고 움직이는 동안 참. 놓으면 바로, 막혀서 0.3초 못 움직이면 끊기고, 방향을 바꾸면 처음부터
  function airCharge(p, dir, dt) {
    if (p.rbUp > 0 && dir && dir !== front(p)) { if (p.vy > 0 && p.rbG) p.vy = Math.sqrt(Math.max(0, p.vy * p.vy - 2 * p.rbG * p.rbUp)); p.rbUp = 0; p.rbN = 0; } // 라울: 앞으로 달려 높이 뛴 뒤 백차징으로 바꾸면 도움닫기 높이가 사라짐
    if (dir !== p.airD) { p.bc = 0; p.airD = dir; p.fcx = null; p.fcs = 0; }
    if (dir) { const mv = fcMove(p, dt); if (mv === 'cut') p.bc = 0; else if (mv === 'ok') p.bc = Math.min(1, (p.bc || 0) + dt / C.SPEED / 0.9 * (dir !== front(p) ? 1 + btx(p.cid, 'bs', p.R0.bt, 0) / 100 : 1)); }
    p.fwd = !!dir && dir === front(p) && p.bc >= 0.9; p.bwd = !!dir && dir !== front(p) && p.bc >= 0.9; p.runUp = p.bc >= 0.6 && dir === front(p); // 뒤로 채운 게이지(백차징)는 도움닫기가 아니라 보라 구역(블로킹 가능)
  }
  const pounceMul = (c) => (c < 0.6 ? 0.4 + 0.2 * (c / 0.6) * (c / 0.6) : 0.6 + 0.7 * ((c - 0.6) / 0.4) * ((c - 0.6) / 0.4));
  const fcEv = (g, p) => { if (!p.fcS && !g.hunt /* 사냥터에서는 huntCue가 울림 */ && (g.state === 'serve' || g.state === 'rally' && ourBall(g, p)) && g.ball.lastT !== g.players.indexOf(p)) { p.fcS = 1; ev(g, 'fcJump', p.x, 0, '', g.players.indexOf(p)); } }; // 라울: 프론트 차징으로 뛰는 순간(소리 연출용). 한 점프에 한 번
  // 봇 라울: 뛸 때 얼마나 채울지 정하고(실력이 높을수록 가득 채우는 일이 많음) 정점에 닿기 전에 거기까지 채움
  const BOT_FULL = 0.7, BOT_BACK = 0.025, BK_EARLY = 0.12; // BOT_BACK: CPU 라울이 공격할 때 백차징을 하는 비율(실제 라울 유저는 거의 안 써서 아주 가끔만)
  function botPlan(g, p) { const full = p.rw && p.cid === 25 || rand() < clamp(BOT_FULL + 0.25 * (aiLv(g, p) - 1), 0.3, 0.95); p.bcT = full ? 1 : rnd(0.35, 0.85); return full; }
  const botCharge = (p, dt) => { const T = p.bcT || 0.6; return Math.min(T, (p.bc || 0) + dt * T / (0.75 * upT(p, p.R.jump))); };
  const FC_SND = 0.3; // 이만큼 이상 앞으로 차징하고 뛰면 소리를 빨아들임
  const STOMP_J = 160; // 점프력이 (지금 상태까지 합쳐) 160 이상이면 블로킹을 뺀 모든 점프(공격·속공·서브·공 없이 뛰는 점프)에 '둥' 소리와 바닥 파형(연출만)
  function jump(p, scale, keep) {
    if (RS && !(RS.hunt && RS.hunt.pi === RS.players.indexOf(p)) /* 사냥터에서는 때리기 직전의 '두웅'과 헷갈리지 않게 뜰 때는 안 울림 */ && p.state !== 'blockCharge' && p.R.sv && p.R.sv[3] >= STOMP_J && !(p.lockT > 0)) ev(RS, 'stomp', p.x, 0, '', RS.players.indexOf(p));
    p.zLock = null; p.runUp = Math.abs(p.vx) > 2.2; // 도움닫기(달리면서 뜀)
    p.thunderFull = false;
    p.jTop = null;
    p.thFull = !!(p.thunderNext && (p.thunderNext === true || p.thunderNext.full));
    if (p.thunderNext) { // 번개 점프
      const tn = p.thunderNext; p.thunderNext = null;
      const full = tn === true || tn.full;
      // 번개 점프(구간 안): 손끝 4.1 m + 번개. 구간 밖: 구간에 가깝게 뗄수록 높이(3.8 → 바로 앞이면 4.0 m, S- 수준)
      const top = full ? p.R.reach + p.R.thunderJ : p.R.reach + p.R.jump - 0.2 * (1 - (tn.close || 0)); // 번개: 능력치 타점 +0.28 m / 아니면 구간에 가까울수록 능력치 타점에 가깝게
      const jm = (p.bs && p.bs.top ? p.R.jump / p.R.thunderJ : p.R.jump / p.R0.jump) || 1; // 보스는 정해진 높이 그대로(전엔 두 번 늘어나 5~6 m까지 뛰었음) // 록·자국으로 줄어든 비율은 그대로
      scale *= Math.max(0.12, (top - p.R.reach) * jm) / p.R.jump;
      if (full) { p.thunder = true; p.thunderFull = true; }
    }
    // 저중력(루카스)은 스파이크 점프만: 우리 공을 때리러 뛸 때·자기 서브 때. 블로킹·상대 공일 때 뛰는 건 보통 중력
    const g0 = RS; p.lowG = (p.R.grav || 1) < 1 && !!g0 && ((g0.state === 'serve' && server(g0) === p) || (g0.ball.lastSide === p.side && !g0.ball.fromServe && g0.touches[ti(p.side)] >= 1));
    const helF = p.R.helJ && p.lowG && Math.abs(p.x) <= 3; // 태양의 활주로(루카스): 백어택 전용 — 어택 라인을 넘어서 뛰면 약해짐
    p.outJ = !!(p.R0.T.sp_lucas && p.lowG && Math.abs(p.x) > C.HALF); p.frontJ = !!helF; if (helF) p.lowG = false; // 어택 라인 앞에서 뜀: 저중력 없음, 착지까지 공격력 -40(높이는 뒤에서 뛸 때와 같음)
    // // 코트 밖에서 뜀: 착지까지 공격력 +10
    const jH = (p.R.helJ && !p.lowG && !helF ? Math.max(0.3, p.R.jump - p.R.helJ) : p.R.jump) * scale + (p.runB || 0); p.rbN = Math.max(0, p.runB || 0); p.runB = 0; p.rbUp = 0; // 루카스: 저중력 점프는 스파이크 점프만(블로킹 등은 보통 높이)
    if (p.R0.T.painkiller) p.gMul = p.R.hvG || 1; // 페인 킬러(유리): 높이는 같고 빨리 오르내림
    p.vy = Math.sqrt(2 * C.G * (p.lowG ? p.R.grav : 1) * (p.R.hvG || 1) * jH); 
    p.jg = p.state !== 'blockCharge' && !ownJump(p); if (p.jg) { p.gMul = (p.R.hvG || 1) * JUMP_G; p.vy *= Math.sqrt(JUMP_G); }
    if (g0 && g0.ball.slowY && g0.ball.lastSide === p.side && g0.human[ti(p.side)] === p.role && p.role !== 1 && !p.R0.T.helios && p.state !== 'blockCharge') g0.ball.slowY = slowAt(p.R.reach + jH); // 친절한 독재자: 실제로 뜬 높이에 맞춤
    p.rbG = p.vy * p.vy / (2 * jH); p.state = 'air'; // 저중력이면 같은 높이를 천천히
    p.jTop = p.R.reach + jH - p.rbN; // 이번 점프 손끝 최고 높이(라이토 공 속도)
    p.spikeT = 0; p.spiked = false; p.vx *= keep == null ? 0.3 : keep; p.bc = 0; p.bChg = false; p.bwd = false; p.bk = false;
    p.ki = 0; p.kiShot = null; p.kiA = !!(p.R0.T.dragon && g0 && g0.human[ti(p.side)] !== p.role); if (p.kiA) { p.kiR = rnd(BOT_KI, 1.1) / 0.5; p.kiC = 1; if (g0.raid === 'ryu' && p.side === 1 && p.cid === 46 && g0.state === 'rally') { const n = p.rw ? (p.asc || 0) + 1 : 0; if (n >= 2) p.ki = 1; else { if (n) p.kiR *= 2; if (!n || rand() < 0.5) { let c = 1; while (c > 0.1 && kiF(p.cid, p.R0.bt, c) >= 0.9) c -= 0.05; p.kiC = c; } } } /* 레이드 류현(승천): 각성 전은 게이지를 90%까지만(슬라이딩으로 받을 수 있음), 각성하면 랠리의 첫 공격은 2배 빨리·절반은 가득, 두 번째부터 바로 가득 */ } // CPU 류현: 뜨면서 기를 모음(게이지가 보임)
  }

  const TICK = C.SPEED / 60, apexOf = (v, G) => v * v / (2 * G) - v * TICK / 2; // 한 틱씩 계산할 때 실제로 올라가는 최고 높이
  // 블로킹을 끝까지 모아 뛰었을 때 발끝 높이(m, 경기 중 효과 제외)
  const blkFootR = (R) => { const h = Math.max(0.3, R.jump - (R.helJ || 0)) * (R.reach < 1 ? 1 - 0.18 * 1.75 / Math.max(1.75, R.jump) : 0.82) + (R.T.gust ? 0.4 : R.T.spload ? SPB_H : 0); return apexOf(Math.sqrt(2 * C.G * h), C.G); };
  const blkFoot = (cid, bt, st) => blkFootR(charStats(cid, bt, st));
  // 센시티브 블로킹을 켜면: 네트에 맞추느라 깎인 점프 높이를 점프력 수치로 바꿔서, 그 절반을 공격력에 더함(발이 네트보다 높이 안 올라가는 선수는 0)
  const topInv = (m) => { let lo = -400, hi = 700; for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; if (TOP_OF(c) < m) lo = c; else hi = c; } return (lo + hi) / 2; };
  const sensCut = (R) => { const over = blkFootR(R) - C.NET_H; if (!(over > 0)) return 0; const top = R.reach + R.jump, d = over / (R.reach < 1 ? 1 : 0.82); return Math.round(topInv(top) - topInv(top - d)); };
  const sensAtk = (cid, bt, st) => { const n = sensCut(charStats(cid, bt, st)); return [n, Math.round(n / 2)]; };
  // 지금 공이 우리 팀 것인지(우리가 한 번 이상 만졌고 아직 상대에게 안 넘김)
  const ourBall = (g, p) => g.ball.lastSide === p.side && g.touches[ti(p.side)] >= 1 && !g.ball.fromServe;
  function zoneCatchCheck(g, p, inp) {
    const z = g.zone, b = g.ball;
    if (!z || z[3] || !b.zone || z[0] !== p.side || !(inp.rp || inp.sp) || g.human[ti(p.side)] !== p.role) return;
    const cx = p.side * (z[1] * 3 + 1.5); // 구역 가운데
    if (Math.abs(p.x - cx) <= 3 * 0.35) g.zoneCatch = g.players.indexOf(p);
  }
  function applyInput(g, p, inp, dt) {
    if (p.fell > 0 || (p.stunT > 0 && p.state !== 'air')) inp = EMPTY; // 멸화: 잠깐 못 움직임
    if (p.stunT > 0 && !(p.fmT > 0) && (p.state === 'run' || p.state === 'recv')) { p.state = 'run'; p.moveDir = 0; accelTo(p, 0, p.R.acc, dt); return; } // 감전(뇌운): 토스를 따라 저절로 걷지도 못함
    zoneCatchCheck(g, p, inp);
    const R = p.R;
    const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    p.moveDir = dir;
    if (inp.jp || inp.rp || inp.sp) p.lagTk = clamp(inp.lag | 0, 0, 20); // 온라인: 누른 순간 화면이 서버보다 몇 틱 늦었는지
    if (g.human[ti(p.side)] === p.role && (inp.jp || inp.rp || inp.sp)) L(g, 'I', p.side, p.role, (inp.jp ? 'J' : '') + (inp.rp ? 'R' : '') + (inp.sp ? 'S' : '') + (dir ? (dir > 0 ? '>' : '<') : ''), p.state, r2_(p.x), r2_(g.ball.x), r2_(g.ball.y));
    const k = ti(p.side);
    if (g.state === 'serve' && p === server(g)) { serveInput(g, p, inp, dt, dir); return; }
    // 블로킹 점프 뒤 내려오는 중·착지 중에 누른 블로킹은 기억해 뒀다가 착지하면 바로 차징
    if (inp.rp && ((p.state === 'air' && p.blocking) || p.state === 'land' || p.state === 'getup')) p.blockBuf = true;
    if (!inp.rh) p.blockBuf = false;
    runTrack(p, dt); inp = thunderCharge(g, p, inp, dt);
    switch (p.state) {
      case 'run': {
        // 충전(제니, 사람): 점프를 누르고 있으면 게이지가 차고 떼는 순간 뜀 — 게이지가 높이(55~100%)
        if (p.R0.T.charge && g.human[k] === p.role && g.state === 'rally' && !p.cgOn && inp.jp) cgStart(p);
        if (p.cgOn) {
          if (inp.jh && g.state === 'rally') { p.cg = Math.min(1, p.cg + dt / 0.7); accelTo(p, dir * R.speed, R.acc, dt); break; }
          p.cgOn = false; p.cgScale = cgScaleOf(p); inp = Object.assign({}, inp, { jp: 1 });
        }
        if (g.state === 'rally' && g.setFor[k] === p.role && g.ball.lastSide === p.side && dir === 0 && g.human[k] !== p.role && !(g.sbP && p === sbMan(g)) /* 순보를 노리는 동안엔 도움닫기를 하지 않음(둘이 반대로 당겨 앞뒤로 떨었음) */) { // CPU만 자동 접근(사람은 직접)
          runGo(g, p, dt);
        } else if (p.R0.T.pounce && g.human[k] === p.role && g.state === 'rally' && ourBall(g, p) && dir !== 0 && dir === front(p)) { // 땅에서는 앞으로 달릴 때만 참(백차징은 뛴 뒤 공중에서만)
          if (p.fcd !== dir) { fcReset(p); p.fcd = dir; } // 앞으로 = 프론트 차징, 뒤로 = 백차징. 방향을 바꾸면 처음부터
          { const mv = fcMove(p, dt); if (mv === 'cut') p.fcg = 0; else if (mv === 'ok') p.fcg = Math.min(1, (p.fcg || 0) + dt / C.SPEED / 0.9); } accelTo(p, dir * R.speed * pounceMul(p.fcg), R.acc, dt); // 와일드 파운스(라울): 네트 쪽으로 달리면 게이지가 차며 점점 빨라짐
        } else { fcReset(p); accelTo(p, dir * R.speed, R.acc, dt); }
        // 서브 전: 네트 앞에서 블로킹 버튼을 누르고 있으면 미리 차징
        if (g.state === 'serve' && p.side === g.serveSide && Math.abs(p.x) < C.NEAR_NET && (inp.rp || inp.rh)) { p.state = 'blockCharge'; p.charge = 0; break; }
        if (g.state !== 'rally') {
          // 서브 전에도 슬라이딩은 됨(위치 잡기)
          if (inp.sp && g.state === 'serve' && !(p.lockT > 0)) { p.state = 'slide'; p.t = 0.45; p.act = g.time; p.slideAt = g.time; p.slideX0 = p.x; p.slideDir = dir || front(p); }
          break;
        }
        // 우리 팀이 이미 공을 만졌으면(첫 터치 뒤 ~ 상대에게 넘기기 전) 네트 앞이라도 블로킹 대신 리시브(못 받은 토스를 넘길 수 있게)
        const near = Math.abs(p.x) < C.NEAR_NET && !g.hunt /* 사냥터에서는 네트 앞에서도 리시브(블로킹이 없음) */ && !ownLow(g, p) && !ourBall(g, p) && !(g.ball.fromServe && g.ball.lastSide === -p.side); // 상대 서브가 오는 중엔 네트 앞이라도 리시브
        // 돌풍(사람): 공격 때 점프 버튼을 누르고 있으면 시간이 멈추고 게이지가 움직임 → 떼면 공을 때릴 지점으로 날아올라 정점에서 만남
        if (inp.jp && p.R0.T.gust && g.human[k] === p.role && g.state === 'rally' && ourBall(g, p) && g.ball.lastT !== g.players.indexOf(p) && !(p.lockT > 0) && !g.freeze) { gustStart(g, p); break; }
        // 우리 리시브 공이 세터에게 가는 중(토스 전)에 점프 → 속공 대기
        if (inp.jp && p.role === 1 && (g.human[k] === p.role || p.wantQuick) && g.ball.lastSide === p.side && g.touches[k] === 1 && g.setFor[k] < 0 && !g.ball.held) {
          p.wantQuick = false;
          jump(p, 1); p.cgScale = null; p.quickReq = true; break; // 미리 뛰면 세터가 정점에 맞춰 속공 토스
        }
        if (inp.jp && p.R0.T.pounce && g.human[k] === p.role) {
          // 와일드 파운스: 달리던 방향으로 가속하며 점프(보정 없음). 네트 쪽으로 누르고 있으면 프론트 차징 시작
          // 앞(네트 쪽)으로만 크게 가속. 뒤쪽은 백차징용이라 살짝만(뒤로 멀리 날아가 공을 못 치던 문제)
          const fw = dir !== 0 && dir === front(p), fc = fw ? p.fcg || 0 : 0, rb = fw && g.state === 'rally' && ourBall(g, p) ? beastRun(fc) + cardRun(g, p) * fc : 0; p.runB = rb; jump(p, 1, 0); p.rbUp = Math.max(0, rb); if (fw) runEv(g, p, (rb - RUN_BEAST[0]) / (RUN_BEAST[1] - RUN_BEAST[0])); p.fcS = 0; p.vx = dir * R.spd0 * (fw ? pounceMul(fc) : AIR_MOVE * 0.5);
          p.fwd = fw && fc >= 0.9; p.bwd = dir !== 0 && !fw && fc >= 0.9; if (fw && fc >= FC_SND) fcEv(g, p); /* 덜 채우고 떠도 공중에서 마저 채우므로 소리는 뛰는 순간에 */ p.runUp = fc >= 0.6; p.bc = dir ? fc : 0; p.bChg = false; fcReset(p); p.airD = fc > 0 ? dir : 0; // 달리며 모은 게이지가 그대로 스파이크 게이지. 관통·백차징은 90% 이상 채웠을 때만
          break;
        }
        if (inp.jp && g.human[k] !== p.role && g.setFor[k] === p.role && g.ball.lastSide === p.side && g.ball.lastT !== g.players.indexOf(p) && !(p.lockT > 0) && botGust(g, p)) { // 봇 서사라: 돌풍으로 뜀(실력이 높을수록 빨간 구간을 잘 맞힘)
          const gz = rand() < clamp(BOT_GUST + 0.25 * (aiLv(g, p) - 1), 0.2, 0.95) ? 0.81 : 0.5; if (g.freeze) { p.gustX0 = null; p.gz = gz; gustLeap(g, p); } else { gustStart(g, p); g.freeze.bot = gz; } break;
        }
        if (inp.jp) {
          if (g.state === 'rally' && ourBall(g, p) && g.ball.lastT !== g.players.indexOf(p)) { // 도움닫기
            if (!p.R0.T.beast) { p.runB = runBonus(runDist(p), RUN_H + cardRun(g, p)); runEv(g, p, p.runB / RUN_H); } else if (p.rnSeq === g.ball.seq) p.runB = p.rnH || 0;
          }
          jump(p, p.cgScale != null ? p.cgScale : 1); p.cgScale = null; // 충전(제니): 게이지만큼
          p.bcT = 0; p.bk = false; let fl = g.human[k] !== p.role && p.R0.T.beast ? botPlan(g, p) : false; if (p.bkP && p.rnSeq === g.ball.seq && g.setFor[k] === p.role && g.human[k] !== p.role && (attackX(g, p).x - p.x) * front(p) < -0.3) { p.bk = true; fl = false; } p.fwd = fl && p.R0.T.frontcharge && rand() < BOT_FRONT; p.fcS = 0; p.bc = 0; p.bChg = false;
          p.pnAir = false; if (p.pnC != null && !p.bk && g.human[k] !== p.role && g.setFor[k] === p.role && p.rnSeq === g.ball.seq) { p.pnAir = true; p.pnF = !!p.R0.T.frontcharge && rand() < BOT_FRONT; p.bc = p.fcg || 0; p.fwd = false; if (p.bc >= FC_SND && p.pnF) fcEv(g, p); } else if (p.fwd) fcEv(g, p); p.fcg = 0;
          // 토스 받은 CPU 공격수만: 점프 정점에서 타점에 닿도록 보정(사람은 뛴 자리 그대로 — 공 쪽으로 저절로 날아가지 않게)
          if (g.setFor[k] === p.role && g.ball.lastSide === p.side && g.human[k] !== p.role) {
            const ax = attackX(g, p), tUp = upT(p, R.jump + (p.rnSeq === g.ball.seq ? p.rnH || 0 : 0));
            if (ax.t > 0) p.vx = clamp((ax.x - p.x) / Math.max(0.25, Math.min(ax.t, tUp + (p.bk ? BK_EARLY : 0))), -4, 4);
          }
          break;
        }
        const slN = inp.sp && !(p.lockT > 0); // 리시브와 슬라이딩을 같이 누르면 슬라이딩이 먼저
        if (!slN && (inp.rp || (p.blockBuf && inp.rh)) && near) { p.blockBuf = false; p.state = 'blockCharge'; p.charge = 0; break; }
        if (!slN && (inp.rp || inp.rh) && !near) { p.state = 'recv'; p.t = 0.45; p.act = g.time; break; }
        if (inp.sp && p.lockT > 0) { /* 록: 슬라이딩 불가 */ }
        else if (inp.sp) {
          p.state = 'slide'; p.t = 0.45; p.act = g.time; p.slideX0 = p.x; p.slideAt = g.time;
          g.slid = g.slid || [false, false]; g.slid[ti(p.side)] = true;
          p.slideDir = dir || sgn(predict(g.ball, 0.3).x - p.x);
        }
        break;
      }
      case 'recv': {
        if (inp.jp || (inp.sp && !(p.lockT > 0))) { p.state = 'run'; applyInput(g, p, Object.assign({}, inp, { rh: 0, rp: 0 }), dt); return; }
        const b = g.ball;
        // 리시브 버튼을 누르고 있으면 우리 코트로 오는 공은 전부 자동으로 따라감(상대 공격·서브·블로킹 공·우리 팀이 만져 튄 공 모두). 우리 서브, 이미 3번 만진 공, 내가 방금 만진 공만 제외
        const pr0 = g.state === 'rally' && !b.held ? predict(b, 0.9) : null;
        const comes = !!pr0 && (b.x * p.side > 0 || b.vx * p.side > 0 || (pr0.t > 0 && pr0.x * p.side > 0));
        const notMine = b.lastSide === p.side && (b.fromServe || g.touches[k] >= 3 || b.lastT === g.players.indexOf(p));
        const incoming = comes && !notMine;
        if (inp.rh && dir === 0 && incoming && g.human[k] === p.role) { // 사람만(CPU는 스스로 움직임 — 둘이 겹치면 제자리에서 떨며 못 움직였음)
          // 누르고 있으면 공 오는 곳으로 자동 이동
          const pr = predict(b, 0.9);
          if (pr.t > 0) steerTo(p, ownClamp(p.side, pr.x - front(p) * 0.42), dt);
        } else accelTo(p, dir * R.speed * 0.6, R.acc, dt);
        if (inp.rh) p.t = Math.max(p.t, 0.15);
        else if (!inp.rp && g.time - p.act > 0.12) p.state = 'run'; // 버튼 떼면 바로 풀림
        break;
      }
      case 'blockCharge':
        if (g.state === 'rally' && ourBall(g, p)) { p.state = inp.rh ? 'recv' : 'run'; p.t = 0.45; p.act = g.time; p.charge = 0; break; } // 차징 중에 우리 팀이 받으면 리시브로
        accelTo(p, 0, 50, dt);
        { const dx = p.side * 0.45 - p.x; p.x += sgn(dx) * Math.min(Math.abs(dx), 2.2 * dt); } // 네트 쪽으로 천천히 붙음
        p.charge = Math.min(0.45, p.charge + dt * (p.R0.T.quickready ? 1.7 : p.R0.T.spload ? 1.5 : 1) * (g.rule && g.rule.blkFast ? 1.7 : 1)); // 재빠른 준비
        if (!inp.rh) { jump(p, (p.R.reach < 1 ? 1 - (0.45 - 0.6 * p.charge) * 1.75 / Math.max(1.75, p.R.jump) /* 박소인: 덜 모았을 때 낮아지는 높이(m)를 보통 선수와 같게 */ : 0.55 + 0.6 * p.charge) * (g.rule && g.rule.blkHigh ? 1.2 : 1)); if (p.R0.T.gust) p.vy = Math.sqrt(p.vy * p.vy + 2 * C.G * 0.4 * Math.min(1, p.charge / 0.45)); /* 서사라: 블로킹 점프만 최대 0.4 m 더 높이 */ if (p.R0.T.spload && !(p.lockT > 0)) { const v0 = p.vy; p.vy = Math.sqrt(v0 * v0 + 2 * C.G * SPB_H * Math.min(1, p.charge / 0.45)); p.jTop += SPB_H * Math.min(1, p.charge / 0.45); } p.blocking = true; p.blkJ = g.time; p.vx = 0; { const bt = g.blkTop && g.blkTop[k], hJ = bt ? bt - p.R.reach : 0; if (hJ > 0 && !(p.lockT > 0)) { p.vy = Math.max(p.vy, Math.sqrt(2 * C.G * (p.gMul || 1) * (p.lowG ? p.R.grav : 1) * hJ)); p.jTop = Math.max(p.jTop, bt); } } if (p.lowG) { p.vy /= Math.sqrt(p.R.grav); p.lowG = false; } // 블로킹은 보통 중력
          if (g.sens && g.sens[k] && g.sens[k][p.role]) { const G1 = C.G * (p.R.hvG || 1); if (apexOf(p.vy, G1) > C.NET_H) { const c = G1 * TICK / 2; p.vy = c + Math.sqrt(c * c + 2 * G1 * C.NET_H); p.jTop = p.R.reach + C.NET_H; } } } // 센시티브 블로킹: 발끝이 네트 위로 올라갈 만큼 뛰면, 발끝이 네트 끝에 딱 맞는 높이까지만
        if (p.state === 'air' && p.blocking && skillOn(g, -p.side, 'heavy')) { const G2 = 2 * C.G * (p.gMul || 1); p.vy = Math.sqrt(Math.max(Math.min(p.vy * p.vy, G2 * 0.15), p.vy * p.vy - G2 * HEAVY_H)); } // 천근추(상대 한철): 블로킹이 낮아짐
        if (p.state === 'air' && p.blocking && p.R0.T.spload && !p.bup) { p.bup = true; p.vy *= Math.sqrt(SPB_G); p.gMul = SPB_G; } // S+ 미들: 같은 높이까지 더 빨리 솟음
        break;
      case 'air':
        // 공중 이동(사람 조작): 방향키로 조금씩 움직임(달리기의 약 35%까지, 천천히 가속)
        if (g.human[k] === p.role && dir && !p.hover && !p.dive && g.state !== 'serve') { const back = p.R0.T.beast && dir !== front(p), vm = R.spd0 * AIR_MOVE * (p.R0.T.soar ? 2 * btx(p.cid, 'air', p.R0.bt, 100) / 100 : 1) * (back ? 0.5 : 1) * (1 - cardHurt(g, p.side, 'sky', 0.5, 0.25)); if (back && p.vx * dir > vm) p.vx = dir * vm; /* 라울: 공중에서 뒤로는 절반 속도 */ if (p.vx * dir < vm) p.vx = dir * Math.min(vm, p.vx * dir + AIR_ACC * (p.R0.T.soar ? 2 : 1) * dt); } // 누를 때만(도움닫기 관성은 유지) · 비상(류현): 2배
        // 헬리오스(루카스, 사람): 스파이크를 누르면 앞으로 몸을 던져 빠르게 내리꽂히며 떨어지는 동안 내내 때릴 수 있음
        if (p.R0.T.helios && (p.lowG || p.frontJ) && (g.human[k] === p.role || inp.hel) && !p.blocking && !p.spiked && p.spikeT <= 0 && !p.dive && inp.jp && g.state === 'rally') {
          if (p.rw && sunHold(g, p, 0.1)) break; // 레이드 루카스: 날아들기 전에 뛴 자리에서 멈춤
          heliosStart(g, p); p.feint = false; break;
        }
        // 청룡(류현, 사람): 공중에서 스파이크를 누르고 있으면 게이지로 기를 모으고, 떼는 순간 스윙
        if (p.R0.T.dragon && g.human[k] === p.role && !p.blocking && !p.spiked && p.spikeT <= 0) {
          if (inp.jp && !p.kiOn) { p.kiOn = true; p.ki = p.kiShot || 0; break; } // 헛스윙했으면 모아 둔 기부터 이어서
          if (p.kiOn) {
            if (inp.jh && p.ki < 1) { p.ki = Math.min(1, p.ki + dt / KI_T * kiMul(g, p)); p.vx = dir * R.spd0 / 4; if (p.ki < 1) break; } // 게이지 중엔 땅에서의 1/4 속도로 움직임 // 게이지가 위에서부터 줄어듦(남은 게 적을수록 셈), 0이 되면 바로 발사
            p.kiOn = false; p.kiShot = p.ki; p.spikeT = 0.2; p.spikeDir = dir; p.act = g.time; p.feint = false; break;
          }
        }
        if (inp.sp && !p.blocking && !p.spiked) { p.spiked = true; p.spikeT = 0; p.bChg = false; break; } // 취소
        if (p.R0.T.beast && !p.blocking && !p.spiked && p.spikeT <= 0) {
          if (g.human[k] === p.role && g.state === 'rally' && ourBall(g, p)) { airCharge(p, dir, dt); if (p.fwd) fcEv(g, p); }
          if (g.human[k] !== p.role) { if (p.bk) { airCharge(p, -front(p), dt); p.preRed = false; } else if (p.pnAir) { if (Math.abs(p.vx) > 0.3) p.bc = Math.min(1, p.bc + dt / C.SPEED / 0.9); p.fwd = p.pnF && p.bc >= 0.9; p.runUp = p.bc >= 0.6; } else p.bc = botCharge(p, dt); zonePreview(g, p, 0); if (p.bk) { p.preRed = false; if (g.zone) g.zone[2] = 0; } } // 자동 조작: 공중에서 자동 충전(천천히)
          else if (g.state === 'rally' && ourBall(g, p)) zonePreview(g, p, dir); // 사람: 게이지는 땅에서 달려야만 참. 버튼을 누르면 바로 스윙
        }
        // 칼바람(사람): 공중에서 스파이크 버튼을 누르고 있으면 잠시 정지(최대 0.9초), 떼는 순간 스윙. 태풍 중엔 목표 지점 표시
        if (p.R0.T.coldwind && g.human[k] === p.role && !p.blocking && !p.spiked && p.spikeT <= 0) {
          if (inp.jp && !p.cwUsed && g.state === 'rally' && !g.freeze) { // 누르고 있는 동안 게임 시간이 멈춤(최대 1.5초, 한 번 뛸 때 한 번)
            p.cwUsed = true; p.cwHold = true; p.hover = true; p.aimOn = p.sk === 'typhoon' && p.skT > 0; p.aimN = p.aimOn ? 1 : 0; p.aimX = -p.side * CW_X(1);
            if (p.aimOn) g.freeze = { pi: g.players.indexOf(p), t: 0, cw: true }; else p.cwT = 0; // 태풍 중: 모든 시간이 1/20 / 평소: 서사라만 1/20
            break;
          }
          if (p.cwHold && !g.freeze) { // 평소 칼바람: 주변 시간은 그대로, 서사라만 1/20 속도로 떨어짐. 떼면(또는 0.8초 뒤) 스윙
            p.cwT = (p.cwT || 0) + dt / C.SPEED;
            if (g.state === 'rally' && inp.jh && p.cwT < CW_T) break;
            p.cwHold = false; p.hover = false; if (g.state === 'rally') { p.spikeT = 0.2; p.spikeDir = dir; p.act = g.time; p.feint = false; } break;
          }
        }
        if ((inp.jp || inp.rp) && !p.blocking && !p.spiked && p.spikeT <= 0) { p.spikeT = 0.2; p.spikeDir = dir; p.act = g.time; p.feint = !inp.jp && !!inp.rp; }
        break;
    }
  }

  // 스파이크 서브: 토스 → 도움닫기 → 점프 → 공중에서 스윙(타이밍 판정)
  // 번개 점프: 사람 조작이면 점프를 누르고 있는 동안 게이지(0~1.2)가 차고, 떼는 순간 점프.
  // 0.68~0.88 구역에서 떼면 번개 점프. CPU는 늘 번개 점프
  // 게이지 0~1(0.7초에 가득). 번개 구역은 폭 0.16, 가운데가 매번 0.4~0.6 사이 무작위.
  // 높이(손끝): 0 → 2.4 m, 구역 시작까지 4.3 m로 올라가고, 구역 안 4.3 m(번개), 구역 끝 → 1에서 2.4 m로 내려감
  const TH_LO = 0.4, TH_HI = 0.6, TH_W = 0.16, TH_TOP = 4.1, TH_BOT = 2.4; // 번개 점프(구간 안) 손끝 4.1 m
  const SHOCK_T = 0.7, CLOUD_W = 1.5, cloudUp = (g, side) => skillOn(g, side, 'raincloud') || !!g.ball.cloud && g.ball.lastSide === side, thW = (g, p) => TH_W * (cloudUp(g, p.side) ? CLOUD_W : 1); // 뇌운(정소희): 번개 구간 1.5배
  function thunderTop(jc, z, w) {
    const a = z - w / 2, b2 = z + w / 2;
    if (jc < a) return TH_BOT + (TH_TOP - TH_BOT) * (jc / a);
    if (jc <= b2) return TH_TOP;
    return TH_TOP - (TH_TOP - TH_BOT) * Math.min(1, (jc - b2) / (1 - b2));
  }
  function thunderCharge(g, p, inp, dt) {
    if (!p.R0.T.thunder || p.state !== 'run') { p.jChg = false; return inp; }
    if (g.human[ti(p.side)] !== p.role) { if (inp.jp) p.thunderNext = rand() < (p.bs && p.bs.th >= 0 ? p.bs.th : BOT_TH * (cloudUp(g, p.side) ? CLOUD_W : 1)) ? true : { full: false, close: p.bs && p.bs.top ? 1 : rnd(0.3, 1) }; return inp; }
    if (inp.jp && !p.jChg) { p.jChg = true; p.jc = 0; p.jz = rnd(TH_LO, TH_HI); }
    if (!p.jChg) return inp;
    if (inp.jh) { p.jc = Math.min(1, p.jc + dt / 0.7); return Object.assign({}, inp, { jp: 0 }); }
    p.jChg = false;
    const full = Math.abs(p.jc - p.jz) <= thW(g, p) / 2;
    const edge = Math.max(0, Math.abs(p.jc - p.jz) - thW(g, p) / 2); // 번개 구간 가장자리까지 거리(게이지 0~1)
    p.thunderNext = { top: Math.min(thunderTop(p.jc, p.jz, thW(g, p)), p.topCap || 9), full, close: (() => { const e = clamp(1 - edge / 0.25, 0, 1); return e * e; })() };
    return Object.assign({}, inp, { jp: 1 });
  }
  // 서브 종류: 사람이 조작하면 서브 직전에 버튼으로 고름(g.svNow), 아니면 경기 전 설정
  const svtOf = (g, p) => (g.svNow >= 0 ? g.svNow : g.svt ? g.svt[ti(p.side)][p.role] : 2);
  function serveInput(g, p, inp, dt, dir) {
    const isH = g.human[ti(p.side)] === p.role;
    if (isH && g.solo && g.serveStage === 0) g.stateT = Math.min(g.stateT, 8); // 혼자 하는 경기: 아무리 오래 기다려도 서브가 저절로 나가지 않음(온라인은 8초 뒤 자동)
    if (!isH && !(g.svNow >= 0)) { // CPU: 서브 종류는 알아서(서브 특성 있으면 스파이크, 아니면 포지션별 확률)
      const T = p.R0.T, r = rand();
      g.svNow = T.thunder || T.beast || T.longtoss || T.hybrid ? 2 : p.role === 0 ? (r < 0.7 ? 2 : 1) : p.role === 1 ? (r < 0.4 ? 2 : r < 0.9 ? 1 : 0) : (r < 0.2 ? 2 : r < 0.8 ? 1 : 0);
    }
    // 사람: 원작처럼 서브 버튼 3개 — 슬라이드 자리 = 기본 서브, 리시브 자리 = 스파이크 서브(누르고 있으면 토스가 높아짐), 점프 자리 = 플로터 서브
    if (isH && g.serveStage === 0 && !(g.svNow >= 0)) {
      if (inp.sp) g.svNow = 0; else if (inp.rp) { g.svNow = 2; p.tossChg = true; p.tc = 0; } else if (inp.jp) g.svNow = 1;
      else if (g.stateT > 8) g.svNow = svtOf(g, p);
      else { accelTo(p, dir * 2.0, 20, dt); return; }
      if (g.svNow !== 2) inp = Object.assign({}, inp, { jp: 1 }); // 기본·플로터는 바로 토스
    }
    const R = p.R, sv = svtOf(g, p);
    if (sv !== 2) { // 기본·플로터: 토스 높이는 자동(누르면 바로 토스)
      if (g.serveStage === 0) {
        accelTo(p, dir * 2.0, 20, dt);
        if (inp.jp || inp.rp || inp.sp || g.stateT > 8) {
          const apex = sv === 0 ? R.reach + 0.9 : R.reach + R.jump * 0.5 + 0.8; // 정점 높이(m)
          const vy = Math.sqrt(2 * C.G * Math.max(0.5, apex - 1.9));
          toss(g, p, clamp((vy - TOSS_MIN) / (TOSS_MAX - TOSS_MIN), 0, 1), vy);
          p.svWait = true; // 토스 버튼을 뗄 때까지 다음 입력 무시
        }
        return;
      }
      if (p.svWait) { if (!inp.jh && !inp.sh && !inp.rh) p.svWait = false; inp = Object.assign({}, inp, { jp: 0, sp: 0 }); }
      if (p.state === 'run') {
        if (sv === 0) { // 기본: 제자리에서 스윙
          accelTo(p, dir * 1.2, 12, dt);
          if ((inp.jp || inp.sp) && !p.spiked && p.spikeT <= 0) { p.spikeT = 0.2; p.spikeDir = dir; p.act = g.time; g.serveStage = 2; }
        } else { // 플로터: 짧게 한두 걸음 → 작은 점프
          accelTo(p, dir * R.spd0 * 0.4, R.acc, dt);
          if (inp.jp) {
            p.thunderNext = null; jump(p, 0.5, 0.2);
            if (!isH) { const pr = predict(g.ball, R.reach + R.jump * 0.5 - 0.05), tUp = upT(p, R.jump * 0.5); if (pr.t > 0) p.vx = clamp((pr.x - front(p) * 0.22 - p.x) / Math.max(0.25, Math.min(pr.t, tUp)), -3, 3); }
            g.serveStage = 2;
          }
        }
      } else if (p.state === 'air') {
        if (isH) p.vx = dir * 1.2;
        if (inp.jp && !p.spiked && p.spikeT <= 0) { p.spikeT = 0.2; p.spikeDir = dir; p.act = g.time; }
      }
      return;
    }
    if (g.serveStage !== 0) inp = thunderCharge(g, p, inp, dt);
    if (g.serveStage === 0) {
      accelTo(p, dir * 2.0, 20, dt);
      // 사람: 점프 버튼을 누르고 있으면 토스가 점점 높아짐(최대 1초 충전), 떼면 토스
      const isHuman = g.human[ti(p.side)] === p.role;
      if (p.tossChg) {
        if (dir && g.stateT <= 8) { p.tc = 0; if (!(inp.rh || inp.jh)) { p.tossChg = false; g.svNow = -1; } return; } // 움직이면 0부터 — 버튼을 계속 누르고 있으면 멈추는 순간 다시 차징
        if ((inp.rh || inp.jh) && g.stateT <= 8) { p.tc = Math.min(1, p.tc + dt / 1.8); return; } // 1.8초에 걸쳐 천천히 높아짐
        p.tossChg = false; toss(g, p, p.tc); return;
      }
      if (inp.rp || inp.sp || g.stateT > 8 || (!isHuman && inp.jp)) {
        // CPU(또는 바로 토스): 자기 최고 타점보다 0.7 m 높이 올라가게
        const need = Math.sqrt(2 * C.G * Math.max(0.5, p.R.reach + p.R.jump + (p.R0.T.helios ? 2.2 : 0.7) - 1.9)), mx = p.R0.T.longtoss ? TOSS_LONG : TOSS_MAX;
        toss(g, p, isHuman && !inp.jp ? 0 : clamp((need - TOSS_MIN) / (mx - TOSS_MIN), 0, 1));
      }
      return;
    }
    if (p.state === 'run') {
      const pf = p.R0.T.pounce && g.human[ti(p.side)] === p.role;
      if (pf && dir !== 0 && dir === front(p)) { const mv = fcMove(p, dt); if (mv === 'cut') p.fcg = 0; else if (mv === 'ok') p.fcg = Math.min(1, (p.fcg || 0) + dt / C.SPEED / 0.9); accelTo(p, dir * R.spd0 * SV_PNC * pounceMul(p.fcg), R.acc, dt); } // 와일드 파운스(라울): 서브 도움닫기에서도 앞으로 달리면 게이지가 참
      else { fcReset(p); accelTo(p, dir * R.spd0 * 0.85, R.acc, dt); }
      if (inp.jp && p.R0.T.gust && g.human[ti(p.side)] === p.role && !g.freeze) { gustStart(g, p); return; } // 돌풍 서브
      if (p.R0.T.charge && g.human[ti(p.side)] === p.role) { // 충전(제니): 서브도 누르고 있다 떼면 게이지만큼 뜀
        if (inp.jp && !p.cgOn) cgStart(p);
        if (p.cgOn) {
          if (inp.jh) { p.cg = Math.min(1, p.cg + dt / 0.7); return; }
          p.cgOn = false; jump(p, cgScaleOf(p), 0); g.serveStage = 2; return;
        }
      }
      if (inp.jp) {
        const isHuman = g.human[ti(p.side)] === p.role, fc = pf ? p.fcg || 0 : 0;
        jump(p, 1, 0); if (p.R0.T.beast && g.human[ti(p.side)] !== p.role) botPlan(g, p); if (pf) { p.fwd = fc >= 0.9; p.runUp = fc >= 0.6; p.bc = fc; p.fcg = 0; p.airD = fc > 0 ? dir : 0; p.fcx = null; p.fcs = 0; p.fcS = 0; if (dir === front(p) && fc >= FC_SND) fcEv(g, p); p.svAir = Math.max(2.95, dir === front(p) ? R.spd0 * SV_PNC * pounceMul(fc) * 0.75 : 0); } // 달리며 모은 게이지는 공중으로 이어짐 // 90% 이상 채우고 뛰면 서브 프론트 차징 // 사람은 공중에서 조이스틱으로 이동
        if (!isHuman) {
          // CPU만: 정점에서 타점에 닿도록 보정
          const pr = predict(g.ball, R.reach + R.jump - 0.05), tUp = upT(p, R.jump);
          if (pr.t > 0) p.vx = clamp((pr.x - front(p) * 0.22 - p.x) / Math.max(0.25, Math.min(pr.t, tUp)), -5, 5);
        }
        g.serveStage = 2;
      }
    } else if (p.state === 'air') {
      if (p.R0.T.coldwind && typhOn(p) && g.human[ti(p.side)] === p.role && !p.spiked && p.spikeT <= 0 && !p.cwUsed && !g.freeze && inp.jp) { // 태풍 중 칼바람 서브: 누르고 있는 동안 목표 점이 멀어지고, 떼면 그 점으로
        p.cwUsed = p.cwHold = p.hover = p.aimOn = true; p.aimN = 1; p.aimX = -p.side * CW_X(1); g.freeze = { pi: g.players.indexOf(p), t: 0, cw: true }; return;
      }
      // 공중 이동: 제때 제자리 점프 후 끝까지 밀면 갈 수 있는 거리의 0.7 지점에 공이 오도록(약 2.95 m/s)
      if (g.human[ti(p.side)] === p.role && !p.dive && !p.kiOn) p.vx = dir * (p.R0.T.pounce && dir === front(p) ? p.svAir || 2.95 : 2.95); // 라울: 달리며 붙은 속도로 앞으로 날아듦
      if (p.R0.T.pounce && g.human[ti(p.side)] === p.role && !p.spiked && p.spikeT <= 0) { airCharge(p, dir, dt); if (p.fwd) fcEv(g, p); }
      if (p.R0.T.dragon && g.human[ti(p.side)] === p.role && !p.spiked && p.spikeT <= 0) { // 청룡(류현): 서브도 누르고 있으면 기를 모으고 떼면 스윙
        if (inp.jp && !p.kiOn) { p.kiOn = true; p.ki = p.kiShot || 0; return; }
        if (p.kiOn) { if (inp.jh && p.ki < 1) { p.ki = Math.min(1, p.ki + dt / KI_T * kiMul(g, p)); p.vx = dir * p.R.spd0 / 4; if (p.ki < 1) return; } p.kiOn = false; p.kiShot = p.ki; p.spikeT = 0.2; p.spikeDir = dir; p.act = g.time; return; }
      }
      if (p.R0.T.helios && g.human[ti(p.side)] === p.role && !p.spiked && p.spikeT <= 0 && !p.dive && inp.jp) { heliosStart(g, p); return; } // 헬리오스(루카스): 서브도 가이드선을 따라 날아듦
      if (p.R0.T.beast && !p.spiked && p.spikeT <= 0) { // 비스트: 서브도 게이지
        if (g.human[ti(p.side)] !== p.role) { p.bc = botCharge(p, dt); zonePreview(g, p, 0, true); }
        else zonePreview(g, p, dir, true);
      }
      if (inp.jp && !p.spiked && p.spikeT <= 0) { p.spikeT = 0.2; p.spikeDir = dir; p.act = g.time; }
    }
  }
  const SV_PNC = 0.85; // 서브 도움닫기 속도 비율(보통 선수와 같음). 와일드 파운스는 여기에 가속 배율(0.4 → 1.3)이 곱해짐
  const setY = (p) => (CHARS[p.cid].foot ? 0.62 : p.R.reach + SET_UP); // 축구부는 낮게 떨어진 공을 발등으로 올림(오버헤드킥은 스파이크만)
  const SET_UP = 0.7; // 세터가 공을 만나는 높이: 서 있는 손끝 + 0.7 m(점프 토스)
  const TOSS_MIN = 5.4, TOSS_MAX = 11.2, TOSS_LONG = 13.6; // 토스 초속: 가장 낮게 정점 약 3.4 m, 가장 높게 약 8.3 m, 긴 서브 토스 약 11 m
  const TOSS_FAR = 1.9, farToss = (cid, c) => (cid === 45 ? 2.85 : cid === 25 ? 1.9 + 2 * (c || 0) : 0); // 서브 토스를 앞으로 보내는 배율: 루카스 2.85, 라울 1.9(높이 올릴수록 3.9까지 — 가속하며 달려갈 거리)
  function toss(g, p, c, vy0) {
    const b = g.ball, f = front(p), vy = vy0 || TOSS_MIN + ((p.R0.T.longtoss ? TOSS_LONG : TOSS_MAX) - TOSS_MIN) * (c || 0);
    g.serveStage = 1; g.stateT = 0; b.held = false; b.ovr = null; b.keep = null; b.ts = 0; b.fromBlock = false; b.feint = false; b.quickAtk = false; b.noSlide = false;
    const sv0 = svtOf(g, p); b.float = false;
    const vyH = Math.sqrt(vy * vy + 2 * C.G * (1.9 - holdY(p))); // 손 높이에서 던져도 정점은 그대로
    b.x = p.x + f * HOLD_X; b.y = holdY(p); b.vx = sv0 === 0 ? -f * 0.06 * C.G / vyH : f * (sv0 === 1 ? 0.45 : 0.9 * (sv0 === 2 && farToss(p.cid, g.human[ti(p.side)] === p.role ? c || 0 : 0) || 1)) * 8.6 / vy; b.vy = vyH; p.tc = 0; p.tossChg = false; // 기본 서브는 거의 제자리 위로 // 루카스·라울: 스파이크 서브 토스를 훨씬 앞으로
    { const q = cardHurt(g, p.side, 'servex', 7, 3.5); if (q && sv0 !== 0) { const m = Math.sqrt((C.G + q) / C.G); b.ts = q; b.vy *= m; b.vx *= m; } } // 성급한 서브: 높이와 떨어질 곳은 같고 더 빨리 떨어짐
    ev(g, 'toss', b.x, b.y);
    { const sp0 = server(g); if (sp0.R0.T.skyserve) { sp0.skyNext = rand() < Math.max(0.1, 0.4 - 0.1 * (sp0.skyRun || 0)); if (sp0.skyNext) ev(g, 'skyReady', sp0.x, sp0.y); } } // 하늘 서브(리시아): 토스할 때 정해서 카메라가 먼저 다가감
  }
  // 공중 스윙이 공에 맞았는지(서브)
  function serveContact(g) {
    const p = server(g), b = g.ball, R = p.R;
    if (p.spikeT <= 0 || p.spiked || (p.state !== 'air' && !(svtOf(g, p) === 0 && p.state === 'run'))) return;
    if (p.dive) { if (heliosNear(p, b) < 0.75) { p.best = 0.1; serveHit(g, p, 0.1); } return; } // 헬리오스: 가이드선 위의 공은 무조건
    const bs = ballSeen(g, p), d = hyp(bs.x - (p.x + front(p) * 0.22), bs.y - (p.y + R.reach + 0.05));
    if (swingHit(p, d)) serveHit(g, p, p.best);
  }
  function serveHit(g, p, d) {
    const b = g.ball, s = p.side;
    if (p.R0.T.roar && !p.roared) { p.roared = true; ev(g, 'roar', p.x, p.y); for (const q of g.players) if (q.side === -s) dispirit(g, q, 0.8); } // 어흥(홍시): 첫 서브
    const sv = svtOf(g, p);
    if (p.kiA && sv === 2) p.kiShot = p.ki || 0;
    let gq = hitGrade(p);
    if (gq === 'BAD' && (sv === 0 || g.human[ti(s)] !== p.role)) gq = 'GOOD'; // 기본 서브: 약하지만 거의 실수가 없음 · 봇은 서브 범실이 없음
    p.spiked = true; p.spikeT = 0;
    const sbc = p.R0.T.beast && sv === 2 ? p.bc || 0 : 0; p.bc = 0;
    // 헬리오스(루카스) 서브: 날아든 거리(레벨)만큼 빠르게, 레벨 6 이상 관통 / 청룡(류현) 서브: 모은 기만큼(1.0 이상 관통, 1.12 넘으면 멀리 날아감)
    let kiMul = 1, hLv = -1, hBr = false, kiK = -1, kiOver = false;
    let hVt = 0; // 헬리오스·청룡 서브: 정해진 공 속도(m/s)
    if (p.R0.T.dragon && sv === 2) {
      if (p.kiShot != null) { kiK = kiF(p.cid, p.R0.bt, p.kiShot); p.kiShot = null; if (gq !== 'BAD') hVt = dragonV(p, Math.min(1, kiK)); }
    }
    if (p.R0.T.beast && sv === 2) hVt = (beastKmh(p.R, sbc) + (p.fwd ? 15 : 0)) / 3.6 / C.SPEED; // 비스트(라울): 서브도 게이지로 정해진 속도
    if (p.R0.T.helios && sv === 2 && gq !== 'BAD') {
      const w = p.dive ? heliosW(heliosU(p, b)) : g.human[ti(s)] !== p.role && rand() < 0.7 ? Math.sqrt(rand()) : -1;
      if (w >= 0) { hVt = heliosV(p, w); hBr = w >= 0.9; hLv = Math.round(heliosKmh(w)); }
    }
    if (p.dive) { p.dive = false; p.gMul = 1; p.vx = front(p) * 2.5; p.vy = Math.min(p.vy, 0); }
    const cS = g.cards ? 1 + (cardV(g, s, 'ace') * g.cs[ti(s)].ace + cardV(g, s, 'servex')) / 100 : 1; // 카드
    const svMul = (sv === 0 ? 0.6 : sv === 1 ? 0.72 : 1) * cS; // 서브 종류별 세기
    const speed = (gq === 'PERFECT' ? 27 : gq === 'GREAT' ? 25 : gq === 'GOOD' ? 22 : 15) * (0.85 + 0.15 * p.R.power) * p.R.serveMul * (1 + 0.25 * sbc) * svMul; // 특성: 강서브·비스트
    const cpu = g.human[ti(s)] !== p.role;
    // CPU 서브는 어택 라인(3 m)부터 엔드라인까지 고르게
    const smart = cpu && rand() < clamp((aiLv(g, p) - 0.6) * 1.5, 0, 0.8); // 실력 높은 CPU는 리시브하는 선수 사이 빈 곳으로
    let tx = -s * (gq === 'BAD' ? rnd(1.5, 10.5) : smart ? clamp(gapDepth(g, -s, 3.2, 8.6) + rnd(-0.4, 0.4), 3.2, 8.6) : cpu ? rnd(3.2, 8.6) : gq === 'GOOD' ? rnd(3.5, 8.6) : rnd(5, 8.6));
    if (kiOver && gq !== 'BAD') tx = -s * rnd(10.2, 12);
    if (p.R0.T.zone && sv === 2 && g.human[ti(s)] === p.role) p.zIdx = relZone(g, p, true);
    if (p.R0.T.zone && p.zIdx != null && gq !== 'BAD') { tx = -s * clamp(p.zIdx * 3 + rnd(0.6, 2.4), 1.6, 8.6); g.zone = [-s, p.zIdx, (g.human[ti(s)] === p.role ? p.runUp : p.preRed) ? 1 : 0]; p.zIdx = null; p.preZ = null; p.preRed = null; } // 사냥 구역 서브
    const cwA = sv === 2 && p.aimD != null && gq !== 'BAD' ? p.aimD : null, cwN = cwA == null ? 0 : p.aimN || 0, cwW = noWind(g, p) ? 0.5 : 1; p.aimD = null; p.aimN = 0; if (cwA != null) tx = -s * cwA; // 태풍 중 칼바람 서브
    const dist = hyp(tx - b.x, b.y);
    b.ts = sv !== 2 ? 0 : gq === 'PERFECT' ? 9 : gq === 'GREAT' ? 8 : gq === 'GOOD' ? 6 : 0; // 점프 서브만 탑스핀
    const hiMul = p.y + p.R.reach > 4.01 && gq !== 'BAD' && !p.R.typh ? 1.1 : 1; // 손끝 4 m 넘는 곳에서 때린 서브: 공 속도 +10%
    const thTab = { PERFECT: 1, GREAT: 0.926, GOOD: 0.816, BAD: 0.53 }; // 니시카와 서브: 퍼펙트 = 공격 최고 속도(번개면 +20), 등급별 비율
    const thBase = p.R.maxKmh + (p.thunderFull ? TH_PLUS * (p.thK || 1) : 0);
    hVt *= cS; if (hVt && raidOf(g, s)) hVt = Math.min(hVt, raidOf(g, s).kmh / 3.6 / C.SPEED);
    const svK = p.R0.T.beast ? beastKmh(p.R, sbc) : thBase; // 스파이크 서브는 누구나 자기 스파이크와 같은 속도(등급별 비율)
    const thS0 = sv === 2 ? bossV(p, gq) || hVt || Math.min(p.R0.T.thunder ? TH_CAP : Infinity, svK * p.R.serveMul * (p.R0.T.thunder ? 1 : hiMul)) * thTab[gq] / 3.6 / C.SPEED : 0, thS = sv === 2 && !hVt ? thS0 * cS : thS0;
    let Ts = (dist / (thS || hVt || speed * hiMul * kiMul)) * 1.05;
    const bx0 = b.x, by0 = b.y;
    let thDone = false;
    if (thS && !(gq === 'BAD' && rand() < 0.4)) { b.x = bx0; b.y = by0; thDone = fixedShot(b, s, thS, Math.abs(tx), p.R0.T.helios ? 40 : 160); } // 속도는 그대로, 각도(모자라면 회전)를 찾아 코트 안으로. BAD도 넘어는 감
    if (cwA != null) { b.x = bx0; b.y = by0; thDone = pointShot(b, s, thS * KMH_OF(p.R.sv[0] + CW_ATK * cwW * cwN) / KMH_OF(p.R.sv[0]), cwA) || thDone; } // 목표 점으로. 가까운 점은 네트를 넘겨 떨어뜨려야 해서 느려짐
    for (let i = 0; i < 12 && !thDone; i++) { // 등급 최대 속도를 넘지 않게
      b.x = bx0; b.y = by0;
      aimOver(b, tx, 0, Ts, sv === 0 ? 0.6 : sv === 1 ? 0.2 : gq === 'PERFECT' ? 0.12 : gq === 'BAD' ? 0.02 : 0.25);
      const vmax = hVt ? hVt : (sv !== 2 ? p.R.maxKmh * svMul : (p.R0.T.beast ? beastKmh(p.R, sbc) : p.R.maxKmh) * cS) * hiMul * kiMul / 3.6 / C.SPEED, vnow = hyp(b.vx, b.vy);
      if (vnow <= vmax || Ts > 1.9) break; // 너무 느리게 넣으려다 계산이 터지지 않게
      Ts *= vnow / vmax * 1.01;
    }
    if (sv === 1) { b.x = bx0; b.y = by0; floatServe(b, s, Math.min(speed, p.R.maxKmh * svMul / 3.6 / C.SPEED) * hiMul * 1.1, gq === 'BAD' ? Math.abs(tx) : Math.min(cpu ? 6.6 : 8, Math.abs(tx)), gq === 'BAD' ? 0.03 : 0.16); }
    if (g.zone && p.R0.T.zone && sv === 2 && gq !== 'BAD') { const ld = predict(b, C.BR); if (ld.t > 0 && ld.x * s < 0) g.zone[1] = clamp(Math.floor(Math.abs(ld.x) / 3), 0, 2); } // 표시는 늘 실제로 떨어질 자리로
    b.float = sv === 1; b.fT = 0; // 플로터: 네트를 넘은 뒤 흔들리며 떨어짐
    b.lastSide = s; b.lastRole = p.role; b.spiked = gq !== 'BAD' && sv === 2; b.fromServe = true; b.seq = (b.seq || 0) + 1;
    b.sky = false; b.pierce = !!(p.R0.T.frontcharge && p.fwd && sv === 2 && gq !== 'BAD'); p.fwd = false; // 서브 프론트 차징
    if (p.R0.T.skyserve && gq !== 'BAD' && p.skyNext) { // 하늘 서브: 하늘 높이 솟구쳤다 떨어짐
      b.x = bx0; b.y = by0; b.ts = 35; b.float = false; b.ts = 27; aim(b, -s * rnd(2.7, 4.5), 0, 2.1); b.sky = true; /* 떨어지는 빠르기는 그대로, 하늘에 0.35초 더 떠 있음(연출) */ p.skyRun = (p.skyRun || 0) + 1; ev(g, 'sky', b.x, b.y);
    } else if (p.R0.T.skyserve) p.skyRun = 0;
    if (p.R0.T.hybrid && sv === 2 && gq !== 'BAD' && !b.sky && rand() < 0.35) { // 하이브리드 플로터 서브(엘리오): 스파이크 서브 자세에서 기습 플로터
      b.x = bx0; b.y = by0; b.ts = 0; floatServe(b, s, Math.min(speed, p.R.maxKmh / 3.6 / C.SPEED) * 0.8, Math.min(8, Math.abs(tx)), 0.16); b.float = true; b.fT = 0; b.spiked = false; b.hybrid = true; ev(g, 'hybrid', b.x, b.y);
    }
    const icH = p.R0.T.icarus ? Math.min(by0, icTop(p)) : by0; // 제니: 타점은 지금 뛸 수 있는 최고 높이까지만
    if (p.R0.T.icarus && gq !== 'BAD' && icH > (p.icMax || 3.0) + 0.03) { // 이카로스의 날개: 서브로도 최고 타점 갱신 → 공 속도 25%↑(떨어질 곳은 그대로)
      p.icMax = icH; ev(g, 'icarus', bx0, icH, '', Math.round(icH * 100) / 100);
      if (!b.float && !b.sky) {
        const ovx = b.vx, ovy = b.vy, lx = landX(bx0, by0, b.vx, b.vy, b.ts);
        if (lx != null && Math.abs(b.vx) > 0.5) {
          const k2 = 1.25;
          aim(b, lx, 0, Math.abs(lx - bx0) / Math.abs(b.vx) / k2);
          if (crossY(bx0, by0, b.vx, b.vy, b.ts) < C.NET_H + C.BR + 0.05) { b.vx = ovx; b.vy = ovy; } // 네트에 걸리면 원래대로
        }
      }
    }
    if (p.R0.T.parry && gq !== 'BAD') p.parry = 0; // 패링 스택은 공격(서브 포함)에 씀
    b.noSlide = !!p.thunderFull && gq !== 'BAD'; // 번개 점프(구역 안)로 뜬 서브만 // 4 m 넘는 곳에서 때린 서브: 슬라이딩으로는 못 받음
    g.touches = [0, 0]; g.tmask = [0, 0];
    g.state = 'rally'; g.stateT = 0; g.serveStage = 3;
    setPower(b, hyp(b.vx, b.vy) * 3.6 * C.SPEED, b.float ? 0 : b.ts || 0);
    if (sv === 2 && gq !== 'BAD' && BTX[p.cid]) { const lv = p.R0.bt; b.pow *= p.R0.T.thunder ? (p.thunderFull ? pctUp(p.cid, 'th', lv) : 1) : p.R0.T.beast ? 1 + (flatUp(p.cid, 'bf', lv, p.R.sv[0]) - 1) * sbc : 1; } // 돌파: 서브 위력
    if (cwA != null) b.pow *= 1 + CW_SPOW * cwW * clamp(cwN - 1, 0, 3);
    ev(g, 'pow', b.rpm, Math.round(b.pow * 100) / 100);
    dscMark(g, p, false); huntTouch(g, p); ev(g, 'serve', b.x, p.R0.T.icarus ? icH : b.y, gq, Math.round(hyp(b.vx, b.vy) * 3.6 * C.SPEED));
    if (p.R0.T.gust && sv === 2) ev(g, 'saraHit', b.x, b.y, gq);
    if (hVt && p.R0.T.helios) { ev(g, 'helios', bx0, by0, hBr ? 1 : 0, hLv); } // 헬리오스 연출은 루카스만
    if (kiK >= 0 && gq !== 'BAD') { if (kiOver) ev(g, 'dragonOver', bx0, by0); else { if (kiK >= 0.95) b.hp = 1; ev(g, 'dragon', bx0, by0, kiK >= 0.95 ? 1 : 0, Math.round(kiK * 100)); } }
    if (sv !== 2) g.lastSv = SV_NAMES[sv];
  }

  function autoMove(g, p, dt) {
    const R = p.R, k = ti(p.side), b = g.ball;
    if (p.state === 'recv' && p.bump) { if (p.t > 0) return; p.bump = false; } // 언더 토스 자세 유지
    if (p.state === 'blockCharge' || p.state === 'recv') p.state = 'run'; // AI 조작에서 넘어올 때 남은 자세 정리
    if (p.state !== 'run') return;
    let tx;
    if (g.state === 'serve') tx = (p.side !== g.serveSide && g.serveStage >= 1) ? p.side * recvX(g, p) : p.x;
    else if (g.state === 'point' || g.state === 'over') tx = p.x;
    else if (p.role === 2) {
      if (b.lastSide === p.side && g.touches[k] === 1 && !b.held && g.subSetter[k] < 0) {
        let pr = predict(b, setY(p)), low = !!CHARS[p.cid].foot;
        // 손 높이에서 못 받을 것 같으면 낮은 곳(언더)으로 받으러 감
        if (!(pr.t > 0) || Math.abs(pr.x - p.x) > R.speed * pr.t + 0.15) { const pl = predict(b, 0.55); if (pl.t > 0) { pr = pl; low = true; } }
        tx = pr.t > 0 ? pr.x - (low ? front(p) * 0.3 : 0) : b.x;
      } else if (g.state === 'rally' && b.lastSide === -p.side && g.setFor[ti(-p.side)] >= 0) tx = p.side * defX(g, p); // 상대 공격 대비
      else tx = p.side * homeX(g, p);
    } else {
      // 공격 안 하는 공격수: 기본 위치(로테이션 자리)
      tx = p.side * homeX(g, p);
    }
    tx = ownClamp(p.side, tx);
    if (Math.abs(tx - p.x) < 0.06 || turnOK(g, p, sgn(tx - p.x))) steerTo(p, tx, dt); else accelTo(p, 0, R.acc, dt);
    // (점프 토스는 하지 않음: 공중에서 공이 옆으로 흐르면 놓쳤음)
  }

  const SLIDE_LATE = 0.006; // 봇: 빠른 공 슬라이딩 반응이 늦어지는 정도
  const BOT_AIM = 0.7, BOT_HEL = 0.9, BOT_OUT = 0.6, BOT_GUST_USE = 0.72, BOT_KI = 0.58, BOT_TH = 1, BOT_GUST = 0.45, BOT_FRONT = 0.85, BOT_RED = 0.85; // 봇: 서사라 돌풍 성공률 기준, 라울 프론트 차징·빨간 구역 확률
  const KI_T = 0.9; // 청룡 게이지가 다 줄어드는 시간(초)
  const HELIOS_ANG = 16 * Math.PI / 180, HELIOS_V = 60, HELIOS_C = Math.cos(HELIOS_ANG), HELIOS_S = Math.sin(HELIOS_ANG); // 헬리오스: 날아드는 각도·속도
  // 노란 가이드선(앞으로 16° 아래) 방향으로 곧게 빠르게 날아듦(중력 없이 직선). 날아드는 동안 가이드선 위의 공은 무조건 맞힘
  function heliosStart(g, p) { const gd = heliosGuide(p.cid, p.x, p.y, p.side); p.diveL = gd.L; p.diveHX = gd.hx; p.diveHY = gd.hy; p.dive = true; p.diveX0 = p.x; p.diveY0 = p.y; p.gMul = 0; p.vx = front(p) * HELIOS_V * HELIOS_C; p.vy = -HELIOS_V * HELIOS_S; p.spikeT = 0.2; p.spikeDir = 0; p.act = g.time; }
  // 헬리오스 판정: 손이 지나온 길(조금 앞까지 포함)과 공 사이 거리
  // 아주 빠르게(한 프레임에 1 m 넘게) 지나가므로 지난 프레임 손 위치 → 지금 손 위치 사이 전체를 검사
  const heliosNear = (p, b) => { const R = p.R, f = front(p), hx = p.x + f * 0.22, hy = p.y + R.reach + 0.05, ax = p.dhx != null ? p.dhx : hx, ay = p.dhy != null ? p.dhy : hy, bx2 = hx, by2 = hy, vx = bx2 - ax, vy = by2 - ay, L = vx * vx + vy * vy || 1, t = clamp(((b.x - ax) * vx + (b.y - ay) * vy) / L, 0, 1); return hyp(b.x - (ax + vx * t), b.y - (ay + vy * t)); };
  const heliosDist = (p) => hyp(p.x - (p.diveX0 != null ? p.diveX0 : p.x), p.y - (p.diveY0 != null ? p.diveY0 : p.y));
  // 노란 가이드선: 손이 지나갈 길(시작 손 위치 → 네트 앞 또는 착지까지). 선 위 위치 u(0~1)로 세기가 정해짐(가운데가 가장 진함)
  function heliosGuide(cid, x, y, side) {
    const ch = CHARS[cid], reach = (ch ? ch.cm : 185) / 100 * 0.95, f = -side, hx = x + f * 0.22, hy = y + reach + 0.05;
    const Ln = (Math.abs(hx) - 0.33) / HELIOS_C, Lf = y / HELIOS_S;
    return { hx, hy, f, cs: HELIOS_C, sn: HELIOS_S, L: Math.max(0.6, Math.min(Ln, Lf)) };
  }
  const heliosW = (u) => clamp(1 - Math.abs(u - 0.5) * 2, 0, 1); // 진한 정도: 가운데 1, 양 끝 0
  const heliosKmh = (w) => 120 + 100 * w * w; // 가장 약한 곳 120, 가장 센 곳 220 km/h(돌파 없는 공격력 최대 기준) — 180 이상은 선의 약 22%
  // 맞힌 곳 = 공이 노란 선 위 어디에 있었나(공 위치를 선에 내린 곳)
  const heliosU = (p, b) => (b && p.diveHX != null ? clamp(((b.x - p.diveHX) * front(p) * HELIOS_C + (p.diveHY - b.y) * HELIOS_S) / (p.diveL || 1), 0, 1) : clamp(heliosDist(p) / (p.diveL || 1), 0, 1));
  // 이 선수의 헬리오스 공 속도(m/s, 게임 단위): 공격력이 낮으면 비율대로
  // 청룡(류현): 게이지를 쓴 만큼 170~240 km/h(돌파 없는 공격력 최대 기준, 공격력이 낮으면 비율대로)
  const dragonV = (p, kk) => (170 + RYU_ADD * clamp(kk, 0, 1)) * (p.R.maxKmh / KMH_OF(capsOf(p.cid)[0] + 20)) / 3.6 / C.SPEED;
  const heliosV = (p, w) => heliosKmh(w) * (p.R.maxKmh / KMH_OF(capsOf(p.cid)[0])) / 3.6 / C.SPEED;
  function integratePlayer(g, p, dt) {
    if (p.cwHold && !cwLive(g, p)) p.cwHold = p.hover = false; // 칼바람 중에 점수가 나면 바로 풀림
    if (p.cwHold && !g.freeze) dt /= CW_SLOW; // 평소 칼바람: 서사라만 1/20 속도
    if (p.state === 'air') {
      if (p.dive) { p.dhx = p.x + front(p) * 0.22; p.dhy = p.y + p.R.reach + 0.05; } else p.dhx = p.dhy = null; // 헬리오스: 지난 프레임 손 위치
      if (p.kiA && !p.blocking && !p.spiked) p.ki = Math.min(p.kiC || 1, (p.ki || 0) + dt * p.kiR * kiMul(g, p));
      if (p.kiOn) { p.vy = Math.min(p.vy, 0) - C.G * 0.1 * dt; p.y += p.vy * dt; } // 청룡(류현): 게이지를 쓰는 동안 중력 1/10로 천천히 떨어짐(좌우는 땅의 1/4 속도)
      else if (p.hover && !p.cwHold) { p.vy = 0; p.vx *= 0.9; p.hoverT = (p.hoverT || 0) + dt; } // 칼바람: 공중 정지
      else if (p.blocking && p.R0.T.seize && p.vy <= 0 && g.players.some((q) => q.side !== p.side && q.state === 'air' && !q.blocking && !q.spiked && (q.kiOn || q.cwHold))) { p.vy = 0; if (p.blkJ != null) p.blkJ += dt; } // 금나수(한철): 상대가 공중에 멈춘 동안 같이 멈춤(킬블록 타이밍도 함께 멈춤)
      else if (p.hangT > 0) { p.hangT -= dt / C.SPEED; p.vy = 0; } // 돌풍: 순간이동한 정점에서 0.2초(실제 시간) 정지
      else { p.vy -= (p.vy <= 0 && !p.blocking && !p.spiked && !p.dive && g.state === 'rally' && (skillOn(g, p.side, 'fullmoon') || cardL(g, p.side, 'back') >= 3 && Math.abs(p.x) > 3) ? 0.5 : 1) /* 만월 · 후방 포격 3단계(셀레네): 꼭대기부터 천천히 */ * C.G * (p.gMul || 1) * (p.lowG && !p.blocking ? p.R.grav : 1) * dt; p.y += p.vy * dt; } // 저중력(루카스)은 스파이크 점프 중에만
      { const hm = g.hmax && g.hmax[ti(p.side)]; if (hm) { const up = Math.max(0, hm - p.R.reach - p.y); if (up <= 0) p.y = Math.min(p.y, hm - p.R.reach); if (p.vy > 0) p.vy = Math.min(p.vy, Math.sqrt(2 * C.G * (p.gMul || 1) * (p.lowG && !p.blocking ? p.R.grav : 1) * up)); } } // 높이 상한
      if (p.bup && p.vy <= 0) { p.bup = false; p.gMul = 1; } // S+ 미들 블로킹: 꼭대기부터는 보통 중력으로 내려옴
      p.spikeT = Math.max(0, p.spikeT - dt);
      if (p.dive && !p.spiked) p.spikeT = Math.max(p.spikeT, 0.05); // 헬리오스: 날아드는 내내 때릴 수 있음
      if (p.dive && Math.abs(p.x) < 0.55) { p.vx = 0; p.gMul = 1; p.vy = Math.min(p.vy, 0); } // 네트 앞에 닿으면 멈추고 떨어짐
      if (p.y <= 0) {
        p.y = 0; p.vy = 0; p.state = 'land'; p.t = 0.15 + (p.blocking && g.cards ? cardHurt(g, p.side, 'wallx', 0.4, 0.2) : 0); if (p.dive) p.vx *= 0.2; // 헬리오스로 날아들다 착지: 미끄러지지 않게
        p.blocking = false; p.bup = false; p.spikeT = 0; p.spiked = false; p.gMul = 1; p.hover = false; p.cwHold = false; p.aimOn = false; p.hangT = 0; p.gustFly = false; p.dive = false; p.kiOn = false; p.kiShot = null; p.lowG = false; p.outJ = false; p.frontJ = false; p.hOut = false; p.zLock = null; p.kiA = false; p.cwUsed = false; p.aimN = 0;
        if (p.zIdx != null) { if (g.zone && g.zone[3]) g.zone = null; p.zIdx = null; p.preZ = null; p.preRed = null; } // 안 때리고 내려오면 미리 보기 지움
      }
    }
    p.x += p.vx * dt;
    if (g.state === 'serve' && p === server(g) && p.state !== 'air') {
      p.x = p.side < 0 ? clamp(p.x, -13, -9.35) : clamp(p.x, 9.35, 13); // 발이 엔드라인을 밟지 않게
    } else {
      const nx = ownClamp(p.side, p.x);
      if (nx !== p.x) { p.x = nx; p.vx = 0; }
    }
  }

  // ---------- 공 접촉 ----------
  const ovrOf = (b) => (b.ovr && b.ovr[2] === (b.seq || 0) ? b.ovr : null); // 넘기기 전 터치 수 기록 [수, 만진 사람, 공 번호]: 그 뒤 새 공이 됐으면 무시
  // 블로킹 타이밍: 버튼을 떼고(뛰고) 공이 손에 닿기까지 걸린 시간으로 판정. 유저의 실제 블로킹 665번 기록에서 가운데 값이 0.45초(선수 상관없이 0.42~0.46)
  const BLK_C = 0.45, BLK_W = 0.035, BLK_FAR = 0.15, BOT_BLK0 = 0.25;
  const BLK_COST = 0.5; // 블로커에 맞은 공을 받을 때: 지쳤을 때의 수비 실패가 보통의 이 비율로 생김
  function touch(g, p) {
    const b = g.ball, k = ti(p.side);
    if (b.lastSide !== p.side) { g.touches = [0, 0]; b.lastT = -1; g.tmask = [0, 0]; g.firstR = [-1, -1]; b.chemArm = false; if (b.keep && b.keep[0] === p.side) { g.touches[k] = b.keep[1]; g.tmask[k] = b.keep[2]; b.lastT = b.keep[3]; b.lastSide = p.side; } b.keep = null; }
    if (b.keep && b.keep[0] !== p.side) b.keep = null; // 블로킹에 맞은 공을 막은 팀이 이어서 만졌으면, 공격한 팀의 이전 터치 수는 끝남(전엔 남아서 다음 수비 첫 터치가 포 히트)
    const pi = g.players.indexOf(p);
    if (ovrOf(b) && b.lastSide === p.side) { g.touches[k] = b.ovr[0]; g.tmask[k] = b.ovr[1]; } b.ovr = null;
    // 센 공(스파이크·서브)이 몸이나 팔에 맞고 튀어 곧바로(0.4초 안) 다른 동료에게 간 것은 한 번의 수비로 봄: 터치 수를 다시 첫 터치부터
    if (b.lastSide === p.side && g.touches[k] === 1 && b.lastT !== pi && !g.inSpike && (b.prevSpike || b.prevServe) && g.time - b.tchT < 0.4 * C.SPEED) { g.touches[k] = 0; g.tmask[k] = 0; g.setFor[k] = -1; g.attacker[k] = -1; ev(g, 'oneTouch', b.x, b.y); }
    if (b.lastSide === p.side && g.touches[k] >= 1 && g.human[k] !== p.role && (b.lastT === pi || ((g.tmask[k] >> p.role) & 1 && g.setFor[k] !== p.role && !(g.touches[k] === 2 && g.rescueR && g.rescueR[k] === p.role)))) return false; // CPU는 이번 차례에 이미 만진 공을 다시 안 만짐(안전장치)
    if (b.lastSide === p.side && b.lastT === pi && g.touches[k] >= 1) { b.lastRole = p.role; point(g, -p.side, '더블 컨택'); return false; }
    b.lastT = pi; b.tchT = g.time; p.tchd = true; huntTouch(g, p);
    if (g.spot && !g.inSpike) spotFail(g); // 스포트라이트 토스를 스파이크 말고 다른 걸로 만짐
    b.cloud = false; b.suns = false; b.sunBy = false; if (g.touches[k] >= 1 || g.dsc && g.dsc.s === p.side) g.dsc = null; b.shock = false; b.speedT = false; b.abyss = 0; b.hybrid = false; b.pierce = false; b.slideP = false; b.thP = false; b.fiP = false; b.sunF = 0; b.hp = false; b.slowY = 0; b.bend = null; b.hang = 0; if (!g.inSpike) { b.cmp = null; b.crt = null; } b.nearSet = false; const grz = b.graze || 0; b.graze = 0; b.grazeIn = grz; // 토스·서브 효과는 다음 터치에서 끝남
    L(g, 'T', p.side, p.role, p.cid, p.state, g.touches[k] + 1, r2_(b.x), r2_(b.y), g.players.map((q) => r2_(q.x) + '/' + r2_(q.y) + '/' + q.state).join(' '));
    g.tmask = g.tmask || [0, 0]; g.tmask[k] |= 1 << p.role; // 이번 공격 차례에 공을 만진 사람
    b.quickAtk = false; b.fromBlock = false;
    const wasFeint = b.feint, wasSpike = b.spiked, wasServe = b.fromServe;
    g.touches[k]++; b.seq = (b.seq || 0) + 1; b.ts = 0; b.float = false; b.blockKill = false; b.feint = false; b.noSave = false; b.noSlide = false; b.whirlAtk = false; b.pbFail = false; b.pierce = false; b.knock = false; b.ambush = false; b.sky = false; b.zone = null; g.zone = null; g.zoneCatch = null; b.eye = 0; b.pow = 0; b.rpm = 0;
    b.prevFeint = wasFeint; b.prevSpike = wasSpike; b.prevServe = wasServe;
    b.lastSide = p.side; b.lastRole = p.role; b.spiked = false; b.fromServe = false;
    for (const q of g.players) if (q.side === p.side) q.hitCd = 0;
    for (const q of g.players) if (q.side === p.side && q.sk && !slowCd(q) && q.skT <= 0 && q.cdT > 0) q.cdT = Math.max(0, q.cdT - 0.4); // 액티브 스킬 충전: 시간 + 우리 팀이 공을 만질 때마다 0.4초
    p.hitCd = 0.25;
    if (g.touches[k] > 3) { point(g, -p.side, '포 히트'); return false; }
    if (g.touches[k] === 1) { g.firstR[k] = p.role; b.chemArm = !!p.R0.T.chem; if (b.chemArm) ev(g, 'chemOn', p.x, p.y); } // 우리 팀 첫 터치(블로킹 뒤 포함): 아연이면 화학반응 준비
    return true;
  }
  const grade = (q) => (q >= 0.85 ? 'PERFECT' : q >= 0.55 ? 'GOOD' : 'BAD');
  // 공격 판정: 내 점프 정점에 얼마나 가까운 높이에서 때렸나
  const hitGrade = (p) => {
    if (p.R0.T.beast && !(RS && RS.state === 'serve' && svtOf(RS, p) !== 2)) { const k = p.bc || 0; return k >= 0.95 ? 'PERFECT' : k >= 0.6 ? 'GREAT' : 'GOOD'; } // 비스트(라울): 판정은 게이지로만(어디에 맞든)
    if (p.R0.T.dragon && p.kiShot != null) { const k = kiF(p.cid, p.R0.bt, p.kiShot); return k >= 0.95 ? 'PERFECT' : k >= 0.6 ? 'GREAT' : 'GOOD'; } // 청룡(류현): 판정은 게이지로만(어디에 맞든)
    if (p.dive) { const w = heliosW(heliosU(p, RS && RS.ball)); return w >= 0.9 ? 'PERFECT' : w >= 0.5 ? 'GREAT' : 'GOOD'; } const r = p.y / p.R.jump; return r >= 0.88 ? 'PERFECT' : r >= 0.7 ? 'GREAT' : r >= 0.45 ? 'GOOD' : 'BAD'; };

  // 리시브·디그: q(0~1)가 정확도
  // 슬라이딩 무시: 손에 맞아도 거의 느려지지 않고(92%) 오던 방향 그대로 뒤로 튕겨 나감
  function slipOff(b, p, vx, vy) {
    const v = hyp(vx, vy) * 0.92, a = clamp(Math.abs(vy) / (Math.abs(vx) + 1e-6), 0.3, 0.8), n = Math.sqrt(1 + a * a); // 위로 튀는 각도 약 17~39도
    b.vx = p.side * v / n; b.vy = v * a / n; b.spiked = false; b.noSave = false;
  }
  const spdCost = (v) => (v <= 110 ? 33 * v / 110 : 33 + 67 * (v - 110) / 100); // 110 km/h = 33, 210 km/h = 100
  // 상대 스파이크·서브가 몸에 맞고 튕겼을 때 깎일 팀 체력(서서 리시브했을 때와 같은 기준). 공을 만지기 전에 불러야 함
  function bodyCost(g, p) {
    const b = g.ball, k = ti(p.side), mx = tmaxOf(g, k), full = b.fromServe && g.tstam[k] >= mx - 0.1, dk = defK(p); if (b.lastSide !== -p.side) return 0;
    if (g.bubble && g.bubble[k] && !p.R0.T.guardian) return 0; // 물방울이 있으면 안 깎임
    const pc = Math.max(33 * (b.pow || P_REF) / P_REF, spdCost(b.kmh || 0)), c = (b.chemHit ? 25 : 0) + (b.whirlAtk && !b.fromServe ? 90 : full ? Math.max(60 * Math.min(1, mx / 100), pc) : b.fromServe ? Math.max(20, pc) : pc);
    return (solo(g, p) ? HL_COST : 1) * (b.whirlAtk && !b.fromServe ? c : full ? Math.max(60, c * p.R.recvCost * (1 - dk)) : c * p.R.recvCost * (1 - dk));
  }
  function pass(g, p, q, dig) {
    const b0 = g.ball, k0 = ti(p.side);
    const st = g.tstam[k0];
    const killNoSave = b0.blockKill && !b0.saveOK;
    const incomingSpike = b0.spiked && !b0.fromServe, incomingServe = b0.fromServe, incomingFeint = b0.feint, incomingQuick = b0.quickAtk, grazeK = b0.lastSide === p.side ? b0.graze || 0 : 0, grazeP = b0.grazeP || 0, blkK = b0.fromBlock && b0.lastSide === p.side && !grazeK ? b0.blkK || 0 : 0, kmhIn = b0.lastSide === -p.side ? b0.kmh || 0 : 0, incomingBlock = !!b0.fromBlock && b0.lastSide === p.side && !grazeK; // 우리 블로커에 맞고 우리 코트로 온 공만 무료(상대 블로킹 공은 소모)
    const slid = p.state === 'slide' || p.state === 'down' || (p.slideAt != null && g.time - p.slideAt < 0.9); // 슬라이딩 직후(일어나는 중)에 받은 공도 슬라이딩으로 침
    // 상대 공격을 직접 받는 첫 터치인지(블로킹에 안 막힌 공격)
    const atkSide = b0.lastSide, atkRole = b0.lastRole, oppAtk = incomingSpike && atkSide === -p.side && !b0.fromBlock;
    const atkP = oppAtk ? P(g, atkSide, atkRole) : null;
    // 페인트도 공격: 맹호 자국을 남기고, 자국 있는 선수가 받으면 실패
    const oppHit = (incomingSpike || incomingFeint) && atkSide === -p.side && !b0.fromBlock, hitP = oppHit ? P(g, atkSide, atkRole) : null;
    let forceFail = (oppAtk && (b0.whirlAtk || b0.pbFail || b0.sunF && !slid)) || (hitP && hitP.R0.T.tiger && g.mark[ti(p.side)] === p.role);
    const lastOpp = b0.lastSide === -p.side && !b0.fromBlock && b0.lastRole >= 0 ? P(g, b0.lastSide, b0.lastRole) : null; // 마지막으로 공을 만진 상대
    const powIn = b0.lastSide === -p.side ? b0.pow || 0 : 0; // 받기 전 공의 위력(터치하면 지워짐)
    const chemHit = !!b0.chemHit && b0.lastSide === -p.side, skyBall = !!b0.sky && incomingServe, spikeKmh = hyp(b0.vx, b0.vy) * 3.6 * C.SPEED;
    g.bubble = g.bubble || [false, false];
    const kb = ti(p.side), bubbled = g.bubble[kb] && b0.lastSide === -p.side && !p.R0.T.guardian && !b0.fromBlock && (incomingSpike || incomingFeint || incomingServe); // 보호(무영)의 물방울: 다음 상대 공격 한 번은 무조건 받아 내고 체력도 안 잃음
    if (bubbled) forceFail = false;
    const fiIn = !!b0.fiP && b0.lastSide === -p.side; // 퍼스트 임팩트
    const stillW = teamHas(g, p.side, 'stillwater') /* 잔잔한 수면(한정온): 슬라이딩 무시를 전부 없앰. 새 슬라이딩 무시 효과를 만들면 여기도 확인 */, hybridIn = !!b0.hybrid && incomingServe && !stillW && !bubbled; // 하이브리드 플로터 서브
    const knockIn = !!b0.knock, knockHard = b0.knock === 2; /* 레이드 라울의 보라 */ // 백차징: 만지는 순간 표시가 지워지므로 먼저 적어 둠(전엔 지워진 뒤에 봐서 한 번도 발동하지 않았음)
    const pierceIn = !stillW && !bubbled && !(b0.noSlide && !b0.hp && !b0.slideP && teamHas(g, p.side, 'insul')) && !!(b0.hp || b0.slideP || b0.noSlide) /* 라울 프론트 차징은 블로킹만 뚫고 슬라이딩은 못 뚫음(원작) */ && b0.lastSide === -p.side && (!b0.hp || rand() < (b0.hp === 3 ? SARA_SLIDE : HP_SLIDE)); // 슬라이딩 관통(청룡 최대, 태풍, 번개 서브). 헬리오스는 블로킹을 뚫으므로 슬라이딩은 항상 통함
    if (p.R0.T.tire && !p.tireBroken && b0.lastSide === -p.side) { p.tireDmg = (p.tireDmg || 0) + spikeKmh; if (p.tireDmg >= TIRE_MAX) { p.tireBroken = true; ev(g, 'tire', p.x, p.y + 1); } } // 타이어(마이크)
    const vxIn = b0.vx, vyIn = b0.vy, tsIn = b0.ts || 0; // 받기 전 공 속도·회전
    const shocked = !!b0.shock && oppAtk;
    if (!touch(g, p)) return;
    if (p.state === 'recv') p.rvOn = g.time; // 받은 순간부터 다시 0.3초
    if (shocked) { p.stunT = Math.max(p.stunT || 0, SHOCK_T); ev(g, 'shock', p.x, p.y, '', g.players.indexOf(p)); }
    b0.chemHit = false;
    if (skyBall) dispirit(g, p, 1, true); // 하늘 서브를 받음: 그 랠리 동안 기죽음
    if (chemHit) ev(g, 'chemBoom', p.x, p.y + 1); // 화학반응 공을 받음: 폭발
    const b = g.ball, k = ti(p.side), t = g.touches[k];
    b.whirl = false;
    if (t === 1) {
      // 스태미나 부족 → 넘어지며 수비 실패
      const pfb = 1 - Math.min(1, st / 100); let pf = 0.75 * pfb * pfb;
      if (incomingFeint && st <= 50) pf = Math.max(pf, 0.8 * (50 - st) / 50);
      if ((incomingSpike || incomingServe) && powIn) pf = 1 - (1 - pf) * (1 - powFail(powIn)); // 위력에 의한 실패 확률(아래에서 받는 선수의 수비력만큼 줄어듦)
      const dk = defK(p); pf *= failMul(p); // 수비력: 수비 실패 확률에 감소 배율을 곱함. 아래의 무조건 실패(회오리·킬블록 등)는 그대로
      if (incomingQuick || (!incomingSpike && !incomingServe && !incomingFeint)) pf = 0; // 그냥 넘긴 공·속공은 수비 실패 없음
      if (incomingBlock) pf = blkK ? BLK_COST * 0.75 * pfb * pfb * failMul(p) : 0; // 블로커에 맞은 공: 지쳤을 때만, 보통의 절반 확률로 실패(전엔 실패가 없어 랠리가 안 끝났음)
      if (forceFail) pf = 1;     // 회오리 볼·파워 백어택·맹호 자국
      if (skyBall && !slid) pf = Math.max(pf, 0.3); // 하늘 서브: 슬라이딩 없이 받으면 30% 실패
      if (solo(g, p) && !forceFail) pf *= HL_FAIL; // 한라(CPU)
      if (p.zoneSave) pf = 0; // 사냥 구역을 읽고 받은 공
      if (fiIn && !incomingBlock) pf = 1; // 퍼스트 임팩트(라울): 리시브로 받으면 무조건 실패(슬라이딩은 slideP로 실패)
      if (slid) pf = 0;          // 슬라이딩으로 받으면 수비 실패 없음
      if (chemHit && !bubbled) pf = Math.max(pf, slid ? CHEM_FAIL_SLIDE : CHEM_FAIL); // 화학반응 폭발: 리시브로 받으면 무조건 실패, 슬라이딩이면 받아짐
      if (killNoSave && !slid) pf = 1;    // 킬블록은 손에 맞아도 대부분 못 살림(슬라이딩이면 살림)
      if (slid) pf = 0;          // 슬라이딩: 어떤 수비 실패 판정도 없음
      if (incomingServe && cardL(g, p.side, 'srv') >= 3) pf = 0; // 서브 대비 3단계
      if (bubbled) { pf = 0; g.bubble[k] = false; ev(g, 'bubble', p.x, p.y); } // 물방울: 어떤 공격이든 확정 성공(한 번 쓰면 사라짐)
      // 카운터 리시브 규칙: 리시브 버튼을 누른 뒤 공이 닿기까지의 시간으로 판정. PERFECT면 체력을 안 잃고 다음 스파이크 한 번 동안 몰입
      let ctrM = 1;
      if (g.rule && g.rule.ctr && !slid && !killNoSave && !incomingBlock && (oppAtk || incomingServe)) {
        const td = g.time - p.act, lv = aiLv(g, p), r = rand();
        const cg = g.human[k] === p.role ? (td < 0.2 ? 3 : td < 0.38 ? 2 : td < 0.62 ? 1 : 0) : r < clamp(0.12 + 0.12 * (lv - 0.8), 0.05, 0.35) ? 3 : r < 0.5 ? 2 : r < 0.85 ? 1 : 0;
        ctrM = [1.35, 1, 0.55, 0][cg]; if (cg === 3) { pf = forceFail ? pf : 0; setCond(g, p, 1); p.ctrC = true; }
        ev(g, 'ctr', p.x, p.y + 2, ['MISSED', 'BAD', 'GOOD', 'PERFECT'][cg]);
      }
      // 아레나: 공이 네트를 3번 넘은 뒤로는 슬라이딩 없이 받을 때마다 체력이 점점 더 깎임(9씩 커짐, 수비력과 상관없음) → 약한 팀끼리도 랠리가 끝남
      const tire = g.tire && !slid && !bubbled && !killNoSave ? 9 * Math.max(0, (g.nx || 0) - 3) : 0;
      if (bubbled) {} // 물방울: 체력이 줄지 않음
      else if (slid && g.rule && g.rule.slDmg && !killNoSave && !incomingBlock && kmhIn > 0) g.tstam[k] = Math.max(0, st - 0.6 * 33 * Math.max(1, kmhIn / 110) * p.R.recvCost * (1 - dk)); // 규칙: 슬라이딩도 체력을 잃음
      else if (!slid && !killNoSave && !incomingBlock) {
        // 슬라이딩으로 받으면 어떤 경우에도 체력이 줄지 않음
        // 져서 꽉 찬 상태에서 서브를 슬라이딩 없이 받으면 크게(-60) 깎임
        // 위력 기준과 속도 기준 중 더 많이 깎는 쪽. 속도: 110 km/h = 33, 210 km/h = 100(가득 찬 체력이 0)
        const powCost = Math.max(33 * ((grazeK ? grazeP : powIn) || P_REF) / P_REF, spdCost(grazeK || kmhIn));
        const fullSv = incomingServe && !slid && st >= tmaxOf(g, k) - 0.1;
        const cost = (chemHit ? 25 : 0) + (b0.whirlAtk && oppAtk ? 90 : incomingServe && st >= tmaxOf(g, k) - 0.1 ? Math.max(60 * Math.min(1, tmaxOf(g, k) / 100), powCost) : incomingSpike || grazeK ? powCost : incomingServe ? Math.max(20, powCost) : 10); // 화학 반응 공은 +25
        g.tstam[k] = Math.max(0, st - (solo(g, p) ? HL_COST : 1) * (b0.whirlAtk && oppAtk ? cost : fullSv ? Math.max(60, cost * p.R.recvCost * (1 - dk)) : cost * ctrM * p.R.recvCost * (1 - dk))); // 가득 찬 상태의 서브 리시브는 수비력·특성과 상관없이 최소 60 // 특성: 수비 달인 · 수비력: 체력 감소량(118 = 그대로 … 240 = 0)
      }
      if (blkK && incomingBlock && !slid && !killNoSave) { // 블로커에 맞은 공도 체력을 잃음(맞고 난 뒤의 속도·위력 중 더 많이 깎는 쪽)
        const c = Math.max(33 * (grazeP || P_REF) / P_REF, blkK <= 110 ? 33 * blkK / 110 : 33 + 67 * (blkK - 110) / 100);
        g.tstam[k] = Math.max(0, st - (solo(g, p) ? HL_COST : 1) * c * p.R.recvCost * (1 - dk));
      }
      if (tire) g.tstam[k] = Math.max(0, g.tstam[k] - tire);
      // 록: 블로킹에 안 막힌 공격을 받으면 공격한 선수에게 7초 록
      // 지속: 받은 뒤 우리 토스·스파이크 → 상대 리시브 → 상대(록 걸린 팀) 토스 무렵(약 6.3초)에 풀림
      if (p.R0.T.myeol && lastOpp) { lastOpp.fm = Math.min(3, (lastOpp.fm || 0) + 1); ev(g, 'mark', lastOpp.x, lastOpp.y); } // 멸화(하리): 표식
      if (p.R0.T.lock && lastOpp) { lastOpp.lockT = 6.3; ev(g, 'lock', lastOpp.x, lastOpp.y); } // 록: 첫 리시브 → 마지막으로 만진 상대 선수
      if (p.R0.T.parry && oppAtk) { p.parry = Math.min(parryMax(p), (p.parry || 0) + spikeKmh * 0.5); g.tstam[k] = Math.min(tmaxOf(g, k), g.tstam[k] + 8); ev(g, 'parry', p.x, p.y, Math.round(p.parry), [Math.round(spikeKmh), g.players.indexOf(p)]); } // 패링
      if (p.R0.T.guardian) { g.bubble[k] = true; ev(g, 'bubbleOn', p.x, p.y); } // 보호: 다음 리시브용 물방울
      // 맹호: 받은 선수에게 발톱 자국(팀에 한 명)
      const tigerFail = hitP && hitP.R0.T.tiger && g.mark[k] === p.role; // 자국 있는 선수가 또 받아 수비 실패 → 자국은 사라짐
      if (tigerFail) { g.mark[k] = -1; L(g, 'E', 'unmark', p.side, p.role); }
      else if (hitP && hitP.R0.T.tiger) { g.mark[k] = p.role; ev(g, 'mark', p.x, p.y); }
      g.firstR[k] = p.role; if (g.cards && slid && (oppHit || incomingServe)) g.cs[k].sl = 1;
      if (knockIn && oppAtk && !bubbled && !(slid && stillW && !knockHard)) { // 백차징: 받아도 공이 크게 튕겨 나감
        b.vx = -front(p) * rnd(5, 9); b.vy = rnd(4, 7); b.spiked = false; g.attacker[k] = -1;
        ev(g, 'knock', b.x, b.y); return;
      }
      if (pierceIn && slid) { // 슬라이딩 관통: 슬라이딩으로 받아도 공이 크게 튀어 오름
        slipOff(b, p, vxIn, vyIn); g.attacker[k] = -1;
        ev(g, 'knock', b.x, b.y); return;
      }
      if (hybridIn && slid) { // 하이브리드 플로터 서브를 슬라이딩으로 받음: 멀리 튕겨 나감
        slipOff(b, p, vxIn, vyIn); g.attacker[k] = -1;
        ev(g, 'knock', b.x, b.y); return;
      }
      if (rand() < pf) {
        p.state = 'down'; p.fell = p.t = FALL_T; p.vx = 0; p.slideDir = -front(p);
        b.vx = vxIn; b.vy = vyIn; b.ts = tsIn; b.hang = FAIL_HANG; b.spiked = false; p.hitCd = Math.max(p.hitCd, 0.6); // 멈추지 않고 원래 날아오던 속도·방향 그대로 뒤로 빠짐
        g.attacker[k] = -1;
        b.noSave = true; b.saveOK = rand() < 0.15; // 수비 실패 공: 동료도 웬만하면 못 살림
        ev(g, 'fail', b.x, b.y);
        return;
      }
      if (g.hunt && g.hunt.st === 1) { if (g.hunt.n < HU_AT.length - 1) { g.hunt.got = 1; b.vx = b.vy = 0; ev(g, dig ? 'dig' : 'receive', b.x, b.y, 'PERFECT'); return; } huntEnd(g); q = 9; } // 사냥터: 받으면 라울에게 되돌아감. 다섯 번째는 세터에게 좋은 리시브
      // 수비력: 기본 + 강화(연속 서브 에이스 × 15) + 집중(액티브 +12)
      const dfn = p.R.def + (teamHas(g, p.side, 'reinforce') ? 15 * g.aceRun[k] : 0) + (skillOn(g, p.side, 'second') ? 12 : 0);
      q *= (0.6 + 0.4 * (st / tmaxOf(g, k))) * clamp(dfn / 100, 0.85, 1.25); // 수비력이 높을수록 리시브가 정확
      q = Math.min(1, solo(g, p) ? Math.max(HL_Q, q) : q);
    }
    if (t === 1) {
      const errX = (1 - q) * rnd(-1, 1) * 3.2;
      const tx = p.side * clamp(SET_SPOT + errX * p.side, 0.5, 5.5); // 흔들려도 공이 바로 상대 코트로 넘어가지 않게
      aim(b, tx, P(g, p.side, 2).R.reach + 0.1, dig ? 2.1 : 1.9);
      // 다음 공격수: 받은 사람이 아닌 쪽(세터가 받았으면 윙)
      // 세터의 선택: 대부분 윙 오픈, 가끔 미들 속공(미들이 받았거나 세터가 받았으면 윙)
      const mb = P(g, p.side, 1);
      const humanMB = g.human[k] === 1;
      // 미들은 속공(미리 뛰어 둠, placeSet의 quickReq)이거나 윙이 토스했을 때만 때림. 세터의 오픈 토스는 늘 윙에게. 세터가 받았고 미들이 사람이면 윙(CPU)이 토스하고 미들이 공격
      let atk = 0;
      if (p.role === 2 && mb.out) { g.attacker[k] = 0; placeSet(g, p, true); ev(g, dig ? 'dig' : 'receive', b.x, b.y, grade(q)); return; } // 미들이 굳어 있으면(스토리) 세터가 받은 공을 바로 윙에게 올림
      if (p.role === 2 && humanMB) atk = 1;
      g.attacker[k] = atk; g.ctrl[k] = atk;
      g.subSetter[k] = p.role === 2 ? (humanMB ? 0 : 1) : -1;
      g.setFor[k] = -1;
      if (p.role === 2) aim(b, p.side * 2.2, P(g, p.side, 1).R.reach - 0.1, dig ? 2.1 : 1.9); // 미들 쪽으로
    } else {
      // 두 번째 터치: 상대에게 넘기지 않고 공격할 사람에게 언더로 올려 줌. 세 번째는 상대 코트로(높은 3단 처리: 높게)
      if (t === 2 && !(p.role === 0 && P(g, p.side, 1).out)) {
        g.attacker[k] = p.role === 0 ? 1 : 0; // 윙이 올리면 미들, 세터·미들이 올리면 윙
        placeSet(g, p, true); return;
      }
      if (p.R0.T.high3rd && t >= 3) aimOver(b, -p.side * rnd(4, 7.5), 0, 2.3, 2.2);
      else aimOver(b, -p.side * rnd(3, 7.5), 0, 1.4, 0.4);
    }
    ev(g, dig ? 'dig' : 'receive', b.x, b.y, grade(q));
  }

  const SNIPE_X = 2.6; // 저격(NN) 표식: 네트에서 2.6 m
  // 스포트라이트 토스(제로): 정점에 가까워지면(올라가는 속도가 초속 1.5 m보다 느려지면) 빛남 — 그 전엔 스파이크 불가
  const spotLit = (g) => !!g.spot && g.ball.vy < 1.5;
  // 수비력 효과(유저에게 안 보이는 수치): C- 세터 처음 수비력(118)이면 0, 240이면 1. 리시브 체력 감소량 ×(1-k), 수비 실패 확률 ×(1-k)
  const DEF_LO = 118, DEF_HI = 240;
  // 수비 실패 확률 감소 배율(지수함수): 수비력 118 이하 ×1, 122 오를 때마다 절반(240 = ×0.5, 362 = ×0.25). 0이 되지는 않음
  const half = (x) => { let r = 1, t = 1; const z = x * 0.6931471805599453 / 8; for (let i = 1; i < 12; i++) { t *= z / i; r += t; } r *= r; r *= r; r *= r; return 1 / r; }; // 0.5^x (기기마다 결과가 같도록 사칙연산만으로)
  const failMul = (p) => half(Math.max(0, (p.R.sv ? p.R.sv[1] : DEF_LO) - DEF_LO) / (DEF_HI - DEF_LO));
  const defK = (p) => clamp(((p.R.sv ? p.R.sv[1] : DEF_LO) - DEF_LO) / (DEF_HI - DEF_LO), 0, 1);
  function spotFail(g) { // 스파이크하지 못함 → 그 공격수 기죽음
    const sp = g.spot; g.spot = null; if (!sp) return;
    dispirit(g, P(g, sp.side, sp.role), 1);
  }
  function setBall(g, p, under) {
    if (!touch(g, p)) return;
    placeSet(g, p, under);
  }
  // 세터 토스 자리: 토스하는 순간 공격수가 서 있는 곳에서 가장 가까운 자리 하나 — 네트 바로 앞(엘리오처럼 0.3 m) · 어택 라인(3 m) · 어택 라인과 맨 뒷줄의 가운데(6 m)
  const FK3 = [0.3, 2.5, 4.4]; // 각성한 엘리오의 토스 자리(네트에서 m) — 진짜 공 하나, 나머지 둘은 가짜(그림만)
  const SET_ZONES = [0.3, 3, (3 + C.HALF) / 2];
  const SNOW_P = 0.2, SNOW_K = 1.6, CRIT_W = 0.06, CRIT_K = 1.25, BOT_CRIT = 0.13; // 서사라(세터): 투어택 확률·위력 배율 / 크리티컬 토스 판정(앞뒤 초)·위력 배율·봇의 타이밍 오차(초)
  function ambushShot(g, p, depth, snow) { // 토스하지 않고 바로 상대 코트로 때림(한설화 기습 · 정소희 패스 페인트): 킬블록되지 않음
    const b = g.ball, k = ti(p.side), v = p.R.maxKmh * (snow ? 1 : 0.85) / 3.6 / C.SPEED, tx = -p.side * depth;
    aimOver(b, tx, 0, hyp(tx - b.x, b.y) / v * 1.1, 0.12);
    b.spiked = true; b.ambush = !snow; b.chemArm = false; // 눈결정 투어택은 보통 스파이크처럼 킬블록될 수 있음
    g.attacker[k] = -1; g.setFor[k] = -1; g.subSetter[k] = -1;
    if (p.state !== 'air' && p.state !== 'recv') { p.state = 'set'; p.t = 0.35; }
    if (snow) { const w = hyp(b.vx, b.vy) * 3.6 * C.SPEED; setPower(b, w, 6); b.rpm = Math.round(b.rpm * 1.35); b.pow = (w / POW_V + b.rpm / RPM_HI) / 2 * SNOW_K; b.hitH = b.y; ev(g, 'pow', b.rpm, Math.round(b.pow * 100) / 100); ev(g, 'snow', b.x, b.y); }
    ev(g, 'spike', b.x, b.y, 'PERFECT', Math.round(hyp(b.vx, b.vy) * 3.6 * C.SPEED));
  }
  function placeSet(g, p, under) { // 이미 만진 공을 공격수에게 올림
    const b = g.ball, k = ti(p.side);
    { const on = !(g.raid && p.side === 1); b.suns = on && p.sk === 'suntoss' && p.skT > 0; b.sunBy = on && !!p.R0.T.sunheal; } // 해 토스·햇살 충전(리시아): 레이드 상대일 때는 꺼 둠
    b.whirl = false; b.cloud = p.sk === 'raincloud' && p.skT > 0; // 뇌운(정소희): 먹구름을 두른 토스
    // 화학 반응: 아연이 첫 터치를 했으면 이번 토스로 때리는 스파이크가 강해짐
    // 기습(한설화 발동 중): 토스하지 않고 바로 상대 코트로 때림 — 킬블록되지 않음
    if (p.sk === 'ambush' && p.skT > 0 && !under && g.touches[k] === 2) {
      ambushShot(g, p, rnd(3.5, 7.5)); return;
    }
    // 속공: 사람이 미리 점프를 눌러 두었으면 그 선수 점프 정점의 손으로 빠른 토스
    const hp = g.players.find((q) => q.side === p.side && q.quickReq && q !== p) || null, hr = hp ? hp.role : -1; // 사람 또는 CPU 미들
    const tA = hp && hp.state === 'air' ? hp.vy / (C.G * ((hp.jg || hp.R0.T.painkiller) && hp.gMul || 1)) : -1; // 정점까지 남은 시간
    // CPU 미들이 뛰면 늘 속공은 아님: 일정 확률로만 속공 토스, 나머지는 속공 페이크(블로커 끌어내고 윙에게)
    if (hp && hp.quickReq && hp !== p && g.human[k] !== hr) {
      const give = !(p.side === 1 && stormP(g)) && rand() < (hp.R0.T.lightstep ? 0.45 : 0.35); // 각성한 니시카와: 토스는 모두 니시카와에게
      if (!give) { hp.quickReq = false; if (g.attacker[k] === hr || g.attacker[k] < 0) g.attacker[k] = 0; L(g, 'E', 'qfake', p.side, hr); }
    }
    if (hp && hp.quickReq && hp !== p && p.role === 2 && !under && tA > (hp.R0.T.lightstep ? 0.04 : 0.12)) { // 속공은 세터만(가벼운 움직임: 늦게 뛰어도 됨)
      hp.quickReq = false;
      const R = hp.R, gH = C.G * (hp.lowG && !hp.blocking ? R.grav : (hp.jg || hp.R0.T.painkiller) && hp.gMul || 1), tA2 = hp.vy / gH;
      const apexY = hp.y + hp.vy * tA2 - 0.5 * gH * tA2 * tA2;
      g.attacker[k] = hr; g.setFor[k] = hr; g.ctrl[k] = hr;
      if (hp.R0.T.helios) { // 루카스 속공: 노란 가이드선의 가장 진한 곳(정점 손에서 3.5 m)으로
        const gd = heliosGuide(hp.cid, hp.x + hp.vx * tA2, apexY, hp.side), dm = gd.L * 0.5;
        aim(b, gd.hx + gd.f * gd.cs * dm, gd.hy - gd.sn * dm, tA2 + 0.05);
      } else aim(b, hp.x + hp.vx * tA + front(hp) * 0.22, apexY + R.reach + 0.03, tA);
      b.qset = true;
      if (p.state !== 'air' && p.state !== 'recv') { p.state = 'set'; p.t = 0.3; }
      ev(g, 'quick', b.x, b.y);
      return;
    }
    b.qset = false;
    // 회오리: 그 선수가 첫 터치를 했고 다른 팀원이 토스하면 회오리 볼
    const fr = g.firstR[k] >= 0 ? P(g, p.side, g.firstR[k]) : null;
    b.whirl = !!(fr && fr !== p && fr.R0.T.whirl);
    if (p.R0.T.curetoss && rand() < 0.5) { g.tstam[k] = Math.min(tmaxOf(g, k), g.tstam[k] + 30); ev(g, 'cure', p.x, p.y); } // 큐어 토스
    if (p.R0.T.pinpoint) g.attacker[k] = 0; // 핀포인트: 늘 윙스파이커에게
    if (p.R0.T.crown && p.role === 2) g.attacker[k] = P(g, p.side, 1).R0.sv[0] > P(g, p.side, 0).R0.sv[0] ? 1 : 0; // 크라운 패스(시프): 공격력이 가장 높은 선수에게
    // 패스 페인트(정소희: 상대가 네트 앞에 몰렸을 때 뒤쪽 빈자리로 기습) · 크라운 패스(시프가 공격력이 가장 높을 때 2단 공격)
    if (!under && p.role === 2 && g.touches[k] === 2 && p.R0.T.passfeint && !(p.side === 1 && stormP(g)) && g.players.filter((q) => q.side === -p.side && Math.abs(q.x) < 4).length >= 2 && rand() < 0.35) { ambushShot(g, p, gapDepth(g, -p.side, 5.5, 8.4)); return; }
    if (!under && p.role === 2 && g.touches[k] === 2 && p.R0.T.snowatk && rand() < SNOW_P) { ambushShot(g, p, gapDepth(g, -p.side, 4.5, 8.4), true); return; } // 눈결정 투어택(서사라 세터)
    if (!under && p.role === 2 && g.touches[k] === 2 && ((p.R0.T.crown && p.R0.sv[0] >= Math.max(P(g, p.side, 0).R0.sv[0], P(g, p.side, 1).R0.sv[0]) && rand() < 0.35))) {
      b.ts = 0; aimOver(b, -p.side * rnd(6.4, 8.4), 0, 1.15, 0.5); b.feint = true; g.attacker[k] = -1; g.setFor[k] = -1; g.subSetter[k] = -1;
      if (p.state !== 'air' && p.state !== 'recv') { p.state = 'set'; p.t = 0.35; }
      feintRpm(g, b); ev(g, 'feint', b.x, b.y, 'PERFECT', Math.round(hyp(b.vx, b.vy) * 3.6 * C.SPEED)); return;
    }
    const atk = g.attacker[k] >= 0 ? g.attacker[k] : 0;
    const H = HIT[atk];
    const off = Math.abs(b.x - p.x);
    const err = (under ? rnd(-0.7, 0.7) : off > 0.35 ? rnd(-0.6, 0.6) : rnd(-0.15, 0.15)) * p.R.setErr; // 특성: 정밀 토스(언더는 덜 정확)
    const ap = P(g, p.side, atk), ar = ap.R;
    // 사람이 공격수면 지금 서 있는 자리로(블로킹 직후 네트 앞에 있어도 빈 자리로 올리지 않게)
    let hx = g.human[k] === atk || p.R0.T.pinpoint ? clamp(Math.abs(ap.x) - 0.22, 1.0, 4.2) : H.x;
    let Tset = H.T, zNear = false;
    if (p.role === 2 && !p.R0.T.pinpoint && (atk === 0 || g.human[k] === atk)) { // 핀포인트(그 자리로 올리는 선수)는 그대로
      const px = Math.abs(ap.x) - 0.22; hx = SET_ZONES.reduce((a, z) => (Math.abs(z - px) < Math.abs(a - px) ? z : a)); zNear = hx === SET_ZONES[0]; Tset = HIT[0].T;
    }
    if (p.sk === 'farset' && p.skT > 0) { zNear = false; hx = Math.max(hx, Math.min(5.6, hx + 1.2)); } // 천방지축(켜 둔 동안): 네트에서 멀리 떨어진 토스
    if (p.role === 1 && g.human[k] !== 1) hx = clamp((g.human[k] === atk ? Math.abs(ap.x) - 0.22 : H.x) + rnd(-1.8, 1.8), 0.6, 7.5); // CPU 미들의 토스: 공격수 자리에서 좌우로 코트의 20%(1.8 m) 안 무작위
    { const far = Math.abs(Math.abs(b.x) - hx); if (under) Tset = Math.max(Tset, 1.35, 0.9 + 0.12 * far); } // 언더로 멀리서 올리면 높고 길게
    let snp = false; if (p.R0.T.snipe && Math.abs(Math.abs(ap.x) - SNIPE_X) < 0.7 && ap.state === 'run') { snp = true; zNear = false; hx = SNIPE_X - 0.22; Tset = 0.75; ev(g, 'snipe', b.x, b.y); } // 저격: 표식 아래 공격수에게 아주 빠른 토스
    let tsSet = 0;
    if (p.sk === 'sunflower' && p.skT > 0) { // 해바라기(소담): 공격수가 서 있는 자리로 — 가까우면 낮고 빠르게, 멀면 높고 길게
      const dist = Math.abs(Math.abs(ap.x) - Math.abs(b.x));
      zNear = false; hx = clamp(Math.abs(ap.x) - 0.22, 0.8, 8.0); Tset = clamp(0.7 + 0.24 * dist, 0.7, 1.9);
    }
    if (p.R0.T.speedtoss) { tsSet = rnd(5, 14); Tset *= 0.92; b.speedT = true; } // 스피드 토스(타니아): 무겁게 떨어짐(토스마다 다름)
    if (p.sk === 'spot' && p.skT > 0) { tsSet = -C.G * 0.5; Tset = Math.max(Tset, 1.2); g.spot = { side: p.side, role: atk }; b.speedT = false; ev(g, 'spotSet', b.x, b.y); } // 스포트라이트(제로): 낮고 느리게
    if (p.R0.T.abyss) { b.abyss = btx(p.cid, 'ab', p.R0.bt, 24) / 100; ev(g, 'abyss', b.x, b.y); } // 심연의 토스(엘리오)
    let nearSet = false;
    if (p.R0.T.nettoss && p.role !== 2) hx = 0.75 + (err * 0); // 완벽한 이단 토스(클레르): 네트 가까이
    if (p.R0.T.dictator && atk !== 1) { tsSet = 7; Tset *= 0.95; } // 친절한 독재자(아이리스): 빨리 떨어지다가 타점 근처에서 잠깐 느려짐
    // 토스 자리 우선순위: 천방지축·해바라기(켜 둔 동안)·저격 표식 > 전위 토스(세터 설정) > 기본
    if (p.role === 2 && g.ftoss && g.ftoss[k] && !snp && !((p.sk === 'farset' || p.sk === 'sunflower') && p.skT > 0)) { zNear = true; } // 전위 토스: 모든 토스를 네트 바로 앞으로
    if (zNear && g.spot) hx = 1; // 스포트라이트 토스는 네트에서 1 m
    else if (zNear) { hx = 0.3; nearSet = true; } // 네트에 스치지 않을 만큼 바로 앞(약 0.3 m)
    if (p.fk3 && !under && g.human[k] !== atk && !g.spot) { hx = FK3[Math.floor(rand() * 3) % 3]; nearSet = hx === 0.3; } // 각성한 엘리오(스토리): 세 곳 중 한 곳으로
    const hb = helBot(g, ap) && !(p.R0.T.snipe && Tset < 1); let ty = Math.min(H.y, ar.reach + ar.jump - 0.06);
    if (hb) { nearSet = false; ap.hOut = !!ap.R0.T.sp_lucas && rand() < BOT_OUT && Math.abs(9.4 - Math.abs(ap.x)) / ap.R.speed + upT(ap, ap.R.jump) < 1.95; // 토스가 너무 높아지지 않을 거리일 때만
      hx = ap.hOut ? 4.8 : 2.4; ty = ar.reach + ar.jump - (2 * hx - 0.44) / HELIOS_C / 2 * HELIOS_S; // 노란 선 가운데 높이
      Tset = Math.max(Tset, 1.6, ap.hOut ? Math.abs(9.4 - Math.abs(ap.x)) / ap.R.speed + upT(ap, ap.R.jump) + 0.35 : 0); } // hOut: 코트 밖에서 뛰어 태양의 활주로(공격력 +10)를 씀
    // 봇 루카스: 백어택하기 좋은 곳으로
    const dicY = p.R0.T.dictator && atk !== 1 && !ap.R0.T.helios && !hb ? slowAt(maxHit(g, ap)) : 0; if (dicY) ty = dicY;
    b.ts = tsSet;
    if (p.role === 2 && g.players.some((q) => q.side === p.side && (q.R0.T.beast || q.R0.T.helios || q.R0.T.dragon))) { // 라울·루카스·류현과 같은 팀 세터: 토스를 손에서 올라가는 높이로 평소의 1.5배
      const G = C.G + tsSet, vy = (ty - b.y) / Tset + G * Tset / 2, top = b.y + 1.5 * (vy > 0 ? vy * vy / (2 * G) : 0);
      Tset = Math.sqrt(2 * Math.max(0, top - b.y) / G) + Math.sqrt(2 * Math.max(0, top - ty) / G);
    }
    aim(b, p.side * (nearSet ? clamp(hx + err * 0.15, C.BR + 0.12, 0.42) : hx + err), ty, Tset); // 공격수 타점에 맞춰 토스 높이
    b.nearSet = nearSet;
    b.slowY = dicY || (p.R0.T.dictator && atk !== 1 ? Math.min(H.y, ar.reach + ar.jump - 0.06) : 0); // 루카스는 노란 선에서 때리므로 예전 높이 그대로
    if (p.R0.T.compass) { g.cmpN = g.cmpN || [0, 0]; b.cmp = { t: 0, w: CMP_W * (1 + 0.12 * Math.min(8, g.cmpN[k])), t0: peakT(b, ty + 0.22), a: Math.atan2(ty, hx + 5.4), n: p.sk === 'imperial' && p.skT > 0 ? 3 : 1 }; } // 나침반(아이리스)
    if (p.R0.T.critset && p.role === 2) { const G = C.G + (b.ts || 0), top = b.y + (b.vy > 0 ? b.vy * b.vy / (2 * G) : 0); b.crt = { t: 0, t0: peakT(b, Math.min(maxHit(g, ap), top - 0.12)) }; } // 크리티컬 토스(서사라 세터): 공격수의 가장 좋은 타점에 공이 오는 순간
    g.setFor[k] = atk; g.attacker[k] = atk; // 토스 받는 사람 = 공격수(어긋나면 CPU가 제자리에서 떨었음)
    if (p.state !== 'air' && p.state !== 'recv') { p.state = 'set'; p.t = 0.35; }
    ev(g, 'set', b.x, b.y); if (g.raid && p.side === 1 && atk === 0) hueSet(g);
  }

  // 나침반(아이리스): 바늘은 한 바퀴를 계속 돌고, 공이 공격수의 최고 타점에 오는 순간(t0) 상대 코트 쪽(a)을 가리킴. 각도 0 = 수평으로 상대 쪽, +는 아래로
  // 임페리얼 오더의 셋은 도는 속도만 다르고 t0에 모두 겹침
  // 친절한 독재자(아이리스)가 공을 멈추는 높이: 윙스파이커의 최대 타점에 닿는 순간부터 0.55 m를 0.7초 동안 내려옴. 전엔 3.55 m에 묶여 높이 뛰는 선수는 공이 그냥 지나간 뒤에 멈췄음
  const slowAt = (top) => top + 0.05 - 0.3;
  // 직접 조작이면 낼 수 있는 가장 높은 타점(번개 점프·도움닫기·돌진 포함), CPU는 평소 점프 높이. 뛰고 나면 실제로 뜬 높이에 다시 맞춤(jump·gustLeap)
  const maxHit = (g, q) => { const R = q.R, T = q.R0.T; if (g.human[ti(q.side)] !== q.role) return R.reach + R.jump; return R.reach + Math.max(R.jump, T.thunder ? R.thunderJ || 0 : 0) + (T.beast ? RUN_BEAST[1] : runBonus(RUN_D, (T.gust ? RUN_GUST : RUN_H) + cardRun(g, q))); };
  const SLOW_V = 0.55 / (0.7 * C.SPEED), CMP_W = Math.PI * 2 / 2.4, CMP_K = [1, 1.4, 1.8];
  const cmpS = (c) => Array.from({ length: c.n }, (_, i) => c.a + (c.t - c.t0) * c.w * CMP_K[i]);
  const CMP_G = [[12, 0.2, 0.3], [28, 0.08, 0.06], [70, 0, 0], [181, 0, 0]], CMP_M = [1, 0.5, 0.25]; /* 바늘이 여러 개면 둘째는 1/2, 셋째는 1/4만: 셋 다 PERFECT면 +35% */ // [바늘과 스파이크의 각도 차이(도)까지, 공 속도, 회전]: PERFECT · GOOD · FAIR · BAD
  const cmpGrade = (z, a) => { const q = Math.PI * 2, d = Math.abs(((z - a) % q + q * 1.5) % q - Math.PI) * 180 / Math.PI; return CMP_G.findIndex((x) => d <= x[0]); };
  // 토스한 공이 높이 y로 내려올 때까지 걸리는 시간(느려지는 구간까지 계산)
  function peakT(b, y) {
    let py = b.y, vx = b.vx, vy = b.vy, t = 0; const h = 1 / 240;
    for (; t < 4 && !(vy < 0 && py <= y); t += h) { const sp = hyp(vx, vy); vx -= C.DRAG * sp * vx * h; vy -= (C.G + (b.ts || 0) + C.DRAG * sp * vy) * h; if (b.slowY && vy < -SLOW_V && py < b.slowY + 0.3 && py > b.slowY - 0.25) vy = -SLOW_V; py += vy * h; }
    return t;
  }
  const BLZ_X = 0.2; // 블릿츠 스핀이 꺾일 수 있는 가장 앞(네트를 지나 m)
  // CPU 공격수: 앞에 블로커가 떠 있으면 늘 정면으로 때리지 않고 가끔 손끝을 노려 쳐내거나(맞고 튕겨 나가게), 블로커 위로 넘김.
  // 전엔 봇이 블로커를 안 보고 때려서 상대 스파이크가 전부 블로킹에 걸렸음. 자기 전용 공격이 있는 선수는 그대로
  const BOT_TOOL = 0.22, BOT_OVER = 0.3;
  function botShot(g, p, gq) {
    const T = p.R0.T, b = g.ball;
    if (p.rw) return false; // 레이드: 각성한 백시우는 살살 넘기거나 손끝만 노리지 않고 빌린 능력으로 세게 때림(다른 보스는 전용 공격이 있어 원래 안 했는데 백시우만 절반을 이렇게 쳤음)
    if (T.thunder || T.beast || T.helios || T.dragon || T.zone || T.coldwind || T.lineshot || T.firstimpact || T.blitz || T.icarus || b.whirl || b.chemArm || b.cmp || p.parry > 0 /* 이사벨: 모은 힘을 실어 때림(살살 넘기는 공엔 게이지가 안 써졌음) */ || b.x * p.side < 0.3) return false;
    let q = null; for (const o of g.players) if (o.side === -p.side && o.state === 'air' && o.blocking && Math.abs(o.x) < 1.2 && (!q || o.y > q.y)) q = o;
    if (!q) return false;
    const r = rand(), lv = clamp(aiLv(g, p), 0.6, 1.4) - 1, sk = willBlock(g, p, 8.6) ? 0.35 * skl(g, p) : 0, tool = r < BOT_TOOL + 0.1 * lv + sk, over = !tool && r < BOT_TOOL + BOT_OVER + 0.2 * lv + sk;
    if (!tool && !over) return false;
    const hx = b.x, hy = b.y, nx = q.x + front(q) * 0.3, dist = Math.abs(nx - hx);
    const v = Math.min(p.R.maxKmh * (gq === 'PERFECT' ? 0.95 : 0.85), 170) / 3.6 / C.SPEED;
    const topAt = (t) => q.y + q.vy * t - 0.5 * C.G * t * t + q.R.reach - 0.03;
    b.ts = 6;
    if (tool) { // 손끝을 스치게: 공 중심이 손끝보다 조금 위를 지나감
      const t = dist / v, ty = topAt(t) + rnd(0.02, 0.24);
      if (ty < C.NET_H + 0.3 || (ty - hy) / Math.max(0.3, dist) > 0.35) return false; // 손이 너무 높으면 못 노림
      aim(b, nx, ty, t);
    } else { // 블로커 위로 넘겨서 뒤쪽에 떨어뜨림
      const tx = -p.side * rnd(5, 8.4); let T1 = 0.62;
      for (let i = 0; i < 14; i++) { b.x = hx; b.y = hy; aim(b, tx, 0, T1); const t = dist / Math.max(1, Math.abs(b.vx)); if (crossY(hx, hy, b.vx, b.vy, b.ts) > Math.max(C.NET_H, topAt(t)) + C.BR + 0.16) break; T1 *= 1.07; }
    }
    b.farT = false; b.hitX = Math.abs(hx); b.spiked = true; b.quickAtk = false; b.pierce = false; b.hp = false; b.fiP = false; b.thP = false; b.knock = false; b.slideP = false; b.whirlAtk = false; b.pbFail = false; b.chemHit = false; b.zone = null; g.zone = null; p.fwd = false; p.bwd = false; p.ctrC = false;
    const kmh = hyp(b.vx, b.vy) * 3.6 * C.SPEED; setPower(b, kmh, b.ts); b.kmh = kmh;
    ev(g, 'pow', b.rpm, Math.round(b.pow * 100) / 100);
    ev(g, 'spike', hx, hy, gq, Math.round(kmh));
    return true;
  }
  // 직접 득점 표시: 스파이크·서브를 때린 선수. 상대가 한 번 건드려 튄 것까지는 그 선수의 득점으로 보고, 두 번째 터치부터 지움. ty 태풍을 켜고 때림(서사라), sun 리시아의 토스를 때림(루카스)
  function dscMark(g, p, sun) { const ty = p.sk === 'typhoon' && p.skT > 0 ? 1 : 0, sn = sun && p.flareN > 0 ? 1 : 0; g.dsc = ty || sn ? { s: p.side, r: p.role, ty, sn } : null; }
  function dscScore(g, winner) {
    const d = g.dsc; g.dsc = null; if (!d || d.s !== winner) return; const p = P(g, d.s, d.r);
    if (d.ty && p.sk === 'typhoon') { if (p.skT > 0) p.skT += 2; else p.cdT = Math.max(0, p.cdT - 1); } // 태풍: 지속 +2초, 그 사이 끝났으면 대기 -1초
    if (d.sn && p.flareN > 0) { p.flareN = Math.min(5, p.flareN) - 1; ev(g, 'sunHeal', p.x, p.y); } // 햇살 충전
  }
  function spike(g, p, d, dy) {
    if (stormHold(g, p, d, dy)) return; // 레이드 니시카와(천둥 따라가기): 공을 멈춰 두고 천둥이 끝나면 때림
    // 레이드 라울(막을까 받을까): 토스 때 정한 색과 구역대로. 빨강 = 블로킹 관통, 보라 = 받으면 크게 튕김
    const H = g.hue && g.state === 'rally' && p === hueMan(g) && g.ball.lastSide === 1 ? g.hue : null; if (H) { hueDress(p, H.r, H.i); if (g.hunt && !g.hunt.st) { huntStart(g, p, d, dy); return; } }
    if (p.side === -1) { g.atkT1 = g.time; } spikeC(g, p, d, dy); if (p.side === -1) g.atkS1 = g.ball.seq; if (H) { g.hue = null; if (g.ball.spiked && g.state === 'rally') hueAim(g, p, H.r, H.i); }
  }
  function spike0(g, p, d, dy) {
    if (p.rw && sunHold(g, p, d, dy)) return; // 레이드 루카스
    const R = p.R;
    // 타점 판정: 손과 공 거리 + 점프 정점에 가까운지
    const b1 = g.ball, spdIn = b1.speedT ? Math.max(0, -b1.vy) : 0, abyss = b1.abyss || 0, cloudIn = !!b1.cloud, sunsIn = !!b1.suns, sunByIn = !!b1.sunBy, shockIn = cloudIn && !!p.R0.T.thunder && !!p.thFull && !p.feint, spotIn = g.spot && g.spot.side === p.side ? g.spot : null; // 터치하면 지워지는 토스 효과
    g.inSpike = true; let okT = false; try { okT = touch(g, p); } finally { g.inSpike = false; }
    if (!okT) return;
    if (p.rw) p.asc = (p.asc || 0) + 1; // 레이드 보스
    if (spotIn) g.spot = null;
    const b = g.ball;
    p.spiked = true; p.spikeT = 0; p.kiOn = false;
    if (R.T.dragon && p.kiShot == null) p.kiShot = p.ki || 0; // 류현: 판정·속도는 언제나 게이지로만
    const gq = hitGrade(p);
    const wasQuick = !!b.qset; b.qset = false;
    const burn = !!(p.feint && R.T.burnship); if (burn) p.feint = false; // Burn the Ship(제니): 페인트 대신 수직 스파이크
    if (p.feint) {
      if (spotIn) dispirit(g, P(g, spotIn.side, spotIn.role), 1); // 스포트라이트 토스를 페인트로 넘김 = 스파이크 못 함
      // 페인트: 블로커 뒤 네트 앞으로 살짝
      const tx = -p.side * rnd(1.2, 3.0); if (b.x * p.side < 0.13) b.x = p.side * 0.13;
      // 빠른 페인트(니시카와·류현·마윤석 모두 같음): 같은 궤적을 3배 빠르게(중력 9배 = 낙하 속도 3배, 비행 시간 1/3)
      const fast = !!(p.R0.T.thunder || p.R0.T.topfeint || p.R0.T.yunseok);
      b.ts = fast ? C.G * 8 : 0;
      aimOver(b, tx, 0, fast ? 0.45 : 1.35, 0.9); // 높이 띄워 블로커 위로 넘김
      b.spiked = false; b.feint = true;
      feintRpm(g, b); ev(g, 'feint', b.x, b.y, gq, Math.round(hyp(b.vx, b.vy) * 3.6 * C.SPEED));
      if (b.chemArm && gq !== 'BAD') { b.chemHit = true; ev(g, 'chem', b.x, b.y); } // 페인트로 넘겨도 화학반응(받으면 폭발)
      b.chemArm = false;
      return;
    }
    const fwd = (p.spikeDir || 0) * front(p), isH = g.human[ti(p.side)] === p.role;
    if (!isH && gq !== 'BAD' && !burn && botShot(g, p, gq)) return;
    // 사람: 맞는 순간 공이 손보다 앞(네트 쪽)이면 짧게, 뒤면 깊게(조이스틱과 상관없음). 손 바로 위 = 약 5.4 m. CPU는 스스로 고른 방향
    let depth = isH ? clamp(5.4 - 3.3 * clamp((p.hitR || 0) / 0.62, -1, 1) + rnd(-0.35, 0.35), 1.9, 8.7) : fwd > 0 ? rnd(2.0, 3.6) : fwd < 0 ? rnd(7.2, 8.7) : rnd(4.5, 6.5);
    const whirl = !!b.whirl; b.whirl = false;
    let speed = (gq === 'PERFECT' ? 36 * R.smash : gq === 'GREAT' ? 33 : gq === 'GOOD' ? 28 : 18) * R.power * (wasQuick ? R.quickMul : 1); // 특성: 강타·번개 속공
    const bc = R.T.beast ? p.bc || 0 : 0; p.bc = 0;
    if (bc > 0) speed *= 1 + 0.25 * bc; // 비스트 스파이커: 게이지 비례
    if (skillOn(g, p.side, 'fury') && P(g, p.side, p.role).sk === 'fury') speed *= 1.08; // 투지
    if (whirl && gq !== 'BAD') speed *= 1.1;
    // CPU(실력 높을수록): 상대 수비수가 없는 곳으로
    if (g.human[ti(p.side)] !== p.role && gq !== 'BAD' && rand() < clamp((aiLv(g, p) - 0.55) * 1.6, 0, 0.92)) depth = clamp(gapDepth(g, -p.side, 1.8, 8.7) + rnd(-0.3, 0.3), 1.8, 8.7);
    if (gq !== 'BAD' && skl(g, p) > 0 && willBlock(g, p, depth) && rand() < skl(g, p)) for (const d of [7.2, 8, 8.7]) if (d > depth && !willBlock(g, p, d)) { depth = d; break; } // 판단력: 블로커 손 위로 넘어가게 깊게
    if (R.T.coldwind && g.human[ti(p.side)] !== p.role && p.sk === 'typhoon' && p.skT > 0 && p.aimD == null) { p.aimN = rand() < BOT_AIM ? 3 : 2 + Math.floor(rand() * 3); p.aimD = CW_X(p.aimN); } // 봇 서사라: 태풍 중엔 칼바람 목표 점(코트 안 2~4번째)
    let cwB = 1, cwP = 1, cw4 = false; if (p.aimD != null) { if (gq !== 'BAD') { cw4 = (p.aimN || 0) >= 4 && !!cardL(g, p.side, 's26'); depth = p.aimD; if (!p.rw) cwP = 1 + CW_POW * (noWind(g, p) ? 0.5 : 1) * clamp((p.aimN || 0) - 1, 0, 3); cwB = KMH_OF(R.sv[0] + CW_ATK * (noWind(g, p) ? 0.5 : 1) * (p.aimN || 0)) / KMH_OF(R.sv[0]); speed *= cwB; b.farT = (p.aimN || 0) >= 3; } p.aimD = null; p.aimN = 0; } // 칼바람 목표 점: 하나마다 이번 스파이크 공격력 +10
    if (R.T.zone && gq !== 'BAD' && g.human[ti(p.side)] === p.role) p.zIdx = relZone(g, p); // 사냥 구역(사람): 뛸 때 정해진(바닥에 비친) 구역으로
    if (R.T.zone && gq !== 'BAD' && p.zIdx == null) p.zIdx = clamp(Math.floor(depth / 3), 0, 2); // 미리 보기 없이 때리면 지금 방향으로 구역 결정
    if (R.T.zone && p.zIdx != null && gq !== 'BAD') depth = clamp(p.zIdx * 3 + rnd(0.7, 2.3), 1.6, 8.6); // 사냥 구역: 미리 보인 구역 안으로
    if (R.T.lineshot && !burn) depth = rnd(8.0, 8.7); // 라인 샷(클레르)
    if (gq === 'BAD') depth = rnd(1.5, 10.5);
    else if (burn) { depth = rnd(1.0, 2.2); ev(g, 'burn', b.x, b.y); } // 수직 스파이크: 네트 바로 뒤로 내리꽂음
    else if (R.T.helios) depth = b.y < C.NET_H ? rnd(9.4, 10.6) : clamp(3 + (b.y - 2.6) * 3.5, 3, 8.6) + rnd(-0.4, 0.4); // 헬리오스: 방향은 타점 높이로 자동(네트보다 낮으면 들려서 아웃)
    if (b.x * p.side < 0.13) b.x = p.side * 0.13; // 다이렉트: 네트 너머 공을 때림(궤적은 우리 쪽 네트 바로 위에서 시작)
    const hx = b.x, hy = b.y;
    const hiMul = p.y + R.reach - (p.rbN || 0) > 4.01 && gq !== 'BAD' && !R.typh ? 1.1 : 1; /* 도움닫기로 더 뛴 높이는 빼고 봄(도움닫기는 높이만 주고 공은 세지지 않게) */ // 높은 타점(태풍 중엔 겹치지 않음): 손끝 4 m 넘는 곳에서 때리면 공 속도 +10%(누구든)
    speed *= hiMul;
    b.ts = gq === 'PERFECT' ? 9 : gq === 'GREAT' ? 8 : gq === 'GOOD' ? 6 : 0; // 탑스핀
    if (R.T.darkcrow && gq !== 'BAD') for (const q of g.players) if (q.side === -p.side) q.crowT = 6; // 다크 크로우
    if (p.ctrC) { p.ctrC = false; p.cond = 0; p.condT = 0; } // 카운터 리시브 몰입은 스파이크 한 번까지
    // 네트를 넘는 궤적이 될 때까지 깊게(약하게)
    for (let i = 0; i < 8; i++) {
      const tx = -p.side * depth;
      const T = hyp(tx - hx, hy) / speed * 1.08;
      b.x = hx; b.y = hy; aim(b, tx, 0, T);
      const vmax = (R.T.beast ? beastKmh(R, bc) : R.T.thunder ? thunderKmh(R, p, gq) : R.maxKmh) * hiMul * cwB / 3.6 / C.SPEED, vnow = hyp(b.vx, b.vy);
      if (vnow > vmax) { speed *= vmax / vnow * 0.99; i--; if (speed < 5) break; continue; } // 등급 최대 속도를 넘지 않게(비스트는 게이지에 따라)
      if (crossY(hx, hy, b.vx, b.vy, b.ts) > C.NET_H + C.BR + 0.05) break;
      if (R.T.zone && p.zIdx != null) { const tx2 = -p.side * depth; b.x = hx; b.y = hy; aimOver(b, tx2, 0, hyp(tx2 - hx, hy) / speed * 1.08, 0.08); break; } // 사냥 구역: 떨어질 곳은 그대로, 네트를 넘는 궤적으로
      else if (depth < 8.2) depth = Math.min(8.4, depth + 0.8); else speed *= 0.9; // 코트 안 유지
    }
    let lastT = 0;
    // 파워 백어택: 어택 라인(3 m) 뒤에서 때리면 더 빠르게(같은 곳으로)
    const pb = R.T.powerback && Math.abs(hx) > 3 && gq !== 'BAD' ? R.TV.powerback : null;
    let extra = pb ? pb.v : 0, abX = 0; // abX: 심연의 토스로 붙는 속도(m/s) — 최고 속도 제한을 넘어서, 정해진 속도로 때리는 선수에게도 붙음
    let btW = 1; // 돌파로 늘어난 공의 위력 배율
    if (gq !== 'BAD' && BTX[p.cid]) {
      const lv = p.R0.bt, atk = R.sv[0];
      if (R.T.thunder) btW *= p.thFull ? pctUp(p.cid, 'th', lv) : p.y + R.reach < 4 ? pctUp(p.cid, 'spark', lv) : 1; // 니시카와: 천둥 스파이크 / 스파크(타점 4 m 미만)
      if (R.T.beast && bc > 0) btW *= 1 + (flatUp(p.cid, p.airD && p.airD !== front(p) ? 'bb' : 'bf', lv, atk) - 1) * bc; // 라울: 게이지 비례
      if (R.T.coldwind && p.cwUsed) btW *= flatUp(p.cid, 'cw', lv, atk); // 서사라: 칼바람
    }
    let cmpP = 0, cmpR = 0; // 나침반(아이리스): 공 속도·회전 보너스
    let moonK = 1, helLv = 0, heliosVt = 0, heliosPierce = false; // 헬리오스: 정해진 공 속도(가이드선 위치로)
    const v00 = hyp(b.vx, b.vy) * C.SPEED;
    if (R.T.pride && gq !== 'BAD') extra += v00 * Math.min(0.18, 0.045 * Math.max(0, Math.abs(hx) - 3)); // 프라이드: 멀리서 때릴수록
    const chem = !!b.chemArm && gq !== 'BAD'; b.chemArm = false;
    if (chem) { extra += v00 * 0.12; ev(g, 'chem', hx, hy); } // 화학 반응
    if (R.T.parry) p.parry = 0; // 패링: 쌓인 힘을 이번 공격에 씀
    // 로우 스트라이크: 손끝 타점 2.6 m 이하면 +10%, 0.1 m 높을수록 0.75%씩 줄어 약 3.93 m부터 0
    if (R.T.lowstrike && gq !== 'BAD') { const hh = p.y + R.reach, bon = clamp(0.1 - Math.max(0, hh - 2.6) * 0.075, 0, 0.1); extra += hyp(b.vx, b.vy) * C.SPEED * bon; }
    if (gq !== 'BAD') {
      if (spdIn > 0) extra += v00 * 0.15 * clamp((spdIn - 5) / 8, 0, 1); // 스피드 토스: 빨리 떨어지는 공일수록
      if (abyss > 0) { abX = v00 * (0.06 + (abyss - 0.06) * clamp((hy / hyp(depth + Math.abs(hx), hy) - 0.42) / 0.45, 0, 1)); ev(g, 'abyssHit', hx, hy, Math.round(abX / v00 * 1000) / 10); } // 심연의 토스: 기본 +6%, 수직에 가깝게 내리꽂을수록 더(약 25도 아래 = +6% … 60도 = 최대)
      if (skillOn(g, p.side, 'fullmoon') && Math.abs(hx) >= 3) { extra += v00 * 0.12; moonK = 1.12; } // 만월(셀레네): 백어택
      if (cloudIn) extra += v00 * (shockIn ? 0.3 : 0.05); // 뇌운(정소희)
      if (spotIn) { extra += v00 * 0.45; ev(g, 'spotHit', hx, hy); } // 스포트라이트 토스를 때림
      if (R.T.helios) { // 헬리오스(루카스): 노란 선의 어느 곳에서 맞혔냐로 공 속도(120~220 km/h)
        const w = p.dive ? heliosW(heliosU(p, b)) : g.human[ti(p.side)] !== p.role && rand() < BOT_HEL ? Math.sqrt(0.35 + 0.65 * rand()) : -1; // CPU: 가끔 씀
        if (w >= 0) { btW *= 1 + (pctUp(p.cid, 'he', p.R0.bt) - 1) * w; heliosVt = heliosV(p, w) * (sunsIn ? 1.15 : 1); helLv = Math.min(10, heliosLv(w) + (sunsIn ? 3 : 0)); ev(g, 'helios', hx, hy, w >= 0.9 ? 1 : 0, Math.round(heliosKmh(w) * (sunsIn ? 1.15 : 1))); }
        if (p.dive) { p.dive = false; p.gMul = 1; p.vx = front(p) * 2.5; p.vy = Math.min(p.vy, 0); } // 때린 뒤엔 보통처럼 떨어짐
      }
      if (b.crt) { const e = (b.crt.t - b.crt.t0) / C.SPEED + (g.human[ti(p.side)] !== p.role ? rnd(-1, 1) * BOT_CRIT : 0); if (gq !== 'BAD' && Math.abs(e) <= CRIT_W) { cwP *= CRIT_K; ev(g, 'critHit', hx, hy); } } // 크리티컬 토스
      if (b.cmp) { // 나침반: 바늘 방향과 스파이크 각도가 맞을수록 빠르고 회전이 많음. 바늘마다 따로 적용
        const sa = Math.atan2(-b.vy, Math.abs(b.vx)); let best = 3;
        if (g.human[ti(p.side)] !== p.role) b.cmp.t += rnd(-1, 1) * clamp(0.36 - 0.12 * aiLv(g, p), 0.1, 0.34); // CPU: 사람처럼 타이밍이 조금씩 빗나감(실력이 좋을수록 덜)
        cmpS(b.cmp).forEach((z, j) => { const i = cmpGrade(z, sa); cmpP += CMP_G[i][1] * CMP_M[j]; cmpR += CMP_G[i][2] * CMP_M[j]; best = Math.min(best, i); });
        extra += v00 * cmpP; b.ts *= 1 + cmpR; ev(g, 'cmpHit', hx, hy, ['PERFECT', 'GOOD', 'FAIR', 'BAD'][best]);
        if (best === 0) { g.cmpN = g.cmpN || [0, 0]; g.cmpN[ti(p.side)]++; }
      }
      if (p.ctr) { p.ctr = 0; extra += v00 * 0.15; ev(g, 'counter', hx, hy); } // 역습(서강혁)
      if (R.T.sunspot && rand() < btx(p.cid, 'sun', p.R0.bt, 6) / 100) { extra += v00 * 0.3; ev(g, 'sunspot', hx, hy); } // 흑점 폭발
      if (R.T.dragon && p.kiShot != null) { // 청룡(류현): 게이지를 많이 쓸수록(남은 게 적을수록) 셈, 다 쓰면 관통
        const kk = kiF(p.cid, p.R0.bt, p.kiShot); p.kiShot = null;
        heliosVt = dragonV(p, kk); if (kk >= 0.95) heliosPierce = true; ev(g, 'dragon', hx, hy, kk >= 0.95 ? 1 : 0, Math.round(kk * 100)); // 공 속도: 게이지를 안 쓰면 170, 다 쓰면 240 km/h
      }

      if (R.T.icarus) { const hh = Math.min(hy, icTop(p)), prev = p.icMax || 3.0; if (hh > prev + 0.03) { p.icMax = hh; extra += v00 * 0.25; ev(g, 'icarus', hx, hy, '', Math.round(hh * 100) / 100); } } // 이카로스의 날개: 최고 타점 갱신
    }
    // 퍼스트 임팩트: 경기 첫 풀 게이지 스파이크는 공격력 200 기준 335~345 km/h(엘리오 토스 가속은 따로 더 붙음)(최고 속도 제한 250을 넘어서 더해짐 — 전엔 풀 게이지가 이미 250이라 티가 안 났음)
    let fiK = 0;
    if (R.T.firstimpact && bc >= 0.95 && gq !== 'BAD' && !p.fiDone) { if (cardL(g, p.side, 's25') && !p.fi1) p.fi1 = true; else p.fiDone = true; fiK = 1; ev(g, 'impact', b.x, b.y); }
    if (heliosVt > 0 && !R.T.beast && !R.T.thunder) heliosVt = heliosVt * (1 + cmpP) * moonK + abX / C.SPEED; // 루카스·류현
    const bv = bossV(p, gq); // 리그 보스: 정해진 속도로
    if (R.T.beast) heliosVt = ((fiK ? rnd(335, 345) * R.maxKmh / KMH_OF(200) : beastKmh(R, bc)) + extra * 3.6 + abX * 3.6) / 3.6 / C.SPEED; // 비스트(라울): 게이지로 정해진 속도 + 특성으로 붙는 속도
    if (R.T.thunder && gq !== 'BAD') heliosVt = (thunderKmh(R, p) * ({ PERFECT: 1, GREAT: 0.94, GOOD: 0.85 })[gq] + extra * 3.6) / 3.6 / C.SPEED + abX / C.SPEED; // 니시카와: 번개 점프와 보통 점프의 공 속도 차이가 그대로 나게(전엔 스윙 힘이 모자라 차이가 안 났음)
    if (bv > 0 || (heliosVt > 0 && (R.T.dragon || R.T.beast || R.T.thunder))) { // 류현·보스: 어디에 맞든 정해진 속도로 코트 안에(낮게 맞으면 회전을 더 걸어서)
      if (!(bv > 0) || !heliosVt) heliosVt = bv > 0 ? bv : heliosVt;
      b.x = hx; b.y = hy; if (fixedShot(b, p.side, heliosVt, clamp(depth, 1.5, 8.5), 160, 0.02, R.T.zone ? 1 : 0)) heliosVt = -1; // 찾음
      extra = 0;
    }
    if (heliosVt > 0 && gq !== 'BAD') { // 헬리오스: 속도를 그대로 맞춤(느리게도). 네트를 넘는 데 필요한 만큼 깊게(낮은 곳에서 때리면 길어져 아웃)
      const ax0 = Math.abs(hx), clr = C.NET_H + C.BR + 0.12, need = hy > clr + 0.05 ? clr * ax0 / (hy - clr) : 13;
      const dep = Math.min(13, Math.max(depth, need)), tx = -p.side * dep;
      let T = hyp(tx - hx, hy) / heliosVt;
      for (let i = 0; i < 8; i++) { b.x = hx; b.y = hy; aim(b, tx, 0, T); const vn = hyp(b.vx, b.vy); if (Math.abs(vn - heliosVt) < 0.05) break; T *= vn / heliosVt; }
      { const vn = hyp(b.vx, b.vy); if (!(vn > 0) || !Number.isFinite(vn) || Math.abs(vn - heliosVt) > 1) { const dl = hyp(tx - hx, hy) || 1; b.x = hx; b.y = hy; b.vx = (tx - hx) / dl * heliosVt; b.vy = -hy / dl * heliosVt; } } // 계산이 안 맞으면 곧게
      extra = 0;
    }
    extra = heliosVt ? 0 : extra + abX;
    if (extra > 0 || (extra < 0 && cmpP < 0)) {
      const v0 = hyp(b.vx, b.vy), tx = -p.side * depth, k2 = v0 / (v0 + extra / C.SPEED);
      const T0 = hyp(tx - hx, hy) / v0 * 1.08;
      b.x = hx; b.y = hy; aim(b, tx, 0, T0 * k2);
      if (crossY(hx, hy, b.vx, b.vy, b.ts) < C.NET_H + C.BR + 0.05) { b.x = hx; b.y = hy; aim(b, tx, 0, T0); } // 네트에 걸리면 원래대로
    }
    void lastT;
    b.pbFail = !!(pb && rand() < (pb.fail || 0));
    // 프론트 차징(관통) / 백차징(크게 튕김)
    b.pierce = !!(R.T.frontcharge && p.fwd && gq !== 'BAD'); // 블로킹 관통은 라울 프론트 차징만(루카스·류현은 슬라이딩만 튕김)
    b.hp = heliosPierce && gq !== 'BAD' ? 1 : R.typh && gq !== 'BAD' ? 3 : false; // 3: 서사라 태풍
    b.cmp = null; b.crt = null; b.fiP = !!fiK; // 퍼스트 임팩트: 순간적으로 공격력이 치솟는 판정 — 절대 방어만 빼고 누구의 블로킹이든 뚫음
    b.thP = R.T.dragon && heliosPierce && gq !== 'BAD' && rand() < RYU_PIERCE || p.aw && MATE[p.cid] && p.role === 0 && gq !== 'BAD' && rand() < AWK_PIERCE || !!(R.T.thunder && p.thFull && !p.bs && gq !== 'BAD') && rand() < TH_PIERCE || helLv > 0 && gq !== 'BAD' && rand() < HEL_PIERCE * helLv; // 루카스: 헬리오스 레벨만큼 // 니시카와: 번개 점프 스파이크는 일정 확률로 블로킹을 뚫음(리그 보스 제외)
    b.knock = !!(R.T.backcharge && gq !== 'BAD' && p.bwd);
    if (moonK > 1 && gq !== 'BAD' && cardL(g, p.side, 's171')) b.thP = true; // 달의 뒷면(셀레네 카드)
    b.slideP = cw4 || !!(R.T.thunder && p.thFull && !p.bs && gq !== 'BAD' && cardL(g, p.side, 's6')) /* 카드: 태풍의 눈 · 낙뢰 주의보 */ || !!fiK /* 퍼스트 임팩트: 슬라이딩으로도 못 받음 */ || !!(p.aw && MATE[p.cid] && p.role === 0 && gq !== 'BAD' && (!p.rw || p.bor === 46) /* 레이드: 류현의 능력을 빌린 랠리에만 */); // 각성한 백시우: 기본 스파이크를 슬라이딩으로 받을 수 없음. 니시카와: 스파이크는 슬라이딩으로 받을 수 있음(번개 서브만 관통 — serveHit의 noSlide)
    p.fwd = false; p.bwd = false;
    if (whirl && gq !== 'BAD') { b.ts += 5; b.whirlAtk = true; } else b.whirlAtk = false;
    if (R.T.blitz && gq !== 'BAD') { // 블릿츠 스핀(조민준): 남들과 똑같이 때리고, 타점에서 실제 떨어지는 곳까지 앞뒤 거리의 절반에서 아래로 확 꺾임
      const tt = 0.42 + 0.02 * p.R0.bt, f1 = -p.side, u0 = -b.x * f1; // 꺾이는 각도: 약 23도(5돌파 27도) 더 아래로
      let x = b.x, y = b.y, vx = b.vx, vy = b.vy, k = 1;
      for (let q = 0; q < 900 && y > 0.3; q++) {
        const m = clamp(-vy / Math.max(0.1, Math.abs(vx)), 0, 1); k = clamp((m + tt) / (1 - m * tt), 0.6, 1.5);
        if (x * f1 >= BLZ_X && x * f1 + u0 >= (y - C.BR) / k) break; // 여기서 꺾으면 지나온 거리 = 남은 거리. 네트는 넘은 뒤
        const sp = hyp(vx, vy); vx -= C.DRAG * sp * vx / 240; vy -= (C.G + b.ts + C.DRAG * sp * vy) / 240; x += vx / 240; y += vy / 240;
      }
      b.bend = { x: x * f1, k, on: 0, read: rand() < 0.8 ? 1 : 0 }; // k = 꺾인 뒤 기울기(최대 약 56도), read: 상대 봇이 꺾임을 읽음
    }
    b.spiked = gq !== 'BAD'; b.quickAtk = wasQuick; b.chemHit = chem; b.hitH = hy; b.hitX = Math.abs(hx);
    // 피뢰침(이오리): 타점 4 m 이상의 스파이크는 15% 확률로 힘이 전부 빠짐(시속 24 km·회전 0). 네트에 안 걸리는 가장 낮은 각도로, 그 속도로 못 넘으면 넘을 만큼만 빠르게
    const rod = gq !== 'BAD' && hy >= 4 && g.players.find((q) => q.side === -p.side && q.R0.T.rod), rodOn = !!rod && rand() < ROD_P;
    if (rodOn) { if (rod.R0.T.storage) rod.volt = Math.min(VOLT_N, (rod.volt || 0) + 2); // 피뢰침이 터지면 축전 +2
      for (const q of ['pierce', 'slideP', 'thP', 'fiP', 'hp', 'knock', 'whirl', 'whirlAtk', 'pbFail', 'chemHit', 'quickAtk']) b[q] = false; b.bend = null; b.ts = 0; b.spiked = false; b.feint = true;
      b.x = hx; b.y = hy; const f1 = -p.side; let ok = false;
      for (let v = 24 / 3.6 / C.SPEED; !ok && v < 30; v *= 1.04) for (let an = -30; an <= 60; an += 5) { const a = an * Math.PI / 180; if (crossY(hx, hy, f1 * Math.cos(a) * v, Math.sin(a) * v, 0) > C.NET_H + C.BR + 0.12) { b.vx = f1 * Math.cos(a) * v; b.vy = Math.sin(a) * v; ok = true; break; } }
    }
    // 접지(이오리): 켜져 있는 동안 상대의 타점 4 m 이상 스파이크는 위력 -20%(공 속도와 회전수를 모두 0.8배). 떨어질 곳은 그대로, 느려져서 네트에 걸리면 조금 더 깊게
    const gndOn = !rodOn && gq !== 'BAD' && hy >= 4 && skillOn(g, -p.side, 'ground');
    let spdK = rodOn || gq === 'BAD' ? 1 : (gndOn ? 0.8 : 1) * synK(g, p.side) * (p.cxV || 1) * (g.tire ? 1 + 0.08 * clamp((g.nx || 0) - 4, 0, 8) : 1); // 아레나: 네트를 4번 넘은 뒤로 한 번 넘을 때마다 스파이크 +8%(최대 +64%) // 접지 × 극상성
    { const Q = raidOf(g, p.side), v = hyp(b.vx, b.vy) * 3.6 * C.SPEED; if (Q && !fiK && gq !== 'BAD') { if (p.rw && Q.fast[p.cid]) spdK *= 1 + Q.fast[p.cid] * raidT(g); if (v * spdK > Q.kmh) spdK = Q.kmh / v; } } // 레이드 보스: 각성하면 점수에 따라 빨라지고, 퍼스트 임팩트만 빼고 상한(화면 300)까지만
    if (spdK !== 1) { const v1 = hyp(b.vx, b.vy) * spdK, ld = predict(b, C.BR), d0 = clamp(ld.t > 0 ? -p.side * ld.x : depth, 1.5, (ld.t > 0 ? -p.side * ld.x : depth) > C.HALF ? 14 : 8.6), ox = b.vx, oy = b.vy; let ok = false;
      /* 원래 아웃인 공(칼바람 5·6번째 점 등)은 코트 안으로 당겨 넣지 않음 */ for (let d = d0; !ok && d <= Math.max(8.9, d0 + 0.1); d += 0.3) { let T = hyp(d + Math.abs(hx), hy) / v1; for (let i = 0; i < 8; i++) { b.x = hx; b.y = hy; aim(b, -p.side * d, 0, T); const vn = hyp(b.vx, b.vy); if (Math.abs(vn - v1) < 0.05) break; T *= vn / v1; } ok = Math.abs(hyp(b.vx, b.vy) - v1) < 0.5 && crossY(hx, hy, b.vx, b.vy, b.ts) > C.NET_H + C.BR + 0.05; }
      if (!ok) { b.x = hx; b.y = hy; b.vx = ox; b.vy = oy; } }
    // 블릿츠 스핀(조민준): 회전이 엄청나게 빨라서 꺾임 → 약 1550 rpm(속도와 상관없음)
    setPower(b, hyp(b.vx, b.vy) * 3.6 * C.SPEED, b.bend ? 14 + 2.5 * p.R0.bt : b.ts / (1 + cmpR), b.bend ? (gq === 'PERFECT' ? 1550 : 1330) : 0);
    if (cmpR) { b.rpm = Math.round(b.rpm * (1 + cmpR)); b.pow = (b.kmh / POW_V + b.rpm / RPM_HI) / 2; }
    b.pow *= btW * cwP; if (rodOn) { b.rpm = 0; b.pow = b.kmh / POW_V / 2; }
    ev(g, 'pow', b.rpm, Math.round(b.pow * 100) / 100);
    b.zone = null; g.zone = null;
    if (rodOn) { p.preZ = null; p.preRed = null; p.zIdx = null; }
    if (R.T.zone && gq !== 'BAD' && !rodOn) { // 사냥 구역(라울): 떨어질 곳의 1/3 구역 표시 — 도움닫기 = 빨강(라울보다 공격력이 높은 선수만 블로킹), 제자리 = 보라(누구나 블로킹)
      const land = predict(b, C.BR), lx = land.t > 0 ? land.x : -p.side * depth;
      const ru = g.human[ti(p.side)] === p.role ? p.runUp : p.preRed != null ? p.preRed : rand() < BOT_RED; // CPU는 가끔 도움닫기
      b.zone = ru ? 'red' : 'purple'; g.zone = [-p.side, p.zIdx != null ? p.zIdx : clamp(Math.floor(Math.abs(lx) / 3), 0, 2), b.zone === 'red' ? 1 : 0];
      p.preZ = null; p.preRed = null; p.zIdx = null;
    }
    ev(g, 'spike', b.x, R.T.icarus ? Math.min(b.y, icTop(p)) : b.y, gq, Math.round(hyp(b.vx, b.vy) * 3.6 * C.SPEED)); // 제니: 타점은 지금 뛸 수 있는 최고 높이까지만(한 번에 크게 오르지 않게)
    if (rodOn) { ev(g, 'rod', b.x, b.y, R.T.thunder && p.thFull ? 'T' : '', g.players.indexOf(rod)); return; }
    if (R.T.gust) ev(g, 'saraHit', b.x, b.y, gq); // 서사라: 보라색 빛줄기 연출
    dscMark(g, p, sunByIn);
    b.shock = shockIn && gq !== 'BAD'; // 뇌운 + 번개 점프: 받은 선수 감전
    if (R.T.thunder && p.thFull && gq !== 'BAD') ev(g, 'thHit', b.x, b.y, gq); // 니시카와: 번개 점프 스파이크는 궤적을 따라 번개(연출만)
  }

  // 원(손·팔)과 공 충돌 — 반발계수 e, 물체 속도(ovx, ovy)
  function bounceCircle(b, cx, cy, r, e, ovx, ovy) {
    const dx = b.x - cx, dy = b.y - cy, d = hyp(dx, dy), rr = r + C.BR;
    if (d >= rr || d === 0) return false;
    const nx = dx / d, ny = dy / d;
    b.x = cx + nx * rr; b.y = cy + ny * rr;
    const rvx = b.vx - ovx, rvy = b.vy - ovy, vn = rvx * nx + rvy * ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
    return true;
  }
  // 선분과 공 충돌(몸·네트)
  function bounceSeg(b, x1, y1, x2, y2, r, e, ovx, ovy) {
    const vx = x2 - x1, vy = y2 - y1, L = vx * vx + vy * vy;
    let t = L ? ((b.x - x1) * vx + (b.y - y1) * vy) / L : 0;
    t = clamp(t, 0, 1);
    return bounceCircle(b, x1 + vx * t, y1 + vy * t, r, e, ovx, ovy);
  }

  // 온라인 지연 보정: 사람이 스윙을 누를 때 화면에 보이던 공(lag 틱 전)의 위치로 판정
  function ballSeen(g, p) {
    const L = p.lagTk | 0, bh = g.bh, b = g.ball;
    if (!L || !bh || bh.length < 2 * (L + 1)) return b;
    const i = bh.length - 2 * (L + 1); return { x: bh[i], y: bh[i + 1] };
  }
  // 스윙 중 공이 손에 가장 가까워진 순간(멀어지기 시작하거나 스윙 끝)에 타격
  function swingHit(p, d, k2) {
    const rg = (k2 || 1) * (p.R0.T.fang ? 0.85 : p.R0.T.lash ? 0.9 : p.R0.T.dragon ? 0.62 * 1.3 : 0.62); // 비스트 팽·템페스트 래시: 넓은 범위, 청룡(류현): 반지름 130%
    if (p.best == null || p.bestAct !== p.act) { p.best = 9; p.bestAct = p.act; }
    if (d < p.best) { p.best = d; return p.spikeT < 0.02 && d < rg; }
    return p.best < rg;
  }
  // 세터가 유저에게 첫 터치를 양보할지: 유저가 공 떨어질 곳에서 리시브 자세이거나, 몸을 날린 길 위에 떨어지거나, 블로킹 뒤 뜬 공 바로 옆에 있음
  // 공이 지금 길로 오면 리시브 자세인 q의 팔에 닿는지(contacts의 리시브 판정과 같은 범위)
  function willRecv(b, q) {
    const px = q.x + front(q) * 0.36, rr = q.R0.T.flower ? 0.75 : 0.6; if ((px - b.x) * b.vx < 0 && Math.abs(px - b.x) > rr) return false;
    let x = b.x, y = b.y, vx = b.vx, vy = b.vy; const h = 1 / 240, ts = b.ts || 0;
    for (let i = 0; i < 144 && y > C.BR; i++) { if (vy < 3 && hyp(x - px, (y - q.y - clamp(y - q.y, 0.3, 1.1)) * 1.5) < rr) return true; const sp = hyp(vx, vy); vx -= C.DRAG * sp * vx * h; vy -= (C.G + ts + C.DRAG * sp * vy) * h; x += vx * h; y += vy * h; }
    return false;
  }
  // 몸을 날린 선수와 날아오는 공을 한 걸음씩 미리 움직여 보고, 정말 손이나 몸에 닿는지(전엔 공이 떨어질 자리에 몸이 있는지만 봐서, 공을 마중 나가는 슬라이딩은 못 받는다고 잘못 판단하고 동료가 먼저 손댔음)
  function slideWill(b, q) {
    let x = b.x, y = b.y, vx = b.vx, vy = b.vy, px = q.x, t = q.t, sl = q.state === 'slide'; const h = 1 / 240, ts = b.ts || 0, d = q.slideDir;
    for (let i = 0; i < 200 && y > C.BR * 0.5; i++) {
      if (sl) { px += d * 12.5 * q.R.slideMul * pow12(Math.max(0.1, t / 0.45)) * h; t -= h; if (t <= 0) { sl = false; t = 0.45; } } else { t -= h; if (t < 0.25) return false; }
      const a = px - d * SL_BACK, e = px + d * SL_HAND; if (hyp(x - clamp(x, Math.min(a, e), Math.max(a, e)), y - 0.3) < 0.47) return true;
      const sp = hyp(vx, vy); vx -= C.DRAG * sp * vx * h; vy -= (C.G + ts + C.DRAG * sp * vy) * h; x += vx * h; y += vy * h;
    }
    return false;
  }
  // 사람이 날린 슬라이딩이 공에 닿을지: 공이 손 높이로 올 때까지 몸을 뻗고 있고, 그 길 위에 떨어짐
  function slideGets(g, q) {
    const b = g.ball, pr = predict(b, 0.3); if (!(pr.t > 0)) return true;
    if (b.noSlide && !teamHas(g, q.side, 'stillwater') && !(teamHas(g, q.side, 'insul') && !b.hp && !b.slideP)) return false;
    return slideWill(b, q);
  }
  function yieldTo(g, p) {
    const k = ti(p.side), b = g.ball, h = g.human[k]; if (h < 0 || h === p.role || g.state !== 'rally' || (b.lastSide === p.side && g.touches[k] > 0)) return false;
    const q = P(g, p.side, h); if (q.fell > 0) return false; const own = b.lastSide === p.side, pr = predict(b, q.state === 'slide' || q.state === 'down' ? 0.3 : 0.6); if (!(pr.t > 0) || b.y < (q.state === 'slide' ? 0.12 : 0.45)) return false;
    if (q.state === 'slide' || (q.state === 'down' && q.t > 0.25)) { // 슬라이딩이 리시브보다 우선: 공이 떨어질 때까지 손끝이 닿을 길 위면 동료는 손대지 않음(슬라이딩으로 못 받는 번개 서브는 제외)
      if (b.noSlide && !teamHas(g, p.side, 'stillwater') && !(teamHas(g, p.side, 'insul') && !b.hp && !b.slideP)) return false; // 절연 장갑(이오리)이 있으면 번개 서브도 슬라이딩으로 받으므로 양보
      return slideWill(b, q);
    }
    if (q.state === 'recv' && willRecv(b, q)) return true; // 사람이 리시브 자세로 받을 공이면 윙·미들도 비켜 줌(전엔 앞에 선 동료 몸에 먼저 맞았음)
    if (p.role !== 2) return false;
    if (q.state === 'recv') return Math.abs(q.x + front(q) * 0.36 - pr.x) < 0.7;
    return own && q.state === 'run' && Math.abs(q.x - pr.x) < 1.2;
  }
  // 동시 터치: 세터가 첫 공에 닿는 순간 리시브·슬라이딩 중인 동료도 (3틱·1.2 m 안에) 닿을 공이면, 동료의 터치만 진짜로 치고 세터의 터치는 없던 것으로(세터는 그대로 토스할 수 있음)
  const SIM_N = 3, SIM_D = 1.2;
  function simTouch(g, st, x, y, vx, vy) {
    const b = g.ball, k = ti(st.side); if (st.role !== 2 || b.lastSide === st.side && g.touches[k] > 0) return null;
    const v = hyp(vx, vy) || 1;
    for (const q of g.players) {
      if (q === st || q.side !== st.side || q.hitCd > 0 || q.fell > 0 || q.out || q.zap && q.stunT > 0 || q.blocking || b.noSave && !b.saveOK && g.human[k] !== q.role) continue;
      if (g.hole && q.side < 0 && q.role !== g.hole.role && Math.abs(x - g.hole.x) < g.hole.r) continue;
      const sl = q.state === 'slide' || q.state === 'down' && q.t > 0.25; if (!sl && q.state !== 'recv') continue;
      for (let i = 0; i <= SIM_N; i++) {
        const u = Math.min(v * TICK * i, SIM_D), bx = x + vx / v * u, by = y + vy / v * u; if (i && by < 0.05 || bx * st.side <= -0.25) break;
        if (sl) {
          if (vy < 2 && slideHit(q, bx, by)) return { p: q, q: g.time - q.act < 0.35 ? 0.65 : 0.4, low: true };
        } else { const d = hyp(bx - (q.x + front(q) * 0.36), (by - (q.y + clamp(by - q.y, 0.3, 1.1))) * 1.5);
          if (vy < 3 && d < (q.R0.T.flower ? 0.75 : 0.6)) return { p: q, q: clamp(1.05 - Math.max(0, d - 0.25) * 0.9 - Math.max(0, v - 22) * 0.02, 0.1, 1), low: false }; }
      }
    }
    return null;
  }
  // 슬라이딩 판정: 지금 몸이 있는 곳(발 쪽 0.1 m 뒤 ~ 앞으로 뻗은 손끝 1.1 m)만. 지나온 길에는 판정이 남지 않음. 사람·CPU 똑같음
  const SL_BACK = 0.1, SL_HAND = 1.1, slideHit = (p, x, y) => { const a = p.x - p.slideDir * SL_BACK, e = p.x + p.slideDir * SL_HAND; return hyp(x - clamp(x, Math.min(a, e), Math.max(a, e)), y - 0.3) < 0.5; };
  function contacts(g) {
    const b = g.ball; if (b.hang > 0 || g.sun || g.storm || g.sb) return; // 수비 실패한 그 틱 · 멈춘 태양
    if (b.eye && b.vy < 0 && b.y < 1.1) { const p = eyeMan(g); // 천둥: 그 자리에 있으면 반드시 받음
      if (p && !(p.hitCd > 0 || p.fell > 0 || p.stunT > 0) && eyeCatch(g, p)) { const low = p.state !== 'recv'; b.x = p.x + (low ? p.slideDir * 0.6 : front(p) * 0.3); b.y = Math.max(low ? 0.3 : 0.6, b.y); b.eye = 0; p.zoneSave = true; pass(g, p, low ? 0.65 : 0.85, low); p.zoneSave = false; ev(g, 'eyeSave', p.x, 0); return; } }
    // 사냥 구역: 사람이 구역 가운데 70% 안에서 리시브·슬라이딩을 눌러 두면, 공이 내려올 때 받은 것으로
    if (b.zone && g.zone && !g.zone[3] && g.zoneCatch != null && b.vy < 0 && b.y < 1.1 && b.lastSide === -g.players[g.zoneCatch].side) {
      const p = g.players[g.zoneCatch]; g.zoneCatch = null;
      b.x = p.x + front(p) * 0.3; b.y = Math.max(0.6, b.y); p.zoneSave = true;
      if (p.state !== 'slide' && p.state !== 'down') { p.state = 'recv'; p.t = 0.3; }
      pass(g, p, p.state === 'slide' || p.state === 'down' ? 0.65 : 0.8, p.state === 'slide' || p.state === 'down'); p.zoneSave = false;
      return;
    }
    for (const p of g.players) {
      if (p.hitCd > 0 || p.fell > 0 || p.out || p.zap && p.stunT > 0) continue;
      if (g.hunt && p !== g.players[g.hunt.pi] && p !== eyeMan(g)) continue; // 사냥터: 둘만
      if (b.eye && p.side !== b.lastSide && (!p.blocking || p !== eyeMan(g))) continue; // 천둥: 조작하는 선수만
      if (g.hole && p.side < 0 && p.role !== g.hole.role && p.state !== 'air' && Math.abs(b.x - g.hole.x) < g.hole.r) continue; // 스토리 빈자리: 그 위의 공은 조작하는 선수만 받을 수 있음(동료는 슬라이딩으로도 안 됨)
      const R = p.R, k = ti(p.side), f = front(p);
      if (b.noSave && !b.saveOK && g.human[k] !== p.role) continue;
 // 번개 서브는 슬라이딩으로 못 받음 // CPU는 수비 실패·킬블록 공을 웬만하면 못 받음
      // 같은 사람이 연속으로 공을 건드리지 않음(사람도 마찬가지: 내가 받은 공에 스윙하면 헛스윙이 되고 세터가 그대로 토스. 전엔 더블 컨택으로 실점)
      if (ovrOf(b) && b.lastSide === p.side && b.ovr[0] >= 3) continue; // 우리가 세 번 치고 넘긴 공은 네트 위에 있어도 다시 못 건드림
      if (b.fromBlock && b.lastSide === p.side && g.time - (b.blkT || 0) < 0.25) continue; // 우리 블로킹에 맞은 공을 동료가 같은 순간에 또 치지 않게(두 번 닿은 것처럼 보였음)
      if (b.lastSide === p.side && b.lastT === g.players.indexOf(p)) continue; // 공이 네트를 넘으며 터치 수가 0이 된 뒤에도(전엔 네트 위에서 자기가 넘긴 공을 또 때릴 수 있었음)
      // 동료가 막 만진 공은 바로 건드리지 못함(붙어 서 있으면 거의 동시에 두 번 닿아 더블 컨택처럼 보였음). 속공은 짧게
      if (b.lastSide === p.side && g.touches[k] >= 1 && g.time - (b.tchT || 0) < (b.qset ? 0.1 : 0.2)) continue;
      // CPU는 이번 차례에 이미 만진 공을 다시 받지 않음(공격수가 때리는 것만 예외)
      if (b.lastSide === p.side && g.tmask && (g.tmask[ti(p.side)] >> p.role) & 1 && g.human[k] !== p.role && !(g.setFor[k] === p.role && p.state === 'air') && !(g.touches[k] === 2 && g.rescueR && g.rescueR[k] === p.role)) continue; // 공격이 안 된 공을 받으러 간 봇은 앞서 만졌어도 세 번째 터치로 넘김(전엔 자세만 잡고 안 받았음)
      if ((b.lastSide === p.side && g.touches[k] >= 3 || b.keep && b.keep[0] === p.side && (b.keep[1] >= 3 || b.keep[3] === g.players.indexOf(p))) && g.human[k] !== p.role) continue; // 4번째 터치 안 함
      const mySide = b.x * p.side > -0.25;
      if (g.human[k] >= 0 && g.human[k] !== p.role && !(p.state === 'air' && p.blocking) && yieldTo(g, p)) continue; // 유저가 첫 공을 받으려는 중이면 세터는 손대지 않음(바닥에 닿기 직전엔 살림)
      if (p.role !== 2 && g.human[k] !== p.role && b.lastSide === p.side && g.touches[k] === 1 && g.subSetter[k] < 0 && g.rescueR && g.rescueR[k] !== p.role && p.state !== 'air') continue; // 세터에게 가는 공을 지나가던 CPU가 건드리지 않음
      // 블로킹: 손끝~팔뚝(네트 위로 넘어감). 손끝에 스치면 원터치(느려지며 위로), 정면이면 킬 블록
      if (p.state === 'air' && p.blocking && p.y > 0.15 && !(b.fromServe && b.lastSide !== p.side)) { // 서브는 블로킹할 수 없음(상대가 한 번 받아야 블로킹 가능)
        const top = p.y + R.reach + 0.05, hx = p.x + f * 0.3;
        // 손끝~팔~어깨(팔 벽) + 몸통까지 막음. 빠른 공이 한 틱 사이에 지나가도 놓치지 않게 지난 위치→지금 위치 경로를 나눠서 검사
        const rr = 0.17 * p.R.wallMul + C.BR, rb = 0.16 + C.BR; // 특성: 철벽(팔만)
        const ax1 = hx, ay1 = top - 0.08, avx = -f * 0.08, avy = -0.8, aL = avx * avx + avy * avy;
        const abs0 = (absUp(g, p.side) || windUp(g, p.side)) && b.lastSide === -p.side, by1 = p.y + R.h * 0.82, by2 = abs0 ? 0 : p.y + R.h * 0.15; // 절대 방어 중: 발밑으로 빠지는 공도 막음(바닥까지)
        const ox = b.px != null ? b.px : b.x, oy = b.py != null ? b.py : b.y;
        let hitQ = null, segT = 0, sx = 0, sy = 0;
        const nS = abs0 ? Math.max(4, Math.ceil(hyp(b.x - ox, b.y - oy) / 0.2)) : 4;
        for (let s = 1; s <= nS && !hitQ; s++) {
          const u = s / nS, qx = ox + (b.x - ox) * u, qy = oy + (b.y - oy) * u;
          if (qx * p.side < 0 && qy < C.NET_H) continue; // 네트 너머에 있고 네트 위 끝보다 낮은 공: 네트에 가려져 손이 닿을 수 없음(전엔 네트를 뚫고 건드려 상대 터치 수가 0으로 돌아갔음)
          const t = clamp(((qx - ax1) * avx + (qy - ay1) * avy) / aL, 0, 1), cx = ax1 + avx * t, cy = ay1 + avy * t;
          if ((qx - cx) * (qx - cx) + (qy - cy) * (qy - cy) < rr * rr) { hitQ = [qx, qy]; segT = t; sx = cx; sy = cy; break; }
          const cy2 = clamp(qy, by2, by1); // 몸통(세로 선분)
          if ((qx - p.x) * (qx - p.x) + (qy - cy2) * (qy - cy2) < rb * rb) { hitQ = [qx, qy]; segT = 1; sx = p.x; sy = cy2; }
        }
        const ddx = hitQ ? hitQ[0] - sx : 0, dx0 = 0;
        const pierced = pierces(g, p);
        if (hitQ && b.lastSide !== p.side && !pierced && !(b.farT && p.tyJ != null && g.time - p.tyJ < 1)) { // 태풍에 맞춰 일찍 뜬 CPU 블로커: 3·4번째 점으로 멀리 때린 공은 손 위로 넘어감
          // 공이 원래 가던 길로 갔을 때 팔·몸 속으로 얼마나 들어갔을지: 공 중심이 팔 안으로 들어가면(공의 절반 이상이 닿음) 제대로 막은 것, 아니면 스친 것
          { let dm = 9; const v0 = hyp(b.vx, b.vy) || 1, ux = b.vx / v0, uy = b.vy / v0;
            for (let q = 0; q <= 12; q++) { const qx = hitQ[0] + ux * q * 0.05, qy = hitQ[1] + uy * q * 0.05, t = clamp(((qx - ax1) * avx + (qy - ay1) * avy) / aL, 0, 1), cy2 = clamp(qy, by2, by1);
              dm = Math.min(dm, hyp(qx - ax1 - avx * t, qy - ay1 - avy * t) - 0.17 * p.R.wallMul, hyp(qx - p.x, qy - cy2) - 0.16); }
            b.graze = dm > 0 && b.spiked ? b.kmh || 0 : 0; b.grazeP = b.pow || 0; b.blkK = b.spiked ? b.kmh || 0 : 0; }
          b.x = hitQ[0]; b.y = hitQ[1]; // 닿은 자리로
          const atkQ = b.lastSide && b.lastRole >= 0 ? P(g, b.lastSide, b.lastRole) : null; // 막힌 공격수
          // 공격(스파이크·페인트·서브)이 아닌 공(받거나 띄운 공)이 상대 블로커 손에 스친 것은 터치 수를 지우지 않음: 그 팀이 다시 만지면 이어서 셈
          const kp0 = b.lastSide === -p.side && !b.spiked && !b.feint && !b.fromServe && g.touches[ti(-p.side)] > 0 ? [-p.side, g.touches[ti(-p.side)], g.tmask[ti(-p.side)], b.lastT] : null;
          g.touches = [0, 0]; g.tmask = [0, 0]; g.firstR = [-1, -1]; b.chemArm = false; b.lastSide = p.side; b.lastRole = p.role; b.fromServe = false; b.ts = 0; b.float = false; b.lastT = -1; b.quickAtk = false;
          g.attacker = [-1, -1]; g.subSetter = [-1, -1]; g.setFor = [-1, -1];
          b.fromBlock = true; b.blkT = g.time; b.ovr = null; b.feint = false; b.keep = kp0; if (kp0) { g.touches[ti(-p.side)] = kp0[1]; g.tmask[ti(-p.side)] = kp0[2]; }
          p.hitCd = 0.35;
          const sp = hyp(b.vx, b.vy), wasSpike = b.spiked;
          b.spiked = false;
          // 절대방어 게이지: 우리 블로킹에 공이 닿을 때도 참
          for (const q of g.players) if (q.side === p.side && q.sk === 'absdef' && q.skT <= 0) q.cdT = Math.max(0, q.cdT - 2); // 우리 블로킹에 닿으면 절대방어 대기 -2초
          huntTouch(g, p); if (wasSpike && atkQ && atkQ.side !== p.side && p.R0.T.prey) atkQ.prey = Math.min(3, (atkQ.prey || 0) + 1); // 사냥감 표식
          if (wasSpike && p.R0.T.counter) p.ctr = 1; // 역습(서강혁): 다음 스파이크 강화
          const absdef = absUp(g, p.side); // 절대방어 발동 중: 블로킹에 닿는 공격은 항상 킬블록
          const ambushBall = !!b.ambush; b.ambush = false; b.chemHit = false; b.zone = null; g.zone = null; b.eye = 0;
          // 킬블록인지 원터치인지는 운이 아니라 타이밍과 맞은 자리: 딱 맞춰 뛰어서 손바닥·팔에 맞으면 킬블록, 빠르거나 늦으면 원터치, 손끝에 스치면 튕겨 나감
          const ux = b.vx / (sp || 1), uy = b.vy / (sp || 1), wx = -uy * Math.sign(ux || 1), wy = Math.abs(ux); // 진행 방향 · 그에 수직인 위쪽
          const gz = clamp((((b.x - ax1) * wx + (b.y - ay1) * wy) / rr + 0.6) / 1.6, 0, 0.97); // 손끝을 스친 정도(손가락 아래쪽, 손끝 중심에서 약 0.15 m 아래부터)
          const bW = BLK_W * (p.R0.T.moonshade && wasSpike && (b.hitX || 0) >= 3 ? 1.5 : 1) * (1 + cardV(g, p.side, 'wallx') / 100); // 달그림자(셀레네): 백어택은 킬블록 타이밍 1.5배
          const el = g.time - (p.blkJ == null ? -9 : p.blkJ) - (p.R.reach < 1 ? BLK_FAR : 0), voltHit = !!(p.R0.T.storage && p.volt >= (cardL(g, p.side, 's170') ? 2 : VOLT_N) && wasSpike && b.hitH >= 4 && gz <= 0.15), blkG = gz > 0.15 ? 'TIP' : voltHit ? 'PERFECT' /* 축전 방전: 손에 제대로 맞으면 킬블록 */ : p.R0.T.steady && atkQ && atkQ.side !== p.side && g.time - (atkQ.gustAt == null ? -9 : atkQ.gustAt) < 1.6 ? 'PERFECT' /* 부동심: 돌풍 공격은 손에 제대로 맞으면 늘 킬블록 */ : el > BLK_C + bW ? 'EARLY' : el < BLK_C - bW ? 'LATE' : 'PERFECT';
          if (voltHit) { p.volt = 0; ev(g, 'volt', b.x, b.y, '', g.players.indexOf(p)); } else if (wasSpike && p.R0.T.storage && b.hitH >= 4) p.volt = Math.min(VOLT_N, (p.volt || 0) + 1); // 축전(이오리): 모았다가 다음 블로킹에 방전
          const soft = !absdef && (ambushBall || !wasSpike || blkG !== 'PERFECT'); // 기습 공은 킬블록되지 않음(원터치까지만) · 페인트처럼 약한 공은 원터치
          const back = () => { // 들어온 각도 그대로, 때린 속도 그대로 때린 쪽 코트에 꽂힘(떨어질 곳은 네트에서 1.5~8 m 안)
            b.x = -p.side * (C.BR + 0.02); b.y = Math.max(b.y, C.NET_H * 0.6);
            const d = clamp(b.y * Math.abs(ux) / Math.max(0.05, -uy), 1.5, 8), T = hyp(d, b.y) / Math.max(sp, 6);
            for (const q of ['pierce', 'slideP', 'thP', 'fiP', 'hp', 'knock', 'whirl', 'whirlAtk', 'pbFail']) b[q] = false; b.bend = null; b.hang = 0; b.slowY = 0; b.nearSet = false; // 때린 선수의 특수 효과는 떼고 속도·위력만
            b.vx = f * d / T; b.vy = -b.y / T + C.G * T / 2; };
          const mir = p.mir && wasSpike && gz <= 0.5; b.mirP = -1; b.mirS = 0; // 각성한 클레르(스토리): 손끝에 스친 것만 아니면 때린 속도 그대로 되돌려 줌
          if (wasSpike) ev(g, 'blk', b.x, b.y, soft && !mir ? blkG : 'PERFECT', g.players.indexOf(p));
          if (mir) { // 거울처럼 되돌려 줌 — 킬블록이 아니라 스파이크처럼 받을 수 있음
            back(); b.spiked = true; b.blockKill = false; b.noSave = false; b.saveOK = false; b.graze = 0; b.mirP = atkQ ? g.players.indexOf(atkQ) : -1; b.mirS = g.time;
            ev(g, 'mirror', b.x, b.y, Math.round(sp * 3.6 * C.SPEED)); return;
          }
          if (p.R0.T.armor) p.armor = Math.min(100, (p.armor || 0) + (soft ? 15 : 30)); // 갑옷: 블로킹에 닿을 때마다 에너지
          if (soft) {
            // 원터치: 손에 맞고 크게 튀어 올라 느려짐(우리 코트 쪽으로 넘어오거나 그 자리에 뜸)
            // 궤적은 어디에 맞았는지로 정해짐: 공이 손끝 위쪽을 스칠수록(gz 0→1) 원래 가던 길로 빠르게 튕겨 나가고(깊숙이·코트 밖으로도), 손바닥이면 네트 앞에 제각각으로 뜸
            if (p.R0.T.snare && wasSpike && gz > 0.15 && b.vx * f < 0) { // 덫(서강혁): 속도를 죽여 우리 코트 안쪽에 높이 띄움
              const tx = p.side * rnd(3, 6), vy = rnd(4.5, 6); b.vy = vy; b.vx = (tx - b.x) / ((vy + Math.sqrt(vy * vy + 2 * C.G * Math.max(0, b.y))) / C.G);
            } else if (gz > 0.15 && b.vx * f < 0) {
              const c1 = Math.sqrt(1 - gz * gz), L1 = 1 - gz, kp = sp * (0.3 + 0.45 * gz) * (p.R0.T.tide && wasSpike ? 0.75 : 1); // 인력(셀레네): 25% 느리게
              b.x = ax1 - ux * c1 * (rr + 0.01) + wx * gz * (rr + 0.01); b.y = ay1 - uy * c1 * (rr + 0.01) + wy * gz * (rr + 0.01);
              // 살짝 스칠수록 원래 가던 길 그대로(느려져서 받을 수 있음), 깊게 맞을수록 위로 뜸. 전엔 스치기만 해도 위로 튀어 거의 다 코트 밖으로 나갔음
              b.vx = (ux + wx * L1 * 0.5) * kp; b.vy = (uy + wy * L1 * 1.1) * kp + rnd(0.5, 1.5) * L1;
              const Tl = (b.vy + Math.sqrt(b.vy * b.vy + 2 * C.G * Math.max(0, b.y))) / C.G, xl = Math.abs(b.x + b.vx * Tl);
              if (xl > 8.8 && rand() < 0.8) b.vx *= rnd(5, 8.6) / xl; // 멀리 나갈 공도 다섯 번 중 네 번은 코트 안에 떨어짐(가끔은 터치 아웃)
            } else {
              b.x = sx + Math.sign(ddx || -f) * (rr + 0.01);
              b.vx = -f * rnd(rand() < 0.06 ? -0.8 : 0.5, 3.4); b.vy = rnd(2.8, 6.4); // 때린 쪽으로 도로 떨어지는 건 드물게(같은 쪽이 끝없이 다시 때리던 것)
            }
            if (wasSpike) { const v2 = hyp(b.vx, b.vy) * 3.6 * C.SPEED, w2 = (v2 / POW_V + v2 / 210 * RPM_GEN * 0.55 / RPM_HI) / 2; b.grazeP = w2; b.blkK = v2; if (b.graze) b.graze = v2; } // 받을 때 깎이는 체력은 블로킹에 맞고 난 뒤의 속도·위력(회전은 죽음)으로
            ev(g, 'soft', b.x, b.y);
          } else {
            // 킬 블록: 상대 코트로 그대로 튕겨 냄
            back(); b.blockKill = true; b.noSave = true; b.saveOK = !absdef && rand() < 0.12; // 킬블록: 스파이크의 속도·위력 그대로 반사되어 웬만하면 못 받음(12%만 살림, 그때 체력은 스파이크만큼 깎임)
            ev(g, 'block', b.x, b.y); if (cardL(g, p.side, 'kill')) { g.cs[k].kn = 1; if (cardL(g, p.side, 'kill') >= 3) g.tstam[k] = Math.min(tmaxOf(g, k), g.tstam[k] + 20); }
            if (p.R0.T.aegis && teamHas(g, p.side, 'guardian')) { g.bubble = g.bubble || [false, false]; g.bubble[ti(p.side)] = true; const mu = g.players.find((z) => z.side === p.side && z.R0.T.guardian); ev(g, 'bubbleOn', mu.x, mu.y); } // 호신강기(한철): 무영의 보호막
            if (p.R0.T.syzygy) { const w = P(g, p.side, 0); if (w.sk && !(w.skT > 0) && !(skillT(w.sk).toggle) && w.sk !== 'awaken') w.cdT = Math.max(0, w.cdT - 3); if (w.flareN > 0) w.flareN = 0; } // 삭망(셀레네)
            if (atkQ && atkQ.side !== p.side) atkFail(g, atkQ); // 킬블록 당함 = 공격 실패
            if (rand() < 0.35) setCond(g, p, 1); // 정확한 블로킹 성공: 몰입
          }
          return;
        }
        void dx0;
      }
      // 스파이크: 스윙 중에 손 근처
      if (p.state === 'air' && p.spikeT > 0 && !p.spiked && (mySide || (b.lastSide === -p.side && !b.fromServe && b.y > C.NET_H + 0.15)) && !(g.spot && g.spot.side === p.side && !spotLit(g))) { // 스포트라이트 토스는 빛나기 전엔 못 때림
        if (p.dive) { if (heliosNear(p, b) < 0.75) { p.best = 0.1; spike(g, p, 0.1); return; } } // 헬리오스: 날아드는 동안 가이드선 위의 공은 무조건 맞힘
        else { const bs = ballSeen(g, p), d = hyp(bs.x - (p.x + f * 0.22), bs.y - (p.y + R.reach + 0.05)); p.hitR = (bs.x - (p.x + f * 0.22)) * f; // 맞는 순간 공이 손보다 얼마나 앞(네트 쪽)에 있나(m)
          if (swingHit(p, d, b.nearSet ? (b.lastSide === -p.side ? 0.5 : g.human[k] === p.role ? 1.25 : 1) : 1)) { spike(g, p, p.best); return; } } // 네트 바로 앞 토스(엘리오·제로)를 상대가 다이렉트로 칠 때는 범위 넓이 1/4(반지름 1/2), 우리 팀 사람이 칠 때는 1.25배
      }
      // 상대 스파이크는 몸을 뚫지 못함: 몸에 맞으면 튕김(첫 터치로 계산)
      if (b.spiked && b.lastSide !== p.side && !(b.mirS && b.fromBlock && b.mirP === g.players.indexOf(p) && g.time - b.mirS < 0.5) && b.x * p.side > 0.6 && !p.blocking && p.state !== 'recv' && p.state !== 'slide') {
        const hgt = R.h, bvx = b.vx, bvy = b.vy, bx0 = b.x, by0 = b.y;
        if (bounceSeg(b, p.x, p.y + hgt * 0.15, p.x + f * 0.05, p.y + hgt * 0.95, 0.17, 0.35, p.vx, p.vy)) {
          { const z = simTouch(g, p, bx0, by0, bvx, bvy); if (z) { b.x = bx0; b.y = by0; b.vx = bvx; b.vy = bvy; pass(g, z.p, z.q, z.low); return; } }
          { const h = g.human[k] >= 0 ? P(g, p.side, g.human[k]) : null; // 내가 몸을 날린 자리에 서 있던 동료의 몸에 먼저 맞은 공: 손끝 가까이(0.75 m)였으면 내 슬라이딩이 받은 것으로(전엔 그대로 튕겨 나가서 슬라이딩이 무시된 것처럼 보였음)
            if (h && h !== p && h.state === 'slide' && !(h.hitCd > 0)) { const a = h.x - h.slideDir * SL_BACK, e = h.x + h.slideDir * SL_HAND; if (hyp(b.x - clamp(b.x, Math.min(a, e), Math.max(a, e)), b.y - 0.3) < 0.75) { b.x = bx0; b.y = by0; b.vx = bvx; b.vy = bvy; pass(g, h, 0.5, true); return; } } }
          // 리시브·슬라이딩 없이 서 있다가 맞음: 못 받고 공이 그대로 튕겨 날아감(체력도 깎임). 슬라이딩 직후이거나 물방울(무영)이 있으면 받아 냄. 반드시 실패하는 공(퍼스트 임팩트·멈춘 태양)은 전과 같이 실패 처리
          if (b.fiP || b.sunF || (p.slideAt != null && g.time - p.slideAt < 0.9) || (g.bubble && g.bubble[k] && !p.R0.T.guardian)) { pass(g, p, 0.3, true); if (b.hang > 0) { b.vx = bvx; b.vy = bvy; } ev(g, 'body', b.x, b.y); return; }
          const bc = bodyCost(g, p);
          if (touch(g, p)) {
            g.tstam[k] = Math.max(0, g.tstam[k] - bc); slipOff(b, p, bvx, bvy); p.hitCd = Math.max(p.hitCd, 0.6);
            g.attacker[k] = -1;
            ev(g, 'body', b.x, b.y);
          }
          return;
        }
      }
      if (!mySide) continue;
      // 리시브: 앞쪽으로 모은 팔(플랫폼)
      if (p.state === 'recv') {
        const px = p.x + f * 0.36, py = p.y + clamp(b.y - p.y, 0.3, 1.1);
        const d = hyp(b.x - px, (b.y - py) * 1.5);
        if (d < (p.R0.T.flower ? 0.75 : 0.6) && b.vy < 3) {
          const sp = hyp(b.vx, b.vy);
          let q = 1.05 - Math.max(0, d - 0.25) * 0.9 - Math.max(0, sp - 22) * 0.02;
          const z = simTouch(g, p, b.x, b.y, b.vx, b.vy); if (z) { pass(g, z.p, z.q, z.low); return; }
          pass(g, p, clamp(q, 0.1, 1), false); return;
        }
      }
      // 슬라이딩 디그: 낮은 공을 손끝으로
      if (p.state === 'slide' || (p.state === 'down' && p.t > 0.25)) {
        if (slideHit(p, b.x, b.y) && b.vy < 2) {
          const dt = g.time - p.act;
          const z = simTouch(g, p, b.x, b.y, b.vx, b.vy); if (z) { pass(g, z.p, z.q, z.low); return; }
          pass(g, p, dt < 0.35 ? 0.65 : 0.4, true); return;
        }
      }
      // 세터 자동 토스
      const setterRole = g.subSetter[k] >= 0 ? g.subSetter[k] : 2;
      if (p.role === setterRole && g.touches[k] === 1 && b.lastSide === p.side && b.vy < 0 && !((g.tmask[k] >> p.role) & 1)) {
        if (CHARS[p.cid].foot) { if (p.state !== 'air' && p.state !== 'slide' && p.state !== 'down' && b.y > 0.15 && b.y < 0.9 && Math.abs(b.x - (p.x + f * 0.32)) < 0.6) { p.state = 'recv'; p.t = 0.35; p.bump = true; setBall(g, p); return; } continue; }
        const hx = p.x + f * 0.1, hy = p.y + R.reach + SET_UP; // 점프 토스: 뛰어올라 머리 위 높은 곳에서
        if (hyp(b.x - hx, b.y - hy) < 0.45) { setBall(g, p); return; }
        // 손 높이를 놓친 공: 언더(팔)로 토스
        if (g.human[k] !== p.role && (p.state === 'run' || p.state === 'land' || p.state === 'getup' || p.state === 'set') &&
            b.y > 0.12 && b.y < Math.max(1.1, R.reach) - 0.3 && Math.abs(b.x - (p.x + f * 0.3)) < 0.6) {
          p.state = 'recv'; p.t = 0.35; p.bump = true; setBall(g, p, true); return;
        }
      }
    }
  }

  // 비스트: 게이지 0이면 최대 시속 130 km, 가득이면 등급 최대(S+ 200 km)까지
  const beastKmh = (R, bc) => (155 + 60 * clamp(bc, 0, 1)) * R.maxKmh / KMH_OF(200); // 라울: 최대치 기준 게이지 0이면 155, 가득이면 220 km/h
  // 라이토: 이번 점프 손끝 높이가 번개 점프(4.3 m)에 가까울수록 빠르게 — 2.4 m면 최대 시속 140, 4.3 m면 등급 최대(200)
  // 라이토: 번개 구간에 가깝게 뛸수록 120→최고 속도(200). 구간 가장자리에서 게이지 0.25 이상 떨어지면 120(가까울수록 급하게 빨라짐), 모으지 않은 보통 점프는 퍼펙트 120 km/h(등급별로 낮아짐)
  // 라이토: 번개 점프(구간 안)가 뜨면 최고 속도(200), 안 뜨면 S- 선수 스파이크 수준(최고 165)
  const RYU_PIERCE = 0.3 /* 게이지를 95% 넘게 쓴 청룡이 블로킹을 뚫을 확률 */, RYU_ADD = 55; // 청룡(류현): 게이지를 다 쓰면 붙는 속도(170 → 225)
  const HEL_PIERCE = 0.06; // 루카스: 헬리오스 레벨 1마다 블로킹을 뚫을 확률(레벨 10 = 60%)
  const heliosLv = (w) => clamp(Math.ceil(w * 10 - 1e-9), 1, 10); // 헬리오스 레벨 1~10: 노란 선 양 끝 1 … 가운데 10
  const SARA_SLIDE = 0.6; // 서사라: 태풍 중 스파이크를 슬라이딩으로 받았을 때 튕길 확률
  const HP_SLIDE = 1; // 류현의 최고 스파이크를 슬라이딩으로 받았을 때 크게 튕길 확률
  const TH_PIERCE = 0.6; // 번개 점프 스파이크가 블로킹을 뚫을 확률
  const VOLT_N = 3; // 축전(이오리): 이만큼 다 모아야 방전(킬블록). 랠리마다 처음으로
  const ROD_P = 0.15; // 피뢰침(이오리) 확률
  const TH_PLUS = 20, TH_CAP = 240; // 번개 점프면 시속 20 km 더(최고 240)
  const thunderKmh = (R, p) => (p.thFull ? R.maxKmh + TH_PLUS * (p.thK || 1) : R.maxKmh); // 번개 점프면 +20 km/h(최대치 기준 170 → 190)
  // 빈 곳 찾기: 상대 코트(네트에서 lo~hi m)에서 상대 선수들(블로킹·공중 제외)과 가장 먼 곳
  function gapDepth(g, oppSide, lo, hi) {
    const def = g.players.filter((q) => q.side === oppSide && !(q.state === 'air' && q.blocking) && q.state !== 'blockCharge').map((q) => Math.abs(q.x));
    let best = (lo + hi) / 2, bd = -1;
    for (let x = lo; x <= hi + 1e-6; x += 0.25) { const d = def.length ? Math.min(...def.map((dx) => Math.abs(dx - x))) : 9; if (d > bd) { bd = d; best = x; } }
    return best;
  }
  const aiLv = (g, p) => (g.ailv ? g.ailv[ti(p.side)] : 0.8);
  const skl = (g, p) => (g.skill && g.human[ti(p.side)] !== p.role ? g.skill[ti(p.side)] || 0 : 0); // 판단력 0~1
  // 이 공을 서서 받으면 실패할 확률(pass와 같은 계산) / 슬라이딩으로 받으면 튕겨 나갈 확률
  function standFail(g, p) {
    const b = g.ball, k = ti(p.side); if (b.lastSide !== -p.side || b.fromBlock) return 0;
    const a = b.lastRole >= 0 ? P(g, -p.side, b.lastRole) : null;
    if (b.fromServe && cardL(g, p.side, 'srv') >= 3) return 0;
    if (b.fiP || b.sunF || b.chemHit || b.spiked && (b.whirlAtk || b.pbFail) || ((b.spiked || b.feint) && a && a.R0.T.tiger && g.mark[k] === p.role)) return 1;
    if (b.quickAtk || !(b.spiked || b.fromServe || b.feint)) return 0;
    const st = g.tstam[k], z = 1 - Math.min(1, st / 100); let pf = 0.75 * z * z;
    if (b.feint && st <= 50) pf = Math.max(pf, 0.8 * (50 - st) / 50);
    if (!b.feint && b.pow) pf = 1 - (1 - pf) * (1 - powFail(b.pow));
    return pf * failMul(p) * (solo(g, p) ? HL_FAIL : 1);
  }
  function slideFail(g, p) {
    const b = g.ball; if (b.lastSide !== -p.side || teamHas(g, p.side, 'stillwater')) return 0;
    return b.slideP || b.hybrid && b.fromServe || b.noSlide && !teamHas(g, p.side, 'insul') ? 1 : b.hp ? (b.hp === 3 ? SARA_SLIDE : HP_SLIDE) : 0;
  }
  // CPU 슬라이딩: 몸을 날리면 손끝이 e(T)까지 나감(1.1 m에서 시작). 공이 바닥에 닿을 때(ld) 손끝이 거기 있도록 날릴 때를 고름. 1 지금, 0 조금 기다림, -1 닿지 않음(너무 가깝거나 멂)
  function slideNow(p, ld) {
    const d = Math.abs(ld.x - p.x), u = clamp(ld.t / 0.45, 0, 1), e = 1.1 + 2.5 * p.R.slideMul * (1 - (1 - u) * (1 - u));
    return d < 0.7 || d > e + 0.4 ? -1 : d > e - 0.25 ? 1 : 0;
  }
  // 지금 이 깊이(네트에서 거리 m)로 때리면 떠 있는 상대 블로커에게 걸리는지
  function willBlock(g, p, depth) {
    const b = g.ball, D = Math.abs(b.x) + depth, v = Math.max(20, p.R.maxKmh / 3.6 / C.SPEED * 0.9);
    return g.players.some((q) => { if (q.side === p.side || q.state !== 'air' || !q.blocking) return false; const d = Math.abs(b.x) + Math.abs(q.x), t = d / v, y = b.y * (1 - d / D) + 0.3 * d * (1 - d / D) * 0.3, qy = Math.max(0, q.y + q.vy * t - 0.5 * C.G * t * t); return y < qy + q.R.reach + 0.2 && (absUp(g, q.side) || windUp(g, q.side) || y > qy + q.R.h * 0.15); });
  }
  function activateSkill(g, q) {
    if (!q.sk) return;
    const st = skillT(q.sk);
    if (st.toggle) { q.skT = q.skT > 0 ? 0 : 1; q.cdT = 0; if (q.skT > 0) ev(g, 'skill', q.x, q.y, q.sk, g.players.indexOf(q)); return; } // 켜기·끄기(해바라기)
    if (q.sk === 'overdrive') { // 게이지 30%부터, 모은 만큼 세고 오래
      const c = 1 - q.cdT / st.cd; if (q.skT > 0 || c < 0.299 || g.state !== 'rally') return;
      q.odC = c; q.skT = (3 + 7 * c) * cardDur(g, q); ev(g, 'skill', q.x, q.y, q.sk, g.players.indexOf(q)); return;
    }
    if (q.skT > 0 || q.cdT > 0) return;
    if (q.sk === 'awaken') return; // 저절로 발동(awakenStep)
    if (q.sk === 'myeol' && !g.players.some((z) => z.side === -q.side && z.fm > 0)) return; // 표식이 있어야 발동
    if (q.sk === 'flare' && !cardL(g, q.side, 's45')) q.flareN = (q.flareN || 0) + 1; // 플레어: 쓸 때마다 평소 능력치 감소
    if (q.sk === 'myeol') for (const z of g.players) if (z.side === -q.side && z.fm > 0) { z.fmT = 8; if (z.fm >= 2) z.stunT = 1.2; z.fm = 0; ev(g, 'mark', z.x, z.y); }
    if (q.sk === 'windless' && cardL(g, q.side, 's169')) for (const z of g.players) if (z.side === -q.side && z.sk && z.skT > 0 && !skillT(z.sk).toggle) { z.skT = 0; z.cdT = cdOf(z); } // 폭풍 뒤의 고요(카드). 각성한 레이드 서사라의 태풍은 안 꺼짐
    if (q.sk === 'gladius') { const k3 = ti(q.side); g.tstam[k3] = Math.min(g.tmax[k3], g.tstam[k3] + 30); }
    if (q.sk === 'cheer') { const k3 = ti(q.side); g.tstam[k3] = Math.min(g.tmax[k3], g.tstam[k3] + 30); }
    if (st.dur > 0) q.skT = cardDur(g, q) * (q.sk === 'painkiller' ? PK_DUR[q.R0.bt] : q.sk === 'imperial' ? IMP_DUR[q.R0.bt] : btx(q.cid, 'dur', q.R0.bt, st.dur)); else q.cdT = st.cd; // 돌파할수록 오래
    ev(g, 'skill', q.x, q.y, q.sk, g.players.indexOf(q));
  }
  // 각성(백시우+한결): 상대가 목표 점수의 절반(홀수면 +1의 절반)을 따면 게이지가 가득 차고, 다음 서브 준비 때 저절로 발동해서 경기가 끝날 때까지 유지
  const awkAt = (g, q) => (g.raid === 'siu' && q && q.side === 1 ? RAID.siu.at : Math.ceil((g.win || C.WIN) / 2));
  const awkG = (g, q) => clamp(g.score[ti(-q.side)] / awkAt(g, q), 0, 1);
  const awkPair = (g, side) => { if (g.noAwk) return null; const q = g.players.find((z) => z.side === side && z.R0.T.awaken), s = q && g.players.find((z) => z.side === side && z.cid === MATE[q.cid]); if (s) return [q, s]; const w = cardL(g, side, 's58') && g.players.find((z) => z.side === side && z.cid === 58); return w ? [null, w] : null; }; // [한결, 백시우]. 홀로서기 카드면 한결 자리가 비어 있을 수 있음
  // ---------- 레이드(테스트): 상대 팀(오른쪽)만 각성하는 보스전. 우리 점수가 오를수록 강해지고, 11점에서 최대(듀스에서는 더 안 세짐) ----------
  // 순서: 류현 → 루카스 → 서사라 → 니시카와 → 라울 → 백시우. 뒤로 갈수록 시작 난이도(b)·CPU 실력(ai)·판단력(sk)이 오름
  // 각성(우리 5점)한 윙의 능력(p.bor = 지금 쓰는 능력의 주인): 46 류현 승천 · 45 루카스 멈춘 태양 · 26 서사라 태풍 상시+순보 · 6 니시카와 천둥 따라가기 · 25 라울 떨어질 곳 숨김(화면) · 백시우는 랠리마다 하나씩 빌려 씀
  const raidBoss = (k, cid, ex) => Object.assign({ cid, at: 5, kmh: 450, fast: {}, b: [0.65, 0.55, 0.55, 0.6, 0.65, 1][k], // kmh: 공 속도 상한(실제 계산 속도. 화면 표시로 300, 퍼스트 임팩트는 예외) · fast: 각성한 뒤 스파이크 속도(11점에서 최대)
    grow: [38, 34, 22, 12], ai: [1.7 + 0.05 * k, 2.6 + 0.05 * k], sk: [0.6 + 0.04 * k, 1], up: [30, 15, 15, 12], team: [0, 25, 10, 0] }, ex); // 0점 → 11점: 능력치 추가 · CPU 실력 · 판단력 / 각성: 본인 · 팀 전체
  const RAID = { ryu: raidBoss(0, 46, { fast: { 46: 0.3 } }), lucas: raidBoss(1, 45), sara: raidBoss(2, 26), nishi: raidBoss(3, 6), raul: raidBoss(4, 25, { fast: { 25: 0.3 } }), siu: raidBoss(5, 58) };
  const raidOf = (g, side) => (g.raid && side === 1 ? RAID[g.raid] : null), raidT = (g) => { const b = RAID[g.raid].b; return clamp(b + (1 - b) * g.score[0] / 11, 0, 1); };
  const SUN_MIN = 0.3, SUN_MAX = 2.6, SUN_GLOW = 0.4, SUN_GY = 4.2, SUN_GK = 0.25; // 멈춘 태양(실제 초): 멈춤 0.3~2.6 + 빛남(타점 4.2 m에서 0.4, 1 m 높을 때마다 +0.25로 이어짐, 최소 0.2)
  const RAID_DEF = 220; // 레이드 상대 팀의 수비력 상한
  const BOR = [46, 45, 26, 6, 25];
  const eyeMan = (g) => (g.human[0] >= 0 ? P(g, -1, g.human[0]) : null);
  // 정해진 자리(네트에서 x m, 받을 수 있는 반폭 w)에 꽂음. kind 2 = 천둥(조작하는 선수만 만질 수 있음)
  function eyeFire(g, p, x, w, kind) { const b = g.ball, v0 = Math.max(20, hyp(b.vx, b.vy)); for (let k = 0; k < (kind === 2 ? 10 : 8); k++) if (aimLand(b, p, x, v0 * (1 - 0.08 * k), kind === 2 ? 10 : 16)) break; /* 천둥: 1번 자리(네트에서 1.5 m)에도 꼭 꽂히게 더 세게 휨 */ b.eye = kind; b.eyeX = x; b.eyeW = w; b.fiP = false; b.slideP = false; b.knock = false; b.noSlide = false; b.zone = null; g.zone = null; g.zoneCatch = null; }
  // 받을 수 있는지: 서서는 몸이 구역 안에 있어야 하고(팔만 걸치면 안 됨 — 구역 뒤를 따라다니기만 해도 다 받아졌음), 슬라이딩은 발끝부터 뻗은 손끝까지
  function eyeCatch(g, q) {
    const b = g.ball, x = b.eyeX, w = b.eyeW, a = -q.x; if (q.state === 'recv') return Math.abs(a - x) <= w;
    if (q.state !== 'slide' && !(q.state === 'down' && q.t > 0.25)) return false; const e = -(q.x + q.slideDir * SL_HAND), t = -(q.x - q.slideDir * SL_BACK); return Math.max(e, t) >= x - w && Math.min(e, t) <= x + w;
  }
  // ---------- 레이드 라울: 막을까 받을까 + 사냥터 ----------
  // 막을까 받을까: 토스가 오르는 순간 색과 떨어질 1/3 구역이 보임. 빨강 = 블로킹을 뚫음(뒤로 빠져서 받기), 보라 = 받으면 크게 튕김(네트로 붙어서 막기). 점수가 높을수록 도중에 색을 한 번 바꾸는 속임수
  // 사냥터: 토스마다 20%. 시간이 느려지며 포효 → 라울과 조작하는 선수 둘만 남아 다섯 번 연속으로 때림(간격 2 · 1.5 · 1 · 0.75초). 받으면 공이 라울에게 되돌아가고, 못 받으면 실점, 다 받으면 라울은 그 랠리 동안 기죽음. 받는 판정은 평소 라울 스파이크와 같음
  const HU_P = 0.2, HU_AT = [0, 2, 3.5, 4.5, 5.25], HU_LEAD = 2, HU_CUE = 0.5, HU_ROAR = 0.9, HU_SLOW = 0.25, HUE_SW = [0.9, 0.6]; // 실제 초: 때리는 때 · 때리기 얼마 전부터 떨어질 구역이 보이는지(2 = 받자마자) · 때리기 얼마 전에 '두웅' 소리가 시작되는지(소리 길이와 같음 — 뚝 끊기는 순간 때림. 다섯 번 모두 똑같이) · 포효 동안 느려지는 시간과 배율 · 색을 바꾸는 때(보라로·빨강으로, 때리기 몇 초 전)
  const hueMan = (g) => { const w = g.raid && P(g, 1, 0); return w && w.rw && w.bor === 25 ? w : null; };
  const pick3 = (not) => { const L = [0, 1, 2].filter((z) => z !== not); return L[Math.floor(rand() * L.length)]; };
  function hueSet(g) { // 토스가 오를 때
    const w = hueMan(g); g.hue = null; if (!w || g.state !== 'rally') return; const ax = attackX(g, w); if (!(ax.t > 0)) return;
    const r = rand() < 0.5 ? 1 : 0, sw = rand() < clamp(0.2 + 0.08 * (g.score[0] - 5), 0.2, 0.68);
    g.hue = { r, i: pick3(-1), sw: sw ? g.time + ax.t - HUE_SW[r ? 0 : 1] * C.SPEED : 0 };
    if (eyeMan(g) && !g.hunt && rand() < HU_P) { g.hue.r = 1; g.hue.sw = 0; g.hunt = { st: 0, t: 0, pi: g.players.indexOf(w), n: 0 }; ev(g, 'huntRoar', w.x, w.y); }
  }
  function hueStep(g) {
    const H = g.hue, b = g.ball; if (!H) return; if (g.state !== 'rally' || b.lastSide !== 1 || g.setFor[1] !== 0 || !hueMan(g)) { g.hue = null; if (g.zone && g.zone[3]) g.zone = null; if (g.hunt && !g.hunt.st) g.hunt = null; return; }
    if (H.sw && g.time >= H.sw) { H.sw = 0; H.r = 1 - H.r; ev(g, 'hueFlip', P(g, 1, 0).x, P(g, 1, 0).y, '', H.r); }
    const w = P(g, 1, 0); if (g.hunt && !g.hunt.st) { const t = attackX(g, w).t; if (t > 0 && t <= HU_CUE * C.SPEED) huntCue(g, 0); } w.preZ = H.i; w.preRed = !!H.r; w.bk = false; w.bkP = false; g.zone = [-1, H.i, H.r, 1];
  }
  function hueDress(p, r, i) { p.feint = false; p.bk = false; p.fwd = !!r; p.bwd = !r; p.preZ = i; p.preRed = !!r; p.zIdx = i; if (p.R0.T.beast) { p.bc = 1; p.airD = r ? front(p) : -front(p); } }
  // 공 빠르기와 위력은 때린 그대로 두고 떨어질 구역만 맞춤
  function hueAim(g, p, r, i, x) { const b = g.ball, v0 = hyp(b.vx, b.vy); if (x != null || !p.R0.T.zone) for (let k = 0; k < 8; k++) if (aimLand(b, p, x != null ? x : i * 3 + rnd(0.7, 2.3), v0 * (1 - 0.08 * k), 10)) break; b.pierce = !!r; b.knock = r ? false : 2; b.slideP = false; b.zone = r ? 'red' : 'purple'; g.zone = [-1, i, r]; g.zoneCatch = null; }
  function huntStart(g, p, d, dy) {
    const S = g.hunt, b = g.ball, X = [g.hue.i]; while (X.length < HU_AT.length) { const q = X[X.length - 1]; X.push(X.length >= 3 && q !== 1 ? 1 : pick3(q)); } /* 마지막 두 번은 바로 옆 구역으로만(끝에서 끝 6 m는 1초 안에 못 감) */
    Object.assign(S, { st: 1, t: 0, n: 0, X, d: d == null ? null : d, dy: dy == null ? null : dy, x: p.x, y: p.y, hx: b.x, hy: b.y, got: 0, bad: 0 }); g.hue = null; p.fiDone = true; huntFire(g);
  }
  function huntCue(g, n) { const S = g.hunt; if (S.cue === n) return; S.cue = n; const x = g.players[S.pi].x; ev(g, 'stomp', x, 0, '', S.pi); ev(g, 'fcJump', x, 0, '', S.pi); } // 때리기 직전 신호: '두웅' + 바닥 파형
  function huntFire(g) {
    const S = g.hunt, p = g.players[S.pi], b = g.ball; p.x = S.x; p.y = S.y; p.vx = p.vy = 0; p.state = 'air'; p.blocking = false; p.spiked = false; p.hitCd = 0; b.x = S.hx; b.y = S.hy; b.px = b.x; b.py = b.y; b.vx = b.vy = 0;
    hueDress(p, 1, S.X[S.n]); spike0(g, p, S.d == null ? undefined : S.d, S.dy == null ? undefined : S.dy); if (g.state !== 'rally') { g.hunt = null; return; }
    b.spiked = true; hueAim(g, p, 1, S.X[S.n], S.X[S.n] * 3 + 1.5); S.st = 1; S.got = 0; S.bad = 0; p.vx = p.vy = 0;
  }
  function huntStep(g, dt) {
    const S = g.hunt, b = g.ball, rt = dt / C.SPEED; S.t += rt;
    if (S.st === 1) {
      ballStep(g, dt, true); if (g.hunt !== S) return; if (g.state !== 'rally') { g.hunt = null; return; }
      if (S.got) { const nx = HU_AT[S.n + 1]; S.st = 2; S.t0 = S.t; S.D = Math.min(0.75, nx - S.t - 0.12); S.bx = b.x; S.by = b.y; S.n++; g.zone = null; b.zone = null; b.spiked = false; b.ts = 0; }
      else if (b.lastSide === -1 && !b.fromBlock) { S.bad += rt; if (S.bad > 0.5) { g.hunt = null; point(g, 1, '스파이크 득점'); } } // 몸에 맞고 튄 공·수비 실패
      return;
    }
    const u = clamp((S.t - S.t0) / S.D, 0, 1), hh = 2.4 * S.D / 0.75, ox = b.x, oy = b.y; b.x = S.bx + (S.hx - S.bx) * u; b.y = S.by + (S.hy - S.by) * u + 4 * hh * u * (1 - u); b.px = ox; b.py = oy; b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt;
    const nx = HU_AT[S.n]; if (S.t >= nx - HU_LEAD) { g.zone = [-1, S.X[S.n], 1, 1]; g.players[S.pi].spiked = false; } if (S.t >= nx - HU_CUE) huntCue(g, S.n); if (S.t >= nx) huntFire(g);
  }
  function huntEnd(g) { const S = g.hunt, p = g.players[S.pi]; g.hunt = null; g.zone = null; p.vx = p.vy = 0; p.spiked = true; setCond(g, p, -1, true); ev(g, 'huntEnd', p.x, p.y); } // 다섯 번을 다 받음
  // 순보(서사라): 공이 어디 있든 순식간에 그 앞으로 이동해 잠깐 멈췄다가 때림. 리시브가 떠오를 때 · 토스가 떠오를 때 · 토스가 내려올 때 중 하나라 블로킹 타이밍을 못 잡음. 서사라의 최고 타점보다 높은 공은 못 때림. 떨어질 곳은 표시하지 않음
  const SB_T = [0.4, 0.3], SB_LO = 3.4, SB_DIR = 0.5; // 멈춰 있는 시간(실제 초, 5점 → 11점) · 가장 낮은 타점(m) · 넘어온 공을 다이렉트로 때릴 확률
  const sbMan = (g) => { const w = g.raid && P(g, 1, 0); return w && w.rw && w.bor === 26 ? w : null; };
  function sbStep(g) { // 공을 보고 있다가 때가 되면 이동
    const w = sbMan(g), b = g.ball, pi = w ? g.players.indexOf(w) : -1, t = g.touches[1]; if (g.sb) return;
    if (w && g.state === 'rally' && b.lastSide === -1) { // 다이렉트: 우리가 그냥 넘긴 공(스파이크·페인트·서브·블로킹에 맞은 공은 빼고)이 넘어오면 확률적으로 바로 때림
      g.sbP = null; if (b.spiked || b.feint || b.fromServe || b.fromBlock || b.held || g.time - g.atkT1 < 1.5 && g.atkS1 === b.seq) return; /* atkT1: 빗맞은 스파이크도 공격이므로 맞받아치지 않음 */ const top = w.R.reach + w.R.jump + 0.04;
      if (!g.sbD || g.sbD.s !== b.seq) g.sbD = { s: b.seq, go: rand() < SB_DIR ? 1 : 0, k: rand() };
      if (!g.sbD.go || b.x < 0.3 || b.x > 8.6 || b.y > top || w.fell > 0 || w.stunT > 0 || w.lockT > 0) return;
      if (b.y > SB_LO + (top - SB_LO) * g.sbD.k && b.vy < 0 || b.y < 2.6) return; sbGo(g, w, pi); return;
    }
    if (!w || g.state !== 'rally' || b.lastSide !== 1 || t < 1 || t > 2) { g.sbP = null; return; }
    if (!g.sbP) { const u = rand(); g.sbP = { n: u < 0.4 ? 1 : 2, up: u < 0.7 ? 1 : 0, k: rand(), py: b.y }; }
    const Q = g.sbP, top = w.R.reach + w.R.jump + 0.04, y = SB_LO + (top - SB_LO) * Q.k, py = Q.py; Q.py = b.y;
    if (b.lastT === pi || w.fell > 0 || w.stunT > 0 || w.lockT > 0 || b.x < 0.3 || b.x > 8.6 || b.held || t < Q.n) return;
    if (t === 2 && g.setFor[1] !== 0) return; // 속공은 그대로
    if (b.vy > 0 ? !(Q.up && py < y && b.y >= y && b.y <= top) : !(t === 2 && b.y <= y && b.y > 2.6)) return;
    sbGo(g, w, pi);
  }
  function sbGo(g, w, pi) {
    const b = g.ball, x0 = w.x, y0 = w.y, u = clamp((g.score[0] - 5) / 6, 0, 1); w.x = Math.max(0.35, b.x + 0.22); w.y = Math.max(0, b.y - w.R.reach - 0.05); w.vx = w.vy = 0; w.state = 'air'; w.blocking = false; w.spiked = false; w.spikeT = 0; w.feint = false; w.hover = false; w.cwHold = false; w.cwUsed = false; w.act = g.time; w.gMul = 1; b.vx = b.vy = 0; b.slowY = 0;
    g.setFor[1] = 0; g.attacker[1] = 0; g.ctrl[1] = 0; g.sbP = null; g.sb = { pi, t: 0, T: SB_T[0] + (SB_T[1] - SB_T[0]) * u, late: [0, 1, 2].map(() => rnd(0.2, 0.55)) }; /* late: 상대 CPU마다 알아차리는 데 걸리는 시간(실제 초) */ ev(g, 'sunbo', x0, w.x, pi, [r2_(y0), r2_(w.y)]);
  }
  function sbHit(g, dt) {
    const S = g.sb, p = g.players[S.pi]; S.t += dt / C.SPEED; if (S.t < S.T) return; g.sb = null; p.feint = false; p.vx = p.vy = 0;
    if (p.R0.T.coldwind) { p.aimN = rand() < BOT_AIM ? 3 : 2; p.aimD = clamp(gapDepth(g, -1, 1.8, 8.7) + rnd(-0.3, 0.3), 1.8, 8.7); } // 수비가 가장 빈 곳으로
    spike0(g, p);
  }
  function raidRally(g) { // 랠리마다: 능력 상태를 처음으로
    const Q = RAID[g.raid], p = Q && g.players.find((z) => z.side === 1 && z.cid === Q.cid); g.sun = null; g.storm = null; g.sb = null; g.sbP = null; g.sbD = null; g.hue = null; g.hunt = null; if (!p || !p.rw) return;
    p.asc = 0; if (p.cid === 58) { const L = BOR.filter((c) => c !== p.bor); p.bor = L[Math.floor(rand() * L.length)]; } else p.bor = p.cid;
  }
  // 루카스(멈춘 태양): 토스를 받아 뛴 자리에서 공과 함께 공중에 멈췄다가, 타점이 높을수록 오래(sunGlowT) 궤적까지 빛나며 공으로 날아들어 그 궤적대로 때림. 서서 받으면 무조건 수비 실패(b.sunF)
  const sunGlowT = (y) => Math.max(0.2, SUN_GLOW + (y - SUN_GY) * SUN_GK);
  function sunHold(g, p, d, dy) {
    if (g.sunGo || !(p.rw && p.bor === 45) || g.state !== 'rally' || g.ball.lastSide !== p.side || g.touches[ti(p.side)] !== 2) return false;
    g.sun = { pi: g.players.indexOf(p), t: 0, T: rnd(SUN_MIN, SUN_MAX), d, dy: dy == null ? null : dy, on: 0, ev: [], path: [] }; g.ball.vx = g.ball.vy = 0; p.vx = p.vy = 0; p.feint = false; ev(g, 'sunHold', p.x, p.y); return true;
  }
  // 멈춘 태양이 떨어질 자리: 2번(3~6 m)·3번(6~9 m) 반반. 때린 속도는 그대로 두고 각도만 맞춤(네트를 넘지 못하면 회전으로 더 휘게)
  function sunAim(g, p) { const b = g.ball; aimLand(b, p, rand() < 0.5 ? rnd(3.9, 5.7) : rnd(6.4, 8.4), hyp(b.vx, b.vy)); }
  function aimLand(b, p, L, v, K) { // 네트에서 L m 떨어진 곳에 속도 v로 꽂히게. 되면 true
    const f = front(p), ts0 = b.ts || 0;
    const fly = (a, ts) => { let x = Math.abs(b.x), y = b.y, vx = v * Math.cos(a), vy = v * Math.sin(a), net = 9, tp = 9; const h = 1 / 480; for (let i = 0; i < 960 && y > C.BR; i++) { const sp = hyp(vx, vy); vx -= C.DRAG * sp * vx * h; vy -= (C.G + ts + C.DRAG * sp * vy) * h; const x1 = x - vx * h; if (x > 0 && x1 <= 0) net = y; x = x1; y += vy * h; if (K) tp = Math.min(tp, y < C.NET_H && x < 0 && x > -C.BR ? 0 : hyp(x, y - C.NET_H)); } return [-x, net, tp]; }; // tp: 네트 윗줄까지 가장 가까운 거리(가파르게 꺾이면 넘은 뒤에 스침)
    for (let k = 0; k < (K || 16); k++) { const ts = ts0 + k * (K === 10 ? 33 : 6); let lo = -1.3, hi = 0.35; for (let i = 0; i < (K === 10 ? 12 : 22); i++) { const m = (lo + hi) / 2; if (fly(m, ts)[0] < L) lo = m; else hi = m; } const q = fly(lo, ts); if (Math.abs(q[0] - L) < 0.3 && q[1] > C.NET_H + 0.2 && (!K || q[2] > 0.22)) { b.vx = f * v * Math.cos(lo); b.vy = v * Math.sin(lo); b.ts = ts; return true; } } return false;
  }
  function sunStep(g, dt) {
    const S = g.sun, p = g.players[S.pi], b = g.ball; S.t += dt / C.SPEED;
    if (!S.on && S.t >= S.T) { S.on = 1; S.gl = sunGlowT(b.y); p.feint = false; const n = g.events.length, x0 = p.x, y0 = p.y, hel = p.R0.T.helios && p.lowG && !p.dive;
      if (hel) { heliosStart(g, p); p.x = p.side * Math.max(0.55, Math.abs(b.x - front(p) * 0.22)); p.y = Math.max(0, b.y - p.R.reach - 0.05); } // 공에 닿을 자리에서 미리 때려 궤적을 정함
      g.sunGo = true; try { spike(g, p, S.d, S.dy == null ? undefined : S.dy); } finally { g.sunGo = false; }
      if (hel) { S.fly = [x0, y0, p.x, p.y, p.vx, p.vy, p.spikeT]; p.x = x0; p.y = y0; p.spiked = false; p.dive = true; } // 빛나는 동안 뛴 자리에서 공까지 날아듦
      S.ev = g.events.splice(n); // 때린 소리·표시는 공이 나갈 때 보냄
      if (g.state !== 'rally') { g.events.push(...S.ev); g.sun = null; return; } b.sunF = 1; sunAim(g, p);
      { let x = b.x, y = b.y, vx = b.vx, vy = b.vy; const h = 1 / 240; for (let i = 0; i < 240 && y > C.BR; i++) { if (i % 3 === 0) S.path.push([r2_(x), r2_(y)]); const sp = hyp(vx, vy); vx -= C.DRAG * sp * vx * h; vy -= (C.G + (b.ts || 0) + C.DRAG * sp * vy) * h; x += vx * h; y += vy * h; } S.path.push([r2_(x), C.BR]); }
      ev(g, 'sunGlow', p.x, p.y); return; }
    const F = S.fly; if (F) { const u = clamp((S.t - S.T) / S.gl, 0, 1), e = u * u; p.x = F[0] + (F[2] - F[0]) * e; p.y = F[1] + (F[3] - F[1]) * e; p.spikeT = 0.2; }
    if (S.on && S.t >= S.T + S.gl) { if (F) { p.x = F[2]; p.y = F[3]; p.vx = F[4]; p.vy = F[5]; p.spikeT = F[6]; p.spiked = true; p.dive = false; } g.events.push(...S.ev); g.sun = null; }
  }
  // 니시카와(천둥 따라가기): 때리는 순간 공이 멈추고, 우리 코트에 번개가 순서대로 꽂힘 → 어둠 → 천둥이 한 번 울릴 때마다 목표가 다음 자리로 → 언제 멈출지 모르고, 멈추면 마지막 자리에 꽂힘. 조작하는 선수만 받을 수 있음
  const SM_BEAT = 60 / 360, SM_GAP = 0.3, SM_END = 0.3, SM_SHOW = 0.2, SM_W = 0.9, SM_X = [1.5, 4.5, 7.5]; // 실제 초: 번개·천둥 한 박자(360 bpm) · 마지막 번개에서 첫 천둥까지 · 마지막 천둥에서 때릴 때까지(박자보다 길어서 끝난 걸 귀로 구분) · 마지막 번개가 보이는 시간 / 받을 수 있는 반폭(m)
  const stormLv = (g) => (g.score[0] >= 10 ? 5 : g.score[0] >= 8 ? 4 : 3); // 번개 자리 수
  const stormP = (g) => { const w = g.raid && P(g, 1, 0); return !!(w && w.rw && w.bor === 6 && eyeMan(g)); };
  function stormHold(g, p, d, dy) {
    if (g.smGo || !(p.rw && p.bor === 6) || g.state !== 'rally' || g.ball.lastSide !== p.side || g.touches[ti(p.side)] !== 2) return false; const q = eyeMan(g); if (!q) return false;
    const K = stormLv(g), X = [SM_X[Math.floor(rand() * 3)]]; while (X.length < K) { const L = SM_X.filter((x) => x !== X[X.length - 1]); X.push(L[Math.floor(rand() * 2)]); } // 1번·2번·3번 자리 한가운데로만. 같은 자리가 잇달아 나오진 않음
    const n = rand() < 0.12 ? 1 : 2 + Math.floor(rand() * (K - 1)), t0 = (K - 1) * SM_BEAT + SM_GAP;
    g.storm = { pi: g.players.indexOf(p), t: 0, X: X.map(r2_), n, t0, dk: (K - 1) * SM_BEAT + SM_SHOW, i: 0, j: 0, d, dy: dy == null ? null : dy }; g.ball.vx = g.ball.vy = 0; p.vx = p.vy = 0; p.feint = false; return true;
  }
  function stormStep(g, dt) {
    const S = g.storm, p = g.players[S.pi]; S.t += dt / C.SPEED;
    while (S.i < S.X.length && S.t >= S.i * SM_BEAT) { ev(g, 'stormMark', p.side * -S.X[S.i], 0, '', S.i); S.i++; }
    while (S.j < S.n && S.t >= S.t0 + S.j * SM_BEAT) { ev(g, 'stormBeat', 0, 0, '', S.j); S.j++; }
    if (S.t < S.t0 + (S.n - 1) * SM_BEAT + SM_END) return;
    g.storm = null; g.smGo = true; try { spike0(g, p, S.d, S.dy == null ? undefined : S.dy); } finally { g.smGo = false; }
    if (g.state === 'rally') { g.ball.spiked = true; eyeFire(g, p, S.X[S.n - 1], SM_W, 2); }
  }
  function raidStep(g) {
    const Q = raidOf(g, 1); if (!Q) return; const p = g.players.find((z) => z.side === 1 && z.cid === Q.cid);
    if (p && p.rw && p.cid === 26 && p.sk === 'typhoon') { p.skT = Math.max(p.skT, 9); p.cdT = 0; } // 서사라: 태풍이 꺼지지 않음
    if (g.state !== 'serve' || g.serveStage !== 0 || g.stateT < 0.25) return;
    const t = raidT(g); g.ailv = [g.ailv ? g.ailv[0] : 0.85, Q.ai[0] + (Q.ai[1] - Q.ai[0]) * t]; g.skill = [0, Q.sk[0] + (Q.sk[1] - Q.sk[0]) * t]; g.blkQ = [0, 0.5 + 0.5 * t];
    if (p && !p.rw && g.score[0] >= Q.at) { p.rw = true; raidRally(g); if (p.cid === 26) { p.skT = 9; ev(g, 'skill', p.x, p.y, p.sk, g.players.indexOf(p)); } } // 화면 연출·대사는 스토리와 같은 장치(lobby.js RAIDS의 on → story.js)가 맡음
  }
  function raidAdd(g, p, add) {
    const Q = raidOf(g, p.side); if (!Q) return; const t = raidT(g); add(...Q.grow.map((v) => Math.round(v * t)));
    if (p.rw) add(...Q.up); if (g.players.some((z) => z.side === 1 && z.rw)) add(...Q.team);
  }
  function awakenStep(g) {
    if (g.state !== 'serve' || g.serveStage !== 0 || g.stateT < 0.25) return false;
    for (const side of [-1, 1]) { const A = awkPair(g, side); if (!A || A[1].aw || awkG(g, A[0] || A[1]) < 1) continue;
      if (A[0]) A[0].aw = true; A[1].aw = true; g.awk = { t: 0, a: g.players.indexOf(A[0] || A[1]), b: g.players.indexOf(A[1]) }; ev(g, 'awaken', A[1].x, A[1].y, '', g.awk.b); return true; }
    return false;
  }
  // ---------- CPU의 액티브 스킬 판단 ----------
  // 「지금 필요한가」가 아니라 「곧 필요해지겠다」 싶은 때에 켬. 사람처럼 상황을 보고 잠깐 뒤(0.2~0.7초)에 누르고, 가끔은 그냥 넘어감
  // 돌려주는 값: 0 아직 아님, 1 켤 때, 2 급함(체력 바닥 등: 넘어가지 않음)
  function botSkillWant(g, p) {
    if (p.sk === 'awaken') return 0;
    if (g.state !== 'rally') return 0;
    const k = ti(p.side), ok = 1 - k, b = g.ball, st = g.tstam[k], mx = tmaxOf(g, k), miss = mx - st;
    const mine = b.lastSide === p.side, good = !b.noSave && !b.pbFail;
    const ourUp = mine && good && g.touches[k] >= 1 && g.touches[k] <= 2 && !b.spiked;           // 우리 팀이 받아서 공격을 만드는 중
    const first = ourUp && g.touches[k] === 1;                                                    // 받은 공이 세터에게 가는 중(토스 전)
    const oppJump = !mine && g.players.some((q) => q.side === -p.side && q.state === 'air' && !q.blocking); // 상대가 이미 뛰었으면 늦음
    const oppUp = !mine && !b.spiked && g.touches[ok] >= 1 && g.touches[ok] <= 2 && !oppJump;      // 상대가 받아서 공격을 만드는 중(곧 스파이크가 옴)
    const setter = first && b.lastRole !== p.role;                                                // 이번 토스를 내가 올릴 수 있음
    const lead = g.score[k] - g.score[ok], oppPoint = g.score[ok] >= (g.win || C.WIN) - 1;
    switch (p.sk) {
      case 'absdef': return oppUp ? 1 : 0;                                       // 상대 공격이 만들어질 때 미리(뛰는 걸 보고 맞춰 켜지 않음)
      case 'ground': return oppUp ? 1 : 0;
      case 'heavy': return ourUp ? 1 : 0; // 천근추(한철): 우리 공격을 만들 때
      case 'fullmoon': return ourUp ? 1 : 0; // 우리 공격을 만들 때
      case 'windless': return g.players.some((q) => q.side === -p.side && (q.sk === 'typhoon' && q.skT > 0 || oppUp && (q.R0.T.frontcharge || q.R0.T.firstimpact || q.R0.T.thunder))) ? 1 : 0; // 상대가 태풍을 켜거나, 블로킹을 뚫는 상대가 공격을 만들 때
      case 'second': return oppUp ? 1 : 0;                                       // 수비력: 상대 공격 앞
      case 'cheer': return miss < 30 ? 0 : st < mx * 0.35 ? 2 : st < mx * 0.6 && (oppUp || ourUp) ? 1 : 0; // 회복량이 버려지지 않고, 체력이 떨어졌을 때
      case 'gladius': return miss < 25 ? 0 : st < mx * 0.35 ? 2 : oppUp ? 1 : 0; // 회복 + 수비력
      case 'suntoss': return setter && p.role === 2 && !(g.raid && p.side === 1) ? 1 : 0;
      case 'raincloud': return setter && p.role === 2 ? 1 : 0;
      case 'spot': case 'imperial': case 'ambush': return setter ? 1 : 0;        // 토스·기습: 받은 공이 나에게 올 때
      case 'fury': case 'typhoon': case 'highlight': return first ? 1 : 0;       // 공격: 받은 직후, 토스가 올라가기 전에
      case 'flare': { const r0 = Math.min(5, p.flareN || 0); return first && b.lastRole !== p.role && (r0 >= 5 || lead < 4 || oppPoint) ? 1 : 0; } // 쓸 때마다 약해지므로 크게 이기고 있으면 아낌
      case 'painkiller': return ourUp || oppUp ? 1 : 0;                          // 오래가는 팀 강화: 랠리가 이어질 때
      case 'myeol': { let m = 0; for (const q of g.players) if (q.side === -p.side) m = Math.max(m, q.fm || 0); return m >= 2 && oppUp ? 1 : m >= 1 && oppUp && oppPoint ? 1 : 0; } // 표식 2개(잠깐 못 움직임)를 모아서 상대 공격 때
      case 'overdrive': { const c = 1 - p.cdT / skillT(p.sk).cd; return first && (c >= 0.8 || (c >= 0.5 && lead <= -3) || (c >= 0.299 && oppPoint)) ? 1 : 0; } // 모아서, 밀리면 일찍
    }
    return ourUp || oppUp ? 1 : 0;
  }
  function botSkill(g, p, rdt) {
    const w = botSkillWant(g, p);
    if (!w) { p.bsW = 0; return; }
    if (!p.bsW) { // 필요해진 순간: 누를 때까지 걸리는 시간과, 이번에 쓸지 정함(실력이 낮은 팀은 느리고 자주 놓침)
      const lv = clamp(aiLv(g, p), 0.3, 1.2), quick = p.sk === 'raincloud' || p.sk === 'suntoss' || p.sk === 'spot' || p.sk === 'imperial' || p.sk === 'ambush';
      p.bsW = 1; p.bsT = (quick ? 0.1 + rand() * 0.2 : 0.2 + rand() * 0.5) + Math.max(0, 1 - lv) * 0.2; p.bsGo = rand() < 0.65 + 0.25 * lv;
    }
    p.bsT -= rdt;
    if (p.bsT <= 0 && (p.bsGo || w === 2)) { p.bsW = 0; activateSkill(g, p); }
  }
  function point(g, winner, why) {
    const b = g.ball;
    g.scorer = b.lastSide === winner ? b.lastRole : -1;
    if (g.spot) spotFail(g);
    dscScore(g, winner);
    { // 컨디션: 서브 에이스(몰입 30%·흥분 20%), 득점(몰입 25%), 공격이 아웃(공격 실패)
      const q = b.lastSide && b.lastRole >= 0 ? P(g, b.lastSide, b.lastRole) : null, cr = g.rule && g.rule.cond ? 1.8 : 1; // 컨디션 확률 규칙
      if (q && q.side === winner && why === '서브 에이스') { const r = rand() / cr; if (r < 0.3) setCond(g, q, 1); else if (r < 0.5) setCond(g, q, 2); }
      else if (q && q.side === winner && (why === '스파이크 득점' || why === '득점') && rand() < 0.25 * cr) setCond(g, q, 1);
      else if (q && q.side === -winner && why === '아웃' && (b.spiked || b.feint) && !b.fromServe) atkFail(g, q);
      for (const q2 of g.players) { // 방심: 5랠리 이상 공을 안 만지면, 안 만질수록 확률 증가
        if (q2.tchd) { q2.idle = 0; continue; }
        q2.idle = (q2.idle || 0) + 1;
        const ys = teamHas(g, -q2.side, 'yunseok'), th = ys ? 3 : 5; // 마윤석: 상대 방심 확률 두 배(3랠리부터)
        if (q2.idle >= th && !(q2.condT > 0) && rand() < 0.1 * (q2.idle - th + 1) * (ys ? 2 : 1)) { setCond(g, q2, 3); q2.idle = 0; }
      }
      for (const q2 of g.players) { q2.lockT = 0; if (q2.condRally) { q2.cond = 0; q2.condT = 0; q2.condRally = false; } } // 록·'그 랠리 동안' 컨디션: 랠리가 끝나면 바로 풀림
    }
    g.score[ti(winner)]++; cardPoint(g, winner, why); for (const q of g.players) if (q.volt) q.volt = 0; // 축전: 랠리마다 처음으로
    { const loser = g.players.filter((q) => q.side === -winner), hp = loser.find((q) => q.R0.T.hope); // 희망의 빛(소담): 실점하면 가끔 팀 전원 몰입
      if (hp && rand() < 0.05 + 0.01 * hp.R0.bt) { for (const q of loser) if (!(q.condT > 0)) setCond(g, q, 1); ev(g, 'hope', hp.x, hp.y); } }
    for (const q of g.players) if (q.sk && !slowCd(q) && q.skT <= 0 && q.cdT > 0) q.cdT = Math.max(0, q.cdT - (q.side === winner ? 2 : 1)); // 점수 날 때도 충전(이긴 팀 2초, 진 팀 1초)
    const kw = ti(winner), kl = ti(-winner);
    for (const q of g.players) if (q.sk === 'overdrive' && q.skT <= 0) q.cdT = Math.max(0, q.cdT - 0.1 * skillT(q.sk).cd); // 오버드라이브: 랠리마다 10%
    g.lossRun = g.lossRun || [0, 0]; g.lossRun[kw] = 0; g.lossRun[kl]++;
    if (g.rule && g.rule.rotLoss && g.lossRun[kl] % 2 === 0) { const r = g.rot[kl]; g.rot[kl] = [r[2], r[0], r[1]]; } // 규칙: 2점 연속 잃을 때마다 그 팀 로테이션이 돎
    for (const q of g.players) if (q.R0.T.armor && q.side === -winner) q.armor = Math.max(0, (q.armor || 0) - 15); // 갑옷: 실점하면 조금 줄어듦
    // 연속 서브 에이스(강화·뛰어난 집중력)
    if (why === '서브 에이스') { g.aceRun[kl]++; if (teamHas(g, -winner, 'focus')) g.tmax[kl] += 10; } else g.aceRun = [0, 0];
    g.tstam[kw] = Math.min(g.tmax[kw], g.tstam[kw] + 30 * (teamHas(g, winner, 'recover') ? 1.25 : 1)); g.tstam[kl] = g.tmax[kl]; // 진 쪽은 항상 가득(빠른 회복은 이긴 쪽 회복량 +25%)
    g.slid = [false, false];
    // 사이드아웃: 서브권을 가져온 팀만 로테이션(네트 앞 → 맨 뒤로 가서 서브)
    if (winner !== g.serveSide) {
      const r = g.rot[ti(winner)];
      g.rot[ti(winner)] = [r[2], r[0], r[1]];
    }
    g.serveSide = winner; g.msg = why;
    g.state = 'point'; g.stateT = 0;
    ev(g, 'point', b.x, b.y, why);
    const a = g.score[0], c = g.score[1];
    if ((a >= (g.win || C.WIN) || c >= (g.win || C.WIN)) && Math.abs(a - c) >= 2) { g.state = 'over'; g.winner = a > c ? -1 : 1; }
  }

  function ballStep(g, dt, scoring) {
    const b = g.ball;
    if (b.held) return;
    b.hang = 0;
    const h = dt / C.SUB;
    if (b.float && b.fromServe && Math.sign(b.x) === -b.lastSide) { // 플로터: 회전이 없어 위아래로 흔들림
      b.fT = (b.fT || 0) - dt;
      if (b.fT <= 0) { b.fT = rnd(0.12, 0.26); b.fW = rnd(-FLOAT_WOB, FLOAT_WOB); if (b.flat == null) b.ts = 1.5 + b.fW; }
      b.fV = (b.fV || 0) + ((b.fW || 0) - (b.fV || 0)) * Math.min(1, dt * 7); // 흔들림도 부드럽게
    }
    if (flatIn(b)) b.ts = floatTs(-b.x * b.lastSide, b.flat) + (b.x * b.lastSide < 0 ? b.fV || 0 : 0);
    for (let i = 0; i < C.SUB; i++) {
      const px = b.x, py = b.y; b.px = px; b.py = py; // 블로킹 판정용(지난 위치)
      const sp = hyp(b.vx, b.vy);
      b.vx -= C.DRAG * sp * b.vx * h; b.vy -= (C.G + (b.ts || 0) + C.DRAG * sp * b.vy) * h;
      if (b.nearSet && b.vx * b.lastSide < 0 && b.x * b.lastSide < 0.24) b.vx = 0; // 네트 바로 앞 토스(엘리오·제로): 못 때려도 네트에 걸리지 않고 우리 코트로 곧게 떨어져서 동료가 살릴 수 있음
      if (b.slowY && b.vy < -SLOW_V && b.y < b.slowY + 0.3 && b.y > b.slowY - 0.25) b.vy = -SLOW_V; // 친절한 독재자: 최고 타점에서 0.7초
      b.x += b.vx * h; b.y += b.vy * h; if (b.cmp) b.cmp.t += h; if (b.crt) b.crt.t += h;
      if (b.bend && !b.bend.on && b.x * -b.lastSide >= b.bend.x) { // 블릿츠 스핀: 여기서 꺾임(속도는 그대로, 방향만 바닥으로)
        if (b.fromBlock || !b.spiked) b.bend = null;
        else { const v = hyp(b.vx, b.vy), dy = C.BR - b.y, dx = -b.lastSide * -dy / b.bend.k, d = hyp(dx, dy) || 1; b.vx = dx / d * v; b.vy = dy / d * v; b.bend.on = 1; if (scoring) ev(g, 'bend', b.x, b.y); }
      }
      // 네트(상단 테이프 + 그물)
      let netHit = false;
      if (bounceCircle(b, 0, C.NET_H, 0.03, 0.35, 0, 0)) netHit = true;
      else if (b.y > C.NET_LOW && b.y < C.NET_H && Math.abs(b.x) < C.BR) {
        b.x = sgn(px || -b.vx) * C.BR; b.vx = -b.vx * 0.15; b.vy *= 0.6; netHit = true;
      }
      if (netHit && scoring) {
        ev(g, 'net', b.x, b.y);
        if (b.fromServe && b.vx * b.lastSide >= 0) { point(g, -b.lastSide, '서브 네트'); return; }
      }
      if (scoring && (px < 0) !== (b.x < 0)) {
        g.nx = (g.nx || 0) + 1; if (py < C.NET_LOW) { point(g, b.lastSide ? -b.lastSide : -sgn(b.x), '네트 아래'); return; }
        // 터치 수는 상대가 만질 때까지 이어짐: 넘어간 공이 네트 테이프에 맞고 우리 쪽으로 되돌아오면 넘기기 전 터치 수로(전엔 네트 위를 스치기만 해도 0부터 다시 세어서 같은 팀이 네 번째·다섯 번째로 칠 수 있었음)
        if (b.lastSide && sgn(b.x) === -b.lastSide) { if (!ovrOf(b)) b.ovr = [g.touches[ti(b.lastSide)], (g.tmask || [0, 0])[ti(b.lastSide)], b.seq || 0]; g.touches = [0, 0]; g.tmask = [0, 0]; }
        else { const o = ovrOf(b); g.touches = [0, 0]; g.tmask = [0, 0]; if (o) { g.touches[ti(b.lastSide)] = o[0]; g.tmask[ti(b.lastSide)] = o[1]; b.ovr = null; } }
        g.attacker = [-1, -1]; g.subSetter = [-1, -1]; g.setFor = [-1, -1];
        for (const q of g.players) q.quickReq = false;
        g.slid = [false, false]; // 공이 넘어올 때마다 슬라이딩 기록 초기화
        g.tstam = g.tstam.map((v, i) => Math.min(tmaxOf(g, i), v + 1.5 * (teamHas(g, i ? 1 : -1, 'recover') ? 1.25 : 1)));
      }
      if (scoring && g.state === 'rally') contacts(g);
      if (g.sun || g.storm || g.hunt && g.hunt.got) return;
      if (g.state !== 'rally' && scoring) return;
      // 바닥
      if (b.y <= C.BR) {
        b.y = C.BR;
        if (scoring) {
          if (g.serveStage === 1 && g.state === 'serve') return;
          const lx = b.x;
          ev(g, 'floor', lx, 0);
          if (Math.abs(lx) > C.HALF + C.BR) point(g, b.lastSide ? -b.lastSide : -sgn(lx), '아웃');
          else point(g, -sgn(lx), b.fromServe ? '서브 에이스' : b.blockKill ? '블로킹' : b.spiked ? '스파이크 득점' : '득점');
          b.vy = Math.abs(b.vy) * 0.5; b.vx *= 0.6;
          return;
        }
        b.vy = Math.abs(b.vy) * 0.55; b.vx *= 0.75;
        if (b.vy < 0.4) b.vy = 0;
      }
      if (scoring && Math.abs(b.x) > 16.5) { point(g, b.lastSide ? -b.lastSide : -sgn(b.x), '아웃'); return; }
    }
  }

  // inputs: [왼쪽 팀 입력, 오른쪽 팀 입력]
  // ---------- 돌풍: 시간 정지 게이지 ----------
  // 돌풍: 점프를 누르는 순간 타점(공을 때릴 자리)으로 순간이동 → 시간 정지 + 게이지(바늘 0→1→0 왕복 0.7초)
  // → 떼는 순간 그 자리에서 점프해 정점에서 공을 만남. 빨간 구간(0.72~0.9)에서 떼면 완벽(최고 높이 + 폭풍전야), 아니면 조금 낮게
  const GUST_RED = [0.72, 0.9], GUST_CYCLE = 0.7, GUST_FALL_G = 1; // 낙하 중력 배율(1이면 보통 점프 내려올 때와 같음)
  // 대쉬는 앞(네트 쪽)으로만, 최대 코트 반의 반(4.5 m). 타점이 뒤면 대쉬 없이 그 자리에서 뜀
  const GUST_DASH_MAX = C.HALF / 2;
  const gustLim = (p, tx, x0) => { const d = (tx - x0) * front(p); return x0 + front(p) * clamp(d, 0, GUST_DASH_MAX); };
  function gustStart(g, p) {
    const pr = predict(g.ball, p.R.reach + p.R.jump - 0.05);
    const x0 = p.x, tx = gustLim(p, ownClamp(p.side, (pr.t > 0 ? pr.x : g.ball.x) - front(p) * 0.22), x0);
    p.gustX0 = x0; p.vx = 0; // 아주 빠르게 이동(시간이 멈춘 동안 0.12초에 걸쳐)
    g.freeze = { pi: g.players.indexOf(p), t: 0, x0, x1: tx }; p.gz = 0;
    ev(g, 'gustDash', x0, tx, g.players.indexOf(p));
  }
  // 봇 서사라가 이번 토스를 돌풍으로 때릴지(토스마다 한 번 정함)
  function botGust(g, p) {
    if (!p.R0.T.gust) return false;
    if (p.gSeq !== g.ball.seq) { p.gSeq = g.ball.seq; p.gUse = rand() < BOT_GUST_USE; }
    return p.gUse;
  }
  const GUST_BLK_READ = 0.2; // 심연의 탑 CPU가 돌풍을 읽었을 때 이륙까지(실제 초). 전엔 0.02라 뜨자마자 때려도 막혔음. 유저가 실제로 뜬 뒤 때리는 시간은 평균 0.33초(기록 682타)
  const GUST_BLK_TY = 0.75; // 태풍 중 돌풍에는 CPU 블로커가 이 확률로 바로 뜀: 네트 바로 앞(1·2번째 점)에 꽂는 공은 손에 걸리고, 먼 공(3·4번째)은 손 위로 넘어감(b.farT). 전엔 늘 늦게 떠서 바로 앞이 비어 제일 셌음. 레이드 서사라는 빼고
  const GUST_BLK_QUICK = 0.5, GUST_BLK_NORM = 0.4, GUST_BLK_K = C.SPEED * 0.974; // 서사라가 뜬 뒤 블로커 이륙까지(실제 초): 속공 0.5, 일반 0.4. K = 실제→게임 시간
  function gustLeap(g, p, serve) { // 떼는 순간: 최고점으로 순간이동, 바로 낙하 시작
    const z = p.gz || 0, perfect = z >= GUST_RED[0] && z <= GUST_RED[1];
    const dsh = !serve && p.gustX0 != null ? (p.x - p.gustX0) * front(p) : 0; if (!serve) runEv(g, p, dsh / RUN_D); // 돌진한 거리 = 도움닫기
    const h = p.R.jump * (perfect ? 1 : 0.88) + runBonus(dsh, RUN_GUST + cardRun(g, p));
    const dic = !serve && g.ball.slowY && g.human[ti(p.side)] === p.role ? slowAt(h + p.R.reach) : 0; if (dic) g.ball.slowY = dic;
    const pr = predict(g.ball, p.R.reach + h - 0.05);
    const gx0 = p.gustX0 != null ? p.gustX0 : p.x, tx = gustLim(p, ownClamp(p.side, (pr.t > 0 ? pr.x : g.ball.x) - front(p) * 0.22), gx0);
    const x0 = p.x, y0 = p.y; p.gustX0 = null;
    jump(p, 1, 0);
    p.rbN = runBonus(dsh, RUN_GUST + cardRun(g, p));
    if (dic) g.ball.slowY = dic; // 직접 조작: 친절한 독재자 토스가 실제로 뜬 손 높이(돌진 보너스 포함)에서 느려지게
    p.x = tx; p.y = h; p.vy = 0; p.vx = 0; p.gMul = GUST_FALL_G; p.gustFly = true; // 정점에서 속도 0으로 시작해 중력으로 떨어짐(조금 가볍게)
    p.gustAt = g.time; if (!serve) { const tyR = p.sk === 'typhoon' && p.skT > 0 && !p.rw && rand() < GUST_BLK_TY; g.gustBlk = { side: -p.side, t: g.time, ty: tyR, d: tyR ? 0.04 : teamHas(g, -p.side, 'steady') || g.blkQ && g.blkQ[ti(-p.side)] && rand() < g.blkQ[ti(-p.side)] ? GUST_BLK_READ * GUST_BLK_K : (g.ball.qset ? GUST_BLK_QUICK : GUST_BLK_NORM) * GUST_BLK_K }; } p.hangT = 0.2; // 정점으로 순간이동 → 0.2초 멈췄다가 떨어짐
    // 스윙은 공중에서 직접 눌러야 함(전엔 공이 손 근처면 저절로 때림)
    p.fwd = false; p.bc = 0; p.bChg = false;
    if (perfect && p.R0.T.stormeve) for (const q of g.players) if (q.side !== p.side) { q.calmT = btx(p.cid, 'evT', p.R0.bt, 1.13) * C.SPEED; q.calmK = 1 - btx(p.cid, 'evS', p.R0.bt, 67) / 100; }
    if (serve) g.serveStage = 2;
    ev(g, 'gust', x0, y0, perfect ? 'PERFECT' : 'GOOD', [p.x, p.y, g.players.indexOf(p)]);
  }
  // 고양이 나비: 기죽음 팀원이 있으면 달려가 몰입으로 바꿈, 없으면 코트를 어슬렁거림
  function catStep(g, dt) {
    if (!g.cat) return;
    for (let k = 0; k < 2; k++) {
      const c = g.cat[k]; if (!c) continue;
      const side = k ? 1 : -1, sad = g.players.filter((q) => q.side === side && q.cond === -1 && q.condT > 0);
      let tx;
      if (sad.length) {
        const q = sad.reduce((a, q2) => (Math.abs(q2.x - c.x) < Math.abs(a.x - c.x) ? q2 : a)); tx = q.x;
        if (Math.abs(q.x - c.x) < 0.5 && q.y < 1.2) { setCond(g, q, 1); ev(g, 'cat', q.x, 0, '', g.players.indexOf(q)); }
      } else {
        c.wt -= dt; if (c.wt <= 0) { c.tx = side * rnd(1.0, 8.5); c.wt = rnd(2, 5); }
        tx = c.tx;
      }
      const sp = sad.length ? 4.5 : 1.0, d = tx - c.x;
      if (Math.abs(d) > 0.05) { c.x += sgn(d) * Math.min(Math.abs(d), sp * dt); c.f = d > 0 ? 1 : -1; c.run = sad.length ? 2 : 1; } else c.run = 0;
    }
  }
  function step(g, inputs, dt) {
    RS = g; try { stepIn(g, inputs, dt); } finally { RS = null; }
  }
  function stepIn(g, inputs, dt) {
    dt *= C.SPEED;
    g.events = [];
    { const bb = g.ball, bh = g.bh || (g.bh = []); bh.push(bb.x, bb.y); if (bh.length > 80) bh.splice(0, 2); } // 공 위치 기록(온라인 지연 보정용, 틱마다)
    if (g.freeze && g.freeze.cw && !cwLive(g, g.players[g.freeze.pi])) { const p = g.players[g.freeze.pi]; g.freeze = null; p.cwHold = false; p.hover = false; p.aimOn = false; p.aimN = 0; } // 느려진 사이 점수가 나면 풀림
    if (g.freeze && g.freeze.cw) { // 칼바람: 스파이크를 누르고 있는 동안 게임 시간이 1/20로 흐름. 태풍 중이면 목표 점이 500 bpm으로 하나씩 멀어짐
      const fz = g.freeze, p = g.players[fz.pi], inp = (inputs && inputs[ti(p.side)]) || EMPTY; fz.t += dt / C.SPEED;
      if (p.aimOn) { p.aimN = Math.min(6, 1 + Math.floor(fz.t / 0.12)); p.aimX = -p.side * CW_X(p.aimN); }
      if (fz.bot ? fz.t >= 0.12 * (fz.bot - 1) + 0.08 : !inp.jh || fz.t >= CW_T) { g.freeze = null; p.cwHold = false; p.hover = false; p.aimD = p.aimOn ? Math.abs(p.aimX) : null; if (!p.aimOn) p.aimN = 0; p.aimOn = false; p.spikeT = 0.2; p.spikeDir = fz.bot ? 0 : (inp.r ? 1 : 0) - (inp.l ? 1 : 0); p.act = g.time; p.feint = false; p.moveDir = 0; return; }
      dt /= CW_SLOW; if (!fz.bot) { const kk = ti(p.side); inputs = [inputs && inputs[0], inputs && inputs[1]]; inputs[kk] = { l: inp.l, r: inp.r }; } // 다른 사람은 그대로 조작됨(느리게)
    }
    if (g.freeze && !g.freeze.cw) { // 돌풍 게이지 중: 모두 시간 정지(게이지만 움직임)
      const fz = g.freeze, p = g.players[fz.pi], k = ti(p.side), inp = (inputs && inputs[k]) || EMPTY;
      fz.t += dt / C.SPEED; const u = (fz.t % GUST_CYCLE) / (GUST_CYCLE / 2); p.gz = u <= 1 ? u : 2 - u;
      if (fz.x1 != null) { const kd = clamp(fz.t / 0.12, 0, 1); p.x = fz.x0 + (fz.x1 - fz.x0) * (1 - (1 - kd) * (1 - kd)); } // 돌진
      if (fz.bot) { if (fz.t >= fz.bot * GUST_CYCLE / 2) { p.gz = fz.bot; g.freeze = null; gustLeap(g, p); } } // 봇 서사라: 게이지가 목표까지 차면 뜀
      else if (!inp.jh || fz.t >= GUST_CYCLE / 2) { if (inp.jh) p.gz = 1; /* 끝까지 차면 저절로 뜀 */ else if (Number.isFinite(inp.gz)) p.gz = clamp(inp.gz, 0, 1); g.freeze = null; gustLeap(g, p, g.state === 'serve'); } // 온라인: 떼는 순간 화면에 보이던 게이지 값으로 판정
      if (fz.bot) { const o = 1 - k, a = inputs && inputs[o]; if (a && (a.rp || a.jp || a.sp)) { const bf = g.fzIn || (g.fzIn = [null, null]), z = bf[o] || (bf[o] = {}); for (const q of ['rp', 'jp', 'sp']) if (a[q]) z[q] = 1; } } // 멈춘 동안 상대가 누른 버튼은 풀리자마자 적용
      return;
    }
    if (g.fzIn) { inputs = [0, 1].map((i) => (g.fzIn[i] ? Object.assign({}, inputs && inputs[i], g.fzIn[i]) : inputs && inputs[i])); g.fzIn = null; }
    if (g.awk) { g.awk.t += dt / C.SPEED; if (g.awk.t >= AWK_T) g.awk = null; return; } // 각성 연출
    if (g.hunt && !g.hunt.st && g.state === 'rally') { g.hunt.t += dt / C.SPEED; if (g.hunt.t < HU_ROAR) dt *= HU_SLOW; } // 사냥터: 포효하는 동안 모두 느려짐
    g.stateT += dt; g.time += dt;
    // 경기 시작 전 카운트다운: 아무도 움직이지 않고 기다림
    if (g.state === 'ready') {
      if (g.stateT >= g.readyT) { g.state = 'serve'; g.stateT = 0; ev(g, 'start', 0, 0); }
      return;
    }
    if (g.hunt && g.state !== 'rally') g.hunt = null; if (g.raid) { raidStep(g); hueStep(g); sbStep(g); }
    if (awakenStep(g)) return;
    catStep(g, dt);
    if (g.state === 'over' || g.state === 'point') {
      ballStep(g, dt, false);
      for (const p of g.players) { tickTimers(p, dt); if (p.state === 'run') accelTo(p, 0, 30, dt); integratePlayer(g, p, dt); }
      if (g.state === 'point' && g.stateT > 1.2) resetRally(g);
      return;
    }
    if (g.cards) for (const k of [0, 1]) if (g.cards[k] && g.cards[k].tired >= 3 && g.tstam[k] <= 0.5 * tmaxOf(g, k)) g.tstam[k] += 2 * dt / C.SPEED; // 마지막 숨 3단계
    for (const side of [-1, 1]) {
      const k = ti(side);
      const ik = inputs[k];
      if (ik && g.human[k] >= 0) for (let r = 0; r < 3; r++) if (ik['k' + r]) activateSkill(g, P(g, side, r)); // 액티브 스킬 발동
      updateRoles(g, side);
      g.rescueR = g.rescueR || [-1, -1];
      { const nr = rescueRole(g, side); if (nr !== g.rescueR[k]) { g.rescueAt = g.rescueAt || [0, 0]; g.rescueAt[k] = g.time; } g.rescueR[k] = nr; }
      for (let r = 0; r < 3; r++) {
        const p = P(g, side, r);
        if (p.lockT > 0) p.lockT = Math.max(0, p.lockT - dt);
        if (p.calmT > 0) p.calmT = Math.max(0, p.calmT - dt);
        if (p.fmT > 0) p.fmT -= dt / C.SPEED; if (p.crowT > 0) p.crowT -= dt / C.SPEED; if (p.stunT > 0) p.stunT -= dt / C.SPEED; else p.zap = 0;
        const live = !(g.state === 'serve' && g.serveStage === 0); // 서브 대기 중엔 스킬·컨디션 시간이 흐르지 않음
        if (p.condT > 0 && live) { p.condT = Math.max(0, p.condT - dt / C.SPEED); if (p.condT <= 0) p.cond = 0; } // 컨디션 시간
        if (p.sk) { // 액티브 스킬 시간(실제 초): 지속 → 대기 → 사용 가능. CPU는 상황을 보고 발동(botSkill)
          const rdt = live ? dt / C.SPEED : 0;
          if (skillT(p.sk).toggle) { if (g.human[k] < 0 && p.skT <= 0) activateSkill(g, p); } // 켜고 끄는 스킬: 시간이 흐르지 않음(CPU는 켜 둠)
          else if (p.skT > 0) { p.skT -= rdt; if (p.skT <= 0) { p.skT = 0; p.cdT = cdOf(p); if (cardL(g, side, 'skillx')) p.tireT = 5; } }
          else if (p.cdT > 0 && p.sk !== 'overdrive') p.cdT = Math.max(0, p.cdT - rdt);
          else if (p.sk === 'hunt') activateSkill(g, p); // 수렵 개시: 다 차면 저절로
          else if (g.human[k] < 0 && !p.out) botSkill(g, p, rdt);
        }
        if (p.tireT > 0) p.tireT -= dt / C.SPEED;
        refreshR(g, p);
        tickTimers(p, dt);
        const isServerP = g.state === 'serve' && p === server(g);
        if ((g.sun || g.storm || g.sb) && (g.sun || g.storm || g.sb).pi === g.players.indexOf(p)) continue; // 멈춘 태양: 루카스는 공중에 멈춤
        if (g.hunt && g.hunt.st && g.hunt.pi === g.players.indexOf(p)) continue; // 사냥터: 라울은 타점에서 떨어지지 않음
        if (g.hunt && p !== g.players[g.hunt.pi] && p !== eyeMan(g)) applyInput(g, p, EMPTY, dt); // 사냥터: 나머지는 사라져 있음
        else if (g.mute && g.mute[g.players.indexOf(p)]) applyInput(g, p, EMPTY, dt); // 훈련(튜토리얼): 가만히 서 있는 선수
        else if (p.out && !isServerP) { const w = g.state === 'rally' && Math.abs(p.x) > 4.6 && p.state === 'run'; applyInput(g, p, w ? { l: side > 0 ? 1 : 0, r: side < 0 ? 1 : 0, sp: 0, rp: 0, rh: 0, jp: 0 } : EMPTY, dt); } // 스토리: 굳어서 아무것도 안 하는 동료. 서브를 넣은 뒤 코트에 들어올 때만 걸음
        else if (r === g.human[k]) applyInput(g, p, inputs[k] || EMPTY, dt);
        else if (g.sb && side === -1 && g.sb.t < g.sb.late[r] && (p.state === 'run' || p.state === 'blockCharge')) applyInput(g, p, { l: 0, r: 0, sp: 0, rp: 0, rh: p.state === 'blockCharge' ? 1 : 0, jp: 0 }, dt); // 순보: CPU 동료도 사람처럼 반응이 늦음
        else if ((g.sun || g.storm || g.sb) && r !== 2) applyInput(g, p, Object.assign(aiPlayer(g, p), { sp: 0 }), dt); // 멈춘 태양: 공이 나가기 전엔 몸을 날리지 않음
        else if (r !== 2 || isServerP || setterBlk(g, p) || (g.state === 'rally' && (g.ctrl[k] === 2 || g.rescueR[k] === 2 || (g.backup && g.backup[k] === 2)) && p.state !== 'set')) applyInput(g, p, aiPlayer(g, p), dt);
        else if (p.zap && p.stunT > 0) applyInput(g, p, EMPTY, dt);
        else if (recvHeld(g, p)) applyInput(g, p, { l: 0, r: 0, sp: 0, rp: 0, rh: 1, jp: 0 }, dt);
        else { const q = bodyReflex(g, p, readyStance(g, p, { l: 0, r: 0, sp: 0, rp: 0, rh: 0, jp: 0 })); if (q.rp || q.rh) applyInput(g, p, q, dt); else autoMove(g, p, dt); }
        integratePlayer(g, p, dt);
        if (p.thunder) { p.thunder = false; ev(g, 'thunder', p.x, p.y); }
      }
    }
    if (g.state === 'serve') {
      if (g.serveStage === 0) holdBall(g);
      else {
        const h = dt / C.SUB;
        for (let i = 0; i < C.SUB && g.state === 'serve'; i++) { ballStep(g, h, false); serveContact(g); }
        { const q = server(g); if (g.state === 'serve' && g.serveStage >= 1 && g.human[ti(q.side)] !== q.role && g.ball.vy < 0 && g.ball.y < 2.1) { q.best = 0.3; serveHit(g, q, 0.3); } } // 봇이 토스를 놓칠 뻔하면 그 자리에서 쳐 넘김(봇 서브 범실 없음)
        if (g.state === 'serve' && g.ball.y < Math.min(0.9, server(g).R.reach * 0.6) && g.ball.vy < 0) point(g, -g.serveSide, '서브 실패');
      }
      return;
    }
    if (g.hunt && g.hunt.st) { huntStep(g, dt); return; }
    if (g.sb) { sbHit(g, dt); return; } // 순보: 공도 멈춤
    if (g.storm) { stormStep(g, dt); return; } // 천둥 따라가기: 공이 멈춰 있음
    if (g.sun) { sunStep(g, dt); return; } // 멈춘 태양: 공도 멈춤
    ballStep(g, dt, true);
  }

  // ---------- CPU(선수 한 명씩) ----------
  // CPU는 리시브 자세를 잡으면(그리고 공을 받은 뒤에도) 최소 0.3초 그대로 있음: 순식간에 풀려 서서 받은 것처럼 보이던 문제
  const RV_HOLD = 0.3;
  // 느린 공(페인트·그냥 넘어온 공)을 맡은 CPU: 알아차린 뒤(0.12초)엔 굳어 있지 않고 떨어질 곳까지 한 번에 감
  const SLOW_RT = 0.12, slowRt = (p) => (p.R0.T.sunrecv ? 0.02 : SLOW_RT) * C.SPEED; // 뒤를 책임지는 미들(한라·한정온 등)은 바로 알아차림
  function slowGo(g, p) {
    const b = g.ball, k = ti(p.side), o = g.slowR && g.slowR[k], own = b.lastSide === p.side; if (g.state !== 'rally' || b.spiked || b.fromServe) return false;
    if (own ? !(g.rescueR && g.rescueR[k] === p.role) : !o || o.s !== b.seq || o.r !== p.role) return false; // 우리 쪽에 뜬 공(블로킹에 맞은 공 등)을 살리러 가는 사람도 같음
    if (!own && p.slG !== b.seq && g.time - (b.tchT || 0) < slowRt(p)) return false; // 이미 움직이기 시작했으면 끝까지 const pr = predict(b, 0.72); return Math.abs(ownClamp(p.side, pr.x - front(p) * 0.42) - p.x) > 0.35;
  }
  function recvHeld(g, p) {
    if (p.state === 'recv' && !p.bump && !(p.stunT > 0) && g.human[ti(p.side)] !== p.role && slowGo(g, p)) { p.rvOn = null; p.state = 'run'; return false; }
    if (p.state !== 'recv' || g.state !== 'rally' || p.bump || p.stunT > 0) { p.rvOn = null; return false; }
    if (p.rvOn == null) p.rvOn = g.time;
    return g.time - p.rvOn < RV_HOLD * C.SPEED;
  }
  // 상대가 공격하러 떠 있는 동안 미리 자세를 낮춤(공마다 한 번 정함). 담당이 아니어서 서 있기만 하던 세터 등
  function readyStance(g, p, inp) {
    const b = g.ball, o = -p.side; if (inp.sp || inp.jp || g.state !== 'rally' || p.y > 0 || p.lockT > 0 || (p.state !== 'run' && p.state !== 'recv') || Math.abs(p.x) < C.NEAR_NET || b.lastSide !== o || b.spiked || b.feint && g.time - (b.tchT || 0) >= slowRt(p) /* 페인트인 걸 알아차리면 자세를 풂 */ || b.feint && p.state === 'run' && g.slowR && g.slowR[ti(p.side)] && g.slowR[ti(p.side)].s === b.seq && g.slowR[ti(p.side)].r === p.role /* 이미 받으러 가는 중 */ || g.touches[ti(o)] < 2 || b.x * o < 0 || blkWait(g, p.side, p)) return inp;
    const a = g.players.find((q) => q.side === o && q.state === 'air' && !q.blocking && q.y > 0.3 && Math.abs(q.x - b.x) < 3); if (!a) return inp;
    if (p.rsSeq !== b.seq) { p.rsSeq = b.seq; p.rsOK = rand() < clamp(0.55 + 0.1 * (aiLv(g, p) - 1), 0.4, 0.75); }
    if (p.rsOK) { inp.l = inp.r = 0; if (p.state === 'run') inp.rp = 1; inp.rh = 1; }
    return inp;
  }
  // 몸으로 날아오는 상대 스파이크·서브: 담당이 아니어도 자세를 낮춰 팔을 내밂(서서 맞으면 공이 날아가므로). 머리 높이 공은 그대로 지나가 뒤 선수가 받음. 빠를수록 늦음: 공마다 한 번 정함
  function bodyReflex(g, p, inp) {
    const b = g.ball, side = p.side, f = -side;
    if (inp.sp || !b.spiked || b.lastSide !== -side || b.vx * side <= 3 || (p.state !== 'run' && !(p.state === 'recv' && ((p.rfSeq === b.seq && p.rfOK) || (p.rfSeq !== b.seq && p.rsOK)))) || p.lockT > 0 || (!b.fromServe && Math.abs(p.x) < C.NEAR_NET) || (b.noSave && !b.saveOK) || blkWait(g, side, p)) return inp;
    const t = (p.x + f * 0.1 - b.x) / b.vx, y = b.y + b.vy * t - 0.5 * (C.G + (b.ts || 0)) * t * t;
    if (t <= 0 || t > 0.3 || y < p.y - 0.1 || y > p.y + p.R.h + 0.4) return inp;
    if (p.rfSeq !== b.seq) { p.rfSeq = b.seq; p.rfOK = rand() < clamp(BODY_RF - Math.max(0, (b.kmh || 0) - 180) * 0.0025 + 0.06 * (aiLv(g, p) - 1), 0.5, 0.97); }
    if (p.rfOK) { inp.l = inp.r = inp.jp = 0; inp.rp = 1; inp.rh = 1; }
    return inp;
  }
  function aiPlayer(g, p, level) { if (recvHeld(g, p)) return { l: 0, r: 0, sp: 0, rp: 0, rh: 1, jp: 0 }; return bodyReflex(g, p, readyStance(g, p, aiMove(g, p, level))); }
  function aiMove(g, p, level) {
    level = level == null ? (g.ailv ? g.ailv[ti(p.side)] : 0.8) : level; // 리그: 팀별 CPU 실력
    const side = p.side, k = ti(side), b = g.ball, R = p.R, f = front(p);
    const inp = { l: 0, r: 0, sp: 0, rp: 0, rh: 0, jp: 0 };
    const moveTo = (tx, tol) => {
      const dx = tx - p.x, brake = (p.vx * p.vx) / (2 * R.acc) * (Math.sign(p.vx) === Math.sign(dx) ? 1 : 0);
      const stop = Math.max(tol || 0.1, R.speed * C.SPEED / 60) + brake;
      // 멈춰 있으면 목표가 조금 더 멀어질 때까지(+0.15 m) 기다림: 멈춤↔출발을 매 틱 반복하며 떠는 것 방지
      if (Math.abs(dx) <= stop + (Math.abs(p.vx) < 0.05 ? 0.15 : 0)) return;
      if (turnOK(g, p, sgn(dx))) { if (dx > 0) inp.r = 1; else inp.l = 1; }
    };
    const tUp = upT(p, R.jump + (p.rnSeq === b.seq && g.setFor[k] === p.role ? p.rnH || 0 : 0));
    const swing0 = () => {
      const la = 0.1, err = Math.max(0, (1 - level) * 0.5);
      const d = hyp(b.x + b.vx * la - (p.x + p.vx * la + f * 0.22), b.y + b.vy * la - (p.y + p.vy * la + R.reach + 0.05));
      if (d < 0.3 + err * rand()) {
        // 페인트: 보통 15%. 실력 높은 CPU는 상대 수비가 모두 뒤에 있을 때 노려서 페인트
        const oppFront = g.players.some((q) => q.side === -side && !(q.state === 'air' && q.blocking) && Math.abs(q.x) < 3.2);
        // 맹호(홍시)는 페인트를 자주(약 3번에 1번) 섞지만 스파이크가 기본. 같은 공격이 너무 이어지면 반대로
        let fp = p.R0.T.tiger ? (oppFront ? 0.25 : 0.38) : level > 0.9 && !oppFront ? 0.3 : 0.15;
        if ((p.feintRun || 0) >= 2) fp = 0.05; else if ((p.spikeRun || 0) >= 3 && p.R0.T.tiger) fp = 0.6;
        { const sk = skl(g, p); if (sk > 0 && g.state === 'rally' && willBlock(g, p, 6)) { const hard = absUp(g, -side); fp = Math.max(fp, sk * (hard ? 0.85 : willBlock(g, p, 8.6) ? 0.45 : 0.2)); if (!hard && (p.feintRun || 0) >= 2) fp = Math.min(fp, 0.15); } } // 판단력: 블로커에게 걸릴 공이면 넘겨 떨어뜨림
        if (p.parry > 0) fp = 0; // 패링 게이지가 있으면 페인트로 버리지 않고 힘껏 때림(이사벨)
        if (g.state === 'rally' && rand() < fp && !g.noFeint) { inp.rp = 1; p.feintRun = (p.feintRun || 0) + 1; p.spikeRun = 0; } else { inp.jp = 1; p.spikeRun = (p.spikeRun || 0) + 1; p.feintRun = 0; }
        const r = rand();
        if (r < 0.35) { if (f > 0) inp.r = 1; else inp.l = 1; } else if (r < 0.6) { if (f > 0) inp.l = 1; else inp.r = 1; }
      }
    };
    const swing = swing0;
    // 서브
    if (g.state === 'serve') {
      if (p !== server(g)) {
        if (p.side !== g.serveSide && g.serveStage >= 1 && p.state === 'run') moveTo(side * recvX(g, p)); // 서브 리시브 자리(로테이션 따라)
        return inp;
      }
      if (g.serveStage === 0) { if (g.stateT > 0.6) inp.jp = 1; return inp; }
      const sv = g.svNow >= 0 ? g.svNow : g.svt ? g.svt[k][p.role] : 2; // 이번에 실제로 넣는 서브 종류에 맞춰 움직임(전엔 설정값을 봐서 플로터인데 스파이크 서브처럼 뛰어 헛쳤음)
      if (sv === 0) { // 기본: 공이 손끝 높이로 내려올 때 스윙
        if (p.state === 'run' && b.vy < 0 && b.y < R.reach + 0.45 && !p.spiked && p.spikeT <= 0) swing();
        return inp;
      }
      if (sv === 1) {
        if (p.state === 'run') { const pr = predict(b, R.reach + R.jump * 0.5 - 0.05), tU = upT(p, R.jump * 0.5); if (pr.t > 0 && pr.t <= tU + 0.03) inp.jp = 1; }
        else if (p.state === 'air' && !p.spiked && p.spikeT <= 0) swing();
        return inp;
      }
      if (p.state === 'run') {
        const pr = predict(b, R.reach + R.jump - 0.05);
        if (pr.t > 0 && pr.t <= tUp + 0.03) inp.jp = 1;
      } else if (p.state === 'air' && !p.spiked && p.spikeT <= 0) swing();
      return inp;
    }
    if (g.state !== 'rally') return inp;
    // 서사라 돌풍 점프: 0.25초 뒤 블로커가 반드시 뜀(스파이크가 이미 지나갔어도)
    if (g.gustBlk && g.gustBlk.side === side) {
      const gb = g.gustBlk, dtb = g.time - gb.t;
      if (dtb > 1) g.gustBlk = null;
      else if (p.role === blockerOf(g, side) && !humanBlocks(g, side) && Math.abs(p.x) < C.NEAR_NET) {
        if (p.state === 'blockCharge') { inp.rh = dtb < gb.d ? 1 : 0; if (gb.ty) p.tyJ = g.time; if (!inp.rh) g.gustBlk = null; return inp; } // 이미 블로킹 준비 중이었어도 점프키 뗀 뒤 정해진 시간까지 기다렸다 뜀
        if (!gb.on && (p.state === 'run' || p.state === 'recv') && dtb >= gb.d - 0.06) { gb.on = true; p.state = 'blockCharge'; p.charge = 0; inp.rh = 1; inp.sp = 0; inp.rp = 0; return inp; } // 받기 자세였어도 블로킹으로 바꿔 뜀
        if (!gb.on && (p.state === 'run' || p.state === 'recv')) return inp; // 뜰 때까지 네트 앞에서 기다림
      }
    }
    const mine = b.lastSide === side, t = g.touches[k];
    const rescueMe = g.rescueR && g.rescueR[k] === p.role;
    // 공격
    if (mine && (g.attacker[k] === p.role || g.setFor[k] === p.role) && !rescueMe) {
      if (g.sbP && side === 1 && p === sbMan(g)) { if (p.state === 'run') moveTo(side * (HIT[0].x + 1.6)); return inp; } // 순보를 노리는 동안엔 뛰지 않고 기다림
      if (g.setFor[k] !== p.role) { const sn = p.role === 0 && P(g, side, 2).R0.T.snipe; moveTo(side * (sn ? SNIPE_X : p.rw && p.R0.T.pounce ? 4.4 /* 레이드 라울(각성): 토스 전에 미리 물러나 달릴 거리를 벌어 둠. 4.5 m를 넘으면 엘리오가 토스를 6 m 자리로 올려서 뒤에서 때리게 됨 */ : HIT[p.role].x + 1.6)); return inp; } // 세터가 저격이면 표식 아래에서 기다림
      const ax = attackX(g, p);
      if (p.state === 'run' && b.lastT !== g.players.indexOf(p) && ax.t > 0 && ax.t <= (botGust(g, p) ? (p.sk === 'typhoon' && p.skT > 0 ? 0.2 : 0.45) : tUp + 0.03 + (p.bkP && p.rnSeq === b.seq ? BK_EARLY : 0)) + (rand() - 0.5) * Math.max(0, 1 - level) * 0.15) inp.jp = 1;
      if (p.state === 'air' && !p.spiked && p.spikeT <= 0 && helBot(g, p) && !p.blocking && (p.lowG || p.frontJ)) { // 헬리오스: 공이 노란 선까지 내려오면 날아듦
        const gd = heliosGuide(p.cid, p.x, p.y, side), a = (b.x - gd.hx) * f / gd.cs, h = b.y + b.vy * Math.max(0, a) / HELIOS_V - (gd.hy - gd.sn * a);
        if (h < 0.12 && h > -0.6 && a > 0.1 && a < gd.L + 0.2) { inp.jp = 1; inp.hel = 1; return inp; }
        if (h >= 0.12) return inp;
      }
      const cwB = p.R0.T.coldwind && p.state === 'air' && !p.blocking && !p.spiked && p.spikeT <= 0 && p.gustFly && g.human[k] !== p.role, tyB = p.sk === 'typhoon' && p.skT > 0;
      if (cwB && !tyB && !p.cwUsed && p.vy <= 0) { const pr = predict(b, p.y + R.reach + 0.05); if (pr.t > 0.05 && pr.t < 0.9) { p.cwUsed = p.cwHold = p.hover = true; p.cwAt = g.time; } } // 봇 칼바람(평소): 서사라만 천천히 떨어지며 공을 기다림
      if (p.state === 'air' && !p.spiked && p.spikeT <= 0) swing();
      if (cwB && p.cwHold && !g.freeze && (inp.jp || inp.rp || g.time - p.cwAt > CW_T * C.SPEED || b.y < p.y + R.reach - 0.5)) { p.cwHold = false; p.hover = false; }
      if (cwB && tyB && inp.jp && !p.cwUsed && !g.freeze) { // 봇 칼바람(태풍): 모든 시간이 느려지고 목표 점이 멀어지는 것이 상대에게도 보임
        inp.jp = 0; p.cwUsed = p.cwHold = p.hover = p.aimOn = true; p.aimN = 1; p.aimX = -side * CW_X(1);
        g.freeze = { pi: g.players.indexOf(p), t: 0, cw: true, bot: rand() < BOT_AIM ? 3 : 2 + Math.floor(rand() * 3) };
      }
      return inp;
    }
    // CPU 미들 속공: 우리 첫 터치가 세터에게 가는 중이면 가끔(30%, 가벼운 움직임 45%) 네트 앞으로 가서 미리 뜀
    if (mine && t === 1 && p.role === 1 && g.setFor[k] < 0 && g.subSetter[k] < 0 && b.lastT !== g.players.indexOf(p) && !rescueMe && !b.held) {
      if (p.qSeq !== b.seq) { p.qSeq = b.seq; p.qGo = rand() < (p.R0.T.lightstep ? 0.65 : 0.55) && Math.abs(p.x) < 4; }
      if (p.qGo && p.state === 'run') {
        const st = P(g, side, 2), pr = predict(b, setY(st));
        moveTo(ownClamp(side, st.x + side * 0.0 - f * 0.0 + (Math.abs(st.x) > 1.2 ? -side * 0.4 : side * 0.5)), 0.15);
        if (pr.t > 0 && pr.t <= tUp - 0.12 && pr.t > tUp - 0.4) { inp.jp = 1; p.wantQuick = true; }
        return inp;
      }
    }
    if (mine && t === 1 && g.subSetter[k] === p.role && !rescueMe) {
      const pr = predict(b, setY(p));
      if (p.state === 'run') moveTo(ownClamp(side, pr.t > 0 ? pr.x - f * (CHARS[p.cid].foot ? 0.32 : 0.1) : b.x), 0.05);
      return inp;
    }
    const incoming = comingTo(g, side) && !(mine && (t >= 1 || b.fromServe)); // 상대 토스 공을 보고 앞으로 달려 나갔다 돌아오며 떨던 문제
    // 한라(CPU): 어택 라인 뒤에 있으면 강한 공도 몸을 날려 받음. 반응 확률 120 km/h까지 90%, 200 km/h 55%, 240 km/h 35%
    const wB = blkWait(g, side, p), ld0 = p.R0.T.sunrecv ? predict(b, 0.72) : null; // 느린 공은 걸어가서 받을 수 있으면 눕지 않음
    const atk0 = b.lastSide === -side && b.lastRole >= 0 ? P(g, -side, b.lastRole) : null;
    const slowO = b.lastSide === -side && !b.spiked && !b.fromServe && g.slowR && g.slowR[k] && g.slowR[k].s === b.seq ? g.slowR[k].r : -1; // 느린 공을 맡은 CPU
    const risky = !!(ld0 && ((b.feint && standFail(g, p) > 0.25) || b.chemHit || b.fiP || (atk0 && atk0.R0.T.tiger && g.mark[k] === p.role))); // 서서 받으면 실패하는 공(발톱 자국·화학 반응·퍼스트 임팩트·지쳤을 때 페인트)은 어디서든 몸을 날림(슬라이딩은 실패 없음)
    const reach0 = !!ld0 && ld0.t > 0 && Math.abs(ld0.x - f * 0.42 - p.x) < R.speed * ld0.t + 0.3, sF = ld0 ? standFail(g, p) : 0;
    const walk = !risky && reach0 && ((b.kmh || 0) < 120 || sF < 0.12); // 제자리나 걸어가서 안전하게 받을 수 있는 공엔 눕지 않음
    // 다른 선수가 서서 받을 수 있으면(빠른 공은 이미 그 자리에 있을 때만) 같이 눕지 않음. 사람은 리시브 버튼을 누르고 있을 때만 믿음
    const inPath = !!ld0 && !b.bend && Math.abs(b.vx) > 3 && [0, 1, 2].some((r) => { const q = P(g, side, r); if (q === p || q.state === 'slide' || q.state === 'down' || q.out || (b.x - q.x) * side > -0.1 || (q.x - ld0.x) * side > -0.1) return false; // 공이 바닥에 닿기 전에 지나는 길에 동료가 있으면(몸 높이) 동료가 먼저 맞으므로 헛슬라이딩을 하지 않음
      const t = (q.x - b.x) / b.vx, y = b.y + b.vy * t - 0.5 * (C.G + (b.ts || 0)) * t * t; return y > q.y - 0.1 && y < q.y + q.R.h + 0.1; });
    const mate = inPath || !!ld0 && ld0.t > 0 && [0, 1, 2].some((r) => { const q = P(g, side, r); if (q === p || !(q.state === 'recv' || (q.state === 'run' && r !== g.human[k]))) return false; const d = Math.abs(ld0.x - f * 0.42 - q.x); return d < ((b.kmh || 0) < 150 ? q.R.speed * Math.max(0, ld0.t - 0.1) + 0.3 : 0.45) && d < Math.abs(ld0.x - p.x); });
    const chemT = !!ld0 && p.role !== 2 && g.ctrl[k] === 2 && chemGo(g, side, ld0.x, ld0.t); // 아연이 맡은 공에는 몸을 날리지 않음
    if (p.R0.T.sunrecv && !chemT && !(slowO >= 0 && slowO !== p.role) /* 느린 공은 맡은 사람만 */ && !wB && !walk && !inPath && (!mate || slowO === p.role || risky && g.ctrl[k] === p.role) && g.human[k] !== p.role && !(b.noSlide && !teamHas(g, side, 'stillwater')) && b.lastSide === -side && (b.spiked || b.feint || b.fromServe) && b.vx * side > 0 && (Math.abs(p.x) > 3 || risky) && !(p.lockT > 0)) {
      if (p.hSeq !== b.seq) { p.hSeq = b.seq; const v = b.kmh || 0; p.hOK = slowO === p.role || rand() < (risky ? 0.7 : v <= 120 ? 0.9 : v <= 200 ? 0.9 - 0.35 * (v - 120) / 80 : Math.max(0.35, 0.55 - 0.005 * (v - 200))); }
      const ld = predict(b, 0.35); if (!p.hOK && (b.kmh || 0) > 120 && !rescueMe) return inp; // 이번 공은 반응 못 함
      if (p.hOK && ld.t > 0 && ld.x * side > (risky ? 0.3 : 1) && Math.abs(ld.x) < C.HALF + 0.15 && Math.abs(ld.x - p.x) < 5.5) {
        const sn = ld.t < 0.42 ? slideNow(p, ld) : 0;
        if (sn >= 0) {
          if ((p.state === 'run' || p.state === 'recv') && sn > 0) { p.state = 'run'; inp.sp = 1; if (ld.x > p.x) inp.r = 1; else inp.l = 1; p.hX = ld.x; p.hT = ld.t; }
          else if (p.state === 'run' && ld.t >= 0.42) moveTo(ownClamp(side, ld.x + side * 1.5), 0.1);
          return inp;
        }
      }
    }
    // 판단력(심연의 탑 CPU): 서서 받으면 실패할 강타·서브는 사람처럼 슬라이딩으로 받음
    const sk = skl(g, p);
    if (sk > 0 && incoming && g.ctrl[k] === p.role && !wB && !inPath && !(p.lockT > 0) && (p.state === 'run' || p.state === 'recv') && b.lastSide === -side && (b.spiked || b.fromServe || b.feint)) {
      if (p.skSeq !== b.seq) { p.skSeq = b.seq; const sf = standFail(g, p); p.skOK = sf > 0.15 && slideFail(g, p) < sf && rand() < (b.sunF ? 0.8 : 0.2 + 0.7 * sk); }
      const ld = p.skOK ? predict(b, 0.35) : null;
      if (ld && ld.t > 0 && ld.x * side > 0.8 && Math.abs(ld.x) < C.HALF + 0.15 && Math.abs(ld.x - p.x) < 3.4) {
        const sn = ld.t < 0.42 ? slideNow(p, ld) : 0;
        if (sn > 0) { p.state = 'run'; inp.sp = 1; if (ld.x > p.x) inp.r = 1; else inp.l = 1; } else if (!sn && ld.t >= 0.42) moveTo(ownClamp(side, ld.x + side * 1.5), 0.1);
        if (sn >= 0) return inp;
      }
    }
    if (slowO >= 0 && slowO !== p.role && g.human[k] !== p.role && !rescueMe && incoming && (p.state === 'run' || p.state === 'recv')) { if (p.role !== 2) moveTo(side * defX(g, p), 0.5); return inp; } // 느린 공을 다른 CPU가 맡았으면 끼어들지 않고 제자리
    // 리시브 담당(빠른 스파이크는 가끔 반응 실패)
    const sp0 = hyp(b.vx, b.vy);
    const luck = ((dsin(((b.seq || 0) + 1) * 12.9898 + p.role * 78.233 + side * 3.1) * 43758.5453) % 1 + 1) % 1;
    if (!rescueMe && incoming && g.ctrl[k] === p.role && !b.fromServe && sp0 > 18 && luck < Math.max(0, sp0 - 26) * 0.015 * clamp(1.6 - level, 0.25, 1) * (1 - 0.8 * skl(g, p)) + Math.max(0, 1 - level) * 0.08) return inp; // 실력 높을수록 강타도 잘 받음
    // 아웃될 공은 받지 않고 흘려보냄(가끔 10%는 착각해서 받음)
    let letGo = false;
    if (incoming && !rescueMe && b.lastSide !== side) {
      if (b.outSeq !== b.seq) { b.outSeq = b.seq; b.outMis = rand() < 0.1; }
      const land = predict(b, C.BR);
      if (land.t > 0 && Math.abs(land.x) > C.HALF + 0.2 && land.x * side > 0 && !b.outMis && !b.bend) letGo = true;
    }
    const backupMe = incoming && g.backup && g.backup[k] === p.role;
    if (((incoming && g.ctrl[k] === p.role) || rescueMe || backupMe) && !(b.noSave && !b.saveOK) && !letGo) {
      const pr = predict(b, 0.72);
      const tx = ownClamp(side, pr.x - f * 0.42);
      const dist = Math.abs(tx - p.x);
      if (p.state === 'run' || p.state === 'recv') {
        // 늦으면 슬라이드, 아니면 자리 잡고 리시브 자세 유지
        // 사람이 블로킹 준비 중이면: 어택 라인(3 m) 앞은 리시브, 4 m 뒤는 슬라이딩, 그 사이는 평소대로
        const hp = g.human[k] >= 0 ? P(g, side, g.human[k]) : null;
        const hBlock = hp && hp !== p && (hp.state === 'blockCharge' || (hp.state === 'air' && hp.blocking));
        const zx = Math.abs(pr.x), front3 = hBlock && zx < 3, back4 = hBlock && zx > 4;
        // 블로킹 중엔 공이 네트를 넘어오기 전까지 슬라이딩하지 않음(블로킹에 맞고 튈 수 있음 — 미리 몸을 날려 넘어져 있다 실점했음)
        const waitBlock = hBlock && b.x * side < 0.4;
        // 아주 빠른 스파이크는 몸을 날리는 게 늦기도 함(공마다 한 번 정함): 170 km/h까지는 늘, 200에서 약 82%, 250에서 약 52%
        if (p.rsSeq !== b.seq) { p.rsSeq = b.seq; p.rsOK = !b.spiked || b.lastSide !== -side || rand() < clamp(1 - ((b.kmh || 0) - 170) * SLIDE_LATE + 0.1 * (level - 1), 0.4 + 0.5 * skl(g, p), 1); }
        const slideOK = p.rsOK && !((solo(g, p) || sk > 0) && (inPath || slideNow(p, predict(b, 0.35)) < 1)) && !(b.noSlide && !teamHas(g, side, 'stillwater')) && !front3 && !waitBlock && !wB && p.state === 'run' && pr.t > 0 &&
          (back4 ? pr.t < 0.5 && dist > 0.4 && dist < 3.4 : pr.t < 0.4 && dist > 0.7 && dist < 3.2 && dist > pr.t * R.speed * 0.8);
        if (slideOK) { inp.sp = 1; if (tx > p.x) inp.r = 1; else inp.l = 1; }
        else {
          const calm = slowO === p.role || rescueMe && !b.spiked && !b.fromServe; if (calm && dist > 0.5) p.slG = b.seq; moveTo(tx, calm && dist < (p.state === 'recv' ? 0.5 : 0.3) ? 0.5 : 0.04); // 느린 공: 자리를 잡았으면 잔걸음을 치지 않음
          const near = calm ? 0.35 : front3 ? 1.2 : 0.7; // 앞쪽 공은 조금 멀어도 리시브 자세로
          if (pr.t > 0 && pr.t < 0.9 && dist < near && b.x * side > -3 && (Math.abs(p.x) >= C.NEAR_NET || ownLow(g, p) || (front3 && !b.fromBlock))) { // 블로킹에 맞고 뜬 공: 네트 앞에서 일찍 누르면 블로킹으로 뛰어 버려서 못 받았음 → 낮아질 때까지 기다림
          inp.rp = p.state === 'run' ? 1 : 0; inp.rh = 1; }
        }
      }
      return inp;
    }
    // 블로킹: 상대 토스가 올라가면 네트 앞으로, 상대 공격수가 뜨면 점프
    const ok = ti(-side);
    const hr = g.human[k], hp = hr >= 0 ? P(g, side, hr) : null;
    const humanAtNet = hp && hp !== p && humanBlocks(g, side), blocker = blockerOf(g, side); // 네트 앞에 서 있기만 하는 건 블로킹이 아님: 준비(누르고 있기)하거나 떠 있을 때만
    // 사람이 블로킹 준비 중이면(상대 공격 차례) 전위 CPU는 블로킹하지 않고 바로 뒤로 빠져 수비(둘이 같이 뜨던 문제)
    if (!mine && b.lastSide === -side && humanAtNet && p.role === blocker) {
      if (p.state === 'blockCharge') { p.state = 'run'; p.charge = 0; }
      const dx0 = defX(g, hp); // 사람이 비운 수비 자리를 맡음
      if (p.state === 'run' || p.state === 'recv') { const far = Math.abs(side * dx0 - p.x) > 0.6; moveTo(side * dx0, 0.2); if (!far) { inp.rh = 1; if (p.state === 'run') inp.rp = 1; } }
      return inp;
    }
    if (!mine && b.lastSide === -side && g.setFor[ok] >= 0) {
      const opp = P(g, -side, g.setFor[ok]);
      // 블로커는 한 명: 로테이션 전위. 사람이 블로킹 준비 중이면 CPU는 수비
      const fcOpp = !!opp.R0.T.frontcharge; // 라울: 블로킹이 뚫리므로 뜰지 말지를 토스마다 미리 정함. 안 뜨면 셋 다 수비
      if (fcOpp && (!g.rb || g.rb.seq !== b.seq || g.rb.side !== side)) g.rb = { seq: b.seq, side, u: rand(), blk: false, read: rand() < clamp(0.35 + 0.4 * level, 0.4, 0.95) };
      if (fcOpp) { const bq = blocker >= 0 ? P(g, side, blocker) : null, stop = absUp(g, side) || windUp(g, side) || !!bq && bq.R.sv[0] > opp.R.sv[0], sm = clamp((level - 0.5) / 0.6, 0, 1); g.rb.blk = g.rb.u < (stop ? 0.6 + 0.35 * sm : 0.6 - 0.5 * sm); } // 뚫릴 블로킹이면 안 뜨고 셋이 수비, 막을 수 있으면(라울보다 공격력이 높거나 절대 방어·무풍 중) 뜸. 실력이 낮은 CPU는 전처럼 구분을 못 함
      if (p.role === blocker && !humanAtNet && !(fcOpp && !g.rb.blk && p.state !== 'blockCharge')) {
        if (p.state === 'blockCharge') { inp.rh = p.charge < (R.reach < 1 ? 0.12 : 0.06) ? 1 : 0; return inp; }
        if (p.state === 'run') {
          moveTo(side * 0.5, 0.15);
          const late = (((dsin(((b.seq || 0) + 7) * 91.17) * 43758.5) % 1 + 1) % 1) * (p.R0.T.solid ? 0.4 : 1); // 공마다 타이밍 편차(솔리드 블로킹: 작게)
          const onT = (((dsin(((b.seq || 0) + 5) * 37.719) * 15731.7) % 1 + 1) % 1) < clamp(BOT_BLK0 + 0.45 * (level - 0.7), 0.15, 0.7) + 0.2 * skl(g, p); // 봇은 실력만큼의 확률로만 킬블록 타이밍에 맞춰 뜀(나머지는 조금 늦음)
          // 돌풍(서사라, 사람): 순간이동 점프라 보고 반응할 수 없음 — 공마다 가끔(실력 비례) 미리 예측해서 뜀
          const gustOpp = opp.R0.T.gust && g.human[ok] === opp.role;
          if (gustOpp) {
            // 서사라가 뜨고 0.25초 뒤 점프는 위(gustBlk)에서 처리
            // 가끔(실력 비례) 서사라가 뜨기 전에 미리 예측해서 뜀
            const guess = (((dsin(((b.seq || 0) + 3) * 57.31) * 24634.6) % 1 + 1) % 1) < 0.02 + 0.03 * level;
            if (guess && Math.abs(p.x) < C.NEAR_NET && b.vy < 0 && b.y < opp.R.reach + opp.R.jump + 0.9 && b.y > opp.R.reach + opp.R.jump * 0.4) { inp.rp = 1; inp.rh = 1; inp.l = inp.r = 0; }
          } else
          if (Math.abs(p.x) < C.NEAR_NET && opp.state === 'air' && late < clamp(0.3 + 0.35 * level, 0.4, 0.85) && vyN(opp) < 3.6 + (R.reach < 1 ? 2.6 : 0) /* 박소인: 멀리 뛰어올라야 해서 일찍 */ + (onT ? 0.75 : 0) - late * 3.5 * Math.max(0, 1.2 - level) * (onT ? 0 : 1)) { inp.rp = 1; inp.rh = 1; inp.l = inp.r = 0; } // 블로킹을 더 자주 뜀(전엔 공 셋 중 하나꼴)
        }
        return inp;
      }
      // 수비: 뒤로 빠져서 리시브 자세
      let dx1 = defX(g, p);
      if (fcOpp && g.rb.read && g.zone && g.zone[0] === side && opp.state === 'air') { // 바닥에 비친 사냥 구역을 읽음: 가장 가까운 수비수가 그 구역으로
        const zx = side * (g.zone[1] * 3 + 1.5), dd = (q) => Math.abs(q.x - zx) + (q.role === g.human[k] || (g.rb.blk && q.role === blocker) ? 99 : 0);
        if ([0, 1, 2].every((r) => r === p.role || dd(P(g, side, r)) >= dd(p))) dx1 = Math.abs(zx) + 0.4;
      }
      const skd = skl(g, p);
      if (skd > 0 && opp.state === 'air' && !opp.blocking && !opp.spiked && !fcOpp) { // 판단력: 공이 손 앞에 있으면 짧게, 뒤에 있으면 깊게 온다는 것을 보고 가장 가까운 수비수가 그 자리로
        if (g.rd == null || g.rd[0] !== b.seq || g.rd[1] !== side) g.rd = [b.seq, side, rand() < skd * 0.85 ? rnd(-1, 1) * (1.4 - skd) : null];
        if (g.rd[2] != null) {
          const fo = front(opp), dp = opp.aimOn ? Math.abs(opp.aimX) : clamp(5.4 - 3.3 * clamp((b.x + b.vx * 0.1 - opp.x - opp.vx * 0.1 - fo * 0.22) * fo / 0.62, -1, 1) + g.rd[2], 1.9, 8.7), z0 = dp + 0.2;
          const dd = (q) => Math.abs(Math.abs(q.x) - z0) + (q.role === g.human[k] || q.role === blocker ? 99 : 0);
          if ([0, 1, 2].every((r) => r === p.role || dd(P(g, side, r)) >= dd(p))) dx1 = clamp(z0, 1.6, 8.6);
        }
      }
      if (p.state === 'run' || p.state === 'recv') { const far = Math.abs(side * dx1 - p.x) > 0.6; if (far && p.state === 'recv') { inp.sp = 0; } moveTo(side * dx1, 0.2); if (!far && Math.abs(p.x) > 3.5) { inp.rh = 1; if (p.state === 'run') inp.rp = 1; } }
      return inp;
    }
    if (p.state === 'run') moveTo(side * homeX(g, p));
    return inp;
  }

  // 기록과 함께 올릴 경기 정보
  function logInfo(g) {
    return { names: g.teamNames, lineup: g.lineup, bt: g.bt, svt: g.svt, rot0: g.rot0, human: g.human, ailv: g.ailv, score: g.score, cards: g.cards || undefined, state: g.state, winner: g.winner, time: r2_(g.time), started: g.t0 ? new Date(g.t0).toISOString() : null,
      legend: 'T=터치[시각,T,팀(-1왼/1오),역할(0WS1MB2SE),캐릭터id,상태,팀내 몇번째,공x,공y,6명 x/y/상태] E=이벤트[시각,E,종류,마지막팀,마지막역할,x,y,등급,값,점수] I=사람 입력[시각,I,팀,역할,J점프R리시브S슬라이드,상태,선수x,공x,공y]' };
  }
  function landOf(b) { if (flatIn(b)) { const q = predict(b, C.BR); return q.t > 0 ? Math.round(q.x * 100) / 100 : null; } const lx = landX(b.x, b.y, b.vx, b.vy, b.float ? 1.5 : b.ts || 0); return lx == null ? null : Math.round(lx * 100) / 100; }
  function snapshot(g) {
    const r2 = (v) => Math.round(v * 100) / 100;
    return {
      cl: [cloudUp(g, -1) ? 1 : 0, cloudUp(g, 1) ? 1 : 0], zn: g.zone, sm: g.state === 'rally' && (g.hunt || g.storm || g.ball.eye === 2 || g.touches[1] === 2 && g.ball.lastSide === 1 && g.setFor[1] === 0 && stormP(g)) ? 1 : 0, ht: g.hunt && g.state === 'rally' ? [g.hunt.pi, g.hunt.st, g.hunt.n, r2(g.hunt.t), g.human[0]] : null, hc: g.hue ? [3, g.hue.r] : null, cw: g.freeze && g.freeze.cw ? 1 : 0, crt: g.ball.crt ? Math.round((g.ball.crt.t0 - g.ball.crt.t) / C.SPEED * 1000) / 1000 : null, cmp: g.ball.cmp ? cmpS(g.ball.cmp).map((z) => Math.round(z * 100) / 100) : null, tall: g.rule && g.rule.tall ? g.rule.tall : 0, ld: g.state === 'rally' && !g.ball.held ? landOf(g.ball) : null, // ld: 공이 떨어질 곳(회전까지 계산)
      fz: g.freeze && !g.freeze.cw ? [g.freeze.pi, Math.round((g.players[g.freeze.pi].gz || 0) * 100) / 100] : null, st: g.state, rw: g.state === 'ready' ? Math.round((g.readyT - g.stateT) * 10) / 10 : 0, ss: g.serveSide, sst: g.serveStage, scr: g.scorer == null ? -1 : g.scorer, hu: g.human.slice(), tst: g.tstam.map(Math.round), tmx: g.tmax.slice(), sc: g.score.slice(), tc: g.touches.slice(),
      msg: g.msg, w: g.winner, ctrl: g.ctrl.slice(), tn: g.teamNames,
      srv: g.state === 'serve' ? g.players.indexOf(server(g)) : -1,
      ls: g.ball.lastSide, sf: g.setFor.slice(), lr: g.ball.lastRole, lu: g.lineup, bt: g.bt, svt: g.svt, svn: g.svNow,
      win: g.win || C.WIN,
      b: [r2(g.ball.x), r2(g.ball.y), g.ball.spiked ? 1 : 0, r2(g.ball.vx), r2(g.ball.vy), (g.spot ? (spotLit(g) ? 1 : 2) : 0) | (g.ball.speedT ? 4 : 0) | (g.ball.hybrid ? 8 : 0) | (g.ball.abyss ? 16 : 0) | (g.ball.bend && g.ball.bend.on ? 32 : 0) | (g.ball.fromServe ? 64 : 0) | (g.ball.cloud ? 128 : 0) | (g.ball.shock ? 256 : 0) | (g.ball.suns ? 512 : 0)],
      p: g.players.map((p) => [r2(p.x), r2(p.y), p.state, p.blocking ? 1 : 0, p.spikeT > 0 ? 1 : 0,
        Math.round(p.charge * 100), p.slideDir, p.spiked ? 1 : 0, r2(p.vx), Math.round(p.stam), p.quickReq ? 1 : 0, p.jChg ? Math.round(p.jc * 100) : -1, p.tossChg ? Math.round(p.tc * 100) : -1,
        p.jChg ? Math.round(p.jz * 100) : -1, p.sk === 'awaken' ? Math.round(100 * awkG(g, p)) : p.sk ? (p.skT > 0 || !skillT(p.sk).cd ? 100 : Math.max(0, Math.round(1000 * (1 - p.cdT / cdOf(p))) / 10)) : -1, p.sk === 'awaken' ? (p.aw ? 1 : 0) : p.skT > 0 ? Math.round(p.skT * 10) / 10 : 0, (p.lockT > 0 ? 1 : 0) | (g.mark[ti(p.side)] === p.role ? 2 : 0) | (p.fwd ? 4 : 0) | (p.bwd ? 8 : 0) | (p.fm > 0 ? 32 : 0) | (p.stunT > 0 ? 64 : 0) | (p.R0.T.pounce && (p.y > 0 ? p.airD : p.fcd) === p.side ? 16 : 0), p.R0.T.beast && p.state === 'air' && !p.spiked && !p.blocking && (p.bChg || p.bc > 0) ? Math.round((p.bc || 0) * 100) : -1, p.aimOn ? r2(p.aimX) : null, p.hover ? 1 : 0, p.condT > 0 ? p.cond : 0, p.R0.T.icarus ? r2(p.icMax || 3.0) : null, p.cgOn ? Math.round(p.cg * 100) : -1, p.cgOn ? Math.round(p.cgz * 100) : -1,
        -1, p.kiOn || (p.kiA && p.state === 'air' && !p.blocking && !p.spiked) ? Math.round((p.ki || 0) * 100) : -1, p.R0.T.pushup ? (p.pu || 0) + (p.pushing ? 1000 : 0) : -1, p.R0.T.tire ? (p.tireBroken ? 2 : 1 + Math.min(0.99, Math.round((p.tireDmg || 0) / TIRE_MAX * 100) / 100)) : 0, p.dive ? 1 : 0, p.lowG || p.frontJ ? 1 : 0, p.R0.T.parry ? Math.round(p.parry || 0) : -1, p.R0.T.pounce && p.fcg > 0 && p.state === 'run' ? Math.round(p.fcg * 100) : -1, p.aimOn ? p.aimN || 0 : 0, p.aw ? 1 : p.sk === 'awaken' && awkG(g, p) >= 1 ? 2 : 0, p.volt || 0]), // 34: 축전 개수(이오리), 33: 각성 1 · 가득 차서 다음 서브를 기다림 2, 29: 스파이크 점프(루카스 저중력·가이드선), 30: 패링 스택, 31: 와일드 파운스 게이지, 32: 칼바람 목표 점 번호
      awk: g.awk ? [r2(g.awk.t), g.awk.a, g.awk.b] : null,
      cat: g.cat ? g.cat.map((c) => (c ? [r2(c.x), c.f, c.run ? 1 : 0] : null)) : null,
      ev: g.events.slice(),
    };
  }

  // ===== 온라인 예측용: 엔진 상태 통째로 주고받기(능력치 표 R0·R은 빼고, 받은 쪽이 같은 설정의 게임에서 다시 붙임) =====
  const ST_SKIP = new Set(['R', 'R0', 'log', 'events', 'xc']); // xc: 능력치 계산 캐시(받은 쪽이 다시 만듦)
  function stateOf(g) { return JSON.stringify(g, (k, v) => (ST_SKIP.has(k) ? undefined : v === Infinity ? 1e300 : v === -Infinity ? -1e300 : v)); }
  function fromState(base, str) {
    const g = JSON.parse(str, (k, v) => (v === 1e300 ? Infinity : v === -1e300 ? -Infinity : v));
    g.events = []; g.log = null; if (!g.bh) g.bh = [];
    g.players.forEach((p, i) => { p.R0 = base.players[i].R0; p.R = p.R0; });
    RS = g; try { for (const p of g.players) refreshR(g, p); } finally { RS = null; }
    return g;
  }
  // 저장해 둔 경기(stateOf)를 새로 만든 경기 위에 얹어 이어 하기. 저장한 뒤 게임이 업데이트되어 새로 생긴 값은 새 경기 것을 그대로 씀. 준비 시간(readyT)부터 시작
  function resumeInto(base, str) {
    const z = JSON.parse(str, (k, v) => (v === 1e300 ? Infinity : v === -1e300 ? -Infinity : v)), { players, ball, ...rest } = z, rt = base.readyT;
    Object.assign(base, rest); Object.assign(base.ball, ball); base.players.forEach((p, i) => Object.assign(p, players[i], { tossChg: false, tc: 0 }));
    Object.assign(base, { events: [], bh: [], state: 'ready', stateT: 0, readyT: rt, t0: Date.now() }); delete base.logSentN;
    RS = base; try { for (const p of base.players) refreshR(base, p); } finally { RS = null; }
    return base;
  }
  return { SARA_SE, baseId, sameIn, resumeInto, CARDS, SHOW_KMH, sumMax, poolMax, vyN, AWK_T, siuPlus, cleanSiu, MATE, sensAtk, blkFoot, btLines, btx, kiF, CW_ATK, CLOUD_W, parryMax: (bt) => btx(33, 'par', bt || 0), CW_X, TOSS_FAR, farToss, HELIOS: { ang: HELIOS_ANG, v: HELIOS_V, g: HEL_G }, GUST_RED, heliosGuide, heliosW, heliosKmh, NPC, stateOf, fromState, C, ROLES, CHARS, GRADES, GRADE_KMH, GRADE_TOP, TH_LO, TH_HI, TH_W, TH_TOP, TH_BOT, thunderTop, TOSS_MIN, TOSS_MAX, TOSS_LONG, BT_MAX, BT_COST, charStats, DEFAULT_LINEUP, cleanLineup, cleanRot, cleanSvt, SV_NAMES, START_ROT, NAMES, NUMBERS, createGame, step, snapshot, logInfo, SKILL_T, GUST_RED, STAT_KEYS, CAPS, UP_POOL, poolOf, gradeSum, capsOf, baseAlloc, cleanAlloc, allocUsed, upCost, autoAlloc, statVals, KMH_OF, TOP_OF, EMPTY, _t: { aim, aimOver, crossY, flyTo, predict, upT, attackX, resetRally } };
});
