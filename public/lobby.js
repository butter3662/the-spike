// 메뉴(로비): 홈 · 경기 · 상점 · 미션 · 선수 관리 · 설정. 저장은 이 기기(localStorage)에만.
(function () {
  const V = window.VolleyCore, VB = window.VB;
  const $ = (id) => document.getElementById(id);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const weekKey = () => { const d = new Date(); const day = (d.getDay() + 6) % 7; const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day); return mon.getFullYear() + '-' + (mon.getMonth() + 1) + '-' + mon.getDate(); };

  // ---------- 저장 데이터 ----------
  const DEF = { name: '', lineup: V.DEFAULT_LINEUP[0].slice(), main: 0, coins: 0, vp: 0, wins: 0, games: 0, attend: 0, lastDay: '',
    d: { key: '', c: {}, got: [], dClaim: false }, w: { key: '', c: {}, got: [], ms: [] }, sound: true, diag: true, hq: true, chars: {} };
  let S;
  try { S = Object.assign({}, DEF, JSON.parse(localStorage.getItem('vb-save') || '{}')); } catch (e) { S = Object.assign({}, DEF); }
  try { const oldRole = Number(localStorage.getItem('vb-role')); if (S.main == null || (localStorage.getItem('vb-save') == null && oldRole === 1)) S.main = 1; } catch (e) {}
  S.lineup = V.cleanLineup(S.lineup, 0);
  S.chars = S.chars || {};
  const CS = (id) => (S.chars[id] = S.chars[id] || { bt: 0, sh: 0 }); // 캐릭터별 돌파 단계·노력의 조각
  let tester = false; // 테스트 계정: 재화 무한 (서버 spike_testers 표로 판정)
  const save = () => { try { localStorage.setItem('vb-save', JSON.stringify(S)); } catch (e) {} if (typeof cloudSave === 'function') cloudSave(); };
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
  const WEEK_MS = [{ at: 1000, coins: 500 }, { at: 3000, coins: 800 }, { at: 5000, vp: 30 }, { at: 7000, coins: 1500 }, { at: 10000, vp: 100 }];
  const pts = (box, list) => list.filter((m) => box.got.includes(m.id)).reduce((a, m) => a + m.p, 0);
  function add(key, n) { rollDays(); S.d.c[key] = (S.d.c[key] || 0) + n; S.w.c[key] = (S.w.c[key] || 0) + n; save(); renderTop(); }
  function hasClaimable() {
    const dOK = DAILY.some((m) => !S.d.got.includes(m.id) && (S.d.c[m.id] || 0) >= m.n);
    const wOK = WEEKLY.some((m) => !S.w.got.includes(m.id) && (S.w.c[m.id] || 0) >= m.n);
    return dOK || wOK || (!S.d.dClaim && pts(S.d, DAILY) >= DAILY_GOAL) || WEEK_MS.some((x, i) => !S.w.ms.includes(i) && pts(S.w, WEEKLY) >= x.at);
  }

  // ---------- 경기에서 오는 소식 ----------
  window.LOBBY = {
    get save() { return S; },
    bt: () => S.lineup.map((id) => CS(id).bt), // 경기에 넘길 돌파 단계
    onPoint(mine, reason, byMe) {
      if (!mine) return;
      if (reason === '블로킹') add('block', 1);
      if (reason === '서브 에이스') add('ace', 1);
      if (reason === '스파이크 득점') add('spike', 1);
      if (byMe) add('myPts', 1);
    },
    onSpike(grade, mine) { if (mine && grade === 'PERFECT') add('perfect', 1); },
    onMatchEnd(won, online) {
      for (const id of S.lineup) CS(id).sh += won ? 2 : 1; // 경기한 선수에게 노력의 조각
      S.games++; if (won) { S.wins++; add('win', 1); add(S.main === 1 ? 'winMB' : 'winWS', 1); }
      if (online) add('online', 1);
      S.coins += won ? 120 : 40; save(); renderTop();
    },
  };

  // ---------- 화면 ----------
  function renderTop() {
    $('lbCoins').textContent = tester ? '∞' : S.coins.toLocaleString(); $('lbVP').textContent = tester ? '∞' : S.vp.toLocaleString();
    $('lbMisDot').classList.toggle('on', hasClaimable());
  }
  const tiers = [[0, '루키'], [5, '브론즈'], [15, '실버'], [30, '골드'], [60, '다이아몬드'], [100, '마스터']];
  function renderHome() {
    $('profName').textContent = S.name || '우리팀';
    $('profTier').textContent = tiers.filter((t) => S.wins >= t[0]).pop()[1] + ` · ${S.wins}승`;
    $('attendDays').textContent = `${S.attend}일 완료`;
    const tips = ['상대 수비수의 위치를 살펴보세요. 비어 있는 곳이 공격 목표가 됩니다.', '진 뒤 체력 100일 때 서브는 슬라이딩으로 받아야 체력을 아낄 수 있습니다.', '세터에게 공이 가는 중에 점프를 미리 누르면 속공 토스가 옵니다.', '네트 앞에서 리시브 버튼을 누르고 있다 떼면 블로킹합니다.'];
    $('homeTip').textContent = tips[(new Date().getDate() + S.games) % tips.length];
    const mainId = S.lineup[S.main];
    VB.drawPortrait($('homeArt'), mainId, { pose: 'serve0', team: 0, big: true, ball: true });
    VB.drawPortrait($('profAva'), mainId, { bust: true, team: 0 });
  }
  function renderPlay() { document.querySelectorAll('#pg-play .mport').forEach((c) => VB.drawPortrait(c, S.lineup[Number(c.dataset.c) === 3 ? 1 : 0], { pose: Number(c.dataset.c) === 3 ? 'swing' : 'ready', team: 0 })); }
  let mTab = 'd';
  function renderMission() {
    document.querySelectorAll('.ms-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.mt === mTab));
    const box = mTab === 'd' ? S.d : S.w, list = mTab === 'd' ? DAILY : WEEKLY, P = pts(box, list);
    let h = '';
    if (mTab === 'd') {
      $('msPts').innerHTML = '';
      h += `<div class="ms-head"><div style="flex:2">일일 미션을 완료하고 포인트로 보상받으세요. (${Math.min(P, DAILY_GOAL)}/${DAILY_GOAL}P)</div><div class="bar"><i style="width:${Math.min(100, P / DAILY_GOAL * 100)}%"></i></div><div>코인 ${DAILY_REWARD}</div><button data-claim="daily" ${S.d.dClaim || P < DAILY_GOAL ? 'disabled' : 'class="ok"'}>${S.d.dClaim ? '받음' : '보상 수령'}</button></div>`;
    } else {
      $('msPts').innerHTML = `<b>${P.toLocaleString()}</b> /10,000P`;
      h += `<div class="ms-head" style="justify-content:space-around">` + WEEK_MS.map((x, i) => {
        const got = S.w.ms.includes(i), can = !got && P >= x.at;
        return `<div style="text-align:center"><div>${x.at.toLocaleString()}P</div><div style="font-weight:700">${x.coins ? '코인 ' + x.coins : 'V포인트 ' + x.vp}</div><button data-claim="wm${i}" ${can ? 'class="ok"' : 'disabled'} style="width:64px;margin-top:4px">${got ? '받음' : '받기'}</button></div>`;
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
    if (id === 'daily') { if (!S.d.dClaim && pts(S.d, DAILY) >= DAILY_GOAL) { S.d.dClaim = true; S.coins += DAILY_REWARD; CS(S.lineup[S.main]).sh += 3; } }
    else if (id.startsWith('wm')) { const i = Number(id.slice(2)), x = WEEK_MS[i]; if (!S.w.ms.includes(i) && pts(S.w, WEEKLY) >= x.at) { S.w.ms.push(i); S.coins += x.coins || 0; S.vp += x.vp || 0; } }
    else if (!box.got.includes(id)) box.got.push(id);
    save(); renderMission(); renderTop();
  });
  document.querySelectorAll('.ms-tabs button').forEach((b) => b.addEventListener('click', () => { mTab = b.dataset.mt; renderMission(); }));

  // 선수 관리
  let filt = -1, pick = -1;
  const RK = ['WS', 'MB', 'SE'];
  function pcard(id, extra) {
    const ch = V.CHARS[id];
    const st = (k, lab) => `<span>${lab}</span><i><b style="width:${Math.round(Math.min(1, (ch.mul[k] - 0.9) / 0.2) * 100)}%"></b></i>`;
    return `<div class="pc r${ch.role} ${extra || ''}" data-id="${id}"><canvas></canvas><div class="pr">${ch.grade} · ${RK[ch.role]}${CS(id).bt ? ' +' + CS(id).bt : ''}</div><div class="pd">${ch.desc}</div>` +
      `<div class="stats">${st('speed', '속도')}${st('jump', '점프')}${st('power', '파워')}${st('reach', '키')}</div><div class="pn">${ch.name}</div></div>`;
  }
  function renderTeam() {
    $('tmSlots').innerHTML = S.lineup.map((id, r) => pcard(id, (r === S.main ? 'main' : '') + (r === pick ? ' pick' : '') + '" data-slot="' + r).replace('<div class="pn">', r === S.main ? '<div class="pm">주전</div><div class="pn">' : '<div class="pn">')).join('');
    // 주전 표시가 역할 배지와 겹치지 않게: 배지는 오른쪽 위, 주전은 왼쪽 위
    document.querySelectorAll('.tm-filter button').forEach((b) => b.classList.toggle('on', Number(b.dataset.f) === filt));
    const gi = (c) => V.GRADES.indexOf(c.grade);
    $('tmGrid').innerHTML = V.CHARS.filter((c) => filt < 0 || c.role === filt).slice().sort((a, b) => gi(b) - gi(a) || a.id - b.id).map((c) => pcard(c.id, (S.lineup.includes(c.id) ? 'sel' : '') + (pick >= 0 ? (c.role === pick ? ' can' : ' dim') : ''))).join('');
    $('tmHint').textContent = pick >= 0 ? `${RK[pick]} 자리에 넣을 선수를 고르세요 (다시 누르면 취소)` : '';
    document.querySelectorAll('#pg-team .pc').forEach((el) => {
      const id = Number(el.dataset.id), slot = el.dataset.slot;
      VB.drawPortrait(el.querySelector('canvas'), id, { pose: slot === undefined ? 'ready' : 'ready', team: 0 });
    });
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
      if (V.CHARS[id].role !== pick) return; // 어두운 선수는 못 고름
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
  const statNums = (id, lv) => { const R = V.charStats(id, lv); return { atk: Math.round(R.power * 100), def: Math.round(R.def), spd: Math.round(R.speed * 16), jmp: Math.round((R.jump + R.reach) * 30) }; }; // 점프력 = 점프 높이 + 서 있는 키 높이
  const TRAIT_NOW = {
    smash: (R) => `현재: PERFECT 스파이크 공 속도 +${Math.round((R.smash - 1) * 100)}%`,
    dash: (R) => `현재: 슬라이딩 거리 +${Math.round((R.slideMul - 1) * 100)}%`,
    wall: (R) => `현재: 블로킹 범위 +${Math.round((R.wallMul - 1) * 100)}%`,
    quick: (R) => `현재: 속공 공 속도 +${((R.quickMul - 1) * 100).toFixed(1)}%`,
    precise: (R) => `현재: 토스 빗나감 -${Math.round((1 - R.setErr) * 100)}%`,
    guard: (R) => `현재: 리시브 체력 소모 -${Math.round((1 - R.recvCost) * 100)}%`,
    thunder: () => `현재: 게이지 위치에 따라 손끝 높이 ${V.TH_BOT} ~ ${V.TH_TOP} m (번개 구역 ${V.TH_TOP} m)`,
  };
  function btText(id, lv) {
    if (lv <= 0) return '<div style="opacity:.6">돌파 전</div>';
    const ch = V.CHARS[id], a = statNums(id, 0), b = statNums(id, lv), R = V.charStats(id, lv);
    const NM = { atk: '공격력', def: '수비력', spd: '스피드', jmp: '점프력' };
    const lines = Object.keys(NM).filter((k) => b[k] !== a[k]).map((k) => `${NM[k]} +${b[k] - a[k]}`);
    const tn = ch.trait && TRAIT_NOW[ch.trait.id];
    return `[능력치]<br>${lines.join('<br>')}` + (tn ? `<br><br>[${ch.trait.name}]<br>${tn(R).replace('현재: ', '')}` : '');
  }
  function openChar(id) { chId = id; chTab = 'grow'; go('char'); }
  function renderChar() {
    const ch = V.CHARS[chId], cs = CS(chId), lv = cs.bt;
    $('chArtBox').className = 'ch-art r' + ch.role;
    $('chNum').textContent = ch.num;
    $('chGrade').textContent = ch.grade;
    $('chGrade').className = 'grade g' + ch.grade[0];
    $('chName').textContent = ch.name;
    $('chSub').textContent = `${RN[ch.role]} / ${ch.cm} cm / ${ch.pers} / 돌파 ${lv}`;
    const inTeam = S.lineup[ch.role] === chId;
    $('chJoin').textContent = inTeam ? '내 팀 선수' : `${V.CHARS[S.lineup[ch.role]].name} 대신 넣기`; $('chJoin').disabled = inTeam; $('chJoin').classList.toggle('on', inTeam);
    const isMain = inTeam && S.main === ch.role;
    // 내 팀에 넣기 = 같은 포지션 자리 교체 / 주전으로 = 이미 내 팀인 선수를 조작할 선수로(세터는 조작 불가라 없음)
    $('chMain').style.display = ch.role === 2 || !inTeam ? 'none' : '';
    $('chMain').textContent = isMain ? '조작 중인 주전' : '이 선수를 조작하기'; $('chMain').disabled = isMain; $('chMain').classList.toggle('on', isMain);
    $('chJoin').title = inTeam ? '' : `지금 ${RN[ch.role]} 자리의 ${V.CHARS[S.lineup[ch.role]].name} 대신 들어갑니다`;
    document.querySelectorAll('.ch-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.ct === chTab));
    let h = '';
    if (chTab === 'grow') {
      const a = statNums(chId, lv), mx = statNums(chId, V.BT_MAX), nx = statNums(chId, Math.min(V.BT_MAX, lv + 1));
      const row = (k, nm, max) => `<div class="stt">${ICS[k]}<span>${nm}</span><div class="sb"><u style="width:${mx[k] / max * 100}%"></u><i style="width:${a[k] / max * 100}%"></i></div><div class="sv">${a[k]}${nx[k] > a[k] && lv < V.BT_MAX ? `<em>+${nx[k] - a[k]}</em>` : ''}</div></div>`;
      h += row('atk', '공격력', 150) + row('def', '수비력', 150) + row('spd', '스피드', 150) + row('jmp', '점프력', 150);
      const cost = lv < V.BT_MAX ? V.BT_COST[lv] : 0;
      h += `<div class="bt-box"><div class="bt-row"><span class="shard"></span>${ch.name}의 노력의 조각 ×${tester ? '∞' : cs.sh}` +
        (lv < V.BT_MAX ? `<button class="bt-go" id="btGo" ${tester || cs.sh >= cost ? '' : 'disabled'}>돌파 (조각 ${cost})</button>` : `<button class="bt-go" disabled>최대 돌파</button>`) +
        (tester && lv > 0 ? `<button class="bt-go" id="btReset" style="background:#555">돌파 초기화</button>` : '') + `</div>` +
        `<div class="bt-seg">${Array.from({ length: V.BT_MAX }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('')}</div>` +
        `<div class="bt-cmp"><div><h4>돌파 ${lv}</h4>${btText(chId, lv)}</div>` + (lv < V.BT_MAX ? `<div class="arr">❯❯❯</div><div><h4>돌파 ${lv + 1}</h4>${btText(chId, lv + 1)}</div>` : '') + `</div>` +
        `<div style="font-size:11px;opacity:.6;margin-top:10px">노력의 조각은 이 선수를 내 팀에 넣고 경기하면 모입니다(승리 2개, 패배 1개).</div></div>`;
    } else if (chTab === 'info') {
      h += `<div class="info-q">${ch.quote}</div><div class="info-s">${ch.story}</div>` +
        `<div class="info-g"><div><b>생일</b><span>${ch.bday}</span></div><div><b>등번호</b><span style="color:#ffd36a">${ch.num}</span></div><div class="wide"><b>좌우명</b><span style="font-size:15px">${ch.motto}</span></div></div>`;
    } else {
      const R = V.charStats(chId, lv);
      if (!ch.traits.length) h += `<div style="opacity:.6;padding:20px 4px">특별한 스킬이 없는 선수입니다.</div>`;
      for (const tr of ch.traits) {
        const now = TRAIT_NOW[tr.id] && (tr.v == null || ['smash', 'wall', 'precise', 'guard'].includes(tr.id)) ? TRAIT_NOW[tr.id](R) : '';
        h += `<div class="tr-card${tr.active ? ' act' : ''}"><div class="tr-ic">${tr.name[0]}</div><div><h3>${tr.name}${tr.active ? ' <span class="tr-tag">액티브</span>' : ''}</h3><p>${tr.desc}</p>${now ? `<div class="tr-now">${now}</div>` : ''}</div></div>`;
      }
    }
    $('chBody').innerHTML = h;
    VB.drawPortrait($('chArt'), chId, { pose: ch.role === 1 ? 'block' : ch.role === 0 ? 'swing' : 'set', team: 0, hero: true });
  }
  document.querySelectorAll('.ch-tabs button').forEach((b) => b.addEventListener('click', () => { chTab = b.dataset.ct; renderChar(); }));
  $('chBody').addEventListener('click', (e) => {
    if (e.target.id === 'btReset' && tester) { CS(chId).bt = 0; save(); renderChar(); return; }
    if (e.target.id !== 'btGo') return;
    const cs = CS(chId), cost = V.BT_COST[cs.bt];
    if (cs.bt < V.BT_MAX && tester) { cs.bt++; save(); renderChar(); }
    else if (cs.bt < V.BT_MAX && cs.sh >= cost) { cs.sh -= cost; cs.bt++; save(); renderChar(); }
  });
  $('chJoin').addEventListener('click', () => { const ch = V.CHARS[chId]; S.lineup[ch.role] = chId; save(); renderChar(); });
  $('chMain').addEventListener('click', () => { const ch = V.CHARS[chId]; if (ch.role === 2 || S.lineup[ch.role] !== chId) return; S.main = ch.role; save(); renderChar(); });
  $('chBack').addEventListener('click', () => go('team'));

  // 설정
  $('name').value = S.name || '';
  $('name').addEventListener('input', () => { S.name = $('name').value.trim(); save(); });
  for (const [id, key] of [['optSound', 'sound'], ['optDiag', 'diag'], ['optHQ', 'hq']]) {
    $(id).checked = !!S[key];
    $(id).addEventListener('change', () => { S[key] = $(id).checked; save(); VB.applyOptions && VB.applyOptions(); });
  }

  function applyAll() { // 서버 저장 데이터를 불러온 뒤 화면 반영
    S.lineup = V.cleanLineup(S.lineup, 0); S.chars = S.chars || {};
    $('name').value = S.name || '';
    for (const [id, key] of [['optSound', 'sound'], ['optDiag', 'diag'], ['optHQ', 'hq']]) $(id).checked = !!S[key];
    VB.applyOptions && VB.applyOptions(); window.LOBBY.refresh();
  }
  // 탭 이동
  function go(tab) {
    if (tab !== 'team') pick = -1; // 교체 모드 해제
    rollDays();
    document.querySelectorAll('.lb-page').forEach((p) => p.classList.toggle('on', p.id === 'pg-' + tab));
    document.querySelectorAll('.lb-nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab || (tab === 'play' && b.dataset.tab === 'home')));
    if (tab === 'home') renderHome(); else if (tab === 'play') renderPlay(); else if (tab === 'mission') renderMission(); else if (tab === 'team') renderTeam(); else if (tab === 'char') renderChar();
    document.querySelector('.lb-top').style.display = tab === 'char' ? 'none' : '';
    renderTop();
  }
  document.querySelectorAll('#menu [data-tab]').forEach((b) => b.addEventListener('click', () => go(b.dataset.tab)));
  window.LOBBY.go = go;
  window.LOBBY.refresh = () => { const on = document.querySelector('.lb-page.on'); go(on ? on.id.slice(3) : 'home'); };
  addEventListener('resize', () => setTimeout(window.LOBBY.refresh, 60));
  // ---------- 메뉴 배경음악(경기 중에는 끔) ----------
  // 서버에 bgm.mp3가 있으면 그걸, 없으면 Suno 공개 주소에서 바로 재생
  const bgm = document.createElement('audio');
  bgm.loop = true; bgm.preload = 'auto'; bgm.volume = 0.45;
  for (const src of ['bgm.mp3', 'https://cdn1.suno.ai/7ea8098a-c241-42b9-8f1a-6ac076bf2f2d.mp3']) {
    const so = document.createElement('source'); so.src = src; so.type = 'audio/mpeg'; bgm.appendChild(so);
  }
  document.body.appendChild(bgm);
  // 브라우저는 사용자가 화면을 건드리기 전엔 소리 재생을 막을 수 있음: 바로 시도하고, 막히면 첫 터치·클릭·키 입력 때 재생
  let blocked = false, focused = true;
  function updateBgm() {
    const inMenu = $('menu').style.display !== 'none' && getComputedStyle($('menu')).display !== 'none';
    if (inMenu && S.sound && !blocked && !document.hidden && focused) {
      if (bgm.paused) bgm.play().then(() => { tapHint(false); }).catch((e) => { if (e && e.name === 'NotAllowedError') { blocked = true; tapHint(true); } });
    } else if (!bgm.paused) bgm.pause(); // 앱을 나가면(홈 화면) 멈춤
  }
  function tapHint() {}
  const unlock = () => { if (!blocked) return; blocked = false; updateBgm(); };
  for (const ev of ['pointerdown', 'touchend', 'click', 'keydown']) addEventListener(ev, unlock, { passive: true, capture: true });
  setInterval(updateBgm, 400);
  const off = () => { focused = false; bgm.pause(); VB.suspendAudio && VB.suspendAudio(true); };
  const on = () => { focused = true; VB.suspendAudio && VB.suspendAudio(false); updateBgm(); };
  document.addEventListener('visibilitychange', () => (document.hidden ? off() : on()));
  addEventListener('pagehide', off); addEventListener('blur', off); addEventListener('focus', on); addEventListener('pageshow', on);
  VB.applyOptions && VB.applyOptions();
  go('home');
  updateBgm();

  // ---------- 계정 (Supabase) ----------
  // 로그인하면 저장 데이터를 spike_saves 표에 올리고, 다른 기기에서도 불러온다.
  const SB_URL = 'https://ictjkqbbcaigdvlysdaw.supabase.co', SB_KEY = 'sb_publishable_C7jZEKJn_nF2Y3Ngq5f80Q_RA5Wrfux';
  var sb = null, user = null, cloudT = 0; // var: 위쪽 save()가 먼저 불려도 안전
  try { if (window.supabase) sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, storageKey: 'spike-auth' } }); } catch (e) {}
  function cloudSave(now) {
    if (!sb || !user) return;
    clearTimeout(cloudT);
    cloudT = setTimeout(async () => {
      const { error } = await sb.from('spike_saves').upsert({ user_id: user.id, data: S, updated_at: new Date().toISOString() });
      if (now) acMsg(error ? '저장 실패: ' + error.message : '서버에 저장했습니다');
    }, now ? 0 : 1500);
  }
  window.cloudSave = cloudSave;
  const acMsg = (m) => { $('acStat').innerHTML = m; };
  function renderAcct() {
    $('acForm').style.display = user ? 'none' : ''; $('acIn').style.display = user ? '' : 'none';
    if (user) acMsg(`${user.email}${tester ? '<span class="tester-tag">테스트 계정 · 재화 무한</span>' : ''}`);
    renderTop(); if ($('pg-char').classList.contains('on')) renderChar();
  }
  async function onUser(u) {
    user = u; tester = false;
    if (user) {
      try { const r = await sb.rpc('spike_is_tester'); tester = r.data === true; } catch (e) {}
      const { data } = await sb.from('spike_saves').select('data').eq('user_id', user.id).maybeSingle();
      if (data && data.data && Object.keys(data.data).length) { S = Object.assign({}, DEF, data.data); try { localStorage.setItem('vb-save', JSON.stringify(S)); } catch (e) {} if (typeof applyAll === 'function') applyAll(); }
      else cloudSave(true); // 서버에 없으면 이 기기 기록을 올림
    }
    renderAcct();
  }
  if (sb) {
    sb.auth.getSession().then(({ data }) => onUser(data.session ? data.session.user : null));
    sb.auth.onAuthStateChange((ev, ses) => { if (ev === 'SIGNED_IN' && (!user || user.id !== ses.user.id)) onUser(ses.user); if (ev === 'SIGNED_OUT') onUser(null); });
  } else acMsg('계정 서버에 연결할 수 없습니다');
  $('acLogin').addEventListener('click', async () => {
    if (!sb) return; acMsg('로그인 중…');
    const { error } = await sb.auth.signInWithPassword({ email: $('acEmail').value.trim(), password: $('acPw').value });
    if (error) acMsg('로그인 실패: ' + (error.message === 'Invalid login credentials' ? '이메일 또는 비밀번호가 틀립니다' : error.message)); else $('acPw').value = '';
  });
  $('acSignup').addEventListener('click', async () => {
    if (!sb) return; acMsg('가입 중…');
    const { data, error } = await sb.auth.signUp({ email: $('acEmail').value.trim(), password: $('acPw').value });
    acMsg(error ? '가입 실패: ' + error.message : data.session ? '가입 완료' : '확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인하세요');
  });
  $('acOut').addEventListener('click', async () => { await sb.auth.signOut(); });
  $('acSync').addEventListener('click', () => cloudSave(true));
})();
