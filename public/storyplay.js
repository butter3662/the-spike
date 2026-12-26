// 스토리 경기 연출: 이야기 내용이 실제 조작에서 느껴지게 하는 장치와, 경기 중 짧은 한마디. storydata.js의 경기(m)에 합쳐짐
//  m: 경기 설정 덮어쓰기   mod: 장치   on: '언제 | 할 일; 할 일 …'
//  언제  start · us3(우리 3점) · op3(상대 3점) · win1/lose1(첫 득점/첫 실점) · win*/lose*/pt*(매번) · n2(목표 2번째) · n*(목표마다) · call1(첫 신호)
//  할 일  이름: 대사 · me/team/mate/opp/ace/@이름 = 또는 + 공,수,스,점(능력치) · wt .7(내 몸무게: 느려지고 못 뜀) · free(무게 풀림) · dark/gray 0~1 · stam 0.6(우리 팀 체력) · flash · shake · slow(잠깐 느린 화면) · sfx 이름 · name 팀이름
//  장치  tire(타이어 끌기) spot(무대 조명이 공을 따라감) call(블로킹 신호 → 동료가 같이 뜀) trio(셋이 다 만지고 치면 강해짐) fake(의심 게이지) hole(빈자리) lull(득점하면 동료가 방심) press(카메라 플래시) reach(뛸수록 높아짐) six(여섯 번 넘게 이어지면 상대가 무너짐)
(function () {
  const P = { // '챕터-편': { m, mod, on, tip }
  };
  for (let c = 0; c < window.StoryData.chapters.length; c++) window.StoryData.chapters[c].eps.forEach((e, i) => { const p = P[`${c + 1}-${i + 1}`]; if (!p) return; if (!e.m) { console.warn('경기 없음', c + 1, i + 1); return; } Object.assign(e.m, p.m || {}); if (p.tip) e.m.tip = p.tip; e.m.mod = Object.assign({}, e.m.mod, p.mod, { on: p.on || [] }); });
})();
