// 시작 화면·홈 화면(만화 컷). 설계 크기 932×430을 기기 화면 비율에 맞게 늘림: 칸은 화면에 맞게 늘어나고 인물·글자는 비율 그대로
(function () {
  'use strict';
  const DW = 932, DH = 430, INK = '#0b1236', NAVY = '#0f1a4a', BLUE = '#2a4bb0';
  // f: 설계 좌표 → 화면 좌표(CSS px). k: 인물 크기 배율
  function fit(W, H0, t) { const H = H0 - t, s = Math.min(W / DW, H / DH), sx = W / DW, sy = H / DH, // t: 상태바 높이
    k = s * Math.min(1.1, Math.sqrt((sx / s) * (sy / s))); return { W, H: H0, s, k, x: (v) => v * sx, y: (v) => t + v * sy }; }
  const P = { // 칸 꼭짓점(설계 좌표)
    recv: [[12, 12], [300, 12], [232, 250], [12, 250]], toss: [[314, 12], [610, 12], [542, 250], [246, 250]], spike: [[624, 12], [920, 12], [920, 418], [507, 418]], title: [[12, 264], [538, 264], [493, 418], [12, 418]],
    hero: [[12, 12], [420, 12], [340, 418], [12, 418]], play: [[434, 62], [920, 62], [920, 246], [398, 246]], team: [[395, 260], [586, 260], [555, 418], [364, 418]], gacha: [[600, 260], [778, 260], [747, 418], [569, 418]], mission: [[792, 260], [920, 260], [920, 418], [761, 418]] };
  function poly(c, F, pts) { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(F.x(p[0]), F.y(p[1])) : c.moveTo(F.x(p[0]), F.y(p[1])))); c.closePath(); }
  function panel(c, F, pts, bg, draw) {
    c.save(); poly(c, F, pts); c.clip(); c.fillStyle = Array.isArray(bg) ? (() => { const g = c.createLinearGradient(F.x(pts[0][0]), F.y(pts[0][1]), F.x(pts[2][0]), F.y(pts[2][1])); g.addColorStop(0, bg[0]); g.addColorStop(1, bg[1]); return g; })() : bg; c.fill(); if (draw) draw(); c.restore();
    c.save(); poly(c, F, pts); c.strokeStyle = INK; c.lineWidth = 5 * F.s; c.lineJoin = 'miter'; c.stroke(); c.restore();
  }
  function dots(c, F, x0, y0, x1, y1, col, gap) { const g = gap * F.s, r = g * 0.28; c.fillStyle = col; c.beginPath(); for (let y = F.y(y0) + g / 2; y < F.y(y1); y += g) for (let x = F.x(x0) + g / 2; x < F.x(x1); x += g) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); } c.fill(); }
  function focus(c, F, cx, cy, rx, ry, col, n, seed) { // 집중선: 바깥에서 인물 쪽으로 뾰족하게. 인물 둘레(rx, ry)는 비움
    let z = seed * 9973 + 7; const R = () => (z = (z * 16807) % 2147483647) / 2147483647, X = F.x(cx), Y = F.y(cy), L = (F.W + F.H) * 1.2; c.fillStyle = col; c.beginPath();
    for (let i = 0; i < n; i++) { const a = (i + (R() - 0.5) * 0.6) * 2 * Math.PI / n, g = 1 + R() * 0.55, d = 0.01 + 0.03 * R(); c.moveTo(X + rx * F.k * g * Math.cos(a), Y + ry * F.k * g * Math.sin(a)); c.lineTo(X + L * Math.cos(a - d), Y + L * Math.sin(a - d)); c.lineTo(X + L * Math.cos(a + d), Y + L * Math.sin(a + d)); c.closePath(); } c.fill();
  }
  let off = null;
  function man(c, F, id, pose, m, x, y, ax, ay, o) { // 인물: 발 위치(x, y)를 칸의 기준점(ax, ay)에서 잰 거리로
    off = off || document.createElement('canvas'); off.width = Math.round(F.W); off.height = Math.round(F.H);
    VB.drawPortrait(off, id, Object.assign({ pose, team: 0, abs: { m: m * F.k, x: F.x(ax) + (x - ax) * F.k, y: F.y(ay) + (y - ay) * F.k } }, o)); c.drawImage(off, 0, 0, F.W, F.H);
  }
  const ball = (c, F, x, y, r, ax, ay) => VB.drawBall(c, F.x(ax) + (x - ax) * F.k, F.y(ay) + (y - ay) * F.k, r * F.k);
  function begin(cv) { const W = cv.offsetWidth, H = cv.offsetHeight; if (!W || !H) return null; const d = Math.min(3, window.devicePixelRatio || 1); cv.width = Math.round(W * d); cv.height = Math.round(H * d); const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); return [c, fit(W, H, parseFloat(getComputedStyle(cv).getPropertyValue('--st')) || 0)]; }
  // 글자·버튼: data-x·data-y(설계 좌표)에 놓고 화면 크기에 맞춰 키움. data-p는 누르는 칸 모양
  function place(root, F) {
    root.querySelectorAll('[data-x]').forEach((e) => { const r = e.dataset.r != null; e.style.left = r ? 'auto' : F.x(+e.dataset.x) + 'px'; e.style.right = r ? F.W - F.x(+e.dataset.x) + 'px' : 'auto'; e.style.top = F.y(+e.dataset.y) + 'px'; e.style.transformOrigin = (r ? '100%' : '0') + ' 0'; e.style.transform = `scale(${F.s})`; });
    root.querySelectorAll('[data-p]').forEach((e) => { e.style.clipPath = e.style.webkitClipPath = 'polygon(' + P[e.dataset.p].map((p) => F.x(p[0]).toFixed(1) + 'px ' + F.y(p[1]).toFixed(1) + 'px').join(',') + ')'; });
  }
  window.COMIC = {
    load(cv, root) { // 니시카와 리시브 → 서사라 토스 → 백시우 스파이크
      const b = begin(cv); if (!b) return; const [c, F] = b;
      panel(c, F, P.recv, BLUE, () => { focus(c, F, 114, 124, 88, 92, 'rgba(255,255,255,.42)', 60, 3); man(c, F, 6, 'recv', 190.2, 102.6, 308.2, 130, 131); ball(c, F, 222, 130, 22, 130, 131); });
      panel(c, F, P.toss, '#fff', () => { focus(c, F, 424, 146, 74, 104, INK, 70, 5); man(c, F, 26, 'setLoad', 132, 410.9, 287.2, 428, 131); ball(c, F, 466, 40, 20, 428, 131); });
      panel(c, F, P.spike, ['#ffb84a', '#ff6a2b'], () => { dots(c, F, 500, 0, 932, 430, 'rgba(255,255,255,.35)', 11); focus(c, F, 722, 190, 120, 170, 'rgba(255,255,255,.75)', 84, 8); man(c, F, 58, 'spikeUp', 284.5, 734.2, 576, 740, 215); ball(c, F, 868, 52, 32, 740, 215); });
      panel(c, F, P.title, NAVY); place(root, F);
    },
    home(cv, root, mainId) {
      const b = begin(cv); if (!b) return; const [c, F] = b;
      panel(c, F, P.hero, BLUE, () => { dots(c, F, 0, 0, 430, 430, 'rgba(255,255,255,.16)', 10); focus(c, F, 212, 190, 130, 170, 'rgba(255,255,255,.42)', 76, 4); man(c, F, mainId, 'serve0', 298.7, 189.2, 553.2, 200, 215, { ball: true }); });
      panel(c, F, P.play, ['#ffb84a', '#ff6a2b'], () => { focus(c, F, 748, 156, 96, 84, 'rgba(255,255,255,.4)', 72, 6); man(c, F, 25, 'spikeUp', 184.9, 733, 432, 748, 154); });
      panel(c, F, P.team, '#fff', () => { dots(c, F, 392, 262, 600, 348, '#c9d6f7', 8); man(c, F, 43, 'recv', 65.3, 471.3, 355.4, 476, 356); });
      panel(c, F, P.gacha, NAVY, () => { c.save(); c.beginPath(); c.rect(0, 0, F.W, F.y(352)); c.clip(); focus(c, F, 690, 308, 52, 50, 'rgba(255,171,61,.6)', 44, 9); c.restore(); ball(c, F, 690, 307, 37, 690, 307); });
      panel(c, F, P.mission, '#fff', () => { dots(c, F, 796, 262, 920, 348, '#ffd9ae', 8); const x = F.x(843), y = F.y(307); for (const [r, q] of [[31, '#ff6a2b'], [20, '#fff'], [10, '#ff6a2b']]) { c.fillStyle = q; c.beginPath(); c.arc(x, y, r * F.k, 0, 7); c.fill(); } });
      place(root, F);
    },
  };
})();
