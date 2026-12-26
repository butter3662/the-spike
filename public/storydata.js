// 스토리 대본. 한 줄에 하나씩:
//  @배경 장소이름 | mem(회상) night(밤) rain(비)     배경: gym net tower gate room street rain bus camp forest stage dojo hill hosp tgate void
//    옆벽 세우기: 「gym 이름 | wall-3.6」(x=-3.6) → 공을 |높이 로 던지면 벽에 맞음(o 유나>|1.8, o |1.8>유나:recv)
//  =이름 x [L|R] [자세], …  세워 두기    >이름 [x0] x1  걸어오기(>>는 달리기)    <이름 x  나가기    *이름 동작(jump spike recv set slide fall bow cheer …)
//    :fast = 갑자기 빠르게 날아온 공을 자세 잡고 리시브
//  !이름 표시(! !! ? … ♪ 땀 화 빛)    o 이름>이름[:recv|set|spike] 공 던지기(#x는 바닥)    o 이름 hold · o roll a>b · o off    ~초 쉬기    ^효과
//  이름(자세): 대사    # 해설    ?고르기=>대사//대사 | 고르기=>대사
(function () {
  // 기존 스토리는 비움(2026-12-26). 남긴 설정: 주인공 팀은 대지대학교에 다니는 23세 대학생
  const setting = { school: '대지대학교', team: '대지대', status: '대학생', age: 23 };
  const chapters = []; // 새 챕터: { t: 제목, school: 학교, eps: [{ t: 제목, pre: `대본`, m: 경기, post: `대본` }] }
  // 챕터별 기본 세기: [우리 팀 능력치 평균, 상대 능력치 평균, 상대 CPU 실력]
  const power = [[112, 102, 0.7], [118, 108, 0.74], [126, 120, 0.84], [132, 124, 0.9], [138, 128, 0.95], [142, 132, 1], [144, 134, 1], [150, 138, 1.04], [156, 144, 1.06], [166, 152, 1.1]];
  const tower = []; // 심연의 탑 10층마다 나올 스토리 보스: { n: 이름, lu: [윙, 미들, 세터], mod }
  window.StoryData = { setting, chapters, power, tower };
})();
