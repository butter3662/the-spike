// 배구 게임 공용 엔진 — 서버(Node)와 브라우저가 같은 파일을 씀
// 좌표: x는 가로(네트가 0, 왼쪽 팀 음수), y는 바닥에서 위로(px 단위 가상 좌표)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VolleyCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const C = {
    HALF: 900,      // 한쪽 코트 길이
    NET_H: 240,     // 네트 높이
    G: 1700,        // 중력 가속도
    BR: 14,         // 공 반지름
    LIMIT: 1100,    // 선수 이동 한계(엔드라인 뒤)
    NEAR_NET: 180,  // 이 거리 안이면 리시브 → 블로킹
    SERVE_X: 980,
    WIN: 15,
  };

  // 역할: 0 윙스파이커, 1 미들블로커, 2 세터(항상 자동)
  const ROLES = [
    { key: 'WS', label: '윙스파이커', speed: 450, jump: 870, power: 1.15, reach: 1.0, tall: 1.0, home: 620 },
    { key: 'MB', label: '미들블로커', speed: 400, jump: 840, power: 1.0, reach: 1.2, tall: 1.1, home: 230 },
    { key: 'S', label: '세터', speed: 460, jump: 780, power: 0.8, reach: 1.0, tall: 0.95, home: 130 },
  ];
  const NAMES = [['강윤', '태오', '하린'], ['서진', '도현', '유나']];
  // 로테이션 자리(서브 순간에만 고정): [맨 뒤, 가운데, 네트 앞]
  const SLOT_X = [C.SERVE_X, 560, 200];
  const START_ROT = [0, 2, 1]; // 맨 뒤 WS, 가운데 S, 네트 앞 MB

  const sgn = (v) => (v < 0 ? -1 : 1);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ti = (side) => (side < 0 ? 0 : 1);
  const EMPTY = { l: 0, r: 0, sp: 0, rp: 0, rh: 0, jp: 0 };

  function makePlayer(side, role) {
    return {
      side, role, name: NAMES[ti(side)][role],
      x: side * ROLES[role].home, y: 0, vx: 0, vy: 0,
      state: 'run', t: 0, charge: 0, spikeT: 0, spiked: false,
      blocking: false, slideDir: -side, moveDir: 0,
    };
  }

  function createGame(opts) {
    opts = opts || {};
    const g = {
      players: [],
      ball: { x: 0, y: 0, vx: 0, vy: 0, lastSide: 0, lastRole: -1, cd: 0, spiked: false },
      touches: [0, 0], score: [0, 0],
      teamNames: opts.teamNames || ['우리팀', '상대팀'],
      rot: [START_ROT.slice(), START_ROT.slice()],
      state: 'serve', stateT: 0, serveSide: -1,
      ctrl: [0, 0],      // 각 팀이 지금 조작 중인 역할(0 또는 1)
      msg: '', winner: 0, events: [],
    };
    for (const side of [-1, 1]) for (let r = 0; r < 3; r++) g.players.push(makePlayer(side, r));
    resetRally(g);
    return g;
  }

  const P = (g, side, role) => g.players[ti(side) * 3 + role];
  const server = (g) => P(g, g.serveSide, g.rot[ti(g.serveSide)][0]);

  function resetRally(g) {
    const b = g.ball;
    for (const p of g.players) {
      const slot = g.rot[ti(p.side)].indexOf(p.role);
      p.x = p.side * SLOT_X[slot];
      // 서브 안 하는 팀의 맨 뒤 선수는 엔드라인 안쪽에서 대기
      if (slot === 0 && p.side !== g.serveSide) p.x = p.side * 760;
      p.y = 0; p.vx = 0; p.vy = 0; p.state = 'run'; p.t = 0;
      p.spikeT = 0; p.spiked = false; p.blocking = false; p.charge = 0;
    }
    g.touches = [0, 0];
    b.lastSide = 0; b.lastRole = -1; b.vx = 0; b.vy = 0; b.cd = 0; b.spiked = false;
    const s = server(g);
    b.x = s.x - s.side * 30; b.y = 200;
    for (const side of [-1, 1]) {
      const k = ti(side), first = g.rot[k][0];
      g.ctrl[k] = (side === g.serveSide && first !== 2) ? first : 0;
    }
    g.state = 'serve'; g.stateT = 0;
    g.msg = '';
  }

  // 공이 높이 h를 내려오며 지날 때까지의 시간
  function timeTo(b, h) {
    const disc = b.vy * b.vy + 2 * C.G * (b.y - h);
    if (disc < 0) return -1;
    return (b.vy + Math.sqrt(disc)) / C.G;
  }
  function predictX(b, h) {
    const t = timeTo(b, h);
    if (t < 0) return b.x;
    return clamp(b.x + b.vx * t, -1400, 1400);
  }
  function aim(b, tx, ty, T) {
    b.vx = (tx - b.x) / T;
    b.vy = (ty - b.y + 0.5 * C.G * T * T) / T;
  }
  function ownClamp(side, x) {
    return side < 0 ? clamp(x, -C.LIMIT, -24) : clamp(x, 24, C.LIMIT);
  }
  function ev(g, type, extra) { g.events.push(Object.assign({ type }, extra || {})); }

  // ---------- 역할/조작 대상 ----------
  function updateRoles(g, side) {
    if (g.state !== 'rally') return;
    const k = ti(side), b = g.ball, t = g.touches[k];
    if (b.lastSide === side && t >= 1) {
      if (b.lastRole === 0 || b.lastRole === 1) g.ctrl[k] = b.lastRole;
      return;
    }
    const incoming = b.x * side > 0 || b.vx * side > 0;
    if (!incoming) return;
    const lx = predictX(b, 80);
    const cur = P(g, side, g.ctrl[k]), oth = P(g, side, 1 - g.ctrl[k]);
    if (cur.state !== 'run' && cur.state !== 'land') return;
    if (Math.abs(oth.x - lx) + 60 < Math.abs(cur.x - lx)) g.ctrl[k] = 1 - g.ctrl[k];
  }

  // ---------- 선수 ----------
  function tickTimers(p, dt) {
    if (p.state === 'recv') { p.t -= dt; if (p.t <= 0) p.state = 'run'; }
    else if (p.state === 'slide') {
      p.vx = p.slideDir * ROLES[p.role].speed * 1.9 * (p.t / 0.42 + 0.25);
      p.t -= dt; if (p.t <= 0) { p.state = 'down'; p.t = 0.35; p.vx = 0; }
    } else if (p.state === 'down' || p.state === 'land') {
      p.vx = 0; p.t -= dt; if (p.t <= 0) p.state = 'run';
    }
  }

  function applyInput(g, p, inp, dt) {
    const R = ROLES[p.role];
    const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
    p.moveDir = dir;
    const isServer = g.state === 'serve' && p === server(g);
    switch (p.state) {
      case 'run': {
        p.vx = dir * R.speed;
        if (isServer) {
          if (inp.jp || inp.rp || inp.sp) doServe(g, p);
          break;
        }
        if (g.state !== 'rally') { p.vx = dir * R.speed; break; }
        const near = Math.abs(p.x) < C.NEAR_NET;
        if (inp.jp) { p.vy = R.jump; p.state = 'air'; p.spikeT = 0; p.spiked = false; p.blocking = false; p.vx *= 0.6; break; }
        if (inp.rp) {
          if (near) { p.state = 'blockCharge'; p.charge = 0; }
          else { p.state = 'recv'; p.t = 0.45; }
          break;
        }
        if (inp.sp) {
          p.state = 'slide'; p.t = 0.42;
          p.slideDir = dir || sgn(predictX(g.ball, 60) - p.x);
          break;
        }
        break;
      }
      case 'recv': p.vx = dir * R.speed * 0.35; break;
      case 'blockCharge':
        p.vx = 0;
        p.x += (p.side * 40 - p.x) * Math.min(1, dt * 12);
        p.charge = Math.min(0.5, p.charge + dt);
        if (!inp.rh) {
          p.vy = R.jump * (0.78 + 0.5 * p.charge);
          p.state = 'air'; p.blocking = true; p.spiked = false;
        }
        break;
      case 'air':
        if (inp.jp && !p.blocking && !p.spiked && p.spikeT <= 0) { p.spikeT = 0.22; p.spikeDir = dir; }
        break;
    }
  }

  function autoMove(g, p, dt) {
    if (p.state !== 'run') return;
    const k = ti(p.side), b = g.ball;
    let tx;
    if (g.state === 'serve') {
      tx = p.x; // 서브 전에는 로테이션 자리에서 대기
    } else if (p.role === 2) {
      // 세터: 우리 팀 첫 터치 뒤면 공 아래로, 아니면 네트 앞 대기
      if (g.state === 'rally' && b.lastSide === p.side && g.touches[k] === 1) tx = predictX(b, 175);
      else tx = p.side * ROLES[2].home;
    } else {
      tx = p.side * ROLES[p.role].home;
    }
    tx = ownClamp(p.side, tx);
    const dx = tx - p.x;
    p.vx = Math.abs(dx) < 8 ? 0 : sgn(dx) * ROLES[p.role].speed * 0.92;
  }

  function integratePlayer(g, p, dt) {
    if (p.state === 'air') {
      p.vy -= C.G * dt; p.y += p.vy * dt;
      p.spikeT = Math.max(0, p.spikeT - dt);
      if (p.y <= 0) {
        p.y = 0; p.vy = 0; p.state = 'land'; p.t = 0.12;
        p.blocking = false; p.spikeT = 0; p.spiked = false; p.vx = 0;
      }
    }
    p.x += p.vx * dt;
    if (g.state === 'serve' && p === server(g)) {
      p.x = p.side < 0 ? clamp(p.x, -1060, -920) : clamp(p.x, 920, 1060);
    } else p.x = ownClamp(p.side, p.x);
  }

  // ---------- 공 접촉 ----------
  function touch(g, p) {
    const b = g.ball, k = ti(p.side);
    if (b.lastSide !== p.side) g.touches = [0, 0];
    g.touches[k]++;
    b.lastSide = p.side; b.lastRole = p.role; b.cd = 0.15; b.spiked = false;
    if (g.touches[k] > 3) { point(g, -p.side, '포 히트(4번 터치)'); return false; }
    return true;
  }

  function bump(g, p, q) {
    if (!touch(g, p)) return;
    const b = g.ball, k = ti(p.side);
    if (g.touches[k] === 1) {
      const tx = ownClamp(p.side, p.side * 150 + rnd(-1, 1) * (1 - q) * 320);
      aim(b, tx, 180, 1.15);
      ev(g, 'receive', { side: p.side });
    } else {
      aim(b, -p.side * rnd(350, 750), 0, 1.35);
      ev(g, 'pass', { side: p.side });
    }
  }

  function setBall(g, p) {
    if (!touch(g, p)) return;
    const b = g.ball, k = ti(p.side);
    const target = g.ctrl[k];
    if (target === 1) aim(b, p.side * 150, 300, 0.75);   // 미들: 빠른 속공 토스
    else aim(b, p.side * 320, 330, 1.0);                // 윙: 높은 오픈 토스
    ev(g, 'set', { side: p.side, to: target });
  }

  function spike(g, p) {
    if (!touch(g, p)) return;
    const b = g.ball, R = ROLES[p.role];
    p.spiked = true; p.spikeT = 0;
    const fwd = (p.spikeDir || 0) * -p.side; // 네트 쪽이 +
    const depth = fwd > 0 ? rnd(200, 360) : fwd < 0 ? rnd(700, 860) : rnd(420, 620);
    const tx = -p.side * depth;
    let T = 0.58 / R.power;
    // 네트를 넘을 때까지 궤적을 높임(멀리서 때리면 약해짐)
    for (let i = 0; i < 8; i++) {
      const vx = (tx - b.x) / T, vy = (0 - b.y + 0.5 * C.G * T * T) / T;
      const tn = -b.x / vx;
      const yn = b.y + vy * tn - 0.5 * C.G * tn * tn;
      if (yn > C.NET_H + 30) break;
      T *= 1.12;
    }
    aim(b, tx, 0, T);
    b.spiked = true;
    ev(g, 'spike', { side: p.side });
  }

  function block(g, p) {
    const b = g.ball;
    g.touches = [0, 0]; // 블로킹은 터치 수에 안 셈
    b.lastSide = p.side; b.lastRole = p.role; b.cd = 0.2; b.spiked = false;
    b.x = -p.side * (C.BR + 2);
    b.vx = -p.side * rnd(250, 450);
    b.vy = -rnd(100, 300);
    ev(g, 'block', { side: p.side });
  }

  function contacts(g) {
    const b = g.ball;
    if (b.cd > 0) return;
    for (const p of g.players) {
      const R = ROLES[p.role];
      const k = ti(p.side);
      const d = (hx, hy) => Math.hypot(b.x - hx, b.y - hy);
      if (p.state === 'air' && p.blocking) {
        const hy = p.y + 205 * R.tall;
        if (Math.abs(b.x - p.x) < 42 * R.reach + C.BR && b.y > hy - 60 && b.y < hy + 50 && b.vx * p.side > 0) { block(g, p); return; }
      }
      if (p.state === 'air' && p.spikeT > 0 && !p.spiked) {
        if (d(p.x - p.side * 20, p.y + 190 * R.tall) < 64 * R.reach) { spike(g, p); return; }
      }
      if (b.x * p.side < -30) continue; // 상대 코트 공은 못 받음
      if (p.state === 'recv' && b.vy < 200 && d(p.x, p.y + 75) < 82 * R.reach) { bump(g, p, 1); return; }
      if ((p.state === 'slide' || (p.state === 'down' && p.t > 0.2)) && b.y < 120 &&
          d(p.x + p.slideDir * 45, 30) < 78 * R.reach) { bump(g, p, 0.55); return; }
      if (p.role === 2 && g.touches[k] === 1 && b.lastSide === p.side && b.vy < 0 &&
          d(p.x, p.y + 175) < 85) { setBall(g, p); return; }
    }
  }

  function doServe(g, p) {
    const b = g.ball, s = p.side;
    b.x = p.x - s * 30; b.y = 210;
    aim(b, -s * rnd(300, 800), 0, 1.5);
    b.lastSide = s; b.lastRole = p.role; b.cd = 0.3; b.spiked = false;
    g.touches = [0, 0];
    g.state = 'rally'; g.stateT = 0;
    ev(g, 'serve', { side: s });
  }

  function point(g, winner, why) {
    const b = g.ball;
    g.score[ti(winner)]++;
    // 사이드아웃: 서브권을 가져온 팀만 로테이션(네트 앞 → 맨 뒤로 가서 서브)
    if (winner !== g.serveSide) {
      const r = g.rot[ti(winner)];
      g.rot[ti(winner)] = [r[2], r[0], r[1]];
    }
    g.serveSide = winner;
    g.msg = why;
    g.state = 'point'; g.stateT = 0;
    ev(g, 'point', { side: winner, why });
    const a = g.score[0], c = g.score[1];
    if ((a >= C.WIN || c >= C.WIN) && Math.abs(a - c) >= 2) {
      g.state = 'over'; g.winner = a > c ? -1 : 1;
    }
    if (b.y < C.BR) b.y = C.BR;
    b.vy = Math.abs(b.vy) * 0.35; b.vx *= 0.5;
  }

  function ballPhysics(g, dt, scoring) {
    const b = g.ball;
    const px = b.x;
    b.cd -= dt;
    b.vy -= C.G * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if ((px < 0) !== (b.x < 0)) {
      if (b.y < C.NET_H + C.BR * 0.5) {
        b.x = (px < 0 ? -1 : 1) * (C.BR + 1);
        b.vx = -b.vx * 0.25;
        if (scoring) ev(g, 'net');
      } else if (scoring) g.touches = [0, 0];
    }
    if (b.y <= C.BR) {
      if (scoring) {
        const lx = b.x;
        if (Math.abs(lx) > C.HALF + C.BR * 0.5) point(g, b.lastSide ? -b.lastSide : -sgn(lx), '아웃');
        else point(g, -sgn(lx), '득점');
      } else {
        b.y = C.BR; b.vy = Math.abs(b.vy) * 0.45; b.vx *= 0.7;
      }
    } else if (scoring && Math.abs(b.x) > 1600) {
      point(g, b.lastSide ? -b.lastSide : -sgn(b.x), '아웃');
    }
  }

  // inputs: [왼쪽 팀 입력, 오른쪽 팀 입력]
  function step(g, inputs, dt) {
    g.events = [];
    g.stateT += dt;
    if (g.state === 'over') { ballPhysics(g, dt, false); return; }
    if (g.state === 'point') {
      ballPhysics(g, dt, false);
      for (const p of g.players) { tickTimers(p, dt); if (p.state === 'run') p.vx = 0; integratePlayer(g, p, dt); }
      if (g.stateT > 1.6) resetRally(g);
      return;
    }
    for (const side of [-1, 1]) {
      const k = ti(side);
      updateRoles(g, side);
      const inp = inputs[k] || EMPTY;
      for (let r = 0; r < 3; r++) {
        const p = P(g, side, r);
        tickTimers(p, dt);
        const isServerP = g.state === 'serve' && p === server(g);
        if ((r === g.ctrl[k] && r !== 2) || (isServerP && r !== 2)) applyInput(g, p, inp, dt);
        else autoMove(g, p, dt);
        integratePlayer(g, p, dt);
      }
    }
    if (g.state === 'serve') {
      const s = server(g);
      g.ball.x = s.x - s.side * 30; g.ball.y = 200; g.ball.vx = 0; g.ball.vy = 0;
      // 세터 차례면 자동 서브, 사람 차례인데 오래 안 하면 자동 서브
      if ((s.role === 2 && g.stateT > 1.2) || g.stateT > 8) doServe(g, s);
      return;
    }
    ballPhysics(g, dt, true);
    if (g.state === 'rally') contacts(g);
  }

  // ---------- CPU ----------
  function aiInput(g, side) {
    const k = ti(side), b = g.ball;
    const inp = { l: 0, r: 0, sp: 0, rp: 0, rh: 0, jp: 0 };
    if (g.state === 'serve') {
      const s = server(g);
      if (s.side === side && s.role !== 2 && g.stateT > 1.0) inp.jp = 1;
      return inp;
    }
    if (g.state !== 'rally') return inp;
    const p = P(g, side, g.ctrl[k]);
    const moveTo = (tx) => { const dx = tx - p.x; if (dx > 12) inp.r = 1; else if (dx < -12) inp.l = 1; };
    const t = g.touches[k];
    const mine = b.lastSide === side;
    if (mine && t === 1) { moveTo(side * (g.ctrl[k] === 1 ? 200 : 380)); return inp; }
    if (mine && t === 2 && b.lastRole === 2) {
      const R = ROLES[p.role];
      const hy = 190 * R.tall;
      const peak = (R.jump * R.jump) / (2 * C.G);
      const hitH = Math.min(hy + peak - 10, 400);
      const bx = predictX(b, hitH);
      const tx = bx + side * 20;
      moveTo(tx);
      const tt = timeTo(b, hitH);
      if (p.state === 'run' && tt > 0 && tt < R.jump / C.G + 0.02 && Math.abs(tx - p.x) < 70) inp.jp = 1;
      if (p.state === 'air' && !p.spiked && Math.hypot(b.x - (p.x - side * 20), b.y - (p.y + hy)) < 95) {
        inp.jp = 1;
        const r = Math.random();
        if (r < 0.33) { if (side < 0) inp.r = 1; else inp.l = 1; }
        else if (r < 0.66) { if (side < 0) inp.l = 1; else inp.r = 1; }
      }
      return inp;
    }
    const incoming = b.x * side > 0 || b.vx * side > 0;
    if (incoming && !(mine && t >= 1)) {
      const lx = ownClamp(side, predictX(b, 75));
      moveTo(lx);
      const d = Math.hypot(b.x - p.x, b.y - (p.y + 75));
      if (p.state === 'run') {
        if (d < 120 && b.vy < 0 && b.x * side > 0) inp.rp = 1;
        else if (b.x * side > 0 && b.vy < 0 && b.y < 150 && Math.abs(lx - p.x) > 90 &&
                 Math.abs(lx - p.x) < 320 && timeTo(b, 60) < 0.35) {
          inp.sp = 1; inp.r = lx > p.x ? 1 : 0; inp.l = lx > p.x ? 0 : 1;
        }
      }
    } else {
      moveTo(side * ROLES[p.role].home);
    }
    return inp;
  }

  function snapshot(g) {
    const r = Math.round;
    return {
      st: g.state, ss: g.serveSide, sc: g.score.slice(), tc: g.touches.slice(),
      msg: g.msg, w: g.winner, ctrl: g.ctrl.slice(), tn: g.teamNames,
      srv: g.state === 'serve' ? g.players.indexOf(server(g)) : -1,
      b: [r(g.ball.x), r(g.ball.y), g.ball.spiked ? 1 : 0],
      p: g.players.map((p) => [r(p.x), r(p.y), p.state, p.blocking ? 1 : 0, p.spikeT > 0 ? 1 : 0,
        r(p.charge * 100), p.slideDir, p.spiked ? 1 : 0]),
      ev: g.events.map((e) => e.type),
    };
  }

  return { C, ROLES, NAMES, createGame, step, aiInput, snapshot, EMPTY };
});
