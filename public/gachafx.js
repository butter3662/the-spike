// 뽑기 연출: 서사라의 토스 → 화면을 누르는 순간 백시우가 때림 → 결과에 따라 갈림 → 공이 색으로 빛나며 공으로 급격히 줌인
//  0 파랑: 김희성이 블로킹(A- 미만·코인) · 1 보라: 블로킹을 넘고 리시아가 받음(A- ~ A+) · 2 금: 수비 실패(S-·S) · 3 빨강: 천둥과 함께 백시우가 각성, 수비 실패(S+)
(function () {
  'use strict';
  const COL = ['#38a8ff', '#a64dff', '#ffc21f', '#ff2430'], RGB = ['56,168,255', '166,77,255', '255,194,31', '255,36,48'], INK = '#0b1236', TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ez = (u) => u * u * (3 - 2 * u);
  const TOSS = 1.0, HIT = [-0.62, 3.52], HX = 0.33; // 토스가 타점에 오는 시각 · 타점 · 김희성 손이 있는 자리
  const END = [[HX, 2.98], [4.72, 0.86], [3.7, 0.11], [3.7, 0.11]], FLY = [0.075, 0.27, 0.27, 0.19]; // 공이 멈추는 자리 · 때린 뒤 걸리는 시간
  function play(cv, tier, done) {
    const SC = VB.scene, SFX = SC.SFX, snd = (f) => { try { f(); } catch (e) {} };
    const A = { sara: { cid: 26, f: 1, x: -2.25, y: 0, pose: 'ready', idx: 71 }, siu: { cid: 58, f: 1, x: -4.6, y: 0, pose: 'ready', idx: 72 }, hee: { cid: 7, f: -1, x: 0.62, y: 0, pose: 'ready', idx: 73 }, lis: { cid: 31, f: -1, x: 5.2, y: 0, pose: 'ready', idx: 74, fit: 'uni' } };
    let on = true, last = 0, t = 0, tap = false, th = -1, strike = -1, hitT = -1, C = { x: -1.6, y: 2.05, z: 1 }, B = { x: -5.2, y: 3.4, r: 0 }, trail = [], parts = [], shake = 0, white = 0, dark = 0, fin = false, said = {};
    const once = (k, f) => { if (!said[k]) { said[k] = 1; f(); } };
    const pre = tier === 3 ? 0.62 : 0; // 각성하는 시간
    function bolt(c, x0, y0, x1, y1, w, seed) { // 번개 한 줄기
      let z = seed * 9973 + 11; const R = () => (z = (z * 16807) % 2147483647) / 2147483647 - 0.5; c.beginPath(); c.moveTo(x0, y0); const n = 9, L = Math.hypot(x1 - x0, y1 - y0);
      for (let i = 1; i <= n; i++) c.lineTo(lerp(x0, x1, i / n) + (i < n ? R() * L * 0.16 : 0), lerp(y0, y1, i / n) + (i < n ? R() * L * 0.05 : 0)); c.lineJoin = 'miter'; c.lineWidth = w; c.stroke();
    }
    function logic(dt, now) {
      const { sara, siu, hee, lis } = A; t += dt;
      // 토스
      if (t < 0.26) { const u = t / 0.26; B.x = lerp(-5.2, sara.x + 0.12, u); B.y = lerp(3.4, 2.12, u * u); sara.pose = t > 0.1 ? 'setLoad' : 'ready'; }
      else { once('set', () => snd(() => SFX.set())); const u = clamp((t - 0.26) / (TOSS - 0.26), 0, 1); sara.pose = t < 0.7 ? 'setPush' : 'stand'; sara.y = 0.14 * Math.sin(Math.PI * clamp((t - 0.24) / 0.4, 0, 1));
        if (strike < 0 || t < strike) { B.x = lerp(sara.x + 0.12, HIT[0], u); B.y = lerp(2.12, HIT[1], u) + 4 * 1.05 * u * (1 - u); } }
      // 백시우: 달려와 뜀
      if (t < 0.52) { siu.x = lerp(-4.6, -1.3, t / 0.52); siu.spd = 5.5; siu.pose = 'ready'; } else if (strike < 0 || t < strike) { const u = clamp((t - 0.52) / (TOSS - 0.52), 0, 1); once('jump', () => snd(() => SFX.squeak())); siu.spd = 0; siu.pose = 'jump'; siu.x = lerp(-1.3, -0.98, u); siu.y = 1.24 * Math.sin(u * Math.PI / 2); }
      hee.pose = t > 0.66 ? 'charge' : 'ready';
      const hang = t >= TOSS && strike < 0;
      if (hang) { t = TOSS; const w = Math.sin(now / 420); siu.y = 1.24 + 0.035 * w; B.x = HIT[0]; B.y = HIT[1] + 0.03 * w; if (tap) strike = TOSS + pre; } // 누를 때까지 공중에 멈춰 기다림
      if (strike >= 0 && t < strike) { siu.y = 1.26; B.x = HIT[0]; B.y = HIT[1]; const u = (t - TOSS) / pre;
        once('awk', () => { snd(() => SFX.thunder()); shake = 1; white = 1; }); if (u > 0.22) { once('awk2', () => { siu.awk = true; white = 0.9; shake = 1; snd(() => SFX.fx('awaken', 0.8)); }); } }
      if (strike >= 0 && t >= strike) {
        once('hit', () => { snd(() => SFX.spike(1)); snd(() => SFX.fx('impact', tier === 3 ? 1 : 0.7)); if (tier === 3) snd(() => SFX.thunder()); shake = tier === 3 ? 1.3 : 0.7; white = tier === 3 ? 0.9 : 0.55; hitT = 0; });
        const q = t - strike, u = clamp(q / FLY[tier], 0, 1), E = END[tier]; siu.pose = q < 0.05 ? 'swing' : 'follow'; siu.q = 40; siu.y = Math.max(0, 1.24 - 4.2 * q * q);
        hee.pose = 'block'; hee.y = (tier === 0 ? 0.62 : 0.2) * clamp(0.75 + q * 6, 0, 1) - (q > 0.12 && tier ? 1.2 * (q - 0.12) : 0); hee.y = Math.max(0, hee.y); hee.q = 60;
        B.x = lerp(HIT[0], E[0], u); B.y = lerp(HIT[1], E[1], u);
        if (tier === 1) lis.pose = 'recv', lis.q = 30; if (tier >= 2) { lis.pose = u > 0.25 ? 'slide' : 'ready'; lis.q = 30; lis.x = 5.2 - 0.25 * clamp((u - 0.25) / 0.75, 0, 1) + 0.0; lis.spd = 0; }
        if (q < FLY[tier] + 0.02) trail.push([B.x, B.y, t]);
        if (u >= 1 && strike >= 0) once('end', () => { th = t; snd(() => (tier === 0 ? SFX.block(true) : tier === 1 ? SFX.bump() : SFX.floor(1))); snd(() => SFX.fx(['skill', 'dark', 'light', 'explode'][tier], 0.9)); shake = tier === 3 ? 1.6 : tier === 2 ? 1.1 : 0.7; white = 0.28;
          for (let i = 0; i < (tier === 3 ? 60 : 34); i++) { const a = tier >= 2 ? -Math.PI * Math.random() : TAU * Math.random(), v = 2 + 6 * Math.random(); parts.push([E[0], E[1], Math.cos(a) * v, -Math.sin(a) * v, 0.25 + 0.4 * Math.random(), 0]); } });
        if (th > 0 && tier === 1) { const e = t - th; B.y += 0.5 * e; } // 받아 올린 공이 살짝 뜸
      }
      for (const p of parts) { p[5] += dt; p[0] += p[2] * dt; p[1] += p[3] * dt; p[3] -= 9 * dt; }
      // 카메라
      const e = th > 0 ? t - th : 0; let g = [-1.6, 2.05, 1];
      if (t > 0.45) g = [-0.9, 2.35, 1.18]; if (hang) g = [-0.72, 2.7, 1.62 + 0.03 * Math.sin(now / 600)]; if (strike >= 0 && t < strike) g = [siu.x + 0.15, 2.55, 2.0];
      if (hitT >= 0) g = [lerp(-0.2, END[tier][0], clamp((t - strike) / FLY[tier], 0, 1)), tier === 0 ? 2.6 : 1.7, tier === 0 ? 1.55 : 1.25];
      const k = 1 - Math.exp(-dt * (hitT >= 0 ? 16 : 6)); if (!(e > 0.1)) { C.x += (g[0] - C.x) * k; C.y += (g[1] - C.y) * k; C.z = Math.exp(lerp(Math.log(C.z), Math.log(g[2]), k)); }
      else { const u = clamp((e - 0.1) / 0.5, 0, 1), p = u * u * u; if (!C.z0) C.z0 = [C.x, C.y, C.z]; const pan = 1 - Math.pow(1 - u, 4); C.x = lerp(C.z0[0], B.x, pan); C.y = lerp(C.z0[1], B.y, pan); C.z = C.z0[2] * Math.pow(46 / C.z0[2], p); once('zoom', () => snd(() => SFX.fx('gust', 0.7)));
        if (u >= 1 && !fin) { fin = true; done(); } } // 공으로 급격히 줌인
      B.r += dt * (hitT >= 0 ? 26 : 5); shake = Math.max(0, shake - dt * 3.2); white = Math.max(0, white - dt * 11); dark += ((hang || (strike >= 0 && t < strike) ? 1 : e > 0 ? 0.75 : 0) - dark) * (1 - Math.exp(-dt * 9));
      return { hang, e };
    }
    function frame(now) {
      if (!on || !cv.isConnected) { on = false; return; } requestAnimationFrame(frame);
      const W = cv.offsetWidth, H = cv.offsetHeight, d = Math.min(2, window.devicePixelRatio || 1); if (!W || !H) return; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
      let dt = last ? Math.min(0.034, (now - last) / 1000) : 0; last = now;
      if (th > 0 && t - th < 0.12) dt *= 0.45; // 닿는 순간 잠깐 느려짐
      const { hang, e } = logic(dt, now), c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
      const K = Math.min(H / 5.2, W / 8.4) * C.z, sx = shake ? (Math.random() - 0.5) * shake * 16 : 0, sy = shake ? (Math.random() - 0.5) * shake * 16 : 0, X = (x) => W / 2 + (x - C.x) * K + sx, Y = (y) => H * 0.5 - (y - C.y) * K + sy;
      const col = COL[tier], rgb = RGB[tier], red = tier === 3 && strike >= 0 && t >= TOSS;
      // 배경: 밤 경기장
      const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#13205c'); bg.addColorStop(1, '#2a4bb0'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = -3; i < 5; i++) { const x = X(i * 3); c.beginPath(); c.moveTo(x - K * 0.12, Y(7.5)); c.lineTo(x + K * 0.12, Y(7.5)); c.lineTo(x + K * 1.5, Y(0)); c.lineTo(x - K * 1.5, Y(0)); c.fill(); } // 조명
      if (K < 420) { c.fillStyle = 'rgba(11,18,54,.55)'; for (let r = 0; r < 2; r++) for (let i = -16; i < 24; i++) { const x = X(i * 0.62 + r * 0.31), y = Y(1.55 - r * 0.5) - Math.abs(Math.sin(now / 260 + i * 1.7 + r)) * K * 0.05; if (x < -K || x > W + K) continue; c.beginPath(); c.arc(x, y, K * 0.17, 0, TAU); c.rect(x - K * 0.25, y + K * 0.15, K * 0.5, K * 1.6); c.fill(); } } // 관중
      c.fillStyle = '#e8803a'; c.fillRect(0, Y(0.28), W, H + K); c.fillStyle = '#c9602a'; c.fillRect(0, Y(-0.28), W, H + K); c.strokeStyle = INK; c.lineWidth = Math.max(2, K * 0.03); c.beginPath(); c.moveTo(0, Y(0.28)); c.lineTo(W, Y(0.28)); c.stroke();
      c.strokeStyle = '#fff'; c.lineWidth = Math.max(2, K * 0.045); c.beginPath(); for (const x of [-9, -3, 0, 3, 9]) { c.moveTo(X(x) + K * 0.12, Y(0.28)); c.lineTo(X(x) - K * 0.16, Y(-0.3)); } c.moveTo(X(-9) - K * 0.16, Y(-0.3)); c.lineTo(X(9) - K * 0.16, Y(-0.3)); c.stroke();
      // 어두워지며 집중선
      if (dark > 0.02) { c.fillStyle = `rgba(6,8,30,${0.62 * dark})`; c.fillRect(0, 0, W, H); const fx = X(B.x), fy = Y(B.y), R = Math.hypot(W, H); c.fillStyle = e > 0 || red ? `rgba(${rgb},${0.55 * dark})` : `rgba(255,255,255,${0.2 * dark})`; c.beginPath(); const sd = Math.floor(now / 60);
        for (let i = 0; i < 46; i++) { const h = Math.abs(Math.sin(i * 78.2 + sd * 3.7) * 4375.85) % 1, a = (i + h * 0.7) / 46 * TAU, w = 0.012 + 0.022 * h, r0 = Math.min(W, H) * (0.36 + 0.3 * h); c.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0); c.lineTo(fx + Math.cos(a - w) * R, fy + Math.sin(a - w) * R); c.lineTo(fx + Math.cos(a + w) * R, fy + Math.sin(a + w) * R); } c.fill(); }
      const man = (a) => { const x = X(a.x), y = Y(a.y); if (K > 900 || x < -K * 2 || x > W + K * 2) return; c.fillStyle = 'rgba(11,18,54,.35)'; c.beginPath(); c.ellipse(x, Y(0), K * 0.42, K * 0.07, 0, 0, TAU); c.fill(); SC.fig(c, a, x, y, K * 1.36, now, dt); };
      const net = () => { const x = X(0), w = K * 0.05; c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(x - w / 2, Y(2.43), w, K * 1.0); c.fillStyle = '#fff'; c.fillRect(x - w, Y(2.45), w * 2, K * 0.09); c.fillStyle = INK; c.fillRect(x - w * 0.6, Y(1.43), w * 1.2, K * 1.5); };
      if (e > 0) { const q = Math.min(1, e / 0.12), r = K * (0.5 + 0.5 * q) * (tier === 3 ? 1.5 : 1.1), g = c.createRadialGradient(X(B.x), Y(B.y), 0, X(B.x), Y(B.y), r); g.addColorStop(0, `rgba(${rgb},${0.95 * q})`); g.addColorStop(0.4, `rgba(${rgb},${0.45 * q})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(X(B.x) - r, Y(B.y) - r, r * 2, r * 2); }
      net(); { const o = clamp(1 - (e - 0.1) / 0.16, 0, 1); if (o > 0) { c.globalAlpha = o; man(A.lis); c.globalAlpha = 1; } } man(A.sara); man(A.siu); man(A.hee);
      // 각성: 하늘에서 떨어지는 번개
      if (strike >= 0 && t < strike + 0.08 && tier === 3) { const n = Math.floor(now / 45); c.save(); c.shadowColor = '#9fd0ff'; c.shadowBlur = 24; for (let i = 0; i < 4; i++) { c.strokeStyle = i ? 'rgba(190,220,255,.8)' : '#fff'; bolt(c, X(A.siu.x) + (Math.sin(n * 3 + i * 2) * 0.9) * K, -20, X(A.siu.x) + (i - 1.5) * K * 0.08, Y(A.siu.y + 1), K * (i ? 0.02 : 0.05), n + i * 37); } c.restore(); }
      // 공 꼬리
      if (trail.length > 1) { const a = clamp(1 - (e || 0) / 0.25, 0, 1), n = trail.length; if (a > 0) { const p0 = trail[0], p1 = trail[n - 1], dx = X(p1[0]) - X(p0[0]), dy = Y(p1[1]) - Y(p0[1]), l = Math.hypot(dx, dy) || 1, w = K * (tier === 3 ? 0.2 : 0.115), nx = -dy / l * w, ny = dx / l * w; c.globalAlpha = a; const g = c.createLinearGradient(X(p0[0]), Y(p0[1]), X(p1[0]), Y(p1[1])); g.addColorStop(0, tier === 3 ? 'rgba(255,36,48,0)' : 'rgba(255,255,255,0)'); g.addColorStop(1, tier === 3 ? 'rgba(255,60,70,.95)' : 'rgba(255,255,255,.9)'); c.fillStyle = g; c.beginPath(); c.moveTo(X(p0[0]), Y(p0[1])); c.lineTo(X(p1[0]) + nx, Y(p1[1]) + ny); c.lineTo(X(p1[0]) - nx, Y(p1[1]) - ny); c.fill(); c.globalAlpha = 1; } }
      // 공(닿은 뒤 결과 색으로 물듦. S+는 때리는 순간부터 붉음)
      { const x = X(B.x), y = Y(B.y), r = K * 0.115, m = e > 0 ? clamp(e / 0.16, 0, 1) : tier === 3 && hitT >= 0 ? 0.8 : 0; if (hang) { const p = (now / 900) % 1; c.strokeStyle = `rgba(255,255,255,${0.9 * (1 - p)})`; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r * (1.2 + 2.2 * p), 0, TAU); c.stroke(); }
        c.save(); c.translate(x, y); c.rotate(B.r); VB.drawBall(c, 0, 0, r); c.restore(); if (m > 0) { c.globalAlpha = 0.72 * m; c.fillStyle = col; c.beginPath(); c.arc(x, y, r * 1.02, 0, TAU); c.fill(); c.globalAlpha = m; const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.45, 'rgba(255,255,255,.15)'); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha = 1; } }
      if (e > 0 && tier >= 2) { const q = clamp(e / 0.4, 0, 1); c.strokeStyle = `rgba(${rgb},${1 - q})`; c.lineWidth = K * 0.07 * (1 - q); for (const s of [1, 1.7]) { c.beginPath(); c.ellipse(X(B.x), Y(0.02), K * 1.5 * q * s, K * 0.3 * q * s, 0, 0, TAU); c.stroke(); } }
      for (const p of parts) if (p[5] < p[4]) { c.globalAlpha = 1 - p[5] / p[4]; c.fillStyle = p[4] > 0.45 ? '#fff' : col; const r = K * 0.035; c.fillRect(X(p[0]) - r, Y(p[1]) - r, r * 2, r * 2); } c.globalAlpha = 1;
      if (white > 0) { c.fillStyle = `rgba(255,255,255,${white})`; c.fillRect(0, 0, W, H); }
      if (e > 0.42) { c.fillStyle = `rgba(${rgb},${clamp((e - 0.42) / 0.18, 0, 1) * 0.85})`; c.fillRect(0, 0, W, H); }
    }
    requestAnimationFrame(frame);
    return { tap() { if (strike >= 0 && t > strike && !fin) { fin = true; done(); } else tap = true; }, stop() { on = false; }, get waiting() { return t >= TOSS && strike < 0; }, get struck() { return strike >= 0; } };
  }
  window.GachaFx = { play, COL };
})();
