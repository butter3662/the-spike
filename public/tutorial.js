// 훈련(튜토리얼): 공을 정해진 대로 날려 주고, 첫 시도에서는 중요한 순간에 시간을 멈춰 누를 버튼을 알려 줌.
// 화면·입력은 client.js가 맡고, 여기는 상황 만들기와 판정만 함(노드에서도 시험 가능).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./game.js'));
  else root.VolleyTut = factory(root.VolleyCore);
})(typeof self !== 'undefined' ? self : this, function (V) {
  'use strict';
  const { predict, upT, attackX, resetRally, aim } = V._t, C = V.C;
  const LU = [[0, 2, 4], [1, 3, 5]]; // 특성이 단순한 C급 선수(윙 정강윤 · 미들 윤태오 · 세터 송하린 / 상대 박서진 · 최도현 · 임유나)
  const rnd = (a, b) => a + Math.random() * (b - a);
  const me = (T) => T.g.players[T.L.role || 0];
  const B = { s: 'bSlide', r: 'bRecv', j: 'bJump' };

  // 상황을 처음부터: 모두 제자리·체력 가득, 공은 아직 안 움직임. act = 움직여도 되는 선수 번호(0~2 우리, 3~5 상대)
  function clear(T, act, serveSide) {
    const g = T.g; g.serveSide = serveSide || 1; g.rot = [[T.L.role || 0, T.L.role === 1 ? 0 : 1, 2], [0, 1, 2]]; g.score = [0, 0]; g.lossRun = [0, 0];
    resetRally(g); g.tstam = [100, 100]; g.mark = [-1, -1];
    for (const p of g.players) { p.cond = 0; p.condT = 0; p.condRally = false; p.idle = 0; p.lockT = 0; p.jChg = false; p.svMiss = false; }
    g.mute = g.players.map((_, i) => i !== (T.L.role || 0) && !(act || []).includes(i));
    const X = [-6, serveSide === -1 ? -3.4 : -10.4, -1.4, 9.7, 10.5, 11.3]; if (T.L.role === 1) X[1] = -3.2; g.players.forEach((p, i) => { p.x = X[i]; });
    T.held = false;
  }
  // 랠리 중인 공으로 바꿔 날려 보냄
  function fly(T, o) {
    const g = T.g, b = g.ball, k = o.side < 0 ? 0 : 1;
    g.state = 'rally'; g.stateT = 0; g.serveStage = 3; g.touches = [0, 0]; g.touches[k] = o.n || 1; g.tmask = [0, 0]; g.tmask[k] = 1 << o.role;
    Object.assign(b, { x: o.x, y: o.y, held: false, ts: 0, float: false, spiked: false, fromServe: false, lastSide: o.side, lastRole: o.role, lastT: k * 3 + o.role, seq: (b.seq || 0) + 1, pow: 0, rpm: 0, kmh: 0 });
    aim(b, o.tx, o.ty, o.T);
    if (o.to != null) { g.setFor[k] = o.to; g.attacker[k] = o.to; g.ctrl[k] = o.to; }
  }
  const hitD = (p, b, la, off) => Math.hypot(b.x + b.vx * la - (off || 0) - (p.x + p.vx * la - p.side * 0.22), b.y + b.vy * la - (p.y + p.vy * la + p.R.reach + 0.05));
  // 안내로 멈추는 첫 시도는 딱 맞는 순간에, 그다음부터는 사람이 보고 누를 시간(약 0.15초)만큼 일찍 버튼을 반짝임
  const guided = (T) => !!(S(T).guide && T.ok === 0), lead = (T) => (guided(T) ? 0 : 0.15);
  const atHand = (T, p, b) => (guided(T) ? hitD(p, b, 0.1, T.off) < 0.3 : hitD(p, b, 0.22, T.off) < 0.55 || hitD(p, b, 0.1, T.off) < 0.3);
  const has = (evs, ...n) => evs.find((e) => n.includes(e[0]));
  const lost = (T) => T.g.state === 'point' || T.g.state === 'over';

  // ---------- 스파이크 연습용 토스: 세터 손에서 높이 ----------
  // off: 맞는 순간 공이 손보다 앞에 있어야 할 거리(m, 음수면 뒤)
  function openToss(T, px, off) {
    const p = me(T); clear(T, []);
    fly(T, { side: -1, role: 2, n: 2, x: -1.2, y: 2.4, tx: -3, ty: 2.95, T: 1.6, to: 0 });
    const ax = attackX(T.g, p); T.off = off || 0; T.mark = ax.x - T.off; p.x = px == null ? T.mark : px; T.near = T.off ? 0.2 : 0.45;
  }
  // 점프할 때·때릴 때 알려 주기(첫 시도는 멈춤)
  function spikeCue(T, sw) {
    const g = T.g, p = me(T), b = g.ball;
    if (p.state === 'run') { const ax = attackX(g, p); T.mark = ax.x - (T.off || 0); if (ax.t > 0 && ax.t <= upT(p, p.R.jump) + 0.03 + lead(T) * 0.6) return { need: 'jp', hi: B.j, msg: '지금 점프!' }; }
    if (p.state === 'air' && !p.spiked && p.spikeT <= 0) { T.mark = null; if (atHand(T, p, b)) return sw || { need: 'jp', hi: B.j, msg: '지금 스파이크!' }; }
    return null;
  }
  function spikeJudge(T, evs, want) {
    const p = me(T), sp = has(evs, 'spike'), ft = has(evs, 'feint');
    if (want === 'feint') { if (ft) return ['ok', '페인트 성공!']; if (sp) return ['no', '스파이크를 쳤습니다. 이번에는 페인트 버튼입니다']; }
    else if (ft) return ['no', '페인트가 나갔습니다. 스파이크 버튼을 누르세요'];
    if (sp) {
      if (sp[3] === 'BAD') return ['no', '너무 늦게 때렸습니다. 가장 높이 떴을 때 치세요'];
      if (want) { const r = p.hitR || 0; if (want === 'short' ? r < 0.15 : r > -0.15) return ['no', want === 'short' ? '공이 몸보다 앞에 와야 합니다. 표시 위에서, 조금 뒤에서 뛰세요' : '공이 머리 뒤에 와야 합니다. 표시 위에서, 조금 더 네트 쪽에서 뛰세요']; }
      return ['ok', sp[3] === 'PERFECT' ? '완벽합니다!' : sp[3] === 'GREAT' ? '아주 좋아요!' : '좋아요! 더 높은 곳에서 치면 더 셉니다'];
    }
    if (lost(T) || T.g.ball.y < 1.2) return ['no', p.spiked ? '스윙이 빗나갔습니다. 공이 손끝에 왔을 때 누르세요' : T.jumped ? '점프는 했지만 때리지 못했습니다' : '초록색 표시 위에서 공이 떨어지기 시작할 때 점프하세요'];
    return null;
  }
  // ---------- 서브 ----------
  function serveSetup(T) { clear(T, [], -1); const p = me(T); p.x = -11; T.mark = null; T.sv = T.g.svNow; }
  function serveCue(T, kind) { // kind: 0 기본, 1 플로터, 2 스파이크
    const g = T.g, p = me(T), b = g.ball, R = p.R;
    if (g.state !== 'serve') return null;
    if (g.serveStage === 0) return { hi: kind === 0 ? B.s : kind === 1 ? B.j : B.r, msg: kind === 2 ? (p.tossChg ? (p.tc >= 0.42 ? '이제 떼세요!' : '계속 누르고 계세요…') : '스파이크 서브 버튼을 누르고 계세요') : kind === 0 ? '기본 서브 버튼을 누르세요' : '플로터 서브 버튼을 누르세요', soft: true };
    if (kind && p.state === 'run') { const q = predict(b, R.reach + (kind === 1 ? R.jump * 0.5 : R.jump) - 0.05); if (q.t > 0) T.mark = q.x - 0.25; T.near = 0.3; }
    if (p.state === 'run') {
      if (kind === 0) { if (b.vy < 0 && b.y < R.reach + 0.42 + lead(T) * 2 && !p.spiked && p.spikeT <= 0) return { need: 'jp', hi: B.j, msg: '지금 서브!' }; }
      else { const j = kind === 1 ? R.jump * 0.5 : R.jump, pr = predict(b, R.reach + j - 0.05); if (pr.t > 0 && pr.t <= upT(p, j) + 0.03 + lead(T) * 0.6) return { need: 'jp', hi: B.j, msg: '지금 점프!' }; }
      if (kind) return { soft: true, msg: kind === 1 ? '앞으로 조금 걸어 초록색 표시까지!' : '앞으로 달려 초록색 표시까지!' };
    } else if (p.state === 'air' && !p.spiked && p.spikeT <= 0) { T.mark = null; if (atHand(T, p, b)) return { need: 'jp', hi: B.j, msg: '지금 서브!' }; }
    return null;
  }
  function serveJudge(T, evs) {
    const g = T.g, sv = has(evs, 'serve'); if (sv) T.hit = sv[3];
    if (g.state === 'point') return g.score[0] > 0 ? ['ok', T.hit === 'PERFECT' ? '완벽한 서브!' : '서브 성공!'] : ['no', T.hit ? (T.hit === 'BAD' ? '낮은 곳에서 맞았습니다. 가장 높이 떴을 때 치세요' : '서브가 빗나갔습니다. 한 번 더!') : '공을 치지 못했습니다. 공이 손끝에 왔을 때 누르세요'];
    return null;
  }
  const only = (keep) => (T, inp) => { if (T.g.state === 'serve' && T.g.serveStage === 0) { for (const k of ['sp', 'rp', 'jp']) if (k !== keep) inp[k] = 0; T.g.stateT = Math.min(T.g.stateT, 1); } };

  // 각 단계: name 제목 · text 카드 설명(버튼 이름은 {s}{r}{j}{lr}로 적으면 키보드 키가 붙음) · tip 위쪽에 늘 보이는 한 줄 · need 성공 횟수 · guide 첫 시도는 멈춰서 안내
  const LESSONS = [
    { id: 'move', name: '이동과 슬라이드', sub: '움직이기 · 몸 날리기', role: 0, steps: [
      { name: '이동', text: '{lr}으로 움직입니다.\n바닥의 초록색 표시까지 가 보세요.', tip: '초록색 표시로 이동하세요', need: 3,
        setup(T) { if (!T.kept) { clear(T, []); } T.kept = true; T.mark = [-3, -8, -5][T.ok % 3]; T.near = 0.35; },
        filter(T, inp) { T.g.stateT = 0; inp.sp = inp.rp = inp.jp = inp.rh = 0; },
        judge(T) { const p = me(T); T.stay = Math.abs(p.x - T.mark) < 0.35 ? (T.stay || 0) + 1 : 0; return T.stay > 6 ? ['ok', '좋아요!'] : null; }, wait: 0.25 },
      { name: '슬라이드', text: '{s} 버튼을 누르면 몸을 날립니다.\n방향을 누르면서 쓰면 그쪽으로 날아가고, 걸어가서는 늦는 공도 받을 수 있습니다.', tip: '네트 쪽으로 방향을 누른 채 슬라이드!', need: 2,
        setup(T) { clear(T, []); const p = me(T); p.x = -7; T.mark = -5.2; T.near = 0.4; },
        filter(T, inp) { T.g.stateT = 0; inp.rp = inp.jp = inp.rh = 0; },
        cue(T) { return me(T).state === 'run' ? { hi: B.s, soft: true } : null; },
        judge(T) { const p = me(T); if (p.state === 'slide') T.sl = true; if (T.sl && p.x > T.mark - 0.3) return ['ok', '좋아요!']; if (T.sl && p.state === 'run') return ['no', '네트 쪽 방향을 누른 채로 슬라이드하세요']; if (!T.sl && p.x > T.mark + 0.2) return ['no', '걸어서 가지 말고 슬라이드로 가 보세요']; return null; } },
    ] },
    { id: 'recv', name: '리시브', sub: '상대 공 받기', role: 0, steps: [
      { name: '리시브', text: '공이 넘어오면 {r} 버튼을 누르고 계세요.\n누르고 있으면 공이 떨어지는 곳으로 저절로 움직여서 받습니다.', tip: '공을 받을 때까지 리시브 버튼을 누르고 계세요', need: 3, guide: true,
        setup(T) { clear(T, [2]); me(T).x = -5.8; fly(T, { side: 1, role: 0, n: 3, x: 5, y: 2.6, tx: [-6, -4.8, -7][T.ok % 3] + rnd(-0.3, 0.3), ty: 0.85, T: 1.9 }); },
        filter(T, inp) { inp.sp = inp.jp = 0; },
        cue(T) { const p = me(T), b = T.g.ball; return b.lastSide === 1 && b.x < 0.6 && p.state === 'run' ? { need: 'rp', hi: B.r, msg: '리시브 버튼을 누르고 계세요!' } : null; },
        judge(T, evs) { if (has(evs, 'receive', 'dig')) return ['ok', '잘 받았습니다!']; if (lost(T)) return ['no', '공을 놓쳤습니다. 버튼을 떼지 말고 계속 누르고 계세요']; return null; } },
      { name: '슬라이딩 리시브', text: '멀리 떨어지는 공은 {s}로 받습니다.\n슬라이딩으로 받으면 팀 체력이 줄지 않고 수비 실패도 없습니다.', tip: '공이 바닥에 닿기 직전에 슬라이드!', need: 2, guide: true,
        setup(T) { clear(T, [2]); me(T).x = -7.6; fly(T, { side: 1, role: 0, n: 3, x: 3.2, y: 2.9, tx: -4.6, ty: 0.3, T: 1.35 }); T.mark = -4.9; T.near = 0.5; },
        filter(T, inp) { inp.rp = inp.rh = inp.jp = 0; if (!inp.sp) inp.l = inp.r = 0; else inp.l = 0; }, // 걸어가지 말고 슬라이드로만
        cue(T) { const p = me(T), b = T.g.ball, pr = predict(b, 0.4); return b.lastSide === 1 && p.state === 'run' && pr.t > 0 && pr.t < 0.4 + lead(T) ? { need: 'sp', hi: B.s, msg: '지금 슬라이드!', dir: 1 } : null; },
        judge(T, evs) { if (has(evs, 'receive', 'dig')) return ['ok', '몸을 날려 받았습니다!']; if (lost(T)) return ['no', T.slid ? '타이밍이 어긋났습니다. 공이 바닥 가까이 왔을 때 날리세요' : '슬라이드 버튼으로 받아 보세요']; if (me(T).state === 'slide') T.slid = true; return null; } },
    ] },
    { id: 'spike', name: '스파이크', sub: '점프 · 타이밍 · 코스 · 페인트', role: 0, steps: [
      { name: '점프와 스파이크', text: '{j} 버튼으로 뛰고, 공중에서 한 번 더 누르면 때립니다.\n가장 높이 떴을 때 때릴수록 공이 빠릅니다. 처음에는 시간을 멈춰 알려 드립니다.', tip: '점프 → 가장 높은 곳에서 한 번 더!', need: 3, guide: true,
        setup(T) { openToss(T); }, filter(T, inp) { inp.sp = 0; }, cue: (T) => spikeCue(T), judge: (T, e) => spikeJudge(T, e) },
      { name: '달려가서 때리기', text: '실제 경기에서는 공이 떨어질 곳으로 직접 가야 합니다.\n초록색 표시가 뛸 자리입니다. 뒤에서 달려와 때려 보세요.', tip: '초록색 표시까지 달려가서 점프!', need: 2,
        setup(T) { openToss(T, -5.6); }, filter(T, inp) { inp.sp = 0; }, cue: (T) => spikeCue(T), judge: (T, e) => spikeJudge(T, e) },
      { name: '짧게 치기', text: '공이 떨어지는 곳은 공과 내 몸의 위치로 정해집니다.\n공보다 조금 뒤에서 뛰어 <b>공을 몸 앞에 두고</b> 때리면 더 짧게 떨어집니다. 높이 뜨는 선수일수록 네트에 더 가깝게 꽂습니다.', tip: '공을 몸 앞에 두고 때리기', need: 2, guide: true,
        setup(T) { openToss(T, T.ok ? -5.4 : null, 0.4); }, filter(T, inp) { inp.sp = 0; }, cue: (T) => spikeCue(T), judge: (T, e) => spikeJudge(T, e, 'short') },
      { name: '깊게 치기', text: '반대로 공보다 네트 쪽으로 더 들어가서 <b>공을 머리 뒤에 두고</b> 때리면 상대 코트 끝까지 깊게 날아갑니다.\n상대가 없는 곳을 노리세요.', tip: '공을 머리 뒤에 두고 때리기', need: 2, guide: true,
        setup(T) { openToss(T, T.ok ? -5.4 : null, -0.4); }, filter(T, inp) { inp.sp = 0; }, cue: (T) => spikeCue(T), judge: (T, e) => spikeJudge(T, e, 'deep') },
      { name: '페인트', text: '공중에서 {r} 자리의 페인트 버튼을 누르면 공을 살짝 넘깁니다.\n블로커가 떴거나 상대가 모두 뒤에 있을 때 좋습니다.', tip: '점프한 뒤 페인트 버튼', need: 2, guide: true,
        setup(T) { openToss(T); }, filter(T, inp) { inp.sp = 0; if (me(T).state === 'run') inp.rp = inp.rh = 0; }, cue: (T) => spikeCue(T, { need: 'rp', hi: B.r, msg: '지금 페인트!' }), judge: (T, e) => spikeJudge(T, e, 'feint') },
    ] },
    { id: 'block', name: '블로킹', sub: '상대 스파이크 막기', role: 0, steps: [
      { name: '블로킹', text: '네트 앞에서는 {r} 버튼이 블로킹으로 바뀝니다.\n누르고 있으면 힘을 모으고, 떼는 순간 뜁니다. 오래 모을수록 높이 뜹니다.\n상대가 점프한 뒤에 떼세요.', tip: '누르고 있다가, 상대가 뛰면 떼기', need: 3, guide: true,
        setup(T) { clear(T, [3]); const g = T.g; g.noFeint = true; /* 블로킹 연습: 상대는 스파이크만 */ me(T).x = -0.8; g.players[3].x = 4.6; fly(T, { side: 1, role: 2, n: 2, x: 1.2, y: 2.4, tx: 3, ty: 2.95, T: 1.7, to: 0 }); },
        filter(T, inp) { inp.sp = inp.jp = 0; if (me(T).state === 'run') inp.l = inp.r = 0; },
        cue(T) {
          const g = T.g, p = me(T), o = g.players[3];
          if (g.ball.lastSide !== 1) return null;
          if (p.state === 'run' && g.stateT > 0.25) return { need: 'rp', hi: B.r, msg: '블로킹 버튼을 누르고 계세요!' };
          if (p.state === 'blockCharge') return o.state === 'air' && o.vy < BLK_VY + lead(T) * 11 ? { need: 'up', hi: B.r, msg: '지금 떼세요!' } : { soft: true, msg: '계속 누르고 계세요…' };
          return null;
        },
        judge(T, evs) {
          const p = me(T); if (has(evs, 'block', 'soft')) return ['ok', has(evs, 'block') ? '블로킹 성공!' : '손에 맞았습니다!'];
          if (lost(T) || (T.g.ball.lastSide === 1 && T.g.ball.x < -1.2)) return ['no', !T.jumped ? '상대가 뛴 뒤에 버튼을 떼야 블로킹이 됩니다' : p.state === 'air' && p.vy > 0 ? '조금 늦었습니다. 더 일찍 떼세요' : '공이 손을 지나갔습니다. 오래 모았다가 상대가 뜬 직후 떼세요'];
          return null;
        } },
    ] },
    { id: 'serve', name: '서브', sub: '기본 · 플로터 · 스파이크 서브', role: 0, steps: [
      { name: '기본 서브', text: '서브 차례가 되면 버튼 세 개가 서브 종류로 바뀝니다.\n기본 서브: 누르면 공을 띄우고, 내려올 때 한 번 더 눌러 칩니다. 약하지만 실수가 없습니다.', tip: '기본 서브 → 공이 내려오면 서브', need: 2, guide: true,
        setup: serveSetup, filter: only('sp'), cue: (T) => serveCue(T, 0), judge: serveJudge },
      { name: '플로터 서브', text: '플로터 서브: 공을 띄운 뒤 앞으로 조금 걸어가 살짝 뛰어서 칩니다.\n네트를 넘은 뒤 공이 흔들려서 받기 까다롭습니다.', tip: '플로터 서브 → 조금 앞으로 → 점프 → 서브', need: 2, guide: true,
        setup: serveSetup, filter: only('jp'), cue: (T) => serveCue(T, 1), judge: serveJudge },
      { name: '스파이크 서브', text: '가장 센 서브입니다. 버튼을 누르고 있으면 토스가 높아지고, 떼면 공을 띄웁니다.\n앞으로 달려가 점프하고, 가장 높은 곳에서 때리세요.', tip: '누르고 떼기 → 달리기 → 점프 → 서브', need: 2, guide: true,
        setup: serveSetup, filter: only('rp'), cue: (T) => serveCue(T, 2), judge: serveJudge },
    ] },
    { id: 'quick', name: '속공', sub: '미들블로커로 빠른 공격', role: 1, steps: [
      { name: '속공', text: '미들블로커를 조작할 때 쓰는 공격입니다.\n우리 리시브가 세터에게 가는 동안 먼저 점프하면 세터가 바로 앞에 빠르게 올려 줍니다. 공중에서 때리세요.', tip: '세터가 만지기 전에 점프 → 바로 스파이크', need: 3, guide: true,
        setup(T) { clear(T, [2]); const g = T.g; g.players[2].x = -1.5; g.players[0].x = -7; fly(T, { side: -1, role: 0, n: 1, x: -6.6, y: 0.9, tx: -1.5, ty: g.players[2].R.reach + 0.1, T: 1.9 }); me(T).x = -2.1; g.firstR[0] = 0; },
        filter(T, inp) { inp.sp = 0; },
        cue(T) {
          const g = T.g, p = me(T), b = g.ball, st = g.players[2];
          if (p.state === 'run' && g.touches[0] === 1) { const pr = predict(b, st.R.reach + 0.7); return pr.t > 0 && pr.t <= upT(p, p.R.jump) - 0.12 ? { need: 'jp', hi: B.j, msg: '지금 점프!' } : null; }
          if (p.state === 'air' && !p.spiked && p.spikeT <= 0 && g.touches[0] === 2 && atHand(T, p, b)) return { need: 'jp', hi: B.j, msg: '지금 스파이크!' };
          return null;
        },
        judge(T, evs) {
          const p = me(T), sp = has(evs, 'spike'); if (sp) return sp[3] === 'BAD' ? ['no', '너무 늦게 때렸습니다'] : ['ok', '속공 성공!'];
          if (has(evs, 'feint')) return ['no', '스파이크 버튼으로 때려 보세요'];
          if (lost(T) || (T.g.touches[0] === 2 && p.state === 'run' && (T.late = (T.late || 0) + 1) > 20)) return ['no', T.jumped ? '점프한 뒤 공이 오면 바로 때리세요' : '세터가 공을 만지기 전에 뛰어야 합니다'];
          return null;
        } },
    ] },
    { id: 'match', name: '실전 연습', sub: '배운 것을 경기에서', role: 0, match: true, steps: [
      { name: '3점 경기', text: '약한 CPU와 3점을 먼저 따는 경기입니다.\n· 우리 팀은 세 번 안에 공을 넘겨야 합니다. 토스는 세터가 자동으로 합니다.\n· 점수판 아래 막대는 팀 체력입니다. 낮으면 수비 실패가 납니다.\n· 서브권을 가져오면 자리를 옮기고, 맨 뒤 선수가 서브합니다.', tip: '', need: 1 },
    ] },
  ];
  const BLK_VY = 1.6; // 상대 공격수가 이만큼 느려졌을 때(정점 직전) 손을 떼면 맞음

  function start(li) {
    const L = LESSONS[li], T = { li, L, si: 0, ok: 0, tries: 0, card: true, cueNow: null, frozen: false, res: null, done: false, mark: null };
    if (L.match) T.g = V.createGame({ ready: 2, win: 3, teamNames: ['우리팀', '연습 상대'], human: [0, -1], lineup: LU, any: true, ailv: [0.95, 0.35], st: null });
    else { T.g = V.createGame({ teamNames: ['훈련', '연습 상대'], human: [L.role, -1], lineup: LU, any: true, ailv: [0.9, 0.85], st: null }); setup(T); }
    T.g.solo = true;
    T.g.log = null;
    return T;
  }
  const S = (T) => T.L.steps[T.si];
  function setup(T) { T.res = null; T.resT = 0; T.cueNow = null; T.frozen = false; T.stay = 0; T.sl = T.slid = T.jumped = false; T.hit = null; T.late = 0; T.off = 0; T.mark = null; if (S(T).setup) S(T).setup(T); }
  // 한 틱: 입력 → (멈춤 검사) → 진행 → 판정. 돌려주는 값은 이번 틱의 사건들
  function tick(T, inp, dt) {
    const g = T.g, st = S(T); inp = Object.assign({}, inp);
    if (T.card || T.done) return [];
    if (T.L.match) { V.step(g, [inp, null], dt); if (g.state === 'over') { T.res = [g.winner === -1 ? 'ok' : 'no', g.winner === -1 ? '이겼습니다!' : '졌습니다']; T.done = true; } return g.events; }
    const p = me(T);
    if (T.res) { // 결과를 보여 주는 동안 경기는 그대로 흐름
      V.step(g, [{ l: 0, r: 0, rh: inp.rh }, null], dt); T.resT += dt; T.cueNow = null;
      if (T.resT >= (T.res[0] === 'no' ? 1.7 : st.wait || 1.3)) next(T);
      return g.events;
    }
    if (st.filter) st.filter(T, inp);
    const c = st.cue ? st.cue(T) : null; T.cueNow = c;
    const stop = !!(c && c.need && st.guide && T.ok === 0); T.frozen = false;
    if (stop) {
      if (p.svWait && !inp.jh && !inp.rh) p.svWait = false;
      const dirOk = !c.dir || (c.dir > 0 ? inp.r : inp.l), hit = c.need === 'up' ? !inp.rh : inp[c.need];
      if (!hit || (!dirOk && c.need !== 'sp')) { T.frozen = true; return []; }
      if (c.need === 'jp' && p.state === 'run' && T.mark != null && Math.abs(p.x - T.mark) < 0.6) p.x = T.mark; // 첫 시도: 자리가 조금 어긋났으면 맞춰 줌
    } else if (c && c.need && p.svWait && inp.jp) p.svWait = false;
    V.step(g, [inp, null], dt);
    if (p.state === 'air') T.jumped = true;
    const r = st.judge(T, g.events); if (r) { T.res = r; T.resT = 0; T.tries++; if (r[0] === 'ok') T.ok++; }
    return g.events;
  }
  function next(T) {
    if (T.ok >= S(T).need) { if (T.si + 1 >= T.L.steps.length) { T.done = true; return; } T.si++; T.ok = 0; T.tries = 0; T.kept = false; T.card = true; }
    setup(T);
  }
  const skip = (T) => { T.skipped = true; T.ok = S(T).need; next(T); };
  return { LESSONS, start, tick, skip, step: S };
});
