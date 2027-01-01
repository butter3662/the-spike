// 경기장 배경: 아레나(푸른 숲)와 레이드(보스마다 하늘빛이 다른 폐허 분화구). client.js가 벽 한 장을 그려 달라고 부름
window.SCENES = (function () {
  const TAU = Math.PI * 2, rng = (n) => { let s = n; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
  const mix = (a, b, t) => { const h = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), x = h(a), y = h(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
  // 레이드: [하늘 위, 하늘 아래, 빛, 바위 어두움, 바위 밝음]
  const RAID = { ryu: ['#06142e', '#1f6fae', '#7fe3ff', '#0b1626', '#27465f'], lucas: ['#2a0d12', '#d9651f', '#ffd27a', '#1c0f12', '#5c3325'], sara: ['#0c2338', '#5aa9c9', '#dff8ff', '#12222e', '#3c6072'],
    nishi: ['#0d0b22', '#5b4a9c', '#ffe766', '#12101f', '#3b3556'], raul: ['#0a0305', '#7a1420', '#ff5a4a', '#0d0709', '#3d2026'], siu: ['#1a0a26', '#b0426e', '#ffb0d0', '#170d1f', '#4d2f4f'] };
  const has = (a) => a === 'forest' || a.startsWith('raid'), keyOf = (a) => a.split(':')[1] || 'raul';
  // 바닥 색 [바깥 위, 바깥 아래, 코트 위, 코트 아래, 벽 밑]
  const floor = (a) => { if (a === 'forest') return ['#0d3a78', '#1a5aa6', '#2b7fc4', '#4aa3de', '#0a2c60']; const k = keyOf(a), c = RAID[k]; if (k === 'raul') return ['#1a1417', '#37292d', '#474a55', '#646875', c[3]]; /* 빨간 구역이 잘 보이게 코트는 잿빛 */ return [mix(c[3], c[4], 0.15), mix(c[3], c[4], 0.55), mix(c[4], c[1], 0.25), mix(c[4], c[1], 0.5), c[3]]; };

  // 나무 한 그루: 아래로 갈수록 굵고 살짝 휘는 줄기와 가지
  function trunk(b, r, x, y0, y1, w, col, hi) {
    const k = (r() - 0.5) * w * 2.4, tx = x + k * 0.6, g = b.createLinearGradient(x - w, 0, x + w, 0); g.addColorStop(0, col); g.addColorStop(0.32, hi); g.addColorStop(0.6, col); g.addColorStop(1, col);
    b.fillStyle = g; b.beginPath(); b.moveTo(x - w * 1.9, y0); b.quadraticCurveTo(x - w * 0.8, y0 - w * 1.6, x - w * 0.62 + k * 0.2, y0 - (y0 - y1) * 0.35); b.quadraticCurveTo(x + k - w * 0.5, y0 - (y0 - y1) * 0.7, tx - w * 0.4, y1);
    b.lineTo(tx + w * 0.4, y1); b.quadraticCurveTo(x + k + w * 0.5, y0 - (y0 - y1) * 0.7, x + w * 0.62 + k * 0.2, y0 - (y0 - y1) * 0.35); b.quadraticCurveTo(x + w * 0.8, y0 - w * 1.6, x + w * 1.9, y0); b.closePath(); b.fill();
    b.strokeStyle = col; b.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const t = 0.35 + 0.5 * r(), y = y0 - (y0 - y1) * t, s = r() < 0.5 ? -1 : 1, L = w * (2.5 + r() * 4); b.lineWidth = w * (0.34 - 0.2 * t); b.beginPath(); b.moveTo(x + k * t * 0.7, y); b.quadraticCurveTo(x + k * t * 0.7 + s * L * 0.5, y - L * 0.15, x + k * t * 0.7 + s * L, y - L * 0.75); b.stroke(); }
  }
  // 잎 뭉치: 작은 잎을 겹쳐 둥근 덩어리로. 위쪽은 밝고 아래는 어둡게
  function leaves(b, r, x, y, R, cols, n) { for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R, lx = x + Math.cos(a) * d * 1.35, ly = y + Math.sin(a) * d * 0.75, up = (y - ly) / R * 0.5 + 0.5, z = R * (0.13 + r() * 0.12); b.fillStyle = cols[Math.max(0, Math.min(cols.length - 1, Math.floor((up * 0.8 + r() * 0.35) * cols.length)))]; b.beginPath(); b.ellipse(lx, ly, z * 1.25, z * 0.62, r() * 3 - 1.5, 0, TAU); b.fill(); } }
  const glow = (b, x, y, R, c, a) => { const g = b.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, c.replace('A', a)); g.addColorStop(1, c.replace('A', 0)); b.fillStyle = g; b.fillRect(x - R, y - R, R * 2, R * 2); };

  function forest(b, o) {
    const { w, h, u } = o, r = rng(4177), X0 = w / 2, hz = h - u * 0.7;
    const sk = b.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#04143c'); sk.addColorStop(0.35, '#0b3c8c'); sk.addColorStop(0.72, '#2f8fe0'); sk.addColorStop(1, '#9fe0ff'); b.fillStyle = sk; b.fillRect(0, 0, w, h);
    glow(b, X0 + u * 1.5, h - u * 3.2, u * 7.5, 'rgba(190,240,255,A)', 0.75);
    // 멀리서부터 가까이: 안개에 묻힌 나무 → 짙은 나무
    const L = [['#4fa6e6', '#6fbdf0', 0.16, 46, 0.35], ['#2b7fcf', '#4a9fe4', 0.24, 32, 0.5], ['#1558a8', '#2f80d0', 0.34, 21, 0.75], ['#0a3578', '#1c5cae', 0.52, 12, 1]];
    L.forEach(([c, hi, tw, n, dk], q) => {
      for (let i = 0; i < n; i++) trunk(b, r, (i + 0.15 + r() * 0.7) * w / n, hz + u * 0.15 * q, -u * 0.5, u * tw * (0.75 + r() * 0.6), c, hi);
      const fg = b.createLinearGradient(0, h - u * (4.6 - q * 0.8), 0, h); fg.addColorStop(0, 'rgba(150,222,255,0)'); fg.addColorStop(1, `rgba(150,222,255,${0.42 - q * 0.09})`); b.fillStyle = fg; b.fillRect(0, 0, w, h);
      const pal = [['#2c86d6', '#4aa2ea', '#77c4f8'], ['#1b66b8', '#2f86d8', '#58aef0'], ['#0e4690', '#1c68ba', '#3d94dd'], ['#062a64', '#0f4a94', '#2374c6', '#54abea']][q];
      for (let i = 0; i < 16 + q * 4; i++) leaves(b, r, r() * w, u * (0.2 + r() * (1.5 + (3 - q) * 0.8)) - u * 0.3, u * (0.9 + r() * 0.9), pal, Math.round(70 + 40 * dk)); // 위쪽 우거진 잎
    });
    // 나무 사이로 드는 빛줄기
    b.globalCompositeOperation = 'lighter';
    for (const [x, ww, a] of [[-8, 1.6, 0.16], [-3.6, 0.9, 0.12], [-0.5, 2.4, 0.2], [4.2, 1.2, 0.14], [8.6, 2, 0.15]]) { const g = b.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(170,225,255,${a})`); g.addColorStop(0.75, `rgba(150,215,255,${a * 0.5})`); g.addColorStop(1, 'rgba(150,215,255,0)'); b.fillStyle = g; b.beginPath(); b.moveTo(X0 + x * u, 0); b.lineTo(X0 + (x + ww * 0.5) * u, 0); b.lineTo(X0 + (x + ww + 2.6) * u, h); b.lineTo(X0 + (x + 1.4) * u, h); b.closePath(); b.fill(); }
    b.globalCompositeOperation = 'source-over';
    // 덤불과 풀, 빛나는 꽃
    for (let i = 0; i < 46; i++) leaves(b, r, (i + r()) * w / 46, h - u * (0.1 + r() * 0.42), u * (0.42 + r() * 0.36), ['#05275c', '#0b3f86', '#1a66b6', '#3f9de6'], 46);
    b.lineCap = 'round'; for (let i = 0; i < 620; i++) { const x = r() * w, L2 = u * (0.16 + r() * 0.42), k = (r() - 0.5) * L2; b.strokeStyle = ['#0a3a7c', '#1459a6', '#2b82d2', '#63b9f2'][Math.floor(r() * 4)]; b.lineWidth = Math.max(1, u * 0.022); b.beginPath(); b.moveTo(x, h + 2); b.quadraticCurveTo(x + k * 0.3, h - L2 * 0.6, x + k, h - L2); b.stroke(); }
    for (let i = 0; i < 60; i++) { const x = r() * w, y = h - u * (0.08 + r() * 0.62), z = u * (0.028 + r() * 0.03); glow(b, x, y, z * 6, 'rgba(150,240,255,A)', 0.55); b.fillStyle = '#eaffff'; for (let q = 0; q < 5; q++) { const a = q / 5 * TAU; b.beginPath(); b.ellipse(x + Math.cos(a) * z, y + Math.sin(a) * z, z * 0.85, z * 0.5, a, 0, TAU); b.fill(); } b.fillStyle = '#ffe9a0'; b.beginPath(); b.arc(x, y, z * 0.5, 0, TAU); b.fill(); }
    // 떠다니는 반딧불: 자리만 정하고 움직임은 매번 그림
    const fly = []; for (let i = 0; i < 44; i++) fly.push({ x: r() * w, y: h - u * (0.5 + r() * 5.2), u: u * (0.035 + r() * 0.05), p: r() * 99, v: 0.3 + r() * 0.8 }); return fly;
  }

  function raid(b, o, key) {
    const { w, h, u } = o, r = rng(907 + key.length * 31), X0 = w / 2, C = RAID[key] || RAID.raul, [top, low, lt, dk, rk] = C, rgba = (() => { const q = [1, 3, 5].map((i) => parseInt(lt.slice(i, i + 2), 16)).join(','); return `rgba(${q},A)`; })();
    const sk = b.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, top); sk.addColorStop(0.9, low); b.fillStyle = sk; b.fillRect(0, 0, w, h);
    // 커다란 달(보스의 빛)
    const mx = X0 + u * 3.1, my = h - u * 4.5, mr = u * 1.75; glow(b, mx, my, mr * 4.2, rgba, 0.55); b.fillStyle = lt; b.beginPath(); b.arc(mx, my, mr, 0, TAU); b.fill();
    b.save(); b.beginPath(); b.arc(mx, my, mr, 0, TAU); b.clip(); for (let i = 0; i < 17; i++) { b.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.08})`; b.beginPath(); b.ellipse(mx + (r() - 0.5) * mr * 2, my + (r() - 0.5) * mr * 2, mr * (0.08 + r() * 0.24), mr * (0.06 + r() * 0.2), 0, 0, TAU); b.fill(); } const sh = b.createRadialGradient(mx - mr * 0.4, my - mr * 0.4, mr * 0.3, mx, my, mr); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.42)'); b.fillStyle = sh; b.fillRect(mx - mr, my - mr, mr * 2, mr * 2); b.restore();
    // 소용돌이치는 구름
    const puff = (x, y, L, k, an, c, a) => { b.save(); b.translate(x, y); b.rotate(an); b.scale(1, k); const g = b.createRadialGradient(0, 0, 0, 0, 0, L); g.addColorStop(0, c.replace('A', a)); g.addColorStop(0.5, c.replace('A', a * 0.55)); g.addColorStop(1, c.replace('A', 0)); b.fillStyle = g; b.fillRect(-L, -L, L * 2, L * 2); b.restore(); };
    for (let i = 0; i < 150; i++) { const a = r() * TAU, d = u * (2.2 + r() * 10), x = mx + Math.cos(a) * d * 1.6, y = my + Math.sin(a) * d * 0.5 - u * 0.5, L = u * (1.4 + r() * 2.8), lit = r() < 0.5; puff(x, y, L, 0.13 + r() * 0.1, Math.sin(a * 2) * 0.16, lit ? rgba : 'rgba(0,0,0,A)', lit ? 0.1 + r() * 0.12 * (1 - d / (u * 14)) : 0.16 + r() * 0.2); }
    // 겹겹의 바위산
    [[0.5, 3.4, 1.5], [0.24, 2.3, 1.2], [0.06, 1.35, 0.9]].forEach(([t, hh, v], q) => {
      const c = mix(rk, low, t), d = mix(dk, rk, 0.4 + t), st = u * (1.1 - q * 0.2); let px = -st, py = h - u * hh, P = [[px, py]];
      while (px < w + st) { px += st * (0.5 + r()); py = h - u * (hh + (r() - 0.35) * v * 1.5); P.push([px, py]); }
      b.fillStyle = d; b.beginPath(); b.moveTo(-st, h); P.forEach((p) => b.lineTo(p[0], p[1])); b.lineTo(w + st, h); b.closePath(); b.fill();
      b.fillStyle = c; for (let i = 1; i < P.length - 1; i++) { const [x, y] = P[i], [x1, y1] = P[i + 1]; if (y1 < y) continue; b.beginPath(); b.moveTo(x, y); b.lineTo(x1, y1); b.lineTo(x + (x1 - x) * 0.55, Math.min(h, y1 + u * 0.9)); b.lineTo(x + (x1 - x) * 0.12, y + (h - y) * 0.45); b.closePath(); b.fill(); }
    });
    // 무너진 돌기둥과 아치
    const stone = (x, ww, hh, lean) => { b.save(); b.translate(x, h); b.rotate(lean); const g = b.createLinearGradient(-ww, 0, ww, 0); g.addColorStop(0, dk); g.addColorStop(0.55, rk); g.addColorStop(0.82, mix(rk, lt, 0.4)); g.addColorStop(1, dk); b.fillStyle = g; b.beginPath(); b.moveTo(-ww, u * 0.2); b.lineTo(-ww * 0.9, -hh); const n = 5; for (let i = 1; i < n; i++) b.lineTo(-ww * 0.9 + ww * 1.8 * i / n, -hh - (r() - 0.35) * ww * 1.1); b.lineTo(ww * 0.9, -hh + ww * 0.3); b.lineTo(ww, u * 0.2); b.closePath(); b.fill();
      b.strokeStyle = 'rgba(0,0,0,.35)'; b.lineWidth = Math.max(1, u * 0.02); for (let i = -2; i <= 2; i++) { b.beginPath(); b.moveTo(ww * i * 0.34, 0); b.lineTo(ww * i * 0.31, -hh + ww * 0.5); b.stroke(); } for (let y = u * 0.8; y < hh; y += u * (0.7 + r() * 0.3)) { b.beginPath(); b.moveTo(-ww, -y); b.lineTo(ww, -y + (r() - 0.5) * u * 0.06); b.stroke(); }
      b.fillStyle = mix(dk, rk, 0.7); b.fillRect(-ww * 1.25, -u * 0.34, ww * 2.5, u * 0.5); b.restore(); };
    for (let i = -6; i <= 6; i++) { if (i === 1) continue; stone(X0 + (i * 2.35 + (r() - 0.5) * 0.7) * u, u * (0.25 + r() * 0.08), u * (1.5 + r() * 3.1), (r() - 0.5) * 0.12); }
    { const ax = X0 - u * 4.1, R = u * 1.55; b.lineWidth = u * 0.42; b.strokeStyle = mix(dk, rk, 0.8); b.beginPath(); b.arc(ax, h - u * 2.3, R, Math.PI, Math.PI * 1.72); b.stroke(); b.lineWidth = u * 0.06; b.strokeStyle = mix(rk, lt, 0.45); b.beginPath(); b.arc(ax, h - u * 2.3, R + u * 0.2, Math.PI * 1.02, Math.PI * 1.7); b.stroke(); stone(ax - R, u * 0.24, u * 2.35, 0); stone(ax + R, u * 0.24, u * 1.5, 0.05); }
    // 맹수가 할퀸 자국이 난 큰 바위
    { const x = X0 - u * 0.4, y = h; b.fillStyle = dk; b.beginPath(); b.moveTo(x - u * 1.7, y); b.lineTo(x - u * 1.35, y - u * 1.0); b.lineTo(x - u * 0.5, y - u * 1.55); b.lineTo(x + u * 0.6, y - u * 1.3); b.lineTo(x + u * 1.5, y - u * 0.6); b.lineTo(x + u * 1.75, y); b.closePath(); b.fill(); b.fillStyle = mix(dk, rk, 0.6); b.beginPath(); b.moveTo(x - u * 0.5, y - u * 1.55); b.lineTo(x + u * 0.6, y - u * 1.3); b.lineTo(x + u * 0.3, y - u * 0.3); b.lineTo(x - u * 0.7, y - u * 0.5); b.closePath(); b.fill();
      for (let i = 0; i < 4; i++) { const cx = x - u * 0.55 + i * u * 0.27; b.fillStyle = lt; b.beginPath(); b.moveTo(cx + u * 0.16, y - u * 1.28 + i * u * 0.05); b.quadraticCurveTo(cx - u * 0.02, y - u * 0.85, cx - u * 0.14, y - u * 0.42); b.quadraticCurveTo(cx + u * 0.08, y - u * 0.8, cx + u * 0.16, y - u * 1.28 + i * u * 0.05); b.fill(); glow(b, cx, y - u * 0.85, u * 0.4, rgba, 0.22); } }
    for (let i = 0; i < 90; i++) { const x = r() * w, z = u * (0.08 + r() * 0.24); b.fillStyle = mix(dk, rk, r()); b.beginPath(); b.moveTo(x - z, h + 1); b.lineTo(x - z * 0.5, h - z * 0.9); b.lineTo(x + z * 0.4, h - z); b.lineTo(x + z, h + 1); b.closePath(); b.fill(); }
    const fg = b.createLinearGradient(0, h - u * 2.4, 0, h); fg.addColorStop(0, rgba.replace('A', 0)); fg.addColorStop(1, rgba.replace('A', 0.2)); b.fillStyle = fg; b.fillRect(0, 0, w, h);
    // 피어오르는 불티
    const em = []; for (let i = 0; i < 46; i++) em.push({ x: r() * w, y: h, u: u * (0.025 + r() * 0.04), p: r() * 99, v: 0.5 + r() * 1.1, em: lt, H: u * (3 + r() * 4) }); return em;
  }
  function wall(a, b, o) { return a === 'forest' ? forest(b, o) : raid(b, o, keyOf(a)); }
  // 매 화면: 반딧불·불티(가벼운 점만)
  function motes(ctx, list, ox, oy, W) {
    const t = performance.now() / 1000; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const q of list) { let x = q.x - ox + Math.sin(t * q.v + q.p) * q.u * 9, y = q.y + oy, a = 0.35 + 0.65 * Math.max(0, Math.sin(t * q.v * 1.7 + q.p * 3)); if (q.em) { const k = (t * q.v * 0.16 + q.p) % 1; y -= k * q.H; a = (1 - k) * 0.9; } else y += Math.cos(t * q.v * 0.8 + q.p) * q.u * 6;
      if (x < -20 || x > W + 20) continue; ctx.globalAlpha = a; ctx.fillStyle = q.em || '#bff4ff'; ctx.beginPath(); ctx.arc(x, y, q.u, 0, TAU); ctx.fill(); ctx.globalAlpha = a * 0.25; ctx.beginPath(); ctx.arc(x, y, q.u * 3, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  return { has, floor, wall, motes };
})();
