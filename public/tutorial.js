// 튜토리얼(스토리 초반 · S+ 선수): 공을 정해진 대로 날려 주고, 첫 시도에서는 중요한 순간에 시간을 멈춰 누를 버튼을 알려 줌.
// 화면·입력은 client.js가 맡고, 여기는 상황 만들기와 판정만 함(노드에서도 시험 가능).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./game.js'));
  else root.VolleyTut = factory(root.VolleyCore);
})(typeof self !== 'undefined' ? self : this, function (V) {
  'use strict';
  const { vyN } = V, { predict, upT, attackX, resetRally, aim } = V._t, C = V.C;
  const LU = [[58, 2, 4], [1, 3, 5]]; // 특성이 단순한 선수(윙 백시우(처음 주는 선수) · 미들 윤태오 · 세터 송하린 / 상대 박서진 · 최도현 · 임유나)
  const rnd = (a, b) => a + Math.random() * (b - a);
  const me = (T) => T.g.players[T.L.role || 0];
  const B = { s: 'bSlide', r: 'bRecv', j: 'bJump' };

  // 상황을 처음부터: 모두 제자리·체력 가득, 공은 아직 안 움직임. act = 움직여도 되는 선수 번호(0~2 우리, 3~5 상대)
  function clear(T, act, serveSide) {
    const g = T.g; g.serveSide = serveSide || 1; g.rot = [[T.L.role || 0, T.L.role === 1 ? 0 : 1, 2], [0, 1, 2]]; g.score = [0, 0]; g.lossRun = [0, 0];
    resetRally(g); g.tstam = [100, 100]; g.mark = [-1, -1];
    for (const p of g.players) { p.cond = 0; p.condT = 0; p.condRally = false; p.idle = 0; p.lockT = 0; p.jChg = false; }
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
  const guided = (T) => !!(S(T).guide && T.ok === 0) || !!(T.hero && T.miss >= 2), lead = (T) => (guided(T) ? 0 : 0.15);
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
      { name: '이동', still: true, text: '{lr}으로 움직입니다.\n바닥의 초록색 표시까지 가 보세요.', tip: '초록색 표시로 이동하세요', need: 3,
        setup(T) { if (!T.kept) { clear(T, []); } T.kept = true; T.mark = [-3, -8, -5][T.ok % 3]; T.near = 0.35; },
        filter(T, inp) { T.g.stateT = 0; inp.sp = inp.rp = inp.jp = inp.rh = 0; },
        judge(T) { const p = me(T); T.stay = Math.abs(p.x - T.mark) < 0.35 ? (T.stay || 0) + 1 : 0; return T.stay > 6 ? ['ok', '좋아요!'] : null; }, wait: 0.25 },
      { name: '슬라이드', still: true, text: '{s} 버튼을 누르면 몸을 날립니다.\n방향을 누르면서 쓰면 그쪽으로 날아가고, 걸어가서는 늦는 공도 받을 수 있습니다.', tip: '네트 쪽으로 방향을 누른 채 슬라이드!', need: 3,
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
      { name: '슬라이딩 리시브', text: '멀리 떨어지는 공은 {s}로 받습니다.\n슬라이딩으로 받으면 팀 체력이 줄지 않고 수비 실패도 없습니다.', tip: '공이 바닥에 닿기 직전에 슬라이드!', need: 3, guide: true,
        setup(T) { clear(T, [2]); me(T).x = -7.6; fly(T, { side: 1, role: 0, n: 3, x: 3.2, y: 2.9, tx: -4.6, ty: 0.3, T: 1.35 }); T.mark = -4.9; T.near = 0.5; },
        filter(T, inp) { inp.rp = inp.rh = inp.jp = 0; if (!inp.sp) inp.l = inp.r = 0; else inp.l = 0; }, // 걸어가지 말고 슬라이드로만
        cue(T) { const p = me(T), b = T.g.ball, pr = predict(b, 0.4); return b.lastSide === 1 && p.state === 'run' && pr.t > 0 && pr.t < 0.4 + lead(T) ? { need: 'sp', hi: B.s, msg: '지금 슬라이드!', dir: 1 } : null; },
        judge(T, evs) { if (has(evs, 'receive', 'dig')) return ['ok', '몸을 날려 받았습니다!']; if (lost(T)) return ['no', T.slid ? '타이밍이 어긋났습니다. 공이 바닥 가까이 왔을 때 날리세요' : '슬라이드 버튼으로 받아 보세요']; if (me(T).state === 'slide') T.slid = true; return null; } },
    ] },
    { id: 'spike', name: '스파이크', sub: '점프 · 타이밍 · 페인트', role: 0, steps: [
      { name: '점프와 스파이크', text: '{j} 버튼으로 뛰고, 공중에서 한 번 더 누르면 때립니다.\n가장 높이 떴을 때 때릴수록 공이 빠릅니다. 처음에는 시간을 멈춰 알려 드립니다.', tip: '점프 → 가장 높은 곳에서 한 번 더!', need: 3, guide: true,
        setup(T) { openToss(T); }, filter(T, inp) { inp.sp = 0; }, cue: (T) => spikeCue(T), judge: (T, e) => spikeJudge(T, e) },
      { name: '달려가서 때리기', text: '실제 경기에서는 공이 떨어질 곳으로 직접 가야 합니다.\n초록색 표시가 뛸 자리입니다. 뒤에서 달려와 때려 보세요.', tip: '초록색 표시까지 달려가서 점프!', need: 3,
        setup(T) { openToss(T, -5.6); }, filter(T, inp) { inp.sp = 0; }, cue: (T) => spikeCue(T), judge: (T, e) => spikeJudge(T, e) },
      { name: '페인트', text: '공중에서 {r} 자리의 페인트 버튼을 누르면 공을 살짝 넘깁니다.\n블로커가 떴거나 상대가 모두 뒤에 있을 때 좋습니다.', tip: '점프한 뒤 페인트 버튼', need: 3, guide: true,
        setup(T) { openToss(T); }, filter(T, inp) { inp.sp = 0; if (me(T).state === 'run') inp.rp = inp.rh = 0; }, cue: (T) => spikeCue(T, { need: 'rp', hi: B.r, msg: '지금 페인트!' }), judge: (T, e) => spikeJudge(T, e, 'feint') },
    ] },
    { id: 'block', name: '블로킹', sub: '상대 스파이크 막기', role: 0, steps: [
      { name: '블로킹', text: '네트 앞에서는 {r} 버튼이 블로킹으로 바뀝니다.\n누르고 있으면 힘을 모으고, 떼는 순간 뜁니다. 오래 모을수록 높이 뜹니다.\n상대가 막 뛰어오를 때 떼세요. <b>타이밍이 딱 맞으면 킬블록</b>, 빠르거나 늦으면 원터치입니다.', tip: '누르고 있다가, 상대가 뛰면 떼기', need: 3, guide: true,
        setup(T) { clear(T, [3]); const g = T.g; g.noFeint = true; /* 블로킹 연습: 상대는 스파이크만 */ me(T).x = -0.8; g.players[3].x = 4.6; fly(T, { side: 1, role: 2, n: 2, x: 1.2, y: 2.4, tx: 3, ty: 2.95, T: 1.7, to: 0 }); },
        filter(T, inp) { inp.sp = inp.jp = 0; if (me(T).state === 'run') inp.l = inp.r = 0; },
        cue(T) {
          const g = T.g, p = me(T), o = g.players[3];
          if (g.ball.lastSide !== 1) return null;
          if (p.state === 'run' && g.stateT > 0.25) return { need: 'rp', hi: B.r, msg: '블로킹 버튼을 누르고 계세요!' };
          if (p.state === 'blockCharge') return (o.state === 'air' ? vyN(o) : o.state === 'run' && g.ball.vy <= 0 ? ((t) => t > 0 ? t * C.G : 99)(attackX(g, o).t) : 99) < BLK_VY + lead(T) * 11 ? { need: 'up', hi: B.r, msg: '지금 떼세요!' } : { soft: true, msg: '계속 누르고 계세요…' };
          return null;
        },
        judge(T, evs) {
          const p = me(T); if (has(evs, 'block', 'soft')) { const q = evs.find((e) => e[0] === 'blk'), k = q && q[3]; return ['ok', has(evs, 'block') ? '완벽한 타이밍! 킬블록!' : k === 'EARLY' ? '손에 맞았습니다! 조금만 더 늦게 떼면 킬블록' : k === 'LATE' ? '손에 맞았습니다! 조금만 더 일찍 떼면 킬블록' : '손끝에 맞았습니다!']; }
          if (lost(T) || (T.g.ball.lastSide === 1 && T.g.ball.x < -1.2)) return ['no', !T.jumped ? '상대가 뛴 뒤에 버튼을 떼야 블로킹이 됩니다' : p.state === 'air' && p.vy > 0 ? '조금 늦었습니다. 더 일찍 떼세요' : '공이 손을 지나갔습니다. 오래 모았다가 상대가 뜬 직후 떼세요'];
          return null;
        } },
    ] },
    { id: 'serve', name: '서브', sub: '기본 · 플로터 · 스파이크 서브', role: 0, steps: [
      { name: '기본 서브', text: '서브 차례가 되면 버튼 세 개가 서브 종류로 바뀝니다.\n기본 서브: 누르면 공을 띄우고, 내려올 때 한 번 더 눌러 칩니다. 약하지만 실수가 없습니다.', tip: '기본 서브 → 공이 내려오면 서브', need: 3, guide: true,
        setup: serveSetup, filter: only('sp'), cue: (T) => serveCue(T, 0), judge: serveJudge },
      { name: '플로터 서브', text: '플로터 서브: 공을 띄운 뒤 앞으로 조금 걸어가 살짝 뛰어서 칩니다.\n네트를 넘은 뒤 공이 흔들려서 받기 까다롭습니다.', tip: '플로터 서브 → 조금 앞으로 → 점프 → 서브', need: 3, guide: true,
        setup: serveSetup, filter: only('jp'), cue: (T) => serveCue(T, 1), judge: serveJudge },
      { name: '스파이크 서브', text: '가장 센 서브입니다. 버튼을 누르고 있으면 토스가 높아지고, 떼면 공을 띄웁니다.\n앞으로 달려가 점프하고, 가장 높은 곳에서 때리세요.', tip: '누르고 떼기 → 달리기 → 점프 → 서브', need: 3, guide: true,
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
  ];
  // ---------- S+ 튜토리얼: 선수마다 전용 조작을 따로 배움 ----------
  const K0 = 'sk0'; // 액티브 스킬 버튼(윙)
  const air = (p) => p.state === 'air' && !p.spiked && p.spikeT <= 0 && !p.kiOn && !p.cwHold && !p.dive;
  // 세터가 올려 준 토스: tx·ty 지점에 T초 뒤 도착
  function heroToss(T, o) {
    const p = me(T); clear(T, []); p.skT = 0; p.cdT = 0;
    fly(T, { side: -1, role: 2, n: 2, x: -1.2, y: 2.4, tx: o.tx, ty: o.ty, T: o.T, to: 0 });
    T.d = {}; T.mark = o.mark == null ? null : o.mark; T.near = o.near || 0.45; if (o.x != null) p.x = o.x; else if (T.mark != null) p.x = T.mark;
  }
  // 공통 판정: 스파이크가 나갔을 때 f(사건)가 돌려준 결과, 못 때렸으면 miss
  function heroJudge(T, evs, f, miss) {
    const sp = has(evs, 'spike'); if (sp) return f(sp);
    if (has(evs, 'feint')) return ['no', '페인트가 나갔습니다. 스파이크 버튼을 쓰세요'];
    if (lost(T) || T.g.ball.y < 1) return ['no', miss || '공을 때리지 못했습니다. 다시 한 번!'];
    return null;
  }
  // 니시카와: 누르고 → 빛나는 구역에서 떼기 → 때리기
  const TH_MSG = { hold: '점프 버튼을 누르고 계세요!', wait: '빛나는 구역까지 계속 누르세요…', go: '지금 떼세요!' };
  function thCue(T, tJump) {
    const p = me(T);
    const e = guided(T) ? 0 : 0.15; // 보고 떼는 시간만큼 미리
    if (p.jChg) return p.jc >= p.jz - V.TH_W * 0.36 - e && p.jc <= p.jz + V.TH_W * 0.36 - e * 0.5 ? { need: 'upj', hi: B.j, msg: TH_MSG.go } : { soft: true, hi: p.jc < p.jz ? B.j : null, msg: p.jc < p.jz ? TH_MSG.wait : '구역을 지났습니다. 지금이라도 떼세요' };
    if (p.state === 'run' && tJump > 0 && tJump <= upT(p, p.R.jump) + 0.36 + lead(T) * 0.5) return { need: 'jp', hi: B.j, msg: TH_MSG.hold };
    return null;
  }
  function thAtk(T) {
    const p = me(T), ax = attackX(T.g, p);
    if (p.state === 'air') { T.mark = null; if (p.thunderFull) T.d.th = 1; return air(p) && atHand(T, p, T.g.ball) ? { need: 'jp', hi: B.j, msg: '지금 스파이크!' } : null; }
    if (p.state === 'run' && !p.jChg) T.mark = ax.x;
    return thCue(T, ax.t);
  }
  const thJudge = (T, e) => heroJudge(T, e, (sp) => (!T.d.th ? ['no', '번개가 치지 않았습니다. 게이지가 빛나는 구역에 있을 때 떼세요'] : sp[3] === 'BAD' ? ['no', '번개 점프는 성공! 이번에는 더 높은 곳에서 때려 보세요'] : ['ok', `번개 스파이크! 시속 ${sp[4]} km`]));
  // 달려가서: 달리기 → 누르기(달리면서) → 떼기 → 스파이크 순서로 하나씩
  const TH_RUN = -9.6;
  function thRun(T) {
    const g = T.g, p = me(T), ax = attackX(g, p);
    if (p.state !== 'run') { T.mark = null; if (p.thunderFull) T.d.th = 1; return air(p) && atHand(T, p, g.ball) ? { need: 'jp', hi: B.j, msg: '④ 지금 스파이크!' } : null; }
    if (!T.d.go) { // ① 달리기: 점프할 때 표시에 닿도록 출발
      T.mark = ax.x; const need = (ax.x - p.x) / p.R.speed + 0.12 + upT(p, p.R.jump);
      if (p.x > TH_RUN + 0.3) T.d.go = 1; else return ax.t > 0 && ax.t <= need + lead(T) ? { need: 'dr', dir: 1, msg: '① 네트 쪽으로 달리세요!' } : null;
    }
    if (!p.jChg) { T.mark = ax.x; return ax.t > 0 && ax.t <= upT(p, p.R.jump) + 0.36 + lead(T) * 0.5 ? { need: 'jp', hi: B.j, msg: '② 달리면서 점프 버튼을 누르고 계세요!' } : { soft: true, msg: '초록색 표시까지 계속 달리세요…' }; }
    const c = thCue(T, 0); return c && c.need === 'upj' ? Object.assign(c, { msg: '③ 지금 떼세요!' }) : c;
  }
  // 방향을 계속 누르고 있어도 표시를 지나치거나 공보다 앞으로 날아가지 않게 잡아 줌
  function thHold(T, inp) {
    noS(T, inp); const p = me(T);
    if (p.state === 'run' && T.mark != null && p.x + p.vx * 0.05 >= T.mark) inp.r = 0;
    if (p.state === 'air') { const b = T.g.ball, pr = predict(b, p.y + p.R.reach), to = pr.t > 0 ? pr.x - 0.22 : p.x; inp.l = inp.r = 0; p.vx = Math.max(-1.5, Math.min(1.5, (to - p.x) * 4)); }
  }
  // 라울: 달리는 방향을 계속 누르고 게이지를 채움
  function raulRun(T) { heroToss(T, { tx: RAUL_BX, ty: 3.2, T: 2.5, x: RAUL_X }); T.mark = null; }
  const RAUL_X = -8.9, RAUL_BX = -0.6, RAUL_J = 0.35; // 뛰고 나서 때리기까지(초): 네트에 닿기 전에 만남
  function raulCue(T) {
    const g = T.g, p = me(T), b = g.ball, R = p.R;
    if (p.state === 'run') {
      const pr = predict(b, R.reach + Math.sqrt(2 * C.G * R.jump) * RAUL_J - C.G / 2 * RAUL_J * RAUL_J), tl = pr.t - RAUL_J;
      if (!T.d.go) { if (tl > RAUL_T + lead(T) * 1.3) return null; if (me(T).fcg > 0.05) T.d.go = 1; return { need: 'dr', dir: 1, msg: '네트 쪽 방향을 누르고 계세요!' }; }
      if (pr.t > 0 && tl <= 0.02 + lead(T)) return { need: 'jp', dir: 1, hi: B.j, msg: '방향은 누른 채로 점프!' };
      return { soft: true, msg: '계속 네트 쪽으로! 게이지가 찹니다' };
    }
    if (p.state === 'air') { T.d.bc = p.bc || 0; T.d.fw = !!p.fwd; if (air(p) && (atHand(T, p, b) || hitD(p, b, guided(T) ? 0.06 : 0.2) < (guided(T) ? 0.42 : 0.75))) return { need: 'jp', dir: 1, hi: B.j, msg: '방향은 누른 채로 스파이크!' }; return { soft: true, msg: '방향을 놓지 마세요!' }; }
    return null;
  }
  // 프론트 차징: 상대 블로커가 때리는 순간에 맞춰 뜸
  function raulWall(T, inp) {
    noS(T, inp); const g = T.g, q = g.players[4]; if (T.d.bk || q.state !== 'run') return;
    const pr = predict(g.ball, me(T).R.reach + Math.sqrt(2 * C.G * me(T).R.jump) * RAUL_J - C.G / 2 * RAUL_J * RAUL_J);
    if (pr.t > 0 && g.ball.vy < 0 && pr.t <= upT(q, q.R.jump) - 0.02) { T.d.bk = 1; q.x = 0.5; q.state = 'blockCharge'; q.charge = 0.45; }
  }
  // 뚫고 지나가는 순간 블로커 손에서 불꽃이 튐
  function raulPierce(T) { const g = T.g, b = g.ball, q = g.players[4]; if (!T.d.pc && T.res[0] === 'ok' && b.lastSide === -1 && b.x > q.x) { T.d.pc = 1; if (q.state === 'air') g.events.push(['knock', q.x, b.y + (b.vx > 1 ? -b.vy / b.vx * (b.x - q.x) : 0)]); } }
  const RAUL_T = 1.0;
  const raulJudge = (want) => (T, e) => heroJudge(T, e, (sp) => (want && !T.d.fw ? ['no', '게이지가 90%에 못 미쳐 블로킹을 뚫지 못합니다. 방향을 끝까지 누르고 계세요'] : (T.d.bc || 0) < 0.6 ? ['no', '게이지가 모자랍니다. 네트 쪽 방향을 놓지 말고 달려오세요'] : ['ok', want ? '프론트 차징! 블로킹을 뚫습니다' : `게이지 ${Math.round(T.d.bc * 100)}% · 시속 ${sp[4]} km`]), '점프가 어긋났습니다. 방향을 누른 채로 안내에 맞춰 뛰세요');
  // 라울 백차징: 뛴 뒤 뒤쪽을 눌러 게이지를 채움(공은 내려올 때 만남)
  const BACK_T = 1.16, BACK_DX = 1.0;
  function backCue(T) {
    const g = T.g, p = me(T), b = g.ball, R = p.R;
    if (p.state === 'run') {
      const vy = Math.sqrt(2 * C.G * R.jump), h = vy * BACK_T - C.G / 2 * BACK_T * BACK_T, pr = predict(b, R.reach + h + 0.05); if (pr.t > 0) T.mark = pr.x + BACK_DX;
      return pr.t > 0 && pr.t <= BACK_T + lead(T) ? { need: 'jp', hi: B.j, msg: '방향키를 놓고 지금 점프!' } : null;
    }
    if (p.state === 'air') {
      T.mark = null; T.d.bc = Math.max(T.d.bc || 0, p.bc || 0); T.d.bw = !!p.bwd;
      if (air(p) && (guided(T) ? atHand(T, p, b) : (p.bc || 0) >= 0.82 && hitD(p, b, 0.2) < 0.7 || hitD(p, b, 0.08) < 0.35)) return { need: 'jp', dir: -1, hi: B.j, msg: '뒤쪽을 누른 채로 스파이크!' };
      return (p.bc || 0) < 0.04 ? { need: 'dl', dir: -1, msg: '네트 반대쪽 방향을 누르고 계세요!' } : { soft: true, msg: '뒤쪽을 계속 누르세요…' };
    }
    return null;
  }
  // 서사라: 누르기(돌진) → 빨간 구간에서 떼기 → 때리기
  function gustCue(T) {
    const g = T.g, p = me(T), b = g.ball;
    if (g.freeze && !g.freeze.cw) { const z = p.gz || 0, r = V.GUST_RED; return z >= r[0] + 0.02 && z <= r[1] - 0.02 ? { need: 'upj', hi: B.j, msg: '지금 떼세요!' } : { soft: true, hi: B.j, msg: '빨간 구간까지 누르고 계세요…' }; }
    if (p.state === 'run') { const pr = predict(b, p.R.reach + p.R.jump - 0.05); T.mark = null; return b.vy < 0 && pr.t > 0 && pr.t < GUST_AT + lead(T) ? { need: 'jp', hi: B.j, msg: '점프 버튼을 누르고 계세요!' } : null; }
    return null;
  }
  const GUST_AT = 0.36;
  function gustAir(T, hold) {
    const g = T.g, p = me(T), b = g.ball;
    if (p.cwHold) { T.d.cw = 1; if (p.aimOn) { T.d.aim = p.aimN; return p.aimN >= 3 && p.aimN <= 4 ? { need: 'upj', hi: B.j, msg: '지금 떼면 그 점으로!' } : { soft: true, hi: p.aimN < 3 ? B.j : null, msg: p.aimN < 3 ? '누르고 계세요…' : '너무 멀리 갔습니다!' }; } return hitD(p, b, 0.02) < 0.34 ? { need: 'upj', hi: B.j, msg: '지금 떼세요!' } : { soft: true, hi: B.j, msg: '천천히 떨어지는 동안 누르고 계세요…' }; }
    if (!air(p)) return null;
    if (hold) return hitD(p, b, 0.02) < (hold === 'aim' ? 0.5 : 1.15) ? { need: 'jp', hi: B.j, msg: '스파이크 버튼을 누르고 계세요!' } : null;
    return hitD(p, b, guided(T) ? 0.06 : 0.2) < (guided(T) ? 0.42 : 0.6) ? { need: 'jp', hi: B.j, msg: '지금 스파이크!' } : null;
  }
  const gustJudge = (f) => (T, e) => { const gu = has(e, 'gust'); if (gu) T.d.gz = gu[3]; return heroJudge(T, e, f(T), T.d.gz ? '뛰어오른 뒤 공이 손끝에 올 때 눌러야 합니다' : '공이 내려올 때 점프 버튼을 누르고 계세요'); };
  // 루카스: 어택 라인 뒤에서 뛰어 노란 선 가운데에 공이 올 때 날아들기
  const HEL_X = 2.7;
  function helToss(T) {
    const p = me(T), R = p.R, x0 = 2 * HEL_X - 0.11, L = (x0 - 0.55) / Math.cos(V.HELIOS.ang), ty = R.reach + R.jump + 0.05 - L / 2 * Math.sin(V.HELIOS.ang);
    heroToss(T, { tx: -HEL_X, ty, T: 2.3, mark: -x0 }); T.d.ty = ty;
  }
  function helCue(T) {
    const p = me(T), b = T.g.ball;
    if (p.state === 'run') { const pr = predict(b, T.d.ty); return pr.t > 0 && pr.t <= upT(p, p.R.jump) + 0.02 + lead(T) ? { need: 'jp', hi: B.j, msg: '어택 라인 뒤에서 지금 점프!' } : null; }
    if (air(p)) {
      T.mark = null; const gd = V.heliosGuide(p.cid, p.x, p.y, p.side), la = guided(T) ? 0.05 : 0.17, bx = b.x + b.vx * la, by = b.y + b.vy * la, dx = (bx - gd.hx) * gd.f, dy = gd.hy - by, u = (dx * gd.cs + dy * gd.sn) / gd.L, d = Math.abs(dx * gd.sn - dy * gd.cs);
      return d < (guided(T) ? 0.16 : 0.36) && u > 0.25 && u < 0.75 && p.vy < 2 ? { need: 'jp', hi: B.j, msg: '공이 노란 선에 왔습니다! 스파이크!' } : { soft: true, msg: '공이 노란 선까지 내려오기를 기다리세요…' };
    }
    return null;
  }
  const helJudge = (T, e) => heroJudge(T, e, (sp) => (Number(sp[4]) >= 150 ? ['ok', `헬리오스! 시속 ${sp[4]} km`] : ['no', `시속 ${sp[4]} km. 공이 선의 가장 밝은 가운데에 왔을 때 누르면 훨씬 셉니다`]), '날아드는 길에 공이 없었습니다. 공이 노란 선에 닿을 때 누르세요');
  // 류현: 공중에서 누르고 있으면 멈춘 채 게이지가 줄고, 떼면 때림
  const kiToss = (T) => { heroToss(T, { tx: -3, ty: 2.95, T: 2.5 }); const ax = attackX(T.g, me(T)); T.mark = ax.x; me(T).x = ax.x; };
  const kiCue = (ki) => (T) => {
    const g = T.g, p = me(T), b = g.ball, w = ki * KI_T;
    if (p.state === 'run') { const ax = attackX(g, p); T.mark = ax.x; return ax.t > 0 && ax.t <= upT(p, p.R.jump) + w + lead(T) ? { need: 'jp', hi: B.j, msg: '공이 높을 때 미리 점프!' } : null; }
    if (p.state !== 'air') return null; T.mark = null;
    if (p.kiOn) { T.d.ki = p.ki; return hitD(p, b, guided(T) ? 0.08 : 0.2) < (guided(T) ? 0.3 : 0.5) || (p.ki > 0.5 && b.vy < 0 && b.y + (guided(T) ? 0 : b.vy * 0.12) < p.y + p.R.reach + 0.2) ? { need: 'upj', hi: B.j, msg: '지금 떼세요!' } : { soft: true, hi: B.j, msg: '공이 손끝에 올 때까지 누르고 계세요…' }; }
    return air(p) && vyN(p) < 1.2 + (guided(T) ? 0 : 2) ? { need: 'jp', hi: B.j, msg: '스파이크 버튼을 누르고 계세요!' } : null;
  };
  const KI_T = 0.9;
  const kiJudge = (want) => (T, e) => heroJudge(T, e, (sp) => { const k = me(T).kiShot != null ? me(T).kiShot : T.d.ki || 0; return k < want ? ['no', `게이지를 ${Math.round(k * 100)}%만 썼습니다. 더 일찍 뛰어서 더 오래 누르고 계세요`] : ['ok', want > 0.9 ? `청룡! 시속 ${sp[4]} km, 슬라이딩으로도 못 받습니다` : `시속 ${sp[4]} km!`]; }, '떼는 순간 공이 손끝에 있어야 합니다');
  // 류현 '끝까지 모으기': 때린 공을 상대가 실제로 슬라이딩으로 받음 — 95% 넘게 모았으면 크게 튕겨 나가고, 모자라면 그대로 받아 냄
  function kiSlide(T) { const g = T.g, b = g.ball, q = g.players[5]; if (T.d.sl || g.state !== 'rally' || !b.spiked || b.lastSide !== -1) return; const pr = predict(b, 0.35); if (!(pr.t > 0) || pr.x < 1) return;
    if (!T.d.sx) { T.d.sx = pr.x; q.x = Math.min(9.6, pr.x + 2.6); q.state = 'run'; q.vx = 0; q.slideAt = null; } // 떨어질 곳 뒤에서 기다리다
    if (pr.t <= 0.3) { T.d.sl = 1; Object.assign(q, { state: 'slide', t: 0.45, act: g.time, slideX0: q.x, slideAt: g.time, slideDir: -1, hitCd: 0, fell: 0 }); } } // 몸을 날림
  const skillCue = (T, msg, then) => { const p = me(T); return p.skT <= 0 && !T.d.sk ? { need: 'k0', hi: K0, msg } : ((T.d.sk = 1), then(T)); };
  const noS = (T, inp) => { inp.sp = 0; if (me(T).state === 'run') inp.rp = inp.rh = 0; };
  const HEROES = [
    { cid: 6, name: '니시카와', sub: '번개 점프로 높이 뛰기', steps: [
      { name: '번개 점프', text: '{j} 버튼을 누르고 있으면 게이지가 찹니다.\n<b>빛나는 구역에서 떼면</b> 번개와 함께 훨씬 높이 뜁니다. 공중에서 한 번 더 눌러 때리세요.', tip: '누르기 → 빛나는 구역에서 떼기 → 스파이크', need: 3, guide: true,
        setup(T) { heroToss(T, { tx: -3, ty: 2.95, T: 1.8 }); T.mark = attackX(T.g, me(T)).x; me(T).x = T.mark; }, filter: noS, cue: thAtk, judge: thJudge },
      { name: '달려가서 번개 점프', text: '멀리서 달려와 번개 점프를 합니다. 순서는 네 가지입니다.\n<b>① 달리기 → ② 달리면서 {j} 누르기 → ③ 빛나는 구역에서 떼기 → ④ 스파이크</b>', tip: '달리기 → 누르기 → 떼기 → 스파이크', need: 3, guide: true,
        setup(T) { heroToss(T, { tx: -3, ty: 2.95, T: 2.4, x: TH_RUN }); }, filter: thHold, cue: thRun, judge: thJudge },
      { name: '번개 서브', text: '스파이크 서브에서도 똑같이 씁니다.\n공을 띄우고 앞으로 달려가며 누르고, 빛나는 구역에서 떼세요.', tip: '토스 → 달리며 누르기 → 떼기 → 서브', need: 3, guide: true,
        setup(T) { serveSetup(T); T.d = {}; }, filter: only('rp'), judge: serveJudge,
        cue(T) {
          const p = me(T), b = T.g.ball, R = p.R; if (T.g.state !== 'serve' || T.g.serveStage === 0) return serveCue(T, 2);
          if (p.state !== 'run') { T.mark = null; return air(p) && atHand(T, p, b) ? { need: 'jp', hi: B.j, msg: '지금 서브!' } : null; }
          const q = predict(b, R.reach + R.jump - 0.05); if (q.t > 0) T.mark = q.x - 0.25; T.near = 0.3;
          return thCue(T, q.t) || { soft: true, msg: '앞으로 달려 초록색 표시까지!' };
        } },
    ] },
    { cid: 25, opp: [1, 97, 5], name: '라울', sub: '달려서 게이지를 채우고 관통', steps: [
      { name: '와일드 파운스', text: '네트 쪽 방향을 <b>누르고 있는 동안</b> 게이지가 차고 점점 빨라집니다.\n방향을 놓으면 게이지가 사라집니다. 공의 세기는 게이지로만 정해집니다.', tip: '방향 누르고 달리기 → 점프 → 스파이크', need: 3, guide: true,
        setup: raulRun, filter: noS, cue: raulCue, judge: raulJudge(false) },
      { name: '프론트 차징', text: '게이지를 <b>90% 이상</b> 채우고, 때리는 순간까지 네트 쪽 방향을 놓지 않으면 <b>블로킹을 뚫습니다</b>.\n앞에 선 블로커를 뚫어 보세요. 게이지가 모자라면 막힙니다.', tip: '스파이크할 때까지 방향을 놓지 않기', need: 3, guide: true,
        setup(T) { raulRun(T); const q = T.g.players[4]; q.x = 0.5; q.state = 'run'; T.d.bk = 0; }, filter: raulWall, cue: raulCue, judge: raulJudge(true), after: raulPierce, wait: 2 },
      { name: '백차징', text: '제자리에서 뛴 뒤 공중에서 <b>네트 반대쪽</b>을 누르고 있으면 게이지가 찹니다.\n90% 이상 채워 그대로 때리면, 받은 상대가 공을 크게 튕겨 냅니다.', tip: '점프 → 뒤쪽 누르고 있기 → 스파이크', need: 3, guide: true,
        setup(T) { heroToss(T, { tx: -3, ty: 2.95, T: 2.4 }); backCue(T); me(T).x = T.mark; }, filter: noS, cue: backCue,
        judge: (T, e) => heroJudge(T, e, () => ((T.d.bc || 0) >= 0.9 ? ['ok', '백차징 성공!'] : ['no', `게이지 ${Math.round((T.d.bc || 0) * 100)}%. 뛰자마자 뒤쪽을 누르고 계세요`]), '공을 놓쳤습니다. 표시 위에서 뛰세요') },
    ] },
    { cid: 26, name: '서사라', sub: '돌풍으로 순식간에 날아오르기', steps: [
      { name: '돌풍', text: '공이 내려올 때 {j} 버튼을 <b>누르고 있으면</b> 때릴 자리로 돌진하고 시간이 멈춥니다.\n게이지의 <b>빨간 구간에서 떼면</b> 가장 높이 날아오릅니다. 그다음 한 번 더 눌러 때리세요.', tip: '누르기 → 빨간 구간에서 떼기 → 스파이크', need: 3, guide: true,
        setup(T) { heroToss(T, { tx: -2.2, ty: 2.95, T: 1.8, x: -4.6 }); }, filter: noS, cue: (T) => gustCue(T) || gustAir(T),
        judge: gustJudge((T) => (sp) => ['ok', T.d.gz === 'PERFECT' ? `완벽한 돌풍! 시속 ${sp[4]} km` : '좋아요! 빨간 구간에서 떼면 더 높이 뜹니다']) },
      { name: '칼바람', text: '돌풍으로 뜬 뒤 {j} 버튼을 <b>누르고 있으면</b> 잠깐 아주 천천히 떨어집니다.\n공이 손끝에 왔을 때 떼면 때립니다.', tip: '돌풍 → 공중에서 누르기 → 공이 오면 떼기', need: 3, guide: true,
        setup(T) { heroToss(T, { tx: -2.2, ty: 2.95, T: 1.8, x: -4.6 }); }, filter: noS, cue: (T) => gustCue(T) || gustAir(T, 'cw'),
        judge: gustJudge((T) => () => (T.d.cw ? ['ok', '칼바람 성공! 타이밍을 맞추기 쉬워집니다'] : ['no', '공중에서 버튼을 누르고 있어야 합니다'])) },
      { name: '태풍', text: '{k} 버튼으로 <b>태풍</b>을 켜면 더 높이 뛰고 공이 빨라집니다.\n태풍 중에 칼바람을 쓰면 떨어질 곳을 나타내는 점이 점점 멀어지고, <b>떼는 순간의 점</b>으로 때립니다. 다섯 번째 점부터는 코트 밖입니다.', tip: '태풍 → 돌풍 → 누르기 → 원하는 점에서 떼기', need: 3, guide: true,
        setup(T) { heroToss(T, { tx: -2.2, ty: 2.95, T: 1.9, x: -4.6 }); }, filter: noS, cue: (T) => skillCue(T, '태풍 버튼을 누르세요!', () => gustCue(T) || gustAir(T, 'aim')),
        judge: gustJudge((T) => () => (!T.d.aim ? ['no', '공중에서 버튼을 누르고 있어야 점이 나옵니다'] : T.d.aim > 4 ? ['no', '너무 오래 눌러 코트 밖으로 갔습니다'] : ['ok', `${T.d.aim}번째 점으로 정확히 꽂았습니다!`])) },
    ] },
    { cid: 45, name: '루카스', sub: '뒤에서 떠서 날아들기', steps: [
      { name: '헬리오스', text: '<b>어택 라인 뒤에서</b> 뛰면 아주 오래 떠 있습니다. 라인을 넘어서 뛰면 약해집니다.\n공중에서 <b>공이 노란 선의 가운데(가장 밝은 곳)</b>에 왔을 때 {j}을 누르면 날아들어 때립니다.', tip: '라인 뒤에서 점프 → 공이 노란 선에 오면 스파이크', need: 3, guide: true,
        setup: helToss, filter: noS, cue: helCue, judge: helJudge },
      { name: '플레어', text: '{k} 버튼으로 <b>플레어</b>를 켜면 잠깐 모든 능력치가 크게 오릅니다.\n쓸 때마다 꺼져 있을 때의 능력치가 조금씩 줄어드니, 중요한 순간에 쓰세요.', tip: '플레어 → 점프 → 스파이크', need: 3, guide: true,
        setup: helToss, filter: noS, cue: (T) => skillCue(T, '플레어 버튼을 누르세요!', helCue), judge: helJudge },
    ] },
    { cid: 46, name: '류현', sub: '공중에서 기를 모아 때리기', steps: [
      { name: '청룡', text: '공중에서 {j} 버튼을 <b>누르고 있으면</b> 멈춘 채로 기를 모으고, <b>떼는 순간</b> 때립니다.\n오래 모을수록 공이 빨라지니, 보통보다 조금 일찍 뛰세요.', tip: '일찍 점프 → 누르기 → 공이 오면 떼기', need: 3, guide: true,
        setup: kiToss, filter: noS, cue: kiCue(0.62), judge: kiJudge(0.35) },
      { name: '끝까지 모으기', text: '게이지를 <b>95% 이상</b> 쓰고 때리면 상대가 슬라이딩으로 받아도 튕겨 나갑니다. 때린 뒤 상대가 몸을 날리는 걸 보세요.\n더 일찍 뛰어서 게이지가 거의 바닥날 때 떼세요. 다 쓰면 저절로 나갑니다.', tip: '더 일찍 점프 → 거의 다 쓰고 떼기', need: 3, guide: true,
        setup: kiToss, filter: noS, cue: kiCue(0.985), judge: kiJudge(0.95), after: kiSlide, wait: 2.8 },
      { name: '탑스핀 페인트', text: '공중에서 {r} 자리의 페인트 버튼을 누르면, 류현의 페인트는 회전 때문에 뚝 떨어집니다.\n상대가 뒤로 물러나 있을 때 쓰세요.', tip: '점프 → 페인트 버튼', need: 3, guide: true,
        setup(T) { openToss(T); T.d = {}; }, filter: noS, cue: (T) => spikeCue(T, { need: 'rp', hi: B.r, msg: '지금 페인트!' }), judge: (T, e) => spikeJudge(T, e, 'feint') },
    ] },
  ];
  function startHero(cid) {
    const h = HEROES.find((x) => x.cid === cid) || HEROES[0], L = Object.assign({ id: 'hero', role: 0 }, h), T = { li: -1, hero: h.cid, L, si: 0, ok: 0, tries: 0, card: true, cueNow: null, frozen: false, res: null, done: false, mark: null, d: {} };
    const LH = [h.cid, 2, 4], LO = h.opp || LU[1];
    T.g = V.createGame({ teamNames: ['훈련', '연습 상대'], human: [0, -1], lineup: [LH, LO], any: true, ailv: [0.9, 0.85], st: [LH.map((id) => V.autoAlloc(id, V.poolOf(id))), h.opp ? LO.map((id) => V.autoAlloc(id, V.poolOf(id))) : null] });
    T.g.solo = true; T.g.log = null; setup(T); return T;
  }
  const BLK_VY = 3.2; // 상대 공격수가 이만큼 느려졌을 때(때리기 약 0.33초 전) 손을 떼면 킬블록 타이밍

  // 스토리 속 튜토리얼: '레슨.단계' 목록(예: 'recv.0 recv.1')을 이어서 함
  function startSteps(list) {
    const Q = list.split(' ').map((x) => { const [id, i] = x.split('.'), L = LESSONS.find((l) => l.id === id); return [L, L.steps[+i]]; });
    return start(-1, { id: 'story', name: '튜토리얼', role: Q[0][0].role, steps: Q.map((q) => q[1]) });
  }
  function start(li, own) {
    const L = own || LESSONS[li], T = { li, L, si: 0, ok: 0, tries: 0, card: true, cueNow: null, frozen: false, res: null, done: false, mark: null };
    T.g = V.createGame({ teamNames: ['훈련', '연습 상대'], human: [L.role, -1], lineup: LU, any: true, ailv: [0.9, 0.85], st: null }); setup(T);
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
    const p = me(T);
    if (T.res) { // 결과를 보여 주는 동안 경기는 그대로 흐름
      V.step(g, [{ l: 0, r: 0, rh: inp.rh }, null], dt); T.resT += dt; T.cueNow = null; if (st.after) st.after(T);
      if (T.resT >= (T.res[0] === 'no' ? 1.7 : st.wait || 1.3)) next(T);
      return g.events;
    }
    if (st.filter) st.filter(T, inp);
    const c = st.cue ? st.cue(T) : null; T.cueNow = c;
    const stop = !!(c && c.need && guided(T)); T.frozen = false;
    if (stop) {
      if (p.svWait && !inp.jh && !inp.rh) p.svWait = false;
      const dirOk = !c.dir || (c.dir > 0 ? inp.r : inp.l), hit = c.need === 'up' ? !inp.rh : c.need === 'upj' ? !inp.jh : c.need === 'dr' ? inp.r : c.need === 'dl' ? inp.l : inp[c.need];
      if (!hit || (!dirOk && c.need !== 'sp')) { T.frozen = true; return []; }
      if (c.need === 'jp' && p.state === 'run' && T.mark != null && Math.abs(p.x - T.mark) < 0.6 && !T.hero) p.x = T.mark; // 첫 시도: 자리가 조금 어긋났으면 맞춰 줌
    } else if (c && c.need && p.svWait && inp.jp) p.svWait = false;
    V.step(g, [inp, null], dt);
    if (p.state === 'air') T.jumped = true;
    const r = st.judge(T, g.events); if (r) { T.res = r; T.resT = 0; T.tries++; if (r[0] === 'ok') { T.ok++; T.miss = 0; } else T.miss = (T.miss || 0) + 1; } // S+ 튜토리얼: 두 번 이어서 놓치면 다시 멈춰 가며 안내
    return g.events;
  }
  function next(T) {
    if (T.ok >= S(T).need) { if (T.si + 1 >= T.L.steps.length) { T.done = true; return; } T.si++; T.ok = 0; T.miss = 0; T.tries = 0; T.kept = false; T.card = true; }
    setup(T);
  }
  const skip = (T) => { T.skipped = true; T.ok = S(T).need; next(T); };
  return { LESSONS, HEROES, start, startSteps, startHero, tick, skip, step: S };
});
