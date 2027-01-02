// 메뉴(로비): 홈 · 경기 · 선수 픽업 · 미션 · 선수 관리 · 설정. 저장은 이 기기(localStorage)에만.
(function () {
  const V = window.VolleyCore, VB = window.VB;
  const $ = (id) => document.getElementById(id);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const weekKey = () => { const d = new Date(); const day = (d.getDay() + 6) % 7; const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day); return mon.getFullYear() + '-' + (mon.getMonth() + 1) + '-' + mon.getDate(); };

  // ---------- 저장 데이터 ----------
  // 처음 시작하면 주는 선수: 백시우(윙) · 윤태오 · 송하린이 주전, 나머지 기본 C급(정강윤은 백시우로 바뀌어 빠짐)
  const DEF = { name: '', lineup: [58, 2, 4], main: 0, coins: 0, wins: 0, games: 0, attend: 0, lastDay: '',
    d: { key: '', c: {}, got: [], dClaim: false }, w: { key: '', c: {}, got: [], ms: [] }, sound: true, diag: true, hq: true, chars: {} };
  let S;
  try { S = Object.assign({}, DEF, JSON.parse(localStorage.getItem('vb-save') || '{}')); } catch (e) { S = Object.assign({}, DEF); }
  try { const oldRole = Number(localStorage.getItem('vb-role')); if (S.main == null || (localStorage.getItem('vb-save') == null && oldRole === 1)) S.main = 1; } catch (e) {}
  S.lineup = V.cleanLineup(S.lineup, 0);
  S.chars = S.chars || {};
  if (S.shVer !== 2) { for (const k in S.chars) if (S.chars[k]) S.chars[k].sh = 0; S.shVer = 2; } // 돌파 개편: 예전 노력의 조각 회수(한 번만)
  // 백시우(58): 능력치 성장은 코인 없이 늘 다 찍힌 상태(직접 찍어 둔 것이 있으면 그대로 두고 남은 포인트만 채움). 돌파는 다른 선수와 같음
  // 서사라(세터): 서사라와 돌파·성장을 함께 씀. 서사라가 찍은 비율만큼 세터 능력치가 저절로 찍힘
  const FULL_ST = 58, autoSt = (id) => id === FULL_ST || V.CHARS[id].alt != null, stFor = (id) => { if (V.CHARS[id] && V.CHARS[id].alt != null) { const z = V.CHARS[id].alt; return V.autoAlloc(id, Math.round(V.allocUsed(z, CS(z).st) / V.poolMax(z) * V.poolMax(id))); } if (id !== FULL_ST) return CS(id).st; const a = V.cleanAlloc(id, CS(id).st).slice(), cap = V.capsOf(id); for (let n = V.poolOf(id) - V.allocUsed(id, a); n > 0; n--) { const rm = cap.map((c, i) => c - a[i]), b = rm.indexOf(Math.max(...rm)); if (rm[b] <= 0) break; a[b]++; } return a; };
  const CS = (i) => { const id = V.baseId(i); return (S.chars[id] = S.chars[id] || { bt: 0, sh: 0 }); }; // 캐릭터별 돌파 단계·노력의 조각
  // v3.4.7에서 잠깐 늘었던 성장 포인트를 넘게 쓴 선수: 넘친 만큼만 빼고 쓴 코인을 돌려줌(그대로 두면 성장이 전부 초기화됨)
  const trimSt = (id) => { const c = S.chars[id], a = c && c.st; if (!Array.isArray(a) || a.length !== 4) return; const b0 = V.baseAlloc(id), sm = (x) => x.reduce((p, q) => p + q, 0); let ov = sm(a) - V.sumMax(id); if (!(ov > 0 && ov <= 10)) return;
    const n = a.slice(); while (ov-- > 0) { const u = sm(n) - sm(b0) - 1, r = n.map((x, j) => x - b0[j]); n[r.indexOf(Math.max(...r))]--; S.coins += V.upCost(id, u); } c.st = n; save(); };
  let tester = false; // 테스트 계정: 재화 무한 (서버 spike_testers 표로 판정)
  // 저장 칸: 로그인하면 계정마다 따로(vb-save:계정ID), 로그인 안 하면 vb-save
  const saveKey = () => (typeof user !== 'undefined' && user ? 'vb-save:' + user.id : 'vb-save');
  // 저장할 때마다 번호(sid)를 새로 붙이고 최근 번호들(hist)을 같이 저장 — 다른 기기 기록과 비교할 때 이미 반영된 저장인지 알 수 있음
  const save = () => { S.hist = (S.hist || []).concat(S.sid || []).slice(-30); S.sid = Math.random().toString(36).slice(2, 10); S.savedAt = Date.now(); try { localStorage.setItem(saveKey(), JSON.stringify(S)); } catch (e) {} if (typeof cloudSave === 'function') cloudSave(); };
  function rollDays() {
    const t = today(), w = weekKey();
    if (S.lastDay !== t) { S.lastDay = t; S.attend = (S.attend || 0) + 1; }
    if (S.d.key !== t) S.d = { key: t, c: { login: 1 }, got: [], dClaim: false };
    if (S.w.key !== w) S.w = { key: w, c: {}, got: [], ms: [] };
    save();
  }
  rollDays();

  // ---------- 미션 ----------
  const DAILY = [
    { id: 'login', name: '출석 체크하기', n: 1, p: 250 },
    { id: 'win', name: '경기에서 1회 승리', n: 1, p: 250 },
    { id: 'block', name: '블로킹으로 3점 득점', n: 3, p: 250 },
    { id: 'ace', name: '서브 에이스 2회 달성', n: 2, p: 250 },
    { id: 'myPts', name: '내 선수로 5점 득점', n: 5, p: 250 },
    { id: 'perfect', name: 'PERFECT 스파이크 3회', n: 3, p: 250 },
  ];
  const DAILY_GOAL = 1000, DAILY_REWARD = 300;
  const WEEKLY = [
    { id: 'win', name: '경기 7회 승리', n: 7, p: 700 },
    { id: 'winMB', name: '미들블로커로 경기 3회 승리', n: 3, p: 900 },
    { id: 'winWS', name: '윙스파이커로 경기 3회 승리', n: 3, p: 900 },
    { id: 'spike', name: '스파이크로 50점 득점', n: 50, p: 1000 },
    { id: 'block', name: '블로킹으로 30점 득점', n: 30, p: 1500 },
    { id: 'ace', name: '서브 에이스 20회 달성', n: 20, p: 1200 },
    { id: 'perfect', name: 'PERFECT 스파이크 30회', n: 30, p: 1000 },
    { id: 'online', name: '온라인 경기 3회', n: 3, p: 800 },
  ];
  const WEEK_MS = [{ at: 1000, coins: 500 }, { at: 3000, coins: 800 }, { at: 5000, coins: 1200 }, { at: 7000, coins: 1500 }, { at: 10000, coins: 2500 }];
  const pts = (box, list) => list.filter((m) => box.got.includes(m.id)).reduce((a, m) => a + m.p, 0);
  function add(key, n) { rollDays(); S.d.c[key] = (S.d.c[key] || 0) + n; S.w.c[key] = (S.w.c[key] || 0) + n; save(); renderTop(); }
  // 받을 보상이 있는지: 일일·주간 따로(각 탭에도 빨간 점)
  const dClaimable = () => DAILY.some((m) => !S.d.got.includes(m.id) && (S.d.c[m.id] || 0) >= m.n) || (!S.d.dClaim && pts(S.d, DAILY) >= DAILY_GOAL);
  const wClaimable = () => WEEKLY.some((m) => !S.w.got.includes(m.id) && (S.w.c[m.id] || 0) >= m.n) || WEEK_MS.some((x, i) => !S.w.ms.includes(i) && pts(S.w, WEEKLY) >= x.at);
  // 등급 색: C 회색 · B 파랑 · A 초록(-, + 구분 없음), S- 연노랑 · S 노랑 · S+ 진한 주황빨강
  function gk(gr) { return 'g' + (gr[0] === 'S' ? (gr === 'S-' ? 'Sm' : gr === 'S+' ? 'Sp' : 'S') : gr[0]); }
  function hasClaimable() { return dClaimable() || wClaimable(); }

  // ---------- 경기에서 오는 소식 ----------
  window.LOBBY = {
    get save() { return S; },
    bt: () => S.lineup.map((id) => CS(id).bt), // 경기에 넘길 돌파 단계
    st: () => S.lineup.map((id) => (trimSt(id), V.cleanAlloc(id, stFor(id)))), // 경기에 넘길 능력치(코인으로 올린 것)
    pre: (f) => pre(f), // 경기 전 준비 화면
    // 리그 계속하기: 이기면 다음 경기, 지면(리그 초기화) 1경기부터. 5경기까지 다 이기면 null(리그 화면으로)
    leagueCleared: (L) => LG(L).got || lgCan(L),
    leagueNext: (o, won) => (!won ? (LG(o.L).got || lgCan(o.L) ? null : leagueMatch(o.L, 0)) : o.m < 4 ? leagueMatch(o.L, o.m + 1) : null),
    get LV_FIX() { return LV_FIX; }, towerNext: () => towerMatch(twNow()), // 심연의 탑 다음 층
    openLeague: (L) => { lgSel = L; go('league'); },
    onPoint(mine, reason, byMe) {
      if (!mine) return;
      if (reason === '블로킹') add('block', 1);
      if (reason === '서브 에이스') add('ace', 1);
      if (reason === '스파이크 득점') add('spike', 1);
      if (byMe) add('myPts', 1);
    },
    onSpike(grade, mine) { if (mine && grade === 'PERFECT') add('perfect', 1); },
    onMatchEnd(won, online, sc, lg) {
      S.games++; if (won) { S.wins++; add('win', 1); add((lg && lg.mine ? lg.mine.main : S.main) === 1 ? 'winMB' : 'winWS', 1); }
      if (online) add('online', 1);
      S.coins += won ? 120 : 40; save(); renderTop();
      return lg && lg.story ? '' : lg && lg.arn ? arenaResult(won) : lg && lg.raid ? raidResult(lg, won, sc) : lg && lg.tower ? towerResult(lg, won) : lg && sc && !lg.mine ? leagueResult(lg, won, sc) : '';
    },
  };

  // ---------- 화면 ----------
  function renderTop() {
    $('lbCoins').textContent = tester ? '∞' : S.coins.toLocaleString(); $('lbBalls').textContent = tester ? '∞' : (S.balls || 0).toLocaleString();
    $('hmCoins').textContent = $('lbCoins').textContent; $('hmBalls').textContent = $('lbBalls').textContent;
    $('lbMisDot').classList.toggle('on', hasClaimable()); $('hmMisDot').classList.toggle('on', hasClaimable());
    $('msDotD').classList.toggle('on', dClaimable()); $('msDotW').classList.toggle('on', wClaimable());
  }
  const tiers = [[0, '루키'], [5, '브론즈'], [15, '실버'], [30, '골드'], [60, '다이아몬드'], [100, '마스터']];
  function renderHome() { siuBack();
    $('profName').textContent = S.name || '우리팀';
    $('profTier').textContent = tiers.filter((t) => S.wins >= t[0]).pop()[1] + ` · ${S.wins}승`;
    $('attendDays').textContent = `${S.attend}일 완료`;
    const mainId = S.lineup[S.main];
    COMIC.home($('homeArt'), $('pg-home'), mainId);
  }
  function renderPlay() { raidGift(); { const r = AR().run; $('arFt').textContent = r ? `${r.set + 1}세트 ${r.m + 1}경기` : '카드 15연전'; } document.querySelectorAll('#pg-play .mport').forEach((c) => { const k = Number(c.dataset.c); VB.drawPortrait(c, c.dataset.fix ? k : S.lineup[k === 3 ? 1 : k === 4 ? 2 : 0], { pose: 'ready', team: 0, area: { t: 4, b: 6, s: 6, ground: true } }); });
    $('trFt').textContent = '연습 경기 · S+ 튜토리얼';
    $('btnTower').classList.toggle('lock', !twOpen()); $('twFt').textContent = twOpen() ? `${TW().tf}층 도전 중` : '스토리 완료 시 열림'; $('cdLeague').classList.toggle('lock', !lgFree()); $('lgFt').textContent = lgFree() ? `리그 ${LG_N}개 · 승점 보상` : '스토리 3-1을 끝내면 열림'; { const n = Story.EP.find((e) => !stOf()[e.id]); $('stFt').textContent = n ? `${n.id} ${n.t}` : '모두 완료'; } }
  // ---------- 훈련(튜토리얼) ----------
  const tutOf = () => S.tut || {};
  window.LOBBY.tutDone = (id) => { if (tutOf()[id]) return; S.tut = Object.assign({}, S.tut, { [id]: 1 }); save(); };
  // 스토리 챕터 1을 끝내면 이영섭 지급(한 번만, 이미 있으면 노력의 조각 1개). 전에 튜토리얼 보상으로 받은 계정(tutGift)은 다시 주지 않음. 로그인 기기는 서버 기록을 받아 본 뒤에
  // 백시우 능력치에 전에 쓴 코인은 한 번만 돌려줌(로그인 기기는 서버 기록을 받아 본 뒤에)
  let siuT = 0; function siuBack() { clearTimeout(siuT); if (S.siuFull || tester) return; if (hasLogin() && !(user && pulled)) { siuT = setTimeout(siuBack, 1000); return; } const u = V.allocUsed(FULL_ST, CS(FULL_ST).st); S.siuFull = 1; if (u > 0) S.coins += refundAll(FULL_ST, u); save(); renderTop(); }
  const TUT_GIFT = 11; let giftT = 0;
  function tutGive() {
    clearTimeout(giftT); if (S.tutGift || !stOf()['1-7']) return;
    if (gaBusy || (hasLogin() && !(user && pulled))) { giftT = setTimeout(tutGive, 500); return; }
    S.tutGift = 1; const isNew = gain(TUT_GIFT); if (!isNew) CS(TUT_GIFT).sh = (CS(TUT_GIFT).sh || 0) + 1;
    save(); renderTop(); playGacha([{ kind: 'char', id: TUT_GIFT, isNew, rare: 3 }]);
  }
  function renderTrain() { // 기본 튜토리얼은 스토리 초반에 있음
    $('trBody').innerHTML = `<div class="tr-2"><div class="tr-top pr"><div><b>연습 경기</b><span>양 팀 선수를 직접 골라서 CPU와 경기</span></div><button data-go="prac">선수 고르기</button></div><div class="tr-top sp"><div><b>S+ 튜토리얼</b><span>S+ 선수마다 다른 전용 조작 · ${VolleyTut.HEROES.filter((h) => tutOf()['sp' + h.cid]).length}/${VolleyTut.HEROES.length} 완료</span></div><button data-go="splus">선수 고르기</button></div></div>`;
  }
  // S+ 튜토리얼: 다섯 명 중에서 고름(갖고 있지 않은 선수도 가능)
  function renderSplus() {
    $('spBody').innerHTML = VolleyTut.HEROES.map((h) => { const d = tutOf()['sp' + h.cid]; return `<button class="sp-c${d ? ' done' : ''}" data-h="${h.cid}"><canvas data-c="${h.cid}"></canvas>${d ? '<i>✓ 완료</i>' : ''}<b>${h.name}</b><span>${h.sub}</span></button>`; }).join('');
    requestAnimationFrame(() => document.querySelectorAll('#spBody canvas').forEach((c) => VB.drawPortrait(c, Number(c.dataset.c), { bust: true, team: 0 })));
  }
  $('spBody').addEventListener('click', (e) => { const b = e.target.closest('[data-h]'); if (b) VB.startTut(Number(b.dataset.h)); });
  // ---------- 연습 경기: 양 팀을 직접 고름. 모두 0돌파, 네 능력치 모두 0돌파 상한까지(갖고 있지 않은 선수도 가능) ----------
  let prT = 0, prR = 0; // 고르는 중인 팀(0 우리, 1 CPU)·자리
  const prOK = (a) => Array.isArray(a) && a.length === 3 && a.every((id, r) => V.CHARS[id] && V.CHARS[id].role === r && !V.sameIn(id, a, r));
  const PRC = () => { const d = S.prac && typeof S.prac === 'object' ? S.prac : (S.prac = {}); if (!prOK(d.me)) d.me = S.lineup.slice(); if (!prOK(d.cpu)) d.cpu = V.DEFAULT_LINEUP[1].slice(); if (d.main !== 1) d.main = d.main === 0 ? 0 : S.main === 1 ? 1 : 0; return d; };
  const fullSt = (id) => { const st = V.autoAlloc(id, V.poolOf(id)); return { st, plus: V.capsOf(id).map((c, i) => c - st[i]) }; };
  function pracMatch() {
    const d = PRC(), a = d.me.map(fullSt), b = d.cpu.map(fullSt);
    return { L: 0, m: 0, name: 'CPU', lv: 0.95, opp: d.cpu.slice(), bt: [0, 0, 0], st: b.map((x) => x.st), plus: b.map((x) => x.plus), any: true, mine: { lineup: d.me.slice(), main: d.main, st: a.map((x) => x.st), plus: a.map((x) => x.plus) } };
  }
  function renderPrac() {
    const d = PRC(), RN3 = ['WS', 'MB', 'SE'], gi = (c) => V.GRADES.indexOf(c.grade);
    const slot = (t, id, r) => `<button class="pr-s${t === prT && r === prR ? ' on' : ''}" data-t="${t}" data-r="${r}"><canvas data-c="${id}" data-tm="${t}"></canvas><b>${V.CHARS[id].name}</b><span>${RN3[r]} · ${V.CHARS[id].grade}${t === 0 && r === d.main ? ' · <em>조작</em>' : ''}</span></button>`;
    $('prL').innerHTML = `<div class="pr-t"><h3>우리 팀<div class="pr-m">조작 ${[0, 1].map((r) => `<button data-m="${r}" class="${d.main === r ? 'on' : ''}">${RN3[r]}</button>`).join('')}</div></h3><div class="pr-r">${d.me.map((id, r) => slot(0, id, r)).join('')}</div></div>
      <div class="pr-t cpu"><h3>CPU 팀<div class="pr-m"><button data-rand="1">무작위</button></div></h3><div class="pr-r">${d.cpu.map((id, r) => slot(1, id, r)).join('')}</div></div><button class="pr-go" id="prGo">경기 시작</button>`;
    const cur = (prT ? d.cpu : d.me)[prR], c0 = V.capsOf(cur);
    $('prH').innerHTML = `<b>${prT ? 'CPU 팀' : '우리 팀'} ${RN3[prR]} 고르기</b><span>${V.CHARS[cur].name} · 공 ${c0[0]} 수 ${c0[1]} 스 ${c0[2]} 점 ${c0[3]}</span>`;
    $('prG').innerHTML = V.CHARS.filter((c) => c.role === prR && !c.hide && !V.sameIn(c.id, prT ? d.cpu : d.me, prR)).sort((a, b) => gi(b) - gi(a) || a.id - b.id).map((c) => `<button class="pr-c${c.id === cur ? ' on' : ''}" data-id="${c.id}"><canvas data-c="${c.id}" data-tm="${prT}"></canvas><i>${c.grade}</i><b>${c.name}</b></button>`).join('');
    requestAnimationFrame(() => document.querySelectorAll('#pg-prac canvas').forEach((c) => VB.drawPortrait(c, Number(c.dataset.c), { bust: true, team: Number(c.dataset.tm) })));
  }
  $('prL').addEventListener('click', (e) => {
    const b = e.target.closest('button'), d = PRC(); if (!b) return;
    if (b.id === 'prGo') { const o = pracMatch(); VB.startCpu(o); return; }
    if (b.dataset.m) { d.main = Number(b.dataset.m); save(); }
    else if (b.dataset.rand) { d.cpu = [0, 1, 2].map((r) => { const l = V.CHARS.filter((c) => c.role === r && !c.hide); return l[Math.floor(Math.random() * l.length)].id; }); while (V.sameIn(d.cpu[2], d.cpu, 2)) d.cpu[2] = 4; save(); }
    else { prT = Number(b.dataset.t); prR = Number(b.dataset.r); }
    renderPrac();
  });
  $('prG').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (!b) return; const y = $('prG').scrollTop, d = PRC(); (prT ? d.cpu : d.me)[prR] = Number(b.dataset.id); save(); renderPrac(); $('prG').scrollTop = y; });
  $('trBody').addEventListener('click', (e) => { const to = e.target.closest('[data-go]'); if (to) { go(to.dataset.go); return; } });
  let mTab = 'd';
  function renderMission() {
    document.querySelectorAll('.ms-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.mt === mTab));
    const box = mTab === 'd' ? S.d : S.w, list = mTab === 'd' ? DAILY : WEEKLY, P = pts(box, list);
    let h = '';
    if (mTab === 'd') {
      $('msPts').innerHTML = '';
      h += `<div class="ms-head"><div style="flex:2">일일 미션을 완료하면 보상을 얻는다. (${Math.min(P, DAILY_GOAL)}/${DAILY_GOAL}P)</div><div class="bar"><i style="width:${Math.min(100, P / DAILY_GOAL * 100)}%"></i></div><div>코인 ${DAILY_REWARD}</div><button data-claim="daily" ${S.d.dClaim || P < DAILY_GOAL ? 'disabled' : 'class="ok"'}>${S.d.dClaim ? '받음' : '보상 수령'}</button></div>`;
    } else {
      $('msPts').innerHTML = `<b>${P.toLocaleString()}</b> /10,000P`;
      h += `<div class="ms-head" style="justify-content:space-around">` + WEEK_MS.map((x, i) => {
        const got = S.w.ms.includes(i), can = !got && P >= x.at;
        return `<div style="text-align:center"><div>${x.at.toLocaleString()}P</div><div style="font-weight:700">코인 ${x.coins}</div><button data-claim="wm${i}" ${can ? 'class="ok"' : 'disabled'} style="width:64px;margin-top:4px">${got ? '받음' : '받기'}</button></div>`;
      }).join('') + `</div>`;
    }
    for (const m of list) {
      const c = Math.min(box.c[m.id] || 0, m.n), done = c >= m.n, got = box.got.includes(m.id);
      h += `<div class="ms-row ${done && !got ? 'done' : ''} ${got ? 'got' : ''}"><i class="ck"></i><div class="nm">${m.name}</div><div class="pr">${c}/${m.n}</div><div class="pt">+${m.p}P</div>` +
        (got ? `<button disabled>완료</button>` : done ? `<button data-claim="${m.id}">+${m.p}P</button>` : `<button data-go="play">이동</button>`) + `</div>`;
    }
    $('msBody').innerHTML = h;
  }
  $('msBody').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.go) return go(b.dataset.go);
    const id = b.dataset.claim; if (!id) return;
    const box = mTab === 'd' ? S.d : S.w;
    if (id === 'daily') { if (!S.d.dClaim && pts(S.d, DAILY) >= DAILY_GOAL) { S.d.dClaim = true; S.coins += DAILY_REWARD; } }
    else if (id.startsWith('wm')) { const i = Number(id.slice(2)), x = WEEK_MS[i]; if (!S.w.ms.includes(i) && pts(S.w, WEEKLY) >= x.at) { S.w.ms.push(i); S.coins += x.coins; } }
    else if (!box.got.includes(id)) box.got.push(id);
    save(); renderMission(); renderTop();
  });
  document.querySelectorAll('.ms-tabs button').forEach((b) => b.addEventListener('click', () => { mTab = b.dataset.mt; renderMission(); }));

  // 선수 관리
  let filt = -1, pick = -1;
  const RK = ['WS', 'MB', 'SE'];
  function pcard(id, extra) {
    const ch = V.CHARS[id];
    const sn = statNums(id, CS(id).bt), KM = { speed: 'spd', jump: 'jmp', power: 'atk', reach: 'def' };
    const st = (k, lab) => `<span>${lab}</span><i><b style="width:${Math.round(Math.max(0.04, Math.min(1, (sn[KM[k]] - 90) / 120)) * 100)}%"></b></i>`;
    return `<div class="pc r${ch.role} ${extra || ''}" data-id="${id}"><canvas></canvas><div class="pr"><span class="gt ${gk(grOf(id))}">${grOf(id)}</span> · ${RK[ch.role]}${CS(id).bt ? ' +' + CS(id).bt : ''}</div>${extra && extra.includes('nown') ? '<div class="pno">미보유</div>' : ''}` +
      `<div class="stats">${st('power', '공격')}${st('reach', '수비')}${st('speed', '속도')}${st('jump', '점프')}</div><div class="pn">${ch.name}</div></div>`;
  }
  // 내 팀 카드에 보이는 실제 수준: 한결은 백시우가 없으면 C-
  const bondG = (id, lu) => { const m = V.MATE[id]; return m == null || id === 58 || lu.includes(m) ? null : 'C-'; };
  function renderTeam() {
    $('tmSlots').innerHTML = S.lineup.map((id, r) => pcard(id, (r === S.main ? 'main' : '') + (r === pick ? ' pick' : '') + '" data-slot="' + r).replace('<div class="pn">', r === S.main ? '<div class="pm">주전</div><div class="pn">' : '<div class="pn">').replace(/<span class="gt [^"]*">[^<]*<\/span>/, (z) => { const g = bondG(id, S.lineup); return g ? `<span class="gt ${gk(g)}">${g}</span>` : z; })).join('');
    // 주전 표시가 역할 배지와 겹치지 않게: 배지는 오른쪽 위, 주전은 왼쪽 위
    document.querySelectorAll('.tm-filter button').forEach((b) => b.classList.toggle('on', Number(b.dataset.f) === filt));
    const gi = (c) => V.GRADES.indexOf(grOf(c.id));
    $('tmGrid').innerHTML = V.CHARS.filter((c) => !c.hide && (filt < 0 || c.role === filt)).slice().sort((a, b) => owns(b.id) - owns(a.id) || gi(b) - gi(a) || a.id - b.id).map((c) => pcard(c.id, (S.lineup.includes(c.id) ? 'sel' : '') + (owns(c.id) ? '' : ' nown') + (pick >= 0 ? (c.role === pick && owns(c.id) && !V.sameIn(c.id, S.lineup, pick) ? ' can' : ' dim') : ''))).join('');
    const pose = (id) => ['spikeCard', 'blockCard', 'recv'][V.CHARS[id].role]; // 스파이커는 스파이크, 블로커는 블로킹, 세터는 리시브 자세
    // 인물을 칸에 꽉 차게 가운데로: 내 팀은 전신(셋의 크기 차이는 1.3배까지), 목록은 조금 더 키우고 발목 쪽을 자름
    const L = [...document.querySelectorAll('#tmSlots .pc')].map((el) => [el.querySelector('canvas'), Number(el.dataset.id), { pose: pose(Number(el.dataset.id)), team: 0, area: { t: $('app').classList.contains('short') ? 44 : 34 /* 휴대폰: 등급 칸 아래의 주전 표시까지 비움 */, b: $('app').classList.contains('short') ? 5 : 10, s: 9, ground: true } }]), cap = L[0] && L[0][0].offsetWidth ? VB.areaCap(L, 1.3) : 0;
    for (const [c, id, o] of L) { o.area.cap = cap; VB.drawPortrait(c, id, o); }
    // 앉은 자세(세터)는 낮아서 혼자 커지므로, 몸 크기를 다른 포지션(기준 선수들의 평균)과 같게 묶고 아래쪽에 앉힘
    const gc = document.querySelector('#tmGrid .pc canvas'), ga = { t: 6, b: 0, s: 6, over: 1.22 }, REF = [6, 25, 26, 168, 169], gcap = gc && gc.offsetWidth ? REF.reduce((a, id) => a + VB.areaCap([[gc, id, { pose: pose(id), team: 0, area: ga }]], 1), 0) / REF.length * 1.04 : 0;
    document.querySelectorAll('#tmGrid .pc').forEach((el) => { const id = Number(el.dataset.id), se = V.CHARS[id].role === 2; VB.drawPortrait(el.querySelector('canvas'), id, { pose: pose(id), team: 0, area: se ? Object.assign({}, ga, { over: 1, b: 5, cap: gcap, dn: 0.95 }) : ga }); });
  }
  // 왼쪽 자리를 누르면 교체 모드: 같은 포지션 선수만 밝게, 누르면 그 자리에 들어감
  $('tmSlots').addEventListener('click', (e) => {
    const el = e.target.closest('.pc'); if (!el) return;
    const r = Number(el.dataset.slot);
    pick = pick === r ? -1 : r;
    if (pick >= 0 && filt >= 0 && filt !== pick) filt = -1;
    renderTeam();
  });
  $('tmGrid').addEventListener('click', (e) => {
    const el = e.target.closest('.pc'); if (!el) return;
    const id = Number(el.dataset.id);
    if (pick >= 0) {
      if (V.CHARS[id].role !== pick || !owns(id) || V.sameIn(id, S.lineup, pick)) return; // 서사라는 윙과 세터로 동시에 못 섬 // 어두운 선수(다른 포지션·미보유)는 못 고름
      S.lineup[pick] = id; pick = -1; save(); renderTeam(); renderTop && renderTop(); return;
    }
    openChar(id);
  });
  document.querySelectorAll('.tm-filter button').forEach((b) => b.addEventListener('click', () => { filt = Number(b.dataset.f); renderTeam(); }));

  // ---------- 캐릭터 상세 ----------
  let chId = 0, chTab = 'grow';
  const RN = ['WS', 'MB', 'SE'];
  const ICS = {
    atk: '<svg viewBox="0 0 24 24"><path d="M12 2 C9 7 14 8 11 13 C10 10 8 9 7 12 C5 16 8 22 12 22 C17 22 19 18 18 14 C17 11 15 10 15 7 C13 9 13 5 12 2 Z"/></svg>',
    def: '<svg viewBox="0 0 24 24"><path d="M12 2 L20 5 V11 C20 16 16.5 20 12 22 C7.5 20 4 16 4 11 V5 Z"/></svg>',
    spd: '<svg viewBox="0 0 24 24"><path d="M13 2 L5 13 H11 L9 22 L19 9 H13 Z"/></svg>',
    jmp: '<svg viewBox="0 0 24 24"><path d="M12 3 L20 12 H15 V21 H9 V12 H4 Z"/></svg>',
  };
  // 화면에 보이는 능력치 숫자(경기에서 쓰는 실제 값에서 계산)
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  // 백시우의 등급: 스토리에서 이 편들을 끝낼 때마다 한 단계씩(C- → … → 서명고를 마치면 A+ → 인페르노 네로 S-·S → 탑에서 S+)
  const SIU_AT = ['1-7', '2-8', '3-4', '3-8', '3-12', '5-9', '6-8', '7-9', '8-6', '9-5', '10-8'];
  const siuG = () => SIU_AT.filter((x) => stOf()[x]).length;
  const grOf = (id) => (id === 58 ? V.GRADES[siuG()] : V.CHARS[id].grade), exOf = (id) => (id === 58 ? V.siuPlus(siuG()) : [0, 0, 0, 0]);
  const statNums = (id, lv) => { const x = exOf(id), v = V.statVals(id, lv, stFor(id)).map((y, i) => y + x[i]); return { atk: v[0], def: v[1], spd: v[2], jmp: v[3] }; }; // 능력치(코인 성장 + 돌파 보너스)
  const TRAIT_NOW = {
    smash: (R) => `현재: PERFECT 스파이크 공 속도 +${Math.round((R.smash - 1) * 100)}%`,
    dash: (R) => `현재: 슬라이딩 거리 +${Math.round((R.slideMul - 1) * 100)}%`,
    wall: (R) => `현재: 블로킹 범위 +${Math.round((R.wallMul - 1) * 100)}%`,
    quick: (R) => `현재: 속공 공 속도 +${((R.quickMul - 1) * 100).toFixed(1)}%`,
    precise: (R) => `현재: 토스 빗나감 -${Math.round((1 - R.setErr) * 100)}%`,
    guard: (R) => `현재: 리시브 체력 소모 -${Math.round((1 - R.recvCost) * 100)}%`,
    thunder: (R) => `현재: 번개 점프면 최고 타점 ${(R.top + 0.28).toFixed(2)} m, 공 속도 ${Math.round((R.maxKmh + 20) * V.SHOW_KMH)} km/h`,
  };
  function btText(id, lv) {
    const own = V.btLines(id, lv, V.charStats(id, lv, stFor(id), exOf(id)).sv[0]).map(([n, ...x]) => `<br><br>[${n}]<br>${x.map((y) => '&nbsp;' + y).join('<br>')}`).join(''); // 선수별 돌파 특성
    if (lv <= 0) return '<div style="opacity:.6">돌파 전 기본 능력치</div>' + own.replace('<br><br>', '<br>');
    const ch = V.CHARS[id], a = statNums(id, 0), b = statNums(id, lv), R = V.charStats(id, lv);
    const NM = { atk: '공격력', def: '수비력', spd: '스피드', jmp: '점프력' };
    const lines = Object.keys(NM).filter((k) => b[k] !== a[k]).map((k) => `${NM[k]} +${b[k] - a[k]}`);
    if (own) return `[스테이터스]<br>${lines.length ? lines.map((x) => '&nbsp;' + x).join('<br>') : '&nbsp;-'}${own}`;
    const tn = ch.trait && TRAIT_NOW[ch.trait.id];
    return `[스테이터스]<br>${lines.map((x) => '&nbsp;' + x).join('<br>')}` + (tn ? `<br><br>[${ch.trait.name}]<br>&nbsp;${tn(R).replace('현재: ', '')}` : '');
  }
  // 센시티브 블로킹(선수별 켜기·끄기): 발끝이 네트 끝에 맞는 높이까지만 블로킹 점프
  window.LOBBY.sens = (lu) => { lu = lu || S.lineup; return [...lu.slice(0, 3).map((id) => !!CS(id).sb), !CS(lu[2]).fo]; }; // [윙, 미들, 세터 센시티브 블로킹, 세터 전위 토스]
  // 전위 토스(세터만 켜기·끄기, 기본은 켜짐. 끄면 chars[].fo = true): 모든 토스를 네트 바로 앞으로. 천방지축을 켜 두면 천방지축이 먼저
  function frontRow() {
    if (V.CHARS[chId].role !== 2) return '';
    const on = !CS(chId).fo;
    return `<div class="sens"><div><b>전위 토스</b><small>모든 토스를 전위로 올린다.</small></div><button id="fsBtn" class="${on ? 'on' : ''}" ${owns(chId) ? '' : 'disabled'}>${on ? 'ON' : 'OFF'}</button></div>`;
  }
  function sensRow() {
    const cs = CS(chId), ft = V.blkFoot(chId, cs.bt, stFor(chId)), hi = ft > V.C.NET_H, on = !!cs.sb;
    return `<div class="sens"><div><b>센시티브 블로킹</b><small>${hi ? `블로킹 높이를 낮추는 대신 공격력이 ${V.sensAtk(chId, cs.bt, stFor(chId))[1]} 오른다.` : '이 선수에게는 효과가 없다.'}</small></div><button id="sensBtn" class="${on ? 'on' : ''}" ${owns(chId) ? '' : 'disabled'}>${on ? 'ON' : 'OFF'}</button></div>`;
  }
  $('chBody').addEventListener('click', (e) => { if (!e.target.closest('#sensBtn')) return; const cs = CS(chId); cs.sb = !cs.sb; save(); renderChar(); });
  $('chBody').addEventListener('click', (e) => { if (!e.target.closest('#fsBtn')) return; const cs = CS(chId); cs.fo = !cs.fo; save(); renderChar(); });
  function openChar(id) { chId = id; chTab = 'grow'; go('char'); }
  function renderChar() {
    trimSt(chId); const ch = V.CHARS[chId], cs = CS(chId), lv = cs.bt;
    $('chArtBox').className = 'ch-art r' + ch.role;
    $('chNum').textContent = ch.num;
    $('chGrade').textContent = grOf(chId);
    $('chRing').className = 'ch-ring ' + gk(grOf(chId));
    $('chRingArc').style.strokeDasharray = `${127 * lv / V.BT_MAX} 170`; // 돌파 진행(270도 고리)
    $('chBtTag').textContent = lv >= V.BT_MAX ? 'MAX' : `돌파 ${lv}`;
    $('chName').textContent = ch.name;
    $('chSub').textContent = `${RN[ch.role]} / ${ch.cm} cm${ch.pers ? ' / ' + ch.pers : ''} / 돌파 ${lv}`;
    const inTeam = S.lineup[ch.role] === chId, dup = !inTeam && V.sameIn(chId, S.lineup, ch.role);
    $('chJoin').querySelector('span').textContent = inTeam ? '내 팀' : !owns(chId) ? '미보유' : dup ? `이미 ${RN[2 - ch.role]}로 출전` : '교체'; $('chJoin').disabled = inTeam || dup || !owns(chId); $('chJoin').classList.toggle('on', inTeam);
    const isMain = inTeam && S.main === ch.role;
    // 내 팀에 넣기 = 같은 포지션 자리 교체 / 주전으로 = 이미 내 팀인 선수를 조작할 선수로(세터는 조작 불가라 없음)
    $('chMain').style.display = 'none'; // 주전(조작 선수)은 경기 시작 전 준비 화면에서 고름
    $('chMain').querySelector('span').textContent = isMain ? '주전' : '주전으로'; $('chMain').disabled = isMain; $('chMain').classList.toggle('on', isMain);
    $('chJoin').title = inTeam ? '' : `지금 ${RN[ch.role]} 자리의 ${V.CHARS[S.lineup[ch.role]].name} 대신 들어갑니다`;
    document.querySelectorAll('.ch-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.ct === chTab));
    let h = '';
    if (chTab === 'grow') {
      // 능력치 성장: 코인으로 1씩(능력치별 최대치·등급 합 안에서). 돌파 보너스는 따로 더해짐
      const al = V.cleanAlloc(chId, stFor(chId)), b0 = V.baseAlloc(chId), cap = V.capsOf(chId), xs = exOf(chId), xsum = xs.reduce((x, y) => x + y, 0), sv = V.statVals(chId, lv, stFor(chId)).map((y, i) => y + xs[i]);
      const used = V.allocUsed(chId, stFor(chId)), gsum = V.sumMax(chId), sum = al.reduce((x, y) => x + y, 0), upc = V.upCost(chId, used);
      const pool = V.poolMax(chId), full = autoSt(chId);
      const canUp = (i) => owns(chId) && used < pool && sum < gsum && al[i] < cap[i] && (tester || S.coins >= upc);
      const KEYS = ['atk', 'def', 'spd', 'jmp'], NM = ['공격력', '수비력', '스피드', '점프력'];
      const row = (i) => { const FW = 230, btv = sv[i] - al[i] - xs[i];
        return `<div class="stt">${ICS[KEYS[i]]}<span>${NM[i]}</span><div class="sbw"><small>기본 ${b0[i] + xs[i]}${al[i] > b0[i] ? ' + 성장 ' + (al[i] - b0[i]) : ''}${btv ? ' + 돌파 ' + btv : ''}</small><div class="sb"><u style="width:${Math.min(1, (cap[i] + btv + xs[i]) / FW) * 100}%"></u><i style="width:${sv[i] / FW * 100}%"></i></div></div>` +
          `<div class="sv">${sv[i]}${full ? '' : `<small>최대 ${cap[i] + btv + xs[i]}</small>`}</div>${full ? '' : `<button class="st-up st-dn" data-dn="${i}" ${owns(chId) && !full && al[i] > b0[i] ? '' : 'disabled'}>−</button><button class="st-up" data-up="${i}" ${canUp(i) ? '' : 'disabled'}>+</button>`}</div>`; };
      const R = V.charStats(chId, lv, stFor(chId), xs);
      h += (ch.maxed || full ? `<div class="st-head"><b>${chId !== FULL_ST && full ? `${V.CHARS[ch.alt].name}의 성장을 함께 씀` : full ? '성장 포인트 모두 찍음' : '능력치 모두 최대'}</b><span>능력치 합 ${sum + xsum}</span></div>` : `<div class="st-head"><b>성장 포인트 ${used} / ${pool}</b><span>능력치 합 ${sum + xsum} / ${gsum + xsum}</span><span>다음 +1: ${used >= pool || sum >= gsum ? '-' : (tester ? 0 : upc) + ' 코인'}</span></div>`) +
        [0, 1, 2, 3].map(row).join('') +
        (used > 0 && owns(chId) && !full ? `<div class="st-reset"><button id="stReset">성장 전부 되돌리기 (+${tester ? 0 : refundAll(chId, used).toLocaleString()} 코인)</button></div>` : '') +
        frontRow() + sensRow() +
        `<div class="st-perf">최고 공 속도 <b>${Math.round(R.maxKmh * V.SHOW_KMH)}</b> km/h · 최고 타점 <b>${R.top.toFixed(2)}</b> m · 달리기 <b>${R.speed.toFixed(1)}</b> m/s</div>`;
      const cost = lv < V.BT_MAX ? V.BT_COST[lv] : 0;
      const chev = '<svg viewBox="0 0 74 40">' + [0, 14, 28, 42].map((x, i) => `<path d="M${x + 4} 6 L${x + 18} 20 L${x + 4} 34" fill="none" stroke="${['#f2b632', '#f5a23a', '#f08a3a', '#ec7a3a'][i]}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`).join('') + '</svg>';
      h += `<div class="ch-shard"><span class="shard"></span>${ch.name}의 노력의 조각 x${tester ? '∞' : cs.sh}</div>` +
        `<div class="ch-bt"><div class="bt-seg">${Array.from({ length: V.BT_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>` +
        (lv < V.BT_MAX ? `<button class="bt-go" id="btGo" ${tester || cs.sh >= cost ? '' : 'disabled'}><span class="shard"></span>돌파 <small>×${cost}</small></button>` : `<button class="bt-go" disabled>최대 돌파</button>`) +
        (tester && lv > 0 ? `<button class="bt-go" id="btReset" style="min-width:0">초기화</button>` : '') + `</div>` +
        `<div class="bt-cmp"><div><h4>${lv ? '돌파 ' + lv : '기본'}</h4>${btText(chId, lv)}</div>` + (lv < V.BT_MAX ? `<div class="arr">${chev}</div><div><h4>돌파 ${lv + 1}</h4>${btText(chId, lv + 1)}</div>` : '') + `</div>` +
        `<div class="ch-note">같은 선수를 또 뽑으면 노력의 조각을 얻는다.</div>`;
    } else if (chTab === 'info') {
      h += `${ch.quote ? `<div class="info-q">${ch.quote}</div>` : ''}<div class="info-s">${ch.story}</div>` +
        `<div class="info-g">${ch.bday ? `<div><b>생일</b><span>${ch.bday}</span></div>` : ''}<div><b>등번호</b><span style="color:#ffd36a">${ch.num}</span></div>${ch.motto ? `<div class="wide"><b>좌우명</b><span style="font-size:15px">${ch.motto}</span></div>` : ''}</div>`;
    } else {
      const R = V.charStats(chId, lv);
      if (!ch.traits.length) h += `<div style="opacity:.6;padding:20px 4px">특성이 없다.</div>`;
      for (const tr of ch.traits) {
        const now = TRAIT_NOW[tr.id] && (tr.v == null || ['smash', 'wall', 'precise', 'guard'].includes(tr.id)) ? TRAIT_NOW[tr.id](R) : '';
        h += `<div class="tr-card${tr.active ? ' act' : ''}">${tr.active ? `<canvas class="tr-ic" data-sk="${tr.id}"></canvas>` : ''}<div><h3>${tr.name}${tr.active ? ' <span class="tr-tag">액티브</span>' : ''}</h3><p>${tr.desc}</p>${now ? `<div class="tr-now">${now}</div>` : ''}</div></div>`;
      }
    }
    $('chBody').innerHTML = h;
    requestAnimationFrame(() => { $('chBody').querySelectorAll('canvas[data-sk]').forEach((c) => VB.drawSkillIcon && VB.drawSkillIcon(c, c.dataset.sk)); VB.drawGymBg && VB.drawGymBg($('chBg')); VB.drawPortrait($('chArt'), chId, { pose: 'ready', team: 0, area: { t: 26, b: 22, s: 44, ground: true } }); });
  }
  function refundAll(cid, used) { let t = 0; for (let u = 0; u < used; u++) t += V.upCost(cid, u); return t; } // 성장에 쓴 코인 합
  document.querySelectorAll('.ch-tabs button').forEach((b) => b.addEventListener('click', () => { chTab = b.dataset.ct; renderChar(); }));
  // 능력치 +/− 길게 누르면 빠르게 연속으로(0.35초 뒤부터 점점 빨라짐)
  { let rep0 = null, repT = null;
    const stopRep = () => { clearTimeout(rep0); clearInterval(repT); rep0 = repT = null; };
    $('chBody').addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.st-up'); if (!b || b.disabled) return;
      const sel = b.dataset.up != null ? `[data-up="${b.dataset.up}"]` : `[data-dn="${b.dataset.dn}"]`;
      stopRep();
      rep0 = setTimeout(() => { let n = 0; repT = setInterval(() => { const el = $('chBody').querySelector('.st-up' + sel); if (!el || el.disabled) { stopRep(); return; } el.click(); if (++n === 10) { clearInterval(repT); repT = setInterval(() => { const el2 = $('chBody').querySelector('.st-up' + sel); if (!el2 || el2.disabled) { stopRep(); return; } el2.click(); }, 30); } }, 70); }, 350);
    });
    for (const ev2 of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ev2, stopRep);
  }
  $('chBody').addEventListener('click', (e) => {
    const dnB = e.target.closest('.st-dn');
    if (dnB) { // 능력치 -1: 그 1점에 쓴 코인 100% 환불(마지막으로 올린 1점 값 = 지금 성장 포인트 하나 아래의 가격)
      const i = Number(dnB.dataset.dn), cs = CS(chId), al = V.cleanAlloc(chId, cs.st), b0 = V.baseAlloc(chId), used = V.allocUsed(chId, cs.st);
      if (!owns(chId) || autoSt(chId) || al[i] <= b0[i] || used <= 0) return;
      if (!tester) S.coins += V.upCost(chId, used - 1);
      al[i]--; cs.st = al; save(); renderChar(); renderTop(); return;
    }
    if (e.target.id === 'stReset') { // 성장 전부 되돌리기: 쓴 코인 전부 환불
      const cs = CS(chId), used = V.allocUsed(chId, cs.st);
      if (!owns(chId) || autoSt(chId) || used <= 0) return;
      if (!tester) S.coins += refundAll(chId, used);
      cs.st = V.baseAlloc(chId); save(); renderChar(); renderTop(); return;
    }
    const upB = e.target.closest('.st-up');
    if (upB) { // 능력치 +1(코인)
      const i = Number(upB.dataset.up), cs = CS(chId), ch = V.CHARS[chId], al = V.cleanAlloc(chId, cs.st), used = V.allocUsed(chId, cs.st), cost = V.upCost(chId, used);
      if (!owns(chId) || autoSt(chId) || used >= V.poolMax(chId) || al.reduce((x, y) => x + y, 0) >= V.sumMax(chId) || al[i] >= V.capsOf(chId)[i]) return;
      if (!tester) { if (S.coins < cost) return; S.coins -= cost; }
      al[i]++; cs.st = al; save(); renderChar(); renderTop(); return;
    }
    if (e.target.id === 'btReset' && tester) { CS(chId).bt = 0; save(); renderChar(); return; }
    if (e.target.id !== 'btGo') return;
    const cs = CS(chId), cost = V.BT_COST[cs.bt];
    if (cs.bt < V.BT_MAX && tester) { cs.bt++; save(); renderChar(); }
    else if (cs.bt < V.BT_MAX && cs.sh >= cost) { cs.sh -= cost; cs.bt++; save(); renderChar(); }
  });
  // ---------- 경기 전 준비: 조작할 선수 + 로테이션 ----------
  let preCb = null, preSel = -1, preLu = null; const PL = () => preLu || S.lineup; // preLu: 아레나 팀
  const RFULL = ['윙스파이커', '미들블로커', '세터'];
  const SLOTN = ['맨 뒤', '가운데', '네트 앞'], SVN = [1, 3, 2]; // 서브 순서: 맨 뒤 → 네트 앞 → 가운데
  function renderPre() {
    S.rot = V.cleanRot(S.rot);
    $('preRot').innerHTML = S.rot.map((r, i) => { const id = PL()[r], ch = V.CHARS[id];
      return `<div class="pre-sw"><button class="pre-slot r${r} ${i === preSel ? 'pick' : ''}" data-i="${i}"><div class="ps-t">${SVN[i]}번 서브 · ${SLOTN[i]}</div><canvas data-c="${id}"></canvas><div class="ps-n"><b>${ch.name}</b><span>${grOf(id)} · ${RK[r]}</span></div></button></div>`; }).join('');
    $('preMain').innerHTML = [0, 1].map((r) => { const ch = V.CHARS[PL()[r]];
      return `<button class="pre-mb ${S.main === r ? 'on' : ''}" data-r="${r}"><canvas data-c="${ch.id}"></canvas><div><b>${ch.name}</b><span>${RFULL[r]}</span></div></button>`; }).join('');
    $('preHint').textContent = preSel < 0 ? '두 자리를 차례로 누르면 서로 바뀐다.' : `${SLOTN[preSel]} 자리와 바꿀 자리 선택`;
    requestAnimationFrame(() => document.querySelectorAll('#preOv canvas').forEach((c) => VB.drawPortrait(c, Number(c.dataset.c), { bust: true, team: 0 })));
  }
  function pre(cb, lu) { preLu = lu || null; preCb = cb; preSel = -1; $('preOv').classList.add('on'); renderPre(); }
  $('preRot').addEventListener('click', (e) => {
    const el = e.target.closest('.pre-slot'); if (!el) return; const i = Number(el.dataset.i);
    if (preSel < 0) preSel = i; else { if (preSel !== i) { const r = S.rot.slice(); [r[preSel], r[i]] = [r[i], r[preSel]]; S.rot = r; save(); } preSel = -1; }
    renderPre();
  });
  $('preMain').addEventListener('click', (e) => { const el = e.target.closest('.pre-mb'); if (!el) return; S.main = Number(el.dataset.r); save(); renderPre(); renderTop && renderTop(); });
  $('preGo').addEventListener('click', () => { $('preOv').classList.remove('on'); const f = preCb; preCb = null; if (f) f(); });
  $('preNo').addEventListener('click', () => { $('preOv').classList.remove('on'); preCb = null; });
  $('chJoin').addEventListener('click', () => { const ch = V.CHARS[chId]; if (!owns(chId) || V.sameIn(chId, S.lineup, ch.role)) return; S.lineup[ch.role] = chId; save(); renderChar(); });
  $('chMain').addEventListener('click', () => { const ch = V.CHARS[chId]; if (ch.role === 2 || S.lineup[ch.role] !== chId) return; S.main = ch.role; save(); renderChar(); });
  $('chBack').addEventListener('click', () => go('team'));

  // 설정
  $('name').value = S.name || '';
  $('name').addEventListener('input', () => { S.name = $('name').value.trim(); save(); });
  // 음량: 전체 · 배경음악 · 효과음 · 관중
  const volFix = () => (S.vol = Object.assign({ all: 100, bgm: 60, sfx: 100, crowd: 100 }, S.vol || {}));
  function volUI() { volFix(); for (const k of ['all', 'bgm', 'sfx', 'crowd']) { $('vol_' + k).value = S.vol[k]; $('volv_' + k).textContent = S.vol[k]; } }
  volUI();
  for (const k of ['all', 'bgm', 'sfx', 'crowd']) {
    const el = $('vol_' + k), out = $('volv_' + k);
    // 계정 기록을 불러오면 S가 통째로 바뀌므로 매번 S.vol을 다시 잡음(전엔 여기서 막혀 조절이 안 됐음)
    el.addEventListener('input', () => { volFix()[k] = Number(el.value); out.textContent = el.value; if (typeof bgmVol === 'function') bgmVol(); VB.applyOptions && VB.applyOptions(); });
    el.addEventListener('change', () => save());
  }
  for (const [id, key] of [['optSound', 'sound'], ['optDiag', 'diag'], ['optHQ', 'hq']]) {
    $(id).checked = !!S[key];
    $(id).addEventListener('change', () => { S[key] = $(id).checked; save(); VB.applyOptions && VB.applyOptions(); });
  }

  function applyAll() { // 서버 저장 데이터를 불러온 뒤 화면 반영
    S.lineup = V.cleanLineup(S.lineup, 0); S.chars = S.chars || {};
    $('name').value = S.name || '';
    for (const [id, key] of [['optSound', 'sound'], ['optDiag', 'diag'], ['optHQ', 'hq']]) $(id).checked = !!S[key];
    volUI(); if (typeof bgmVol === 'function') bgmVol();
    VB.applyOptions && VB.applyOptions(); window.LOBBY.refresh();
  }
  // 탭 이동
  function go(tab) {
    musicGet(tab);
    if (tab !== 'team') pick = -1; // 교체 모드 해제
    rollDays();
    document.querySelectorAll('.lb-page').forEach((p) => p.classList.toggle('on', p.id === 'pg-' + tab));
    document.querySelectorAll('.lb-nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab || (tab === 'play' && b.dataset.tab === 'home')));
    if (tab === 'home') renderHome(); else if (tab === 'play') renderPlay(); else if (tab === 'mission') renderMission(); else if (tab === 'team') renderTeam(); else if (tab === 'char') renderChar(); else if (tab === 'tower') renderTower(); else if (tab === 'raid') renderRaid(); else if (tab === 'arena') { arEd = null; renderArena(); } else if (tab === 'train') renderTrain(); else if (tab === 'prac') renderPrac(); else if (tab === 'splus') renderSplus(); else if (tab === 'story') { renderStory(); tutGive(); } else if (tab === 'league') { if (!lgFree()) return go('play'); renderLeague(); } else if (tab === 'gacha') renderGacha();
    document.querySelector('.lb-top').style.display = tab === 'char' || tab === 'home' ? 'none' : '';
    renderTop();
  }
  document.querySelectorAll('#menu [data-tab]').forEach((b) => b.addEventListener('click', () => { go(b.dataset.tab); }));
  const hasLogin = () => { try { return !!(user || localStorage.getItem('spike-auth')); } catch (e) { return !!user; } };
  window.LOBBY.go = go;
  window.LOBBY.refresh = () => { const on = document.querySelector('.lb-page.on'); go(on ? on.id.slice(3) : 'home'); };
  addEventListener('resize', () => setTimeout(window.LOBBY.refresh, 60));
  // ---------- 로딩 화면: 음악·효과음·계정 기록을 받은 뒤 「터치해 시작」. 누르는 순간 음악이 서서히 시작됨 ----------
  let started = false, bgmFade = true, ldReady = false, ldT0 = Date.now(), ldShown = 0;
  const LD = { bgm: 0, sfx: 0, acct: 0 }, LDW = { bgm: 0.62, sfx: 0.13, acct: 0.15 }, LD_MAX = 15000; // 인터넷이 느려도 15초면 시작할 수 있음(음악은 받는 대로 나옴)
  const ldSet = (k, v) => { LD[k] = Math.max(LD[k], Math.min(1, v)); };
  function getProg(url, cb) { // 받은 만큼 진행률을 알려 주며 받기
    return fetch(url).then(async (r) => {
      const n = Number(r.headers.get('content-length')) || 0; if (!r.ok) throw new Error('load'); if (!r.body || !r.body.getReader || !n) return r.arrayBuffer();
      const rd = r.body.getReader(), parts = []; let got = 0;
      for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; cb(Math.min(1, got / n)); }
      const out = new Uint8Array(got); let o = 0; for (const c of parts) { out.set(c, o); o += c.length; } return out.buffer;
    });
  }
  function ldTick() {
    if (started) return;
    if (!hasLogin() || (user && pulled) || Date.now() - ldT0 > 7000) ldSet('acct', 1); // 계정 서버가 안 열리면 7초만 기다림(시작한 뒤 이어서 맞춤)
    const p = 0.1 + Object.keys(LDW).reduce((a, k) => a + LDW[k] * LD[k], 0), late = Date.now() - ldT0 > LD_MAX;
    ldShown = Math.max(ldShown, late ? 1 : p); $('ldBar').style.width = ldShown * 100 + '%'; $('ldPc').textContent = Math.round(ldShown * 100) + '%';
    $('ldTx').textContent = LD.bgm < 1 ? '음악을 불러오는 중' : LD.sfx < 1 ? '효과음을 불러오는 중' : '내 기록을 불러오는 중';
    if (!ldReady && ldShown > 0.995) { ldReady = true; setTimeout(() => { $('load').classList.add('ready'); ldAuth(); ldArt(); upBack(); }, 260); return; }
    if (!ldReady) setTimeout(ldTick, 80);
  }
  // ---------- 새 버전 자동 새로고침 ----------
  // 메뉴에 있고, 경기·스토리·뽑기·경기 준비·방 대기 중이 아니고, 글자를 쓰는 중도 아니고, 4초 동안 아무것도 안 눌렀을 때만. 저장이 다 올라간 뒤에 새로고침하고, 보던 탭으로 돌아옴
  const UPK = 'va-up'; let upIn = Date.now(), upAt = 0, upBusy = false;
  for (const ev of ['pointerdown', 'pointermove', 'touchmove', 'keydown', 'wheel']) addEventListener(ev, () => { upIn = Date.now(); }, { passive: true, capture: true });
  const upVis = (id) => { const e = $(id); if (!e) return false; const c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && Number(c.opacity) > 0.02 && e.getClientRects().length > 0; };
  const upIdle = () => !document.hidden && Date.now() - upIn > 4000 && !syncing && !!VB.idle && VB.idle() && $('menu').style.display !== 'none' && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '') && !['preOv', 'gaOv', 'over', 'npz', 'tut', 'tutCard', 'pauseOv', 'ctrlEd', 'sty', 'styCard', 'styMv'].some(upVis);
  async function upCheck() {
    if (upBusy || Date.now() - upAt < 20000 || !upIdle()) return; upBusy = true; upAt = Date.now();
    try {
      const r = await fetch('ver', { cache: 'no-store' }), v = r.ok ? (await r.text()).trim() : ''; let last = {}; try { last = JSON.parse(sessionStorage.getItem(UPK) || '{}'); } catch (e) {}
      if (/^\d+\.\d+\.\d+$/.test(v) && v !== VB.ver && !(last.v === v && Date.now() - last.t < 600000)) { // 새로고침했는데도 옛 화면이면 10분은 다시 안 함(끝없이 반복되지 않게)
        await flushSave();
        if (!(user && dirty) && upIdle()) { const on = document.querySelector('.lb-page.on'); sessionStorage.setItem(UPK, JSON.stringify({ v, t: Date.now(), back: started ? { tab: on ? on.id.slice(3) : 'home', lg: lgSel, guest } : null })); location.reload(); }
      }
    } catch (e) {}
    upBusy = false;
  }
  setInterval(upCheck, 3000);
  function upBack() { // 자동 새로고침 뒤: 시작 화면을 건너뛰고 보던 탭으로
    let z = null; try { z = JSON.parse(sessionStorage.getItem(UPK) || 'null'); if (z && z.back) sessionStorage.setItem(UPK, JSON.stringify({ v: z.v, t: z.t })); } catch (e) {}
    if (!z || !z.back || Date.now() - z.t > 60000 || started) return; if (z.back.guest) guest = true; if (needLogin()) return; begin(); if (!started) return;
    if (z.back.lg != null) lgSel = z.back.lg; try { go(z.back.tab === 'char' ? 'team' : z.back.tab); } catch (e) { go('home'); }
  }
  const ldArt = () => { if (!$('load').classList.contains('out')) COMIC.load($('ldArt'), $('load')); }; addEventListener('resize', () => setTimeout(ldArt, 60));
  function begin() {
    if (started || !$('load').classList.contains('ready') || syncing) return;
    if (needLogin()) { ldOpen(false); return; }
    started = true; updateBgm(); setTimeout(() => fetch('match.mp3?m=1').then((r) => r.arrayBuffer()).catch(() => {}), 3000); /* 경기 음악을 미리 받아 둠 */ $('load').classList.add('out'); window.LOBBY.refresh(); setTimeout(() => $('load').remove(), 800);
  }
  // 시작 화면 로그인: 로그인이 안 돼 있으면 로그인·가입·로그인 없이 시작 중에서 고르고, 로그인하면 「터치해 시작」으로 바뀜
  let guest = false, sesOk = false, ldSign = false; // sesOk: 이 기기의 로그인 상태를 확인했는지(서버가 안 열리면 기기 기록으로 시작)
  const needLogin = () => !!sb && !user && !guest && (sesOk || !hasLogin());
  function ldAuth() { if (started || !$('load')) return; const n = needLogin(); $('load').classList.toggle('login', n && !syncing); $('load').classList.toggle('sync', syncing); if (syncing && ldReady) $('ldTx').textContent = '내 기록을 불러오는 중'; if (!n) $('ldForm').classList.remove('on'); }
  function ldOpen(up) { ldSign = up; $('ldFT').textContent = up ? '가입' : '로그인'; $('ldOk').textContent = up ? '가입하기' : '로그인'; $('ldPw').autocomplete = up ? 'new-password' : 'current-password'; $('ldMsg').textContent = ''; $('ldForm').classList.add('on'); $('ldEmail').focus(); }
  $('ldForm').addEventListener('click', (e) => e.stopPropagation());
  $('ldForm').addEventListener('submit', async (e) => {
    e.preventDefault(); $('ldOk').disabled = true; $('ldMsg').textContent = ldSign ? '가입 중…' : '로그인 중…';
    const m = await signIn($('ldEmail').value, $('ldPw').value, ldSign); $('ldOk').disabled = false; $('ldMsg').textContent = m; if (!m) $('ldPw').value = '';
  });
  $('ldNo').addEventListener('click', () => $('ldForm').classList.remove('on'));
  $('ldIn').addEventListener('click', (e) => { e.stopPropagation(); ldOpen(false); }); $('ldUp').addEventListener('click', (e) => { e.stopPropagation(); ldOpen(true); });
  $('ldGuest').addEventListener('click', (e) => { e.stopPropagation(); guest = true; ldAuth(); begin(); });
  $('load').addEventListener('click', begin);
  addEventListener('keydown', (e) => { if (started || (ldReady && needLogin())) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) begin(); }, true);
  // ---------- 메뉴 배경음악(경기 중에는 경기 음악) ----------
  // <audio> 태그를 쓰면 아이폰·아이패드 잠금화면에 재생기가 뜸 → 웹 오디오(버퍼)로만 재생해서 재생기가 안 뜨게
  let bgmGain = null, bgmAC = null, bgmBuf = null, bgmSrc = null, bgmOn = false;
  const bgmLevel = () => { const v = S.vol || {}; return Math.max(0, Math.min(1, 0.75 * ((v.all ?? 100) / 100) * ((v.bgm ?? 60) / 100))); };
  const bgmVol = () => { if (bgmGain) bgmGain.gain.value = bgmLevel(); };
  function bgmCtx() {
    if (bgmAC) return bgmAC;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    bgmAC = new AC(); bgmGain = bgmAC.createGain(); bgmDF = bgmAC.createBiquadFilter(); bgmDF.type = 'lowpass'; bgmDF.frequency.value = 20000; bgmDF.Q.value = 0.5; bgmDG = bgmAC.createGain(); bgmGain.connect(bgmDF); bgmDF.connect(bgmDG); bgmDG.connect(bgmAC.destination); bgmVol();
    getProg('bgm.mp3', (f) => ldSet('bgm', f * 0.92)).then((ab) => new Promise((ok, no) => bgmAC.decodeAudioData(ab, ok, no))).then((buf) => { bgmBuf = buf; ldSet('bgm', 1); updateBgm(); }).catch(() => ldSet('bgm', 1));
    return bgmAC;
  }
  let bgmDF = null, bgmDG = null;
  window.LOBBY.bgmDuck = (on, d) => { // 라울 프론트 차징: 음악도 높은 음부터 사라졌다가, 때리는 순간 돌아옴
    if (!bgmDF) return; const t = bgmAC.currentTime, f = bgmDF.frequency, g = bgmDG.gain; f.cancelScheduledValues(t); g.cancelScheduledValues(t);
    if (on) { f.setValueAtTime(16000, t); f.exponentialRampToValueAtTime(45, t + d); g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + d); }
    else { f.setValueAtTime(d > 0.05 ? 400 : 20000, t); f.exponentialRampToValueAtTime(20000, t + d); g.setValueAtTime(d > 0.05 ? 0 : 0.6, t); g.linearRampToValueAtTime(1, t + d); }
  };
  // 경기 음악: 레이드 서사라·라울·니시카와·루카스·류현(아레나에서 만나도) sara·raul·nishi·lucas·ryu.mp3 · 아레나 arena.mp3 · 심연의 탑·인페르노 네로전 tower.mp3 · 그 밖의 모든 경기 match.mp3 · 선수 모집 화면 recruit.mp3. 곡을 바꾸면 주소의 m 숫자를 올려야 기기에 남은 옛 곡이 안 나옴. 효과음이 묻히지 않게 메뉴 음악보다 조금 작게
  function track(url, vol) {
    let buf = null, src = null, load = false, off = 0;
    const tick = (on) => {
      const ac = bgmAC; if (!ac) return;
      if (on) {
        off = 0;
        if (!buf) { if (!load) { load = true; fetch(url).then((r) => r.arrayBuffer()).then((ab) => new Promise((ok, no) => ac.decodeAudioData(ab, ok, no))).then((bf) => { buf = bf; load = false; updateBgm(); }).catch(() => { setTimeout(() => { load = false; }, 5000); }); } return; }
        if (!src) { const gn = ac.createGain(); gn.gain.setValueAtTime(0.0001, ac.currentTime); gn.gain.linearRampToValueAtTime(vol, ac.currentTime + 1.2); gn.connect(bgmGain); src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(gn); src.start(0); }
      } else {
        if (src) { try { src.stop(); } catch (e) {} src.disconnect(); src = null; }
        if (buf && !off) off = Date.now(); if (buf && Date.now() - off > 60000) { buf = null; off = 0; } // 1분 넘게 안 쓰면 메모리 비움
      }
    };
    return { tick, on: () => !!src, free: () => { if (!src) { buf = null; off = 0; } }, get: () => fetch(url).then((r) => r.arrayBuffer()).catch(() => {}) };
  }
  const twMusic = track('tower.mp3?m=2', 0.8), gmMusic = track('match.mp3?m=1', 0.864), arMusic = track('arena.mp3?m=1', 0.864), saMusic = track('sara.mp3?m=1', 0.864), raMusic = track('raul.mp3?m=1', 0.864), niMusic = track('nishi.mp3?m=1', 0.864), luMusic = track('lucas.mp3?m=1', 0.864), ryMusic = track('ryu.mp3?m=1', 0.864), rcMusic = track('recruit.mp3?m=1', 0.7);
  const SONG = { arena: arMusic, sara: saMusic, raul: raMusic, nishi: niMusic, lucas: luMusic, ryu: ryMusic, gacha: rcMusic }, TRACKS = [twMusic, gmMusic, ...Object.values(SONG)], got = {}, musicGet = (tab) => { if (!started || got[tab]) return; got[tab] = 1; if (SONG[tab]) SONG[tab].get(); }; // 그 화면을 열 때 미리 받아 둠
  function bgmStart() { // 버퍼가 준비되면 한 번만 무한 반복으로 시작(멈춤·재개는 컨텍스트 suspend/resume)
    if (bgmSrc || !bgmBuf || !bgmAC) return;
    bgmSrc = bgmAC.createBufferSource(); bgmSrc.buffer = bgmBuf; bgmSrc.loop = true; const mg = bgmAC.createGain(); if (bgmFade) { bgmFade = false; mg.gain.setValueAtTime(0.0001, bgmAC.currentTime); mg.gain.linearRampToValueAtTime(0.7, bgmAC.currentTime + 2.2); } else mg.gain.value = 0.7; /* 시작 화면을 누른 뒤엔 서서히 커짐 */ mg.connect(bgmGain); bgmSrc.connect(mg); bgmSrc.start(0); // 메인 음악은 원래 크기의 70%
  }
  try { if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } } catch (e) {}
  let focused = true;
  function updateBgm() {
    const ac = bgmCtx(); if (!ac) return;
    const inMenu = ($('menu').style.display !== 'none' && getComputedStyle($('menu')).display !== 'none'), inSt = !!(VB.inStory && VB.inStory()); // 스토리 대화 장면: 음악 없음(장소 소리·효과음만)
    const snd = started && S.sound && !document.hidden && focused, sg = !inMenu && !inSt && VB.song ? VB.song() : '', tw = !inMenu && !sg && !!(VB.inTower && VB.inTower() || VB.neroGame && VB.neroGame()), gm = !inMenu && !tw && !sg && !inSt, rc = inMenu && $('pg-gacha').classList.contains('on'), want = snd;
    const now = tw ? twMusic : gm ? gmMusic : rc ? rcMusic : SONG[sg]; for (const m of TRACKS) { const me = m === now; m.tick(snd ? me : me && m.on()); } if (now && now.on()) for (const m of TRACKS) if (m !== now) m.free(); /* 곡 하나가 메모리를 많이 써서 지금 나오는 곡만 남김 */ // 앱을 잠깐 나갔을 땐 끄지 않고 멈춰만 둠(돌아오면 이어서)
    const rcOn = rc && rcMusic.on(); // 선수 모집 곡이 준비된 뒤에 메뉴 음악을 끔(받는 동안 조용해지지 않게)
    if ((!inMenu || rcOn) && bgmSrc) { try { bgmSrc.stop(); } catch (e) {} bgmSrc.disconnect(); bgmSrc = null; bgmFade = true; } // 경기 중에는 메뉴 음악을 끔(돌아오면 서서히 다시 시작)
    if (want) { if (inMenu && !rcOn) bgmStart(); if (ac.state !== 'running') ac.resume().catch(() => {}); }
    else if (ac.state === 'running') ac.suspend().catch(() => {}); // 앱 나가면 멈춤
    bgmOn = want;
  }
  // 브라우저가 첫 터치 전엔 소리를 막을 수 있음: 바로 시도하고, 막혀 있으면 터치·클릭·키 입력 때마다 다시 깨움
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, () => { if (bgmAC && bgmOn && bgmAC.state !== 'running') bgmAC.resume().catch(() => {}); updateBgm(); }, { passive: true, capture: true });
  setInterval(updateBgm, 400);
  const off = () => { focused = false; if (bgmAC && bgmAC.state === 'running') bgmAC.suspend().catch(() => {}); VB.suspendAudio && VB.suspendAudio(true); };
  const on = () => { focused = true; VB.suspendAudio && VB.suspendAudio(false); updateBgm(); };
  document.addEventListener('visibilitychange', () => (document.hidden ? off() : on()));
  addEventListener('pagehide', off); addEventListener('blur', off); addEventListener('focus', on); addEventListener('pageshow', on);
  VB.applyOptions && VB.applyOptions();
  go('home');
  updateBgm();
  $('ldVer').textContent = 'v' + VB.ver;
  Promise.all([fetch('sfx.json?v=' + VB.ver), fetch('sfx.mp3?v=' + VB.ver).then((r) => r.arrayBuffer())]).then(() => ldSet('sfx', 1), () => ldSet('sfx', 1)); // 미리 받아 두면 첫 효과음이 바로 남
  setTimeout(() => { ldArt(); ldTick(); }, 0);

  // ---------- 보유 선수 · 배구공 ----------
  // 처음엔 기본 C급 6명(+ 지금 라인업)만 보유. 테스트 계정은 전부 보유
  if (!Array.isArray(S.owned)) S.owned = [...new Set(V.CHARS.filter((c) => c.grade === 'C' && !c.lg && c.id !== 0).map((c) => c.id).concat(S.lineup))];
  S.balls = S.balls || 0; S.league = S.league || {}; S.pity = S.pity || {};
  // 예전 선수별 천장 스택 → 등급별 스택(같은 등급끼리 더함, 천장 바로 앞까지). 한 번만
  const pityMove = () => {
    S.pity = S.pity || {}; if (S.pityG) return; S.pityG = 1;
    const cl = { 'S-': 60, S: 100, 'S+': 150 }; for (const g in cl) { let n = S.pity['g:' + g] || 0; for (const c of V.CHARS) if (c.grade === g) n += S.pity[c.id] || 0; S.pity['g:' + g] = Math.min(cl[g] - 1, n); }
  };
  const ensureOwn = () => { pityMove();  if (S.allChars && Array.isArray(S.owned)) for (const c of V.CHARS) if (!c.hide && c.alt == null && !S.owned.includes(c.id)) { S.owned.push(c.id); CS(c.id).bt = V.BT_MAX; } /* 신캐 자동 지급 계정: 5돌파로 */ if (!Array.isArray(S.owned)) S.owned = [...new Set(V.CHARS.filter((c) => c.grade === 'C' && !c.lg && c.id !== 0).map((c) => c.id).concat(S.lineup))]; S.balls = S.balls || 0; S.league = S.league || {}; S.pity = S.pity || {};
    for (const c of V.CHARS) if (c.gift) { if (stOf()[c.gift] && !S.owned.includes(c.id)) S.owned.push(c.id); if (S.owned.includes(c.id) && CS(c.id).bt < V.BT_MAX) CS(c.id).bt = V.BT_MAX; } }; // 스토리 보상 선수: 이미 깬 계정에도, 풀돌파로
  const owns = (id) => { ensureOwn(); return tester || S.owned.includes(V.baseId(id)); };
  const BALL_PER = 100; // 1뽑 = 배구공 100개
  const gain = (id) => { ensureOwn(); if (!S.owned.includes(id)) { S.owned.push(id); return true; } return false; };

  // ---------- 리그 ----------
  // 리그 17개 × 경기 5개(팀 명단은 사용자가 정한 대로). 승점 = 이긴 경기의 점수 차. 9점 넘으면 보상·다음 리그
  // 리그 1~9: 마지막 팀만 S- 이상 선수. 리그 10: 다섯 팀 모두 S- 이상
  const N = V.NPC;
  const TEAMS = { // 이름, [미들블로커, 세터, 윙스파이커], 약한 선수(cap: 손끝 최고 높이, weak: 성장·돌파 없음)
    ama: { name: '아마레티 스파이크', lu: [N.ama_mb, N.ama_se, N.ama_ws] },
    can: { name: '카놀리 타이거', lu: [N.can_mb, N.can_se, N.can_ws] },
    tir: { name: '블랙 티라미수', lu: [N.tir_mb, N.tir_se, N.tir_ws] },
    bis: { name: '비스코티 블로커', lu: [N.bis_mb, N.bis_se, N.bis_ws] },
    jag: { name: '자강고', lu: [N.jag_mb, N.jag_se, 47] },
    win: { name: '고져스 와인', lu: [N.win_mb, N.win_se, N.win_ws] },
    her: { name: '프레시 허브', lu: [N.her_mb, N.her_se, N.her_ws] },
    fru: { name: '블루 프루스타', lu: [N.fru_mb, N.fru_se, N.fru_ws] },
    lan: { name: '블루란시아', lu: [N.lan_mb, N.lan_se, N.lan_ws] },
    parA: { name: '평행 세계의 팀', lu: [N.parA_mb, N.parA_se, 27] },
    yel: { name: '옐로 피스톨', lu: [N.yel_mb, N.yel_se, N.yel_ws] },
    mus: { name: '머쉬룸 커피', lu: [N.mus_mb, N.mus_se, N.mus_ws] },
    parB: { name: '평행 세계의 팀', lu: [N.parB_mb, N.parB_se, 33] },
    col: { name: '마스터 콜로세움', lu: [35, 34, 33] },
    all: { name: '올스타', lu: [7, 28, 11] },
    val: { name: '발렌티아 스파이크스', lu: [8, 50, 6], weak: [false, false, true], boss: [null, null, { top: 3.9, kmh: 160, th: 0 }] }, // 니시카와: 3.9 m, 160 km/h(번개 없음)
    roc: { name: '록웰 배구단', lu: [48, N.roc_se, N.roc_ws] },
    inf: { name: '인페르노 네로', lu: [52, 43, 25], weak: [false, false, true] }, // 약한 라울
    sun1: { name: '선림고', lu: [38, 39, 12] },
    sun2: { name: '선림고', lu: [38, 37, 46] },
    md: { name: '마이크&데이브', lu: [48, 41, 49] },
    sm: { name: '서명고', lu: [8, 50, 6], boss: [{ kmh: 180 }, null, { top: 4.3, kmh: 260, th: 1 }] }, // 리그 10 보스: 니시카와 4.3 m·260 km/h·번개 점프 100%, 야마데라 180 km/h
    // ----- 리그 11~17 (순서: 미들블로커, 세터, 윙스파이커) -----
    red: { name: '레드 렘파트', lu: [N.red_mb, N.red_se, N.red_ws] }, blu: { name: '블루 채리엇', lu: [N.blu_mb, N.blu_se, N.blu_ws] },
    min: { name: '마이너스 트리오', lu: [55, 41, 57] }, ylb: { name: '옐로 베러지', lu: [N.ylb_mb, N.ylb_se, N.ylb_ws] }, dop: { name: '도파민', lu: [32, 44, 45] },
    fai: { name: '요정고', lu: [N.fai_mb, N.fai_se, N.fai_ws] }, msc: { name: '근육고', lu: [N.msc_mb, N.msc_se, N.msc_ws] }, iro: { name: '철벽고', lu: [N.iro_mb, N.iro_se, N.iro_ws] },
    art: { name: '예술고 OB', lu: [32, N.art_se, N.art_ws] }, cot: { name: '코톤 플라워', lu: [28, 56, 6] },
    und: { name: '언더독', lu: [40, 39, 57] }, bea2: { name: '미녀와 야수들', lu: [48, V.SARA_SE, 49] }, wil: { name: '와일드 콜로세움', lu: [55, 10, 36] }, sun3: { name: '선림고', lu: [38, 39, 12] }, yun: { name: '윤석의 꿈', lu: [47, 47, 47] },
    pjr: { name: '팬텀 주니어', lu: [51, 44, 42] }, ele: { name: '팀 엘레강스', lu: [52, 43, N.ari_ws] }, pro: { name: '팀 프로테치오네', lu: [37, 53, 33] }, bdf: { name: '블루드래곤 페스티벌', lu: [38, 9, 46] }, cac: { name: '타이니 캑터스', lu: [40, 31, 11] },
    exp: { name: '특별 실험', lu: [N.blu_mb, 9, N.ari_ws] }, lob: { name: 'Lock & Bloom', lu: [8, 56, N.bes_ws] }, pha: { name: '팬텀즈', lu: [52, 43, 42] }, wof: { name: '의지의 불', lu: [51, 54, 27] },
    sna: { name: '태양과 암야', lu: [38, 53, 25], sub: { at: 4, id: 45 } }, // 라울이 뛰다가 4점을 잃으면 루카스로 교체
    dae: { name: '대지고', lu: [N.dae_mb, N.dae_se, 47], sub: { at: 3, id: 58 } }, // 마윤석이 뛰다가 3점을 잃으면 백시우로 교체
    lio: { name: '블랙 라이온즈 2군', lu: [N.lio_mb, N.lio_se, N.lio_ws] }, luk: { name: '언럭키-럭키', lu: [8, 39, 57] }, neh: { name: '뉴 하은', lu: [55, N.new_se, N.new_ws] }, wes: { name: '웨스턴', lu: [52, 53, 46] },
    wha: { name: '블루 웨일', lu: [N.wha_mb, N.wha_se, N.wha_ws] }, bea: { name: '블랙 베어', lu: [N.bea_mb, N.bea_se, N.bea_ws] }, raf: { name: '라플레시아', lu: [N.lio_mb, 56, 30] }, oce: { name: '오션 파티', lu: [7, 32, 29] }, qui: { name: '퀵 아레나', lu: [8, 43, 26] },
  };
  // 리그 팀 선수 소개: 처음 나오는 팀 이름
  for (const c of V.CHARS) if (c.lg && !c.hide && !c.story) { const t = Object.values(TEAMS).find((x) => x.lu.includes(c.id)); if (t) c.story = `${t.name}의 ${['윙스파이커', '미들블로커', '세터'][c.role]}.`; }
  // 리그 규칙: [엔진에 넘길 값, 화면에 보일 설명]
  const RULES = {
    12: [{ tm: [1, 1.5], slFast: 1, blkFast: 1, blkHigh: 1 }, ['상대 팀 체력 150', '슬라이딩 뒤 빨리 일어난다', '블로킹을 더 빠르고 높이 뛴다']],
    13: [{ slDmg: 1, cond: 1, ys: 1 }, ['슬라이딩도 체력을 쓴다', '컨디션이 더 자주, 더 세게 걸린다', '모든 마윤석이 강해진다']],
    14: [{ stat: [25, 0, 0, 20], cond: 1, rotLoss: 1 }, ['모든 선수 공격력 +25 · 점프력 +20', '컨디션이 더 자주, 더 세게 걸린다', '2점 연속으로 잃으면 로테이션이 돈다']],
    15: [{ tm: [1.5, 1.5], slDmg: 1 }, ['두 팀 체력 150', '슬라이딩도 체력을 쓴다']],
    17: [{ tall: 0.3 }, ['모든 선수의 키가 30 cm 커진다']],
  };
  const LEAGUES = [ // [팀 5개(마지막이 보스), CPU 실력, 보상(뽑기 수), 안내]
    { t: ['ama', 'can', 'tir', 'bis', 'jag'], lv: 0.75, pulls: 5, tip: 'A급 상대 · 마지막은 마윤석' },
    { t: ['win', 'her', 'fru', 'lan', 'parA'], lv: 0.82, pulls: 5, tip: '마지막은 남재현' },
    { t: ['yel', 'mus', 'ama', 'can', 'parB'], lv: 0.88, pulls: 5, tip: '마지막은 이사벨' },
    { t: ['tir', 'bis', 'mus', 'win', 'col'], lv: 0.94, pulls: 10, tip: '마지막은 마스터 콜로세움(NN)' },
    { t: ['her', 'fru', 'lan', 'yel', 'all'], lv: 1.0, pulls: 10, tip: '마지막은 올스타(이영섭)' },
    { t: ['ama', 'can', 'tir', 'bis', 'val'], lv: 1.06, pulls: 10, tip: '마지막은 발렌티아 스파이크스(니시카와)' },
    { t: ['win', 'her', 'fru', 'mus', 'roc'], lv: 1.12, pulls: 15, tip: '마지막은 록웰 배구단(마이크)' },
    { t: ['lan', 'yel', 'ama', 'can', 'inf'], lv: 1.18, pulls: 15, tip: '마지막은 인페르노 네로(라울)' },
    { t: ['tir', 'bis', 'mus', 'win', 'sun1'], lv: 1.25, pulls: 15, tip: '마지막은 선림고(홍시)' },
    { t: ['sun2', 'sun1', 'col', 'md', 'sm'], lv: 1.35, pulls: 30, tip: '모두 S- 이상 · 엔드 콘텐츠' },
    { t: ['red', 'blu', 'min', 'ylb', 'dop'], lv: 1.4, tip: '마지막은 도파민(루카스)' },
    { t: ['fai', 'msc', 'iro', 'art', 'cot'], lv: 1.45, tip: '마지막은 코톤 플라워(니시카와)' },
    { t: ['und', 'bea2', 'wil', 'sun3', 'yun'], lv: 1.5, tip: '마지막은 윤석의 꿈(마윤석 셋)' },
    { t: ['pjr', 'ele', 'pro', 'bdf', 'cac'], lv: 1.55, tip: '마지막은 타이니 캑터스(이영섭)' },
    { t: ['exp', 'lob', 'pha', 'wof', 'sna'], lv: 1.6, tip: '마지막은 태양과 암야(라울 → 루카스)' },
    { t: ['dae', 'lio', 'luk', 'neh', 'wes'], lv: 1.65, tip: '마지막은 웨스턴(류현)' },
    { t: ['wha', 'bea', 'raf', 'oce', 'qui'], lv: 1.7, tip: '마지막은 퀵 아레나(서사라)' },
  ];
  const LG_N = LEAGUES.length;
  const bandOf = (L) => LEAGUES[L - 1];
  // 경기 레벨: 리그 1의 1경기 = Lv.1, 경기마다 1씩(리그 10의 5경기 = Lv.50, 그 뒤로도 계속 오름)
  const lgLevel = (L, m) => (L - 1) * 5 + m + 1;
  // 레벨 → 상대 강도. ai: CPU 실력, up: 성장 포인트 비율, bt: 돌파 단계, plus: 유저 상한을 넘는 추가 능력치(전 능력치에 더함)
  // Lv.31부터 상한 돌파(+0.6/레벨, Lv.50 +12), Lv.51(리그 11)부터 +3/레벨로 급격히 → S+ 없이는 사실상 불가
  const lvPower = (n) => ({
    ai: Math.min(2.0, 0.72 + 0.013 * (n - 1)),
    up: clamp01(n / 40),
    bt: Math.min(V.BT_MAX, Math.floor((n - 1) / 8)),
    plus: Math.round(n <= 30 ? 0 : n <= 50 ? (n - 30) * 0.6 : 12 + (n - 50) * 3),
  });
  // 리그 10 보스부터 보스전이 급격히 어려워짐. 리그 11부터 1~4경기는 예전 리그 10 보스(Lv.50) 수준
  const matchPower = (L, m) => {
    if (L >= 10 && m === 4) return { ai: Math.min(2.2, 1.8 + 0.05 * (L - 10)), up: 1, bt: V.BT_MAX, plus: 30 + 8 * (L - 10) };
    if (L >= 11) { const P = lvPower(50), d = lgLevel(L, m) - 51; return Object.assign(P, { ai: P.ai + 0.04 + 0.012 * d, plus: P.plus + 4 + d }); } // Lv.51~84: 레벨마다 능력치·실력이 오름
    return lvPower(lgLevel(L, m));
  };
  // 리그 11부터(와 심연의 탑): 등급이 낮아도 레벨이 높으니 S+와의 능력치 차이만큼 메우고, 특성이 없는 만큼 더 얹음 [공, 수, 스, 점]
  // 백시우(주인공): 이영섭보다 좋게
  const LV_FIX = { on: 1, a: 1.5, hero: [45, 30, 25, 60] };
  function lvFix(id) {
    if (!LV_FIX.on) return [0, 0, 0, 0];
    if (id === 58) return LV_FIX.hero;
    const c = V.CHARS[id], gap = V.gradeSum('S+') - V.gradeSum(c.grade); if (/^S\+?$/.test(c.grade)) return [0, 0, 0, 0];
    const k = (gap / 4 + (c.lg ? 14 : 6)) * LV_FIX.a; return [k * 1.2, k * 1.3, k * 0.7, k * 0.8].map(Math.round);
  }
  const addFix = (id, pl) => lvFix(id).map((x, i) => x + (pl ? (Array.isArray(pl) ? pl[i] : pl) : 0));
  const subOf = (tm, P) => (tm.sub ? { r: 0, at: tm.sub.at, cid: tm.sub.id, bt: P.bt, st: V.autoAlloc(tm.sub.id, Math.round(V.poolOf(tm.sub.id) * P.up)), plus: addFix(tm.sub.id, P.plus) } : null);
  function leagueMatch(L, m) {
    const lg = LEAGUES[L - 1], tm = TEAMS[lg.t[m]], n = lgLevel(L, m), P = matchPower(L, m);
    const ro = (a) => [a[2], a[0], a[1]]; // 명단은 [MB, 세터, WS] 순 → 게임은 [WS, MB, 세터] 순
    const opp = ro(tm.lu), weak = ro(tm.weak || [false, false, false]);
    const bt = [0, 1, 2].map((r) => (weak[r] ? 0 : P.bt));
    const st = opp.map((id, r) => V.autoAlloc(id, weak[r] ? 0 : Math.round(V.poolOf(id) * P.up)));
    const plus = [0, 1, 2].map((r) => (weak[r] || !P.plus ? null : L >= 11 ? addFix(opp[r], P.plus) : [P.plus, P.plus, P.plus, P.plus]));
    return { L, m, n, opp, lv: P.ai, bt, st, plus, cap: tm.cap ? ro(tm.cap) : null, boss: tm.boss ? ro(tm.boss) : null, name: tm.name, win: m < 4 ? 5 : 12, any: true, rule: RULES[L] ? RULES[L][0] : null, sub: subOf(tm, P) }; // 1~4경기 5점, 5경기 12점
  }
  const LG = (L) => { if (S.lgVer !== 2) { S.league = {}; S.lgVer = 2; } return (S.league[L] = S.league[L] || { r: [-1, -1, -1, -1, -1], got: false }); }; // 리그 개편(2): 예전 진행 초기화
  const lgPts = (L) => LG(L).r.reduce((a, x) => a + Math.max(0, x), 0);
  const lgAllWon = (L) => LG(L).r.every((x) => x > 0); // 5경기 모두 이겨야 보상
  const lgCan = (L) => lgAllWon(L) && lgPts(L) >= needOf(L);
  // 승점 = 이긴 경기의 점수 차(진 경기 0). 경기당 최대 12(12:0), 리그 만점 60. 9점 넘으면 보상·다음 리그
  // 승점 만점 = 5점 경기 4개 + 12점 경기 1개 = 32. 보상 기준·보상: 리그 1~6 20점·배구공 500개, 7~10 25점·1000개, 11~ 28점·2000개
  const LG_MAX = 5 * 4 + 12;
  const needOf = (L) => (L <= 6 ? 20 : L <= 10 ? 25 : 28), rewardOf = (L) => (L <= 6 ? 500 : L <= 10 ? 1000 : 2000);
  const lgOpen = (L) => tester || L === 1 || LG(L - 1).got || lgCan(L - 1); // 앞 리그 보상을 받았거나 받을 수 있으면 열림(초기화돼도 받은 리그는 그대로 열림)
  let lgSel = 1;
  function renderLeague() {
    while (lgSel > 1 && !lgOpen(lgSel)) lgSel--;
    $('lgList').innerHTML = Array.from({ length: LG_N }, (_, i) => {
      const L = i + 1, b = bandOf(L), p = lgPts(L), open = lgOpen(L);
      return `<button class="lg-it ${L === lgSel ? 'on' : ''} ${open ? '' : 'lock'} ${lgCan(L) ? 'clr' : ''}" data-l="${L}"><b>리그 ${L}</b><span>${TEAMS[LEAGUES[i].t[4]].name}</span><i>${open ? `${p}/${needOf(L)}` : '잠김'}</i></button>`;
    }).join('');
    const L = lgSel, b = bandOf(L), st = LG(L), p = lgPts(L);
    let h = `<div class="lg-head"><div><h3>리그 ${L} · ${TEAMS[LEAGUES[L - 1].t[4]].name}</h3><small>보상: 배구공 ${rewardOf(L).toLocaleString()}개</small></div>` +
      `<div class="lg-bar"><i style="width:${Math.min(1, p / needOf(L)) * 100}%"></i><span>승점 ${p} / ${needOf(L)}</span></div>` +
      (st.got ? '<button class="lg-claim" disabled>보상 받음</button>' : `<button class="lg-claim" id="lgClaim" ${lgCan(L) ? '' : 'disabled'}>보상 받기</button>`) + `</div>` + (RULES[L] ? `<div class="lg-rule"><b>리그 규칙</b>${RULES[L][1].map((x) => `<span>${x}</span>`).join('')}</div>` : '') + `<div class="lg-ms">`;
    for (let m = 0; m < 5; m++) {
      const mt = leagueMatch(L, m), r = st.r[m];
      const grades = mt.opp.map((id) => V.CHARS[id].grade).join(' · ');
      h += `<div class="lg-m"><div class="lg-mt">${m + 1}경기 · Lv.${mt.n} · ${mt.name}</div><div class="lg-art">${mt.opp.map((id) => `<canvas data-c="${id}"></canvas>`).join('')}</div>` +
        `<div class="lg-g">${grades}</div><div class="lg-st">${r < 0 ? '<span class="none">기록 없음</span>' : `승점 ${r}`}</div>` +
        (m > 0 && !(st.r[m - 1] > 0) ? `<button class="lg-go" disabled>잠김</button></div>` : `<button class="lg-go" data-m="${m}">${r < 0 ? '도전' : '다시 도전'}</button></div>`); // 앞 경기를 이겨야 열림
    }
    $('lgBody').innerHTML = h + '</div>';
    requestAnimationFrame(() => document.querySelectorAll('#lgBody canvas').forEach((c) => VB.drawPortrait(c, Number(c.dataset.c), { bust: true, team: 1 }))); // 화면 배치가 끝난 뒤 그림
  }
  $('lgList').addEventListener('click', (e) => { const el = e.target.closest('.lg-it'); if (!el || el.classList.contains('lock')) return; lgSel = Number(el.dataset.l); renderLeague(); });
  $('lgBody').addEventListener('click', (e) => {
    if (e.target.id === 'lgClaim') { const st = LG(lgSel); if (st.got || !lgCan(lgSel)) return; st.got = true; S.balls += rewardOf(lgSel); save(); renderLeague(); renderTop(); return; }
    const g = e.target.closest('.lg-go'); if (!g || g.disabled || g.dataset.m == null) return;
    const lm = leagueMatch(lgSel, Number(g.dataset.m)); pre(() => VB.startCpu(lm));
  });
  // ---------- 심연의 탑 ----------
  // 스토리를 모두 끝내면 열림. 한 층에 팀 하나(리그에 나온 팀 중 무작위, 층마다 고정), 12점 경기. 레벨 = 리그 마지막 경기 레벨 + 층. 이기면 배구공 500개와 다음 층, 지면 그 층에 머무름
  const TW_BALL = 500, TW_TEAMS = [...new Set(LEAGUES.flatMap((x) => x.t))];
  const lgAll = () => Array.from({ length: LG_N }, (_, i) => i + 1).every((L) => LG(L).got || lgCan(L));
  const twOpen = () => { if (tester) return true; const d = stOf(); return Story.EP.every((e) => d[e.id]); }; // 스토리를 모두 끝내야 열림
  // ---------- 스토리 ----------
  // S.story: { '1-1': 1, … } 끝낸 이야기. 앞 이야기를 끝내야 다음이 열리고, 챕터 10은 챕터 9 + 모든 리그. 보상은 처음 끝낼 때 한 번
  // 저장 이름(S.story의 열쇠)은 처음 만든 번호 그대로: 근육고(3)·요정고(4)·철벽고(5)를 챕터 3 하나로 합치고 뒤 챕터 번호를 당겨도 예전 기록이 맞음. 합친 편은 그 경기가 있던 옛 편의 기록을 씀
  const ST3 = ['3-2', '3-4', '3-6', '3-8', '4-1', '4-3', '4-7', '4-8', '5-1', '5-4', '5-6', '5-8'], ST_CH = { 4: '6', 5: '7', 6: '8', 7: '9', 8: 'inf10', 9: 'inf11', 10: '10' };
  const stKey = (id) => { const [c, n] = id.split('-'); return c === '3' ? ST3[n - 1] : `${ST_CH[c] || c}-${n}`; };
  function stOf() { const o = {}, s = S.story || {}; for (const e of Story.EP) if (s[stKey(e.id)]) o[e.id] = 1; return o; }
  const lgFree = () => tester || !!stOf()['3-1'] || !!(S.story || {})['3-1'] || !!S.tutGift || !!S.tower || Object.values(S.league || {}).some((l) => l && (l.got || (l.r || []).some((x) => x >= 0))); // 전부터 리그를 하던 계정은 그대로
  const storyOpen = (id) => { const i = Story.EP.findIndex((e) => e.id === id), e = Story.EP[i]; return !!e && (tester || (!!stOf()[id]) || ((i === 0 || !!stOf()[Story.EP[i - 1].id]) && (e.c < 10 || lgAll()))); };
  function storyWhy(id) { const c = Number(id.split('-')[0]); return c >= 10 ? (!stOf()['9-6'] ? (lgAll() ? '스토리 챕터 9를 끝내면 열림' : '챕터 9와 모든 리그를 깨면 열림') : `리그 ${LG_N}까지 모두 깨면 열림`) : '앞 이야기를 끝내면 열림'; }
  const ST_COIN = 100, ST_BALL = 250, ST_BOSS = 500; // 한 편 / 보스 편 배구공. 코인은 100 / 200
  function storyDone(ep) {
    if (stOf()[ep.id]) return { lines: [] };
    S.story = Object.assign({}, S.story, { [stKey(ep.id)]: 1 }); const bs = ep.t.startsWith('[보스]'), nb = bs ? ST_BOSS : ST_BALL, nc = bs ? ST_COIN * 2 : ST_COIN; S.coins += nc; S.balls = (S.balls || 0) + nb; const lines = [...(SIU_AT.includes(ep.id) ? ['백시우가 한층 강해졌습니다'] : []), `배구공 +${nb}`, `코인 +${nc}`]; let after = null;
    if (ep.last) { if (ep.c === 1) { if (!S.tutGift) { lines.push('이영섭이 찾아왔습니다'); after = tutGive; } } else { const b = [...Story.EP].reverse().find((e) => e.c === ep.c && e.boss != null); if (b) { CS(b.boss).sh = (CS(b.boss).sh || 0) + 1; lines.push(`${V.CHARS[b.boss].name} 노력의 조각 +1`); } } }
    if (ep.c === 3 && ep.boss != null && !ep.last) { CS(ep.boss).sh = (CS(ep.boss).sh || 0) + 1; lines.push(`${V.CHARS[ep.boss].name} 노력의 조각 +1`); } // 세 학교를 한 챕터로 합쳐도 보스 보상은 그대로
    for (const c of V.CHARS) if (c.gift === ep.id) lines.push(`${c.name}이 돌아왔습니다 (${c.grade} ${['윙스파이커', '미들블로커', '세터'][c.role]} · 풀돌파)`);
    if (ep.id === '3-1') lines.push('리그가 열렸습니다'); if (ep.last && ep.c === 10) lines.push('심연의 탑이 열렸습니다');
    save(); renderTop(); return { lines, after };
  }
  let syCh = 0;
  function renderStory() {
    const D = StoryData.chapters, nx = Story.EP.find((e) => !stOf()[e.id]); if (!syCh) syCh = nx ? nx.c : 1;
    $('syList').innerHTML = D.map((c, i) => { const n = c.eps.filter((_, j) => stOf()[`${i + 1}-${j + 1}`]).length, op = storyOpen(`${i + 1}-1`); return `<button class="lg-it ${i + 1 === syCh ? 'on' : ''} ${op ? '' : 'lock'} ${n === c.eps.length ? 'clr' : ''}" data-c="${i + 1}"><b>챕터 ${i + 1}</b><span>${c.school}</span><i>${op ? `${n}/${c.eps.length}` : '잠김'}</i></button>`; }).join('');
    const c = D[syCh - 1], op0 = storyOpen(`${syCh}-1`);
    $('syBody').innerHTML = `<div class="sy-h"><h3>${c.t}</h3><small>${op0 ? '' : storyWhy(`${syCh}-1`)}</small></div>` + Story.EP.filter((e) => e.c === syCh).map((e) => { const op = storyOpen(e.id), dn = stOf()[e.id]; return `<button class="sy-e${e.boss != null ? ' boss' : ''}${op && !dn ? ' cur' : ''}" data-id="${e.id}" ${op ? '' : 'disabled'}><i>${e.id}</i><div><b>${op ? e.t : '???'}</b><br><span>${op ? ['이야기', e.tut && '튜토리얼', e.m && Story.goalTx(Story.match(e))].filter(Boolean).join(' + ') : '잠김'}</span></div>${dn ? '<em>완료</em>' : ''}</button>`; }).join('');
    requestAnimationFrame(() => { const q = document.querySelector('#syBody .cur'); if (q) q.scrollIntoView({ block: 'nearest' }); const l = document.querySelector('#syList .on'); if (l) l.scrollIntoView({ block: 'nearest' }); });
  }
  $('syList').addEventListener('click', (e) => { const b = e.target.closest('[data-c]'); if (!b) return; syCh = Number(b.dataset.c); renderStory(); });
  $('syBody').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b && !b.disabled) { syCh = 0; Story.play(b.dataset.id); } });
  Object.assign(window.LOBBY, { siuG, storyDone, storyOpen, storyWhy });
  const TW = () => { if (!S.tower || !(S.tower.tf >= 1)) S.tower = { tf: 1, sd: 1 + Math.floor(Math.random() * 1e6) }; return S.tower; };
  const twHash = (n) => { let t = (n * 0x6D2B79F5 + TW().sd * 7919) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return (t ^ (t >>> 14)) >>> 0; };
  const twTeam = (f) => { const n = TW_TEAMS.length, a = twHash(f) % n; return f > 1 && twHash(f - 1) % n === a ? TW_TEAMS[(a + 1) % n] : TW_TEAMS[a]; }; // 같은 팀이 바로 이어지지 않게
  // 점프력은 층마다 정해진 손끝 높이까지만. 넘치는 만큼은 공격력·수비력에 반씩
  const twTop = (f) => Math.round((4.5 + 0.6 * Math.min(1, (f - 1) / 199)) * 1000) / 1000; // 1층 4.5 m → 200층 5.1 m까지 고르게, 그 뒤로는 그대로
  // 수비력 상한: 240이면 체력이 전혀 안 닳아서(랠리만 길어짐) 1층 180 → 200층 200까지만. 대신 스파이크·서브 최고 속도가 층마다 +1 km/h(제한 없음). TW_BLK: 블로킹 손끝 높이 = 5돌파·점프력 최대 서사라의 최고 타점(3.94 m)이 딱 막히는 높이
  const twDef = (f) => 180 + Math.round(Math.min(f, 200) / 10), twKmh = (f) => f, TW_BLK = 3.95;
  function twPlus(id, pl, bt, st, top, def) {
    const p = addFix(id, pl), j0 = p[3]; while (p[3] > 0 && V.charStats(id, bt, st, p).top > top) p[3]--;
    const ex = j0 - p[3]; p[0] += Math.ceil(ex / 2); p[1] += Math.floor(ex / 2); p[1] -= Math.max(0, V.charStats(id, bt, st, p).sv[1] - def); return p;
  }
  function towerMatch(f) {
    const bs = Story.towerBoss(f), idOf = (n) => V.CHARS.findIndex((c) => c.name === n), bl = bs && (bs.lu ? bs.lu.map(idOf) : S.lineup.slice()); // 10층마다 스토리 보스
    const tm = bs ? { name: bs.n, lu: [bl[1], bl[2], bl[0]] } : TEAMS[twTeam(f)], n = lgLevel(LG_N, 4) + f, B = matchPower(LG_N, 4), ro = (a) => [a[2], a[0], a[1]], opp = ro(tm.lu);
    const g = f <= 60 ? 1.5 * f : 90 + 40 * Math.log(f / 60); // 층마다 +1.5, 60층부터는 천천히(끝없이) 오름
    const pl = [B.plus + g, B.plus + g, B.plus + Math.min(80, g * 0.6), B.plus + Math.min(60, g * 0.5)].map(Math.round), P = { up: 1, bt: V.BT_MAX, plus: pl }; // 스피드·점프력은 경기가 깨지지 않을 만큼만
    const st = opp.map((id) => V.autoAlloc(id, V.poolOf(id))), sub = subOf(tm, P); if (sub) sub.plus = twPlus(sub.cid, pl, P.bt, sub.st, twTop(f), twDef(f));
    const mod = bs ? Object.assign({}, bs.mod) : null; if (bs && bs.sy) mod.flat = bs.sy; if (bs && bs.swap) mod.subs = bs.swap.map((n, i) => { const id = idOf(n), s0 = V.autoAlloc(id, V.poolOf(id)); return { r: 0, at: (i + 1) * 3, cid: id, bt: P.bt, st: s0, plus: twPlus(id, pl, P.bt, s0, twTop(f), twDef(f)) }; });
    return { tower: true, mod, shade: !!(bs && bs.shade), hmax: twTop(f), f, n, L: 0, m: 0, opp, lv: Math.min(2.6, B.ai + 0.005 * f), bt: [P.bt, P.bt, P.bt], st, plus: opp.map((id, r) => twPlus(id, pl, P.bt, st[r], twTop(f), twDef(f))), kUp: twKmh(f), blkTop: TW_BLK, blkQ: Math.min(1, 0.5 + 0.005 * f), skill: Math.min(1, f / 100) /* 판단력: 100층까지 고르게 오름(강타를 슬라이딩으로 받기, 폼 읽기, 막힐 공격 피하기) */, cap: null, boss: null, name: tm.name, win: 12, any: true, rule: null, sub };
  }
  // 층 고르기(allChars 표시가 있는 계정만): 고른 층은 앱을 끌 때까지. 기록(tf)은 낮아지지 않고, 이미 깬 층은 보상 없음. 기록보다 높은 층을 깨면 거기까지 깬 것으로
  const TW_PICK = true; // 층 고르기(allChars 계정만). false로 바꾸면 화면에서 사라짐
  const TW_MAX = 999, twCan = () => TW_PICK && !!(S.allChars && user); let twSel = null, twEd = null;
  const twNow = () => (twCan() && twSel ? twSel : TW().tf);
  function towerResult(o, won) {
    const t = TW(); if (!won) return `심연의 탑 ${o.f}층 실패`;
    const nw = o.f === t.tf || twCan() && o.f > t.tf; if (twSel) twSel = Math.min(TW_MAX, o.f + 1);
    if (nw) { t.tf = o.f + 1; S.balls = (S.balls || 0) + TW_BALL; save(); renderTop(); }
    return `심연의 탑 ${o.f}층 돌파!` + (nw ? ` · 배구공 +${TW_BALL}` : ' · 이미 깬 층이라 보상 없음');
  }
  // ---------- 레이드(테스트): 상대만 각성하는 보스전. 기록(최고 득점·격파 수)만 남고 보상은 없음 ----------
  // 순서대로 도전(앞 보스를 모두 깨야 다음이 열림). 능력은 game.js RAID, 각성 대사·연기는 on(스토리 장치)
  const RP = [[25, 20, 15, 5], [15, 20, 15, 5], [5, 20, 15, 5]];
  const RAIDS = {
    ryu: { name: '새벽의 청룡', opp: [46, 172, 37], plus: [[30, 20, 15, 5], [20, 25, 15, 5], [10, 25, 15, 5]], on: 'blaze 류현; flash; shake; 류현: 해가 뜨는군. 끝까지 가 보자.', tx: ['<b>승천</b> 랠리가 길어질수록 청룡이 빨리 모인다.', '두 번째 공격부터는 슬라이딩으로 받을 수 없다.'] },
    lucas: { name: '지지 않는 태양', opp: [45, 171, 31], plus: RP, on: 'blaze 루카스; flash; shake; 루카스: 좋아, 나도 앙코르 간다!', tx: ['<b>멈춘 태양</b> 공과 함께 공중에 멈췄다가, 빛난 뒤 때린다.', '슬라이딩으로만 받을 수 있다.'] },
    sara: { name: '멎지 않는 질풍', opp: [26, 169, 54], plus: RP, on: 'blaze 서사라; flash; shake; 서사라: 바람이… 멈추질 않아.', tx: ['태풍이 꺼지지 않는다.', '<b>순보</b> 공이 어디에 있든 순식간에 나타나 때린다.'] },
    nishi: { name: '안경을 벗은 번개', opp: [6, 170, 56], plus: RP, on: 'blaze 니시카와; flash; shake; 니시카와: …안경을 벗은 건, 오랜만이야.', tx: ['<b>천둥 따라가기</b> 우리 코트에 번개가 차례로 떨어지고 캄캄해진다.', '천둥이 울릴 때마다 번개가 떨어진 순서대로 움직인다. 마지막 공은 나만 받을 수 있다.'] },
    raul: { name: '검은 사냥꾼', opp: [25, 168, 43], plus: RP, on: 'blaze 라울; flash; shake; slow; 라울: 막을 거냐, 받을 거냐. 골라 봐라. 꼬맹이!!', tx: ['<b>막을까 받을까</b> 빨간빛은 받고, 보랏빛은 막아야 한다. 도중에 색이 바뀌기도 한다.', '<b>사냥터</b> 가끔 단둘이 갇혀 다섯 번 연속으로 때린다. 모두 받아 내면 라울이 기죽음 상태가 된다.'] },
    siu: { name: '그날의 백시우', opp: [58, 7, 133], plus: [[45, 30, 25, 15], [30, 40, 20, 10], [15, 35, 20, 10]], on: 'blaze 백시우; flash; shake; 백시우: 떨어지기 전까진, 안 끝났어.', tx: ['랠리마다 다른 다섯 보스의 능력을 하나씩 빌려 쓴다.', '연기 색으로 어떤 능력인지 알 수 있다.'] } };
  const RKEY = Object.keys(RAIDS), rdRec = (k) => (S.raid || {})[k] || { n: 0, w: 0, b: 0 }, rdWon = (k) => !!(k === 'raul' ? rdRec(k).c : rdRec(k).w) /* 라울: 여섯 보스가 되기 전(시험판)에 깬 기록은 순서에 안 침 */, rdOpen = (k) => RKEY.slice(0, RKEY.indexOf(k)).every(rdWon);
  let rdSel = null;
  // 레이드 첫 격파 보상: 보스마다 한 번 배구공 2,000개. 보상이 생기기 전에 깬 보스도 경기·레이드 화면을 열 때 줌
  const RD_BALL = 2000;
  function raidGift() {
    if (syncing || (user && !pulled)) return; const L = RKEY.filter((k) => rdWon(k) && !rdRec(k).g); if (!L.length) return;
    S.raid = Object.assign({}, S.raid); for (const k of L) { S.raid[k] = Object.assign({}, S.raid[k], { g: 1 }); S.balls = (S.balls || 0) + RD_BALL; } save(); renderTop();
  }
  const raidMatch = (k) => { const q = RAIDS[k]; return { raid: k, L: 0, m: 0, name: q.name, lv: 1.7, opp: q.opp.slice(), bt: [V.BT_MAX, V.BT_MAX, V.BT_MAX], st: q.opp.map((id) => V.autoAlloc(id, V.poolMax(id))), plus: q.plus, mod: { on: ['us5 | ' + q.on] }, win: 12, any: true, skill: 0.6, blkQ: 0.5 }; };
  function raidResult(o, won, sc) {
    const d = S.raid = Object.assign({}, S.raid), z = d[o.raid] = Object.assign({ n: 0, w: 0, b: 0 }, d[o.raid]); z.n++; let gf = 0; if (won) { z.w++; z.c = 1; if (!z.g) { z.g = 1; gf = 1; S.balls = (S.balls || 0) + RD_BALL; } } z.b = Math.max(z.b, sc ? sc[0] : 0); save(); renderTop();
    return won ? `레이드 격파! (${z.w}번째)${gf ? ` · 첫 격파 보상 배구공 ${RD_BALL.toLocaleString()}개` : ''}` : `레이드 실패 · 최고 ${z.b}점`;
  }
  function renderRaid() {
    raidGift();
    if (!rdSel || !rdOpen(rdSel)) rdSel = RKEY.filter(rdOpen).find((k) => !rdWon(k)) || RKEY[0];
    musicGet(rdSel);
    const q = RAIDS[rdSel], z = rdRec(rdSel), col = { 25: 'black' };
    $('rdBody').innerHTML = `<div class="rd-tabs">${RKEY.map((k, i) => `<button data-k="${k}" class="${k === rdSel ? 'on' : ''}${rdWon(k) ? ' win' : ''}" ${rdOpen(k) ? '' : 'disabled'}><i>${i + 1}</i>${rdOpen(k) ? V.CHARS[RAIDS[k].opp[0]].name : '잠김'}</button>`).join('')}</div>` +
      `<div class="tw-l rd-l"><div class="rd-t">BEAST RAID ${RKEY.indexOf(rdSel) + 1}</div><div class="tw-n">${q.name}</div><div class="tw-r">5점을 내면 ${V.CHARS[q.opp[0]].name} 각성</div>${q.tx.map((x) => `<div class="tw-r">${x}</div>`).join('')}<button class="lg-go tw-go" id="rdGo">도전</button><div class="tw-b">${z.w ? `격파 ${z.w}번 · ` : ''}도전 ${z.n}번 · 최고 ${z.b}점<br>첫 격파 보상 배구공 ${RD_BALL.toLocaleString()}개${z.g ? ' · 받음' : ''}</div></div>` +
      `<div class="tw-art">${q.opp.map((id) => `<div><canvas data-c="${id}"></canvas><b>${V.CHARS[id].name}</b><span>${V.CHARS[id].grade}</span></div>`).join('')}</div>`;
    requestAnimationFrame(() => document.querySelectorAll('#rdBody canvas').forEach((c) => { const id = Number(c.dataset.c); VB.drawPortrait(c, id, { bust: true, team: 1, black: col[id] || '' }); }));
    document.querySelectorAll('#rdBody .rd-tabs button').forEach((b) => (b.onclick = () => { rdSel = b.dataset.k; renderRaid(); }));
    $('rdGo').onclick = () => pre(() => VB.startCpu(raidMatch(rdSel)));
  }
  window.LOBBY.raidMatch = raidMatch;
  // ---------- 아레나(규칙은 arena.js): S.arena = { deck 지목한 선수, run 진행 중인 도전, w 끝까지 깬 횟수, msg 알림 } ----------
  const AR = () => { const a = S.arena = S.arena || {}; if (!Array.isArray(a.deck) || a.deck.length !== 3) a.deck = [0, 1, 2].map(() => Array(5).fill(null)); return a; };
  const arEnv = { TEAMS, raids: RKEY, raidMatch, addFix, grOf }, arSp = (id) => grOf(id) === 'S+';
  let arEd = null, arSure = false; // 고르는 칸 [포지션, 자리] · 포기 확인
  function arenaMatch() { // 지금 경기 설정
    const r = AR().run, o = Arena.oppOf(r, arEnv), own = (id) => { const q = r.pool.flat().find((x) => x.id === id); return !!(q && q.own); };
    o.mine = { any: true, main: S.main, rot: S.rot, lineup: r.team.slice(), bt: r.team.map((id) => (own(id) ? CS(id).bt : 0)), st: r.team.map((id) => (own(id) ? V.cleanAlloc(id, stFor(id)) : Arena.orderAlloc(id))), siu: r.team.includes(58) && own(58) ? siuG() : null }; return o;
  }
  function arenaEnd(won) { // 경기 하나가 끝남(나가기·다시 시작은 패배)
    const a = AR(), r = a.run; if (!r) return ''; const at = `${r.set + 1}세트 ${r.m + 1}경기`, k = Arena.result(r, won, arEnv);
    a.msg = k === 'clear' ? `아레나 완주! 배구공 ${Arena.REWARD.toLocaleString()}개를 받았다.` : k === 'set' ? `${r.set}세트를 통과했다!` : k === 'again' ? `목숨을 모두 잃었다. ${r.set + 1}세트를 처음부터 다시 한다.` : k === 'retry' ? `${at} 패배. 목숨이 ${r.life}개 남았다.` : '';
    if (k === 'clear') { a.run = null; a.w = (a.w || 0) + 1; S.balls = (S.balls || 0) + Arena.REWARD; } save(); renderTop(); return `아레나 ${at} ${won ? '승리' : '패배'}`;
  }
  const arenaResult = (won) => arenaEnd(won);
  const arenaGo = () => { const r = AR().run; if (!r || r.offer) return null; const o = arenaMatch(), z = r.sv; if (z) { o.resume = z; Object.assign(o.mine, { main: z.main, rot: z.rot }); } delete r.sv; r.live = 1; AR().msg = ''; save(); return o; }; // 저장된 경기가 있으면 그 상황부터
  window.LOBBY.arenaKeep = (z) => { const r = AR().run; if (!r) return; r.sv = z; r.live = 0; AR().msg = ''; save(); }; // 메뉴로 돌아가기: 랠리가 끝난 상황을 저장
  window.LOBBY.arenaRetry = () => { arenaEnd(false); const r = AR().run; return r && r.m >= 0 && !/처음부터/.test(AR().msg || '') ? arenaGo() : null; }; // 일시정지의 다시 시작: 목숨 하나를 잃고 같은 경기
  const arPt = (id, tm, tag) => `<div class="ar-p"><canvas data-c="${id}" data-tm="${tm}"></canvas><span>${grOf(id)}</span><b>${V.CHARS[id].name}</b>${tag ? `<i>${tag}</i>` : ''}</div>`;
  const arCard = (id, lv, more) => { const c = Arena.cardText(id, lv); return `<div class="ar-c${c.bad ? ' bad' : ''}${c.own != null ? ' own' : ''}"><h4>${c.name}${c.own != null ? `<em>${V.CHARS[c.own].name} 전용</em>` : `<u>${[1, 2, 3].map((i) => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</u>`}</h4><p>${c.text}</p>${c.plus ? `<p class="up">${c.plus}</p>` : ''}${c.bad ? `<p class="dn">${c.bad}</p>` : ''}${more || ''}</div>`; };
  // 첫 팀 뽑기: 룰렛 세 줄이 돌다가 누를 때마다 왼쪽부터 하나씩 멈춤. 팀은 도전할 때 이미 무작위로 정해져 있어서, 누르는 때를 맞춰도 결과는 같음
  let reel = null;
  const reelSnd = (hi) => { const ac = bgmAC; if (!ac || ac.state !== 'running') return; const v = S.vol || {}, k = ((v.all ?? 100) / 100) * ((v.sfx ?? 100) / 100); if (!k) return; const t = ac.currentTime; for (const [f, d, g0, ty] of hi ? [[150, 0.16, 0.5, 'sine'], [784, 0.34, 0.16, 'triangle'], [1175, 0.42, 0.13, 'triangle']].concat(hi > 1 ? [[1568, 0.7, 0.14, 'triangle']] : []) : [[1250, 0.025, 0.05, 'square']]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f, t); if (ty === 'sine') o.frequency.exponentialRampToValueAtTime(60, t + d); g.gain.setValueAtTime(g0 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d + 0.02); } };
  function reelHtml(r) { return `<button class="ar-reel" id="arReel"><div class="ar-rs">${r.pool.map((row, q) => `<div class="ar-rw"><b>${RFULL[q]}</b><div class="ar-rv"><div class="ar-rt">${[4, 0, 1, 2, 3, 4, 0, 1].map((i) => arPt(row[i].id, 0)).join('')}</div></div></div>`).join('')}</div><span id="arRh">화면을 누르면 멈춘다</span></button>`; }
  function reelRun(r) { // 돌리기: p = 지금 가운데 온 선수(소수). 위에서 아래로 흐르게 줄어듦
    const me = reel = { n: 0, done: false, w: r.pool.map((row, q) => ({ p: Math.random() * 5 + 50, v: 13 + q * 1.5, to: row.findIndex((x) => x.id === r.team[q]), a: null, end: false })) }, W = [...document.querySelectorAll('#arBody .ar-rw')]; let last = performance.now();
    const step = () => {
      if (reel !== me || !document.getElementById('arReel')) return; const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      me.w.forEach((z, q) => { if (z.end) return; const b = Math.floor(z.p);
        if (!z.a) z.p -= z.v * dt; else { const k = Math.min(1, (now - z.a.t) / 1000 / z.a.T); z.p = z.a.from - z.a.d * (1 - (1 - k) * (1 - k)); if (k >= 1) { z.end = true; z.p = z.to; const sp = grOf(r.team[q]) === 'S+'; W[q].classList.add('ok'); if (sp) W[q].classList.add('sp'); reelSnd(sp ? 2 : 1); if (me.w.every((x) => x.end)) { me.done = true; $('arRh').textContent = '눌러서 시작'; } } }
        if (!z.end && Math.floor(z.p) !== b && (z.a || q === me.n)) reelSnd(0);
        const t = W[q].querySelector('.ar-rt'), ih = t.firstElementChild.offsetHeight, vh = t.parentElement.clientHeight, m = ((z.p % 5) + 5) % 5; t.style.transform = `translate3d(0,${(vh - ih) / 2 - (m + 1) * ih}px,0)`; });
      if (!me.done) requestAnimationFrame(step);
    }; step();
  }
  function reelTap(r) {
    const me = reel; if (!me) return; if (me.done) { reel = null; delete r.reel; save(); renderArena(); return; }
    const z = me.w[me.n]; if (!z) return; me.n++; // 누른 순간의 속도에서 부드럽게 느려져 정해진 선수에 멈춤
    let to = Math.floor(z.p - 5); while (((to % 5) + 5) % 5 !== z.to) to--; z.a = { from: z.p, d: z.p - to, T: 2 * (z.p - to) / z.v, t: performance.now() };
  }
  function renderArena() {
    const a = AR(); if (a.run && a.run.live && !syncing && !(user && !pulled)) arenaEnd(false); // 경기 도중에 나갔음
    const r = a.run, B = $('arBody'); let h = ''; a.deck = a.deck.map((row, q) => Array.from({ length: 5 }, (_, i) => { const id = row[i]; return id != null && V.CHARS[id] && V.CHARS[id].role === q && owns(id) ? id : null; }));
    if (r && r.reel && !r.wins) h = reelHtml(r);
    else if (r && r.offer) {
      h = `<div class="ar-of"><div class="ar-h">${a.msg ? a.msg + ' ' : ''}카드를 한 장 고른다.<button data-skip="1">고르지 않기</button></div><div class="ar-3">${r.offer.map(([c, p], i) => { const lv = (r.cards[c] || 0) + 1, out = r.team[V.CHARS[p].role]; return arCard(c, lv, `<div class="ar-sw">${arPt(p, 0)}<div><small>${RK[V.CHARS[p].role]} 교체</small><b>${V.CHARS[out].name}</b><em>↓</em><b>${V.CHARS[p].name}</b><button class="lg-go" data-pick="${i}">선택</button></div></div>`); }).join('')}</div></div>`;
    } else if (r) {
      const o = Arena.oppOf(r, arEnv), cs = Object.keys(r.cards), oc = Object.keys(r.oc[r.m]), last = r.m === 4;
      h = `<div class="tw-l ar-l"><div class="rd-t">${r.set + 1}세트 ${r.m + 1}경기</div><div class="ar-pip">${Arena.WIN.map((w, i) => `<i class="${i < r.m ? 'ok' : i === r.m ? 'on' : ''}">${w}</i>`).join('')}</div><div class="ar-hp">${[0, 1, 2].map((i) => `<svg viewBox="0 0 24 22" class="${i < r.life ? 'on' : ''}"><path d="M12 21 C4 15 1 11 1 7 A5.6 5.6 0 0 1 12 5 A5.6 5.6 0 0 1 23 7 C23 11 20 15 12 21 Z"/></svg>`).join('')}</div><div class="tw-n">${o.name}</div><div class="tw-r">${Arena.WIN[r.m]}점 경기${r.m === 3 ? ' · 준보스' : last ? ' · 보스' : ''}${r.sv ? ` · ${r.sv.sc[0]} : ${r.sv.sc[1]}` : ''}</div><button class="lg-go tw-go" id="arGo">${r.sv ? '이어서 하기' : '경기'}</button>${a.msg ? `<div class="tw-b">${a.msg}</div>` : ''}<button class="ar-q" id="arQuit">${arSure ? '정말 포기할까?' : '도전 포기'}</button></div>` +
        `<div class="ar-r"><div class="ar-vs"><div class="ar-t">${r.team.map((id) => arPt(id, 0)).join('')}</div><b class="ar-x">VS</b><div class="ar-t op">${o.opp.map((id) => arPt(id, 1)).join('')}</div></div>` +
        `<div class="ar-cs"><div class="ar-h">내 카드 ${cs.reduce((x, k) => x + r.cards[k], 0)}장</div><div class="ar-cg">${cs.length ? cs.map((k) => arCard(k, r.cards[k])).join('') : '<p class="ar-no">경기에서 이기면 카드를 얻는다.</p>'}</div>${oc.length ? `<div class="ar-h">상대 카드</div><div class="ar-cg">${oc.map((k) => arCard(k, r.oc[r.m][k])).join('')}</div>` : ''}</div></div>`;
    } else if (arEd) {
      const [q, i] = arEd, sp = a.deck[q].some((id, j) => j !== i && id != null && arSp(id)), L = V.CHARS.filter((c) => c.role === q && !c.hide && owns(c.id) && !V.sameIn(c.id, a.deck.flat())).sort((x, y) => V.GRADES.indexOf(grOf(y.id)) - V.GRADES.indexOf(grOf(x.id)) || x.id - y.id);
      h = `<div class="ar-pk"><div class="ar-h">${RFULL[q]} ${i + 1}번 자리${sp ? ' · S+는 이미 지목했다' : ''}</div><div class="ar-gr">${L.map((c) => { const on = a.deck[q].includes(c.id), no = !on && sp && arSp(c.id); return `<button data-id="${c.id}" ${no ? 'disabled' : ''} class="${on ? 'on' : ''}">${arPt(c.id, 0, CS(c.id).bt ? CS(c.id).bt + '돌파' : '')}</button>`; }).join('')}</div></div>`;
    } else {
      const n = a.deck.flat().filter((x) => x != null).length;
      h = `<div class="tw-l ar-l"><div class="rd-t">ARENA</div><div class="tw-n">3세트 · 15경기</div><div class="tw-r">지목한 선수 중 셋이 팀이 된다.</div><div class="tw-r">이길 때마다 카드를 한 장 얻고, 카드에 그려진 선수로 교체된다.</div><div class="tw-r">빈자리는 무작위 선수로 채워진다.</div><button class="lg-go tw-go" id="arStart">도전</button><div class="tw-b">${a.msg || `완주 보상 배구공 ${Arena.REWARD.toLocaleString()}개${a.w ? ` · 완주 ${a.w}번` : ''}`}</div></div>` +
        `<div class="ar-dk"><div class="ar-h">선수 지목 ${n} / 15<small>S+는 포지션마다 한 명</small></div>${a.deck.map((row, q) => `<div class="ar-row"><b>${RK[q]}</b>${row.map((id, i) => `<button data-s="${q}:${i}">${id == null ? '<div class="ar-p no"><b>무작위</b></div>' : arPt(id, 0)}</button>`).join('')}</div>`).join('')}</div>`;
    }
    B.innerHTML = h; requestAnimationFrame(() => B.querySelectorAll('canvas').forEach((c) => VB.drawPortrait(c, Number(c.dataset.c), { bust: true, team: Number(c.dataset.tm) })));
    reel = null; if (r && r.reel && !r.wins) reelRun(r);
  }
  document.querySelector('#pg-arena .back').addEventListener('click', (e) => { if (arEd) { e.stopImmediatePropagation(); arEd = null; renderArena(); } }, true); // 선수를 고르는 중이면 한 단계만 뒤로
  $('arBody').addEventListener('click', (e) => {
    const a = AR(), r = a.run, t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset;
    if (t.id !== 'arQuit') arSure = false;
    if (t.id === 'arReel') { reelTap(r); return; }
    if (t.id === 'arStart') { a.run = Arena.start(a.deck, arEnv); a.run.reel = 1; a.msg = ''; save(); }
    else if (t.id === 'arGo' && r.sv) { const o = arenaGo(); if (o) VB.startCpu(o); return; } // 이어서 하기: 조작 선수·로테이션은 그대로라 고르지 않음
    else if (t.id === 'arGo') { pre(() => { const o = arenaGo(); if (o) VB.startCpu(o); }, r.team); return; }
    else if (t.id === 'arQuit') { if (!arSure) arSure = true; else { arSure = false; a.run = null; a.msg = ''; save(); } }
    else if (d.skip) { a.msg = ''; Arena.skip(r); save(); }
    else if (d.pick) { a.msg = ''; Arena.pick(r, Number(d.pick)); save(); }
    else if (d.s) arEd = d.s.split(':').map(Number);
    else if (d.id) { const row = a.deck[arEd[0]], id = Number(d.id), at = row.indexOf(id); if (at >= 0) row[at] = null; else row[arEd[1]] = id; arEd = null; a.msg = ''; save(); } // 고른 선수를 다시 누르면 해제
    renderArena();
  });
  function renderTower() {
    if (!twOpen()) { go('play'); return; }
    const f = twEd != null ? twEd : twNow(), o = towerMatch(f), can = twCan(), old = f < TW().tf;
    $('twBody').innerHTML = `<div class="tw-l">${twEd != null ? `<div class="tw-ed"><button data-d="-10">−10</button><button data-d="-1">−1</button><input id="twIn" type="number" inputmode="numeric" min="1" max="${TW_MAX}" value="${twEd}"><button data-d="1">+1</button><button data-d="10">+10</button><button data-ok="1" class="ok">확인</button></div>` : `<div class="tw-f${can ? ' can' : ''}" id="twF">${f}<small>층</small></div>`}<div class="tw-lv">Lv.${o.n}</div><div class="tw-n">${o.name}</div><div class="tw-r">12점 경기 · ${old ? '이미 깬 층 · 보상 없음' : `돌파 보상 배구공 ${TW_BALL}개`}</div><button class="lg-go tw-go" id="twGo">도전</button><div class="tw-b">지금까지 ${TW().tf - 1}층 돌파</div></div>` +
      `<div class="tw-art">${o.opp.map((id) => `<div><canvas data-c="${id}"></canvas><b>${V.CHARS[id].name}</b><span>${V.CHARS[id].grade}</span></div>`).join('')}</div>`;
    requestAnimationFrame(() => document.querySelectorAll('#twBody canvas').forEach((c) => VB.drawPortrait(c, Number(c.dataset.c), { bust: true, team: 1 })));
    const fix = (n) => Math.max(1, Math.min(TW_MAX, Math.round(Number(n)) || 1)), set = () => { twSel = fix($('twIn').value); twEd = null; };
    $('twGo').onclick = () => { if (twEd != null) set(); pre(() => VB.startCpu(towerMatch(twNow()))); };
    if (can && $('twF')) $('twF').onclick = () => { twEd = f; renderTower(); };
    if ($('twIn')) { $('twIn').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { set(); renderTower(); } }; document.querySelectorAll('.tw-ed button').forEach((b) => (b.onclick = () => { if (b.dataset.ok) set(); else twEd = fix(fix($('twIn').value) + Number(b.dataset.d)); renderTower(); })); }
  }
  $('btnTower').addEventListener('click', () => { if (twOpen()) { twEd = null; go('tower'); } });
  // 경기 결과 → 승점
  function leagueResult(o, won, sc) {
    const pt = won ? Math.max(0, sc[0] - sc[1]) : 0; // 이긴 경기의 점수 차
    const st = LG(o.L), before = st.r[o.m];
    if (!won && (st.got || lgCan(o.L))) return `리그 ${o.L} ${o.m + 1}경기 패배 · 리그 승점 ${lgPts(o.L)}/${needOf(o.L)}`; // 한 번 깬 리그: 올라가기만 하고 떨어지지 않음
    if (!won) { st.r = [-1, -1, -1, -1, -1]; save(); return `리그 ${o.L} ${o.m + 1}경기 패배 · 리그 기록 초기화(처음부터 다시)`; } // 아직 못 깬 리그: 한 경기라도 지면 그 리그 초기화
    st.r[o.m] = Math.max(before, pt); save();
    return `리그 ${o.L} ${o.m + 1}경기 승점 ${pt}` + (pt > before && before >= 0 ? ' (기록 갱신)' : '') + ` · 리그 승점 ${lgPts(o.L)}/${needOf(o.L)}`;
  }

  // ---------- 선수 픽업(뽑기) ----------
  // 배너: S- 이상 선수 중 하나를 골라서 뽑음. 모든 뽑기에서 S- 이상 3%(그 안에서 S- 60% · S 30% · S+ 10%).
  // 뜬 등급이 픽업 선수 등급이면 50% 확률로 픽업 선수. 확률이 오르는 구간 없이 천장(S- 60 · S 100 · S+ 150회)에서 확정
  const CEIL = { 'S-': 60, S: 100, 'S+': 150 };
  const BANNERS = V.CHARS.filter((c) => CEIL[c.grade] && !c.gift).sort((a, b) => V.GRADES.indexOf(b.grade) - V.GRADES.indexOf(a.grade) || a.id - b.id);
  // 배너는 등급별 3개(S+·S·S-). 배너마다 원하는 선수를 고르고, 천장 스택은 등급별로 쌓여서 선수를 바꿔도 그대로
  const GTAB = ['S+', 'S', 'S-'], pk = (g) => 'g:' + g, pityOf = (g) => S.pity[pk(g)] || 0;
  let gaG = 'S+', gaSel = 0, gaBusy = false;
  const gaFull = (id) => CS(id).bt >= V.BT_MAX, gaL = (g) => BANNERS.filter((b) => b.grade === g && !gaFull(b.id)); // 풀돌파한 선수는 배너에서 빠짐
  const gaPick = (g) => { const id = S.gaPick && S.gaPick[g], L = gaL(g); return L.some((c) => c.id === id) ? id : L.length ? L[0].id : null; }; // null = 그 등급 모두 풀돌파: 픽업 선수 없이 등급 뽑기
  const RATE_S = 0.03, RATE_A = 0.03, RATE_LOW = 0.12; // S- 이상 · A급 · C~B급(나머지는 코인)
  function pullOnce(tid, g0) { // tid가 null이면 픽업 선수 없이 g0 등급 뽑기(천장에서 그 등급 선수 하나가 무작위로)
    ensureOwn();
    const tg = tid == null ? g0 : V.CHARS[tid].grade, ceil = CEIL[tg];
    const key = pk(tg), n = (S.pity[key] || 0) + 1;
    const pool = (gs, not) => V.CHARS.filter((c) => gs.includes(c.grade) && !c.hide && c.id !== not && !c.gift); // 스토리 보상 선수(한결)는 풀돌파로 주므로 뽑기에 안 나옴
    const hitTarget = () => { if (tid == null) { const L = pool([tg]), c = L[Math.floor(Math.random() * L.length)], isNew = gain(c.id); if (!isNew) CS(c.id).sh += 1; return { kind: 'char', id: c.id, isNew, rare: 3 }; } const isNew = gain(tid); if (!isNew) CS(tid).sh += 1; return { kind: 'target', id: tid, isNew, rare: 3 }; }; // 중복 1개 = 노력의 조각 1개
    if (n >= ceil) { S.pity[key] = 0; return hitTarget(); } // 천장: 확정. 쌓인 횟수는 천장에 닿았을 때만 0으로(그 전에 픽업 선수가 떠도 그대로 쌓임)
    S.pity[key] = n;
    const r = Math.random();
    if (r < RATE_S) {
      const r2 = Math.random(), gr = r2 < 0.6 ? 'S-' : r2 < 0.9 ? 'S' : 'S+';
      if (tid != null && gr === tg && Math.random() < 0.5) return hitTarget(); // 픽업 등급이 뜨면 50%로 픽업 선수
      const list = pool([gr], tid); if (!list.length) return hitTarget();
      const c = list[Math.floor(Math.random() * list.length)], isNew = gain(c.id); if (!isNew) CS(c.id).sh += 1;
      return { kind: 'char', id: c.id, isNew, rare: 3 };
    }
    if (r < RATE_S + RATE_A + RATE_LOW) {
      const hiA = r < RATE_S + RATE_A, list = pool(hiA ? ['A-', 'A', 'A+'] : ['C', 'C+', 'B-', 'B', 'B+']), c = list[Math.floor(Math.random() * list.length)];
      const isNew = gain(c.id); if (!isNew) CS(c.id).sh += 1;
      return { kind: 'char', id: c.id, isNew, rare: hiA ? 2 : 1 };
    }
    const coins = 30 + Math.floor(Math.random() * 6) * 10; S.coins += coins; return { kind: 'coin', n: coins, rare: 0 };
  }
  // ---------- 노력의 조각 교환: 조각 1개를 등급에 따라 배구공(뽑기 횟수)·코인으로 ----------
  const EX_PULL = { 'S+': 10, S: 6, 'S-': 4, 'A+': 3.5, A: 3, 'A-': 2.5, 'B+': 2, B: 1.5, 'B-': 1, 'C+': 0.5 }, EX_COIN = { C: 50, 'C-': 10 };
  const exVal = (id) => { const g = V.CHARS[id].grade; return EX_PULL[g] ? { balls: EX_PULL[g] * BALL_PER } : { coins: EX_COIN[g] || 0 }; }; // 백시우는 뽑기에 나오는 원래 등급(B)으로
  const exTx = (v, n) => (v.balls ? `배구공 ${(v.balls * n).toLocaleString()}` : `코인 ${(v.coins * n).toLocaleString()}`);
  let exSure = '';
  function renderEx() {
    $('gxBalls').textContent = tester ? '∞' : S.balls.toLocaleString(); $('gxCoins').textContent = tester ? '∞' : S.coins.toLocaleString();
    $('gxRate').innerHTML = [...V.GRADES].reverse().map((g) => `<span><b>${g}</b>${EX_PULL[g] ? EX_PULL[g] + '뽑' : '코인 ' + EX_COIN[g]}</span>`).join('');
    const L = V.CHARS.filter((c) => !c.hide && !c.gift && S.chars[c.id] && S.chars[c.id].sh > 0).sort((a, b) => V.GRADES.indexOf(b.grade) - V.GRADES.indexOf(a.grade) || a.id - b.id);
    $('gxList').innerHTML = L.length ? L.map((c) => { const n = S.chars[c.id].sh, v = exVal(c.id), bt = (k, t) => { const q = `${c.id}:${k}`; return `<button data-x="${q}" class="${exSure === q ? 'sure' : ''}">${exSure === q ? '교환할까요?' : t}</button>`; }; return `<div class="gx-it ${gk(c.grade)}"><canvas data-c="${c.id}"></canvas><div class="gx-t"><b>${c.grade} ${c.name}</b><small>조각 ${n}개 · 1개에 ${exTx(v, 1)}</small></div>${bt(1, '1개')}${n > 1 ? bt('all', `전부 ${n}개`) : ''}</div>`; }).join('') : '<div class="gx-no">교환할 노력의 조각이 없다.</div>';
    requestAnimationFrame(() => document.querySelectorAll('#gxList canvas').forEach((cv) => VB.drawPortrait(cv, Number(cv.dataset.c), { bust: true, team: 0 })));
  }
  $('gxList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-x]'), y = $('gxList').scrollTop; if (!b) return; const q = b.dataset.x;
    if (exSure !== q) exSure = q; // 되돌릴 수 없으므로 한 번 더 눌러야 교환
    else { exSure = ''; const [id, k] = q.split(':'), cs = CS(Number(id)), n = k === 'all' ? cs.sh : Math.min(1, cs.sh); if (n > 0) { const v = exVal(Number(id)); cs.sh -= n; S.balls = (S.balls || 0) + (v.balls || 0) * n; S.coins += (v.coins || 0) * n; save(); renderTop(); } }
    renderEx(); $('gxList').scrollTop = y;
  });
  function renderGacha() {
    const ex = gaG === 'ex'; $('gaEx').style.display = ex ? '' : 'none'; document.querySelector('#pg-gacha .ga-wrap').style.display = ex ? 'none' : '';
    ensureOwn(); if (!ex) gaSel = gaPick(gaG);
    $('gaTabs').innerHTML = GTAB.map((g) => `<button data-g="${g}" class="${gk(g)}${g === gaG ? ' on' : ''}"><b>${g}</b><span>${gaPick(g) == null ? '등급 뽑기' : V.CHARS[gaPick(g)].name}</span><small>${pityOf(g)}/${CEIL[g]}</small></button>`).join('') + `<button data-g="ex" class="${ex ? 'on' : ''}"><span class="shard"></span><span>조각 교환</span></button>`;
    if (ex) { renderEx(); return; }
    $('gaList').style.display = gaSel == null ? 'none' : ''; $('gaList').innerHTML = gaL(gaG).map((c) => `<button class="ga-it ${gk(c.grade)} ${c.id === gaSel ? 'on' : ''}" data-id="${c.id}"><canvas data-c="${c.id}"></canvas><div class="gi-t"><b>${c.name}</b><span>${c.grade} · ${['WS', 'MB', 'SE'][c.role]}</span></div>${owns(c.id) ? '<em>보유</em>' : ''}</button>`).join('');
    requestAnimationFrame(() => document.querySelectorAll('#gaList canvas').forEach((cv) => VB.drawPortrait(cv, Number(cv.dataset.c), { bust: true, team: 0 })));
    const ch = gaSel == null ? { name: `${gaG} 등급 뽑기`, grade: gaG, desc: `${gaG} 선수를 모두 최대로 돌파했다. ${gaG} 선수가 무작위로 나온다.` } : V.CHARS[gaSel], ceil = CEIL[ch.grade], n = pityOf(gaG);
    $('gaTag').textContent = `${gaG} 픽업`;
    $('gaName').textContent = ch.name; $('gaGrade').textContent = ch.grade; $('gaGrade').className = 'grade ' + gk(ch.grade);
    $('gaDesc').textContent = ch.desc;
    $('gaPity').innerHTML = `천장까지 <b>${ceil - n}</b>회 <small>(${n} / ${ceil})</small>`;
    $('gaPityBar').style.width = (n / ceil * 100) + '%';
    $('gaBalls').textContent = tester ? '∞' : S.balls.toLocaleString();
    $('ga1').disabled = !tester && S.balls < BALL_PER; $('ga10').disabled = !tester && S.balls < BALL_PER * 10;
    $('gaArt').style.visibility = gaSel == null ? 'hidden' : ''; if (gaSel != null) requestAnimationFrame(() => VB.drawPortrait($('gaArt'), gaSel, { pose: ch.role === 1 ? 'block' : ch.role === 0 ? 'swing' : 'set', team: 0, hero: true }));
  }
  $('gaList').addEventListener('click', (e) => { const el = e.target.closest('.ga-it'); if (!el) return; const y = $('gaList').scrollTop; S.gaPick = Object.assign({}, S.gaPick, { [gaG]: Number(el.dataset.id) }); save(); renderGacha(); $('gaList').scrollTop = y; });
  $('gaTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (!b || gaBusy) return; gaG = b.dataset.g; exSure = ''; renderGacha(); $('gaList').scrollTop = 0; });
  function doPull(k) {
    if (gaBusy) return;
    if (!tester && S.balls < BALL_PER * k) return;
    if (!tester) S.balls -= BALL_PER * k;
    const res = Array.from({ length: k }, () => pullOnce(gaSel, gaG));
    save(); renderTop(); playGacha(res);
  }
  $('ga1').addEventListener('click', () => doPull(1));
  $('ga10').addEventListener('click', () => doPull(10));

  // 뽑기 연출(gachafx.js): 서사라 토스 → 누르면 백시우 스파이크 → 가장 좋은 결과의 등급에 따라 갈림 → 공으로 줌인 → 카드(등급이 높은 것부터, 코인은 맨 뒤)가 뒤집힘
  const GRK = ['C-', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S-', 'S', 'S+'], gaRank = (r) => (r.id != null ? GRK.indexOf(V.CHARS[r.id].grade) : -1), gaTier = (k) => (k >= 11 ? 3 : k >= 9 ? 2 : k >= 6 ? 1 : 0);
  function playGacha(res) {
    gaBusy = true;
    res = res.slice().sort((a, b) => gaRank(b) - gaRank(a) || (b.n || 0) - (a.n || 0));
    const best = gaTier(gaRank(res[0])), col = GachaFx.COL[best];
    const ov = $('gaOv'); if (ov.parentNode === $('pg-gacha')) $('app').appendChild(ov); // 다른 탭·경기 화면(튜토리얼 끝)에서도 보이게
    ov.innerHTML = `<div class="go-rays" style="--c:${col}"></div><canvas class="go-cv"></canvas><div class="go-flash" style="background:${col}"></div><div class="go-cards ${res.length > 1 ? 'many' : ''}"></div><div class="go-tip">화면을 눌러 때리기!</div>`;
    ov.className = 'on stage1'; if (best >= 2) ov.classList.add('gold');
    const cards = ov.querySelector('.go-cards');
    res.forEach((r, i) => {
      const c = r.id != null ? V.CHARS[r.id] : null;
      const el = document.createElement('div'); el.className = `go-card r${c && c.grade === 'S+' ? 4 : r.rare}`; el.style.setProperty('--d', (i * 0.12) + 's');
      el.innerHTML = `<div class="gc-in"><div class="gc-back"></div><div class="gc-front">` +
        (c ? `<canvas></canvas><div class="gc-gr ${gk(c.grade)}">${c.grade}</div><div class="gc-nm">${c.name}</div><div class="gc-sub">${r.kind === 'shard' ? `노력의 조각 ×${r.n}` : r.isNew ? 'NEW!' : '중복 → 노력의 조각'}</div>`
          : `<div class="gc-coin"></div><div class="gc-nm">코인 ${r.n}</div>`) + `</div></div>`;
      cards.appendChild(el);
      if (c) requestAnimationFrame(() => VB.drawPortrait(el.querySelector('canvas'), r.id, { bust: true, team: 0 }));
    });
    // 카드 크기를 화면에 맞춤(아이폰 가로/돌린 화면에서 잘리던 문제): 10장은 5×2, 1장은 가운데 한 장
    const fit = () => {
      const W = ov.clientWidth, H = ov.clientHeight, n = res.length, cols = n > 1 ? Math.min(5, n) : 1, rows = Math.ceil(n / cols), gap = 10, pad = 14;
      const cw = Math.floor(Math.min(n > 1 ? 140 : 200, (W - pad * 2 - gap * (cols - 1)) / cols, (H - pad * 2 - 22 - gap * (rows - 1)) / rows / 1.35));
      cards.style.setProperty('--cw', cw + 'px'); cards.style.gap = gap + 'px'; cards.style.padding = pad + 'px ' + pad + 'px ' + (pad + 22) + 'px';
      cards.style.margin = '0 auto'; cards.style.maxWidth = (cols * cw + gap * (cols - 1) + pad * 2 + 2) + 'px';
    };
    fit(); const onRs = () => { if (ov.classList.contains('on')) fit(); else removeEventListener('resize', onRs); }; addEventListener('resize', onRs);
    let stage = 1, fx = null; const tip = ov.querySelector('.go-tip');
    const set = (s) => { ov.classList.remove('stage1', 'stage2', 'stage3'); ov.classList.add('stage' + Math.min(3, s)); if (s >= 4) ov.classList.add('done'); };
    const to = (s) => {
      if (s <= stage) return; stage = s; set(s); tip.textContent = '화면을 누르면 넘어갑니다';
      if (s === 2) setTimeout(() => { if (fx) fx.stop(); to(3); }, 260);
      if (s === 3) setTimeout(() => to(4), 500);
    };
    const next = () => {
      if (stage === 1) { if (fx) { fx.tap(); if (fx.struck || fx.waiting) tip.textContent = ''; } else to(2); return; } if (stage < 4) { to(4); return; }
      ov.className = ''; ov.innerHTML = ''; gaBusy = false; renderGacha();
    };
    ov.onclick = next;
    try { fx = GachaFx.play(ov.querySelector('.go-cv'), best, () => to(2)); } catch (e) { console.log('gacha fx', e); to(2); }
  }

  // ---------- 계정 (Supabase) ----------
  // 로그인하면 저장 데이터를 spike_saves 표에 올리고, 다른 기기에서도 불러온다.
  const SB_URL = 'https://ictjkqbbcaigdvlysdaw.supabase.co', SB_KEY = 'sb_publishable_C7jZEKJn_nF2Y3Ngq5f80Q_RA5Wrfux';
  var sb = null, user = null, cloudT = 0; // var: 위쪽 save()가 먼저 불려도 안전
  try { if (window.supabase) sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storageKey: 'spike-auth' } }); } catch (e) {}
  var syncing = false; // 계정 바꾸는 중엔 서버에 올리지 않음(다른 계정 기록이 섞이던 문제)
  // ===== 여러 기기 저장 맞추기 =====
  // seen: 마지막으로 확인한 서버 기록 시각, base: 그때의 내용. 서버에 올릴 때 'seen 그대로일 때만' 바꾸고,
  // 그 사이 다른 기기가 저장했으면 서버 것을 받아 내 변화(base→지금)를 합친 뒤 다시 올림. base는 기기에도 남겨서 앱을 껐다 켜도 이어짐
  var seen = null, base = null, pushing = false, again = false, dirty = false, retryT = 0, pulled = false;
  const baseKey = () => 'vb-base:' + user.id;
  const setBase = (at, obj) => { seen = at; base = JSON.parse(JSON.stringify(obj)); try { localStorage.setItem(baseKey(), JSON.stringify({ at, d: base })); } catch (e) {} };
  const SUM = new Set(['coins', 'vp', 'balls', 'wins', 'games', 'attend', 'sh']), UNI = new Set(['owned', 'got', 'ms', 'hist']);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), isO = (x) => x && typeof x === 'object' && !Array.isArray(x);
  // 셋 합치기: sv 서버, me 이 기기, bs 마지막으로 같았던 내용
  function merge3(sv, me, bs, key, par) {
    if (me === undefined) return sv; if (sv === undefined) return me; if (eq(sv, me)) return sv;
    if (UNI.has(key) && Array.isArray(sv) && Array.isArray(me)) return [...new Set(sv.concat(me))];
    if (typeof sv === 'number' && typeof me === 'number') {
      if (SUM.has(key) || par === 'c' || par === 'pity') return Math.max(0, sv + me - (typeof bs === 'number' ? bs : Math.min(sv, me)));
      if (key === 'bt' || key === 'tf') return Math.max(sv, me);
    }
    if (typeof sv === 'boolean' && (key === 'got' || key === 'dClaim')) return sv || me;
    if (isO(sv) && isO(me)) {
      if ((key === 'd' || key === 'w') && sv.key !== me.key) return bs && me.key !== bs.key ? me : sv; // 날짜가 바뀐 미션 칸은 새 날짜 쪽
      const o = {}; for (const k of new Set(Object.keys(sv).concat(Object.keys(me)))) o[k] = merge3(sv[k], me[k], isO(bs) ? bs[k] : undefined, k, key); return o;
    }
    return eq(me, bs) ? sv : me; // 그 밖(라인업·설정 등): 이 기기에서 바꿨으면 이 기기 것
  }
  const contains = (a, b) => !!(a && b && b.sid && (a.sid === b.sid || (a.hist || []).includes(b.sid))); // a가 b의 저장을 이미 담고 있는지
  const setStat = (m) => { const e = $('acSyncAt'); if (e) e.textContent = m; };
  const clock = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
  // 서버 기록을 받아 맞춤. 돌려줌: 'none'(서버 기록 없음) · 'same' · 'pulled'(서버 것으로) · 'merged'(합침, 올려야 함). 실패하면 예외
  async function pull() {
    const uid = user.id, { data, error } = await sb.from('spike_saves').select('data,updated_at').eq('user_id', uid).maybeSingle();
    if (error) throw error; if (!user || user.id !== uid) return 'same';
    pulled = true;
    const sv = data && data.data && Object.keys(data.data).length ? data.data : null;
    if (!sv) { seen = data ? data.updated_at : null; return 'none'; }
    if (contains(sv, S)) { const same = sv.sid === S.sid; setBase(data.updated_at, sv); if (!same) useSave(sv); storeLocal(); dirty = false; return same ? 'same' : 'pulled'; }
    if (contains(S, sv)) { setBase(data.updated_at, sv); return 'merged'; } // 내 것이 더 앞섬
    const m = base ? merge3(sv, JSON.parse(JSON.stringify(S)), base, '', '') : sv; // 비교할 기준이 없으면 서버 것을 믿음
    setBase(data.updated_at, sv); useSave(m); if (!base || eq(m, sv)) { storeLocal(); dirty = false; return 'pulled'; }
    S.hist = [...new Set((sv.hist || []).concat(sv.sid || [], S.hist || [], S.sid || []))].slice(-40); S.sid = Math.random().toString(36).slice(2, 10); storeLocal(); return 'merged';
  }
  const storeLocal = () => { try { localStorage.setItem(saveKey(), JSON.stringify(S)); } catch (e) {} };
  async function push() { // 서버에 올림(다른 기기가 먼저 저장했으면 합쳐서)
    if (!sb || !user || syncing) return false;
    if (pushing) { again = true; return false; }
    pushing = true; clearTimeout(retryT); let ok = false;
    try {
      for (let n = 0; n < 4 && !ok; n++) {
        if (!pulled) { const r = await pull(); if (r === 'pulled' || r === 'same') { ok = true; break; } }
        const uid = user.id, snap = JSON.parse(JSON.stringify(S)), at = new Date().toISOString();
        const q = seen ? sb.from('spike_saves').update({ data: snap, updated_at: at }).eq('user_id', uid).eq('updated_at', seen).select('updated_at')
          : sb.from('spike_saves').upsert({ user_id: uid, data: snap, updated_at: at }).select('updated_at');
        const { data, error } = await q; if (error) throw error; if (!user || user.id !== uid) break;
        if (data && data.length) { setBase(data[0].updated_at, snap); ok = true; if (S.sid === snap.sid) dirty = false; } else pulled = false; // 그 사이 서버가 바뀜: 다시 받아 합침
      }
      if (ok) setStat('마지막 저장 ' + clock());
    } catch (e) { setStat('저장 실패 — 잠시 뒤 다시 시도합니다'); retryT = setTimeout(push, 5000); }
    pushing = false; if (again || (ok && dirty)) { again = false; clearTimeout(cloudT); cloudT = setTimeout(push, 800); }
    return ok;
  }
  function cloudSave(now) {
    if (!sb || !user || syncing) return;
    dirty = true; clearTimeout(cloudT);
    cloudT = setTimeout(async () => { const ok = await push(); if (now) acMsg(ok ? '서버에 저장했습니다' : '저장 실패 — 인터넷 연결을 확인해 주세요'); }, now ? 0 : 700);
  }
  window.cloudSave = cloudSave;
  const inLobby = () => $('menu').style.display !== 'none';
  async function refreshCloud() { // 로비에 있을 때 다른 기기의 최신 기록을 받아 옴
    if (!sb || !user || syncing || pushing || !inLobby()) return;
    try { const r = await pull(); if (r === 'merged') cloudSave(); else { if (r === 'pulled') window.LOBBY.refresh(); setStat('최신 상태 확인 ' + clock()); } } catch (e) {}
  }
  setInterval(() => { if (!document.hidden) refreshCloud(); }, 45000);
  addEventListener('focus', refreshCloud); addEventListener('online', () => { if (dirty) push(); else refreshCloud(); });
  let lastTok = '';
  function leaveSave() { // 화면을 끄거나 창을 닫을 때: 남은 저장을 끊기지 않게 바로 보냄
    if (!user || !dirty || syncing || !seen || !lastTok) return;
    try { fetch(`${SB_URL}/rest/v1/spike_saves?user_id=eq.${user.id}&updated_at=eq.${encodeURIComponent(seen)}`, { method: 'PATCH', keepalive: true, headers: { apikey: SB_KEY, Authorization: 'Bearer ' + lastTok, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ data: S, updated_at: new Date().toISOString() }) }).catch(() => {}); } catch (e) {}
  }
  addEventListener('pagehide', leaveSave);
  document.addEventListener('visibilitychange', () => { if (document.hidden) leaveSave(); else refreshCloud(); });
  // 경기 기록(버그 추적용) 올리기
  // 경기 기록: Cloudflare(cloudflare/log-worker.js)로 보내고, 안 되면 예전처럼 Supabase로. text/plain이라 사전 요청이 없어 앱을 내릴 때도 잘 나감
  const LOG_URL = 'https://spike-logs.butter3662.workers.dev/log';
  window.LOBBY.sendLog = (rec) => {
    const r = Object.assign({ user_id: user ? user.id : null }, rec), old = () => { if (sb) try { sb.from('spike_logs').insert(r).then(() => {}, () => {}); } catch (e) {} };
    try {
      const body = JSON.stringify(r);
      fetch(LOG_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: body.length < 20000 }).then((x) => { if (!x.ok && x.status !== 429) old(); }, old);
    } catch (e) { old(); }
  };
  const acMsg = (m) => { $('acStat').innerHTML = m; };
  // ---- 계정 전환: 이 기기에서 로그인했던 계정들의 세션을 기억해 두고 눌러서 바꿈 ----
  const ACK = 'spike-accts';
  const accts = () => { const a = readLocal(ACK); return Array.isArray(a) ? a.filter((x) => x && x.id && x.rt) : []; };
  const setAccts = (a) => { try { localStorage.setItem(ACK, JSON.stringify(a)); } catch (e) {} };
  function rememberSes(ses) { // 토큰이 갱신될 때마다 최신으로(옛 토큰은 못 씀)
    if (!ses || !ses.user) return;
    const a = accts().filter((x) => x.id !== ses.user.id);
    a.unshift({ id: ses.user.id, email: ses.user.email, rt: ses.refresh_token, at: ses.access_token }); setAccts(a.slice(0, 8));
  }
  const forget = (id) => setAccts(accts().filter((x) => x.id !== id));
  let adding = false;
  async function flushSave() { // 바꾸기 전에 지금 계정 기록을 서버에 확실히 올림
    clearTimeout(cloudT);
    for (let i = 0; i < 40 && pushing; i++) await new Promise((r) => setTimeout(r, 100));
    if (sb && user && !syncing && dirty) await push();
  }
  function renderAccts() {
    const a = accts();
    $('acList').innerHTML = a.length ? '<div class="ac-lab">이 기기에 저장된 계정 (누르면 전환)</div>' + a.map((x) => `<div class="ac-row ${user && user.id === x.id ? 'cur' : ''}" data-id="${x.id}"><span class="ac-e">${String(x.email || '').replace(/[<>&"]/g, '')}</span><button class="ac-x" data-x="${x.id}">지우기</button></div>`).join('') : '';
  }
  async function switchTo(id) {
    if (user && user.id === id) return;
    const t = accts().find((x) => x.id === id); if (!t) return;
    acMsg('계정 전환 중…'); await flushSave();
    const { error } = await sb.auth.setSession({ access_token: t.at, refresh_token: t.rt });
    if (error) { forget(id); renderAccts(); acMsg('로그인이 만료됐습니다. 다시 로그인해 주세요'); $('acEmail').value = t.email || ''; adding = true; renderAcct(); }
  }
  $('acList').addEventListener('click', (e) => {
    const x = e.target.closest('.ac-x');
    if (x) { const id = x.dataset.x; if (user && user.id === id) { $('acOut').click(); return; } forget(id); renderAccts(); return; }
    const r = e.target.closest('.ac-row'); if (r) switchTo(r.dataset.id);
  });
  $('acAdd').addEventListener('click', () => { adding = true; $('acEmail').value = ''; $('acPw').value = ''; renderAcct(); acMsg('추가할 계정으로 로그인하세요'); });
  $('acCancel').addEventListener('click', () => { adding = false; renderAcct(); });
  function renderAcct() {
    renderAccts(); ldAuth();
    $('acForm').style.display = user && !adding ? 'none' : ''; $('acIn').style.display = user && !adding ? '' : 'none';
    $('acCancel').style.display = user && adding ? '' : 'none';
    if (user && !adding) acMsg(`${user.email}${tester ? '<span class="tester-tag">테스트 계정 · 재화 무한</span>' : ''}`);
    renderTop(); if ($('pg-char').classList.contains('on')) renderChar();
  }
  const readLocal = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  function useSave(obj) {
    S = Object.assign({}, DEF, obj || {});
    S.lineup = V.cleanLineup(S.lineup, 0); S.chars = S.chars || {};
    if (S.shVer !== 2) { for (const k in S.chars) if (S.chars[k]) S.chars[k].sh = 0; S.shVer = 2; } // 돌파 개편: 예전 노력의 조각 회수(한 번만)
    if (typeof applyAll === 'function') applyAll();
  }
  async function onUser(u) {
    if ((u ? u.id : null) === (user ? user.id : null)) { renderAcct(); return; }
    syncing = true; tester = false; ldAuth();
    let had = false;
    if (u) {
      try { const r = await sb.rpc('spike_is_tester'); tester = r.data === true; } catch (e) {}
      user = u; pulled = false; dirty = false; seen = null; base = null;
      { const b = readLocal(baseKey()); if (b && b.d) { base = b.d; seen = b.at; } }
      // 이 기기에 남은 기록에서 시작해 서버 것과 맞춤(못 올린 저장이 있으면 합침). 서버에 못 닿으면 기기 기록으로 하다가 나중에 맞춤
      const loc = readLocal('vb-save:' + u.id); useSave(loc);
      try {
        if (!loc) base = null;
        const r = await pull(); had = r !== 'none'; if (r === 'merged' || r === 'none') dirty = true;
        setStat('최신 상태 확인 ' + clock());
      } catch (e) { had = true; setStat('서버에 다시 연결하는 중…'); dirty = !!loc; retryT = setTimeout(() => (dirty ? push() : refreshCloud()), 4000); }
    } else {
      user = null;
      useSave(readLocal('vb-save'));
    }
    try { localStorage.setItem(saveKey(), JSON.stringify(S)); } catch (e) {}
    syncing = false;
    if (u && dirty) cloudSave();
    renderAcct();
  }
  if (sb) {
    sb.auth.getSession().then(({ data }) => { if (data.session) lastTok = data.session.access_token; sesOk = true; onUser(data.session ? data.session.user : null); });
    sb.auth.onAuthStateChange((ev, ses) => {
      if (ses) { rememberSes(ses); lastTok = ses.access_token; }
      if (ev === 'SIGNED_IN' && (!user || user.id !== ses.user.id)) { adding = false; onUser(ses.user); }
      if (ev === 'SIGNED_OUT') onUser(null);
    });
  } else acMsg('계정 서버에 연결할 수 없습니다');
  async function signIn(email, pw, up) { // 돌려줌: 알릴 말('' = 성공)
    if (!sb) return '계정 서버에 연결할 수 없습니다';
    try {
      const q = { email: email.trim(), password: pw }, { data, error } = up ? await sb.auth.signUp(q) : await sb.auth.signInWithPassword(q);
      if (error) return (up ? '가입 실패: ' : '로그인 실패: ') + (error.message === 'Invalid login credentials' ? '이메일 또는 비밀번호가 틀립니다' : error.message);
      return up && !data.session ? '메일의 링크를 누른 뒤 로그인하세요' : '';
    } catch (e) { return '인터넷 연결을 확인해 주세요'; }
  }
  $('acLogin').addEventListener('click', async () => {
    if (!sb) return; acMsg('로그인 중…'); await flushSave(); // 계정 추가 시 지금 계정 기록 먼저 저장
    const { error } = await sb.auth.signInWithPassword({ email: $('acEmail').value.trim(), password: $('acPw').value });
    if (error) acMsg('로그인 실패: ' + (error.message === 'Invalid login credentials' ? '이메일 또는 비밀번호가 틀립니다' : error.message)); else $('acPw').value = '';
  });
  $('acSignup').addEventListener('click', async () => {
    if (!sb) return; acMsg('가입 중…');
    const { data, error } = await sb.auth.signUp({ email: $('acEmail').value.trim(), password: $('acPw').value });
    acMsg(error ? '가입 실패: ' + error.message : data.session ? '가입 완료' : '메일의 링크를 누른 뒤 로그인하세요');
  });
  // 로그아웃: 이 기기에서만(scope local) — 다른 기기·저장된 다른 계정 세션은 그대로
  $('acOut').addEventListener('click', async () => { if (!user) return; const id = user.id; await flushSave(); forget(id); await sb.auth.signOut({ scope: 'local' }); renderAccts(); });
  $('acSync').addEventListener('click', () => cloudSave(true));
})();
