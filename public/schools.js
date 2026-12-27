// 학교마다 다른 배경: 체육관 벽(경기·스토리 장면), 바닥 색, 정문. 벽 그림은 한 번만 그려 두므로 경기 중 부담은 없음
//  of(글자): 글자에 학교 이름이 들어 있으면 그 학교 · floor: 바닥 색 · wall: 벽 그리기 · gate: 정문 그리기
(function () {
  const TAU = Math.PI * 2, NAMES = ['대지고', '근육고', '요정고', '철벽고', '예술고', '자강고', '선림고', '서명고', '인페르노 네로'];
  const of = (t) => { t = String(t || ''); if (t === '네로 2군' || /선림/.test(t)) return /선림/.test(t) ? '선림고' : '인페르노 네로'; return NAMES.find((n) => t.includes(n)) || null; };
  // 바깥 위·아래, 코트 위·아래, 벽 밑 띠
  const floor = {
    대지고: ['#a8703c', '#c98e54', '#d9a566', '#e8bd82', '#7a4c28'], 근육고: ['#3a3536', '#4b4446', '#a5482f', '#c2603f', '#2a2526'], 요정고: ['#4f7a48', '#6b9a5c', '#a88a5a', '#c4a673', '#3c5a34'],
    철벽고: ['#565e69', '#6d7682', '#7f95ab', '#9bb0c4', '#3a414b'], 예술고: ['#5a2438', '#74314a', '#a8743e', '#c08d55', '#3a1424'], 자강고: ['#1d2129', '#2a303b', '#3b4350', '#4b5564', '#12151b'],
    선림고: ['#6e4a2a', '#8a6038', '#b9a468', '#cdba80', '#4a2e1a'], 서명고: ['#1f3f7c', '#2d55a0', '#4f8fd0', '#6aa8e2', '#16294f'], '인페르노 네로': ['#1c1214', '#2c1a1c', '#7e2418', '#9c3322', '#140c0e'],
  };
  function kit(b, X, Y, u) {
    const K = { b, X, Y, u };
    K.box = (x, y, w, h, c) => { b.fillStyle = c; b.fillRect(X(x), Y(y + h), w * u, h * u); };
    K.rbox = (x, y, w, h, r, c) => { b.fillStyle = c; b.beginPath(); b.roundRect(X(x), Y(y + h), w * u, h * u, r * u); b.fill(); };
    K.poly = (p, c) => { b.fillStyle = c; b.beginPath(); p.forEach((q, i) => (i ? b.lineTo(X(q[0]), Y(q[1])) : b.moveTo(X(q[0]), Y(q[1])))); b.closePath(); b.fill(); };
    K.circ = (x, y, r, c) => { b.fillStyle = c; b.beginPath(); b.arc(X(x), Y(y), r * u, 0, TAU); b.fill(); };
    K.ring = (x, y, r, w, c) => { b.strokeStyle = c; b.lineWidth = w * u; b.beginPath(); b.arc(X(x), Y(y), r * u, 0, TAU); b.stroke(); };
    K.line = (p, w, c) => { b.strokeStyle = c; b.lineWidth = w * u; b.lineCap = 'round'; b.lineJoin = 'round'; b.beginPath(); p.forEach((q, i) => (i ? b.lineTo(X(q[0]), Y(q[1])) : b.moveTo(X(q[0]), Y(q[1])))); b.stroke(); };
    K.text = (t, x, y, z, c, f) => { b.fillStyle = c; b.font = `900 ${z * u}px ${f || 'sans-serif'}`; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText(t, X(x), Y(y)); };
    K.vtext = (t, x, y, z, c, f) => [...t].forEach((q, i, a) => K.text(q, x, y + ((a.length - 1) / 2 - i) * z * 1.18, z, c, f));
    K.glow = (x, y, r, c, a) => { const g = b.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * u); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); b.fillStyle = g; b.fillRect(X(x - r), Y(y + r), r * 2 * u, r * 2 * u); };
    K.grad = (y0, y1, ...cs) => { const g = b.createLinearGradient(0, Y(y1), 0, Y(y0)); cs.forEach((c, i) => g.addColorStop(i / (cs.length - 1), c)); return g; }; // 위 → 아래
    K.arch = (x, y, w, h, c) => { b.fillStyle = c; b.beginPath(); b.moveTo(X(x), Y(y)); b.lineTo(X(x), Y(y + h - w / 2)); b.arc(X(x + w / 2), Y(y + h - w / 2), w / 2 * u, Math.PI, 0); b.lineTo(X(x + w), Y(y)); b.fill(); };
    K.star = (x, y, r, c) => K.poly(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU - Math.PI / 2, q = i % 2 ? r * 0.45 : r; return [x + Math.cos(a) * q, y - Math.sin(a) * q]; }), c);
    K.flame = (x, y, z) => { for (const [w, h, c] of [[0.5, 1, '#d0301e'], [0.36, 0.76, '#f08a2a'], [0.2, 0.46, '#ffe08a']]) { b.fillStyle = c; b.beginPath(); b.moveTo(X(x), Y(y + h * z)); b.bezierCurveTo(X(x + w * z * 0.25), Y(y + h * z * 0.65), X(x + w * z * 0.9), Y(y + h * z * 0.45), X(x + w * z * 0.5), Y(y)); b.lineTo(X(x - w * z * 0.5), Y(y)); b.bezierCurveTo(X(x - w * z * 0.9), Y(y + h * z * 0.4), X(x - w * z * 0.2), Y(y + h * z * 0.55), X(x), Y(y + h * z)); b.fill(); } };
    K.barbell = (x, y, w, n, c) => { K.box(x - w / 2, y - 0.025, w, 0.05, '#c9ced6'); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const r = 0.34 - i * 0.05, px = x + s * (w / 2 - 0.12 - (n - 1 - i) * 0.0 - i * 0.11); K.rbox(px - 0.045, y - r, 0.09, r * 2, 0.03, i % 2 ? '#2b2b30' : c || '#c23a2a'); } };
    return K;
  }
  // 벽: 가운데 x = 0, 바닥 y = 0 (m). N = 좌우 끝, H = 맨 위
  const W = {
    대지고(K, N, H) { // 오래된 나무 체육관: 무대, 벚꽃이 보이는 창, 손글씨 현수막
      const { b, box, circ, text, poly } = K; b.fillStyle = K.grad(0, H, '#c9a878', '#f0dfbd', '#f6ebd2'); b.fillRect(K.X(-N), K.Y(H), N * 2 * K.u, H * K.u);
      box(-N, 0, N * 2, 1.25, '#a8713e'); for (let x = -N; x < N; x += 0.42) box(x, 0, 0.03, 1.25, 'rgba(70,38,14,.35)'); box(-N, 1.22, N * 2, 0.1, '#7a4c28');
      for (let x = -24; x < 25; x += 4) { box(x - 0.1, 0, 0.2, H, '#8a5a34'); if (Math.abs(x + 2) < 3) continue; box(x + 0.75, 1.75, 2.5, 1.9, '#fdf8ea'); box(x + 0.85, 1.85, 2.3, 1.7, '#8fcbf2'); for (const [dx, dy, r, c] of [[0.5, 0.35, 0.42, '#f7a8c4'], [1.1, 0.55, 0.5, '#ffc6d9'], [1.75, 0.3, 0.42, '#f7a8c4'], [2.05, 0.7, 0.26, '#ffd9e6']]) { b.save(); b.beginPath(); b.rect(K.X(x + 0.85), K.Y(3.55), 2.3 * K.u, 1.7 * K.u); b.clip(); circ(x + 0.85 + dx, 1.85 + dy, r, c); b.restore(); } box(x + 1.97, 1.85, 0.06, 1.7, '#fdf8ea'); box(x + 0.85, 2.67, 2.3, 0.05, '#fdf8ea'); }
      // 무대(가운데)
      box(-4, 0, 8, 0.75, '#8f5f34'); box(-4, 0.72, 8, 0.08, '#6b4322'); box(-3.7, 0.8, 7.4, 2.9, '#4a2a20'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const w = 0.3; box(s > 0 ? 3.7 - (i + 1) * w : -3.7 + i * w, 0.8, w, 2.9, i % 2 ? '#a8372e' : '#c24a3c'); } for (let i = 0; i < 9; i++) { b.fillStyle = i % 2 ? '#b23f34' : '#93302a'; b.beginPath(); b.arc(K.X(-3.7 + 0.41 + i * 0.822), K.Y(3.7), 0.42 * K.u, 0, Math.PI); b.fill(); }
      K.rbox(-1.55, 1.7, 3.1, 1.05, 0.04, '#fbf6e8'); text('대지고 배구부', 0, 2.42, 0.34, '#2a2622'); text('떨어지기 전까진 안 끝났다', 0, 1.98, 0.2, '#c8402e');
      circ(5.6, 4.2, 0.36, '#6b4322'); circ(5.6, 4.2, 0.3, '#fffdf5'); K.line([[5.6, 4.4], [5.6, 4.2], [5.76, 4.12]], 0.035, '#2a2622');
      for (const x of [-9.8, 10.2]) { K.line([[x, 3.7], [x, 2.75]], 0.09, '#6d747c'); K.rbox(x - 0.75, 2.7, 1.5, 0.95, 0.04, '#fdfdfb'); b.strokeStyle = '#d0402e'; b.lineWidth = 0.05 * K.u; b.strokeRect(K.X(x - 0.25), K.Y(3.2), 0.5 * K.u, 0.38 * K.u); K.line([[x - 0.24, 2.78], [x + 0.24, 2.78]], 0.05, '#e2602e'); for (let i = 0; i < 5; i++) K.line([[x - 0.22 + i * 0.11, 2.76], [x - 0.14 + i * 0.07, 2.42]], 0.015, 'rgba(255,255,255,.85)'); }
      for (const x of [-7.4, 7.2]) { box(x, 0, 1.3, 0.8, '#3f6fb5'); box(x, 0.8, 1.3, 0.16, '#5b8bd0'); box(x + 0.1, 0.96, 1.1, 0.16, '#e8e2d2'); } // 뜀틀·매트
      for (let x = -N; x < N; x += 2.4) box(x, 5.1, 0.12, H, '#8a5a34'); box(-N, 5, N * 2, 0.2, '#7a4c28');
      return { x: -9.2, y: 4.1 };
    },
    근육고(K, N, H) { // 붉은 벽돌 + 역기 선반
      const { b, box, circ, text } = K; box(-N, 0, N * 2, H, '#8e4632'); for (let y = 0, r = 0; y < H; y += 0.22, r++) { box(-N, y, N * 2, 0.022, '#6a3222'); for (let x = -N + (r % 2) * 0.28; x < N; x += 0.56) { box(x, y, 0.022, 0.22, '#6a3222'); if ((r * 7 + Math.round(x * 5)) % 9 === 0) box(x + 0.02, y + 0.02, 0.53, 0.19, 'rgba(255,200,150,.10)'); } }
      box(-N, 0, N * 2, 0.5, '#2f2b2d'); box(-N, 0.48, N * 2, 0.06, '#d8a030');
      for (let x = -22; x < 24; x += 8.4) { // 역기 선반
        for (const d of [0, 3]) box(x + d, 0, 0.12, 2.7, '#3b3e46'); for (const [y, n, c] of [[0.85, 3, '#c23a2a'], [1.55, 3, '#2e62b0'], [2.25, 2, '#d8a030']]) { box(x, y - 0.12, 3.12, 0.07, '#565b66'); K.barbell(x + 1.56, y + 0.18, 3.5, n, c); }
      }
      for (let x = -18; x < 24; x += 8.4) { for (let i = 0; i < 5; i++) { const q = x + i * 0.52; box(q, 0.62, 0.34, 0.07, '#c9ced6'); K.rbox(q - 0.06, 0.52, 0.13, 0.27, 0.03, '#24242a'); K.rbox(q + 0.27, 0.52, 0.13, 0.27, 0.03, '#24242a'); } box(x - 0.15, 0.42, 2.8, 0.09, '#565b66'); // 아령
        K.rbox(x + 0.1, 1.45, 2.3, 1.65, 0.05, '#f2e6c8'); K.line([[x + 0.6, 1.75], [x + 1.15, 1.8], [x + 1.6, 2.1], [x + 1.55, 2.6]], 0.26, '#d89468'); circ(x + 1.2, 2.08, 0.26, '#d89468'); circ(x + 1.55, 2.68, 0.17, '#d89468'); text('근육은 배신하지 않는다', x + 1.25, 2.95, 0.15, '#a8301e'); }
      for (const x of [-1.6, 6.4]) { K.line([[x, 4.6], [x, 2.6]], 0.05, '#8a8f98'); K.rbox(x - 0.28, 1.1, 0.56, 1.5, 0.16, '#a8301e'); box(x - 0.28, 1.75, 0.56, 0.1, '#f4ead6'); } // 샌드백
      K.rbox(-6.2, 3.35, 5.6, 1.0, 0.06, '#24242a'); text('근육고등학교', -3.4, 3.86, 0.56, '#f0b030'); K.barbell(2.6, 3.9, 3.4, 3, '#d8a030');
      for (let x = -20; x < N; x += 5) { box(x, 5.2, 2.6, 1.2, '#4a5866'); box(x + 0.08, 5.28, 2.44, 1.04, '#f0c890'); box(x + 1.26, 5.28, 0.08, 1.04, '#4a5866'); }
      return { x: 8.5, y: 3.5 };
    },
    요정고(K, N, H) { // 숲속 통나무 체육관
      const { b, box, circ, poly } = K; for (let y = 0; y < H; y += 0.42) { b.fillStyle = K.grad(y, y + 0.42, '#b98a55', '#9a6c3e', '#75502c'); b.fillRect(K.X(-N), K.Y(y + 0.42), N * 2 * K.u, 0.43 * K.u); }
      for (let x = -23; x < 24; x += 4.6) { // 아치 창 너머 숲
        K.arch(x - 0.12, 0.85, 3.04, 3.34, '#5a3c20'); K.arch(x, 0.95, 2.8, 3.12, '#bfe8c0'); b.save(); b.beginPath(); b.moveTo(K.X(x), K.Y(0.95)); b.lineTo(K.X(x), K.Y(2.67)); b.arc(K.X(x + 1.4), K.Y(2.67), 1.4 * K.u, Math.PI, 0); b.lineTo(K.X(x + 2.8), K.Y(0.95)); b.clip();
        for (const [dx, z, c] of [[0.3, 1.1, '#5fa85a'], [2.5, 1.25, '#4c9450'], [1.35, 0.8, '#86cc7c']]) { box(x + dx - 0.07, 0.9, 0.14, 1.2 * z, '#6b4a2c'); for (const [ex, ey, r] of [[-0.35, 1.5, 0.45], [0.35, 1.55, 0.45], [0, 1.95, 0.55]]) circ(x + dx + ex * z, 0.95 + ey * z * 0.9, r * z, c); } box(x, 0.95, 2.8, 0.25, '#4f8a48'); K.glow(x + 1.4, 3, 1.8, '255,255,210', 0.55); b.restore(); box(x + 1.36, 0.95, 0.08, 3.1, '#5a3c20'); box(x, 2.4, 2.8, 0.07, '#5a3c20');
        // 덩굴과 버섯
        for (let i = 0; i < 9; i++) { const vx = x - 0.95 + Math.sin(i * 1.3) * 0.12, vy = 4.6 - i * 0.42; circ(vx - 0.1, vy, 0.11, '#4f9a48'); circ(vx + 0.11, vy - 0.18, 0.1, '#74bb5c'); if (i % 3 === 1) circ(vx, vy - 0.05, 0.055, '#fff3b0'); }
        const m = x - 0.9; box(m - 0.09, 0, 0.18, 0.42, '#f4ead6'); b.fillStyle = '#d8452e'; b.beginPath(); b.arc(K.X(m), K.Y(0.4), 0.33 * K.u, Math.PI, 0); b.fill(); for (const [dx, dy] of [[-0.16, 0.52], [0.05, 0.62], [0.18, 0.48]]) circ(m + dx, dy, 0.045, '#fff'); box(m + 0.33, 0, 0.1, 0.22, '#f4ead6'); b.fillStyle = '#e88a3a'; b.beginPath(); b.arc(K.X(m + 0.38), K.Y(0.2), 0.18 * K.u, Math.PI, 0); b.fill();
      }
      for (let i = 0; i < 90; i++) { const x = -N + i * N * 2 / 90, y = 4.75 - 0.3 * Math.abs(Math.sin(i * 0.38)); circ(x, y, 0.05, i % 3 ? '#ffe9a0' : '#ffc0d8'); if (i % 3 === 0) K.glow(x, y, 0.3, '255,235,160', 0.5); }
      K.rbox(-3.1, 4.95, 6.2, 0.85, 0.2, '#6b4526'); K.text('요정고등학교', 0, 5.38, 0.5, '#fff0c0'); for (const s of [-1, 1]) { b.fillStyle = 'rgba(230,250,255,.8)'; for (const [a, r] of [[0.5, 0.34], [-0.4, 0.26]]) { b.beginPath(); b.ellipse(K.X(s * 3.5), K.Y(5.4 + a * 0.35), r * K.u, r * 0.5 * K.u, -s * a, 0, TAU); b.fill(); } }
      return { x: -8.6, y: 5.0 };
    },
    철벽고(K, N, H) { // 콘크리트와 철판. 벽에 키를 잰 선 두 개
      const { b, box, circ, text } = K; b.fillStyle = K.grad(0, H, '#7b838e', '#9aa2ad', '#8b939f'); b.fillRect(K.X(-N), K.Y(H), N * 2 * K.u, H * K.u);
      for (let x = -24, i = 0; x < N; x += 2.4, i++) { box(x, 0, 0.04, H, 'rgba(30,36,46,.45)'); for (const y of [1.6, 3.2, 4.8]) { box(x, y, 2.4, 0.04, 'rgba(30,36,46,.4)'); for (const [dx, dy] of [[0.3, 0.35], [2.1, 0.35], [0.3, 1.25], [2.1, 1.25]]) circ(x + dx, y - 1.6 + dy, 0.045, 'rgba(40,46,56,.6)'); } if (i % 3 === 1) { box(x + 0.75, 3.55, 0.9, 0.34, '#2a3038'); box(x + 0.8, 3.6, 0.8, 0.24, '#c8d8e8'); } }
      for (let x = -22; x < N; x += 9.6) { b.fillStyle = K.grad(0, 2.9, '#6a7380', '#4c545f'); b.fillRect(K.X(x), K.Y(2.9), 3.4 * K.u, 2.9 * K.u); box(x + 1.66, 0, 0.08, 2.9, '#2a3038'); for (let y = 0.2; y < 2.9; y += 0.5) for (const d of [0.14, 1.5, 1.9, 3.26]) circ(x + d, y, 0.055, '#aeb6c0'); for (const y of [0.75, 2.05]) box(x, y, 3.4, 0.16, '#3a414b'); K.ring(x + 1.3, 1.45, 0.14, 0.05, '#c8ccd2'); K.ring(x + 2.1, 1.45, 0.14, 0.05, '#c8ccd2'); } // 철문
      // 키 표시: 권두팔 · 윤태오
      K.line([[3.1, 0.2], [3.1, 2.3]], 0.03, '#3a414b'); for (let i = 0; i < 9; i++) box(3.1, 0.4 + i * 0.22, i % 2 ? 0.1 : 0.18, 0.02, '#3a414b'); box(3.1, 1.9, 0.75, 0.045, '#c8402e'); text('두팔', 4.15, 1.9, 0.17, '#c8402e'); box(3.1, 2.06, 0.75, 0.045, '#2e62b0'); text('태오', 4.15, 2.12, 0.17, '#2e62b0');
      K.rbox(-4.6, 1.95, 5.4, 1.05, 0.05, '#2f353f'); text('철벽고등학교', -1.9, 2.5, 0.56, '#dfe5ec');
      for (let x = -N; x < N; x += 0.6) { b.fillStyle = Math.round(x / 0.6) % 2 ? '#d8a830' : '#24282f'; K.poly([[x, 0], [x + 0.6, 0], [x + 0.8, 0.3], [x + 0.2, 0.3]], b.fillStyle); }
      return { x: 7.4, y: 3.9 };
    },
    예술고(K, N, H) { // 극장: 금빛 발코니석, 커튼, 스포트라이트
      const { b, box, circ, text } = K; b.fillStyle = K.grad(0, H, '#3a1830', '#54223e', '#2a1024'); b.fillRect(K.X(-N), K.Y(H), N * 2 * K.u, H * K.u);
      box(-N, 0, N * 2, 0.7, '#6e4a26'); box(-N, 0.66, N * 2, 0.09, '#e0b860'); for (let x = -N; x < N; x += 1.6) { K.rbox(x + 0.15, 0.12, 1.3, 0.42, 0.04, '#825a30'); }
      for (let x = -N, i = 0; x < N; x += 0.5, i++) { if (Math.abs(x + 0.25) < 4.2) continue; b.fillStyle = ['#8e1f34', '#b32a44', '#a0263e'][i % 3]; b.fillRect(K.X(x), K.Y(3.5), 0.51 * K.u, 2.76 * K.u); }
      box(-4.2, 0.75, 8.4, 2.75, '#1a0c18'); for (const [x, c] of [[-1.8, '255,235,190'], [1.8, '215,195,255']]) { b.fillStyle = K.grad(0.75, 3.5, `rgba(${c},.08)`, `rgba(${c},.38)`); b.beginPath(); b.moveTo(K.X(x - 0.12), K.Y(3.5)); b.lineTo(K.X(x + 0.12), K.Y(3.5)); b.lineTo(K.X(x + 1.2), K.Y(0.75)); b.lineTo(K.X(x - 1.2), K.Y(0.75)); b.fill(); }
      // 웃는 가면 · 우는 가면
      for (const [x, s, c] of [[-0.75, 1, '#fff3d8'], [0.75, -1, '#cfc6ea']]) { b.fillStyle = c; b.beginPath(); b.ellipse(K.X(x), K.Y(2.15), 0.52 * K.u, 0.66 * K.u, -s * 0.12, 0, TAU); b.fill(); for (const d of [-0.2, 0.2]) { b.strokeStyle = '#2a1024'; b.lineWidth = 0.06 * K.u; b.beginPath(); b.arc(K.X(x + d), K.Y(2.28 - s * 0.05), 0.12 * K.u, s > 0 ? Math.PI : 0, s > 0 ? TAU : Math.PI); b.stroke(); } b.beginPath(); b.arc(K.X(x), K.Y(s > 0 ? 1.98 : 1.68), 0.25 * K.u, s > 0 ? 0.2 : Math.PI + 0.2, s > 0 ? Math.PI - 0.2 : TAU - 0.2); b.stroke(); }
      box(-N, 3.45, N * 2, 0.14, '#e0b860'); for (let x = -N, i = 0; x < N; x += 1.3, i++) { b.fillStyle = i % 2 ? '#a0263e' : '#7e1a2e'; b.beginPath(); b.arc(K.X(x + 0.65), K.Y(3.46), 0.66 * K.u, 0, Math.PI); b.fill(); circ(x, 3.38, 0.07, '#ffe9a8'); }
      for (let x = -23; x < N; x += 3.4) { K.arch(x, 4.3, 2.4, 2.1, '#e0b860'); K.arch(x + 0.12, 4.3, 2.16, 1.95, '#1a0c18'); K.rbox(x - 0.15, 3.75, 2.7, 0.75, 0.18, '#7a2a40'); box(x - 0.15, 4.4, 2.7, 0.1, '#e0b860'); for (const d of [0.55, 1.2, 1.85]) { circ(x + d, 4.85, 0.16, '#3a2030'); K.rbox(x + d - 0.22, 4.48, 0.44, 0.28, 0.1, '#46283a'); } K.glow(x + 1.2, 5.6, 0.9, '255,200,120', 0.35); }
      text('예 술 고 등 학 교', 0, 3.02, 0.3, '#ffe2a0'); return { x: -8.4, y: 5.6 };
    },
    자강고(K, N, H) { // 어두운 철골 훈련장, 거울 없는 벽, 붉은 등
      const { b, box, text } = K; b.fillStyle = K.grad(0, H, '#0f1218', '#1c212a', '#262d38'); b.fillRect(K.X(-N), K.Y(H), N * 2 * K.u, H * K.u);
      for (let x = -24; x < N; x += 3) { box(x, 0, 0.26, H, '#343c49'); box(x + 0.06, 0, 0.05, H, '#4a5464'); K.line([[x + 0.13, 3.4], [x + 3.13, H]], 0.09, '#2c3340'); K.line([[x + 3.13, 3.4], [x + 0.13, H]], 0.09, '#2c3340'); }
      for (let x = -22.5; x < N; x += 6) { box(x + 0.0, 0.35, 0.07, 2.7, '#ff4a3a'); K.glow(x, 1.7, 1.7, '255,60,45', 0.35); }
      box(-N, 3.2, N * 2, 0.22, '#343c49'); box(-N, 0, N * 2, 0.32, '#0b0d12');
      for (let x = -19.6; x < N; x += 6) { for (let k = 0; k < 1; k++) { K.rbox(x - 0.4, 0.55, 2.2, 2.3, 0.04, '#171b22'); b.strokeStyle = 'rgba(150,162,180,.3)'; b.lineWidth = 0.018 * K.u; b.beginPath(); for (let d = -2.3; d < 2.2; d += 0.22) { const x0 = Math.max(0, d), x1 = Math.min(2.2, d + 2.3); b.moveTo(K.X(x - 0.4 + x0), K.Y(0.55 + x0 - d)); b.lineTo(K.X(x - 0.4 + x1), K.Y(0.55 + x1 - d)); b.moveTo(K.X(x - 0.4 + x0), K.Y(2.85 - (x0 - d))); b.lineTo(K.X(x - 0.4 + x1), K.Y(2.85 - (x1 - d))); } b.stroke(); } } // 철망
      K.rbox(-4.2, 1.35, 4.4, 1.2, 0.03, '#0b0d12'); text('옆을 보지 마라', -2.0, 2.12, 0.42, '#e8ecf2'); text('벽만 봐라', -2.0, 1.62, 0.27, '#ff4a3a'); text('自 强', 3.2, 4.4, 1.1, 'rgba(210,220,235,.16)', 'serif');
      for (let x = -21; x < N; x += 7) { box(x, 5.0, 1.8, 0.16, '#dfe8f5'); K.glow(x + 0.9, 5.0, 2.1, '190,210,240', 0.28); }
      return { x: 6.6, y: 3.75 };
    },
    선림고(K, N, H) { // 나무 기둥과 창호, 붓글씨
      const { b, box, circ, text } = K; box(-N, 0, N * 2, H, '#e9dcc0'); box(-N, 0, N * 2, 0.65, '#7a5230'); box(-N, 0.62, N * 2, 0.08, '#4a2e1a');
      for (let x = -24, i = 0; x < N; x += 3, i++) { if (Math.abs(x + 1.5) > 2) { box(x + 0.35, 0.8, 2.45, 2.5, '#6b4526'); for (const d of [0, 1.24]) { box(x + 0.43 + d, 0.88, 1.1, 2.34, '#fbf6e6'); for (let k = 1; k < 4; k++) box(x + 0.43 + d, 0.88 + k * 0.58, 1.1, 0.035, '#8a6038'); for (let k = 1; k < 3; k++) box(x + 0.43 + d + k * 0.367, 0.88, 0.03, 2.34, '#8a6038'); } if (i % 2) K.glow(x + 1.6, 2.1, 1.3, '255,225,160', 0.45); } box(x - 0.13, 0, 0.26, H, '#5a3a22'); box(x - 0.07, 0, 0.05, H, '#7a5230'); }
      box(-N, 3.42, N * 2, 0.3, '#4a2e1a'); box(-1.05, 0.95, 2.1, 2.4, '#f7f1e2'); box(-1.15, 3.28, 2.3, 0.1, '#3a2416'); box(-1.15, 0.9, 2.3, 0.1, '#3a2416'); K.vtext('선림', 0, 2.15, 0.92, '#1c1816', 'serif'); box(0.6, 1.12, 0.24, 0.24, '#c8402e');
      for (const x of [-6, -3, 3, 6, 12, -12]) { K.line([[x, 3.45], [x, 3.12]], 0.03, '#2a1a10'); K.rbox(x - 0.24, 2.45, 0.48, 0.66, 0.14, '#e05a34'); box(x - 0.16, 3.08, 0.32, 0.06, '#2a1a10'); box(x - 0.16, 2.42, 0.32, 0.06, '#2a1a10'); K.glow(x, 2.78, 1.2, '255,170,90', 0.5); }
      for (const x of [4.6, -7.4]) { box(x, 0.65, 1.7, 0.07, '#4a2e1a'); for (let i = 0; i < 3; i++) K.line([[x + 0.1, 0.82 + i * 0.16], [x + 1.6, 0.86 + i * 0.16]], 0.05, '#b98a55'); } // 목검
      for (let x = -N; x < N; x += 0.9) box(x, 4.3, 0.1, H, '#8a6038'); box(-N, 4.2, N * 2, 0.16, '#5a3a22'); text('仙 林 武 道', 0, 3.95, 0.34, '#4a2e1a', 'serif'); return { x: 7.6, y: 4.4 };
    },
    서명고(K, N, H) { // 새하얀 명문 체육관: 유리벽, 우승기, 진열장
      const { b, box, text } = K; b.fillStyle = K.grad(0, H, '#dfe6f2', '#f4f7fc', '#e6ecf6'); b.fillRect(K.X(-N), K.Y(H), N * 2 * K.u, H * K.u); box(-N, 0, N * 2, 0.7, '#1f3a72'); box(-N, 0.68, N * 2, 0.07, '#e0b84a');
      for (let x = -24; x < N; x += 6) { b.fillStyle = K.grad(3.6, 6.6, '#5b9be0', '#bfe0fa'); b.fillRect(K.X(x + 0.2), K.Y(6.6), 5.6 * K.u, 3.0 * K.u); for (let k = 1; k < 4; k++) box(x + 0.2 + k * 1.4, 3.6, 0.07, 3.0, '#f4f7fc'); K.poly([[x + 0.8, 3.6], [x + 1.5, 3.6], [x + 3.4, 6.6], [x + 2.7, 6.6]], 'rgba(255,255,255,.28)'); box(x - 0.18, 0, 0.36, H, '#cfd8e8'); box(x - 0.18, 0, 0.08, H, '#b4c0d6'); }
      for (let x = -22.4; x < N; x += 6) { if (Math.abs(x + 1.4) < 3.6) continue; K.rbox(x, 0.95, 2.9, 1.9, 0.05, '#8b9ab5'); box(x + 0.08, 1.03, 2.74, 1.74, '#22335c'); for (const y of [1.03, 1.9]) { box(x + 0.08, y, 2.74, 0.05, '#aebcd4'); for (let i = 0; i < 4; i++) { const q = x + 0.42 + i * 0.68; b.fillStyle = i % 3 === 1 ? '#d8dee8' : '#f0c04a'; b.beginPath(); b.arc(K.X(q), K.Y(y + 0.55), 0.17 * K.u, 0, Math.PI); b.fill(); box(q - 0.03, y + 0.2, 0.06, 0.2, '#f0c04a'); box(q - 0.12, y + 0.06, 0.24, 0.13, '#6b4526'); K.ring(q, y + 0.49, 0.2, 0.025, '#f0c04a'); } } K.poly([[x + 0.3, 1.03], [x + 0.8, 1.03], [x + 1.7, 2.77], [x + 1.2, 2.77]], 'rgba(255,255,255,.12)'); } // 우승컵 진열장
      const yrs = ['봄 대회 우승', '전국대회 우승', '여름 리그 우승', '가을 대회 우승']; [-3.3, -1.5, 0.3, 2.1].forEach((x, i) => { b.fillStyle = K.grad(1.0, 3.3, '#2b4f98', '#16294f'); b.beginPath(); b.moveTo(K.X(x), K.Y(3.3)); b.lineTo(K.X(x + 1.3), K.Y(3.3)); b.lineTo(K.X(x + 1.3), K.Y(1.0)); b.lineTo(K.X(x + 0.65), K.Y(1.28)); b.lineTo(K.X(x), K.Y(1.0)); b.fill(); box(x, 3.22, 1.3, 0.08, '#e0b84a'); K.star(x + 0.65, 2.78, 0.26, '#f0c04a'); text(yrs[i], x + 0.65, 2.25, 0.165, '#fff'); text('서명고', x + 0.65, 1.82, 0.3, '#dfe8fa', 'serif'); });
      return { x: 7.2, y: 4.2 };
    },
    '인페르노 네로'(K, N, H) { // 검은 벽과 붉은 깃발, 불
      const { b, box, text } = K; b.fillStyle = K.grad(0, H, '#0f0a0c', '#241418', '#3a1a1a'); b.fillRect(K.X(-N), K.Y(H), N * 2 * K.u, H * K.u);
      for (let y = 5.0; y < H; y += 0.55) for (let x = -N + (Math.round(y / 0.55) % 2) * 0.22; x < N; x += 0.44) { box(x, y, 0.36, 0.34, '#4a1c1c'); if (Math.abs(Math.sin(x * 12.9 + y * 78.2)) < 0.42) { K.circ(x + 0.18, y + 0.36, 0.09, '#c79a78'); K.rbox(x + 0.04, y + 0.04, 0.28, 0.25, 0.06, Math.sin(x * 5) > 0 ? '#1c1618' : '#8a2a1e'); } }
      box(-N, 4.65, N * 2, 0.28, '#171013'); box(-N, 4.6, N * 2, 0.06, '#f0902a'); box(-N, 0, N * 2, 0.75, '#171013'); box(-N, 0.72, N * 2, 0.06, '#f0902a');
      for (let x = -24; x < N; x += 4.8) { box(x - 0.2, 0, 0.4, 4.65, '#1a1215'); K.poly([[x + 1.55, 4.3], [x + 3.25, 4.3], [x + 3.25, 1.35], [x + 2.4, 0.95], [x + 1.55, 1.35]], '#a8281a'); K.poly([[x + 1.65, 4.2], [x + 3.15, 4.2], [x + 3.15, 1.42], [x + 2.4, 1.07], [x + 1.65, 1.42]], '#7e1c14'); K.flame(x + 2.4, 2.15, 1.35); text('NERO', x + 2.4, 1.72, 0.3, '#ffd9a0'); K.glow(x + 2.4, 2.7, 1.5, '255,130,50', 0.28); }
      for (let x = -24; x < N; x += 4.8) { K.poly([[x - 0.28, 2.45], [x + 0.28, 2.45], [x + 0.16, 2.1], [x - 0.16, 2.1]], '#4a3a30'); K.flame(x, 2.42, 0.75); K.glow(x, 2.8, 1.7, '255,150,60', 0.5); }
      return { x: -8.2, y: 5.2 };
    },
  };
  function wall(name, b, o) { // o: { w, h(그림 높이 px), u } → 전광판 자리
    const f = W[name]; if (!f) return [];
    const X = (m) => o.w / 2 + m * o.u, Y = (m) => o.h - m * o.u, N = o.w / o.u / 2 + 1, H = o.h / o.u + 0.5, K = kit(b, X, Y, o.u); b.save(); const s = f(K, N, H); b.restore();
    if (!s) return []; const bw = 4.2, bh = 1.7; K.rbox(s.x - 0.1, s.y - 0.1, bw + 0.2, bh + 0.2, 0.06, '#0a0a0c'); K.box(s.x, s.y, bw, bh, '#121214'); K.text(name, s.x + bw / 2, s.y + bh - 0.27, 0.27, '#e8e4dc');
    return [{ x: X(s.x + 0.25), y: Y(s.y + 1.0), w: (bw - 0.5) * o.u, h: 0.72 * o.u, u: o.u }];
  }
  // ---------- 정문 ----------
  const G = {
    근육고(K, N, D) { const { box, text } = K; D.sky('#e88a4a', '#ffd9a0'); box(-4.8, 0, 9.6, 2.9, '#a8553a'); for (let y = 0.15; y < 2.9; y += 0.25) box(-4.8, y, 9.6, 0.02, 'rgba(80,30,15,.35)'); box(-4.8, 2.85, 9.6, 0.2, '#6a3222');
      for (let i = -4; i <= 4; i++) if (Math.abs(i) > 1) { box(i * 1.0 - 0.3, 1.55, 0.6, 0.75, '#4a2a20'); box(i * 1.0 - 0.25, 1.6, 0.5, 0.65, '#ffd890'); } K.barbell(0, 3.5, 5.2, 3, '#c23a2a'); for (const x of [-1.3, 1.3]) box(x - 0.06, 3.0, 0.12, 0.5, '#565b66'); K.rbox(-1.75, 2.3, 3.5, 0.62, 0.05, '#24242a'); text('근육고등학교', 0, 2.61, 0.38, '#f0b030'); box(-0.8, 0, 1.6, 1.9, '#3a1e16'); box(-0.72, 0, 0.7, 1.8, '#d8a030'); box(0.02, 0, 0.7, 1.8, '#d8a030');
      D.ground('#b98a68', '#8a5f44'); for (const s of [-1, 1]) { const x = s * 2.9; K.rbox(x - 0.42, 0, 0.84, 0.5, 0.03, '#8a8f98'); K.line([[x - s * 0.1, 0.55], [x - s * 0.05, 1.0]], 0.34, '#c9a878'); K.circ(x, 1.12, 0.3, '#c9a878'); K.line([[x + s * 0.12, 1.2], [x + s * 0.42, 1.42], [x + s * 0.3, 1.78]], 0.2, '#c9a878'); K.circ(x + s * 0.3, 1.88, 0.13, '#c9a878'); K.circ(x, 1.56, 0.16, '#c9a878'); } for (const s of [-1, 1]) for (let i = 0; i < 5; i++) K.barbell(s * (4.9 + i * 1.7), 0.36, 1.5, 2, i % 2 ? '#2e62b0' : '#c23a2a'); },
    철벽고(K, N, D) { const { box, text, circ } = K; D.sky('#8496a8', '#cdd6de'); box(-N, 0, N * 2, 3.0, '#8b939f'); for (let x = -N; x < N; x += 0.9) box(x, 3.0, 0.5, 0.42, '#8b939f'); for (let y = 0.5; y < 3; y += 0.5) box(-N, y, N * 2, 0.025, 'rgba(30,36,46,.35)'); for (let y = 0, r = 0; y < 3; y += 0.5, r++) for (let x = -N + (r % 2) * 0.6; x < N; x += 1.2) box(x, y, 0.025, 0.5, 'rgba(30,36,46,.35)');
      for (const x of [-4.4, 3.2]) { box(x, 0, 1.3, 3.9, '#767f8b'); for (let i = 0; i < 3; i++) box(x - 0.08 + i * 0.55, 3.9, 0.36, 0.34, '#767f8b'); box(x + 0.5, 2.6, 0.3, 0.75, '#2a3038'); } K.rbox(-1.75, 1.95, 3.5, 0.66, 0.04, '#2f353f'); text('철벽고등학교', 0, 2.28, 0.4, '#dfe5ec');
      K.rbox(-1.3, 0, 2.6, 1.8, 0.03, '#4c545f'); box(-0.03, 0, 0.06, 1.8, '#2a3038'); for (let y = 0.2; y < 1.8; y += 0.45) for (const x of [-1.15, -0.2, 0.2, 1.15]) circ(x, y, 0.05, '#aeb6c0'); for (const y of [0.55, 1.25]) box(-1.3, y, 2.6, 0.13, '#3a414b'); D.ground('#9aa0a8', '#6d747c'); },
    예술고(K, N, D) { const { b, box, text, circ } = K; D.sky('#8a7ad0', '#f0c0e0'); box(-4.8, 0, 9.6, 3.0, '#e6d6f0'); box(-4.8, 2.95, 9.6, 0.2, '#e0b860'); K.poly([[-2.6, 3.15], [0, 4.2], [2.6, 3.15]], '#d2bce4'); circ(0, 3.5, 0.25, '#e0b860'); for (let i = 0; i < 6; i++) { const x = -2.25 + i * 0.9; box(x - 0.13, 0, 0.26, 2.7, '#faf4ff'); box(x - 0.2, 2.65, 0.4, 0.14, '#e0b860'); } for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { K.arch(s * (3.2 + i * 0.95) - 0.3, 1.0, 0.6, 1.5, '#7a5aa8'); } text('예술고등학교', 0, 2.95, 0.34, '#6a4a92'); box(-0.7, 0, 1.4, 1.9, '#6a2a44'); D.ground('#d8c8dc', '#a894b4'); for (const [x, c] of [[-3.4, '#e86a9a'], [3.4, '#6a8ae8']]) { K.line([[x, 0], [x, 2.0]], 0.05, '#4a3a5a'); K.poly([[x + 0.03, 2.0], [x + 0.75, 1.9], [x + 0.75, 0.9], [x + 0.03, 1.0]], c); K.star(x + 0.38, 1.45, 0.2, '#fff3c0'); } },
    자강고(K, N, D) { const { b, box, text } = K; D.sky('#1c222e', '#4a5566', '#8a94a4'); box(-5, 0, 10, 3.6, '#2a303b'); for (let i = -4; i <= 4; i++) { box(i * 1.1 - 0.05, 0, 0.1, 3.6, '#1c2029'); if (Math.abs(i) > 1) for (const y of [1.2, 2.3]) box(i * 1.1 - 0.62, y, 0.24, 0.8, y > 2 && i % 2 ? '#ffb060' : '#12151b'); } box(-5, 3.55, 10, 0.2, '#ff4a3a'); K.glow(0, 3.6, 3, '255,70,50', 0.25); K.rbox(-1.6, 2.2, 3.2, 0.66, 0.02, '#0b0d12'); text('자강고등학교', 0, 2.53, 0.4, '#e8ecf2');
      D.ground('#3a404a', '#22262e'); for (let x = -N; x < N; x += 0.24) { if (Math.abs(x) < 1.0) continue; box(x, 0, 0.05, 1.75, '#0f1218'); K.poly([[x - 0.05, 1.72], [x + 0.1, 1.72], [x + 0.025, 1.95]], '#0f1218'); } for (const y of [0.35, 1.45]) { box(-N, y, N - 1.0, 0.07, '#0f1218'); box(1.0, y, N, 0.07, '#0f1218'); } for (const x of [-1.3, 1.0]) { box(x, 0, 0.3, 2.1, '#171b22'); box(x + 0.05, 2.1, 0.2, 0.16, '#ff6a50'); K.glow(x + 0.15, 2.18, 0.9, '255,90,60', 0.5); } },
    서명고(K, N, D) { const { b, box, text } = K; D.sky('#4a90dc', '#d8ecff'); box(-5.2, 0, 10.4, 2.8, '#f2f5fa'); for (let i = 0; i < 13; i++) { const x = -5.05 + i * 0.78; if (Math.abs(x + 0.35) < 1.2) continue; for (const y of [0.55, 1.65]) { b.fillStyle = K.grad(y, y + 0.9, '#9cc8f0', '#4a80c8'); b.fillRect(K.X(x), K.Y(y + 0.9), 0.62 * K.u, 0.9 * K.u); } } box(-5.2, 2.75, 10.4, 0.16, '#2b4478'); box(-0.95, 0, 1.9, 4.3, '#e6ecf6'); K.poly([[-1.1, 4.3], [0, 5.2], [1.1, 4.3]], '#2b4478'); K.circ(0, 3.6, 0.42, '#2b4478'); K.circ(0, 3.6, 0.36, '#fff'); K.line([[0, 3.86], [0, 3.6], [0.18, 3.52]], 0.04, '#1a2440'); text('서명고등학교', 0, 2.45, 0.3, '#2b4478', 'serif'); K.arch(-0.6, 0, 1.2, 1.95, '#2b4478'); K.arch(-0.5, 0, 1.0, 1.82, '#4a80c8');
      D.ground('#dfe4ec', '#b4bfd0'); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (1.9 + i * 1.5); K.line([[x, 0], [x, 2.5]], 0.045, '#c0c8d4'); K.poly([[x + 0.03, 2.48], [x + 0.75, 2.4], [x + 0.75, 1.4], [x + 0.39, 1.55], [x + 0.03, 1.45]], '#1f3a72'); K.star(x + 0.38, 2.02, 0.19, '#f0c04a'); } for (let x = -N; x < N; x += 0.8) if (Math.abs(x + 0.4) > 1.4) K.rbox(x, 0, 0.76, 0.34, 0.12, '#4f8a56'); },
  };
  const GS = 0.78, gate = (name, b, X, Y, u, N, D) => { const f = G[name]; if (!f) return false; f(kit(b, (m) => X(m * GS), (m) => Y(m * GS), u * GS), N / GS, D); return true; }; // 간판까지 화면에 들어오게 조금 작게
  window.SCHOOLS = { of, floor, wall, gate, NAMES };
})();
