// 아레나: 포지션마다 5명을 지목 → 그중 무작위로 만든 팀으로 5·5·5·8·12점 × 3세트. 이길 때마다 카드 3장 중 하나(붙은 선수로 교체). 규칙만 있고 화면은 lobby.js
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(require('./game.js')); else root.Arena = make(root.VolleyCore); })(this, function (V) {
  const WIN = [5, 5, 5, 8, 12], LIFE = 3, REWARD = 5000, RK = ['WS', 'MB', 'SE'];
  const pickN = (a, n) => { const b = a.slice(), o = []; while (b.length && o.length < n) o.push(b.splice(Math.floor(Math.random() * b.length), 1)[0]); return o; };
  const isSplus = (c, grOf) => (grOf ? grOf(c.id) : c.grade) === 'S+';
  // 상대 팀 분류: 보스 = S+가 있고 셋 다 S- 이상 · 준보스 = S+ 하나 또는 셋 다 S- 이상 · 나머지 = 일반
  function kindOf(tm) { const g = tm.lu.map((x) => V.CHARS[x].grade), sp = g.includes('S+'), hi = g.every((x) => x[0] === 'S'); return sp && hi ? 2 : sp || hi ? 1 : 0; }
  // 상대 세기 [CPU 실력, 추가 능력치, 판단력]: 1세트 = 리그 12, 2세트 = 리그 17, 3세트 = 비스트 레이드를 깨는 정도. 세트 안에서 뒤로 갈수록 세짐(봇 경기로 맞춤)
  const PW = [
    [[1.3, -6, 0], [1.42, 2, 0], [1.52, 9, 0], [1.68, 22, 0], [1.72, 14, 0]],
    [[1.6, 17, 0], [1.7, 26, 0], [1.8, 36, 0], [1.9, 60, 0.1], [2.0, 50, 0.15]],
    [[1.8, 36, 0.15], [1.88, 44, 0.2], [1.96, 58, 0.25], [2.05, 70, 0.35], [1.7, 0, 0.6]],
  ];
  const RD_ADJ = { ryu: 2, lucas: -12, sara: -25, nishi: -12, raul: -15, siu: -3 }; // 레이드 보스 난이도 통일: 보스마다 세 선수의 공격력·수비력에 더함. 봇은 천둥 외우기·색 읽기 같은 기믹을 못 읽어서 봇 승률로는 못 맞춤 → 사람 전적(류현·백시우는 이김, 서사라는 7:12·8:12로 짐)을 보고 정함. 기록이 쌓이면 다시 맞출 것
  const SP_P = 0.25; // S+ 전용 카드가 세 장 중 한 장으로 나올 확률(1·2세트 보스를 이긴 뒤엔 무조건)
  const NORM = Object.keys(V.CARDS).filter((k) => !V.CARDS[k].bad && !V.CARDS[k].own), TRADE = Object.keys(V.CARDS).filter((k) => V.CARDS[k].bad), OPP = NORM.filter((k) => k !== 'fresh');
  // 능력치를 정해진 순서로 끝까지 찍음(랜덤 선수): 공·점·수·스, 세터는 점·수·스·공
  function orderAlloc(cid) {
    const a = V.baseAlloc(cid), cap = V.capsOf(cid); let n = V.poolMax(cid);
    for (const i of V.CHARS[cid].role === 2 ? [3, 1, 2, 0] : [0, 3, 1, 2]) { const d = Math.max(0, Math.min(cap[i] - a[i], n)); a[i] += d; n -= d; } return a;
  }
  const randomOf = (role, not) => { const L = V.CHARS.filter((c) => c.role === role && !c.hide && !not.includes(c.id) && !V.sameIn(c.id, not)); return L[Math.floor(Math.random() * L.length)].id; };
  // 세트 하나의 상대 다섯: [일반 셋, 준보스, 보스]. 3세트 마지막은 무작위 레이드 보스. 카드는 2세트 1장, 3세트 3장
  function makeSet(set, TEAMS, raids, used) {
    const K = [[], [], []]; for (const k in TEAMS) if (!used.includes(k)) K[kindOf(TEAMS[k])].push(k);
    const l = pickN(K[0], 3).concat(pickN(K[1], 1), set === 2 ? ['raid:' + raids[Math.floor(Math.random() * raids.length)]] : pickN(K[2], 1));
    return { l, c: l.map(() => { const o = {}; for (const k of pickN(OPP, [0, 1, 3][set])) o[k] = 1; return o; }) };
  }
  // deck: 포지션마다 5칸(선수 번호 또는 null)
  function start(deck, env) {
    const all = deck.flat().filter((x) => x != null), pool = deck.map((row, r) => row.map((id) => { if (id != null) return { id, own: 1 }; const z = randomOf(r, all); all.push(z); return { id: z, own: 0 }; }));
    const run = { pool, team: pool.map((row) => row[Math.floor(Math.random() * 5)].id), set: 0, m: 0, life: LIFE, cards: {}, ent: {}, used: [], offer: null, live: 0, wins: 0 };
    newSet(run, env); snap(run); return run;
  }
  function newSet(run, env) { const q = makeSet(run.set, env.TEAMS, env.raids, run.used); run.list = q.l; run.oc = q.c; run.used = run.used.concat(q.l).slice(-12); run.m = 0; run.life = LIFE; }
  function snap(run) { run.snap = JSON.stringify({ team: run.team, cards: run.cards, ent: run.ent }); }
  const spOf = (run, env, x) => (x.id === 58 ? !!(x.own && env && env.grOf && env.grOf(58) === 'S+') : V.CHARS[x.id].grade === 'S+'); // 백시우는 내가 S+까지 키웠을 때만
  // 카드 3장: 대가가 있는 카드는 많아야 한 장. 붙는 선수는 지목한 15명 중 지금 팀에 없는 선수. S+ 선수는 자기 전용 카드에만 붙어 나오고, 많아야 한 장
  function offer(run, env, boss) {
    const rest = run.pool.flat().filter((x) => !run.team.includes(x.id)), sp = rest.filter((x) => spOf(run, env, x)).map((x) => x.id), one = sp.length && (boss || Math.random() < SP_P) ? pickN(sp, 1) : [], m = 3 - one.length;
    const ok = (k) => (run.cards[k] || 0) < 3, bad = pickN(TRADE.filter(ok), Math.random() < 0.5 ? 1 : 0), cs = pickN(bad.concat(pickN(NORM.filter(ok), m - bad.length)), m);
    const ps = pickN(rest.map((x) => x.id).filter((id) => !sp.includes(id)), m); run.offer = pickN(ps.map((id, i) => [cs[i], id]).concat(one.map((id) => ['s' + id, id])), 3);
  }
  function pick(run, i) { const o = run.offer && run.offer[i]; if (!o) return; run.cards[o[0]] = Math.min(3, (run.cards[o[0]] || 0) + 1); run.team[V.CHARS[o[1]].role] = o[1]; run.ent[o[1]] = 1; for (const k of Object.keys(run.cards)) if (V.CARDS[k].own && !run.team.includes(V.CARDS[k].own)) delete run.cards[k]; /* 전용 카드는 그 선수가 나가면 사라짐 */ run.offer = null; if (run.m === 0) snap(run); }
  function skip(run) { run.offer = null; if (run.m === 0) snap(run); } // 카드를 고르지 않음: 팀도 그대로
  // 결과. 돌려주는 값: 'next' 다음 경기 · 'set' 세트 통과 · 'clear' 끝 · 'retry' 같은 경기 다시 · 'again' 세트 처음부터
  function result(run, won, env) {
    run.live = 0; delete run.sv;
    if (!won) { if (--run.life > 0) return 'retry'; const z = JSON.parse(run.snap); run.team = z.team; run.cards = z.cards; run.ent = z.ent; newSet(run, env); return 'again'; }
    run.wins++; for (const k of Object.keys(run.ent)) if (++run.ent[k] > 2) delete run.ent[k]; // 교체로 들어온 뒤 이긴 경기 수 + 1
    if (++run.m < WIN.length) { offer(run, env); return 'next'; }
    if (++run.set >= 3) return 'clear'; newSet(run, env); offer(run, env, true); return 'set';
  }
  const freshOf = (run) => { const n = run.cards.fresh || 0; return n ? run.team.map((id, r) => (run.ent[id] && run.ent[id] <= (n >= 3 ? 2 : 1) ? r : -1)).filter((r) => r >= 0) : []; };
  // 상대 경기 설정(우리 팀은 lobby.js에서 붙임)
  function oppOf(run, env) {
    const key = run.list[run.m], P = PW[run.set][run.m], cards = [Object.assign({}, run.cards), run.oc[run.m]], base = { arn: 1, L: 0, m: 0, win: WIN[run.m], any: true, cards, fresh: [freshOf(run), []], rule: null, cap: null, boss: null, sub: null };
    if (key.startsWith('raid:')) { const k = key.slice(5), q = env.raidMatch(k), d = RD_ADJ[k] || 0; return Object.assign(q, base, { raid: k, arena: 'raid:' + k, plus: q.plus.map((a) => a.map((x, i) => x + (i < 2 ? d : 0))) }); }
    const tm = env.TEAMS[key], opp = [tm.lu[2], tm.lu[0], tm.lu[1]];
    return Object.assign(base, { name: tm.name, opp, lv: P[0], bt: [5, 5, 5], st: opp.map((id) => V.autoAlloc(id, V.poolOf(id))), plus: opp.map((id) => env.addFix(id, [P[1], P[1], Math.round(P[1] * 0.6), Math.round(P[1] * 0.6)])), skill: P[2], blkQ: P[2] ? 0.5 : 0, arena: 'forest' });
  }
  const cardText = (id, lv) => { const c = V.CARDS[id], n = Math.max(1, lv) - 1; return { name: c.n, lv, own: c.own != null ? c.own : null, text: c.t.replace('{v}', c.v[n]).replace('{w}', c.w ? c.w[n] : ''), plus: lv >= 3 ? c.x || '' : '', bad: c.bad ? (lv >= 3 ? c.bad3 : c.bad) : '' }; };
  return { WIN, LIFE, REWARD, RK, PW, RD_ADJ, NORM, TRADE, kindOf, isSplus, orderAlloc, start, pick, skip, result, oppOf, offer, newSet, cardText, pickN };
});
