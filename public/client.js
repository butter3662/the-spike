// VOLLEY ACE v2 — 화면·입력·네트워크·효과음
(() => {
  'use strict';
  const V = window.VolleyCore, C = V.C, ROLES = V.ROLES;
  const $ = (id) => document.getElementById(id);
  const cv = $('cv'); let ctx = cv.getContext('2d');
  const STANDALONE = !!window.STANDALONE;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------- 화면·카메라 ----------
  var ctrl = null, applyCtrl = null; // 조작 설정(아래 '입력'에서 채움)
  const VIEW_H = 6.0; // 항상 보여야 하는 높이(m)
  const skR = () => Math.max(24, Math.min(40, H * 0.042)); // 스킬 버튼 반지름
  const WIDE_HV = 10.9; // 멀리 볼 때 화면 가운데에서 끝까지(m)
  let sN = 1, sW = 1, wideOn = false, wallK = 1; // sN 평소 배율, sW 멀리 볼 때 배율, wallK 벽 폭 비율(두 벽의 무늬 자리를 맞춤)
  let W, H, s, ds, cx, floorY, dpr, wallCv, camX = 0, shake = 0, rotated = false, hudTop = 0, hq = true, showDiag = true, slowPc = false;
  const gx = (e) => (rotated ? e.clientY : e.clientX); // 돌린 화면에서 게임 가로 좌표
  function resize() {
    // 세로로 들고 있으면 화면 전체를 90도 돌려서 항상 가로로 보이게
    const vv = window.visualViewport;
    let vw0 = Math.max(innerWidth, vv ? Math.round(vv.width) : 0), vh0 = Math.max(innerHeight, document.documentElement.clientHeight, vv ? Math.round(vv.height) : 0);
    // 홈 화면 앱(전체 화면)이면 실제 화면 크기까지 꽉 채움(아래쪽 검은 띠 방지)
    const standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    if (standalone && screen && screen.width) { const sw = screen.width, sh = screen.height; if (vh0 > vw0) { vw0 = Math.max(vw0, Math.min(sw, sh)); vh0 = Math.max(vh0, Math.max(sw, sh)); } }
    rotated = vh0 > vw0;
    // 노치·상태바·홈 바 영역(기기 기준)을 재서 게임 화면을 그 안쪽으로
    const probe = document.getElementById('safeProbe');
    const ins = probe ? getComputedStyle(probe) : null;
    const iT = ins ? parseFloat(ins.paddingTop) || 0 : 0, iB = ins ? parseFloat(ins.paddingBottom) || 0 : 0;
    const iL = ins ? parseFloat(ins.paddingLeft) || 0 : 0, iR = ins ? parseFloat(ins.paddingRight) || 0 : 0;
    // 노치·다이나믹 아일랜드·홈 바·상태바 자리(투명하게 비치는 곳)에는 게임을 두지 않음: 그 안쪽 사각형에만 그림
    if (rotated) { W = vh0 - iT - iB; H = vw0 - iL - iR; } // 세로 폰을 돌려 볼 때: 위(아일랜드)·아래(홈 바) 빼고
    else {
      const app0 = document.getElementById('app');
      if (app0) { app0.style.cssText = `left:${iL}px;right:${iR}px;top:${iT}px;bottom:${iB}px;width:auto;height:auto;transform:translateZ(0)`; }
      W = app0 ? app0.clientWidth || (vw0 - iL - iR) : vw0 - iL - iR; H = app0 ? app0.clientHeight || (vh0 - iT - iB) : vh0 - iT - iB;
    }
    hudTop = 0; // 게임 화면이 이미 안전 영역 안이라 따로 내릴 필요 없음
    const app = document.getElementById('app');
    if (app) {
      if (rotated) app.style.cssText = `left:${iL}px;top:${iT}px;right:auto;bottom:auto;width:${W}px;height:${H}px;transform:rotate(90deg) translate(0, -100%)`;
      app.classList.toggle('rot', rotated);
      app.classList.toggle('short', H < 560);
      const st = document.documentElement.style;
      st.setProperty('--gw', W + 'px'); st.setProperty('--gh', H + 'px');
      st.setProperty('--u', H / 100 + 'px'); st.setProperty('--v', W / 100 + 'px');
      st.setProperty('--st', hudTop + 'px'); // 상태바 높이(메뉴 위쪽 띄우기)
    }
    { // 고화질: 아이폰(3배 화면)도 선명하게. 1배 화면(보통 PC 모니터)은 2배로 그린 뒤 줄여서 계단현상을 없앰(4K 넓이까지만, 느린 기기면 자동으로 원래 배율)
      const nat = window.devicePixelRatio || 1, ss = hq && !slowPc && nat < 2 ? Math.max(nat, Math.min(2, Math.sqrt(8.3e6 / (W * H)))) : nat; dpr = Math.min(hq ? 3 : 1.5, ss); }
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    floorY = H * 0.75;
    s = Math.min(W / 13.5, (floorY - 34) / (VIEW_H + C.BR * 1.7)); // px / m: 화면 비율이 어떻든 높이 VIEW_H(6.0m)에 뜬 공이 점수판(위 34px) 아래로 통째로 보이게
    ds = s * 0.16;                              // 깊이 1 m 당 화면 y
    sN = s; sW = Math.min(s, W / (2 * WIDE_HV)); wideOn = false;
    cx = W / 2;
    buildWall();
    if (applyCtrl) applyCtrl();
  }
  addEventListener('resize', resize);
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  // 앱을 닫았다 다시 열거나 화면을 돌리면 iOS가 잠깐 옛 화면 크기를 알려줘서(그때 맞춰 그리면 화면이 크게 확대돼 잘림)
  // 몇 번 다시 재고, 0.5초마다 화면 크기가 바뀌었는지 확인해서 다시 맞춤
  const reSize = () => { for (const t of [60, 250, 600, 1200, 2000]) setTimeout(resize, t); };
  for (const ev of ['orientationchange', 'pageshow', 'focus']) addEventListener(ev, reSize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reSize(); });
  let sizeKey = '';
  setInterval(() => {
    const vv = window.visualViewport, ap = document.getElementById('app');
    const k = [innerWidth, innerHeight, vv ? Math.round(vv.width) : 0, vv ? Math.round(vv.height) : 0, document.documentElement.clientHeight, screen.width, screen.height, ap && !rotated ? ap.clientWidth + 'x' + ap.clientHeight : ''].join(',');
    if (k !== sizeKey) { if (sizeKey) resize(); sizeKey = k; }
  }, 500);

  let mySide = -1, zoomK = 1, tilt = 0;
  // 서브 때 멀리서 보기: 코트 전체(끝에서 끝 + 서버)가 들어오는 배율 sW로 벽을 하나 더 만들어 두고, 멀리 볼 때만 그 배율로 그림(배율 1보다 작게 줄여 그리면 화면 가장자리가 비므로)
  let wzoom = 1, svWide = false, svSide = -1, svCam = 0, svBack = 0, wallV = [null, null];
  const saveWall = () => ({ cv: wallCv, bd: wallBoards, tc: wallTorch, ex: WALL_EXT, id: wallId });
  function useWide(on) { if (on === wideOn || !wallV[on ? 1 : 0]) return; wideOn = on; const q = wallV[on ? 1 : 0]; s = on ? sW : sN; ds = s * 0.16; wallCv = q.cv; wallBoards = q.bd; wallTorch = q.tc; WALL_EXT = q.ex; wallId = q.id; }
  const mir = () => (mySide === 1 ? -1 : 1);
  // 세계 좌표(x, 높이 y, 깊이 z: +가 화면 앞쪽) → 화면
  const kz = () => 1; // 선수·공은 2D
  const SX = (x, z = 0) => cx + (x * mir() - camX) * s * kz(z);
  // 경기 중 카메라: 우리 진영(CAM_X)에 서서 고개만 돌림 — 원근(네트 기울기·바닥 선·벽)은 늘 그 자리에서 본 그대로이고, 보는 곳(camX)만 좌우로 바뀜. camO가 null이면(이야기 장면 등) 전처럼 카메라가 직접 움직임
  const CAM_X = -1.7; let camO = null; const eyeX = () => (camO == null ? camX : camO);
  let camF = 0, camQ = 0; // 카메라의 정밀한 위치 · 화면 픽셀에 맞춘 위치
  let wideScale = 1; // 멀리 보기에서 돌아오는 동안 덧붙는 확대
  let camYp = 0; // 카메라 위아래(공이 높이 뜨면 위로): 화면 px
  const SY = (y, z = 0) => floorY + camYp + z * ds - y * s * kz(z);

  // ---------- 배경(벽) ----------
  // 체육관 벽(원작 구도): 위에서부터 빨간 좌석 관중석 → 노란 난간·회색 발코니 → 나무 벽(문·현수막·전광판) → 흰·파란 광고판
  // 카메라가 공을 따라 위로 올라가도 보이게 위쪽(EXT)을 더 그려 둠
  let WALL_EXT = 0, wallBoards = [], wallId = 0;
  // 경기장 종류: 'gym'(체육관) · 'tower:층'(심연의 탑)
  let arena = 'gym', wallTorch = [];
  const inTower = () => arena.startsWith('tower'), school = () => (arena.startsWith('gym:') ? arena.slice(4) : ''); // 'gym:학교 이름'이면 그 학교 체육관(schools.js)
  const scene = () => SCENES.has(arena); // 'forest'(아레나) · 'raid:보스'(레이드): scenes.js
  function setArena(a) { if (arena === a) return; arena = a; if (wallCv) buildWall(); }
  // 심연의 탑: 어두운 피사의 사탑 안쪽. 1층 큰 아치 + 위층 기둥 회랑
  // 두 벽 그림(평소·멀리 볼 때)을 같은 높이 기준으로 그림: 평소 그림은 멀리 볼 때 그림의 아래쪽을 확대한 것과 똑같아서, 서브 뒤 확대가 끝날 때 배경이 안 튐
  let wallOff = 0; // 평소 그림에서 위로 잘려 나간 높이(px, 음수)
  const wallT = (sc) => Math.round(floorY - 5.5 * 0.16 * sc + 2) + Math.round(H * 0.2), wallRef = (T0) => { const T = sW < sN * 0.995 ? Math.max(T0, Math.round(wallT(sW) * s / sW)) : T0; wallOff = T0 - T; return T; };
  function buildTower() {
    const u = s * 0.75, base = Math.round(floorY - 5.5 * ds + 2), EXT = WALL_EXT = Math.round(H * 0.2), wpx = Math.ceil(29 * u + W * wallK), T0 = base + EXT, T = wallRef(T0);
    const wr = wallRes(wpx, T0); wallCv = document.createElement('canvas'); wallCv.width = Math.round(wpx * wr); wallCv.height = Math.round(T0 * wr); wallCv.w = wpx; wallCv.h = T0; wallBoards = []; wallTorch = [];
    const b = wallCv.getContext('2d'); b.setTransform(wr, 0, 0, wr, 0, wallOff * wr);
    let seed = 77; const rr = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const X0 = wpx / 2, eye = T - u * 1.1, HB = -1.1, RM = 12.5, A = (m) => m / RM, AE = (wpx / 2 / u + 2) / RM; // A: 벽 둘레 m → 각도, AE: 그릴 끝
    // 벽 위의 점(둘레 각도 a, 높이 h m, 뒤로 들어간 깊이 dp) → 그림 좌표. 둥글게 휘면 가운데가 파인 것처럼 보여서 평평하게 폄
    const M = (a, h, dp = 0) => [X0 + a * RM * u, eye - h * u * (1 - dp * 0.3)];
    const path = (pts) => { b.beginPath(); pts.forEach((q, i) => (i ? b.lineTo(q[0], q[1]) : b.moveTo(q[0], q[1]))); b.closePath(); };
    const fill = (pts, c) => { path(pts); b.fillStyle = c; b.fill(); };
    const band = (h0, h1, c, dp = 0) => { const p = []; p.push(M(-AE, h0, dp), M(AE, h0, dp), M(AE, h1, dp), M(-AE, h1, dp)); fill(p, c); };
    const arch = (a, w, h0, hs, dp = 0) => { const p = [M(a - A(w), h0, dp), M(a - A(w), hs, dp)]; for (let i = 1; i < 14; i++) { const t = Math.PI * (1 - i / 14); p.push(M(a + A(w) * Math.cos(t), hs + w * Math.sin(t), dp)); } p.push(M(a + A(w), hs, dp), M(a + A(w), h0, dp)); return p; };
    const line = (pts, c, w) => { b.beginPath(); pts.forEach((q, i) => (i ? b.lineTo(q[0], q[1]) : b.moveTo(q[0], q[1]))); b.strokeStyle = c; b.lineWidth = w; b.stroke(); };
    b.fillStyle = '#14161f'; b.fillRect(0, 0, wpx, T);
    // 돌 벽돌(한 장씩 밝기 조금 다르게)
    for (let h = HB, row = 0; h < 13; h += 0.46, row++) for (let a = -Math.ceil(AE / A(1.1)) * A(1.1) + (row % 2) * A(0.55); a < AE; a += A(1.1)) {
      const k = 0.82 + rr() * 0.3, g = A(0.02), dk = Math.max(0.45, 1 - Math.max(0, h) * 0.06);
      fill([M(a + g, h + 0.02), M(a + A(1.1) - g, h + 0.02), M(a + A(1.1) - g, h + 0.44), M(a + g, h + 0.44)], `rgb(${Math.round(74 * k * dk)},${Math.round(76 * k * dk)},${Math.round(90 * k * dk)})`);
    }
    // 돌림띠(층 사이)
    const cornice = (h) => { band(h - 0.1, h, 'rgba(0,0,0,.55)'); band(h, h + 0.16, '#7d7f8e'); band(h + 0.16, h + 0.3, '#9a9aa6'); band(h + 0.3, h + 0.34, '#b9b7bd'); };
    // 1층: 막힌 큰 아치(안쪽에 피사의 사탑처럼 마름모 무늬)와 기둥. 가운데는 층수가 새겨진 나무 문
    const step = A(3.1), h1 = 3.25, hs1 = 1.35;
    for (let i = -9; i <= 9; i++) {
      const a = i * step, out = arch(a, 1.12, HB, hs1), inn = arch(a, 0.94, HB, hs1);
      fill(out, '#8a8996'); fill(inn, '#1d1f2b');
      const gd = b.createLinearGradient(0, M(a, hs1 + 1)[1], 0, M(a, HB)[1]); gd.addColorStop(0, 'rgba(8,9,16,.75)'); gd.addColorStop(1, 'rgba(60,58,70,.55)'); path(inn); b.fillStyle = gd; b.fill();
      line(out, 'rgba(0,0,0,.5)', Math.max(1, u * 0.03));
      for (let q = 1; q < 9; q++) { const t = Math.PI * q / 9; line([M(a + A(0.94) * Math.cos(t), hs1 + 0.94 * Math.sin(t)), M(a + A(1.12) * Math.cos(t), hs1 + 1.12 * Math.sin(t))], 'rgba(0,0,0,.35)', 1); } // 아치 돌 이음매
      if (i === 0) {
        fill(arch(a, 0.8, HB, hs1 - 0.12), '#33231a'); for (let q = -3; q <= 3; q++) line([M(a + A(q * 0.22), HB), M(a + A(q * 0.22), hs1 + 0.5)], 'rgba(0,0,0,.5)', Math.max(1, u * 0.025));
        for (const h of [-0.5, 0.75]) line([M(a - A(0.78), h), M(a + A(0.78), h)], '#15161c', u * 0.09);
        b.strokeStyle = '#8f8f98'; b.lineWidth = u * 0.035; const rg = M(a + A(0.4), 0.15); b.beginPath(); b.arc(rg[0], rg[1], u * 0.1, 0, TAU); b.stroke();
      } else {
        for (const [w, c] of [[0.42, '#77757f'], [0.3, '#2a2b38'], [0.16, '#8a7a5c']]) fill([M(a, hs1 + 0.1 + w), M(a + A(w), hs1 + 0.1), M(a, hs1 + 0.1 - w), M(a - A(w), hs1 + 0.1)], c);
      }
      // 반기둥
      const c = a + step / 2, cw = 0.17, c0 = M(c - A(cw), 0), c1 = M(c + A(cw), 0), cg = b.createLinearGradient(c0[0], 0, c1[0], 0); cg.addColorStop(0, '#4a4b58'); cg.addColorStop(0.4, '#a5a3ab'); cg.addColorStop(1, '#3a3b47');
      fill([M(c - A(cw), HB), M(c + A(cw), HB), M(c + A(cw), 2.7), M(c - A(cw), 2.7)], cg);
      for (const [h, w] of [[2.55, 0.24], [2.7, 0.3], [HB, 0.28]]) fill([M(c - A(w), h), M(c + A(w), h), M(c + A(w), h + 0.15), M(c - A(w), h + 0.15)], '#96949e');
      if ((i & 1) === 0) { const q = M(c, 1.25), z = 1; b.fillStyle = '#1b1a20'; b.fillRect(q[0] - u * 0.05 * z, q[1], u * 0.1 * z, u * 0.5 * z); b.beginPath(); b.moveTo(q[0] - u * 0.17 * z, q[1]); b.lineTo(q[0] + u * 0.17 * z, q[1]); b.lineTo(q[0] + u * 0.08 * z, q[1] + u * 0.2 * z); b.lineTo(q[0] - u * 0.08 * z, q[1] + u * 0.2 * z); b.closePath(); b.fill(); wallTorch.push({ x: q[0], y: q[1], u: u * z, p: rr() * 9 }); }
    }
    // 위층들: 가는 기둥이 늘어선 회랑(기둥 뒤는 어둡고, 군데군데 밤하늘이 보이는 창)
    for (let f = 0; f < 4; f++) {
      const h0 = h1 + 0.34 + f * 2.75, hs = h0 + 1.45, st2 = A(1.55), dim = 1 - f * 0.12;
      cornice(h0 - 0.34);
      for (let i = -17; i <= 17; i++) {
        const a = i * st2, inn = arch(a, 0.6, h0, hs);
        fill(arch(a, 0.74, h0, hs), `rgb(${Math.round(112 * dim)},${Math.round(112 * dim)},${Math.round(126 * dim)})`); fill(inn, '#0b0c14');
        const win = (i + f * 2) % 4 === 0;
        b.save(); path(inn); b.clip();
        if (win) { // 안쪽 벽의 창: 밤하늘과 별
          const wi = arch(a, 0.3, h0 + 0.35, hs - 0.1, 0.12), g0 = M(a, hs + 0.3, 0.12), g9 = M(a, h0 + 0.3, 0.12), sk = b.createLinearGradient(0, g0[1], 0, g9[1]); sk.addColorStop(0, '#1d3568'); sk.addColorStop(1, '#6f93cf'); fill(wi, sk);
          b.fillStyle = '#e8f0ff'; for (let q = 0; q < 5; q++) { const z = M(a + A((rr() - 0.5) * 0.5), h0 + 0.5 + rr(), 0.12); b.fillRect(z[0], z[1], 1.5, 1.5); }
          const gl = M(a, h0 + 1, 0.12), rg = b.createRadialGradient(gl[0], gl[1], 0, gl[0], gl[1], u * 1.1); rg.addColorStop(0, 'rgba(120,160,230,.4)'); rg.addColorStop(1, 'rgba(120,160,230,0)'); b.fillStyle = rg; b.fillRect(gl[0] - u * 2, gl[1] - u * 2, u * 4, u * 4);
        }
        b.restore();
        const c = a + st2 / 2, cw = 0.085, c0 = M(c - A(cw), h0), c1 = M(c + A(cw), h0), cg = b.createLinearGradient(c0[0], 0, c1[0], 0); cg.addColorStop(0, '#4d4e5c'); cg.addColorStop(0.45, '#b2b1ba'); cg.addColorStop(1, '#3d3e4b');
        fill([M(c - A(cw), h0), M(c + A(cw), h0), M(c + A(cw), hs), M(c - A(cw), hs)], cg);
        for (const h of [h0, hs - 0.06]) fill([M(c - A(0.15), h), M(c + A(0.15), h), M(c + A(0.15), h + 0.14), M(c - A(0.15), h + 0.14)], '#a5a4ae');
      }
    }
    // 문 위에 새긴 층수
    { const q = M(0, 2.78); b.save(); b.fillStyle = '#17181f'; b.fillRect(q[0] - u * 0.75, q[1] - u * 0.27, u * 1.5, u * 0.54); b.strokeStyle = '#a98f58'; b.lineWidth = Math.max(1, u * 0.035); b.strokeRect(q[0] - u * 0.75, q[1] - u * 0.27, u * 1.5, u * 0.54); b.fillStyle = '#e6c983'; b.font = `800 ${u * 0.38}px serif`; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText(`${arena.split(':')[1] || 1}층`, q[0], q[1] + u * 0.02); b.restore(); }
    softenWall();
    // 어둠(위·양옆) → 횃불 빛 → 위에서 비스듬히 드는 달빛
    b.setTransform(wr, 0, 0, wr, 0, wallOff * wr);
    const dk = b.createLinearGradient(0, 0, 0, T); dk.addColorStop(0, 'rgba(5,6,14,.6)'); dk.addColorStop(0.55, 'rgba(8,9,18,.3)'); dk.addColorStop(1, 'rgba(8,9,18,.18)'); b.fillStyle = dk; b.fillRect(0, 0, wpx, T);
    b.globalCompositeOperation = 'overlay';
    for (const t of wallTorch) { const rg = b.createRadialGradient(t.x, t.y - t.u * 0.2, 0, t.x, t.y - t.u * 0.2, t.u * 3.2); rg.addColorStop(0, 'rgba(255,170,80,.95)'); rg.addColorStop(1, 'rgba(255,140,60,0)'); b.fillStyle = rg; b.fillRect(t.x - t.u * 3.2, t.y - t.u * 3.4, t.u * 6.4, t.u * 6.4); }
    b.globalCompositeOperation = 'lighter';
    for (const [x, w, al] of [[-5.5, 2.2, 0.13], [-2.4, 1, 0.08], [4.4, 1.6, 0.09]]) { const g = b.createLinearGradient(0, 0, 0, T); g.addColorStop(0, `rgba(130,165,235,${al * 1.5})`); g.addColorStop(1, `rgba(130,165,235,${al * 0.25})`); fill([[X0 + (x - 1.5) * u, 0], [X0 + (x - 1.5 + w) * u, 0], [X0 + (x + 2.6 + w * 1.7) * u, T], [X0 + (x + 2.6) * u, T]], g); }
    b.globalCompositeOperation = 'source-over';
  }
  // 횃불 불꽃(매 프레임 흔들림)
  let glowCv = null;
  function drawTorches(ox) {
    if (!glowCv) { glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 128; const c = glowCv.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,100,.75)'); g.addColorStop(0.35, 'rgba(255,140,50,.28)'); g.addColorStop(1, 'rgba(255,110,30,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
    const t = performance.now() / 1000;
    for (const q of wallTorch) {
      const x = q.x - ox, y = q.y - WALL_EXT + camYp, z = q.u; if (x < -z * 2.5 || x > W + z * 2.5) continue;
      const fl = 0.85 + 0.1 * Math.sin(t * 9 + q.p) + 0.07 * Math.sin(t * 17.3 + q.p * 2), sw = Math.sin(t * 6.1 + q.p) * z * 0.05, r = z * 1.7 * fl;
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(glowCv, x - r, y - z * 0.25 - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over';
      for (const [w, h, c] of [[0.15, 0.55, '#ff7a1e'], [0.1, 0.38, '#ffc247'], [0.05, 0.22, '#fff3c4']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - z * w, y); ctx.quadraticCurveTo(x - z * w * 1.3, y - z * h * 0.5 * fl, x + sw, y - z * h * fl); ctx.quadraticCurveTo(x + z * w * 1.3, y - z * h * 0.5 * fl, x + z * w, y); ctx.closePath(); ctx.fill(); }
    }
  }
  // 벽 그림의 배율: 화면과 같게(1:1이라 선명). 너무 크면 기기가 못 그리므로 제한
  const wallRes = (w, h) => Math.min(dpr, 8192 / w, Math.sqrt(16e6 / (w * h)));
  function buildWall() {
    s = sN; ds = s * 0.16; wideOn = false; wallK = 1; buildWall1(); wallV = [saveWall(), null];
    if (sW < sN * 0.995) { const n = wallV[0]; s = sW; ds = s * 0.16; wallK = sW / sN; try { buildWall1(); wallV[1] = saveWall(); } catch (e) {} wallK = 1; s = sN; ds = s * 0.16; wallCv = n.cv; wallBoards = n.bd; wallTorch = n.tc; WALL_EXT = n.ex; wallId = n.id; }
  }
  let wallSeq = 0;
  function buildWall1() {
    wallId = ++wallSeq; try { buildWall2(); } finally { if (wallOff) for (const q of [...new Set([...wallBoards, ...(wallTorch || [])])]) q.y += wallOff; } // 전광판·횃불 자리도 함께
  }
  function buildWall2() {
    if (inTower()) { buildTower(); return; }
    const span = 29; // 벽 폭(m)
    const base = Math.round(floorY - 4.6 * ds - 0.9 * ds + 2), EXT = WALL_EXT = Math.round(H * 0.2);
    const wpx = Math.ceil(span * s * 0.75 + W * wallK), T0 = base + EXT, T = wallRef(T0);
    wallCv = document.createElement('canvas');
    const wr = wallRes(wpx, T0); wallCv.width = Math.round(wpx * wr); wallCv.height = Math.round(T0 * wr);
    const b = wallCv.getContext('2d');
    b.setTransform(wr, 0, 0, wr, 0, wallOff * wr);
    wallCv.w = wpx; wallCv.h = T0;
    const u = s * 0.75; // 벽은 멀리 있어 0.75배
    if (scene()) { wallBoards = []; wallTorch = SCENES.wall(arena, b, { w: wpx, h: T, u }); return; }
    if (school()) { wallBoards = SCHOOLS.wall(school(), b, { w: wpx, h: T, u }); softenWall(); return; }
    let seed = 11; const rr = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const boardH = u * 0.95, boardY = T - boardH;            // 광고판
    const woodTop = boardY - u * 3.1;                          // 나무 벽 위
    const balH = u * 0.85, balY = woodTop - balH;              // 회색 발코니
    // 관중석(빨간 좌석 계단)
    const sg = b.createLinearGradient(0, 0, 0, balY); sg.addColorStop(0, '#2a1418'); sg.addColorStop(1, '#4a1e22');
    b.fillStyle = sg; b.fillRect(0, 0, wpx, balY);
    const rowH = u * 0.62, seatW = u * 0.42;
    const cloth = ['#e8e4dc', '#2d2f3a', '#5b6b8a', '#8a8a8a', '#c9c2b0', '#3a3a44', '#6a4a3a', '#d8d0c0'];
    const stairs = []; for (let x = u * 3; x < wpx; x += u * 9.5) stairs.push(x);
    for (let ry = balY - rowH; ry > -rowH; ry -= rowH) {
      const shade0 = 0.65 + 0.35 * (ry / balY);
      b.fillStyle = `rgba(0,0,0,${0.35 * (1 - shade0)})`; b.fillRect(0, ry, wpx, rowH);
      for (let x = (ry / rowH) % 2 ? 0 : seatW / 2; x < wpx; x += seatW) {
        if (stairs.some((sx) => x > sx - u * 0.6 && x < sx + u * 0.9)) continue;
        // 좌석 등받이
        b.fillStyle = shade0 > 0.8 ? '#8e2a35' : '#7a2430'; b.fillRect(x + seatW * 0.08, ry + rowH * 0.12, seatW * 0.84, rowH * 0.62);
        b.fillStyle = 'rgba(255,255,255,.08)'; b.fillRect(x + seatW * 0.08, ry + rowH * 0.12, seatW * 0.84, rowH * 0.08);
        b.fillStyle = '#4a141b'; b.fillRect(x + seatW * 0.08, ry + rowH * 0.74, seatW * 0.84, rowH * 0.1);
        // 관중(듬성듬성 앉아 있음)
        if (rr() < 0.2) {
          const cx2 = x + seatW / 2, top = ry + rowH * 0.05;
          b.fillStyle = cloth[Math.floor(rr() * cloth.length)];
          b.beginPath(); b.roundRect(cx2 - seatW * 0.34, top + rowH * 0.32, seatW * 0.68, rowH * 0.55, seatW * 0.2); b.fill();
          b.fillStyle = rr() < 0.85 ? '#e2bfa0' : '#a87a58'; b.beginPath(); b.arc(cx2, top + rowH * 0.2, seatW * 0.17, 0, TAU); b.fill();
          b.fillStyle = rr() < 0.7 ? '#1c1618' : '#5a3a28'; b.beginPath(); b.arc(cx2, top + rowH * 0.15, seatW * 0.17, Math.PI, TAU); b.fill();
          if (rr() < 0.15) { b.strokeStyle = cloth[0]; b.lineWidth = seatW * 0.12; b.beginPath(); b.moveTo(cx2 + seatW * 0.25, top + rowH * 0.4); b.lineTo(cx2 + seatW * 0.4, top - rowH * 0.15); b.stroke(); } // 손 든 관중
        }
      }
    }
    for (const sx of stairs) { // 계단(회색)
      b.fillStyle = '#5a5458'; b.fillRect(sx - u * 0.5, 0, u * 1.3, balY);
      b.fillStyle = 'rgba(0,0,0,.25)'; for (let y = balY - rowH / 2; y > 0; y -= rowH / 2) b.fillRect(sx - u * 0.5, y, u * 1.3, 2);
      b.fillStyle = '#c9a43a'; b.fillRect(sx - u * 0.55, 0, u * 0.06, balY); b.fillRect(sx + u * 0.75, 0, u * 0.06, balY);
    }
    // 노란 난간 + 회색 발코니
    b.fillStyle = '#b08a2a'; b.fillRect(0, balY - u * 0.32, wpx, u * 0.07);
    for (let x = 0; x < wpx; x += u * 1.2) b.fillRect(x, balY - u * 0.32, u * 0.04, u * 0.32);
    const bg = b.createLinearGradient(0, balY, 0, balY + balH); bg.addColorStop(0, '#d8d6d2'); bg.addColorStop(1, '#a9a6a2');
    b.fillStyle = bg; b.fillRect(0, balY, wpx, balH);
    b.fillStyle = 'rgba(0,0,0,.25)'; b.fillRect(0, balY + balH - 3, wpx, 3);
    for (let x = u * 5; x < wpx; x += u * 11) { // 비상구 표시·스피커
      b.fillStyle = '#2fae5a'; b.fillRect(x, balY + balH * 0.3, u * 0.32, balH * 0.36);
      b.fillStyle = '#e8fff0'; b.fillRect(x + u * 0.08, balY + balH * 0.36, u * 0.16, balH * 0.24);
      b.fillStyle = '#2a2a2e'; b.beginPath(); b.roundRect(x + u * 6, balY + balH * 0.2, u * 0.35, balH * 0.7, 3); b.fill();
    }
    // 나무 벽
    const wg = b.createLinearGradient(0, woodTop, 0, boardY); wg.addColorStop(0, '#3e2a1e'); wg.addColorStop(1, '#5e4030');
    b.fillStyle = wg; b.fillRect(0, woodTop, wpx, boardY - woodTop);
    b.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 0; x < wpx; x += u * 0.55) b.fillRect(x, woodTop, 1.5, boardY - woodTop);
    b.fillStyle = 'rgba(255,220,170,.05)'; for (let y = woodTop + u * 0.6; y < boardY; y += u * 0.9) b.fillRect(0, y, wpx, 1.5);
    const doorH = u * 2.1, doorY = boardY - doorH;
    for (let x = u * 2; x < wpx; x += u * 8.5) {
      // 양문(회색, 파란 창)
      b.fillStyle = '#2b2522'; b.fillRect(x - u * 0.1, doorY - u * 0.12, u * 2.4, doorH + u * 0.12);
      b.fillStyle = '#c9c7c4'; b.fillRect(x, doorY, u * 1.08, doorH); b.fillRect(x + u * 1.12, doorY, u * 1.08, doorH);
      b.fillStyle = '#3d63a8'; b.fillRect(x + u * 0.2, doorY + u * 0.2, u * 0.68, u * 0.12); b.fillRect(x + u * 1.32, doorY + u * 0.2, u * 0.68, u * 0.12);
      b.fillStyle = '#8a8a8a'; b.fillRect(x + u * 0.95, doorY + doorH * 0.5, u * 0.06, u * 0.25); b.fillRect(x + u * 1.18, doorY + doorH * 0.5, u * 0.06, u * 0.25);
      // 에어컨·소화전
      b.fillStyle = '#dcdad6'; b.fillRect(x + u * 4.2, doorY - u * 0.3, u * 1.6, doorH + u * 0.3);
      b.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 7; k++) b.fillRect(x + u * 4.3, doorY - u * 0.15 + k * u * 0.11, u * 1.4, 1.5);
      b.fillStyle = '#c23a3a'; b.fillRect(x + u * 6.4, doorY + u * 0.5, u * 0.55, u * 0.75);
    }
    for (let x = u * 6.6; x < wpx; x += u * 17) { // 세로 현수막 두 장(우리 게임 표시)
      for (const [dx, col] of [[0, '#3b3bb0'], [u * 0.85, '#4a5fd0']]) {
        const bgr = b.createLinearGradient(0, woodTop - u * 0.4, 0, woodTop + u * 2.3); bgr.addColorStop(0, col); bgr.addColorStop(1, '#22226a');
        b.fillStyle = bgr; b.fillRect(x + dx, woodTop - u * 0.35, u * 0.72, u * 2.6);
        b.strokeStyle = 'rgba(255,255,255,.75)'; b.lineWidth = Math.max(1, u * 0.05);
        b.beginPath(); b.arc(x + dx + u * 0.36, woodTop + u * 0.15, u * 0.2, 0, TAU); b.stroke();
        b.beginPath(); b.moveTo(x + dx + u * 0.16, woodTop + u * 0.15); b.quadraticCurveTo(x + dx + u * 0.36, woodTop + u * 0.3, x + dx + u * 0.56, woodTop + u * 0.15); b.stroke();
      }
    }
    // 전광판(검은 상자에 빨간 숫자)
    wallBoards = [];
    for (let x = u * 13; x < wpx; x += u * 26) {
      const bw2 = u * 4.6, bh2 = u * 2.1, by2 = balY - bh2 * 0.4;
      wallBoards.push({ x: x + bw2 * 0.06, y: by2 + bh2 * 0.25, w: bw2 * 0.88, h: bh2 * 0.3, u });
      b.fillStyle = '#121214'; b.fillRect(x, by2, bw2, bh2); b.fillStyle = '#2a2a2e'; b.fillRect(x, by2, bw2, u * 0.12);
      b.fillStyle = '#1c1c20'; b.fillRect(x + bw2 * 0.06, by2 + bh2 * 0.25, bw2 * 0.88, bh2 * 0.3);
      b.fillStyle = 'rgba(255,255,255,.12)'; for (let k = 0; k < 10; k++) b.fillRect(x + bw2 * (0.1 + k * 0.085), by2 + bh2 * 0.75, bw2 * 0.04, 2);
    }
    // 광고판(흰색·하늘색 번갈아)
    for (let x = 0, i = 0; x < wpx; x += u * 2.6, i++) {
      const g3 = b.createLinearGradient(0, boardY, 0, T); g3.addColorStop(0, i % 2 ? '#e9eef4' : '#5f9fe0'); g3.addColorStop(1, i % 2 ? '#c9d2dc' : '#3f7fc8');
      b.fillStyle = g3; b.fillRect(x, boardY, u * 2.6, boardH);
      b.fillStyle = 'rgba(0,0,0,.12)'; b.fillRect(x, boardY, 2, boardH);
    }
    b.fillStyle = 'rgba(255,255,255,.35)'; b.fillRect(0, boardY, wpx, 2);
    softenWall();
  }

  // 배경은 위쪽만 살짝 어둡게(인물에 시선이 가게). 흐리게 하지는 않음
  function softenWall() {
    const w = wallCv.width, h = wallCv.height, b = wallCv.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0);
    const fog = b.createLinearGradient(0, wallOff * h / wallCv.h, 0, h);
    fog.addColorStop(0, 'rgba(10,6,12,.36)'); fog.addColorStop(0.5, 'rgba(20,14,20,.15)'); fog.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = fog; b.fillRect(0, 0, w, h);
  }
  let vigCv = null, vigKey = '';
  // 발열 줄이기: 안 바뀌는 그림은 한 번 그려 두고(화면 픽셀과 1:1) 다음부터는 붙이기만 함. 열쇠(key)가 바뀔 때만 다시 그림
  const bakes = {};
  function bakeL(slot, key, x, y, w, h, fn) {
    const px = Math.floor(x * dpr), py = Math.floor(y * dpr), pw = Math.ceil((x + w) * dpr) - px, ph = Math.ceil((y + h) * dpr) - py, k = `${key}|${px},${py},${pw},${ph}@${dpr}`;
    let L = bakes[slot] || (bakes[slot] = { cv: document.createElement('canvas'), key: null });
    if (L.key !== k) {
      if (L.cv.width !== pw || L.cv.height !== ph) { L.cv.width = pw; L.cv.height = ph; }
      const c = L.cv.getContext('2d'), keep = ctx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, pw, ph); c.setTransform(dpr, 0, 0, dpr, -px, -py);
      c.save(); ctx = c; try { fn(); } finally { ctx = keep; c.restore(); } L.key = k;
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L.cv, px, py); ctx.restore();
  }
  // 벽 + 바닥 + 뒤쪽 네트: 카메라가 멈춰 있는 동안은 한 장으로
  let bgKey = '', bgSame = 0, haloQ = []; // haloQ: 이번에 선수를 그리며 모은 스킬 후광 → 다음 화면에서 네트보다 먼저 그림
  function drawBack(v) {
    const all = () => { ctx.fillStyle = '#1a0f08'; ctx.fillRect(-20, -20, W + 40, H + 40); drawWall(v); drawFloor(); if (!hq) drawNet2D(); };
    const hq = haloQ.length ? haloQ : null; haloQ = []; const net = () => { if (hq) { for (const a of hq) skillHalo(...a); drawNet2D(); } }; // 스킬 후광은 네트보다 뒤에(전엔 뒤쪽 반 그물만 후광에 덮여 네트가 둘로 나뉘어 보였음)
    const calm = shake <= 0 && tilt === 0 && zoomK === 1 && wideScale === 1 && !inTower() && !scene() && !(window.__v && (window.__v.zn || window.__v.ht)); // 흔들림·확대·횃불·사냥 구역은 매번 달라지므로 그대로 그림
    if (!calm) { bgKey = ''; all(); net(); return; }
    const key = `${camX}|${camO}|${camYp}|${mir()}|${mySide}|${v.sc}|${wallId}${hq ? '|h' : ''}`;
    if (key !== bgKey) { bgKey = key; bgSame = 0; } else bgSame++;
    if (bgSame < 2) all(); else { bakeL('bg', key, 0, 0, W, H, all); ctx.lineCap = 'round'; ctx.lineJoin = 'miter'; ctx.miterLimit = 10; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; } net(); // 뒤따르는 그림이 쓰는 선·글자 설정은 직접 그렸을 때와 같게
  }
  function drawVignette() {
    const key = W + 'x' + H + '@' + dpr;
    if (vigKey !== key) {
      vigKey = key; vigCv = document.createElement('canvas');
      vigCv.width = cv.width; vigCv.height = cv.height; // 화면과 1:1(늘려 그리지 않아서 훨씬 가벼움)
      const v2 = vigCv.getContext('2d'), w = vigCv.width, h = vigCv.height;
      const g = v2.createRadialGradient(w / 2, h * 0.62, Math.min(w, h) * 0.35, w / 2, h * 0.6, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,6,16,.55)');
      v2.fillStyle = g; v2.fillRect(0, 0, w, h);
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(vigCv, 0, 0); ctx.restore();
  }
  function drawWall(v) {
    const par = 1 - 5.5 * 0.045; // 벽은 바닥 맨 뒤(z = -5.5 m)에 서 있으므로 그 자리의 원근과 똑같이 움직임(전엔 0.55라 카메라가 움직이면 코트와 미끄러졌음)
    const ox = Math.round(((wallCv.w - W) / 2 + (camX - eyeX() * (1 - par)) * s) * dpr) / dpr; // 화면 픽셀에 딱 맞춰서 번지지 않게
    ctx.drawImage(wallCv, -ox, -WALL_EXT + camYp, wallCv.w, wallCv.h);
    // 뒤쪽 전광판: 실제 점수(왼쪽 = 화면 왼쪽 팀)
    if (v && v.sc && wallBoards.length) {
      const L = mySide === 1 ? 1 : 0, a = v.sc[L], b = v.sc[1 - L], oy = -WALL_EXT + camYp;
      for (const B of wallBoards) {
        const x0 = B.x - ox, y0 = B.y + oy; if (x0 > W || x0 + B.w < 0) continue;
        ctx.fillStyle = '#1c1c20'; ctx.fillRect(x0, y0, B.w, B.h);
        ctx.fillStyle = '#e83a30'; ctx.font = `700 ${B.u * 0.5}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(a), x0 + B.w * 0.33, y0 + B.h * 0.55); ctx.fillText(String(b), x0 + B.w * 0.67, y0 + B.h * 0.55);
        ctx.fillStyle = 'rgba(232,58,48,.5)'; ctx.fillRect(x0 + B.w * 0.49, y0 + B.h * 0.35, B.w * 0.02, B.h * 0.4);
      }
    }
    // 벽~바닥 사이
    const far = SY(0, -4.6) - 0.9 * ds, wb = wallCv.h - WALL_EXT + camYp;
    if (inTower()) drawTorches(ox); else if (scene()) SCENES.motes(ctx, wallTorch, ox, -WALL_EXT + camYp, W);
    if (wb < far) { ctx.fillStyle = inTower() ? '#14161f' : scene() ? SCENES.floor(arena)[4] : school() ? SCHOOLS.floor[school()][4] : '#3f7fc8'; ctx.fillRect(0, wb, W, far - wb); }
  }

  // ---------- 바닥(원근 코트) ----------
  function poly(pts, fill) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  const P = (x, z) => [cx + ((x * mir() - eyeX()) * (1 + z * 0.045) + eyeX() - camX) * s, SY(0, z)]; // 바닥 라인만 원근
  function drawFloor() {
    const zF = -4.6 - 0.9, zN = (H - floorY - camYp) / ds + 1, tw = inTower(), sf = scene() ? SCENES.floor(arena) : school() ? SCHOOLS.floor[school()] : null;
    // 바깥(파란 바닥)
    const g1 = ctx.createLinearGradient(0, SY(0, zF), 0, H);
    g1.addColorStop(0, sf ? sf[0] : tw ? '#23252f' : '#3b78cc'); g1.addColorStop(1, sf ? sf[1] : tw ? '#3a3c49' : '#4f92e2');
    poly([P(-30, zF), P(30, zF), P(30, zN), P(-30, zN)], g1);
    // 코트(연한 초록)
    const g2 = ctx.createLinearGradient(0, SY(0, -4.5), 0, SY(0, 4.5));
    g2.addColorStop(0, sf ? sf[2] : tw ? '#4c5464' : '#6fae78'); g2.addColorStop(1, sf ? sf[3] : tw ? '#667083' : '#86c08c');
    poly([P(-9, -4.5), P(9, -4.5), P(9, 4.5), P(-9, 4.5)], g2);
    if (tw) { // 돌바닥 이음매
      ctx.strokeStyle = 'rgba(8,9,16,.32)'; ctx.lineWidth = Math.max(1, s * 0.018); ctx.beginPath();
      const zs = []; for (let z = zF; z < zN; z += 1.25) zs.push(z);
      zs.forEach((z, i) => { const a = P(-22, z), c = P(22, z); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); for (let x = -21 + (i % 2) * 0.9; x < 22; x += 1.8) { const p0 = P(x, z), p1 = P(x, Math.min(zN, z + 1.25)); if (p0[0] < -40 || p0[0] > W + 40) continue; ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); } });
      ctx.stroke();
    }
    // 사냥 구역(라울): 공이 떨어질 1/3 구역 — 보라(공격력 높은 선수만 블로킹)·빨강(블로킹 불가)
    { const zv = window.__v && window.__v.zn; if (zv && !(mode === 'cpu' && !MV && window.Story && Story.hideZone && !(cpuOpts && cpuOpts.raid && 1))) { // 레이드에서는 늘 보임 · 스토리에서 각성한 라울이 상대면 구역을 숨김
      const [zs, zi, red] = zv, x0 = zs * zi * 3, x1 = zs * (zi + 1) * 3, pl = 0.35 + 0.15 * Math.sin(performance.now() / 120);
      const gy = window.Story && Story.gray && !MV ? Story.gray : 0, al = window.__v.ht ? 0.7 + pl * 0.4 : window.__v.hc && zv[0] < 0 ? 0.3 + pl * 0.5 : Math.min(0.85, (zv[3] ? pl * 0.6 : pl) * (1 + gy * 1.1)), zq = [P(x0, -4.5), P(x1, -4.5), P(x1, 4.5), P(x0, 4.5)];
      if (gy > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'saturation'; poly(zq, `rgba(128,128,128,${gy})`); ctx.restore(); const m = ctx.getTransform(); const nd = Math.sign(zq[2][0] - zq[3][0]), nx = P(0, 4.5)[0] + nd * s * 0.2, nk = (q) => [nd > 0 ? Math.max(q[0], nx) : Math.min(q[0], nx), q[1]], zk = zi ? zq : [nk(zq[0]), zq[1], zq[2], nk(zq[3])]; /* 네트 기둥 자리는 빼고 */ Story.keep(zk.map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f])); } // 스토리에서 색이 바래도 구역 색은 그대로: 바닥만 먼저 바래게 하고, 나중에 화면을 바랠 때 이 자리는 비움
      poly(zq, red ? `rgba(255,40,50,${al})` : `rgba(160,60,255,${al})`); } }
    // 얼룩·광택
    const rg = ctx.createRadialGradient(SX(0), SY(0, 0.5), 0, SX(0), SY(0, 0.5), s * 10);
    rg.addColorStop(0, tw ? 'rgba(170,195,255,.2)' : 'rgba(255,255,255,.14)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(-W, SY(0, zF), 3 * W, H);
    // 라인(굵은 흰색)
    ctx.strokeStyle = tw ? '#e4e2da' : '#ffffff'; ctx.lineCap = 'butt';
    const ln = (a, b, w) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
    const lw = Math.max(2.5, s * 0.09);
    // 바깥 테두리는 한 번에 이어서 그려 모서리가 깔끔하게(따로 그리면 모서리가 계단처럼 튀어나왔음)
    const q0 = P(-9, -4.5), q1 = P(9, -4.5), q2 = P(9, 4.5), q3 = P(-9, 4.5);
    ctx.lineJoin = 'miter'; ctx.miterLimit = 10; ctx.lineWidth = lw * 1.15;
    ctx.beginPath(); ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); ctx.lineTo(q3[0], q3[1]); ctx.closePath(); ctx.stroke();
    for (const x of [-3, 3]) ln(P(x, -4.5), P(x, 4.5), lw);
    ln(P(0, -4.5), P(0, 4.5), lw * 0.8); // 가운데 선(네트 밑)
  }

  // ---------- 네트 ----------
  function drawNetHalf(z0, z1, poleZ) {
    const x = 0;
    // 그물
    const tA = [SX(x, z0), SY(C.NET_H, z0)], tB = [SX(x, z1), SY(C.NET_H, z1)];
    const bA = [SX(x, z0), SY(C.NET_LOW, z0)], bB = [SX(x, z1), SY(C.NET_LOW, z1)];
    poly([tA, tB, bB, bA], 'rgba(15,15,25,.32)');
    ctx.strokeStyle = 'rgba(20,20,30,.55)'; ctx.lineWidth = 1;
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const z = lerp(z0, z1, i / n);
      ctx.beginPath(); ctx.moveTo(SX(x, z), SY(C.NET_H, z)); ctx.lineTo(SX(x, z), SY(C.NET_LOW, z)); ctx.stroke();
    }
    for (let h = C.NET_LOW; h <= C.NET_H; h += 0.1) {
      ctx.beginPath(); ctx.moveTo(SX(x, z0), SY(h, z0)); ctx.lineTo(SX(x, z1), SY(h, z1)); ctx.stroke();
    }
    // 위·아래 테이프
    ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.beginPath(); ctx.moveTo(tA[0], tA[1]); ctx.lineTo(tB[0], tB[1]); ctx.stroke();
    ctx.lineWidth = Math.max(1, s * 0.03);
    ctx.beginPath(); ctx.moveTo(bA[0], bA[1]); ctx.lineTo(bB[0], bB[1]); ctx.stroke();
    // 기둥
    if (poleZ != null) {
      const px = SX(0, poleZ), k = kz(poleZ);
      const top = SY(C.NET_H + 0.25, poleZ), bot = SY(0, poleZ);
      const pw = s * 0.11 * k;
      const pg = ctx.createLinearGradient(px - pw, 0, px + pw, 0);
      pg.addColorStop(0, '#1f4aa0'); pg.addColorStop(0.5, '#4f86e8'); pg.addColorStop(1, '#1b3d86');
      ctx.fillStyle = '#9aa0aa'; ctx.fillRect(px - pw * 0.45, top, pw * 0.9, bot - top);
      ctx.fillStyle = pg; ctx.fillRect(px - pw, SY(1.3, poleZ), pw * 2, bot - SY(1.3, poleZ));
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(px, bot, pw * 1.6, pw * 0.4, 0, 0, TAU); ctx.fill();
    }
    // 안테나(빨강·흰 줄무늬)
    for (const z of [z0, z1]) {
      if (Math.abs(z) < 4) continue;
      const ax = SX(0, z);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? '#fff' : '#e23b3b';
        const y0 = SY(C.NET_H + 0.1 * i, z), y1 = SY(C.NET_H + 0.1 * (i + 1), z);
        ctx.fillRect(ax - s * 0.015, y1, s * 0.03, y0 - y1);
      }
    }
  }

  // 네트(원작 구도): 코트를 가로지르는 그물을 옆에서 비스듬히 본 모양. 바닥 라인과 같은 원근(P)을 써서
  // 앞쪽(z+) 기둥은 화면 아래·크게, 뒤쪽(z-) 기둥은 위·작게. 그물은 두 기둥 사이 NET_LOW~NET_H 높이 띠
  const NZ = 5.2; // 기둥 위치(사이드라인 4.5 m에서 0.7 m 바깥)
  const NX = (z) => cx + (-eyeX() * (1 + z * 0.045) + eyeX() - camX) * s;
  const NY = (h, z) => SY(0, z) - h * s * (1 + z * 0.045);
  function drawPost(z) {
    const k = 1 + z * 0.045, x = NX(z), base = NY(0, z), pw = Math.max(8, s * 0.2 * k);
    ctx.fillStyle = '#9aa1ad'; ctx.fillRect(x - pw * 0.12, NY(C.NET_H + 0.05, z), pw * 0.24, NY(1.0, z) - NY(C.NET_H + 0.05, z));
    const padTop = NY(1.1, z);
    const pg = ctx.createLinearGradient(x - pw / 2, 0, x + pw / 2, 0);
    pg.addColorStop(0, '#173a8c'); pg.addColorStop(0.4, '#4f86ec'); pg.addColorStop(0.7, '#2c5fc8'); pg.addColorStop(1, '#142f72');
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(x, base, pw * 0.9, pw * 0.22, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pg; ctx.fillRect(x - pw / 2, padTop, pw, base - padTop);
    ctx.fillStyle = '#6a9bf3'; ctx.beginPath(); ctx.ellipse(x, padTop, pw / 2, pw * 0.16, 0, 0, TAU); ctx.fill();
  }
  // 뒤쪽 반(z<0)은 선수보다 먼저, 앞쪽 반(z>0)은 선수·공 다음에 그려서 선수가 그물 뒤로 가려지게
  function drawNet2D(front) {
    if (!front) drawPost(-NZ);
    const z0 = front ? 0 : -NZ, z1 = front ? NZ : 0;
    const q = (h, z) => [NX(z), NY(h, z)];
    // 그물 면
    poly([q(C.NET_H, z0), q(C.NET_H, z1), q(C.NET_LOW, z1), q(C.NET_LOW, z0)], 'rgba(14,16,30,.32)'); // 앞·뒤 반쪽 같은 진하기
    ctx.strokeStyle = 'rgba(10,10,20,.6)'; ctx.lineWidth = 1; ctx.lineCap = 'butt'; // 둥근 끝이면 두 반쪽이 만나는 곳에서 겹쳐 까만 줄이 생겼음
    for (let i = front ? 1 : 0; i <= 20; i++) { const z = lerp(z0, z1, i / 20), A = q(C.NET_H, z), B = q(C.NET_LOW, z); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); } // 가운데(z=0) 세로줄은 한 번만
    for (let h = C.NET_LOW; h <= C.NET_H + 1e-6; h += 0.1) { const A = q(h, z0), B = q(h, z1); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); }
    // 위 흰 테이프·아래 줄
    const tA = q(C.NET_H, z0), tB = q(C.NET_H, z1), bA = q(C.NET_LOW, z0), bB = q(C.NET_LOW, z1);
    ctx.strokeStyle = '#f4f4f4'; ctx.lineWidth = Math.max(2.5, s * 0.07); ctx.lineCap = 'round'; // 흰 테이프는 두 반쪽이 만나는 곳이 끊겨 까만 점처럼 보였음 → 끝을 둥글게 겹침
    ctx.beginPath(); ctx.moveTo(tA[0], tA[1]); ctx.lineTo(tB[0], tB[1]); ctx.stroke();
    ctx.lineWidth = Math.max(1.2, s * 0.03);
    ctx.beginPath(); ctx.moveTo(bA[0], bA[1]); ctx.lineTo(bB[0], bB[1]); ctx.stroke();
    // 안테나(사이드라인 위)
    for (const z of [front ? 4.5 : -4.5]) {
      const k = 1 + z * 0.045, ax = NX(z);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? '#fff' : '#e23b3b';
        ctx.fillRect(ax - s * 0.016 * k, NY(C.NET_H + 0.1 * (i + 1), z), s * 0.032 * k, NY(C.NET_H + 0.1 * i, z) - NY(C.NET_H + 0.1 * (i + 1), z));
      }
    }
  }
  function drawNetPole() { drawNet2D(true); drawPost(NZ); } // 앞쪽 기둥(선수 앞)


  // ---------- 선수 그리기 ----------
  const TEAM = [
    { main: '#f4f5f8', dark: '#c8ccd6', trim: '#2f6fdc', setter: '#3a8ff0', setterDark: '#1d5fb0', shorts: '#2556b8', shoe: '#e8743a' },
    { main: '#2a2630', dark: '#15131a', trim: '#d9334a', setter: '#d9334a', setterDark: '#8f1f2f', shorts: '#8e1f2e', shoe: '#2b2b33' },
  ];
  const SKIN = ['#f7dcc6', '#f1d0b6', '#f9e2cf', '#d6a27a', '#8a5a3c'];
  const HAIR = [['spiky', '#b8463a'], ['short', '#2a2230'], ['pony', '#6b3a2a'], ['bob', '#1e1a24'], ['spiky', '#3a2a22'], ['pony', '#c9a36a']];

  // 관절 목표(미터, 발 기준, +x = 앞쪽). 다리·팔은 [무릎/팔꿈치, 발/손]
  const POSE = {
    ready: { hip: [-0.07, 0.76], sh: [0.13, 1.26], hd: [0.21, 1.46], kF: [0.2, 0.43], fF: [0.17, 0], kB: [-0.02, 0.41], fB: [-0.21, 0], eF: [0.27, 1.0], hF: [0.37, 0.84], eB: [0.2, 1.01], hB: [0.3, 0.85] }, // 경기 중 준비 자세: 무릎 굽히고 앞으로 숙임(원작처럼)
    stand: { hip: [-0.02, 0.84], sh: [0.07, 1.38], hd: [0.11, 1.58], kF: [0.15, 0.46], fF: [0.15, 0], kB: [-0.05, 0.45], fB: [-0.17, 0], eF: [0.16, 1.11], hF: [0.27, 0.95], eB: [0.07, 1.1], hB: [0.18, 0.94] }, // 선수 그림(초상화)용 곧게 선 자세
    recv: { hip: [-0.1, 0.6], sh: [0.14, 1.08], hd: [0.24, 1.28], kF: [0.28, 0.4], fF: [0.32, 0], kB: [-0.32, 0.36], fB: [-0.38, 0], eF: [0.34, 0.84], hF: [0.56, 0.72], eB: [0.32, 0.86], hB: [0.54, 0.74] },
    charge: { hip: [0, 0.68], sh: [0.03, 1.2], hd: [0.05, 1.42], kF: [0.2, 0.36], fF: [0.18, 0], kB: [-0.14, 0.35], fB: [-0.16, 0], eF: [0.16, 1.42], hF: [0.2, 1.68], eB: [0.08, 1.42], hB: [0.12, 1.68] },
    block: { hip: [0, 0.98], sh: [0.04, 1.5], hd: [0.04, 1.72], kF: [0.06, 0.5], fF: [0.02, 0.02], kB: [-0.04, 0.5], fB: [-0.06, 0.04], eF: [0.18, 1.98], hF: [0.32, 2.45], eB: [0.12, 1.98], hB: [0.26, 2.45] },
    jump: { hip: [0, 0.98], sh: [-0.04, 1.5], hd: [0.0, 1.72], kF: [0.18, 0.62], fF: [-0.02, 0.24], kB: [-0.04, 0.56], fB: [-0.26, 0.28], eF: [-0.2, 1.84], hF: [-0.06, 2.12], eB: [0.18, 1.78], hB: [0.32, 2.08] },
    swing: { hip: [0, 0.98], sh: [0.06, 1.5], hd: [0.1, 1.72], kF: [0.16, 0.6], fF: [-0.04, 0.22], kB: [-0.04, 0.56], fB: [-0.24, 0.26], eF: [0.12, 2.02], hF: [0.22, 2.47], eB: [0.06, 1.28], hB: [0.16, 1.06] },
    follow: { hip: [0, 0.96], sh: [0.14, 1.46], hd: [0.2, 1.66], kF: [0.22, 0.56], fF: [0.06, 0.12], kB: [-0.02, 0.52], fB: [-0.2, 0.18], eF: [0.32, 1.3], hF: [0.3, 0.96], eB: [-0.02, 1.22], hB: [-0.06, 1.0] },
    slide: { hip: [0.0, 0.26], sh: [0.58, 0.32], hd: [0.82, 0.36], kF: [-0.4, 0.2], fF: [-0.75, 0.14], kB: [-0.36, 0.3], fB: [-0.7, 0.34], eF: [0.9, 0.24], hF: [1.22, 0.2], eB: [0.86, 0.3], hB: [1.18, 0.26] },
    down: { hip: [0.1, 0.22], sh: [0.62, 0.28], hd: [0.86, 0.3], kF: [-0.3, 0.16], fF: [-0.65, 0.1], kB: [-0.26, 0.26], fB: [-0.6, 0.3], eF: [0.9, 0.14], hF: [1.08, 0.05], eB: [0.84, 0.2], hB: [1.02, 0.08] },
    land: { hip: [0, 0.66], sh: [0.12, 1.16], hd: [0.18, 1.37], kF: [0.26, 0.38], fF: [0.24, 0], kB: [-0.14, 0.35], fB: [-0.2, 0], eF: [0.22, 0.9], hF: [0.34, 0.74], eB: [0.06, 0.92], hB: [0.16, 0.74] },
    set: { hip: [0, 0.9], sh: [0.04, 1.42], hd: [0.06, 1.64], kF: [0.14, 0.48], fF: [0.12, 0], kB: [-0.06, 0.48], fB: [-0.14, 0], eF: [0.18, 1.72], hF: [0.16, 2.0], eB: [0.1, 1.72], hB: [0.08, 2.0] },
    // 토스: 무릎 굽혀 공 밑으로(손은 이마 위) → 몸을 펴며 발끝으로 뛰어오르고 팔을 위로 쭉 밀어 올림
    setLoad: { hip: [-0.02, 0.7], sh: [0.05, 1.2], hd: [0.08, 1.42], kF: [0.22, 0.4], fF: [0.16, 0], kB: [-0.08, 0.38], fB: [-0.18, 0], eF: [0.22, 1.42], hF: [0.16, 1.62], eB: [0.15, 1.42], hB: [0.1, 1.62] },
    setPush: { hip: [0, 1.0], sh: [0.01, 1.52], hd: [0.02, 1.74], kF: [0.08, 0.56], fF: [0.05, 0.1], kB: [-0.05, 0.54], fB: [-0.1, 0.08], eF: [0.1, 1.9], hF: [0.06, 2.24], eB: [0.05, 1.9], hB: [0.02, 2.24] },
    serve0: { hip: [0, 0.9], sh: [0.04, 1.42], hd: [0.06, 1.64], kF: [0.16, 0.47], fF: [0.18, 0], kB: [-0.06, 0.47], fB: [-0.18, 0], eF: [0.2, 1.12], hF: [0.34, 1.12], eB: [-0.16, 1.18], hB: [-0.24, 0.96] },
    serve1: { hip: [0, 0.92], sh: [-0.04, 1.44], hd: [-0.02, 1.66], kF: [0.18, 0.47], fF: [0.2, 0], kB: [-0.06, 0.47], fB: [-0.2, 0], eF: [0.2, 1.78], hF: [0.26, 2.12], eB: [-0.22, 1.72], hB: [-0.16, 2.02] },
  };
  const JOINTS = Object.keys(POSE.ready);
  // 수비 실패: 공에 맞아 뒤로 발라당. [시각(초), 자세] 맞고 젖혀짐 → 엉덩방아 → 등이 닿으며 두 다리가 번쩍 → 대자로 뻗음 → 윗몸 일으킴
  const FALL = [
    [0.09, { hip: [-0.12, 0.64], sh: [-0.38, 1.08], hd: [-0.5, 1.26], kF: [0.24, 0.8], fF: [0.52, 0.52], kB: [0.12, 0.36], fB: [0.12, 0.02], eF: [-0.14, 1.22], hF: [0.06, 1.38], eB: [-0.24, 1.32], hB: [-0.1, 1.54] }],
    [0.2, { hip: [-0.26, 0.2], sh: [-0.7, 0.46], hd: [-0.9, 0.52], kF: [0.02, 0.54], fF: [0.3, 0.86], kB: [-0.04, 0.52], fB: [0.14, 0.9], eF: [-0.66, 0.75], hF: [-0.56, 0.98], eB: [-0.86, 0.7], hB: [-0.92, 0.95] }],
    [0.31, { hip: [-0.34, 0.27], sh: [-0.83, 0.13], hd: [-1.05, 0.15], kF: [-0.3, 0.7], fF: [-0.32, 1.12], kB: [-0.46, 0.68], fB: [-0.66, 1.05], eF: [-0.62, 0.06], hF: [-0.4, 0.05], eB: [-1.06, 0.07], hB: [-1.3, 0.07] }],
    [0.42, { hip: [-0.32, 0.13], sh: [-0.84, 0.12], hd: [-1.06, 0.15], kF: [0.0, 0.42], fF: [0.18, 0.04], kB: [0.1, 0.16], fB: [0.5, 0.07], eF: [-0.62, 0.06], hF: [-0.4, 0.05], eB: [-1.06, 0.07], hB: [-1.3, 0.07] }],
    [0.46, null], // 잠깐 뻗어 있음
    [0.58, { hip: [-0.26, 0.18], sh: [-0.42, 0.66], hd: [-0.4, 0.88], kF: [0.08, 0.46], fF: [0.16, 0.02], kB: [0.06, 0.4], fB: [0.02, 0.02], eF: [-0.56, 0.4], hF: [-0.6, 0.14], eB: [-0.62, 0.42], hB: [-0.72, 0.16] }],
  ];
  FALL[4][1] = FALL[3][1];
  const fallT = []; // 선수별: 뒤로 넘어지기 시작한 뒤 지난 시간(초). 없으면 null
  function fallPose(t) {
    let i = 0; while (i < FALL.length - 1 && t > FALL[i + 1][0]) i++;
    const A = i || t > FALL[0][0] ? FALL[i] : FALL[0], B = FALL[Math.min(i + 1, FALL.length - 1)], u = B === A ? 0 : clamp((t - A[0]) / (B[0] - A[0]), 0, 1), o = {};
    for (const j of JOINTS) o[j] = [lerp(A[1][j][0], B[1][j][0], u), lerp(A[1][j][1], B[1][j][1], u)];
    return o;
  }
  // 축구부: 손 대신 발로 — 스파이크만 네트를 등지고 오버헤드킥, 리시브·토스는 발등으로, 슬라이딩은 발부터(태클)
  const FOOT = new Set(V.CHARS.filter((c) => c.name.startsWith('축구부')).map((c) => c.id));
  const KICK = {
    lean: { hip: [0.02, 1.16], sh: [-0.24, 1.6], hd: [-0.34, 1.78], kF: [0.3, 1.36], fF: [0.42, 0.98], kB: [0.34, 1.5], fB: [0.62, 1.3], eF: [-0.02, 1.52], hF: [0.18, 1.66], eB: [-0.42, 1.42], hB: [-0.62, 1.34] }, // 뒤로 누우며 반대쪽 다리부터 차올림
    hit: { hip: [0.06, 1.56], sh: [-0.42, 1.36], hd: [-0.6, 1.3], kF: [-0.04, 2.0], fF: [-0.2, 2.42], kB: [0.44, 1.76], fB: [0.52, 1.36], eF: [-0.28, 1.12], hF: [-0.12, 0.94], eB: [-0.6, 1.12], hB: [-0.8, 1.02] }, // 발이 공에 닿음
    after: { hip: [0.04, 1.4], sh: [-0.42, 1.14], hd: [-0.6, 1.1], kF: [-0.2, 1.8], fF: [-0.58, 2.04], kB: [0.4, 1.66], fB: [0.36, 1.22], eF: [-0.32, 0.88], hF: [-0.18, 0.68], eB: [-0.62, 0.88], hB: [-0.74, 0.66] },
    recv: { hip: [-0.06, 0.82], sh: [-0.12, 1.34], hd: [-0.03, 1.54], kF: [0.28, 0.86], fF: [0.46, 0.5], kB: [0.04, 0.43], fB: [-0.06, 0], eF: [0.12, 1.14], hF: [0.32, 1.08], eB: [-0.34, 1.2], hB: [-0.54, 1.06] },
    slide: { hip: [0, 0.18], sh: [-0.44, 0.44], hd: [-0.56, 0.64], kF: [0.42, 0.24], fF: [0.88, 0.2], kB: [0.34, 0.36], fB: [0.12, 0.06], eF: [-0.24, 0.3], hF: [-0.06, 0.4], eB: [-0.6, 0.22], hB: [-0.62, 0.02] },
  };
  const kickOn = (cid, st, blk) => FOOT.has(cid) && st === 'air' && !blk; // 네트를 등지는 동안(스파이크)
  function footPose(o, name, y, air, ballD) {
    const put = (a, b, k) => { for (const j of JOINTS) o[j] = [lerp(a[j][0], b[j][0], k), lerp(a[j][1], b[j][1], k)]; };
    if (air && (name === 'jump' || name === 'set')) put(POSE.land, KICK.lean, clamp(y / 0.45, 0, 1));
    else if (name === 'swing') put(KICK.hit, KICK.hit, 0);
    else if (name === 'follow') put(POSE.land, KICK.after, clamp(y / 0.6, 0, 1));
    else if (name === 'recv' || name === 'set') put(POSE.ready, KICK.recv, ballD < 1.8 ? 1 : 0); // 공이 가까이 왔을 때만 발을 듦
    else if (name === 'slide' || name === 'down') put(KICK.slide, KICK.slide, 0);
  }
  const pstate = []; // 선수별 부드러운 관절 상태
  const setAt = [], setPrev = [], setPh = []; // 토스 동작: 시작 시각 / 공 닿는 순간 기준 진행 시간(초, 음수 = 닿기 전)

  const runSpd = [], backRun = []; window.__runSpd = runSpd;
  function targetPose(pp, idx, v, now) {
    const [x, y, st, blk, spk, chg, sdir, spiked, vx] = pp;
    if (st === 'down' && fallT[idx] != null) return fallPose(fallT[idx]);
    let name = 'ready';
    if (st === 'recv') name = 'recv';
    else if (st === 'blockCharge') name = 'charge';
    else if (st === 'air') name = blk ? 'block' : spiked ? 'follow' : spk ? 'swing' : (idx % 3 === 2 ? 'set' : 'jump');
    else if (st === 'slide') name = 'slide';
    else if (st === 'down') name = 'down';
    else if (st === 'land' || st === 'getup') name = 'land';
    else if (st === 'set') name = 'set';
    const servingMe = v.st === 'serve' && v.srv === idx;
    const spdS = runSpd[idx] || 0; // 부드럽게 만든 속도(멈춤↔달리기가 매 프레임 바뀌며 발을 떠는 것 방지)
    const moving0 = spdS > 0.4 && st === 'run';
    if (servingMe && !moving0 && st !== 'air') name = v.sst === 0 ? 'serve0' : spk || spiked ? 'swing' : 'serve1';
    const groundSwing = name === 'swing' && st !== 'air'; // 기본 서브: 서서 때림(다리는 서 있는 자세)
    const base = POSE[name];
    const out = {};
    for (const j of JOINTS) out[j] = base[j].slice();
    // 점프 토스: 공이 오기 전에 무릎 굽혔다가(준비) 뛰어올라, 정점에서 공을 밀어 올리고 내려옴
    const sph = setPh[idx];
    if (sph != null && st !== 'air' && st !== 'slide' && st !== 'down') {
      const kk0 = clamp((sph + 0.3) / 0.22, 0, 1), kk = sph > 0.12 ? 1 - clamp((sph - 0.12) / 0.25, 0, 1) * 0.5 : kk0 * kk0 * (3 - 2 * kk0);
      for (const j of JOINTS) { out[j][0] = lerp(POSE.setLoad[j][0], POSE.setPush[j][0], kk); out[j][1] = lerp(POSE.setLoad[j][1], POSE.setPush[j][1], kk); }
    }
    if (pp[26] >= 1000 && st === 'run' && name === 'ready') { // 푸시업(데이브): 100개까지 1초에 2번, 그 뒤로는 갈수록 느리게
      const cn = pp[26] % 1000, per = cn < 100 ? 500 : 5000 + (cn - 100) * 50, w = 0.5 + 0.5 * Math.cos(now / Math.min(per, 6000) * TAU), u = cn < 100 ? w : w * w * (3 - 2 * w);
      return { hip: [-0.02, 0.2 + 0.16 * u], sh: [0.5, 0.2 + 0.32 * u], hd: [0.74, 0.27 + 0.33 * u], kF: [-0.44, 0.12 + 0.09 * u], fF: [-0.84, 0.05], kB: [-0.42, 0.14 + 0.09 * u], fB: [-0.8, 0.07],
        eF: [0.42 - 0.06 * (1 - u), 0.3 - 0.02 * u], hF: [0.56, 0.02], eB: [0.4 - 0.06 * (1 - u), 0.32 - 0.02 * u], hB: [0.52, 0.03] };
    }
    if (groundSwing) for (const j of ['hip', 'kF', 'fF', 'kB', 'fB']) out[j] = POSE.serve1[j].slice();
    const holdBall = servingMe && v.sst === 0;
    // 달리기
    const speed = spdS;
    if (name === 'ready' && speed > 0.4) {
      const ph = now / 1000 * (6 + speed * 1.6);
      const a = Math.min(1, speed / 5);
      const sw = Math.sin(ph) * 0.32 * a, lift = Math.max(0, Math.cos(ph)) * 0.16 * a, lift2 = Math.max(0, -Math.cos(ph)) * 0.16 * a;
      out.fF[0] += sw; out.fF[1] += lift; out.kF[0] += sw * 0.6 + 0.05; out.kF[1] += lift * 0.5;
      out.fB[0] -= sw; out.fB[1] += lift2; out.kB[0] -= sw * 0.6 - 0.05; out.kB[1] += lift2 * 0.5;
      out.hF[0] -= sw * 0.7; out.eF[0] -= sw * 0.4; out.hB[0] += sw * 0.7; out.eB[0] += sw * 0.4;
      const lean = 0.08 * a; out.sh[0] += lean; out.hd[0] += lean * 1.3;
      const bob = Math.abs(Math.sin(ph)) * 0.04 * a; for (const j of ['hip', 'sh', 'hd', 'eF', 'hF', 'eB', 'hB']) out[j][1] += bob;
      if (holdBall) { out.eF = [0.24, 1.2 + bob]; out.hF = [0.35, 1.15 + bob]; } // 공 든 손은 고정
    } else if (name === 'ready') {
      const br = Math.sin(now / 420 + idx) * 0.01; for (const j of ['sh', 'hd', 'eF', 'hF', 'eB', 'hB']) out[j][1] += br; // 숨쉬기: 팔도 어깨를 따라 오르내림(팔이 멈춰 있으면 숨을 안 쉬는 것처럼 보임)
    }
    const cidP = charId(v, idx < 3 ? 0 : 1, idx % 3), poseF = cidP === 25 ? raulPose : [6, 45, 46].includes(cidP) ? heroPose : isCast(cidP) ? (FEMALE.has(cidP) ? saraPose : heroPose) : null; // 전용 동작
    if (poseF) poseF(out, name, sph != null, holdBall, speed, y, now, idx, (vx || 0) * (x < 0 ? 1 : -1) * (backRun[idx] ? -1 : 1) < 0 ? -1 : 1, cidP, pp[28]);
    if (FOOT.has(cidP) && !(name === 'swing' && st !== 'air') && name !== 'block') footPose(out, name, y, st === 'air', Math.abs(v.b[0] - x) < 1.6 && (v.b[1] < 2.4 || v.b[4] > 0) ? 0 : 9);
    return out;
  }

  function shade(col, f) {
    let r, g, b;
    if (col[0] === '#') { const n = parseInt(col.slice(1), 16); r = (n >> 16) & 255; g = (n >> 8) & 255; b = n & 255; }
    else { [r, g, b] = col.match(/\d+/g).map(Number); }
    const h = (v) => clamp(Math.round(v * f), 0, 255).toString(16).padStart(2, '0');
    return '#' + h(r) + h(g) + h(b);
  }
  const OUT = 'rgba(30,22,34,.7)';
  let LW = 1;
  // 굴곡 있는 신체 부위: a→b, 시작 폭 w1, 가운데(볼록한 곳 t0) 폭 wm, 끝 폭 w2. 셀 음영 + 외곽선
  // 여러 마디를 한 덩어리로(관절에 외곽선 고리가 안 생기게): 외곽선 전부 → 채우기 전부
  function limb(segs, col) {
    ctx.beginPath();
    for (const s2 of segs) partPath(...s2);
    ctx.lineWidth = LW * 1.3; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = col;
    for (const s2 of segs) { ctx.beginPath(); partPath(...s2); ctx.fill(); } // 마디마다 따로 채움(겹친 곳 구멍 방지)
  }
  function partPath(a, b, w1, wm, w2, t0 = 0.4) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const ux = dx / L, uy = dy / L, nx = -uy, ny = ux;
    const mx = a[0] + dx * t0, my = a[1] + dy * t0;
    ctx.moveTo(a[0] + nx * w1, a[1] + ny * w1);
    ctx.quadraticCurveTo(mx + nx * wm * 1.12, my + ny * wm * 1.12, b[0] + nx * w2, b[1] + ny * w2);
    ctx.arc(b[0], b[1], w2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true); // 끝 둥근 부분이 바깥쪽으로
    ctx.quadraticCurveTo(mx - nx * wm * 1.12, my - ny * wm * 1.12, a[0] - nx * w1, a[1] - ny * w1);
    ctx.arc(a[0], a[1], w1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), true);
    ctx.closePath();
  }
  // 원작처럼 단순하게: 단색 + 얇은 외곽선
  function part(a, b, w1, wm, w2, col, t0 = 0.4) { limb([[a, b, w1, wm, w2, t0]], col); }
  const at = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

  // ===== 캐릭터: 도형을 이어 붙이지 않고, 관절을 따라 매끈한 실루엣 하나로 그림 =====
  // 3점(시작·관절·끝)을 지나는 곡선을 따라 폭 프로필대로 양옆 윤곽을 만들고, 그 윤곽을 부드러운 곡선으로 이음
  function tube(A, B, C, wf, n = 16) {
    // A→C 2차 베지에가 t=0.5에서 B를 지나도록 제어점
    const P = [2 * B[0] - (A[0] + C[0]) / 2, 2 * B[1] - (A[1] + C[1]) / 2];
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const x = u * u * A[0] + 2 * u * t * P[0] + t * t * C[0], y = u * u * A[1] + 2 * u * t * P[1] + t * t * C[1];
      const dx = 2 * u * (P[0] - A[0]) + 2 * t * (C[0] - P[0]), dy = 2 * u * (P[1] - A[1]) + 2 * t * (C[1] - P[1]);
      const L = Math.hypot(dx, dy) || 1;
      const w = wf(t); // 숫자면 양쪽 같게, [n쪽, 반대쪽]이면 비대칭(종아리·엉덩이처럼 한쪽만 볼록)
      pts.push({ x, y, nx: -dy / L, ny: dx / L, tx: dx / L, ty: dy / L, w: Array.isArray(w) ? (w[0] + w[1]) / 2 : w, wa: Array.isArray(w) ? w[0] : w, wb: Array.isArray(w) ? w[1] : w, t });
    }
    return pts;
  }
  // 튜브의 t0~t1 구간을 닫힌 매끈한 경로로(끝은 둥글게)
  function tubePath(pts, t0 = 0, t1 = 1, grow = 0, capA = true, capB = true) {
    const sel = pts.filter((p) => p.t >= t0 - 1e-6 && p.t <= t1 + 1e-6);
    if (sel.length < 2) return;
    const Lp = sel.map((p) => [p.x + p.nx * (p.wa + grow), p.y + p.ny * (p.wa + grow)]);
    const Rp = sel.map((p) => [p.x - p.nx * (p.wb + grow), p.y - p.ny * (p.wb + grow)]).reverse();
    const smooth = (arr, first) => {
      if (first) ctx.moveTo(arr[0][0], arr[0][1]); else ctx.lineTo(arr[0][0], arr[0][1]);
      for (let i = 1; i < arr.length - 1; i++) {
        const mx = (arr[i][0] + arr[i + 1][0]) / 2, my = (arr[i][1] + arr[i + 1][1]) / 2;
        ctx.quadraticCurveTo(arr[i][0], arr[i][1], mx, my);
      }
      const l = arr[arr.length - 1]; ctx.lineTo(l[0], l[1]);
    };
    smooth(Lp, true);
    const e = sel[sel.length - 1], ew = e.w + grow;
    if (capB) ctx.quadraticCurveTo(e.x + e.tx * ew * 1.3, e.y + e.ty * ew * 1.3, Rp[0][0], Rp[0][1]); else ctx.lineTo(Rp[0][0], Rp[0][1]);
    smooth(Rp, false);
    const s0 = sel[0], sw = s0.w + grow;
    if (capA) ctx.quadraticCurveTo(s0.x - s0.tx * sw * 1.3, s0.y - s0.ty * sw * 1.3, Lp[0][0], Lp[0][1]); else ctx.lineTo(Lp[0][0], Lp[0][1]);
    ctx.closePath();
  }
  // 튜브를 감는 좁은 띠(테이핑). tubePath는 마디 점이 2개 미만이면 못 그려서, 경계를 마디 사이에서 직접 구함
  function tapePath(pts, t0, t1, grow) {
    const pt = (t) => { const q = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(q)), a = pts[i], b = pts[i + 1], k = q - i, w = lerp(a.w, b.w, k) + grow, x = lerp(a.x, b.x, k), y = lerp(a.y, b.y, k), nx = lerp(a.nx, b.nx, k), ny = lerp(a.ny, b.ny, k); return [[x + nx * w, y + ny * w], [x - nx * w, y - ny * w]]; };
    const [a, b] = pt(t0), [c, d] = pt(t1);
    ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(b[0], b[1]); ctx.closePath();
  }
  // 레이어: 모양들의 외곽선을 먼저 굵게 한 번에 그리고, 그 위에 색을 채움 → 겉 윤곽만 남고 안쪽 이음선이 없음
  // 셀 음영: 모양 안쪽에서 빛 반대편(뒤·아래)으로 밀린 같은 모양을 어둡게 칠해 초승달 그림자 → 원통이 아니라 입체로 보이게
  let SHADE = null; // { dx, dy } 픽셀
  function layer(shapes) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = OUT; ctx.lineWidth = LW * 1.7;
    for (const sh of shapes) { if (sh.noLine) continue; ctx.beginPath(); sh.path(); ctx.stroke(); }
    for (const sh of shapes) {
      ctx.beginPath(); sh.path(); ctx.fillStyle = sh.col; ctx.fill();
      if (SHADE && !sh.noShade && !sh.noLine) {
        ctx.save(); ctx.clip();
        ctx.translate(SHADE.dx * (sh.sk || 1), sh.shadeX ? 0 : SHADE.dy * (sh.sk || 1)); // shadeX: 등 쪽 그림자만(아래쪽 가장자리 그림자 없음)
        ctx.globalAlpha = 0.24; ctx.fillStyle = '#1a1030';
        ctx.beginPath(); ctx.rect(-1e4, -1e4, 2e4, 2e4); sh.path(); ctx.fill('evenodd'); // 밀린 모양 바깥 = 그림자
        ctx.restore();
      }
    }
  }
  const lerpW = (pairs) => (t) => { // [[t,w],...] 구간 선형
    for (let i = 1; i < pairs.length; i++) if (t <= pairs[i][0]) { const a = pairs[i - 1], b = pairs[i]; return lerp(a[1], b[1], (t - a[0]) / (b[0] - a[0] || 1)); }
    return pairs[pairs.length - 1][1];
  };

  // 큰 활 모양 게이지(서사라 돌풍 게이지처럼): 선수 등 뒤쪽에 아래→위로 차오름. zone = [lo, hi](빛나는 구간), col: 채움 색
  function arcGauge(cx, cy, R, back, v, zone, col, glow, zc, down) { // zc: 빛나는 구간 색(r,g,b), down: 위에서 아래로 참(서사라)
    const h = Math.PI * 0.38 * (down ? -1 : 1), aB = back < 0 ? Math.PI - h : h, aT = back < 0 ? Math.PI + h : -h, A = (t) => aB + (aT - aB) * t;
    const seg = (t0, t1) => { ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = A(t0 + (t1 - t0) * i / 24), px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke(); };
    const lw = Math.max(6, R * 0.14);
    ctx.save(); ctx.lineCap = 'round';
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = lw * 1.2; }
    ctx.lineWidth = lw + 4; ctx.strokeStyle = 'rgba(8,10,24,.75)'; seg(0, 1);
    ctx.lineWidth = lw; ctx.strokeStyle = 'rgba(255,255,255,.28)'; seg(0, 1);
    if (zone) { ctx.strokeStyle = `rgba(${zc || '255,236,110'},${(zc ? 0.75 : 0.55) + (zc ? 0.25 : 0.3) * Math.sin(performance.now() / 70)})`; seg(clamp(zone[0], 0, 1), clamp(zone[1], 0, 1)); }
    ctx.shadowBlur = 0;
    if (v > 0) { ctx.lineWidth = lw * 0.62; ctx.strokeStyle = col; seg(0, clamp(v, 0, 1)); }
    if (zone) { ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; for (const z of zone) { const a = A(clamp(z, 0, 1)); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (R - lw * 0.8), cy + Math.sin(a) * (R - lw * 0.8)); ctx.lineTo(cx + Math.cos(a) * (R + lw * 0.8), cy + Math.sin(a) * (R + lw * 0.8)); ctx.stroke(); } }
    // 바늘 끝 점
    if (v > 0) { const a = A(clamp(v, 0, 1)); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R, lw * 0.42, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // 칼 한 자루: 가운데 (cx, cy), 길이 len, 칼끝 방향 ang
  function drawSword(cx, cy, len, ang, al) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.globalAlpha *= al; const w = len * 0.07;
    ctx.fillStyle = '#e9f1ff'; ctx.strokeStyle = 'rgba(30,40,80,.8)'; ctx.lineWidth = Math.max(0.8, len * 0.025);
    ctx.beginPath(); ctx.moveTo(-len * 0.24, -w); ctx.lineTo(len * 0.4, -w * 0.8); ctx.lineTo(len * 0.52, 0); ctx.lineTo(len * 0.4, w * 0.8); ctx.lineTo(-len * 0.24, w); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#8fb4e8'; ctx.beginPath(); ctx.moveTo(-len * 0.22, 0); ctx.lineTo(len * 0.42, 0); ctx.stroke();
    ctx.fillStyle = '#d8a83a'; ctx.fillRect(-len * 0.29, -w * 2.4, len * 0.06, w * 4.8); ctx.fillStyle = '#4a3050'; ctx.fillRect(-len * 0.46, -w * 0.7, len * 0.18, w * 1.4); ctx.restore();
  }
  // 패링 연출: 공의 세기만큼 많은 칼이 사방으로 퍼졌다가 이사벨에게 돌아옴
  function drawParryFx(v) {
    const now = performance.now();
    for (let i = parryFx.length - 1; i >= 0; i--) {
      const F = parryFx[i], t = (now - F.t0) / 1000; if (t > 1.25) { parryFx.splice(i, 1); continue; }
      const pp = v.p[F.pi]; if (!pp) continue; const hx = SX(pp[0]), hy = SY(pp[1] + 1.0), ox = SX(F.x), oy = SY(F.y);
      ctx.save();
      if (t < 0.18) { ctx.globalCompositeOperation = 'lighter'; const rg = ctx.createRadialGradient(ox, oy, 0, ox, oy, s * 1.3); rg.addColorStop(0, `rgba(230,240,255,${1 - t / 0.18})`); rg.addColorStop(1, 'rgba(120,170,255,0)'); ctx.fillStyle = rg; ctx.fillRect(ox - s * 1.3, oy - s * 1.3, s * 2.6, s * 2.6); ctx.globalCompositeOperation = 'source-over'; }
      for (const k of F.sw) {
        const back = 0.55 + k.o * 0.35, ex = ox + Math.cos(k.a) * k.d * s, ey = oy + Math.sin(k.a) * k.d * s; let px, py, an;
        if (t < back) { const u = 1 - Math.pow(1 - Math.min(1, t / 0.32), 3); px = ox + (ex - ox) * u; py = oy + (ey - oy) * u; an = k.a + Math.max(0, t - 0.32) * k.r; }
        else { const u = clamp((t - back) / 0.26, 0, 1); if (u >= 1) continue; const q = u * u; px = ex + (hx - ex) * q; py = ey + (hy - ey) * q; an = Math.atan2(hy - ey, hx - ex);
          ctx.strokeStyle = `rgba(150,200,255,${0.5 * (1 - u)})`; ctx.lineWidth = Math.max(1, s * 0.02); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - (hx - ex) * 0.12, py - (hy - ey) * 0.12); ctx.stroke(); }
        drawSword(px, py, s * k.l, an, 1);
      }
      ctx.restore();
    }
  }
  // 게이지는 선수·공·네트·이펙트보다 위에: 모아 뒀다가 맨 마지막에 그림
  const topQ = [], onTop = (fn) => topQ.push(fn);
  function flushTop() { for (const fn of topQ) { ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; fn(); ctx.restore(); } topQ.length = 0; }
  // 자세 잔떨림 거르기(그림만): CPU가 리시브 자세를 잠깐 들었다 내렸다 하는 것(파닥거림)과, 짧은 뒷걸음에 몸을 홱 돌렸다 되돌리는 것
  const rcvH = [], bkH = [];
  function calmPose(pp, idx, v, now, isMe) {
    const S = rcvH[idx] || (rcvH[idx] = { on: false, t0: 0, t: 0 }), st = pp[2]; if (isMe) { S.on = false; S.t0 = 0; return pp; }
    if (st === 'recv') { if (!S.t0) S.t0 = now; S.t = now; if (S.on || now - S.t0 >= 70 || v.b && Math.hypot(v.b[0] - pp[0], v.b[1] - pp[1] - 1) < 1.8) { S.on = true; return pp; } return Object.assign([], pp, { 2: 'run' }); }
    S.t0 = 0; if (st === 'run' && S.on && now - S.t < 300 && Math.abs(pp[8] || 0) < 1.5) return Object.assign([], pp, { 2: 'recv' });
    S.on = false; return pp;
  }
  const glowT = []; // 만월의 빛 세기(선수별)
  function drawPlayer(pp, idx, v, now, dt, isMe, isResp) {
    pp = calmPose(pp, idx, v, now, isMe);
    const [x, y, st, blk, spk, chg, sdir] = pp;
    const role = idx % 3, team = idx < 3 ? 0 : 1, R = ROLES[role];
    const T = TEAM[team];
    let f = (x * mir() < 0) ? 1 : -1;
    // 슬라이딩 없이 바로 쓰러졌으면 수비 실패 → 네트를 보던 그대로 뒤로 넘어짐
    if (st !== 'down') fallT[idx] = null; else if (fallT[idx] != null) fallT[idx] += dt; else if (setPrev[idx] && setPrev[idx] !== 'down' && setPrev[idx] !== 'slide') fallT[idx] = 0;
    if (st === 'slide' || (st === 'down' && fallT[idx] == null)) f = sdir * mir();
    // 뒤로 달릴 때(서브 때 제외 — 서브 땐 뒷걸음질): 달리는 방향으로 좌우 반전(빠를 때 뒤집고, 느려지거나 방향 바뀌면 원래대로 — 깜빡임 방지)
    { const sv = st === 'run' && v.st !== 'serve' ? (pp[8] || 0) * mir() : 0, raw = sv * f < 0 && Math.abs(sv) > (backRun[idx] ? 0.6 : 1.2), B = bkH[idx] || (bkH[idx] = { a: 0, z: 0 });
      if (raw) { if (!B.a) B.a = now; B.z = now; } else B.a = 0; const bk = backRun[idx] ? raw || st === 'run' && sv * f >= 0 && Math.abs(sv) < 1.2 && now - B.z < 320 : raw && now - B.a >= (role === 2 && v.st === 'rally' && v.ls === (idx < 3 ? -1 : 1) && v.tc && v.tc[team] >= 1 ? 550 : isMe ? 100 : 190); /* 세터: 우리 공일 때 토스 앞뒤의 짧은 이동은 네트를 본 채로(돌았다가 바로 되돌던 것). 0.55초 넘게 뒤로 달릴 때만 돌아섬 */ // 잠깐(CPU 0.19초, 내 선수 0.1초) 뒤로 갈 때는 몸을 돌리지 않고, 멈춰도 0.32초 뒤에 되돌림: 좌우로 빠르게 뒤집히던 것
      backRun[idx] = bk; if (bk) f = -f; }
    // 달리기 동작용 속도: 빠르게 따라가되(상승 0.08초) 멈춤은 천천히(0.2초), 0.3 m/s 아래는 0
    { const sp0 = st === 'run' ? Math.abs(pp[8] || 0) : 0, cur = runSpd[idx] || 0, k2 = 1 - Math.exp(-dt / (sp0 > cur ? 0.08 : 0.2));
      runSpd[idx] = cur + (sp0 - cur) * k2; if (runSpd[idx] < 0.3 && sp0 < 0.3) runSpd[idx] = Math.max(0, runSpd[idx] - dt * 3); }
    if (st === 'set' && setPrev[idx] !== 'set') setAt[idx] = now; setPrev[idx] = st;
    // 토스 예측: 우리 첫 터치 공이 세터 쪽으로 내려오면, 공이 손에 닿을 시각에 맞춰 미리 점프 동작 시작
    { const side = idx < 3 ? -1 : 1, team2 = idx < 3 ? 0 : 1, ch = v.lu && V.CHARS[v.lu[team2][role]];
      let ph = null;
      if (st === 'set' && setAt[idx]) ph = (now - setAt[idx]) / 1000;
      else if (role === 2 && v.st === 'rally' && v.tc && v.tc[team2] === 1 && !(v.ls === side && v.lr === 2) /* 세터가 첫 터치를 했으면 토스는 다른 선수 몫 */ && v.b[0] * side > 0 && v.b[4] < 0 && Math.abs(v.b[0] - x) < 1.3 && (st === 'run' || st === 'set')) {
        const hC = (ch ? ch.cm : 180) / 100 * 0.95 + 0.7, dy = v.b[1] - hC, vy = -v.b[4], G = C.G;
        const tHit = dy <= 0 ? 0 : (-vy + Math.sqrt(vy * vy + 2 * G * dy)) / G; // 공이 토스 높이까지 오는 시간
        if (tHit < 0.42) ph = -tHit;
      }
      if (ph == null && setPh[idx] != null && setPh[idx] < 0.5 && st !== 'air') ph = setPh[idx] + dt; // 동작 끝까지 이어서
      if (ch && FOOT.has(ch.id)) ph = null; // 축구부 세터: 뛰어오르지 않고 발로 올림
      setPh[idx] = ph != null && ph < 0.5 ? ph : null;
    }
    if (window.__pz) window.__pz(idx, st, f, now);
    const kick = kickOn(charId(v, team, role), st, blk, 0); if (kick) f = (x * mir() < 0) ? -1 : 1; // 오버헤드킥: 네트를 등짐
    const tgt = targetPose(pp, idx, v, now), cid0 = charId(v, team, role), look0 = [6, 25, 45, 46].includes(cid0) || isCast(cid0); // 전용 걸음
    let ps = pstate[idx];
    if (!ps || ps.f !== f) { ps = pstate[idx] = { f, j: JSON.parse(JSON.stringify(tgt)), st }; }
    if (st === 'slide' && ps.st !== 'slide' && mode !== 'menu') SFX.squeak(); // 슬라이딩 신발 소리
    ps.st = st;
    const a = 1 - Math.exp(-dt * (fallT[idx] != null ? 32 : st === 'air' || st === 'set' ? 30 : look0 && runSpd[idx] > 0.4 ? 45 : 18)); // 전용 걸음은 발 디딤이 뭉개지지 않게 바로 따라감
    for (const j of JOINTS) { ps.j[j][0] = lerp(ps.j[j][0], tgt[j][0], a); ps.j[j][1] = lerp(ps.j[j][1], tgt[j][1], a); }
    const J = ps.j, k = R.h / 1.9;
    // 토스: 몸을 펴는 순간 살짝 뛰어오름(그림만)
    const sp2 = setPh[idx], hop = sp2 == null ? 0 : sp2 < 0 ? Math.max(0, Math.sin(Math.PI / 2 * clamp((sp2 + 0.24) / 0.24, 0, 1))) * 0.45 : Math.cos(Math.PI / 2 * clamp(sp2 / 0.34, 0, 1)) * 0.45; // 공에 닿는 순간이 점프 정점
    const fx = SX(x), fy = SY(y + hop), m = s * k * (pp[26] != null && pp[26] >= 0 ? 1 + 0.0006 * (pp[26] % 1000) : 1) * (1 + (v.tall || 0) / 1.85); // 몸풀기(데이브): 푸시업할수록 조금씩 커짐
    LW = Math.max(0.7, m * 0.0085);
    const awk = awkOn(pp, v, team, role); let look = lookOf(v, team, role); look = awk ? awkLook(look) : dress(look, cid0, fitKind(cid0)); // 각성한 백시우 · 옷
    if (mode === 'cpu' && cpuOpts && cpuOpts.shade && team === 1) look = shadeLook(look); // 그림자 상대(스토리·탑)
    if (pp[16] & 2) look = tintLook(look); // 발톱 자국: 선수 전체를 검붉게
    if (pp[20] && COND_RGB[pp[20]]) look = condLook(look, COND_RGB[pp[20]]); // 컨디션: 몸 색(컨디션 동안 계속)
    { const ac = awkColOf(idx); if (ac) look = blackLook(look, ac); }
    if (look.X && look.X.rig === 'selene') { const g = glowT[idx] = lerp(glowT[idx] || 0, pp[15] > 0 ? 1 : 0, 1 - Math.exp(-dt * 6)); if (g > 0.02) look = Object.assign({}, look, { glow: g }); } // 만월(셀레네): 등 뒤의 일식 고리가 서서히 떠오름
    // 그림자
    const shf = Math.max(0.25, 1 - y / 1.5) * (look.hs < 0.6 ? 0.5 : 1);
    ctx.fillStyle = `rgba(20,10,10,${0.28 * shf})`;
    const shX0 = fallT[idx] != null || st === 'getup' ? (J.hip[0] + J.sh[0]) / 2 : 0; // 뒤로 넘어지면 그림자도 몸 아래로
    ctx.beginPath(); ctx.ellipse(fx + shX0 * f * m, SY(0), m * (0.36 + Math.abs(shX0) * 0.3) * shf, m * 0.07 * shf, 0, 0, TAU); ctx.fill();
    if (isMe) {
      ctx.strokeStyle = 'rgba(255,225,80,.95)'; ctx.lineWidth = Math.max(2, m * 0.03);
      ctx.beginPath(); ctx.ellipse(fx, SY(0), m * 0.45, m * 0.1, 0, 0, TAU); ctx.stroke();
    } else if (isResp) {
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1, m * 0.018);
      ctx.beginPath(); ctx.ellipse(fx, SY(0), m * 0.4, m * 0.09, 0, 0, TAU); ctx.stroke();
    }
    // 손이 공에 닿게(공 들고 있기·토스·서브·스파이크): 팔을 공 쪽으로 뻗음(2관절 IK)
    let ik = null;
    { const mm = m * (look.hs || 1), bxS = SX(v.b[0]), byS = SY(v.b[1]), br = Math.max(5, C.BR * 1.7 * s);
      const shX = fx + J.sh[0] * f * mm, shY = fy - J.sh[1] * mm, reach = 0.54 * mm;
      const dB = Math.hypot(bxS - shX, byS - shY), servingMe = v.st === 'serve' && v.srv === idx;
      let want = 0, tx = 0, ty = 0;
      if (kick) { /* 발로 참: 손은 뻗지 않음 */ }
      else if ((st === 'set' || setPh[idx] != null || (st === 'air' && idx % 3 === 2 && !spk && !blk)) && dB < reach + br * 1.5 && v.b[4] < 6) { want = 1; tx = bxS; ty = byS + br * 0.9; } // 토스: 두 손 위로 공이 닿게
      else if (servingMe && v.sst === 0) { want = 1; tx = bxS; ty = byS + br * 0.85; } // 공을 손바닥 위에
      else if (servingMe && v.sst === 1 && !(spk || pp[7]) && v.b[4] > 0 && dB < reach + br) { want = 1; tx = bxS; ty = byS + br * 0.85; } // 토스: 공 따라 손을 들어 올림
      else if ((spk || pp[7] || (servingMe && v.sst >= 1)) && dB < reach * 1.25 + br) { // 때릴 때: 손이 공 뒤쪽에 닿게
        const ux = (shX - bxS) / (dB || 1), uy = (shY - byS) / (dB || 1); want = 1; tx = bxS + ux * br * 0.8; ty = byS + uy * br * 0.8;
      }
      const ks = ikS[idx] || (ikS[idx] = { w: 0, tx, ty });
      if (want) { ks.tx = tx; ks.ty = ty; }
      ks.w += ((want ? 1 : 0) - ks.w) * (1 - Math.exp(-dt * (want ? 40 : 9)));
      if (ks.w > 0.02) ik = { x: (ks.tx - fx) / (f * mm), y: (fy - ks.ty) / mm, w: ks.w };
    }
    const skId = (() => { const lu = v.lu, ch = lu && V.CHARS[lu[team][role]]; return ch && ch.active ? ch.active.id : null; })();
    const noFx = skId === 'typhoon' || skId === 'farset' || skId === 'awaken'; // 서사라·비올라: 스킬 이펙트 없음
    if (skId && !noFx && (pp[15] > 0 || skillFx[idx] && now - skillFx[idx] < 1300)) haloQ.push([skId, fx, fy, m, now, idx, pp[15]]);
    { const gf = ghostFx[idx]; if (gf) { const u = (performance.now() - gf.t0) / gf.dur; if (u > 1) delete ghostFx[idx]; else {
      const wl = ghostLook(look); ctx.save();
      for (let i = 0; i < 7; i++) { const k2 = i / 7, gx = gf.x0 + (gf.x1 - gf.x0) * k2, gy = gf.y0 + (gf.y1 - gf.y0) * k2;
        ctx.globalAlpha = (1 - u) * (0.15 + 0.5 * k2); drawFigure(J, SX(gx), SY(gy), m, f, wl, idx, now); }
      ctx.restore(); ctx.globalAlpha = 1; } } }
    if (awk) awakenAura(fx, fy, m, now, idx, false);
    drawFigure(J, fx, fy, m, f, look, idx, now, ik);
    if (awk) awakenAura(fx, fy, m, now, idx, true); if (pp[34] > 0) voltAura(fx, fy, m, now, idx, pp[34]); if (shockFx[idx] && performance.now() - shockFx[idx] < 700) voltAura(fx, fy, m * 0.9, now, idx, 3, ['#ffc21a', '#ffe680', '#ffffff']); // 감전
    if (pp[16] & 2) { // 맹호 발톱 자국: 몸통에 크게 세 줄
      const mm = m * (look.hs || 1), sx = fx + J.sh[0] * f * mm, sy = fy - J.sh[1] * mm, hx = fx + J.hip[0] * f * mm, hy = fy - J.hip[1] * mm;
      const cx = (sx + hx) / 2, cy = (sy + hy) / 2, L = Math.hypot(sx - hx, sy - hy) * 0.62, ang = Math.atan2(hy - sy, hx - sx) + f * 0.55, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
      ctx.save();
      // 날카로운 할퀸 자국: 양 끝이 뾰족하고 가운데가 넓은 초승달 모양 세 줄(둥근 막대 X)
      const slash = (ox, oy, l, w, col) => {
        const ax = ox - ux * l, ay = oy - uy * l, bx2 = ox + ux * l, by2 = oy + uy * l, bend = mm * 0.035;
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(ox + nx * (w + bend), oy + ny * (w + bend), bx2, by2);
        ctx.quadraticCurveTo(ox - nx * (w - bend) + nx * bend * 0.4, oy - ny * (w - bend) + ny * bend * 0.4, ax, ay); ctx.closePath(); ctx.fill();
      };
      for (let i = -1; i <= 1; i++) {
        const ox = cx + nx * i * mm * 0.075 + ux * i * mm * 0.03, oy = cy + ny * i * mm * 0.075 + uy * i * mm * 0.03, l = L * (i === 0 ? 1 : 0.82);
        slash(ox, oy, l * 1.04, mm * 0.03, 'rgba(25,0,0,.9)');
        slash(ox, oy, l, mm * 0.021, '#d0141e');
        slash(ox + nx * mm * 0.006, oy + ny * mm * 0.006, l * 0.75, mm * 0.007, 'rgba(255,170,150,.9)');
      }
      ctx.restore();
    }
    if (isMe) {
      const top = Math.max(J.hd[1] + 0.12, J.hF[1], J.hB[1]);
      const ay = fy - top * m - m * 0.14 + Math.sin(now / 160) * m * 0.03;
      ctx.fillStyle = '#ffe14d'; ctx.strokeStyle = OUT; ctx.lineWidth = LW * 1.5;
      ctx.beginPath(); ctx.moveTo(fx - m * 0.08, ay - m * 0.11); ctx.lineTo(fx + m * 0.08, ay - m * 0.11); ctx.lineTo(fx, ay); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // 컨디션 표시(서브 때만, 누가 서브하든): 흥분 연기 두 번 뿜뿜 · 방심 팔분음표(♫) · 몰입 별 · 기죽음 세로 물결 4줄. 몸 색은 컨디션 동안 계속
    if (pp[20] && v.st === 'serve') {
      const c = pp[20], hx = fx, hy = fy - m * 2.1, ts = (now - condServeT0) / 1000, M2 = m * 1.45;
      ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (c === 2) { // 흥분: 머리 위로 김이 두 번 뿜뿜
        for (const t0 of [0.15, 0.8]) { const u = (ts - t0) / 0.7; if (u < 0 || u > 1) continue;
          for (const [ox, d] of [[-0.16, 0], [0.16, 0.05]]) { const uu = clamp(u - d, 0, 1), px = hx + ox * M2 * (1 + uu * 0.8), py = hy - uu * M2 * 0.45, rr2 = M2 * (0.07 + uu * 0.13);
            ctx.fillStyle = `rgba(245,245,250,${0.9 * (1 - uu)})`; ctx.strokeStyle = `rgba(120,120,130,${0.6 * (1 - uu)})`; ctx.lineWidth = Math.max(1, M2 * 0.012);
            for (const [ax, ay, ar] of [[0, 0, 1], [-0.6, 0.35, 0.7], [0.6, 0.3, 0.75]]) { ctx.beginPath(); ctx.arc(px + ax * rr2, py + ay * rr2, rr2 * ar, 0, TAU); ctx.fill(); ctx.stroke(); } } }
      } else if (c === 3) { // 방심: 두 개 붙은 팔분음표(♫)
        const bob = Math.sin(now / 260) * M2 * 0.04, x0 = hx + M2 * 0.05, y0 = hy - M2 * 0.05 + bob, w2 = M2 * 0.22, st2 = M2 * 0.32, rr2 = M2 * 0.07;
        ctx.fillStyle = '#3fc86a'; ctx.strokeStyle = '#1d6b36'; ctx.lineWidth = Math.max(1.2, M2 * 0.025);
        for (const nx of [0, w2]) { ctx.beginPath(); ctx.ellipse(x0 + nx - rr2 * 0.8, y0, rr2, rr2 * 0.72, -0.4, 0, TAU); ctx.fill(); ctx.stroke(); }
        ctx.strokeStyle = '#1d6b36'; ctx.lineWidth = Math.max(1.5, M2 * 0.03);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 - st2); ctx.moveTo(x0 + w2, y0); ctx.lineTo(x0 + w2, y0 - st2); ctx.stroke();
        ctx.lineWidth = Math.max(3, M2 * 0.07); ctx.strokeStyle = '#3fc86a'; ctx.beginPath(); ctx.moveTo(x0, y0 - st2); ctx.lineTo(x0 + w2, y0 - st2 - M2 * 0.03); ctx.stroke();
      } else if (c === 1) { // 몰입: 노란 별(반짝)
        const sc = 1 + 0.12 * Math.sin(now / 150), R1 = M2 * 0.17 * sc, R2 = R1 * 0.45, sy = hy - M2 * 0.1;
        ctx.fillStyle = '#ffd93a'; ctx.strokeStyle = '#b07a00'; ctx.lineWidth = Math.max(1.2, M2 * 0.022);
        ctx.beginPath(); for (let i = 0; i < 10; i++) { const a2 = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? R2 : R1; const px = hx + Math.cos(a2) * rr2, py = sy + Math.sin(a2) * rr2; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (c === -1) { // 기죽음: 세로 물결 4줄
        ctx.strokeStyle = '#3a6ee0'; ctx.lineWidth = Math.max(1.5, M2 * 0.025);
        for (let i = 0; i < 4; i++) { const lx = hx + (i - 1.5) * M2 * 0.1, top = hy - M2 * 0.35, len = M2 * 0.42, ph = now / 200 + i;
          ctx.beginPath(); for (let j = 0; j <= 12; j++) { const yy = top + len * j / 12, xx = lx + Math.sin(j / 12 * TAU * 1.5 + ph) * M2 * 0.025; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); }
      }
      ctx.restore();
    }
    // 상태 표시: 록(자물쇠), 발톱 자국(세 줄)
    if (pp[16]) {
      const ix = fx, iy = fy - m * 1.95, z = Math.max(6, m * 0.09);
      if (pp[16] & 96) { // 멸화(하리) 표식: 붉은 불꽃. 봉인되면 크게
        const z2 = z * (pp[16] & 64 ? 1.8 : 1.1), jx = ix + m * 0.3; ctx.fillStyle = pp[16] & 64 ? '#ff3a2a' : '#ff6a4a'; ctx.beginPath(); ctx.moveTo(jx, iy - z2 * 1.4); ctx.quadraticCurveTo(jx + z2 * 1.1, iy - z2 * 0.1, jx, iy + z2 * 0.7); ctx.quadraticCurveTo(jx - z2 * 1.1, iy - z2 * 0.1, jx, iy - z2 * 1.4); ctx.fill();
      }
      if (pp[16] & 1) {
        ctx.strokeStyle = '#c9b6ff'; ctx.lineWidth = z * 0.28; ctx.beginPath(); ctx.arc(ix, iy - z * 0.55, z * 0.55, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#8a6cff'; ctx.fillRect(ix - z * 0.8, iy - z * 0.55, z * 1.6, z * 1.2);
      }
    }
    // 이카로스의 날개(제니): 경기 최고 타점 높이에 화면 전체 가로 점선, 높이 글자는 네트 위에서 그 팀 쪽으로 살짝
    if (pp[21] != null) {
      const ly = SY(pp[21]), side = idx < 3 ? -1 : 1, lbx = SX(side * 0.9), txt = pp[21].toFixed(2) + ' m';
      ctx.save(); ctx.setLineDash([Math.max(6, s * 0.18), Math.max(4, s * 0.12)]); ctx.lineWidth = Math.max(1.5, s * 0.035);
      ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.moveTo(-40, ly + 1); ctx.lineTo(W + 40, ly + 1); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,214,120,.85)'; ctx.beginPath(); ctx.moveTo(-40, ly); ctx.lineTo(W + 40, ly); ctx.stroke(); ctx.setLineDash([]);
      const fz = Math.max(11, Math.round(s * 0.3)); ctx.font = `800 ${fz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = fz * 0.22; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(txt, lbx, ly - 3); ctx.fillStyle = '#ffd678'; ctx.fillText(txt, lbx, ly - 3);
      ctx.restore();
    }
    // 충전(제니): 점프를 누르고 있는 동안 게이지 — 니시카와처럼 빛나는 구역(구역 안이면 노랑, 넘으면 빨강)
    const gBack = x * mir() < 0 ? -1 : 1, gR = Math.max(m * 0.95, s * 1.0), gCy = fy - m * 1.0; // 큰 활 게이지: 등 뒤쪽
    if (pp[22] != null && pp[22] >= 0) {
      const gv = pp[22] / 100, zc = (pp[23] >= 0 ? pp[23] : 50) / 100, zl = zc - V.TH_W / 2, zh = zc + V.TH_W / 2;
      onTop(() => arcGauge(fx, gCy, gR, gBack, gv, [zl, zh], gv >= zl && gv <= zh ? '#fff27a' : gv > zh ? '#ff5a5a' : '#ffb84a', 'rgba(255,200,80,.8)'));
    }
    // 헬리오스(루카스): 공중에 있는 동안 발밑 큰 원, 아직 안 날아들었으면 노란 가이드선(앞으로 비스듬히 곧게, 가장 밝은 곳 = 레벨 6~8)
    { const chL = v.lu && V.CHARS[v.lu[team][role]];
      if (chL && chL.traits.some((t) => t.id === 'helios' || t.id === 'dragon') && st === 'air' && !pp[7] && !pp[3]) { const isHel = chL.traits.some((t) => t.id === 'helios');
        const fr = idx < 3 ? 1 : -1, HL = V.HELIOS || { ang: 0.28, step: 0.5 };
        ctx.save();
        { const rx = s * 1.5, ry = s * 0.22, ex = SX(x), ey = SY(0); // 발밑 원(그림자 위치 표시)
          ctx.fillStyle = 'rgba(255,255,255,.10)'; ctx.beginPath(); ctx.ellipse(ex, ey, rx, ry, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1.5, s * 0.05); ctx.stroke();
          ctx.fillStyle = 'rgba(20,30,20,.35)'; ctx.beginPath(); ctx.ellipse(ex, ey, rx * 0.12, ry * 0.3, 0, 0, TAU); ctx.fill(); }
        if (isHel && !pp[28] && pp[29] && V.heliosGuide) { // 스파이크 점프일 때만 // 처음부터 끝까지(네트 앞·착지) 다 보이게, 두께는 공 지름의 절반, 가운데로 갈수록 진함(가장 진한 곳 220 km/h)
          const gd = V.heliosGuide(chL.id, x, y, idx < 3 ? -1 : 1), n = Math.max(8, Math.ceil(gd.L / 0.08));
          ctx.lineCap = 'butt'; ctx.lineWidth = Math.max(5, C.BR * 1.7 * s);
          for (let i = 0; i < n; i++) {
            const d0 = gd.L * i / n, d1 = gd.L * (i + 1) / n, w = V.heliosW((d0 + d1) / 2 / gd.L), k = V.heliosKmh(w);
            const x0 = gd.hx + gd.f * gd.cs * d0, y0 = gd.hy - gd.sn * d0, x1 = gd.hx + gd.f * gd.cs * d1, y1 = gd.hy - gd.sn * d1;
            ctx.strokeStyle = k >= 200 ? 'rgba(255,120,10,.98)' : `rgba(255,${Math.round(240 - 90 * w * w)},${Math.round(140 - 130 * w * w)},${0.25 + 0.7 * w * w})`;
            ctx.beginPath(); ctx.moveTo(SX(x0), SY(y0)); ctx.lineTo(SX(x1), SY(y1)); ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
    // 청룡(류현): 발밑 청룡 게이지(파랑) + 공중에서 모으는 기 게이지(100~112%가 최대 구역, 넘으면 빨강)
    if (pp[25] != null && pp[25] >= 0) { // 청룡(류현): 공중에 멈춰 게이지가 위에서부터 줄어듦(남은 게 적을수록 셈, 0이면 발사). 정해진 구역 없음
      const u0 = clamp(pp[25] / 100, 0, 1), left = 1 - u0, used = V.kiF(v.lu[team][role], v.bt && v.bt[team] ? v.bt[team][role] || 0 : 0, u0); // used: 지금 떼면 나갈 위력
      onTop(() => { ctx.save(); const ar = gR * 0.95, rg = ctx.createRadialGradient(fx, gCy, ar * 0.2, fx, gCy, ar);
      rg.addColorStop(0, 'rgba(160,220,255,.05)'); rg.addColorStop(0.75, `rgba(80,170,255,${0.12 + 0.3 * used})`); rg.addColorStop(1, 'rgba(80,170,255,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(fx, gCy, ar, 0, TAU); ctx.fill(); ctx.restore(); });
      onTop(() => arcGauge(fx, gCy, gR, gBack, left, null, used >= 0.95 ? '#ffffff' : `rgb(${Math.round(90 + 150 * used)},${Math.round(190 + 50 * used)},255)`, 'rgba(90,180,255,.9)'));
    }
    // 몸풀기(데이브): 푸시업 개수
    if (pp[26] != null && pp[26] >= 1000) onTop(() => {
      const fz = Math.max(10, Math.round(m * 0.12)); ctx.font = `800 ${fz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = fz * 0.22; ctx.strokeStyle = 'rgba(0,0,0,.7)'; const tx2 = '푸시업 ' + (pp[26] % 1000); ctx.strokeText(tx2, fx, fy - m * 1.0); ctx.fillStyle = '#ffd080'; ctx.fillText(tx2, fx, fy - m * 1.0);
    });
    // 타이어(마이크): 허리에 묶은 밧줄로 바닥의 타이어를 끌고 다님(끊어지면 사라짐)
    if (pp[27] >= 1 && pp[27] < 2) {
      let tp = tirePos[idx]; const L = 0.95;
      if (!tp || Math.abs(tp.x - x) > 3.5) tp = tirePos[idx] = { x: x + (idx < 3 ? -L : L), d: 0 };
      const x0 = tp.x; if (Math.abs(x - tp.x) > L) tp.x = x - Math.sign(x - tp.x) * L;
      const mv = Math.abs(tp.x - x0) / Math.max(dt, 0.001); tp.d += Math.abs(tp.x - x0);
      const tx = SX(tp.x), ty = SY(0), bob = mv > 0.3 ? Math.abs(Math.sin(tp.d * 9)) * m * 0.03 : 0, wx = fx, wy = fy - m * 0.98, rw = m * 0.25, rh = m * 0.085, th = m * 0.13;
      ctx.save(); ctx.lineCap = 'round';
      if (mv > 0.8) for (let i = 0; i < 4; i++) { const u = ((now / 380 + i * 0.25) % 1), dir = Math.sign(tp.x - x) * mir(); ctx.fillStyle = `rgba(225,215,200,${0.4 * (1 - u)})`; ctx.beginPath(); ctx.arc(tx + dir * m * (0.2 + u * 0.45), ty - m * 0.05 * (1 + u * 3), m * (0.04 + u * 0.07), 0, TAU); ctx.fill(); }
      ctx.fillStyle = 'rgba(20,10,10,.3)'; ctx.beginPath(); ctx.ellipse(tx, ty + 1, rw * 1.15, rh * 1.1, 0, 0, TAU); ctx.fill();
      const slack = Math.max(0, L - Math.abs(x - tp.x)) * s * 0.35; // 밧줄: 당겨지면 팽팽하게
      ctx.strokeStyle = '#5a4020'; ctx.lineWidth = Math.max(2.5, m * 0.034); ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo((wx + tx) / 2, (wy + ty - th) / 2 + slack, tx, ty - th * 0.8 - bob); ctx.stroke();
      ctx.strokeStyle = '#c9a060'; ctx.lineWidth = Math.max(1.2, m * 0.018); ctx.stroke();
      ctx.fillStyle = '#17171a'; ctx.beginPath(); ctx.ellipse(tx, ty - bob, rw, rh, 0, 0, Math.PI); ctx.lineTo(tx - rw, ty - th - bob); ctx.ellipse(tx, ty - th - bob, rw, rh, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3c3c44'; ctx.lineWidth = Math.max(1, m * 0.012); for (let i = 1; i < 8; i++) { const a = Math.PI * i / 8, qx = tx + Math.cos(a) * rw, qy = ty - bob + Math.sin(a) * rh; ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(qx, qy - th); ctx.stroke(); }
      ctx.fillStyle = '#2a2a30'; ctx.beginPath(); ctx.ellipse(tx, ty - th - bob, rw, rh, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#0c0c0e'; ctx.beginPath(); ctx.ellipse(tx, ty - th - bob, rw * 0.52, rh * 0.52, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#c9a060'; ctx.lineWidth = Math.max(2, m * 0.035); ctx.beginPath(); ctx.moveTo(wx - m * 0.13, wy); ctx.lineTo(wx + m * 0.13, wy); ctx.stroke(); // 허리 밧줄
      ctx.restore();
    } else if (tirePos[idx]) tirePos[idx] = null;
    // 라울 게이지(땅·공중 같은 게이지): 보라 = 프론트 차징, 주황 = 백차징. 90% 이상이면 밝게 빛나며 준비 완료
    { const gv = pp[17] != null && pp[17] >= 0 ? pp[17] / 100 : pp[31] != null && pp[31] >= 0 ? pp[31] / 100 : -1;
      if (gv >= 0) {
        const auto = !(v.hu && v.hu[team] === role), back = !auto && pp[16] & 16, rdy = gv >= 0.9;
        onTop(() => arcGauge(fx, gCy, gR, gBack, gv, [0.9, 1], back ? (rdy ? '#ffb347' : '#ff8a2a') : rdy ? '#d77bff' : '#9a55e8', back ? 'rgba(255,140,40,.95)' : 'rgba(190,80,255,.95)'));
      } }
    // 패링(이사벨): 옆에 교차한 칼 문양, 테두리가 차오르고 숫자로 스택 표시
    if (pp[30] != null && pp[30] >= 0) {
      const bt = v.bt && v.bt[team] ? v.bt[team][role] || 0 : 0, mx = V.parryMax(bt), gv = clamp(pp[30] / mx, 0, 1), R0 = Math.max(15, m * 0.2), px = fx + gBack * (m * 0.42 + R0), py = fy - m * 1.35;
      onTop(() => { ctx.save(); ctx.fillStyle = 'rgba(12,12,28,.82)'; ctx.beginPath(); ctx.arc(px, py, R0, 0, TAU); ctx.fill();
      ctx.lineWidth = Math.max(3, R0 * 0.2); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.stroke();
      if (gv > 0) { ctx.strokeStyle = gv >= 1 ? `rgba(255,240,150,${0.8 + 0.2 * Math.sin(now / 90)})` : '#7fc4ff'; ctx.shadowColor = '#7fc4ff'; ctx.shadowBlur = 8 * gv; ctx.beginPath(); ctx.arc(px, py, R0, -Math.PI / 2, -Math.PI / 2 + TAU * gv); ctx.stroke(); ctx.shadowBlur = 0; }
      for (const d of [-1, 1]) drawSword(px, py - R0 * 0.08, R0 * 1.15, d * Math.PI / 4 - Math.PI / 2, gv > 0 ? 1 : 0.55);
      const fz = Math.max(11, R0 * 0.62); ctx.font = `800 ${fz}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineWidth = fz * 0.25; ctx.strokeStyle = 'rgba(0,0,0,.8)'; const tt = String(pp[30]); ctx.strokeText(tt, px, py + R0 * 1.15); ctx.fillStyle = gv >= 1 ? '#fff096' : '#fff'; ctx.fillText(tt, px, py + R0 * 1.15);
      ctx.restore(); });
    }
    // 번개 점프 게이지(점프를 누르고 있는 동안 선수 옆에)
    if (pp[11] != null && pp[11] >= 0) {
      const gv = pp[11] / 100, zc = (pp[13] >= 0 ? pp[13] : 50) / 100, zw = V.TH_W * (v.cl && v.cl[idx < 3 ? 0 : 1] ? V.CLOUD_W : 1), zl = zc - zw / 2, zh = zc + zw / 2; // 뇌운(정소희): 구간이 넓어짐
      onTop(() => arcGauge(fx, gCy, gR, gBack, gv, [zl, zh], gv >= zl && gv <= zh ? '#fff27a' : gv > zh ? '#ff5a5a' : '#7fd3ff', 'rgba(255,230,90,.8)'));
    }
    // 서브 토스 포물선(점프를 누르고 있는 동안: 지금 떼면 공이 날아갈 길)
    if (pp[12] != null && pp[12] >= 0) onTop(() => {
      const chT = view && view.lu ? V.CHARS[view.lu[team][role]] : null, tmx = chT && chT.traits.some((q) => q.id === 'longtoss') ? V.TOSS_LONG : V.TOSS_MAX;
      const cc = pp[12] / 100, fr = x < 0 ? 1 : -1, vy0 = V.TOSS_MIN + (tmx - V.TOSS_MIN) * cc;
      let bx = x + fr * 0.3, by = 1.9, bvx = fr * 0.9 * (chT && V.farToss && V.farToss(chT.id, cc) || 1) * 8.6 / vy0, bvy = vy0, apx = bx, apy = by;
      ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.92)'; // 원작처럼 흰 점선(점)
      for (let i = 0; i < 400 && (by > 0 || bvy > 0); i++) {
        const h = 1 / 60, sp = Math.hypot(bvx, bvy);
        bvx -= V.C.DRAG * sp * bvx * h; bvy -= (V.C.G + V.C.DRAG * sp * bvy) * h; bx += bvx * h; by += bvy * h;
        if (by > apy) { apy = by; apx = bx; }
        if (i % 4 === 0) { ctx.beginPath(); ctx.arc(SX(bx), SY(Math.max(0, by)), Math.max(1.6, s * 0.03), 0, TAU); ctx.fill(); }
      }
      // 최고 높이 표시: 화면 안이면 정점 위, 화면 밖이면 선수 머리 옆
      const inView = SY(apy) > hudTop + 70;
      ctx.fillStyle = '#fff'; ctx.font = `800 ${Math.max(11, s * 0.32)}px sans-serif`; ctx.textAlign = inView ? 'center' : 'left'; ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 4;
      ctx.fillText('최고 ' + apy.toFixed(1) + ' m', inView ? SX(apx) : SX(apx) + s * 0.35, inView ? SY(apy) - 4 : SY(2.6));
      ctx.restore();
    });
    // 이름: 서브 때 화면이 넓어졌다 돌아와도 글자 크기는 그대로(전엔 바뀌는 순간 크기·위치가 튀고 계속 늘었다 줄어 깨져 보였음)
    const fs = Math.round(Math.max(11, m * (sN / s) * 0.17) * 2) / 2, nm = charName(v, team, role), flat = tilt === 0 && zoomK === 1 && shake <= 0;
    ctx.save(); ctx.translate(fx, SY(0)); ctx.scale(1 / wideScale, 1 / wideScale);
    if (flat) { const q = ctx.getTransform(); ctx.setTransform(q.a, q.b, q.c, q.d, Math.round(q.e), Math.round(q.f)); } // 화면 픽셀에 딱 맞춰 또렷하게
    ctx.font = `600 ${fs}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = Math.max(2.5, fs * 0.22); ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.strokeText(nm, 0, fs * 1.35);
    ctx.fillStyle = isMe ? '#ffe14d' : 'rgba(255,255,255,.92)'; ctx.fillText(nm, 0, fs * 1.35); ctx.restore();
  }
  // 캐릭터 겉모습(라인업의 캐릭터 + 팀 유니폼)
  function charId(v, team, role) { const lu = v && v.lu ? v.lu : V.DEFAULT_LINEUP; return lu[team][role]; }
  function charName(v, team, role) { const ch = V.CHARS[charId(v, team, role)]; return ch ? ch.nick || ch.name : V.NAMES[team][role]; } // nick: 경기 화면에서만 쓰는 짧은 이름
  // 검붉은 필터: 모든 색을 어두운 붉은색 쪽으로
  function tintCol(col) {
    if (typeof col !== 'string' || !(col[0] === '#' || col.startsWith('rgb'))) return col;
    let r, g2, b; if (col[0] === '#') { const n = parseInt(col.slice(1, 7), 16); r = (n >> 16) & 255; g2 = (n >> 8) & 255; b = n & 255; } else [r, g2, b] = col.match(/\d+/g).map(Number);
    const L = (r * 0.3 + g2 * 0.59 + b * 0.11) / 255, k2 = 0.55;
    const h = (x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0');
    return '#' + h(lerp(r, 40 + 150 * L, k2)) + h(lerp(g2, 6 + 30 * L, k2)) + h(lerp(b, 10 + 30 * L, k2));
  }
  // 컨디션 몸 색: 흥분 빨강 · 방심 초록 · 몰입 노랑 · 기죽음 파랑(밝기는 살리고 색만 물들임)
  const COND_RGB = { 2: [235, 60, 50], 3: [60, 200, 90], 1: [250, 210, 50], '-1': [60, 110, 235] };
  function condLook(o, t) {
    if (Array.isArray(o)) return o.map((x) => condLook(x, t));
    if (o && typeof o === 'object') { const r = {}; for (const k2 in o) r[k2] = condLook(o[k2], t); return r; }
    if (typeof o !== 'string' || !(o[0] === '#' || o.startsWith('rgb'))) return o;
    let r, g2, b; if (o[0] === '#') { const n = parseInt(o.slice(1, 7), 16); r = (n >> 16) & 255; g2 = (n >> 8) & 255; b = n & 255; } else [r, g2, b] = o.match(/\d+/g).map(Number);
    const L = (r * 0.3 + g2 * 0.59 + b * 0.11) / 255, f = 0.35 + 0.75 * L, k2 = 0.45, h = (x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0');
    return '#' + h(lerp(r, t[0] * f, k2)) + h(lerp(g2, t[1] * f, k2)) + h(lerp(b, t[2] * f, k2));
  }
  let condServeT0 = 0, condPrevSt = ''; // 서브 순간(컨디션 연기 타이밍)
  const ghostCache = new WeakMap();
  function ghostLook(look) { // 잔상용: 모든 색을 흰빛·하늘빛으로
    let gl = ghostCache.get(look); if (gl) return gl;
    const wc = (col) => { if (typeof col !== 'string' || !(col[0] === '#' || col.startsWith('rgb'))) return col; return '#dceeff'; };
    const walk = (o) => Array.isArray(o) ? o.map(walk) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k2, v2]) => [k2, walk(v2)])) : wc(o);
    gl = walk(look); ghostCache.set(look, gl); return gl;
  }
  const blackCache = new Map();
  const whiteCol = (col) => { const q = violetCol(col), L = clamp((parseInt(q.slice(1, 3), 16) - 34) / 176, 0, 1); return L > 0.42 ? '#fffdf4' : L > 0.2 ? '#f6c548' : '#d9981c'; }; // 각성한 클레르: 밝은 곳은 흰색, 어두운 곳은 금색
  function violetCol(col) { let r, g2, b; if (col[0] === '#') { const h3 = col.length < 7 ? col.slice(1, 4).split('').map((q) => q + q).join('') : col.slice(1, 7), n = parseInt(h3, 16); r = (n >> 16) & 255; g2 = (n >> 8) & 255; b = n & 255; } else [r, g2, b] = col.match(/\d+/g).map(Number); // 각성한 엘리오: 밝기는 두고 색만 보라로
    const L = (r * 0.3 + g2 * 0.59 + b * 0.11) / 255, h = (x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0'); return '#' + h(34 + 176 * L) + h(10 + 118 * L) + h(74 + 181 * L); }
  function blackLook(look, md) { const key = (md || '') + (look.X && look.X.rig || '') + JSON.stringify(look.hair) + look.num + (look.X && look.X.g ? look.X.g.id : '') + (look.X && look.X.fk || ''); let r = blackCache.get(key); if (r) return r; // 각성한 라울: 몸 전체가 검정(윤곽만 아주 희미하게)
    const w = (o, k) => Array.isArray(o) ? o.map((q) => w(q, k)) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k2, v2]) => [k2, w(v2, k2)])) : typeof o === 'string' && /^(#|rgb)/.test(o) ? (md === 'violet' ? (/line/i.test(k || '') ? '#b98cff' : '#3b1674') : md === 'white' ? (/line/i.test(k || '') ? '#a86a10' : whiteCol(o)) : /line/i.test(k || '') ? '#6a2a30' : '#08080b') : o;
    r = w(look, ''); if (blackCache.size > 40) blackCache.clear(); blackCache.set(key, r); return r; }
  const awkColOf = (i) => (mode === 'cpu' && cpuOpts && (cpuOpts.story || cpuOpts.raid) && !MV && window.Story && Story.awkCol ? Story.awkCol(i) : '');
  const shadeCache = new Map();
  function shadeCol(col) { // 그림자: 색을 거의 지우고 어두운 보랏빛으로(밝은 곳만 희미하게 남김)
    if (typeof col !== 'string' || !(col[0] === '#' || col.startsWith('rgb'))) return col;
    let r, g2, b; if (col[0] === '#' && col.length < 7) return col; if (col[0] === '#') { const n = parseInt(col.slice(1, 7), 16); r = (n >> 16) & 255; g2 = (n >> 8) & 255; b = n & 255; } else [r, g2, b] = col.match(/\d+/g).map(Number);
    const L = (r * 0.3 + g2 * 0.59 + b * 0.11) / 255, h = (x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0');
    return '#' + h(20 + 52 * L) + h(14 + 44 * L) + h(38 + 92 * L);
  }
  function shadeLook(look) { const key = (look.X && look.X.rig || '') + JSON.stringify(look.hair) + look.num + (look.X && look.X.g ? look.X.g.id : '') + (look.X && look.X.fk || ''); let r = shadeCache.get(key); if (r) return r;
    const w = (o) => Array.isArray(o) ? o.map(w) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k2, v2]) => [k2, w(v2)])) : shadeCol(o); r = w(look); shadeCache.set(key, r); return r; }
  function tintLook(o) { if (Array.isArray(o)) return o.map(tintLook); if (o && typeof o === 'object') { const r = {}; for (const k2 in o) r[k2] = tintLook(o[k2]); return r; } return tintCol(o); }
  // 얼굴형 3가지(성별별): r 둥근 / m 중간 / a 각진. 남자는 라울 = a, 여자는 서사라 = m 이 기준. 이마~입은 성별 공통이고 턱선(jaw)과 턱 밑 그늘(sh)만 다름. 좌표는 머리 좌표 H(u, v)
  const FACE_TOP = { 1: [[-0.6, 0.5], [0.1, 1.0], [0.8, 0.72], [0.93, 0.2], [0.915, -0.08], [0.945, -0.24], [0.995, -0.35, 1], [0.92, -0.42], [0.9, -0.47, 1], [0.925, -0.525], [0.885, -0.57, 1], [0.89, -0.615]],
    0: [[-0.6, 0.5], [0.1, 1.0], [0.78, 0.8], [0.92, 0.36], [0.945, 0.12], [0.91, -0.02], [0.955, -0.2], [1.02, -0.36, 1], [0.94, -0.42], [0.915, -0.47, 1], [0.935, -0.53], [0.9, -0.58, 1], [0.91, -0.64]] };
  const FACE_JAW = {
    1: { r: { jaw: [[0.86, -0.65], [0.835, -0.72], [0.755, -0.785], [0.6, -0.825], [0.41, -0.8], [0.21, -0.705], [0.04, -0.555], [-0.08, -0.4]], sh: [[0.02, -0.38], [0.2, -0.575], [0.42, -0.7], [0.72, -0.76, 1]] },
      m: { jaw: [[0.85, -0.66], [0.815, -0.745], [0.7, -0.815], [0.42, -0.76], [0.05, -0.52]], sh: [[0.02, -0.35], [0.36, -0.6], [0.72, -0.78, 1]] },
      a: { jaw: [[0.865, -0.67], [0.85, -0.765], [0.775, -0.838], [0.67, -0.838], [0.52, -0.775], [0.36, -0.71], [0.2, -0.645], [0.09, -0.565], [0.01, -0.44]], sh: [[0.02, -0.35], [0.14, -0.5], [0.28, -0.6], [0.72, -0.79, 1]] } },
    0: { r: { jaw: [[0.88, -0.69], [0.865, -0.765], [0.79, -0.835], [0.64, -0.868], [0.45, -0.84], [0.25, -0.745], [0.08, -0.6], [-0.05, -0.43]], sh: [[0.02, -0.4], [0.22, -0.61], [0.44, -0.74], [0.74, -0.8, 1]] },
      m: { jaw: [[0.885, -0.7], [0.88, -0.785], [0.81, -0.855], [0.69, -0.868], [0.54, -0.81], [0.36, -0.725], [0.18, -0.615], [0.02, -0.475]], sh: [[0.02, -0.35], [0.3, -0.58], [0.72, -0.81, 1]] },
      a: { jaw: [[0.885, -0.7], [0.885, -0.79], [0.82, -0.862], [0.7, -0.882], [0.58, -0.837], [0.44, -0.781], [0.3, -0.725], [0.16, -0.667], [0.06, -0.58], [-0.02, -0.46]], sh: [[0.02, -0.35], [0.12, -0.52], [0.26, -0.645], [0.72, -0.82, 1]] } },
  };
  // 일러스트를 보고 나눈 얼굴형. 여기 없는 선수는 기준 얼굴(남 a, 여 m)
  const FACE_OF = {};
  for (const [k, ids] of [['r', 'heesung seolhwa minjun youngseop hongsi lysia sodam tania'], ['m', 'yama jaehyun sang clyde zero ryu claire siwoo siwooA yuri'], ['a', 'halla elio sif']]) for (const n of ids.split(' ')) FACE_OF[n] = k; // 열쇠 = look.rig
  const faceG = (H, fem, rig) => { const g = fem ? 1 : 0, t = FACE_JAW[g][FACE_OF[rig] || (fem ? 'm' : 'a')], q = (a) => a.map((v) => H(...v)); return { face: q([...FACE_TOP[g], ...t.jaw, [-0.3, -0.28]]), sh: [H(-0.6, -0.05, 1), ...q(t.sh), H(0.8, -1.3, 1), H(-0.7, -1.3, 1)] }; };
  const FEMALE = new Set([4, 5, 9, 10, 12, 17, 18, 23, 26, 31, 33, 38, 39, 41, 42, 43, 51, 53, 54, 56, 118, 120, 126, 169, 170, 171, V.SARA_SE]); // 여자 선수(몸통 윤곽을 조금 다르게)
  // 각성한 백시우: 선수 목록에는 없고 백시우(58)의 겉모습만 바뀜(각성 중 · 스토리 마지막 경기)
  const AWK_LOOK = { rig: 'siwooA', hair: ['short', '#f4f7ff'], skin: '#f3dcd2', pal: { white: '#f8f9fd', black: '#17171d', line: '#1b1a24', sock: '#f8f9fd', skin: '#f3dcd2', hair: '#eef3ff', h2: '#17161f', shirt: '#f4f5fa', a1: '#c9a24a', gold: '#c9a24a', gold2: '#8a6a2c', trim: '#c9a24a', bot: '#eceef5', under: '#1f2130', pad: '#1c1d26', shoe: '#f6f7fb', sole: '#c9a24a', mark: '#1f2130' } };
  const awkOn = (pp, v, team, role) => charId(v, team, role) === 58 && (pp[33] === 1 || (team === 0 && mode === 'cpu' && !!cpuOpts && !!cpuOpts.mod && !!cpuOpts.mod.awk));
  const awkLook = (look) => Object.assign({}, look, { X: AWK_LOOK, hair: AWK_LOOK.hair, skin: AWK_LOOK.skin });
  function lookOf(v, team, role, cidOverride) {
    const T = TEAM[team], ch = V.CHARS[cidOverride != null ? cidOverride : charId(v, team, role)];
    const skin = ch && typeof ch.look.skin === 'string' ? ch.look.skin : SKIN[ch ? ch.look.skin : 0];
    const jersey = ch && ch.look.jersey ? ch.look.jersey : role === 2 ? T.setter : T.main;
    return { band: ch && ch.look.band, wrist: ch && ch.look.wrist, jersey, sleeveless: !!(ch && ch.look.sleeveless), shorts: ch && (ch.look.pants || ch.look.shortsCol) || T.shorts, pants: ch && ch.look.pants, skin, sock: '#f7f7fa', sockB: '#d9dae2',
      shoe: ch && ch.look.shoeCol || (team ? '#2b2b33' : '#f4f4f8'), shoeAcc: (ch && ch.look.shoeAccCol) || (ch && ch.look.shoeCol ? '#3a3a42' : null) || (team ? '#e0405a' : '#2f6fd0'), trim: ch && ch.look.trimCol || (role === 2 ? '#ffffff' : T.trim), pad: ch && ch.look.padCol || '#1c1c22',
      fem: FEMALE.has(cidOverride != null ? cidOverride : charId(v, team, role)), bw: ch && ch.look.bw || 1, armSleeve: ch && ch.look.sleeve, sleeveCol: ch && ch.look.sleeveCol, longSleeve: ch && ch.look.longSleeve, hood: ch && ch.look.hood, goggles: ch && ch.look.goggles, ribbon: ch && ch.look.ribbon, hairTip: ch && ch.look.hairTip, curls: ch && ch.look.curls, hs: ch ? (ch.look.hs || ch.cm < 120 ? ch.cm / 185 : clamp(ch.cm / 185, 0.9, 1.1)) /* 박소인(60 cm)은 실제 비율로 */ : 1,
      eye: ch && ch.look.eye || ['#3a2a22', '#2a3a6a', '#2e5a3a', '#5a2a4a'][(cidOverride != null ? cidOverride : role + team * 3) % 4], hair: ch ? ch.look.hair : HAIR[team * 3 + role], X: ch ? ch.look : {}, num: ch ? ch.num : 0 };
  }
  // 몸 전체 그리기(경기 화면·메뉴 초상화 공용). J: 관절(미터, 발 기준), (fx,fy): 발 위치, m: 1m 당 픽셀, f: 바라보는 방향
  const ikS = [];
  function drawFigure(J, fx, fy, m0, f, look, idx, now, ik) {
    if (look.X && look.X.fk) return drawCast(J, fx, fy, m0, f, look, idx, now, ik); // 유니폼·사복을 입힌 모습
    if (look.X && look.X.rig === 'raul') return drawRaul(J, fx, fy, m0, f, look, idx, now, ik); // 전용 그림
    if (look.X && HEROES.has(look.X.rig)) return drawHero(J, fx, fy, m0, f, look, idx, now, ik);
    if (look.X && (look.X.rig === 'gen' || CAST[look.X.rig])) return drawCast(J, fx, fy, m0, f, look, idx, now, ik);
    const m = m0 * (look.hs || 1), bw = look.bw || 1; // 키(cm)만큼 크게·작게, 체격만큼 굵게
    SHADE = { dx: f * m * 0.032, dy: -m * 0.022 }; // 빛은 앞 위에서 → 그림자는 뒤·아래
    const Q = (p) => [fx + p[0] * f * m, fy - p[1] * m];
    const { jersey, shorts, skin, sock, sockB, shoe } = look, skinB = shade(skin, 0.88);
    const hip = Q(J.hip), shd = Q(J.sh), hd = Q(J.hd);
    const kF = Q(J.kF), fF = Q(J.fF), kB = Q(J.kB), fB = Q(J.fB);
    // 팔 길이 고정: 관절 데이터의 방향만 쓰고 위팔·아래팔 길이는 늘 같게(블로킹 때 팔이 늘어나지 않게)
    const UA = 0.29, FA = 0.25;
    const seg = (o, p, L) => { const dx = p[0] - o[0], dy = p[1] - o[1], d = Math.hypot(dx, dy) || 1; return [o[0] + dx / d * L, o[1] + dy / d * L]; };
    const armJ = (el, hn) => { const e = seg(J.sh, el, UA); return [e, seg(e, [hn[0] + e[0] - el[0], hn[1] + e[1] - el[1]], FA)]; };
    let [aeF, ahF] = armJ(J.eF, J.hF); const [aeB, ahB] = armJ(J.eB, J.hB);
    if (ik) { // 2관절 IK: 어깨→목표, 팔꿈치는 원래 자세와 가까운 쪽으로 굽힘
      const S = J.sh, dx = ik.x - S[0], dy = ik.y - S[1], d0 = Math.hypot(dx, dy) || 1e-3, d = clamp(d0, 0.06, UA + FA - 1e-3);
      const base = Math.atan2(dy, dx), A = Math.acos(clamp((UA * UA + d * d - FA * FA) / (2 * UA * d), -1, 1));
      const e1 = [S[0] + Math.cos(base + A) * UA, S[1] + Math.sin(base + A) * UA], e2 = [S[0] + Math.cos(base - A) * UA, S[1] + Math.sin(base - A) * UA];
      const e = Math.hypot(e1[0] - aeF[0], e1[1] - aeF[1]) < Math.hypot(e2[0] - aeF[0], e2[1] - aeF[1]) ? e1 : e2;
      const h = [S[0] + dx / d0 * d, S[1] + dy / d0 * d], w = ik.w;
      aeF = [lerp(aeF[0], e[0], w), lerp(aeF[1], e[1], w)]; ahF = [lerp(ahF[0], h[0], w), lerp(ahF[1], h[1], w)];
    }
    const eF = Q(aeF), hF = Q(ahF), eB = Q(aeB), hB = Q(ahB);
    // 다리: 엉덩이~무릎~발목(발목은 발 위로 살짝). 허벅지 굵게 → 무릎 가늘게 → 종아리 살짝 → 발목 가늘게
    const ankle = (kn, ft) => [ft[0] + (kn[0] - ft[0]) * 0.08, ft[1] + (kn[1] - ft[1]) * 0.08];
    const wm = m * bw, fem = !!look.fem, aw = fem ? 0.8 : 1.08, lw2 = fem ? 0.9 : 1; // 여자 선수: 팔·종아리 가늘게, 허리 잘록, 엉덩이 둥글게
    // 사람다운 다리: 허벅지 굵게 → 무릎 잘록 → 종아리는 뒤쪽만 볼록 → 발목 가늘게(앞·뒤 폭이 다름)
    const legFront = lerpW([[0, 0.112 * wm], [0.2, 0.094 * wm], [0.4, 0.066 * wm * lw2], [0.5, 0.05 * wm * lw2], [0.6, 0.048 * wm * lw2], [0.75, 0.042 * wm * lw2], [0.92, 0.028 * m], [1, 0.032 * m]]);
    const legBack = lerpW([[0, (fem ? 0.112 : 0.106) * wm], [0.15, (fem ? 0.108 : 0.102) * wm], [0.4, 0.068 * wm * lw2], [0.5, 0.052 * wm * lw2], [0.64, 0.068 * wm * lw2], [0.78, 0.05 * wm * lw2], [0.92, 0.03 * m], [1, 0.032 * m]]);
    const legW = (t) => (f > 0 ? [legBack(t), legFront(t)] : [legFront(t), legBack(t)]);
    // 팔: 어깨(삼각근) 둥글게 → 위팔 → 팔꿈치 잘록 → 아래팔 볼록 → 손목 → 손
    const armW = lerpW([[0, 0.072 * wm * aw], [0.12, 0.066 * wm * aw], [0.3, 0.054 * wm * aw], [0.48, 0.04 * wm * aw], [0.6, 0.048 * wm * aw], [0.86, 0.03 * m * aw], [0.93, 0.036 * m * aw], [1, 0.042 * m * aw]]);
    const legT = (hp, kn, ft) => tube(hp, kn, ankle(kn, ft), legW);
    // 팔은 위팔·아래팔 두 마디로(팔꿈치에서 꺾임이 보이게). t는 팔 전체 기준(0 어깨, 0.5 팔꿈치, 1 손)
    const armT = (s0, el, hn) => ({ U: tube(s0, at(s0, el, 0.5), el, (t) => armW(t * 0.5), 8), L: tube(el, at(el, hn, 0.5), hn, (t) => armW(0.5 + t * 0.5), 8) });
    const armPath = (A, t0 = 0, t1 = 1, grow = 0, capA = true, capB = true) => {
      if (t0 < 0.5) tubePath(A.U, t0 * 2, Math.min(1, t1 * 2), grow, capA, t1 <= 0.5 ? capB : true);
      if (t1 > 0.5) tubePath(A.L, Math.max(0, (t0 - 0.5) * 2), (t1 - 0.5) * 2, grow, t0 >= 0.5 ? capA : true, capB);
    };
    const foot = (kn, ft, col) => ({ col, path: () => {
      const an = ankle(kn, ft), d = f, toe = ft[0] + d * m * 0.13, heel = ft[0] - d * m * 0.05, sy = ft[1] + m * 0.008;
      ctx.moveTo(heel, sy); ctx.quadraticCurveTo(heel - d * m * 0.01, an[1] - m * 0.01, an[0] + d * m * 0.02, an[1]);
      ctx.quadraticCurveTo(toe - d * m * 0.02, sy - m * 0.06, toe, sy); ctx.closePath();
    } });
    const XL = look.X || {};
    const legShapes = (hp, kn, ft, sk, sk2, back) => {
      const L = legT(hp, kn, ft);
      if (look.pants) return [ // 긴 바지: 다리 전체를 바지 색으로(무릎 보호대·양말 없음)
        { col: back ? shade(look.pants, 0.8) : look.pants, path: () => tubePath(L) },
        ...(XL.pantStripe && !back ? [{ col: XL.pantStripe, noLine: true, path: () => { // 바지 옆선의 흰 줄 두 개
          for (const o of [-0.025, -0.045]) { const P = [hp, kn, [ft[0], ft[1] - m * 0.06]].map(q => [q[0] + f * m * o, q[1]]), w2 = m * 0.005;
            ctx.moveTo(P[0][0] - w2, P[0][1]); ctx.lineTo(P[1][0] - w2, P[1][1]); ctx.lineTo(P[2][0] - w2, P[2][1]); ctx.lineTo(P[2][0] + w2, P[2][1]); ctx.lineTo(P[1][0] + w2, P[1][1]); ctx.lineTo(P[0][0] + w2, P[0][1]); ctx.closePath(); } } }] : []),
        foot(kn, ft, back ? shade(shoe, 0.85) : shoe),
      ];
      return [
        { col: sk, path: () => tubePath(L) },
        ...(XL.tights ? [{ col: back ? shade(XL.tights, 0.85) : XL.tights, noLine: true, path: () => tubePath(L, 0.12, XL.tightsTo || 0.62, 0.002 * m, false, true) },
          { col: sk, noLine: true, path: () => { for (const [u, w2] of [[0.3, 0.022], [0.47, 0.016]]) { const q = at(hp, kn, u * 1.9), rr = w2 * m; ctx.moveTo(q[0] + rr, q[1]); ctx.ellipse(q[0], q[1], rr, rr * 0.7, 0, 0, TAU); } } }] : []), // 스타킹(찢어진 구멍)
        ...(XL.stockings ? [{ col: back ? shade(XL.stockings, 0.85) : XL.stockings, noLine: true, path: () => tubePath(L, 0.3, 0.93, 0.004 * m, true, false) }] : []), // 무릎 위까지 오는 긴 양말(양쪽)
        ...(back && XL.calfB ? [{ col: XL.calfB, noLine: true, path: () => tubePath(L, 0.56, 0.93, 0.004 * m, true, false) }] : []), // 뒷다리 종아리 슬리브
        ...(XL.warmer ? [{ col: back ? shade(XL.warmer, 0.85) : XL.warmer, path: () => tubePath(L, 0.6, 0.9, 0.016 * m, true, true) }] : []), // 레그워머
        ...(XL.noPad ? [] : XL.padBig ? [{ col: look.pad, path: () => tubePath(L, 0.42, 0.6, 0.012 * m, true, true) }, // 양쪽 무릎 보호대 같은 색(밝은 쪽으로 통일) // 큰 무릎 보호대(무릎을 감싸는 통통한 패드)
          { col: shade(look.pad, 0.84), noLine: true, path: () => tubePath(L, 0.56, 0.6, 0.0125 * m, true, true) }] // 아래쪽 그늘(입체감)
          : [{ col: back ? shade(look.pad, 0.8) : look.pad, noLine: true, path: () => tubePath(L, 0.44, 0.57, 0.003 * m, true, true) }]), // 무릎 보호대(얇게, 다리 모양 따라)
        { col: sk2, noLine: true, path: () => tubePath(L, 0.88, 1, 0.003 * m, true, false) }, // 짧은 발목 양말
        foot(kn, ft, back ? shade(shoe, 0.85) : shoe),
        { col: look.shoeAcc, noLine: true, path: () => { // 운동화 옆 줄무늬
          const an = ankle(kn, ft), d = f, sy = ft[1] - m * 0.012;
          ctx.moveTo(ft[0] - d * m * 0.03, sy); ctx.quadraticCurveTo(an[0] + d * m * 0.04, an[1] + m * 0.03, ft[0] + d * m * 0.09, sy - m * 0.025);
          ctx.lineTo(ft[0] + d * m * 0.085, sy - m * 0.005); ctx.quadraticCurveTo(an[0] + d * m * 0.03, an[1] + m * 0.05, ft[0] - d * m * 0.02, sy + m * 0.008); ctx.closePath();
        } },
      ];
    };
    const armShapes = (s0, el, hn, sk, sleeve) => {
      const A = armT(s0, el, hn);
      return [
        { col: sk, path: () => armPath(A) },
        ...(look.longSleeve ? [{ col: look.longSleeve, noLine: true, path: () => armPath(A, XL.sleeveFrom || 0, 0.86, 0.012 * m, true, false) }, // 긴 소매(트레이닝 상의)
          { col: XL.cuff || look.trim, noLine: true, path: () => XL.cuff ? armPath(A, 0.7, 0.79, 0.013 * m, true, true) : armPath(A, 0.8, 0.86, 0.013 * m, true, true) }]
          : look.sleeveless ? [] : [{ col: look.sleeveCol || sleeve, noLine: true, path: () => armPath(A, 0, 0.25, 0.012 * m, true, false) },
          { col: XL.sleeveTrim || look.trim, noLine: true, path: () => armPath(A, 0.21, 0.25, 0.013 * m, true, true) }]), // 짧은 소매 + 소매 끝 줄
        ...(look.armSleeve ? [{ col: look.armSleeve, noLine: true, path: () => armPath(A, 0.42, 0.86, 0.004 * m, true, true) }] : []), // 팔토시
        ...(XL.armTape && !look.longSleeve ? [{ col: XL.armTape, noLine: true, path: () => { tapePath(A.U, 0.28, 0.4, 0.004 * m); tapePath(A.U, 0.5, 0.6, 0.004 * m); } }] : []), // 어깨·위팔 테이핑(긴 소매면 안 보임)
      ];
    };
    // 몸통: 골반~허리~가슴~어깨를 매끈한 하나의 모양으로
    const dx = shd[0] - hip[0], dy = shd[1] - hip[1], TL = Math.hypot(dx, dy) || 1;
    const nx = -dy / TL * f, ny = dx / TL * f; // 앞쪽 법선
    const TP = (t, w) => [hip[0] + dx * t + nx * w * wm, hip[1] + dy * t + ny * w * wm];
    // 닫힌 매끈한 곡선(점들을 지나는 Catmull-Rom → 베지에): 모서리 없이 둥글게
    const smoothClosed = (P2) => {
      const n = P2.length; ctx.moveTo(P2[0][0], P2[0][1]);
      for (let i = 0; i < n; i++) {
        const p0 = P2[(i - 1 + n) % n], p1 = P2[i], p2 = P2[(i + 1) % n], p3 = P2[(i + 2) % n];
        ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
      }
      ctx.closePath();
    };
    const torsoPts = () => {
      const cv = XL.curvy || 0; // curvy: 굴곡 있는 체형(앞 윤곽과 엉덩이를 조금 더 둥글게)
      const bel = XL.crop ? -0.02 : 0, nf = XL.crop ? 1.7 : 0; // 배가 드러나는 옷: 아랫배를 납작하게(처져 보이지 않게), nf: 아래로 갈수록 퍼지지 않게
      const pf = look.fem ? [TP(0.06, 0.124 + cv * 0.015 + bel - nf * 0.012), TP(0.32, 0.088 + bel * 0.6), TP(0.62, 0.15 + cv * 0.03), TP(0.8, 0.128 + cv * 0.012), TP(0.97, 0.058)] // 여자 선수: 가슴 윤곽을 살짝
        : [TP(0.06, 0.12), TP(0.3, 0.09), TP(0.62, 0.142), TP(0.84, 0.13), TP(0.98, 0.074)]; // 남자 선수: 가슴·어깨 두껍게
      const top = [shd[0] + dx / TL * m * 0.04, shd[1] + dy / TL * m * 0.04];
      const pb = fem ? [TP(0.99, -0.062), TP(0.84, -0.118), TP(0.5, -0.096), TP(0.2, -0.118 - cv * 0.02 * (1 - nf) + nf * 0.01), TP(0.0, -0.142 - cv * 0.025 * (1 - nf) + nf * 0.03)] // 여자 선수: 등·어깨 좁게, 허리 잘록, 엉덩이 둥글게
        : [TP(0.99, -0.082), TP(0.84, -0.146), TP(0.5, -0.104), TP(0.2, -0.114), TP(0.0, -0.13)];
      const h0 = XL.crop ? 0.13 : XL.fit ? 0.08 : 0; // 몸에 붙는 짧은 상의: 밑단을 허리 쪽으로
      const hem = fem ? [TP(-0.02 + h0, -0.13 + nf * 0.025), TP(-0.05 + h0 + (XL.crop ? 0.03 : 0), 0.0), TP(-0.02 + h0, 0.122 + (XL.crop ? -0.03 : 0))] : [TP(-0.02 + h0, -0.122), TP(-0.05 + h0, 0.0), TP(-0.02 + h0, 0.118)]; // 밑단: 둥글게 살짝 내려옴
      // 밑단과 겹치는 옆선 끝점(pf[0]·pb 마지막)은 빼서 허리 옆이 튀어나오지 않게
      if (XL.brief && fem) // 수영복 하의: 몸통 아래 끝을 하의 윗선(골반 TP(0.12, -0.115)~TP(0.12, 0.1))에 딱 맞춤 — 퍼지거나 튀어나오지 않게
        return [...pf.slice(1), top, ...pb.slice(0, 3), TP(0.3, -0.108), TP(0.15, -0.113), TP(0.115, -0.1), TP(0.11, 0.0), TP(0.115, 0.088), TP(0.16, 0.098)];
      return [...pf.slice(1), top, ...pb.slice(0, -1), ...hem];
    };
    const torsoPath = () => smoothClosed(torsoPts());
    // 반바지: 골반 + 양 허벅지 윗부분을 덮는 한 덩어리
    const LFt = legT(hip, kF, fF), LBt = legT(hip, kB, fB);
    const SL = look.pants ? 0.1 : XL.brief ? 0.07 : XL.fit ? 0.21 : 0.27, SG = (look.pants ? 0.002 : 0.012) * m; // 긴 바지면 반바지 자락 없이(치마처럼 보이지 않게)
    const shortsPath = () => {
      tubePath(LBt, 0, SL, SG, true, false);
      tubePath(LFt, 0, SL, SG, true, false);
      // 골반(허리선까지 둥글게)
      const a1 = TP(-0.06, 0.12), a2 = TP(0.12, 0.1), b2 = TP(0.12, fem ? -0.115 : -0.108), b1 = TP(-0.1, fem ? -0.14 : -0.128), c0 = TP(-0.24, 0); // 상의 밑단 안쪽에 숨게(옆으로 삐져나오지 않게)
      ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.quadraticCurveTo(b1[0], b1[1], c0[0], c0[1]); ctx.quadraticCurveTo(a1[0], a1[1], a2[0], a2[1]); ctx.closePath();
    };
    const neckT = tube(at(shd, hd, 0.1), at(shd, hd, 0.4), at(shd, hd, 0.7), () => (fem ? 0.034 : 0.04) * m, 6);

    // 1) 뒤쪽 팔·다리
    layer([...legShapes(hip, kB, fB, skinB, sockB, true), ...armShapes(shd, eB, hB, skinB, shade(jersey, 0.82))]);
    const glove = (h, col) => { if (!XL.gloves) return; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(h[0], h[1], Math.max(1.5, m * 0.04), 0, TAU); ctx.fill(); };
    if (XL.gloves) glove(hB, shade(XL.gloves, 0.85));
    // 2) 몸(목·몸통·반바지)
    layer([
      { col: skinB, path: () => tubePath(neckT) },
      { col: shorts, path: shortsPath },
    ]);
    // 3) 앞다리 + 그 위 반바지 자락
    layer(legShapes(hip, kF, fF, skin, sock, false));
    if (!look.pants) {
      layer([{ col: shorts, path: () => tubePath(LFt, 0, SL, SG, true, false) }]);
      if (XL.shortsStripe) layer(XL.shortsStripe.map((c, i) => ({ col: c, noLine: true, path: () => { const P = [hip, at(hip, kF, SL)].map((q) => [q[0] - f * m * (0.045 + i * 0.016), q[1]]), w2 = m * 0.006; ctx.moveTo(P[0][0] - w2, P[0][1]); ctx.lineTo(P[1][0] - w2, P[1][1]); ctx.lineTo(P[1][0] + w2, P[1][1]); ctx.lineTo(P[0][0] + w2, P[0][1]); ctx.closePath(); } }))); // 반바지 옆선 줄
      if (XL.shortsCloud) { const q = at(hip, kF, SL * 0.75); ctx.strokeStyle = XL.shortsCloud; ctx.lineWidth = Math.max(0.8, m * 0.007); ctx.lineCap = 'round'; // 반바지 앞의 금빛 구름 소용돌이
        for (const [ox, oy, s2] of [[-0.02, 0, 1], [0.03, -0.012, 0.8]]) { ctx.beginPath(); for (let k = 0; k <= 18; k++) { const a = k * 0.6, rr = m * 0.0035 * (1 + k * 0.11) * s2; const x = q[0] + f * m * ox + Math.cos(a) * rr, y = q[1] + m * oy + Math.sin(a) * rr; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(q[0] - f * m * 0.06, q[1] + m * 0.03); ctx.quadraticCurveTo(q[0], q[1] + m * 0.015, q[0] + f * m * 0.06, q[1] + m * 0.03); ctx.stroke(); }
      if (XL.thighBand) { ctx.save(); const q = at(hip, kF, 0.5); ctx.strokeStyle = XL.thighBand; ctx.lineWidth = Math.max(1, m * 0.012); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q[0] - m * 0.055, q[1] - m * 0.01); ctx.lineTo(q[0] + m * 0.055, q[1] + m * 0.01); ctx.stroke(); // 허벅지의 금빛 월계수 밴드
        ctx.fillStyle = XL.thighBand; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(q[0] - m * 0.045 + i * m * 0.03, q[1] - m * 0.012 + i * m * 0.005, m * 0.012, m * 0.005, -0.6, 0, TAU); ctx.fill(); } ctx.restore(); }
      if (XL.shortsPanel) { layer([{ col: XL.shortsPanel, noLine: true, path: () => tubePath(LFt, SL * 0.62, SL - 0.04, SG, true, true) }]); // 반바지 아래쪽 옆판(색 패널)
        const q = at(hip, kF, SL * 0.85); ctx.fillStyle = look.shorts; for (const [a2, b2] of [[0, 0], [1, 0], [0.5, -0.9]]) ctx.fillRect(q[0] + f * m * (a2 * 0.024 - 0.012), q[1] + m * (b2 * 0.024), m * 0.02, m * 0.02); } // 작은 네모 무늬
      layer([{ col: XL.hemCol || look.trim, noLine: true, path: () => tubePath(LFt, SL - 0.05, SL, 0.014 * m, true, true) }]);
    }
    if (XL.hoodDown) { const a = TP(1.02, -0.02), b = TP(1.04, -0.17), c = TP(0.72, -0.16), d = TP(0.8, -0.04); layer([{ col: XL.hoodDown, path: () => { ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]); ctx.quadraticCurveTo(d[0], d[1], a[0], a[1]); ctx.closePath(); } }]); } // 등에 내려놓은 후드(몸통 뒤)
    // 상의는 반바지 위로(반바지 허리·허벅지 윗부분의 각진 끝을 상의 밑단이 덮음)
    layer([{ col: jersey, path: torsoPath, shadeX: true }]); // 몸통: 등 그림자는 두고 아랫배 그림자는 없앰 // 몸통: 등 그림자는 두고 아랫배 그림자는 없앰
    // 유니폼 음영·옆줄·옷깃(입체감): 몸통 안에서만
    ctx.save(); ctx.beginPath(); torsoPath(); ctx.clip();
    { const g0 = TP(0.5, 0.14), g1 = TP(0.5, -0.14), gr = ctx.createLinearGradient(g0[0], g0[1], g1[0], g1[1]);
      gr.addColorStop(0, 'rgba(255,255,255,.10)'); gr.addColorStop(0.45, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
      ctx.fillStyle = gr; ctx.fillRect(Math.min(hip[0], shd[0]) - m, Math.min(hip[1], shd[1]) - m, 2 * m + Math.abs(dx), 2 * m + Math.abs(dy)); }
    const band2 = (t0, t1, w0, w1, col) => { const a = TP(t0, w0), b = TP(t0, w1), c = TP(t1, w1), d = TP(t1, w0); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); };
    if (XL.stripes) for (let i = 0; i < 6; i++) band2(-0.1 + i * 0.2, 0.0 + i * 0.2, -0.4, 0.4, XL.stripes[i % 2]); // 가로 줄무늬
    if (XL.fade) { // 아래로 갈수록 밝아지는 그라데이션 + 점무늬(하프톤) 유니폼
      const a = TP(XL.fadeFrom || 0.62, 0), b = TP(-0.05, 0), fg = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
      fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, XL.fade); ctx.globalAlpha = 0.92; ctx.fillStyle = fg;
      ctx.fillRect(Math.min(hip[0], shd[0]) - m, Math.min(hip[1], shd[1]) - m, 2 * m + Math.abs(dx), 2 * m + Math.abs(dy));
      ctx.fillStyle = XL.fade; ctx.globalAlpha = 0.75; // 경계에 흩어진 점(진한 색 → 밝은 색으로 번지는 느낌)
      if (!XL.noDots) for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const t = (XL.fadeFrom || 0.62) - 0.06 - i * 0.09, q = TP(t, -0.13 + j * 0.05 + (i % 2) * 0.025); ctx.beginPath(); ctx.arc(q[0], q[1], m * (0.0035 + i * 0.002), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1; }
    if (XL.chestTop) band2(XL.yokeT || 0.74, 1.2, -0.4, 0.4, XL.chestTop); // 가슴 위쪽 색
    if (XL.yokeEdge) { const t0 = XL.yokeT || 0.74; ctx.strokeStyle = XL.yokeEdge; ctx.lineWidth = Math.max(0.8, m * 0.008); ctx.fillStyle = XL.chestTop; // 가슴 위 색판 끝의 금빛 구름 무늬 테두리(물결)
      for (let i = 0; i < 6; i++) { const w0 = -0.2 + i * 0.065, q = TP(t0, w0 + 0.032); ctx.beginPath(); ctx.arc(q[0], q[1], m * 0.022, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(q[0], q[1], m * 0.022, 0.2, Math.PI - 0.2); ctx.stroke(); }
      const sp = TP(t0 + 0.07, 0.07); ctx.beginPath(); for (let k = 0; k <= 20; k++) { const a = k * 0.55, rr = m * 0.004 * (1 + k * 0.12); const x = sp[0] + Math.cos(a) * rr, y = sp[1] + Math.sin(a) * rr; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); } // 소용돌이
    if (XL.chestSide) band2(-0.2, 1.2, -0.4, -0.05, XL.chestSide); // 등·옆판 색
    if (XL.galaxy) { ctx.fillStyle = '#e8e4ff'; for (let i = 0; i < 9; i++) { const q = TP(((i * 37) % 100) / 100, (((i * 53) % 100) / 100 - 0.5) * 0.24); ctx.globalAlpha = 0.5 + (i % 3) * 0.2; ctx.beginPath(); ctx.arc(q[0], q[1], m * (0.006 + (i % 2) * 0.004), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 0.35; ctx.strokeStyle = '#9a8ce0'; ctx.lineWidth = Math.max(1, m * 0.008); const g0 = TP(0.05, 0.1), g1 = TP(0.25, -0.02), g2 = TP(0.15, -0.12); ctx.beginPath(); ctx.moveTo(g0[0], g0[1]); ctx.quadraticCurveTo(g1[0], g1[1], g2[0], g2[1]); ctx.stroke(); ctx.globalAlpha = 1; } // 우주 무늬
    if (XL.swimTop) band2(0.6, 0.86, -0.4, 0.4, XL.swimTop); // 안에 입은 수영복 상의
    if (XL.crop) { ctx.globalAlpha = XL.swimTop ? 0.62 : 1; band2(0.46, 1.25, -0.4, 0.4, XL.crop); ctx.globalAlpha = 1; // 크롭 티: 가슴 아래까지만, 배는 맨살(swimTop이 있으면 반투명해서 비침)
      const a = TP(0.46, -0.4), b = TP(0.46, 0.4); ctx.strokeStyle = shade(XL.crop, 0.82); ctx.lineWidth = Math.max(0.8, m * 0.006); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    if (XL.chevron) { const [c1, c2] = XL.chevron; for (const [o, col, w2] of [[0, c1, 0.12], [-0.11, c2, 0.025], [-0.15, c2, 0.02]]) { const a = TP(0.98 + o, -0.06), b = TP(0.7 + o, 0.14), c = TP(0.7 + o - w2, 0.14), d = TP(0.98 + o - w2, -0.06); ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); } } // 가슴의 V자 띠(색 + 가는 줄 두 개)
    if (XL.swoosh) { const [c1, c2] = XL.swoosh; for (const [o, col, lw] of [[0, c1, 0.05], [0.035, c2, 0.012]]) { const a = TP(0.42 + o, 0.16), b = TP(0.05 + o, 0.08), c = TP(-0.1 + o, -0.06); ctx.strokeStyle = col; ctx.lineWidth = m * lw; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]); ctx.stroke(); } } // 아래 앞판의 휘어진 띠
    if (XL.molecule) { ctx.strokeStyle = XL.molecule; ctx.fillStyle = XL.molecule; ctx.lineWidth = Math.max(0.8, m * 0.007); const pts = [TP(0.8, 0.1), TP(0.72, 0.06), TP(0.66, 0.11), TP(0.6, 0.07)]; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); for (const q of pts) { ctx.beginPath(); ctx.arc(q[0], q[1], m * 0.012, 0, TAU); ctx.fill(); } } // 분자 모양 무늬
    if (XL.sunPrint) { const q = TP(0.68, 0.07); ctx.fillStyle = '#f2963a'; ctx.beginPath(); ctx.arc(q[0], q[1], m * 0.026, 0, TAU); ctx.fill(); ctx.strokeStyle = '#f2963a'; ctx.lineWidth = Math.max(0.8, m * 0.006); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.moveTo(q[0] + Math.cos(a) * m * 0.032, q[1] + Math.sin(a) * m * 0.032); ctx.lineTo(q[0] + Math.cos(a) * m * 0.045, q[1] + Math.sin(a) * m * 0.045); ctx.stroke(); }
      const p0 = TP(0.5, 0.02), p1 = TP(0.68, 0.0); ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = Math.max(1, m * 0.012); ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); ctx.fillStyle = '#3a9a5a'; for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.ellipse(p1[0] + s2 * m * 0.018, p1[1], m * 0.022, m * 0.008, s2 * 0.5, 0, TAU); ctx.fill(); }
      const w0 = TP(0.48, 0.1), w1 = TP(0.48, -0.04); ctx.strokeStyle = '#4aa8d8'; ctx.lineWidth = Math.max(1, m * 0.01); ctx.beginPath(); ctx.moveTo(w0[0], w0[1]); ctx.lineTo(w1[0], w1[1]); ctx.stroke(); } // 해·야자수·바다 프린트
    if (XL.bare) { ctx.strokeStyle = shade(look.skin, 0.84); ctx.lineWidth = Math.max(0.8, m * 0.007); ctx.lineCap = 'round'; // 맨몸: 가슴·복근 윤곽만 은은하게
      const c0 = TP(0.7, 0.13), c1 = TP(0.66, 0.02), c2 = TP(0.72, -0.04); ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]); ctx.stroke();
      for (const t of [0.52, 0.4, 0.28, 0.16]) { const a = TP(t, 0.1), b = TP(t, 0.04); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      const v0 = TP(0.58, 0.07), v1 = TP(0.05, 0.075); ctx.beginPath(); ctx.moveTo(v0[0], v0[1]); ctx.lineTo(v1[0], v1[1]); ctx.stroke(); }
    if (XL.xMark) { ctx.strokeStyle = XL.xMark; ctx.lineWidth = Math.max(1, m * 0.016); ctx.lineCap = 'butt'; for (const [a1, b1] of [[[0.95, -0.02], [0.55, 0.16]], [[0.95, 0.16], [0.55, -0.02]]]) { const a = TP(...a1), b = TP(...b1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } } // 가슴의 X자 줄
    if (XL.suspenders) { ctx.strokeStyle = XL.suspenders; ctx.lineWidth = Math.max(1, m * 0.012); ctx.lineCap = 'butt'; for (const w of [0.07, -0.06]) { const a = TP(1.1, w), b = TP(0.02, w + 0.01); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } } // 멜빵
    if (XL.belt) { const [bc, bk] = XL.belt; band2(-0.05, 0.05, -0.4, 0.4, bc); if (bk) { const q = TP(0.0, 0.1); ctx.strokeStyle = bk; ctx.lineWidth = Math.max(1, m * 0.008); ctx.strokeRect(q[0] - m * 0.022, q[1] - m * 0.016, m * 0.044, m * 0.032); } } // 허리띠(+금빛 버클)
    if (XL.hemLine) band2(-0.2, 0.0, -0.4, 0.4, XL.hemLine); // 상의 밑단 색 테두리
    if (XL.raglanLine) { const b = TP(1.04, 0.03), c = TP(0.95, -0.02), d = TP(0.66, -0.4); ctx.strokeStyle = XL.raglanLine; ctx.lineWidth = Math.max(1, m * 0.011); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo(c[0], c[1], d[0], d[1]); ctx.stroke(); } // 래글런 솔기 줄
    if (XL.raglan) { const a = TP(1.25, -0.45), b = TP(1.25, 0.02), c = TP(1.0, 0.0), d = TP(0.62, -0.45); ctx.fillStyle = XL.raglan; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.quadraticCurveTo(c[0], c[1], d[0], d[1]); ctx.closePath(); ctx.fill(); } // 래글런 소매(어깨에서 겨드랑이로 사선)
    if (XL.motif) { ctx.strokeStyle = XL.motif; ctx.lineWidth = Math.max(1, m * 0.011); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; // 아래 앞판의 각진 소용돌이(번개무늬) 문양
      const P2 = (t, w) => TP(t, w), pts = [[0.06, -0.06], [0.06, 0.1], [0.3, 0.1], [0.3, -0.02], [0.18, -0.02], [0.18, 0.05], [0.24, 0.05]]; ctx.beginPath(); pts.forEach(([t, w], i) => { const q = P2(t, w); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke();
      if (XL.motif2) { const a = TP(0.0, -0.02), b = TP(0.0, 0.1), c = TP(0.12, 0.1), d = TP(0.12, 0.03); ctx.fillStyle = XL.motif2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); } }
    if (XL.zip) { const a = TP(1.0, 0.1), b = TP(0.5, 0.115), c = TP(-0.1, 0.11); ctx.strokeStyle = XL.zip; ctx.lineWidth = Math.max(0.8, m * 0.007); ctx.setLineDash([m * 0.008, m * 0.006]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]); ctx.stroke(); ctx.setLineDash([]);
      const z = TP(0.72, 0.112); ctx.fillStyle = XL.zip; ctx.fillRect(z[0] - m * 0.006, z[1], m * 0.012, m * 0.03); } // 지퍼 + 손잡이
    if (XL.sash) { const a = TP(0.95, -0.2), b = TP(0.05, 0.2); ctx.strokeStyle = XL.sash; ctx.lineWidth = m * 0.045; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } // 대각선 띠
    if (XL.numCol && look.num) { const q = TP(XL.numT || 0.5, 0.06); ctx.fillStyle = XL.numCol; ctx.font = `900 ${Math.max(6, m * 0.13)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(look.num), q[0], q[1]); } // 등번호
    if (XL.jacket) { // 열린 재킷: 등·옆을 덮고 앞은 열려 안감이 보임
      const jb = XL.jacketTo != null ? XL.jacketTo : -0.15, e0 = TP(1.1, 0.07), e1 = TP((1.1 + jb) / 2, -0.01), e2 = TP(jb, 0.05), k0 = TP(jb, -0.4), k1 = TP(1.1, -0.4); // jacketTo: 짧은 조끼면 밑단을 위로
      ctx.fillStyle = XL.jacket; ctx.beginPath(); ctx.moveTo(e0[0], e0[1]); ctx.quadraticCurveTo(e1[0], e1[1], e2[0], e2[1]); ctx.lineTo(k0[0], k0[1]); ctx.lineTo(k1[0], k1[1]); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = XL.jacketLining || shade(XL.jacket, 1.3); ctx.lineWidth = Math.max(1, m * 0.016); ctx.beginPath(); ctx.moveTo(e0[0], e0[1]); ctx.quadraticCurveTo(e1[0], e1[1], e2[0], e2[1]); ctx.stroke();
      ctx.strokeStyle = shade(XL.jacket, 0.7); ctx.lineWidth = Math.max(0.8, m * 0.008); const f0 = TP(0.95, -0.06), f1 = TP(0.5, -0.09), f2 = TP(0.1, -0.07); ctx.beginPath(); ctx.moveTo(f0[0], f0[1]); ctx.quadraticCurveTo(f1[0], f1[1], f2[0], f2[1]); ctx.stroke(); } // 주름
    if (!XL.jacket && !XL.stripes && !XL.bare && !XL.crop) { ctx.strokeStyle = look.trim; ctx.globalAlpha = 0.85; ctx.lineWidth = Math.max(1, m * 0.012); ctx.lineCap = 'butt'; // 옆구리 줄(가늘게, 옆선에)
      const s1 = TP(0.82, -0.02), s2 = TP(0.45, -0.035), s3 = TP(0.05, -0.04); ctx.beginPath(); ctx.moveTo(s1[0], s1[1]); ctx.quadraticCurveTo(s2[0], s2[1], s3[0], s3[1]); ctx.stroke(); ctx.globalAlpha = 1; }
    ctx.restore();
    if (!XL.bare) { ctx.strokeStyle = look.trim; ctx.lineWidth = Math.max(1.2, m * 0.018); ctx.lineCap = 'round'; // V넥 옷깃
      const c1 = TP(1.0, 0.07), c0 = TP(0.86, 0.06), c2 = TP(0.97, -0.03); ctx.beginPath(); ctx.moveTo(c1[0], c1[1]); ctx.lineTo(c0[0], c0[1]); ctx.lineTo(c2[0], c2[1]); ctx.stroke(); }
    if (XL.skirt) { // 한복 치마: 가슴 높이에서 시작해 무릎 위까지 종 모양으로 퍼짐(저고리 위에 덮임), 물방울 무늬
      const dn = [hip[0] - shd[0], hip[1] - shd[1]], dl = Math.hypot(dn[0], dn[1]) || 1, ux = dn[0] / dl, uy = dn[1] / dl, D = (q, d, side) => [q[0] + ux * m * d + f * m * side, q[1] + uy * m * d];
      const t0 = TP(0.66, 0.13), t1 = TP(0.66, -0.12), mF = TP(0.15, 0.21), mB = TP(0.15, -0.19), hf = D(hip, 0.32, 0.33), hb = D(hip, 0.33, -0.27); // 앞쪽만 넓게(다리가 앞으로 나와도 안 삐져나오게), 뒤는 원래에 가깝게
      const skirtPath = () => { ctx.moveTo(t0[0], t0[1]); ctx.quadraticCurveTo((t0[0] + t1[0]) / 2, (t0[1] + t1[1]) / 2 - m * 0.01, t1[0], t1[1]); ctx.bezierCurveTo(mB[0], mB[1], hb[0], hb[1] - m * 0.12, hb[0], hb[1]);
        ctx.quadraticCurveTo((hb[0] + hf[0]) / 2, (hb[1] + hf[1]) / 2 + m * 0.03, hf[0], hf[1]); ctx.bezierCurveTo(hf[0], hf[1] - m * 0.12, mF[0], mF[1], t0[0], t0[1]); ctx.closePath(); };
      layer([{ col: XL.skirt, path: skirtPath }]);
      ctx.save(); ctx.beginPath(); skirtPath(); ctx.clip();
      ctx.strokeStyle = shade(XL.skirt, 0.86); ctx.lineWidth = Math.max(0.8, m * 0.008); for (const u of [-0.12, 0.04]) { const a = TP(0.5, u), b = D(hip, 0.3, u * 1.6); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } // 치마 주름
      if (XL.skirtDot) { ctx.fillStyle = XL.skirtDot; ctx.globalAlpha = 0.85; for (let i = 0; i < 10; i++) { const u = (i % 4) / 3, v2 = Math.floor(i / 4) / 2, q = D(hip, 0.05 + v2 * 0.22, -0.22 + u * 0.18 + v2 * 0.02); ctx.beginPath(); ctx.arc(q[0], q[1], m * 0.016, 0, TAU); ctx.fill(); } }
      ctx.restore(); ctx.globalAlpha = 1;
      ctx.strokeStyle = look.trim; ctx.lineWidth = Math.max(1, m * 0.014); ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.quadraticCurveTo((t0[0] + t1[0]) / 2, (t0[1] + t1[1]) / 2 - m * 0.01, t1[0], t1[1]); ctx.stroke(); // 치마 말기
    }
    if (XL.choker) { const q = at(shd, hd, 0.42); ctx.strokeStyle = XL.choker; ctx.lineWidth = Math.max(1.2, m * 0.026); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q[0] - m * 0.036, q[1]); ctx.lineTo(q[0] + m * 0.036, q[1]); ctx.stroke(); } // 초커
    if (XL.scarf) { const q = at(shd, hd, 0.3), t2 = TP(0.55, 0.12); layer([{ col: XL.scarf, path: () => { ctx.ellipse(q[0], q[1], m * 0.075, m * 0.042, 0, 0, TAU); } },
      { col: XL.scarf, path: () => { ctx.moveTo(q[0] + f * m * 0.02, q[1]); ctx.lineTo(q[0] + f * m * 0.07, q[1]); ctx.lineTo(t2[0] + f * m * 0.03, t2[1]); ctx.lineTo(t2[0] - f * m * 0.02, t2[1] + m * 0.01); ctx.closePath(); } }]); } // 목도리
    if (XL.bow) { const q = at(shd, hd, 0.4), b = TP(0.9, 0.11); ctx.strokeStyle = XL.bow; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, m * 0.016); // 목에 두른 가는 리본 + 가슴 앞 나비매듭
      ctx.beginPath(); ctx.moveTo(q[0] - f * m * 0.035, q[1] - m * 0.005); ctx.quadraticCurveTo(q[0] + f * m * 0.02, q[1] + m * 0.04, b[0], b[1]); ctx.stroke();
      ctx.fillStyle = XL.bow; for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] + f * m * 0.035 * s2, b[1] - m * 0.022); ctx.lineTo(b[0] + f * m * 0.035 * s2, b[1] + m * 0.018); ctx.closePath(); ctx.fill(); }
      ctx.lineWidth = Math.max(1, m * 0.013); for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] + f * m * 0.02 * s2, b[1] + m * 0.075); ctx.stroke(); } }
    if (XL.crop) { const k = TP(0.47, 0.13); ctx.fillStyle = XL.crop; ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = Math.max(0.8, m * 0.006); // 앞으로 묶은 매듭과 늘어진 끝
      ctx.beginPath(); ctx.ellipse(k[0], k[1], m * 0.022, m * 0.016, 0, 0, TAU); ctx.fill(); ctx.stroke();
      for (const [dx2, dy2] of [[0.02, 0.06], [-0.012, 0.055]]) { ctx.beginPath(); ctx.moveTo(k[0] - m * 0.008, k[1] + m * 0.01); ctx.lineTo(k[0] + f * m * dx2, k[1] + m * dy2); ctx.lineTo(k[0] + f * m * (dx2 + 0.016), k[1] + m * (dy2 - 0.008)); ctx.lineTo(k[0] + m * 0.008, k[1] + m * 0.01); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
    if (XL.swimTop) { const a = TP(0.86, 0.08), n = at(shd, hd, 0.35); ctx.strokeStyle = XL.swimTop; ctx.lineWidth = Math.max(0.8, m * 0.008); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(n[0] + f * m * 0.01, n[1]); ctx.stroke(); } // 목 뒤로 묶는 수영복 끈
    if (XL.sideTie) { const q = TP(-0.02, -0.03); ctx.strokeStyle = XL.sideTie; ctx.lineWidth = Math.max(0.8, m * 0.007); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] - f * m * 0.012, q[1] + m * 0.07); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + f * m * 0.01, q[1] + m * 0.06); ctx.stroke(); } // 수영복 옆 끈
    if (XL.pendant) { const q = TP(0.88, 0.1); ctx.fillStyle = XL.pendant; ctx.strokeStyle = shade(XL.pendant, 0.6); ctx.lineWidth = Math.max(0.6, m * 0.004); ctx.beginPath(); ctx.moveTo(q[0] - f * m * 0.03, q[1] - m * 0.02); ctx.lineTo(q[0] + f * m * 0.02, q[1] - m * 0.01); ctx.lineTo(q[0] + f * m * 0.004, q[1] + m * 0.04); ctx.closePath(); ctx.fill(); ctx.stroke(); } // 금빛 목 장식
    if (XL.waistband) { const a = TP(0.04, -0.4), b = TP(0.04, 0.4), c = TP(-0.3, 0.4), d = TP(-0.3, -0.4); ctx.save(); ctx.beginPath(); torsoPath(); ctx.clip(); ctx.fillStyle = XL.waistband; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill(); ctx.restore(); // 허리 밴드: 몸통 윤곽 안에서만(밖으로 삐져나오지 않게)
      const k = TP(-0.04, 0.12); ctx.strokeStyle = '#f4f4f8'; ctx.lineWidth = Math.max(0.8, m * 0.006); ctx.beginPath(); ctx.moveTo(k[0], k[1]); ctx.lineTo(k[0] + f * m * 0.01, k[1] + m * 0.08); ctx.moveTo(k[0] - f * m * 0.02, k[1]); ctx.lineTo(k[0] - f * m * 0.012, k[1] + m * 0.07); ctx.stroke(); } // 반바지 허리 밴드 + 끈
    if (XL.cross) { const n = at(shd, hd, 0.35), q = TP(0.72, 0.1); ctx.strokeStyle = XL.cross; ctx.lineWidth = Math.max(0.6, m * 0.004); ctx.beginPath(); ctx.moveTo(n[0] - f * m * 0.03, n[1]); ctx.quadraticCurveTo(q[0] - f * m * 0.02, q[1] - m * 0.05, q[0], q[1] - m * 0.012); ctx.stroke(); // 금 목걸이 + 십자가
      ctx.lineWidth = Math.max(1, m * 0.008); ctx.beginPath(); ctx.moveTo(q[0], q[1] - m * 0.012); ctx.lineTo(q[0], q[1] + m * 0.035); ctx.moveTo(q[0] - m * 0.012, q[1]); ctx.lineTo(q[0] + m * 0.012, q[1]); ctx.stroke(); }
    if (XL.beads) { ctx.fillStyle = XL.beads; for (let i = 0; i < 9; i++) { const u = i / 8, q = TP(0.98 - Math.sin(u * Math.PI) * 0.2, -0.04 + u * 0.16); ctx.beginPath(); ctx.arc(q[0], q[1], m * 0.009, 0, TAU); ctx.fill(); } } // 염주 목걸이
    if (XL.necklace) { // 공작 깃털 무늬 원판 목걸이(옷깃을 따라)
      for (const [t, w, rr] of [[0.97, 0.06, 0.026], [0.91, 0.1, 0.03], [0.84, 0.12, 0.033], [0.95, 0.0, 0.024]]) { const q = TP(t, w), R2 = m * rr;
        ctx.fillStyle = '#4f86d8'; ctx.beginPath(); ctx.arc(q[0], q[1], R2, 0, TAU); ctx.fill(); ctx.fillStyle = '#62c9a8'; ctx.beginPath(); ctx.arc(q[0], q[1], R2 * 0.78, 0, TAU); ctx.fill();
        ctx.fillStyle = '#f2dc4a'; ctx.beginPath(); ctx.arc(q[0], q[1], R2 * 0.48, 0, TAU); ctx.fill(); ctx.fillStyle = '#1f2f6a'; ctx.beginPath(); ctx.arc(q[0], q[1], R2 * 0.28, 0, TAU); ctx.fill(); } }
    if (XL.goggleNeck) { const q = TP(0.84, 0.11); ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = Math.max(1, m * 0.014); const s0 = at(shd, hd, 0.25); ctx.beginPath(); ctx.moveTo(s0[0] - f * m * 0.04, s0[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      ctx.fillStyle = XL.goggleNeck; ctx.beginPath(); ctx.ellipse(q[0], q[1], m * 0.065, m * 0.038, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(q[0] - m * 0.02, q[1] - m * 0.012, m * 0.018, m * 0.01, 0, 0, TAU); ctx.fill(); } // 목에 건 고글
    if (XL.tassel) { const a = TP(0.88, 0.1), b = TP(0.58, 0.13); ctx.strokeStyle = XL.tassel; ctx.lineWidth = Math.max(1, m * 0.012); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.lineWidth = Math.max(1.5, m * 0.03); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(...TP(0.48, 0.135)); ctx.stroke(); } // 노리개
    // 4) 머리
    drawHead(hd, m, f, skin, look.hair, idx, now, look.band, look.eye, look);
    if (look.wrist) { ctx.fillStyle = look.wrist; for (const h of [hF]) { ctx.beginPath(); ctx.arc(h[0], h[1], Math.max(1.5, m * 0.028), 0, TAU); ctx.fill(); } } // 손목 밴드
    // 5) 앞팔
    layer(armShapes(shd, eF, hF, skin, jersey));
    glove(hF, XL.gloves);
    SHADE = null;
  }

  // ===== 전용 그림·CAST 공용 뼈대(rigKit)와 관성 흔들림(softOf) =====
  // 좌표는 모두 미터(+x = 바라보는 쪽, +y = 위). 색은 look.X.pal(#rrggbb)만 써서 컨디션·발톱·잔상 색 바꾸기가 그대로 먹힘
  // 관성 흔들림(2차 동작): 부위마다 용수철로 매달린 점이 실제 움직임을 한 박자 늦게 따라감. 출발·정지·착지·방향 전환 때 저절로 출렁이고 곧 가라앉음
  // sf(이름, 기준점(몸 좌표), 진동수 Hz, 감쇠비, 공기 저항 1/s, 세기, 최대 m) → 기준점에서 벗어난 양 [앞, 위] (m)
  const saraSoft = [];
  function softOf(idx, fx, fy, m0, f, now, ik) {
    if (ik === undefined) return null; // 잔상·초상화는 가만히
    const S = saraSoft[idx] || (saraSoft[idx] = { t: now, q: {} }), fresh = now !== S.t, dt = (now - S.t) / 1000; if (fresh) S.t = now;
    if (dt < 0 || dt > 0.2) S.q = {};
    const X0 = fx / m0 + camX * s / m0, Y0 = -fy / m0;
    return (key, p, hz, z, drag, gain, lim) => {
      const ax = X0 + p[0] * f, ay = Y0 + p[1]; let o = S.q[key];
      if (!o) o = S.q[key] = { ax, ay, f, x: 0, y: 0, vx: 0, vy: 0, t: now }; // x, y: 벗어난 양, vx, vy: 그 속도(기준점과의 차)
      else if (o.t !== now) { const h = (now - o.t) / 1000; o.t = now;
        let ux = (ax - o.ax) / h, uy = (ay - o.ay) / h; if (o.f !== f || Math.hypot(ux, uy) > 22) { ux = o.ux || 0; uy = o.uy || 0; } // 돌아서기·순간이동은 속도로 치지 않음
        if (o.ux != null) { const k = 1 - Math.exp(-h / 0.03); ux = o.ux + (ux - o.ux) * k; uy = o.uy + (uy - o.uy) * k; } // 프레임 간격이 들쭉날쭉해도 떨지 않게 속도를 고름
        const w = TAU * hz, n = Math.ceil(h * 240), e = h / n, u0 = o.ux == null ? ux : o.ux, v0 = o.uy == null ? uy : o.uy;
        for (let i = 0; i < n; i++) { o.vx -= (ux - u0) / n; o.vy -= (uy - v0) / n; // 기준점이 빨라진 만큼 뒤처짐
          o.vx += (-w * w * o.x - 2 * z * w * o.vx - drag * (o.vx + ux)) * e; o.vy += (-w * w * o.y - 2 * z * w * o.vy - drag * (o.vy + uy)) * e; o.x += o.vx * e; o.y += o.vy * e; }
        o.ux = ux; o.uy = uy; o.ax = ax; o.ay = ay; o.f = f; }
      const gx = o.x * gain, gy = o.y * gain, k = lim / Math.sqrt(lim * lim + gx * gx + gy * gy); return [gx * k * f, gy * k]; };
  }
  const saraSway = []; // 선수별 머리카락 쏠림(움직이는 반대쪽으로)
  // 전용 그림 공용 도구: 뼈대 계산(다리·팔 길이 고정, 손을 공에 맞춤, 머리카락 쏠림)과 선·면 그리기. C = 뼈 길이(미터)
  function rigKit(J, fx, fy, m0, f, look, idx, now, ik, C) {
    const m = m0 * (look.hs || 1), P = look.X.pal;
    const PX = (p) => [fx + p[0] * f * m, fy - p[1] * m];
    const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
    const len = (a) => Math.hypot(a[0], a[1]) || 1e-6, unit = (a) => { const l = len(a); return [a[0] / l, a[1] / l]; }, mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
    // 점들을 지나는 매끈한 닫힌 곡선. 점의 세 번째 값이 1이면 뾰족한 모서리
    const path = (pts, open) => {
      const q = pts.map(PX), n = q.length, tg = (i) => { if (pts[i][2]) return [0, 0]; const a = q[open ? Math.max(0, i - 1) : (i - 1 + n) % n], b = q[open ? Math.min(n - 1, i + 1) : (i + 1) % n]; return [(b[0] - a[0]) / 6, (b[1] - a[1]) / 6]; };
      ctx.moveTo(q[0][0], q[0][1]);
      for (let i = 0; i < (open ? n - 1 : n); i++) { const j = (i + 1) % n, a = tg(i), b = tg(j); ctx.bezierCurveTo(q[i][0] + a[0], q[i][1] + a[1], q[j][0] - b[0], q[j][1] - b[1], q[j][0], q[j][1]); }
      if (!open) ctx.closePath();
    };
    const fill = (pts, col, al = 1) => { ctx.globalAlpha = GA * al; ctx.fillStyle = col; ctx.beginPath(); path(pts); ctx.fill(); ctx.globalAlpha = GA; };
    const line = (pts, col, w, al = 1, cap = 'round') => { ctx.globalAlpha = GA * al; ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.5, w * m); ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.beginPath(); path(pts, true); ctx.stroke(); ctx.globalAlpha = GA; };
    const GA = ctx.globalAlpha; // 잔상은 반투명으로 그려짐
    // 한 덩어리: 얇은 외곽선 먼저, 그 위에 색(이음선 없음)
    const grp = (list) => { ctx.lineJoin = 'round'; ctx.strokeStyle = P.line; ctx.lineWidth = LW * 0.95; ctx.globalAlpha = GA * 0.65; for (const [pts] of list) { ctx.beginPath(); path(pts); ctx.stroke(); } ctx.globalAlpha = GA; for (const [pts, col] of list) fill(pts, col); };
    const inside = (shapes, fn) => { ctx.save(); ctx.beginPath(); for (const p of shapes) path(p); ctx.clip(); fn(); ctx.restore(); ctx.globalAlpha = GA; };
    const grad = (a, b, stops) => { const p = PX(a), q = PX(b), g = ctx.createLinearGradient(p[0], p[1], q[0], q[1]); for (const [t, c] of stops) g.addColorStop(t, c); return g; };
    // 뼈 기준 좌표: t = 길이 비율, w = 앞쪽 폭(미터). sg: 아래로 뻗는 뼈(팔·다리) 1, 위로 뻗는 뼈(몸통) -1
    const bone = (A, B, sg = 1) => { const u = unit(sub(B, A)), n = [-u[1] * sg, u[0] * sg], F = (t, w, c) => { const p = add(mix(A, B, t), n, w); return c ? [p[0], p[1], 1] : p; }; F.u = u; F.n = n; return F; };

    // ---- 비율: 다리가 길고 몸통이 짧은 체형, 뼈 길이는 늘 같게 ----
    const { TH, SHN, UA, FA } = C;
    const sh = J.sh.slice(); let hip = mix(J.hip, sh, C.up);
    const gnd = (ft) => 1 - clamp((ft[1] - 0.02) / 0.12, 0, 1); // 1 = 발이 땅에 붙음
    const ank = (ft) => add(ft, [0, 0.07 * gnd(ft)]);
    for (const ft of [J.fF, J.fB]) if (gnd(ft) > 0.5) { const a = ank(ft), dx = a[0] - hip[0], mx = (TH + SHN) * 0.995, top = a[1] + Math.sqrt(Math.max(0.01, mx * mx - dx * dx)) + (1 - gnd(ft)) * 0.3; if (hip[1] > top) hip = [hip[0], Math.max(top, J.hip[1] - 0.1)]; }
    const leg = (ft, off) => { const h = [hip[0] + off, hip[1]]; let a = ank(ft), d = sub(a, h), L = len(d); const mx = (TH + SHN) * 0.998; if (L > mx) { a = add(h, d, mx / L); d = sub(a, h); L = mx; } L = Math.max(L, 0.12); const u = unit(d);
      const c = clamp((TH * TH + L * L - SHN * SHN) / (2 * TH * L), -1, 1), n = [-u[1], u[0]]; const k = add(add(h, u, TH * c), n, TH * Math.sqrt(1 - c * c)); k[1] = Math.max(k[1], 0.075); return { h, k, a, g: gnd(ft) }; }; // 무릎은 항상 앞쪽으로 굽힘
    const LF = leg(J.fF, -0.012), LB = leg(J.fB, 0.018);
    const tor = unit(sub(sh, hip)), S0 = add(sh, tor, -0.045);
    const arm = (el, hn) => { const e = add(S0, unit(sub(el, sh)), UA); return [e, add(e, unit(sub(hn, el)), FA)]; };
    let [eF, hF] = arm(J.eF, J.hF); const [eB, hB] = arm(J.eB, J.hB);
    if (ik) { // 손이 공에 닿게
      const d = sub([ik.x, ik.y], S0), L0 = len(d), L = clamp(L0, 0.06, UA + FA - 1e-3), u = unit(d), c = clamp((UA * UA + L * L - FA * FA) / (2 * UA * L), -1, 1), sn = Math.sqrt(1 - c * c), n = [-u[1], u[0]];
      const e1 = add(add(S0, u, UA * c), n, UA * sn), e2 = add(add(S0, u, UA * c), n, -UA * sn), e = len(sub(e1, eF)) < len(sub(e2, eF)) ? e1 : e2;
      eF = mix(eF, e, ik.w); hF = mix(hF, add(S0, u, L), ik.w);
    }
    // 머리카락 쏠림
    let wx = 0, wy = 0;
    if (ik !== undefined) { const q = saraSway[idx] || (saraSway[idx] = { x: fx, y: fy, t: now, vx: 0, vy: 0 }), dt = (now - q.t) / 1000;
      if (dt > 0.004) { if (dt < 0.2) { const k = 1 - Math.exp(-dt * 9), lim = (v) => clamp(v, -9, 9); q.vx += (lim((fx - q.x) / m0 / dt) - q.vx) * k; q.vy += (lim((q.y - fy) / m0 / dt) - q.vy) * k; } else q.vx = q.vy = 0; q.x = fx; q.y = fy; q.t = now; }
      wx = -q.vx * f * 0.045; wy = -q.vy * 0.05; }
    else if (runSpd[idx]) wx = -runSpd[idx] * 0.045;
    wx = clamp(wx, -0.3, 0.16); wy = clamp(wy, -0.06, 0.34);
    // 신발 좌표: 땅에서는 바닥과 나란히, 공중에서는 정강이를 따라 발끝을 뻗음
    const footG = (L) => {
      const s0 = unit(sub(L.a, L.k)), nt = Math.atan2(s0[0], -s0[1]) - 0.62; let a = nt; while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; a *= 1 - L.g; if (L.a[1] < 0.24 && a < 0) a = Math.max(a, -Math.asin(clamp((L.a[1] - 0.062) / 0.18, 0, 1))); // 앞코가 바닥을 뚫지 않게
      const c = Math.cos(a), s = Math.sin(a), G = (x, y, k) => { const p = [L.a[0] + x * c - y * s, L.a[1] + x * s + y * c]; return k ? [p[0], p[1], 1] : p; };
      return G; };
    // 목(공통): 턱 밑에서 깃까지 거의 같은 굵기, 양옆은 살짝 오목하다가 아래로 갈수록 어깨 쪽으로 벌어짐. H: 머리 좌표, B: 몸통 좌표, z: 어깨 폭
    // skinTop: 가슴·어깨 맨살이 이어지는 옷(몸통 다음에 그림) → 아래쪽 이음선 없음. 나머지는 몸통보다 먼저 그려 깃 속으로 들어감
    const neckG = (H, B, fem, z, skinTop, sd) => {
      const tb = H(-0.5, -0.34), tf = H(fem ? 0.26 : 0.34, -0.6), bb = B(1.085, (fem ? -0.047 : -0.052) * z), bf = B(1.03, (fem ? 0.042 : 0.047) * z), a = unit(sub(mix(tb, tf, 0.5), mix(bb, bf, 0.5))), n = [a[1], -a[0]], q = fem ? 0.007 : 0.005;
      const bk = [tb, add(mix(tb, bb, 0.5), n, q), add(mix(tb, bb, 0.82), n, q * 0.5), bb], ft = [bf, add(mix(tf, bf, 0.8), n, -q * 0.4), add(mix(tf, bf, 0.45), n, -q * 0.8), tf];
      const nk = [...bk, ...(skinTop ? [B(1.0, -0.02 * z), B(0.98, 0.02 * z)] : [B(0.95, -0.05 * z, 1), B(0.93, 0.04 * z, 1)]), ...ft];
      if (skinTop) { fill(nk, P.skin); for (const e of [bk, ft]) line(e, P.line, LW * 0.5 / m, 0.65); } else grp([[nk, P.skin]]);
      inside([nk], () => fill([H(-0.8, -0.3, 1), H(-0.3, -0.92), H(0.57, -1.39, 1), H(0.9, -0.5, 1)], sd));
      return nk; };
    return { m, P, PX, add, sub, len, unit, mix, path, fill, line, GA, grp, inside, grad, bone, LF, LB, sh, hip, tor, S0, eF, hF, eB, hB, wx, wy, footG, FA, neckG };
  }
  // 서사라 동작(시안의 플레이 장면 기준): 크게 내딛는 달리기, 몸을 활처럼 젖히고 다리를 뒤로 접는 스파이크 점프
  const saraGait = []; // 선수별 걸음 위상(0~1). 이동한 거리만큼만 나아가서 속도가 바뀌어도 다리가 튀지 않음
  function saraPose(o, name, setting, holdBall, speed, y, now, idx, dir) {
    const gt = saraGait[idx] || (saraGait[idx] = { p: 0, t: now }), gdt = clamp((now - gt.t) / 1000, 0, 0.05); gt.t = now;
    if (setting) return;
    const to = (j, p, k) => { o[j] = [lerp(o[j][0], p[0], k), lerp(o[j][1], p[1], k)]; };
    if (name === 'ready' && speed > 0.4) {
      const w = clamp((speed - 1.6) / 2.8, 0, 1), k = clamp(speed / 0.9, 0, 1); // w: 0 = 걷기, 1 = 달리기
      const A = lerp(0.17 + 0.09 * clamp(speed / 1.6, 0, 1), 0.4, w), D = lerp(0.6, 0.36, w); // A: 반 보폭(m), D: 한 걸음 중 발이 땅에 붙어 있는 비율
      gt.p = (gt.p + dir * Math.min(2.7, speed * D / (2 * A)) * gdt + 1) % 1; // 디딘 발이 바닥에서 미끄러지지 않는 걸음 빠르기
      const foot = (q) => { q = (q + 1) % 1;
        if (q < D) return [A * (1 - 2 * q / D) - 0.03, 0]; // 딛는 동안: 바닥에 붙어 몸 뒤로 일정하게 밀려남
        const u = (q - D) / (1 - D), e = u * u * (3 - 2 * u); // 드는 동안: 뒤로 차올렸다가 무릎을 앞으로 가져와 내디딤
        return [lerp(-A, A, e) - 0.03 - 0.34 * w * Math.sin(Math.PI * Math.min(1, u * 1.5)) * (1 - u), Math.sin(Math.PI * Math.pow(u, 0.75)) * lerp(0.09, 0.36, w)]; };
      const c2 = Math.cos(gt.p * 2 * TAU), bob = lerp(0.012, 0.03, w) * (1 - c2), sw = Math.cos(gt.p * TAU);
      const S = [lerp(0.06, 0.2, w), lerp(1.36, 1.31, w) + bob];
      const arm = (u) => { // u: 0 = 앞으로, 1 = 뒤로. 걸을 땐 팔을 늘어뜨려 작게, 달릴 땐 굽혀서 크게
        const e = [S[0] + lerp(lerp(0.09, -0.12, u), lerp(0.12, -0.27, u), w), S[1] + lerp(-0.27, lerp(-0.26, -0.1, u), w)];
        return [e, [e[0] + lerp(lerp(0.13, 0.02, u), lerp(0.27, 0.05, u), w), e[1] + lerp(-0.25, lerp(0.05, -0.27, u), w)]]; };
      to('hip', [lerp(-0.01, -0.05, w), lerp(0.83, 0.78, w) + bob], k); to('sh', S, k); to('hd', [lerp(0.1, 0.3, w), lerp(1.57, 1.51, w) + bob], k);
      to('fF', foot(gt.p), k); to('fB', foot(gt.p + 0.5), k);
      if (!holdBall) { const [a, b] = arm(0.5 + sw * 0.5), [c, d] = arm(0.5 - sw * 0.5); to('eF', a, k); to('hF', b, k); to('eB', c, k); to('hB', d, k); }
    } else if (name === 'jump') { const k = clamp(y / 0.45, 0, 1); // 이륙 직후·착지 직전에는 다리를 폄
      to('hip', [0.07, 1.0], 1); to('sh', [-0.1, 1.48], 1); to('hd', [-0.15, 1.685], 1); to('fF', [-0.6, 0.9], k); to('fB', [-0.44, 0.58], k);
      to('eF', [-0.4, 1.38], 1); to('hF', [-0.18, 1.555], 1); to('eB', [0.15, 1.64], 1); to('hB', [0.39, 1.84], 1);
    } else if (y > 0.05 && (name === 'swing' || name === 'follow')) { // 모든 선수(축구부 발차기·루카스 헬리오스 제외): 몸통과 허벅지가 일직선이 되면 허리가 길어 보여서, 골반을 뒤로 빼고 상체를 숙이고 앞무릎을 듦
      const k = clamp(y / 0.45, 0, 1), sw = name === 'swing';
      to('hip', sw ? [-0.03, 1.0] : [-0.08, 1.0], k); to('sh', sw ? [0.08, 1.475] : [0.17, 1.42], k); to('hd', sw ? [0.12, 1.69] : [0.25, 1.62], k);
      to('fF', sw ? [0.02, 0.4] : [0.14, 0.3], k); to('fB', sw ? [-0.5, 0.56] : [-0.46, 0.42], k);
      if (sw) { to('eB', [0.2, 1.26], 1); to('hB', [0.12, 1.0], 1); }
    }
  }

  // ===== 라울 전용 그림(디자인팀 시안 기준): 뒤로 넘긴 뻗친 은발(살구색 브릿지), 회색 어깨판의 검은 반소매(번호 없음), 통 좁은 검은 긴 바지, 회색 밑창의 검은 운동화 =====
  function drawRaul(J, fx, fy, m0, f, look, idx, now, ik, part) {
    const P = look.X.pal, keepShade = SHADE; SHADE = null;
    const { m, PX, add, sub, unit, mix, path, fill, line, GA, grp, inside, grad, bone, LF, LB, sh, hip, tor, S0, eF, hF, eB, hB, wx, footG, neckG } = rigKit(J, fx, fy, m0, f, look, idx, now, ik, { TH: 0.47, SHN: 0.445, UA: 0.3, FA: 0.29, up: 0.2 });
    const B = bone(hip, sh, -1), fl = (a, b = 0) => Math.sin(now / a + idx + b);
    const fold = (p0, p1, p2, z, al, hi = P.shirtHi) => { const n = unit(sub(p2, p0)), q = [-n[1], n[0]]; fill([[p0[0], p0[1], 1], add(p1, q, z), [p2[0], p2[1], 1], add(p1, q, -z * 0.4)], P.black, al); line([add(p0, q, -z * 0.6), add(p1, q, -z * 1.1), add(p2, q, -z * 0.6)], hi, 0.004, al * 0.8); };

    const drawArm = (e, h, far) => { // 맨살 팔(근육) + 팔꿈치 가까이 내려오는 헐렁한 소매
      const sk = far ? P.skinF : P.skin, sd = far ? P.skinFS : P.skinS, U = bone(S0, e), D = bone(e, h), wr = 0.83;
      const up = [U(-0.05, 0.03), U(0.15, 0.058), U(0.5, 0.054), U(0.85, 0.042), U(1.03, 0.038), U(1.07, 0), U(1.0, -0.04), U(0.75, -0.05), U(0.4, -0.055), U(0.1, -0.055)];
      const lo = [D(-0.05, 0.037), D(0.22, 0.049), D(0.55, 0.038), D(wr + 0.02, 0.026), D(wr + 0.02, -0.025), D(0.55, -0.036), D(0.25, -0.046), D(-0.03, -0.038), D(-0.11, 0)];
      const bend = -0.42 * clamp(D.u[1] * 2, 0, 1), cb = Math.cos(bend), sb = Math.sin(bend), hu = [D.u[0] * cb - D.u[1] * sb, D.u[0] * sb + D.u[1] * cb], hn = [-hu[1], hu[0]], W0 = D(wr, 0), G = (a, w) => add(add(W0, hu, a), hn, w);
      const hand = [G(-0.012, 0.024), G(0.025, 0.031), G(0.055, 0.041), G(0.078, 0.04), G(0.09, 0.03), G(0.118, 0.021), G(0.15, 0.007), G(0.152, -0.01), G(0.125, -0.025), G(0.075, -0.033), G(0.028, -0.031), G(-0.012, -0.024)];
      grp([[up, sk], [lo, sk], [hand, sk]]);
      inside([up], () => fill([U(0.4, -0.014, 1), U(1.1, -0.006, 1), U(1.1, -0.1, 1), U(0.4, -0.1, 1)], sd));
      inside([lo, hand], () => { fill([D(-0.15, -0.01, 1), D(0.3, -0.018), D(wr, -0.006), D(1.3, -0.016, 1), D(1.3, -0.1, 1), D(-0.15, -0.1, 1)], sd); line([D(0.08, 0.018), D(0.3, 0.012), D(0.5, 0.016)], sd, 0.005, 0.7); });
      const sw = fl(120, far ? 1 : 0) * clamp(Math.abs(wx) * 0.05, 0, 0.008), e0 = 0.78;
      const sl = [U(-0.12, 0.03), U(0.02, 0.07), U(0.35, 0.076), U(e0, 0.07 + sw, 1), U(e0 + 0.035, 0.0), U(e0 - 0.02, -0.074 - sw, 1), U(0.35, -0.078), U(0.02, -0.07), U(-0.14, -0.03)];
      grp([[sl, far ? P.shirtF : grad(U(0, 0.07), U(0, -0.08), [[0, P.shirtL], [0.45, P.shirt], [1, P.shirtD]])]]);
      inside([sl], () => {
        if (!far) { fill([U(-0.2, 0.1, 1), U(0.34, 0.1, 1), U(0.16, 0.0), U(0.06, -0.1, 1), U(-0.2, -0.1, 1)], P.yoke); line([U(0.34, 0.1), U(0.16, 0.0), U(0.06, -0.1)], P.black, 0.006, 0.8); }
        fold(U(0.72, 0.05), U(0.5, 0.03), U(0.24, 0.036), 0.008, 0.5); fold(U(0.74, -0.03), U(0.52, -0.02), U(0.3, -0.05), 0.009, 0.5);
        fill([U(e0 - 0.075, 0.12, 1), U(e0 - 0.05, 0.0), U(e0 - 0.105, -0.12, 1), U(1.1, -0.12, 1), U(1.1, 0.12, 1)], far ? P.trimF : P.trim); // 회색 소맷단
      });
    };
    const shoe = (L, far) => { const G = footG(L), b = far ? P.shoeF : P.shoe, c = far ? P.soleF : P.sole;
      const up = [G(-0.036, 0.04, 1), G(-0.054, 0.004), G(-0.066, -0.045), G(-0.054, -0.068), G(0.1, -0.068), G(0.19, -0.062), G(0.196, -0.042), G(0.16, -0.022), G(0.09, 0.0), G(0.038, 0.038, 1)];
      grp([[up, b]]);
      inside([up], () => {
        fill([G(-0.1, -0.09, 1), G(-0.1, -0.052, 1), G(0.05, -0.054), G(0.25, -0.046, 1), G(0.25, -0.09, 1)], c); // 회색 밑창
        for (const [x0, y0, x1, y1] of [[0.0, 0.03, 0.075, -0.055], [0.03, 0.03, 0.105, -0.055], [-0.03, -0.055, 0.07, 0.015]]) line([G(x0, y0), G(x1, y1)], c, 0.0085, 0.95, 'butt'); // 옆면의 엇갈린 줄
        fill([G(-0.08, 0.02, 1), G(-0.05, -0.01), G(-0.052, -0.05, 1), G(-0.1, -0.05, 1)], c, 0.8); line([G(0.13, -0.05), G(0.15, -0.03), G(0.17, -0.024)], P.black, 0.005, 0.6);
      });
    };
    const drawLeg = (L, far) => { // 통 좁은 긴 바지: 허벅지·무릎·종아리가 한 천으로 이어짐
      const T = bone(L.h, L.k), N = bone(L.k, L.a), kd = unit(add(T.n, N.n)), c = far ? P.pantsF : P.pants;
      const sock = [N(0.84, 0.032, 1), N(1.06, 0.034, 1), N(1.06, -0.034, 1), N(0.84, -0.034, 1)]; grp([[sock, far ? P.whiteF : P.white]]);
      shoe(L, far);
      const th = [T(-0.05, 0.03), T(0.14, 0.1), T(0.4, 0.094), T(0.75, 0.074), T(1.0, 0.062), T(1.05, 0), T(1.0, -0.056), T(0.75, -0.07), T(0.42, -0.092), T(0.14, -0.116), T(-0.06, -0.05)];
      const sn = [N(-0.05, 0.05), N(0.1, 0.061), N(0.4, 0.056), N(0.75, 0.044), N(0.89, 0.042, 1), N(0.905, 0), N(0.88, -0.043, 1), N(0.7, -0.052), N(0.35, -0.07), N(0.12, -0.062), N(-0.05, -0.045)];
      const kn = []; for (let i = 0; i < 8; i++) kn.push(add(L.k, [Math.cos(i * TAU / 8), Math.sin(i * TAU / 8)], 0.06));
      grp([[sn, c], [kn, c], [th, c]]);
      inside([th], () => {
        fill([T(-0.1, -0.05, 1), T(0.5, -0.04), T(1.1, -0.02, 1), T(1.1, -0.2, 1), T(-0.1, -0.2, 1)], P.black, 0.5);
        fill([T(0.05, 0.05), T(0.4, 0.058), T(0.85, 0.036), T(0.82, 0.016), T(0.4, 0.02)], P.pantsHi, far ? 0.3 : 0.6); // 시안의 허벅지 윤기
        if (!far) { line([T(-0.1, -0.02), T(0.4, -0.014), T(1.02, -0.006)], P.pipe, 0.006, 0.8); line([T(-0.1, -0.034), T(0.4, -0.028), T(1.02, -0.018)], P.pipe, 0.0035, 0.6); } // 옆선 두 줄
        fold(T(0.93, -0.05), T(0.84, -0.01), T(0.8, 0.04), 0.008, 0.6, P.pantsHi); fold(T(0.1, 0.09), T(0.2, 0.05), T(0.24, 0.0), 0.009, 0.5, P.pantsHi);
      });
      inside([sn], () => {
        fill([N(-0.1, -0.02, 1), N(0.4, -0.022), N(1.1, -0.008, 1), N(1.1, -0.12, 1), N(-0.1, -0.12, 1)], P.black, 0.5);
        fill([N(0.12, 0.034), N(0.45, 0.034), N(0.86, 0.022), N(0.45, 0.01)], P.pantsHi, far ? 0.25 : 0.5);
        if (!far) { line([N(-0.02, -0.006), N(0.45, -0.004), N(1, 0.0)], P.pipe, 0.006, 0.8); line([N(-0.02, -0.018), N(0.45, -0.018), N(1, -0.012)], P.pipe, 0.0035, 0.6); }
        fold(N(0.06, -0.055), N(0.13, -0.01), N(0.15, 0.035), 0.007, 0.55, P.pantsHi); fold(N(0.9, -0.035), N(0.84, 0.0), N(0.85, 0.035), 0.006, 0.5, P.pantsHi);
      });
      fill([add(L.k, kd, 0.05), add(L.k, T.u, -0.035), add(L.k, kd, 0.018), add(L.k, N.u, 0.035)], P.pantsHi, far ? 0.2 : 0.4);
    };
    const pelvis = () => { const pv = [B(0.14, 0.06), B(0.0, 0.084), B(-0.16, 0.082), B(-0.27, 0.0), B(-0.19, -0.098), B(-0.04, -0.086), B(0.14, -0.06)]; grp([[pv, P.pants]]); };
    const drawTorso = () => {
      const rp = clamp(Math.abs(wx) * 0.09, 0, 0.022), h1 = fl(100) * rp, h2 = fl(100, 1.8) * rp, bk = clamp(wx, -0.3, 0) * 0.1, bent = clamp(tor[0] * 1.4, 0, 1);
      const tp = [B(-0.14 + h1, 0.118 + h1 * 0.4, 1), B(0.1, 0.108), B(0.35, 0.104), B(0.62, 0.126), B(0.8, 0.126), B(0.95, 0.082), B(1.05, 0.045, 1), B(1.0, 0.0), B(1.1, -0.05, 1), B(1.0, -0.086), B(0.82, -0.118), B(0.58, -0.112), B(0.34, -0.094), B(0.1, -0.108), B(-0.12 + h2, -0.126 + bk, 1), B(-0.17 - h2, -0.05 + bk * 0.5), B(-0.19 + h2, 0.03)];
      grp([[tp, grad(B(0.5, 0.13), B(0.5, -0.13), [[0, P.shirtL], [0.4, P.shirt], [1, P.shirtD]])]]);
      inside([tp], () => {
        fill([B(1.2, -0.2, 1), B(1.2, 0.2, 1), B(0.86, 0.2, 1), B(0.8, 0.07), B(0.74, -0.03), B(0.8, -0.2, 1)], P.yoke); line([B(0.86, 0.16), B(0.8, 0.07), B(0.74, -0.03), B(0.8, -0.16)], P.black, 0.007, 0.9); // 회색 어깨판
        fold(B(0.4, 0.11), B(0.32, 0.06), B(0.34, 0.0), 0.011, 0.5 + bent * 0.3); fold(B(0.24, 0.115), B(0.17, 0.07), B(0.2, 0.01), 0.01, 0.4 + bent * 0.4);
        fold(B(0.42, -0.1), B(0.36, -0.06), B(0.38, -0.01), 0.011, 0.5); fold(B(0.24, -0.1), B(0.18, -0.07), B(0.2, -0.02), 0.01, 0.45); fold(B(0.68, -0.09), B(0.6, -0.06), B(0.5, -0.07), 0.009, 0.45);
        fold(B(0.16, 0.05), B(0.0, 0.055 + h1), B(-0.16, 0.07 + h1), 0.009, 0.45); fold(B(0.12, -0.05), B(-0.02, -0.06 + h2), B(-0.15, -0.075 + h2), 0.01, 0.5);
        fill([B(-0.105, 0.2, 1), B(-0.15, 0.02), B(-0.085, -0.2, 1), B(-0.3, -0.2, 1), B(-0.3, 0.2, 1)], P.trimF); // 밑단의 회색 안단
        const z = B(0.72, 0.092); line([add(z, [-0.008, 0.012]), add(z, [0.008, 0.008]), add(z, [-0.004, -0.002]), add(z, [0.007, -0.012])], P.gold, 0.0075); // 금빛 장식
      });
    };
    // 머리: u 앞, v 위
    const r = 0.112, hc = add(J.hd, unit(sub(J.hd, sh)), -0.044), lean = Math.atan2(J.hd[0] - J.sh[0], Math.max(0.02, J.hd[1] - J.sh[1])), tl = lean < 0.05 ? Math.min(0.32, 0.1 - lean) : -clamp((lean - 0.35) * 0.4, -0.1, 0.12), ct = Math.cos(tl), st = Math.sin(tl);
    const H = (u, v, c) => { const p = [hc[0] + r * (u * ct - v * st), hc[1] + r * (u * st + v * ct)]; return c ? [p[0], p[1], 1] : p; };
    const drawHeadR = () => {
      const face = [H(-0.6, 0.5), H(0.1, 1.0), H(0.78, 0.8), H(0.92, 0.36), H(0.945, 0.12), H(0.91, -0.02), H(0.955, -0.2), H(1.02, -0.36, 1), H(0.94, -0.42), H(0.915, -0.47, 1), H(0.935, -0.53), H(0.9, -0.58, 1), H(0.91, -0.64), H(0.885, -0.7), H(0.89, -0.8), H(0.82, -0.862), H(0.7, -0.882), H(0.58, -0.837), H(0.44, -0.781), H(0.3, -0.725), H(0.16, -0.667), H(0.06, -0.58), H(-0.02, -0.46), H(-0.3, -0.28)];
      grp([[face, P.skin]]);
      inside([face], () => { fill([H(-0.6, -0.05, 1), H(0.02, -0.35), H(0.12, -0.52), H(0.26, -0.645), H(0.72, -0.84, 1), H(0.8, -1.3, 1), H(-0.7, -1.3, 1)], P.skinS); fill([H(0.0, 0.7, 1), H(1.05, 0.75, 1), H(0.93, 0.42), H(0.5, 0.36), H(0.16, 0.05), H(0.0, 0.0, 1)], P.skinS, 0.7); });
      // 눈·입 같은 표정은 그리지 않음(다른 선수와 같음)
      const s = clamp(wx * 0.9, -0.22, 0.12) + fl(260) * 0.012, V2 = (u, v) => H(u + s, v, 1); // 뻗친 끝만 바람에 쏠림
      const hr = [H(0.1, -0.36, 1), H(0.17, 0.06), H(0.3, 0.38), H(0.6, 0.5), H(0.9, 0.5, 1), H(1.02, 0.74), H(0.98, 1.0), V2(1.04, 1.26), H(0.76, 1.14), V2(0.66, 1.52), H(0.44, 1.27), V2(0.2, 1.62), H(0.08, 1.31), V2(-0.28, 1.58), H(-0.34, 1.22), V2(-0.78, 1.36), H(-0.72, 1.0), V2(-1.2, 1.02), H(-0.94, 0.68), V2(-1.44, 0.56), H(-1.03, 0.34), V2(-1.46, 0.08), H(-1.0, 0.0), V2(-1.3, -0.36), H(-0.84, -0.28), V2(-0.96, -0.66), H(-0.56, -0.44), H(-0.4, -0.62, 1), H(-0.3, -0.3), H(-0.3, 0.02), H(-0.1, 0.1), H(0.0, -0.05)];
      grp([[hr, grad(H(0.2, 1.4), H(-0.5, -0.5), [[0, P.hairT], [0.5, P.hair], [1, P.hairD]])]]);
      inside([hr], () => {
        fill([H(0.2, 0.2), H(-0.1, 0.3), H(-0.6, 0.2), H(-1.1, -0.1, 1), H(-0.9, -0.8, 1), H(0.2, -0.6, 1)], P.hairS, 0.75); // 옆·뒤 짧은 머리의 그늘
        for (const [a, b, c] of [[[0.8, 0.62], [0.4, 1.0], [-0.24, 1.4]], [[0.55, 0.56], [0.0, 0.92], [-0.76, 1.18]], [[0.36, 0.44], [-0.25, 0.7], [-1.1, 0.84]], [[0.2, 0.22], [-0.4, 0.44], [-1.2, 0.42]], [[-0.1, 0.16], [-0.6, 0.2], [-1.15, 0.0]], [[0.95, 0.8], [0.72, 1.12], [0.5, 1.32]]]) line([H(...a), H(...b), H(...c)], P.hairS, 0.0075, 0.85);
        for (const [a, b, c] of [[[0.7, 0.7], [0.25, 1.1], [-0.28, 1.45]], [[0.46, 0.6], [-0.12, 0.86], [-0.92, 1.0]], [[0.28, 0.36], [-0.34, 0.58], [-1.2, 0.6]]]) line([H(...a), H(...b), H(...c)], P.white, 0.0065, 0.85);
        for (let i = 0; i < 9; i++) { const q = i / 8, a0 = 0.35 + q * 2.9, cx = Math.cos(a0), sy = Math.sin(a0); line([H(cx * 0.62 - 0.12, sy * 0.72 + 0.36), H(cx * 0.95 - 0.2, sy * 0.95 + 0.36)], i % 2 ? P.hairS : P.white, 0.005, 0.6); } // 짧은 결
        fill([H(0.9, 0.62, 1), H(0.62, 0.98), H(0.2, 1.28), H(-0.1, 1.5, 1), H(0.1, 1.16), H(0.5, 0.84)], P.peach, 0.7); // 살구색 브릿지
      });
      grp([[[H(0.8, 0.72), H(1.02, 0.96), H(1.24, 0.72), H(1.2, 0.34, 1), H(1.12, 0.66), H(0.98, 0.76), H(0.84, 0.56)], P.hairT]]); // 이마 앞으로 흘러내린 한 가닥
      const ear = [H(-0.24, 0.1), H(-0.08, 0.06), H(-0.02, -0.16), H(-0.12, -0.38), H(-0.25, -0.28), H(-0.31, -0.04)]; grp([[ear, P.skin]]); line([H(-0.2, 0.02), H(-0.1, -0.06), H(-0.16, -0.22)], P.skinS, 0.005);
      line([H(-0.27, 0.06), H(-0.2, 0.1)], P.white, 0.007); line([H(-0.14, -0.36), H(-0.1, -0.44), H(-0.16, -0.46)], P.orange, 0.006); // 귀걸이
    };
    const drawCollar = () => { // 열린 V넥 깃: 회색 안쪽 테 + 세워진 검은 깃
      const c1 = [B(1.13, -0.056), B(1.08, 0.01), B(0.9, 0.09, 1), B(0.88, 0.02), B(0.9, -0.08, 1), B(1.03, -0.082, 1)]; grp([[c1, P.shirt]]);
      line([B(1.12, -0.05), B(1.075, 0.016), B(0.9, 0.092)], P.trim, 0.012); };

    if (part) { if (part === 'h') drawHeadR(); SHADE = keepShade; return; }
    drawArm(eB, hB, true);
    drawLeg(LB, true); pelvis(); drawLeg(LF, false);
    neckG(H, B, false, 1, false, P.skinS); drawTorso(); drawHeadR(); drawCollar();
    drawArm(eF, hF, false);
    SHADE = keepShade;
  }
  // 라울 동작: 상체를 깊이 숙이고 두 팔을 늘어뜨린 준비 자세, 팔을 뒤로 당기고 두 다리를 크게 접는 스파이크 점프. 걷기·달리기·나머지는 서사라와 같은 계산
  function raulPose(o, name, setting, holdBall, speed, y, now, idx, dir) {
    if (!setting && name === 'ready') {
      const br = Math.sin(now / 420 + idx) * 0.008;
      Object.assign(o, { hip: [-0.25, 0.71], sh: [0.15, 1.12 + br], hd: [0.295, 1.265 + br], fF: [0.15, 0], fB: [-0.37, 0.05], eF: [0.17, 0.83 + br], hF: [0.22, 0.55 + br], eB: [0.27, 0.85 + br], hB: [0.36, 0.57 + br] });
    } else if (!setting && name === 'jump') { const k = clamp(y / 0.45, 0, 1), to = (j, p, q) => { o[j] = [lerp(o[j][0], p[0], q), lerp(o[j][1], p[1], q)]; };
      to('hip', [0.0, 1.0], 1); to('sh', [-0.02, 1.5], 1); to('hd', [-0.015, 1.71], 1); to('fF', [-0.66, 0.9], k); to('fB', [-0.58, 1.14], k);
      to('eF', [-0.32, 1.5], 1); to('hF', [-0.14, 1.7], 1); to('eB', [0.27, 1.45], 1); to('hB', [0.52, 1.31], 1);
      return;
    }
    saraPose(o, name, setting, holdBall, speed, y, now, idx, dir);
  }

  // ===== 니시카와·루카스·류현 전용 그림(디자인팀 시안 기준). 뼈대·민소매 상체는 같고 머리·하의·장식만 rig별로 다름 =====
  const HEROES = new Set(['nishi', 'lucas', 'ryu']);
  function drawHero(J, fx, fy, m0, f, look, idx, now, ik, part) {
    const P = look.X.pal, K = look.X.rig, nishi = K === 'nishi', lucas = K === 'lucas', ryu = K === 'ryu', keepShade = SHADE; SHADE = null;
    const { m, add, sub, unit, fill, line, PX, GA, grp, inside, grad, bone, LF, LB, sh, hip, tor, S0, eF, hF, eB, hB, wx, wy, footG, neckG } = rigKit(J, fx, fy, m0, f, look, idx, now, ik, { TH: 0.47, SHN: 0.445, UA: 0.3, FA: 0.29, up: 0.2 });
    const B = bone(hip, sh, -1), fl = (a, b = 0) => Math.sin(now / a + idx + b);
    const fold = (p0, p1, p2, z, al, hi) => { const n = unit(sub(p2, p0)), q = [-n[1], n[0]]; fill([[p0[0], p0[1], 1], add(p1, q, z), [p2[0], p2[1], 1], add(p1, q, -z * 0.4)], P.black, al); line([add(p0, q, -z * 0.6), add(p1, q, -z * 1.1), add(p2, q, -z * 0.6)], hi, 0.004, al * 0.8); };

    const drawArm = (e, h, far) => { // 어깨부터 드러난 근육질 팔
      const sk = far ? P.skinF : P.skin, sd = far ? P.skinFS : P.skinS, U = bone(S0, e), D = bone(e, h), wr = 0.83;
      const up = [U(-0.14, 0.02), U(-0.02, 0.058), U(0.18, 0.068), U(0.42, 0.058), U(0.62, 0.054), U(0.86, 0.042), U(1.03, 0.038), U(1.07, 0), U(1.0, -0.04), U(0.75, -0.052), U(0.45, -0.057), U(0.15, -0.066), U(-0.04, -0.056), U(-0.15, -0.02)];
      const lo = [D(-0.05, 0.037), D(0.22, 0.05), D(0.55, 0.038), D(wr + 0.02, 0.026), D(wr + 0.02, -0.025), D(0.55, -0.036), D(0.25, -0.047), D(-0.03, -0.038), D(-0.11, 0)];
      const bend = -0.42 * clamp(D.u[1] * 2, 0, 1), cb = Math.cos(bend), sb = Math.sin(bend), hu = [D.u[0] * cb - D.u[1] * sb, D.u[0] * sb + D.u[1] * cb], hn = [-hu[1], hu[0]], W0 = D(wr, 0), G = (a, w) => add(add(W0, hu, a), hn, w);
      const hand = [G(-0.012, 0.024), G(0.025, 0.031), G(0.055, 0.041), G(0.078, 0.04), G(0.09, 0.03), G(0.118, 0.021), G(0.15, 0.007), G(0.152, -0.01), G(0.125, -0.025), G(0.075, -0.033), G(0.028, -0.031), G(-0.012, -0.024)]; // 손가락은 모두 붙임
      grp([[up, sk], [lo, sk], [hand, sk]]);
      inside([up], () => { fill([U(-0.2, -0.026, 1), U(0.3, -0.03), U(0.6, -0.016), U(1.1, -0.006, 1), U(1.1, -0.1, 1), U(-0.2, -0.1, 1)], sd);
        line([U(0.3, 0.05), U(0.42, 0.012), U(0.36, -0.03)], sd, 0.007, 0.8); // 삼각근 경계
        if (ryu && !far) { // 어깨·위팔의 청룡 문신
          line([U(-0.05, 0.03), U(0.1, -0.02), U(0.26, 0.03), U(0.42, -0.02), U(0.6, 0.02), U(0.72, -0.01)], P.tat, 0.013); line([U(0.02, -0.04), U(0.2, -0.045), U(0.34, -0.02)], P.tat, 0.008);
          for (const [t, w, d] of [[0.06, 0.04, 1], [0.2, 0.045, 1], [0.34, 0.046, 1], [0.5, 0.034, 1], [0.14, -0.04, -1], [0.38, -0.042, -1], [0.56, -0.036, -1]]) fill([U(t - 0.03, w - d * 0.02, 1), U(t + 0.02, w - d * 0.004), U(t + 0.1, w + d * 0.004, 1), U(t + 0.03, w - d * 0.022)], P.tat); } });
      inside([lo, hand], () => { fill([D(-0.15, -0.01, 1), D(0.3, -0.018), D(wr, -0.006), D(1.3, -0.016, 1), D(1.3, -0.1, 1), D(-0.15, -0.1, 1)], sd); line([D(0.08, 0.018), D(0.3, 0.012), D(0.5, 0.016)], sd, 0.005, 0.7); });
    };
    const shoe = (L, far) => { const G = footG(L), b = far ? P.shoeF : P.shoe, c = far ? P.soleF : P.sole, d = far ? P.shoeDF : P.shoeD;
      const up = [G(-0.036, 0.034, 1), G(-0.054, 0.002), G(-0.066, -0.045), G(-0.054, -0.068), G(0.1, -0.068), G(0.19, -0.062), G(0.196, -0.042), G(0.16, -0.022), G(0.09, 0.0), G(0.038, 0.032, 1)];
      grp([[up, b]]);
      inside([up], () => {
        fill([G(-0.1, 0.05, 1), G(-0.03, 0.0), G(0.02, -0.04), G(0.2, -0.05, 1), G(0.2, -0.09, 1), G(-0.1, -0.09, 1)], d, nishi ? 0.5 : 0.45);
        fill([G(-0.1, -0.09, 1), G(-0.1, -0.054, 1), G(0.05, -0.056), G(0.25, -0.049, 1), G(0.25, -0.09, 1)], c);
        if (ryu) { for (const [x0, y0, x1, y1] of [[-0.045, -0.045, 0.03, -0.005], [0.0, 0.02, 0.07, -0.05], [0.04, 0.01, 0.12, -0.048], [0.09, -0.045, 0.17, -0.034]]) line([G(x0, y0), G(x1, y1)], P.accent, 0.0075); line([G(-0.09, -0.057), G(0.05, -0.058), G(0.22, -0.052)], P.accent, 0.006); }
        else line([G(-0.02, 0.012), G(0.05, -0.022), G(0.14, -0.04)], d, 0.006, 0.9);
      });
      if (!nishi) { line([G(0.05, 0.014), G(0.068, 0.02)], lucas ? d : P.white, 0.007); line([G(0.078, 0.0), G(0.1, 0.004)], lucas ? d : P.white, 0.007); }
    };
    const E = nishi ? 0.5 : lucas ? 0.52 : 0.93; // 바지 길이(허벅지 비율): 류현은 무릎까지 오는 헐렁한 바지
    const drawLeg = (L, far) => {
      const T = bone(L.h, L.k), N = bone(L.k, L.a), kd = unit(add(T.n, N.n)), base = lucas ? (far ? P.tightF : P.tight) : far ? P.skinF : P.skin, sd = lucas ? P.black : far ? P.skinFS : P.skinS;
      const sock = [N(0.78, 0.037, 1), N(1.06, 0.033, 1), N(1.06, -0.034, 1), N(0.78, -0.041, 1)];
      const th = [T(0.1, 0.05), T(0.2, 0.092), T(0.45, 0.09), T(0.78, 0.068), T(0.9, 0.06), T(1.0, 0.04), T(1.0, -0.03), T(0.88, -0.054), T(0.75, -0.064), T(0.45, -0.088), T(0.2, -0.1), T(0.1, -0.05)];
      const sn = [N(0.02, 0.035), N(0.13, 0.053), N(0.4, 0.05), N(0.75, 0.036), N(1.03, 0.029), N(1.03, -0.03), N(0.78, -0.041), N(0.5, -0.063), N(0.25, -0.066), N(0.12, -0.054), N(0.02, -0.03)];
      const kn = []; for (let i = 0; i < 8; i++) kn.push(add(L.k, [Math.cos(i * TAU / 8), Math.sin(i * TAU / 8)], lucas ? 0.058 : 0.045));
      grp([[sn, base], [kn, base], [th, base]]);
      inside([th], () => fill([T(-0.1, -0.03, 1), T(0.5, -0.03), T(1.1, -0.012, 1), T(1.1, -0.2, 1), T(-0.1, -0.2, 1)], sd, lucas ? 0.55 : 1));
      inside([sn], () => { fill([N(-0.1, -0.014, 1), N(0.45, -0.018), N(1.1, -0.004, 1), N(1.1, -0.1, 1), N(-0.1, -0.1, 1)], sd, lucas ? 0.55 : 1); });
      if (lucas) { fill([T(0.55, 0.05), T(0.8, 0.044), T(0.95, 0.03), T(0.78, 0.02)], P.tightHi, far ? 0.3 : 0.55); fill([N(0.12, 0.032), N(0.45, 0.03), N(0.72, 0.018), N(0.42, 0.01)], P.tightHi, far ? 0.3 : 0.55); }
      if (!ryu) { const so = nishi ? [N(0.9, 0.031, 1), N(1.06, 0.032, 1), N(1.06, -0.033, 1), N(0.9, -0.034, 1)] : sock; grp([[so, far ? P.whiteF : P.white]]); inside([so], () => fill([N(0.7, -0.008, 1), N(1.1, -0.004, 1), N(1.1, -0.1, 1), N(0.7, -0.1, 1)], P.sockS)); }
      shoe(L, far);
      if (!lucas) { // 무릎 보호대
        const kf = add(L.k, kd, 0.069), kb = add(L.k, kd, -0.05), pad = [T(0.83, 0.068, 1), T(0.94, 0.069), [kf[0], kf[1]], N(0.08, 0.066), N(0.2, 0.057, 1), N(0.18, -0.066, 1), N(0.07, -0.06), [kb[0], kb[1]], T(0.93, -0.058), T(0.81, -0.066, 1)];
        grp([[pad, far ? P.padF : P.pad]]); inside([pad], () => { fill([T(0.7, -0.012, 1), add(L.k, kd, -0.004), N(0.35, -0.012, 1), N(0.35, -0.15, 1), add(L.k, kd, -0.15), T(0.7, -0.15, 1)], P.black, 0.4); fill([T(0.9, 0.05), add(L.k, kd, 0.056), N(0.12, 0.044), add(L.k, kd, 0.03)], P.padHi, 0.6); });
      }
    };
    const shortsLeg = (L, far) => {
      const T = bone(L.h, L.k), sw = fl(110, far ? 1 : 0) * clamp(Math.abs(wx) * 0.06, 0, 0.01), c = far ? P.shortsF : P.shorts;
      const sp = ryu ? [T(-0.03, 0.05), T(0.16, 0.115), T(0.42, 0.126), T(0.7, 0.112 + sw), T(E - 0.06, 0.084, 1), T(E - 0.02, 0.0), T(E - 0.07, -0.088, 1), T(0.68, -0.108 - sw), T(0.4, -0.122), T(0.14, -0.12), T(-0.05, -0.05)]
        : [T(-0.03, 0.05), T(0.17, 0.112), T(E, 0.118 + sw, 1), T(E + 0.02, 0.0), T(E - 0.02, -0.118 - sw, 1), T(0.17, -0.124), T(0.0, -0.08), T(-0.05, -0.01)];
      const pv = ryu ? [B(0.14, 0.085), B(0.0, 0.112), B(-0.16, 0.1), B(-0.32, 0.0), B(-0.18, -0.116), B(0.0, -0.118), B(0.14, -0.085)] : [B(0.13, 0.056), B(0.0, 0.08), B(-0.16, 0.08), B(-0.27, 0.0), B(-0.18, -0.098), B(-0.04, -0.084), B(0.13, -0.056)];
      grp(far ? [[sp, c]] : [[pv, P.shorts], [sp, c]]);
      inside(far ? [sp] : [pv, sp], () => {
        fill([T(-0.3, -0.05, 1), T(0.3, -0.055), T(1.1, -0.05, 1), T(1.1, -0.3, 1), T(-0.3, -0.3, 1)], P.black, 0.35);
        if (ryu) { // 크게 접히는 천 주름
          fill([T(0.08, 0.1, 1), T(0.3, 0.06), T(0.5, 0.0, 1), T(0.34, 0.1), T(0.2, 0.14, 1)], P.shortsHi, far ? 0.4 : 0.8); fill([T(0.4, 0.13, 1), T(0.58, 0.06), T(0.8, 0.02, 1), T(0.66, 0.1), T(0.54, 0.15, 1)], P.shortsHi, far ? 0.35 : 0.7);
          fold(T(0.12, -0.09), T(0.36, -0.04), T(0.52, 0.05), 0.016, 0.6, P.shortsHi); fold(T(0.86, -0.05), T(0.7, -0.01), T(0.58, 0.09), 0.015, 0.6, P.shortsHi); fold(T(0.88, 0.03), T(0.76, 0.06), T(0.66, 0.12), 0.012, 0.5, P.shortsHi); fold(T(0.84, -0.08), T(0.68, -0.08), T(0.5, -0.11), 0.012, 0.5, P.shortsHi);
          fill([T(E - 0.1, 0.2, 1), T(E - 0.07, 0.0), T(E - 0.11, -0.2, 1), T(1.2, -0.2, 1), T(1.2, 0.2, 1)], P.black, 0.45);
        } else {
          if (!far) { const s0 = nishi ? 0.004 : -0.012, s1 = nishi ? -0.052 : -0.066; // 옆줄
            fill([T(-0.4, s0, 1), T(0.15, s0 + 0.004), T(0.8, s0 - 0.004, 1), T(0.8, s1 - 0.004, 1), T(0.15, s1), T(-0.4, s1, 1)], P.stripe);
            if (lucas) for (const w of [s0, s1]) line([T(-0.4, w), T(0.15, w + 0.002), T(0.8, w - 0.004)], P.stripeE, 0.01);
            else fill([T(-0.4, s1 + 0.016, 1), T(0.15, s1 + 0.018), T(0.8, s1 + 0.012, 1), T(0.8, s1 - 0.004, 1), T(-0.4, s1, 1)], P.stripeE, 0.8); }
          fold(T(0.08, 0.1), T(0.18, 0.06), T(0.22, 0.02), 0.01, 0.55, P.shortsHi); fold(T(E, 0.07), T(0.36, 0.05), T(0.2, 0.06), 0.009, 0.45, P.shortsHi); fold(T(E, -0.09), T(0.34, -0.085), T(0.16, -0.1), 0.01, 0.45, P.shortsHi);
          line([T(E - 0.03, 0.14), T(E - 0.012, 0), T(E - 0.05, -0.14)], P.black, 0.005, 0.7);
        }
      });
    };
    const drawTorso = () => {
      const rp = clamp(Math.abs(wx) * 0.09, 0, 0.022), h1 = fl(100) * rp, h2 = fl(100, 1.8) * rp, bk = clamp(wx, -0.3, 0) * 0.08, bent = clamp(tor[0] * 1.4, 0, 1), tuck = ryu ? 0.1 : 0; // 류현은 상의를 바지에 넣음
      const tp = [B(-0.12 + tuck + h1, 0.112 - tuck * 0.1, 1), B(0.12, 0.103), B(0.35, 0.1), B(0.62, 0.124), B(0.8, 0.124), B(0.95, 0.08), B(1.05, 0.045, 1), B(1.0, 0.0), B(1.07, -0.05, 1), B(0.98, -0.084), B(0.82, -0.112), B(0.58, -0.106), B(0.34, -0.09), B(0.12, -0.1), B(-0.1 + tuck + h2, -0.118 + bk + tuck * 0.1, 1), B(-0.15 + tuck - h2, -0.04 + bk * 0.5), B(-0.16 + tuck + h2, 0.03)];
      grp([[tp, grad(B(0.5, 0.13), B(0.5, -0.12), [[0, P.shirtL], [0.4, P.shirt], [1, P.shirtD]])]]);
      inside([tp], () => {
        if (nishi) { fill([B(1.1, -0.06, 1), B(0.72, -0.05), B(0.4, -0.036), B(-0.3, -0.03, 1), B(-0.3, -0.075, 1), B(0.4, -0.078), B(0.74, -0.1, 1), B(1.1, -0.1, 1)], P.stripe); line([B(1.1, -0.08), B(0.72, -0.082), B(0.4, -0.066), B(-0.3, -0.064)], P.stripeE, 0.013, 0.85); } // 등 쪽 황금색 옆판
        // 파인 목둘레: 가슴 위쪽 맨살
        const nl = nishi ? [B(1.15, -0.03, 1), B(1.0, 0.03), B(0.84, 0.094, 1), B(0.9, 0.16, 1), B(1.2, 0.12, 1)] : [B(1.15, -0.03, 1), B(0.98, 0.012), B(0.83, 0.062), B(0.8, 0.15, 1), B(1.2, 0.14, 1)];
        fill(nl, P.skin); fill([B(1.15, -0.03, 1), B(1.0, 0.04), B(0.92, 0.13, 1), B(1.2, 0.12, 1)], P.skinS, 0.8);
        if (ryu) { line([B(1.0, 0.02), B(0.93, 0.05), B(0.9, 0.08), B(0.84, 0.09)], P.tat, 0.01); line([B(0.96, 0.05), B(0.98, 0.08)], P.tat, 0.007); }
        const edge = nishi ? [B(1.12, -0.03), B(1.0, 0.03), B(0.84, 0.094)] : [B(1.12, -0.03), B(0.98, 0.012), B(0.83, 0.062), B(0.8, 0.13)];
        line(edge, nishi ? P.trim : P.black, nishi ? 0.018 : 0.009, 1, 'butt'); if (nishi) line(edge, P.black, 0.005);
        const hi = P.shirtHi;
        fold(B(0.4, 0.105), B(0.32, 0.06), B(0.34, 0.0), 0.011, 0.5 + bent * 0.3, hi); fold(B(0.24, 0.108), B(0.17, 0.07), B(0.2, 0.01), 0.01, 0.4 + bent * 0.4, hi); fold(B(0.42, -0.095), B(0.36, -0.06), B(0.38, -0.01), 0.011, 0.45, hi);
        fold(B(0.24, -0.095), B(0.18, -0.07), B(0.2, -0.02), 0.01, 0.4, hi); fold(B(0.16, 0.05), B(0.0, 0.055 + h1), B(-0.14, 0.066 + h1), 0.009, 0.4, hi); fold(B(0.72, 0.0), B(0.6, 0.03), B(0.5, 0.02), 0.009, 0.35, hi);
        if (nishi && m > 45) { const c = B(0.6, 0.062), a = -Math.atan2(tor[0], tor[1]) * -f; const q = PX(c); ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(a); ctx.scale(0.82, 1); ctx.fillStyle = P.stripe; ctx.font = `italic 900 ${m * 0.1}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('25', 0, 0); ctx.restore(); } // 등번호(좌우를 뒤집어 그려도 바로 보임)
      });
      // 진동 둘레(팔 뒤로 보이는 선)
      line([B(1.02, -0.055), B(0.92, 0.036), B(0.76, 0.03), B(0.68, -0.04)], nishi ? P.trim : P.black, nishi ? 0.012 : 0.008);
      if (lucas) { const sw = fl(200) * 0.008 + clamp(wx * 0.25, -0.05, 0.03), a = B(0.98, 0.05), b = add(B(0.78, 0.125), [0.02 + sw, -0.02]); // 금 십자가 목걸이(숙이면 앞으로 늘어짐)
        line([B(1.06, -0.02), a, b], P.gold, 0.006); line([b, add(b, [sw * 0.4, -0.055])], P.gold, 0.013); line([add(b, [-0.018, -0.02]), add(b, [0.018, -0.02])], P.gold, 0.012); }
    };
    // 머리: u 앞, v 위
    const r = 0.112, hc = add(J.hd, unit(sub(J.hd, sh)), -0.044), lean = Math.atan2(J.hd[0] - J.sh[0], Math.max(0.02, J.hd[1] - J.sh[1])), tl = lean < 0.05 ? Math.min(0.34, 0.1 - lean) : -clamp((lean - 0.35) * 0.4, -0.1, 0.16), ct = Math.cos(tl), st = Math.sin(tl);
    const H = (u, v, c) => { const p = [hc[0] + r * (u * ct - v * st), hc[1] + r * (u * st + v * ct)]; return c ? [p[0], p[1], 1] : p; };
    const s = clamp(wx * 0.9, -0.24, 0.14) + fl(260) * 0.014, s2 = clamp(wy * 1.2, -0.08, 0.35), V2 = (u, v) => H(u + s, v + s2, 1); // 머리끝만 바람에 쏠림
    const drawHeadH = () => {
      if (!part) neckG(H, B, false, 1, true, P.skinS);
      const { face, sh: faceSh } = faceG(H, false, look.X.rig);
      grp([[face, P.skin]]);
      inside([face], () => { fill(faceSh, P.skinS); fill([H(0.0, 0.7, 1), H(1.05, 0.7, 1), H(0.95, 0.12), H(0.6, 0.02), H(0.2, -0.05), H(0.0, 0.0, 1)], P.skinS, 0.7); });
      // 눈·입 같은 표정은 그리지 않음(다른 선수와 같음)
      const ear = () => { const e = [H(-0.24, 0.1), H(-0.08, 0.06), H(-0.02, -0.16), H(-0.12, -0.38), H(-0.25, -0.28), H(-0.31, -0.04)]; grp([[e, P.skin]]); line([H(-0.2, 0.02), H(-0.1, -0.06), H(-0.16, -0.22)], P.skinS, 0.005); };
      const strands = (L, col, w, al) => { for (const [a, b, c] of L) line([H(...a), H(...b), H(...c)], col, w, al); };
      const hg = grad(H(0.3, 1.4), H(-0.5, -0.6), [[0, P.hairT], [0.5, P.hair], [1, P.hairD]]);
      if (nishi) { // 이마를 살짝 덮는 굵은 웨이브의 황금색 짧은 머리
        const hr = [H(0.06, -0.3, 1), H(0.14, 0.02), H(0.26, 0.16), V2(0.42, -0.04), H(0.48, 0.24), H(0.6, 0.3), V2(0.76, 0.06), H(0.8, 0.34), V2(1.02, 0.14), H(1.03, 0.46), V2(1.22, 0.42), H(1.1, 0.74), H(0.94, 1.02), V2(1.02, 1.24), H(0.66, 1.22), H(0.4, 1.36), V2(0.26, 1.52), H(0.06, 1.36), H(-0.34, 1.32), V2(-0.62, 1.38), H(-0.7, 1.12), H(-0.98, 0.82), V2(-1.2, 0.78), H(-1.08, 0.44), V2(-1.26, 0.24), H(-1.04, 0.0), V2(-1.16, -0.24), H(-0.86, -0.32), V2(-0.9, -0.62), H(-0.58, -0.46), H(-0.42, -0.56, 1), H(-0.3, -0.26), H(-0.3, 0.04), H(-0.1, 0.12), H(-0.02, -0.04)];
        grp([[hr, hg]]);
        inside([hr], () => { fill([H(0.14, 0.2), H(-0.2, 0.3), H(-0.7, 0.24), H(-1.2, 0.1, 1), H(-1.0, -0.8, 1), H(0.2, -0.6, 1)], P.hairD, 0.75);
          strands([[[0.98, 0.5], [0.7, 0.86], [0.2, 0.98]], [[0.72, 0.34], [0.42, 0.7], [-0.1, 0.8]], [[0.4, 0.2], [0.12, 0.54], [-0.36, 0.56]], [[0.3, 1.32], [-0.2, 1.12], [-0.72, 0.78]], [[-0.2, 0.92], [-0.62, 0.7], [-0.98, 0.3]], [[-0.36, 0.34], [-0.66, 0.18], [-0.86, -0.18]]], P.hairS, 0.009, 0.8);
          strands([[[0.86, 0.6], [0.56, 0.98], [0.1, 1.14]], [[0.58, 0.46], [0.26, 0.78], [-0.2, 0.9]], [[0.0, 1.22], [-0.42, 1.04], [-0.8, 0.62]], [[-0.24, 0.72], [-0.6, 0.5], [-0.86, 0.12]]], P.hairHi, 0.011, 0.8); }); ear();
      } else if (lucas) { // 목덜미까지 흘러내린 부스스한 은발 + 형광 연두 머리띠
        const hr = [H(0.12, -0.36, 1), H(0.18, 0.0), H(0.3, 0.2), V2(0.46, 0.08), H(0.54, 0.34), H(0.68, 0.38), V2(0.86, 0.14), H(0.86, 0.46), V2(1.16, 0.22), H(1.08, 0.66), H(0.98, 0.96), V2(1.18, 1.14), H(0.76, 1.2), H(0.5, 1.34), V2(0.44, 1.62), H(0.18, 1.38), V2(-0.14, 1.6), H(-0.26, 1.34), H(-0.66, 1.16), V2(-0.98, 1.2), H(-0.94, 0.82), V2(-1.36, 0.66), H(-1.08, 0.36), V2(-1.42, 0.04), H(-1.06, -0.06), V2(-1.34, -0.5), H(-0.98, -0.5), V2(-1.12, -1.12), H(-0.74, -0.84), V2(-0.66, -1.5), H(-0.44, -0.92), V2(-0.24, -1.28), H(-0.2, -0.66), H(-0.3, -0.2), H(-0.28, 0.06), H(-0.08, 0.12), H(0.0, -0.06)];
        grp([[hr, hg]]);
        inside([hr], () => { fill([H(0.14, 0.2), H(-0.2, 0.2), H(-0.7, 0.14), H(-1.3, 0.0, 1), H(-1.2, -1.6, 1), H(0.2, -1.6, 1)], P.hairD, 0.7);
          const bd = [H(1.14, 0.36, 1), H(1.12, 0.64, 1), H(0.5, 0.82), H(-0.3, 0.7), H(-1.3, 0.3, 1), H(-1.3, 0.04, 1), H(-0.4, 0.38), H(0.4, 0.5)]; fill(bd, P.band); fill([H(1.14, 0.36, 1), H(1.13, 0.44, 1), H(0.4, 0.58), H(-0.4, 0.46), H(-1.3, 0.12, 1), H(-1.3, 0.04, 1), H(-0.4, 0.38), H(0.4, 0.5)], P.bandD);
          strands([[[0.9, 0.74], [0.6, 1.02], [0.2, 1.22]], [[0.4, 0.9], [0.0, 1.14], [-0.4, 1.12]], [[-0.1, 0.9], [-0.5, 0.94], [-0.86, 0.72]], [[-0.4, 0.2], [-0.72, -0.14], [-0.82, -0.72]], [[-0.62, 0.22], [-0.92, 0.0], [-1.1, -0.36]], [[-0.3, -0.04], [-0.48, -0.42], [-0.52, -1.0]]], P.hairS, 0.009, 0.8);
          strands([[[0.76, 0.84], [0.46, 1.12], [0.06, 1.3]], [[0.2, 0.86], [-0.24, 1.02], [-0.66, 0.92]], [[-0.5, 0.2], [-0.8, -0.1], [-0.94, -0.56]]], P.hairHi, 0.01, 0.9); });
        for (const [x0, x1, tx, ty] of [[0.7, 0.92, 0.94, 0.12], [0.36, 0.56, 0.52, 0.06], [-0.5, -0.24, -0.66, 0.0]]) grp([[[H(x0, 1.02, 1), H((x0 + tx) / 2 - 0.05, 0.6), V2(tx, ty), H((x1 + tx) / 2 + 0.07, 0.58), H(x1, 1.0, 1)], P.hairT]]); // 머리띠 위로 내려온 가닥
        ear();
      } else { // 류현: 사방으로 뻗친 흰 머리 + 파란 브릿지 + 정수리의 더듬이 머리
        const ah = [H(0.02, 1.26), H(-0.16, 1.62), H(0.14 + s, 1.86), H(0.42 + s, 1.66)]; line(ah, P.line, 0.021, 0.6); line(ah, P.hairT, 0.013);
        const hr = [H(0.08, -0.4, 1), H(0.16, 0.0), V2(0.34, -0.2), H(0.42, 0.2), V2(0.62, -0.06), H(0.66, 0.28), V2(0.88, 0.0), H(0.88, 0.4), V2(1.16, 0.14), H(1.1, 0.58), V2(1.34, 0.66), H(1.04, 0.92), V2(1.14, 1.22), H(0.72, 1.24), V2(0.62, 1.56), H(0.32, 1.38), H(0.0, 1.38), V2(-0.34, 1.6), H(-0.44, 1.26), V2(-0.94, 1.32), H(-0.84, 0.96), V2(-1.36, 0.86), H(-1.06, 0.54), V2(-1.5, 0.28), H(-1.12, 0.1), V2(-1.44, -0.26), H(-1.02, -0.26), V2(-1.2, -0.74), H(-0.78, -0.56), V2(-0.8, -1.04), H(-0.48, -0.7), V2(-0.34, -0.98), H(-0.24, -0.5), H(-0.3, -0.16), H(-0.28, 0.06), H(-0.08, 0.1), H(-0.02, -0.1)];
        grp([[hr, hg]]);
        inside([hr], () => { fill([H(0.14, 0.12), H(-0.2, 0.24), H(-0.7, 0.16), H(-1.4, 0.0, 1), H(-1.2, -1.2, 1), H(0.2, -1.2, 1)], P.hairD, 0.75);
          fill([H(1.0, 0.24, 1), H(1.0, 0.7), H(0.72, 1.16), H(0.24, 1.36, 1), H(0.44, 1.02), H(0.66, 0.62), H(0.74, 0.2, 1), H(0.86, 0.46)], P.accent); fill([H(0.5, 0.1, 1), H(0.52, 0.6), H(0.3, 1.02), H(-0.06, 1.24, 1), H(0.18, 0.86), H(0.36, 0.5)], P.accent, 0.85); // 파란 브릿지 두 가닥
          strands([[[0.2, 0.2], [-0.02, 0.6], [-0.36, 0.94]], [[-0.1, 1.2], [-0.5, 1.02], [-0.86, 0.66]], [[-0.3, 0.7], [-0.7, 0.52], [-1.1, 0.2]], [[-0.36, 0.3], [-0.72, 0.06], [-0.96, -0.36]], [[-0.34, 0.0], [-0.54, -0.3], [-0.6, -0.68]]], P.hairS, 0.009, 0.75);
          strands([[[0.0, 0.4], [-0.2, 0.74], [-0.5, 1.02]], [[-0.36, 0.52], [-0.74, 0.34], [-1.08, -0.02]]], P.hairHi, 0.011, 0.95); }); ear();
        const a = H(-0.14, -0.38), sw = fl(210) * 0.006 + clamp(wx * 0.3, -0.07, 0.04); // 금 고리·파란 구슬·붉은 술 귀걸이
        line([a, add(a, [sw * 0.4, -0.035])], P.gold, 0.006); const b0 = add(a, [sw * 0.4, -0.026]); fill([add(b0, [0.011, 0]), add(b0, [0, 0.011]), add(b0, [-0.011, 0]), add(b0, [0, -0.011])], P.accent);
        const t0 = add(a, [sw * 0.5, -0.04]); grp([[[add(t0, [-0.006, 0]), add(t0, [-0.017 + sw * 0.6, -0.045]), add(t0, [-0.012 + sw * 1.4, -0.095], 1), add(t0, [0.012 + sw * 1.4, -0.09], 1), add(t0, [0.016 + sw * 0.6, -0.04]), add(t0, [0.006, 0])], P.red]]);
      }
    };

    if (part) { if (part === 'h') drawHeadH(); SHADE = keepShade; return; }
    drawArm(eB, hB, true);
    drawLeg(LB, true); shortsLeg(LB, true);
    drawLeg(LF, false);
    if (ryu) { shortsLeg(LF, false); drawTorso(); shortsWaist(); } else { shortsLeg(LF, false); drawTorso(); }
    drawHeadH();
    drawArm(eF, hF, false);
    SHADE = keepShade;
    function shortsWaist() { const w = [B(0.1, 0.104, 1), B(0.0, 0.11, 1), B(-0.035, 0.0), B(-0.01, -0.12, 1), B(0.09, -0.108, 1), B(0.06, 0.0)]; grp([[w, P.shorts]]); line([B(0.07, 0.104), B(0.025, 0.0), B(0.065, -0.106)], P.black, 0.005, 0.7); } // 상의를 넣어 입은 바지 허리
  }
  // 세 선수의 동작: 준비 자세는 라울과 같은 깊이 숙인 자세. 류현은 무릎을 모아 접는 점프, 루카스는 날아들며 때릴 때 몸을 반으로 접음
  function heroPose(o, name, setting, holdBall, speed, y, now, idx, dir, cid, dive) {
    const to = (j, p, q) => { o[j] = [lerp(o[j][0], p[0], q), lerp(o[j][1], p[1], q)]; };
    if (cid === 45 && dive && y > 0.05 && !setting) { const k = clamp(y / 0.6, 0, 1); for (const [j, p] of Object.entries({ hip: [-0.45, 1.2], sh: [0.05, 1.46], hd: [0.22, 1.57], fF: [0.52, 0.86], fB: [0.55, 0.9], eF: [0.26, 1.26], hF: [0.46, 1.06], eB: [0.3, 1.29], hB: [0.51, 1.1] })) to(j, p, k); return; }
    if (name === 'jump' && !setting) { saraPose(o, name, setting, holdBall, speed, y, now, idx, dir);
      if (cid === 46) { const k = clamp(y / 0.45, 0, 1); to('hip', [0.13, 1.0], 1); to('fF', [-0.4, 0.92], k); to('fB', [-0.26, 0.95], k); } return; }
    raulPose(o, name, setting, holdBall, speed, y, now, idx, dir);
  }

  // ===== 18명 전용 그림(디자인팀 일러스트 기준) =====
  // 몸·팔·다리·옷의 틀(drawCast)은 같고, CAST 표에서 머리 모양·옷 종류·장식만 선수별로 바꿈. 색은 game.js의 look.pal(#rrggbb)
  // 머리 윤곽 좌표는 [앞, 위, 표시] (머리 반지름 단위). 표시 1 = 뾰족한 모서리, 2 = 바람에 쏠리는 머리끝
  const CUTS = {
    fem: [[0.08, -0.42], [0.2, -0.22], [0.32, -0.38, 2], [0.41, -0.04], [0.45, 0.22, 1], [0.53, 0.1], [0.56, -0.17, 2], [0.64, 0.08], [0.69, 0.25, 1], [0.77, 0.12], [0.8, -0.08, 2], [0.86, 0.06], [0.91, 0.22, 1], [0.98, 0.12], [1.04, -0.16, 2], [1.1, 0.22], [1.06, 0.62], [0.9, 0.96]], // 여자 선수 공통 앞머리: 서사라처럼 가늘고 긴 갈래가 눈 높이까지 풍성하게
    bangs: [[0.1, -0.3, 1], [0.2, 0.02], [0.32, -0.12, 2], [0.42, 0.2], [0.54, -0.1, 2], [0.62, 0.24], [0.74, -0.06, 2], [0.8, 0.26], [0.92, 0.0, 2], [0.95, 0.28], [1.06, 0.04, 2], [1.1, 0.46], [1.02, 0.86]], // 눈썹을 덮는 앞머리
    part: [[0.08, -0.4, 1], [0.17, 0.06], [0.32, 0.28], [0.56, 0.42], [0.8, 0.42], [0.9, 0.18, 2], [0.97, 0.46], [1.2, 0.1, 2], [1.13, 0.62], [1.0, 0.94]], // 가르마
    back: [[0.1, -0.34, 1], [0.17, 0.08], [0.3, 0.38], [0.6, 0.52], [0.9, 0.52, 1], [1.03, 0.76], [0.94, 1.0]], // 뒤로 넘김
    curl: [[0.06, -0.34, 1], [0.14, 0.0], [0.3, -0.14, 2], [0.42, 0.16], [0.6, -0.02, 2], [0.68, 0.24], [0.84, 0.02, 2], [0.88, 0.32], [1.14, 0.12, 2], [1.12, 0.5], [1.24, 0.7, 2], [1.02, 0.94]], // 굽슬굽슬
    smooth: [[0.68, 1.2], [0.22, 1.36], [-0.32, 1.32], [-0.8, 1.02]],
    tuft: [[0.98, 1.2, 2], [0.62, 1.24], [0.34, 1.52, 2], [0.12, 1.36], [-0.34, 1.32], [-0.66, 1.4, 2], [-0.76, 1.08]],
    spiky: [[1.12, 1.2, 2], [0.76, 1.18], [0.68, 1.62, 2], [0.4, 1.32], [0.12, 1.78, 2], [-0.06, 1.34], [-0.52, 1.66, 2], [-0.52, 1.2], [-1.1, 1.24, 2], [-0.88, 0.84]],
    short: [[-1.08, 0.5], [-1.24, 0.26, 2], [-1.05, 0.04], [-1.16, -0.24, 2], [-0.88, -0.32], [-0.9, -0.62, 2], [-0.58, -0.46], [-0.42, -0.56, 1], [-0.3, -0.26], [-0.3, 0.04], [-0.1, 0.12], [-0.02, -0.06]],
    spikyB: [[-1.5, 0.72, 2], [-1.08, 0.42], [-1.52, 0.1, 2], [-1.04, 0.0], [-1.36, -0.4, 2], [-0.86, -0.32], [-0.98, -0.78, 2], [-0.56, -0.48], [-0.42, -0.62, 1], [-0.3, -0.26], [-0.3, 0.04], [-0.1, 0.12], [-0.02, -0.06]],
    bob: [[-1.1, 0.5], [-1.2, -0.05], [-1.24, -0.5], [-1.42, -0.86, 2], [-1.02, -0.8], [-0.94, -1.12, 2], [-0.64, -0.88], [-0.46, -1.14, 2], [-0.22, -0.84], [-0.06, -1.04, 2], [0.06, -0.7]], // 귀를 덮는 단발
    veil: [[0.06, -0.36, 1], [0.17, -0.06], [0.3, -0.2, 2], [0.42, 0.1], [0.56, -0.16, 2], [0.66, 0.14], [0.8, -0.2, 2], [0.88, 0.16], [1.02, -0.08, 2], [1.1, 0.4], [1.04, 0.86]], // 눈을 살짝 덮는 차분한 앞머리
    flick: [[0.68, 1.2], [0.24, 1.37], [-0.3, 1.34], [-0.7, 1.12], [-0.96, 1.08, 2], [-0.9, 0.88]], // 차분한 윗머리 + 뒤로 뻗친 한 가닥
    nape: [[-1.09, 0.5], [-1.18, 0.12], [-1.12, -0.22], [-1.36, -0.46, 2], [-1.0, -0.46], [-1.12, -0.86, 2], [-0.74, -0.68], [-0.66, -1.0, 2], [-0.42, -0.62], [-0.3, -0.3], [-0.3, 0.04], [-0.1, 0.12], [-0.02, -0.06]], // 목덜미까지 내려오는 뒷머리
    tied: [[-1.06, 0.5], [-1.04, 0.1], [-0.84, -0.2], [-0.5, -0.5, 1], [-0.32, -0.26], [-0.28, 0.04], [-0.08, 0.1], [0.0, -0.12]], // 뒤로 묶은 머리(목덜미가 보임)
  };
  const shC = new Map(), shD = (c, f) => { const k = c + f; let v = shC.get(k); if (!v) { if (shC.size > 3000) shC.clear(); v = shade(c, f); shC.set(k, v); } return v; };
  const warmC = (c, a, b, d) => { const k = c + a + 'w'; let v = shC.get(k); if (!v) { const n = parseInt(c.slice(1, 7), 16), h = (x) => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0'); v = '#' + h((n >> 16 & 255) * a) + h((n >> 8 & 255) * b) + h((n & 255) * d); shC.set(k, v); } return v; };
  const cloud = (k, B, t, w0, w1, col, z) => { const n = 4; for (let i = 0; i < n; i++) { const w = lerp(w0, w1, (i + 0.5) / n), h = (w1 - w0) / n / 2; k.line([B(t, w - h), B(t - z, w - h * 0.5), B(t - z, w + h * 0.5), B(t, w + h)], col, 0.007); } }; // 금빛 구름 테두리
  // 관성으로 휘날리는 긴 머리·리본(CAST 공용). at: 묶은 곳. chain: 뿌리 → 중간 → 끝 순서로 늦게 따라오는 세 값을 매끈한 곡선으로 이음(직선으로 이으면 마디에서 꺾임) / also: 다른 가닥의 움직임을 섞음 / blow: 바람에 밀린 양 / fine: 점을 촘촘하게 / bend: 길이는 늘 같게 두고, 휘는 각도를 이웃끼리 고르게 나눠 한 점에서 꺾이지 않게 / strand: 등뼈 곡선에 폭을 준 가닥(바닥은 뚫지 않음)
  const halo = (k, p, r0, r1, al) => { const q = k.PX(p), g = ctx.createRadialGradient(q[0], q[1], r0 * k.m, q[0], q[1], r1 * k.m), ga = ctx.globalAlpha; g.addColorStop(0, '#ffe0a0'); g.addColorStop(0.35, 'rgba(255,224,160,.38)'); g.addColorStop(1, 'rgba(255,224,160,0)'); // 번지는 빛(가운데 r0 안쪽은 비움)
    ctx.globalAlpha = ga * al; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1], r1 * k.m, 0, TAU); if (r0) ctx.arc(q[0], q[1], r0 * k.m, 0, TAU, true); ctx.fill(); ctx.globalAlpha = ga; };
  const hairKit = (k, at) => {
    const { add, sub, mix, len, fl, sf, wx, wy } = k, low = (p) => [p[0], Math.max(p[1], 0.035)];
    const fine = (v) => { const o = [], n = v.length, two = Array.isArray(v[0]), q = two ? v : v.map((w) => [w, 0]); for (let i = 0; i < n - 1; i++) { const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(n - 1, i + 2)]; o.push(b, [0, 1].map((j) => (9 * (b[j] + c[j]) - a[j] - d[j]) / 16)); } o.push(q[n - 1]); return two ? o : o.map((p) => Math.max(0, p[0])); };
    return { low, fine, strand: (pts, ws) => k.strand(pts.map(low), ws),
      chain(key, hz, dr, g, lim) { if (!sf) return null; const a = sf(key + 1, at, hz * 1.9, 0.3, dr, g, lim * 0.35), b = sf(key + 2, add(at, a), hz * 1.3, 0.26, dr, g, lim * 0.7), e = sf(key + 3, add(at, b), hz, 0.22, dr, g, lim), K = [[0, 0], a, b, e], T = [mix([0, 0], a, 0.4), mix([0, 0], b, 0.5), mix([0, 0], sub(e, a), 0.5), sub(e, b)];
        return (s) => { const u = clamp(s, 0, 1.05) / 0.35, i = Math.min(2, Math.floor(u)), t = u - i, t2 = t * t, t3 = t2 * t, d = [0, 1].map((j) => (2 * t3 - 3 * t2 + 1) * K[i][j] + (t3 - 2 * t2 + t) * T[i][j] + (3 * t2 - 2 * t3) * K[i + 1][j] + (t3 - t2) * T[i + 1][j]), up = Math.max(0, d[1]); return [d[0] - up * 0.85, d[1] - up * 0.35]; }; }, // 떨어질 때는 구겨지지 않고 뒤로 떠오름
      also: (q, o, r) => (q && o ? (s) => mix(q(s), o(s), r) : q),
      blow: (s, q) => (q ? add(q(s), [fl(300, -s * 2.4) * 0.012 * s * s, fl(230, 1 - s * 2) * 0.006 * s]) : [(wx + fl(300) * 0.012) * s * s * 1.1, (wy + Math.max(0, -wx - 0.08) * 0.5) * s * s + fl(230, 1) * 0.006 * s]),
      bend(pts, rest) { const n = pts.length - 1, L = [], R = []; let A = [];
        for (let i = 0; i < n; i++) { const r = sub(rest[i + 1], rest[i]), p = sub(pts[i + 1], pts[i]); L.push(len(r)); R.push(Math.atan2(r[1], r[0])); let d = Math.atan2(p[1], p[0]) - R[i]; const z = i ? A[i - 1] : 0; while (d - z > Math.PI) d -= TAU; while (d - z < -Math.PI) d += TAU; A.push(d); }
        for (let t = 0; t < 5; t++) A = A.map((v, i) => ((i ? A[i - 1] : v * 0.6) + 2 * v + (i < n - 1 ? A[i + 1] : v)) / 4);
        const o = [pts[0]]; for (let i = 0; i < n; i++) o.push(low(add(o[i], [Math.cos(R[i] + A[i]), Math.sin(R[i] + A[i])], L[i]))); return o; } };
  };
  // 각진 숫자(좌우를 뒤집어 그려도 글자는 바로 보임). 모양은 숫자 높이 단위
  const DIGIT = { 2: [[-0.34, 0.2], [-0.2, 0.42], [0.22, 0.42], [0.34, 0.24], [0.26, 0.02], [-0.3, -0.42], [0.4, -0.42]],
    8: [[-0.08, 0.02], [-0.34, 0.14], [-0.34, 0.3], [-0.14, 0.44], [0.14, 0.44], [0.32, 0.3], [0.32, 0.14], [0.08, 0.02], [-0.08, 0.02], [-0.38, -0.12], [-0.38, -0.3], [-0.16, -0.44], [0.16, -0.44], [0.36, -0.3], [0.36, -0.12], [0.08, 0.02]] };
  const digitN = (k, at, sz, col, ux, uy, warp) => { const n = k.kitNum || 2;
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.9, sz * k.m * (n === 2 ? 0.24 : 0.19)); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.beginPath();
    DIGIT[n].map(warp || ((q) => q)).forEach((q, i) => { const p = k.PX(k.add(k.add(at, ux, (q[0] + q[1] * 0.1) * sz * k.f), uy, q[1] * sz)); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke(); };
  const star = (k, p, z, col) => k.fill([[z, 0], [0.18 * z, 0.18 * z], [0, z], [-0.18 * z, 0.18 * z], [-z, 0], [-0.18 * z, -0.18 * z], [0, -z], [0.18 * z, -0.18 * z]].map((d) => [...k.add(p, d), 1]), col); // 네 갈래 반짝이
  // 바람 무늬 유니폼(서사라 2번 · 아이리스 8번이 같이 입음): 남색에서 하늘색으로 번지는 민소매 + 옆판·점무늬 + 옆줄 반바지
  const WINDKIT = { sl: 'none', bt: 'shorts', E: 0.4, collar: 'none', neckZ: 0.86, plain: 1, fill: [[0, 'navy'], [0.4, 'navy'], [0.62, 'mid'], [1, 'sky']],
    shp: {
      pv: [[0.12, 0.05], [0.0, 0.074], [-0.16, 0.07], [-0.24, -0.02], [-0.17, -0.09], [-0.04, -0.078], [0.12, -0.05]], // 골반: 상의보다 좁게(넓으면 밑단 뒤로 주머니처럼 삐져나옴)
      sp: [[-0.03, 0.05], [0.17, 0.103], [0.4, 0.1, 1], [0.415, 0.0], [0.39, -0.096, 1], [0.17, -0.112], [0.0, -0.075], [-0.05, -0.01]], spFill: [[[0, 'shorts'], [0.45, 'shorts'], [1, 'shortsL']], [[0, 'shorts'], [1, 'shortsM']]], // [가까운 다리, 먼 다리]
      tp: ({ h1, h2, bk, hf }) => [[-0.1 + h1, 0.106 + h1 * 0.4 + hf, 1], [0.12, 0.094], [0.34, 0.076], [0.44, 0.08], [0.5, 0.104], [0.565, 0.13], [0.645, 0.145], [0.725, 0.143], [0.81, 0.125], [0.89, 0.097], [0.98, 0.063], [1.06, 0.034, 1], [0.99, 0.0], [1.07, -0.036, 1], [0.99, -0.066], [0.82, -0.09], [0.6, -0.082], [0.36, -0.068], [0.12, -0.092], [-0.08 + h2, -0.108 + bk, 1], [-0.12 - h2, -0.05 + bk * 0.5], [-0.16 + h2, 0.012, 1], [-0.14 - h1, 0.05]] },
    bot(k, T, far) { const { fill, line, c, f } = k, e = 0.4, up = [-T.u[0], -T.u[1]];
      if (!far) { // 옆줄: 허리 뒤에서 밑단으로 휘어 내려오는 밝은 띠 + 남색 가는 줄
        fill([T(-0.3, -0.02, 1), T(0.1, -0.012), T(e + 0.1, -0.03, 1), T(e + 0.1, -0.082, 1), T(0.1, -0.07), T(-0.3, -0.075, 1)], c('stripe'));
        line([T(-0.3, -0.046), T(0.1, -0.038), T(e + 0.1, -0.054)], c('shorts'), 0.008);
        fill([T(-0.3, -0.09, 1), T(0.1, -0.092), T(e + 0.1, -0.088, 1), T(e + 0.1, -0.2, 1), T(-0.3, -0.2, 1)], c('navyD'), 0.55);
        if (f > 0) digitN(k, T(e - 0.085, 0.066), 0.032, c('white'), T.n, up); // 번호는 오른쪽 다리에만: 오른쪽을 볼 땐 가까운 다리, 왼쪽을 볼 땐 먼 다리가 오른다리
      } else if (f < 0) digitN(k, T(e - 0.09, 0.072), 0.03, c('white'), T.n, up);
      line([T(e - 0.035, 0.12), T(e - 0.025, 0), T(e - 0.045, -0.12)], c('navyD'), 0.005, 0.7); },
    top(k, B, { h1, h2 }) { const { fill, line, c, m, f, tor, add, sub, unit, grad, dot } = k, bent = clamp(tor[0] * 1.6, 0, 1), arch = clamp(-tor[0] * 2.5, 0, 1); // 숙임·젖힘 정도(주름 방향)
      // 가슴 아래 그늘: 옅고 넓은 그림자(배 쪽으로 번짐) + 둥근 아랫면을 따라가는 짙은 그림자
      fill([B(0.64, 0.2, 1), B(0.6, 0.135), B(0.545, 0.095), B(0.525, 0.05), B(0.555, 0.0, 1), B(0.47, 0.015), B(0.4, 0.055), B(0.37, 0.2, 1)], c('navyD'), 0.3);
      fill([B(0.6, 0.2, 1), B(0.565, 0.135), B(0.52, 0.095), B(0.505, 0.055), B(0.54, 0.01, 1), B(0.47, 0.04), B(0.45, 0.085), B(0.43, 0.2, 1)], c('navyD'), 0.5);
      if (m > 45) for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) dot(B(0.27 - i * 0.045, -0.03 + j * 0.02 + (i % 2) * 0.01), 0.0022 + i * 0.0004, c('dot'), 0.25 + i * 0.065, 0); // 아래쪽 점무늬(하프톤) — 밑단으로 갈수록 촘촘하고 큼
      // 휘어지는 흰 띠와 가는 곡선
      fill([B(0.0, -0.02, 1), B(0.18, 0.02), B(0.34, 0.1, 1), B(0.27, 0.12, 1), B(0.12, 0.04), B(-0.06, 0.012, 1)], c('dot'), 0.6);
      line([B(-0.1, 0.0), B(0.24, 0.012), B(0.43, 0.11)], c('dot'), 0.0045, 0.8); line([B(-0.02, 0.1), B(0.2, 0.055), B(0.4, 0.0), B(0.46, -0.03)], c('dot'), 0.0035, 0.65);
      for (const [t, w, z] of [[0.385, 0.046, 0.02], [0.335, 0.066, 0.012]]) fill([[z, 0], [0.18 * z, 0.18 * z], [0, z], [-0.18 * z, 0.18 * z], [-z, 0], [-0.18 * z, -0.18 * z], [0, -z], [0.18 * z, -0.18 * z]].map((d) => [...add(B(t, w), d), 1]), c('white'), 0.9); // 반짝이
      // 옆판(회청색) + 남색 파이핑
      fill([B(0.78, -0.036, 1), B(0.5, -0.026), B(0.2, -0.026), B(-0.2, 0.0, 1), B(-0.2, -0.2, 1), B(0.72, -0.2, 1)], grad(B(0.75, 0), B(-0.1, 0), [[0, c('side')], [1, c('sideL')]]));
      fill([B(0.74, -0.062, 1), B(0.45, -0.047), B(0.2, -0.058), B(-0.2, -0.05, 1), B(-0.2, -0.2, 1), B(0.72, -0.2, 1)], c('sideD'), 0.8);
      line([B(0.8, -0.034), B(0.5, -0.025), B(0.2, -0.025), B(-0.2, 0.001)], c('navyD'), 0.009); line([B(0.76, -0.082), B(0.36, -0.06), B(0.1, -0.08), B(-0.1, -0.104)], c('navy'), 0.01);
      // 천 주름: 허리에서 모였다가 밑단으로 퍼지는 어두운 골 + 옆의 밝은 결. 숙이면 앞 허리, 젖히면 등 허리가 접힘
      const fold = (p0, p1, p2, z, al) => { const n = unit(sub(p2, p0)), q = [-n[1], n[0]]; fill([[p0[0], p0[1], 1], add(p1, q, z), [p2[0], p2[1], 1], add(p1, q, -z * 0.35)], c('navyD'), al); line([add(p0, q, -z * 0.5), add(p1, q, -z), add(p2, q, -z * 0.5)], c('white'), 0.003, al * 0.55); };
      fold(B(0.36, 0.082), B(0.3, 0.052), B(0.29, 0.012), 0.009, 0.3 + bent * 0.25); fold(B(0.24, 0.092), B(0.2, 0.06), B(0.21, 0.02), 0.008, 0.18 + bent * 0.3);
      fold(B(0.4, -0.07), B(0.33, -0.045), B(0.31, -0.008), 0.009, 0.3 + arch * 0.25); fold(B(0.27, -0.078), B(0.2, -0.055), B(0.17, -0.02), 0.008, 0.2 + arch * 0.25);
      fold(B(0.2, 0.045), B(0.04, 0.05 + h1), B(-0.13, 0.064 + h1), 0.008, 0.26); fold(B(0.16, -0.03), B(0.02, -0.04 + h2), B(-0.11, -0.056 + h2), 0.009, 0.28); fold(B(0.12, 0.012), B(0.0, 0.018), B(-0.15, 0.028 + h2), 0.006, 0.2);
      fold(B(0.74, -0.052), B(0.62, -0.05), B(0.5, -0.058), 0.007, 0.26); // 겨드랑이 아래 옆판
      fill([B(-0.055, 0.2, 1), B(-0.1, 0.01), B(-0.02, -0.2, 1), B(-0.3, -0.2, 1), B(-0.3, 0.2, 1)], c('navyD'), 0.13); // 밑단 안쪽 그늘
      // 가슴 글씨(흘림체 느낌) + 등번호
      const sq = []; for (let i = 0; i <= 10; i++) { const u = i / 10; sq.push(B(0.872 + (i % 2 ? 0.022 : -0.022) * (1 - u * 0.25) - 0.062 * u * u, 0.03 + 0.09 * u - 0.012 * u * u)); } line(sq, c('dot'), 0.0065, 0.85); line([B(0.828, 0.032), B(0.812, 0.074), B(0.768, 0.114)], c('dot'), 0.004, 0.7); // 앞으로 갈수록 가슴 곡면을 따라 내려감
      digitN(k, B(0.672, 0.1), 0.077, c('white'), B.n, tor, ([x, y]) => { const e = x * f + 0.5; return [x * 0.74 - f * 0.1 * e * e - f * 0.5 * y * y, y * (1 - 0.12 * e) - 0.1 * e * e]; }); // 앞판 정중앙 번호: 옆에서 보면 가슴 앞쪽에 좁아져 보이고, 둥근 윤곽을 따라 휘어짐
      line([B(-0.115, 0.12), B(-0.13, 0.012), B(-0.055, -0.12)], c('dot'), 0.005, 0.6); },
    over(k, B) { k.line([B(1.06, -0.044), B(1.0, -0.02), B(0.985, 0.012), B(1.02, 0.04)], k.c('sideL'), 0.013, 1, 'butt'); // 옷깃
      k.line([B(0.95, 0.0), B(0.915, 0.036), B(0.79, 0.026), B(0.74, -0.03)], k.c('sideL'), 0.011); }, // 소매 없는 진동 둘레의 흰 테
  };
  // bust: 가슴 앞쪽 최대 폭(m). 없으면 기본 윤곽. 무늬·번호도 이 볼륨에 맞춰 앞으로 늘어남
  // sway: 1이면 점프·착지 때 상의 앞쪽이 살짝 늦게 따라옴, 없거나 0이면 끔. CAST 선수 누구나 켤 수 있음(가슴 볼륨 bust가 없어도 됨). 온몸이 늦게 따라오는 soft와는 별개
  // thin: 몸통·팔·다리 두께 배율(없으면 1). 두께는 키와 상관없이 같은 값이라, 키가 작은 선수가 굵어 보일 때 줄임
  // back: 등 두께 배율(낮출수록 등이 평평함), wst: 허리 두께 배율(없으면 앞은 1, 뒤는 back을 따름)
  // slW: 반팔 소매 통 배율(없으면 1)
  // swayTop: 윤곽 표(tp)가 있는 옷도 안쪽 무늬·글씨·번호가 윤곽과 함께 흔들림
  // swayOwn: over가 k.bo를 직접 더해 이미 흔들림(공통 흔들림을 또 더하지 않음)
  // back: 등 쪽 두께 배율(앞쪽은 그대로) / hdx: 머리 앞뒤 위치(m, 음수면 뒤로)
  // fem: 체형 / sl: 소매 none·short·long·puff / E: 하의 길이(허벅지 비율) / bt: shorts·pants·skirt / hr: [앞, 위, 뒤]
  const CAST = {
    // 서사라(디자인팀 인게임 시안 기준): 높이 묶은 긴 남흑발 포니테일 + 하늘색 리본, 귀 앞 긴 옆머리, 바람 무늬 유니폼, 큰 무릎 보호대, 뒷다리 종아리 슬리브, 줄무늬 운동화
    // soft: 온몸이 관성으로 늦게 따라옴 / tone: 피부 그늘색을 pal(skinS·skinF·skinFS)에서 / shp: 팔다리·옷 윤곽 / hd: 머리 윤곽
    sara: { ...WINDKIT, fem: 1, soft: 1, sway: 1, swayTop: 1, tone: 1, slCol: 'navy',
      shp: { ...WINDKIT.shp,
        up: [[-0.1, 0.02], [0.08, 0.05], [0.4, 0.043], [0.8, 0.034], [1.03, 0.03], [1.06, 0], [1.0, -0.032], [0.7, -0.038], [0.35, -0.045], [0.06, -0.05], [-0.12, -0.02]], // 위팔·아래팔·손
        lo: [[-0.04, 0.03], [0.25, 0.036], [0.6, 0.027], [0.85, 0.019], [0.85, -0.019], [0.6, -0.028], [0.25, -0.036], [-0.04, -0.03], [-0.1, 0]],
        hand: [[-0.012, 0.018], [0.025, 0.024], [0.05, 0.033], [0.07, 0.033], [0.082, 0.024], [0.105, 0.017], [0.134, 0.006], [0.136, -0.007], [0.112, -0.019], [0.07, -0.025], [0.028, -0.024], [-0.012, -0.018]],
        upS: [[-0.2, -0.018, 1], [0.5, -0.014], [1.1, -0.006, 1], [1.1, -0.09, 1], [-0.2, -0.09, 1]], loS: [[-0.15, -0.008, 1], [0.4, -0.012], [0.83, -0.006], [1.2, -0.016, 1], [1.2, -0.09, 1], [-0.15, -0.09, 1]], // 팔의 그늘
        th: [[0.12, 0.05], [0.2, 0.088], [0.45, 0.084], [0.78, 0.064], [0.87, 0.058], [0.96, 0.03], [0.96, -0.02], [0.87, -0.048], [0.75, -0.06], [0.45, -0.08], [0.2, -0.092], [0.12, -0.05]], // 허벅지·종아리(무릎 쪽 끝은 보호대 안에 숨게 좁힘)
        sn: [[0.03, 0.025], [0.14, 0.048], [0.4, 0.045], [0.75, 0.032], [1.04, 0.027], [1.04, -0.028], [0.78, -0.037], [0.5, -0.056], [0.25, -0.06], [0.14, -0.05], [0.03, -0.02]] },
      calfB: 'sleeve',
      shin(k, N, sn, far) { const { fill, line, grp, inside, c } = k;
        if (far) return inside([sn], () => fill([N(-0.1, 0.02, 1), N(0.5, 0.012), N(1.1, 0.004, 1), N(1.1, 0.1, 1), N(-0.1, 0.1, 1)], c('sleeveHi'), 0.75)); // 먼 쪽 다리: 짙은 종아리 슬리브
        inside([sn], () => fill([N(-0.1, -0.012, 1), N(0.45, -0.018), N(1.1, -0.004, 1), N(1.1, -0.1, 1), N(-0.1, -0.1, 1)], c('skinS')));
        const so = [N(0.76, 0.036, 1), N(1.08, 0.031, 1), N(1.08, -0.032, 1), N(0.74, -0.042, 1)];
        grp([[so, c('white')]]); inside([so], () => fill([N(0.7, -0.008, 1), N(1.1, -0.004, 1), N(1.1, -0.1, 1), N(0.7, -0.1, 1)], c('sockS'))); line([N(0.8, 0.034), N(0.785, -0.04)], c('sockS'), 0.005); },
      shoe(k, G, far) { const { fill, line, grp, inside, c } = k, b = c(far ? 'shoeF' : 'shoe'), w = c(far ? 'whiteF' : 'white'); // 줄무늬 운동화
        const up = [G(-0.038, 0.03, 1), G(-0.052, 0.0), G(-0.062, -0.045), G(-0.05, -0.066), G(0.1, -0.066), G(0.178, -0.06), G(0.182, -0.04), G(0.15, -0.024), G(0.085, -0.008), G(0.034, 0.028, 1)]; grp([[up, b]]);
        inside([up], () => {
          fill([G(0.13, -0.09, 1), G(0.125, -0.045), G(0.15, 0.0, 1), G(0.25, 0.0, 1), G(0.25, -0.09, 1)], w); // 앞코
          fill([G(-0.1, -0.08, 1), G(-0.1, -0.055, 1), G(0.05, -0.053), G(0.2, -0.052, 1), G(0.2, -0.08, 1)], w); // 밑창
          for (const [x0, x1] of [[-0.022, 0.012], [0.02, 0.05], [0.058, 0.084], [0.09, 0.108]]) fill([G(x0 + 0.03, 0.04, 1), G(x0 + 0.045, 0.04, 1), G(x1, -0.05, 1), G(x0 - 0.008, -0.05, 1)], w); // 옆 줄무늬
          line([G(-0.058, -0.052), G(0.18, -0.05)], b, 0.006); });
        line([G(0.05, 0.012), G(0.07, 0.016)], w, 0.007); line([G(0.075, -0.002), G(0.097, 0.0)], w, 0.007); }, // 끈
      knee(k, T, N, K, kd, far) { const { fill, grp, inside, add, c } = k, kf = add(K, kd, 0.069), kb = add(K, kd, -0.05); // 무릎 보호대: 무릎 앞이 튀어나온 흰 패드 + 하늘색 옆면·위 띠
        const pad = [T(0.855, 0.065, 1), T(0.94, 0.069), kf, N(0.08, 0.065), N(0.19, 0.055, 1), N(0.175, -0.061, 1), N(0.07, -0.057), kb, T(0.93, -0.055), T(0.835, -0.062, 1)]; grp([[pad, c(far ? 'padF' : 'pad')]]);
        inside([pad], () => {
          fill([T(0.7, 0.01, 1), add(K, kd, 0.022), N(0.16, 0.026, 1), N(0.35, 0.0, 1), N(0.35, -0.15, 1), add(K, kd, -0.15), T(0.7, -0.15, 1)], c('padS'));
          fill([T(0.7, -0.03, 1), add(K, kd, -0.016), N(0.35, -0.03, 1), N(0.35, -0.15, 1), add(K, kd, -0.15), T(0.7, -0.15, 1)], c('padD'), 0.7);
          fill([T(0.8, 0.12, 1), T(0.886, 0.1, 1), T(0.87, -0.1, 1), T(0.78, -0.12, 1)], c('padD'));
          fill([N(0.16, 0.1, 1), N(0.3, 0.1, 1), N(0.3, -0.1, 1), N(0.145, -0.1, 1)], c('padD'), 0.8); }); },
      // 표시 3 = 관성으로 끝만 늦게 따라오는 앞머리. tilt: 고개 기울임 [젖힘 시작, 젖힘 최대, 숙임 시작, 숙임 비율, 숙임 최대] / fs: 턱 밑 그늘 / fb: 앞머리 그늘 / ear: [윤곽, 안쪽 선]
      hd: { tilt: [0, 0.42, 0.2, 0.5, 0.2], fs: [[-0.6, -0.1, 1], [0.05, -0.33], [0.42, -0.62], [0.74, -0.8, 1], [0.8, -1.3, 1], [-0.7, -1.3, 1]], fb: [[0.2, 0.5, 1], [1.05, 0.5, 1], [1.05, 0.02, 1], [0.86, 0.14], [0.6, 0.0], [0.3, 0.05, 1]],
        cut: [[-0.5, -0.5, 1], [-0.86, -0.18], [-1.08, 0.3], [-0.92, 0.86], [-0.42, 1.26], [0.2, 1.34], [0.76, 1.1], [1.05, 0.62], [1.1, 0.22], [1.03, -0.12, 3], [0.98, 0.16], [0.9, 0.26, 1], [0.86, 0.08], [0.8, -0.04, 3], [0.77, 0.16], [0.68, 0.3, 1], [0.64, 0.1], [0.56, -0.14, 3], [0.53, 0.14], [0.44, 0.27, 1], [0.41, -0.02], [0.32, -0.36, 3], [0.2, -0.2], [0.08, -0.4], [-0.1, -0.5]], // 머리 덩어리 + 앞머리(가늘고 긴 갈래)
        ear: [[[-0.22, 0.06], [-0.08, 0.02], [-0.04, -0.18], [-0.13, -0.38], [-0.24, -0.26], [-0.29, -0.06]], [[-0.2, -0.02], [-0.12, -0.08], [-0.17, -0.24]]] },
      hairIn(k, H) { const { fill, line, c } = k;
        fill([H(0.34, 0.1), H(-0.2, 0.34), H(-0.95, 0.62, 1), H(-1.2, 0.0, 1), H(-0.5, -0.7, 1), H(0.2, -0.6, 1)], c('hairD'), 0.8); // 귀 뒤·아래쪽은 거의 검정
        for (const l of [[[0.95, 0.75], [0.2, 1.12], [-0.8, 0.8]], [[0.62, 0.45], [0.0, 0.86], [-0.85, 0.74]]]) line(l.map((q) => H(...q)), c('hairD'), 0.0065, 0.65); // 묶은 쪽으로 당겨진 결
        for (const [x, y, x2, y2] of [[0.86, 0.2, 0.7, 0.86], [0.68, 0.24, 0.48, 0.9], [0.46, 0.2, 0.28, 0.85]]) line([H(x, y), H((x + x2) / 2 + 0.06, (y + y2) / 2), H(x2, y2)], c('hairD'), 0.005, 0.6);
        fill([H(0.9, 0.62), H(0.62, 0.78), H(0.2, 0.9), H(-0.35, 0.92), H(-0.3, 1.02), H(0.22, 1.06), H(0.68, 0.94)], c('hairHi'), 0.5); // 윤기 띠
        line([H(-0.3, 0.1), H(-0.62, 0.36), H(-0.86, 0.6)], c('hairHi'), 0.007, 0.35); },
      tail(k, H) { const { add, line, grp, grad, fl, c } = k, tie = H(-0.86, 0.72), K = hairKit(k, tie), q0 = K.chain('t', 1.5, 3.4, 0.75, 0.36), qb = K.also(q0, K.chain('u', 1.2, 3, 0.75, 0.36), 0.5), qd = K.also(q0, K.chain('v', 1.95, 4, 0.75, 0.32), 0.5), r0 = K.chain('r', 2.1, 5, 0.7, 0.22); // 포니테일: 묶은 곳에서 뒤로 솟았다가 흘러내림
        const tl = (off, l, Q = q0) => { const rest = K.fine([[0.01, 0.0], [-0.055, 0.035], [-0.115, -0.03], [-0.135, -0.15], [-0.115, -0.28], [-0.085, -0.4], [-0.1, -0.52]].map(([x, y], i) => add(tie, [x * (1 + off * 1.2) + off * 0.12 * i / 6, y * l]))), n = rest.length - 1, p = rest.map((q, i) => K.low(add(q, K.blow(i / n * 1.05, Q)))); return Q ? K.bend(p, rest) : p; }; // 다발마다 늦게 따라오는 정도가 조금씩 다름
        const a = K.strand(tl(0.1, 1), K.fine([0.03, 0.044, 0.05, 0.052, 0.046, 0.03, 0])), b = K.strand(tl(-0.32, 0.86, qb), K.fine([0.025, 0.035, 0.036, 0.036, 0.03, 0.018, 0])), d = K.strand(tl(0.42, 0.74, qd), K.fine([0.015, 0.022, 0.026, 0.022, 0.017, 0.01, 0])), g = grad(tie, add(tie, [-0.08, -0.42]), [[0, c('hairT')], [0.35, c('hair')], [1, c('hairD')]]);
        grp([[b, c('hairD')], [d, g], [a, g]]);
        line(tl(0.02, 0.96), c('hairD'), 0.012, 0.85); line(tl(0.25, 0.92, K.also(q0, qd, 0.5)).slice(2, 11), c('hairHi'), 0.009, 0.55); line(tl(-0.12, 0.9, K.also(q0, qb, 0.5)).slice(2, 11), c('hairB'), 0.01, 0.55); // 가닥 사이 어둠 · 윤기 · 푸른 역광
        for (const [l, x0, ph] of [[0.62, -0.05, 1.6], [1, 0.012, 0]]) { // 길게 나부끼는 리본 끈 두 가닥
          const rest = K.fine([[0, 0], [-0.03, -0.07], [-0.04, -0.16], [-0.055, -0.25], [-0.045, -0.35]].map(([x, y], i) => add(tie, [x * 1.1 + x0 * i / 3, y * l])));
          let pts = rest.map((q, i) => add(q, add(K.blow(i / 8 * (r0 ? 1 : 0.85), r0), [fl(170, ph + i / 2) * 0.0035 * i, 0]))); pts = r0 ? K.bend(pts, rest) : pts.map(K.low);
          grp([[K.strand(pts, K.fine([0.008, 0.011, 0.012, 0.011, 0.009])), c(l === 1 ? 'rib' : 'ribD')]]); line(pts.slice(0, 7), c('ribHi'), 0.004, 0.8); } },
      head(k, H) { const { add, sub, unit, mix, fill, line, grp, grad, fl, sf, wx, wy, c } = k, tie = H(-0.86, 0.72), hc = H(0, 0), r = 0.112;
        for (let i = 0; i < 5; i++) { const u = i / 4, q = H(-0.02 - u * 0.62, 0.3 + u * 0.27), d = unit(sub(H(-0.6, 0.57), H(0, 0.3))), n = [-d[1], d[0]], z = 0.0115 - u * 0.002; // 귀 위로 땋아 넘긴 머리
          fill([add(q, d, z * 1.1), add(q, n, z), add(q, d, -z * 1.1), add(q, n, -z)], c(i % 2 ? 'hairT' : 'hairM')); line([add(add(q, d, z), n, -z * 0.6), add(add(q, d, -z * 0.4), n, z)], c('hairD'), 0.003, 0.9); }
        // 리본: 위로 솟은 고리 두 개 + 매듭
        const bw = sf ? sf('bow', tie, 5, 0.24, 3, 0.2, 0.022) : [0, 0], wv = fl(190) * 0.05 + (bw[1] - bw[0] * 0.5) / r, Tn = (u, v) => add(tie, sub(H(u, v), hc));
        for (const [pts, col] of [[[Tn(0, 0), Tn(-0.62, 0.2 + wv), Tn(-0.86, 0.62 + wv), Tn(-0.52, 0.66 + wv)], c('ribD')], [[Tn(0, 0), Tn(-0.14, 0.52), Tn(0.12, 0.98 + wv), Tn(0.4, 0.78 + wv)], c('rib')]]) {
          grp([[pts, col]]); const o = pts.reduce((a, q) => add(a, q, 0.25), [0, 0]); fill(pts.map((q) => mix(q, o, 0.42)), c('hair')); line([pts[0], mix(pts[0], pts[3], 0.5), pts[3]], c('ribHi'), 0.005, 0.8); }
        grp([[[Tn(-0.13, -0.14), Tn(-0.16, 0.1), Tn(0.08, 0.2), Tn(0.13, -0.06)], c('rib')]]);
        for (const [u, v] of [[0.32, 0.36], [0.24, 0.5]]) line([H(u - 0.1, v - 0.03), H(u + 0.1, v + 0.05)], c('clip'), 0.009); // 은빛 머리핀
        // 귀 앞 긴 옆머리: 고개와 상관없이 아래로 늘어져 가슴에 걸침
        const K = hairKit(k), a = H(0.2, 0.3), sw = fl(210) * 0.006, lk = sf ? sf('lock', a, 2.4, 0.24, 4, 0.5, 0.09) : null, w = lk ? lk[0] : clamp(wx * 0.4, -0.08, 0.06), wl = lk ? lk[1] * 1.6 : wy;
        grp([[K.strand([a, add(a, [-0.012, -0.075]), add(a, [0.004 + w * 0.4, -0.15]), add(a, [0.016 + w * 0.8 + sw, -0.22 + wl * 0.3]), add(a, [0.0 + w * 1.2 + sw * 2, -0.285 + wl * 0.5])], [0.012, 0.019, 0.018, 0.012, 0]), grad(a, add(a, [0, -0.25]), [[0, c('hair')], [1, c('hairD')]])], [K.strand([a, add(a, [-0.028, -0.07]), add(a, [-0.03 + w * 0.5, -0.14]), add(a, [-0.018 + w + sw, -0.2 + wl * 0.4])], [0.008, 0.01, 0.008, 0]), c('hairD')]]);
        line([add(a, [0.004, -0.03]), add(a, [0.0, -0.09]), add(a, [0.01 + w * 0.5, -0.16])], c('hairHi'), 0.005, 0.5); } },
    // 쿠와바라 이오리(디자인팀 일러스트 기준): 긴 흑갈색 머리 + 붉은 리본, 흰 세일러 깃·붉은 스카프, 해진 짧은 상의, 트임과 가죽 끈이 있는 긴 코트, 해진 주름치마(속바지), 버클 허리띠와 구리 사슬에 단 흰 표
    iori: { fem: 1, bust: 0.147, back: 0.74, hdx: -0.022, sway: 1, swayOwn: 1, crop: 1, sl: 'long', bt: 'shorts', E: 0.44, pad: 1, guard: 1, sockL: 1, hr: ['bangs', 'smooth', 'bob'], tip: [-0.35, -1.3], longLock: 0.27, choker: 1, collar: 'none', jacket: 'a1', jCut: 1, lining: 'silver', slCol: 'a1', lockAt: [-0.62, 0.3], // jCut: 재킷 앞단이 허리에서 뒤로 젖혀져 코트 자락과 이어짐
      locks: [[[0.02, 0.0], [-0.05, -0.08], [-0.1, -0.26], [-0.09, -0.46], [-0.15, -0.66], [-0.13, -0.84], [-0.22, -0.98]], [0.04, 0.062, 0.064, 0.055, 0.042, 0.026, 0], 'hair', [[0.05, -0.04], [0.02, -0.18], [0.0, -0.36], [0.015, -0.54], [-0.04, -0.72], [-0.03, -0.86]], [0.034, 0.042, 0.04, 0.032, 0.02, 0], 'hair', [[-0.03, 0.0], [-0.12, -0.1], [-0.18, -0.28], [-0.17, -0.46], [-0.27, -0.6]], [0.014, 0.026, 0.028, 0.018, 0], 'hair'],
      top(k, B) { const z = []; for (let i = 0; i <= 8; i++) z.push([...B(0.34 + (i % 2 ? 0.045 : 0) + (i % 3) * 0.012, -0.15 + i * 0.0375), 1]); const low = [...z, [...B(-0.3, 0.2), 1], [...B(-0.3, -0.2), 1]]; k.fill(low, k.c('skin')); k.inside([low], () => { k.fill([B(0.5, 0.2, 1), ...z.map((q, i) => [...k.add(q, [0, -0.02 - (i % 2) * 0.006]), 1]).reverse(), B(0.5, -0.2, 1)], k.c('skin2'), 0.55); k.line([B(0.22, 0.066), B(0.19, 0.064)], k.c('skin2'), 0.006); }); k.line(z, k.c('shirt', 0.6), 0.006); }, // 해진 밑단 아래로 배가 보임
      arm(k, U, D, far) { const q = far ? 0.8 : 1, st = (P, t, w) => { k.line([P(t, w), P(t + 0.03, 0), P(t, -w)], k.c('black', q), 0.022, 1, 'butt'); k.line([P(t - 0.012, w * 0.7), P(t + 0.012, w * 0.1)], k.c('silver', q), 0.004, 0.7); if (!far) k.dot(P(t + 0.024, w * 0.3), 0.008, k.c('silver')); };
        for (const h of [[U(0.4, 0.02, 1), U(0.54, 0.052), U(0.78, 0.05), U(0.92, 0.014, 1), U(0.68, 0.0)], [D(0.12, 0.012, 1), D(0.26, 0.044), D(0.44, 0.044), D(0.56, 0.01, 1), D(0.34, -0.006)]]) { k.fill(h, k.c('skin', q)); k.line([...h, h[0]], k.c('black', q), 0.009); } // 소매의 트임
        st(U, 0.2, 0.074); st(D, 0.66, 0.046); },
      over(k, B) { const { LF, LB } = k, [F, K] = LF.k[0] >= LB.k[0] ? [LF, LB] : [LB, LF], TF = k.bone(F.h, F.k), TK = k.bone(K.h, K.k), sw = Math.max(-0.05, Math.min(0.05, k.wx * 0.2)), a = k.add(TF(0.6, 0.15), [sw, 0]), b = k.add(TK(0.58, -0.155), [sw, 0]), md = k.mix(TF(0.62, 0), TK(0.62, 0), 0.5), at = (u) => k.mix(k.mix(a, md, u), k.mix(md, b, u), u), hem = [];
        for (let i = 0; i <= 12; i++) { const u = i / 12, p = at(u), w = B(0.03, 0.1 - u * 0.21); hem.push([...k.mix(p, w, i % 2 ? 0.09 + (i % 3) * 0.03 : 0), 1]); }
        const sk = [B(0.09, 0.106, 1), ...hem, B(0.09, -0.112, 1)]; k.grp([[sk, k.c('skirt')]]); // 해진 주름치마(속바지는 E 길이)
        k.inside([sk], () => { for (let i = 1; i < 6; i++) { const u = i / 6, w = B(0.05, 0.1 - u * 0.21), p = at(u); k.fill([[...w, 1], [...k.add(p, [0.006, 0]), 1], [...k.mix(p, at(u + 0.075), 1), 1]], k.c('skirt', 0.6), 0.75); k.line([w, k.mix(w, p, 0.96)], k.c('skirt', 1.45), 0.0045, 0.7); } });
        const T = k.bone(LF.h, LF.k); k.line([T(0.7, 0.07), T(0.72, 0), T(0.7, -0.07)], k.c('black'), 0.026, 1, 'butt'); k.line([T(0.695, 0.045), T(0.705, 0.012)], k.c('silver'), 0.004, 0.7); // 허벅지 가죽 끈
        // 코트: 어깨에서 끝단까지 한 장. 결 9줄이 등을 따라 내려와 허리에서 살짝 들어갔다 퍼지고, 그 아래부터 물결이 끝단으로 흘러감. 달리거나 떨어지면 크게 펄럭이며 떠오름
        const wd = Math.min(1, Math.max(0, -k.wx) * 3 + Math.max(0, k.wy) * 1.6), bd = Math.atan2(B.u[0], B.u[1]), hang = 0.1 + Math.max(0, bd) * 0.45 - k.wx * 2.7 + Math.max(0, k.wy) * 2 + Math.min(0, k.wy) * 1.2, NR = 8, NS = 9;
        const cape = (ph, da, dl) => { const R = []; for (let i = 0; i <= NR; i++) { const u = i / NR, l = (0.62 - u * 0.03 + dl) / NS; let q = B(0.5, 0.012 - u * 0.089); const rib = [q];
          for (let n = 1; n <= NS; n++) { const v = n / NS, z = Math.max(0, Math.min(1, (v - 0.12) / 0.6)), e = z * z * (3 - 2 * z), a = Math.max(-0.1, Math.min(1.7, bd + (hang + da - bd) * e + 0.05 + u * (0.1 + 0.16 * v) + (v < 0.3 ? -0.13 * (0.4 + u * 0.6) : 0.15 * (1 - (v - 0.3) * 0.7)) + e * ((0.1 + 0.12 * wd) * k.fl(300, ph - v * 3 - u * 2.2) + 0.42 * wd * k.fl(110, ph - v * 5 - u * 2.4)))); q = k.add(q, [-Math.sin(a) * l, -Math.cos(a) * l]); q[1] = Math.max(q[1], 0.04); rib.push(q); } R.push(rib); } return R; };
        const shape = (R) => { const hem = [[...R[0][NS], 1]]; for (let i = 0; i < NR; i++) { const cut = { 1: 0.3, 4: 0.5, 6: 0.25 }[i]; if (cut) hem.push([...k.mix(R[i][NS], R[i + 1][NS], 0.3), 1], [...k.mix(k.mix(R[i][NS], R[i + 1][NS], 0.62), k.mix(R[i][NS - 2], R[i + 1][NS - 2], 0.55), cut), 1], [...R[i + 1][NS], 1]); else if (i < NR - 1) hem.push(R[i + 1][NS]); else hem.push([...R[NR][NS], 1]); } // 끝단: 매끈한 물결에 찢긴 자리 세 곳
          return [B(0.9, 0.034, 1), ...R[0].slice(0, NS), ...hem, ...R[NR].slice(0, NS).reverse(), B(0.72, -0.082), B(0.9, -0.074, 1)]; };
        const R2 = cape(-0.9, 0.08, -0.03), R1 = cape(0, 0, 0), q = shape(R1); k.grp([[shape(R2), k.c('a1', 0.5)]]); k.grp([[q, k.c('a1')]]); // 뒤쪽 자락(어두운 안쪽) → 앞쪽 자락
        k.inside([q], () => { const seg = (a, b, col, al) => k.fill([[...R1[a][3], 1], ...R1[a].slice(4, NS), [...R1[a][NS], 1], [...R1[b][NS], 1], ...R1[b].slice(4, NS).reverse()], col, al); // 주름은 허리께에서 한 점으로 모임
          k.fill([B(0.95, -0.045, 1), ...R1[5].slice(0, NS), [...R1[5][NS], 1], [...R1[NR][NS], 1], ...R1[NR].slice(0, NS).reverse(), [...B(0.95, -0.2), 1]], k.c('a1', 0.78), 0.6);
          seg(2, 3, k.c('a1', 0.6), 0.5); seg(5, 7, k.c('a1', 0.55), 0.45); for (const i of [1, 4]) k.line(R1[i].slice(3), k.c('a1', 1.5), 0.005, 0.5);
          k.line([B(0.95, 0.036), ...R1[0]], k.c('silver'), 0.016); });
        const bl = [B(0.115, 0.105, 1), B(0.1, 0.05), B(0.11, -0.01, 1), B(0.06, -0.012, 1), B(0.045, 0.05), B(0.055, 0.108, 1)]; k.grp([[bl, k.c('black')]]); const bq = B(0.08, 0.07); k.line([[-0.016, 0.016], [0.016, 0.016], [0.016, -0.016], [-0.016, -0.016], [-0.016, 0.016]].map((d) => [bq[0] + d[0], bq[1] + d[1], 1]), k.c('silver'), 0.007); // 허리띠와 버클
        const ca = B(0.06, 0.03), cs = k.wx * 0.35 + k.fl(280) * 0.014, cp = (i) => k.add(ca, [cs * i * i / 40, -0.022 * i]); for (let i = 0; i < 3; i++) { k.dot(cp(i), 0.0095, k.c('gold', i % 2 ? 0.75 : 1)); k.dot(cp(i), 0.004, k.c('black')); } const tg = cp(3); k.grp([[[k.add(tg, [-0.02, 0.008], 1), k.add(tg, [0.02, 0.008], 1), k.add(tg, [0.02 + cs * 0.1, -0.044], 1), k.add(tg, [-0.02 + cs * 0.1, -0.044], 1)].map((p) => [p[0], p[1], 1]), k.c('white')]]); // 구리 사슬 + 흰 표
        const sc = [B(1.12, -0.03, 1), B(1.05, 0.03), B(0.94, 0.06), B(0.8, 0.108, 1), B(0.83, 0.05), B(0.86, 0.0), B(0.8, -0.05), B(0.77, -0.094, 1), B(0.95, -0.084), B(1.08, -0.056, 1)]; k.grp([[sc, k.c('white')]]); // 세일러 깃
        k.inside([sc], () => { for (const o of [0.018, 0.034]) k.line([B(0.8 + o, 0.12), B(0.83 + o, 0.05), B(0.86 + o, 0.0), B(0.8 + o, -0.06), B(0.76 + o, -0.13)], k.c('a1'), 0.0055); });
        const n = k.add(B(0.79, 0.122), k.bo, 0.6), f1 = k.wx * 0.5 + k.fl(210) * 0.014; for (const [x, l, z] of [[0.012, 0.2, 0.02], [-0.02, 0.16, 0.017]]) { const p = (v, o) => k.add(n, [x * v + f1 * v * v + o, -l * v]); k.grp([[[p(0, -0.008), p(0.5, -z), [...p(0.94, -z * 1.2), 1], [...p(0.84, 0), 1], [...p(1, z * 1.1), 1], p(0.5, z), p(0, 0.008)], k.c('red', x < 0 ? 0.78 : 1)]]); }
        for (const [x, y] of [[0.034, 0.02], [-0.036, 0.016]]) k.grp([[[n, k.add(n, [x * 0.6, y + 0.012]), [...k.add(n, [x, y]), 1], [...k.add(n, [x * 0.95, -0.02]), 1], k.add(n, [x * 0.4, -0.014])], k.c('red')]]); k.dot(n, 0.013, k.c('red', 0.8)); }, // 붉은 스카프
      head(k, H) { for (const l of [[[0.6, 0.86], [0.5, 1.02], [0.36, 1.1]], [[0.22, 0.84], [0.12, 1.04], [0.0, 1.14]], [[-0.16, 0.78], [-0.28, 0.96], [-0.36, 1.06]], [[-0.62, 0.42], [-0.7, 0.66], [-0.72, 0.8]]]) k.line(l.map((p) => H(...p)), k.c('h2', 1.15), 0.009, 0.6); // 머리 윤기
        const q = H(-0.78, 0.5), w = k.wx * 0.4 + k.fl(260) * 0.01; for (const [x, y] of [[-0.045, -0.15], [-0.085, -0.115]]) k.grp([[[k.add(q, [0.004, 0.0]), k.add(q, [x * 0.5 + 0.012, y * 0.5]), [...k.add(q, [x + w + 0.018, y]), 1], [...k.add(q, [x + w + 0.004, y + 0.02]), 1], [...k.add(q, [x + w - 0.014, y - 0.002]), 1], k.add(q, [x * 0.5 - 0.008, y * 0.5])], k.c('red')]]);
        for (const [x, y] of [[-0.085, 0.045], [-0.02, 0.085]]) { const l = [q, k.add(q, [x * 0.5 - y * 0.32, y * 0.5 + x * 0.32]), k.add(q, [x, y]), k.add(q, [x * 0.5 + y * 0.32, y * 0.5 - x * 0.32]), q]; k.line(l, k.c('line'), 0.016); k.line(l, k.c('red'), 0.01); } k.dot(q, 0.013, k.c('red')); } }, // 가는 붉은 리본
    // 정온: 흰 민소매가 밑단으로 갈수록 와인빛으로 물드는 유니폼 + 금빛 물결 + 반묶음한 긴 흑발과 가는 리본 + 풍경 귀걸이. still: 달려도 머리가 덜 날림 / slim: 잘록한 허리
    jung: { fem: 1, bust: 0.14, slim: 1, sway: 1, fit: 1, sl: 'none', bt: 'shorts', E: 0.42, pad: 1, sockL: 'near', still: 0.35, hr: ['bangs', 'smooth', 'tied'], tieAt: [-0.8, 0.34], longLock: 0.3, collar: 'a2', sideCol: 'a1', num: ['27', 'a2', 0],
      locks: [[[0.02, 0.0], [-0.05, -0.02], [-0.095, -0.14], [-0.095, -0.32], [-0.12, -0.52], [-0.105, -0.7], [-0.15, -0.84]], [0.03, 0.045, 0.05, 0.046, 0.034, 0.02, 0], 'hair', [[0.03, -0.02], [0.0, -0.1], [-0.02, -0.26], [-0.01, -0.44], [-0.045, -0.6], [-0.04, -0.74]], [0.028, 0.036, 0.034, 0.026, 0.014, 0], 'hair', [[-0.03, -0.01], [-0.085, -0.1], [-0.108, -0.26], [-0.118, -0.44], [-0.125, -0.58]], [0.003, 0.0065, 0.007, 0.005, 0], 'h2', [[0.0, -0.06], [-0.045, -0.17], [-0.055, -0.34], [-0.085, -0.5]], [0.003, 0.005, 0.005, 0], 'h2'],
      top(k, B) { k.fill([B(1.2, -0.25, 1), B(1.2, 0.25, 1), B(-0.3, 0.25, 1), B(-0.3, -0.25, 1)], k.grad(B(0.44, 0), B(-0.12, 0), [[0, k.c('shirt')], [0.45, k.c('a3')], [1, k.c('a2')]])); k.fill([B(1.1, -0.03, 1), B(0.98, -0.044), B(0.82, -0.052), B(0.58, -0.042), B(0.36, -0.022), B(0.12, -0.046), B(-0.08, -0.066), B(-0.25, -0.07, 1), B(-0.25, -0.25, 1), B(1.1, -0.25, 1)], k.c('shade'), 0.2); // 아래로 갈수록 짙어지는 와인빛 + 등 선을 따라 내려오는 그늘
        for (const [t, w, o] of [[0.27, 0.0045, 0.0], [0.17, 0.006, 1.3], [0.07, 0.0075, 2.6]]) { const a = []; for (let i = 0; i <= 10; i++) a.push(B(t + Math.sin(i * 0.95 + o) * 0.022 + i * 0.006, -0.13 + i * 0.026)); k.line(a, k.c('gold'), w, 0.95); } // 잔잔한 물결
        k.line([B(1.06, -0.03), B(0.9, -0.056), B(0.78, -0.04), B(0.74, 0.0), B(0.8, 0.04)], k.c('a2'), 0.009); }, // 진동둘레
      head(k, H) { const q = H(-0.8, 0.34), w = k.fl(420) * 0.006; for (const [x, y, l] of [[-0.05, -0.17, 0.02], [-0.02, -0.21, -0.015]]) k.line([q, k.add(q, [x * 0.9 - l, y * 0.35]), k.add(q, [x + l + w, y * 0.7]), k.add(q, [x - l + w, y])], k.c('a2'), 0.011); // 가는 리본
        for (const [x, y] of [[-0.055, 0.036], [0.026, 0.062]]) k.grp([[[k.add(q, [0, 0]), k.add(q, [x * 0.5 - y * 0.35, y * 0.5 + x * 0.35]), k.add(q, [x, y]), k.add(q, [x * 0.5 + y * 0.35, y * 0.5 - x * 0.35])], k.c('a2')]]); k.dot(q, 0.012, k.c('a2'));
        const a = H(-0.14, -0.38), s = k.fl(420) * 0.004, b = k.add(a, [s, -0.016]); k.line([a, b], k.c('gold'), 0.004); k.grp([[[k.add(b, [-0.004, 0.0]), k.add(b, [0.004, 0.0]), k.add(b, [0.009, -0.014], 1), k.add(b, [-0.009, -0.014], 1)], k.c('gold')]]); k.line([k.add(b, [0, -0.014]), k.add(b, [s, -0.036])], k.c('gold'), 0.003); k.dot(k.add(b, [s, -0.039]), 0.0045, k.c('a2')); } }, // 풍경 귀걸이
    // 셀레네: 등 중간까지 풀어 끝이 뻗친 은발(안쪽은 보랏빛) + 진주빛 유니폼과 먹색 소매 + 허리 뒤로 흐르는 비치는 천 두 장. k.glow(만월 발동 중 0~1): 머리를 중심으로 등 뒤에 커다란 일식 고리가 떠오름
    selene: { fem: 1, bust: 0.14, slim: 1, sway: 1, sl: 'long', bt: 'shorts', E: 0.44, pad: 1, sockL: 1, hr: ['part', 'smooth', 'tied'], tieAt: [-0.8, 0.2], collar: 'ink', slCol: 'ink', cuffs: 'a2', num: ['29', 'ink', 1], longLock: 0.17,
      aura(k, H) { const g = k.glow || 0; if (!g) return; const m = H(-0.03, 0.25), z = 0.5 * (0.7 + 0.3 * g), arc = (r, t0, t1, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; o.push(k.add(m, [Math.cos(t) * r, Math.sin(t) * r])); } return o; };
        halo(k, m, z * 0.99, z * 1.4, 0.7 * g); // 가운데는 비워 둠(어둡게 채우면 구멍처럼 보임)
        k.line(arc(z, 0, TAU, 48), k.c('a2'), 0.012, g); { const o = arc(z, -0.5, 2.6, 28), q = arc(z, -0.5, 2.6, 28).map((v, i) => k.mix(v, m, 0.09 * Math.sin(Math.PI * i / 28))); k.fill([[...o[0], 1], ...o.slice(1, 28), [...o[28], 1], ...q.slice(1, 28).reverse()], k.c('eclipse'), g); } // 빛 테두리: 앞 위쪽이 가장 밝음
        for (let i = 0; i < 16; i++) { const t = i * TAU / 16 + k.fl(2600) * 0.12, l = z * (i % 4 ? 1.1 : 1.22) + k.fl(210, i * 1.7) * 0.012, d = [Math.cos(t), Math.sin(t)]; k.line([k.add(m, d, z * 1.045), k.add(m, d, l)], k.c('a2'), 0.007, 0.75 * g); } },
      tail(k, H) { const { add, sub, line, grp, grad, c, B } = k, at = H(-0.42, 0.42), K = hairKit(k, at);
        if (!k.fit) for (const [t, w, len, z, sg, hz] of [[0.06, -0.085, 0.72, 0.062, 1, 1.2], [0.08, -0.05, 0.54, 0.058, -1, 1.55]]) { // 허리 뒤의 비치는 천
          const o = B(t, w), Q = k.sf ? K.also(K.chain('w' + sg, hz, 2.6, 0.6, 0.42), null, 0) : null, n = 12, p = []; for (let i = 0; i <= n; i++) { const v = i / n, d = Q ? Q(v) : [k.wx * v * v, 0]; p.push(K.low(add(add(o, [-0.02 - 0.17 * v - (sg < 0 ? 0.05 * v : 0) + Math.sin(v * 5 + sg) * 0.022 * v, -len * v]), [d[0] * 1.15 + k.fl(340, -v * 4 + sg) * 0.02 * v, d[1]]))); }
          const L = [], R = []; p.forEach((q, i) => { const v = i / n, u = k.unit(sub(p[Math.min(n, i + 1)], p[Math.max(0, i - 1)])), x = [-u[1], u[0]], h = z * (0.4 + 1.35 * v) * (1 + 0.1 * k.fl(260, -v * 6 + sg)); L.push(add(q, x, h)); R.push(add(q, x, -h)); });
          const e = p[n], u = k.unit(sub(e, p[n - 1])), hem = [K.low(L[n]), K.low(add(k.mix(L[n], R[n], 0.3), u, 0.035)), K.low(add(k.mix(L[n], R[n], 0.62), u, 0.05)), K.low(add(R[n], u, 0.13))], sh = [...L.slice(0, n).map(K.low), [...hem[0], 1], hem[1], hem[2], [...hem[3], 1], ...R.slice(0, n).reverse().map(K.low)];
          k.fill(sh, grad(p[0], e, [[0, c('veil')], [0.5, c('veil')], [1, c('veil2')]]), 0.72);
          k.fill([[...K.low(L[2]), 1], ...[5, 8, 10].map((i) => K.low(k.mix(L[i], R[i], 0.36))), [...hem[1], 1], [...hem[0], 1], ...L.slice(3, n).reverse().map(K.low)], c('veil2'), 0.3); // 접힌 그늘
          line(p.map((q, i) => K.low(k.mix(L[i], R[i], 0.7))).slice(1), c('white'), 0.007, 0.6); line(hem, c('a2'), 0.009, 0.95); line(R.map(K.low), c('veil2', 0.85), 0.005, 0.8); }
        const q0 = K.chain('t', 1.5, 3, 0.7, 0.26), qb = K.also(q0, K.chain('u', 1.25, 2.7, 0.7, 0.27), 0.6), qd = K.also(q0, K.chain('v', 1.9, 3.6, 0.7, 0.24), 0.6);
        const S = (P, ws, Q) => { const rest = K.fine(P.map((d) => add(at, d))), n = rest.length - 1, p = rest.map((q, i) => K.low(add(q, K.blow(i / n * 1.05, Q)))); return [Q ? K.bend(p, rest) : p, K.fine(ws)]; };
        const A = S([[0.0, 0.02], [-0.075, -0.05], [-0.115, -0.16], [-0.12, -0.28], [-0.15, -0.39], [-0.215, -0.46]], [0.05, 0.08, 0.084, 0.07, 0.042, 0], qb), // 바깥: 보랏빛 안쪽 머리
          D = S([[0.03, 0.0], [-0.02, -0.1], [-0.04, -0.21], [-0.035, -0.33], [-0.06, -0.44], [-0.115, -0.52]], [0.05, 0.066, 0.07, 0.056, 0.034, 0], qd),
          M = S([[0.0, 0.03], [-0.055, -0.05], [-0.085, -0.15], [-0.08, -0.27], [-0.105, -0.38], [-0.165, -0.46]], [0.05, 0.088, 0.092, 0.076, 0.045, 0], q0),
          E = S([[-0.04, 0.02], [-0.105, -0.06], [-0.135, -0.15], [-0.15, -0.24], [-0.215, -0.31]], [0.02, 0.04, 0.042, 0.026, 0], qb),
          G = (p, x, y, u) => grad(p[0], p[p.length - 1], [[0, c(x)], [u, c(x)], [1, c(y)]]);
        grp([[K.strand(...A), G(A[0], 'inner', 'inner2', 0.4)], [K.strand(...D), G(D[0], 'inner', 'inner2', 0.4)], [K.strand(...M), G(M[0], 'hair', 'h2', 0.55)]]); grp([[K.strand(...E), G(E[0], 'hair', 'h2', 0.4)]]);
        const off = (X, j, a, b) => X[0].map((q, i) => { const u = k.unit(sub(X[0][Math.min(X[0].length - 1, i + 1)], X[0][Math.max(0, i - 1)])); return add(q, [-u[1], u[0]], X[1][i] * j); }).slice(a, b);
        for (const [j, col, w, al] of [[0.55, 'h2', 0.007, 0.9], [0.2, 'white', 0.013, 0.85], [-0.2, 'h2', 0.006, 0.8], [-0.55, 'white', 0.007, 0.7]]) line(off(M, j, 1, 9), c(col), w, al); line(off(A, 0.4, 3, 9), c('inner2'), 0.006, 0.8); line(off(E, 0.1, 1, 7), c('white'), 0.006, 0.8); },
      top(k, B) { k.fill([B(1.2, -0.25, 1), B(1.2, 0.25, 1), B(-0.3, 0.25, 1), B(-0.3, -0.25, 1)], k.grad(B(0.5, 0), B(-0.14, 0), [[0, k.c('shirt')], [1, k.c('a3')]])); // 진주빛 → 밑단의 옅은 보라
        k.fill([B(1.1, -0.045, 1), B(0.8, -0.062), B(0.4, -0.04), B(-0.2, -0.064, 1), B(-0.2, -0.25, 1), B(1.1, -0.25, 1)], k.c('shade'), 0.5);
        k.fill([B(0.47, 0.2, 1), B(0.4, 0.09), B(0.24, 0.0), B(0.12, -0.14, 1), B(-0.02, -0.14, 1), B(0.14, 0.0), B(0.3, 0.09), B(0.36, 0.2, 1)], k.c('ink')); k.line([B(0.49, 0.2), B(0.42, 0.09), B(0.26, 0.0), B(0.14, -0.14)], k.c('a2'), 0.007); }, // 허리를 사선으로 감는 먹색 띠
      head(k, H) { for (const l of [[[0.5, 0.92], [0.3, 1.08], [0.06, 1.1]], [[-0.2, 0.84], [-0.42, 0.9], [-0.66, 0.7]], [[-0.5, 0.62], [-0.8, 0.44], [-0.98, 0.1]]]) k.line(l.map((p) => H(...p)), k.c('white'), 0.007, 0.75); // 은빛 윤기
        const m = H(0.02, 0.62), z = 0.028; k.grp([[[[...k.add(m, [0.3 * z, z]), 1], k.add(m, [-0.75 * z, 0.72 * z]), k.add(m, [-1.02 * z, -0.1 * z]), k.add(m, [-0.55 * z, -0.85 * z]), [...k.add(m, [0.45 * z, -0.95 * z]), 1], k.add(m, [-0.2 * z, -0.5 * z]), k.add(m, [-0.38 * z, 0.1 * z]), k.add(m, [-0.12 * z, 0.62 * z])], k.c('a2')]]); } }, // 초승달 머리핀
    // 한철: 무술 도장 — 깃을 엇갈려 여민 상아색 도복(넓은 소매·통 넓은 바지) + 검은 띠 + 팔뚝 붕대 + 짧게 묶은 머리 + 턱수염
    hancheol: { sway: 0, mus: 1.1, wide: 1.06, dogi: 1, sl: 'short', slCol: 'robe', cuff: 'robe2', bt: 'pants', guard: 2, wrist: 1, hr: ['back', 'smooth', 'tied'], ear: 1, collar: 'none', tieAt: [-0.86, 0.62],
      locks: [[[0.0, 0.02], [-0.07, 0.0], [-0.13, -0.07], [-0.17, -0.17]], [0.026, 0.044, 0.034, 0], 'hair', [[0.0, 0.0], [-0.05, -0.05], [-0.08, -0.13], [-0.1, -0.21]], [0.022, 0.034, 0.024, 0], 'h2'],
      shoe(k, G, far) { const z = far ? 0.8 : 1, b = k.c('skin', z), d = k.c('skin', 0.74 * z), l = k.c('skin', 0.52 * z); // 맨발: 뒤꿈치·발등·발바닥의 오목한 선·발가락
        const ft = [G(-0.034, 0.04, 1), G(-0.046, 0.0), G(-0.058, -0.036), G(-0.05, -0.064), G(-0.01, -0.068), G(0.045, -0.062), G(0.1, -0.068), G(0.165, -0.068), G(0.188, -0.058), G(0.184, -0.042), G(0.15, -0.03), G(0.09, -0.006), G(0.036, 0.036, 1)]; k.grp([[ft, b]]);
        k.inside([ft], () => { k.fill([G(-0.1, 0.05, 1), G(-0.028, 0.0), G(0.0, -0.046), G(0.1, -0.055), G(0.2, -0.062, 1), G(0.2, -0.1, 1), G(-0.1, -0.1, 1)], d, 0.75); });
        { const o = G(0.0, 0.034), r = []; for (let i = 0; i < 8; i++) r.push(k.add(o, [Math.cos(i * TAU / 8) * 0.0265, Math.sin(i * TAU / 8) * 0.0265])); k.fill(r, b); } // 발목과 이어지는 곳의 외곽선 덮기
        k.line([G(0.0, 0.004), G(0.014, -0.004), G(0.01, -0.018)], l, 0.005, 0.7); for (const x of [0.142, 0.158, 0.171]) k.line([G(x, -0.036 - (x - 0.142) * 0.35), G(x - 0.004, -0.058)], l, 0.0045, 0.75); k.line([G(0.176, -0.045), G(0.187, -0.049)], k.c('white', z), 0.007, 0.7); },
      over(k, B) {
        const sw = k.wx * 0.14 + k.fl(230) * 0.005, hem = (t, w, o) => { const a = B(t, w); return [a[0] + sw * 0.5, a[1], o]; };
        const v = [B(1.13, -0.03, 1), B(1.02, 0.035), B(0.74, 0.108), B(0.46, 0.112), B(0.14, 0.112), hem(-0.08, 0.15), hem(-0.24, 0.165, 1), hem(-0.27, 0.02), hem(-0.24, -0.165, 1), B(-0.05, -0.145), B(0.12, -0.128), B(0.5, -0.126), B(0.86, -0.126), B(1.08, -0.085, 1)]; k.grp([[v, k.c('robe')]]);
        k.inside([v], () => { k.fill([B(1.2, -0.05, 1), B(0.5, -0.045), B(-0.4, -0.05, 1), B(-0.4, -0.3, 1), B(1.2, -0.3, 1)], k.c('robe2'), 0.75);
          k.fill([B(1.14, 0.0, 1), B(0.96, 0.07), B(0.8, 0.12, 1), B(1.1, 0.14, 1)], k.c('skin')); // 벌어진 앞섶
          k.line([B(1.12, 0.02), B(0.95, 0.055), B(0.78, 0.12)], k.c('robe2'), 0.03, 1, 'butt'); // 안쪽 깃
          k.line([B(1.13, -0.06), B(0.92, 0.0), B(0.64, 0.05), B(0.2, 0.1)], k.c('black'), 0.036, 1, 'butt'); k.line([B(1.12, -0.036), B(0.92, 0.022), B(0.65, 0.073), B(0.24, 0.12)], k.c('a1'), 0.005); // 바깥 깃(검은 선)
          k.line([B(0.5, -0.02), B(0.34, -0.045), B(0.24, -0.035)], k.c('fold'), 0.007, 0.8); k.line([B(0.4, 0.05), B(0.3, 0.02), B(0.22, 0.03)], k.c('fold'), 0.006, 0.8); k.line([hem(0.04, 0.05), hem(-0.25, 0.075)], k.c('fold'), 0.008, 0.9); k.line([hem(0.02, -0.03), hem(-0.25, -0.04)], k.c('fold'), 0.006, 0.7); }); // 앞자락 이음선과 주름
        const b = [B(0.19, 0.124, 1), B(0.15, 0), B(0.19, -0.136, 1), B(0.05, -0.142, 1), B(0.01, 0), B(0.05, 0.13, 1)]; k.grp([[b, k.c('black')]]); k.line([B(0.12, 0.12), B(0.08, 0), B(0.12, -0.13)], k.c('a2'), 0.005); // 검은 띠
        const q = B(0.085, -0.045), s2 = k.wx * 0.2 + k.fl(240) * 0.006; for (const [d, L] of [[-0.024, 0.23], [0.026, 0.19]]) { k.grp([[[k.add(q, [d - 0.016, 0]), k.add(q, [d + 0.016, 0]), k.add(q, [d * 1.5 + 0.018 + s2 * 0.5, -L * 0.55]), [q[0] + d * 2 + 0.018 + s2, q[1] - L, 1], [q[0] + d * 2 - 0.02 + s2, q[1] - L + 0.012, 1], k.add(q, [d * 1.5 - 0.018 + s2 * 0.5, -L * 0.5])], k.c('black')]]); k.line([[q[0] + d * 2 - 0.018 + s2 * 0.92, q[1] - L * 0.86], [q[0] + d * 2 + 0.016 + s2 * 0.92, q[1] - L * 0.9]], k.c('steel'), 0.009); }
        k.grp([[[k.add(q, [-0.028, 0.02]), k.add(q, [0.028, 0.022]), k.add(q, [0.024, -0.022]), k.add(q, [-0.026, -0.02])], k.c('black')]]); }, // 매듭
      head(k, H) { const t = H(-0.92, 0.62); k.line([k.add(t, [0.0, 0.03]), k.add(t, [-0.006, -0.026])], k.c('steel'), 0.014); // 머리끈
        const bd = [H(-0.02, 0.0, 1), H(0.1, -0.02), H(0.16, -0.36), H(0.42, -0.56), H(0.62, -0.5), H(0.72, -0.36), H(0.92, -0.32, 1), H(0.92, -0.42), H(0.8, -0.5), H(0.9, -0.62), H(0.94, -0.84), H(0.86, -1.12, 1), H(0.66, -1.06), H(0.3, -0.86), H(0.02, -0.5)]; k.fill(bd, k.c('hair')); // 구레나룻부터 턱 끝까지 이어진 수염 + 콧수염
        k.line([H(0.3, -0.7), H(0.56, -0.86), H(0.74, -1.0)], k.c('h2'), 0.006, 0.8); k.line([H(0.8, -0.62), H(0.82, -0.8), H(0.78, -0.98)], k.c('h2'), 0.005, 0.8); } },
    // 서강혁: 사냥꾼 — 늑대 털 망토 + 가죽 조끼 + 어깨끈·주머니 + 송곳니 목걸이 + 끈 감은 가죽 팔 보호대 + 털 부츠
    kang: { sway: 0, mus: 1.1, wide: 1.03, sl: 'none', bt: 'pants', boots: 1, straps: 1, guard: 2, hr: ['part', 'tuft', 'spikyB'], ear: 1, collar: 'none', lockAt: [-0.62, -0.1],
      locks: [[[0.0, 0.02], [-0.06, -0.05], [-0.1, -0.15], [-0.17, -0.24]], [0.034, 0.042, 0.03, 0], 'hair', [[0.05, 0.0], [0.0, -0.09], [-0.02, -0.18], [-0.08, -0.29]], [0.028, 0.034, 0.024, 0], 'hair'],
      top(k, B) { k.line([B(1.06, 0.03), B(0.86, 0.075), B(0.7, 0.13)], k.c('shirt', 0.6), 0.007); for (const t of [0.93, 0.85, 0.77]) k.line([B(t, 0.03), B(t - 0.03, 0.1)], k.c('a1'), 0.005); }, // 끈으로 여민 앞섶
      over(k, B) {
        const v = [B(1.1, 0.0, 1), B(0.92, 0.04), B(0.66, 0.05), B(0.4, 0.06), B(0.02, 0.085, 1), B(-0.05, 0.0), B(-0.02, -0.126, 1), B(0.35, -0.1), B(0.62, -0.112), B(0.86, -0.118), B(1.06, -0.075, 1)]; // 가죽 조끼
        k.grp([[v, k.c('vest')]]); k.inside([v], () => { k.fill([B(1.2, -0.035, 1), B(0.5, -0.03), B(-0.2, -0.02, 1), B(-0.2, -0.2, 1), B(1.2, -0.2, 1)], k.c('vest', 0.62), 0.6); k.line([B(1.08, 0.0), B(0.92, 0.026), B(0.66, 0.036), B(0.4, 0.046), B(0.02, 0.07)], k.c('a1'), 0.004, 0.8); k.line([B(0.5, 0.05), B(0.42, 0.0), B(0.46, -0.06)], k.c('vest', 0.5), 0.006, 0.7); k.line([B(0.26, 0.06), B(0.2, 0.01)], k.c('vest', 1.5), 0.005, 0.6); });
        const b = [B(0.09, 0.118, 1), B(0.05, 0), B(0.08, -0.122, 1), B(-0.03, -0.128, 1), B(-0.07, 0), B(-0.03, 0.124, 1)]; k.grp([[b, k.c('black')]]); const q = B(0.028, 0.098); k.line([[-0.02, 0.018], [0.02, 0.018], [0.02, -0.018], [-0.02, -0.018], [-0.02, 0.018]].map((d) => [q[0] + d[0], q[1] + d[1], 1]), k.c('gold'), 0.008); // 허리띠
        const st = [B(1.02, -0.05), B(0.78, 0.0), B(0.5, 0.07), B(0.36, 0.115)]; k.line(st, k.c('black'), 0.036, 1, 'butt'); k.line(st, k.c('a2'), 0.027, 1, 'butt'); for (const [t, w] of [[0.7, 0.02], [0.58, 0.05]]) { const u = B(t, w), e = [k.add(u, [-0.018, 0.026]), k.add(u, [0.018, 0.02]), k.add(u, [0.016, -0.024]), k.add(u, [-0.02, -0.018])].map((x) => [x[0], x[1], 1]); k.grp([[e, k.c('a2', 0.72)]]); k.dot(u, 0.005, k.c('gold')); } // 어깨끈과 작은 주머니
        const pc = B(-0.06, -0.03), po = [[-0.045, 0.02], [0.045, 0.02], [0.05, -0.055], [0.0, -0.07], [-0.05, -0.055]].map((d) => k.add(pc, d)); k.grp([[po, k.c('a2')]]); k.line([k.add(pc, [-0.045, -0.012]), k.add(pc, [0, -0.03]), k.add(pc, [0.046, -0.012])], k.c('a2', 0.55), 0.007); k.dot(k.add(pc, [0, -0.03]), 0.007, k.c('gold')); // 허리 주머니
        k.line([B(1.04, 0.03), B(0.93, 0.062), B(0.83, 0.075)], k.c('black'), 0.006); for (const [t, w, z] of [[0.93, 0.062, 0.8], [0.86, 0.078, 1.15], [0.8, 0.066, 0.85]]) { const u = B(t, w); k.grp([[[k.add(u, [-0.01 * z, 0.004]), k.add(u, [0.01 * z, 0.004]), k.add(u, [0.007 * z, -0.026 * z]), [u[0] - 0.004, u[1] - 0.046 * z, 1], k.add(u, [-0.012 * z, -0.02 * z])], k.c('white')]]); } // 송곳니 목걸이
        // 늑대 털 망토: 목을 두르고 등으로 흘러내림(달리면 뒤로 날림)
        const sw = k.wx * 0.22 + k.fl(260) * 0.006, pt = (t, w, o) => { const a = B(t, w), z = Math.max(0, 0.8 - t); return [a[0] + sw * z, a[1] + Math.abs(sw) * z * 0.4, o]; };
        const fur = (E, d) => { const o = []; E.forEach((e, i) => { const n = E[i + 1]; o.push([...e.slice(0, 2)]); if (n) { const mx = (e[0] + n[0]) / 2, my = (e[1] + n[1]) / 2, L = Math.hypot(n[0] - e[0], n[1] - e[1]) || 1; o.push([mx + (n[1] - e[1]) / L * d - 0.008, my - (n[0] - e[0]) / L * d - 0.014, 1]); } }); return o; };
        const E1 = [pt(1.16, -0.03), pt(1.06, -0.13), pt(0.86, -0.2), pt(0.62, -0.235), pt(0.36, -0.25), pt(0.12, -0.25), pt(-0.02, -0.2), pt(0.0, -0.14), pt(0.1, -0.09), pt(0.34, -0.05)];
        const cp = [...fur(E1, -0.034), B(0.62, -0.02), B(0.86, 0.02), B(1.0, 0.035), B(1.1, 0.02)]; k.grp([[cp, k.c('fur')]]);
        k.inside([cp], () => { k.fill([B(1.2, -0.12, 1), B(0.8, -0.14), pt(0.4, -0.17), pt(-0.1, -0.17, 1), pt(-0.1, -0.4, 1), B(1.2, -0.4, 1)], k.c('fur', 0.66), 0.7); for (const [t, w] of [[0.96, -0.03], [0.92, -0.11], [0.78, -0.05], [0.74, -0.15], [0.6, -0.08], [0.54, -0.17], [0.44, -0.1], [0.34, -0.19], [0.28, -0.11], [0.16, -0.17]]) { const a = pt(t, w); k.line([k.add(a, [-0.02, 0.022]), k.add(a, [-0.006, -0.02], 1), k.add(a, [0.018, 0.018])].map((q, i) => (i === 1 ? [q[0], q[1], 1] : q)), k.c('fur', 0.5), 0.006, 0.8); k.line([k.add(a, [0.03, 0.02]), k.add(a, [0.014, -0.016])], k.c('fur', 1.28), 0.006, 0.7); } });
        const nk = fur([B(1.17, -0.085), B(1.03, -0.105), B(0.93, -0.06), B(0.9, 0.0), B(0.93, 0.05), B(1.03, 0.078)], -0.024); const nc = [...nk, B(1.12, 0.05), B(1.08, 0.0), B(1.14, -0.05)]; k.grp([[nc, k.c('fur', 1.12)]]); k.inside([nc], () => { for (const w of [-0.07, -0.03, 0.01, 0.045]) k.line([B(1.06, w), B(0.96, w + 0.006)], k.c('fur', 0.62), 0.006, 0.8); }); }, // 털 깃
      head(k, H) { k.line([H(0.44, 0.34), H(0.6, 0.02), H(0.66, -0.3)], k.c('scar'), 0.009); k.line([H(0.62, 0.22), H(0.74, 0.0)], k.c('scar'), 0.006); // 뺨까지 내려오는 흉터 + 까칠한 수염
        k.fill([H(0.02, -0.42), H(0.3, -0.62), H(0.62, -0.7), H(0.84, -0.66), H(0.8, -0.86), H(0.5, -0.98), H(0.16, -0.8)], k.c('hair'), 0.22);
        const a = H(-0.14, -0.38), s = k.wx * 0.1; k.line([a, k.add(a, [s * 0.5, -0.016])], k.c('gold'), 0.006); k.grp([[[k.add(a, [-0.008 + s * 0.5, -0.014]), k.add(a, [0.008 + s * 0.5, -0.014]), [a[0] + 0.004 + s, a[1] - 0.058, 1]], k.c('white')]]); } }, // 송곳니 귀걸이
    halla: { fem: 1, sway: 0, sl: 'short', bt: 'shorts', E: 0.44, pad: 1, hr: ['part', 'smooth', 'tied'], tieAt: [-0.98, 0.72], locks: [[[0.0, 0], [-0.06, -0.06], [-0.12, -0.24], [-0.13, -0.46], [-0.09, -0.68], [-0.13, -0.86]], [0.018, 0.026, 0.03, 0.027, 0.018, 0], 'h2', [[0.0, 0], [-0.09, -0.05], [-0.17, -0.22], [-0.19, -0.44], [-0.16, -0.66], [-0.21, -0.82]], [0.016, 0.024, 0.027, 0.024, 0.016, 0], 'hair'],
      top(k, B) { k.fill([B(1.2, -0.2, 1), B(1.2, 0.2, 1), B(0.85, 0.2, 1), B(0.83, 0.06), B(0.85, -0.06), B(0.83, -0.2, 1)], k.c('a1')); cloud(k, B, 0.85, -0.1, 0.12, k.c('gold'), 0.05); k.line([B(0.93, 0.03), B(0.96, 0.05), B(0.93, 0.066), B(0.91, 0.048)], k.c('gold'), 0.006); },
      collar: 'shirt', bot(k, T) { cloud(k, T, 0.37, -0.035, 0.1, k.c('gold'), 0.045); k.line([T(0.3, 0.03), T(0.27, 0.045), T(0.24, 0.03), T(0.27, 0.018)], k.c('gold'), 0.006); },
      head(k, H) { const q = H(-1.12, 0.9), bn = []; for (let i = 0; i < 9; i++) bn.push(k.add(q, [Math.cos(i * TAU / 9) * 0.052, Math.sin(i * TAU / 9) * 0.05])); k.grp([[bn, k.c('hair')]]); // 똥머리(안쪽 민트) + 금비녀와 늘어진 보석
        k.inside([bn], () => { k.fill([k.add(q, [0.06, -0.01]), k.add(q, [0.0, -0.012]), k.add(q, [-0.05, -0.05]), k.add(q, [0.02, -0.07])], k.c('h2')); k.line([k.add(q, [0.04, 0.03]), k.add(q, [-0.01, 0.02]), k.add(q, [-0.04, -0.01])], k.c('hair', 0.6), 0.006); });
        k.line([H(-0.86, 1.62), H(-1.34, 0.5)], k.c('gold'), 0.007); k.dot(H(-0.85, 1.64), 0.011, k.c('gold')); const p = H(-1.42, 0.62); k.fill([k.add(p, [0, 0.0]), k.add(p, [-0.05, 0.035], 1), k.add(p, [-0.02, -0.005]), k.add(p, [-0.035, -0.035])], k.c('gold'));
        for (let i = 0; i < 3; i++) { const a = k.add(p, [-0.004 - i * 0.012, -0.012]), b = k.add(a, [k.wx * 0.12 + k.fl(170, i) * 0.004, -0.06 - (i % 2) * 0.018]); k.line([a, b], k.c('gold'), 0.0035); k.fill([k.add(b, [0, 0.0]), k.add(b, [0.006, -0.01]), k.add(b, [0, -0.024]), k.add(b, [-0.006, -0.01])], k.c('h2')); } } },
    oasis: { sway: 0, bare: 1, mus: 1.08, sl: 'none', bt: 'shorts', E: 0.56, wrist: 1, hr: ['part', 'smooth', 'short'], ear: 1, collar: 'none',
      top(k, B) { const c = k.c('skin2'); k.line([B(0.62, 0.115), B(0.6, 0.06), B(0.66, 0.0), B(0.76, -0.02)], c, 0.009); for (const t of [0.5, 0.38, 0.26]) k.line([B(t, 0.095), B(t - 0.012, 0.065), B(t, 0.03)], c, 0.007); k.line([B(0.56, 0.05), B(0.36, 0.028), B(0.16, 0.04)], c, 0.007); k.line([B(0.5, -0.02), B(0.4, 0.004)], c, 0.007); k.line([B(0.44, -0.024), B(0.34, 0.0)], c, 0.007); k.line([B(0.14, -0.05), B(0.06, 0.02), B(0.0, 0.06)], c, 0.007); k.fill([B(0.88, 0.1), B(0.8, 0.095), B(0.72, 0.06), B(0.8, 0.045)], k.c('skin', 1.16), 0.5); },
      waist: 'a1', over(k, B) { for (const w of [0.075, 0.05]) k.line([B(0.0, w), B(-0.08, w + 0.006), B(-0.16, w)], k.c('white'), 0.006); },
      head(k, H) { k.line([H(-0.36, 0.52), H(0.3, 0.68), H(0.6, 0.76)], k.c('black'), 0.008); for (const [u, v] of [[0.42, 0.8], [0.88, 0.76]]) { const e = [H(u - 0.22, v + 0.14), H(u + 0.2, v + 0.16), H(u + 0.17, v - 0.16), H(u - 0.12, v - 0.2)]; k.grp([[e, k.c('black')]]); k.fill(e.map((q) => k.mix(q, H(u, v), 0.26)), k.c('a2')); k.line([H(u - 0.08, v + 0.05), H(u + 0.04, v + 0.08)], k.c('white'), 0.006, 0.8); } } },
    lysia: { fem: 1, bust: 0.147, slim: 1, thin: 0.9, wst: 1.0, back: 0.92, hdx: -0.01, slW: 0.8, sway: 1, bare: 1, swim: 1, sl: 'short', slA: 0.72, bt: 'shorts', E: 0.46, hr: ['bangs', 'smooth', 'bob'], tip: [-0.1, -1.0], collar: 'none', // 보라 수영복 위에 앞을 묶은 반투명 흰 크롭 티(비치 발리볼 차림)
      top(k, B) {
        k.fill([B(0.9, 0.05, 1), B(0.78, 0.01), B(0.66, -0.05), B(0.64, -0.25, 1), B(0.53, -0.25, 1), B(0.5, -0.02), B(0.47, 0.09), B(0.46, 0.25, 1), B(0.86, 0.25, 1)], k.c('bot')); k.line([B(0.84, 0.05), B(0.97, 0.012), B(1.06, -0.035)], k.c('bot'), 0.013); // 수영복 상의 + 목 끈
        const tee = [B(1.2, -0.3, 1), B(1.02, -0.05, 1), B(0.93, 0.0), B(0.86, 0.05), B(0.85, 0.25, 1), B(0.4, 0.25, 1), B(0.4, 0.09), B(0.36, 0.0), B(0.38, -0.25, 1)]; k.fill(tee, k.c('shirt'), 0.7); // 반투명: 수영복이 은은하게 비침
        k.line([B(1.02, -0.05), B(0.93, 0.0), B(0.86, 0.05), B(0.85, 0.16)], k.c('shirt', 0.86), 0.007); k.line([B(0.4, 0.2), B(0.4, 0.09), B(0.36, 0.0), B(0.38, -0.2)], k.c('shirt', 0.8), 0.009); // 목둘레·밑단
        for (const [t, w, t2, w2] of [[0.47, 0.0, 0.42, 0.06], [0.52, -0.035, 0.41, 0.045], [0.42, -0.06, 0.395, 0.03]]) k.line([B(t, w), B((t + t2) / 2 - 0.01, (w + w2) / 2), B(t2, w2)], k.c('shirt', 0.74), 0.006, 0.7); // 매듭으로 모이는 주름
        const s = B(0.725, 0.078); k.dot(s, 0.019, k.c('a1')); for (let i = 0; i < 8; i++) { const a = i * TAU / 8, d = [Math.cos(a), Math.sin(a)]; k.line([k.add(s, d, 0.024), k.add(s, d, 0.033)], k.c('a1'), 0.005); } const h = B(0.69, 0.012); k.line([B(0.56, 0.004), B(0.63, 0.016), h], k.c('a3'), 0.01); for (const [x, y] of [[0.028, 0.004], [-0.026, 0.004], [0.018, 0.02], [-0.016, 0.02]]) k.line([h, k.add(h, [x * 0.6, y + 0.008]), k.add(h, [x, y])], k.c('a2'), 0.007); k.line([B(0.555, -0.008), B(0.545, 0.04), B(0.57, 0.08)], k.c('h2'), 0.009); },
      over(k, B) { const q = B(0.4, 0.078), s = k.wx * 0.1; k.grp([[[q, k.add(q, [0.045 + s, 0.016]), k.add(q, [0.066 + s, -0.012], 1), k.add(q, [0.02, -0.018])], k.c('shirt')], [[q, k.add(q, [0.014, -0.04]), k.add(q, [0.012 + s, -0.088], 1), k.add(q, [-0.022, -0.036])], k.c('shirt')]]); k.grp([[[k.add(q, [0.018, 0.013]), k.add(q, [0.018, -0.016]), k.add(q, [-0.016, -0.016]), k.add(q, [-0.014, 0.013])], k.c('shirt', 0.93)]]); }, // 매듭
      head(k, H) { const g = [H(0.4, 0.42), H(0.22, 0.56), H(-0.02, 0.46), H(-0.02, 0.24), H(0.24, 0.24)]; k.grp([[[H(0.0, 0.34), H(-0.24, 0.54, 1), H(-0.18, 0.34), H(-0.24, 0.14, 1)], k.c('a1')], [g, k.c('a1')]]); k.inside([g], () => { for (const u of [0.24, 0.08]) k.line([H(u, 0.62), H(u + 0.03, 0.4), H(u, 0.16)], k.c('white'), 0.007); }); k.dot(H(0.32, 0.42), 0.004, k.c('black')); } }, // 물고기 머리핀
    sang: { sway: 0, sl: 'short', bt: 'pants', hr: ['curl', 'tuft', 'short'], ear: 1, tip: [0.45, -0.25], cuff: 'trim', hem: 'trim', collar: 'trim', sLine: 'trim',
      top(k, B) { k.line([B(0.42, -0.1), B(0.24, -0.05), B(0.06, 0.015), B(-0.2, 0.03)], k.c('a1'), 0.052, 1, 'butt'); k.line([B(0.42, -0.1), B(0.24, -0.05), B(0.06, 0.015), B(-0.2, 0.03)], k.c('trim'), 0.009, 1, 'butt'); k.line([B(0.74, 0.084), B(0.76, 0.06), B(0.7, 0.05), B(0.665, 0.07), B(0.68, 0.088)], k.c('a1'), 0.008); },
      head(k, H) { k.line([H(-0.1, -0.36), H(-0.02, -0.46), H(-0.12, -0.56), H(-0.2, -0.48)], k.c('gold'), 0.008); } },
    ayeon: { fem: 1, sway: 0, sl: 'long', bt: 'shorts', E: 0.5, pad: 1, hr: ['bangs', 'smooth', 'bob'], sideCol: 'white', tip: [-0.9, -1.7], locks: [[[-0.0, -0.16], [-0.07, -0.22], [-0.03, -0.3], [-0.09, -0.37]], [0.034, 0.036, 0.024, 0], 'hair', [[0.05, -0.16], [0.02, -0.23], [0.05, -0.3], [0.0, -0.36]], [0.03, 0.032, 0.02, 0], 'hair', [[-0.04, -0.2], [-0.1, -0.28], [-0.06, -0.33], [-0.13, -0.38]], [0.012, 0.012, 0.008, 0], 'h2'],
      lockAt: [-0.4, 0.3], jacket: 'a1', lining: 'white', slStripe: 'white', slCol: 'a1',
      top(k, B) { const P2 = [B(0.7, 0.045), B(0.68, 0.085), B(0.6, 0.1)]; k.line(P2, k.c('a2'), 0.006); for (const [i, r] of [[0, 0.013], [1, 0.01], [2, 0.012]]) k.dot(P2[i], r, k.c('a2')); }, collar: 'a1' },
    isabel: { fem: 1, sway: 1, sl: 'none', bt: 'shorts', E: 0.42, fit: 1, pad: 1, hr: ['bangs', 'smooth', 'bob'], tip: [-0.5, -1.0], tape: 1, side: 0.3, collar: 'a2',
      top(k, B) { k.fill([B(1.2, 0.2, 1), B(0.76, 0.2, 1), B(0.74, 0.06), B(0.86, -0.03, 1), B(1.2, -0.05, 1)], k.c('h2')); k.line([B(1.1, -0.04), B(0.86, -0.03), B(0.76, 0.0)], k.c('a2'), 0.008); k.fill([B(0.42, -0.07, 1), B(0.2, -0.045), B(-0.2, -0.02, 1), B(-0.2, -0.2, 1), B(0.42, -0.2, 1)], k.c('h2')); k.line([B(0.42, -0.064), B(0.2, -0.036), B(-0.2, -0.008)], k.c('a2'), 0.009); } },
    nn: { front: 1, sway: 0, sl: 'long', bt: 'pants', hr: ['part', 'spiky', 'spikyB'], ear: 1, slCol: 'shirt', collar: 'none', sLine: 'trim', pipe: 1,
      top(k, B) { k.fill([B(1.15, 0.0, 1), B(0.98, 0.03), B(0.55, 0.105, 1), B(0.6, 0.2, 1), B(1.2, 0.2, 1)], k.c('white')); k.fill([B(1.1, 0.0, 1), B(0.9, 0.046), B(0.78, 0.07, 1), B(0.76, 0.2, 1), B(1.2, 0.2, 1)], k.c('a2')); k.line([B(1.12, 0.0), B(0.9, 0.045), B(0.55, 0.104), B(0.2, 0.09), B(-0.14, 0.1)], k.c('trim'), 0.008); k.line([B(0.9, 0.0), B(0.7, 0.022), B(0.46, 0.028)], k.c('a1'), 0.009); k.line([B(0.0, -0.13), B(-0.04, 0), B(-0.02, 0.12)], k.c('shirt', 0.6), 0.006); },
      over(k, B) { k.grp([[[B(1.2, -0.062, 1), B(1.21, 0.0), B(1.13, 0.058, 1), B(0.94, 0.066, 1), B(0.98, 0.0), B(0.95, -0.075, 1)], k.c('shirt', 1.1)]]); k.line([B(1.2, -0.056), B(1.2, 0.002), B(1.12, 0.056)], k.c('a1'), 0.013); }, // 세운 깃(안감 파랑)
      head(k, H) { const g = [H(0.5, 0.02), H(0.94, 0.04), H(0.95, -0.14), H(0.74, -0.24), H(0.52, -0.14)]; k.grp([[g, k.c('black')]]); k.line([H(0.52, 0.0), H(0.1, 0.05), H(-0.12, 0.04)], k.c('black'), 0.006); k.line([H(0.62, -0.03), H(0.76, -0.02)], k.c('white'), 0.004, 0.6); } }, // 코에 걸친 선글라스
    robe: { sway: 0, mus: 1.08, sl: 'none', bt: 'shorts', E: 0.56, pad: 1, wrist: 1, hr: ['part', 'tuft', 'spikyB'], ear: 1, collar: 'white', locks: [[[-0.03, -0.08], [-0.08, -0.13], [-0.09, -0.2], [-0.15, -0.25]], [0.032, 0.038, 0.026, 0], 'hair', [[0.03, -0.1], [0.0, -0.16], [0.02, -0.23], [-0.03, -0.29]], [0.03, 0.034, 0.022, 0], 'hair'], lockAt: [-0.45, 0.1],
      top(k, B) { k.fill([B(1.2, -0.2, 1), B(1.2, 0.05, 1), B(0.88, 0.03), B(0.66, -0.03, 1), B(-0.3, -0.03, 1), B(-0.3, -0.2, 1)], k.c('a2')); k.fill([B(1.0, 0.03, 1), B(0.62, 0.15, 1), B(1.1, 0.2, 1)], k.c('a1')); for (const [o, z] of [[0, 0.014], [-0.08, 0.018]]) k.line([B(0.92 + o, 0.0), B(0.62 + o, 0.14)], k.c('a2'), z, 1, 'butt'); },
      over(k, B) { const q = B(0.88, 0.09); k.fill([k.add(q, [-0.026, 0.03], 1), k.add(q, [0.014, 0.014]), k.add(q, [0.012, -0.034], 1), k.add(q, [-0.014, -0.012])], k.c('gold')); },
      head(k, H) { k.line([H(-0.14, -0.36), H(-0.16, -0.6)], k.c('black'), 0.0035); k.fill([H(-0.16, -0.56), H(-0.11, -0.66), H(-0.16, -0.86), H(-0.21, -0.66)], k.c('black')); } },
    leon: { sway: 0, mus: 1.03, sl: 'short', bt: 'shorts', E: 0.56, pad: 1, wrist: 1, hr: ['curl', 'smooth', 'short'], ear: 1, cuff: 'gold', hem: 'gold', collar: 'gold', raglan: 'gold' },
    viola: { fem: 1, bust: 0.129, sway: 1, sl: 'short', bt: 'shorts', E: 0.46, pad: 1, hr: ['bangs', 'smooth', 'bob'], slCol: 'a1', cuff: 'a2', collar: 'a1', sLine: 'white', raglanFill: 'a1',
      locks: [[[-0.02, -0.02], [-0.09, -0.12], [-0.12, -0.3], [-0.11, -0.48], [-0.17, -0.62]], [0.05, 0.062, 0.056, 0.034, 0], 'hair', [[0.05, -0.08], [0.0, -0.2], [-0.02, -0.36], [-0.07, -0.52]], [0.04, 0.044, 0.03, 0], 'hair'], lockAt: [-0.45, 0.2],
      top(k, B) { k.fill([B(0.7, -0.06, 1), B(0.4, -0.046), B(-0.2, -0.05, 1), B(-0.2, -0.2, 1), B(0.7, -0.2, 1)], k.c('a1')); }, num: ['4', 'gold', 1],
      head(k, H) { for (const [u, v, z] of [[-0.7, 0.98, 1], [0.12, 1.3, 0.8]]) { const q = H(u, v), s = k.wx * 0.3; k.grp([[[q, k.add(q, [-0.035 * z, 0.035 * z]), k.add(q, [(-0.085 + s) * z, 0.012]), k.add(q, [(-0.08 + s) * z, -0.05]), k.add(q, [(-0.1 + s * 1.5) * z, -0.115 * z], 1), k.add(q, [(-0.045 + s) * z, -0.06 * z]), k.add(q, [-0.028 * z, -0.02])], k.c('hair')]]); k.grp([[[k.add(q, [0.012, 0.02]), k.add(q, [-0.012, 0.024]), k.add(q, [-0.018, -0.012]), k.add(q, [0.008, -0.02])], k.c('a3')]]); } } }, // 작은 양갈래 + 머리끈
    hongsi: { fem: 1, sway: 0, sl: 'long', bt: 'shorts', E: 0.44, pad: 1, hr: ['bangs', 'smooth', 'tied'], slCol: 'a2', cuffs: 'a1', slStripe: 'a1', hood: 'a2', collar: 'a3',
      top(k, B) { k.fill([B(1.2, 0.2, 1), B(1.2, -0.2, 1), B(0.68, -0.2, 1), B(0.62, 0.2, 1)], k.c('white')); k.fill([B(0.86, -0.02, 1), B(0.55, -0.03), B(0.1, -0.05, 1), B(0.1, -0.2, 1), B(0.86, -0.2, 1)], k.c('a1')); k.line([B(0.66, 0.108), B(0.3, 0.076), B(-0.15, 0.1)], k.c('a4'), 0.008); k.line([B(0.06, 0.015), B(0.28, 0.02), B(0.28, 0.066), B(0.14, 0.066), B(0.14, 0.042), B(0.21, 0.042)].map((q) => [q[0], q[1], 1]), k.c('a2'), 0.0095, 1, 'butt'); k.line([B(0.0, -0.13), B(-0.03, 0), B(-0.01, 0.12)], k.c('shirt', 0.7), 0.006); },
      over(k, B) { const q = B(0.8, 0.1), s = k.wx * 0.15; k.line([B(1.04, 0.01), q], k.c('a3'), 0.014); k.grp([[[q, k.add(q, [0.012, 0.03]), k.add(q, [0.05, 0.03]), k.add(q, [0.045, 0.0])], k.c('a3')], [[q, k.add(q, [0.035 + s, -0.05]), k.add(q, [0.02 + s, -0.12], 1), k.add(q, [-0.014 + s, -0.1], 1), k.add(q, [-0.008, -0.03])], k.c('a3')]]); }, // 민트 리본
      bot(k, T) { k.fill([T(0.44, -0.2, 1), T(0.2, -0.1), T(0.28, -0.02, 1), T(0.36, -0.04, 1), T(0.46, 0.03, 1), T(0.6, 0.0, 1)], k.c('a1')); k.fill([T(0.24, 0.02, 1), T(0.24, 0.036, 1), T(0.28, 0.036, 1), T(0.28, 0.02, 1)], k.c('a1')); },
      head(k, H) { for (const [u, v] of [[-0.86, 1.0], [0.1, 1.42]]) { const q = H(u, v), bn = []; for (let i = 0; i < 9; i++) bn.push(k.add(q, [Math.cos(i * TAU / 9) * 0.05, Math.sin(i * TAU / 9) * 0.047])); k.grp([[bn, k.c('hair')]]); k.line([k.add(q, [0.03, 0.02]), k.add(q, [-0.005, 0.032]), k.add(q, [-0.032, 0.004])], k.c('hair', 1.25), 0.008); k.line([k.add(q, [0.028, -0.012]), k.add(q, [-0.004, 0.006]), k.add(q, [-0.026, -0.022])], k.c('hair', 0.68), 0.006); }
        const g = H(0.62, 0.9), ln = (q, z) => { const p = []; for (let i = 0; i < 8; i++) p.push(k.add(q, [Math.cos(i * TAU / 8) * z, Math.sin(i * TAU / 8) * z])); return p; }; k.line([g, H(0.0, 0.76), H(-0.5, 0.66)], k.c('a4'), 0.008); for (const q of [H(0.94, 0.86), g]) { k.grp([[ln(q, 0.034), k.c('a4')]]); k.fill(ln(q, 0.027), k.c('a5')); k.line([k.add(q, [-0.012, -0.004]), k.add(q, [0.006, 0.014])], k.c('white'), 0.007, 0.8); } // 둥근 고글
        const a = H(-0.2, -0.3), s = k.wx * 0.25; for (let i = 0; i < 3; i++) { const q = k.add(a, [s * i * 0.5 - 0.005, -0.03 - i * 0.05]), z = 0.036 - i * 0.007; k.grp([[[k.add(q, [z, 0.014]), k.add(q, [0, 0.03]), k.add(q, [-z, 0.01]), k.add(q, [-z * 0.7, -0.024]), k.add(q, [z * 0.6, -0.028])], k.c('hair')]]); k.line([k.add(q, [z * 0.7, 0.004]), k.add(q, [0, -0.012]), k.add(q, [-z * 0.8, 0.0])], k.c('hair', 0.66), 0.006); k.line([k.add(q, [z * 0.5, 0.016]), k.add(q, [-z * 0.4, 0.014])], k.c('hair', 1.28), 0.006); } // 드릴 컬
        k.line([H(0.9, -0.58), H(1.12, -0.5), H(1.32, -0.34)], k.c('leaf'), 0.005); k.fill([H(1.3, -0.36), H(1.36, -0.14), H(1.46, -0.04, 1), H(1.44, -0.26)], k.c('leaf')); k.fill([H(1.3, -0.36), H(1.46, -0.34), H(1.6, -0.42, 1), H(1.44, -0.46)], k.c('leaf')); } }, // 풀잎
    muyeong: { sway: 0, mus: 1.06, sl: 'short', bt: 'shorts', E: 0.56, pad: 1, wrist: 1, hr: ['curl', 'smooth', 'tied'], ear: 1, slCol: 'a1', collar: 'white', raglanFill: 'a1',
      over(k, B) { for (const [t, w, z] of [[1.02, -0.02, 0.019], [0.95, 0.03, 0.022], [0.86, 0.075, 0.026]]) { const q = B(t, w); k.dot(q, z, k.c('a2')); k.dot(q, z * 0.74, k.c('hair')); k.dot(q, z * 0.42, k.c('gold')); k.dot(q, z * 0.24, k.c('a2', 0.6)); } }, // 공작 깃털 원판
      head(k, H) { const q = H(-0.28, 1.62), bn = []; for (const [x, y, c] of [[0.034, 0.0], [0.03, 0.034], [0.0, 0.05], [-0.034, 0.036], [-0.036, -0.004], [-0.018, -0.03], [0.018, -0.03]]) bn.push(k.add(q, [x, y])); for (const d of [[0.09, 0.06], [-0.09, 0.03], [-0.07, 0.075]]) k.line([q, k.add(q, [d[0] * 0.7, d[1]]), k.add(q, [d[0] + k.wx * 0.1, d[1] * 0.6])], k.c('hair', 0.8), 0.009); k.grp([[bn, k.c('hair')]]); k.line([k.add(q, [0.02, 0.028]), k.add(q, [-0.004, 0.034]), k.add(q, [-0.024, 0.012])], k.c('hair', 1.25), 0.007); k.line([k.add(q, [0.02, -0.032]), k.add(q, [-0.02, -0.032])], k.c('a3'), 0.014);
        k.line([H(-0.6, -0.36), H(-0.86, -0.6), H(-0.72, -0.84), H(-0.98, -1.06)], k.c('hair', 0.85), 0.011); k.line([H(0.96, 0.5), H(1.16, 0.16), H(1.02, -0.1), H(1.14, -0.34)], k.c('hair'), 0.01); } },
    sodam: { fem: 1, sway: 0, sl: 'puff', bt: 'skirt', leg: 'white', hr: ['bangs', 'smooth', 'bob'], collar: 'none', slCol: 'shirt',
      top(k, B) { k.fill([B(1.14, -0.05, 1), B(1.02, 0.02), B(0.6, 0.13, 1), B(0.5, 0.13, 1), B(0.94, -0.02), B(1.05, -0.09, 1)], k.c('gold')); k.line([B(1.13, -0.03), B(1.0, 0.032), B(0.66, 0.125)], k.c('white'), 0.01); },
      over(k, B) { const q = B(0.72, 0.105), s = k.wx * 0.12 + k.fl(200) * 0.004; k.fill([q, k.add(q, [0.02, 0.022]), k.add(q, [0.024, -0.002]), k.add(q, [0.01, -0.012]), k.add(q, [-0.014, -0.014]), k.add(q, [-0.02, 0.006])], k.c('trim')); k.line([q, k.add(q, [s * 0.4, -0.05])], k.c('leaf'), 0.005); k.grp([[[k.add(q, [s * 0.4 - 0.008, -0.045]), k.add(q, [s * 0.4 + 0.008, -0.045]), k.add(q, [s + 0.013, -0.125], 1), k.add(q, [s - 0.013, -0.125], 1)], k.c('leaf')]]); }, // 노리개
      head(k, H) { for (let i = 0; i < 6; i++) { const u = i / 5, q = H(0.6 - u * 1.12, 0.82 - u * u * 0.72), z = 0.024 - u * 0.004; k.grp([[[k.add(q, [z, 0.004]), k.add(q, [0.002, z * 0.8]), k.add(q, [-z, -0.004]), k.add(q, [-0.002, -z * 0.8])], k.c('hair', i % 2 ? 1.06 : 0.94)]]); } const t = H(-0.58, 0.02); for (const d of [[-0.03, 0.03], [-0.036, 0.004], [-0.028, -0.024]]) k.fill([t, k.add(t, [d[0], d[1] + 0.008], 1), k.add(t, [d[0], d[1] - 0.008], 1)], k.c('a1')); } }, // 땋은 머리 + 빨간 끈
    clyde: { front: 1, sway: 0, sl: 'short', bt: 'pants', hr: ['back', 'tuft', 'spikyB'], ear: 1, collar: 'black', hem: 'white', guard: 1,
      top(k, B) { for (const [t, z] of [[0.78, 0.022], [0.66, 0.03], [0.54, 0.012]]) k.line([B(t + 0.08, 0.0), B(t - 0.06, 0.08, 1), B(t, 0.15)], k.c('trim'), z, 0.8, 'butt'); k.line([B(0.44, 0.02), B(0.32, 0.075)], k.c('trim'), 0.008); k.line([B(0.42, -0.12), B(0.14, 0.0), B(-0.08, 0.13)], k.c('black'), 0.03, 0.8, 'butt'); k.line([B(0.38, -0.12), B(0.1, 0.0), B(-0.12, 0.13)], k.c('trim'), 0.012, 0.8, 'butt'); },
      over(k, B) { const q = B(0.9, 0.075); k.line([B(1.08, -0.05), B(1.0, 0.02), q], k.c('black'), 0.018); const g = [k.add(q, [-0.05, 0.025]), k.add(q, [0.0, 0.036]), k.add(q, [0.052, 0.012]), k.add(q, [0.046, -0.028]), k.add(q, [0.008, -0.026]), k.add(q, [-0.04, -0.03])]; k.grp([[g, k.c('black')]]); k.fill(g.map((p) => k.mix(p, q, 0.2)), k.c('a1')); k.line([k.add(q, [-0.026, 0.012]), k.add(q, [0.0, 0.02])], k.c('white'), 0.009, 0.8); }, // 목에 건 고글
      mask: 1, head(k, H) { k.line([H(0.36, 1.28), H(0.12, 0.98), H(0.1, 0.7), H(-0.08, 0.4), H(-0.14, 0.16)], k.c('black'), 0.008); k.line([H(0.8, 0.98), H(1.02, 1.36), H(1.3, 1.46)], k.c('hair', 0.8), 0.006); } },
    tania: { front: 1, fem: 1, sway: 0, sl: 'none', bt: 'shorts', E: 0.44, leg: 'a3', holes: 1, warm: 1, guard: 1, hr: ['bangs', 'smooth', 'bob'], collar: 'none',
      locks: [[[-0.02, -0.02], [-0.1, -0.12], [-0.09, -0.26], [-0.17, -0.38], [-0.14, -0.5], [-0.22, -0.56]], [0.05, 0.06, 0.056, 0.044, 0.024, 0], 'hair', [[0.05, -0.08], [-0.01, -0.2], [0.02, -0.32], [-0.06, -0.44], [-0.03, -0.52]], [0.04, 0.042, 0.034, 0.02, 0], 'hair'], lockAt: [-0.45, 0.2],
      top(k, B) { for (let i = 0; i < 7; i++) if (i % 2) k.fill([B(-0.2 + i * 0.18, -0.2, 1), B(-0.2 + i * 0.18, 0.2, 1), B(-0.02 + i * 0.18, 0.2, 1), B(-0.02 + i * 0.18, -0.2, 1)], k.c('a1')); },
      over(k, B) { const s = k.wx * 0.15; k.grp([[[B(1.2, -0.08), B(1.24, 0.0), B(1.16, 0.08), B(0.98, 0.085), B(0.94, 0.0), B(1.0, -0.09)], k.c('a2')]]); const q = B(1.0, 0.06); k.grp([[[k.add(q, [-0.02, 0]), k.add(q, [0.03, 0.0]), k.add(q, [0.036 + s, -0.15], 1), k.add(q, [-0.016 + s, -0.155], 1)], k.c('a2')]]); for (let i = 0; i < 4; i++) k.line([k.add(q, [-0.01 + s + i * 0.013, -0.15]), k.add(q, [-0.01 + s * 1.1 + i * 0.013, -0.175])], k.c('a2'), 0.006); }, // 목도리
      head(k, H) { const c = [H(1.12, 0.52), H(1.12, 0.9), H(1.0, 1.36), H(0.82, 1.86, 1), H(0.44, 1.62), H(-0.24, 1.66), H(-0.66, 1.92, 1), H(-0.98, 1.38), H(-1.16, 0.8), H(-1.16, 0.4), H(-0.2, 0.62)]; k.grp([[c, k.c('white')]]); k.inside([c], () => { k.fill([H(1.3, 0.4, 1), H(1.3, 0.94, 1), H(0.0, 1.02), H(-1.3, 0.82, 1), H(-1.3, 0.2, 1)], k.c('white', 0.9)); for (let i = -4; i <= 4; i++) k.line([H(i * 0.26, 0.4), H(i * 0.255, 1.0)], k.c('white', 0.76), 0.005); k.fill([H(-1.3, 1.9, 1), H(-0.5, 1.6), H(-0.7, 1.0, 1), H(-1.4, 0.8, 1)], k.c('white', 0.8), 0.7); }); const b = H(0.5, 0.86); k.fill([b, k.add(b, [0.032, 0.02], 1), k.add(b, [0.03, -0.018], 1)], k.c('a2')); k.fill([b, k.add(b, [-0.032, 0.022], 1), k.add(b, [-0.032, -0.014], 1)], k.c('a2')); } }, // 고양이 귀 비니
    jenny: { fem: 1, sway: 0, sl: 'short', bt: 'shorts', E: 0.42, leg: 'a3', legBand: 'a1', hr: ['bangs', 'tuft', 'tied'], tieAt: [-0.86, 0.86], slCol: 'a3', cuff: 'a1', collar: 'white', choker: 1, num: ['13', 'a3', 0],
      locks: [[[0.0, 0.0], [-0.07, 0.07], [-0.16, 0.05], [-0.19, -0.06], [-0.16, -0.18], [-0.2, -0.29]], [0.028, 0.048, 0.056, 0.05, 0.032, 0], 'hair', [[0.0, 0.0], [-0.06, 0.02], [-0.12, -0.04], [-0.12, -0.14], [-0.15, -0.23]], [0.02, 0.036, 0.04, 0.028, 0], 'hair', [[0.0, 0.01], [-0.04, 0.1], [-0.12, 0.13], [-0.2, 0.09]], [0.02, 0.028, 0.022, 0], 'hair'],
      top(k, B) { k.fill([B(1.2, 0.2, 1), B(1.2, -0.2, 1), B(0.84, -0.2, 1), B(0.8, 0.0), B(0.72, 0.2, 1)], k.c('a1')); k.line([B(1.06, -0.09), B(0.6, 0.02), B(0.24, 0.14)], k.c('a2'), 0.036, 1, 'butt'); k.line([B(1.0, -0.1), B(0.54, 0.01), B(0.18, 0.13)], k.c('white'), 0.007); k.fill([B(0.02, -0.03, 1), B(-0.2, 0.02, 1), B(-0.2, -0.2, 1), B(0.12, -0.2, 1)], k.c('a1')); },
      head(k, H) { const q = H(-0.8, 0.9), s = k.wx * 0.25; k.grp([[[q, k.add(q, [0.0, 0.05]), k.add(q, [0.055, 0.14], 1), k.add(q, [0.032, 0.05])], k.c('a2')], [[q, k.add(q, [-0.06 + s, 0.012]), k.add(q, [-0.15 + s, -0.035], 1), k.add(q, [-0.07 + s, -0.034])], k.c('a2')]]); k.dot(q, 0.012, k.c('a2', 0.8)); } }, // 청록 리본
    elio: { fem: 1, sway: 0, sl: 'long', bt: 'shorts', E: 0.48, pad: 1, hr: ['part', 'smooth', 'tied'], ear: 1, jacket: 'a1', lining: 'a2', slCol: 'a1', collar: 'bot', sLine: 'gold', num: ['7', 'gold', 0],
      locks: [[[-0.03, 0.02], [-0.08, -0.08], [-0.085, -0.19], [-0.06, -0.29], [-0.075, -0.35]], [0.04, 0.05, 0.046, 0.032, 0], 'hair', [[0.03, -0.03], [-0.01, -0.12], [-0.015, -0.21], [0.01, -0.31]], [0.036, 0.04, 0.03, 0], 'hair'], lockAt: [-0.45, 0.1], head(k, H) { k.line([H(0.2, 1.3), H(0.36, 1.66), H(0.66, 1.76)], k.c('hair'), 0.011); for (const v of [0, 0.13]) k.line([H(-0.2, 0.4 + v), H(-0.62, 0.5 + v), H(-1.0, 0.36 + v)], k.c('hair', 0.6), 0.009); } },
    zero: { sway: 0, sl: 'long', bt: 'pants', hr: ['bangs', 'tuft', 'tied'], ear: 1, jacket: 'a1', lining: 'a2', slCol: 'a1', cuffs: 'a2', hood: 'a2', collar: 'white', tieAt: [-0.84, -0.26],
      locks: [[[0.0, 0.0], [-0.04, -0.03], [-0.06, -0.09], [-0.04, -0.15], [-0.08, -0.2]], [0.014, 0.026, 0.026, 0.016, 0], 'hair', [[-0.04, -0.09], [-0.055, -0.14], [-0.03, -0.19]], [0.008, 0.01, 0], 'h2'],
      top(k, B) { for (let i = 0; i < 9; i++) k.dot(B(((i * 37) % 60) / 100 - 0.08, 0.02 + ((i * 53) % 90) / 1000), 0.0025 + (i % 3) * 0.0012, k.c('white')); k.fill([B(0.2, 0.0, 1), B(0.08, 0.06), B(0.12, 0.14, 1), B(-0.2, 0.14, 1), B(-0.2, 0.0, 1)], k.c('shirt', 1.7), 0.5); k.line([B(-0.12, 0.0), B(-0.13, 0.12)], k.c('white'), 0.018); },
      over(k, B) { const q = B(0.66, 0.03); k.grp([[[k.add(q, [-0.014, 0.014], 1), k.add(q, [0.014, 0.014], 1), k.add(q, [0.012, -0.006]), k.add(q, [0, -0.02], 1), k.add(q, [-0.012, -0.006])], k.c('black')]]); k.dot(q, 0.006, k.c('gold')); }, head(k, H) { k.line([H(0.14, -0.26), H(0.06, -0.62), H(0.14, -0.92)], k.c('hair'), 0.011); } },
    // ---- 2차 16명 ----
    jaehyun: { sway: 0, sl: 'long', bt: 'pants', hr: ['part', 'smooth', 'short'], ear: 1, cuffs: 'a1', hem: 'a1', collar: 'none', front: 1,
      top(k, B) { k.line([B(1.04, 0.02), B(0.9, 0.0), B(0.72, -0.07), B(0.66, -0.14)], k.c('a1'), 0.02, 1, 'butt'); k.line([B(1.0, 0.04), B(0.98, -0.02), B(1.02, -0.09)], k.c('a1'), 0.014, 1, 'butt'); k.line([B(1.08, 0.052), B(0.62, 0.104), B(0.3, 0.08), B(-0.15, 0.1)], k.c('a1'), 0.03, 1, 'butt'); k.line([B(1.08, 0.056), B(0.62, 0.108), B(0.3, 0.084), B(-0.15, 0.104)], k.c('trim'), 0.007); k.line([B(0.2, 0.03), B(-0.02, 0.012)], k.c('a1'), 0.014, 1, 'butt'); },
      over(k, B) { k.grp([[[B(1.2, -0.056, 1), B(1.2, 0.004), B(1.12, 0.056, 1), B(0.98, 0.062, 1), B(1.0, 0.0), B(1.0, -0.066, 1)], k.c('shirt', 1.12)]]); k.line([B(1.12, 0.05), B(0.98, 0.058)], k.c('a1'), 0.016, 1, 'butt'); } },
    minjun: { sway: 0, mus: 1.05, sl: 'short', bt: 'shorts', E: 0.56, pad: 1, tapeW: 1, hr: ['curl', 'tuft', 'short'], ear: 1, slCol: 'a2', cuff: 'a1', raglanFill: 'a2', collar: 'a1', sLine: 'a1',
      top(k, B) { k.line([B(1.0, 0.03), B(0.86, 0.0), B(0.66, -0.064), B(0.3, -0.05), B(-0.2, -0.056)], k.c('a1'), 0.013); }, head(k, H) { k.line([H(0.52, -0.32), H(0.7, -0.16)], k.c('a3'), 0.017); k.line([H(0.5, -0.34), H(0.56, -0.28)], k.c('white'), 0.017); } }, // 뺨의 반창고
    yunseok: { sway: 0, sl: 'short', bt: 'shorts', E: 0.56, pad: 1, hr: ['part', 'smooth', 'short'], ear: 1, collar: 'black',
      head(k, H) { const q = H(0.72, -0.06), g = []; for (let i = 0; i < 10; i++) g.push(k.add(q, [Math.cos(i * TAU / 10) * 0.026, Math.sin(i * TAU / 10) * 0.03])); k.fill(g, k.c('white'), 0.75); k.line([...g, g[0]], k.c('trim'), 0.0055); k.line([H(0.5, -0.03), H(0.1, 0.03), H(-0.14, 0.04)], k.c('trim'), 0.005); k.line([k.add(q, [-0.01, 0.004]), k.add(q, [0.008, 0.018])], k.c('trim'), 0.003, 0.7); } }, // 동그란 안경
    dave: { sway: 0, mus: 1.26, wide: 1.14, sl: 'none', bt: 'pants', hr: ['back', 'smooth', 'short'], ear: 1, guard: 2, collar: 'none', sLine: 'gold', pipe: 1, cap: 1, vest: 1 },
    mike: { sway: 0, mus: 1.26, wide: 1.14, sl: 'none', bt: 'pants', hr: ['back', 'smooth', 'short'], ear: 1, guard: 2, collar: 'none', sLine: 'gold', pipe: 1, cap: 1, pom: 1, vest: 1, curlM: 1 },
    artis: { sway: 0, mus: 1.08, sl: 'none', bt: 'pants', hr: ['curl', 'tuft', 'tied'], ear: 1, collar: 'none', tieAt: [-0.92, 0.24],
      locks: [[[0.0, 0.0], [-0.05, 0.016], [-0.09, -0.03], [-0.1, -0.09], [-0.075, -0.14]], [0.014, 0.034, 0.036, 0.022, 0], 'hair', [[0.0, 0.0], [-0.03, -0.02], [-0.055, -0.07], [-0.095, -0.12]], [0.012, 0.024, 0.02, 0], 'hair'],
      top(k, B) { k.fill([B(1.2, -0.03, 1), B(0.99, 0.01), B(0.85, 0.06), B(0.82, 0.2, 1), B(1.2, 0.2, 1)], k.c('skin')); k.line([B(1.1, -0.03), B(0.99, 0.01), B(0.85, 0.06), B(0.82, 0.13)], k.c('shirt', 0.8), 0.009); },
      over(k, B) { const q = B(0.72, 0.108), s = k.wx * 0.12 + k.fl(210) * 0.003; k.line([B(1.05, 0.0), B(0.92, 0.07), q], k.c('black'), 0.0055); k.line([q, k.add(q, [s, -0.055])], k.c('trim'), 0.012, 1, 'butt'); }, head(k, H) { k.line([H(0.8, -0.86), H(0.7, -0.9)], k.c('hair'), 0.007, 0.7); } },
    yama: { sway: 0, noCol: 1, sl: 'long', bt: 'pants', hr: ['bangs', 'smooth', 'short'], jacket: 'a1', lining: 'black', slCol: 'a1', collar: 'none',
      top(k, B) { k.line([B(-0.13, 0.13), B(-0.14, 0.0)], k.c('trim'), 0.012); }, over(k, B) { k.line([B(0.95, 0.03), B(0.72, 0.05), B(0.6, 0.044)], k.c('black'), 0.006); },
      head(k, H) { const o = [H(0.62, 1.16), H(0.9, 1.22), H(0.62, 1.52), H(0.0, 1.62), H(-0.66, 1.44), H(-1.16, 0.96), H(-1.34, 0.3), H(-1.24, -0.42), H(-1.02, -1.0), H(-0.5, -1.26), H(0.0, -1.16, 1), H(0.06, -0.7), H(0.0, -0.1), H(0.14, 0.62)]; k.grp([[o, k.c('a1')]]); k.inside([o], () => { k.fill([H(0.9, 1.3, 1), H(0.34, 1.12), H(0.0, 0.62), H(-0.14, -0.1), H(-0.08, -0.7), H(-0.14, -1.3, 1), H(0.3, -1.3, 1), H(0.3, 0.5, 1)], k.c('black'), 0.75); k.fill([H(-1.4, 0.6, 1), H(-0.9, 0.1), H(-0.7, -0.6), H(-0.5, -1.4, 1), H(-1.5, -1.4, 1)], k.c('a1', 0.62), 0.6); k.line([H(-0.4, 1.4), H(-0.8, 0.86), H(-0.9, 0.2)], k.c('a1', 1.35), 0.008, 0.6); }); } }, // 눌러쓴 후드
    // 아이리스(디자인팀 일러스트 기준): 끝이 하늘빛으로 번지는 은빛 중단발(가슴 길이) + 도르르 말린 더듬이 머리 + 은방울꽃 고리 머리핀 + 팔꿈치 위까지 오는 팔토시 + 허벅지까지 오는 긴 양말과 줄무늬 보호대. 유니폼은 서사라와 같고 번호만 8(look.kitNum)
    iris: { ...WINDKIT, fem: 1, sway: 1, swayTop: 1, noEar: 1,
      shp: { ...WINDKIT.shp,
        th: [[0.1, 0.05], [0.2, 0.09], [0.45, 0.087], [0.78, 0.066], [0.87, 0.06], [0.97, 0.034], [0.97, -0.024], [0.87, -0.051], [0.75, -0.062], [0.45, -0.084], [0.2, -0.096], [0.1, -0.05]],
        sn: [[0.03, 0.03], [0.14, 0.051], [0.4, 0.048], [0.75, 0.035], [1.04, 0.028], [1.04, -0.029], [0.78, -0.04], [0.5, -0.06], [0.25, -0.064], [0.14, -0.053], [0.03, -0.024]] },
      arm(k, U, D, far) { const { fill, line, grp, inside, c } = k, z = far ? 0.8 : 1, b = c('guard', z), el = []; // 팔토시: 위팔 중간부터 손목까지 한 장
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; el.push(k.add(D(0, 0), [Math.cos(a) * 0.036, Math.sin(a) * 0.036])); }
        const u = [U(0.56, 0.058, 1), U(0.8, 0.053), U(1.0, 0.046), U(1.0, -0.046), U(0.8, -0.053), U(0.56, -0.06, 1)], g = [D(-0.02, 0.045), D(0.25, 0.053), D(0.6, 0.041), D(0.86, 0.031, 1), D(0.86, -0.03, 1), D(0.55, -0.042), D(0.25, -0.052), D(0.0, -0.045)]; grp([[u, b], [el, b], [g, b]]);
        inside([u], () => { fill([U(0.4, -0.012, 1), U(1.1, -0.008, 1), U(1.1, -0.1, 1), U(0.4, -0.1, 1)], c('guardD', z), 0.8); line([U(0.6, 0.038), U(0.8, 0.036), U(0.98, 0.032)], c('guardHi', z), 0.007, 0.75); line([U(0.595, 0.08), U(0.605, 0), U(0.595, -0.08)], c('guardHi', z), 0.004, 0.9); });
        inside([g], () => { fill([D(-0.1, -0.012, 1), D(0.5, -0.014), D(1, -0.006, 1), D(1, -0.1, 1), D(-0.1, -0.1, 1)], c('guardD', z), 0.8); line([D(0.06, 0.034), D(0.3, 0.038), D(0.7, 0.024)], c('guardHi', z), 0.007, 0.75); for (const [t, w] of [[0.06, 0.016], [0.13, 0.01]]) line([D(t, 0.045), D(t + w, 0.0), D(t - 0.01, -0.04)], c('guardD', z), 0.005, 0.8); line([D(0.815, 0.05), D(0.825, 0), D(0.815, -0.05)], c('guardHi', z), 0.004, 0.9); });
        if (far) return; const e = U(0.72, 0.012), ci = []; for (let i = 0; i <= 10; i++) ci.push(k.add(e, [Math.cos(i * TAU / 10) * 0.0135, Math.sin(i * TAU / 10) * 0.0135])); line(ci, c('dot'), 0.0032, 0.9); star(k, e, 0.021, c('white')); }, // 고리와 별 무늬
      shin(k, N, sn, far) { const { fill, line, grp, inside, c } = k, z = far ? 0.78 : 1; grp([[sn, c('sock', z)]]);
        inside([sn], () => { fill([N(-0.1, -0.014, 1), N(0.45, -0.02), N(1.1, -0.004, 1), N(1.1, -0.1, 1), N(-0.1, -0.1, 1)], c('sockD', z)); fill([N(0.2, 0.034), N(0.45, 0.034), N(0.92, 0.02), N(0.45, 0.018)], c('sockHi', z), 0.7); for (const t of [0.93, 0.975]) line([N(t, 0.05), N(t + 0.012, 0), N(t, -0.05)], c('sockD', z), 0.004); }); },
      knee(k, T, N, K, kd, far) { const { fill, line, grp, inside, add, c } = k, z = far ? 0.78 : 1, kf = add(K, kd, 0.071), kb = add(K, kd, -0.052);
        const st = [T(0.6, 0.0835, 1), T(0.78, 0.069), T(0.9, 0.062, 1), T(0.9, -0.053, 1), T(0.75, -0.065), T(0.6, -0.078, 1), T(0.612, 0.0)]; grp([[st, c('sock', z)]]); // 허벅지까지 오는 양말
        inside([st], () => { fill([T(0.4, -0.022, 1), T(1, -0.012, 1), T(1, -0.2, 1), T(0.4, -0.2, 1)], c('sockD', z)); fill([T(0.64, 0.058), T(0.76, 0.052), T(0.9, 0.04), T(0.76, 0.028)], c('sockHi', z), 0.75); line([T(0.632, 0.1), T(0.645, 0), T(0.632, -0.1)], c('sockHi', z), 0.005, 0.9); });
        const pad = [T(0.84, 0.07, 1), T(0.94, 0.072), kf, N(0.08, 0.069), N(0.21, 0.058, 1), N(0.19, -0.066, 1), N(0.07, -0.06), kb, T(0.93, -0.058), T(0.82, -0.067, 1)]; grp([[pad, c('pad', z)]]);
        inside([pad], () => { fill([T(0.7, -0.004, 1), add(K, kd, 0.004), N(0.35, -0.006, 1), N(0.35, -0.15, 1), add(K, kd, -0.15), T(0.7, -0.15, 1)], c('padD', z), 0.9); // 옆면
          line([T(0.8, 0.012), add(K, kd, 0.02), N(0.24, 0.012)], c('sky', z), 0.013, 1, 'butt'); line([T(0.8, 0.0), add(K, kd, 0.007), N(0.24, 0.0)], c('white', z), 0.004, 0.95, 'butt'); // 세로 줄무늬
          fill([T(0.9, 0.05), add(K, kd, 0.056), N(0.12, 0.05), N(0.1, 0.036), add(K, kd, 0.04), T(0.92, 0.036)], c('padHi', z), 0.8); line([T(0.875, 0.1), T(0.868, 0), T(0.855, -0.1)], c('padHi', z), 0.004, 0.8); line([N(0.165, 0.1), N(0.16, 0), N(0.15, -0.1)], c('padHi', z), 0.004, 0.8); }); },
      hd: { cut: [[-0.1, -0.5], [0.034, -0.07, 4], [0.038, -0.15, 4], [0.034, -0.23, 4], [0.02, -0.305, 5], [0.008, -0.268, 4], [-0.014, -0.335, 5], [-0.028, -0.285, 4], [-0.052, -0.345, 5], [-0.062, -0.288, 4], [-0.088, -0.325, 5], [-0.098, -0.24, 4], [-0.098, -0.15, 4], [-0.083, -0.06, 4], [-1.02, 0.3], [-0.87, 0.82], [-0.42, 1.17], [0.18, 1.24], [0.72, 1.04], [1.02, 0.62], [1.09, 0.22], [1.03, -0.18, 3], [0.98, 0.12], [0.9, 0.3, 1], [0.85, 0.06], [0.74, -0.18, 3], [0.72, 0.1], [0.63, 0.32, 1], [0.58, 0.04], [0.45, -0.26, 3], [0.42, 0.06], [0.33, 0.2, 1], [0.24, -0.1], [0.08, -0.3]] }, // 한 덩어리로 가슴까지 내려오는 중단발. 표시 4·5(뾰족) = 머리에서 늘어져 흔들리는 점(m)
      hairIn(k, H) { const { fill, line, c, hang: W } = k, L = (l, col, z, a) => line(l, c(col), z, a), h = (l) => l.map((q) => H(...q));
        fill([H(-1.6, 1.6, 1), H(1.6, 1.6, 1), H(1.6, -1.2, 1), [...W(0.2, -0.5), 1], [...W(-0.3, -0.5), 1]], k.grad(H(0.1, 1.2), W(-0.03, -0.33), [[0, c('hairT')], [0.32, c('hair')], [0.72, c('hairM')], [1, c('hairB')]])); // 정수리는 밝고 끝은 하늘빛
        fill([H(1.1, 0.3, 1), H(0.8, 0.36), H(0.3, 0.3), H(0.24, -0.7, 1), H(1.2, -0.7, 1)], c('hairP'), 0.3); // 앞머리 안쪽의 연보라
        fill([H(-0.8, 0.95), H(-0.86, 0.3), W(-0.058, -0.05), W(-0.066, -0.14), W(-0.064, -0.24), [...W(-0.07, -0.36), 1], [...W(-0.25, -0.36), 1], H(-1.6, 0.9, 1)], c('hairD'), 0.42); // 뒤쪽 그늘: 등 선을 따라 끝까지
        for (const l of [[[0.3, 1.16], [0.7, 0.84], [0.92, 0.32]], [[0.26, 1.17], [0.52, 0.82], [0.64, 0.34]], [[0.2, 1.18], [0.3, 0.76], [0.34, 0.22]]]) L(h(l), 'hairD', 0.005, 0.7); // 앞머리 결
        L([H(0.08, 1.18), H(-0.14, 0.6), H(-0.16, -0.1), W(0.012, -0.1), W(0.006, -0.18), W(-0.006, -0.25)], 'hairD', 0.005, 0.6); L([H(-0.04, 1.16), H(-0.5, 0.62), H(-0.52, 0.0), W(-0.03, -0.1), W(-0.036, -0.18), W(-0.044, -0.28)], 'hairD', 0.005, 0.65); // 정수리에서 끝까지 이어지는 결
        const g = [H(-0.36, 0.2), W(-0.004, -0.02), W(-0.004, -0.12), W(-0.014, -0.22), W(-0.02, -0.12), W(-0.014, -0.02)]; fill(g, c('hairHi'), 0.6); // 길게 흐르는 윤기
        fill([[0.98, 0.6], [0.8, 0.74], [0.56, 0.84], [0.2, 0.92], [-0.2, 0.86], [-0.56, 0.68], [-0.66, 0.78], [-0.24, 0.99], [0.22, 1.04], [0.64, 0.94]].map((q) => H(...q)), c('hairHi'), 0.75); // 윤기 띠
        L(h([[0.84, 0.94], [0.4, 1.16], [-0.18, 1.19], [-0.62, 1.0], [-0.92, 0.64]]), 'hairW', 0.007, 0.7); }, // 정수리의 따뜻한 역광
      head(k, H) { const { add, line, grp, fill, dot, c, fl, inside } = k, a0 = H(0.26, 0.4), K = hairKit(k, a0), sw = k.wx * 0.3 + fl(260) * 0.008, G = (p, q) => k.grad(p, q, [[0, c('hair')], [0.55, c('hair')], [1, c('hairB')]]);
        const lk = (x0, pts, ws) => { const p = pts.map(([x, y], i) => { const u = i / (pts.length - 1); return add(a0, [x0 + x + sw * u * u * 0.5, y + Math.abs(sw) * u * u * 0.25]); }); grp([[K.strand(p, ws), G(p[0], p[p.length - 1])]]); return p; }; // 얼굴 옆으로 길게 내려오는 옆머리
const p = lk(0, [[0, 0], [0.004, -0.08], [0.004, -0.16], [-0.004, -0.225], [-0.018, -0.275]], [0.006, 0.0125, 0.012, 0.0075, 0]); line(p.slice(0, 4).map((q) => add(q, [0.003, 0])), c('hairHi'), 0.0035, 0.8); 
        const t = H(0.06, 1.17), s2 = k.wx * 0.12 + fl(230) * 0.005, ah = [[0, -0.01], [-0.034, 0.03], [-0.04, 0.078], [-0.012, 0.118], [0.034, 0.122], [0.062, 0.096], [0.05, 0.07], [0.03, 0.078]].map(([x, y], i) => add(t, [x * 0.62 + s2 * i / 7, y * 0.6])); grp([[K.strand(ah, [0.005, 0.0085, 0.0098, 0.0092, 0.0076, 0.0056, 0.0032, 0]), G(ah[1], ah[7])]]); line(ah.slice(1, 6).map((q) => add(q, [0.002, 0.0015])), c('hairHi'), 0.0033, 0.85); // 도르르 말린 더듬이 머리
        { const add = (p, d) => k.add(p, [d[0] * 0.8, d[1] * 0.8]), q = H(-0.3, 0.56), ring = (o, z, x) => { const l = []; for (let i = 0; i <= 14; i++) l.push(add(o, [Math.cos(i * TAU / 14) * z, Math.sin(i * TAU / 14) * z])); line(l, c('pinD'), x + 0.0055); line(l, c('pin'), x); }; // 은방울꽃 고리 머리핀
        ring(add(q, [0.013, 0.008]), 0.033, 0.005); ring(add(q, [-0.018, -0.006]), 0.024, 0.0045);
        for (const l of [[[-0.034, -0.03], [-0.004, -0.018], [0.014, 0.012], [0.008, 0.046]], [[-0.02, -0.036], [0.018, -0.026], [0.044, -0.004]]]) { const v = l.map((d) => add(q, d)); line(v, c('pinD'), 0.011); line(v, c('white'), 0.006); }
        const bell = (o, z) => { grp([[[add(o, [-0.004 * z, 0.01 * z]), add(o, [0.004 * z, 0.01 * z]), add(o, [0.0095 * z, -0.004 * z]), [...add(o, [0.012 * z, -0.013 * z]), 1], add(o, [0.004 * z, -0.009 * z]), [...add(o, [0, -0.015 * z]), 1], add(o, [-0.004 * z, -0.009 * z]), [...add(o, [-0.012 * z, -0.013 * z]), 1], add(o, [-0.0095 * z, -0.004 * z])], c('white')]]); }; bell(add(q, [0.012, 0.036]), 1.05); bell(add(q, [0.046, -0.012]), 0.95);
        for (let i = 0; i < 4; i++) { const an = 0.2 + i * 0.36; dot(add(q, [0.013 + Math.cos(an) * 0.033, 0.008 + Math.sin(an) * 0.033]), 0.0062, c('pinD')); dot(add(q, [0.013 + Math.cos(an) * 0.033, 0.008 + Math.sin(an) * 0.033]), 0.0045, c('white')); }
        const d0 = add(q, [-0.006, -0.036]), dw = k.wx * 0.1 + fl(210) * 0.004; line([d0, add(d0, [dw * 0.4, -0.02])], c('pinD'), 0.005); dot(add(d0, [dw * 0.4, -0.02]), 0.005, c('white')); line([add(d0, [dw * 0.4, -0.024]), add(d0, [dw - 0.008, -0.046]), add(d0, [dw, -0.056]), add(d0, [dw + 0.007, -0.046]), add(d0, [dw * 0.4, -0.024])], c('pinD'), 0.0075); line([add(d0, [dw * 0.4, -0.024]), add(d0, [dw - 0.008, -0.046]), add(d0, [dw, -0.056]), add(d0, [dw + 0.007, -0.046]), add(d0, [dw * 0.4, -0.024])], c('white'), 0.0035); } } },
    sohee: { fem: 1, sway: 0, sl: 'long', bt: 'pants', hr: ['part', 'smooth', 'tied'], tieAt: [-0.82, 0.92], slStripe: 'white', slCol: 'a1', jacket: 'a1', lining: 'trim', cuffs: 'trim', collar: 'trim', sLine: 'white', wideS: 1, longLock: 0.27,
      locks: [[[0.0, 0.0], [-0.07, 0.05], [-0.15, 0.0], [-0.18, -0.14], [-0.15, -0.32], [-0.19, -0.48], [-0.15, -0.58]], [0.026, 0.044, 0.054, 0.056, 0.046, 0.028, 0], 'hair', [[0.0, 0.0], [-0.05, 0.02], [-0.1, -0.06], [-0.11, -0.2], [-0.08, -0.36], [-0.11, -0.47]], [0.02, 0.034, 0.038, 0.034, 0.02, 0], 'hair'],
      head(k, H) { const q = H(-0.78, 0.96), s = k.wx * 0.1; k.grp([[[q, k.add(q, [-0.03, 0.05]), k.add(q, [-0.085 + s, 0.056]), k.add(q, [-0.08 + s, 0.0])], k.c('a2')], [[q, k.add(q, [0.005, 0.055]), k.add(q, [0.06, 0.08]), k.add(q, [0.06, 0.03])], k.c('a2')]]); k.dot(q, 0.014, k.c('a2', 0.75)); } }, // 짙은 빨강 리본
    crow: { sway: 0, mus: 1.04, sl: 'none', bt: 'shorts', E: 0.58, pad: 1, tape: 1, guard: 1, hood: 'shirt', hr: ['curl', 'spiky', 'spikyB'], ear: 1, collar: 'none',
      top(k, B) { k.line([B(1.0, 0.0), B(0.78, 0.07), B(0.6, 0.14)], k.c('trim'), 0.018, 1, 'butt'); k.line([B(1.0, 0.11), B(0.78, 0.06), B(0.46, -0.04)], k.c('trim'), 0.018, 1, 'butt'); k.fill([B(0.06, 0.0), B(-0.05, 0.08), B(-0.2, 0.14, 1), B(-0.2, -0.14, 1), B(-0.05, -0.08)], k.c('trim'), 0.3); }, over(k, B) { k.line([B(1.1, -0.03), B(1.04, 0.03), B(0.9, 0.074)], k.c('shirt', 1.35), 0.02); } },
    hari: { fem: 1, sway: 0, bust: 0.147, sl: 'none', bt: 'shorts', E: 0.44, pad: 1, band: 1, hr: ['bangs', 'smooth', 'tied'], tieAt: [-0.62, -0.42], collar: 'white', num: ['21', 'white', 0], longLock: 0.22, // 옆이 트인 긴 상의 + 회색 반바지
      locks: [[[0.0, 0.0], [-0.05, -0.07], [-0.075, -0.2], [-0.05, -0.33], [-0.07, -0.43]], [0.022, 0.04, 0.044, 0.03, 0], 'hair', [[0.0, 0.0], [-0.02, -0.08], [-0.03, -0.2], [0.0, -0.32]], [0.018, 0.03, 0.026, 0], 'hair'],
      top(k, B) { k.line([B(0.02, -0.02), B(0.16, 0.0), B(0.26, -0.03), B(0.4, -0.02)], k.c('white'), 0.005); for (const [t, w, d] of [[0.1, 0.0, 1], [0.2, -0.02, -1], [0.3, -0.03, 1], [0.38, -0.02, -1]]) k.fill([B(t, w), B(t + 0.03, w + d * 0.014), B(t + 0.06, w + d * 0.02, 1), B(t + 0.02, w + d * 0.004)], k.c('white')); const q = B(0.96, 0.066); k.fill([k.add(q, [0, 0.012], 1), k.add(q, [0.01, 0]), k.add(q, [0, -0.014]), k.add(q, [-0.01, 0])], k.c('a1')); },
      over(k, B) { const s = k.wx * 0.1, p = [B(-0.04, 0.07, 1), B(-0.02, -0.106, 1), k.add(B(-0.2, -0.108), [s * 0.6, 0]), k.add(B(-0.36, -0.03), [s, 0]), k.add(B(-0.2, 0.035), [s * 0.5, 0])].map((v, i) => (i > 1 ? [v[0], v[1], i === 3 ? 1 : 0] : v)); k.grp([[p, k.c('shirt', 0.92)]]); k.line([p[4], p[3], p[2]], k.c('white'), 0.014); k.dot(p[3], 0.007, k.c('gold')); },
      head(k, H) { const q = H(-0.56, -0.4); for (let i = 0; i < 6; i++) k.dot(k.add(q, [Math.cos(i * TAU / 6) * 0.02, Math.sin(i * TAU / 6) * 0.02]), 0.013, k.c('gold')); k.dot(q, 0.01, k.c('gold', 0.7)); k.line([H(-0.14, -0.36), H(-0.14, -0.5)], k.c('gold'), 0.008); } }, // 노란 꽃 장식
    claire: { sway: 0, sl: 'short', bt: 'shorts', E: 0.56, pad: 1, guard: 2, hr: ['bangs', 'smooth', 'short'], ear: 1, slCol: 'a1', collar: 'trim', num: ['5', 'gold', 1], numB: 1,
      top(k, B) { k.fill([B(1.2, -0.2, 1), B(1.2, 0.2, 1), B(-0.3, 0.2, 1), B(-0.3, -0.2, 1)], k.grad(B(0.6, 0), B(0.12, 0), [[0, k.c('a1')], [1, k.c('shirt')]])); const q = B(0.82, 0.09); k.line([k.add(q, [-0.01, 0.012]), k.add(q, [-0.01, -0.004]), k.add(q, [0.004, -0.014]), k.add(q, [0.01, 0.01])], k.c('gold'), 0.005); } },
    sif: { fem: 1, sway: 0, mus: 1.14, sl: 'none', bt: 'shorts', E: 0.44, pad: 1, hr: ['part', 'spiky', 'tied'], tieAt: [-0.72, 0.9], collar: 'trim', num: ['3', 'trim', 1], numB: 1, longLock: 0.26,
      locks: [[[0.0, 0.0], [-0.05, 0.1], [-0.13, 0.12], [-0.2, 0.05], [-0.2, -0.08], [-0.24, -0.18]], [0.03, 0.05, 0.058, 0.054, 0.034, 0], 'hair', [[0.0, 0.0], [-0.07, 0.05], [-0.13, 0.0], [-0.14, -0.12], [-0.11, -0.24], [-0.15, -0.32]], [0.026, 0.044, 0.05, 0.042, 0.026, 0], 'hair', [[-0.02, 0.05], [-0.1, 0.07], [-0.165, 0.0], [-0.165, -0.12], [-0.2, -0.24]], [0.008, 0.014, 0.014, 0.01, 0], 'h2', [[0.0, 0.0], [0.0, 0.08], [-0.05, 0.17]], [0.022, 0.022, 0], 'hair'],
      top(k, B) { k.fill([B(1.2, -0.2, 1), B(1.2, 0.2, 1), B(-0.3, 0.2, 1), B(-0.3, -0.2, 1)], k.grad(B(0.62, 0), B(0.06, 0), [[0, k.c('shirt')], [0.45, k.c('a2')], [1, k.c('a1')]])); for (const w of [-0.07, 0.0, 0.07]) k.fill([B(0.42, w - 0.02), B(0.6, w - 0.006), B(0.7, w + 0.012, 1), B(0.56, w + 0.018)], k.c('a2'), 0.5); },
      head(k, H) { k.line([H(0.9, 0.5), H(0.64, 0.86), H(0.1, 1.06), H(-0.5, 0.98)], k.c('h2'), 0.011, 0.9); } },
    youngseop: { sway: 0, mus: 1.06, sl: 'short', bt: 'shorts', E: 0.56, pad: 1, hr: ['part', 'tuft', 'short'], ear: 1, cuff: 'a1', collar: 'a1', sLine: 'a1', num: ['15', 'white', 0],
      top(k, B) { k.line([B(0.42, -0.034), B(0.1, -0.03), B(-0.2, -0.036)], k.c('a1'), 0.016, 1, 'butt'); k.line([B(0.42, 0.085), B(0.1, 0.082), B(-0.2, 0.096)], k.c('a1'), 0.012, 1, 'butt'); } },
    seolhwa: { sway: 0, sl: 'short', bt: 'pants', hr: ['bangs', 'smooth', 'short'], ear: 1, jacket: 'a1', lining: 'trim', slCol: 'a1', cuff: 'trim', collar: 'trim',
      over(k, B) { const fw = (q, z) => { for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.3; k.fill([q, k.add(q, [Math.cos(a - 0.45) * z * 0.7, Math.sin(a - 0.45) * z * 0.7]), k.add(q, [Math.cos(a) * z, Math.sin(a) * z], 1), k.add(q, [Math.cos(a + 0.45) * z * 0.7, Math.sin(a + 0.45) * z * 0.7])], k.c('a2')); } k.dot(q, z * 0.18, k.c('a1')); }; k.line([B(-0.1, -0.03), B(0.06, -0.05), B(0.24, -0.03)], k.c('a2'), 0.005); fw(B(0.22, -0.035), 0.028); fw(B(0.08, -0.07), 0.021); fw(B(0.02, -0.01), 0.018); fw(B(0.9, -0.03), 0.022); }, // 먹빛 꽃무늬 셔츠
      head(k, H) { k.fill([H(0.46, -0.24, 1), H(0.64, -0.3, 1), H(0.58, -0.5, 1), H(0.4, -0.44, 1)], k.c('white')); k.line([H(0.46, -0.24), H(0.64, -0.3), H(0.58, -0.5), H(0.4, -0.44), H(0.46, -0.24)].map((q) => [q[0], q[1], 1]), k.c('trim'), 0.0035, 0.7); } },
    heesung: { sway: 0, mus: 1.05, sl: 'short', bt: 'shorts', E: 0.56, pad: 1, hr: ['back', 'tuft', 'short'], ear: 1, slCol: 'a1', cuff: 'trim', collar: 'a1', hem: 'a1', sLine: 'a1',
      top(k, B) { for (const [o, z, n] of [[0, 0.014, 'a1'], [-0.05, 0.007, 'a1'], [0.05, 0.007, 'white']]) k.line([B(0.72 + o, 0.14), B(0.4 + o, 0.05), B(0.02 + o, -0.12)], k.c(n), z, 1, 'butt'); const st = (q, z, n) => { const p = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, w = i % 2 ? z * 0.45 : z; p.push([q[0] + Math.cos(a) * w, q[1] + Math.sin(a) * w, 1]); } k.fill(p, k.c(n)); }; st(B(0.28, 0.0), 0.03, 'a1'); st(B(0.1, 0.03), 0.014, 'white'); st(B(0.72, 0.085), 0.013, 'white'); } },
    // 유리(블랙 라이온즈 2군): 주황 머리 + 헤드폰, 흰·금 트레이닝 재킷(열린 앞으로 검은 11번 유니폼), 금빛 옆줄의 검은 반바지
    yuri: { front: 1, sway: 0, mus: 1.03, sl: 'long', bt: 'shorts', E: 0.6, pad: 1, hr: ['veil', 'flick', 'nape'], collar: 'none', slCol: 'shirt', slStripe: 'a1', cuffs: 'a1', sideCol: 'a1',
      top(k, B) { k.fill([B(0.9, -0.25, 1), B(0.82, -0.04), B(0.93, 0.05), B(0.9, 0.25, 1), B(0.4, 0.25, 1), B(0.46, 0.04), B(0.42, -0.25, 1)], k.c('a1')); k.fill([B(1.15, 0.0, 1), B(0.98, 0.026), B(0.72, 0.052), B(0.44, 0.112, 1), B(0.6, 0.25, 1), B(1.2, 0.25, 1)], k.c('black')); k.fill([B(1.15, 0.0, 1), B(0.98, 0.026), B(0.82, 0.042, 1), B(0.8, 0.25, 1), B(1.2, 0.25, 1)], k.c('white')); k.line([B(0.66, 0.092), B(0.55, 0.1)], k.c('a1'), 0.013, 1, 'butt');
        k.line([B(1.12, 0.0), B(0.98, 0.026), B(0.72, 0.052), B(0.44, 0.106), B(0.2, 0.088), B(-0.15, 0.1)], k.c('trim'), 0.008); k.line([B(0.2, 0.03), B(0.0, 0.012)], k.c('trim'), 0.006); const q = B(0.7, 0.0); k.fill([k.add(q, [-0.012, 0.016]), k.add(q, [0.01, 0.018]), k.add(q, [0.014, -0.006]), k.add(q, [0.0, -0.022]), k.add(q, [-0.012, -0.012])], k.c('black')); k.line([B(-0.02, -0.13), B(-0.05, 0), B(-0.03, 0.12)], k.c('trim'), 0.007); },
      over(k, B) { k.grp([[[B(1.21, -0.06, 1), B(1.22, 0.0), B(1.13, 0.062, 1), B(0.94, 0.068, 1), B(0.98, 0.0), B(0.96, -0.072, 1)], k.c('shirt')]]); k.line([B(1.08, -0.066), B(1.07, 0.0), B(1.02, 0.062)], k.c('a1'), 0.02, 1, 'butt'); k.line([B(1.13, 0.06), B(0.94, 0.066)], k.c('trim'), 0.006); },
      head(k, H) { const p = [H(-0.16, 0.06), H(-0.3, 0.62), H(-0.24, 1.12), H(-0.02, 1.42)]; k.line(p, k.c('black'), 0.022); k.line(p, k.c('a2'), 0.012); const q = H(-0.15, -0.12), el = (a, b) => { const o = []; for (let i = 0; i < 9; i++) o.push(k.add(q, [Math.cos(i * TAU / 9) * a, Math.sin(i * TAU / 9) * b])); return o; }; k.grp([[el(0.036, 0.046), k.c('a2')]]); k.fill(el(0.028, 0.037), k.c('a1')); k.fill(el(0.023, 0.031), k.c('black')); k.line([k.add(q, [0, 0.022]), k.add(q, [0, -0.022])], k.c('a2'), 0.014); } }, // 헤드폰
    // 백시우(주인공): 흰 머리, 노란 V넥·어깨판·옆줄의 검은 대지고 유니폼 12번
    siwoo: { sway: 0, mus: 1.02, sl: 'short', bt: 'shorts', E: 0.58, pad: 1, hr: ['curl', 'tuft', 'short'], ear: 1, cuff: 'a1', collar: 'a1', sideCol: 'a1', num: ['12', 'a1', 1], numB: 1, top: (k, B) => UNI[8](k, B) },
    // 한결: 백시우 유니폼(검정·금)을 뒤집은 짝 유니폼 — 흰 바탕에 같은 금색 깃·어깨판·옆 무늬, 검은 반바지, 번호는 12를 뒤집은 21. 밤색 머리에 길게 날리는 하늘색 머리띠
    hangyeol: { sway: 0, sl: 'short', bt: 'shorts', E: 0.57, pad: 1, tapeW: 1, wrist: 1, hr: ['part', 'flick', 'nape'], tip: [-0.1, -1.1], ear: 1, cuff: 'a1', collar: 'a1', sideCol: 'a1', num: ['21', 'a1', 1], lockAt: [-1.02, 0.5],
      locks: [[[0.02, 0.0], [-0.07, -0.005], [-0.15, -0.06], [-0.22, -0.15], [-0.31, -0.2]], [0.01, 0.024, 0.027, 0.024, 0.014], 'a2', [[0.02, 0.0], [-0.04, -0.05], [-0.09, -0.14], [-0.12, -0.25], [-0.19, -0.33]], [0.01, 0.022, 0.026, 0.023, 0.013], 'a2d'],
      top: (k, B) => UNI[8](k, B),
      head(k, H) { const b = [H(1.03, 0.6), H(0.5, 0.74), H(-0.2, 0.74), H(-0.8, 0.6), H(-1.12, 0.44)]; k.line(b, k.c('line'), 0.041, 1, 'butt'); k.line(b, k.c('a2'), 0.034, 1, 'butt'); k.line(b.map((p) => k.add(p, [0, 0.009])), k.c('a2', 1.18), 0.006, 0.9); const q = H(-1.1, 0.46); k.grp([[[k.add(q, [0.02, 0.03]), k.add(q, [-0.022, 0.024]), k.add(q, [-0.026, -0.018]), k.add(q, [0.016, -0.026])], k.c('a2')]]); // 머리띠와 매듭
        k.grp([[[H(0.62, 1.12), H(0.86, 0.92), H(0.94, 0.56), H(0.83, 0.16, 1), H(0.76, 0.5), H(0.5, 0.94)], k.c('hair', 1.06)], [[H(0.2, 1.16), H(0.48, 0.98), H(0.58, 0.62), H(0.5, 0.3, 1), H(0.36, 0.62), H(0.06, 0.98)], k.c('hair', 1.06)]]);
        for (const l of [[[0.66, 1.02], [0.84, 0.74], [0.84, 0.42]], [[0.26, 1.04], [0.46, 0.78], [0.49, 0.5]]]) k.line(l.map((p) => H(...p)), k.c('hair', 1.4), 0.006, 0.7); } }, // 머리띠 위로 흘러내린 앞머리
    // 각성한 백시우(디자인팀 일러스트 기준): 오른쪽은 검고 왼쪽은 흰 머리, 흰·금 PHANTOM 12번, 검은 목폴라·긴 이너웨어, 손가락 테이프, 옆구리의 금빛 할퀸 무늬
    siwooA: { mus: 1.03, sl: 'short', bt: 'shorts', E: 0.58, pad: 1, under: 'under', fingers: 1, hr: ['curl', 'tuft', 'short'], ear: 1, cuff: 'a1', collar: 'none', hem: 'a1', sideCol: 'a1', num: ['12', 'shirt', 0], numO: 'black', word: ['PHANTOM', 0.69, 0.018, 0.058],
      top(k, B) { k.line([B(1.02, 0.03), B(0.9, 0.0), B(0.79, -0.06), B(0.75, -0.14)], k.c('a1'), 0.007); for (const [t, w, l, z] of [[0.3, -0.1, 0.13, 0.017], [0.2, -0.085, 0.15, 0.02], [0.1, -0.06, 0.13, 0.017], [0.02, 0.03, 0.1, 0.014], [0.12, 0.105, 0.1, 0.013]]) k.fill([B(t + l * 0.5, w - 0.03, 1), B(t + z, w + 0.012), B(t - l * 0.55, w + 0.045, 1), B(t - z, w - 0.004)], k.c('a1')); },
      over(k, B) { const n = [B(1.2, -0.056, 1), B(1.19, 0.0), B(1.145, 0.05, 1), B(1.06, 0.056), B(0.97, 0.062, 1), B(1.0, 0.0), B(1.04, -0.066, 1)]; k.grp([[n, k.c('under')]]); k.inside([n], () => { k.fill([B(1.3, -0.02, 1), B(0.9, -0.02, 1), B(0.9, -0.1, 1), B(1.3, -0.1, 1)], k.c('under', 0.6), 0.7); k.line([B(1.15, -0.06), B(1.14, 0.0), B(1.1, 0.06)], k.c('under', 1.7), 0.005, 0.6); }); // 검은 목폴라
        k.grp([[[B(1.09, -0.07, 1), B(1.02, -0.02), B(0.93, 0.064, 1), B(0.875, 0.07, 1), B(0.93, -0.01), B(1.0, -0.086, 1)], k.c('a1')]]); }, // 금빛 깃
      hairIn(k, H, f) { const d = f > 0 ? [H(-1.7, 1.8, 1), H(0.06, 1.8, 1), H(0.1, 1.3), H(0.26, 0.92), H(0.2, 0.55), H(0.34, 0.14), H(0.3, -0.5, 1), H(-1.7, -1.2, 1)] : [H(0.52, 1.9, 1), H(0.5, 1.2), H(0.66, 0.84), H(0.62, 0.5), H(0.7, -0.4, 1), H(1.6, -0.4, 1), H(1.6, 1.9, 1)]; // 보이는 쪽(오른쪽/왼쪽)에 따라 검은 쪽과 흰 쪽이 바뀜
        k.fill(d, k.c('h2')); const S = f > 0 ? [[[0.2, 1.2], [-0.3, 1.04], [-0.78, 0.66]], [[0.3, 0.7], [-0.2, 0.86], [-0.66, 0.7]], [[-0.24, 0.6], [-0.62, 0.42], [-0.98, 0.1]]] : [[[0.98, 0.5], [0.86, 0.8], [0.68, 1.0]]]; for (const l of S) k.line(l.map((q) => H(...q)), k.c('h2', 2.6), 0.007, 0.75);
        if (f > 0) for (const l of [[[0.02, 1.36], [-0.2, 1.16], [-0.42, 0.82]], [[0.16, 0.86], [0.02, 0.6], [0.02, 0.24]]]) k.line(l.map((q) => H(...q)), k.c('hair'), 0.008, 0.9); } }, // 검은 머리에 섞인 흰 가닥
  };
  // 서사라 세터(디자인팀 사복 일러스트 기준): 체형·관성·다리·신발은 윙스파이커(sara) 그대로, 겉만 다름
  // 풀어 내린 긴 흑발 + 옆머리 땋기와 하늘색 끈·리본 귀걸이, 흰색에서 하늘색으로 번지는 털 케이프 + 남색 리본, 라벤더색 넓은 소매, 끈으로 조인 남색 허리 벨트, 흰 격자 무늬 밑단의 긴 하늘색 치마
  { const S = CAST.sara;
    const furry = (k, pts, z, far) => { const o = [], sh = []; pts.forEach((p, i) => { const r = z * (i % 2 ? 1 : 0.86), c = []; for (let a = 0; a < 6; a++) c.push(k.add(p, [Math.cos(a * TAU / 6 + i) * r, Math.sin(a * TAU / 6 + i) * r])); o.push([c, k.c(far ? 'furS' : 'fur')]); sh.push(c); }); // 몽글몽글한 털: 겹친 동그라미를 한 덩어리로
      k.grp(o); if (!far && k.m > 40) pts.forEach((p, i) => { k.inside([sh[i]], () => k.fill([[-1, -0.35, 1], [0, -0.6], [1, -0.3, 1], [1, -1.2, 1], [-1, -1.2, 1]].map(([x, y, q]) => [p[0] + x * z * 1.2, p[1] + y * z, q]), k.c('furS'), 0.75)); }); };
    const along = (f, n) => { const o = []; for (let i = 0; i <= n; i++) o.push(f(i / n)); return o; };
    const bez = (a, b, c) => (v) => [0, 1].map((i) => (1 - v) * (1 - v) * a[i] + 2 * v * (1 - v) * b[i] + v * v * c[i]);
    CAST.saraS = { ...S, fill: [[0, 'blouse'], [1, 'blouse']], slCol: 'blouse', swayTop: 0, top: () => {},
      arm(k, U, D, far) { const { c, fill, line, grp, inside, grad, add } = k, ud = k.unit(k.sub(U(1, 0), U(0, 0))), q = far ? 0.82 : 1, fw = k.fl(150, far ? 1 : 0) * clamp(Math.abs(k.wx) * 0.05, 0, 0.01);
        // 넓은 블라우스 소매: 손목 쪽으로 갈수록 통이 넓어졌다가 끝에서 모임
        const s1 = [U(0.12, 0.03), U(0.2, 0.066), U(0.5, 0.072), U(0.95, 0.072), U(1.08, 0.03), U(1.06, -0.04), U(0.8, -0.078), U(0.4, -0.076), U(0.2, -0.066), U(0.12, -0.03)], s2 = [D(-0.1, 0.05), D(0.2, 0.072), D(0.55, 0.086 + fw), D(0.76, 0.078 + fw), D(0.86, 0.05, 1), D(0.885, 0), D(0.86, -0.05, 1), D(0.74, -0.088 - fw), D(0.45, -0.094 - fw), D(0.15, -0.078), D(-0.08, -0.05), D(-0.14, 0)];
        grp([[s1, c('blouse', q)], [s2, c('blouse', q)]]);
        inside([s1], () => { fill([U(-0.3, -0.02, 1), U(0.5, -0.026), U(1.2, -0.01, 1), U(1.2, -0.2, 1), U(-0.3, -0.2, 1)], c('blouseS', q), 0.7); line([U(0.95, 0.04), U(0.8, 0.0), U(0.6, -0.01)], c('blouseD', q), 0.006, 0.6); });
        inside([s2], () => { fill([D(-0.2, -0.014, 1), D(0.3, -0.03), D(0.7, -0.02), D(1, -0.01, 1), D(1, -0.2, 1), D(-0.2, -0.2, 1)], c('blouseS', q), 0.7);
          fill([D(0.82, 0.03, 1), D(0.5, 0.036), D(0.16, 0.02, 1), D(0.5, 0.016)], c('blouseS', q), 0.7); line([D(0.84, -0.03), D(0.6, -0.04), D(0.25, -0.03)], c('blouseD', q), 0.006, 0.6); line([D(0.03, 0.04), D(0.1, 0.0), D(0.06, -0.05)], c('blouseD', q), 0.006, 0.6); line([D(0.79, 0.1), D(0.81, 0), D(0.78, -0.1)], c('blouseD', q), 0.006, 0.7); });
        // 케이프 어깨 자락: 팔을 내리면 팔꿈치 위까지 덮고, 팔을 들면 어깨 쪽으로 흘러내려 짧아짐
        const up = clamp(ud[1] * 1.3 + 0.55, 0, 1), e = lerp(0.68, 0.36, up), z = lerp(0.118, 0.092, up), hem = bez(U(e - 0.02, z), U(e + 0.16, 0), U(e - 0.02, -z)), cp = [U(-0.19, 0.0), U(-0.13, 0.05), U(0.02, 0.076), U(0.2, 0.09), ...along(hem, 4).map((p, i) => (i % 4 ? p : [...p, 1])), U(0.2, -0.094), U(0.02, -0.078), U(-0.13, -0.05)];
        grp([[cp, grad(U(-0.15, 0), U(e + 0.06, 0), [[0, c('cape', q)], [0.45, c('capeM', q)], [1, c('capeB', q)]])]]);
        inside([cp], () => { fill([U(-0.3, -0.03, 1), U(0.2, -0.032), U(1, -0.05, 1), U(1, -0.3, 1), U(-0.3, -0.3, 1)], c('capeS', q), 0.45); line([U(0.02, 0.03), U(0.3, 0.036), U(e, 0.05)], c('capeS', q), 0.007, 0.55); line(along(hem, 6).map((p) => add(p, ud, -0.045)), c('cape'), 0.008, 0.95); });
        furry(k, along(hem, far ? 7 : 9), 0.024, far); },
      over(k, B) { const { c, fill, line, grp, inside, grad, mix, add, sub, LF, LB, sf, wx, wy } = k, hip = B(0, 0);
        // ---- 긴 치마: 두 무릎을 감싸고 종아리 중간까지. 자락은 관성으로 늦게 따라옴 ----
        const sk = sf ? sf('skirt', hip, 1.9, 0.3, 2.4, 0.5, 0.1) : [0, 0], dx = clamp(wx * 0.4 + sk[0], -0.14, 0.1), lift = clamp(wy * 0.35 + sk[1] * 0.8, -0.03, 0.13), kF = LF.k[0] > LB.k[0] ? LF.k : LB.k, kB = LF.k[0] > LB.k[0] ? LB.k : LF.k;
        const y = Math.max(0.13, Math.min(hip[1] - 0.36, Math.min(kF[1], kB[1]) - 0.15, hip[1] - 0.1) + lift), hF0 = [Math.max(hip[0] + 0.25, kF[0] + 0.1) + dx, y + 0.012], hB0 = [Math.min(hip[0] - 0.24, kB[0] - 0.13) + dx * 1.3, y + 0.012 + Math.max(0, -dx) * 0.35];
        const lie = clamp((0.56 - hip[1]) / 0.2, 0, 1) * clamp(Math.abs(B.u[0]) * 3 - 1.6, 0, 1), lk = mix(LF.k, LB.k, 0.5), lc = mix(lk, mix(LF.a, LB.a, 0.5), 0.72), hF = mix(hF0, add(lc, B.n, 0.13), lie), hB = mix(hB0, add(lc, B.n, -0.16), lie); // lie: 엎드리면 치마가 다리를 따라 누움
        // 다리가 옆선을 뚫지 않게: 허벅지~종아리 중간까지의 점(legP)을 모두 안쪽에 두도록 옆선과 밑단을 바깥으로 밀어냄. 그 아래 종아리·발은 밑단으로만 나옴
        const legP = (s1) => [LF, LB].flatMap((L) => [...[0.3, 0.5, 0.7, 0.85, 1].map((v) => mix(L.h, L.k, v)), ...[0.15, 0.3, 0.45, 0.6].filter((v) => v <= s1).map((v) => mix(L.k, L.a, v))]), calf = (L, sg) => { const u = k.unit(sub(L.a, L.k)); return add(mix(L.k, L.a, 0.55), [-u[1], u[0]], sg * 0.1); };
        const far = (h, sg) => { const q = [calf(LF, sg), calf(LB, sg)], a = (q[0][0] - q[1][0]) * sg > 0 ? q[0] : q[1]; return mix(h, a, clamp(((a[0] - h[0]) * sg + 0.1) / 0.14, 0, 1) * (1 - lie)); }; // 접거나 뻗은 종아리가 밑단 끝보다 멀리 나가면 밑단이 그 종아리를 덮으며 따라감
        const w0 = B(0.2, 0.084), w1 = B(0.2, -0.088), hf = far(hF, 1), hb = far(hB, -1);
        const wrap = (a, b, sg, pts, r, bow) => { const d = sub(b, a), L = k.len(d), u = [d[0] / L, d[1] / L], n = [-u[1] * sg, u[0] * sg], T = []; for (const q of pts) { const e = sub(q, a), s = (e[0] * u[0] + e[1] * u[1]) / L, h = e[0] * n[0] + e[1] * n[1] + r; if (s > 0.02 && s < 0.98 && h > 0) T.push([clamp(s, 0.1, 0.9), h]); }
          const N = 16, o = []; for (let i = 0; i <= N; i++) { const s = i / N; let h = bow * 4 * s * (1 - s); for (const [c0, z] of T) h = Math.max(h, z * Math.min(1, s / c0, (1 - s) / (1 - c0))); o.push(h); }
          const g = o.map((h, i) => (i && i < N ? Math.max(h, (o[i - 1] + h * 2 + o[i + 1]) / 4) : 0)); return (v) => { const x = clamp(v, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)), h = lerp(g[i], g[i + 1], x - i); return add(add(a, d, v), n, h); }; }; // 두 점을 잇는 선을 pts가 모두 안쪽에 들도록 부풀림
        const eF = wrap(w0, hf, 1, legP(0.6), 0.085, 0.02), eB = wrap(w1, hb, -1, legP(0.6), 0.085, 0.025), hm = wrap(hb, hf, -1, legP(0.3), 0.12, 0.03);
        const P = (u, v) => { const a = mix(eB(v), eF(v), u), q = hm(u), l = mix(hb, hf, u), b = v * v * v; return [a[0] + (q[0] - l[0]) * b, Math.max(0.05, a[1] + (q[1] - l[1]) * b + Math.sin(Math.PI * u) * (Math.sin(u * 15 + 0.6) * 0.011 + k.fl(190, u * 5) * clamp(Math.abs(wx), 0, 0.2) * 0.05) * b)]; }; // u: 뒤 0 → 앞 1, v: 허리 0 → 밑단 1
        const V = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], out = [[...P(1, 0), 1], ...V.slice(1).map((v) => P(1, v)), [...P(1, 1), 1], ...along((u) => P(1 - u, 1), 14).slice(1, 14), [...P(0, 1), 1], ...V.slice(1).reverse().map((v) => P(0, v)), [...P(0, 0), 1]];
        const cover = [LF, LB].flatMap((L) => { const T = k.bone(L.h, L.k), N = k.bone(L.k, L.a); return [[T(0.05, 0.06), T(0.3, 0.094), T(0.8, 0.078), T(1.08, 0.078), T(1.18, 0), T(1.08, -0.078), T(0.8, -0.072), T(0.3, -0.1), T(0.05, -0.07)], [N(-0.14, 0.06), N(0.05, 0.08), N(0.35, 0.072, 1), N(0.35, -0.074, 1), N(0.05, -0.076), N(-0.14, -0.05)]]; }), sg = grad(B(0.15, 0), mix([hip[0], Math.min(y, hf[1])], lc, lie), [[0, c('skT')], [0.16, c('skT')], [0.4, c('skM')], [0.62, c('skB')], [1, c('skB')]]); // 다이빙처럼 무릎이 허리 위로 오는 순간에도 맨다리가 보이지 않게 허벅지·무릎을 치마 천으로 먼저 덮음
        grp([...cover.map((q) => [q, sg]), [out, sg]]);
        inside([out], () => { const pl = (u0, u1, v0, col, al) => fill([[...P((u0 + u1) / 2, v0), 1], P(lerp(u0, u1, 0.1), 0.6), [...P(u0, 1.06), 1], [...P(u1, 1.06), 1], P(lerp(u0, u1, 0.9), 0.6)], c(col), al); // 허리에서 밑단으로 퍼지는 주름
          fill([[...P(-0.1, 0), 1], [...P(0.3, 0), 1], P(0.24, 0.5), [...P(0.2, 1.1), 1], [...P(-0.2, 1.1), 1]], c('skS'), 0.42); pl(0.3, 0.42, 0.1, 'skS', 0.5); pl(0.56, 0.64, 0.22, 'skS', 0.42); pl(0.78, 0.84, 0.3, 'skS', 0.34); pl(0.44, 0.5, 0.3, 'skHi', 0.5); pl(0.68, 0.74, 0.35, 'skHi', 0.5); pl(0.9, 0.95, 0.3, 'skHi', 0.45);
          for (const [v, w] of [[0.79, 0.008], [0.815, 0.004], [0.955, 0.008]]) line(along((u) => P(u, v), 12), c('hem'), w, 0.95); // 밑단 무늬: 흰 띠 + 격자 + 작은 방울
          if (k.m > 45) { const n = 9; for (let i = -1; i <= n; i++) { line([P(i / n, 0.815), P((i + 1) / n, 0.955)], c('hem'), 0.0045, 0.9); line([P((i + 1) / n, 0.815), P(i / n, 0.955)], c('hem'), 0.0045, 0.9); } for (let i = 0; i <= 18; i++) k.dot(P(i / 18, 0.765), i % 3 ? 0.0035 : 0.0075, c('hem'), 0.95, 0.4); } });
        // ---- 허리 벨트와 앞쪽 끈 ----
        const bl = [B(0.43, 0.088, 1), B(0.33, 0.082), B(0.15, 0.094, 1), B(0.13, 0), B(0.15, -0.097, 1), B(0.3, -0.084), B(0.43, -0.086, 1), B(0.42, 0)]; grp([[bl, grad(B(0.3, 0.09), B(0.3, -0.09), [[0, c('belt')], [0.5, c('belt')], [1, c('beltD')]])]]);
        inside([bl], () => { for (const w of [-0.045, -0.012]) line([B(0.5, w), B(0.3, w * 0.95), B(0.1, w * 1.05)], c('beltD'), 0.006, 0.9); line([B(0.4, 0.1), B(0.39, 0), B(0.4, -0.1)], c('beltHi'), 0.005, 0.7); for (const t of [0.24, 0.34]) k.dot(B(t, -0.06), 0.006, c('lace')); });
        for (let i = 0; i < 3; i++) { const t = 0.385 - i * 0.07; line([B(t, 0.02), B(t - 0.07, 0.076)], c('lace'), 0.0065); line([B(t, 0.076), B(t - 0.07, 0.02)], c('laceD'), 0.0065); }
        const kn = B(0.165, 0.05), sw = clamp(wx * 0.35, -0.08, 0.05) + k.fl(260) * 0.006; for (const [x, l] of [[0.012, 0.13], [-0.014, 0.1]]) line([kn, add(kn, [x + sw * 0.3, -l * 0.5]), add(kn, [x * 1.5 + sw, -l])], c('lace'), 0.0075); for (const s of [1, -1]) line([kn, add(kn, [s * 0.03, 0.006]), add(kn, [s * 0.043 + sw * 0.2, -0.03]), add(kn, [s * 0.02, -0.026]), kn], c('lace'), 0.007);
        // ---- 케이프 몸통: 목에서 갈비뼈 아래까지 종 모양 ----
        const fl = clamp(-wx, 0, 0.3) * 0.16, bo = k.bo, q0 = add(B(0.5, 0.155), bo, 0.7), q1 = B(0.5 + fl * 0.5, -0.145 - fl), hem = bez(q0, B(0.36, 0.0), q1), cp = [B(1.06, 0.036), add(B(0.88, 0.096), bo, 0.3), add(B(0.7, 0.142), bo), [...q0, 1], ...along(hem, 6).slice(1, 6), [...q1, 1], B(0.72, -0.128 - fl * 0.5), B(0.92, -0.096), B(1.07, -0.046)];
        grp([[cp, grad(B(1, 0), B(0.44, 0), [[0, c('cape')], [0.4, c('cape')], [0.68, c('capeM')], [1, c('capeB')]])]]);
        inside([cp], () => { fill([B(1.1, -0.045, 1), B(0.75, -0.06), B(0.3, -0.05, 1), B(0.3, -0.3, 1), B(1.1, -0.3, 1)], c('capeS'), 0.4); fill([add(B(0.66, 0.16, 1), bo), B(0.58, 0.07), [...B(0.44, 0.03), 1], [...B(0.4, 0.2), 1]], c('capeS'), 0.28);
          line([B(0.92, 0.07), add(B(0.7, 0.1), bo, 0.8), add(B(0.44, 0.092), bo, 0.7)], c('bow'), 0.0055, 0.9); line(along(hem, 8).map((p) => add(p, B.u, 0.045)), c('cape'), 0.008, 0.95); }); // 앞 여밈선 · 밑단 흰 줄
        furry(k, along(hem, 13), 0.025);
        // ---- 털 깃 + 블라우스 깃 ----
        const co = [B(1.1, -0.052, 1), B(1.08, 0.0), B(1.03, 0.048, 1), B(0.9, 0.085), [...add(B(0.79, 0.1), bo, 0.6), 1], B(0.85, 0.02), B(0.84, -0.06), [...B(0.87, -0.118), 1], B(1.0, -0.09)], rim = [[0.79, 0.1], [0.815, 0.065], [0.84, 0.03], [0.85, -0.01], [0.845, -0.05], [0.855, -0.09], [0.885, -0.115]].map((p) => B(...p)); furry(k, rim, 0.015); grp([[co, c('fur')]]); k.inside([co], () => fill([B(1.2, -0.03, 1), B(0.95, -0.02), B(0.7, 0.0, 1), B(0.7, -0.2, 1), B(1.2, -0.2, 1)], c('furS'), 0.28)); for (const p of rim) k.dot(p, 0.013, c('fur'));
        const nk = [B(1.15, -0.05, 1), B(1.09, 0.0), B(1.05, 0.05, 1), B(0.99, 0.06, 1), B(1.03, 0.0), B(1.08, -0.056, 1)]; grp([[nk, c('blouse')]]); },
      // ---- 풀어 내린 긴 머리: 끝이 갈라지는 네 다발 ----
      tail(k, H) { const { add, line, grp, grad, c } = k, at = H(-0.42, 0.3), K = hairKit(k, at), q0 = K.chain('t', 1.25, 3.0, 0.75, 0.42), qb = K.also(q0, K.chain('u', 1.0, 2.6, 0.75, 0.42), 0.5), qd = K.also(q0, K.chain('v', 1.6, 3.6, 0.75, 0.36), 0.5);
        const path = (off, l, Q) => { const rest = K.fine([[0.03, 0.02], [-0.02, -0.08], [-0.05, -0.2], [-0.065, -0.36], [-0.1, -0.54], [-0.1, -0.7], [-0.17, -0.86]].map(([x, y], i) => add(at, [x + off * (0.3 + i * 0.2), y * l]))), n = rest.length - 1, p = rest.map((q, i) => K.low(add(q, K.blow(i / n * 1.05, Q)))); return Q ? K.bend(p, rest) : p; };
        const pA = path(0, 1, q0), pB = path(-0.045, 0.9, qb), pC = path(0.055, 0.84, qd), pD = path(-0.08, 0.72, qb), w = (a) => K.fine(a), g = grad(at, add(at, [-0.12, -0.8]), [[0, c('hair')], [0.55, c('hair')], [0.8, c('hairD')], [1, c('hairB')]]);
        grp([[K.strand(pD, w([0.03, 0.034, 0.032, 0.028, 0.022, 0.014, 0])), c('hairD')], [K.strand(pB, w([0.05, 0.062, 0.064, 0.058, 0.046, 0.028, 0])), c('hairD')], [K.strand(pC, w([0.06, 0.07, 0.068, 0.058, 0.044, 0.024, 0])), g], [K.strand(pA, w([0.065, 0.082, 0.086, 0.08, 0.064, 0.038, 0])), g]]);
        for (const [Q, o, col, al, a, b] of [[pA, 0.024, 'hairHi', 0.5, 1, 9], [pA, -0.02, 'hairD', 0.85, 1, 11], [pC, 0.01, 'hairD', 0.8, 2, 10], [pB, 0.0, 'hairB', 0.7, 3, 11]]) line(Q.slice(a, b).map((p) => add(p, [o, 0])), c(col), 0.008, al); },
      hd: { ...S.hd, cut: [[-0.42, -0.9, 1], [-0.84, -0.6], [-1.08, 0.1], [-1.0, 0.76], [-0.5, 1.24], [0.16, 1.36], [0.74, 1.14], [1.05, 0.66], [1.1, 0.24], [1.02, -0.16, 3], [0.97, 0.12], [0.9, 0.24, 1], [0.84, 0.0], [0.76, -0.1, 3], [0.72, 0.14], [0.64, 0.3, 1], [0.56, 0.34], [0.5, 0.1], [0.38, -0.22], [0.24, -0.62, 3], [0.14, -0.3], [0.0, 0.0], [-0.18, -0.1], [-0.3, -0.5]] }, // 한쪽으로 넘긴 앞머리 + 뺨 옆 머리
      hairIn(k, H) { const { fill, line, c } = k;
        fill([H(0.06, 0.1), H(-0.3, 0.3), H(-1.3, 0.36, 1), H(-1.3, -1.1, 1), H(-0.3, -1.1, 1), H(-0.1, -0.3)], c('hairD'), 0.55); // 귀 뒤는 어둡게
        for (const l of [[[0.98, 0.3], [0.78, 0.84], [0.34, 1.16]], [[0.74, 0.2], [0.6, 0.74], [0.24, 1.12]], [[0.4, 0.0], [0.36, 0.6], [0.14, 1.1]], [[0.1, 1.14], [-0.5, 0.8], [-0.82, 0.0]], [[0.04, 0.9], [-0.44, 0.5], [-0.62, -0.5]]]) line(l.map((q) => H(...q)), c('hairD'), 0.0065, 0.75);
        fill([H(0.92, 0.6), H(0.62, 0.78), H(0.2, 0.88), H(-0.4, 0.86), H(-0.34, 0.99), H(0.22, 1.05), H(0.7, 0.92)], c('hairHi'), 0.5); },
      head(k, H) { const { add, mix, line, grp, grad, sf, fl, wx, wy, c } = k;
        // 옆머리 땋기 + 하늘색 끈
        const br = bez(H(0.2, 0.84), H(-0.14, 0.62), H(-0.28, 0.04)), n = 6; grp(along(br, n).map((p, i) => { const o = i % 2 ? 0.006 : -0.006; return [[add(p, [-0.019 + o, 0.003]), add(p, [o, 0.014]), add(p, [0.019 + o, 0.003]), add(p, [o, -0.013])], c(i % 2 ? 'hair' : 'hairT')]; }));
        for (const v of [0.12, 0.42, 0.72]) { const p = br(v); line([add(p, [-0.017, -0.006]), add(p, [0.018, 0.008])], c('rib'), 0.0095); line([add(p, [-0.012, 0.01]), add(p, [0.014, -0.007])], c('ribHi'), 0.005); }
        // 하늘색 리본 귀걸이
        const e = H(-0.14, -0.36), es = (sf ? sf('ear', e, 3, 0.25, 3, 0.5, 0.05) : [0, 0])[0] + fl(300) * 0.004; for (const [x, l, n2] of [[-0.02, 0.07, 'ribD'], [0.008, 0.095, 'rib']]) { const q = add(e, [x + es, -l]); grp([[[[...add(e, [-0.004, 0]), 1], [...add(e, [0.004, 0]), 1], [...add(q, [0.011, 0.005]), 1], [...add(q, [-0.008, -0.004]), 1]], c(n2)]]); }
        // 어깨 앞으로 흘러내린 한 다발
        const K = hairKit(k), a = H(0.1, -0.1), lk = sf ? sf('lock', a, 2.2, 0.24, 4, 0.5, 0.09) : null, w = lk ? lk[0] : clamp(wx * 0.4, -0.08, 0.06), wl = lk ? lk[1] * 1.6 : wy;
        grp([[K.strand([a, add(a, [-0.008, -0.08]), add(a, [0.012 + w * 0.4, -0.17]), add(a, [0.016 + w * 0.8, -0.26 + wl * 0.3]), add(a, [-0.012 + w * 1.2, -0.35 + wl * 0.5])], [0.012, 0.018, 0.017, 0.012, 0]), grad(a, add(a, [0, -0.32]), [[0, c('hair')], [1, c('hairD')]])]]); line([add(a, [0.002, -0.05]), add(a, [0.004, -0.13]), add(a, [0.014 + w * 0.5, -0.22])], c('hairHi'), 0.005, 0.5);
        // 목 앞의 큰 남색 리본(끝단은 하늘색)
        const b = add(k.B(0.87, 0.112), k.bo, 0.5), s = clamp(wx * 0.5, -0.1, 0.05) + fl(230) * 0.006;
        for (const [x, l, z] of [[-0.034, 0.105, 0.019], [0.02, 0.12, 0.021]]) { const t = add(b, [x + s, -l]), sh = [[...add(b, [-0.006, 0]), 1], [...add(b, [0.008, 0]), 1], [...add(t, [z, 0.008]), 1], [...add(t, [-z, -0.006]), 1]]; grp([[sh, c(x < 0 ? 'bowD' : 'bow')]]); line([add(t, [z * 0.8, 0.013]), add(t, [-z * 0.8, 0.001])], c('rib'), 0.009, 1, 'butt'); }
        for (const d of [-1, 1]) { const lp = [b, add(b, [d * 0.03, 0.03]), [...add(b, [d * 0.068, 0.034]), 1], add(b, [d * 0.072, 0.0]), [...add(b, [d * 0.056, -0.03]), 1], add(b, [d * 0.026, -0.016])]; grp([[lp, c('bow')]]); k.inside([lp], () => k.fill([b, add(b, [d * 0.045, 0.004]), [...add(b, [d * 0.08, -0.004]), 1], [...add(b, [d * 0.06, -0.05]), 1]], c('bowD'), 0.7)); line([add(b, [d * 0.02, 0.014]), add(b, [d * 0.05, 0.022])], c('bowHi'), 0.006, 0.8); }
        grp([[[add(b, [-0.014, 0.014]), add(b, [0.014, 0.014]), add(b, [0.013, -0.015]), add(b, [-0.013, -0.015])], c('bow')]]); } };
  }
  // 팀 유니폼 무늬(S- 아래 선수): 같은 팀은 같은 무늬·색. shirt = 바탕, a1 = 두 번째 색, trim = 줄
  const UNI = [
    (k, B) => { k.line([B(0.74, -0.05), B(0.4, -0.04), B(-0.2, -0.044)], k.c('a1'), 0.018, 1, 'butt'); }, // 0 옆줄
    (k, B) => { k.fill([B(0.86, -0.034, 1), B(0.4, -0.03), B(-0.2, -0.01, 1), B(-0.2, -0.25, 1), B(0.86, -0.25, 1)], k.c('a1')); k.line([B(0.86, -0.034), B(0.4, -0.03), B(-0.2, -0.01)], k.c('trim'), 0.008); }, // 1 옆판
    (k, B) => { k.fill([B(1.25, 0.03, 1), B(0.98, 0.024), B(0.64, -0.06, 1), B(0.64, -0.25, 1), B(1.25, -0.25, 1)], k.c('a1')); }, // 2 래글런
    (k, B) => { k.fill([B(0.72, -0.25, 1), B(0.72, 0.25, 1), B(0.56, 0.25, 1), B(0.56, -0.25, 1)], k.c('a1')); for (const t of [0.75, 0.53]) k.line([B(t, -0.2), B(t, 0.2)], k.c('trim'), 0.009, 1, 'butt'); }, // 3 가슴 띠
    (k, B) => { k.line([B(1.0, -0.12), B(0.56, 0.0), B(0.16, 0.15)], k.c('a1'), 0.05, 1, 'butt'); k.line([B(0.9, -0.13), B(0.46, -0.01), B(0.06, 0.14)], k.c('trim'), 0.01, 1, 'butt'); }, // 4 사선 띠
    (k, B) => { k.fill([B(1.25, -0.25, 1), B(1.25, 0.25, 1), B(-0.3, 0.25, 1), B(-0.3, -0.25, 1)], k.grad(B(0.6, 0), B(0.02, 0), [[0, k.c('shirt')], [1, k.c('a1')]])); }, // 5 그라데이션
    (k, B) => { for (const w of [-0.075, -0.04, -0.005, 0.03, 0.065, 0.1]) k.line([B(1.1, w), B(0.5, w), B(-0.2, w)], k.c('a1'), 0.009, 1, 'butt'); }, // 6 세로 줄무늬
    (k, B) => { k.fill([B(1.25, -0.25, 1), B(1.25, 0.25, 1), B(0.62, 0.25, 1), B(0.78, 0.04, 1), B(0.66, -0.25, 1)], k.c('a1')); k.line([B(0.62, 0.2), B(0.78, 0.04, 1), B(0.66, -0.2)].map((q) => q), k.c('trim'), 0.01, 1, 'butt'); }, // 7 어깨판
    (k, B) => { k.fill([B(1.25, -0.02, 1), B(0.96, 0.0), B(0.74, -0.06, 1), B(0.8, -0.25, 1), B(1.25, -0.25, 1)], k.c('a1')); k.fill([B(0.24, -0.25, 1), B(0.22, -0.09, 1), B(-0.02, -0.03), B(-0.25, 0.03, 1), B(-0.25, -0.25, 1)], k.c('a1')); }, // 8 대지고
  ];
  Object.assign(CUTS, {
    buzz: [[0.1, -0.12, 1], [0.18, 0.36], [0.5, 0.6], [0.86, 0.58, 1], [0.98, 0.76]], buzzT: [[0.78, 1.02], [0.2, 1.17], [-0.4, 1.1], [-0.82, 0.82]], buzzB: [[-0.99, 0.4], [-0.93, 0.0], [-0.66, -0.36, 1], [-0.32, -0.2], [-0.28, 0.06], [-0.1, 0.1]],
    mohawk: [[0.96, 1.22, 2], [0.72, 1.2], [0.54, 1.68, 2], [0.32, 1.3], [0.0, 1.78, 2], [-0.14, 1.34], [-0.54, 1.62, 2], [-0.56, 1.2], [-1.04, 1.22, 2], [-0.88, 0.76]],
  });
  const HSTY = { messy: ['curl', 'tuft', 'spikyB'], short: ['part', 'smooth', 'short'], swept: ['back', 'tuft', 'short'], spiky: ['curl', 'spiky', 'spikyB'], curly: ['curl', 'tuft', 'short'], side: ['part', 'tuft', 'short'], buzz: ['buzz', 'buzzT', 'buzzB'], mohawk: ['buzz', 'mohawk', 'buzzB'], bob: ['bangs', 'smooth', 'bob'], pony: ['part', 'smooth', 'tied'], bun: ['part', 'smooth', 'tied'], twin: ['bangs', 'smooth', 'tied'], long: ['bangs', 'smooth', 'bob'] };
  const LOCK2 = { pony: [[-0.86, 0.6], [[[0, 0], [-0.06, 0.03], [-0.12, -0.04], [-0.13, -0.16], [-0.1, -0.28]], [0.022, 0.038, 0.042, 0.032, 0], 'hair']], twin: [[-0.7, 0.1], [[[0, 0], [-0.06, 0.0], [-0.1, -0.09], [-0.09, -0.2], [-0.12, -0.3]], [0.018, 0.034, 0.038, 0.026, 0], 'hair', [[0.05, 0.0], [0.0, -0.03], [-0.03, -0.12], [-0.02, -0.25]], [0.016, 0.028, 0.026, 0], 'hair']], long: [[-0.45, 0.2], [[[-0.02, -0.02], [-0.08, -0.12], [-0.1, -0.26], [-0.12, -0.42]], [0.046, 0.054, 0.042, 0], 'hair', [[0.05, -0.08], [0.0, -0.2], [-0.03, -0.36]], [0.036, 0.034, 0], 'hair']] };
  const genC = {};
  function castOf(X) { // 전용 CAST가 없으면(S- 아래) 머리 모양 + 팀 무늬 + 소품 번호(g)로 만듦
    if (X.fk) return FITS[X.fk]; if (X.rig !== 'gen') return CAST[X.rig]; const G = X.g; if (genC[G.id]) return genC[G.id];
    const st = X.hair[0], L = LOCK2[st], fem = FEMALE.has(G.id), a = G.acc;
    return genC[G.id] = { fem: fem ? 1 : 0, mus: fem ? 1 : [1, 1.07, 0.97][G.role], sl: G.sl, bt: 'shorts', E: fem ? 0.46 : 0.56, pad: G.pad, hr: HSTY[st] || HSTY.short, ear: 1, cuff: G.pat === 6 ? 'a1' : 'trim', slCol: G.pat === 2 || G.pat === 7 ? 'a1' : 'shirt', collar: 'trim', sLine: 'trim', num: [String(G.num), 'num', 0],
      wrist: a === 1 || G.wr ? 1 : 0, guard: a === 2 || G.gd ? 2 : 0, tape: a === 3 && G.sl === 'none' ? 1 : 0, tapeW: a === 4 ? 1 : 0, tieAt: L && st !== 'long' ? L[0] : null, lockAt: L ? L[0] : null, locks: L ? L[1] : null, top: UNI[G.pat],
      head(k, H) {
        if (st === 'bun') { const q = H(-0.94, 1.0), b = []; for (let i = 0; i < 8; i++) b.push(k.add(q, [Math.cos(i * TAU / 8) * 0.044, Math.sin(i * TAU / 8) * 0.042])); k.grp([[b, k.c('hair')]]); k.line([k.add(q, [0.024, 0.014]), k.add(q, [-0.006, 0.026]), k.add(q, [-0.026, 0.0])], k.c('hair', 1.3), 0.006); }
        if (a === 5 || G.bd) k.line([H(1.08, 0.5), H(0.5, 0.66), H(-0.2, 0.6), H(-1.0, 0.34)], k.c('band'), 0.026, 1, 'butt'); // 머리띠
        if (a === 6) { k.line([H(-0.12, -0.36), H(-0.08, -0.45), H(-0.16, -0.48)], k.c('gold'), 0.007); }
        if (a === 7) { const q = H(0.72, -0.04), g = [H(0.5, 0.08), H(0.92, 0.08), H(0.9, -0.16), H(0.56, -0.18)].map((p) => [p[0], p[1], 1]); k.fill(g, k.c('white'), 0.55); k.line([...g, g[0]], k.c('black'), 0.006); k.line([H(0.5, 0.02), H(-0.12, 0.05)], k.c('black'), 0.005); } // 안경
        if (a === 8 && !fem) { k.line([H(0.88, -0.74), H(0.76, -0.87), H(0.5, -0.8)], k.c('hair', 0.9), 0.012, 0.8); } // 짧은 턱수염
      } };
  }
  // ===== 옷 갈아입히기: 얼굴·머리·몸은 그대로 두고 옷만 바꿈 =====
  // uni = 대지고 유니폼(백시우와 같은 옷, 등번호는 각자) · cas = 사복 · seo = 서명고 유니폼(한결과 같은 옷, 회상 속 백시우)
  const DAEJI = [58, 0, 1, 2, 3, 4, 5], UNUM = { 2: 2 }; // 옷을 통일할 대지고 7명(서사라는 자기 옷 그대로) · 대본에서 정해진 등번호(윤태오 2번)
  const FITS = {}, KEEP = ['fem', 'mus', 'hr', 'tieAt', 'lockAt', 'tip', 'ear', 'bust', 'cap', 'curlM', 'pom', 'longLock', 'hairIn', 'wide', 'hd', 'tone', 'tail', 'noEar', 'aura', 'sway'], UNIPAL = ['shirt', 'a1', 'trim', 'bot', 'pad', 'shoe', 'sole', 'mark', 'sock'];
  const tee = (n) => (k, B) => { if (n) k.line([B(0.6, -0.2), B(0.6, 0.2)], k.c(n), 0.045, 1, 'butt'); };
  const hoodie = { sl: 'long', bt: 'pants', pad: 0, collar: 'shirt', hem: 'a1', cuffs: 'a1', top(k, B) { k.line([B(1.0, 0.02), B(0.86, 0.05), B(0.74, 0.056)], k.c('white'), 0.007); k.fill([B(0.34, 0.03, 1), B(0.34, 0.2, 1), B(0.04, 0.2, 1), B(0.08, 0.0, 1)], k.c('shirt', 0.86)); } }; // 후드티: 끈 + 앞주머니
  const zipUp = { sl: 'long', bt: 'pants', pad: 0, collar: 'none', jacket: 'jk', lining: 'a1', slCol: 'jk', cuffs: 'a1' }; // 겉옷 + 안에 티
  const CAS = {
    58: [{ ...zipUp }, { shirt: '#f1f1f4', jk: '#39435c', a1: '#8e9bb8', bot: '#4b4a50', shoe: '#f4f4f6', sole: '#c9ccd4', mark: '#8e9bb8' }], // 백시우: 남색 집업 + 흰 티 + 진회색 바지
    0: [{ ...zipUp }, { shirt: '#26262b', jk: '#b23a34', a1: '#f0e6d8', bot: '#2b2c33', shoe: '#2b2b30', sole: '#f0f0f0', mark: '#b23a34' }], // 정강윤: 빨간 야구점퍼 + 검은 티
    1: [{ ...hoodie }, { shirt: '#6e7f58', a1: '#56643f', bot: '#3a3a3e', shoe: '#e9e6de', sole: '#a89f8c', mark: '#6e7f58' }], // 박서진: 올리브 후드티
    2: [{ sl: 'long', bt: 'pants', pad: 0, collar: 'shirt', hem: 'a1', top: tee('') }, { shirt: '#d9cbb2', a1: '#c0ae8f', bot: '#4a3f36', shoe: '#6b5644', sole: '#e8e0d2', mark: '#4a3f36' }], // 윤태오: 베이지 니트 + 갈색 바지
    3: [{ sl: 'short', bt: 'shorts', E: 0.72, pad: 0, collar: 'a1', cuff: 'a1', top: tee('a1') }, { shirt: '#f2c53d', a1: '#ffffff', bot: '#4f6d94', shoe: '#e2574c', sole: '#ffffff', mark: '#ffffff' }], // 최도현: 노란 티 + 청반바지
    4: [{ ...zipUp }, { shirt: '#ffffff', jk: '#e9dcc4', a1: '#c49a6c', bot: '#56688a', shoe: '#ffffff', sole: '#c9b69a', mark: '#c49a6c' }], // 송하린: 크림색 가디건 + 청바지
    5: [{ ...hoodie, bt: 'shorts', E: 0.5 }, { shirt: '#8fd6c0', a1: '#6fbfa6', bot: '#f4f1ea', shoe: '#ffffff', sole: '#8fd6c0', mark: '#6fbfa6' }], // 임유나: 민트 후드티 + 흰 반바지
  };
  const fitC = {};
  function fitLook(L, cid, kind) { // 겉모습 L에 옷(kind)을 입힘
    if (kind === 'uni' && cid === 58) return L; const key = kind + cid, X = L.X; if (!X || !X.pal) return L;
    if (!fitC[key]) {
      const own = !(X.rig === 'gen' || CAST[X.rig]), C0 = own ? {} : castOf(X), cas = kind === 'cas' ? CAS[cid] : null; if (kind === 'cas' && !cas) return L;
      const F = {}, src = V.CHARS[kind === 'seo' ? 133 : 58].look.pal, pal = Object.assign({ hair: '#888888' }, X.pal), o = {}; for (const n of KEEP) if (C0[n] != null) F[n] = C0[n]; if (FEMALE.has(cid)) F.fem = 1; if (!F.hr) F.hr = ['part', 'smooth', 'short']; if (own) F.own = X.rig;
      for (const n of UNIPAL) if (X.pal[n]) { o[n] = 'o_' + n; pal['o_' + n] = X.pal[n]; } // 머리 장식은 원래 색으로(야마데라는 후드를 벗음)
      const ren = (n) => o[n] || n; if (C0.locks) F.locks = C0.locks.map((v) => (typeof v === 'string' ? ren(v) : v));
      if (C0.head && X.rig !== 'yama') F.head = (k, H) => C0.head(Object.assign({}, k, { c: (n, q) => k.c(ren(n), q) }), H); if (C0.hairIn) F.hairIn = (k, H, f) => C0.hairIn(Object.assign({}, k, { c: (n, q) => k.c(ren(n), q) }), H, f); if (C0.cap) pal.a1cap = X.pal.a1;
      if (cas) { Object.assign(F, cas[0]); Object.assign(pal, cas[1], { trim: cas[1].a1, sock: '#f6f5f8', pad: '#2a2a30' }); if (F.fem && F.E && F.bt === 'shorts') F.E = Math.min(F.E, 0.5); }
      else { const num = kind === 'seo' ? 12 : UNUM[cid] || L.num || 1; Object.assign(F, { sl: 'short', bt: 'shorts', E: F.fem ? 0.48 : 0.58, pad: 1, cuff: 'a1', collar: 'a1', sideCol: 'a1', num: [String(num), 'a1', 1], numB: 1, top: UNI[8] }); for (const n of UNIPAL) if (src[n]) pal[n] = src[n]; }
      if (!pal.white) pal.white = '#f6f5f8'; if (!pal.black) pal.black = '#17161b'; FITS[key] = F; fitC[key] = { X: { rig: X.rig, hair: X.hair, fk: key, pal, L0: own ? { X, hs: L.hs, hair: L.hair, num: L.num, skin: L.skin } : null } };
    }
    return Object.assign({}, L, fitC[key]);
  }
  // 지금 이 선수가 입을 옷. 스토리 중: 대지고 부원만(VB.fit = 사복·유니폼·회상), 그 밖에서는 대지고 7명만 대지고 유니폼, 나머지는 모두 원래 옷
  const wearOf = (S, cid) => (!DAEJI.includes(cid) ? '' : S === 'seo' ? (cid === 58 ? 'seo' : 'cas') : S);
  const fitKind = (cid) => { if (window.VB && VB.fit && (mode === 'story' || (mode === 'cpu' && ((cpuOpts && cpuOpts.story) || (TT && TT.st))))) return wearOf(VB.fit, cid); return DAEJI.includes(cid) ? 'uni' : ''; };
  const dress = (L, cid, kind) => (kind ? fitLook(L, cid, kind) : L);
  const isCast = (cid) => { const l = V.CHARS[cid] && V.CHARS[cid].look; return !!l && (l.rig === 'gen' || !!CAST[l.rig]); }; // CAST 틀로 그리는 선수인지
  // 관성으로 늦게 따라오는 몸: 상체·팔은 살짝 처졌다 돌아오고, 착지하면 골반이 내려앉으며 무릎이 굽음(발은 그대로, 공을 치는 손은 rigKit이 다시 공에 맞춤)
  function softBody(J0, sf) {
    const ad = (a, b) => [a[0] + b[0], a[1] + b[1]], dh = sf('hip', J0.hip, 3.6, 0.42, 0, 0.32, 0.045), ds = sf('sh', J0.sh, 4.2, 0.36, 0, 0.22, 0.032), low = [0, Math.min(0, dh[1])], up = ad(ds, low);
    const J = Object.assign({}, J0, { hip: ad(J0.hip, low), sh: ad(J0.sh, up), hd: ad(J0.hd, up) }); // 머리·목은 따로 늦게 따라오지 않고 어깨에 붙어 같이 움직임
    for (const [e, h] of [['eF', 'hF'], ['eB', 'hB']]) { J[e] = ad(J0[e], ad(up, sf(e, J0[e], 5, 0.34, 0, 0.2, 0.035))); J[h] = ad(J0[h], ad(up, sf(h, J0[h], 4.2, 0.3, 0, 0.22, 0.06))); }
    return J;
  }
  function drawCast(J, fx, fy, m0, f, look, idx, now, ik) {
    const C = castOf(look.X), S = C.shp || {}, HD = C.hd || {}, P = look.X.pal, fem = !!C.fem, keepShade = SHADE; SHADE = null; if (C.hdx) J = { ...J, hd: [J.hd[0] + C.hdx, J.hd[1] + 0.004] };
    const sf = C.soft || C.sway || S.tp || C.hd || C.tail ? softOf(idx, fx, fy, m0, f, now, ik) : null; if (C.soft && sf) { const l0 = Math.hypot(J.sh[0] - J.hip[0], J.sh[1] - J.hip[1]); J = softBody(J, sf); const dx = J.sh[0] - J.hip[0], dy = J.sh[1] - J.hip[1], q = l0 / Math.hypot(dx, dy) - 1; for (const n of ['sh', 'hd', 'eF', 'hF', 'eB', 'hB']) J[n] = [J[n][0] + dx * q, J[n][1] + dy * q]; } // 몸통 길이는 늘 자세 그대로(관성으로 늘어났다 줄었다 하지 않게)
    const at = (F, pts) => pts.map((q) => F(...q)); // 윤곽 표 → 뼈 좌표
    const R = rigKit(J, fx, fy, m0, f, look, idx, now, ik, fem ? { TH: 0.465, SHN: 0.435, UA: 0.295, FA: 0.285, up: 0.21 } : { TH: 0.47, SHN: 0.445, UA: 0.3, FA: 0.29, up: 0.2 });
    const { m, add, sub, len, unit, mix, fill, line, PX, GA, grp, inside, grad, bone, LF, LB, sh, hip, tor, S0, eF, hF, eB, hB, wx, wy, footG } = R;
    const sk = (far, s) => (C.tone && (far || s) ? P[far ? (s ? 'skinFS' : 'skinF') : 'skinS'] : far ? (s ? warmC(P.skin, 0.8, 0.66, 0.62) : warmC(P.skin, 0.93, 0.84, 0.81)) : s ? warmC(P.skin, 0.9, 0.77, 0.73) : P.skin);
    const c = (n, k = 1) => { const v = n === 'skin2' ? warmC(P.skin, 0.8, 0.68, 0.64) : n === 'white' ? P.white || '#f5f5f8' : n === 'black' ? P.black || '#17161b' : P[n] || P.shirt; return k === 1 ? v : shD(v, k); };
    const fl = (a, b = 0) => Math.sin(now / a + idx + b), dot = (p, z, col, al = 1, mn = 0.5) => { const q = PX(p); ctx.globalAlpha = GA * al; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(mn, z * m), 0, TAU); ctx.fill(); ctx.globalAlpha = GA; };
    const strand = (pts, ws) => { const L = [], Q = []; pts.forEach((p, i) => { const u = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])); L.push(add(p, [-u[1], u[0]], ws[i])); Q.unshift(add(p, [-u[1], u[0]], -ws[i])); }); const t = pts[pts.length - 1]; L.pop(); Q.shift(); return [...L, [t[0], t[1], 1], ...Q]; };
    const k = { c, fl, dot, add, sub, len, unit, mix, fill, line, PX, grp, inside, grad, strand, sf, tor, f, wx, wy, m, bone, LF, LB, kitNum: look.X.kitNum, glow: look.glow || 0, fit: !!look.X.fk }, tn = C.thin || 1, BO = bone(hip, sh, -1), B = tn === 1 ? BO : Object.assign((t, w, x) => BO(t, w * tn, x), { u: BO.u, n: BO.n }), aw = (fem ? 0.78 : 1) * (C.mus || 1) * tn, lw = (fem && !S.th ? 0.93 : 1) * tn;
    const bo = C.sway && sf ? sf('bust', B(0.65, 0.1), 3.6, 0.32, 0, 0.9, 0.048).map((v, i) => i ? v : v * 0.4) : [0, 0], SB = (p, w) => { const q = add(p, bo, w); return p[2] ? [q[0], q[1], 1] : q; }; k.bo = bo; k.B = B; // 상의 앞쪽의 관성 흔들림
    const swG = (t, w) => (w > 0 ? Math.exp(-(((t - 0.665) / 0.17) ** 2)) * Math.min(1, w * 8) : 0), MB = C.sway && !S.tp ? (t, w, x) => SB(B(t, w, x), swG(t, w)) : B; // 상의 앞면 좌표(무늬·글자·겉옷·장식): 가슴 높이 앞쪽일수록 많이 흔들림. 윤곽 표(tp)가 있는 옷은 윤곽만 흔들림
    const TB = C.sway && S.tp && C.swayTop ? Object.assign((t, w, x) => SB(B(t, w, x), clamp((t - 0.34) / 0.5, 0, 1) * clamp((1 - t) / 0.15, 0, 1) * clamp(w / 0.13, 0, 1)), { u: B.u, n: B.n }) : MB; // swayTop: 윤곽 표의 흔들림 비율에 맞춰 무늬·글씨·번호도 함께
    const fold = (p0, p1, p2, z, al, base) => { if (m < 40) return; const n = unit(sub(p2, p0)), q = [-n[1], n[0]]; fill([[p0[0], p0[1], 1], add(p1, q, z), [p2[0], p2[1], 1], add(p1, q, -z * 0.4)], shD(base, 0.58), al); line([add(p0, q, -z * 0.6), add(p1, q, -z * 1.1), add(p2, q, -z * 0.6)], shD(base, 1.35), 0.004, al * 0.7); };

    const drawArm = (e, h, far) => {
      const s1 = sk(far), sd = sk(far, 1), U0 = bone(S0, e), D0 = bone(e, h), U = (t, w, x) => U0(t, w * aw, x), D = (t, w, x) => D0(t, w * aw, x), wr = 0.83;
      const up = S.up ? at(U0, S.up) : [U(-0.12, 0.02), U(0.0, 0.056), U(0.18, 0.064), U(0.42, 0.056), U(0.62, 0.053), U(0.86, 0.042), U(1.03, 0.038), U(1.07, 0), U(1.0, -0.04), U(0.75, -0.05), U(0.45, -0.055), U(0.15, -0.062), U(-0.02, -0.052), U(-0.13, -0.02)];
      const lo = S.lo ? at(D0, S.lo) : [D(-0.05, 0.037), D(0.22, 0.048), D(0.55, 0.037), D(wr + 0.02, 0.025), D(wr + 0.02, -0.024), D(0.55, -0.036), D(0.25, -0.045), D(-0.03, -0.038), D(-0.11, 0)];
      const bend = -0.42 * clamp(D0.u[1] * 2, 0, 1), cb = Math.cos(bend), sb = Math.sin(bend), hu = [D0.u[0] * cb - D0.u[1] * sb, D0.u[0] * sb + D0.u[1] * cb], hn = [-hu[1], hu[0]], W0 = D0(wr, 0), hz = fem ? 0.87 : 1, G = (a, w) => add(add(W0, hu, a * hz), hn, w * hz * (fem ? 0.9 : 1));
      const hand = S.hand ? S.hand.map(([a, w]) => add(add(W0, hu, a), hn, w)) : [G(-0.012, 0.024), G(0.025, 0.031), G(0.055, 0.041), G(0.078, 0.04), G(0.09, 0.03), G(0.118, 0.021), G(0.15, 0.007), G(0.152, -0.01), G(0.125, -0.025), G(0.075, -0.033), G(0.028, -0.031), G(-0.012, -0.024)]; // 손가락은 모두 붙임
      if (C.under) { const uc = c(C.under, far ? 0.8 : 1), ud = shD(uc, 0.6), uh = shD(uc, 1.7); grp([[hand, s1], [up, uc], [lo, uc]]); // 긴 이너웨어: 손만 맨살
        inside([hand], () => { fill([D(wr, -0.006), D(1.3, -0.016, 1), D(1.3, -0.1, 1), D(wr, -0.1, 1)], sd); if (C.fingers) for (const a of [0.082, 0.112]) line([G(a, 0.05), G(a + 0.008, 0), G(a, -0.05)], c('white', far ? 0.84 : 1), 0.015, 1, 'butt'); }); // 손가락 테이프
        inside([up], () => { fill([U(-0.2, -0.024, 1), U(0.6, -0.018), U(1.1, -0.006, 1), U(1.1, -0.1, 1), U(-0.2, -0.1, 1)], ud, 0.75); line([U(0.3, 0.036), U(0.6, 0.032), U(0.95, 0.022)], uh, 0.006, 0.55); fold(U(0.98, 0.03), U(0.86, 0.0), U(0.9, -0.03), 0.007, 0.6, uc); });
        inside([lo], () => { fill([D(-0.15, -0.01, 1), D(0.3, -0.018), D(1, -0.006, 1), D(1, -0.1, 1), D(-0.15, -0.1, 1)], ud, 0.75); line([D(0.1, 0.03), D(0.35, 0.028), D(0.7, 0.016)], uh, 0.006, 0.55); fold(D(0.08, 0.03), D(0.16, 0.0), D(0.1, -0.03), 0.007, 0.6, uc); });
      } else {
      grp([[up, s1], [lo, s1], [hand, s1]]);
      inside([up], () => { fill(S.upS ? at(U0, S.upS) : [U(-0.2, -0.024, 1), U(0.3, -0.028), U(0.6, -0.016), U(1.1, -0.006, 1), U(1.1, -0.1, 1), U(-0.2, -0.1, 1)], sd); if (!fem && C.sl === 'none') line([U(0.3, 0.05), U(0.42, 0.012), U(0.36, -0.03)], sd, 0.007, 0.8); });
      inside([lo, hand], () => { fill(S.loS ? at(D0, S.loS) : [D(-0.15, -0.01, 1), D(0.3, -0.018), D(wr, -0.006), D(1.3, -0.016, 1), D(1.3, -0.1, 1), D(-0.15, -0.1, 1)], sd); if (!fem) line([D(0.08, 0.018), D(0.3, 0.012), D(0.5, 0.016)], sd, 0.005, 0.7); }); }
      const fk = far ? 0.8 : 1, sc = c(C.slCol || 'shirt', fk), sw = fl(120, far ? 1 : 0) * clamp(Math.abs(wx) * 0.05, 0, 0.008);
      if (C.tape && !far) { for (const [a, b] of [[0.5, 0.66], [0.04, 0.2]]) { const t = [U(a, 0.068, 1), U(b, 0.062, 1), U(b + 0.02, -0.062, 1), U(a + 0.02, -0.068, 1)]; grp([[t, P.tape]]); } line([U(0.1, 0.01), U(0.55, 0.0)], P.tape, 0.034, 1, 'butt'); line([U(0.53, 0.05), U(0.55, 0), U(0.55, -0.05)], shD(P.tape, 0.8), 0.004); }
      if (C.guard) { // 팔토시·장갑
        const g = [D(-0.02, 0.045, 1), D(0.25, 0.054), D(0.6, 0.043), D(wr + 0.03, 0.031, 1), D(wr + 0.03, -0.03, 1), D(0.55, -0.042), D(0.25, -0.052), D(0.02, -0.045, 1)]; grp(C.guard === 2 ? [[g, c('guard', fk)]] : [[[G(-0.02, 0.026, 1), G(0.055, 0.043), G(0.082, 0.034, 1), G(0.09, -0.033, 1), G(0.028, -0.033), G(-0.02, -0.026, 1)], c('glove', fk)], [g, c('guard', fk)]]);
        inside([g], () => { fill([D(-0.1, -0.012, 1), D(1, -0.008, 1), D(1, -0.1, 1), D(-0.1, -0.1, 1)], shD(P.guard, 0.6), 0.6); fold(D(0.1, 0.04), D(0.18, 0.0), D(0.14, -0.04), 0.008, 0.6, P.guard); }); }
      if (C.straps) for (const t of [0.2, 0.42, 0.64]) { line([D(t, 0.054), D(t + 0.04, 0), D(t, -0.052)], c('black', fk), 0.012, 1, 'butt'); if (!far) dot(D(t + 0.03, 0.016), 0.006, c('gold')); } // 가죽 보호대의 끈
      if (C.tapeW) { const w = [D(0.42, 0.05, 1), D(0.86, 0.034, 1), D(0.86, -0.033, 1), D(0.42, -0.048, 1)]; grp([[w, c('white', fk)]]); for (const t of [0.55, 0.7]) line([D(t, 0.05), D(t + 0.03, 0), D(t, -0.05)], c('white', 0.74 * fk), 0.005); } // 손목~팔뚝 붕대
      if (C.band && !far) line([D(0.76, 0.036), D(0.77, 0), D(0.76, -0.034)], c('gold'), 0.02, 1, 'butt'); // 팔찌
      if (C.wrist && !far) { const w = [D(0.62, 0.044, 1), D(0.84, 0.033, 1), D(0.84, -0.032, 1), D(0.62, -0.042, 1)]; grp([[w, c('wrist')]]); }
      if (C.sl === 'none') { if (C.arm) C.arm(k, U, D, far); return; }
      if (C.sl === 'short') { const e0 = C.dogi ? 0.9 : fem ? 0.6 : 0.72, z = (C.dogi ? 1.24 : fem ? 1.12 : 1) * (C.slW || 1), sl = [U(-0.14, 0.03), U(0.0, 0.066 * z), U(0.3, 0.076 * z), U(e0, 0.076 * z + sw, 1), U(e0 + 0.03, 0), U(e0 - 0.02, -0.08 * z - sw, 1), U(0.3, -0.078 * z), U(0.0, -0.066 * z), U(-0.15, -0.03)];
        if (C.slA) { fill(sl, sc, C.slA); line([...sl, sl[0]], P.line, LW * 0.5 / m, 0.65); } else grp([[sl, sc]]); inside([sl], () => { fill([U(-0.3, -0.03, 1), U(0.4, -0.03), U(1, -0.02, 1), U(1, -0.14, 1), U(-0.3, -0.14, 1)], shD(sc, 0.62), C.slA ? 0.25 : 0.55); fold(U(e0 - 0.05, 0.05), U(0.4, 0.03), U(0.14, 0.036), 0.009, 0.5, sc); fold(U(e0 - 0.04, -0.03), U(0.42, -0.01), U(0.2, -0.04), 0.009, 0.5, sc);
          if (C.raglan) line([U(-0.1, 0.09), U(0.02, 0.06), U(0.12, 0.09)], c(C.raglan, fk), 0.009); if (C.cuff) fill([U(e0 - 0.09, 0.14, 1), U(e0 - 0.06, 0), U(e0 - 0.11, -0.14, 1), U(1.1, -0.14, 1), U(1.1, 0.14, 1)], c(C.cuff, fk)); }); return; }
      const pf = C.sl === 'puff' ? 1.5 : 1.0, s2 = [U(-0.14, 0.03), U(0.0, 0.072), U(0.4, 0.072 * pf), U(0.85, 0.064 * pf), U(1.08, 0.05), U(1.1, 0), U(1.02, -0.056 * pf), U(0.7, -0.07 * pf), U(0.3, -0.076 * pf), U(0.0, -0.07), U(-0.15, -0.03)], s3 = [D(-0.08, 0.055 * pf), D(0.25, 0.066 * pf), D(0.55, 0.06 * pf + sw), D(0.7, 0.042, 1), D(0.72, 0), D(0.7, -0.042, 1), D(0.5, -0.062 * pf - sw), D(0.2, -0.066 * pf), D(-0.06, -0.055 * pf), D(-0.13, 0)]; // 긴 소매
      const cf = [D(0.67, 0.043, 1), D(0.8, 0.035, 1), D(0.8, -0.034, 1), D(0.67, -0.043, 1)]; grp([[s2, sc], [s3, sc], [cf, C.cuffs ? c(C.cuffs, fk) : shD(sc, 0.8)]]);
      inside([s2], () => { fill([U(-0.3, -0.03, 1), U(0.5, -0.03), U(1.2, -0.02, 1), U(1.2, -0.16, 1), U(-0.3, -0.16, 1)], shD(sc, 0.62), 0.5); fold(U(0.96, 0.03), U(0.7, 0.02), U(0.45, 0.04), 0.01, 0.5, sc); fold(U(0.9, -0.05), U(0.68, -0.03), U(0.4, -0.05), 0.01, 0.45, sc); if (C.slStripe) line([U(-0.14, 0.0), U(0.4, 0.012), U(0.97, 0.004)], c(C.slStripe, fk), 0.012, 1, 'butt'); });
      inside([s3], () => { fill([D(-0.2, -0.018, 1), D(1, -0.014, 1), D(1, -0.16, 1), D(-0.2, -0.16, 1)], shD(sc, 0.62), 0.5); fold(D(0.02, 0.03), D(0.12, 0.0), D(0.08, -0.04), 0.009, 0.5, sc); fold(D(0.62, 0.03), D(0.5, 0.0), D(0.54, -0.03), 0.009, 0.5, sc); if (C.slStripe) line([D(0.01, 0.004), D(0.3, 0.008), D(0.7, 0.002)], c(C.slStripe, fk), 0.012, 1, 'butt'); });
      if (C.arm) C.arm(k, U, D, far);
    };
    const shoe = (L, far) => { const G = footG(L); if (C.shoe) return C.shoe(k, G, far); const fk = far ? 0.78 : 1, b = c('shoe', fk), z = fem ? 0.95 : 1, g = (x, y, q) => G(x * z, y, q);
      const up = [g(-0.036, 0.034, 1), g(-0.054, 0.002), g(-0.066, -0.045), g(-0.054, -0.068), g(0.1, -0.068), g(0.19, -0.062), g(0.196, -0.042), g(0.16, -0.022), g(0.09, 0.0), g(0.038, 0.032, 1)]; grp([[up, b]]);
      inside([up], () => { fill([g(-0.1, 0.05, 1), g(-0.03, 0.0), g(0.02, -0.04), g(0.22, -0.05, 1), g(0.2, -0.09, 1), g(-0.1, -0.09, 1)], shD(b, 0.72), 0.5); fill([g(-0.1, -0.09, 1), g(-0.1, -0.054, 1), g(0.05, -0.056), g(0.25, -0.049, 1), g(0.25, -0.09, 1)], c('sole', fk)); for (const [x0, x1] of [[0.0, 0.055], [0.03, 0.09]]) line([g(x0, 0.03), g(x1, -0.054)], c('mark', fk), 0.0085, 0.95, 'butt'); });
      line([g(0.05, 0.014), g(0.07, 0.02)], c('mark', fk), 0.006); line([g(0.078, 0.0), g(0.1, 0.004)], c('mark', fk), 0.006); };
    const E = C.E || 0.5, pants = C.bt === 'pants', hipP = () => [B(0.04, 0.098, 1), B(-0.06, 0.099), B(-0.16, 0.086), B(-0.235, 0.045), B(-0.262, -0.01), B(-0.238, -0.066), B(-0.18, -0.102), B(-0.105, -0.115), B(-0.035, -0.11), B(0.04, -0.097, 1), B(0.03, 0.0)];
    const drawLeg = (L, far) => {
      const T0 = bone(L.h, L.k), N0 = bone(L.k, L.a), T = (t, w, x) => T0(t, w * lw, x), N = (t, w, x) => N0(t, w * lw, x), kd = unit(add(T0.n, N0.n)), fk = far ? 0.78 : 1, cloth = pants ? c('bot', fk) : C.leg ? c(C.leg, fk) : null, base = cloth || sk(far), sd = cloth ? shD(cloth, 0.62) : sk(far, 1), al = cloth ? 0.55 : 1;
      if (S.th) { const th = at(T, S.th), sn = at(N, S.sn); grp([[sn, far && C.calfB ? c(C.calfB) : base], [th, base]]); inside([th], () => fill([T(-0.1, -0.03, 1), T(0.5, -0.03), T(1.1, -0.012, 1), T(1.1, -0.15, 1), T(-0.1, -0.15, 1)], sd)); C.shin(k, N, sn, far); shoe(L, far); C.knee(k, T, N, L.k, kd, far); return; } // 윤곽 표가 있는 다리
      const so = [N(pants ? 0.86 : 0.78, 0.036, 1), N(1.06, 0.033, 1), N(1.06, -0.034, 1), N(pants ? 0.86 : 0.78, -0.041, 1)]; if (pants) { grp([[so, c('sock', fk)]]); shoe(L, far); }
      const x = pants ? 0.008 : 0, th = [T(0.1, 0.05), T(0.2, 0.092), T(0.45, 0.09 + x), T(0.78, 0.068 + x), T(0.9, 0.06 + x), T(1.0, 0.04 + x), T(1.0, -0.03 - x), T(0.88, -0.054 - x), T(0.75, -0.064 - x), T(0.45, -0.088 - x), T(0.2, -0.1), T(0.1, -0.05)];
      const Nd = C.dogi ? (t, w, x) => N(t > 0.85 ? t - 0.03 : t, w * (1.1 + 0.5 * clamp(t, 0, 1)), x) : N; // 도복 바지: 아래로 갈수록 통이 넓음
      const sn = pants ? [Nd(-0.02, 0.046), Nd(0.13, 0.062), Nd(0.4, 0.06), Nd(0.75, 0.05), Nd(0.91, 0.05, 1), Nd(0.93, 0), Nd(0.9, -0.05, 1), Nd(0.7, -0.056), Nd(0.35, -0.072), Nd(0.12, -0.062), Nd(-0.02, -0.04)] : [N(0.02, 0.035), N(0.13, 0.053), N(0.4, 0.05), N(0.75, 0.036), N(1.03, 0.029), N(1.03, -0.03), N(0.78, -0.041), N(0.5, -0.063), N(0.25, -0.066), N(0.12, -0.054), N(0.02, -0.03)];
      if (C.swim) { th.splice(0, 2, T(0.0, 0.078), T(0.16, 0.094)); th.splice(-2, 2, T(0.18, -0.102), T(0.0, -0.09)); th[4] = T(0.91, 0.0545); th[5] = T(1.0, 0.036); th[6] = T(1.0, -0.034); th[7] = T(0.9, -0.0515); sn[0] = N(0.0, 0.036); sn[1] = N(0.1, 0.0525); sn[sn.length - 2] = N(0.1, -0.052); sn[sn.length - 1] = N(0.0, -0.034); } // 맨다리: 관절이 튀어나오지 않게 굵기를 이어 줌
      const kn = []; for (let i = 0; i < 8; i++) kn.push(add(L.k, [Math.cos(i * TAU / 8), Math.sin(i * TAU / 8)], (pants ? 0.062 : C.swim ? 0.0525 : cloth || !C.pad ? 0.053 : 0.044) * lw));
      grp([[sn, base], [kn, base], [th, base], ...(C.swim && !far ? [[hipP(), base]] : [])]); // 수영복: 골반과 다리를 이음선 없이 한 덩어리로
      if (C.swim) { inside([kn], () => fill([T(0.8, -0.018, 1), add(L.k, kd, -0.012), N(0.2, -0.015, 1), N(0.2, -0.2, 1), add(L.k, kd, -0.2), T(0.8, -0.2, 1)], sd)); if (!far) inside([hipP()], () => fill([B(0.2, -0.045, 1), B(-0.1, -0.04), T(0.3, -0.03, 1), T(0.3, -0.3, 1), B(-0.1, -0.3, 1), B(0.2, -0.3, 1)], sd)); }
      inside([th], () => { fill([T(-0.1, -0.03, 1), T(0.5, -0.03), T(1.1, -0.012, 1), T(1.1, -0.2, 1), T(-0.1, -0.2, 1)], sd, al); if (pants) { if (!far && C.sLine) for (const w of C.pipe ? [-0.02] : [-0.008, -0.03]) line([T(-0.1, w), T(0.4, w + 0.004), T(1.03, w + 0.006)], c(C.sLine), C.wideS ? 0.016 : 0.009); fold(T(0.93, -0.05), T(0.84, -0.01), T(0.8, 0.04), 0.008, 0.6, cloth); } if (C.legBand) line([T(0.5, 0.12), T(0.62, 0), T(0.7, -0.12)], c(C.legBand, fk), 0.03, 1, 'butt'); if (C.holes && !far) { fill([T(0.56, 0.05), T(0.62, 0.06), T(0.66, 0.02), T(0.6, 0.004)], P.skin); fill([T(0.72, 0.03), T(0.76, 0.04), T(0.79, 0.01), T(0.74, 0.004)], P.skin); } });
      inside([sn], () => { fill([N(-0.1, -0.014, 1), N(0.45, -0.018), N(1.1, -0.004, 1), N(1.1, -0.1, 1), N(-0.1, -0.1, 1)], sd, al); if (pants) { if (!far && C.sLine) for (const w of C.pipe ? [-0.012] : [0.002, -0.02]) line([N(-0.05, w), N(0.45, w), N(1, w + 0.006)], c(C.sLine), C.wideS ? 0.016 : 0.009); fold(N(0.88, -0.035), N(0.8, 0.0), N(0.82, 0.035), 0.007, 0.5, cloth); } });
      if (C.swim) inside([kn], () => fill([T(0.8, -0.017), add(L.k, kd, -0.014), N(0.2, -0.0155), N(0.2, 0.03, 1), add(L.k, kd, 0.03), T(0.8, 0.03, 1)], base)); // 무릎 앞면: 두 뼈의 음영이 엇갈린 자국을 덮음
      if (cloth) fill([T(0.5, 0.05), T(0.8, 0.046), T(0.95, 0.03), T(0.76, 0.022)], shD(cloth, 1.6), far ? 0.2 : 0.35);
      if (pants) { if (C.boots) { // 털 달린 가죽 부츠: 종아리 중간까지, 끈 두 줄
        const w = [N(0.5, 0.074, 1), N(0.72, 0.066), N(0.92, 0.058), N(1.06, 0.05, 1), N(1.08, -0.05, 1), N(0.9, -0.062), N(0.7, -0.078), N(0.5, -0.086, 1)], b = c('shoe', fk); grp([[w, b]]);
        inside([w], () => { fill([N(0.4, -0.016, 1), N(1.1, -0.01, 1), N(1.1, -0.2, 1), N(0.4, -0.2, 1)], shD(b, 0.62), 0.6); for (const t of [0.7, 0.86]) { line([N(t, 0.09), N(t + 0.03, 0), N(t, -0.1)], c('black', fk), 0.017, 1, 'butt'); dot(N(t + 0.022, 0.032), 0.007, c('gold', fk)); } });
        const fu = []; for (let i = 0; i <= 5; i++) { const x = 0.086 - i * 0.037; fu.push(N(0.52, x)); if (i < 5) fu.push(N(0.63 + (i % 2) * 0.03, x - 0.018, 1)); } const fr = [N(0.42, 0.074, 1), ...fu, N(0.42, -0.092, 1), N(0.4, 0)]; grp([[fr, c('fur', fk)]]); }
        return; }
      if (C.sockL === 'near' ? !far : C.sockL) { const sf = fk; const w = [N(0.12, 0.057, 1), N(0.4, 0.054), N(0.75, 0.039), N(1.05, 0.032, 1), N(1.05, -0.033, 1), N(0.78, -0.044), N(0.5, -0.066), N(0.25, -0.07), N(0.12, -0.06, 1)]; grp([[w, c('sock', sf)]]); inside([w], () => { fill([N(0, -0.014, 1), N(0.5, -0.018), N(1.1, -0.004, 1), N(1.1, -0.1, 1), N(0, -0.1, 1)], c('sock', (C.sockL === 'near' ? 0.84 : 0.6) * sf)); }); } else if (C.leg !== 'white') { grp([[so, c('sock', fk)]]); inside([so], () => fill([N(0.7, -0.008, 1), N(1.1, -0.004, 1), N(1.1, -0.1, 1), N(0.7, -0.1, 1)], c('sock', 0.8 * fk))); } shoe(L, far);
      if (C.warm) { const w = [N(0.2, 0.066, 1), N(0.4, 0.078), N(0.7, 0.07), N(0.9, 0.054, 1), N(0.9, -0.056, 1), N(0.7, -0.074), N(0.4, -0.086), N(0.2, -0.074, 1)]; grp([[w, c('white', fk)]]); inside([w], () => { fill([N(0, -0.02, 1), N(1, -0.012, 1), N(1, -0.2, 1), N(0, -0.2, 1)], c('white', 0.8 * fk)); for (const t of [0.34, 0.5, 0.66, 0.8]) line([N(t, 0.08), N(t + 0.02, 0), N(t, -0.09)], c('white', 0.72 * fk), 0.005); }); } // 레그워머
      if (C.pad) { const kf = add(L.k, kd, 0.069 * lw), kb = add(L.k, kd, -0.05 * lw), pc = c('pad', fk), pad = [T(0.83, 0.07, 1), T(0.94, 0.071), [kf[0], kf[1]], N(0.08, 0.068), N(0.2, 0.059, 1), N(0.18, -0.067, 1), N(0.07, -0.061), [kb[0], kb[1]], T(0.93, -0.06), T(0.81, -0.068, 1)]; grp([[pad, pc]]); inside([pad], () => fill([T(0.7, -0.012, 1), add(L.k, kd, -0.004), N(0.35, -0.012, 1), N(0.35, -0.15, 1), add(L.k, kd, -0.15), T(0.7, -0.15, 1)], shD(pc, 0.68), 0.75)); }
    };
    const pelvis = () => { const v = C.bare ? [B(0.13, 0.076), B(0.0, 0.1), B(-0.16, 0.085), B(-0.27, 0.0), B(-0.17, -0.11), B(0.0, -0.112), B(0.13, -0.076)] : [B(0.13, 0.054), B(0.0, 0.078), B(-0.16, 0.08), B(-0.27, 0.0), B(-0.18, -0.096), B(-0.04, -0.082), B(0.13, -0.054)]; /* 상의 속에 숨는 골반: 상의보다 좁게(넓으면 밑단 뒤로 주머니처럼 삐져나옴). 맨몸이면 그대로 */ grp([[v, c('bot')]]); };
    // 수영복 하의: 골반을 모두 덮는 경기용 하의 + 옆 끈
    const swimHip = () => { const b = P.bot, T = bone(LF.h, LF.k), top = [B(0.024, 0.4, 1), B(0.024, 0.12), B(-0.002, 0.0), B(0.024, -0.12), B(0.024, -0.4, 1)], bd = T.u[0] * B.n[0] + T.u[1] * B.n[1], kx = clamp(bd * 1.4, 0, 1), kb = clamp(-bd * 2, 0, 1), leg0 = [[[-0.15, 0.2], [-0.03, 0.2], B(-0.36, 0.2)], [[-0.15, 0.085], [-0.045, 0.1], B(-0.3, 0.08)], [[-0.155, 0.02], [-0.11, 0.076], T(0.19, 0.03)], [[-0.2, -0.045], [-0.19, 0.05], T(0.245, -0.04)], [[-0.25, -0.2], [-0.36, 0.02], T(0.33, -0.2)]].map(([a, x, q], n) => { const v = mix(mix(B(...a), B(...x), kx), q, kb); return n === 0 || n === 4 ? [v[0], v[1], 1] : v; }); // leg0: 다리선. 다리를 앞으로 들면(kx) 고관절 주름 쪽으로 돌고, 뒤로 뻗으면(kb) 앞은 골반 끝까지·뒤는 허벅지를 따라 내려와 골반이 늘 모두 덮임
      const th = [T(0.0, 0.0726), T(0.16, 0.0874), T(0.45, 0.0837), T(0.45, -0.0818), T(0.18, -0.0949), T(0.0, -0.0837)], below = [...top, B(-1.2, -0.6, 1), B(-1.2, 0.8, 1)], hipSide = [...leg0, B(lerp(-0.3, -0.5, kx) + 0.4 * kb, -0.5, 1), B(0.8, -0.5, 1), B(0.8, 0.107, 1), B(lerp(-0.15, -0.03, kx) - 0.2 * kb, 0.107, 1)].slice(1);
      for (const part of [th, hipP()]) inside([part], () => inside([below], () => inside([hipSide], () => {
        fill([B(0.6, 0.6, 1), B(0.6, -0.6, 1), B(-1.2, -0.6, 1), B(-1.2, 0.6, 1)], b); fill([B(0.2, -0.045, 1), B(-0.08, -0.045), T(0.4, -0.045, 1), T(0.4, -0.4, 1), B(-0.3, -0.4, 1), B(0.2, -0.4, 1)], shD(b, 0.66), 0.5);
        line(leg0, shD(b, 0.55), 0.012, 0.9); line(top, shD(b, 0.6), 0.01, 0.9); })));
      const q = B(-0.01, 0.005), d = wx * 0.12, bt = shD(b, 1.22); for (const e of [[[-0.03 + d, 0.012], [-0.036 + d, -0.014]], [[0.028 + d, 0.01], [0.034 + d, -0.014]]]) line([q, add(q, e[0]), add(q, e[1]), q], bt, 0.007); line([q, add(q, [-0.016 + d, -0.075])], bt, 0.007); line([q, add(q, [0.012 + d, -0.065])], bt, 0.007); };
    const shortsLeg = (L, far) => { if (C.swim) return; if (pants) { if (!far) pelvis(); return; }
      if (S.sp) { const T = bone(L.h, L.k), sp = at(T, S.sp), g = grad(T(-0.05, 0), T(E, 0), S.spFill[far ? 1 : 0].map(([t, n]) => [t, c(n)])); // 윤곽 표가 있는 반바지
        grp(far ? [[sp, g]] : [[at(B, S.pv), c(S.spFill[0][0][1])], [sp, g]]); inside([sp], () => C.bot(k, T, far)); if (!far) line([B(0.02, 0.095), T(0.06, 0.07), T(0.13, 0.03)], c('navyD'), 0.006, 0.6); return; } // 고관절 주름
      const T = bone(L.h, L.k), sw = fl(110, far ? 1 : 0) * clamp(Math.abs(wx) * 0.06, 0, 0.01), z = C.fit ? 0.099 : fem ? 0.11 : 0.118, b = c('bot', far ? 0.78 : 1), sp = [T(-0.03, 0.05), T(0.17, 0.108), T(E, z + sw, 1), T(E + 0.02, 0), T(E - 0.02, -z - sw, 1), T(0.17, -0.116), T(0, -0.078), T(-0.05, -0.01)];
      if (!far) pelvis(); grp([[sp, b]]);
      inside([sp], () => { fill([T(-0.3, -0.05, 1), T(0.3, -0.05), T(1.1, -0.045, 1), T(1.1, -0.3, 1), T(-0.3, -0.3, 1)], shD(b, 0.6), 0.5); if (!far) { const sc = C.sideCol || C.sLine; if (sc) line([T(-0.3, -0.03), T(0.15, -0.026), T(0.8, -0.036)], c(sc), C.sideCol ? 0.022 : 0.014, 1, 'butt'); if (C.bot) C.bot(k, T); }
        fold(T(0.08, 0.1), T(0.18, 0.06), T(0.22, 0.02), 0.009, 0.5, b); fold(T(E, 0.07), T(E * 0.7, 0.05), T(E * 0.4, 0.06), 0.008, 0.4, b); line([T(E - 0.03, 0.14), T(E - 0.012, 0), T(E - 0.05, -0.14)], shD(b, 0.62), 0.005, 0.7); }); };
    const skirt = () => { // 한복 치마: 가슴 밑에서 무릎 위까지 종 모양
      const s = clamp(wx * 0.35, -0.1, 0.06), kf = Math.max(LF.k[0], LB.k[0], hip[0] + 0.16) + 0.09, kb = Math.min(LF.k[0], LB.k[0], hip[0] - 0.14) - 0.1, y = Math.max(0.12, Math.min(hip[1] - 0.3, (LF.k[1] + LB.k[1]) / 2 + 0.02)), w = [MB(0.6, 0.104, 1), B(0.3, 0.1), B(0.0, 0.14), [kf + s, y + 0.06], [kf + s, y, 1], [lerp(kb, kf, 0.75) + s, y - 0.03], [lerp(kb, kf, 0.5) + s, y - 0.012], [lerp(kb, kf, 0.25) + s, y - 0.03], [kb + s, y + 0.01, 1], [kb + s, y + 0.07], B(0.0, -0.15), B(0.3, -0.094), B(0.6, -0.1, 1)], b = P.bot; grp([[w, grad(B(0.5, 0), [hip[0], y], [[0, P.gold], [1, b]])]]);
      inside([w], () => { for (const u of [0.12, 0.34, 0.6, 0.82]) line([B(0.4, -0.08 + u * 0.16), mix(B(-0.05, -0.13 + u * 0.26), [lerp(kb, kf, u) + s, y], 0.4), [lerp(kb, kf, u) + s, y - 0.03]], shD(P.gold, 0.82), 0.008, 0.8); fill([B(0.7, -0.2, 1), B(0.2, -0.04), [lerp(kb, kf, 0.24) + s, y - 0.06, 1], [kb - 0.2, y - 0.06, 1]], shD(P.gold, 0.72), 0.45); line([B(0.44, 0.13), B(0.43, 0), B(0.44, -0.13)], shD(P.gold, 0.8), 0.006);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 7 - i; j++) dot(mix([lerp(kb, kf, 0.1 + j * 0.095) + s, y + 0.012 + (j % 2) * 0.012], B(-0.05, 0), i * 0.16), 0.0095, P.dot); }); };
    const drawTorso = () => {
      const hm = S.tp && sf ? sf('hem', B(-0.1, 0), 3.8, 0.26, 3, 0.25, 0.03) : [0, 0], hv = -hm[1] / 0.45, hf = Math.max(0, hm[0]), ht = S.tp ? 95 : 100; // 밑단 펄럭임(tp: 관성으로도 흔들림)
      const rp = clamp(Math.abs(wx) * 0.09 + (S.tp ? Math.abs(wy) * 0.05 : 0), 0, 0.022), h1 = fl(ht) * rp - hv * 0.8, h2 = fl(ht, S.tp ? 1.9 : 1.8) * rp + hv * 0.8, bk = clamp(wx, -0.3, 0) * 0.08 + Math.min(0, hm[0]), bent = clamp(tor[0] * 1.4, 0, 1), z = fem ? 0.93 : C.wide || 1, W = (t, w, x) => B(t, w * z, x), tk = C.bare ? 0.12 : 0, base = C.bare ? P.skin : P.shirt;
      const bz = C.back || 1, tp = S.tp ? S.tp({ h1, h2, bk, hf }).map(([t, w, x]) => {
  const u = w > 0.08
    ? clamp((t - 0.34) / 0.5, 0, 1) * clamp((w - 0.06) / 0.07, 0, 1)
    : 0;
  return SB(B(t, w, x), u);
}) : [W(-0.12 + tk + h1, C.swim ? 0.105 : 0.112, 1), W(0.12, C.crop ? 0.09 : 0.1), W(0.35, (C.slim ? 0.078 : fem ? 0.088 : 0.098) * (C.wst || 1)), ...(C.bust ? [...[[0.42, 0.0], [0.479, 0.37], [0.543, 0.77], [0.622, 1], [0.701, 0.965], [0.776, 0.68], [0.838, 0.32]].map(([t, u]) => SB(B(t, 0.08 + (C.bust - 0.08) * u), u)), B(0.886, 0.087), B(0.928, 0.0815)] : [MB(0.62, 0.12 * z), MB(0.8, 0.12 * z)]), W(C.bust ? 0.975 : 0.95, C.bust ? 0.076 : 0.08), W(1.05, 0.045, 1), W(1.0, 0), W(1.08, -0.05, 1), W(0.98, (C.slim ? -0.076 : -0.084) * bz), W(0.82, (C.slim ? -0.09 : -0.11) * bz), W(0.58, (C.slim ? -0.08 : -0.104) * bz), W(0.34, (C.slim ? -0.062 : fem ? -0.08 : -0.09) * (C.wst || bz)), W(0.12, -0.1), W(-0.1 + tk + h2, C.swim ? -0.104 : -0.118 + bk, 1), W(-0.15 + tk - h2, -0.04 + bk * 0.5), W(-0.16 + tk + h2, 0.03)];
      grp([[tp, C.fill ? grad(B(0.95, 0), B(-0.12, 0), C.fill.map(([t, n]) => [t, c(n)])) : C.bare ? base : grad(B(0.5, 0.13), B(0.5, -0.12), [[0, shD(base, 1.06)], [0.45, base], [1, shD(base, 0.74)]])]]);
      inside([tp], () => {
        if (C.bare) fill([B(1.2, -0.05, 1), B(0.6, -0.055), B(-0.2, -0.05, 1), B(-0.2, -0.2, 1), B(1.2, -0.2, 1)], sk(0, 1));
        if (C.raglanFill) fill([B(1.25, 0.02, 1), B(0.98, 0.02), B(0.66, -0.06, 1), B(0.66, -0.2, 1), B(1.25, -0.2, 1)], c(C.raglanFill)); if (C.raglan) line([B(1.06, 0.03), B(0.94, 0.03), B(0.7, -0.05), B(0.62, -0.12)], c(C.raglan), 0.01);
        // 가슴 볼륨이 있으면 무늬도 둥근 면을 따라 앞으로 늘어나고 앞쪽 끝이 살짝 내려감
        const bq = C.bust ? C.bust / 0.112 - 1 : 0, BB = bq ? (t, w, x) => { const g = w > 0 ? Math.exp(-(((t - 0.665) / 0.17) ** 2)) : 0; return SB(B(t - g * (0.015 + 2.2 * w * w), w * (1 + bq * g), x), g * Math.min(1, w * 8)); } : TB;
        if (C.top) C.top(k, BB, { h1, h2 });
        if (C.bust) { const kz = (C.bust - 0.08) / 0.065, Z = (t, w, x) => SB(B(t, 0.08 + (w - 0.08) * (w > 0.08 ? kz : 1), x), 0.9), sc = C.swim ? c('shirt', 0.55) : shD(base, 0.52); // 가슴 아래 그늘: 옅고 넓게 + 아랫면을 따라 짙게
          fill([B(0.6185, 0.25, 1), Z(0.5785, 0.135), Z(0.5235, 0.095), B(0.5035, 0.05), B(0.5335, 0, 1), B(0.4485, 0.015), B(0.3785, 0.055), B(0.3485, 0.25, 1)], sc, 0.22);
          fill([B(0.5785, 0.25, 1), Z(0.5435, 0.135), Z(0.4985, 0.095), B(0.4835, 0.055), B(0.5185, 0.01, 1), B(0.4485, 0.04), B(0.4285, 0.085), B(0.4085, 0.25, 1)], sc, 0.36); }
        if (C.num) { const [t, col, leg] = C.num, q = PX(C.bust ? SB(B(0.6435, C.bust - (t.length > 1 ? 0.056 : 0.05)), 0.9) : MB(0.52, 0.062)); if ((!leg || C.numB) && m > 40) { ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.atan2(tor[0], tor[1]) * f); ctx.scale(C.bust ? (t.length > 1 ? 0.6 : 0.68) : 0.8, 1); ctx.fillStyle = c(col); ctx.font = `900 ${m * 0.105}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; if (C.numO) { ctx.lineJoin = 'round'; ctx.lineWidth = m * 0.017; ctx.strokeStyle = c(C.numO); ctx.strokeText(t, 0, 0); } ctx.fillText(t, 0, 0); ctx.restore(); } }
        if (C.word && m > 70) { const [t, at, w, z] = C.word, q = PX(MB(at, w)); ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.atan2(tor[0], tor[1]) * f); ctx.scale(0.62, 1); ctx.font = `900 ${m * z}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const wg = ctx.createLinearGradient(0, -m * z * 0.45, 0, m * z * 0.45); wg.addColorStop(0, c('gold')); wg.addColorStop(1, c('gold2')); ctx.fillStyle = wg; ctx.fillText(t, 0, 0); ctx.restore(); } // 가슴 글자
        if (!C.bare && !C.crop && !C.plain) { fold(B(0.4, 0.105), B(0.32, 0.06), B(0.34, 0), 0.01, 0.4 + bent * 0.3, base); fold(B(0.24, 0.108), B(0.17, 0.07), B(0.2, 0.01), 0.01, 0.32 + bent * 0.35, base); fold(B(0.42, -0.095), B(0.36, -0.06), B(0.38, -0.01), 0.01, 0.4, base); fold(B(0.16, 0.05), B(0, 0.055 + h1), B(-0.14, 0.066 + h1), 0.009, 0.35, base); fold(B(0.12, -0.05), B(-0.02, -0.06 + h2), B(-0.13, -0.07 + h2), 0.009, 0.35, base); }
        if (C.jacket) { const j = c(C.jacket), je = C.jCut ? [B(0.42, 0.009), B(0.1, -0.006), B(-0.3, -0.06, 1)] : [B(0.1, 0.03), B(-0.3, 0.05, 1)]; fill([B(1.2, 0.05, 1), B(0.95, 0.036), B(0.5, 0.012), ...je, B(-0.3, -0.25, 1), B(1.2, -0.25, 1)], j); fill([B(1.2, -0.05, 1), B(0.6, -0.055), B(-0.3, -0.05, 1), B(-0.3, -0.25, 1), B(1.2, -0.25, 1)], shD(j, 0.7), 0.6); line([B(1.12, 0.045), B(0.95, 0.036), B(0.5, 0.012), ...(C.jCut ? [B(0.4, 0.011)] : [B(0.1, 0.03), B(-0.2, 0.047)])], c(C.lining), 0.016, 1, 'butt'); fold(B(0.4, -0.09), B(0.32, -0.05), B(0.34, -0.005), 0.011, 0.5, j); if (!C.jCut) { fold(B(0.16, -0.08), B(0.06, -0.04), B(-0.12, -0.02), 0.01, 0.45, j); line([B(-0.04, 0.06), B(-0.07, -0.04), B(-0.02, -0.14)], shD(j, 0.6), 0.006); } }
        if (C.hem) line([B(-0.1 + h1, 0.13), B(-0.13, 0.02), B(-0.13 - h2, -0.05), B(-0.08 + h2, -0.13)], c(C.hem), 0.018);
      });
      if (C.vest) { // 짧은 가죽 조끼 + 멜빵 + 금빛 버클 허리띠
        for (const w of [0.07, -0.03]) line([B(0.5, w * 1.1), B(0.02, w)], c('black'), 0.013, 1, 'butt'); const bl = [B(0.02, 0.13, 1), B(-0.02, 0), B(0.02, -0.135, 1), B(-0.08, -0.14, 1), B(-0.12, 0), B(-0.08, 0.135, 1)]; grp([[bl, c('black')]]); const q = B(-0.045, 0.1); line([add(q, [-0.02, 0.014]), add(q, [0.02, 0.014]), add(q, [0.02, -0.016]), add(q, [-0.02, -0.016]), add(q, [-0.02, 0.014])].map((v) => [v[0], v[1], 1]), c('gold'), 0.007);
        const v = [B(1.12, 0.03, 1), MB(0.9, 0.066), MB(0.62, 0.06), MB(0.36, 0.076, 1), B(0.33, -0.03), B(0.36, -0.122, 1), B(0.6, -0.128), B(0.85, -0.13), B(1.06, -0.075, 1)]; grp([[v, c('vest')]]); inside([v], () => { fill([B(1.2, -0.04, 1), B(0.3, -0.05, 1), B(0.3, -0.2, 1), B(1.2, -0.2, 1)], c('vest', 0.6), 0.7); fold(B(0.5, 0.05), B(0.56, 0.0), B(0.5, -0.05), 0.01, 0.6, P.vest); line([B(0.41, 0.08), B(0.38, -0.03), B(0.41, -0.13)], c('vest', 1.7), 0.005, 0.7); }); grp([[[B(1.14, -0.02, 1), B(1.12, 0.035), B(0.88, 0.088, 1), B(0.86, 0.045), B(0.98, 0.0)], c('vest', 1.2)]]); }
      if (C.waist) { const w = [B(0.08, 0.106, 1), B(0.05, 0), B(0.08, -0.108, 1), B(-0.01, -0.116, 1), B(-0.05, 0), B(-0.01, 0.11, 1)]; grp([[w, c(C.waist)]]); }
      if (C.bt === 'skirt') skirt();
      if (C.collar !== 'none') { const cc = c(C.collar || 'trim'); const z = fem ? 0.93 : C.wide || 1; line([B(1.075, -0.051 * z), B(1.02, -0.024 * z), B(1.0, 0.012 * z), B(1.035, 0.048 * z)], cc, C.collar === 'shirt' ? 0.02 : 0.015, 1, 'butt'); }
      if (C.sl === 'none' && !C.bare && !C.plain) line([B(1.02, -0.055), B(0.92, 0.032), B(0.76, 0.026), B(0.68, -0.04)], shD(base, 0.7), 0.008);
      if (C.swim) swimHip();
      if (C.over && !C.front) C.over(k, C.swayOwn ? B : MB);
      if (C.num && C.num[2]) { const T = bone(LF.h, LF.k), q = PX(T(0.34, 0.05)); if (f > 0 && m > 40) { ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(-Math.atan2(T.u[0], -T.u[1]) * f); ctx.fillStyle = c(C.num[1]); ctx.font = `900 ${m * 0.055}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(C.num[0], 0, 0); ctx.restore(); } } // 바지 번호는 오른쪽 다리에만
    };
    const r = 0.112, hc = add(J.hd, unit(sub(J.hd, sh)), fem ? -0.066 : -0.044), lean = Math.atan2(J.hd[0] - J.sh[0], Math.max(0.02, J.hd[1] - J.sh[1])), [t0, t1, t2, t3, t4] = HD.tilt || [0.05, 0.38, 0.3, 0.42, 0.16], tl = lean < t0 ? Math.min(t1, 0.1 - lean) : -clamp((lean - t2) * t3, -0.1, t4), ct = Math.cos(tl), st = Math.sin(tl);
    const H = (u, v, x) => { const p = [hc[0] + r * (u * ct - v * st), hc[1] + r * (u * st + v * ct)]; return x ? [p[0], p[1], 1] : p; };
    const drawLocks = () => { if (C.tail) C.tail(k, H); if (!C.locks) return; const o = C.tieAt || C.lockAt, a = H(o[0], o[1]); // 등 뒤로 늘어진 긴 머리(움직이는 반대쪽으로 흩날림)
      for (let i = 0; i < C.locks.length; i += 3) { const n = C.locks[i].length, pts = C.locks[i].map(([x, y], j) => { const s = j / (n - 1), l = Math.min(1.3, Math.abs(C.locks[i][n - 1][1]) * 2.2 + 0.2) * (C.still || 1), p = add(a, [x + (wx + fl(300, i) * 0.012) * s * s * l, y + (wy + Math.max(0, -wx - 0.08) * 0.5) * s * s * l]); p[1] = Math.max(p[1], 0.035); return p; }), h = c(C.locks[i + 2]);
        grp([[strand(pts, C.locks[i + 1]), grad(pts[0], pts[n - 1], [[0, h], [0.6, shD(h, 0.92)], [1, C.tip && C.tip[1] < -1.2 ? P.h2 : shD(h, 0.7)]])]]); line(pts.slice(0, n - 1).map((p, j) => add(p, [C.locks[i + 1][j] * 0.35, 0])), shD(h, 1.28), 0.008, 0.6); line(pts.slice(0, n - 1).map((p, j) => add(p, [-C.locks[i + 1][j] * 0.35, 0])), shD(h, 0.62), 0.007, 0.7); } };
    let nkP; const drawNeck = () => { nkP = R.neckG(H, B, fem, C.neckZ || (fem ? 0.93 : C.wide || 1), C.bare, sk(0, 1)); };
    const drawHeadC = () => {
      if (C.bare) drawNeck();
      if (C.choker) inside([nkP], () => line([H(-0.9, -0.66), H(-0.1, -0.98), H(0.6, -1.02)], c('black'), 0.017));
      if (C.hood) grp([[[B(1.1, -0.03), B(1.12, -0.085), B(1.02, -0.132), B(0.86, -0.148), B(0.76, -0.112), B(0.84, -0.05), B(0.98, 0.0)], c(C.hood)]]);
      const { face, sh: faceSh } = faceG(H, fem, look.X.rig);
      grp([[face, P.skin]]);
      inside([face], () => { fill(HD.fs ? at(H, HD.fs) : faceSh, sk(0, 1)); fill(HD.fb ? at(H, HD.fb) : [H(0, 0.7, 1), H(1.05, 0.7, 1), H(0.98, 0.06), H(0.6, 0.0), H(0.2, -0.05), H(0, 0, 1)], sk(0, 1), HD.fb ? 0.75 : 0.7);
        if (C.mask) { fill([H(-0.4, 0.0, 1), H(0.3, -0.06), H(1.2, -0.1, 1), H(1.2, -1.2, 1), H(-0.4, -1.2, 1)], c('black')); line([H(0.86, -0.12), H(0.9, -0.4), H(0.74, -0.84)], c('trim'), 0.006); } });
      // 눈·입 같은 표정은 그리지 않음(다른 선수와 같음)
      const s = clamp(wx * 0.9, -0.24, 0.14) + fl(260) * 0.014, s2 = clamp(wy * 1.2, -0.08, 0.35), bg = HD.cut && sf ? sf('bang', H(0.6, 0.2), 4.2, 0.26, 3, 0.2, 0.022) : [0, 0], bu = (bg[0] * ct + bg[1] * st) / r, bv = (-bg[0] * st + bg[1] * ct) / r;
      const hs = H(-0.4, -0.3), hang = k.hang = (x, y, q) => { const v = Math.min(1.2, -y / 0.3), w = (clamp(wx * 0.34, -0.11, 0.07) + fl(280) * 0.006) * v * v, lk = clamp(tor[0] / Math.max(0.3, tor[1]), 0, 1), p = [hs[0] + x + w + y * lk * 0.95, hs[1] + y * (1 - lk * 0.22) + (Math.abs(w) * 0.35 + clamp(wy * 0.12, -0.02, 0.05)) * v]; return q ? [p[0], p[1], 1] : p; }; // 머리에서 늘어진 점: 아래로 갈수록 움직임을 늦게 따라오고, 몸을 숙이면 등을 따라 덮임
      const pt = ([u, v, q]) => (q === 4 || q === 5 ? hang(u, v, q === 5) : q === 3 ? H(u + bu, v + bv * 0.7, 1) : q === 2 ? H(u + s, v + s2, 1) : H(u, v, q)), hr = (HD.cut || [...CUTS[fem ? 'fem' : C.hr[0]], ...CUTS[C.hr[1]], ...CUTS[C.hr[2]]]).map(pt), h = P.hair, bob = !HD.cut && C.hr[2] === 'bob';
      const drawEar = () => { if (HD.ear) { grp([[at(H, HD.ear[0]), P.skin]]); line(at(H, HD.ear[1]), sk(0, 1), 0.005); return; } const e = [H(-0.24, 0.1), H(-0.08, 0.06), H(-0.02, -0.16), H(-0.12, -0.38), H(-0.25, -0.28), H(-0.31, -0.04)]; grp([[e, P.skin]]); line([H(-0.2, 0.02), H(-0.1, -0.06), H(-0.16, -0.22)], sk(0, 1), 0.005); };
      grp([[hr, HD.cut ? grad(H(0.1, 1.3), H(-0.1, -0.5), [[0, c('hairT')], [0.5, h], [1, c('hairD')]]) : C.tip && C.tip[1] > -1.2 ? grad(H(0, C.tip[0]), H(0, C.tip[1]), [[0, h], [1, P.h2]]) : grad(H(0.3, 1.4), H(-0.4, -0.7), [[0, shD(h, 1.14)], [0.5, h], [1, shD(h, 0.7)]])]]);
      inside([hr], () => {
        if (HD.cut) return C.hairIn(k, H, f); // 머리 윤곽을 통째로 정한 선수: 결·윤기도 hairIn이 그림
        if (!(C.tip && C.tip[1] > -1.2)) fill([H(0.14, 0.14), H(-0.2, 0.26), H(-0.7, 0.18), H(-1.5, 0.0, 1), H(-1.3, -1.4, 1), H(0.2, -1.4, 1)], shD(h, 0.62), 0.55);
        const dk = shD(h, 0.62), hi = shD(h, 1.36), tied = C.hr[2] === 'tied', S = tied ? [[[0.96, 0.6], [0.3, 1.02], [-0.8, 0.8]], [[0.7, 0.4], [0.0, 0.8], [-0.86, 0.66]], [[0.1, 0.1], [-0.36, 0.4], [-0.9, 0.6]]] : bob ? [[[0.96, 0.4], [0.72, 0.86], [0.3, 1.2]], [[0.62, 0.3], [0.42, 0.8], [0.1, 1.22]], [[-0.1, 1.1], [-0.5, 0.4], [-0.5, -0.8]], [[-0.4, 1.1], [-0.86, 0.3], [-0.92, -0.8]], [[0.1, 0.8], [-0.16, 0.0], [-0.12, -0.8]]] : [[[0.96, 0.5], [0.66, 0.88], [0.16, 1.04]], [[0.64, 0.38], [0.3, 0.74], [-0.2, 0.86]], [[0.1, 1.26], [-0.36, 1.06], [-0.8, 0.66]], [[-0.24, 0.72], [-0.62, 0.5], [-0.98, 0.14]], [[-0.34, 0.24], [-0.64, 0.06], [-0.84, -0.3]]];
        for (const l of S) line(l.map((q) => H(q[0], q[1])), dk, 0.008, 0.75); if (m > 40) for (const l of S) line(l.map((q) => H(q[0] - 0.07, q[1] + 0.08)), hi, 0.007, 0.6);
        if (fem) for (const [x, y, x2, y2] of [[0.99, 0.0, 0.86, 0.84], [0.79, 0.06, 0.62, 0.92], [0.55, 0.0, 0.42, 0.94], [0.33, -0.12, 0.22, 0.86]]) line([H(x, y), H((x + x2) / 2 + 0.06, (y + y2) / 2), H(x2, y2)], dk, 0.006, 0.7); // 앞머리 갈래 결
        fill([H(0.88, 0.64), H(0.6, 0.8), H(0.2, 0.92), H(-0.34, 0.92), H(-0.28, 1.03), H(0.22, 1.08), H(0.66, 0.96)], hi, 0.4); // 윤기 띠
        if (C.hairIn) C.hairIn(k, H, f);
      });
      if (!bob && !C.noEar) drawEar();
      if (!HD.cut && (bob || C.fem)) { const a = H(0.2, 0.3), w = clamp(wx * 0.3, -0.06, 0.05), l = C.longLock || (bob ? 0.17 : 0.13); grp([[strand([a, add(a, [-0.01, -l * 0.4]), add(a, [0.004 + w * 0.5, -l * 0.75]), add(a, [-0.004 + w, -l])], [0.012, 0.017, 0.012, 0]), h]]); }
      if (C.cap) { const ca = P.a1cap ? 'a1cap' : 'a1'; // 털모자 + 콧수염 + 금 귀걸이
        const cp = [H(1.08, 0.36), H(1.1, 0.72), H(0.86, 1.24), H(0.2, 1.54), H(-0.6, 1.42), H(-1.12, 0.9), H(-1.2, 0.3), H(-1.08, 0.02, 1), H(-0.2, 0.3)]; if (C.pom) { const q = H(-0.36, 1.7), pm = []; for (let i = 0; i < 12; i++) pm.push(add(q, [Math.cos(i * TAU / 12) * (i % 2 ? 0.036 : 0.043), Math.sin(i * TAU / 12) * (i % 2 ? 0.036 : 0.043)])); grp([[pm, c('a2')]]); } grp([[cp, c(ca)]]);
        inside([cp], () => { fill([H(-1.4, 1.6, 1), H(-0.7, 1.0), H(-0.6, 0.0, 1), H(-1.4, 0.0, 1)], c(ca, 0.62), 0.6); const bd = [H(1.3, 0.2, 1), H(1.3, 0.74, 1), H(0.1, 0.78), H(-1.4, 0.5, 1), H(-1.4, -0.1, 1), H(-0.2, 0.3)]; fill(bd, c(ca, 1.12)); for (let i = -5; i <= 4; i++) line([H(i * 0.23, 0.08 + (i + 5) * 0.028), H(i * 0.23, 0.6 + (i + 5) * 0.012)], c(ca, 0.68), 0.005); line([H(1.3, 0.76), H(0.1, 0.8), H(-1.4, 0.52)], c(ca, 0.6), 0.006); });
        fill([H(0.98, -0.44), H(0.84, -0.36), H(0.62, -0.44), H(0.36, -0.36), H(0.2, -0.16, 1), H(0.3, -0.5), H(0.56, -0.64), H(0.84, -0.6), H(1.0, -0.54)], c('black')); if (C.curlM) line([H(0.24, -0.24), H(0.12, -0.12), H(0.22, 0.02), H(0.34, -0.06), H(0.26, -0.12)], c('black'), 0.0065); line([H(-0.14, -0.36), H(-0.1, -0.46), H(-0.18, -0.5)], c('gold'), 0.007); }
      if (C.head) C.head(k, H);
    };
    const own = C.own && look.X.L0 ? (C.own === 'raul' ? drawRaul : drawHero) : null, ownG = (p) => own(J, fx, fy, m0, f, look.X.L0, idx, now, ik, p); // 전용 그림 선수는 머리만 원래 그림
    if (C.aura) C.aura(k, H); drawArm(eB, hB, true); drawLocks(); if (own) { look.X.L0.hs = look.hs; ownG('b'); }
    if (C.bt === 'skirt') { drawLeg(LB, true); drawLeg(LF, false); } else { drawLeg(LB, true); shortsLeg(LB, true); if (pants) { pelvis(); drawLeg(LF, false); } else { drawLeg(LF, false); shortsLeg(LF, false); } }
    if (!C.bare) drawNeck(); drawTorso(); if (own) ownG('h'); else drawHeadC(); if (C.jacket && C.lining && !C.noCol) { // 재킷 깃: 목을 감싸는 낮은 깃 + 안감이 보이는 윗테두리(선만 목 위에 떠 보이지 않게)
      const z = fem ? 0.93 : C.wide || 1, e = [B(1.135, -0.066 * z), B(1.085, -0.03 * z), B(1.03, 0.022 * z), B(0.955, 0.06 * z)], j = c(C.jacket), cl = [[...e[0], 1], e[1], e[2], [...e[3], 1], B(0.9, 0.04 * z), B(0.93, -0.02 * z), B(0.99, -0.088 * z * (C.back ? 0.85 : 1), 1)];
      grp([[cl, j]]); inside([cl], () => { fill([B(1.2, -0.03, 1), B(0.9, -0.035, 1), B(0.9, -0.15, 1), B(1.2, -0.15, 1)], shD(j, 0.7), 0.6); line(e, c(C.lining), 0.024, 1, 'butt'); }); }
    if (C.front) C.over(k, C.swayOwn ? B : MB); // 목도리·세운 깃·고글은 목 앞에
    drawArm(eF, hF, false); SHADE = keepShade;
  }

  // 머리: 작은 얼굴 + 머리카락 덩어리(앞머리·뒷머리), 얼굴 표정은 그리지 않음(원작도 이 크기에선 거의 안 보임)
  const SHORT_HAIR = new Set(['swept', 'short', 'spiky', 'messy', 'curly', 'side']); // 남자 선수 짧은 머리 모양
  function drawHead(hd, m, f, skin, [style, hairCol], idx, now, band, eyeCol, LK) {
    LK = LK || {};
    const r = m * 0.112, cxh = hd[0], cyh = hd[1] - m * 0.012; // 애니풍: 머리 조금 크게
    const hairHi = shade(hairCol, 1.35);
    ctx.lineJoin = 'round';
    const backHair = () => {
      if (style === 'pony') {
        const sw = Math.sin(now / 240 + idx) * 0.06;
        ctx.moveTo(cxh - f * r * 0.55, cyh - r * 0.75);
        ctx.bezierCurveTo(cxh - f * r * (1.35 + sw), cyh - r * 0.75, cxh - f * r * (1.3 + sw), cyh + r * 0.2, cxh - f * r * (1.12 + sw), cyh + r * 1.55);
        ctx.quadraticCurveTo(cxh - f * r * (1.0 + sw), cyh + r * 0.5, cxh - f * r * 0.7, cyh + r * 0.05);
        ctx.closePath();
      } else if (style === 'bob') {
        ctx.moveTo(cxh - f * r * 1.05, cyh - r * 0.2);
        ctx.quadraticCurveTo(cxh - f * r * 1.15, cyh + r * 1.05, cxh - f * r * 0.1, cyh + r * 1.0);
        ctx.lineTo(cxh + f * r * 0.1, cyh + r * 0.3); ctx.closePath();
      } else if (style === 'long' || style === 'mane') { // 어깨까지 내려오는 긴 머리(갈기는 끝이 뾰족뾰족)
        const sw = Math.sin(now / 200 + idx) * 0.06;
        ctx.moveTo(cxh + f * r * 0.2, cyh - r * 0.9);
        ctx.quadraticCurveTo(cxh - f * r * (1.35 + sw), cyh - r * 0.9, cxh - f * r * (1.25 + sw), cyh + r * 2.3);
        if (style === 'mane') for (let i = 0; i < 4; i++) { ctx.lineTo(cxh - f * r * (1.0 - i * 0.22), cyh + r * (1.75 + (i % 2) * 0.55)); }
        else ctx.quadraticCurveTo(cxh - f * r * 0.6, cyh + r * 2.4, cxh - f * r * 0.25, cyh + r * 1.9);
        ctx.lineTo(cxh - f * r * 0.1, cyh + r * 0.3); ctx.closePath();
      } else if (style === 'twin') { // 양갈래: 뒤쪽 아래로 두 가닥
        const sw = Math.sin(now / 160 + idx) * 0.08;
        for (const [ox, oy] of [[0.55, 0.1], [0.2, 0.25]]) {
          ctx.moveTo(cxh - f * r * ox, cyh + r * oy - r * 0.3);
          ctx.quadraticCurveTo(cxh - f * r * (ox + 0.95 + sw), cyh + r * (oy + 0.4), cxh - f * r * (ox + 0.6 + sw), cyh + r * (oy + 1.6));
          ctx.quadraticCurveTo(cxh - f * r * (ox + 0.35), cyh + r * (oy + 0.7), cxh - f * r * (ox - 0.05), cyh + r * (oy + 0.15)); ctx.closePath();
        }
      } else if (style === 'bun') { // 뒤통수 위 똥머리
        const [bxu, byv, brr] = LK.X && LK.X.bunTop ? [-0.1, -1.42, 0.36] : [0.55, -1.05, 0.45]; // bunTop: 정수리 위로 높이 묶은 상투
        if (LK.X && LK.X.bunTop) { const [bx2, by2] = [-bxu, byv]; ctx.moveTo(cxh - f * r * bx2 + r * brr, cyh + r * by2); ctx.arc(cxh - f * r * bx2, cyh + r * by2, r * brr, 0, TAU);
          const sw = Math.sin(now / 200 + idx) * 0.05; ctx.moveTo(cxh - f * r * (bx2 + 0.1), cyh + r * (by2 - 0.3)); ctx.quadraticCurveTo(cxh - f * r * (bx2 + 0.45 + sw), cyh + r * (by2 - 0.5), cxh - f * r * (bx2 + 0.62 + sw), cyh + r * (by2 - 0.22)); ctx.quadraticCurveTo(cxh - f * r * (bx2 + 0.4), cyh + r * (by2 - 0.32), cxh - f * r * (bx2 + 0.2), cyh + r * (by2 - 0.1)); ctx.closePath(); // 상투에서 삐져나온 머리
          ctx.moveTo(cxh - f * r * (bx2 - 0.1), cyh + r * (by2 - 0.3)); ctx.quadraticCurveTo(cxh - f * r * (bx2 - 0.3 - sw), cyh + r * (by2 - 0.62), cxh - f * r * (bx2 - 0.45 - sw), cyh + r * (by2 - 0.45)); ctx.quadraticCurveTo(cxh - f * r * (bx2 - 0.28), cyh + r * (by2 - 0.42), cxh - f * r * (bx2 - 0.15), cyh + r * (by2 - 0.1)); ctx.closePath();
          ctx.moveTo(cxh - f * r * 0.9, cyh + r * 0.0); ctx.bezierCurveTo(cxh - f * r * (1.25 + sw), cyh + r * 0.45, cxh - f * r * (0.85 + sw), cyh + r * 0.8, cxh - f * r * (1.1 + sw), cyh + r * 1.15); ctx.quadraticCurveTo(cxh - f * r * (0.7 + sw), cyh + r * 0.7, cxh - f * r * 0.7, cyh + r * 0.15); ctx.closePath(); // 뒷목으로 늘어진 웨이브 한 가닥
        } else { ctx.moveTo(cxh - f * r * bxu + r * brr, cyh + r * byv); ctx.arc(cxh - f * r * bxu, cyh + r * byv, r * brr, 0, TAU); }
      } else if (style === 'hipony') { // 높이 묶은 긴 포니테일: 묶은 곳에서 여러 가닥으로 갈라져 끝이 뾰족하게 휘날림(한 덩어리 X)
        const bx = cxh - f * r * 0.7, by = cyh - r * 1.0, PL = (LK.X && LK.X.ponyLen) || 1, X2 = (u) => bx - f * r * u, Y2 = (v) => by + r * (v > 0.3 ? 0.3 + (v - 0.3) * PL : v); // ponyLen: 포니테일 길이 배율
        const sw = Math.sin(now / 260 + idx) * 0.07, sw2 = Math.sin(now / 190 + idx * 1.7) * 0.05;
        // 묶은 곳에서 살짝 뒤로 나왔다가 무게 때문에 등 쪽으로 흘러내림(공중에 떠 있지 않게), 끝은 세 갈래
        ctx.moveTo(X2(-0.15), Y2(-0.12));
        ctx.bezierCurveTo(X2(0.75), Y2(-0.45), X2(1.2 + sw), Y2(0.2), X2(1.12 + sw2), Y2(1.5));
        ctx.quadraticCurveTo(X2(1.08 + sw2), Y2(2.5), X2(0.92 + sw2), Y2(3.15));       // 끝 1(가장 김)
        ctx.quadraticCurveTo(X2(0.86 + sw2), Y2(2.6), X2(0.72 + sw2), Y2(2.45));
        ctx.quadraticCurveTo(X2(0.7 + sw2), Y2(2.75), X2(0.55 + sw2), Y2(2.9));        // 끝 2
        ctx.quadraticCurveTo(X2(0.58 + sw), Y2(2.25), X2(0.45 + sw), Y2(2.1));
        ctx.quadraticCurveTo(X2(0.42 + sw), Y2(2.3), X2(0.3 + sw), Y2(2.4));           // 끝 3(짧음)
        ctx.bezierCurveTo(X2(0.5 + sw), Y2(1.3), X2(0.55), Y2(0.5), X2(0.1), Y2(0.25));
        ctx.closePath();
        // 얼굴 옆으로 흘러내린 가는 옆머리 두 가닥
        for (const [ox, len, ph] of [[-0.85, 1.7, 0], [-0.55, 1.35, 1.3]]) {
          const sw = Math.sin(now / 160 + idx + ph) * 0.05;
          ctx.moveTo(cxh + f * r * (ox + 0.12), cyh - r * 0.3); ctx.quadraticCurveTo(cxh + f * r * (ox - 0.2 + sw), cyh + r * (len * 0.5), cxh + f * r * (ox + 0.05 + sw), cyh + r * len);
          ctx.quadraticCurveTo(cxh + f * r * (ox + 0.05), cyh + r * (len * 0.45), cxh + f * r * (ox + 0.3), cyh - r * 0.2); ctx.closePath();
        }
      } else if (style === 'wavy') { // 어깨 길이 웨이브(끝은 물결)
        const sw = Math.sin(now / 220 + idx) * 0.05;
        ctx.moveTo(cxh + f * r * 0.35, cyh - r * 1.0);
        ctx.quadraticCurveTo(cxh - f * r * (1.6 + sw), cyh - r * 1.05, cxh - f * r * (1.35 + sw), cyh + r * 0.9);
        for (let i = 0; i < 4; i++) { const u = i / 3; ctx.quadraticCurveTo(cxh - f * r * (1.55 - u * 0.9), cyh + r * (1.9 + (i % 2) * 0.25), cxh - f * r * (1.15 - u * 0.95), cyh + r * (1.55 + (i % 2) * 0.3)); }
        ctx.lineTo(cxh + f * r * 0.1, cyh + r * 0.6); ctx.closePath();
      } else if (style === 'twinlong') { // 긴 생머리 + 위쪽에 작은 양갈래
        const sw = Math.sin(now / 200 + idx) * 0.08;
        ctx.moveTo(cxh + f * r * 0.3, cyh - r * 1.0);
        ctx.quadraticCurveTo(cxh - f * r * (1.6 + sw), cyh - r * 0.9, cxh - f * r * (1.5 + sw), cyh + r * 2.9);
        ctx.quadraticCurveTo(cxh - f * r * 0.9, cyh + r * 2.6, cxh - f * r * 0.3, cyh + r * 2.2);
        ctx.lineTo(cxh - f * r * 0.0, cyh + r * 0.5); ctx.closePath();
        for (const [ox, oy] of [[0.2, -1.1], [-0.75, -0.95]]) { // 작은 양갈래
          ctx.moveTo(cxh - f * r * ox, cyh + r * oy);
          ctx.quadraticCurveTo(cxh - f * r * (ox + 0.75 + sw), cyh + r * (oy - 0.55), cxh - f * r * (ox + 0.95 + sw), cyh + r * (oy + 0.35));
          ctx.quadraticCurveTo(cxh - f * r * (ox + 0.45), cyh + r * (oy + 0.05), cxh - f * r * (ox - 0.1), cyh + r * (oy + 0.25)); ctx.closePath();
        }
      } else if (style === 'buns') { // 양쪽 똥머리 + 옆으로 늘어진 소용돌이 컬
        for (const ox of [0.75, -0.3]) { ctx.moveTo(cxh - f * r * ox + r * 0.42, cyh - r * 1.15); ctx.arc(cxh - f * r * ox, cyh - r * 1.15, r * 0.42, 0, TAU); }
        const sw = Math.sin(now / 180 + idx) * 0.06;
        for (const ox of [0.85, -0.6]) { // 드릴 컬
          for (let i = 0; i < 3; i++) { const yy = cyh + r * (0.35 + i * 0.42), rr = r * (0.3 - i * 0.04); ctx.moveTo(cxh - f * r * (ox + sw) + rr, yy); ctx.arc(cxh - f * r * (ox + sw), yy, rr, 0, TAU); }
        }
      } else if (style === 'curly') { // 곱슬: 머리 둘레가 동글동글 부풀어 있음
        for (const [ax, ay, rr] of [[-0.9, -0.55, 0.5], [-0.45, -1.05, 0.52], [0.15, -1.15, 0.5], [0.7, -0.9, 0.42], [-1.05, 0.05, 0.42]]) {
          ctx.moveTo(cxh + f * r * ax + r * rr, cyh + r * ay); ctx.arc(cxh + f * r * ax, cyh + r * ay, r * rr, 0, TAU);
        }
      } else {
        ctx.moveTo(cxh, cyh);
      }
    };
    const face = () => {
      ctx.moveTo(cxh - f * r * 0.85, cyh - r * 0.2);
      ctx.quadraticCurveTo(cxh - f * r * 0.95, cyh - r * 1.0, cxh + f * r * 0.05, cyh - r * 1.0);
      ctx.quadraticCurveTo(cxh + f * r * 0.95, cyh - r * 0.95, cxh + f * r * 0.92, cyh + r * 0.05);
      if (LK.X && LK.X.face) { // 옆얼굴 윤곽(애니풍): 눈가 살짝 들어감 → 작고 오똑한 코끝 → 짧은 인중 → 작은 입술 → 뾰족하고 갸름한 V라인 턱
        const P = (u, v) => [cxh + f * r * u, cyh + r * v], Q2 = (c, e) => { const a2 = P(...c), b2 = P(...e); ctx.quadraticCurveTo(a2[0], a2[1], b2[0], b2[1]); };
        // 일러스트 기준 옆얼굴: 코끝·입술은 또렷하게 보이고, 턱끝은 작고 갸름하게(앞으로 내밀지 않음)
        Q2([0.93, 0.2], [0.958, 0.37]);   // 완만한 콧대
        Q2([1.012, 0.42], [0.995, 0.467]); // 코끝
        Q2([0.932, 0.5], [0.922, 0.555]); // 코밑
        Q2([0.968, 0.61], [0.928, 0.665]); // 입술
        Q2([0.902, 0.71], [0.908, 0.76]); // 입술 밑 오목
        Q2([0.915, 0.84], [0.87, 0.9]);   // 작은 턱끝
        Q2([0.72, 1.0], [0.42, 1.04]);    // 갸름한 턱선
      } else
      ctx.quadraticCurveTo(cxh + f * r * 0.9, cyh + r * 0.75, cxh + f * r * 0.42, cyh + r * 1.08); // 턱
      ctx.quadraticCurveTo(cxh - f * r * 0.25, cyh + r * 1.05, cxh - f * r * 0.6, cyh + r * 0.55);
      ctx.closePath();
    };
    const hair = () => {
      if (style === 'buzz' || style === 'mohawk') { // 아주 짧은 머리: 머리통에 붙은 얇은 덮개(옆은 낮게)
        ctx.moveTo(cxh - f * r * 0.9, cyh + r * 0.2);
        ctx.quadraticCurveTo(cxh - f * r * 1.02, cyh - r * 1.06, cxh + f * r * 0.1, cyh - r * 1.06);
        ctx.quadraticCurveTo(cxh + f * r * 0.92, cyh - r * 1.0, cxh + f * r * 0.92, cyh - r * 0.35);
        ctx.quadraticCurveTo(cxh + f * r * 0.4, cyh - r * 0.62, cxh - f * r * 0.35, cyh - r * 0.3);
        ctx.quadraticCurveTo(cxh - f * r * 0.55, cyh - r * 0.05, cxh - f * r * 0.6, cyh + r * 0.25); ctx.closePath();
        if (style === 'mohawk') { // 가운데만 높게 솟은 닭벼슬
          ctx.moveTo(cxh + f * r * 0.75, cyh - r * 0.95);
          for (let i = 0; i <= 5; i++) { const u = i / 5; ctx.lineTo(cxh + f * r * (0.75 - u * 1.75) + f * r * 0.1, cyh - r * (1.55 + (i % 2) * 0.2 - u * 0.2)); }
          ctx.lineTo(cxh - f * r * 1.0, cyh - r * 0.6); ctx.quadraticCurveTo(cxh, cyh - r * 1.25, cxh + f * r * 0.75, cyh - r * 0.95); ctx.closePath();
        }
        return;
      }
      // 애니풍 머리: 정수리가 볼록한 덩어리 + 끝이 뾰족한 앞머리 갈래(길이 제각각) + 얼굴 옆으로 내려오는 옆머리(머리 덩어리에 붙음)
      const X = (u) => cxh + f * r * u, Y = (v) => cyh + r * v;
      // 머리 덩어리: 뒤통수·옆(귀 부분)까지 덮고 얼굴은 앞쪽만 보이게 — 대머리 모자처럼 보이던 문제
      // 짧은 머리(남자 선수 대부분): 뒷머리는 목덜미 위, 옆머리는 귀 위에서 끝(턱까지 내려오면 단발처럼 보임)
      const shortCut = SHORT_HAIR.has(style) && !LK.fem, nape = shortCut ? 0.18 : 0.62, ear = shortCut ? -0.05 : 0.42;
      ctx.moveTo(X(-0.98), Y(nape));
      ctx.bezierCurveTo(X(-1.3), Y(-0.5), X(-0.75), Y(-1.42), X(0.12), Y(-1.3));
      ctx.bezierCurveTo(X(0.85), Y(-1.22), X(1.15), Y(-0.7), X(1.04), Y(-0.15));
      ctx.quadraticCurveTo(X(0.6), Y(-0.55), X(0.05), Y(-0.42));
      ctx.quadraticCurveTo(X(-0.12), Y(-0.15), X(-0.02), Y(ear));   // 귀 앞 옆선
      ctx.quadraticCurveTo(X(-0.4), Y(nape + (shortCut ? 0.05 : 0)), X(-0.98), Y(nape)); ctx.closePath();
      const lock = (x0, x1, tipX, tipY, bend) => { // 앞머리 한 갈래: 위쪽 두 점에서 끝(뾰족)까지 살짝 휘게
        ctx.moveTo(X(x0), Y(-0.55)); ctx.quadraticCurveTo(X((x0 + tipX) / 2 + bend), Y((tipY - 0.55) / 2), X(tipX), Y(tipY));
        ctx.quadraticCurveTo(X((x1 + tipX) / 2 + bend * 0.6), Y((tipY - 0.6) / 2), X(x1), Y(-0.6)); ctx.closePath();
      };
      if (style === 'swept') { // 앞머리를 위·뒤로 넘김: 이마 위로 살짝 솟은 앞머리 + 이마에 한 가닥
        ctx.moveTo(X(1.04), Y(-0.15)); ctx.quadraticCurveTo(X(1.18), Y(-0.7), X(0.85), Y(-1.15)); ctx.quadraticCurveTo(X(0.95), Y(-0.6), X(0.6), Y(-0.48)); ctx.quadraticCurveTo(X(0.85), Y(-0.4), X(1.04), Y(-0.15)); ctx.closePath(); // 이마 위로 넘긴 앞머리 결
      } else if (style === 'side') { // 한쪽으로 길게 내린 앞머리(눈을 덮음)
        ctx.moveTo(X(-0.2), Y(-1.15)); ctx.bezierCurveTo(X(0.9), Y(-1.15), X(1.25), Y(-0.4), X(1.0), Y(0.45));
        ctx.lineTo(X(0.82), Y(0.05)); ctx.lineTo(X(0.7), Y(0.35)); ctx.quadraticCurveTo(X(0.55), Y(-0.25), X(0.05), Y(-0.55)); ctx.closePath();
        lock(0.15, -0.25, -0.05, -0.05, 0.05);
      } else {
        // 앞머리: 이마를 덮는 한 장의 커튼, 아래 끝만 부드러운 뾰족 갈래(사이가 비지 않게 — 빗살처럼 보이던 문제)
        const fr = LK.X && LK.X.face ? [[0.98, 0.12], [0.9, -0.16], [0.83, 0.05], [0.72, -0.2], [0.6, 0.03], [0.46, -0.22], [0.32, 0.1], [0.12, -0.26], [-0.22, -0.3]] // 눈 높이까지 내려오는 길고 가는 앞머리(사이로 눈이 보임)
          : [[0.98, -0.04], [0.86, -0.3], [0.7, 0.02], [0.56, -0.26], [0.4, -0.06], [0.26, -0.3], [0.1, -0.16], [-0.06, -0.36], [-0.22, -0.3]];
        ctx.moveTo(X(1.05), Y(-0.6)); ctx.lineTo(X(1.04), Y(-0.2));
        for (let i = 0; i < fr.length; i++) { const [px, py] = fr[i], prev = i ? fr[i - 1] : [1.04, -0.2]; ctx.quadraticCurveTo(X((px + prev[0]) / 2 + (i % 2 ? 0.02 : -0.02)), Y((py + prev[1]) / 2 + (i % 2 ? 0.06 : -0.04)), X(px), Y(py)); }
        ctx.quadraticCurveTo(X(-0.4), Y(-0.6), X(-0.3), Y(-1.0)); ctx.quadraticCurveTo(X(0.5), Y(-1.15), X(1.05), Y(-0.6)); ctx.closePath();
      }
      if (style !== 'buzz' && style !== 'swept' && !(SHORT_HAIR.has(style) && !LK.fem)) { // 옆머리: 귀 앞으로 내려와 볼을 살짝 덮음(머리 덩어리에 붙어 있음)
        ctx.moveTo(X(-0.22), Y(-0.6)); ctx.quadraticCurveTo(X(-0.32), Y(0.15), X(-0.12), Y(0.72));
        ctx.quadraticCurveTo(X(-0.3), Y(0.4), X(-0.55), Y(0.15)); ctx.quadraticCurveTo(X(-0.6), Y(-0.35), X(-0.22), Y(-0.6)); ctx.closePath();
      }
      if (style === 'messy' || style === 'mane') { // 사방으로 뻗친 부스스한 끝
        for (const [ax, ay, bx2, by2, cx2, cy2] of [[-0.95, -0.7, -1.5, -0.95, -1.05, -0.3], [-0.35, -1.2, -0.6, -1.7, 0.0, -1.25], [0.35, -1.22, 0.6, -1.65, 0.75, -1.05], [0.95, -0.65, 1.35, -0.75, 1.02, -0.3]]) {
          ctx.moveTo(X(ax), Y(ay)); ctx.quadraticCurveTo(X((ax + bx2) / 2 + 0.1), Y((ay + by2) / 2), X(bx2), Y(by2)); ctx.quadraticCurveTo(X((cx2 + bx2) / 2), Y((cy2 + by2) / 2 + 0.1), X(cx2), Y(cy2)); ctx.closePath();
        }
      }
      if (style === 'spiky') {
        for (const [ax, ay, bx2, by2, cx2, cy2] of [[-0.75, -0.95, -1.5, -1.25, -1.05, -0.4], [-0.15, -1.25, -0.55, -1.75, -0.62, -1.0], [0.45, -1.2, 0.35, -1.7, 0.85, -0.95]]) {
          ctx.moveTo(X(ax), Y(ay)); ctx.lineTo(X(bx2), Y(by2)); ctx.lineTo(X(cx2), Y(cy2)); ctx.closePath();
        }
      }
    };
    const hoodBack = () => { // 후드(머리 뒤를 감쌈)
      ctx.moveTo(cxh + f * r * 0.9, cyh - r * 0.6);
      ctx.quadraticCurveTo(cxh + f * r * 0.6, cyh - r * 1.55, cxh - f * r * 0.5, cyh - r * 1.45);
      ctx.quadraticCurveTo(cxh - f * r * 1.65, cyh - r * 1.0, cxh - f * r * 1.35, cyh + r * 1.2);
      ctx.quadraticCurveTo(cxh - f * r * 0.6, cyh + r * 1.6, cxh + f * r * 0.1, cyh + r * 1.15);
      ctx.quadraticCurveTo(cxh - f * r * 0.65, cyh + r * 0.2, cxh - f * r * 0.55, cyh - r * 0.5);
      ctx.quadraticCurveTo(cxh, cyh - r * 1.05, cxh + f * r * 0.9, cyh - r * 0.6); ctx.closePath();
    };
    const hoodRim = () => { // 이마 위로 덮인 후드 테두리
      ctx.moveTo(cxh + f * r * 1.05, cyh - r * 0.35);
      ctx.quadraticCurveTo(cxh + f * r * 0.7, cyh - r * 1.45, cxh - f * r * 0.55, cyh - r * 1.38);
      ctx.quadraticCurveTo(cxh - f * r * 0.1, cyh - r * 1.12, cxh + f * r * 0.85, cyh - r * 0.5); ctx.closePath();
    };
    const sh0 = [];
    if (LK.hood) sh0.push({ col: LK.hood, path: hoodBack });
    sh0.push({ col: hairCol, path: backHair }, { col: skin, path: face });
    layer(sh0);
    const sh1 = [{ col: hairCol, path: hair }];
    if (LK.hood) sh1.push({ col: shade(LK.hood, 1.1), path: hoodRim });
    layer(sh1);
    if (style === 'hipony') { // 포니테일 결: 가닥 사이 어두운 선 + 윤기(한 덩어리처럼 안 보이게)
      ctx.save(); ctx.beginPath(); backHair(); ctx.clip(); ctx.lineCap = 'round';
      const bx = cxh - f * r * 0.7, by = cyh - r * 1.0, PL = (LK.X && LK.X.ponyLen) || 1, X2 = (u) => bx - f * r * u, Y2 = (v) => by + r * (v > 0.3 ? 0.3 + (v - 0.3) * PL : v), sw = Math.sin(now / 260 + idx) * 0.07;
      ctx.strokeStyle = shade(hairCol, 0.55); ctx.lineWidth = Math.max(0.8, r * 0.07); ctx.globalAlpha = 0.7;
      for (const [e1, e2] of [[0.72, 2.45], [0.45, 2.1]]) { ctx.beginPath(); ctx.moveTo(X2(0.35), Y2(0.0)); ctx.quadraticCurveTo(X2(0.95 + sw), Y2(0.6), X2(e1 + sw), Y2(e2)); ctx.stroke(); }
      if (LK.X && LK.X.ponyStreak) { ctx.strokeStyle = LK.X.ponyStreak; ctx.globalAlpha = 0.85; ctx.lineWidth = r * 0.16; // 포니테일 안쪽의 다른 색 가닥(브릿지)
        for (const [e1, e2, s0] of [[0.7, 2.8, 0.75]]) { ctx.beginPath(); ctx.moveTo(X2(s0), Y2(0.1)); ctx.quadraticCurveTo(X2(1.0 + sw), Y2(0.9), X2(e1 + sw), Y2(e2)); ctx.stroke(); } }
      ctx.strokeStyle = hairHi; ctx.globalAlpha = 0.4; ctx.lineWidth = Math.max(0.8, r * 0.09);
      ctx.beginPath(); ctx.moveTo(X2(0.4), Y2(-0.3)); ctx.quadraticCurveTo(X2(1.0 + sw), Y2(-0.1), X2(1.02 + sw), Y2(1.1)); ctx.stroke();
      ctx.restore(); ctx.globalAlpha = 1;
    }
    if (LK.hairTip && (style === 'wavy' || style === 'long')) { // 머리끝 브릿지 색(초록 등)
      ctx.save(); ctx.beginPath(); backHair(); ctx.clip();
      const tg = ctx.createLinearGradient(0, cyh + r * 0.9, 0, cyh + r * 2.2); tg.addColorStop(0, 'rgba(0,0,0,0)'); tg.addColorStop(1, LK.hairTip);
      ctx.fillStyle = tg; ctx.fillRect(cxh - r * 3, cyh, r * 6, r * 3); ctx.restore();
    }
    else if (LK.hairTip) { // 짧은 머리: 아랫부분(옆·뒤 끝)만 브릿지 색
      ctx.save(); ctx.beginPath(); backHair(); hair(); ctx.clip();
      const hi = SHORT_HAIR.has(style) ? -0.75 : -0.1, tg = ctx.createLinearGradient(0, cyh + r * hi, 0, cyh + r * (hi + 0.65)); tg.addColorStop(0, 'rgba(0,0,0,0)'); tg.addColorStop(1, LK.hairTip);
      ctx.fillStyle = tg; ctx.fillRect(cxh - r * 3, cyh - r * 0.2, r * 6, r * 3); ctx.restore();
    }
    if (LK.goggles) { // 머리 위 고글
      ctx.lineWidth = Math.max(1.2, r * 0.13); ctx.strokeStyle = '#d9dde6';
      for (const ox of [0.35, -0.3]) { const gx = cxh + f * r * ox, gy = cyh - r * 1.05; ctx.fillStyle = LK.goggles; ctx.beginPath(); ctx.arc(gx, gy, r * 0.3, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(gx - r * 0.08, gy - r * 0.08, r * 0.09, 0, TAU); ctx.fill(); }
    }
    if (LK.ribbon && style === 'hipony') { // 포니테일 묶은 곳 리본(나풀거림)
      const bx = cxh - f * r * 0.75, by = cyh - r * 1.05, wv = Math.sin(now / 110 + idx) * r * 0.2;
      ctx.fillStyle = LK.ribbon; ctx.strokeStyle = shade(LK.ribbon, 0.7); ctx.lineWidth = Math.max(0.8, r * 0.06);
      for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + s2 * r * 0.55, by - r * 0.55 + wv, bx + s2 * r * 0.6, by - r * 0.05); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.strokeStyle = LK.ribbon; ctx.lineWidth = Math.max(1, r * 0.12); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx - f * r * 0.7, by + r * 0.3 + wv, bx - f * r * 1.2, by + r * 0.1 - wv); ctx.stroke();
    }
    // 머리 윤기: 머리 위쪽을 가로지르는 밝은 띠(천사 고리) + 아래로 갈수록 어둡게 + 가는 머리결 — 머리 안에서만
    if (style !== 'buzz') {
      ctx.save(); ctx.beginPath(); hair(); ctx.clip();
      const gy0 = cyh - r * 1.3, gy1 = cyh + r * 0.6, hg = ctx.createLinearGradient(0, gy0, 0, gy1);
      hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.62, 'rgba(0,0,0,0)'); hg.addColorStop(1, 'rgba(10,0,20,.28)');
      ctx.fillStyle = hg; ctx.fillRect(cxh - r * 2, gy0, r * 4, gy1 - gy0);
      ctx.strokeStyle = hairHi; ctx.globalAlpha = 0.45; ctx.lineWidth = Math.max(1, r * 0.13); ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { const u = -0.55 + i * 0.38; ctx.beginPath(); ctx.moveTo(cxh + f * r * (u - 0.12), cyh - r * (0.72 + 0.12 * Math.cos(u))); ctx.lineTo(cxh + f * r * (u + 0.12), cyh - r * (0.78 + 0.12 * Math.cos(u + 0.2))); ctx.stroke(); } // 천사 고리(끊긴 짧은 획들)
      ctx.restore(); ctx.globalAlpha = 1;
    }
    const XH = LK.X || {}, XX = (u) => cxh + f * r * u, YY = (v) => cyh + r * v;
    if (XH.mask) { // 얼굴 아래쪽을 덮는 마스크
      ctx.save(); ctx.beginPath(); face(); ctx.clip(); ctx.fillStyle = XH.mask; ctx.beginPath(); ctx.moveTo(XX(-0.15), YY(0.0)); ctx.lineTo(XX(1.3), YY(-0.05)); ctx.lineTo(XX(1.3), YY(1.4)); ctx.lineTo(XX(-0.15), YY(1.4)); ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.strokeStyle = XH.mask; ctx.lineWidth = Math.max(0.8, r * 0.08); ctx.beginPath(); ctx.moveTo(XX(-0.1), YY(0.1)); ctx.lineTo(XX(-0.5), YY(-0.05)); ctx.stroke(); }
    if (XH.frontLock) { // 귀 앞으로 내려와 어깨·가슴 위에 걸치는 긴 옆머리(몸 앞에 그려짐)
      const sw = Math.sin(now / 170 + idx) * 0.06, L2 = XH.frontLock;
      layer([{ col: hairCol, path: () => { ctx.moveTo(XX(0.05), YY(-0.45)); ctx.bezierCurveTo(XX(-0.2 + sw), YY(0.6), XX(-0.05 + sw), YY(L2 * 0.7), XX(0.12 + sw), YY(L2));
        ctx.quadraticCurveTo(XX(0.26 + sw), YY(L2 * 0.6), XX(0.3), YY(0.5)); ctx.quadraticCurveTo(XX(0.34), YY(-0.1), XX(0.36), YY(-0.4)); ctx.closePath(); } }]);
      ctx.strokeStyle = hairHi; ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(0.6, r * 0.05); ctx.beginPath(); ctx.moveTo(XX(0.15), YY(-0.2)); ctx.quadraticCurveTo(XX(0.02 + sw), YY(L2 * 0.5), XX(0.1 + sw), YY(L2 * 0.85)); ctx.stroke(); ctx.globalAlpha = 1; }
    if (XH.ponyBun && style === 'hipony') { const bx = XX(-0.72), by = YY(-1.02), br = r * 0.4; // 포니테일 묶은 곳의 똥머리 + 금빛 비녀와 늘어진 장식
      ctx.fillStyle = hairCol; ctx.strokeStyle = OUT; ctx.lineWidth = LW * 1.2; ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = shade(hairCol, 0.6); ctx.lineWidth = Math.max(0.7, r * 0.05); ctx.beginPath(); ctx.arc(bx, by, br * 0.6, -0.5, 2.2); ctx.stroke();
      if (XH.ponyStreak) { ctx.strokeStyle = XH.ponyStreak; ctx.lineWidth = r * 0.14; ctx.beginPath(); ctx.arc(bx, by, br * 0.75, 1.6, 3.4); ctx.stroke(); }
      if (XH.hairpin) { const g = XH.hairpin, sw = Math.sin(now / 150 + idx) * r * 0.05; ctx.strokeStyle = g; ctx.lineWidth = Math.max(0.8, r * 0.06); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx + f * r * 0.25, by - r * 0.5); ctx.lineTo(bx - f * r * 0.35, by + r * 0.4); ctx.stroke(); // 비녀
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx + f * r * 0.27, by - r * 0.54, r * 0.07, 0, TAU); ctx.fill();
        const tx = bx - f * r * 0.42, ty = by + r * 0.15; ctx.lineWidth = Math.max(0.6, r * 0.035);
        for (let i = 0; i < 3; i++) { const x0 = tx - f * r * 0.12 * i, len = r * (0.6 + (i % 2) * 0.2); ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(x0, ty); ctx.lineTo(x0 + sw, ty + len); ctx.stroke();
          ctx.fillStyle = '#5fd8c8'; ctx.beginPath(); ctx.moveTo(x0 + sw, ty + len); ctx.lineTo(x0 + sw + r * 0.06, ty + len + r * 0.1); ctx.lineTo(x0 + sw, ty + len + r * 0.2); ctx.lineTo(x0 + sw - r * 0.06, ty + len + r * 0.1); ctx.closePath(); ctx.fill(); } } } // 장식 끝의 민트 보석
    if (XH.flower) { const fx = XX(-0.62), fy = YY(-0.72); ctx.fillStyle = XH.flower; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * r * 0.13, fy + Math.sin(a) * r * 0.13, r * 0.1, 0, TAU); ctx.fill(); } ctx.fillStyle = shade(XH.flower, 0.7); ctx.beginPath(); ctx.arc(fx, fy, r * 0.07, 0, TAU); ctx.fill(); } // 머리 묶은 곳의 꽃 장식
    if (XH.streak) { ctx.save(); ctx.beginPath(); hair(); ctx.clip(); ctx.fillStyle = XH.streak; ctx.beginPath(); ctx.moveTo(XX(0.1), YY(-1.25)); ctx.quadraticCurveTo(XX(0.6), YY(-1.0), XX(0.75), YY(-0.25)); ctx.lineTo(XX(0.45), YY(-0.3)); ctx.quadraticCurveTo(XX(0.35), YY(-0.95), XX(-0.15), YY(-1.15)); ctx.closePath(); ctx.fill(); ctx.restore(); } // 앞머리의 다른 색 브릿지
    if (XH.glasses) { ctx.strokeStyle = XH.glasses; ctx.lineWidth = Math.max(0.8, r * 0.055); ctx.beginPath(); ctx.ellipse(XX(0.72), YY(0.02), r * 0.2, r * 0.18, 0, 0, TAU); ctx.stroke(); // 동그란 안경(옆모습: 알 하나 + 다리)
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(XX(0.72), YY(0.02), r * 0.18, r * 0.16, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(XX(0.52), YY(-0.02)); ctx.lineTo(XX(-0.1), YY(-0.06)); ctx.stroke(); }
    if (XH.mustache) { ctx.fillStyle = XH.mustache; ctx.beginPath(); ctx.moveTo(XX(1.0), YY(0.36)); ctx.quadraticCurveTo(XX(0.72), YY(0.28), XX(0.5), YY(0.46)); ctx.quadraticCurveTo(XX(0.4), YY(0.6), XX(0.28), YY(0.36)); ctx.quadraticCurveTo(XX(0.36), YY(0.72), XX(0.62), YY(0.56)); ctx.quadraticCurveTo(XX(0.82), YY(0.5), XX(1.0), YY(0.54)); ctx.closePath(); ctx.fill(); } // 끝이 말린 굵은 콧수염 // 끝이 말린 콧수염
    if (XH.knitCap) { const bc = XH.knitCap; ctx.fillStyle = bc; ctx.strokeStyle = shade(bc, 0.6); ctx.lineWidth = Math.max(0.8, r * 0.06); // 털모자(니트 비니, pom: 방울)
      ctx.beginPath(); ctx.moveTo(XX(-1.12), YY(-0.02)); ctx.bezierCurveTo(XX(-1.35), YY(-1.7), XX(1.2), YY(-1.85), XX(1.08), YY(-0.15)); ctx.quadraticCurveTo(XX(0.0), YY(-0.38), XX(-1.12), YY(-0.02)); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = shade(bc, 0.8); ctx.lineWidth = Math.max(0.6, r * 0.04); for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(XX(i * 0.22), YY(-0.32)); ctx.lineTo(XX(i * 0.18), YY(-1.25 + Math.abs(i) * 0.05)); ctx.stroke(); } // 니트 결
      ctx.strokeStyle = shade(bc, 0.75); ctx.lineWidth = Math.max(1.5, r * 0.22); ctx.beginPath(); ctx.moveTo(XX(-1.1), YY(-0.14)); ctx.quadraticCurveTo(XX(0.0), YY(-0.5), XX(1.06), YY(-0.27)); ctx.stroke();
      if (XH.pom) { ctx.fillStyle = XH.pom; ctx.strokeStyle = shade(XH.pom, 0.7); ctx.lineWidth = Math.max(0.8, r * 0.05); ctx.beginPath(); ctx.arc(XX(-0.35), YY(-1.62), r * 0.3, 0, TAU); ctx.fill(); ctx.stroke(); } }
    if (XH.shades) { ctx.fillStyle = XH.shades; ctx.strokeStyle = '#111116'; ctx.lineWidth = Math.max(0.8, r * 0.06); // 얼굴에 쓴 선글라스(옆모습: 렌즈 하나 + 다리)
      ctx.beginPath(); ctx.moveTo(XX(0.52), YY(-0.12)); ctx.lineTo(XX(1.0), YY(-0.1)); ctx.lineTo(XX(0.96), YY(0.14)); ctx.quadraticCurveTo(XX(0.7), YY(0.2), XX(0.55), YY(0.08)); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(XX(0.52), YY(-0.1)); ctx.lineTo(XX(-0.1), YY(-0.06)); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(XX(0.68), YY(-0.06), f * r * 0.16, r * 0.04); }
    if (XH.shadesUp) { ctx.strokeStyle = '#141418'; ctx.lineWidth = Math.max(1, r * 0.1); ctx.fillStyle = XH.shadesUp; // 머리 위로 올린 선글라스
      for (const ox of [0.42, -0.18]) { ctx.beginPath(); ctx.ellipse(XX(ox), YY(-1.02), r * 0.24, r * 0.17, 0, 0, TAU); ctx.fill(); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(XX(0.18), YY(-1.05)); ctx.lineTo(XX(0.06), YY(-1.05)); ctx.stroke(); }
    if (XH.fishClip) { const gx = XX(0.55), gy = YY(-0.6); ctx.save(); ctx.translate(gx, gy); ctx.rotate(-0.3 * f); ctx.fillStyle = '#f06a2a'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.22, r * 0.12, 0, 0, TAU); ctx.fill(); // 물고기 머리핀(주황·흰 줄)
      ctx.beginPath(); ctx.moveTo(-f * r * 0.18, 0); ctx.lineTo(-f * r * 0.34, -r * 0.12); ctx.lineTo(-f * r * 0.34, r * 0.12); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fbfbfd'; ctx.fillRect(-r * 0.04, -r * 0.11, r * 0.08, r * 0.22); ctx.restore(); }
    if (XH.earring) { ctx.strokeStyle = XH.earring; ctx.lineWidth = Math.max(0.8, r * 0.06); ctx.beginPath(); ctx.arc(XX(-0.12), YY(0.42), r * 0.09, 0, TAU); ctx.stroke(); } // 귀걸이
    if (XH.leaf) { // 입에 문 풀잎(줄기 + 잎 두 장)
      ctx.strokeStyle = '#4f9a3a'; ctx.lineWidth = Math.max(0.7, r * 0.05); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(XX(0.92), YY(0.6)); ctx.quadraticCurveTo(XX(0.6), YY(0.55), XX(0.35), YY(0.3)); ctx.stroke();
      ctx.fillStyle = '#7cc45a'; for (const [ox, oy, a] of [[0.38, 0.3, -2.2], [0.45, 0.36, -1.0]]) { ctx.save(); ctx.translate(XX(ox), YY(oy)); ctx.rotate(a * f); ctx.beginPath(); ctx.ellipse(r * 0.13, 0, r * 0.14, r * 0.055, 0, 0, TAU); ctx.fill(); ctx.restore(); } }
    if (XH.bunTie && style === 'bun') { ctx.fillStyle = XH.bunTie; ctx.beginPath(); ctx.ellipse(XX(-0.1), YY(-1.12), r * 0.24, r * 0.08, 0, 0, TAU); ctx.fill(); } // 똥머리 묶은 끈
    if (XH.clip) { ctx.fillStyle = XH.clip; for (const [ox, oy, a] of [[0.55, -0.62, -0.5], [0.3, -0.72, -0.3]]) { ctx.save(); ctx.translate(XX(ox), YY(oy)); ctx.rotate(a * f); ctx.fillRect(-r * 0.22, -r * 0.05, r * 0.44, r * 0.1); ctx.restore(); } } // 흰 머리핀
    if (XH.ties) { ctx.fillStyle = XH.ties; for (const [ox, oy] of (XH.tiesAt || [[-0.55, 0.55], [-1.0, 0.45]])) { ctx.beginPath(); ctx.ellipse(XX(ox), YY(oy), r * 0.16, r * 0.1, 0.6, 0, TAU); ctx.fill(); } } // 빨간 머리끈
    if (XH.beanie) { // 고양이 귀 비니
      const bc = XH.beanie; ctx.fillStyle = bc; ctx.strokeStyle = shade(bc, 0.6); ctx.lineWidth = Math.max(0.8, r * 0.06);
      for (const [ex, ey] of [[-0.6, -1.55], [0.4, -1.65]]) { ctx.beginPath(); ctx.moveTo(XX(ex - 0.28), YY(ey + 0.35)); ctx.lineTo(XX(ex - 0.05), YY(ey - 0.3)); ctx.lineTo(XX(ex + 0.3), YY(ey + 0.3)); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(XX(-1.12), YY(-0.38)); ctx.bezierCurveTo(XX(-1.25), YY(-1.6), XX(1.1), YY(-1.75), XX(1.08), YY(-0.42)); ctx.quadraticCurveTo(XX(0.0), YY(-0.7), XX(-1.12), YY(-0.38)); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = shade(bc, 0.82); ctx.lineWidth = Math.max(1.5, r * 0.26); ctx.beginPath(); ctx.moveTo(XX(-1.08), YY(-0.5)); ctx.quadraticCurveTo(XX(0.0), YY(-0.85), XX(1.05), YY(-0.55)); ctx.stroke(); }
    if (style === 'pony') { ctx.fillStyle = '#f2f2f6'; ctx.beginPath(); ctx.arc(cxh - f * r * 0.62, cyh - r * 0.72, r * 0.1, 0, TAU); ctx.fill(); }
    if (band) { // 머리띠
      ctx.strokeStyle = band; ctx.lineWidth = Math.max(1.5, r * 0.32); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cxh - f * r * 1.0, cyh - r * 0.25); ctx.quadraticCurveTo(cxh, cyh - r * 0.85, cxh + f * r * 0.95, cyh - r * 0.45); ctx.stroke();
    }
  }

  // ---------- 공 ----------
  let ballRot = 0, lastBallX = null;
  const trail = [];
  let ballKind = 'hit'; // 'set'이면 흰 점 궤적
  // 저격(NN) 표식: 세터가 NN인 팀 코트에 빨간 조준점
  // 점프력 160 이상의 점프(블로킹 제외): 발 구른 자리에서 바닥을 따라 퍼지는 동그란 파형(연출만)
  const stomps = [];
  function drawStomps(dt) {
    for (let i = stomps.length - 1; i >= 0; i--) { const q = stomps[i]; q.t += dt; if (q.t > 1.3) { stomps.splice(i, 1); continue; }
      const cx0 = SX(q.x), cy0 = SY(0); ctx.save();
      const f = Math.max(0, 1 - q.t / 0.25); if (f > 0) { ctx.fillStyle = `rgba(255,255,255,${0.5 * f})`; ctx.beginPath(); ctx.ellipse(cx0, cy0, s * 0.55, s * 0.55 * 0.3, 0, 0, TAU); ctx.fill(); }
      { const u = q.t / 1.3, r = s * (0.25 + 1.75 * (1 - Math.pow(1 - u, 2.4))), a = 0.95 * Math.pow(1 - u, 1.3); // 굵은 고리 하나
        ctx.strokeStyle = `rgba(20,40,90,${a * 0.35})`; ctx.lineWidth = Math.max(4.5, s * 0.17 * (1 - u * 0.5)); ctx.beginPath(); ctx.ellipse(cx0, cy0 + s * 0.012, r, r * 0.3, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = Math.max(3, s * 0.12 * (1 - u * 0.5)); ctx.beginPath(); ctx.ellipse(cx0, cy0, r, r * 0.3, 0, 0, TAU); ctx.stroke(); }
      ctx.restore(); }
  }
  function drawSnipe(v) {
    if (!v.lu) return;
    for (const team of [0, 1]) {
      const ch = V.CHARS[v.lu[team][2]]; if (!ch || !ch.traits.some((t) => t.id === 'snipe')) continue;
      const side = team ? 1 : -1, x = SX(side * 2.6), y = SY(0), r = s * 0.42, now = performance.now();
      ctx.save(); ctx.strokeStyle = 'rgba(255,40,40,.85)'; ctx.lineWidth = Math.max(1.5, s * 0.04);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.28, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y, r * 0.45 * (1 + 0.1 * Math.sin(now / 200)), r * 0.13, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - r * 1.2, y); ctx.lineTo(x + r * 1.2, y); ctx.moveTo(x, y - r * 0.35); ctx.lineTo(x, y + r * 0.35); ctx.stroke();
      ctx.restore();
    }
  }
  // 고양이 나비(클라이드): 검은 고양이, 노란 눈(일러스트팀 설정). 걸으면 다리가 움직이고 꼬리가 흔들림
  function drawCat(c, now) {
    const [cx2, cf, run] = c, x = SX(cx2), y = SY(0), u = s * 0.42, f = cf * mir(), ph = run ? now / (run === 2 ? 70 : 140) : 0;
    ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
    ctx.fillStyle = 'rgba(30,10,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 0, u * 0.7, u * 0.12, 0, 0, TAU); ctx.fill();
    const body = '#2c2c34', dark = '#1a1a20';
    ctx.strokeStyle = body; ctx.lineWidth = u * 0.12; ctx.lineCap = 'round'; // 꼬리
    ctx.beginPath(); ctx.moveTo(-u * 0.45, -u * 0.45); ctx.quadraticCurveTo(-u * 0.9, -u * (0.6 + 0.15 * Math.sin(now / 260)), -u * 0.8, -u * (1.0 + 0.1 * Math.sin(now / 200))); ctx.stroke();
    for (const [lx, o] of [[-0.3, 0], [0.3, Math.PI]]) { const sw = run ? Math.sin(ph + o) * u * 0.12 : 0; // 다리
      ctx.strokeStyle = body; ctx.lineWidth = u * 0.11; ctx.beginPath(); ctx.moveTo(lx * u, -u * 0.35); ctx.lineTo(lx * u + sw, -u * 0.05); ctx.stroke();
      ctx.fillStyle = '#24242a'; ctx.beginPath(); ctx.arc(lx * u + sw, -u * 0.04, u * 0.06, 0, TAU); ctx.fill(); }
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -u * 0.45, u * 0.5, u * 0.22, 0, 0, TAU); ctx.fill(); // 몸
    ctx.strokeStyle = dark; ctx.lineWidth = u * 0.03; for (const sx2 of []) { ctx.beginPath(); ctx.moveTo(sx2 * u, -u * 0.64); ctx.lineTo(sx2 * u - u * 0.04, -u * 0.5); ctx.stroke(); }
    const hx = u * 0.5, hy = -u * 0.72 + (run ? Math.abs(Math.sin(ph)) * u * 0.03 : 0); // 머리
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(hx, hy, u * 0.24, 0, TAU); ctx.fill();
    for (const ex of [-0.13, 0.13]) { ctx.beginPath(); ctx.moveTo(hx + ex * u - u * 0.08, hy - u * 0.15); ctx.lineTo(hx + ex * u, hy - u * 0.34); ctx.lineTo(hx + ex * u + u * 0.08, hy - u * 0.15); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = '#f2e43a'; for (const ex of [0.04, 0.16]) { ctx.beginPath(); ctx.arc(hx + ex * u, hy - u * 0.03, u * 0.045, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#f3a0b0'; ctx.beginPath(); ctx.arc(hx + u * 0.22, hy + u * 0.05, u * 0.03, 0, TAU); ctx.fill();
    ctx.restore();
  }
  let ballFx = 0; // 1 스포트라이트(빛남) · 2 스포트라이트(아직) · 4 스피드 토스
  function drawFakes(L, body) { // 각성한 엘리오의 가짜 공: 진짜와 똑같이 그리되 바닥 그림자만 없음
    const now = performance.now(), r = Math.max(5, C.BR * 1.7 * s), pl = 0.6 + 0.25 * Math.sin(now / 80);
    for (const q of L) { const bx = lerp(q.px, q.x, viewA), by = lerp(q.py, q.y, viewA), x = SX(bx), y = SY(by); if (body) { ballBody(x, y, r, q.rot || 0); continue; } /* 공 몸통은 진짜 공의 빛을 다 그린 뒤에 */ q.rot = (q.rot || 0) + (q.lx == null ? 0 : (bx - q.lx) * mir() / C.BR); q.lx = bx;
      if (y < hudTop + r) { const ty = hudTop + 18, cw = Math.max(18, s * 0.42); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x + cw, ty + cw * 0.75); ctx.lineTo(x, ty + cw * 0.45); ctx.lineTo(x - cw, ty + cw * 0.75); ctx.closePath(); ctx.fill(); }
      q.tr.push([x, y]); if (q.tr.length > 34) q.tr.shift(); q.tr.forEach((p, i) => { if (i % 3 === 0) { ctx.fillStyle = `rgba(255,255,255,${i / q.tr.length * 0.9})`; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(1.5, r * 0.22), 0, TAU); ctx.fill(); } });
      chemFl.push([x + (Math.random() - 0.5) * r * 0.8, y + (Math.random() - 0.5) * r * 0.8, now, 0.6 + Math.random() * 0.6, 1]);
      const rg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.2); rg.addColorStop(0, `rgba(180,80,255,${pl})`); rg.addColorStop(0.5, `rgba(120,30,240,${pl * 0.5})`); rg.addColorStop(1, 'rgba(90,0,220,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, TAU); ctx.fill(); } }
  let viewA = 1; // 화면 보간 비율(가짜 공도 진짜 공과 같은 시각으로 그리려고)
  function drawBall(bx, by, spiked, dt) {
    if (lastBallX != null) ballRot += (bx - lastBallX) * mir() / (C.BR * 1.0);
    lastBallX = bx;
    if (chemBall && chemSide && Math.sign(bx) === -chemSide && Math.abs(bx) > C.BR) { chemBall = false; chemSide = 0; } // 화학반응 표시: 상대 진영으로 넘어가면 무조건 꺼짐
    const x = SX(bx), y = SY(by), r = Math.max(5, C.BR * 1.7 * s);
    // 바닥 그림자
    if (y < hudTop + r) { // 화면 위로 나간 공: 위쪽에 화살표와 높이
      const ty = hudTop + 18, cw = Math.max(18, s * 0.42); // 원작처럼 큰 흰 화살촉
      ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x + cw, ty + cw * 0.75); ctx.lineTo(x, ty + cw * 0.45); ctx.lineTo(x - cw, ty + cw * 0.75); ctx.closePath(); ctx.fill();
    }
    const sh = clamp(1 - by / 6, mode === 'cpu' && window.Story && Story.fakes ? 0.75 : 0.15, 1); // 가짜 공이 떠 있을 때는 진짜 공의 그림자가 잘 보이게
    ctx.fillStyle = `rgba(30,10,0,${0.35 * sh})`;
    ctx.beginPath(); ctx.ellipse(x, SY(0), r * 1.3 * sh, r * 0.32 * sh, 0, 0, TAU); ctx.fill();
    // 궤적
    // 궤적(원작처럼): 때린 공은 길고 진한 분홍 꼬리, 토스·패스는 흰 점
    const dotted = ballKind === 'set';
    trail.push([x, y, spiked, dotted, trailSara && !dotted, !!(view && view.b[5] & 32)]); if (trail.length > (trailSara ? 46 : 34)) trail.shift();
    if (Math.hypot(x - trail[0][0], y - trail[0][1]) > W) trail.splice(0, trail.length - 1); // 위치가 튀면 꼬리 지움
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const a = i / trail.length, t0 = trail[i];
      if (t0[3]) { if (i % 3 === 0) { ctx.fillStyle = `rgba(255,255,255,${a * 0.9})`; ctx.beginPath(); ctx.arc(t0[0], t0[1], Math.max(1.5, r * 0.22), 0, TAU); ctx.fill(); } continue; }
      if (t0[4]) { ctx.strokeStyle = `rgba(170,70,255,${a * 0.35})`; ctx.lineWidth = r * 2.4 * (0.3 + a * 0.7); ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(t0[0], t0[1]); ctx.stroke(); } // 서사라: 보라색 빛줄기(바깥 번짐)
      ctx.strokeStyle = thS && t0[2] ? `rgba(255,222,80,${a * 0.55})` : t0[5] ? `rgba(255,30,20,${a})` : t0[4] ? `rgba(225,170,255,${a * 0.95})` : t0[2] ? `rgba(240,40,150,${a * 0.9})` : `rgba(236,70,160,${a * 0.6})`;
      ctx.lineWidth = r * (t0[5] ? 1.25 : t0[4] ? 1.1 : t0[2] ? 0.9 : 0.55) * (0.3 + a * 0.7);
      ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(t0[0], t0[1]); ctx.stroke();
    }
    if (abyBall && abySide && Math.sign(bx) === -abySide && Math.abs(bx) > C.BR) { abyBall = false; abySide = 0; }
    if (view && view.cmp && view.st === 'rally') { // 나침반(아이리스): 바늘이 스파이크 각도와 맞을 때 때리면 빨라짐
      const cx = SX(bx), cy = SY(by), R1 = Math.max(20, s * 0.55), fr = (bx < 0 ? 1 : -1) * mir();
      ctx.save(); ctx.strokeStyle = 'rgba(230,240,250,.8)'; ctx.fillStyle = 'rgba(16,30,48,.35)'; ctx.lineWidth = Math.max(1.5, R1 * 0.06); ctx.beginPath(); ctx.arc(cx, cy, R1, 0, TAU); ctx.fill(); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R1 * 0.84, cy + Math.sin(a) * R1 * 0.84); ctx.lineTo(cx + Math.cos(a) * R1, cy + Math.sin(a) * R1); ctx.stroke(); }
      view.cmp.forEach((a, i) => { const dx = Math.cos(a) * fr, dy = Math.sin(a), nx = -dy, ny = dx, L = 1.25 - i * 0.14, w = 0.13; // 바늘: 상대 코트를 가리키는 순간에 맞춰 때리면 PERFECT
        ctx.fillStyle = ['#ff5a4a', '#ffd24a', '#7fe0ff'][i % 3]; ctx.beginPath(); ctx.moveTo(cx + dx * R1 * L, cy + dy * R1 * L); ctx.lineTo(cx + nx * R1 * w, cy + ny * R1 * w); ctx.lineTo(cx - nx * R1 * w, cy - ny * R1 * w); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e8eef6'; ctx.beginPath(); ctx.moveTo(cx - dx * R1 * 0.7, cy - dy * R1 * 0.7); ctx.lineTo(cx + nx * R1 * w, cy + ny * R1 * w); ctx.lineTo(cx - nx * R1 * w, cy - ny * R1 * w); ctx.closePath(); ctx.fill(); });
      ctx.restore();
    }
    if (view && view.crt != null && view.st === 'rally' && view.crt < 0.85 && view.crt > -0.16) { // 크리티컬 토스(서사라 세터): 원이 공에 닿는 순간 때리면 위력이 오름
      const e = view.crt, cx = SX(bx), cy = SY(by), on = Math.abs(e) <= 0.06, R1 = r * 1.15 + Math.max(0, e) * s * 1.9;
      ctx.save(); ctx.globalAlpha = e < 0 ? clamp(1 + e / 0.16, 0, 1) : clamp((0.85 - e) / 0.2, 0, 1); ctx.strokeStyle = on ? '#ffe14d' : '#e6f8ff'; ctx.lineWidth = Math.max(2, r * (on ? 0.32 : 0.2)); ctx.beginPath(); ctx.arc(cx, cy, R1, 0, TAU); ctx.stroke(); ctx.restore();
    }
    { // 화학반응 공: 주황색으로 타오르며 지나간 자리에 불꽃(플레어)이 잠깐 남음
      const now = performance.now();
      if (chemBall || abyBall) chemFl.push([x + (Math.random() - 0.5) * r * 0.8, y + (Math.random() - 0.5) * r * 0.8, now, 0.6 + Math.random() * 0.6, abyBall ? 1 : 0]); // 심연의 토스(엘리오)는 보라색
      while (chemFl.length && now - chemFl[0][2] > 550) chemFl.shift();
      if (chemFl.length) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const f of chemFl) { const a = 1 - (now - f[2]) / 550, rr = r * f[3] * (0.5 + a * 1.1), gy = f[1] - (1 - a) * r * 1.2; // 위로 살짝 피어오르며 사라짐
          const rg = ctx.createRadialGradient(f[0], gy, 0, f[0], gy, rr * 1.6); rg.addColorStop(0, `rgba(${f[4] ? '225,170,255' : '255,220,120'},${0.55 * a})`); rg.addColorStop(0.45, `rgba(${f[4] ? '150,50,255' : '255,130,30'},${0.4 * a})`); rg.addColorStop(1, f[4] ? 'rgba(110,0,255,0)' : 'rgba(255,90,0,0)');
          ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(f[0], gy, rr * 1.6, 0, TAU); ctx.fill(); }
        ctx.restore();
      }
      if (abyBall) { const pl = 0.6 + 0.25 * Math.sin(now / 80), rg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.2); rg.addColorStop(0, `rgba(180,80,255,${pl})`); rg.addColorStop(0.5, `rgba(120,30,240,${pl * 0.5})`); rg.addColorStop(1, 'rgba(90,0,220,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, TAU); ctx.fill(); }
      else if (chemBall) { const pl = 0.55 + 0.25 * Math.sin(now / 80), rg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.2); rg.addColorStop(0, `rgba(255,150,40,${pl})`); rg.addColorStop(0.5, `rgba(255,100,10,${pl * 0.45})`); rg.addColorStop(1, 'rgba(255,80,0,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, TAU); ctx.fill(); }
    }
    if (ballFx & 3) { // 스포트라이트 토스: 위에서 내리쬐는 빛기둥, 빛나면 공도 금빛
      const lit = ballFx & 1, now2 = performance.now();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const cg = ctx.createLinearGradient(0, hudTop, 0, y); cg.addColorStop(0, 'rgba(255,245,200,0)'); cg.addColorStop(1, `rgba(255,240,190,${lit ? 0.38 : 0.12})`);
      ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(x - r * 1.2, hudTop); ctx.lineTo(x + r * 1.2, hudTop); ctx.lineTo(x + r * 3, y); ctx.lineTo(x - r * 3, y); ctx.closePath(); ctx.fill();
      if (lit) { const pl = 0.6 + 0.3 * Math.sin(now2 / 70), rg = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 4); rg.addColorStop(0, `rgba(255,250,210,${pl})`); rg.addColorStop(1, 'rgba(255,230,150,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
    if (ballFx & 4) { ctx.save(); ctx.strokeStyle = 'rgba(255,90,110,.55)'; ctx.lineWidth = Math.max(1.5, r * 0.25); for (const ox of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.moveTo(x + ox * r, y - r * 1.4); ctx.lineTo(x + ox * r, y - r * 3.2); ctx.stroke(); } ctx.restore(); } // 스피드 토스: 위로 속도선
    if (ballFx & 512) { // 해 토스(리시아): 공 뒤로 햇살
      const t = performance.now(), pl = 0.75 + 0.2 * Math.sin(t / 90); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const rg = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.4); rg.addColorStop(0, `rgba(255,214,90,${pl})`); rg.addColorStop(0.5, `rgba(255,150,40,${pl * 0.4})`); rg.addColorStop(1, 'rgba(255,120,0,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,226,120,.85)'; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t / 700, l = r * (i % 2 ? 2.3 : 2.9); ctx.beginPath(); ctx.moveTo(x + Math.cos(a - 0.14) * r * 1.25, y + Math.sin(a - 0.14) * r * 1.25); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.lineTo(x + Math.cos(a + 0.14) * r * 1.25, y + Math.sin(a + 0.14) * r * 1.25); ctx.fill(); } ctx.restore(); }
    if (ballFx & 128) { // 뇌운(정소희): 공 뒤로 먹구름, 가끔 번개
      const t = performance.now(); ctx.save(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t / 900, d = r * (1.15 + 0.15 * Math.sin(t / 170 + i)); ctx.globalAlpha = 0.72; ctx.fillStyle = i % 2 ? '#3c4258' : '#565d78'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.75, r * (0.8 + 0.12 * (i % 3)), 0, TAU); ctx.fill(); }
      const k = Math.floor(t / 90); if (k % 3 !== 0) zap(x - r * 2.1, y - r * 0.7, x + r * 2, y + r * 0.9, r * 0.09, 0.95, k, ['#ffc21a', '#ffe680', '#ffffff']); ctx.restore(); }
    ballBody(x, y, r, ballRot);
  }
  function ballBody(x, y, r, ballRot) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = '#fbfbf6'; ctx.fill(); ctx.clip();
    ctx.rotate(ballRot);
    // 패널 3줄(회전)
    const cols = ['#f2c230', '#2f6fdc', '#fbfbf6'];
    for (let i = 0; i < 3; i++) {
      ctx.rotate(TAU / 3);
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.ellipse(r * 0.55, 0, r * 0.75, r * 0.28, 0.6, 0, TAU); ctx.fill();
    }
    ctx.rotate(-ballRot);
    const sg = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    sg.addColorStop(0, 'rgba(255,255,255,.55)'); sg.addColorStop(0.6, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(0,0,0,.3)');
    ctx.fillStyle = sg; ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.strokeStyle = 'rgba(40,30,20,.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
  }

  // ---------- 효과 ----------
  const parts = [], pops = [];
  function burst(wx, wy, color, n, power) {
    const x = pxN(wx), y = pyN(wy);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, sp = (0.3 + Math.random()) * power * sN;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - power * sN * 0.3, life: 0.45 + Math.random() * 0.3, t: 0, color, size: (0.03 + Math.random() * 0.05) * sN });
    }
    parts.push({ ring: true, x, y, t: 0, life: 0.35, color, size: sN * 0.15 });
  }
  // 글씨 대신 뜨는 간단한 빛: 그 자리에서 은은하게 퍼졌다 사라짐
  // 이펙트 자리는 늘 평소 배율(sN)의 화면 좌표로 기억하고, 멀리 볼 때는 drawEffects가 통째로 줄여 그림
  const pxN = (x) => cx + (x * mir() - camX) * sN, pyN = (y) => floorY + camYp - y * sN;
  function glint(wx, wy, color, big) { pops.push({ x: pxN(wx), y: pyN(wy), t: 0, color, big }); }
  // 눈결정 투어택(서사라 세터): 공을 때린 자리에서 눈 결정이 흩날림
  const snows = [];
  function snowUp(x, y) { for (let i = 0; i < 14; i++) { const q = Math.random() * TAU, v = 0.8 + Math.random() * 2.6; snows.push({ x, y, vx: Math.cos(q) * v, vy: Math.sin(q) * v + 0.8, r: 0.07 + Math.random() * 0.13, a: Math.random() * TAU, w: (Math.random() - 0.5) * 5, t: 0, T: 0.7 + Math.random() * 0.6 }); } }
  function drawSnows(dt) {
    for (let i = snows.length - 1; i >= 0; i--) {
      const q = snows[i]; q.t += dt; if (q.t > q.T) { snows.splice(i, 1); continue; }
      const k = Math.exp(-dt * 2.2); q.vx *= k; q.vy = q.vy * k - 1.4 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.w * dt;
      const R1 = q.r * s * 1.3; ctx.save(); ctx.translate(SX(q.x), SY(q.y)); ctx.rotate(q.a); ctx.globalAlpha = Math.min(1, (q.T - q.t) / 0.35); ctx.strokeStyle = '#eafaff'; ctx.lineWidth = Math.max(1, R1 * 0.14); ctx.lineCap = 'round'; ctx.beginPath();
      for (let j = 0; j < 6; j++) { const c0 = Math.cos(j * TAU / 6), s0 = Math.sin(j * TAU / 6), m = (u, w) => [(c0 * u - s0 * w) * R1, (s0 * u + c0 * w) * R1]; ctx.moveTo(0, 0); ctx.lineTo(...m(1, 0)); ctx.moveTo(...m(0.85, 0.28)); ctx.lineTo(...m(0.58, 0)); ctx.lineTo(...m(0.85, -0.28)); }
      ctx.stroke(); ctx.restore();
    }
  }
  // 번개 효과: 하늘에서 선수에게 내리꽂는 지그재그 + 화면 번쩍
  const bolts = [];
  function drawBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const B = bolts[i]; B.t += dt; if (B.t > 0.45) { bolts.splice(i, 1); continue; }
      const a = 1 - B.t / 0.45, x0 = SX(B.x), y1 = SY(B.y + 1.2);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [w, col] of [[s * 0.22, 'rgba(255,230,90,.25)'], [s * 0.09, 'rgba(255,240,150,.7)'], [s * 0.035, '#ffffff']]) {
        ctx.strokeStyle = col; ctx.lineWidth = w * a; ctx.lineJoin = 'miter'; ctx.beginPath();
        let x = x0 + B.seed[0] * s, y = -20; ctx.moveTo(x, y);
        for (let k2 = 1; k2 < B.seed.length; k2++) { y = lerp(-20, y1, k2 / (B.seed.length - 1)); x = x0 + B.seed[k2] * s * (1 - k2 / B.seed.length); ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.restore();
      if (B.t < 0.12) { ctx.fillStyle = `rgba(255,248,200,${0.35 * (1 - B.t / 0.12)})`; ctx.fillRect(-20, -20, W + 40, H + 40); }
    }
  }
  // 피뢰침(이오리): 공에서 빠져나온 전기가 이오리에게 꽂히고 바닥으로 흘러 사라짐. big: 번개 점프 스파이크
  const rods = [];
  function drawRods(v, dt) {
    for (let i = rods.length - 1; i >= 0; i--) { const R = rods[i], T = R.big ? 0.75 : 0.4; R.t += dt; const pp = v.p && v.p[R.i]; if (R.t > T || !pp) { rods.splice(i, 1); continue; }
      const a = 1 - R.t / T, x0 = SX(R.x), y0 = SY(R.y), x1 = SX(pp[0]), y1 = SY(pp[1] + 1.35), yf = SY(0), sd = Math.floor(R.t * 26), h = (n) => { const q = Math.sin((sd + R.sd) * 91.7 + n * 47.31) * 43758.5453; return q - Math.floor(q); };
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'miter'; ctx.lineCap = 'round'; ctx.globalAlpha = a;
      const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, N = Math.max(5, Math.round(L / (s * 0.4)));
      ctx.beginPath(); ctx.moveTo(x0, y0); for (let k = 1; k < N; k++) { const o = (h(k) - 0.5) * s * (R.big ? 0.7 : 0.3); ctx.lineTo(lerp(x0, x1, k / N) + nx * o, lerp(y0, y1, k / N) + ny * o); } ctx.lineTo(x1, y1);
      for (let k = 1; k < 5; k++) ctx.lineTo(x1 + (h(k + 60) - 0.5) * s * 0.35, lerp(y1, yf, k / 5)); ctx.lineTo(x1, yf);
      for (const g2 of [-1, 1]) { ctx.moveTo(x1, yf); for (let k = 1; k <= 4; k++) ctx.lineTo(x1 + g2 * k * s * (R.big ? 0.42 : 0.2) * (0.5 + R.t / T), yf + (h(k + 80 + g2) - 0.5) * s * 0.16); } // 바닥으로 퍼짐
      for (const [w, col] of R.big ? [[0.24, 'rgba(255,170,80,.28)'], [0.1, 'rgba(255,225,120,.75)'], [0.035, '#ffffff']] : [[0.1, 'rgba(255,150,70,.3)'], [0.035, 'rgba(255,205,150,.9)']]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * w); ctx.stroke(); }
      ctx.restore(); }
  }
  // 번개 점프 스파이크(니시카와): 공이 지나간 길을 따라 번개가 침. 누가 만지거나 떨어지면 사라짐
  let thS = null;
  function drawThTrail(v) {
    if (!thS || !v.b) return; const now = performance.now(), Q = thS.p, l = Q[Q.length - 1], bx = v.b[0], by = v.b[1];
    if (!thS.end) { const d = Math.hypot(bx - l[0], by - l[1]); if (d > 6) { thS = null; return; } if (d > 0.04) Q.push([bx, by]); }
    const a = thS.end ? 1 - (now - thS.end) / 380 : 1; if (a <= 0) { thS = null; return; } if (Q.length < 2) return;
    const sd = Math.floor(now / 42), h = (n) => { const q = Math.sin(sd * 91.7 + n * 47.31) * 43758.5453; return q - Math.floor(q); };
    // 길을 약 0.4 m마다 나눠 옆으로 꺾음
    const P = [], st = s * 0.4; let left = 0, n = 0;
    for (let i = 1; i < Q.length; i++) { const x0 = SX(Q[i - 1][0]), y0 = SY(Q[i - 1][1]), x1 = SX(Q[i][0]), y1 = SY(Q[i][1]), L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
      for (; left < L; left += st) { const o = P.length ? (n % 2 ? 1 : -1) * (0.06 + h(n) * 0.2) * s : 0; P.push([x0 + (x1 - x0) * left / L + nx * o, y0 + (y1 - y0) * left / L + ny * o, nx, ny]); n++; } left -= L; }
    P.push([SX(l[0]), SY(l[1]), 0, 0]); const e = thS.end ? P[P.length - 1] : [SX(bx), SY(by)];
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'miter'; ctx.lineCap = 'round'; ctx.globalAlpha = a * (0.75 + 0.25 * h(99));
    ctx.beginPath(); P.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.lineTo(e[0], e[1]);
    for (let i = 2; i < P.length - 1; i++) if (h(i + 200) < 0.34) { const q = P[i], g = h(i + 300) < 0.5 ? -1 : 1, k = s * (0.3 + h(i + 400) * 0.45), tx = q[3], ty = -q[2]; ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + (q[2] * g * 0.55 + tx * 0.25) * k, q[1] + (q[3] * g * 0.55 + ty * 0.25) * k); ctx.lineTo(q[0] + (q[2] * g + tx * 0.05) * k, q[1] + (q[3] * g + ty * 0.05) * k); } // 곁가지
    for (const [w, col] of [[0.2, 'rgba(255,225,80,.25)'], [0.08, 'rgba(255,238,140,.75)'], [0.03, '#ffffff']]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * w); ctx.stroke(); }
    if (!thS.end) { const rg = ctx.createRadialGradient(e[0], e[1], 0, e[0], e[1], s * 0.75); rg.addColorStop(0, 'rgba(255,245,180,.9)'); rg.addColorStop(0.4, 'rgba(255,220,70,.4)'); rg.addColorStop(1, 'rgba(255,200,40,0)'); ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(e[0], e[1], s * 0.75, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // 서사라: 칼바람 공중 정지(바람 소용돌이) + 태풍 중 목표 지점(상대 코트 바닥의 빨간 과녁)
  function drawAim(v) {
    const now = performance.now();
    if (v.cw) { ctx.fillStyle = 'rgba(8,10,24,.45)'; ctx.fillRect(-40, -40, W + 80, H + 80); } else cwN = 0; // 칼바람: 시간 정지
    v.p.forEach((pp) => {
      if (pp[19]) { // 공중 정지
        const cx = SX(pp[0]), cy = SY(pp[1] + 1.0);
        ctx.save(); ctx.strokeStyle = 'rgba(170,235,255,.75)'; ctx.lineWidth = Math.max(1.5, s * 0.03);
        for (let i = 0; i < 3; i++) { const a0 = now / 140 + i * 2.1; ctx.beginPath(); ctx.ellipse(cx, cy + i * s * 0.25 - s * 0.25, s * (0.55 - i * 0.08), s * 0.16, 0, a0, a0 + 2.6); ctx.stroke(); }
        ctx.restore();
      }
      if (pp[18] != null && pp[32] > 0) { // 태풍 중 칼바람: 목표 점 6개가 차례로 멀어짐(5번째부터는 코트 밖)
        const sd = pp[18] < 0 ? -1 : 1, n = pp[32];
        if (n !== cwN) { cwN = n; if (mode !== 'menu') SFX.tick(n); }
        for (let i = 1; i <= 6; i++) {
          const [cx, cy] = P(sd * V.CW_X(i), 0.6), on = i === n, past = i < n, rx = s * (on ? 0.55 : 0.3), ry = rx * 0.32, col = i > 4 ? '#8a8f9c' : '#ff3a4a';
          ctx.save(); ctx.globalAlpha = on ? 1 : past ? 0.65 : 0.25; ctx.strokeStyle = on ? '#ffe14d' : col; ctx.fillStyle = on ? '#ffe14d' : col; ctx.lineWidth = Math.max(2, s * 0.05);
          ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.4, ry * 0.4, 0, 0, TAU); ctx.fill();
          ctx.restore();
        }
      }
    });
  }
  // 때린 순간 흰 세로 타원 고리(원작 타격감)
  const rings = [];
  function hitRing(wx, wy, big) { rings.push({ x: pxN(wx), y: pyN(wy), t: 0, big }); }
  let blockFx = null;
  function drawEffects(dt) {
    if (!wideOn) { drawEffects1(dt); return; }
    const k = sW / sN, d0 = ds; ctx.save(); ctx.translate(cx, floorY); ctx.scale(k, k); ctx.translate(-cx, -floorY); s = sN; ds = s * 0.16; try { drawEffects1(dt); } finally { s = sW; ds = d0; ctx.restore(); }
  }
  function drawEffects1(dt) {
    drawRods(view, dt); drawBolts(dt); drawSnows(dt);
    for (let i = rings.length - 1; i >= 0; i--) {
      const R2 = rings[i]; R2.t += dt; const life = 0.32; if (R2.t > life) { rings.splice(i, 1); continue; }
      const a = 1 - R2.t / life, g2 = 0.6 + (R2.t / life) * 0.7, sz = R2.big ? 1 : 0.75;
      ctx.save(); ctx.translate(R2.x, R2.y); ctx.rotate(-0.25 * mir());
      ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = Math.max(2, s * 0.08 * a * sz);
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.28 * g2 * sz, s * 0.95 * g2 * sz, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt;
      if (p.t > p.life) { parts.splice(i, 1); continue; }
      const a = 1 - p.t / p.life;
      if (p.ring) {
        ctx.strokeStyle = p.color; ctx.globalAlpha = a; ctx.lineWidth = Math.max(1.5, s * 0.06 * a);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size + (1 - a) * s * 0.9, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
        continue;
      }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += s * 9 * dt;
      ctx.fillStyle = p.color; ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.t += dt;
      if (p.num) { // 심연의 토스(엘리오): 공이 몇 % 세졌는지
        if (p.t > 1.1) { pops.splice(i, 1); continue; }
        const fs = Math.max(18, s * 0.46) * (p.t < 0.1 ? 0.7 + p.t * 3 : 1), yy = Math.max(hudTop + 92, p.y) - p.t * s * 0.35;
        ctx.globalAlpha = p.t < 0.75 ? 1 : 1 - (p.t - 0.75) / 0.35; ctx.font = `italic 900 ${fs}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = fs * 0.18; ctx.strokeStyle = 'rgba(40,10,80,.85)'; ctx.strokeText(p.num, p.x, yy); ctx.fillStyle = '#dcb8ff'; ctx.fillText(p.num, p.x, yy); ctx.globalAlpha = 1; continue;
      }
      const life = p.big ? 0.5 : 0.38; if (p.t > life) { pops.splice(i, 1); continue; }
      const u = p.t / life, r = s * (p.big ? 0.95 : 0.65) * (0.45 + 0.55 * (1 - (1 - u) * (1 - u)));
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); g.addColorStop(0, hexA(p.color, 'b0')); g.addColorStop(0.45, hexA(p.color, '48')); g.addColorStop(1, hexA(p.color, '00'));
      ctx.globalAlpha = (1 - u) * (1 - u) * 0.85; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // ---------- 효과음(WebAudio로 합성) ----------
  let actx = null, muted = false;
  function audio() {
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (actx.state === 'suspended') actx.resume();
    loadSfx();
    return actx;
  }
  addEventListener('pointerdown', audio, { once: false, passive: true });
  // ===== 소리: 실제 체육관처럼(울림 + 공 타격 질감) + 경기 중 관중 응원·북소리 =====
  let master = null, dryBus = null, wetBus = null, noiseBuf = null, sfxIn = null, sfxWet = null, crowdIn = null, crowdWet = null, outD = null, outW = null, duckF = null, duckG = null, voidBus = null;
  let VOL = { all: 1, bgm: 0.6, sfx: 1, crowd: 1 }; // 설정의 음량(0~1)
  function bus() {
    const a = actx; if (!a || a.state !== 'running' || muted) return null;
    if (!master) {
      master = a.createGain(); master.gain.value = 0.9 * VOL.all; master.connect(a.destination);
      const comp = a.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; duckF = a.createBiquadFilter(); duckF.type = 'lowpass'; duckF.frequency.value = 20000; duckF.Q.value = 0.5; duckG = a.createGain(); comp.connect(duckF); duckF.connect(duckG); duckG.connect(master);
      voidBus = a.createGain(); voidBus.gain.value = VOL.sfx; voidBus.connect(master); // 빨아들이는 소리: 잦아드는 길을 거치지 않음
      dryBus = a.createGain(); dryBus.connect(comp);
      // 체육관 울림: 짧게 감쇠하는 잡음으로 만든 잔향
      const len = Math.floor(a.sampleRate * 1.6), ir = a.createBuffer(2, len, a.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 200 ? i / 200 : 1); }
      const conv = a.createConvolver(); conv.buffer = ir;
      wetBus = a.createGain(); wetBus.gain.value = 0.32; wetBus.connect(conv); conv.connect(comp);
      // 효과음 / 관중 소리를 따로 조절할 수 있게 갈래 나눔
      sfxIn = a.createGain(); sfxIn.gain.value = VOL.sfx; sfxIn.connect(dryBus); sfxWet = a.createGain(); sfxWet.gain.value = VOL.sfx; sfxWet.connect(wetBus);
      crowdIn = a.createGain(); crowdIn.gain.value = VOL.crowd; crowdIn.connect(dryBus); crowdWet = a.createGain(); crowdWet.gain.value = VOL.crowd; crowdWet.connect(wetBus);
      outD = sfxIn; outW = sfxWet;
      noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    }
    return a;
  }
  // 라울 프론트 차징: 뛰는 순간 '두웅' 하고 소리를 빨아들임 → 나머지 소리(음악·관중·효과음)는 높은 음부터 차례로 사라져 0 → 공을 때리는 순간 한꺼번에 돌아옴
  let duckOn = null; const DUCK_D = 0.42, DUCK_OFF = 0.5; // DUCK_OFF: 음악·관중·효과음이 완전히 0이 되는 시간
  function duckStart(pi) {
    const a = bus(); if (!a || !duckF) return; const t = a.currentTime; clearTimeout(duckOn && duckOn.tm);
    duckF.frequency.cancelScheduledValues(t); duckF.frequency.setValueAtTime(16000, t); duckF.frequency.exponentialRampToValueAtTime(45, t + DUCK_OFF);
    duckG.gain.cancelScheduledValues(t); duckG.gain.setValueAtTime(1, t); duckG.gain.linearRampToValueAtTime(0, t + DUCK_OFF);
    if (window.LOBBY && LOBBY.bgmDuck) LOBBY.bgmDuck(true, DUCK_OFF);
    const o = a.createGain(); o.connect(voidBus); const dm = a.createGain(); dm.gain.value = 1.5; dm.connect(o); /* '둥'만 1.5배 */ const osc = (type, f0, f1, pk, at, end, lp) => { const s = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(f1, t + end); f.type = 'lowpass'; f.frequency.value = lp; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(pk, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + end); s.connect(f); f.connect(g); g.connect(dm); s.start(t); s.stop(t + end + 0.02); };
    osc('sine', 118, 40, 0.85, 0.2, 0.95, 400); osc('sine', 119.5, 41.5, 0.5, 0.26, 0.95, 400); osc('triangle', 236, 80, 0.34, 0.2, 0.8, 420); osc('sine', 520, 70, 0.16, 0.3, 0.46, 900); // 부드럽게 부풀었다 가라앉는 '두웅'(때리는 느낌 없음)
    { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(3800, t); f.frequency.exponentialRampToValueAtTime(110, t + DUCK_D + 0.06); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + DUCK_D * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + DUCK_D + 0.06); s.connect(f); f.connect(g); g.connect(o); s.start(t, Math.random()); s.stop(t + 0.6); } // 빨려 들어가는 바람(점점 커지다 뚝)
    duckOn = { pi, o, t0: performance.now(), tm: setTimeout(() => duckEnd(0.25), 2200) }; // 어떤 경우에도 2.2초 뒤엔 복구
  }
  function duckEnd(d) { // d: 돌아오는 데 걸리는 시간(때리는 순간은 바로)
    if (!duckOn) return; const D = duckOn; duckOn = null; clearTimeout(D.tm); if (!actx || !duckF) return; const t = actx.currentTime, r = Math.max(0.004, d || 0);
    duckF.frequency.cancelScheduledValues(t); duckF.frequency.setValueAtTime(d ? 400 : 20000, t); duckF.frequency.exponentialRampToValueAtTime(20000, t + r);
    duckG.gain.cancelScheduledValues(t); duckG.gain.setValueAtTime(d ? 0 : 0.6, t); duckG.gain.linearRampToValueAtTime(1, t + r); D.o.gain.setTargetAtTime(0, t, d ? 0.08 : 0.012);
    if (window.LOBBY && LOBBY.bgmDuck) LOBBY.bgmDuck(false, r);
  }
  // 부품: 잡음 한 번(필터·길이·크기), 내려가는 사인파 한 번
  function nz(t, dur, vol, type, freq, q, wet) {
    const a = actx, s = a.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(outD); if (wet) { const w = a.createGain(); w.gain.value = wet; g.connect(w); w.connect(outW); }
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02);
  }
  function tone(t, dur, vol, f0, f1, type, wet) {
    const a = actx, o = a.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(outD); if (wet) { const w = a.createGain(); w.gain.value = wet; g.connect(w); w.connect(outW); }
    o.start(t); o.stop(t + dur + 0.02);
  }
  const SFX0 = { // 즉석 소리: 공 때리는 소리는 항상 이것, 능력 소리는 파일이 아직 안 받아졌을 때만
    // 스파이크: 손바닥이 공을 때리는 날카로운 "팡" + 공 몸통 울림
    spike(pw) { const a = bus(); if (!a) return; const t = a.currentTime, v = 0.5 + 0.5 * pw;
      nz(t, 0.018, 0.9 * v, 'highpass', 2200, 0.7, 0.5); nz(t, 0.05, 0.6 * v, 'bandpass', 1100, 1.6, 0.6); tone(t, 0.09, 0.55 * v, 190, 80, 'sine', 0.4); },
    serve(pw) { const a = bus(); if (!a) return; const t = a.currentTime, v = 0.45 + 0.4 * pw;
      nz(t, 0.016, 0.8 * v, 'highpass', 2000, 0.7, 0.45); nz(t, 0.045, 0.5 * v, 'bandpass', 1000, 1.5, 0.5); tone(t, 0.08, 0.45 * v, 170, 80, 'sine', 0.3); },
    // 리시브(언더핸드): 팔뚝에 맞는 둔탁한 "퍽"
    bump() { const a = bus(); if (!a) return; const t = a.currentTime;
      nz(t, 0.07, 0.55, 'lowpass', 900, 0.7, 0.35); tone(t, 0.07, 0.4, 140, 85, 'sine', 0.25); },
    // 토스(오버핸드): 손가락으로 받는 부드러운 "톡"
    set() { const a = bus(); if (!a) return; const t = a.currentTime;
      nz(t, 0.025, 0.35, 'bandpass', 1600, 1.2, 0.3); nz(t + 0.012, 0.03, 0.25, 'lowpass', 1200, 0.7, 0.3); tone(t, 0.05, 0.2, 260, 160, 'sine', 0.2); },
    toss() { const a = bus(); if (!a) return; const t = a.currentTime; nz(t, 0.03, 0.2, 'lowpass', 1400, 0.7, 0.2); },
    // 블로킹: 두 손에 맞는 "팍팍" + 둔탁함
    block(kill) { const a = bus(); if (!a) return; const t = a.currentTime;
      nz(t, 0.03, 0.8, 'bandpass', 1500, 1.4, 0.5); nz(t + 0.014, 0.03, 0.6, 'bandpass', 1250, 1.4, 0.5); tone(t, kill ? 0.16 : 0.1, 0.5, 150, 70, 'sine', 0.4); },
    // 바닥: 공이 마루에 꽂히는 "쿵" + 체육관 울림
    floor(pw) { const a = bus(); if (!a) return; const t = a.currentTime, v = 0.5 + 0.5 * (pw || 0.6);
      tone(t, 0.3, 0.7 * v, 105, 45, 'sine', 0.9); nz(t, 0.12, 0.6 * v, 'lowpass', 500, 0.7, 0.9); nz(t, 0.02, 0.35 * v, 'highpass', 1800, 0.7, 0.5); },
    // 네트: 그물이 흔들리는 "촤르르"
    net() { const a = bus(); if (!a) return; const t = a.currentTime;
      for (let i = 0; i < 6; i++) nz(t + i * 0.028, 0.05, 0.25 * (1 - i / 7), 'bandpass', 520 + Math.random() * 200, 3, 0.4); tone(t, 0.12, 0.2, 90, 60, 'sine', 0.3); },
    // 몸에 맞음
    body() { const a = bus(); if (!a) return; const t = a.currentTime; nz(t, 0.06, 0.55, 'lowpass', 700, 0.7, 0.3); tone(t, 0.08, 0.35, 120, 70, 'sine', 0.2); },
    // 신발 끌리는 "끽"(슬라이딩·급정지)
    squeak() { const a = bus(); if (!a) return; const t = a.currentTime, o = a.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(1700, t); o.frequency.linearRampToValueAtTime(2500, t + 0.12);
      const vib = a.createOscillator(); vib.frequency.value = 55; const vg = a.createGain(); vg.gain.value = 120; vib.connect(vg); vg.connect(o.frequency);
      const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 6;
      const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(f); f.connect(g); g.connect(outD); o.start(t); vib.start(t); o.stop(t + 0.18); vib.stop(t + 0.18); },
    // 액티브 스킬 발동: 반짝이는 상승음
    skill() { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 0.25, 0.25, 660, 990, 'triangle', 0.6); tone(t + 0.08, 0.35, 0.2, 990, 1480, 'triangle', 0.6); },
    // 패링: 칼끼리 부딪히는 "챙" → 흩어졌던 칼들이 돌아오는 "촤라라락"(n: 칼 수)
    parry(n) { const a = bus(); if (!a) return; const t = a.currentTime, v = 0.6 + Math.min(0.4, n / 100);
      nz(t, 0.03, 0.8 * v, 'highpass', 4500, 0.8, 0.5); for (const [f, d, g] of [[2380, 0.5, 0.2], [3370, 0.42, 0.16], [4810, 0.34, 0.12], [6250, 0.22, 0.08]]) tone(t + Math.random() * 0.004, d, g * v, f * 1.01, f, 'triangle', 0.6);
      nz(t + 0.05, 0.02, 0.45 * v, 'highpass', 5000, 0.8, 0.4); tone(t + 0.05, 0.3, 0.1 * v, 2900, 2870, 'triangle', 0.6);
      const k = Math.min(26, n); for (let i = 0; i < k; i++) { const u = t + 0.78 + i / k * 0.38 + Math.random() * 0.008; nz(u, 0.022, (0.16 + 0.2 * i / k) * v, 'bandpass', 3600 + Math.random() * 2600, 3, 0.3); if (i % 2 === 0) tone(u, 0.05, 0.05 * v, 3200 + Math.random() * 2200, 3000, 'triangle', 0.3); }
      nz(t + 1.18, 0.04, 0.5 * v, 'highpass', 3500, 0.8, 0.5); tone(t + 1.18, 0.22, 0.13 * v, 2600, 2560, 'triangle', 0.5); },
    tick(k) { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 0.05, 0.25, 700 + 160 * k, 660 + 160 * k, 'square', 0.2); },
    // 번개: 찢어지는 "콰직" + 낮은 우르릉
    thunder() { const a = bus(); if (!a) return; const t = a.currentTime;
      nz(t, 0.12, 0.9, 'highpass', 2500, 0.7, 0.6); nz(t + 0.02, 0.25, 0.6, 'bandpass', 900, 0.8, 0.8); tone(t + 0.03, 0.8, 0.6, 70, 32, 'sine', 1); nz(t + 0.05, 0.9, 0.35, 'lowpass', 220, 0.7, 1); },
    // 심판 호루라기: 구슬이 굴러 떨리는 두 높은 음 + 숨소리
    whistle(long) { const a = bus(); if (!a) return; const t = a.currentTime, d = long ? 0.75 : 0.42;
      const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.025); g.gain.setValueAtTime(0.16, t + d - 0.07); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      const trem = a.createGain(); trem.gain.value = 0.6; const lfo = a.createOscillator(); lfo.frequency.value = 42; const lg = a.createGain(); lg.gain.value = 0.4; lfo.connect(lg); lg.connect(trem.gain);
      for (const fr of [2850, 3180]) { const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = fr; o.connect(trem); o.start(t); o.stop(t + d + 0.02); }
      trem.connect(g); g.connect(outD); const w = a.createGain(); w.gain.value = 0.35; g.connect(w); w.connect(outW);
      lfo.start(t); lfo.stop(t + d + 0.02); nz(t, d, 0.05, 'bandpass', 3000, 2, 0.2); },
  };
  // ===== 효과음(짧고 깔끔한 타격음): tools/make-sfx.py로 직접 합성한 소리 모음(sfx.mp3)을 잘라서 재생 =====
  let sfxBuf = null, sfxMap = null, sfxOff = 0, sfxReq = false; const sfxLast = {};
  function loadSfx() {
    if (sfxReq || !actx) return; sfxReq = true;
    Promise.all([fetch('sfx.json?v=' + VER).then((r) => r.json()), fetch('sfx.mp3?v=' + VER).then((r) => r.arrayBuffer()).then((ab) => new Promise((ok, no) => actx.decodeAudioData(ab, ok, no)))]).then(([m, b]) => {
      const d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate * 0.25)); let k = 0, mx = 0; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(d[i]));
      while (k < n && Math.abs(d[k]) < mx * 0.5) k++;
      sfxOff = mx > 0.1 && k < n ? k / b.sampleRate - 0.05 : 0; sfxMap = m; sfxBuf = b; // 앞의 '딱' 표시(0.05초)로 시각 맞춤
    }).catch(() => { setTimeout(() => { sfxReq = false; }, 5000); });
  }
  // name: 소리 이름, v: 크기, rate: 높낮이(1 = 그대로), late: 몇 초 뒤, gap: 같은 소리 최소 간격
  function snd(name, v, rate, late, gap) {
    const a = bus(); if (!a) return true; if (!sfxBuf || !sfxMap[name]) { loadSfx(); return false; }
    const t = a.currentTime + (late || 0); if (sfxLast[name] != null && t - sfxLast[name] < (gap == null ? 0.045 : gap)) return true; sfxLast[name] = t;
    const [st, d] = sfxMap[name], r = (rate || 1) * (0.965 + Math.random() * 0.07), s = a.createBufferSource(), g = a.createGain(); s.buffer = sfxBuf; s.playbackRate.value = r; g.gain.value = v == null ? 1 : v;
    s.connect(g); g.connect(outD); s.start(t, Math.max(0, st + sfxOff), d); return true;
  }
  const SFX = {
    spike: SFX0.spike, serve: SFX0.serve, bump: SFX0.bump, set: SFX0.set, toss: SFX0.toss, block: SFX0.block, floor: SFX0.floor, net: SFX0.net, body: SFX0.body, fail: SFX0.body, squeak: SFX0.squeak, // 공 때리는 소리·신발 소리는 원래 것
    skill(id) { snd({ painkiller: 'surge', typhoon: 'typhoon', suntoss: 'light', flare: 'fire', myeol: 'fire', fury: 'surge', overdrive: 'charge', gladius: 'blade', ambush: 'dark', cheer: 'heal', raincloud: 'dark', spot: 'light', sunflower: 'light', fullmoon: 'light', heavy: 'dark', windless: 'water', ground: 'dark', highlight: 'light' }[id] || 'skill', 0.9) || SFX0.skill(); },
    runJ(u) { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 0.13, 0.12 + 0.3 * u, 150, 70, 'sine', 0.05); nz(t, 0.07, 0.1 + 0.28 * u, 'lowpass', 700, 0.7, 0.05); },
    stomp() { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 0.34, 0.6, 165, 58, 'sine', 0.12); tone(t, 0.16, 0.22, 330, 120, 'triangle', 0.1); nz(t, 0.05, 0.35, 'lowpass', 420, 0.7, 0.1); }, // 둥: 발 구르는 낮은 울림
    parry(n) { snd('parry', 0.75 + Math.min(0.25, n / 200), 1) || SFX0.parry(n); }, tick(k) { snd('tyglass', 1.17, 0.94 + 0.03 * k, 0, 0.02) || SFX0.tick(k); }, // 태풍 칼바람 목표 점: 진짜 유리 깨지는 소리(출처는 README)
    dash() { if (mode !== 'menu') snd('dash', 1.1, 1, 0, 0.05); }, // 돌풍 대시(앞·위): 묵직한 유리를 깨뜨리는 소리
    thunder() { snd('thunder', 1) || SFX0.thunder(); },
    // 천둥 따라가기(360 bpm, 한 박자 0.167초): 겹치지 않게 짧게 끊음. 번개는 높은 '찌직', 천둥은 낮은 '쾅'
    zapBeat() { const a = bus(); if (!a) return; const t = a.currentTime; nz(t, 0.07, 0.55, 'highpass', 3200, 0.7); tone(t, 0.06, 0.16, 2600, 900, 'square'); },
    boomBeat() { const a = bus(); if (!a) return; const t = a.currentTime; nz(t, 0.11, 1, 'lowpass', 900, 0.8); nz(t, 0.035, 0.6, 'bandpass', 1800, 0.7); tone(t, 0.12, 0.85, 150, 55, 'sine'); tone(t, 0.08, 0.3, 300, 110, 'triangle'); },
    whistle(long) { SFX0.whistle(long); },
    fx(name, v, rate, late) { snd(name, v == null ? 0.9 : v, rate, late, 0.12); }, // 능력 연출
  };
  // ----- 관중 소리(경기 중에만): 웅성거림 + 북 + 박수, 득점 때 환호 -----
  let crowd = null;
  const asCrowd = (fn) => { const d = outD, w = outW; outD = crowdIn; outW = crowdWet; try { fn(); } finally { outD = d; outW = w; } };
  function crowdStart() {
    const a = bus(); if (!a || crowd) return;
    asCrowd(() => crowdStart0(a));
  }
  function crowdStart0(a) {
    const src = a.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f1 = a.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 650; f1.Q.value = 0.6;
    const f2 = a.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 2200;
    const g = a.createGain(); g.gain.value = 0.0001;
    src.connect(f1); f1.connect(f2); f2.connect(g); g.connect(outD); const w = a.createGain(); w.gain.value = 0.6; g.connect(w); w.connect(outW);
    src.start();
    crowd = { src, g, f1, level: 0.05, next: 0, beat: 0, barT: a.currentTime + 4 + Math.random() * 6 };
  }
  function crowdStop() { if (!crowd) return; try { crowd.g.gain.setTargetAtTime(0.0001, actx.currentTime, 0.2); crowd.src.stop(actx.currentTime + 0.6); } catch (e) {} crowd = null; }
  function cheer(big) { const a = bus(); if (a && crowd) asCrowd(() => cheer0(a, big)); }
  function cheer0(a, big) { // 득점 환호: "와아" + 박수 소나기
    const t = a.currentTime;
    for (const [fr, q] of [[700, 3], [1150, 3], [2400, 2]]) {
      const s = a.createBufferSource(); s.buffer = noiseBuf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = fr; f.Q.value = q;
      const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? 0.5 : 0.3, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 2.4 : 1.6));
      s.connect(f); f.connect(g); g.connect(outD); const w = a.createGain(); w.gain.value = 0.5; g.connect(w); w.connect(outW); s.start(t, Math.random()); s.stop(t + 2.6);
    }
    for (let i = 0; i < (big ? 60 : 35); i++) nz(t + 0.1 + Math.random() * (big ? 2 : 1.4), 0.012, 0.12 + Math.random() * 0.12, 'bandpass', 1400 + Math.random() * 1200, 1.2, 0.5);
  }
  function oooh() { const a = bus(); if (a && crowd) asCrowd(() => oooh0(a)); }
  function oooh0(a) { // 큰 스파이크·블로킹 때 관중 "오!"
    const t = a.currentTime;
    const s = a.createBufferSource(); s.buffer = noiseBuf; const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 4;
    const g = a.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    s.connect(f); f.connect(g); g.connect(outD); s.start(t, Math.random()); s.stop(t + 1);
  }
  // 사람 목소리 무리(관중): 여러 사람 목소리(톱니파, 음높이 제각각·떨림) + 숨소리(잡음)를 모음(오·아) 공명으로 걸러 냄
  // shape 'rise' = 점점 커지며 음도 살짝 올라감(서브 토스 "오오오오"), 'burst' = 확 터졌다 잦아듦(환호 "와아아")
  const VOWEL = { o: [[430, 5], [820, 6]], a: [[760, 4], [1240, 5]], e: [[560, 5], [1750, 6]] };
  function voices(a, t, dur, vowel, vol, shape) {
    const out = a.createGain(), fm = VOWEL[vowel] || VOWEL.o;
    const env = out.gain; env.setValueAtTime(0.0001, t);
    if (shape === 'rise') { env.exponentialRampToValueAtTime(vol * 0.35, t + dur * 0.3); env.exponentialRampToValueAtTime(vol, t + dur); }
    else { env.exponentialRampToValueAtTime(vol, t + 0.18); env.setTargetAtTime(vol * 0.55, t + 0.5, 0.4); env.exponentialRampToValueAtTime(0.0001, t + dur); }
    const mix = a.createGain(); mix.gain.value = 1;
    for (const [f, q] of fm) { const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (0.95 + Math.random() * 0.1); bp.Q.value = q; mix.connect(bp); bp.connect(out); }
    const nodes = [];
    for (let i = 0; i < 12; i++) { // 사람 12명 정도
      const o = a.createOscillator(); o.type = 'sawtooth';
      const f0 = (i % 3 === 0 ? 210 : 120) + Math.random() * 110;
      o.frequency.setValueAtTime(f0, t);
      if (shape === 'rise') o.frequency.linearRampToValueAtTime(f0 * (1.12 + Math.random() * 0.1), t + dur); else o.frequency.linearRampToValueAtTime(f0 * 0.9, t + dur);
      const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 4 + Math.random() * 3; lg.gain.value = f0 * 0.02; lfo.connect(lg); lg.connect(o.frequency);
      const g = a.createGain(); g.gain.value = 0.05 * (0.6 + Math.random() * 0.8); o.connect(g); g.connect(mix);
      const st = t + Math.random() * 0.15; o.start(st); lfo.start(st); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1); nodes.push(o);
    }
    const s = a.createBufferSource(); s.buffer = noiseBuf; const ng = a.createGain(); ng.gain.value = 0.35; s.connect(ng); ng.connect(mix); s.start(t, Math.random()); s.stop(t + dur + 0.1);
    out.connect(outD); const w = a.createGain(); w.gain.value = 0.7; out.connect(w); w.connect(outW);
    return { out, stop: (at) => { try { env.cancelScheduledValues(at); env.setTargetAtTime(0.0001, at, 0.08); } catch (e) {} } };
  }
  let oooV = null;
  function serveOoo() { const a = bus(); if (!a || !crowd) return; asCrowd(() => { oooV = voices(a, a.currentTime, 1.8, 'o', 0.32, 'rise'); }); } // 서브 토스: "오오오오"
  function serveHitCrowd() { if (oooV && actx) { oooV.stop(actx.currentTime); oooV = null; } }
  function bigCheer(big) { // 득점 환호: "와아아" + 박수 + 휘파람
    const a = bus(); if (!a || !crowd) return;
    asCrowd(() => {
      const t = a.currentTime;
      voices(a, t, big ? 2.8 : 1.8, 'a', big ? 0.42 : 0.25, 'burst');
      if (big) voices(a, t + 0.1, 2.2, 'e', 0.2, 'burst');
      for (let i = 0; i < (big ? 70 : 30); i++) nz(t + 0.15 + Math.random() * (big ? 2.4 : 1.4), 0.012, 0.1 + Math.random() * 0.12, 'bandpass', 1400 + Math.random() * 1200, 1.2, 0.5);
      if (big) for (let i = 0; i < 2; i++) { const t2 = t + 0.3 + Math.random() * 0.8; tone(t2, 0.5, 0.05, 2200 + Math.random() * 500, 2900 + Math.random() * 400, 'sine', 0.6); }
    });
  }
  function drum(t, v) { tone(t, 0.32, 0.5 * v, 78, 46, 'sine', 0.5); nz(t, 0.03, 0.22 * v, 'lowpass', 1100, 0.7, 0.4); }
  function clap(t, v) { for (let i = 0; i < 6; i++) nz(t + Math.random() * 0.03, 0.014, 0.07 * v, 'bandpass', 1500 + Math.random() * 1000, 1.1, 0.4); }
  // 매 프레임: 웅성거림 크기를 천천히 흔들고, 응원 북 박자를 미리 예약
  function crowdTick(v) {
    if (mode === 'menu' || inTower() || scene() || muted || !actx || actx.state !== 'running') { crowdStop(); return; }
    crowdStart(); if (!crowd) return;
    const a = actx, t = a.currentTime, rally = v && v.st === 'rally';
    if (t > crowd.next) { // 0.4~0.9초마다 웅성거림 크기·음색을 살짝 바꿈
      crowd.next = t + 0.4 + Math.random() * 0.5;
      const lv = (rally ? 0.1 : 0.065) * (0.75 + Math.random() * 0.5);
      crowd.g.gain.setTargetAtTime(lv, t, 0.35); crowd.f1.frequency.setTargetAtTime(560 + Math.random() * 220, t, 0.4);
    }
    // 북: 가끔 한 번씩만 "둥"(7~16초 간격)
    if (crowd.barT < t) {
      if (crowd.barT > 0.5) { const loud = 0.5 + Math.random() * 0.4; asCrowd(() => drum(t + 0.02, loud)); }
      crowd.barT = t + 7 + Math.random() * 9;
    }
  }

  let lastKmh = 0, lastKmhAt = 0, lastHitH = 0, lastRpm = 0, lastPow = 0;
  const QCOL = { PERFECT: '#ffd84a', GREAT: '#7fd3ff', GOOD: '#7ef0a0', BAD: '#c8c8d0' };
  function clearBallFx() { chemBall = false; chemSide = 0; abyBall = false; abySide = 0; chemFl.length = 0; trailSara = false; thS = null; saraBall = false; saraLand = null; saraRings.length = 0; trail.length = 0; landS = null; }
  function handleEvents(evs) {
    for (const e of evs || []) {
      const [type, x, y, q, extra] = e;
      if (duckOn && (type === 'spike' || type === 'serve' || type === 'feint' || type === 'point')) duckEnd(type === 'point' ? 0.25 : 0); // 때리는 순간 소리가 돌아옴
      if ((type === 'spike' || type === 'serve' || type === 'feint') && extra) { lastKmh = Math.floor(extra * V.SHOW_KMH) + Math.random() * 0.99; /* 보이는 속도만 2/3. 소수점은 꾸밈이라 정수 부분은 안 바뀌게(훈련 안내와 늘 같은 숫자) */ lastHitH = y; lastKmhAt = performance.now(); }
      if (type === 'pow') { lastRpm = x; lastPow = y; }
      const FXS = { helios: q ? 'helios' : 'fire', dragon: q ? 'dragon' : null, dragonOver: 'surge', saraHit: 'gust', sunbo: 'gust', sunspot: 'explode', chemBoom: 'explode', burn: 'fire', roar: 'roar', bubbleOn: 'water', bubble: 'water', bend: 'blade', spotHit: 'light', cmpHit: 'light', critHit: 'light', chemOn: 'light', cure: 'heal', hope: 'heal', abyssHit: 'dark', lock: 'dark', mark: 'blade', icarus: 'light' };
      if (FXS[type] && mode !== 'menu') SFX.fx(FXS[type], { helios: 0.9, dragon: 0.9, explode: 0.9, sunbo: 1, abyssHit: 0.6, bend: 0.75, spotHit: 0.6, mark: 0.6 }[type]);
      if (thS && !thS.end && ['set', 'toss', 'quick', 'receive', 'dig', 'block', 'soft', 'body', 'fail', 'spike', 'serve', 'feint', 'floor', 'point'].includes(type)) thS.end = performance.now();
      if (type === 'thHit') { thS = { p: [[x, y]], end: 0 }; burst(x, y, '#ffe14d', 26, 6); burst(x, y, '#ffffff', 10, 4); }
      if (type !== 'saraHit' && type !== 'floor' && ['set', 'toss', 'quick', 'receive', 'dig', 'block', 'soft', 'body', 'fail', 'spike', 'serve', 'feint'].includes(type)) trailSara = false;
      if (type === 'point' || type === 'feint' || type === 'block' || type === 'soft') { chemBall = false; abyBall = false; }
      if (type === 'toss') clearBallFx(); // 새 랠리: 공에 남아 있던 연출을 모두 지움
      if (type === 'receive' || type === 'dig' || type === 'fail' || type === 'body') abyBall = false;
      if (type === 'set' || type === 'toss' || type === 'quick') ballKind = 'set';
      else if (['spike', 'serve', 'feint', 'receive', 'dig', 'block', 'soft', 'body', 'fail'].includes(type)) ballKind = 'hit';
      if (type === 'spike') {
        if (window.LOBBY && mode !== 'menu' && !TT) LOBBY.onSpike(q, x * mySide > 0);
        burst(x, y, q === 'PERFECT' ? '#ff4fb8' : '#ffffff', q === 'PERFECT' ? 18 : 8, q === 'PERFECT' ? 5 : 3);
        hitRing(x, y, q === 'PERFECT' || q === 'GREAT');
        if (q === 'PERFECT') glint(x, y, '#ffffff');
        shake = q === 'PERFECT' ? 1 : q === 'GREAT' ? 0.75 : q === 'GOOD' ? 0.5 : 0.15;
        if (q === 'PERFECT') { zoomK = 1.1; tilt = (Math.random() < 0.5 ? -1 : 1) * 0.03; }
        SFX.spike(q === 'PERFECT' ? 1 : q === 'GREAT' ? 0.75 : q === 'GOOD' ? 0.5 : 0.2); if (q === 'PERFECT') oooh();
      } else if (type === 'fail') {
        burst(x, y, '#ff8a8a', 10, 2); glint(x, y, '#ff8a8a', true); SFX.fail(); SFX.squeak();
      } else if (type === 'feint') {
        burst(x, y, '#9fe8ff', 8, 1.5); glint(x, y, '#9fe8ff'); SFX.set();
      } else if (type === 'receive' || type === 'dig') {
        burst(x, y, '#ffffff', 5, 1.4);
        SFX.bump();
      } else if (type === 'set') { SFX.set(); }
      else if (type === 'quick') { SFX.set(); glint(x, y, '#ffe14d'); }
      else if (type === 'serve') {
        serveHitCrowd(); burst(x, y, '#ffffff', 8, 2.5); hitRing(x, y, q === 'PERFECT'); if (q === 'PERFECT') glint(x, y, '#ffffff'); SFX.serve(q === 'PERFECT' ? 1 : q === 'GREAT' ? 0.7 : 0.4);
        if (q === 'PERFECT') { shake = 0.5; }
      } else if (type === 'toss') { SFX.toss(); serveOoo(); }
      else if (type === 'gust') { const to = Array.isArray(extra) ? extra : [x, y + 1]; dashFx = { x0: x, y0: y, x1: to[0], y1: to[1], t0: performance.now() }; if (to[2] != null) ghostFx[to[2]] = { x0: x, y0: y, x1: to[0], y1: to[1], t0: performance.now(), dur: 380 }; burst(x, 0.15, '#f4f8ff', 22, 3.5); burst(to[0], to[1] + 1.2, q === 'PERFECT' ? '#d9a8ff' : '#e8f6ff', q === 'PERFECT' ? 26 : 14, 3); SFX.dash(); if (!glassDone) glassUp(1); glassDone = false; } // 돌풍: 타점 높이로 순간이동
      else if (type === 'block') { burst(x, y, '#ffb040', 26, 5); blockFx = { x, y, t: 0 }; shake = 0.8; SFX.block(true); oooh(); } // 원작처럼 화면이 잠깐 어두워지고 주황 섬광
      else if (type === 'soft') { burst(x, y, '#7fd3ff', 16, 3); glint(x, y, '#bfe8ff', true); SFX.block(false); shake = Math.max(shake, 0.35); }
      else if (type === 'body') { burst(x, y, '#ffffff', 10, 2); glint(x, y, '#ffffff'); SFX.body(); shake = Math.max(shake, 0.3); }
      else if (type === 'net') { SFX.net(); }
      else if (type === 'floor') { burst(x, 0.05, '#f0c890', 12, 2.2); SFX.floor(); if (saraBall) { saraLand = { x, t0: performance.now() }; burst(x, 0.1, '#ffffff', 30, 4); } saraBall = false; }
      else if (type === 'start') { SFX.whistle(true); }
      else if (type === 'awaken') { skillFx[e[4]] = performance.now(); awkS = 0; SFX.fx('light', 0.9); }
      else if (type === 'skill') { skillFx[e[4]] = performance.now(); SFX.skill(q); }
      else if (type === 'impact') { glint(x, y, '#ff4a3a', true); burst(x, y, '#ffffff', 30, 7); shake = Math.max(shake, 1); SFX.fx('impact', 1); }
      else if (type === 'knock') { burst(x, y, '#ff7a2a', 16, 4); SFX.body(); }
      else if (type === 'skyReady') skyCam = { t: 0, side: x < 0 ? -1 : 1, wait: 1 };
      else if (type === 'sky') { skyCam = Object.assign(skyCam || {}, { t: 0, side: x < 0 ? -1 : 1, wait: 0 }); burst(x, y, '#ffffff', 26, 7); burst(x, y, '#ffd36a', 26, 9); shake = Math.max(shake, 0.8); snd('gust', 0.9); } // 하늘 서브(리시아): skyStep이 카메라를 움직임
      else if (type === 'sunHeal') { burst(x, y + 1, '#ffe27a', 30, 4); burst(x, y + 1.6, '#ffffff', 10, 3); }
      else if (type === 'helios') { burst(x, y, '#fff27a', 40, 9); burst(x, y, '#ffb020', 24, 6); if (q) burst(x, y, '#ffffff', 16, 5); glint(x, y, '#ffe066', true); shake = Math.max(shake, 1.2); }
      else if (type === 'sunspot') { burst(x, y, '#111114', 30, 7); burst(x, y, '#ffcc33', 20, 5); glint(x, y, '#ffcc33', true); shake = Math.max(shake, 1.4); }
      else if (type === 'dragon') { burst(x, y, '#4ab0ff', q ? 36 : 22, q ? 8 : 5); if (q) glint(x, y, '#bfe8ff', true); shake = Math.max(shake, q ? 1.1 : 0.6); }
      else if (type === 'dragonOver') { burst(x, y, '#ff5a5a', 20, 5); glint(x, y, '#ff9a9a', true); }
      else if (type === 'tire') { burst(x, y, '#2a2a2e', 30, 6); glint(x, y + 0.6, '#ffd080', true); shake = Math.max(shake, 0.8); }
      else if (type === 'roar') { burst(x, y + 1.4, '#f2c230', 26, 5); glint(x, y + 1.4, '#ffd24a', true); shake = Math.max(shake, 0.9); }
      else if (type === 'hope') { burst(x, y + 1.2, '#fff3a0', 30, 4); glint(x, y + 1.2, '#fff3a0', true); }
      else if (type === 'cat') { burst(x, 0.4, '#ffd6e6', 12, 2); glint(x, 0.4, '#ffd6e6'); }
      else if (type === 'rod') { // 피뢰침: 공은 힘이 빠지고 전기는 이오리에게
        const pp = view && view.p && view.p[extra]; rods.push({ x, y, i: extra, big: q === 'T', t: 0, sd: Math.floor(Math.random() * 999) }); burst(x, y, '#ffb070', 14, 3); thS = null;
        if (q === 'T' && pp) { bolts.push({ x: pp[0], y: pp[1], t: 0, seed: Array.from({ length: 9 }, (_, i) => (i === 8 ? 0 : (Math.random() - 0.5) * 1.6)) }); burst(pp[0], pp[1] + 1.2, '#ffe75a', 34, 7); burst(pp[0], 0.05, '#ff9a4a', 20, 4); shake = Math.max(shake, 1.2); SFX.thunder(); } }
      else if (type === 'volt') { burst(x, y, '#ffe75a', 30, 8); burst(x, y, '#ffffff', 12, 5); glint(x, y, '#ffe75a', true); shake = Math.max(shake, 1.1); SFX.thunder(); } // 축전 방전(이오리)
      else if (type === 'counter') { burst(x, y, '#8fe07a', 28, 7); burst(x, y, '#f1e9d6', 12, 4); glint(x, y, '#c8ffb0', true); shake = Math.max(shake, 0.9); } // 역습(서강혁)
      else if (type === 'spotHit') { burst(x, y, '#fff6c0', 34, 7); burst(x, y, '#ffffff', 14, 4); glint(x, y, '#fff3c0', true); shake = Math.max(shake, 0.8); }
      else if (type === 'icarus') { burst(x, y, '#ffd890', 26, 5); glint(x, y, '#ffe2a8', true); shake = Math.max(shake, 0.6); }
      else if (type === 'burn') { burst(x, y, '#ff5a3a', 26, 5); glint(x, y, '#ffb0a0', true); }
      else if (type === 'cure') { burst(x, y + 1.2, '#7dffb0', 14, 2); }
      else if (type === 'lock') { burst(x, y + 1.5, '#a58bff', 14, 2.5); }
      else if (type === 'mark') { burst(x, y + 1.0, '#ff4a4a', 12, 2.5); }
      else if (type === 'ctr') glint(x, y, q === 'PERFECT' ? '#ffe14d' : q === 'GOOD' ? '#7dffb0' : q === 'BAD' ? '#ff9a5a' : '#ff5a5a', q === 'PERFECT'); // 카운터 리시브 판정
      else if (type === 'sub') SFX.whistle && SFX.whistle(false);
      else if (type === 'bend') burst(x, y, '#ff2a1a', 16, 4); // 블릿츠 스핀: 꺾이는 순간
      else if (type === 'critHit') { burst(x, y, '#ffe14d', 28, 6); burst(x, y, '#dff6ff', 16, 5); glint(x, y, '#fff3c0', true); shake = Math.max(shake, 0.5); }
      else if (type === 'snow') { snowUp(x, y); burst(x, y, '#ffffff', 22, 5); glint(x, y, '#c8efff', true); }
      else if (type === 'cmpHit') { if (q === 'PERFECT') { burst(x, y, '#ffd24a', 30, 6); glint(x, y, '#ffe69a', true); } else if (q === 'GOOD') burst(x, y, '#7fe0d0', 18, 4); else if (q === 'BAD') burst(x, y, '#8a8a96', 8, 1.5); }
      else if (type === 'mirror') { ballKind = 'hit'; chemBall = false; abyBall = false; trailSara = false; if (thS && !thS.end) thS.end = performance.now(); burst(x, y, '#ffffff', 26, 7); burst(x, y, '#ffc94a', 20, 5); hitRing(x, y, true); glint(x, y, '#fff3c4', true); shake = 0.9; SFX.block(true); SFX.spike(1); oooh(); } // 각성한 클레르: 되돌려주기
      else if (type === 'abyss') { burst(x, y, '#a040ff', 22, 4); burst(x, y, '#e6c8ff', 8, 3); abyBall = true; abySide = Math.sign(x); }
      else if (type === 'abyssHit') { burst(x, y, '#8a2aff', 30, 6); if (q > 0) pops.push({ num: `+${Math.round(q * 10) / 10}%`, x: pxN(x), y: pyN(y + 0.7), t: 0 }); abyBall = true; abySide = Math.sign(x) || abySide; }
      else if (type === 'chem') { burst(x, y, '#ff8a1e', 30, 6); chemBall = true; chemSide = Math.sign(x) || chemSide; }
      else if (type === 'chemOn') { burst(x, y + 1.0, '#ffa040', 18, 3); chemBall = true; chemSide = Math.sign(x); }
      else if (type === 'chemBoom') { burst(x, y, '#ff7a12', 30, 6); burst(x, y, '#ffe14d', 14, 4); shake = 1; chemBall = false; }
      else if (type === 'sunbo') { const h = Array.isArray(extra) ? extra : [0, 0]; ghostFx[q] = { x0: x, y0: h[0], x1: y, y1: h[1], t0: performance.now(), dur: 420 }; burst(x, h[0] + 0.9, '#9ff0ea', 18, 3.5); burst(y, h[1] + 1.2, '#e9fffc', 26, 4.5); glint(y, h[1] + 1.4, '#bffaf4', true); shake = Math.max(shake, 0.25); } // 순보(레이드 서사라): 사라진 자리 → 나타난 자리
      else if (type === 'gustDash') { dashFx = { x0: x, y0: 0, x1: y, y1: 0, t0: performance.now() }; if (q !== '' && q != null) ghostFx[q] = { x0: x, y0: 0, x1: y, y1: 0, t0: performance.now(), dur: 520 }; burst(y, 0.2, '#e8f6ff', 16, 3); glassDone = Math.abs(y - x) > 0.4; if (glassDone) { SFX.dash(); glassUp(1); } } // 돌풍 순간이동: 잔상 + 연기 + 유리 파편(파편은 첫 대시에 한 번만. 제자리에서 뛰면 그 위 대시가 첫 대시)
      else if (type === 'saraHit') { trailSara = true; saraBall = true; burst(x, y, '#c45cff', 34, 7); burst(x, y, '#ffffff', 14, 4); saraFlash = { x, y, t0: performance.now() }; zoomK = 1.16; tilt = (Math.random() < 0.5 ? -1 : 1) * 0.09; shake = 1.2; }
      else if (type === 'shock') { shockFx[extra] = performance.now(); burst(x, y + 1.0, '#ffe14d', 16, 4); burst(x, y + 1.0, '#ffffff', 8, 3); } // 뇌운: 받은 선수 감전
      else if (type === 'bubble' || type === 'bubbleOn') { burst(x, y + 1.0, '#7fe8ff', type === 'bubble' ? 18 : 10, 2.5); }
      else if (type === 'parry') { // 패링(이사벨): extra = [공 속도, 선수 번호]
        const kmh = Array.isArray(extra) ? extra[0] : 120, pi = Array.isArray(extra) ? extra[1] : 0, n = Math.round(clamp((kmh - 50) / 170, 0, 1) * 34) + 6; burst(x, y + 1.0, '#cfe4ff', 18, 4);
        parryFx.push({ x, y: y + 1.0, pi, t0: performance.now(), sw: Array.from({ length: n }, (_, i) => ({ a: TAU * (i + Math.random() * 0.8) / n, d: 0.8 + Math.random() * (0.9 + n * 0.045), l: 0.42 + Math.random() * 0.25, r: (Math.random() - 0.5) * 3, o: i / n })) }); if (parryFx.length > 4) parryFx.shift();
        SFX.parry(n);
      }
      else if (type === 'lock') { burst(x, y + 1.2, '#9a7cff', 10, 2); }
      else if (type === 'stomp') { stomps.push({ x, t: 0 }); if (stomps.length > 6) stomps.shift(); setTimeout(() => { if (!duckOn) SFX.stomp(); }, 0); } // 라울 프론트 차징 땐 '둥' 대신 '두웅'
      else if (type === 'fcJump') duckStart(e[4]);
      else if (type === 'runJ') { const u = Math.min(1, +extra || 0); burst(x, 0.1, '#efe6d2', Math.round(6 + 20 * u), 1.6 + 2.2 * u); SFX.runJ(u); } // 도움닫기: 많이 달릴수록 먼지와 발 구르는 소리가 큼
      else if (type === 'thunder') {
        bolts.push({ x, y, t: 0, seed: Array.from({ length: 9 }, (_, i) => (i === 8 ? 0 : (Math.random() - 0.5) * 1.6)) });
        burst(x, y + 0.3, '#ffe75a', 30, 6); shake = Math.max(shake, 0.7); if (!(mode === 'cpu' && game && game.raid && game.players.some((q) => q.side > 0 && q.rw && q.bor === 6))) SFX.thunder(); /* 레이드 니시카와: 천둥 소리는 세는 천둥에만(뛸 때는 발 구르는 소리만) */
      }
      else if (type === 'point') { serveHitCrowd(); setTimeout(() => SFX.whistle(false), 120); const big = /스파이크|블로킹|에이스|페인트|득점/.test(q || ''); setTimeout(() => bigCheer(big), 200); }
    }
  }

  // ---------- 입력 ----------
  const keys = { l: 0, r: 0, kl: 0, kr: 0, rh: 0, rhKey: 0, rhBtn: 0, jh: 0, jhKey: 0, jhBtn: 0 };
  const pend = { sp: 0, rp: 0, jp: 0, k0: 0, k1: 0, k2: 0 };
  const cnt = { sc: 0, rc: 0, jc: 0, k0: 0, k1: 0, k2: 0 };
  function press(b) {
    audio();
    if (b === 's') { pend.sp = 1; cnt.sc++; if (mode === 'online') predictAct('s'); }
    if (b === 'r') { pend.rp = 1; cnt.rc++; if (mode === 'online') predictAct('r'); }
    if (b === 'j') { pend.jp = 1; cnt.jc++; if (mode === 'online') { predictJump(); predictAct('j'); } }
    if (b === 'k0' || b === 'k1' || b === 'k2') { pend[b] = 1; cnt[b]++; } // 액티브 스킬(WS·MB·SE)
    sendInput();
  }
  function setHeld(src, v) { keys[src] = v; keys.rh = keys.rhKey || keys.rhBtn ? 1 : 0; keys.jh = keys.jhKey || keys.jhBtn ? 1 : 0; sendInput(); }
  // ----- 조작 설정: 화면 버튼 위치·크기, 키보드 키. 기기마다 화면이 달라서 이 기기에만 저장 -----
  const KEY_DEF = { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], s: ['KeyJ'], v: ['KeyK'], j: ['KeyL', 'Space'], k0: ['KeyU'], k1: ['KeyI'], k2: ['KeyO'] };
  const KEY_NM = { l: '왼쪽 이동', r: '오른쪽 이동', s: '슬라이드 · 기본 서브', v: '리시브 · 블로킹 · 페인트', j: '점프 · 스파이크', k0: '스킬 (윙스파이커)', k1: '스킬 (미들블로커)', k2: '스킬 (세터)' };
  const CT_EL = ['stick', 'bSlide', 'bRecv', 'bJump'];
  ctrl = { pos: {}, keys: {} };
  try { const c0 = JSON.parse(localStorage.getItem('vb-ctrl') || 'null'); if (c0 && c0.pos && c0.keys) ctrl = c0; } catch (e) {}
  const ctrlSave = () => { try { localStorage.setItem('vb-ctrl', JSON.stringify(ctrl)); } catch (e) {} };
  const keysOf = (a) => (Array.isArray(ctrl.keys[a]) && ctrl.keys[a].length ? ctrl.keys[a] : KEY_DEF[a]);
  const actOf = (code) => { for (const a in KEY_DEF) if (keysOf(a).includes(code)) return a; return null; };
  const KN = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Space: '스페이스', Enter: '엔터', Tab: 'Tab', ShiftLeft: '왼쪽 Shift', ShiftRight: '오른쪽 Shift', ControlLeft: '왼쪽 Ctrl', ControlRight: '오른쪽 Ctrl', AltLeft: '왼쪽 Alt', AltRight: '오른쪽 Alt', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`' };
  const keyNm = (c) => KN[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, '숫자패드 ');
  const keyTx = (a) => keysOf(a).map(keyNm).join(' / ');
  // PC(마우스·키보드)면 조이스틱·버튼을 숨김. 화면을 터치하면 다시 나오고, 경기 중 조작 키를 누르면 숨김(터치되는 노트북·키보드 붙인 태블릿)
  let kbUI = false;
  function setKb(v) { if (v === kbUI) return; kbUI = v; $('app').classList.toggle('pcui', v); ttSeen = ''; }
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.pointerType === 'pen') setKb(false); }, { passive: true, capture: true });
  // 글자가 아니라 키 자리(code)로 봄: 한글 입력 상태에서도 조작됨
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || $('ctrlEd').classList.contains('on')) return;
    const a = e.ctrlKey && !/^Control/.test(e.code) || e.metaKey ? null : actOf(e.code); if (!a) return;
    if (mode !== 'menu') setKb(true);
    if (a === 'l') { keys.kl = 1; syncDir(); } else if (a === 'r') { keys.kr = 1; syncDir(); }
    else if (!e.repeat) {
      if (a === 's') press('s');
      else if (a === 'v') { press('r'); setHeld('rhKey', 1); }
      else if (a === 'j') { press('j'); setHeld('jhKey', 1); }
      else press(a);
    }
    if (mode !== 'menu') e.preventDefault();
  });
  addEventListener('keyup', (e) => {
    const a = actOf(e.code);
    if (a === 'l') { keys.kl = 0; syncDir(); } else if (a === 'r') { keys.kr = 0; syncDir(); }
    else if (a === 'v') setHeld('rhKey', 0); else if (a === 'j') setHeld('jhKey', 0);
  });
  // 키 바꾸기 목록(설정)
  let keyWait = null, hintTx = '';
  function renderKeys() {
    $('keyList').innerHTML = Object.keys(KEY_DEF).map((a) => `<div class="kb-row"><span>${KEY_NM[a]}</span><button data-a="${a}" class="${keyWait === a ? 'wait' : ''}">${keyWait === a ? '바꿀 키를 누르세요' : keyTx(a)}</button></div>`).join('') + '<div class="kb-row"><small>버튼을 누른 뒤 새 키를 누른다.</small><button id="keyReset">기본값</button></div>';
    hintTx = `${keyTx('l')} · ${keyTx('r')} 이동 · ${keyTx('s')} 슬라이드 · ${keyTx('v')} 리시브/블로킹(누르고 떼기) · ${keyTx('j')} 점프/스파이크 · 공중에서 ${keyTx('v')} 페인트`; $('hint').textContent = hintTx;
  }
  $('keyList').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'keyReset') { ctrl.keys = {}; keyWait = null; ctrlSave(); } else { keyWait = keyWait === b.dataset.a ? null : b.dataset.a; b.blur(); }
    renderKeys();
  });
  addEventListener('keydown', (e) => {
    if (!keyWait) return; e.preventDefault(); e.stopImmediatePropagation();
    if (e.code !== 'Escape' && e.code) {
      const o = actOf(e.code), mine = keysOf(keyWait).slice();
      if (o && o !== keyWait) { const rest = keysOf(o).filter((c) => c !== e.code); ctrl.keys[o] = rest.length ? rest : mine; }
      ctrl.keys[keyWait] = [e.code]; ctrlSave();
    }
    keyWait = null; renderKeys();
  }, true);
  renderKeys();
  // 화면 버튼: 저장한 자리(화면 비율)로 옮김. pos = { x, y: 가운데 위치(0~1), s: 크기 배율 }
  const gameRect = (el) => { const a = $('app').getBoundingClientRect(), r = el.getBoundingClientRect(); return rotated ? { x: r.top - a.top, y: a.right - r.right, w: r.height, h: r.width } : { x: r.left - a.left, y: r.top - a.top, w: r.width, h: r.height }; };
  const ctPlace = (c, w, h) => { const hw = Math.min(W / 2, w * c.s / 2), hh = Math.min(H / 2, h * c.s / 2); return [clamp(c.x * W, hw, W - hw), clamp(c.y * H, hh, H - hh)]; };
  applyCtrl = function () {
    for (const id of CT_EL) {
      const el = $(id), c = ctrl.pos[id]; el.style.transform = ''; if (!c) continue;
      const r = gameRect(el), [x, y] = ctPlace(c, r.w, r.h);
      el.style.transform = `translate(${x - r.x - r.w / 2}px, ${y - r.y - r.h / 2}px) scale(${c.s})`;
    }
  };
  applyCtrl();
  // 배치 편집 화면
  let edPos = null, edSel = null, edBase = {};
  const ED_NM = { stick: '이동', bSlide: '슬라이드', bRecv: '리시브', bJump: '점프', sk: '스킬' };
  function edOpen() {
    edPos = JSON.parse(JSON.stringify(ctrl.pos)); edSel = null; edBase = {};
    for (const id of CT_EL) { const el = $(id), t = el.style.transform; el.style.transform = ''; edBase[id] = gameRect(el); el.style.transform = t; }
    { const R = skR(), d = R * 2; edBase.sk = { x: Math.max(16, W * 0.025), y: H * 0.36 - R, w: d, h: d }; }
    const box = $('ctrlBox'); box.innerHTML = '';
    for (const id of [...CT_EL, 'sk']) {
      const d = document.createElement('div'); d.className = 'ct-it' + (id === 'stick' ? ' st' : ''); d.dataset.id = id; const b = edBase[id];
      d.style.width = b.w + 'px'; d.style.height = b.h + 'px'; d.innerHTML = `<b>${ED_NM[id]}</b>`; box.appendChild(d);
      let pid = null, gx0 = 0, gy0 = 0, c0 = null;
      const gp = (e) => (rotated ? [e.clientY, -e.clientX] : [e.clientX, e.clientY]);
      d.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; d.setPointerCapture(pid); [gx0, gy0] = gp(e); c0 = Object.assign({}, edGet(id)); edSel = id; edDraw(); });
      d.addEventListener('pointermove', (e) => { if (e.pointerId !== pid) return; const [x, y] = gp(e); const c = { x: c0.x + (x - gx0) / W, y: c0.y + (y - gy0) / H, s: c0.s }, q = ctPlace(c, b.w, b.h); edPos[id] = { x: q[0] / W, y: q[1] / H, s: c.s }; edDraw(); });
      const up = (e) => { if (e.pointerId === pid) pid = null; }; d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
    }
    $('ctrlEd').classList.add('on'); edDraw();
  }
  const edGet = (id) => { const b = edBase[id]; return edPos[id] || { x: (b.x + b.w / 2) / W, y: (b.y + b.h / 2) / H, s: 1 }; };
  function edDraw() {
    for (const d of $('ctrlBox').children) { const id = d.dataset.id, b = edBase[id], c = edGet(id), [x, y] = ctPlace(c, b.w, b.h); d.style.left = x - b.w / 2 + 'px'; d.style.top = y - b.h / 2 + 'px'; d.style.transform = `scale(${c.s})`; d.classList.toggle('sel', id === edSel); }
    const z = $('ctrlSize'); z.disabled = !edSel; if (edSel) z.value = Math.round(edGet(edSel).s * 100);
    $('ctrlMsg').textContent = edSel ? `${ED_NM[edSel]} · 크기 ${Math.round(edGet(edSel).s * 100)}%` : '끌어서 옮기고, 골라서 크기를 바꾼다';
  }
  $('ctrlSize').addEventListener('input', () => { if (!edSel) return; const c = Object.assign({}, edGet(edSel), { s: Number($('ctrlSize').value) / 100 }), b = edBase[edSel], q = ctPlace(c, b.w, b.h); edPos[edSel] = { x: q[0] / W, y: q[1] / H, s: c.s }; edDraw(); });
  $('ctrlReset').addEventListener('click', () => { edPos = {}; edSel = null; edDraw(); });
  $('ctrlNo').addEventListener('click', () => $('ctrlEd').classList.remove('on'));
  $('ctrlOk').addEventListener('click', () => { ctrl.pos = edPos; ctrlSave(); applyCtrl(); $('ctrlEd').classList.remove('on'); });
  $('btnCtrl').addEventListener('click', edOpen);
  addEventListener('resize', () => { if ($('ctrlEd').classList.contains('on')) { const keep = edPos; edOpen(); edPos = keep; edDraw(); } });
  let stickDir = 0;
  function syncDir() { keys.l = keys.kl || stickDir < 0 ? 1 : 0; keys.r = keys.kr || stickDir > 0 ? 1 : 0; sendInput(); }
  (function stick() {
    const el = $('stick'), knob = $('knob');
    let id = null, ox = 0;
    el.addEventListener('pointerdown', (e) => { id = e.pointerId; el.setPointerCapture(id); const r = el.getBoundingClientRect(); ox = rotated ? r.top + r.height / 2 : r.left + r.width / 2; move(e); audio(); });
    const move = (e) => {
      if (e.pointerId !== id) return;
      const sc = ctrl.pos.stick ? ctrl.pos.stick.s : 1, max = (el.offsetWidth / 2 - knob.offsetWidth / 2) * sc;
      const dx = Math.max(-max, Math.min(max, gx(e) - ox));
      knob.style.transform = `translate(calc(-50% + ${dx / sc}px), -50%)`;
      const nd = dx > 12 ? 1 : dx < -12 ? -1 : 0;
      if (nd !== stickDir) { stickDir = nd; syncDir(); }
    };
    const up = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = 'translate(-50%,-50%)'; stickDir = 0; syncDir(); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  })();
  for (const [elId, b] of [['bSlide', 's'], ['bRecv', 'r'], ['bJump', 'j']]) {
    const el = $(elId);
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); press(b); if (b === 'r') setHeld('rhBtn', 1); if (b === 'j') setHeld('jhBtn', 1); el.classList.add('on'); try { el.setPointerCapture(e.pointerId); } catch (e2) {} }); // 입력이 먼저(누름 고정이 실패해도 입력은 들어가게)
    const up = () => { el.classList.remove('on'); if (b === 'r') setHeld('rhBtn', 0); if (b === 'j') setHeld('jhBtn', 0); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
  }
  // 안전장치: 손을 떼면(어디서든) 버튼 누름 상태를 풀어 줌(버튼이 바뀌거나 숨겨져도 계속 눌린 걸로 남던 문제)
  const btnPtr = new Set();
  for (const id of ['bSlide', 'bRecv', 'bJump']) { const el = $(id); el.addEventListener('pointerdown', (e) => btnPtr.add(e.pointerId)); }
  const relAll = (e) => { if (!btnPtr.delete(e.pointerId)) return; if (keys.rhBtn) setHeld('rhBtn', 0); if (keys.jhBtn) setHeld('jhBtn', 0); for (const id of ['bSlide', 'bRecv', 'bJump']) $(id).classList.remove('on'); };
  addEventListener('pointerup', relAll, true); addEventListener('pointercancel', relAll, true);
  // 게임 나가기
  // 일시정지: 버튼을 누르면 경기가 멈추고 재개 / 메뉴로 돌아가기 (온라인은 상대가 있어 멈출 수 없음)
  let paused = false;
  function setPause(on) {
    paused = on && mode !== 'menu' && !MV;
    $('pauseOv').classList.toggle('on', paused);
    $('pvNote').textContent = paused && mode === 'online' ? '상대가 수락하면 랠리가 끝난 뒤 멈춘다.' : paused && mode === 'cpu' && cpuOpts && cpuOpts.arn ? '메뉴로 돌아가면 이번 랠리까지 하고 저장된다. 다시 시작하면 패배한다.' : '';
    $('pvRestart').style.display = mode === 'cpu' ? '' : 'none'; // 혼자 하는 경기만 재시작
    $('pvReq').style.display = mode === 'online' ? '' : 'none';
    $('pvResume').textContent = mode === 'online' ? '닫기' : '재개';
    $('pvMenu').textContent = mode === 'online' ? '나가기 (몰수패)' : '메뉴로 돌아가기';
    if (paused) { for (const k2 of ['l', 'r', 'kl', 'kr', 'rh', 'rhKey', 'rhBtn', 'jh', 'jhKey', 'jhBtn']) keys[k2] = 0; stickDir = 0; syncDir(); }
  }
  $('quit').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (mode !== 'menu') setPause(!paused); });
  $('pvResume').addEventListener('click', () => setPause(false));
  $('pvReq').addEventListener('click', () => { setPause(false); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'pzReq' })); });
  // 온라인 일시정지 상태 표시(서버가 알려 줌): 요청 → 수락 → 멈춤(최대 1분) → 둘 다 준비 → 3초 뒤 재개
  let pzSt = 'none';
  function showPz(m) {
    pzSt = m.st; const me = mySide < 0 ? 0 : 1, el = $('npz'), ok = $('npzOk'), no = $('npzNo');
    const set = (t, s, okT, noT) => { $('npzT').textContent = t; $('npzS').textContent = s || ''; ok.style.display = okT ? '' : 'none'; no.style.display = noT ? '' : 'none'; ok.textContent = okT || ''; no.textContent = noT || ''; };
    el.classList.toggle('on', m.st !== 'none');
    if (m.st === 'req') { if (m.by === me) set('일시정지 요청 중…', '상대가 수락하기를 기다리는 중'); else set('상대가 일시정지를 요청했습니다', '수락하면 랠리가 끝난 뒤 멈춘다.', '수락', '거절'); }
    else if (m.st === 'armed') set('일시정지 수락됨', '랠리가 끝나면 멈춥니다');
    else if (m.st === 'on') set(`일시정지 · ${m.left}초`, `준비: 나 ${m.rd[me] ? '완료' : '대기'} · 상대 ${m.rd[1 - me] ? '완료' : '대기'}`, m.rd[me] ? '' : '준비 완료');
    else if (m.st === 'go') set(`${m.go}초 뒤 재개`, '');
  }
  $('npzOk').addEventListener('click', () => { if (!ws || ws.readyState !== 1) return; ws.send(JSON.stringify(pzSt === 'req' ? { t: 'pzAns', ok: 1 } : { t: 'pzReady' })); });
  $('npzNo').addEventListener('click', () => { if (ws && ws.readyState === 1 && pzSt === 'req') ws.send(JSON.stringify({ t: 'pzAns', ok: 0 })); });
  // 아레나에서 메뉴로 돌아가기: 진행 중인 랠리를 끝까지 하고, 다음 서브를 넣기 전 상황을 저장한 뒤 나감. 그 랠리로 경기가 끝나면 그대로 결과 화면
  let arnOut = false;
  function arnWait(on) { arnOut = on; $('npz').classList.toggle('on', on); if (on) { $('npzT').textContent = '랠리가 끝나면 저장하고 나간다'; $('npzS').textContent = ''; $('npzOk').style.display = $('npzNo').style.display = 'none'; } }
  function arnStep() {
    if (game.state === 'over') { arnWait(false); return false; }
    if (!(game.state === 'ready' || game.state === 'serve' && game.serveStage === 0 && game.ball.held)) return false;
    arnWait(false); const o = cpuOpts; LOBBY.arenaKeep({ g: V.stateOf(Object.assign({}, game, { bh: [] })), sc: game.score.slice(), main: o.mine.main, rot: o.mine.rot, st: o.mod && window.Story ? Story.saved() : null });
    toMenu(); setTimeout(() => LOBBY.go('arena'), 10); return true;
  }
  $('pvMenu').addEventListener('click', () => { setPause(false); if (mode === 'cpu' && !TT && cpuOpts && cpuOpts.arn && game.state !== 'over') { arnWait(true); return; } const st = mode === 'cpu' && cpuOpts && cpuOpts.story, ar = mode === 'cpu' && cpuOpts && cpuOpts.arn; if (TT) leaveTut(); else { toMenu(); if (ar) setTimeout(() => LOBBY.go('arena'), 10); if (st) setTimeout(() => LOBBY.go('story'), 10); } });
  $('pvRestart').addEventListener('click', () => { if (mode !== 'cpu') return; setPause(false); if (TT) startTut(TT.hero, TT.st); else if (cpuOpts && cpuOpts.arn) { const n = LOBBY.arenaRetry(); if (n) startCpu(n); else { toMenu(); setTimeout(() => LOBBY.go('arena'), 10); } } else { if (cpuOpts && cpuOpts.story) cpuOpts.fin = 0; startCpu(cpuOpts); } }); // 같은 상대(리그면 같은 경기)로 처음부터
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode !== 'menu' && mode !== 'story') setPause(!paused); });
  addEventListener('contextmenu', (e) => e.preventDefault());
  // 확대 막기
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  // 확대·화면 끌림은 막되, 메뉴의 스크롤 되는 칸(설정·선수 목록·미션·리그·픽업 등)은 손가락으로 넘길 수 있게
  const SCROLLERS = '.lb-cards, .ar-gr, .ar-cs, .pre-box, .tb, .tr-wrap, .pr-g, .card, .st-list, .tm-grid, .ms-body, .ch-body, .lg-list, .lg-body, .lg-ms, .ga-list, .ga-info, .help';
  // 화면을 돌려 보여 줄 때(세로 폰)는 브라우저 기본 스크롤 방향이 어긋나므로 직접 스크롤: 손가락 이동을 돌린 좌표로 바꿔 적용
  // 손가락보다 1.6배 빨리 움직이고, 튕기면 손을 뗀 뒤에도 미끄러지다 멈춤(다시 누르면 바로 멈춤)
  let scEl = null, scX = 0, scY = 0, scV = 0, scT = 0, scPos = 0, scRaf = 0, scHalt = false; // scHalt: 미끄러지는 목록을 멈추려고 누른 것 → 선수가 눌리지 않게
  const SC_GAIN = 1.6, SC_FRIC = 0.0022; // 배율 · 감속(1/ms)
  const scStop = () => { if (scRaf) cancelAnimationFrame(scRaf); scRaf = 0; };
  function scFling() {
    if (!rotated || !scEl || performance.now() - scT > 90 || Math.abs(scV) < 0.15) return;
    const el = scEl; let v = Math.max(-6, Math.min(6, scV)), last = performance.now(); scPos = el.scrollTop;
    const step = (now) => {
      const d = Math.min(40, Math.max(0, now - last)); last = now; scPos += v * d; v *= Math.exp(-SC_FRIC * d);
      const mx = el.scrollHeight - el.clientHeight; el.scrollTop = scPos;
      scRaf = Math.abs(v) < 0.03 || scPos <= 0 || scPos >= mx || !el.isConnected ? 0 : requestAnimationFrame(step);
    };
    scRaf = requestAnimationFrame(step);
  }
  const scrollerOf = (t) => { let el = t && t.closest ? t.closest(SCROLLERS) : null; while (el && !(el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)) el = el.parentElement && el.parentElement.closest ? el.parentElement.closest(SCROLLERS) : null; return el; };
  document.addEventListener('touchstart', (e) => { scHalt = !!scRaf; scStop(); if (e.touches.length !== 1) { scEl = null; return; } scEl = scrollerOf(e.target); scX = e.touches[0].clientX; scY = e.touches[0].clientY; scV = 0; scT = performance.now(); scPos = scEl ? scEl.scrollTop : 0; }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) { e.preventDefault(); return; }
    if (rotated && scEl) { // 돌린 화면: 화면의 아래쪽 = 원래 화면의 오른쪽, 화면의 왼쪽 = 원래 화면의 아래쪽
      const t = e.touches[0], sx = t.clientX - scX, sy = t.clientY - scY; scX = t.clientX; scY = t.clientY;
      const now = performance.now(), d = Math.max(1, now - scT), mv = sx * SC_GAIN; scV = scV * 0.4 + (mv / d) * 0.6; scT = now;
      scPos = Math.max(0, Math.min(scEl.scrollHeight - scEl.clientHeight, scPos + mv)); scEl.scrollTop = scPos; scEl.scrollLeft -= sy; e.preventDefault(); return;
    }
    if (e.target.tagName !== 'INPUT' && !(e.target.closest && e.target.closest(SCROLLERS))) e.preventDefault();
  }, { passive: false });
  for (const t of ['touchend', 'touchcancel']) document.addEventListener(t, (e) => { if (t === 'touchend' && !e.touches.length) scFling(); if (!e.touches.length) scEl = null; }, { passive: true });
  let lastTap = 0;
  document.addEventListener('touchend', (e) => { const n = Date.now(); if (scHalt) { scHalt = false; e.preventDefault(); } if (n - lastTap < 350 && e.target.tagName !== 'INPUT' && !(e.target.closest && e.target.closest('button'))) e.preventDefault(); lastTap = n; }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

  function worldInput() {
    let l = keys.l, r = keys.r;
    if (mySide === 1) [l, r] = [r, l];
    return { l, r, rh: keys.rh, jh: keys.jh };
  }
  function takeLocalInput() {
    const i = worldInput();
    i.sp = pend.sp; i.rp = pend.rp; i.jp = pend.jp; i.k0 = pend.k0; i.k1 = pend.k1; i.k2 = pend.k2;
    pend.sp = pend.rp = pend.jp = pend.k0 = pend.k1 = pend.k2 = 0;
    return i;
  }

  // ---------- 모드·네트워크 ----------
  let dirLog = [], rtt = 120, pingT = 0;
  let lastSt = '', connAt = 0, rttN = 0, lastPointKey = '', renderTk = null, lastFrameAt = 0, ownX = null, rttMin = 1e9;
  let fps = 0, fpsN = 0, fpsT = 0, gapCur = 0, gapMax = 0, lastSnapAt = 0; const VER = '1.16.120';
  let mode = 'menu', game = null, view = null, prevView = null, snapBuf = [], tBase = 0, offs = [], delayTk = 6, evQ = [];
  const TK = 1000 / 60;
  let ws = null, info = '', infoAt = 0, roomCode = '', waitFriend = false; // 방 번호는 친구가 들어올 때까지 계속 표시
  let cpuOpts = null; // 리그 경기면 상대·실력 정보
  // 경기 기록 올리기(CPU 경기: 끝날 때·나갈 때·다시 시작할 때·앱을 내릴 때). 길어진 만큼만 다시 보냄
  function sendLog(why) {
    const g = game;
    if (!g || TT || mode !== 'cpu' || !g.log || g.log.length <= (g.logSentN || 0) || !window.LOBBY || !LOBBY.sendLog) return;
    g.logSentN = g.log.length;
    LOBBY.sendLog({ ver: VER, mode: cpuOpts && !cpuOpts.mine ? 'league' : 'cpu', info: Object.assign(V.logInfo(g), { why, league: cpuOpts ? { L: cpuOpts.L, m: cpuOpts.m, name: cpuOpts.name } : null, ua: navigator.userAgent.slice(0, 160) }), log: g.log });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) sendLog('hidden'); });
  addEventListener('pagehide', () => sendLog('pagehide'));
  // ===== 훈련(튜토리얼): 상황·판정은 tutorial.js, 여기는 화면과 입력 =====
  let MV = null, mvNow = 0, cpuGame = null, slowT = 0; // MV: 스토리의 '지는 장면' 영상(story.js movie)
  let TT = null, ttSeen = '';
  function startTut(hero, st) { // hero: S+ 튜토리얼 선수 번호 · st: 스토리 튜토리얼 { list, end, quit }
    sendLog('restart'); mySide = -1; audio(); setPause(false); cpuOpts = null;
    setArena('gym'); TT = st && !hero ? VolleyTut.startSteps(st.list) : VolleyTut.startHero(hero); TT.st = st || null; game = TT.g; myRole = TT.L.role || 0; mode = 'cpu'; acc = 0; ttSeen = ''; clearBallFx();
    view = prevView = V.snapshot(game);
    $('menu').style.display = 'none'; $('over').style.display = 'none'; tutUI();
  }
  const touchUI = () => !kbUI; if (matchMedia('(hover: hover) and (pointer: fine)').matches) setKb(true);
  // 설명 속 버튼 이름: 키보드를 쓰는 기기면 실제로 정해 둔 키도 붙임
  const BN = { s: ['슬라이드', 's'], r: ['리시브', 'v'], j: ['점프', 'j'] };
  // PC용 문구: 「리시브 버튼을」 → 「리시브 키(K)를」처럼 실제로 정해 둔 키로 바꿈. 화면에 버튼이 없으므로 버튼이라는 말을 쓰지 않음
  const PCN = { '스파이크 서브': 'v', '기본 서브': 's', '플로터 서브': 'j', 리시브: 'v', 블로킹: 'v', 페인트: 'v', 슬라이드: 's', 점프: 'j', 스파이크: 'j', 태풍: 'k0', 플레어: 'k0', 스킬: 'k0' };
  const PCJ = { 을: '를', 를: '를', 으로: '로', 로: '로', 이: '가', 가: '가', 은: '는' }; // 버튼 → 키: 조사도 맞춤
  function pcTx(t) {
    const T = { s: '슬라이드', r: '리시브', j: '점프', k: '스킬' }, ky = (nm, jo) => `${nm} 키(${keyTx(PCN[nm])})${jo ? PCJ[jo] || jo : ''}`;
    return t.replace(/\{r\} 자리의 페인트 버튼(을)?/g, (_, jo) => ky('페인트', jo))
      .replace(/\{([srjk])\}(?: 버튼)?(을|으로|로|이)?/g, (_, k, jo) => ky(T[k], jo))
      .replace(/(스파이크 서브|기본 서브|플로터 서브|리시브|블로킹|페인트|슬라이드|점프|스파이크|태풍|플레어) 버튼(을|으로|이)?/g, (_, nm, jo) => ky(nm, jo))
      .replace(/버튼 세 개가 서브 종류로 바뀝니다/g, () => `${ky('기본 서브')} · ${ky('스파이크 서브')} · ${ky('플로터 서브')}로 종류를 고릅니다`)
      .replace(/(기본 서브|플로터 서브): /g, (_, nm) => ky(nm) + ': ').replace(/가장 센 서브입니다\. 버튼을/g, () => `가장 센 서브입니다. ${ky('스파이크 서브')}를`).replace(/버튼(을|으로|이)/g, (_, jo) => '키' + PCJ[jo]).replace(/버튼/g, '키');
  }
  const tutTx = (t) => (kbUI ? pcTx(t.replace(/\{lr\}으로/g, () => `<b>${keyTx('l')}</b> 와 <b>${keyTx('r')}</b> 키로`)).replace(/키\(([^)]*)\)/g, '<b>키($1)</b>') : t).replace(/\{lr\}/g, () => (touchUI() ? '<b>왼쪽 조이스틱</b>' : `<b>${keyTx('l')}</b> 와 <b>${keyTx('r')}</b> 키`)).replace(/\{k\}/g, () => `<b>왼쪽 스킬</b>${touchUI() ? '' : ` (${keyTx('k0')})`}`).replace(/\{([srj])\}/g, (_, k) => `<b>${BN[k][0]}</b>${touchUI() ? '' : ` (${keyTx(BN[k][1])})`}`).replace(/\n/g, '<br>');
  function tutUI() {
    const on = !!TT && mode !== 'menu', el = $('tut'); el.classList.toggle('on', on); if (!on || !kbUI) $('hint').style.visibility = on ? 'hidden' : ''; // PC 훈련: 안내 문구가 없을 때는 키 안내를 보여 줌
    const c = on && !TT.card && !TT.done && !TT.res ? TT.cueNow : null;
    for (const id of ['bSlide', 'bRecv', 'bJump']) $(id).classList.toggle('tut-hi', !!c && c.hi === id);
    skBtns[0].classList.toggle('tut-hi', !!c && c.hi === 'sk0');
    if (!on) return;
    if (TT.done && TT.st) { const q = TT.st; if (TT.hero && !TT.skipped && window.LOBBY) LOBBY.tutDone('sp' + TT.hero); TT = null; tutUI(); q.end(); return; }
    const st = VolleyTut.step(TT), key = [TT.li, TT.si, TT.ok, TT.card, TT.done, TT.res ? TT.res[1] : '', c ? c.msg || '' : '', TT.frozen, paused].join('|');
    if (key === ttSeen) return; ttSeen = key;
    const L = TT.L;
    $('tutBar').style.display = TT.card || TT.done ? 'none' : ''; $('tutTip').textContent = `${st.name} · ${kbUI ? pcTx(st.tip) : st.tip}`;
    $('tutDots').innerHTML = Array.from({ length: st.need }, (_, i) => `<i class="${i < TT.ok ? 'on' : ''}"></i>`).join('');
    const m = $('tutMsg'), txt = TT.card || TT.done ? '' : TT.res ? TT.res[1] : c && c.msg && (TT.frozen || c.soft || !st.guide || TT.ok) ? c.msg : '';
    const ck = kbUI && c && txt && !TT.res && { bSlide: 's', bRecv: 'v', bJump: 'j', sk0: 'k0' }[c.hi]; // PC: 버튼이 안 보이니 누를 키를 붙여 줌
    const tx = kbUI ? pcTx(txt) : txt; m.textContent = ck && !tx.includes('키(') ? `[${keyTx(ck)}] ${tx}` : tx; if (kbUI) $('hint').style.visibility = txt || TT.card || TT.done ? 'hidden' : ''; m.className = txt ? (TT.res ? (TT.res[0] === 'ok' ? 'ok' : 'no') : 'cue') : '';
    const box = $('tutCard'); box.classList.toggle('on', (TT.card || TT.done) && !paused);
    if (TT.done) { // 여기 오는 것은 S+ 튜토리얼뿐(스토리 튜토리얼은 위에서 다음 이야기로 넘어감)
      if (window.LOBBY && !TT.skipped) LOBBY.tutDone('sp' + TT.hero);
      $('tutH').textContent = `${L.name} 튜토리얼 ${TT.skipped ? '끝' : '완료!'}`; $('tutP').innerHTML = '연습 경기에서 바로 써 볼 수 있다.';
      $('tutGo').textContent = '선수 목록'; $('tutSkip').style.display = 'none';
    } else if (TT.card) {
      $('tutH').innerHTML = `<small>${TT.hero ? 'S+ ' : ''}${L.name}${L.steps.length > 1 ? ` · ${TT.si + 1}/${L.steps.length}` : ''}</small>${st.name}`;
      $('tutP').innerHTML = tutTx(st.text); $('tutGo').textContent = '시작'; $('tutSkip').style.display = '';
    }
  }
  $('tutGo').addEventListener('click', () => {
    if (!TT) return;
    if (TT.done) { leaveTut(); return; }
    TT.card = false; for (const k2 of ['sp', 'rp', 'jp']) pend[k2] = 0; tutUI();
  });
  $('tutSkip').addEventListener('click', () => { if (TT && TT.card) { VolleyTut.skip(TT); tutUI(); } });
  $('tutOut').addEventListener('click', () => leaveTut());
  function leaveTut() { const st = TT && TT.st; if (st) { TT = null; tutUI(); st.quit(); return; } toMenu(); setTimeout(() => window.LOBBY && LOBBY.go('splus'), 10); }
  // 바닥의 초록색 표시(가야 할 곳)
  function drawTutMark(now) {
    if (!TT || TT.mark == null || TT.card || TT.res) return;
    const [x, y] = P(TT.mark, 0.6), on = Math.abs(TT.g.players[TT.L.role || 0].x - TT.mark) < (TT.near || 0.4), rx = s * 0.55, u = (now % 900) / 900, ay = y - s * (2.35 + 0.14 * Math.sin(now / 150));
    ctx.save(); ctx.strokeStyle = on ? '#fff27a' : '#4dff8a'; ctx.fillStyle = on ? 'rgba(255,242,122,.4)' : 'rgba(77,255,138,.3)'; ctx.lineWidth = Math.max(2.5, s * 0.06);
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.32, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.ellipse(x, y, rx * (1 + u * 0.7), rx * 0.32 * (1 + u * 0.7), 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
    if (!on) { ctx.fillStyle = '#4dff8a'; ctx.beginPath(); ctx.moveTo(x, ay + s * 0.3); ctx.lineTo(x - s * 0.2, ay); ctx.lineTo(x + s * 0.2, ay); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function startCpu(o) {
    sendLog('restart'); TT = null; tutUI();
    mySide = -1; audio();
    cpuOpts = o && o.opp ? o : null; setArena(cpuOpts && cpuOpts.tower ? 'tower:' + cpuOpts.f : cpuOpts && cpuOpts.raid ? 'raid:' + cpuOpts.raid : cpuOpts && cpuOpts.arena || (cpuOpts && cpuOpts.league !== false && cpuOpts.L > 0 && SCHOOLS.of(cpuOpts.name) ? 'gym:' + SCHOOLS.of(cpuOpts.name) : 'gym')); if (window.Story) Story.ready(cpuOpts);
    const mine = cpuOpts && cpuOpts.mine, sv = Object.assign({}, window.LOBBY ? LOBBY.save : { lineup: V.DEFAULT_LINEUP[0], main: 0, name: '' }, mine ? { lineup: mine.lineup, main: mine.main } : null); // mine: 연습 경기에서 고른 우리 팀
    myRole = sv.main;
    // 상대 CPU 팀: 리그면 정해진 팀, 아니면 내 라인업에 없는 기본 캐릭터 위주
    const base = V.CHARS.filter((x) => x.grade === 'C' && !x.lg);
    const opp = cpuOpts ? cpuOpts.opp : [0, 1, 2].map((r) => { const c = base.filter((x) => x.role === r && x.id !== sv.lineup[r]); return c.length ? c[0].id : V.DEFAULT_LINEUP[1][r]; });
    MV = null; game = V.createGame(cpuGame = { noBond: !!(cpuOpts && cpuOpts.story), ready: 2, teamNames: [mine && mine.name || sv.name || '우리팀', cpuOpts ? cpuOpts.name : 'CPU'], human: [myRole, -1], lineup: [sv.lineup, opp], ailv: [0.85, cpuOpts ? cpuOpts.lv : 0.95], // 연습 경기 CPU도 실수 적게
      anyMine: !!(mine && mine.any), bt: [mine ? mine.bt || [0, 0, 0] : window.LOBBY ? LOBBY.bt() : [0, 0, 0], cpuOpts ? cpuOpts.bt : [0, 0, 0]], rot: [mine && mine.rot ? mine.rot : sv.rot, null], sens: [window.LOBBY && LOBBY.sens ? LOBBY.sens(mine && mine.lineup || sv.lineup).map((x, i) => (i === 3 && TT ? false : x)) : null, null], cap: [null, cpuOpts && cpuOpts.cap ? cpuOpts.cap : null], blkQ: cpuOpts && cpuOpts.blkQ ? [0, cpuOpts.blkQ] : null, skill: cpuOpts && cpuOpts.skill ? [0, cpuOpts.skill] : null, blkTop: cpuOpts && cpuOpts.blkTop ? [null, cpuOpts.blkTop] : null, raid: cpuOpts && cpuOpts.raid ? cpuOpts.raid : null, kUp: cpuOpts && cpuOpts.kUp ? [0, cpuOpts.kUp] : null, hmax: cpuOpts && cpuOpts.hmax ? [null, cpuOpts.hmax] : null, boss: [null, cpuOpts && cpuOpts.boss ? cpuOpts.boss : null], siu: [mine ? (mine.siu == null ? null : mine.siu) : window.LOBBY && LOBBY.siuG ? LOBBY.siuG() : null, null], cards: cpuOpts && cpuOpts.cards ? cpuOpts.cards : null, tire: !!(cpuOpts && cpuOpts.arn), fresh: cpuOpts && cpuOpts.fresh ? cpuOpts.fresh : null, plus: [mine ? mine.plus : null, cpuOpts && cpuOpts.plus ? cpuOpts.plus : null], win: cpuOpts && cpuOpts.win ? cpuOpts.win : 0, any: !!(cpuOpts && cpuOpts.any), rule: cpuOpts && cpuOpts.rule ? cpuOpts.rule : null, sub: cpuOpts && cpuOpts.sub ? Object.assign({}, cpuOpts.sub) : null, st: [mine ? mine.st : window.LOBBY && LOBBY.st ? LOBBY.st() : null, cpuOpts ? cpuOpts.st : null] });
    game.solo = true; if (cpuOpts && cpuOpts.mod && window.Story) Story.init(game, cpuOpts); arnWait(false);
    if (cpuOpts && cpuOpts.resume) { const z = cpuOpts.resume; cpuOpts.resume = null; V.resumeInto(game, z.g); if (cpuOpts.mod && window.Story) Story.restore(z.st); } // 아레나: 저장해 둔 상황부터
    mode = 'cpu'; acc = 0;
    view = prevView = V.snapshot(game);
    $('menu').style.display = 'none'; $('over').style.display = 'none';
  }
  // ===== 온라인: 예측 + 되감기 =====
  // 서버가 매 틱 두 사람의 입력을 보내 주면, 휴대폰도 같은 엔진으로 경기를 '확정' 계산(conf)하고,
  // 화면은 그 확정 상태에서 지금(서버보다 조금 앞)까지 내 입력을 넣어 미리 계산(예측)해서 보여 줌. 상대 입력은 마지막 것 유지.
  let nb = null, conf = null, confTk = 0, frames = new Map(), ownHist = new Map(), oppLast = null, netWait = false, Pf = null, margin = 3;
  let netWaitK = 0, lastMsgAt = 0, lostShown = false, lastSentTk = 0, prevOwn = null, netCnt = null, playedEv = new Map(), snapPrev = null, snapCur = null, ftBase = null, foffs = [], predN = 0, lastFrAt = 0;
  const DTn = 1 / 60;
  const unpackIn = (a) => (a ? Object.assign({ l: a[0], r: a[1], rh: a[2], jh: a[3], sp: a[4], rp: a[5], jp: a[6], k0: a[7], k1: a[8], k2: a[9], lag: a[10] }, a[11] >= 0 ? { gz: a[11] / 1000 } : {}) : null);
  const CONF_EV = new Set(['point', 'over', 'start']); // 득점·종료는 확정된 것만(예측이 틀려 가짜 득점이 뜨지 않게)
  function netReset() { pg = null; needRb = true; corr = null; snapA = snapB = null; lastMsgAt = performance.now(); lostShown = false; netWaitK = 0; pzSt = 'none'; $('npz').classList.remove('on'); nb = null; conf = null; confTk = 0; frames = new Map(); ownHist = new Map(); oppLast = null; netWait = false; Pf = null; margin = 3; lastSentTk = 0; prevOwn = null; netCnt = null; playedEv = new Map(); snapPrev = snapCur = null; ftBase = null; foffs = []; }
  function playEv(evs, t, fromConf) {
    for (const e of evs || []) {
      if (!fromConf && CONF_EV.has(e[0])) continue;
      const bk = Math.floor(t / 4), k0 = e[0] + '|';
      if (playedEv.has(k0 + bk) || playedEv.has(k0 + (bk - 1)) || playedEv.has(k0 + (bk + 1))) continue;
      playedEv.set(k0 + bk, t); handleEvents([e]);
    }
    if (playedEv.size > 400) for (const [k, tt] of playedEv) if (tt < confTk - 240) playedEv.delete(k);
  }
  function advanceConf() {
    let n = 0;
    while (conf && frames.has(confTk + 1) && n < 600) {
      const f = frames.get(confTk + 1), ins = [unpackIn(f[1]), unpackIn(f[2])];
      V.step(conf, ins, DTn); confTk++; n++; checkConf(confTk, ins);
      playEv(conf.events, confTk, true);
      const ok = mySide < 0 ? 1 : 0; if (ins[ok]) oppLast = ins[ok];
    }
    for (const k of frames.keys()) if (k < confTk - 120) frames.delete(k);
    for (const k of ownHist.keys()) if (k < confTk - 120) ownHist.delete(k);
  }
  function netInit(m) {
    netReset();
    nb = V.createGame(m.opts); conf = V.fromState(nb, m.s); confTk = m.tk; lastSentTk = m.tk;
    view = V.snapshot(conf);
  }
  function netState(m) {
    if (!nb) return;
    netWait = !!m.w; netWaitK = m.w || 0;
    if (netWait) { Pf = null; foffs = []; ftBase = null; } // 멈춘 동안은 틱이 안 늘어나서, 재개 뒤 시계를 새로 맞춤
    if (conf && m.tk < confTk - 100 && !netWait) return; // 너무 늦게 온 상태(그 뒤 입력 기록이 없음)는 버림
    needRb = true; conf = V.fromState(nb, m.s); confTk = m.tk; // 주기적으로 서버 상태로 바로잡고(기기마다 계산이 미세하게 달라질 수 있어서), 그 뒤 입력으로 다시 따라잡음
    advanceConf();
  }
  function netFrames(m) {
    if (!nb) return;
    const now = performance.now();
    let hi = 0;
    for (const f of m.f || []) { if (f[0] > confTk && !frames.has(f[0])) frames.set(f[0], f); if (f[0] > hi) hi = f[0]; }
    if (lastFrAt) gapCur = Math.max(gapCur, now - lastFrAt); lastFrAt = now;
    foffs.push([now, now - hi * TK]); while (foffs.length && now - foffs[0][0] > 3000) foffs.shift();
    let mn = 1e12; for (const o of foffs) if (o[1] < mn) mn = o[1]; ftBase = mn;
    const k = mySide < 0 ? 0 : 1, sl = m.sl ? m.sl[k] : null;
    if (sl != null) margin = clamp(margin + clamp(1.5 - sl, -2, 4) * 0.01, 1, 15); // 내 입력이 서버에 1.5틱쯤 일찍 도착하게 앞서는 정도를 맞춤
    advanceConf();
  }
  // 매 프레임: 지금 틱까지 내 입력을 기록·전송하고, 확정 상태에서 예측해 화면용 두 장(직전 틱·지금 틱)을 만듦
  // 예측 결과는 들고 있다가, 확정 입력이 예측과 같으면 그대로 이어 감(매 프레임 처음부터 다시 계산하지 않아 배터리 절약).
  // 예측이 틀렸을 때만 확정 상태에서 다시 계산하고, 그때 생기는 위치 차이는 화면에서 0.1초 남짓에 걸쳐 부드럽게 메움.
  let netRb = 0, pg = null, pgTk = 0, usedIn = new Map(), needRb = true, snapA = null, snapB = null, corr = null;
  const sameIn = (a, b) => { if (!a || !b) return !a && !b; for (const k of ['l', 'r', 'rh', 'jh', 'sp', 'rp', 'jp', 'k0', 'k1', 'k2']) if ((a[k] || 0) !== (b[k] || 0)) return false; return true; };
  function checkConf(t, ins) { // 확정된 틱 t의 실제 입력이 예측에 쓴 입력과 다르면 다시 계산
    if (!pg || t > pgTk) return;
    const u = usedIn.get(t); if (!u || !sameIn(u[0], ins[0]) || !sameIn(u[1], ins[1])) needRb = true;
  }
  function netTick(now, fdtMs) {
    if (!conf) return null;
    if (netWait || !ftBase) { pg = null; const s0 = V.snapshot(conf); s0.wait = netWaitK === 1 ? 1 : 0; return { A: s0, B: s0, a: 0 }; }
    const rttMs = rttN ? rttMin : 100;
    const tp = (now - ftBase) / TK + rttMs / TK + margin;
    if (Pf == null || Math.abs(tp - Pf) > 15) Pf = tp;
    else Pf += (fdtMs / TK) * clamp(1 + (tp - Pf) * 0.05, 0.9, 1.1);
    if (Pf < confTk) Pf = confTk;
    let P = Math.floor(Pf);
    // 내 입력 기록(틱 단위) + 서버로 전송
    const wi = worldInput(), cur = { l: wi.l ? 1 : 0, r: wi.r ? 1 : 0, rh: wi.rh ? 1 : 0, jh: wi.jh ? 1 : 0, sc: cnt.sc, rc: cnt.rc, jc: cnt.jc, k0: cnt.k0, k1: cnt.k1, k2: cnt.k2 };
    if (!netCnt) netCnt = Object.assign({}, cur);
    if (P > lastSentTk) {
      const held = prevOwn || cur;
      for (let t = lastSentTk + 1; t < P; t++) ownHist.set(t, { l: held.l, r: held.r, rh: held.rh, jh: held.jh, sp: 0, rp: 0, jp: 0, k0: 0, k1: 0, k2: 0 });
      ownHist.set(P, { l: cur.l, r: cur.r, rh: cur.rh, jh: cur.jh, sp: cur.sc > netCnt.sc ? 1 : 0, rp: cur.rc > netCnt.rc ? 1 : 0, jp: cur.jc > netCnt.jc ? 1 : 0, k0: cur.k0 > netCnt.k0 ? 1 : 0, k1: cur.k1 > netCnt.k1 ? 1 : 0, k2: cur.k2 > netCnt.k2 ? 1 : 0 });
      netCnt = Object.assign({}, cur); prevOwn = cur; lastSentTk = P;
      fastSend(JSON.stringify(Object.assign({ t: 'in', tk: P }, cur)));
    }
    const lim = confTk + 45; if (P > lim) P = lim;
    predN = P - confTk;
    if (P <= confTk) { pg = null; const s0 = V.snapshot(conf); return { A: s0, B: s0, a: 0 }; }
    const my = mySide < 0 ? 0 : 1, opp = oppLast ? Object.assign({}, oppLast, { sp: 0, rp: 0, jp: 0, k0: 0, k1: 0, k2: 0, lag: 0 }) : null;
    if (opp) delete opp.gz;
    const stepTo = (g, from, to, rec) => { // g를 from 다음 틱부터 to까지 진행
      let A = null;
      for (let t = from + 1; t <= to; t++) {
        const own = ownHist.get(t) || null, ins = my === 0 ? [own, opp] : [opp, own];
        V.step(g, ins, DTn); if (rec) { usedIn.set(t, ins); playEv(g.events, t, false); }
        if (t === to - 1) A = V.snapshot(g);
      }
      return A;
    };
    if (needRb || !pg || pgTk < confTk) {
      // 다시 계산: 바뀌기 전 화면 위치를 기억해 두었다가(아래 corr) 부드럽게 이어 줌
      let oldB = null;
      if (pg && pgTk >= confTk) { if (pgTk < P) stepTo(pg, pgTk, P, false); oldB = V.snapshot(pg); }
      pg = V.fromState(nb, V.stateOf(conf)); pgTk = confTk; usedIn = new Map(); needRb = false; netRb++;
      const A = stepTo(pg, pgTk, P, true); pgTk = P;
      snapB = V.snapshot(pg); snapA = A || V.snapshot(conf);
      if (oldB) {
        const d = (a, b) => (Math.abs(a - b) < 2.5 ? a - b : 0); // 2.5m 넘게 차이 나면(순간이동 등) 메우지 않음
        const nc = { b: [d(oldB.b[0], snapB.b[0]), d(oldB.b[1], snapB.b[1])], p: snapB.p.map((q, i) => [d(oldB.p[i][0], q[0]), d(oldB.p[i][1], q[1])]) };
        if (corr) { nc.b[0] += corr.b[0]; nc.b[1] += corr.b[1]; nc.p.forEach((q, i) => { q[0] += corr.p[i][0]; q[1] += corr.p[i][1]; }); }
        corr = nc;
      }
    } else if (pgTk < P) {
      const A = stepTo(pg, pgTk, P, true); pgTk = P;
      snapA = A || snapB; snapB = V.snapshot(pg);
    }
    for (const k of usedIn.keys()) if (k < confTk - 5) usedIn.delete(k);
    const A = snapA, B = snapB;
    // 점수·득점 표시는 확정된 상태 기준
    const cs = V.snapshot(conf), endP = (s) => s === 'point' || s === 'over';
    const out = [A, B].map((s) => { const o = Object.assign({}, s); o.sc = cs.sc; o.msg = cs.msg; if (endP(s.st) !== endP(cs.st)) o.st = endP(cs.st) ? cs.st : 'rally'; return o; });
    // 고친 차이를 점점 줄여 가며 더함(약 0.1초)
    if (corr) {
      const k = Math.exp(-fdtMs / 70);
      corr.b[0] *= k; corr.b[1] *= k; corr.p.forEach((q) => { q[0] *= k; q[1] *= k; });
      for (const o of out) { o.b = [o.b[0] + corr.b[0], Math.max(0.1, o.b[1] + corr.b[1])].concat(o.b.slice(2)); o.p = o.p.map((q, i) => [q[0] + corr.p[i][0], Math.max(0, q[1] + corr.p[i][1])].concat(q.slice(2))); }
      if (Math.abs(corr.b[0]) + Math.abs(corr.b[1]) < 0.003 && corr.p.every((q) => Math.abs(q[0]) + Math.abs(q[1]) < 0.003)) corr = null;
    }
    window.__net = { rb: netRb, pred: predN };
    return { A: out[0], B: out[1], a: clamp(Pf - P, 0, 1) };
  }

  function connect(msg) {
    netReset(); snapBuf = []; offs = []; evQ = []; delayTk = 3; dirLog = []; lastEvTk = -1; renderTk = null; ownX = null; ownY = null; jumpPred = null; actPred = null; rttMin = 1e9; rttN = 0; connAt = performance.now(); lastPointKey = '';
    if (STANDALONE) return;
    audio();
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    $('status').textContent = '서버 연결 중…';
    ws = new WebSocket(url);
    ws.onopen = () => ws.send(JSON.stringify(msg));
    ws.onmessage = (e) => onMsg(JSON.parse(e.data));
    ws.onclose = () => {
      closeRtc();
      if (mode === 'online') { info = '연결이 끊겼습니다'; infoAt = performance.now(); setTimeout(toMenu, 1500); }
      else $('status').textContent = '서버에 연결할 수 없습니다';
    };
  }
  // ---- 직접 연결(WebRTC P2P): 첫 연결 정보만 서버(웹소켓)로 주고받고, 게임 데이터는 파이와 UDP로 직접 ----
  let pc = null, dc = null, link = '중계', lastEvTk = -1, rtcSt = '', rtcSrv = '', nCand = 0, nRemote = 0, hasRemote = false, iceQ = [];
  function wsSend(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  function fastSend(str) {
    if (dc && dc.readyState === 'open') { try { dc.send(str); return; } catch (e) {} }
    if (ws && ws.readyState === 1) ws.send(str);
  }
  function closeRtc() { try { if (pc) pc.close(); } catch (e) {} pc = null; dc = null; link = '중계'; hasRemote = false; iceQ = []; nCand = 0; nRemote = 0; }
  let relayed = false; // UDP 연결이 TURN 중계를 거치는지
  function checkRelay() { // 실제로 고른 경로가 relay(중계)인지 확인해서 화면에 표시
    relayed = false; const p0 = pc;
    setTimeout(async () => { try { if (!p0 || p0 !== pc) return; const st = await p0.getStats(); let pair = null; const c = {};
      st.forEach((r) => { if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected)) pair = r; if (r.type === 'local-candidate' || r.type === 'remote-candidate') c[r.id] = r; });
      if (pair) { relayed = (c[pair.localCandidateId] || {}).candidateType === 'relay' || (c[pair.remoteCandidateId] || {}).candidateType === 'relay'; if (relayed) { info = '직접 연결됨(Cloudflare 중계)'; infoAt = performance.now(); } }
    } catch (e) {} }, 800);
  }
  let turnIce = null; // 서버가 준 Cloudflare TURN 접속 정보(직접 연결이 안 될 때 중계)
  async function startRtc() {
    closeRtc();
    if (!window.RTCPeerConnection) return;
    try {
      pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }, ...(turnIce || [])] });
      dc = pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 }); // 늦게 온 건 버림(실시간용)
      dc.onopen = () => { offs = []; rttN = 0; rttMin = 1e9; connAt = performance.now(); link = '직접'; info = '직접 연결됨'; infoAt = performance.now(); lastSent = ''; sendInput(); checkRelay(); };
      dc.onclose = () => { link = '중계'; };
      dc.onmessage = (e) => { try { onMsg(JSON.parse(e.data)); } catch (er) {} };
      pc.onicecandidate = (e) => { if (e.candidate) { nCand++; wsSend({ t: 'rtc-ice', c: e.candidate.toJSON() }); } };
      pc.oniceconnectionstatechange = () => { rtcSt = pc ? pc.iceConnectionState : ''; };
      const o = await pc.createOffer(); await pc.setLocalDescription(o);
      wsSend({ t: 'rtc-offer', sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
    } catch (e) { closeRtc(); }
  }
  // 입력은 유실될 수 있으니 직접 연결일 때 0.1초마다 다시 보냄
  setInterval(() => { if (mode === 'online' && dc && dc.readyState === 'open') { lastSent = ''; sendInput(); } }, 100);
  function onMsg(m) {
    lastMsgAt = performance.now();
      if (m.t === 'rtc-answer') {
        if (pc) pc.setRemoteDescription(m.sdp).then(() => { hasRemote = true; for (const q of iceQ) pc.addIceCandidate(q).catch(() => {}); iceQ = []; }).catch(() => { rtcSt = '답변오류'; });
        return;
      }
      if (m.t === 'rtc-err') { rtcSt = m.msg; return; }
      if (m.t === 'rtc-st') { rtcSrv = m.s; return; }
      if (m.t === 'rtc-ice') { // 답변보다 먼저 온 후보는 모아 뒀다가 답변 뒤에 넣음
        if (pc && m.c) { nRemote++; if (hasRemote) pc.addIceCandidate(m.c).catch(() => {}); else iceQ.push(m.c); }
        return;
      }
      if (m.t === 'joined') {
        mySide = m.side; mode = 'online'; setArena('gym');
        $('menu').style.display = 'none'; $('over').style.display = 'none';
        roomCode = String(m.code || ''); waitFriend = m.side === -1; turnIce = Array.isArray(m.ice) ? m.ice : null;
        info = m.side === -1 ? `방 번호 ${m.code} — 친구가 들어오면 경기가 시작됩니다` : `방 ${m.code} 참가`; infoAt = performance.now();
        startRtc();
      } else if (m.t === 'pz') { showPz(m);
      } else if (m.t === 'init') { netInit(m);
      } else if (m.t === 'gs') { netState(m);
      } else if (m.t === 'fr') { netFrames(m);
      } else if (m.t === 'snap') {
        const nowT = performance.now();
        if (snapBuf.length && m.tk < snapBuf[snapBuf.length - 1].tk - 120) { snapBuf.length = 0; offs = []; evQ = []; lastEvTk = -1; } // 새 경기
        if (snapBuf.length && m.tk <= snapBuf[snapBuf.length - 1].tk) return; // 순서 뒤바뀐 패킷 무시
        view = m; waitFriend = !!m.wait;
        snapBuf.push(m); if (snapBuf.length > 60) snapBuf.shift();
        // 도착 시각 흔들림(지터)을 재서, 그만큼 늦게 보여 주며 사이를 보간 → 끊김 없이
        const off = nowT - m.tk * TK;
        if (lastSnapAt) gapCur = Math.max(gapCur, nowT - lastSnapAt); lastSnapAt = nowT;
        offs.push([nowT, off]); while (offs.length && nowT - offs[0][0] > 3000) offs.shift();
        let mn = 1e12, mx = -1e12; for (const o of offs) { if (o[1] < mn) mn = o[1]; if (o[1] > mx) mx = o[1]; }
        tBase = mn;
        const dir = link === '직접';
        // 버퍼: 최근 3초 동안 가장 늦게 온 것까지 기다림. 랠리 중엔 넉넉하게 잡고 줄이지 않음(끊김 방지),
        // 공이 안 움직이는 쉬는 시간(득점 후·서브 전)에만 줄여서 현재 쪽으로 따라잡음
        const rally = m.st === 'rally' || (m.st === 'serve' && m.sst >= 1);
        // 확실한 과거만 보여 줌: 최근 3초 동안 가장 늦게 온 패킷까지 다 도착했을 시점을 보여 줌(예측 없음). 최대 12틱(200ms)
        const target = clamp((mx - mn) / TK + (dir ? (rally ? 3 : 2.5) : 3), dir ? 2 : 4, 12); // 여유 3틱(약 50ms)을 더 둬서 거의 멈추지 않게
        delayTk += (target - delayTk) * (target > delayTk ? 0.3 : offs.length < 90 ? 0.15 : rally ? 0.01 : 0.08);
        // 이벤트(소리·효과)는 최근 몇 개를 겹쳐 보내므로, 처음 받은 것만
        for (const [etk, ev] of (m.evs || [])) if (etk > lastEvTk) { lastEvTk = etk; if (ev.length) evQ.push([etk, ev]); }
      } else if (m.t === 'pong') {
        const r = performance.now() - m.c;
        if (rttN++ === 0) rtt = r; else rtt = rtt * 0.6 + r * 0.4; // 첫 값은 그대로(초기값 120에서 천천히 내려오지 않게)
        rttMin = Math.min(rttMin * 1.002 + 0.1, r);
      } else if (m.t === 'info') { info = m.msg; infoAt = performance.now(); if (/입장/.test(m.msg)) waitFriend = false; else if (/나갔/.test(m.msg) && mySide === -1) waitFriend = true; }
      else if (m.t === 'err') { $('status').textContent = m.msg; }
  }
  // 점프 예측(온라인): 누르는 순간 내 선수가 바로 뛰기 시작하고, 서버가 점프를 확인하면 서버 위치를 왕복 시간만큼 앞당겨 보여 줌
  let jumpPred = null, ownY = null, ownJumpH = {}, ownPrevY = null, ownSpd = {};
  function predictJump() {
    const S = snapBuf[snapBuf.length - 1]; if (!S || S.st !== 'rally') return;
    const kk = mySide < 0 ? 0 : 1, hr = S.hu ? S.hu[kk] : -1; if (hr < 0) return;
    const sp = S.p[kk * 3 + hr], ch = S.lu && V.CHARS[S.lu[kk][hr]];
    if (sp[2] !== 'run' || (ch && ch.traits && ch.traits.some((t) => t.id === 'gust' || t.id === 'thunder'))) return; // 돌풍·번개 점프는 누르는 방식이 달라 예측 안 함
    jumpPred = { t0: performance.now(), H: ownJumpH[S.lu[kk][hr]] || V.ROLES[hr].jump };
  }
  // 내 동작 즉시 보이기(온라인): 누르는 순간 스윙·리시브·블로킹 준비·슬라이딩 자세를 먼저 보여 주고, 서버가 따라오면 서버 것으로
  let actPred = null;
  const SLIDE_T = 0.45, slideDisp = (e) => { const u = Math.min(1, Math.max(0, e) / SLIDE_T); return 12.5 * SLIDE_T / 2.2 * (1 - Math.pow(1 - u, 2.2)); }; // 엔진 슬라이딩 이동 거리(게임 시간 e초 동안)
  function predictAct(b) {
    const S = snapBuf[snapBuf.length - 1]; if (!S || (S.st !== 'rally' && S.st !== 'serve')) return;
    const kk = mySide < 0 ? 0 : 1, hr = S.hu ? S.hu[kk] : -1; if (hr < 0) return;
    const sp = S.p[kk * 3 + hr], st = sp[2], now = performance.now(), wi = worldInput(), dir = (wi.r ? 1 : 0) - (wi.l ? 1 : 0);
    if (S.st === 'serve' && S.srv === kk * 3 + hr) return; // 서브는 서버 흐름대로
    if (st === 'air') { if ((b === 'j' || b === 'r') && !sp[3] && !sp[4] && !sp[7]) actPred = { k: 'swing', t0: now }; return; }
    if (st !== 'run' && st !== 'recv') return;
    if (b === 's' && !(sp[16] & 1)) { const f = mySide < 0 ? 1 : -1; actPred = { k: 'slide', t0: now, x0: ownX != null ? ownX : sp[0], d: dir || (Math.sign(S.b[0] - sp[0]) || f) }; return; }
    if (b === 'r' && st === 'run') { const ourBall = S.ls === (mySide < 0 ? -1 : 1) && S.tc && S.tc[kk] >= 1; actPred = { k: Math.abs(sp[0]) < C.NEAR_NET && !ourBall && S.st === 'rally' && !(S.b[5] & 64 && S.ls === (mySide < 0 ? 1 : -1)) ? 'block' : 'recv', t0: now }; }
  }
  let lastSent = '', gzSeen = null, gzSeenAt = 0;
  function sendInput() {
    if (mode !== 'online' || !ws || ws.readyState !== 1 || nb) return; // 예측 방식에선 매 프레임 netTick이 보냄
    const i = worldInput();
    const gzOk = !i.jh && gzSeen != null && performance.now() - gzSeenAt < 400; // 돌풍: 떼는 순간 화면에 보이던 게이지 값(지연 때문에 판정이 밀리지 않게)
    const str = JSON.stringify({ t: 'in', l: i.l, r: i.r, rh: i.rh, jh: i.jh, sc: cnt.sc, rc: cnt.rc, jc: cnt.jc, k0: cnt.k0, k1: cnt.k1, k2: cnt.k2, vt: renderTk != null ? Math.floor(renderTk) : undefined, ...(gzOk ? { gz: Math.round(gzSeen * 1000) / 1000 } : {}) });
    const d = (i.r ? 1 : 0) - (i.l ? 1 : 0);
    if (!dirLog.length || dirLog[dirLog.length - 1][1] !== d) { dirLog.push([performance.now(), d]); if (dirLog.length > 200) dirLog.shift(); }
    if (str !== lastSent) { fastSend(str); lastSent = str; }
  }
  function toMenu() {
    sendLog('menu');
    mode = 'menu'; if (window.Story && Story.off) Story.off(); setArena('gym'); if (TT) { TT = null; tutUI(); } snapBuf = []; closeRtc(); if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    mySide = -1;
    $('menu').style.display = 'block'; $('over').style.display = 'none';
    if (window.LOBBY) setTimeout(() => LOBBY.go('home'), 0);
  }
  let myRole = 0;
  function myMsg(t, extra) {
    const sv = window.LOBBY ? LOBBY.save : { lineup: V.DEFAULT_LINEUP[0], main: 0, name: '' };
    myRole = sv.main;
    return Object.assign({ t, name: sv.name || (t === 'create' ? '방장팀' : '도전팀'), role: sv.main, lineup: sv.lineup, rot: sv.rot, bt: window.LOBBY ? LOBBY.bt() : [0, 0, 0], st: window.LOBBY && LOBBY.st ? LOBBY.st() : null, siu: window.LOBBY && LOBBY.siuG ? LOBBY.siuG() : null, sens: window.LOBBY && LOBBY.sens ? LOBBY.sens(sv.lineup) : null }, extra || {});
  }
  // 경기 전: 조작할 선수·로테이션 고르기(로비가 있으면)
  const pre = (f) => (window.LOBBY && LOBBY.pre ? LOBBY.pre(f) : f());
  $('btnCreate').onclick = () => pre(() => connect(myMsg('create')));
  $('btnJoin').onclick = () => { const code = $('code').value.trim(); pre(() => connect(myMsg('join', { code }))); };
  // 메뉴에서 쓰는 기능
  const figBoxes = {};
  window.VB = { ver: VER, idle: () => mode === 'menu' && !ws,
    drawSkillIcon: (cv, id) => { const c = cv.getContext('2d'), d = window.devicePixelRatio || 1, w = cv.clientWidth || 54; cv.width = w * d; cv.height = w * d; c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, w); skillIcon(c, id, w / 2, w / 2, w * 0.46, '#fff'); },
    song: () => (mode !== 'cpu' || !cpuOpts ? '' : ['sara', 'raul', 'nishi', 'lucas', 'ryu'].includes(cpuOpts.raid) ? cpuOpts.raid : cpuOpts.arn ? 'arena' : ''), // 전용 곡이 있는 경기
    inTower: () => mode !== 'menu' && mode !== 'story' && (inTower() || scene()), neroGame: () => mode !== 'menu' && mode !== 'story' && mode !== 'online' && !!cpuOpts && SCHOOLS.of(cpuOpts.name) === '인페르노 네로', inStory: () => mode === 'story',
    startCpu: (o) => startCpu(o), startTut: (h, st) => startTut(h, st),
    // 메뉴 배경: 경기장 벽·바닥을 크게 흐리게(선수 상세 화면 뒤)
    drawGymBg(cnv) {
      const w = Math.max(10, Math.round(cnv.offsetWidth || cnv.width)), h = Math.max(10, Math.round(cnv.offsetHeight || cnv.height)); // 화면을 돌린 상태에서도 실제 크기
      cnv.width = w; cnv.height = h;
      const sm = document.createElement('canvas'), k = 8; sm.width = Math.ceil(w / k); sm.height = Math.ceil(h / k);
      const b = sm.getContext('2d'), bw = sm.width, bh = sm.height, horizon = bh * 0.62;
      if (!wallCv) try { buildWall(); } catch (e) {}
      if (wallCv) { const sc = Math.max(bw / wallCv.width, horizon / wallCv.height); b.drawImage(wallCv, (bw - wallCv.width * sc) / 2, horizon - wallCv.height * sc, wallCv.width * sc, wallCv.height * sc); }
      else { b.fillStyle = '#6a3a22'; b.fillRect(0, 0, bw, horizon); }
      const fg = b.createLinearGradient(0, horizon, 0, bh); fg.addColorStop(0, '#9a5a30'); fg.addColorStop(1, '#d08a4a');
      b.fillStyle = fg; b.fillRect(0, horizon, bw, bh - horizon);
      const c2 = cnv.getContext('2d'); c2.imageSmoothingEnabled = true; c2.imageSmoothingQuality = 'high';
      c2.filter = 'blur(6px)'; c2.drawImage(sm, -8, -8, w + 16, h + 16); c2.filter = 'none';
      c2.fillStyle = 'rgba(12,10,16,.42)'; c2.fillRect(0, 0, w, h);
    },
    // 캐릭터 그림(메뉴 카드·홈 화면). 경기 화면과 같은 그리기 함수를 작은 캔버스에 씀
    drawBall(c2, bx, by, br, lw) { // 게임 속 배구공
      c2.save(); c2.fillStyle = '#fdfdfd'; c2.strokeStyle = OUT; c2.lineWidth = lw || Math.max(1, br * 0.09); c2.beginPath(); c2.arc(bx, by, br, 0, TAU); c2.fill();
      c2.save(); c2.beginPath(); c2.arc(bx, by, br, 0, TAU); c2.clip(); c2.fillStyle = '#2a63d6'; c2.beginPath(); c2.ellipse(bx - br * 0.4, by, br * 0.45, br * 1.1, 0.5, 0, TAU); c2.fill(); c2.fillStyle = '#f2c230'; c2.beginPath(); c2.ellipse(bx + br * 0.55, by - br * 0.2, br * 0.35, br * 1.1, -0.4, 0, TAU); c2.fill(); c2.restore();
      c2.beginPath(); c2.arc(bx, by, br, 0, TAU); c2.stroke(); c2.restore();
    },
    // 인물이 실제로 그려지는 범위(머리카락·팔 포함)를 m(키 단위)로 잼: [왼쪽, 오른쪽, 아래, 위]. 한 번 재면 기억
    figBox(cid, o) {
      const key = [cid, o.pose, o.team || 0, o.fit != null ? o.fit : fitKind(cid)].join('/'); if (figBoxes[key]) return figBoxes[key];
      const c = document.createElement('canvas'), W0 = 260, H0 = 200, M = 62, X0 = 130, Y0 = 180; c.width = W0; c.height = H0;
      VB.drawPortrait(c, cid, Object.assign({}, o, { area: null, ball: false, noSh: true, dpr: 1, abs: { m: M, x: X0, y: Y0 } }));
      const a = c.getContext('2d').getImageData(0, 0, W0, H0).data; let x0 = W0, x1 = 0, y0 = H0, y1 = 0;
      for (let y = 0, i = 3; y < H0; y++) for (let x = 0; x < W0; x++, i += 4) if (a[i] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return (figBoxes[key] = x1 > x0 ? [(x0 - X0) / M, (x1 + 1 - X0) / M, (Y0 - y1 - 1) / M, (Y0 - y0) / M] : [-0.5, 0.5, 0, 2]);
    },
    // 여러 칸을 나란히 그릴 때: 가장 작은 그림의 r배보다 커지지 않게 상한(cap)을 구함. L: [[canvas, 선수, 옵션], …]
    areaCap(L, r) {
      return r * Math.min(...L.map(([c, cid, o]) => { const A = o.area, B = VB.figBox(cid, o); return Math.min((c.offsetHeight - A.t - A.b) * (A.over || 1) / (B[3] - (A.ground ? Math.min(B[2], -0.07) : B[2])), (c.offsetWidth - 2 * A.s) / (B[1] - B[0])); }));
    },
    drawPortrait(cnv, cid, o) {
      o = o || {};
      const w = Math.max(10, Math.round(cnv.offsetWidth || cnv.width)), h = Math.max(10, Math.round(cnv.offsetHeight || cnv.height)); // getBoundingClientRect는 화면을 돌리면 가로세로가 바뀌어 그림이 옆으로 늘어났음
      const d = o.dpr || Math.min(3, window.devicePixelRatio || 1);
      cnv.width = Math.round(w * d); cnv.height = Math.round(h * d);
      const c2 = cnv.getContext('2d'); c2.setTransform(d, 0, 0, d, 0, 0); c2.clearRect(0, 0, w, h);
      const ch = V.CHARS[cid]; if (!ch) return;
      if (o.area) { // 칸에 맞춤: { t, b, s } 위·아래·옆 여백(px), over 1보다 크면 그만큼 키우고 아래를 자름, ground 바닥 그림자까지 넣음
        const A = o.area, B = VB.figBox(cid, o), lo = A.ground ? Math.min(B[2], -0.07) : B[2], ah = h - A.t - A.b, k = Math.min(A.cap || 1e9, ah * (A.over || 1) / (B[3] - lo), (w - 2 * A.s) / (B[1] - B[0])), hh = (B[3] - lo) * k;
        o = Object.assign({}, o, { abs: { m: k, x: w / 2 - (B[0] + B[1]) / 2 * k, y: (hh > ah ? A.t : A.t + (ah - hh) * (A.dn || 0.5)) + B[3] * k }, noSh: !A.ground, gsh: A.ground });
      }
      const keep = ctx, keepLW = LW; ctx = c2;
      try {
        const J = JSON.parse(JSON.stringify(POSE[!o.pose || o.pose === 'ready' ? 'stand' : o.pose]));
        const L1 = lookOf(null, o.team || 0, ch.role, cid), look = o.awk ? awkLook(L1) : (o.black ? (q) => blackLook(q, o.black) : (q) => q)(dress(L1, cid, o.fit != null ? o.fit : fitKind(cid))); if (o.bust) look.hs = 1; // 상반신 그림은 키와 상관없이 같은 크기(머리 잘림 방지)
        let m, fx, fy;
        if (o.bust) { m = h * 1.25; fx = w / 2 - m * 0.05; fy = h + m * 1.02; }
        else if (o.card && !o.abs) { // 선수 카드: 세 포지션 자세(스파이크·블로킹·리시브)가 모두 카드 안에 들어오는 한 가지 크기를 같이 써서, 자세가 달라도 몸 크기와 바닥 높이가 같음(키 차이만 남음)
          const span = (J) => { const P = Object.values(J).filter((q) => Array.isArray(q) && q.length === 2); return [Math.min(Math.min(...P.map((q) => q[0])) - 0.13, J.hd[0] - 0.3), Math.max(J.hF[0] + 0.1, J.hB[0] + (J.hB[1] > J.sh[1] ? 0.2 : 0.1), J.fF[0] + 0.17), Math.max(J.hd[1] + 0.17, Math.min(Math.max(J.hF[1], J.hB[1]) + 0.13, J.sh[1] + 0.56))]; };
          const A = [POSE.spikeCard, POSE.blockCard, POSE.recv].map(span), z = look.hs || 1, zm = Math.max(1.08, z), wd = Math.max(...A.map((q) => q[1] - q[0])), top = Math.max(...A.map((q) => q[2])), t = h * 0.07, b = h * 0.93, [x0, x1] = span(J);
          m = Math.min((b - t) / top, w * 0.97 / wd) / zm; fx = w / 2 - (x0 + x1) / 2 * m * z; fy = b - Math.max(0, b - t - top * m * zm) * 0.4; }
        else if (o.abs) { m = o.abs.m; fx = o.abs.x; fy = o.abs.y; } // 만화 컷(comic.js): 크기·발 위치를 직접 정함
        else if (o.hero) { m = h / 2.75; fx = w * 0.46; fy = h * 0.96; } // 캐릭터 상세: 크게
        else if (o.stand) { m = h / 4.4; fx = w * 0.5; fy = h * 0.74; } // 선수 상세: 흐린 경기장 바닥 위에 작게 서 있는 전신
        else if (o.big) { m = h / 2.25; fx = w * 0.5; fy = h * 0.94; } // 홈 화면: 조명 아래 서 있는 전신
        else { m = h / 2.05; fx = w * 0.52; fy = h * 0.93; }
        LW = Math.max(0.8, m * 0.0085);
        if (!o.bust && !o.noSh && (o.gsh || !(o.abs && o.pose !== 'recv'))) { c2.fillStyle = 'rgba(0,0,0,.25)'; c2.beginPath(); c2.ellipse(fx, fy, m * 0.36, m * 0.06, 0, 0, TAU); c2.fill(); }
        drawFigure(J, fx, fy, m, 1, look, cid, 0);
        if (o.ball) { // 손에 든 공
          VB.drawBall(c2, fx + (J.hF[0] + 0.12) * m, fy - (J.hF[1] + 0.04) * m, m * 0.11, LW * 1.5);
        }
      } finally { ctx = keep; LW = keepLW; }
    },
    // 앱을 나가면 경기 소리(관중·효과음)도 멈춤
    suspendAudio(off) { if (!actx) return; if (off) { crowdStop(); actx.suspend().catch(() => {}); } else if (!document.hidden) actx.resume().catch(() => {}); },
    applyOptions() {
      const sv = window.LOBBY ? LOBBY.save : {};
      muted = sv.sound === false; showDiag = sv.diag !== false; hq = sv.hq !== false; resize();
      const vv = sv.vol || {}; VOL = { all: (vv.all ?? 100) / 100, bgm: (vv.bgm ?? 60) / 100, sfx: (vv.sfx ?? 100) / 100, crowd: (vv.crowd ?? 100) / 100 };
      if (master) { const t = actx.currentTime; master.gain.setTargetAtTime(0.9 * VOL.all, t, 0.05); for (const [n, v] of [[voidBus, VOL.sfx], [sfxIn, VOL.sfx], [sfxWet, VOL.sfx], [crowdIn, VOL.crowd], [crowdWet, VOL.crowd]]) n.gain.setTargetAtTime(v, t, 0.05); }
    },
  };
  // ---------- 스토리 컷신이 쓰는 그리기 도구(public/story.js) ----------
  Object.assign(POSE, { // 대화용 자세
    // 선수 관리 카드: 경기 중 새 공중 자세처럼 앞무릎을 들고 다리를 앞뒤로 벌림(길쭉해서 칸 옆이 비던 것). 만화 컷은 spikeUp 그대로
    spikeCard: { hip: [-0.05, 0.99], sh: [0.1, 1.47], hd: [0.18, 1.665], kF: [0.2, 0.6], fF: [0.05, 0.4], kB: [-0.12, 0.55], fB: [-0.54, 0.55], eF: [0.2, 1.73], hF: [0.33, 1.96], eB: [0.24, 1.26], hB: [0.2, 1.05] },
    blockCard: { hip: [-0.03, 1.0], sh: [0.05, 1.5], hd: [0.06, 1.72], kF: [0.14, 0.6], fF: [0.02, 0.4], kB: [-0.1, 0.56], fB: [-0.46, 0.5], eF: [0.18, 1.98], hF: [0.32, 2.45], eB: [0.12, 1.98], hB: [0.26, 2.45] },
    spikeUp: { hip: [-0.02, 0.96], sh: [0.07, 1.48], hd: [0.15, 1.67], kF: [0.05, 0.55], fF: [-0.28, 0.36], kB: [-0.1, 0.55], fB: [-0.46, 0.5], eF: [0.17, 1.74], hF: [0.3, 1.97], eB: [0.2, 1.27], hB: [0.14, 1.08] }, // 선수 카드: 공중에서 팔을 쭉 뻗어 공을 때리는 순간(반대 팔은 배 쪽으로 당기고 두 다리는 뒤로)
    talk: { ...POSE.stand, eF: [0.23, 1.15], hF: [0.45, 1.24], eB: [0.06, 1.1], hB: [0.16, 0.92] },
    talk2: { ...POSE.stand, eF: [0.24, 1.2], hF: [0.4, 1.38], eB: [0.16, 1.14], hB: [0.36, 1.2] },
    point: { ...POSE.stand, eF: [0.35, 1.36], hF: [0.6, 1.4], eB: [0.04, 1.1], hB: [0.06, 0.88] },
    give: { ...POSE.stand, eF: [0.3, 1.22], hF: [0.54, 1.22], eB: [0.22, 1.18], hB: [0.44, 1.12] },
    cheer: { ...POSE.stand, hd: [0.08, 1.6], eF: [0.2, 1.64], hF: [0.26, 1.9], eB: [-0.04, 1.62], hB: [-0.08, 1.88] },
    fist: { ...POSE.stand, eF: [0.26, 1.18], hF: [0.3, 1.42], eB: [0.02, 1.1], hB: [0.1, 0.92] },
    think: { ...POSE.stand, hd: [0.13, 1.56], eF: [0.24, 1.16], hF: [0.2, 1.42], eB: [0.2, 1.1], hB: [0.32, 1.18] },
    cross: { ...POSE.stand, eF: [0.24, 1.12], hF: [0.06, 1.2], eB: [0.2, 1.1], hB: [0.3, 1.22] },
    sad: { ...POSE.stand, sh: [0.1, 1.34], hd: [0.21, 1.49], eF: [0.13, 1.06], hF: [0.18, 0.82], eB: [0.09, 1.06], hB: [0.13, 0.82] },
    bow: { ...POSE.stand, hip: [-0.12, 0.84], sh: [0.3, 1.16], hd: [0.49, 1.16], eF: [0.32, 0.9], hF: [0.28, 0.66], eB: [0.28, 0.9], hB: [0.24, 0.66] },
    hold: { ...POSE.stand, eF: [0.2, 1.1], hF: [0.4, 1.06], eB: [0.13, 1.1], hB: [0.36, 0.98] },
    note: { ...POSE.stand, hd: [0.13, 1.55], eF: [0.2, 1.12], hF: [0.4, 1.2], eB: [0.13, 1.1], hB: [0.34, 1.14] },
    sit: { hip: [-0.1, 0.05], sh: [-0.12, 0.58], hd: [-0.05, 0.78], kF: [0.25, 0.39], fF: [0.5, 0], kB: [0.17, 0.36], fB: [0.4, 0], eF: [0.08, 0.4], hF: [0.25, 0.36], eB: [0.03, 0.4], hB: [0.21, 0.34] },
    bench: { hip: [-0.1, 0.5], sh: [-0.05, 1.03], hd: [0.02, 1.23], kF: [0.3, 0.5], fF: [0.3, 0.02], kB: [0.27, 0.48], fB: [0.22, 0.02], eF: [0.08, 0.8], hF: [0.26, 0.6], eB: [0.04, 0.8], hB: [0.23, 0.6] },
    kneel: { hip: [-0.1, 0.44], sh: [0.04, 0.95], hd: [0.13, 1.13], kF: [0.26, 0.43], fF: [0.24, 0], kB: [0.0, 0.05], fB: [-0.36, 0.06], eF: [0.2, 0.7], hF: [0.33, 0.5], eB: [0.1, 0.68], hB: [0.24, 0.46] },
  });
  function sideWall(x) { // 스토리: 체육관 옆벽(공을 던지고 받는 벽)
    const zB = -5.5, zN = (H - floorY) / ds + 6, d = Math.sign(x), top = 14, far = cx + d * W * 2, B = SX(x, zB), N = SX(x, zN);
    const g = ctx.createLinearGradient(B, 0, B + d * s * 3, 0); g.addColorStop(0, '#8a5f3d'); g.addColorStop(0.12, '#a87850'); g.addColorStop(1, '#bd8c60');
    poly([[B, SY(top, zB)], [B, SY(0, zB)], [N, SY(0, zN)], [far, SY(0, zN)], [far, SY(top, zB)]], g);
    ctx.strokeStyle = 'rgba(60,34,18,.3)'; ctx.lineWidth = Math.max(1, s * 0.02); ctx.beginPath();
    for (let y = 0.6; y < top; y += 0.6) { ctx.moveTo(B, SY(y, zB)); ctx.lineTo(N, SY(y, zN)); } ctx.stroke();
    poly([[B, SY(0.16, zB)], [B, SY(0, zB)], [N, SY(0, zN)], [N, SY(0.16, zN)]], '#4a2e1c');
    ctx.strokeStyle = 'rgba(40,22,12,.55)'; ctx.lineWidth = Math.max(1.5, s * 0.035); ctx.beginPath(); ctx.moveTo(B, SY(top, zB)); ctx.lineTo(B, SY(0, zB)); ctx.lineTo(N, SY(0, zN)); ctx.stroke();
  }
  // ===== 스토리 장면 소리: 말소리(글자마다 짧은 '삡', 사람마다 높이가 다름) · 장소 소리(비, 벌레, 버스…) · 발소리와 감정 표시. 모두 즉석 합성 =====
  let amb = null, ambWant = '';
  const STS = {
    voice(cid, o) { const a = bus(); if (!a) return; const t = a.currentTime, fem = FEMALE.has(cid), h = ((cid * 47) % 17) / 17, r = V.CHARS[cid] ? V.CHARS[cid].role : 0;
      const f = (fem ? 330 + h * 130 : 150 + h * 85 - (r === 1 ? 22 : 0)) * (o.kid ? 1.35 : 1) * (o.shade ? 0.6 : 1) * (o.low ? 0.9 : 1) * (0.94 + Math.random() * 0.12), ty = o.shade ? 'sawtooth' : ['square', 'triangle', 'square'][cid % 3];
      const s = a.createOscillator(), lp = a.createBiquadFilter(), g = a.createGain(), v = (ty === 'triangle' ? 0.2 : 0.075) * (o.low ? 0.8 : 1); s.type = ty; s.frequency.setValueAtTime(f, t); s.frequency.linearRampToValueAtTime(f * 0.93, t + 0.05); lp.type = 'lowpass'; lp.frequency.value = o.shade ? 900 : fem ? 2600 : 1700;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.setValueAtTime(v, t + 0.03); g.gain.linearRampToValueAtTime(0.0001, t + 0.055); s.connect(lp); lp.connect(g); g.connect(outD); if (o.shade) { const w = a.createGain(); w.gain.value = 0.8; g.connect(w); w.connect(outW); } s.start(t); s.stop(t + 0.07); },
    type() { const a = bus(); if (a) nz(a.currentTime, 0.014, 0.05, 'bandpass', 2400, 2, 0); }, // 지문: 작은 타자 소리
    step(bg, run) { const a = bus(); if (!a) return; const t = a.currentTime, soft = /camp|forest|hill/.test(bg), v = run ? 0.2 : 0.12; if (soft) nz(t, 0.07, v, 'bandpass', 900, 0.8, 0.05); else { nz(t, 0.03, v, 'lowpass', 700, 0.7, 0.25); tone(t, 0.05, v * 0.7, 120, 70, 'sine', 0.2); } if (bg === 'rain') nz(t, 0.09, v * 0.8, 'highpass', 2600, 0.7, 0.1); },
    emote(k) { const a = bus(); if (!a) return; const t = a.currentTime, n = (d, f, l, v, ty) => tone(t + d, l, v, f, f, ty || 'triangle', 0.3);
      if (k === '!') { n(0, 880, 0.07, 0.2); n(0.05, 1320, 0.16, 0.2); } else if (k === '!!') { for (const d of [0, 0.1]) { n(d, 990, 0.06, 0.22); n(d + 0.04, 1480, 0.13, 0.22); } }
      else if (k === '?') tone(t, 0.2, 0.18, 420, 760, 'triangle', 0.3); else if (k === '…') { n(0, 220, 0.09, 0.12); n(0.2, 208, 0.09, 0.1); n(0.4, 196, 0.14, 0.09); }
      else if (k === '♪') { n(0, 784, 0.12, 0.15); n(0.12, 988, 0.12, 0.15); n(0.24, 1175, 0.24, 0.15); } else if (k === '땀') tone(t, 0.26, 0.15, 1150, 480, 'sine', 0.3);
      else if (k === '화') { tone(t, 0.12, 0.16, 150, 110, 'sawtooth', 0.2); tone(t + 0.13, 0.2, 0.18, 140, 90, 'sawtooth', 0.2); } else if (k === '빛') { n(0, 1320, 0.3, 0.1, 'sine'); n(0.08, 1760, 0.3, 0.1, 'sine'); n(0.16, 2640, 0.45, 0.08, 'sine'); } },
    jump() { const a = bus(); if (a) nz(a.currentTime, 0.12, 0.16, 'bandpass', 700, 0.9, 0.1); },
    grab() { const a = bus(); if (a) nz(a.currentTime, 0.04, 0.28, 'lowpass', 1100, 0.7, 0.15); },
    bounce(v) { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 0.12, 0.4 * v, 130, 65, 'sine', 0.5); nz(t, 0.05, 0.3 * v, 'lowpass', 600, 0.7, 0.4); },
    roll() { const a = bus(); if (a) nz(a.currentTime, 0.6, 0.1, 'lowpass', 260, 0.8, 0.2); },
    rumble() { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 0.5, 0.4, 72, 38, 'sine', 0.5); nz(t, 0.45, 0.25, 'lowpass', 180, 0.7, 0.5); },
    flash() { const a = bus(); if (!a) return; const t = a.currentTime; nz(t, 0.5, 0.1, 'highpass', 5000, 0.7, 0.6); tone(t, 0.6, 0.08, 1760, 1720, 'sine', 0.8); },
    cheer() { const a = bus(); if (a) cheer0(a, true); },
    heart() { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 0.16, 0.55, 62, 38, 'sine', 0.2); tone(t + 0.2, 0.2, 0.42, 56, 34, 'sine', 0.2); }, // 두근
    drag() { const a = bus(); if (a) nz(a.currentTime, 0.18, 0.1, 'bandpass', 420, 1.2, 0.05); }, // 타이어 끌리는 소리
    shutter() { const a = bus(); if (!a) return; const t = a.currentTime; nz(t, 0.02, 0.3, 'highpass', 3000, 0.8, 0.1); nz(t + 0.05, 0.03, 0.2, 'highpass', 2200, 0.8, 0.1); },
    shout(cid) { for (let i = 0; i < 2; i++) setTimeout(() => { STS.voice(cid, {}); }, i * 95); const a = bus(); if (a) { const t = a.currentTime; tone(t, 0.12, 0.2, 190, 240, 'sawtooth', 0.4); tone(t + 0.12, 0.16, 0.24, 240, 210, 'sawtooth', 0.4); } }, // 짧은 외침
    title() { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 1.1, 0.35, 98, 65, 'sine', 0.8); tone(t + 0.02, 1.4, 0.07, 392, 390, 'triangle', 0.9); tone(t + 0.3, 1.3, 0.06, 587, 585, 'triangle', 0.9); },
    pick() { const a = bus(); if (!a) return; const t = a.currentTime; tone(t, 0.06, 0.15, 660, 660, 'triangle', 0.2); tone(t + 0.06, 0.12, 0.15, 990, 990, 'triangle', 0.2); },
    // 장소 소리: 잔잔하게 깔림. k = '' 이면 끔
    amb(k) { ambWant = k;
      if (amb && amb.k === k) return; if (amb) { const q = amb; amb = null; try { q.g.gain.setTargetAtTime(0.0001, actx.currentTime, 0.15); for (const s of q.S) s.stop(actx.currentTime + 0.8); } catch (e) {} }
      const a = k && bus(); if (!a) return; const g = a.createGain(), S = []; g.gain.setValueAtTime(0.0001, a.currentTime); g.gain.setTargetAtTime(1, a.currentTime, 0.4); g.connect(outD); amb = { k, g, S, next: a.currentTime + 0.6 + Math.random() };
      const wind = (type, f, q, v, sw) => { const s = a.createBufferSource(), fl = a.createBiquadFilter(), vg = a.createGain(); s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; vg.gain.value = v; if (sw) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = sw; lg.gain.value = v * 0.5; l.connect(lg); lg.connect(vg.gain); l.start(); S.push(l); } s.connect(fl); fl.connect(vg); vg.connect(g); s.start(0, Math.random()); S.push(s); };
      const hum = (f, v, ty) => { const o = a.createOscillator(), vg = a.createGain(); o.type = ty || 'sine'; o.frequency.value = f; vg.gain.value = v; o.connect(vg); vg.connect(g); o.start(); S.push(o); };
      if (k === 'rain') { wind('highpass', 2200, 0.6, 0.045); wind('bandpass', 650, 0.6, 0.04, 0.2); } else if (k === 'bus') { hum(52, 0.12); hum(104, 0.05, 'triangle'); wind('lowpass', 240, 0.7, 0.16, 0.35); }
      else if (k === 'crowd') { wind('bandpass', 620, 0.6, 0.085, 0.25); wind('bandpass', 1300, 0.9, 0.03, 0.4); } else if (k === 'dark') { hum(55, 0.075); hum(58.3, 0.05); wind('bandpass', 300, 3, 0.09, 0.1); } else if (k === 'wind' || k === 'night') wind('bandpass', 420, 0.9, k === 'wind' ? 0.07 : 0.03, 0.13);
      else if (k === 'birds') wind('bandpass', 700, 0.6, 0.022, 0.15); else if (k === 'city') wind('lowpass', 330, 0.7, 0.09, 0.12); else if (k === 'inside') wind('lowpass', 280, 0.7, 0.045); else if (k === 'hosp') wind('lowpass', 260, 0.7, 0.035);
    },
    tick() { // 장소마다 가끔 들리는 소리(새, 벌레, 심전도…)
      if (ambWant && !amb) STS.amb(ambWant); // 소리가 아직 안 깨어 있었으면 깨어난 뒤에 시작
      if (!amb || !actx || actx.state !== 'running' || muted) return; const t = actx.currentTime; if (t < amb.next) return; const k = amb.k, R = Math.random;
      if (k === 'birds') { const f = 2300 + R() * 1500, n = 2 + Math.floor(R() * 3); for (let i = 0; i < n; i++) tone(t + i * 0.13, 0.08, 0.035, f * (1 + R() * 0.12), f * (1.2 + R() * 0.15), 'sine', 0.6); amb.next = t + 1.4 + R() * 3; }
      else if (k === 'night') { for (let i = 0; i < 5; i++) tone(t + i * 0.055, 0.035, 0.022, 4300, 4250, 'sine', 0.3); amb.next = t + 0.75 + R() * 0.9; }
      else if (k === 'hosp') { tone(t, 0.09, 0.035, 940, 940, 'sine', 0.3); amb.next = t + 1.15; } else if (k === 'rain') { tone(t, 0.04, 0.05, 900 + R() * 700, 500, 'sine', 0.4); amb.next = t + 0.2 + R() * 0.6; }
      else if (k === 'dark') { tone(t, 1.6, 0.05, 180 + R() * 120, 90, 'sine', 1); amb.next = t + 5 + R() * 5; } else if (k === 'bus') { nz(t, 0.12, 0.14, 'lowpass', 150, 0.8, 0.1); amb.next = t + 1.6 + R() * 2.6; }
      else if (k === 'city') { nz(t, 1.6, 0.05, 'lowpass', 420, 0.8, 0.3); amb.next = t + 5 + R() * 6; } else amb.next = t + 9;
    },
  };
  window.VB.scene = {
    S: STS, wear: wearOf, shake: (k) => { shake = Math.max(shake, k); }, slow: (t) => { slowT = t; },
    // 지는 장면 영상: 같은 설정으로 봇끼리 하는 경기 만들기 · 영상 시작 · 끝(결과는 원래 이긴 것으로 처리)
    simGame: (seed) => V.createGame(Object.assign({}, cpuGame, { seed, human: [-1, -1], ready: 0, ailv: [0.85, cpuGame.ailv[1]] })),
    movie(q) { sendLog('over'); if (cpuOpts) cpuOpts.fin = 1; MV = q; mvNow = lastFrameAt || performance.now(); clearBallFx(); $('app').classList.add('story'); },
    movieEnd(o, sc) { MV = null; $('app').classList.remove('story'); clearBallFx(); Story.over(o, true, sc); },
    env: () => ({ ctx, W, H, s, ds, floorY, cx, mode }), SX, SY, setCam: (x) => { camX = x; camO = null; camYp = 0; mySide = -1; }, setArena, SFX,
    begin() { mode = 'story'; mySide = -1; audio(); $('menu').style.display = 'none'; $('over').style.display = 'none'; $('app').classList.add('story'); crowdStop(); },
    end() { STS.amb(''); VB.fit = null; $('app').classList.remove('story'); toMenu(); }, off() { STS.amb(''); $('app').classList.remove('story'); },
    tx: (t) => (kbUI ? pcTx(t) : t), gym(net, wall) { drawWall(null); drawFloor(); if (net) drawNet2D(); if (wall) sideWall(wall); }, netFront() { drawNetPole(); }, vignette: () => drawVignette(),
    actor(a, now, dt) { // a: { cid, x, y, z, f, pose, pt, spd, idx, shade, hold, tall }
      const ch = V.CHARS[a.cid], fem = FEMALE.has(a.cid); if (!ch) return;
      let out;
      if (a.pose === 'fall') out = fallPose(a.pt);
      else { const nm = a.spd > 0.4 ? 'ready' : a.pose === 'ready' ? 'ready' : POSE[a.pose] ? a.pose : 'stand', base = POSE[nm]; out = {}; for (const j of JOINTS) out[j] = base[j].slice();
        if (nm === 'ready' || a.y > 0.05) (fem ? saraPose : a.cid === 25 ? raulPose : heroPose)(out, nm, false, false, a.spd, a.y, now, a.idx, 1, a.cid);
        else if (a.y <= 0.05) { const br = Math.sin(now / 480 + a.idx) * 0.009; for (const j of ['sh', 'hd', 'eF', 'hF', 'eB', 'hB']) out[j][1] += br; }
        if (FOOT.has(a.cid) && (nm === 'recv' || nm === 'slide' || nm === 'down')) footPose(out, nm, a.y, null, 0);
        if (a.nod) { const n = Math.sin(now / 95 + a.idx) * 0.5 + 0.5; out.hd[1] -= 0.012 * n; out.hF[1] += 0.03 * n; } } // 말하는 동안 고개·손
      if (!a.j || a.jf !== a.f) { a.j = out; a.jf = a.f; } else { const k = 1 - Math.exp(-dt * (a.pose === 'fall' ? 32 : a.y > 0.05 ? 26 : a.spd > 0.4 ? 40 : 11)); for (const j of JOINTS) { a.j[j][0] = lerp(a.j[j][0], out[j][0], k); a.j[j][1] = lerp(a.j[j][1], out[j][1], k); } }
      const m = s * ROLES[ch.role].h / 1.9 * (a.tall || 1), fx = SX(a.x), fy = SY(a.y, a.z); LW = Math.max(0.7, m * 0.0085);
      let look = lookOf(null, 0, ch.role, a.cid); look = a.awk ? awkLook(look) : dress(look, a.cid, a.fit || ''); if (a.shade) look = shadeLook(look); if (a.blaze && [25, 43, 52].includes(a.cid)) look = blackLook(look, { 25: 'black', 43: 'violet', 52: 'white' }[a.cid]);
      const shf = Math.max(0.25, 1 - a.y / 1.5) * (look.hs < 0.6 ? 0.5 : 1), lie = a.pose === 'fall' || a.pose === 'down' || a.pose === 'slide' ? (a.j.hip[0] + a.j.sh[0]) / 2 : a.pose === 'sit' ? 0.16 : 0;
      ctx.fillStyle = `rgba(20,10,10,${0.3 * shf})`; ctx.beginPath(); ctx.ellipse(fx + lie * a.f * m, SY(0, a.z), m * (0.34 + Math.abs(lie) * 0.4) * shf, m * 0.07 * shf, 0, 0, TAU); ctx.fill();
      if (a.awk) awakenAura(fx, fy, m, now, a.idx, false); drawFigure(a.j, fx, fy, m, a.f, look, a.idx, now, null); if (a.awk) awakenAura(fx, fy, m, now, a.idx, true);
      return { hx: fx + a.j.hd[0] * a.f * m * (look.hs || 1), hy: fy - a.j.hd[1] * m * (look.hs || 1), hand: [fx + (a.j.hF[0] + 0.1) * a.f * m, fy - (a.j.hF[1] + 0.02) * m], m };
    },
    // 다른 캔버스(뽑기 연출)에 움직이는 인물 하나. a: { cid, f, y(발 높이), pose, spd, idx, awk }, m1: 1 m가 몇 px인지
    fig(c2, a, fx, fy, m1, now, dt) {
      const ch = V.CHARS[a.cid], keep = ctx, kl = LW; ctx = c2;
      try {
        const nm = POSE[a.pose] ? a.pose : 'ready', out = {}; for (const j of JOINTS) out[j] = POSE[nm][j].slice();
        (FEMALE.has(a.cid) ? saraPose : heroPose)(out, nm, false, false, a.spd || 0, a.y || 0, now, a.idx, 1, a.cid);
        if (!a.j) a.j = out; else { const k = 1 - Math.exp(-dt * (a.q || 26)); for (const j of JOINTS) { a.j[j][0] = lerp(a.j[j][0], out[j][0], k); a.j[j][1] = lerp(a.j[j][1], out[j][1], k); } }
        const m = m1 * ROLES[ch.role].h / 1.9; LW = Math.max(0.7, m * 0.0085); let look = lookOf(null, 0, ch.role, a.cid); look = a.awk ? awkLook(look) : dress(look, a.cid, a.fit || fitKind(a.cid));
        if (a.awk) awakenAura(fx, fy, m, now, a.idx, false); drawFigure(a.j, fx, fy, m, a.f, look, a.idx, now, null); if (a.awk) awakenAura(fx, fy, m, now, a.idx, true);
      } finally { ctx = keep; LW = kl; }
    },
    ball(x, y, r, rot, glow) {
      ctx.save(); ctx.translate(x, y); if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = r * 2; } ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = '#fbfbf6'; ctx.fill(); ctx.shadowBlur = 0; ctx.clip(); ctx.rotate(rot);
      ['#f2c230', '#2f6fdc', '#fbfbf6'].forEach((c) => { ctx.rotate(TAU / 3); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(r * 0.55, 0, r * 0.75, r * 0.28, 0.6, 0, TAU); ctx.fill(); }); ctx.rotate(-rot);
      const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.6, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.3)'); ctx.fillStyle = g; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
      ctx.strokeStyle = 'rgba(40,30,20,.55)'; ctx.lineWidth = Math.max(0.6, r * 0.07); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    },
    banner() {}, /* 화면에 글씨를 띄우지 않음(엘리오 강화 % 만 예외) */ crowd: { cheer: (b) => bigCheer(b), oooh },
    pop(x, y) { burst(x, y, '#a040ff', 14, 3); }, // 가짜 공이 사라질 때
    finish(win) { if (game && mode === 'cpu') { game.state = 'over'; game.winner = win ? -1 : 1; } }, // 목표 달성으로 경기 끝내기
  };
  $('btnAgain').onclick = () => { if (mode === 'cpu') startCpu(cpuOpts); else if (ws) { ws.send(JSON.stringify({ t: 'rematch' })); $('over').style.display = 'none'; } };
  let leagueNextO = null;
  const lgOf = () => (mode === 'cpu' && cpuOpts && cpuOpts.L ? cpuOpts.L : 0);
  $('btnNext').onclick = () => { const L = lgOf(); if (leagueNextO) startCpu(leagueNextO); else { toMenu(); if (L) setTimeout(() => LOBBY.openLeague(L), 10); } };
  $('btnMenu').onclick = () => { const L = lgOf(), tw = mode === 'cpu' && cpuOpts && cpuOpts.tower, ar = mode === 'cpu' && cpuOpts && cpuOpts.arn, rd = !ar && mode === 'cpu' && cpuOpts && cpuOpts.raid, pr = !ar && mode === 'cpu' && cpuOpts && cpuOpts.mine; toMenu(); if (ar) setTimeout(() => LOBBY.go('arena'), 10); if (pr) setTimeout(() => LOBBY.go('prac'), 10); if (tw) setTimeout(() => LOBBY.go('tower'), 10); if (rd) setTimeout(() => LOBBY.go('raid'), 10); if (L && window.LOBBY && LOBBY.openLeague) setTimeout(() => LOBBY.openLeague(L), 10); };
  if (STANDALONE) $('online').innerHTML = '<div class="sub">온라인 대전은 서버 주소에서만 열린다.</div>';

  // ---------- HUD ----------
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  // 액티브 스킬(원작처럼 왼쪽에, 우리 팀만). 패시브는 표시하지 않음
  const skillFx = {};
  const ghostFx = {}; // 서사라 잔상: 실제 몸 모양을 경로를 따라 여러 개, 흰빛으로
  let landS = null, abyBall = false, abySide = 0, parryFx = [], tirePos = [], cwN = 0;
  let chemBall = false, chemSide = 0, chemFl = []; // 화학반응이 걸린 공(주황색 플레어)
  // 하늘 서브 카메라: 리시아를 크게 → 받는 쪽 코트로 옮겨 기다림 → 공이 떨어지는 순간 확 멀어짐. 돌려줌: [x, 높이, 배율]
  let skyCam = null;
  function skyStep(v, dt, hv) {
    const q = skyCam; if (!q) return null; q.t += dt; const b = v.b, live = q.wait ? v.st === 'serve' && q.t < 5 : v.st === 'rally' && v.ls === q.side && q.t < 4;
    if (q.x == null) { q.x = camX * mir(); q.y = 1.5; q.z = wzoom < 1 ? wzoom : zoomK; }
    if (!q.end && (!live || (!q.wait && q.t > 0.4 && b[4] < 0 && b[1] < 9))) { q.end = q.t; if (live) { shake = Math.max(shake, 1.1); } } // 떨어지기 시작
    const p1 = q.wait || q.t < 0.5, me = v.p.slice(q.side < 0 ? 0 : 3, q.side < 0 ? 3 : 6).reduce((a, z) => (Math.abs(z[0]) > Math.abs(a[0]) ? z : a)) /* 서브한 리시아 */, zE = svWide ? sW / sN : 1, tz = q.end ? zE : p1 ? (q.wait ? 1.9 : 2.1) : clamp(hv / 5, 1.08, 1.7), tx = q.end ? (svWide ? svCam * mir() : clamp(b[0] * 0.7, -2.5, 2.5)) : p1 ? me[0] : -q.side * 4.4, ty = q.end ? 1.5 : p1 ? me[1] + (q.wait ? 1.5 : 2.1) : 1.7, k = 1 - Math.exp(-dt * (q.end ? 11 : q.wait ? 5 : p1 ? 12 : 13));
    q.x += (tx - q.x) * k; q.y += (ty - q.y) * k; q.z += (tz - q.z) * k;
    if (q.end && (Math.abs(q.z - zE) < 0.015 || !live)) { skyCam = null; if (!live && q.z > 1) zoomK = q.z; else zoomK = 1; wzoom = Math.min(1, q.z); return null; }
    return [q.x, q.y, q.z];
  }
  let dashFx = null, trailSara = false, saraFlash = null, saraBall = false, saraLand = null, saraRings = [], ringClock = 0;
  // 액티브 스킬 이펙트(양 팀 모두 보임): 스킬마다 색·모양
  const SKFX = { awaken: ['#fff0b8', '#e8a020'], painkiller: ['#ff7a4a', '#b8231c'], farset: ['#ffb6e6', '#c2409a'], absdef: ['#6ec8ff', '#1d5fd0'], hunt: ['#8fe07a', '#2f7a3a'], fullmoon: ['#f3e9b8', '#3b4a8c'], heavy: ['#c4d0da', '#3c4a58'], windless: ['#e0708c', '#7a1b33'], ground: ['#ffb070', '#b8642e'], fury: ['#ff6a3a', '#c4140c'], second: ['#ffe07a', '#e0a020'], cheer: ['#7dff9a', '#1fae4a'], typhoon: ['#9ff4ff', '#21a6c8'], ambush: ['#c7a6ff', '#5b2fb8'], highlight: ['#fff3a0', '#f0a020'], suntoss: ['#fff0a0', '#ff9a30'], flare: ['#fff27a', '#ff9a20'], sunflower: ['#ffe066', '#e09a10'], spot: ['#fffbe0', '#c8a040'] };
  // 색 + 투명도(16진 두 자리). #rgb·#rrggbb가 아니면 그대로(잘못된 색이면 그라디언트가 예외를 던져 화면이 멈췄음)
  const hexA = (col, aa) => /^#[0-9a-f]{6}$/i.test(col) ? col + aa : /^#[0-9a-f]{3}$/i.test(col) ? '#' + col[1] + col[1] + col[2] + col[2] + col[3] + col[3] + aa : col;
  // 액티브 스킬: 몸 뒤에서 비치는 부드러운 후광(선·고리·글씨 없음). 빛살 그림은 색마다 한 번만 만들어 두고 두 장을 천천히 엇갈려 돌림
  const haloCv = {};
  function haloImg(col) {
    if (haloCv[col]) return haloCv[col];
    const n = 192, h = n / 2, v = parseInt(/^#[0-9a-f]{6}$/i.test(col) ? col.slice(1) : 'fff0c8', 16), C0 = [v >> 16 & 255, v >> 8 & 255, v & 255], out = [];
    for (let k = 0; k < 3; k++) { // 0·1: 빛살, 2: 둥근 빛
      const cv = document.createElement('canvas'); cv.width = cv.height = n; const c = cv.getContext('2d'), im = c.createImageData(n, n), D = im.data;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = (x + 0.5 - h) / h, dy = (y + 0.5 - h) / h, d = Math.min(1, Math.hypot(dx, dy)), an = Math.atan2(dy, dx), f = (1 - d) * (1 - d) * (1 + 2 * d), i = (y * n + x) * 4;
        const ray = k ? 0.6 + 0.24 * Math.sin(an * 7 + 1) + 0.16 * Math.sin(an * 11 + 4) : 0.6 + 0.26 * Math.sin(an * 6) + 0.14 * Math.sin(an * 13 + 2);
        const al = k === 2 ? f : f * ray * ray * Math.min(1, d * 3), w = Math.max(0, 1 - d * 1.2) * 0.7 + 0.15; // 가운데로 갈수록 흰빛
        for (let j = 0; j < 3; j++) D[i + j] = C0[j] + (255 - C0[j]) * w;
        D[i + 3] = 255 * al;
      }
      c.putImageData(im, 0, 0); out.push(cv);
    }
    return (haloCv[col] = out);
  }
  function skillHalo(id, fx, fy, m, now, idx, left) { // left: 남은 시간(초), 켜고 끄는 스킬은 켜진 동안 계속
    const t = now / 1000 + idx * 1.7, bu = skillFx[idx] ? (now - skillFx[idx]) / 1000 : 99, tog = !!(V.SKILL_T && V.SKILL_T[id] && V.SKILL_T[id].toggle);
    const flash = bu >= 0 && bu < 1.3 ? Math.min(1, bu / 0.22) * Math.pow(1 - bu / 1.3, 1.5) : 0; // 켜는 순간 한 번 환하게 번짐
    const on = left > 0 ? Math.min(1, bu / 0.4) * (tog ? 1 : Math.min(1, left / 0.8)) : 0, k = Math.max(on * (0.88 + 0.12 * Math.sin(t * 1.8)), flash);
    if (k < 0.01) return;
    const [A, B, G] = haloImg((SKFX[id] || ['#ffeec0'])[0]), cy = fy - m * 1.15, R = m * (1.5 + 0.3 * flash);
    ctx.save();
    if (id === 'windless') { ctx.lineWidth = Math.max(1.5, m * 0.012); ctx.strokeStyle = '#a42a48'; for (let i = 0; i < 3; i++) { const u = (t * 0.35 + i / 3) % 1; ctx.globalAlpha = k * 0.7 * (1 - u); ctx.beginPath(); ctx.ellipse(fx, fy, m * (0.3 + 2.4 * u), m * (0.05 + 0.3 * u), 0, 0, TAU); ctx.stroke(); } } // 무풍: 바닥에 퍼지는 물결
    ctx.globalAlpha = Math.min(1, 0.65 * k + 0.15 * flash); ctx.drawImage(G, fx - R, cy - R * 1.1, R * 2, R * 2.2);
    ctx.globalAlpha = Math.min(1, 0.6 * k + 0.1 * flash);
    ctx.save(); ctx.translate(fx, cy); ctx.rotate(t * 0.12); ctx.drawImage(A, -R * 1.25, -R * 1.25, R * 2.5, R * 2.5); ctx.rotate(-t * 0.29); ctx.drawImage(B, -R * 1.25, -R * 1.25, R * 2.5, R * 2.5); ctx.restore();
    ctx.restore();
  }
  // 스킬 문양(글자 없이 그림만): 경기 중 스킬 버튼·선수 화면 특성 탭에서 같이 씀
  function skillIcon(c, id, x, y, r, col) {
    c.save(); c.translate(x, y); c.strokeStyle = col; c.fillStyle = col; c.lineWidth = Math.max(1.5, r * 0.09); c.lineCap = 'round'; c.lineJoin = 'round';
    const P = (pts, close) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(a * r, b * r) : c.moveTo(a * r, b * r))); if (close) c.closePath(); };
    if (id === 'absdef') { // 절대 방어: 방패 + 가운데 벽돌
      c.beginPath(); c.moveTo(0, -0.62 * r); c.quadraticCurveTo(0.32 * r, -0.48 * r, 0.52 * r, -0.5 * r); c.quadraticCurveTo(0.56 * r, 0.25 * r, 0, 0.66 * r); c.quadraticCurveTo(-0.56 * r, 0.25 * r, -0.52 * r, -0.5 * r); c.quadraticCurveTo(-0.32 * r, -0.48 * r, 0, -0.62 * r); c.closePath(); c.stroke();
      c.lineWidth *= 0.8; P([[-0.34, -0.12], [0.34, -0.12]]); c.stroke(); P([[-0.26, 0.16], [0.26, 0.16]]); c.stroke(); P([[0, -0.12], [0, 0.16]]); c.stroke(); P([[-0.14, 0.16], [-0.14, 0.38]]); c.stroke(); P([[0.14, 0.16], [0.14, 0.38]]); c.stroke(); P([[-0.18, -0.38], [-0.18, -0.12]]); c.stroke(); P([[0.18, -0.38], [0.18, -0.12]]); c.stroke();
    } else if (id === 'ground') { // 접지: 땅으로 내려오는 번개 + 접지 기호
      P([[0.12, -0.62], [-0.16, -0.2], [0.1, -0.16], [-0.04, 0.16]]); c.stroke(); for (const [y, w] of [[0.18, 0.44], [0.36, 0.28], [0.54, 0.12]]) { P([[-w, y], [w, y]]); c.stroke(); }
    } else if (id === 'heavy') { // 천근추: 위에서 짓누르는 쇠추와 갈라진 바닥
      c.beginPath(); c.arc(0, -0.5 * r, 0.12 * r, 0, TAU); c.stroke(); P([[-0.2, -0.36], [0.2, -0.36], [0.42, 0.24], [-0.42, 0.24]], true); c.stroke(); P([[-0.12, -0.08], [0.12, -0.08]]); c.stroke(); P([[0, -0.2], [0, 0.1]]); c.stroke();
      P([[-0.6, 0.42], [-0.2, 0.42], [-0.08, 0.6], [0.06, 0.42], [0.6, 0.42]]); c.stroke();
    } else if (id === 'fullmoon') { // 만월: 보름달과 분화구, 아래로 비친 물결
      c.beginPath(); c.arc(0, -0.12 * r, 0.42 * r, 0, TAU); c.stroke(); for (const [x, y, z] of [[-0.14, -0.22, 0.1], [0.14, -0.02, 0.07], [0.12, -0.3, 0.05]]) { c.beginPath(); c.arc(x * r, y * r, z * r, 0, TAU); c.fill(); }
      P([[-0.36, 0.46], [0.36, 0.46]]); c.stroke(); P([[-0.2, 0.6], [0.2, 0.6]]); c.stroke();
    } else if (id === 'windless') { // 무풍: 잔잔한 물결 세 겹 + 떨어진 한 방울
      for (const [y, w] of [[0.1, 0.24], [0.26, 0.42], [0.42, 0.6]]) { c.beginPath(); c.ellipse(0, y * r * 0.9, w * r, w * r * 0.3, 0, 0, TAU); c.stroke(); }
      c.beginPath(); c.moveTo(0, -0.62 * r); c.quadraticCurveTo(0.2 * r, -0.32 * r, 0, -0.2 * r); c.quadraticCurveTo(-0.2 * r, -0.32 * r, 0, -0.62 * r); c.fill();
    } else if (id === 'hunt') { // 수렵 개시: 발톱 자국 세 줄 + 조준 고리
      c.beginPath(); c.arc(0, 0, 0.6 * r, 0, TAU); c.stroke(); for (const x of [-0.24, 0, 0.24]) { P([[x + 0.12, -0.36], [x, 0], [x - 0.12, 0.36]]); c.stroke(); }
    } else if (id === 'awaken') { // 끝나지 않은 랠리: 두 손 사이로 떠오르는 공
      c.beginPath(); c.arc(0, -0.26 * r, 0.24 * r, 0, TAU); c.stroke(); P([[-0.5, 0.1], [-0.3, 0.42], [-0.08, 0.5]]); c.stroke(); P([[0.5, 0.1], [0.3, 0.42], [0.08, 0.5]]); c.stroke();
      c.globalAlpha = 0.6; for (const a of [-2.3, -1.57, -0.84]) { c.beginPath(); c.moveTo(Math.cos(a) * 0.36 * r, -0.26 * r + Math.sin(a) * 0.36 * r); c.lineTo(Math.cos(a) * 0.5 * r, -0.26 * r + Math.sin(a) * 0.5 * r); c.stroke(); }
    } else if (id === 'typhoon') { // 태풍: 소용돌이
      c.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI * 3.4, rr = r * (0.08 + 0.55 * t); const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.92; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke();
      c.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, a = Math.PI + t * Math.PI * 2.2, rr = r * (0.1 + 0.4 * t); const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.92; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.globalAlpha = 0.6; c.stroke();
    } else if (id === 'ambush') { // 기습: 비스듬히 내리꽂는 칼날 + 잔상
      P([[-0.5, -0.5], [0.32, 0.32]]); c.stroke(); P([[0.12, 0.42], [0.42, 0.42], [0.42, 0.12]]); c.stroke();
      c.globalAlpha = 0.55; P([[-0.58, -0.18], [-0.12, 0.28]]); c.stroke(); P([[-0.2, -0.6], [0.26, -0.14]]); c.stroke();
    } else if (id === 'highlight') { // 하이라이트: 반짝이는 별 + 빛줄기
      P([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? 0.16 : 0.46; return [Math.cos(a) * rr, Math.sin(a) * rr]; }), true); c.fill();
      c.lineWidth *= 0.8; for (const a of [-2.4, -0.75, 0.75, 2.4]) { P([[Math.cos(a) * 0.52, Math.sin(a) * 0.52], [Math.cos(a) * 0.68, Math.sin(a) * 0.68]]); c.stroke(); }
    } else if (id === 'farset') { // 천방지축: 멀리 크게 휘어 날아가는 공
      c.beginPath(); c.moveTo(-0.6 * r, 0.45 * r); c.quadraticCurveTo(-0.1 * r, -0.95 * r, 0.42 * r, 0.1 * r); c.stroke();
      P([[0.2, 0.06], [0.44, 0.14], [0.5, -0.12]]); c.stroke();
      c.beginPath(); c.arc(-0.6 * r, 0.45 * r, 0.12 * r, 0, TAU); c.fill(); c.beginPath(); c.arc(0.52 * r, 0.42 * r, 0.12 * r, 0, TAU); c.stroke();
    } else if (id === 'sunflower') { // 해바라기: 꽃잎 + 씨앗 가운데
      for (let i = 0; i < 10; i++) { c.save(); c.rotate(i * Math.PI / 5); c.beginPath(); c.ellipse(0, -0.42 * r, 0.1 * r, 0.2 * r, 0, 0, TAU); c.stroke(); c.restore(); }
      c.beginPath(); c.arc(0, 0, 0.22 * r, 0, TAU); c.fill();
    } else if (id === 'spot') { // 스포트라이트 토스: 위에서 내리비추는 조명 + 아래 공
      P([[-0.24, -0.66], [0.24, -0.66], [0.14, -0.4], [-0.14, -0.4]], true); c.fill();
      c.globalAlpha = 0.35; P([[-0.12, -0.4], [0.12, -0.4], [0.5, 0.5], [-0.5, 0.5]], true); c.fill(); c.globalAlpha = 1;
      c.beginPath(); c.arc(0, 0.3 * r, 0.16 * r, 0, TAU); c.stroke();
    } else if (id === 'painkiller') { // 페인 킬러: 전기 기타
      c.beginPath(); c.arc(-0.3 * r, 0.34 * r, 0.27 * r, 0, TAU); c.fill(); c.beginPath(); c.arc(-0.06 * r, 0.1 * r, 0.19 * r, 0, TAU); c.fill();
      P([[-0.02, 0.06], [0.44, -0.42]]); c.stroke(); P([[0.34, -0.5], [0.62, -0.62], [0.54, -0.3]], true); c.fill();
    } else if (id === 'tire') { // 타이어: 바퀴 + 홈
      c.beginPath(); c.arc(0, 0, 0.54 * r, 0, TAU); c.stroke(); c.beginPath(); c.arc(0, 0, 0.24 * r, 0, TAU); c.stroke();
      for (let i = 0; i < 10; i++) { const a = i * TAU / 10; P([[Math.cos(a) * 0.38, Math.sin(a) * 0.38], [Math.cos(a) * 0.54, Math.sin(a) * 0.54]]); c.stroke(); }
    } else if (id === 'pushup') { // 몸풀기: 팔굽혀펴기 하는 사람
      c.beginPath(); c.arc(0.46 * r, -0.26 * r, 0.13 * r, 0, TAU); c.fill(); c.lineWidth *= 1.5; P([[0.28, -0.1], [-0.58, 0.3]]); c.stroke(); P([[0.24, -0.08], [0.3, 0.36]]); c.stroke(); c.lineWidth /= 1.5; P([[-0.64, 0.42], [0.6, 0.42]]); c.stroke();
    } else if (id === 'will') { // 의지: 꽉 쥔 주먹
      c.beginPath(); c.roundRect(-0.4 * r, -0.34 * r, 0.8 * r, 0.56 * r, 0.14 * r); c.stroke(); for (const a of [-0.2, 0, 0.2]) { P([[a, -0.34], [a, -0.04]]); c.stroke(); }
      P([[-0.4, -0.02], [0.12, -0.02], [0.12, 0.1]]); c.stroke(); P([[-0.24, 0.22], [-0.24, 0.52]]); c.stroke(); P([[0.24, 0.22], [0.24, 0.52]]); c.stroke();
    } else if (id === 'flare') { // 플레어: 불꽃
      c.beginPath(); c.moveTo(0, -0.66 * r); c.bezierCurveTo(0.2 * r, -0.36 * r, 0.52 * r, -0.12 * r, 0.42 * r, 0.24 * r); c.bezierCurveTo(0.34 * r, 0.52 * r, 0.12 * r, 0.62 * r, 0, 0.62 * r); c.bezierCurveTo(-0.12 * r, 0.62 * r, -0.4 * r, 0.52 * r, -0.44 * r, 0.22 * r); c.bezierCurveTo(-0.48 * r, -0.04 * r, -0.28 * r, -0.16 * r, -0.2 * r, -0.36 * r); c.bezierCurveTo(-0.08 * r, -0.2 * r, -0.04 * r, -0.4 * r, 0, -0.66 * r); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(0, -0.06 * r); c.bezierCurveTo(0.14 * r, 0.1 * r, 0.22 * r, 0.26 * r, 0.14 * r, 0.42 * r); c.bezierCurveTo(0.06 * r, 0.52 * r, -0.08 * r, 0.52 * r, -0.14 * r, 0.42 * r); c.bezierCurveTo(-0.2 * r, 0.28 * r, -0.1 * r, 0.12 * r, 0, -0.06 * r); c.fill();
    } else if (id === 'myeol') { // 멸화: 불꽃을 가르는 선
      c.beginPath(); c.moveTo(0, -0.62 * r); c.quadraticCurveTo(0.62 * r, 0, 0, 0.6 * r); c.quadraticCurveTo(-0.62 * r, 0, 0, -0.62 * r); c.stroke(); P([[-0.5, 0.42], [0.5, -0.42]]); c.stroke();
    } else if (id === 'overdrive') { // 오버드라이브: 계기판 바늘
      c.beginPath(); c.arc(0, 0.16 * r, 0.52 * r, Math.PI * 0.95, Math.PI * 2.05); c.stroke(); P([[0, 0.16], [0.32, -0.2]]); c.stroke(); c.beginPath(); c.arc(0, 0.16 * r, 0.09 * r, 0, TAU); c.fill(); P([[-0.26, 0.42], [0.26, 0.42]]); c.stroke();
    } else if (id === 'gladius') { // 글래디우스 월: 세운 검 + 양옆 벽
      P([[0, -0.64], [0.1, -0.5], [0.1, 0.2], [-0.1, 0.2], [-0.1, -0.5]], true); c.fill(); P([[-0.26, 0.22], [0.26, 0.22]]); c.stroke(); P([[0, 0.24], [0, 0.54]]); c.stroke(); P([[-0.46, -0.3], [-0.46, 0.46]]); c.stroke(); P([[0.46, -0.3], [0.46, 0.46]]); c.stroke();
    } else if (id === 'imperial') { // 임페리얼 오더: 나침반
      c.beginPath(); c.arc(0, 0, 0.54 * r, 0, TAU); c.stroke(); P([[0.34, -0.34], [0.09, 0.09], [-0.34, 0.34], [-0.09, -0.09]], true); c.fill();
    } else if (id === 'suntoss' || id === 'sunheal') { // 해 토스: 해, 햇살 충전: 해 + 더하기
      c.beginPath(); c.arc(0, 0, 0.26 * r, 0, TAU); if (id === 'suntoss') c.fill(); else { c.stroke(); P([[-0.13, 0], [0.13, 0]]); c.stroke(); P([[0, -0.13], [0, 0.13]]); c.stroke(); }
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8; P([[Math.cos(a) * 0.38, Math.sin(a) * 0.38], [Math.cos(a) * 0.58, Math.sin(a) * 0.58]]); c.stroke(); }
    } else if (id === 'raincloud') { // 뇌운: 먹구름 + 번개
      c.beginPath(); c.moveTo(-0.44 * r, 0.06 * r); c.arc(-0.3 * r, -0.1 * r, 0.2 * r, Math.PI * 0.75, Math.PI * 1.5); c.arc(0, -0.28 * r, 0.26 * r, Math.PI * 1.1, Math.PI * 1.85); c.arc(0.32 * r, -0.08 * r, 0.18 * r, Math.PI * 1.45, Math.PI * 0.4); c.closePath(); c.stroke();
      P([[0.08, 0.04], [-0.16, 0.34], [0.02, 0.34], [-0.08, 0.62], [0.22, 0.24], [0.04, 0.24]], true); c.fill();
    } else { // 그 밖: 원 + 번개
      P([[0.08, -0.56], [-0.22, 0.04], [0.04, 0.04], [-0.1, 0.56], [0.26, -0.1], [0, -0.1]], true); c.fill();
    }
    c.restore();
  }
  // 스킬 카드 위에 겹치는 투명 버튼(터치로 발동). 캔버스 좌표 = #app 좌표라 회전 화면에서도 맞음
  const skBtns = [0, 1, 2].map((r) => {
    const el = document.createElement('button'); el.className = 'ui skbtn';
    el.style.cssText = 'position:absolute;display:none;background:transparent;border:0;padding:0;z-index:6';
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); press('k' + r); });
    $('app').appendChild(el); return el;
  });
  const skShown = [false, false, false], skSm = {};
  function skBtn(r, show, x, y, w, h) {
    const el = skBtns[r]; skShown[r] = show;
    if (show) { el.style.display = 'block'; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.width = w + 'px'; el.style.height = h + 'px'; }
  }
  // 액티브 스킬(원작처럼 왼쪽 가운데 원형 버튼): 게이지가 고리로 차고, 가득 차면 금색으로 빛남. 누르면 발동(PC: U·I·O)
  function skLabel(idx, text, x, y) { // 그림자 번짐이 무거워서 글자가 바뀔 때만 그림
    const font = ctx.font, w = ctx.measureText(text).width / 2 + 10, h = parseFloat(font.match(/(\d+(\.\d+)?)px/)[1]) * 1.5 + 12;
    bakeL('sk' + idx, `${text}|${font}|${x}|${y}`, x - w, y - 6, w * 2, h, () => { ctx.font = font; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 3; ctx.fillText(text, x, y); });
  }
  function drawSkills(v) {
    for (let r = 0; r < 3; r++) skShown[r] = false;
    if (!v.lu || !v.p) { skBtns.forEach((b) => (b.style.display = 'none')); return; }
    const myK = mySide < 0 ? 0 : 1, now = performance.now(), sp = ctrl.pos.sk;
    for (const k of [myK, 1 - myK]) { // 우리 팀은 왼쪽(누르면 발동), 상대 팀은 오른쪽(보기만)
    const mine = k === myK;
    const cs = mine && sp, R0 = skR() * (cs ? sp.s : 1); let y = H * 0.36 + hudTop * 0.5, yd = 1, cxs = 0; // 옮긴 스킬 버튼: 아래쪽에 두면 위로 쌓임
    if (cs) { const q = ctPlace(sp, skR() * 2, skR() * 2); cxs = q[0]; y = q[1]; if (y > H * 0.55) yd = -1; }
    for (let r = 0; r < 3; r++) {
      const idx = k * 3 + r, pp = v.p[idx]; if (!pp || pp[14] == null) continue;
      { const c0 = V.CHARS[v.lu[k][r]]; const ps0 = c0 && ['will', 'tire', 'pushup'].find((id) => c0.traits.some((t) => t.id === id)); if (ps0) { // 저절로 켜지는 특성(누르는 버튼 아님): 고리가 다 차면 금색. 의지(남재현) 팀 체력 30%까지 · 타이어(마이크) 받은 공 속도 합 · 몸풀기(데이브) 푸시업 100개
        const x = cs ? cxs : mine ? Math.max(16, W * 0.025) + R0 : W - Math.max(16, W * 0.025) - R0, q0 = v.tst[k] / (v.tmx[k] || 100), pu = Math.max(0, pp[26] || 0) % 1000, on = ps0 === 'will' ? q0 < 0.3 : ps0 === 'tire' ? pp[27] >= 2 : pu >= 100, gv = on ? 1 : clamp(ps0 === 'will' ? (1 - q0) / 0.7 : ps0 === 'tire' ? pp[27] - 1 : pu / 100, 0, 1), col = on ? '#ffcf4a' : 'rgba(235,238,245,.85)';
        ctx.save(); ctx.fillStyle = on ? 'rgba(70,46,10,.85)' : 'rgba(18,20,30,.62)'; ctx.beginPath(); ctx.arc(x, y, R0, 0, TAU); ctx.fill();
        ctx.lineWidth = Math.max(2.5, R0 * 0.1); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(x, y, R0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = on ? `rgba(255,200,70,${0.7 + 0.3 * Math.sin(now / 140)})` : 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + TAU * gv); ctx.stroke();
        skillIcon(ctx, ps0, x, y, R0 * 0.92, col);
        const fz = Math.max(10, Math.round(R0 * 0.3)); ctx.font = `700 ${fz}px sans-serif`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; 
        skLabel(idx, (mine ? '' : c0.name + ' · ') + { will: '의지', tire: '타이어', pushup: '몸풀기' }[ps0] + (on ? ' ON' : ''), x, y + R0 + 4); ctx.restore(); y += yd * (R0 * 2 + 30); continue;
      } }
      if (pp[14] < 0) continue;
      const ch = V.CHARS[v.lu[k][r]], act = ch && (ch.active || (ch.id === 58 ? V.CHARS[V.NPC.sm_se].active : null)) /* 백시우: 홀로서기 카드로 혼자 각성할 때만 여기까지 옴 */; if (!act) continue;
      const tog = !!(V.SKILL_T && V.SKILL_T[act.id] && V.SKILL_T[act.id].toggle); // 켜고 끄는 스킬(해바라기)
      const armed = pp[33] === 2, on = pp[15] > 0, ready = !tog && !on && !armed && act.id !== 'awaken' && pp[14] >= (act.id === 'overdrive' ? 30 : 100), x = cs ? cxs : mine ? Math.max(16, W * 0.025) + R0 : W - Math.max(16, W * 0.025) - R0;
      if (mine) skBtn(r, ready || tog, x - R0, y - R0, R0 * 2, R0 * 2);
      const pulse = skillFx[idx] && now - skillFx[idx] < 900 ? 1 - (now - skillFx[idx]) / 900 : 0;
      ctx.save();
      ctx.fillStyle = on ? 'rgba(70,46,10,.85)' : 'rgba(18,20,30,.62)'; ctx.beginPath(); ctx.arc(x, y, R0, 0, TAU); ctx.fill();
      // 게이지 고리
      ctx.lineWidth = Math.max(2.5, R0 * 0.1); ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(x, y, R0, 0, TAU); ctx.stroke();
      const dur = V.btx(ch.id, 'dur', v.bt && v.bt[k] ? v.bt[k][r] || 0 : 0, (V.SKILL_T && V.SKILL_T[act.id] || { dur: 12 }).dur) || 1, gt = tog ? (on ? 1 : 0) : on ? Math.min(1, pp[15] / dur) : pp[14] / 100;
      const sm = skSm[idx] || (skSm[idx] = { g: gt, on }); if (sm.on !== on || Math.abs(sm.g - gt) > 0.15) { sm.g = gt; sm.on = on; } else sm.g += (gt - sm.g) * 0.25; // 고리가 부드럽게 줄고 참
      const gv = sm.g; // 발동 중엔 남은 시간만큼 고리
      ctx.strokeStyle = on || ready ? `rgba(255,200,70,${ready ? 0.7 + 0.3 * Math.sin(now / 140) : 1})` : 'rgba(255,255,255,.9)';
      ctx.beginPath(); ctx.arc(x, y, R0, -Math.PI / 2, -Math.PI / 2 + TAU * gv); ctx.stroke();
      if (pulse) { ctx.strokeStyle = `rgba(255,220,120,${pulse})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, R0 + (1 - pulse) * R0 * 0.8, 0, TAU); ctx.stroke(); }
      // 스킬마다 다른 문양(글자 없음)
      const col = on || ready || armed ? '#ffcf4a' : 'rgba(235,238,245,.85)';
      if (armed) { ctx.save(); ctx.setLineDash([R0 * 0.35, R0 * 0.25]); ctx.lineDashOffset = -now / 40; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = Math.max(2, R0 * 0.07); ctx.beginPath(); ctx.arc(x, y, R0 * 1.12, 0, TAU); ctx.stroke(); ctx.restore(); } // 대기 중: 도는 점선 고리
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, R0 * 0.07);
      skillIcon(ctx, act.id, x, y, R0 * 0.92, col);
      ctx.textAlign = 'center';
      ctx.font = `700 ${Math.max(10, Math.round(R0 * 0.3))}px sans-serif`; ctx.fillStyle = '#fff'; ctx.textBaseline = 'top';
      const lb = tog ? `${mine ? '' : (ch.nick || ch.name) + ' · '}${act.name} ${on ? 'ON' : 'OFF'}` : act.id === 'awaken' && (armed || on) ? `${mine ? '' : (ch.nick || ch.name) + ' · '}${on ? '각성 중' : '다음 서브 때 각성'}` : on ? `${act.name} · ${Math.ceil(pp[15])}초` : mine ? act.name : `${ch.nick || ch.name} · ${act.name}`;
      { let fz2 = Math.max(10, Math.round(R0 * 0.3)); const room = 2 * (Math.min(x, W - x) - 4); while (fz2 > 8 && ctx.measureText(lb).width > room) { fz2--; ctx.font = `700 ${fz2}px sans-serif`; } } // 긴 이름은 화면 밖으로 안 나가게 글자를 줄임
      skLabel(idx, lb, x, y + R0 + 4);
      ctx.restore();
      y += yd * (R0 * 2 + 30);
    }
    }
    for (let r = 0; r < 3; r++) if (!skShown[r]) skBtns[r].style.display = 'none';
  }
  // ===== 각성(한결 → 백시우) =====
  // 흰 번개 한 줄기: 꺾인 점들을 만들어 푸른 테두리 → 흰 심지 순서로 두 번 그음(shadowBlur는 느려서 쓰지 않음)
  function zap(x0, y0, x1, y1, w, al, seed, cols) { // cols: [테두리, 중간, 심지] 색을 주면 곁가지 없이 그 색으로
    const h = (n) => { const q = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453; return q - Math.floor(q); }, n = 5, dx = x1 - x0, dy = y1 - y0, P = [[x0, y0]];
    for (let i = 1; i < n; i++) { const u = (i + (h(i) - 0.5) * 0.8) / n, o = (i % 2 ? 1 : -1) * (0.03 + h(i + 9) * 0.13); P.push([x0 + dx * u - dy * o, y0 + dy * u + dx * o]); } P.push([x1, y1]);
    const j = P[2 + Math.floor(h(20) * 2)], sg = h(21) < 0.5 ? -1 : 1, bx = j[0] + dx * 0.16 - dy * 0.3 * sg, by = j[1] + dy * 0.16 + dx * 0.3 * sg; // 곁가지
    ctx.lineCap = 'round'; ctx.lineJoin = 'miter';
    for (const [c, z, k] of (cols ? [[cols[0], 4, 0.35], [cols[1], 2.2, 0.9], [cols[2], 1.1, 1]] : [['#a9cdf5', 3.6, 0.3], ['#eaf4ff', 2, 0.8], ['#ffffff', 1.1, 1]])) { ctx.strokeStyle = c; ctx.globalAlpha = al * k; ctx.lineWidth = Math.max(1.1, w) * z; ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); if (cols) continue; ctx.lineWidth *= 0.65; ctx.beginPath(); ctx.moveTo(j[0], j[1]); ctx.lineTo((j[0] + bx) / 2 + dy * 0.05 * sg, (j[1] + by) / 2 - dx * 0.05 * sg); ctx.lineTo(bx, by); ctx.stroke(); }
  }
  // 축전(이오리): 몸 둘레에 붉은 핑크색 전기가 모은 개수만큼 항상 보임(한 줄기 = 전기 하나). 모양만 계속 바뀌고, 천천히 몸을 돎
  const shockFx = []; // 감전된 시각(선수별)
  function voltAura(fx, fy, m, now, idx, n, cols) {
    const h = (q) => { const k = Math.sin(q * 91.37 + idx * 17.9) * 43758.5453; return k - Math.floor(k); }; ctx.save();
    for (let i = 0; i < n; i++) { const T = 110 + i * 17, k = Math.floor(now / T), sd = k * 5 + i * 31, a = now / 1500 + i / n * TAU, L = m * (0.52 + h(sd) * 0.16), b = a + Math.PI / 2 + (h(sd + 1) - 0.5) * 0.5, x = fx + Math.cos(a) * m * 0.5, y = fy - m * (1.0 + Math.sin(a) * 0.72);
      zap(x - Math.cos(b) * L * 0.5, y + Math.sin(b) * L * 0.5, x + Math.cos(b) * L * 0.5, y - Math.sin(b) * L * 0.5, m * 0.014, 0.88 + h(sd + 2) * 0.12, sd, cols || ['#ff1450', '#ff3d78', '#ffb0c8']); }
    ctx.restore();
  }
  function awakenAura(fx, fy, m, now, idx, front) { // 각성한 백시우: 몸 가까이에서 흰 번개가 가끔 파직
    const h = (n) => { const q = Math.sin(n * 91.37 + idx * 17.9) * 43758.5453; return q - Math.floor(q); }; ctx.save();
    if (!front) { const g = ctx.createRadialGradient(fx, fy - m * 0.95, m * 0.1, fx, fy - m * 0.95, m * 1.1); g.addColorStop(0, 'rgba(225,240,255,.34)'); g.addColorStop(0.6, 'rgba(170,210,255,.12)'); g.addColorStop(1, 'rgba(150,200,255,0)'); ctx.fillStyle = g; ctx.fillRect(fx - m * 1.15, fy - m * 2.1, m * 2.3, m * 2.3); }
    for (let i = front ? 0 : 3; i < (front ? 3 : 5); i++) { // 앞 3줄기, 뒤 2줄기. 저마다 다른 박자로 0.15초쯤 번쩍이고 쉼
      const T = 430 + i * 90, t = now + i * 173 + idx * 61, n = Math.floor(t / T), u = (t - n * T) / 150, sd = n * 7 + i * 31; if (u > 1 || h(sd) < 0.25) continue;
      const a = h(sd + 1) * TAU, cxz = fx + Math.cos(a) * m * 0.36, cyz = fy - m * (0.95 + Math.sin(a) * 0.72), b = a + (h(sd + 2) < 0.5 ? 1 : -1) * (1.2 + h(sd + 3) * 0.7), L = m * (0.32 + h(sd + 4) * 0.26) * (front ? 1 : 1.35);
      zap(cxz - Math.cos(b) * L * 0.5, cyz + Math.sin(b) * L * 0.5, cxz + Math.cos(b) * L * 0.5, cyz - Math.sin(b) * L * 0.5, m * 0.0085, (u < 0.25 ? 1 : u < 0.4 ? 0.35 : 1 - (u - 0.4) / 0.6), sd + (u < 0.4 ? 0 : 0.5)); }
    ctx.restore();
  }
  // 각성 컷신(경기는 멈춤): 한결이 부르고 → 백시우가 눈을 뜨고 → 빛이 터짐. 그림을 바꾸려면 awkFace()와 이 함수만 고치면 됨
  const awkCv = {}; let awkS = 0, awkEnd = 0;
  function awkFace(cid, awk) { const n = cid + (awk ? 'A' : ''); if (!awkCv[n]) { const c = awkCv[n] = document.createElement('canvas'); c.width = 420; c.height = 420; VB.drawPortrait(c, cid, { bust: true, team: 0, awk }); } return awkCv[n]; }
  function drawAwaken(v, dt) {
    if (awkEnd > 0) { awkEnd -= dt; ctx.fillStyle = `rgba(240,247,255,${clamp(awkEnd / 0.45, 0, 1)})`; ctx.fillRect(0, 0, W, H); }
    const A = v.awk; if (!A) return; const t = A[0], T = V.AWK_T, ez = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3), t2 = 1.0;
    if (awkS === 0) awkS = 1; if (awkS === 1 && t >= t2) { awkS = 2; SFX.fx('awaken', 0.9); } if (awkS === 2 && t >= T - 0.12) { awkS = 3; awkEnd = 0.45; SFX.fx('impact', 1); shake = Math.max(shake, 1); }
    ctx.save(); ctx.fillStyle = `rgba(6,5,12,${0.72 * ez(t / 0.25)})`; ctx.fillRect(0, 0, W, H);
    const h = H * 0.56 * ez(t / 0.22), cyb = H * 0.5, sl = H * 0.07, gold = t >= t2, fs = Math.min(W * 0.05, H * 0.1);
    ctx.beginPath(); ctx.moveTo(0, cyb - h / 2 + sl); ctx.lineTo(W, cyb - h / 2 - sl); ctx.lineTo(W, cyb + h / 2 - sl); ctx.lineTo(0, cyb + h / 2 + sl); ctx.closePath(); ctx.save(); ctx.clip();
    const bg = ctx.createLinearGradient(0, 0, W, 0); if (gold) { bg.addColorStop(0, '#0b0e13'); bg.addColorStop(0.55, '#1b2430'); bg.addColorStop(1, '#46566e'); } else { bg.addColorStop(0, '#4a78c0'); bg.addColorStop(0.5, '#1c2f58'); bg.addColorStop(1, '#0c1226'); } ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 34; i++) { const sp = 2.2 + (i % 5) * 0.7, u = (t * sp + i * 0.173) % 1, len = W * (0.12 + (i % 4) * 0.07), y = cyb - H * 0.32 + (i * 61 % 100) / 100 * H * 0.64, x = gold ? W * 1.2 - u * W * 1.5 : u * W * 1.5 - W * 0.3; ctx.fillStyle = `rgba(255,255,255,${0.1 + (i % 3) * 0.08})`; ctx.fillRect(x, y, len, 1 + (i % 3)); }
    const sz = H * 0.74, tx = (s1, x, y, size, col, al) => { ctx.font = `900 ${size}px sans-serif`; ctx.textAlign = al; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.16; ctx.strokeStyle = 'rgba(10,8,20,.85)'; ctx.strokeText(s1, x, y); ctx.fillStyle = col; ctx.fillText(s1, x, y); };
    if (!gold) { const k = ez((t - 0.1) / 0.3), out = clamp((t - t2 + 0.12) / 0.12, 0, 1); ctx.globalAlpha = k * (1 - out); ctx.drawImage(awkFace(v.lu[A[1] < 3 ? 0 : 1][A[1] % 3]), W * 0.06 - (1 - k) * W * 0.3 + t * W * 0.02, cyb + h / 2 - sz + H * 0.03, sz, sz); if (t > 0.3) tx(A[1] === A[2] ? '“떨어지기 전까진, 안 끝났어.”' /* 혼자 각성 */ : '“시우! 아직 안 떨어졌어!”', W * 0.92, cyb + H * 0.02, fs, '#fff', 'right'); }
    else { const u = t - t2, k = ez(u / 0.28), z = sz * (1.12 + u * 0.1), x = W * 0.58 + (1 - k) * W * 0.4 - (z - sz) / 2, y = cyb + h / 2 - z + H * 0.15;
      ctx.globalCompositeOperation = 'lighter'; const gx = x + z * 0.5, gy = y + z * 0.5, rg = ctx.createRadialGradient(gx, gy, z * 0.05, gx, gy, z * 0.75); rg.addColorStop(0, 'rgba(225,240,255,.6)'); rg.addColorStop(1, 'rgba(120,180,255,0)'); ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + u * 0.5, r0 = z * 0.36, r1 = z * (0.7 + 0.25 * Math.sin(i * 7 + t * 20)); ctx.strokeStyle = `rgba(210,232,255,${0.22 * k})`; ctx.lineWidth = 2 + (i % 3) * 2; ctx.beginPath(); ctx.moveTo(gx + Math.cos(a) * r0, gy + Math.sin(a) * r0); ctx.lineTo(gx + Math.cos(a) * r1, gy + Math.sin(a) * r1); ctx.stroke(); }
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 22; i++) { const a = i * 2.4, d = z * (0.3 + (i * 37 % 10) / 14) * (0.55 + 0.6 * ez(u / 0.5)) + u * z * 0.06, px = gx + Math.cos(a) * d * 1.35, py = gy + Math.sin(a) * d * 0.8, r0 = H * (0.012 + (i * 53 % 7) * 0.0045); ctx.save(); ctx.translate(px, py); ctx.rotate(i + u * (i % 2 ? 1.2 : -1)); ctx.fillStyle = `rgba(222,236,252,${(0.3 + (i % 3) * 0.25) * k})`; ctx.beginPath(); ctx.moveTo(-r0, -r0 * 0.7); ctx.lineTo(r0 * 0.9, -r0); ctx.lineTo(r0 * 0.6, r0 * 0.8); ctx.lineTo(-r0 * 0.5, r0); ctx.closePath(); ctx.fill(); ctx.restore(); } // 깨진 유리 조각
      const f = awkFace(v.lu[A[2] < 3 ? 0 : 1][A[2] % 3], true); if (u < 0.32) { ctx.save(); ctx.filter = 'brightness(0)'; ctx.drawImage(f, x, y, z, z); ctx.restore(); } else { ctx.drawImage(f, x, y, z, z); if (u < 0.55) { ctx.save(); ctx.filter = 'brightness(3)'; ctx.globalAlpha = 1 - (u - 0.32) / 0.23; ctx.drawImage(f, x, y, z, z); ctx.restore(); } } // 그림자 → 번쩍 → 모습이 드러남
      const q = ez((u - 0.3) / 0.25); if (q > 0) { ctx.globalAlpha = q; tx('각성', W * 0.08 + (1 - q) * W * 0.08, cyb - H * 0.02, fs * 2.3 * (1.35 - 0.35 * q), '#ffffff', 'left'); tx('백시우', W * 0.085, cyb + H * 0.16, fs * 0.8, '#e2bd68', 'left'); }
      if (u > 0.32) for (let i = 0; i < 3; i++) { const n = Math.floor((t * 1000 + i * 70) / 210), p = ((t * 1000 + i * 70) % 210) / 130, q2 = (o) => { const w = Math.sin(n * 91.3 + i * 17.7 + o * 47.1) * 43758.5; return w - Math.floor(w); }; if (p < 1) { const a = q2(1) * TAU, x0 = gx + Math.cos(a) * z * 0.3, y0 = gy + Math.sin(a) * z * 0.26; ctx.save(); zap(x0, y0, x0 + (q2(2) - 0.5) * z * 0.5, y0 + (q2(3) - 0.5) * z * 0.5, H * 0.004, 1 - p * 0.7, n + i); ctx.restore(); } } }
    ctx.restore(); ctx.strokeStyle = gold ? '#e2bd68' : '#a8c8ff'; ctx.lineWidth = Math.max(2, H * 0.008); ctx.beginPath(); ctx.moveTo(0, cyb - h / 2 + sl); ctx.lineTo(W, cyb - h / 2 - sl); ctx.moveTo(0, cyb + h / 2 + sl); ctx.lineTo(W, cyb + h / 2 - sl); ctx.stroke(); ctx.restore();
  }
  // 스킬 발동 대사(원작처럼 왼쪽 위에 얼굴 + 한마디)
  const LINES = { absdef: ['여긴 한 개도 못 지나가.', '벽을 넘어 보시든가.'], hunt: ['사냥 시작이다.', '이제 못 도망가.'], fullmoon: ['달이 떴네요. 천천히 해요.', '오늘 밤은 좀 가볍죠?'], heavy: ['몸이 무거울 거다.', '내려와라.'], windless: ['바람이 멎었네요.', '조용히 해 주세요.'], ground: ['쿠와바라, 쿠와바라.', '전부 땅으로 흘려보낼게.'], fury: ['이제부터 진짜다!', '끝까지 때려 줄게.'], cheer: ['다들 힘내! 아직 안 끝났어!', '숨 고르고, 다시 가자!'], second: ['집중해. 한 공도 놓치지 마.', '흐름은 우리 거야.'] };
  let talkNow = null; const faceCv = {};
  function talk(idx, sk) {
    const vv = view; if (!vv || !vv.lu || idx == null) return;
    const team = idx < 3 ? 0 : 1, cid = vv.lu[team][idx % 3], L = LINES[sk] || ['간다!'];
    talkNow = { cid, team, line: L[Math.floor(Math.random() * L.length)], t0: performance.now(), mine: team === (mySide < 0 ? 0 : 1) };
  }
  // 서사라 돌풍 대시: 화면 가장자리에 유리 파편(큰 것·작은 것 섞어서)이 튀어나왔다가 바깥으로 밀려나며 사라짐
  let glassFx = null, glassDone = false; // glassDone: 이번 돌풍에서 앞 대시 때 이미 파편이 나왔는지
  function glassUp(k) {
    if (mode === 'menu') return;
    const R = Math.random, L = [], per = 2 * (W + H), at = (u) => { let d = ((u % 1) + 1) % 1 * per; return d < W ? [d, 0] : (d -= W) < H ? [W, d] : (d -= H) < W ? [W - d, H] : [0, H - (d - W)]; };
    const add = (u, rr, dep) => { // u: 화면 둘레에서의 자리, rr: 크기, dep: 안쪽으로 들어온 깊이
      const [ex, ey] = at(u), a = Math.atan2(H / 2 - ey, W / 2 - ex) + (R() - 0.5) * 0.9, n = 3 + (R() * 2.4 | 0), P = [[rr * (1 + R() * 0.55), 0]]; // 뾰족한 끝이 안쪽을 봄
      for (let i = 1; i < n; i++) { const b = Math.PI * (0.42 + 1.16 * (i - 1) / Math.max(1, n - 2)) + (R() - 0.5) * 0.4, q = rr * (0.45 + R() * 0.5); P.push([Math.cos(b) * q, Math.sin(b) * q]); }
      L.push({ x: ex + Math.cos(a) * dep, y: ey + Math.sin(a) * dep, a, P, r: rr, w: (R() - 0.5) * 0.7, v: 0.6 + R() * 0.8, d: R() * 0.05, g: R(), cut: 0.25 + R() * 0.5 });
    };
    for (let i = 0; i < 11; i++) add((i + R() * 0.8) / 11, H * (0.085 + R() * 0.085) * k, H * 0.02 * R()); // 큼지막한 조각
    for (const c of [0, W / per, (W + H) / per, (2 * W + H) / per]) add(c + (R() - 0.5) * 0.03, H * (0.15 + R() * 0.06) * k, H * 0.02); // 네 모서리는 더 크게
    for (let i = 0; i < 24; i++) add(R(), H * (0.014 + R() * 0.032), H * (0.05 + R() * 0.13) * k); // 작은 조각
    glassFx = { t0: performance.now(), L };
  }
  function drawGlass() {
    if (!glassFx) return; const t = (performance.now() - glassFx.t0) / 1000, T = 0.75; if (t > T) { glassFx = null; return; }
    ctx.save(); ctx.lineJoin = 'round';
    for (const q of glassFx.L) {
      const u = clamp((t - q.d * 0.5) / 0.07, 0, 1), out = clamp((t - 0.16) / (T - 0.16), 0, 1), al = u * (1 - out * out); if (al <= 0.01) continue;
      const sl = H * 0.2 * out * out * q.v, z = 0.7 + 0.3 * u; ctx.save(); ctx.globalAlpha = al; ctx.translate(q.x - Math.cos(q.a) * sl, q.y - Math.sin(q.a) * sl); ctx.rotate(q.a + q.w * out); ctx.scale(z, z);
      const P = q.P, path = () => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); };
      const big = q.r > H * 0.06, th = Math.max(1.5, q.r * 0.07); ctx.save(); ctx.translate(th * 0.7, th); path(); ctx.fillStyle = 'rgba(6,8,20,.3)'; ctx.fill(); ctx.restore(); // 두께(뒤쪽 어두운 면)
      const g = ctx.createLinearGradient(-q.r * 0.7, -q.r * 0.6, q.r, q.r * 0.7); g.addColorStop(0, 'rgba(96,108,146,.3)'); g.addColorStop(q.cut, q.g < 0.35 ? 'rgba(44,30,72,.2)' : 'rgba(22,30,56,.18)'); g.addColorStop(1, 'rgba(70,82,120,.26)'); path(); ctx.fillStyle = g; ctx.fill();
      if (big) { ctx.save(); path(); ctx.clip(); ctx.fillStyle = 'rgba(190,204,240,.09)'; const h = q.r * (q.g - 0.5) * 0.8; ctx.beginPath(); ctx.moveTo(-q.r, h - q.r * 0.3); ctx.lineTo(q.r * 1.6, h + q.r * 0.15); ctx.lineTo(q.r * 1.6, h + q.r * 0.3); ctx.lineTo(-q.r, h); ctx.fill(); ctx.restore(); // 빛 줄기
        ctx.strokeStyle = 'rgba(170,186,226,.18)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(-q.r * 0.25, q.r * (q.g - 0.5) * 0.5); ctx.lineTo(P[P.length - 1][0], P[P.length - 1][1]); ctx.stroke(); } // 꺾인 면
      path(); ctx.strokeStyle = 'rgba(176,192,232,.4)'; ctx.lineWidth = big ? 1.3 : 0.9; ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }
  function drawTalk() {
    if (!talkNow) return;
    const el = (performance.now() - talkNow.t0) / 1000; if (el > 2.8) { talkNow = null; return; }
    const a = Math.min(1, el / 0.15, (2.8 - el) / 0.3), fw = Math.max(54, Math.min(80, H * 0.085)), x0 = 14, y0 = hudTop + 52;
    let fc = faceCv[talkNow.cid];
    if (!fc && window.VB && VB.drawPortrait) { fc = faceCv[talkNow.cid] = document.createElement('canvas'); fc.width = 120; fc.height = 120; VB.drawPortrait(fc, talkNow.cid, { bust: true, team: 0 }); }
    ctx.save(); ctx.globalAlpha = a; ctx.translate((1 - Math.min(1, el / 0.15)) * -30, 0);
    ctx.font = `700 ${Math.max(12, fw * 0.2)}px sans-serif`;
    const tw = ctx.measureText(talkNow.line).width + 40, accent = talkNow.mine ? '#e0457a' : '#8a8fa8';
    // 대사 띠(비스듬)
    ctx.fillStyle = 'rgba(14,14,20,.85)'; ctx.beginPath(); ctx.moveTo(x0 + fw * 0.6, y0 + fw * 0.4); ctx.lineTo(x0 + fw + tw, y0 + fw * 0.4); ctx.lineTo(x0 + fw + tw - 12, y0 + fw * 0.9); ctx.lineTo(x0 + fw * 0.6, y0 + fw * 0.9); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(x0 + fw * 0.6, y0 + fw * 0.88, tw + fw * 0.3, 2.5);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(talkNow.line, x0 + fw + 14, y0 + fw * 0.65);
    // 얼굴 칸(기울어진 사각형)
    ctx.save(); ctx.translate(x0 + fw / 2, y0 + fw / 2); ctx.rotate(-0.06);
    ctx.fillStyle = '#20202c'; ctx.fillRect(-fw / 2, -fw / 2, fw, fw);
    if (fc) ctx.drawImage(fc, -fw / 2, -fw / 2, fw, fw);
    ctx.strokeStyle = accent; ctx.lineWidth = 3; ctx.strokeRect(-fw / 2, -fw / 2, fw, fw);
    ctx.restore(); ctx.restore();
  }
  function drawHudBase(v) {
    // 원작처럼 얇은 점수 띠: 가운데 노란 육각 VS, 양쪽 팀 이름, 아래 작은 점수 칸, 띠 아래 스태미나 선
    const L = mySide === 1 ? 1 : 0, Rt = 1 - L;
    const half = Math.min(W * 0.27, 300), bh = 22, y0 = 8 + hudTop, sl = 14; // 상태바 아래로
    ctx.textBaseline = 'middle';
    for (const [k, dir] of [[L, -1], [Rt, 1]]) {
      const xIn = cx + dir * 26, xOut = cx + dir * half;
      ctx.beginPath();
      ctx.moveTo(xIn, y0); ctx.lineTo(xOut + dir * sl, y0); ctx.lineTo(xOut, y0 + bh); ctx.lineTo(xIn, y0 + bh); ctx.closePath();
      const g = ctx.createLinearGradient(0, y0, 0, y0 + bh); g.addColorStop(0, 'rgba(28,28,36,.9)'); g.addColorStop(1, 'rgba(8,8,12,.9)');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 1; ctx.stroke();
      // 팀 이름
      ctx.font = '700 11px sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = dir < 0 ? 'right' : 'left';
      ctx.fillText(v.tn[k], cx + dir * 40, y0 + bh / 2 + 0.5);
      // 점수 칸
      const bx = cx + dir * 30 - (dir < 0 ? 26 : 0);
      ctx.fillStyle = 'rgba(10,10,14,.9)'; ctx.fillRect(bx, y0 + bh + 5, 26, 16);
      ctx.font = '800 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
      ctx.fillText(v.sc[k], bx + 13, y0 + bh + 13.5);
      // 터치 수(작게)
      ctx.font = '600 9px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillText(`터치 ${v.tc[k]}`, bx + 13 + dir * 34, y0 + bh + 13.5);
    }
    // 가운데 육각형
    const hw = 24, hh = 17, hy = y0 + bh / 2 + 3;
    ctx.beginPath();
    ctx.moveTo(cx - hw, hy); ctx.lineTo(cx - hw / 2, hy - hh); ctx.lineTo(cx + hw / 2, hy - hh); ctx.lineTo(cx + hw, hy); ctx.lineTo(cx + hw / 2, hy + hh); ctx.lineTo(cx - hw / 2, hy + hh); ctx.closePath();
    const yg = ctx.createLinearGradient(0, hy - hh, 0, hy + hh); yg.addColorStop(0, '#ffe25a'); yg.addColorStop(1, '#e8a90c');
    ctx.fillStyle = yg; ctx.fill();
    ctx.fillStyle = '#1a1206'; ctx.font = 'italic 900 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('VS', cx, hy + 3);
    ctx.font = '800 8px sans-serif'; { const w0 = (v && v.win) || V.C.WIN || 12, lo = v && v.sc ? Math.min(v.sc[0], v.sc[1]) : 0; if (w0 < 999) ctx.fillText(String(Math.max(w0, lo >= w0 - 1 ? lo + 2 : 0)), cx, hy - hh + 6); } // 목표 점수. 듀스면 이기는 데 필요한 점수(낮은 쪽 + 2)
    // 서브권: 작은 공 표시
    const servLeft = (v.ss === -1) === (L === 0);
    const bxS = servLeft ? cx - half + 6 : cx + half - 6;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bxS, y0 + bh / 2, 5, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#2a63d6'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(bxS, y0 + bh / 2, 5, 0.3, 2.2); ctx.stroke();
  }
  function drawHud(v) {
    const L = mySide === 1 ? 1 : 0, Rt = 1 - L, half = Math.min(W * 0.27, 300), bh = 22, y0 = 8 + hudTop;
    bakeL('hud', `${v.tn}|${v.sc}|${v.tc}|${v.ss}|${v.win}|${L}|${W}`, cx - half - 18, y0 - 6, half * 2 + 36, bh + 32, () => drawHudBase(v)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; // 이름·점수: 바뀔 때만 다시 그림
    for (const [k, dir] of [[L, -1], [Rt, 1]]) {
      // 스태미나 선(띠 아래)
      if (v.tst) {
        const stv = Math.min(1, v.tst[k] / ((v.tmx && v.tmx[k]) || 100)), w = half - 30, x = dir < 0 ? cx - 26 - w : cx + 26;
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x, y0 + bh + 1, w, 3);
        ctx.fillStyle = stv > 0.3 ? (dir < 0 ? '#ffd84a' : '#e8405e') : '#ff4f4f';
        if (dir < 0) ctx.fillRect(x + w * (1 - stv), y0 + bh + 1, w * stv, 3); else ctx.fillRect(x, y0 + bh + 1, w * stv, 3);
      }
    }
  }
  function centerText(text, size, col, yy) {
    ctx.font = `italic 900 ${size}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = size / 6; ctx.strokeStyle = 'rgba(0,0,0,.6)';
    ctx.strokeText(text, cx, yy); ctx.fillStyle = col; ctx.fillText(text, cx, yy);
  }

  // 버튼 아이콘(원작처럼 선수 실루엣): 머리 원 + 굵은 몸통·팔다리
  const SIL = {
    slide: '<circle cx="40" cy="12" r="4.2"/><path class="t" d="M35 15 L21 19"/><path d="M36 15 L46 21 M33 16 L41 24 M21 19 L10 18 L3 21 M21 19 L11 25 L4 29"/>',
    recv: '<circle cx="24" cy="7" r="4.4"/><path class="t" d="M24 12 L22 23"/><path d="M23 15 L31 24 L34 25 M23 15 L29 25 L32 27 M22 23 L14 29 L17 38 M22 23 L30 30 L28 38"/>',
    jump: '<circle cx="21" cy="9" r="4.4"/><path class="t" d="M21 14 L24 25"/><path d="M22 17 L32 6 L36 3 M22 17 L13 14 L10 18 M24 25 L17 31 L21 39 M24 25 L32 28 L33 36"/>',
    block: '<circle cx="24" cy="10" r="4.4"/><path class="t" d="M24 15 L24 27"/><path d="M23 17 L20 6 L20 1 M25 17 L28 6 L28 1 M24 27 L20 34 L20 43 M24 27 L28 34 L28 43"/>',
    spike: '<circle cx="20" cy="11" r="4.4"/><path class="t" d="M20 16 L23 27"/><path d="M21 19 L30 10 L34 4 M21 19 L14 24 L12 30 M23 27 L18 34 L22 42 M23 27 L30 31 L30 39"/>',
    feint: '<circle cx="22" cy="10" r="4.4"/><path class="t" d="M22 15 L23 27"/><path d="M22 18 L26 8 L27 2 M22 18 L16 24 L15 30 M23 27 L19 35 L20 43 M23 27 L28 34 L28 42"/>',
    serve0: '<circle cx="24" cy="8" r="4.4"/><path class="t" d="M24 13 L24 26"/><path d="M24 16 L30 9 L33 3 M24 16 L15 18 L10 15 M24 26 L19 34 L18 43 M24 26 L29 34 L31 43"/>',
    serve1: '<circle cx="21" cy="9" r="4.4"/><path class="t" d="M21 14 L23 26"/><path d="M22 17 L29 8 L31 2 M22 17 L14 18 L11 14 M23 26 L17 32 L19 39 M23 26 L30 31 L29 38"/>',
    serve2: '<circle cx="24" cy="8" r="4.4"/><path class="t" d="M24 13 L24 26"/><path d="M24 16 L28 6 L30 1 M24 16 L18 22 L16 27 M24 26 L20 34 L20 43 M24 26 L29 34 L30 43"/>',
    cancel: '<circle cx="24" cy="9" r="4.4"/><path class="t" d="M24 14 L24 26"/><path d="M24 17 L17 23 L19 28 M24 17 L31 23 L29 28 M24 26 L18 32 L21 40 M24 26 L30 32 L27 40"/>',
  };
  const BTN_ICON = { '슬라이드': 'slide', '리시브': 'recv', '점프': 'jump', '토스': 'jump', '블로킹': 'block', '스파이크': 'spike', '서브': 'spike', '페인트': 'feint', '취소': 'cancel', '속공': 'jump', '속공 대기': 'jump', '기본 서브': 'serve0', '스파이크 서브': 'serve1', '플로터 서브': 'serve2' };
  function setBtn(id, label, show = true) {
    const el = $(id);
    el.style.visibility = show ? 'visible' : 'hidden';
    if (el.dataset.lb === label) return;
    el.dataset.lb = label;
    el.querySelector('.lb').textContent = label;
    el.querySelector('.ic').innerHTML = SIL[BTN_ICON[label] || 'jump'];
  }
  function updateButtons(v) {
    const k = mySide < 0 ? 0 : 1;
    const pIdx = k * 3 + (v.hu && v.hu[k] >= 0 ? v.hu[k] : 0);
    const serving = v.st === 'serve' && v.srv === pIdx;
    const p = v.p[pIdx];
    const sideP = Math.sign(p[0]) || 1, bl = v.st === 'rally' && v.b[0] * sideP > 0.2 && v.b[1] < C.NET_H + 0.4 && (v.ls === sideP || v.b[4] < 0);
    const near = Math.abs(p[0]) < C.NEAR_NET && p[1] < 0.01 && !bl && !(v.st === 'rally' && v.b[5] & 64 && v.ls === -sideP); // 상대 서브가 오는 중엔 블로킹 불가
    const inAir = p[2] === 'air' && !p[3] && !p[7];
    const quickWin = v.st === 'rally' && v.ls === mySide && v.tc[k] === 1 && v.sf && v.sf[k] < 0 && p[2] === 'run';
    if (kbUI) { const h = serving && v.sst === 0 && !(v.svn >= 0) ? `${keyTx('s')} 기본 서브 · ${keyTx('v')} 스파이크 서브 · ${keyTx('j')} 플로터 서브` : hintTx; if ($('hint').textContent !== h) $('hint').textContent = h; } // 버튼 대신 키 안내
    // 원작처럼 상황마다 버튼이 바뀜: 서브 직전엔 서브 종류 3개, 공중에선 페인트·스파이크 2개
    if (serving && v.sst === 0 && !(v.svn >= 0)) { setBtn('bSlide', '기본 서브'); setBtn('bRecv', '스파이크 서브'); setBtn('bJump', '플로터 서브'); return; }
    if (serving && v.sst === 0 && v.svn === 2) { setBtn('bSlide', '기본 서브', false); setBtn('bRecv', '스파이크 서브'); setBtn('bJump', '플로터 서브', false); return; } // 토스 충전 중: 누르고 있는 버튼은 그대로 둠
    if (serving) {
      const sv = v.svn >= 0 ? v.svn : 2;
      setBtn('bSlide', '슬라이드', false); setBtn('bRecv', '리시브', false);
      setBtn('bJump', sv === 0 || inAir ? '서브' : '점프'); return;
    }
    if (inAir) { setBtn('bSlide', '취소', false); setBtn('bRecv', '페인트'); setBtn('bJump', '스파이크'); return; }
    setBtn('bSlide', '슬라이드');
    setBtn('bRecv', (p[2] === 'blockCharge' || (near && p[2] === 'run')) ? '블로킹' : '리시브');
    setBtn('bJump', quickWin ? (p[10] ? '속공 대기' : '속공') : '점프');
  }

  // ---------- 렌더 ----------
  let lastFrame = performance.now();
  let frozenNow = 0, slowMs = 16, slowN = 0;
  function render(now) {
    const gap = now - lastFrame, dt0 = Math.min(0.05, gap / 1000); lastFrame = now;
    if (mode !== 'menu' && !slowPc && dpr > (window.devicePixelRatio || 1) && gap < 500) { slowMs += (gap - slowMs) * 0.02; if (++slowN > 240 && slowMs > 26) { slowPc = true; resize(); } } // 2배로 그리기에 느린 PC(약 38프레임 아래가 계속되면): 원래 배율로
    const frz = paused && mode !== 'online'; // 일시정지: 선수 동작·머리카락 흔들림까지 멈춤
    if (frz) now = frozenNow; else frozenNow = now;
    const dt = frz ? 0 : dt0;
    if (!view) return;
    let v = view;
    // 보간: 로컬은 시뮬 사이(acc/DT), 온라인은 서버 틱 시각 기준 버퍼(약 60ms 지연)로 부드럽게
    let A = null, B = null, a = 0;
    if (mode === 'online' && nb && !lostShown && now - lastMsgAt > 6000 && $('over').style.display === 'none') { // 서버 응답 없음: 몰수패
      lostShown = true;
      $('overTitle').textContent = '연결 끊김 — 몰수패'; $('overScore').textContent = '서버와 6초 넘게 연결되지 않았습니다';
      $('over').style.display = 'flex'; $('npz').classList.remove('on');
      closeRtc(); if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    }
    if (mode === 'online' && nb) {
      if (now - pingT > (now - connAt < 3000 ? 200 : 1000) && ws && ws.readyState === 1) { pingT = now; fastSend(JSON.stringify({ t: 'ping', c: now })); }
      const r = netTick(now, Math.min(100, now - (lastFrameAt || now)));
      if (r) { A = r.A; B = r.B; a = r.a; v = a < 0.5 ? A : B; view = B; waitFriend = !!B.wait; }
    } else if (mode === 'online' && snapBuf.length > 1) {
      // 화면 시계: 실제 시간대로 흐르되 목표 시각 쪽으로 아주 조금씩만 당겨 맞춤(갑자기 튀지 않게)
      const target = (now - tBase) / TK - delayTk, fdt = Math.min(100, now - (lastFrameAt || now)) / TK;
      // 화면 시계를 늘였다 줄였다(랠리 중 ±10%, 쉬는 시간엔 ±30%)해서 버퍼를 맞춤 — 툭 건너뛰지 않게
      const Sl = snapBuf[snapBuf.length - 1], rallyNow = Sl.st === 'rally' || (Sl.st === 'serve' && Sl.sst >= 1), dev = rallyNow ? 0.1 : 0.3;
      if (renderTk == null || Math.abs(target - renderTk) > 20) renderTk = target;
      else {
        let spd = 1 + clamp((target - renderTk) * 0.08, -dev, dev);
        const lead = Sl.tk - renderTk; // 받아 둔 데이터가 화면보다 몇 틱 앞서 있나
        if (lead < 1) spd = Math.min(spd, 1 - 0.15 * clamp(1 - lead, 0, 1)); // 데이터가 바닥나면 살짝 느리게 돌려 기다림
        if (lead <= 0) spd = 0; // 받은 데이터 끝: 멈춰서 기다림(없는 미래는 그리지 않음)
        renderTk += fdt * spd;
      }
      const rt = renderTk;
      while (evQ.length && evQ[0][0] <= rt) handleEvents(evQ.shift()[1]); // 효과·소리도 화면 시각에 맞춰
      let i = snapBuf.length - 1;
      while (i > 0 && snapBuf[i - 1].tk > rt) i--;
      if (i > 0) {
        A = snapBuf[i - 1]; B = snapBuf[i];
        const span = Math.max(1, B.tk - A.tk);
        a = clamp((rt - A.tk) / span, 0, 1); // 받은 데이터 사이만 보간(예측 없음)
        v = a < 0.5 ? A : B;
      }
    } else if ((mode === 'cpu' || mode === 'menu') && prevView && prevView !== view) {
      A = prevView; B = view; a = clamp(acc / DT, 0, 1); viewA = a;
    }
    if (A && B && A !== B) {
      const L = (x, y) => (Math.abs(y - x) > 2.5 ? y : lerp(x, y, a));
      v = Object.assign({}, v, {
        b: [L(A.b[0], B.b[0]), Math.max(0.1, L(A.b[1], B.b[1]))].concat(B.b.slice(2)),
        p: B.p.map((p, i) => { const q = A.p[i]; return [L(q[0], p[0]), Math.max(0, L(q[1], p[1]))].concat((a < 0.5 ? q : p).slice(2)); }),
      });
    }
    // 내 선수는 지연 없이: 가장 최근 서버 위치 + 왕복 시간(RTT) 동안 내가 누른 방향만큼 미리 이동
    if (mode === 'online' && snapBuf.length && mySide !== 0) {
      // 처음 3초는 0.2초마다 재서 바로 안정된 값으로
      if (now - pingT > (now - connAt < 3000 ? 200 : 1000) && ws && ws.readyState === 1) { pingT = now; fastSend(JSON.stringify({ t: 'ping', c: now })); }
      const S = snapBuf[snapBuf.length - 1], kk = mySide < 0 ? 0 : 1, hr = S.hu ? S.hu[kk] : -1;
      if (hr >= 0) {
        const idx = kk * 3 + hr, sp = S.p[idx], st = sp[2];
        let x = sp[0];
        const cidO = S.lu ? S.lu[kk][hr] : -1;
        if (st === 'run' && Math.abs(sp[8]) > 0.3) ownSpd[cidO] = Math.max(ownSpd[cidO] || 0, Math.abs(sp[8])); // 이 선수의 실제 달리기 속도를 배움(능력치마다 다름)
        const spdBase = (ownSpd[cidO] || V.ROLES[hr].speed * 1.4) * C.SPEED;
        if (st === 'run' || st === 'recv') {
          const spd = spdBase * (st === 'recv' ? 0.6 : 1);
          // 이 스냅샷이 서버에서 만들어진 시각 기준으로, 그 이후 내가 누른 입력만 더함(도착 흔들림 영향 제거)
          const t0 = Math.max(now - 450, tBase + S.tk * TK - rttMin);
          let acc2 = 0;
          for (let j = 0; j < dirLog.length; j++) {
            const a0 = Math.max(t0, dirLog[j][0]), a1 = j + 1 < dirLog.length ? dirLog[j + 1][0] : now;
            if (a1 > a0) acc2 += dirLog[j][1] * (a1 - a0) / 1000;
          }
          x += acc2 * spd;
          x = mySide < 0 ? clamp(x, -C.LIMIT, -0.3) : clamp(x, 0.3, C.LIMIT);
          if (S.st === 'serve' && S.srv === idx) x = sp[0];
        }
        // 동작 예측: 슬라이딩은 위치까지 앞당김
        let stP = st, spkP = sp[4], sdirP = sp[6];
        if (actPred) {
          const eR = (now - actPred.t0) / 1000, e = eR * C.SPEED, lagS = Math.min(0.25, Math.max(0, rttMin) / 1000) * C.SPEED, k2 = actPred.k;
          if (k2 === 'slide') {
            if ((st === 'run' || st === 'recv') && eR < 0.12 + rttMin / 1000) { stP = 'slide'; sdirP = actPred.d; x = actPred.x0 + actPred.d * slideDisp(e); }
            else if ((st === 'slide' || st === 'down') && e < SLIDE_T + lagS + 0.1) { stP = st; x = sp[0] + actPred.d * (slideDisp(e) - slideDisp(e - lagS)); if (st === 'slide' && e > SLIDE_T) stP = 'down'; }
            else actPred = null;
            if (actPred) x = mySide < 0 ? clamp(x, -C.LIMIT, -0.3) : clamp(x, 0.3, C.LIMIT);
          } else if (k2 === 'swing') { if (st === 'air' && !sp[4] && !sp[7] && eR < 0.12 + rttMin / 1000) spkP = 1; else actPred = null; }
          else if (k2 === 'recv') { if (st === 'run' && eR < 0.12 + rttMin / 1000) stP = 'recv'; else actPred = null; }
          else if (k2 === 'block') { if (st === 'run' && eR < 0.12 + rttMin / 1000) stP = 'blockCharge'; else actPred = null; }
        }
        // 남은 오차는 부드럽게 흡수
        // 달리는 중엔 내 화면에서 직접 움직이고(패킷 올 때마다 툭툭 맞추지 않게), 서버 쪽 위치로는 천천히만 끌려감
        const fd = Math.min(0.1, (now - (lastFrameAt || now)) / 1000);
        if (ownX == null || Math.abs(x - ownX) > 1.2 || !(st === 'run' || st === 'recv') || (actPred && actPred.k === 'slide')) ownX = x;
        else {
          const wi2 = worldInput(), d2 = (wi2.r ? 1 : 0) - (wi2.l ? 1 : 0);
          ownX += d2 * spdBase * (st === 'recv' ? 0.6 : 1) * fd;
          ownX += (x - ownX) * Math.min(1, fd * 4);
          ownX = mySide < 0 ? clamp(ownX, -C.LIMIT, -0.3) : clamp(ownX, 0.3, C.LIMIT);
        }
        // 높이: 점프 예측
        let y = sp[1];
        const cid = S.lu ? S.lu[kk][hr] : -1, G = C.G * (cid >= 0 && V.CHARS[cid] && V.CHARS[cid].traits.some((t) => t.id === 'helios') ? V.HELIOS.g : 1), sk = C.SPEED, tau = Math.min(0.25, Math.max(0, rttMin) / 1000) * sk; // 서버보다 앞서야 하는 시간(게임 시간) // G: 저중력(루카스) 반영
        if (st === 'air' && y > 0.05) ownJumpH[cid] = Math.max(ownJumpH[cid] || 0, y); // 이 선수의 실제 점프 높이를 배워 둠
        if (jumpPred) {
          const e = (now - jumpPred.t0) / 1000 * sk;
          if (st === 'air') { // 서버도 점프함: 서버 위치를 왕복 시간만큼 앞당김
            const A2 = snapBuf.length > 1 ? snapBuf[snapBuf.length - 2] : null, py = A2 ? A2.p[idx][1] : y, dtk = A2 ? Math.max(1, S.tk - A2.tk) * TK / 1000 * sk : 1;
            const vy0 = (y - py) / dtk, ta = Math.min(0.4 * sk, tau + Math.max(0, now - (tBase + S.tk * TK)) / 1000 * sk); // 패킷이 늦게 와도 매 프레임 이어지게: 이 스냅샷 이후 흐른 시간까지 더함
            const vy = vy0 - G * dtk * 0.5; // 두 스냅샷 사이 평균 속도 → 최신 스냅샷 시점 속도
            y = Math.max(0, y + vy * ta - 0.5 * G * ta * ta);
            if (sp[1] < 0.02 && vy < 0) jumpPred = null;
          } else if (st === 'run' && e < tau + 0.25 * sk) { const v0 = Math.sqrt(2 * G * jumpPred.H); y = Math.max(0, v0 * e - 0.5 * G * e * e); }
          else if (st !== 'air') jumpPred = null; // 서버가 점프를 안 받아 줌(또는 끝남): 원래대로
        }
        if (ownY == null || !jumpPred) ownY = y; else ownY += (y - ownY) * Math.min(1, (now - (lastFrameAt || now)) / 1000 * 25);
        if (jumpPred && st === 'run' && ownY > 0.02) stP = 'air'; // 점프 예측 중: 공중 자세
        const pq = [ownX, ownY].concat(sp.slice(2)); pq[2] = stP; pq[4] = spkP; pq[6] = sdirP;
        const pp = v.p.slice(); pp[idx] = pq; v = Object.assign({}, v, { p: pp });
      }
    }
    // 카메라: 공을 따라가되 코트 밖은 덜 보이게
    // 카메라: 공을 바짝 따라감(서브 땐 서버 쪽), 스파이크 때 확대·기울임
    useWide(false);
    { // 서브 준비부터 상대가 공을 만질 때까지는 코트 전체를 보여 주고, 만지는 순간 공 쪽으로 확대
      const ok = !MV && !TT && mode !== 'menu' && sW < sN * 0.995;
      if (ok && v.st === 'serve' && v.srv >= 0) { svWide = true; svSide = v.srv < 3 ? -1 : 1; } else if (!(ok && v.st === 'rally' && v.ls === svSide)) { if (svWide) svBack = 0.6; svWide = false; }
      const zt = svWide ? sW / sN : 1; if (!ok) wzoom = 1; else if (!skyCam) { wzoom += (zt - wzoom) * (1 - Math.exp(-dt * (svWide ? 4 : 7))); if (Math.abs(wzoom - zt) < 0.003) wzoom = zt; } svBack = Math.max(0, svBack - dt);
    }
    const halfView = W / (2 * s * wzoom);
    let lim = Math.max(0, 12.5 - halfView);
    let focus = v.b[0];
    if (v.st === 'serve' && v.srv >= 0) focus = v.p[v.srv][0] * 0.8;
    const still = TT && VolleyTut.step(TT).still; if (still) focus = -5.5; // 이동 훈련: 화면을 우리 코트에 고정(상대 서버 쪽으로 끌려가지 않게)
    let camR = 2.5;
    if (v.cw) { const q = v.p.find((z) => z[32] > 0 && z[18] != null); if (q) { lim = Math.max(lim, 17.6 - halfView); focus = (q[18] < 0 ? -1 : 1) * V.CW_X(q[32]) * 1.1; camR = 7; } } // 칼바람: 목표 점이 화면에 들어오게
    if (v.sm) camR = 10; // 천둥 따라가기: 토스가 오를 때 미리 옮겨 멈춰 둠(번개가 꽂히는 동안 화면이 움직이면 자리가 밀려 보임). 끝선이 왼쪽 스킬 버튼에 안 가리고 니시카와도 보이는 자리
    let tgt = v.sm ? clamp(-Math.max(0, 11.3 - halfView) * mir(), -lim, lim) : clamp(focus * mir() * 0.7, -lim, lim);
    if (v.st === 'serve' && v.srv >= 0 && !still) { // 서버가 엔드라인 뒤로 멀리 물러나도 화면 안(가장자리에서 1.5 m)에 보이게
      const sx = v.p[v.srv][0] * mir(), need = sx - Math.sign(sx) * (halfView - 1.5);
      lim = Math.max(lim, 14.5 - halfView);
      if (Math.abs(need) > Math.abs(tgt) && Math.sign(need) === Math.sign(sx)) tgt = clamp(need, -lim, lim);
    }
    if (TT && TT.hero && v.st !== 'serve' && v.p[0]) { const need = v.p[0][0] * mir() + (halfView - 1.6); if (need < tgt) tgt = Math.max(need, -Math.max(lim, 14.5 - halfView)); } // S+ 튜토리얼: 뒤에서 달려오는 내 선수도 화면 안에
    if (svWide) { // 멀리 볼 때: 가운데를 서버 쪽으로 조금만 옮겨 서버와 반대쪽 끝이 함께 들어오게
      const sx = v.p[v.srv >= 0 ? v.srv : 0][0] * mir(), sg = svSide * mir(); if (v.st === 'serve') { svCam = sg * Math.max(1, Math.min(3.2, Math.abs(sx) - (WIDE_HV - 0.9))); } tgt = svCam; camR = 4;
    } else if (svBack > 0) camR = 7;
    if (camX !== camQ) camF = camX; // 다른 곳에서 카메라를 옮겼으면 거기서부터
    camF += (tgt - camF) * (1 - Math.exp(-dt * camR));
    { const st = s * Math.max(2, dpr); camX = camQ = Math.round(camF * st) / st; } // 화면 픽셀 단위로 맞춤(눈에 안 보이는 미세 이동 때문에 배경을 매번 다시 그리지 않게)
    camO = MV ? null : CAM_X;
    if (MV || mode === 'menu') skyCam = null; const mc = MV ? MV.camera : skyStep(v, dt, W / (2 * s)); if (mc) { const hv = W / (2 * s) / mc[2]; if (!MV) wzoom = Math.min(1, mc[2]); camX = camQ = camF = clamp(mc[0] * mir(), -Math.max(0, 14 - hv), Math.max(0, 14 - hv)); }
    // 공이 높이 뜨면(토스·스파이크 서브·높은 공) 카메라가 위로 따라감(원작처럼 관중석이 보임). 바닥은 화면 안에 남게
    camYp = 0; // 위아래 카메라 이동 없음(원작처럼 고정)
    shake = Math.max(0, shake - dt * 2.2);
    zoomK += (1 - zoomK) * (1 - Math.exp(-dt * 3)); tilt += (0 - tilt) * (1 - Math.exp(-dt * 3)); if (Math.abs(zoomK - 1) < 4e-4) zoomK = 1; if (Math.abs(tilt) < 2e-4) tilt = 0;
    const wOn = !MV && wzoom < 1 && !!wallV[1]; let wS = 1; if (wOn) { useWide(true); wS = wzoom * sN / sW; if (Math.abs(wS - 1) < 0.004) wS = 1; if (wS === 1 && !mc) { const st = s * Math.max(2, dpr); camX = camQ = Math.round(camF * st) / st; } }
    wideScale = wS; ctx.save();
    if (shake > 0) ctx.translate((Math.random() - 0.5) * shake * s * 0.18, (Math.random() - 0.5) * shake * s * 0.18);
    if (wOn && wS !== 1) { ctx.translate(cx, floorY); ctx.scale(wS, wS); ctx.translate(-cx, -floorY); }
    if (mc && wOn) { zoomK = 1; tilt = 0; }
    else if (mc) { zoomK = mc[2]; tilt = 0; const py = SY(mc[1]), ty = clamp(lerp(py, H * 0.46, clamp((zoomK - 1) / 0.5, 0, 1)), H - zoomK * (H - py), zoomK * py); ctx.translate(cx, ty); ctx.scale(zoomK, zoomK); ctx.translate(-cx, -py); }
    else { ctx.translate(cx, floorY - s * 1.5); ctx.rotate(tilt); ctx.scale(zoomK, zoomK); ctx.translate(-cx, -(floorY - s * 1.5)); }
    drawBack(v);
    window.__v = v;
    if (v.st === 'serve' && condPrevSt !== 'serve') condServeT0 = now; condPrevSt = v.st;
    const stw = window.Story && cpuOpts && cpuOpts.mod && mode === 'cpu' && !MV; if (stw) Story.world(ctx, v, now, 'b'); // 스토리 장치(타이어·빈자리·읽힌 코스)
    if (v.cat) for (const c of v.cat) if (c) drawCat(c, now);
    // 공보다 뒤에 있는 선수 먼저(동일 평면이라 순서만)
    const order = [0, 1, 2, 3, 4, 5];
    const myK = mySide < 0 ? 0 : 1;
    for (const i of order) {
      const k = i < 3 ? 0 : 1;
      const isMe = mode !== 'menu' && k === myK && v.hu && v.hu[k] === i % 3;
      const isResp = v.st === 'rally' && v.ctrl[k] === i % 3 && i % 3 !== 2;
      if (v.ht && !MV && i !== v.ht[0] && i !== v.ht[4] && (v.ht[1] || v.ht[3] > 0.45)) continue; // 사냥터: 라울과 나만 남음
      drawPlayer(v.p[i], i, v, now, dt, isMe, isResp && !isMe);
    }
    // 공 떨어질 곳: 엔진이 회전까지 계산해 준 자리(전엔 회전을 빼고 어림해서 왔다갔다했음). 크기는 화면의 공과 같게
    if (v.st !== 'rally' && (v.st === 'ready' || (v.st === 'serve' && v.sst === 0))) clearBallFx(); // 서브 준비 중: 지난 랠리의 공 이펙트를 남기지 않음
    if (!MV && v.st === 'rally' && v.ld != null && Math.abs(v.ld) < 14 && !(mode === 'cpu' && window.Story && Story.hideLand)) { // 각성한 라울이 때린 공은 떨어질 곳이 안 보임
      if (landS == null || Math.abs(v.ld - landS) > 0.6) landS = v.ld; else landS += (v.ld - landS) * (1 - Math.exp(-dt * 14)); // 아주 작은 흔들림은 부드럽게
      const lx = SX(landS), ly = SY(0), rb = Math.max(5, C.BR * 1.7 * s);
      ctx.fillStyle = 'rgba(255,60,60,.55)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, s * 0.03);
      ctx.beginPath(); ctx.ellipse(lx, ly, rb, rb * 0.36, 0, 0, TAU); ctx.fill(); ctx.stroke();
    } else landS = null;
    drawStomps(dt);
    if (blockFx && blockFx.t < 0.6 && !MV) { // 킬블록: 잠깐 화면이 어두워지고 공·네트·섬광만
      ctx.fillStyle = `rgba(0,0,0,${0.88 * Math.min(1, (0.6 - blockFx.t) / 0.25)})`; ctx.fillRect(-40, -40, W + 80, H + 80);
      const bx3 = SX(blockFx.x), by3 = SY(blockFx.y), a3 = 1 - blockFx.t / 0.6;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let k3 = 0; k3 < 7; k3++) { const ang = k3 * 0.9 + 0.3; ctx.strokeStyle = `rgba(255,${140 + k3 * 12},40,${0.5 * a3})`; ctx.lineWidth = s * 0.12 * a3; ctx.beginPath(); ctx.moveTo(bx3 - Math.cos(ang) * s * 2.4, by3 - Math.sin(ang) * s * 0.8); ctx.lineTo(bx3 + Math.cos(ang) * s * 2.4, by3 + Math.sin(ang) * s * 0.8); ctx.stroke(); }
      const rg3 = ctx.createRadialGradient(bx3, by3, 0, bx3, by3, s * 1.2); rg3.addColorStop(0, `rgba(255,230,150,${a3})`); rg3.addColorStop(1, 'rgba(255,120,20,0)');
      ctx.fillStyle = rg3; ctx.fillRect(bx3 - s * 1.2, by3 - s * 1.2, s * 2.4, s * 2.4); ctx.restore();
    }
    if (duckOn && performance.now() - duckOn.t0 > 250 && !(v.p[duckOn.pi] && v.p[duckOn.pi][2] === 'air')) duckEnd(0.25); // 못 때리고 내려왔으면 부드럽게 복구
    drawSnipe(v); drawParryFx(v);
    if (dashFx) { // 돌풍 잔상: 출발점→도착점 사이에 연기 같은 흰 몸 그림자 + 바닥 연기
      const u = (performance.now() - dashFx.t0) / 800; if (u > 1) dashFx = null; else {
        ctx.save();
        for (let i = 0; i < 5; i++) { const sx = SX(dashFx.x0) + Math.cos(i * 1.3) * s * (0.3 + u * 0.9), sy = SY(0) - s * 0.1 * i * u; ctx.fillStyle = `rgba(255,255,255,${0.45 * (1 - u)})`; ctx.beginPath(); ctx.arc(sx, sy, s * (0.18 + u * 0.35), 0, TAU); ctx.fill(); }
        ctx.restore();
      } }
    if (saraFlash) { const u = (performance.now() - saraFlash.t0) / 450; if (u > 1) saraFlash = null; else { // 서사라 타격: 보라색 섬광
      const fx = SX(saraFlash.x), fy = SY(saraFlash.y), rr = s * (0.6 + u * 1.4), rg = ctx.createRadialGradient(fx, fy, 0, fx, fy, rr);
      rg.addColorStop(0, `rgba(255,255,255,${1 - u})`); rg.addColorStop(0.35, `rgba(190,80,255,${0.9 * (1 - u)})`); rg.addColorStop(1, 'rgba(120,40,255,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rg; ctx.fillRect(fx - rr, fy - rr, rr * 2, rr * 2); ctx.restore(); } }
    if (v.fz) { // 돌풍 게이지: 시간 정지 — 화면을 어둡게, 서사라 옆에 활 모양 게이지(빨간 구간에서 떼면 완벽)
      ctx.fillStyle = 'rgba(8,10,24,.55)'; ctx.fillRect(-40, -40, W + 80, H + 80);
      const pp = v.p[v.fz[0]], gx = SX(pp[0]), gy = SY(pp[1] + 1.0), R = s * 1.1, gv = v.fz[1], [z0, z1] = V.GUST_RED, hit = gv >= z0 && gv <= z1, back = pp[0] * mir() < 0 ? -1 : 1;
      if (mode === 'online') { gzSeen = gv; gzSeenAt = performance.now(); }
      // 몸 둘레의 푸른 기운(서사라 유니폼·리본의 남색): 찰수록 밝아지고, 빨간 구간에서는 하늘빛으로 환해짐
      onTop(() => { const c3 = hit ? '150,195,255' : '62,98,205', rg = ctx.createRadialGradient(gx, gy, R * 0.2, gx, gy, R * 1.25);
      rg.addColorStop(0, `rgba(${c3},.05)`); rg.addColorStop(0.7, `rgba(${c3},${0.14 + 0.24 * gv})`); rg.addColorStop(1, `rgba(${c3},0)`);
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(gx, gy, R * 1.25, 0, TAU); ctx.fill();
      const fg = ctx.createLinearGradient(0, gy - R * 0.95, 0, gy + R * 0.95); fg.addColorStop(0, '#2b4096'); fg.addColorStop(0.5, '#3f62cc'); fg.addColorStop(1, '#6f9ff0');
      arcGauge(gx, gy, R, back, gv, [z0, z1], hit ? '#eef5ff' : fg, hit ? 'rgba(130,185,255,1)' : 'rgba(70,110,230,.95)', '255,58,84', true); });
    }
    if (trailSara && v.b) { // 서사라 공: 빛줄기를 따라 흰 바람 고리
      ringClock += dt; if (ringClock > 0.07) { ringClock = 0; saraRings.push({ x: pxN(v.b[0]), y: pyN(v.b[1]), a: Math.atan2(-v.b[4], v.b[3] * mir()), t0: performance.now() }); }
    }
    saraRings = saraRings.filter((r2) => performance.now() - r2.t0 < 500);
    for (const r2 of saraRings) { const u = (performance.now() - r2.t0) / 500; ctx.save(); ctx.translate(cx + (r2.x - cx) * s / sN, floorY + (r2.y - floorY) * s / sN); ctx.rotate(r2.a); ctx.strokeStyle = `rgba(240,225,255,${0.8 * (1 - u)})`; ctx.lineWidth = Math.max(1.5, s * 0.04); ctx.beginPath(); ctx.ellipse(0, 0, s * 0.12, s * (0.35 + u * 0.5), 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (saraLand) { const u = (performance.now() - saraLand.t0) / 900; if (u > 1) saraLand = null; else { // 서사라 공 착지: 충격파 고리 + 연기
      const lx = SX(saraLand.x), ly = SY(0); ctx.save();
      ctx.strokeStyle = `rgba(255,255,255,${0.9 * (1 - u)})`; ctx.lineWidth = Math.max(2, s * 0.08 * (1 - u));
      ctx.beginPath(); ctx.ellipse(lx, ly, s * (0.4 + u * 2.4), s * (0.12 + u * 0.7), 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = `rgba(200,140,255,${0.7 * (1 - u)})`; ctx.beginPath(); ctx.ellipse(lx, ly, s * (0.2 + u * 1.6), s * (0.06 + u * 0.45), 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 8; i++) { const a2 = i / 8 * TAU; ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - u)})`; ctx.beginPath(); ctx.arc(lx + Math.cos(a2) * s * (0.3 + u * 1.5), ly + Math.sin(a2) * s * (0.1 + u * 0.4) - s * 0.15 * u, s * (0.2 + u * 0.3), 0, TAU); ctx.fill(); }
      ctx.restore(); } }
    drawAim(v); drawTutMark(now);
    ballFx = v.b[5] || 0;
    drawThTrail(v); if (stw && Story.fakes) drawFakes(Story.fakes); drawBall(v.b[0], v.b[1], v.b[2], dt); if (stw && Story.fakes) drawFakes(Story.fakes, true);
    if (stw) Story.world(ctx, v, now, 'f');
    drawNetPole();
    drawEffects(dt);
    flushTop();
    ctx.restore(); useWide(false);
    if (blockFx) { blockFx.t += dt; if (blockFx.t > 0.6) blockFx = null; }
    if (cpuOpts && cpuOpts.mod && mode === 'cpu' && window.Story) Story.veil(ctx, W, H, now, v);
    drawVignette();
    drawGlass();
    if (MV) { ctx.save(); ctx.translate(0, H * 0.07); drawHud(v); ctx.restore(); } else drawHud(v); drawSkills(v); drawAwaken(v, dt); // 선수 대사 카드는 없앰
    // 공 속도·높이(원작처럼 상단)
    if (v.st === 'rally' || v.st === 'serve') {
      if (lastKmh && !MV) {
        ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(255,255,255,.9)';
const num = (n, u, x) => { ctx.font = '800 20px sans-serif'; ctx.textAlign = 'right'; ctx.fillText(n, x, 70 + hudTop); ctx.font = '600 12px sans-serif'; ctx.textAlign = 'left'; ctx.fillText(u, x + 2, 72 + hudTop); };
        const fr = (z) => '.' + String(Math.floor((z % 1) * 100)).padStart(2, '0');
        num(Math.floor(lastKmh), fr(lastKmh) + ' km/h', cx - 104); num(Math.round(lastRpm), ' RPM', cx + 14); num(Math.floor(lastHitH), fr(lastHitH) + ' m', cx + 84); // 속도 · 회전 · 타점 높이
      }
    }
    // 시작 카운트다운
    if (v.wait) { // 친구 기다리는 중: 경기 멈춤
      centerText('친구를 기다리는 중', Math.max(30, s * 0.7), '#ffd36a', H * 0.42);
      centerText(roomCode ? `방 번호 ${roomCode}` : '', Math.max(18, s * 0.4), '#fff', H * 0.55);
    } else if (v.st === 'ready') {
      const n = Math.ceil(v.rw || 0);
      centerText(n > 0 ? String(n) : '시작!', Math.max(48, s * 1.2), '#ffd36a', H * 0.42);
      centerText('곧 경기가 시작됩니다', Math.max(14, s * 0.26), '#fff', H * 0.55);
    }
    if (v.st === 'point' && mode !== 'menu' && !MV) {
      const pk = v.sc.join(',');
      if (pk !== lastPointKey) {
        lastPointKey = pk;
        const mine = v.ss === mySide, k0 = mySide < 0 ? 0 : 1;
        if (window.LOBBY && !TT) LOBBY.onPoint(mine, v.msg, mine && v.hu && v.scr === v.hu[k0]);
      }
    }
    if (v.st === 'point' && !TT && !MV) {
      // 원작처럼 득점 띠: "팀 (선수) 득점" + 방식 태그
      const win = v.ss, wk = win < 0 ? 0 : 1;
      const who = v.scr >= 0 ? ` (${charName(v, wk, v.scr)})` : '';
      const tag = { '블로킹': '블로킹', '스파이크 득점': '스파이크', '서브 에이스': '서브 에이스', '아웃': '상대 아웃', '서브 네트': '서브 범실', '서브 실패': '서브 범실', '포 히트': '포 히트', '네트 아래': '범실', '득점': '득점' }[v.msg] || v.msg;
      const bw2 = Math.min(W * 0.5, 460), bx2 = cx - bw2 / 2, by2 = H * 0.62;
      ctx.fillStyle = 'rgba(20,20,26,.82)'; ctx.beginPath(); ctx.moveTo(bx2 + 14, by2); ctx.lineTo(bx2 + bw2, by2); ctx.lineTo(bx2 + bw2 - 14, by2 + 32); ctx.lineTo(bx2, by2 + 32); ctx.fill();
      ctx.font = '700 15px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText(`${v.tn[wk]}${who} 득점`, bx2 + 26, by2 + 16);
      ctx.fillStyle = '#f2c230'; ctx.beginPath(); ctx.moveTo(bx2 + bw2 - 130, by2 + 32); ctx.lineTo(bx2 + bw2 - 10, by2 + 32); ctx.lineTo(bx2 + bw2 - 20, by2 + 52); ctx.lineTo(bx2 + bw2 - 140, by2 + 52); ctx.fill();
      ctx.fillStyle = '#2b190d'; ctx.font = '800 13px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(tag, bx2 + bw2 - 75, by2 + 42);
    }
    // 아래쪽 알림(5초), 방장은 친구가 들어올 때까지 방 번호를 계속 표시
    const msg = mode === 'online' ? (now - infoAt < 5000 && info ? info : waitFriend && roomCode ? `방 번호 ${roomCode} — 친구를 기다리는 중` : '') : '';
    if (msg) {
      ctx.font = '700 14px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(10, H - 32, ctx.measureText(msg).width + 16, 24);
      ctx.fillStyle = '#ffd36b'; ctx.fillText(msg, 18, H - 15);
    }
    // 온라인이면 방 번호를 오른쪽 위(일시정지 버튼 아래)에 늘 작게
    if (mode === 'online' && roomCode) {
      ctx.font = '800 12px sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(0,0,0,.45)'; const tw = ctx.measureText('방 ' + roomCode).width;
      ctx.fillRect(W - 22 - tw, hudTop + 74, tw + 12, 20); ctx.fillStyle = '#fff'; ctx.fillText('방 ' + roomCode, W - 16, hudTop + 78);
    }
    if (mode === 'online' && showDiag) { // 연결 상태: 직접(P2P) / 중계(웹소켓), 왕복 시간
      fpsN++; if (now - fpsT > 1000) { fps = Math.round(fpsN * 1000 / (now - fpsT)); fpsN = 0; fpsT = now; gapMax = gapCur; gapCur = 0; }
      const s2 = `${link}${relayed && link === '직접' ? '·TURN' : ''}${link === '직접' ? '' : '(' + (rtcSt || '-') + '/' + (rtcSrv || '-') + '/c' + nCand + '·' + nRemote + ')'} ${Math.round(rtt)}ms · ${nb ? '예측 ' + Math.round(predN * TK) + 'ms' : '버퍼 ' + Math.round(delayTk * TK) + 'ms'} · 최대공백 ${Math.round(gapMax)}ms · ${fps}fps · v${VER}`;
      ctx.font = '700 12px sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(W - ctx.measureText(s2).width - 20, H - 26, ctx.measureText(s2).width + 12, 20);
      ctx.fillStyle = link === '직접' ? '#7dffa0' : '#ffd36b'; ctx.fillText(s2, W - 14, H - 11);
    }
    $('quit').style.display = mode === 'menu' ? 'none' : 'block';
    if (mode !== 'menu') updateButtons(v);
    if (v.st === 'over' && cpuOpts && cpuOpts.story && mode === 'cpu') { if (!cpuOpts.fin) { cpuOpts.fin = 1; sendLog('over'); const w0 = v.w === mySide, o0 = cpuOpts, g0 = game; setTimeout(() => { if (cpuOpts === o0 && game === g0 && mode === 'cpu') Story.over(o0, w0, v.sc); }, 1100); } }
    else if (v.st === 'over' && !TT && $('over').style.display === 'none' && mode !== 'menu') {
      sendLog('over');
      const won = v.w === mySide, L = mySide === 1 ? 1 : 0;
      $('overTitle').textContent = won ? (/몰수/.test(v.msg || '') ? '몰수승! (상대 이탈)' : '승리!') : '패배';
      const extra = window.LOBBY ? LOBBY.onMatchEnd(won, mode === 'online', [v.sc[L], v.sc[1 - L]], mode === 'cpu' ? cpuOpts : null) : '';
      $('overScore').textContent = `${v.tn[L]} ${v.sc[L]} : ${v.sc[1 - L]} ${v.tn[1 - L]}` + (extra ? `  ·  ${extra}` : '');
      // 리그 계속하기
      const lgO = mode === 'cpu' && cpuOpts && cpuOpts.L ? cpuOpts : null;
      const lgClr = !!(lgO && window.LOBBY && LOBBY.leagueCleared && LOBBY.leagueCleared(lgO.L));
      leagueNextO = lgO && window.LOBBY && LOBBY.leagueNext ? LOBBY.leagueNext(lgO, won) : null;
      $('btnNext').style.display = lgO ? '' : 'none';
      $('btnNext').textContent = !lgO ? '' : !won && !lgClr ? '1경기부터 다시' : leagueNextO ? `다음 경기 (${leagueNextO.m + 1}/5)` : '리그 화면으로';
      $('btnAgain').style.display = lgO && !won && !lgClr ? 'none' : ''; // 이미 깬 리그는 져도 그대로라 다시 하기 가능. 못 깬 리그는 지면 리그가 초기화되니 같은 경기 다시 하기는 숨김
      $('btnMenu').textContent = lgO ? '리그 목록' : '메뉴';
      if (mode === 'cpu' && cpuOpts && cpuOpts.raid) $('btnMenu').textContent = '레이드로';
      if (mode === 'cpu' && cpuOpts && cpuOpts.arn) { $('btnAgain').style.display = 'none'; $('btnMenu').textContent = won ? '카드 고르기' : '아레나로'; }
      if (mode === 'cpu' && cpuOpts && cpuOpts.tower) { // 심연의 탑: 이기면 다음 층, 지면 같은 층 다시
        leagueNextO = won ? LOBBY.towerNext() : null; $('btnNext').style.display = won ? '' : 'none'; if (won) $('btnNext').textContent = `다음 층 (${leagueNextO.f}층)`;
        $('btnAgain').style.display = won ? 'none' : ''; $('btnMenu').textContent = '탑으로';
      }
      $('over').style.display = 'flex';
    }
  }

  // ---------- 루프 ----------
  let acc = 0, last = performance.now();
  const DT = 1 / 60;
  // 터치 반응: 화면이 60·120·30Hz면 계산을 화면 박자에 딱 맞추고, 방금 계산한 상태를 바로 그리게 함(전엔 박자가 어긋난 만큼 최대 한 틱 16.7ms 늦게 보였음)
  let fAvg = 1 / 60;
  const paceOf = (el) => { if (el < 0.05) fAvg += (el - fAvg) * 0.05; for (const b of [DT, DT / 2, DT * 2]) if (Math.abs(fAvg / b - 1) < 0.03) return b; return 0; }; // 그 밖의 주사율(90·144Hz 등)은 예전 방식
  const paceEl = (el, b) => { const n = b ? Math.round(el / b) : 0; return n && Math.abs(el - n * b) < b * 0.3 ? n * b : el; };
  const paceUp = (b) => { const w = Math.min(b, DT), u = w * 0.98 - acc % w; if (u > 0) acc += Math.min(u, 0.0004); }; // 한 프레임에 0.4ms씩 당겨 티 안 나게 맞춤
  const demo = V.createGame({ teamNames: ['', ''], human: [-1, -1] });
  // 한 프레임에서 예외가 나도 다음 프레임은 계속(예전엔 예외 한 번에 게임 화면이 통째로 멈췄음)
  let frameErr = 0, pauseF = 0;
  function frame(now) {
    try { frameBody(now); }
    catch (e) {
      if (frameErr++ < 5) console.error('frame error', e);
      try { if (ctx.reset) ctx.reset(); ctx.setTransform(cv.width / Math.max(1, W), 0, 0, cv.height / Math.max(1, H), 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; } catch (e2) {} // 그리기 상태 되돌림
      requestAnimationFrame(frame);
    }
  }
  function frameBody(now) {
    // 그리는 횟수는 기기 주사율 그대로(120Hz면 120번). 발열 줄이기: 혼자 하는 경기의 일시정지 화면만 1초 5번
    if (paused && mode === 'cpu') { if (now < pauseF) { last = now; requestAnimationFrame(frame); return; } pauseF = now + 200; } else pauseF = 0;
    const el = Math.min(0.1, (now - last) / 1000); last = now;
    if (mode === 'story') { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); $('quit').style.display = 'none'; if (window.Story) Story.frame(now, el); lastFrameAt = now; requestAnimationFrame(frame); return; } // 스토리 컷신
    if (MV) { const r = MV.tick(el); if (mode !== 'cpu') { requestAnimationFrame(frame); return; } if (MV && r && r.b) { prevView = r.a; view = r.b; acc = r.u * DT; handleEvents(r.ev); MV.camera = r.cam; mvNow += el * 1000 * Math.max(0.08, r.rate); } else mvNow += el * 1000; }
    else if (mode === 'cpu' && game && paused) { acc = 0; }
    else if (mode === 'cpu' && game) {
      if (window.Story && cpuOpts && cpuOpts.mod) Story.playFrame(el); const pb = paceOf(el); if (slowT > 0) slowT -= el; acc += slowT > 0 ? el * 0.3 : paceEl(el, pb); // slowT: 스토리의 결정적 순간만 잠깐 느리게
      while (acc >= DT) {
        if (TT) { const r0 = TT.res; handleEvents(VolleyTut.tick(TT, takeLocalInput(), DT)); if (TT.res && TT.res !== r0 && TT.res[0] === 'ok') SFX.fx('light', 1); }
        else { V.step(game, [takeLocalInput(), null], DT); if (cpuOpts && cpuOpts.mod && window.Story) Story.tick(game, cpuOpts); handleEvents(game.events); if (arnOut && arnStep()) break; }
        acc -= DT; prevView = view; view = V.snapshot(game); if (TT) view.sc = [0, 0]; /* 튜토리얼: 점수판은 0:0 고정 */ }
      if (pb && !(slowT > 0)) paceUp(pb);
    } else if (mode === 'menu') {
      acc = 0; if (!view) view = prevView = V.snapshot(demo); // 메뉴에선 경기 화면이 안 보이므로 시범 경기를 계산하지 않음(발열)
    }
    if (TT) tutUI();
    crowdTick(view);
    if (view && view.st !== lastSt && mode !== 'menu') { if (view.st === 'serve' && lastSt === 'point') setTimeout(() => SFX.whistle(false), 500); if (view.st === 'over') SFX.whistle(true); lastSt = view.st; }
    const t0 = performance.now(); if (mode !== 'menu') render(MV ? mvNow : now); lastFrameAt = now; const rt = performance.now() - t0; // 메뉴는 불투명이라 경기 화면을 그리지 않음
    window.__perf = (window.__perf || rt) * 0.95 + rt * 0.05;
    requestAnimationFrame(frame);
  }
  resize();
  requestAnimationFrame(frame);
})();
