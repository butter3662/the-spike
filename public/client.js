// 배구 온라인 — 화면·입력·네트워크
(() => {
  'use strict';
  const V = window.VolleyCore, C = V.C, ROLES = V.ROLES;
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const STANDALONE = !!window.STANDALONE;

  // ---------- 화면 크기 ----------
  let W, H, s, cx, floorY, bg;
  function resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    s = Math.min(W / 1700, H / 780);
    cx = W / 2; floorY = H * 0.74;
    buildBg(dpr);
  }
  addEventListener('resize', resize);

  function buildBg(dpr) {
    bg = document.createElement('canvas');
    bg.width = W * dpr; bg.height = H * dpr;
    const b = bg.getContext('2d');
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 벽
    let gr = b.createLinearGradient(0, 0, 0, floorY);
    gr.addColorStop(0, '#7a3f1c'); gr.addColorStop(0.55, '#b8682f'); gr.addColorStop(1, '#8c4a22');
    b.fillStyle = gr; b.fillRect(0, 0, W, floorY);
    // 2층 난간
    const ry = H * 0.2;
    b.fillStyle = '#c89a3c'; b.fillRect(0, ry, W, 22 * s + 6);
    b.strokeStyle = 'rgba(255,255,255,.55)'; b.lineWidth = Math.max(1, 3 * s);
    b.beginPath(); b.moveTo(0, ry - 90 * s); b.lineTo(W, ry - 90 * s); b.stroke();
    for (let x = 0; x < W; x += 26 * s + 6) { b.beginPath(); b.moveTo(x, ry - 90 * s); b.lineTo(x, ry); b.stroke(); }
    b.fillStyle = 'rgba(90,10,20,.45)'; b.fillRect(0, 0, W, ry - 90 * s);
    // 바닥
    gr = b.createLinearGradient(0, floorY, 0, H);
    gr.addColorStop(0, '#c98a4b'); gr.addColorStop(1, '#a8682f');
    b.fillStyle = gr; b.fillRect(0, floorY, W, H - floorY);
    b.strokeStyle = 'rgba(80,40,10,.25)'; b.lineWidth = 1;
    for (let y = floorY + 8; y < H; y += 10 + (y - floorY) * 0.12) { b.beginPath(); b.moveTo(0, y); b.lineTo(W, y); b.stroke(); }
  }


  // 카메라를 따라 움직이는 배경 요소
  let camX = 0;
  function drawWorldBg() {
    const b = ctx;
    b.fillStyle = 'rgba(255,230,200,.10)';
    for (let i = -4; i <= 4; i++) { const x = SX(i * 520); b.fillRect(x - 40 * s, 0, 80 * s, floorY); }
    b.fillStyle = '#6d6a6a';
    for (const i of [-1, 1]) b.fillRect(SX(i * 430) - 130 * s, floorY - 300 * s, 260 * s, 300 * s);
    b.strokeStyle = '#3c3a3a'; b.lineWidth = 3 * s;
    for (const i of [-1, 1]) { b.beginPath(); b.moveTo(SX(i * 430), floorY - 300 * s); b.lineTo(SX(i * 430), floorY); b.stroke(); }
    b.strokeStyle = 'rgba(255,255,255,.85)'; b.lineWidth = Math.max(2, 6 * s);
    b.beginPath(); b.moveTo(0, floorY + 2); b.lineTo(W, floorY + 2); b.stroke();
    for (const x of [-C.HALF, -300, 300, C.HALF]) {
      const x0 = SX(x), x1 = x0 + (x0 - cx) * 0.18 + x * mir() * 0.18 * s * 0;
      b.globalAlpha = Math.abs(x) === 300 ? 0.45 : 0.9;
      b.beginPath(); b.moveTo(x0, floorY); b.lineTo(x0 + (x0 - cx) * 0.25, H); b.stroke();
    }
    b.globalAlpha = 1;
  }

  // ---------- 입력 ----------
  const keys = { l: 0, r: 0, kl: 0, kr: 0, rh: 0, rhKey: 0, rhBtn: 0 };
  const pend = { sp: 0, rp: 0, jp: 0 };
  const cnt = { sc: 0, rc: 0, jc: 0 };
  function press(b) {
    if (b === 's') { pend.sp = 1; cnt.sc++; }
    if (b === 'r') { pend.rp = 1; cnt.rc++; }
    if (b === 'j') { pend.jp = 1; cnt.jc++; }
    sendInput();
  }
  function setHeld(src, v) { keys[src] = v; keys.rh = keys.rhKey || keys.rhBtn ? 1 : 0; sendInput(); }

  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { keys.kl = 1; syncDir(); }
    else if (k === 'arrowright' || k === 'd') { keys.kr = 1; syncDir(); }
    else if (e.repeat) return;
    else if (k === 'j') press('s');
    else if (k === 'k') { press('r'); setHeld('rhKey', 1); }
    else if (k === 'l' || k === ' ') press('j');
    else return;
    e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { keys.kl = 0; syncDir(); }
    else if (k === 'arrowright' || k === 'd') { keys.kr = 0; syncDir(); }
    else if (k === 'k') setHeld('rhKey', 0);
  });

  let stickDir = 0;
  function syncDir() {
    keys.l = keys.kl || stickDir < 0 ? 1 : 0;
    keys.r = keys.kr || stickDir > 0 ? 1 : 0;
    sendInput();
  }
  (function stick() {
    const el = $('stick'), knob = $('knob');
    let id = null, ox = 0;
    el.addEventListener('pointerdown', (e) => {
      id = e.pointerId; el.setPointerCapture(id);
      const r = el.getBoundingClientRect(); ox = r.left + r.width / 2; move(e);
    });
    const move = (e) => {
      if (e.pointerId !== id) return;
      const r = el.getBoundingClientRect();
      const max = r.width / 2 - knob.offsetWidth / 2;
      const dx = Math.max(-max, Math.min(max, e.clientX - ox));
      knob.style.transform = `translate(calc(-50% + ${dx}px), -50%)`;
      const nd = dx > 14 ? 1 : dx < -14 ? -1 : 0;
      if (nd !== stickDir) { stickDir = nd; syncDir(); }
    };
    const up = (e) => {
      if (e.pointerId !== id) return;
      id = null; knob.style.transform = 'translate(-50%,-50%)';
      stickDir = 0; syncDir();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  })();
  for (const [elId, b] of [['bSlide', 's'], ['bRecv', 'r'], ['bJump', 'j']]) {
    const el = $(elId);
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('on');
      press(b); if (b === 'r') setHeld('rhBtn', 1);
    });
    const up = () => { el.classList.remove('on'); if (b === 'r') setHeld('rhBtn', 0); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  addEventListener('contextmenu', (e) => e.preventDefault());
  // 확대 막기(핀치·두 번 탭·사파리 제스처)
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || e.target.tagName !== 'INPUT') e.preventDefault(); }, { passive: false });
  let lastTap = 0;
  document.addEventListener('touchend', (e) => { const n = Date.now(); if (n - lastTap < 350 && e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') e.preventDefault(); lastTap = n; }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);

  // 화면 좌우 뒤집기(오른쪽 팀이면 내 팀을 왼쪽에 보이게)
  let mySide = -1;
  const mir = () => (mySide === 1 ? -1 : 1);
  function worldInput() {
    let l = keys.l, r = keys.r;
    if (mySide === 1) [l, r] = [r, l];
    return { l, r, rh: keys.rh };
  }
  function takeLocalInput() {
    const i = worldInput();
    i.sp = pend.sp; i.rp = pend.rp; i.jp = pend.jp;
    pend.sp = pend.rp = pend.jp = 0;
    return i;
  }

  // ---------- 모드 ----------
  let mode = 'menu', game = null, view = null, prevView = null, viewAt = 0, prevAt = 0;
  let ws = null, roomCode = '';

  function startCpu() {
    mySide = -1;
    const nm = $('name').value.trim() || '우리팀';
    game = V.createGame({ teamNames: [nm, 'CPU'] });
    mode = 'cpu'; acc = 0; last = performance.now();
    view = prevView = V.snapshot(game);
    $('menu').style.display = 'none'; $('over').style.display = 'none';
  }

  function connect(msg) {
    if (STANDALONE) return;
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    $('status').textContent = '서버 연결 중…';
    ws = new WebSocket(url);
    ws.onopen = () => ws.send(JSON.stringify(msg));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'joined') {
        mySide = m.side; roomCode = m.code; mode = 'online';
        $('menu').style.display = 'none'; $('over').style.display = 'none';
        info = m.side === -1 ? `방 번호 ${m.code} — 친구가 들어오기 전까지 CPU와 경기` : `방 ${m.code} 참가`;
      } else if (m.t === 'snap') {
        prevView = view || m; prevAt = viewAt || performance.now();
        view = m; viewAt = performance.now();
        handleEvents(m.ev);
      } else if (m.t === 'info') { info = m.msg; infoAt = performance.now(); }
      else if (m.t === 'err') { $('status').textContent = m.msg; }
    };
    ws.onclose = () => {
      if (mode === 'online') { info = '연결이 끊겼습니다'; infoAt = performance.now(); setTimeout(toMenu, 1500); }
      else $('status').textContent = '서버에 연결할 수 없습니다';
    };
  }
  let lastSent = '';
  function sendInput() {
    if (mode !== 'online' || !ws || ws.readyState !== 1) return;
    const i = worldInput();
    const m = { t: 'in', l: i.l, r: i.r, rh: i.rh, sc: cnt.sc, rc: cnt.rc, jc: cnt.jc };
    const str = JSON.stringify(m);
    if (str !== lastSent) { ws.send(str); lastSent = str; }
  }
  function toMenu() {
    mode = 'menu'; if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    $('menu').style.display = 'flex'; $('over').style.display = 'none';
  }

  $('btnCpu').onclick = startCpu;
  $('btnCreate').onclick = () => connect({ t: 'create', name: $('name').value.trim() || '방장팀' });
  $('btnJoin').onclick = () => connect({ t: 'join', code: $('code').value.trim(), name: $('name').value.trim() || '도전팀' });
  $('btnAgain').onclick = () => {
    if (mode === 'cpu') startCpu();
    else if (ws) { ws.send(JSON.stringify({ t: 'rematch' })); $('over').style.display = 'none'; }
  };
  $('btnMenu').onclick = toMenu;
  if (STANDALONE) { $('online').innerHTML = '<div class="sub">온라인 대전은 라즈베리파이 서버 주소로 접속하면 열립니다.</div>'; }

  // ---------- 효과 ----------
  let info = '', infoAt = 0, flash = null;
  const trail = [];
  function handleEvents(evs) {
    for (const e of evs || []) {
      if (e === 'spike') flash = { t: performance.now(), text: '스파이크!' };
      else if (e === 'block') flash = { t: performance.now(), text: '블로킹!' };
    }
  }

  // ---------- 그리기 ----------
  const TEAM = [
    { jersey: '#2f6fdc', dark: '#1b3f85', setter: '#f2c230' },
    { jersey: '#d9334a', dark: '#7d1a28', setter: '#38c98a' },
  ];
  const POSES = {
    run:   { hip: [0, 78], sh: [4, 128], head: [6, 147], kA: [8, 40], fA: [10, 0], kB: [-6, 40], fB: [-10, 0], eA: [14, 104], hA: [22, 84], eB: [-6, 104], hB: [4, 82] },
    recv:  { hip: [-10, 55], sh: [8, 100], head: [16, 118], kA: [18, 35], fA: [24, 0], kB: [-24, 30], fB: [-28, 0], eA: [26, 78], hA: [42, 62], eB: [24, 80], hB: [40, 64] },
    charge:{ hip: [0, 55], sh: [2, 102], head: [4, 121], kA: [14, 30], fA: [16, 0], kB: [-12, 30], fB: [-14, 0], eA: [14, 122], hA: [16, 142], eB: [4, 122], hB: [6, 142] },
    block: { hip: [0, 80], sh: [0, 130], head: [2, 149], kA: [4, 40], fA: [2, 0], kB: [-4, 40], fB: [-6, 2], eA: [8, 162], hA: [12, 194], eB: [-4, 162], hB: [0, 194] },
    jump:  { hip: [0, 80], sh: [-4, 128], head: [-2, 147], kA: [10, 45], fA: [-6, 18], kB: [-6, 42], fB: [-20, 22], eA: [-16, 150], hA: [-8, 180], eB: [16, 140], hB: [28, 160] },
    swing: { hip: [0, 80], sh: [2, 128], head: [4, 147], kA: [10, 45], fA: [-6, 18], kB: [-6, 42], fB: [-20, 22], eA: [12, 160], hA: [28, 186], eB: [-4, 110], hB: [6, 92] },
    slide: { hip: [-40, 22], sh: [12, 26], head: [32, 30], kA: [-70, 14], fA: [-100, 8], kB: [-66, 22], fB: [-96, 26], eA: [40, 16], hA: [64, 12], eB: [38, 20], hB: [62, 18] },
    down:  { hip: [0, 50], sh: [6, 96], head: [10, 114], kA: [16, 28], fA: [18, 0], kB: [-14, 26], fB: [-16, 0], eA: [16, 72], hA: [22, 56], eB: [2, 74], hB: [8, 56] },
  };
  const SX = (x) => cx + (x * mir() - camX) * s;
  const SY = (y) => floorY - y * s;

  function line(a, b, w, col) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }

  const lastX = new Map();
  function drawPlayer(pp, idx, ctrl, now) {
    const [x, y, st, blk, spk, chg, sdir, spiked] = pp;
    const side = idx < 3 ? -1 : 1, role = idx % 3, R = ROLES[role], team = TEAM[idx < 3 ? 0 : 1];
    const fx = SX(x), fy = SY(y);
    const screenLeft = x * mir() < 0;
    let f = screenLeft ? 1 : -1;
    let pose = 'run';
    if (st === 'recv') pose = 'recv';
    else if (st === 'blockCharge') pose = 'charge';
    else if (st === 'air') pose = blk ? 'block' : (spk || spiked) ? 'swing' : 'jump';
    else if (st === 'slide') { pose = 'slide'; f = sdir * mir(); }
    else if (st === 'down' || st === 'land') pose = 'down';
    const P = POSES[pose];
    const moving = pose === 'run' && Math.abs((lastX.get(idx) ?? x) - x) > 0.5;
    lastX.set(idx, x);
    const sw = moving ? Math.sin(now / 70) * 12 : 0;
    const k = s * R.tall;
    const T = (pt, dx = 0) => [fx + (pt[0] + dx) * f * k, fy - pt[1] * k];
    const skin = '#f3c9a6', shorts = '#20202e';
    const jersey = role === 2 ? team.setter : team.jersey;
    const lw = Math.max(3, 11 * k);
    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(fx, floorY + 4, 34 * k, 7 * k, 0, 0, Math.PI * 2); ctx.fill();
    // 조작 표시(바닥 링)
    if (ctrl) {
      ctx.strokeStyle = 'rgba(255,230,90,.9)'; ctx.lineWidth = Math.max(2, 4 * s);
      ctx.beginPath(); ctx.ellipse(fx, floorY + 4, 46 * k, 11 * k, 0, 0, Math.PI * 2); ctx.stroke();
    }
    // 뒷다리·뒷팔
    line(T(P.hip), T(P.kB, -sw), lw, skin); line(T(P.kB, -sw), T(P.fB, -sw * 1.5), lw, skin);
    line(T(P.sh), T(P.eB), lw * 0.85, skin); line(T(P.eB), T(P.hB), lw * 0.8, skin);
    // 몸통
    line(T(P.hip), T(P.sh), lw * 2.3, jersey);
    ctx.fillStyle = shorts; const hp = T(P.hip);
    ctx.beginPath(); ctx.arc(hp[0], hp[1], lw * 1.25, 0, Math.PI * 2); ctx.fill();
    // 앞다리
    line(T(P.hip), T(P.kA, sw), lw, skin); line(T(P.kA, sw), T(P.fA, sw * 1.5), lw, skin);
    for (const ft of [T(P.fA, sw * 1.5), T(P.fB, -sw * 1.5)]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ft[0], ft[1], lw * 0.65, 0, Math.PI * 2); ctx.fill(); }
    // 머리
    const hd = T(P.head), hr = 15 * k;
    ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(hd[0], hd[1], hr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2a1a12'; ctx.beginPath(); ctx.arc(hd[0] - f * 2 * k, hd[1] - 2 * k, hr * 1.02, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
    // 앞팔
    line(T(P.sh), T(P.eA), lw * 0.85, skin); line(T(P.eA), T(P.hA), lw * 0.8, skin);
    // 블로킹 충전 게이지
    if (pose === 'charge') {
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(fx - 30 * k, fy - 175 * k, 60 * k, 7 * k);
      ctx.fillStyle = '#ffd34d'; ctx.fillRect(fx - 30 * k, fy - 175 * k, 60 * k * Math.min(1, chg / 50), 7 * k);
    }
    // 머리 위 표시
    if (ctrl && side === mySide) {
      const ay = fy - 185 * k - 10;
      ctx.fillStyle = '#ffe14d';
      ctx.beginPath(); ctx.moveTo(fx - 9, ay - 12); ctx.lineTo(fx + 9, ay - 12); ctx.lineTo(fx, ay); ctx.fill();
    }
    // 이름
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.max(11, 26 * s)}px sans-serif`;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(V.NAMES[idx < 3 ? 0 : 1][role], fx + 1, floorY + 36 * s + 13);
    ctx.fillStyle = '#fff'; ctx.fillText(V.NAMES[idx < 3 ? 0 : 1][role], fx, floorY + 36 * s + 12);
    ctx.font = `600 ${Math.max(9, 18 * s)}px sans-serif`;
    ctx.fillStyle = role === 2 ? team.setter : 'rgba(255,255,255,.75)';
    ctx.fillText(R.key, fx, floorY + 60 * s + 16);
  }

  function drawNet() {
    const x = SX(0);
    const top = SY(C.NET_H), bandTop = SY(C.NET_H - 80);
    ctx.fillStyle = '#2b62c9'; ctx.fillRect(x - 12 * s, SY(110), 24 * s, 110 * s);
    ctx.fillStyle = '#8a8f99'; ctx.fillRect(x - 5 * s, SY(C.NET_H + 30), 10 * s, (C.NET_H - 80) * s);
    ctx.fillStyle = 'rgba(20,20,40,.75)'; ctx.fillRect(x - 9 * s, top, 18 * s, bandTop - top);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
    for (let yy = top; yy < bandTop; yy += 8 * s + 2) { ctx.beginPath(); ctx.moveTo(x - 9 * s, yy); ctx.lineTo(x + 9 * s, yy); ctx.stroke(); }
    ctx.fillStyle = '#fff'; ctx.fillRect(x - 10 * s, top - 4 * s, 20 * s, 8 * s);
    ctx.fillStyle = '#e04040'; ctx.fillRect(x - 2 * s, SY(C.NET_H + 110), 4 * s, 110 * s);
  }

  function drawBall(bx, by, spiked) {
    const x = SX(bx), y = SY(by), r = Math.max(5, C.BR * 1.3 * s);
    // 바닥 그림자
    const sh = Math.max(0.2, 1 - by / 700);
    ctx.fillStyle = `rgba(0,0,0,${0.3 * sh})`;
    ctx.beginPath(); ctx.ellipse(x, floorY + 4, r * 1.3 * sh, r * 0.35 * sh, 0, 0, Math.PI * 2); ctx.fill();
    // 궤적
    trail.push([x, y]); if (trail.length > 14) trail.shift();
    for (let i = 1; i < trail.length; i++) {
      const a = i / trail.length;
      ctx.strokeStyle = spiked ? `rgba(255,70,170,${a * 0.8})` : `rgba(255,255,255,${a * 0.35})`;
      ctx.lineWidth = r * 1.4 * a; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(trail[i][0], trail[i][1]); ctx.stroke();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#f2c230'; ctx.fillRect(x - r, y - r * 0.15, r * 2, r * 0.5);
    ctx.fillStyle = '#2f6fdc'; ctx.fillRect(x - r, y + r * 0.35, r * 2, r * 0.4);
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  }

  function drawHud(v) {
    const L = mySide === 1 ? 1 : 0, Rr = 1 - L;
    const bw = Math.min(W * 0.62, 640), bh = 44, x0 = cx - bw / 2, y0 = 10;
    ctx.fillStyle = 'rgba(15,10,8,.85)';
    ctx.beginPath(); ctx.roundRect(x0, y0, bw, bh, 12); ctx.fill();
    ctx.fillStyle = '#ffd33d';
    ctx.beginPath(); ctx.roundRect(cx - 38, y0 - 4, 76, bh + 8, 10); ctx.fill();
    ctx.fillStyle = '#2b190d'; ctx.font = '900 22px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('VS', cx, y0 + 30);
    ctx.font = '700 15px sans-serif'; ctx.fillStyle = '#fff';
    ctx.textAlign = 'right'; ctx.fillText(v.tn[L], cx - 96, y0 + 28);
    ctx.textAlign = 'left'; ctx.fillText(v.tn[Rr], cx + 96, y0 + 28);
    ctx.font = '900 24px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = TEAM[L].jersey === TEAM[0].jersey ? '#8fb6ff' : '#ff8d9c';
    ctx.fillText(v.sc[L], cx - 62, y0 + 31);
    ctx.fillStyle = TEAM[Rr].jersey === TEAM[0].jersey ? '#8fb6ff' : '#ff8d9c';
    ctx.fillText(v.sc[Rr], cx + 62, y0 + 31);
    // 서브권 표시
    const servLeft = (v.ss === -1) === (L === 0);
    ctx.fillStyle = '#ffd33d';
    ctx.beginPath(); ctx.arc(servLeft ? x0 + 14 : x0 + bw - 14, y0 + bh / 2, 5, 0, Math.PI * 2); ctx.fill();
    // 터치 수
    ctx.font = '600 12px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.7)';
    ctx.fillText(`터치 ${v.tc[L]}`, cx - 62, y0 + bh + 16);
    ctx.fillText(`터치 ${v.tc[Rr]}`, cx + 62, y0 + bh + 16);
  }

  function centerText(text, size, col, yy) {
    ctx.font = `900 ${size}px sans-serif`; ctx.textAlign = 'center';
    ctx.lineWidth = size / 6; ctx.strokeStyle = 'rgba(0,0,0,.6)';
    ctx.strokeText(text, cx, yy); ctx.fillStyle = col; ctx.fillText(text, cx, yy);
  }

  const lerp = (a, b, t) => a + (b - a) * t;
  function render(now) {
    ctx.drawImage(bg, 0, 0, W, H);
    if (!view) return;
    let v = view;
    if (mode === 'online' && prevView && prevView !== view) {
      const span = Math.max(16, viewAt - prevAt);
      const a = Math.min(1, (now - viewAt) / span);
      v = Object.assign({}, view, {
        b: [lerp(prevView.b[0], view.b[0], a), lerp(prevView.b[1], view.b[1], a), view.b[2]],
        p: view.p.map((p, i) => { const q = prevView.p[i]; return [lerp(q[0], p[0], a), lerp(q[1], p[1], a)].concat(p.slice(2)); }),
      });
    }
    const lim = Math.max(0, 1150 - W / (2 * s));
    const tgt = Math.max(-lim, Math.min(lim, v.b[0] * mir() * 0.6));
    camX += (tgt - camX) * 0.08;
    drawWorldBg();
    drawNet();
    for (let i = 0; i < 6; i++) {
      const side = i < 3 ? -1 : 1, k = side < 0 ? 0 : 1;
      const isCtrl = (v.st === 'serve' && v.srv === i) || (v.st !== 'serve' && v.ctrl[k] === i % 3) ||
                     (v.st === 'serve' && v.srv < 0 && false);
      drawPlayer(v.p[i], i, isCtrl && i % 3 !== 2, now);
    }
    drawBall(v.b[0], v.b[1], v.b[2]);
    drawHud(v);
    if (v.st === 'point') centerText(v.msg, Math.max(28, 70 * s), '#ffe14d', H * 0.42);
    if (v.st === 'serve' && v.srv >= 0) {
      const sv = v.srv, side = sv < 3 ? -1 : 1;
      if (side === mySide && sv % 3 !== 2) centerText('점프 버튼으로 서브', Math.max(18, 40 * s), '#fff', H * 0.42);
    }
    if (flash && now - flash.t < 700) centerText(flash.text, Math.max(22, 56 * s), '#ff6fc8', H * 0.33);
    if (info && (mode === 'online') && (now - infoAt < 4000 || info.startsWith('방 번호'))) {
      ctx.font = '600 14px sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd36b';
      ctx.fillText(info, 14, H - 10);
    }
    updateButtons(v);
    if (v.st === 'over' && $('over').style.display === 'none' && mode !== 'menu') {
      const won = v.w === mySide;
      $('overTitle').textContent = won ? '🏆 승리!' : '패배';
      const L = mySide === 1 ? 1 : 0;
      $('overScore').textContent = `${v.tn[L]} ${v.sc[L]} : ${v.sc[1 - L]} ${v.tn[1 - L]}`;
      $('over').style.display = 'flex';
    }
  }

  let lastLabels = '';
  function updateButtons(v) {
    const k = mySide < 0 ? 0 : 1;
    let pIdx = k * 3 + v.ctrl[k];
    const serving = v.st === 'serve' && v.srv >= 0 && (v.srv < 3 ? -1 : 1) === mySide && v.srv % 3 !== 2;
    if (serving) pIdx = v.srv;
    const p = v.p[pIdx];
    const near = Math.abs(p[0]) < C.NEAR_NET && p[1] < 1;
    const recvL = (p[2] === 'blockCharge' || (near && p[2] === 'run')) ? '블로킹' : '리시브';
    const jumpL = serving ? '서브' : (p[2] === 'air' && !p[3] && !p[7]) ? '스파이크' : '점프';
    const key = recvL + jumpL;
    if (key === lastLabels) return;
    lastLabels = key;
    $('bRecv').querySelector('.lb').textContent = recvL;
    $('bRecv').querySelector('.ic').textContent = recvL === '블로킹' ? '✋' : '🙌';
    $('bRecv').classList.toggle('alt', recvL === '블로킹');
    $('bJump').querySelector('.lb').textContent = jumpL;
    $('bJump').querySelector('.ic').textContent = jumpL === '스파이크' ? '💥' : jumpL === '서브' ? '🏐' : '⤴';
    $('bJump').classList.toggle('alt', jumpL === '스파이크');
  }

  // ---------- 루프 ----------
  let acc = 0, last = performance.now();
  const DT = 1 / 60;
  function frame(now) {
    if (mode === 'cpu' && game) {
      acc += Math.min(0.1, (now - last) / 1000);
      while (acc >= DT) {
        V.step(game, [takeLocalInput(), V.aiInput(game, 1)], DT);
        handleEvents(game.events.map((e) => e.type));
        acc -= DT;
      }
      view = V.snapshot(game);
    }
    last = now;
    render(now);
    requestAnimationFrame(frame);
  }

  resize();
  // 메뉴 뒤 배경용 데모(CPU 대 CPU)
  const demo = V.createGame({ teamNames: ['', ''] });
  setInterval(() => {
    if (mode !== 'menu') return;
    for (let i = 0; i < 2; i++) V.step(demo, [V.aiInput(demo, -1), V.aiInput(demo, 1)], DT);
    if (demo.state === 'over') Object.assign(demo, V.createGame({ teamNames: ['', ''] }));
    view = V.snapshot(demo);
  }, 33);
  requestAnimationFrame(frame);
})();
