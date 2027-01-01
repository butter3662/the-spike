// 스토리 모드: 게임 속 선수들이 움직이며 대화하는 컷신 → 경기. 대본은 storydata.js
(function () {
  const V = window.VolleyCore, VB = window.VB, SC = VB.scene, D = window.StoryData, $ = (id) => document.getElementById(id);
  const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  // ---------- 이름 → 선수 번호 ----------
  const ID = {}; for (const c of V.CHARS) { ID[c.name] = c.id; const f = c.name.split(' ')[0]; if (f !== c.name && ID[f] == null) ID[f] = c.id; }
  for (const n of ['백시우', '정강윤', '박서진', '윤태오', '최도현', '송하린', '임유나', '서사라', '남재현', '마윤석', '이영섭', '권두팔', '김우석', '이석기', '자근형', '박소인', '김희성']) ID[n.slice(1)] = ID[n];
  Object.assign(ID, { 후배: ID['서명고 후배'], 축구주장: ID['축구부 주장'], 골키퍼: ID['축구부 골키퍼'], 막내: ID['축구부 막내'], 서기: ID['도서부 서기'] });
  for (const c of V.CHARS) if (c.name.includes(' ')) ID[c.name.replace(/ /g, '')] = c.id; // 대본에서는 띄어쓰기 없이 적음
  const who = (n) => { let m = { n, shade: false, tall: 1 }; if (n.startsWith('그림자')) { m.shade = true; n = n.slice(3); m.name = '다른 세계의 '; } if (n.startsWith('어린')) { m.tall = 0.78; n = n.slice(2); m.name = '어린 ' + n; } if (ID[n] == null) { console.warn('이름 없음', n); return null; } m.cid = ID[n]; if (m.shade) m.name += V.CHARS[m.cid].name; if (!m.name) m.name = V.CHARS[m.cid].name; return m; };
  // ---------- 화면 요소 ----------
  const css = document.createElement('style'); css.textContent = `
  #app.story .ui, #app.story .ui * { visibility: hidden !important; } #sty { position: absolute; inset: 0; z-index: 30; display: none; color: #fff; user-select: none; -webkit-user-select: none; touch-action: manipulation; } #sty.on { display: block; }
  #sty .bar { position: absolute; left: 0; right: 0; height: 5.5%; background: #000; pointer-events: none; } #sty .b1 { top: 0; } #sty .b2 { bottom: 0; }
  #styLoc { position: absolute; left: 18px; top: 9%; padding: 6px 16px 6px 12px; border-left: 4px solid #ffd36a; background: linear-gradient(90deg, rgba(0,0,0,.6), rgba(0,0,0,0)); font-size: 14px; font-weight: 800; opacity: 0; transition: opacity .4s; pointer-events: none; } #styLoc.on { opacity: 1; }
  #styTop { position: absolute; right: 12px; top: 8%; display: flex; gap: 8px; } #styTop button { border: 1px solid rgba(255,255,255,.3); background: rgba(10,12,26,.6); color: #fff; border-radius: 999px; padding: 8px 14px; font-size: 13px; font-weight: 800; } #styTop button.on { background: #f2b632; color: #2b190d; border-color: #f2b632; }
  #styBox { position: absolute; left: 50%; bottom: 3%; width: min(94%, 860px); transform: translateX(-50%); min-height: 23%; padding: 12px 34px 12px 118px; border-radius: 16px; background: rgba(10,12,26,.86); border: 1px solid rgba(255,255,255,.16); display: none; box-sizing: border-box; } #styBox.on { display: block; }
  #styBox canvas { position: absolute; left: 12px; bottom: 10px; width: 92px; height: 92px; border-radius: 12px; background: linear-gradient(160deg, #33407a, #161b38); }
  #styBox b { display: block; color: #ffd36a; font-size: 15px; font-weight: 900; margin-bottom: 4px; } #styBox p { margin: 0; font-size: 17px; line-height: 1.5; font-weight: 600; word-break: keep-all; min-height: 2.9em; }
  #styBox i { position: absolute; right: 14px; bottom: 10px; width: 0; height: 0; border: 7px solid transparent; border-top-color: #ffd36a; border-bottom: 0; opacity: 0; } #styBox.done i { opacity: 1; animation: styN .8s infinite; } @keyframes styN { 50% { transform: translateY(4px); } }
  #styBox.cap { padding: 14px 34px; text-align: center; background: rgba(0,0,0,.72); } #styBox.cap canvas, #styBox.cap b { display: none; } #styBox.cap p { font-style: normal; color: #e8ecff; min-height: 0; padding: 6px 0; }
  #styCho { position: absolute; left: 50%; top: 40%; transform: translate(-50%,-50%); display: none; flex-direction: column; gap: 10px; width: min(70%, 460px); } #styCho.on { display: flex; } #styCho button { padding: 13px 18px; border-radius: 12px; border: 1px solid rgba(255,211,106,.6); background: rgba(14,18,40,.92); color: #fff; font-size: 16px; font-weight: 800; word-break: keep-all; }
  #styFade { position: absolute; inset: 0; background: #000; opacity: 0; pointer-events: none; }
  #styTit { position: absolute; inset: 0; display: none; flex-direction: column; align-items: center; justify-content: center; gap: 8px; background: #05060f; text-align: center; } #styTit.on { display: flex; } #styTit small { color: #ffd36a; font-size: 15px; font-weight: 800; } #styTit h2 { margin: 0; font-size: 30px; font-weight: 900; word-break: keep-all; padding: 0 20px; }
  #styCard { position: absolute; inset: 0; z-index: 48; display: none; align-items: center; justify-content: center; background: rgba(6,8,20,.68); color: #fff; } #styCard.on { display: flex; } #styCard .tb { max-width: 460px; min-width: 300px; }
  #styCard .goal { display: block; margin: 8px 0 2px; padding: 10px 14px; border-radius: 12px; background: rgba(255,211,106,.14); color: #ffd36a; font-weight: 800; font-size: 16px; word-break: keep-all; } #styCard .vs { font-size: 13px; opacity: .85; margin: 6px 0; }
  #styGoal { position: absolute; left: 50%; top: 84px; transform: translateX(-50%); z-index: 20; display: none; padding: 6px 15px; border-radius: 999px; background: rgba(12,16,34,.78); color: #ffd36a; font-size: 13px; font-weight: 800; white-space: nowrap; pointer-events: none; } #styGoal.on { display: block; }
  #app.short #styBox { padding: 8px 32px 8px 96px; } #app.short #styBox canvas { width: 74px; height: 74px; bottom: 8px; } #app.short #styBox { min-height: 90px; } #app.short #styBox.cap { min-height: 0; } #app.short #styBox p { font-size: 15px; line-height: 1.42; } #app.short #styBox b { font-size: 13px; margin-bottom: 2px; } #app.short #styBox.cap { padding: 8px 32px; } #app.short #styTop button { padding: 6px 12px; font-size: 12px; }`;
  document.head.appendChild(css);
  const box = document.createElement('div'); box.id = 'sty';
  box.innerHTML = '<div class="bar b1"></div><div id="styLoc"></div><div id="styBox"><canvas id="styFace"></canvas><b id="styNm"></b><p id="styTx"></p><i></i></div><div id="styCho"></div><div id="styFade"></div><div id="styTit"><small></small><h2></h2></div><div id="styTop"><button id="styAuto">자동</button><button id="stySkip">건너뛰기</button></div>';
  $('app').appendChild(box); const card = document.createElement('div'); card.id = 'styCard'; $('app').appendChild(card); const goalEl = document.createElement('div'); goalEl.id = 'styGoal'; $('app').appendChild(goalEl);

  // ---------- 배경 그림(경기장이 아닌 곳): 한 번 그려 두고 카메라에 맞춰 옮김 ----------
  const ZOOM = 2.45, CAMX = 2.6; let bgCv = null, bgKey = '';
  const rnd = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  function paint(kind, label) {
    const E = SC.env(), u = E.s * ZOOM, w = Math.ceil(E.W * 1.75 + CAMX * 2 * u + 40), h = Math.ceil(E.H * 1.9), g = E.floorY - u * 0.42, key = [kind, label, w, h].join('|'); if (bgKey === key) return; bgKey = key;
    const r = Math.min(2, window.devicePixelRatio || 1, 4096 / w); bgCv = document.createElement('canvas'); const T = Math.ceil(E.H * 0.7); bgCv.width = w * r; bgCv.height = (h + T) * r; bgCv.w = w; bgCv.h = h + T; bgCv.t = T; // 위쪽 T만큼 더 그려 둠(멀리서 볼 때)
    const b = bgCv.getContext('2d'), R = rnd(37), X = (m) => w / 2 + m * u, Y = (m) => g - m * u; b.scale(r, r); b.translate(0, T);
    const grad = (y0, y1, ...cs) => { const q = b.createLinearGradient(0, y0, 0, y1); cs.forEach((c, i) => q.addColorStop(i / (cs.length - 1), c)); return q; };
    const box2 = (x, y, ww, hh, c) => { b.fillStyle = c; b.fillRect(X(x), Y(y + hh), ww * u, hh * u); }; // 왼쪽 아래 기준(m)
    const poly = (p, c) => { b.fillStyle = c; b.beginPath(); p.forEach((q, i) => (i ? b.lineTo(X(q[0]), Y(q[1])) : b.moveTo(X(q[0]), Y(q[1])))); b.closePath(); b.fill(); };
    const circ = (x, y, rr, c) => { b.fillStyle = c; b.beginPath(); b.arc(X(x), Y(y), rr * u, 0, TAU); b.fill(); };
    const sky = (...cs) => { b.fillStyle = grad(-T * 0.3, g, ...cs); b.fillRect(0, -T, w, h + T); }, ground = (...cs) => { b.fillStyle = grad(g, h, ...cs); b.fillRect(0, g, w, h - g); };
    const text = (t, x, y, z, c, f) => { b.fillStyle = c; b.font = `900 ${z * u}px ${f || 'sans-serif'}`; b.textAlign = 'center'; b.textBaseline = 'middle'; b.fillText(t, X(x), Y(y)); };
    const N = w / u / 2 + 1; // 화면 반폭(m)
    const tree = (x, z, c1, c2, tr) => { box2(x - 0.07 * z, -0.02, 0.14 * z, 1.4 * z, tr || '#5a4030'); for (const [dx, dy, q] of [[-0.45, 1.6, 0.5], [0.42, 1.65, 0.48], [0, 1.95, 0.62], [-0.1, 1.45, 0.45]]) circ(x + dx * z, dy * z, q * z, c2); for (const [dx, dy, q] of [[-0.35, 1.78, 0.34], [0.2, 2.12, 0.4]]) circ(x + dx * z, dy * z, q * z, c1); };
    const pine = (x, z, c) => { box2(x - 0.06 * z, 0, 0.12 * z, 0.5 * z, '#4a3426'); for (let i = 0; i < 3; i++) poly([[x - (0.7 - i * 0.17) * z, (0.4 + i * 0.6) * z], [x + (0.7 - i * 0.17) * z, (0.4 + i * 0.6) * z], [x, (1.4 + i * 0.6) * z]], c[i % c.length]); };
    const hills = (y, a, c, f) => { b.fillStyle = c; b.beginPath(); b.moveTo(0, g); for (let x = 0; x <= w; x += 6) b.lineTo(x, Y(y + a * Math.sin(x / u * f) + a * 0.5 * Math.sin(x / u * f * 2.3 + 1))); b.lineTo(w, g); b.fill(); };
    if (kind === 'gate' && SCHOOLS.gate(label, b, X, Y, u, N, { sky, ground })) { /* 학교마다 다른 정문(schools.js) */ }
    else if (kind === 'gate') { // 대지고 정문
      const P = { 근육고: ['#d8a070', '#8a4a2a'], 철벽고: ['#9aa2ae', '#4c545f'], 예술고: ['#cdb2e4', '#6a4a92'], 자강고: ['#8f97a3', '#2f3644'], 서명고: ['#c3cde2', '#2b4478'] }[label] || ['#efe2c8', '#a2683c'], cold = label === '자강고' || label === '철벽고';
      sky(...(cold ? ['#7f93a8', '#c8d2da'] : ['#5fb0ee', '#cfeaff'])); for (const [x, y, z] of [[-4, 3.6, 0.5], [2.6, 4, 0.6], [6, 3.4, 0.45]]) for (const [dx, q] of [[-0.7, 0.6], [0, 1], [0.8, 0.7]]) circ(x + dx * z, y, q * z, 'rgba(255,255,255,.75)');
      box2(-4.6, 0, 9.2, 3.5, P[0]); box2(-4.6, 3.4, 9.2, 0.18, P[1]); box2(-0.9, 0, 1.8, 4.1, P[0]); box2(-0.9, 4, 1.8, 0.18, P[1]); circ(0, 3.6, 0.28, '#fbfbf6'); b.strokeStyle = '#333'; b.lineWidth = u * 0.03; b.beginPath(); b.moveTo(X(0), Y(3.78)); b.lineTo(X(0), Y(3.6)); b.lineTo(X(0.14), Y(3.55)); b.stroke();
      for (let f = 0; f < 3; f++) for (let i = -6; i <= 6; i++) if (Math.abs(i) > 1) { box2(i * 0.68 - 0.22, 0.75 + f * 0.9, 0.44, 0.5, '#5d8fb8'); box2(i * 0.68 - 0.01, 0.75 + f * 0.9, 0.02, 0.5, 'rgba(255,255,255,.7)'); }
      if (!cold) for (const x of [-6.3, -5.1, 5.2, 6.6]) tree(x, 1.25, label === '대지고' ? '#ffd3e2' : '#8ccf7a', label === '대지고' ? '#f7a8c4' : '#5aa552');
      ground('#c9c1b4', '#9d9486'); box2(-N, -0.02, N - 2.1, 0.85, P[1]); box2(2.1, -0.02, N, 0.85, P[1]); for (const x of [-2.35, 2.05]) { box2(x, -0.05, 0.42, 1.5, '#e9e3d6'); box2(x - 0.05, 1.42, 0.52, 0.12, P[1]); }
      b.save(); b.translate(X(-2.14), Y(0.75)); b.fillStyle = '#2a2622'; b.fillRect(-u * 0.13, -u * 0.52, u * 0.26, u * 1.04); b.fillStyle = '#f4e6c0'; b.font = `900 ${u * 0.2}px serif`; b.textAlign = 'center'; b.textBaseline = 'middle'; [...(label || '학교')].slice(0, 4).forEach((c, i, a) => b.fillText(c, 0, (i - (a.length - 1) / 2) * u * 0.29)); b.restore();
    } else if (kind === 'room') { // 부실
      sky('#e8dcc4', '#d8c8a8'); box2(-N, 0, N * 2, 0.75, '#b98f62'); box2(-N, 0.74, N * 2, 0.05, '#8a6440'); box2(-1.7, 1.15, 2.7, 1.55, '#fdfaf0'); box2(-1.6, 1.25, 2.5, 1.35, '#8fc8ee'); circ(-0.7, 1.9, 0.18, 'rgba(255,255,255,.8)'); circ(-0.45, 1.9, 0.24, 'rgba(255,255,255,.8)'); box2(-0.38, 1.2, 0.05, 1.45, '#fdfaf0');
      for (let i = 0; i < 4; i++) { box2(-4.6 + i * 0.62, 0, 0.58, 2.05, i % 2 ? '#6d8aa8' : '#7c99b7'); box2(-4.5 + i * 0.62, 1.65, 0.38, 0.05, 'rgba(0,0,0,.3)'); box2(-4.5 + i * 0.62, 1.52, 0.38, 0.05, 'rgba(0,0,0,.3)'); }
      box2(1.7, 1.15, 2.1, 1.25, '#2f5a46'); box2(1.7, 1.1, 2.1, 0.07, '#a87a4a'); text('대지고 배구부', 2.75, 2.05, 0.2, '#e8f4ec'); b.strokeStyle = 'rgba(255,255,255,.6)'; b.lineWidth = u * 0.02; b.strokeRect(X(2.0), Y(1.78), u * 1.5, u * 0.45); b.beginPath(); b.moveTo(X(2.75), Y(1.78)); b.lineTo(X(2.75), Y(1.33)); b.stroke();
      ground('#b98a58', '#8f653c'); b.fillStyle = 'rgba(0,0,0,.12)'; for (let x = -N; x < N; x += 0.8) b.fillRect(X(x), g, 1.5, h - g); box2(4.2, 0, 0.9, 0.5, '#8a6a4a'); for (const [x, y] of [[4.4, 0.62], [4.7, 0.62], [4.55, 0.85]]) circ(x, y, 0.15, '#fbfbf6');
    } else if (kind === 'street' || kind === 'rain') {
      const rn = kind === 'rain'; sky(...(rn ? ['#39434f', '#77838f'] : ['#4a4a86', '#e07a5a', '#ffc27a']));
      for (let x = -N; x < N;) { const ww = 0.8 + R() * 1.2, hh = 1.4 + R() * 2.2; box2(x, 0, ww, hh, rn ? '#2f3843' : '#5a3f5e'); for (let q = 0.3; q < hh - 0.3; q += 0.4) for (let z = 0.15; z < ww - 0.2; z += 0.3) if (R() < 0.4) box2(x + z, q, 0.14, 0.2, rn ? 'rgba(255,220,140,.35)' : 'rgba(255,225,150,.75)'); x += ww + 0.05; }
      ground(rn ? '#4a525c' : '#7a6470', rn ? '#2d333b' : '#4c3f4a'); box2(-N, -0.02, N * 2, 0.06, rn ? '#8a929c' : '#d8b0a0'); for (const x of [-4.2, 1.2, 5.6]) { box2(x, 0, 0.07, 2.7, '#2b2a33'); box2(x, 2.66, 0.6, 0.06, '#2b2a33'); circ(x + 0.55, 2.62, 0.1, '#ffe7a8'); const q = b.createRadialGradient(X(x + 0.55), Y(2.6), 0, X(x + 0.55), Y(2.6), u * 1.3); q.addColorStop(0, 'rgba(255,225,150,.35)'); q.addColorStop(1, 'rgba(255,225,150,0)'); b.fillStyle = q; b.fillRect(X(x - 1), Y(4), u * 3.2, u * 3); }
    } else if (kind === 'port') { // 공항: 큰 창 너머 비행기
      sky('#dfe6ee', '#eef2f6'); box2(-N, 0.35, N * 2, 3.0, '#8ec4ee'); box2(-N, 0.35, N * 2, 0.55, '#8fa08c'); box2(-N, 0.35, N * 2, 0.2, '#6d747c'); for (const [x, y, z] of [[-3.6, 2.7, 0.4], [3.4, 2.9, 0.5]]) for (const [dx, q] of [[-0.6, 0.6], [0, 1], [0.7, 0.7]]) circ(x + dx * z, y, q * z, 'rgba(255,255,255,.8)');
      box2(-2.6, 0.95, 4.6, 0.62, '#f7f9fb'); circ(2.0, 1.26, 0.31, '#f7f9fb'); poly([[-2.6, 0.95], [-3.5, 1.5], [-2.6, 1.57]], '#f7f9fb'); poly([[-3.4, 1.4], [-3.75, 2.35], [-3.2, 2.35], [-2.5, 1.55]], '#d0301e'); poly([[-0.6, 1.1], [-1.7, 0.6], [-1.1, 0.6], [0.7, 1.1]], '#cfd6de'); box2(-2.6, 1.12, 4.75, 0.07, '#d0301e'); for (let i = 0; i < 11; i++) circ(-2.1 + i * 0.36, 1.35, 0.06, '#3a4a5e'); poly([[2.0, 1.4], [2.24, 1.4], [2.14, 1.52], [2.0, 1.52]], '#3a4a5e'); for (const x of [-0.6, 1.5]) circ(x, 0.62, 0.12, '#24272e');
      for (let i = -4; i <= 4; i++) box2(i * 1.9 - 0.04, 0.3, 0.08, 3.1, '#f4f6f8'); box2(-N, 3.3, N * 2, 0.5, '#c4ccd6'); box2(-N, 0.28, N * 2, 0.09, '#b4bcc6'); box2(3.0, 2.4, 1.9, 0.75, '#1c222c'); text('출발  ✈', 3.95, 2.92, 0.2, '#ffd36a'); text('세계 타이틀 도시  09:40', 3.95, 2.62, 0.12, '#e8edf4');
      ground('#c9d0d8', '#9aa3ae'); b.fillStyle = 'rgba(255,255,255,.18)'; for (let x = -N; x < N; x += 1.2) b.fillRect(X(x), g, 1.5, h - g);
    } else if (kind === 'arena') { // 인페르노 네로 홈구장 밖(밤): 지붕 위의 불
      const off = /꺼진/.test(label || ''), big = !off && /불/.test(label || ''); sky(...(off ? ['#0b0d14', '#1a1d28', '#2c303c'] : ['#0a0a18', '#251325', '#6a2418'])); for (let i = 0; i < 60; i++) { b.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.5})`; b.fillRect(R() * w, R() * g * 0.6, 1.5, 1.5); }
      for (let x = -N; x < N;) { const ww = 0.6 + R() * 0.9, hh = 0.8 + R() * 1.1; box2(x, 0, ww, hh, '#15121e'); for (let q = 0.2; q < hh - 0.2; q += 0.3) for (let z = 0.1; z < ww - 0.15; z += 0.25) if (R() < 0.35 && !off) box2(x + z, q, 0.09, 0.12, 'rgba(255,190,110,.6)'); x += ww + 0.04; }
      b.save(); b.translate(X(0), g); b.scale(0.52, 0.52); b.translate(-X(0), -g); // 멀리 보이게 줄여서 지붕의 불까지 화면에 들어오게
      const F = big ? 1.75 : 1, q = b.createRadialGradient(X(0), Y(3.2), 0, X(0), Y(3.2), u * 3.4 * F); q.addColorStop(0, 'rgba(255,130,40,.6)'); q.addColorStop(1, 'rgba(255,60,0,0)'); b.fillStyle = q; if (!off) b.fillRect(-w, -T * 3, w * 3, g + T * 3);
      if (!off) for (const [dx, hh, ww, c2] of [[-0.5, 1.0, 0.42, '#d0301e'], [0.5, 1.05, 0.42, '#d0301e'], [0, 1.5, 0.62, '#e8541e'], [-0.22, 0.9, 0.34, '#f79a2c'], [0.24, 0.95, 0.34, '#f79a2c'], [0, 0.8, 0.3, '#ffe08a']]) { const y0 = 2.78, H = hh * F, W2 = ww * (big ? 1.25 : 1); b.fillStyle = c2; b.beginPath(); b.moveTo(X(dx), Y(y0 + H)); b.bezierCurveTo(X(dx + W2 * 0.3), Y(y0 + H * 0.6), X(dx + W2 * 1.1), Y(y0 + H * 0.4), X(dx + W2 * 0.6), Y(y0)); b.lineTo(X(dx - W2 * 0.6), Y(y0)); b.bezierCurveTo(X(dx - W2 * 1.1), Y(y0 + H * 0.35), X(dx - W2 * 0.2), Y(y0 + H * 0.5), X(dx), Y(y0 + H)); b.fill(); }
      box2(-0.95, 2.62, 1.9, 0.18, '#3a2c2c'); poly([[-4.6, 0], [-4.2, 1.7], [-2.4, 2.45], [2.4, 2.45], [4.2, 1.7], [4.6, 0]], '#1f1a20'); poly([[-4.2, 1.7], [-2.4, 2.45], [2.4, 2.45], [4.2, 1.7]], '#2c2228'); box2(-4.25, 1.62, 8.5, 0.1, '#f0902a'); box2(-2.4, 2.45, 4.8, 0.2, '#171318'); text('INFERNO NERO', 0, 1.98, 0.36, '#f0902a');
      for (const x of [-3.5, -2.3, 1.9, 3.1]) { box2(x, 0.25, 0.42, 1.2, '#b02a1a'); poly([[x, 0.25], [x + 0.21, 0.42], [x + 0.42, 0.25]], '#1f1a20'); circ(x + 0.21, 0.95, 0.12, '#f0902a'); } box2(-1.1, 0, 2.2, 1.15, '#120e12'); box2(-1.0, 0, 0.96, 1.05, off ? '#1c1a20' : '#ffb35a'); box2(0.04, 0, 0.96, 1.05, off ? '#1c1a20' : '#ffb35a'); b.restore();
      ground('#3a2b30', '#1a1318'); box2(-N, -0.02, N * 2, 0.05, '#6a4038'); b.fillStyle = 'rgba(255,150,60,.10)'; b.beginPath(); b.ellipse(X(0), g + u * 0.1, u * 3.2, u * 0.5, 0, 0, TAU); b.fill();
    } else if (kind === 'locker') { // 인페르노 네로 라커룸
      sky('#1d181c', '#2a2226'); box2(-N, 2.75, N * 2, 0.07, '#f0902a'); for (let i = -7; i <= 7; i++) { const x = i * 0.86 - 0.4, me10 = i === 1; box2(x, 0.12, 0.8, 2.45, me10 ? '#4a2622' : i % 2 ? '#38292c' : '#33262a'); box2(x + 0.04, 0.16, 0.72, 2.37, me10 ? '#8a2c20' : '#54332f'); for (let q = 0; q < 3; q++) box2(x + 0.2, 2.2 - q * 0.09, 0.4, 0.035, 'rgba(0,0,0,.4)'); box2(x + 0.62, 1.2, 0.05, 0.22, '#c9a23a'); if (/인페르노/.test(label || '')) text(String([4, 9, 2, 7, 12, 1, 25, 43, 10, 5, 8, 3, 11, 6, 14][i + 7]), x + 0.4, 1.72, 0.26, me10 ? '#ffe2a0' : '#c98a5a'); }
      ground('#3b3034', '#1f191c'); box2(-N, -0.02, N * 2, 0.05, '#120e10'); box2(-3.6, 0, 7.2, 0.07, 'rgba(0,0,0,.35)');
    } else if (kind === 'bus') {
      sky('#1c2030', '#242a3e'); box2(-N, 0, N * 2, 3.3, '#3a4157'); box2(-N, 2.55, N * 2, 0.75, '#2a3044'); for (let i = -4; i <= 4; i++) { box2(i * 1.5 - 0.62, 1.05, 1.24, 1.3, '#0c1226'); b.strokeStyle = '#596381'; b.lineWidth = u * 0.05; b.strokeRect(X(i * 1.5 - 0.62), Y(2.35), u * 1.24, u * 1.3); }
      box2(-N, 2.62, N * 2, 0.05, '#c8a24a'); for (let i = -6; i <= 6; i++) { box2(i * 1.05 + 0.5, 2.35, 0.03, 0.3, '#8a8f9c'); circ(i * 1.05 + 0.515, 2.28, 0.09, '#e0e4ec'); circ(i * 1.05 + 0.515, 2.28, 0.055, '#3a4157'); }
      ground('#2a2e3a', '#171a22'); for (let i = -4; i <= 4; i++) { const x = i * 1.35; box2(x - 0.34, -0.42, 0.75, 0.42, '#7e362c'); box2(x - 0.34, -0.42, 0.2, 1.2, '#a34a3e'); box2(x - 0.34, -0.1, 0.8, 0.16, '#b8574a'); box2(x - 0.34, 0.66, 0.2, 0.18, '#e8e2d4'); }
    } else if (kind === 'camp') { // 산장
      sky('#7cc0ea', '#e6f4fb'); poly([[-N, 0], [-4.5, 3.6], [-2, 1.2], [0.6, 4.2], [3.4, 1.3], [5.4, 3.2], [N, 0]], '#8fa3b8'); poly([[-4.9, 3.15], [-4.5, 3.6], [-4.05, 3.15], [-4.5, 3.0]], '#fff'); poly([[0.1, 3.6], [0.6, 4.2], [1.15, 3.6], [0.6, 3.45]], '#fff'); hills(0.9, 0.25, '#5f8f5e', 0.9);
      for (const x of [-6, -5.1, 2.9, 5.2, 6.1]) pine(x, 1.15, ['#2f5f42', '#3a7450']); ground('#8fae62', '#6b8a48');
      for (let i = 0; i < 6; i++) box2(-4, i * 0.34, 3.4, 0.32, i % 2 ? '#8a5a34' : '#7a4c2a'); poly([[-4.4, 2.0], [-2.3, 3.2], [-0.2, 2.0]], '#5a3622'); box2(-1.6, 0, 0.75, 1.45, '#4a2e1c'); box2(-3.5, 0.8, 0.9, 0.7, '#ffe2a0'); text('록웰 산장', -2.3, 2.32, 0.24, '#f7e4bc');
    } else if (kind === 'forest') { // 요정고: 숲속 학교
      sky('#bfe9c4', '#f2fbe0'); for (let i = 0; i < 18; i++) { const x = -N + R() * N * 2; box2(x, 0, 0.14, 4.5, 'rgba(110,140,110,.35)'); } hills(1.3, 0.2, 'rgba(110,170,110,.5)', 1.1);
      box2(-1.9, 0, 3.8, 1.7, '#f7ecd2'); poly([[-2.3, 1.7], [0, 3.1], [2.3, 1.7]], '#5aa46a'); box2(-0.4, 0, 0.8, 1.2, '#a06a40'); for (const x of [-1.4, 0.95]) box2(x, 0.65, 0.5, 0.6, '#8fd0e8'); text('요정고등학교', 0, 2.0, 0.26, '#ffffff');
      for (const x of [-6.4, -4.8, -3.3, 3.4, 4.9, 6.3]) tree(x, 1.5 + (Math.abs(x) % 1) * 0.3, '#9fdc7c', '#5fae5a', '#6a4a34'); ground('#8fca6e', '#5f9a4a'); for (let i = 0; i < 9; i++) { const x = -N + R() * N * 2; box2(x, -0.12, 0.09, 0.16, '#fff3e0'); circ(x + 0.045, 0.06, 0.12, i % 2 ? '#e8655a' : '#f2b23a'); }
      for (let i = 0; i < 5; i++) poly([[-5 + i * 2.4, 6], [-4.5 + i * 2.4, 6], [-3.2 + i * 2.4, 0], [-4.4 + i * 2.4, 0]], 'rgba(255,255,220,.13)');
    } else if (kind === 'stage') { // 예술고 공연장
      sky('#1a0f22', '#2a1632'); ground('#8a5a34', '#5a371e'); b.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 1; i < 6; i++) b.fillRect(0, g + (h - g) * i / 6, w, 1.5);
      for (const [x, c] of [[-1.5, 'rgba(255,240,200,.2)'], [1.5, 'rgba(210,190,255,.2)']]) { poly([[x - 0.15, 7], [x + 0.15, 7], [x + 1.3, -0.3], [x - 1.3, -0.3]], c); }
      const fold = (x, ww, y0, y1, d) => { const q = b.createLinearGradient(X(x), 0, X(x + ww), 0); q.addColorStop(0, d ? '#6e1526' : '#7e1a2e'); q.addColorStop(0.5, d ? '#a8283f' : '#bd3049'); q.addColorStop(1, d ? '#6e1526' : '#7e1a2e'); b.fillStyle = q; b.fillRect(X(x), y0, ww * u + 1, y1 - y0); };
      for (const sd of [-1, 1]) for (let x = 2.7, i = 0; x < N; x += 0.5, i++) fold(sd > 0 ? x : -x - 0.5, 0.5, -T, g + u * 0.1, i % 2); // 양옆 커튼: 화면 끝까지
      const top = 2.32; for (let x = -Math.ceil(N / 0.95) * 0.95, i = 0; x < N; x += 0.95, i++) { fold(x, 0.95, -T, Y(top), i % 2); b.fillStyle = i % 2 ? '#a0263e' : '#8a1d33'; b.beginPath(); b.arc(X(x + 0.475), Y(top) - 1, u * 0.485, 0, Math.PI); b.fill(); b.strokeStyle = '#e0b860'; b.lineWidth = u * 0.035; b.beginPath(); b.arc(X(x + 0.475), Y(top) - 1, u * 0.47, 0, Math.PI); b.stroke(); circ(x, top - 0.03, 0.055, '#ffe9a8'); } // 위 커튼: 그림 맨 위까지 이어짐
    } else if (kind === 'dojo') { // 선림 도장
      sky('#5a4028', '#7a5836'); box2(-N, 0, N * 2, 3.4, '#e9dcc0'); for (let i = -5; i <= 5; i++) { box2(i * 1.5 - 0.06, 0, 0.12, 3.5, '#5a3a22'); if (Math.abs(i) > 0) for (let q = 1; q < 4; q++) box2(i * 1.5 - 0.7 + (i < 0 ? 0.7 : 0), q * 0.75, 0.7, 0.025, 'rgba(90,58,34,.45)'); } box2(-N, 3.35, N * 2, 0.22, '#4a2e1a'); box2(-N, 0.55, N * 2, 0.06, '#5a3a22');
      box2(-0.55, 0.9, 1.1, 2.2, '#f7f1e2'); box2(-0.62, 3.05, 1.24, 0.09, '#3a2416'); box2(-0.62, 0.86, 1.24, 0.09, '#3a2416'); text('선', 0, 2.5, 0.72, '#1c1816', 'serif'); text('림', 0, 1.6, 0.72, '#1c1816', 'serif'); for (const x of [-3, 3]) { box2(x - 0.16, 2.35, 0.32, 0.45, '#d8492e'); const q = b.createRadialGradient(X(x), Y(2.55), 0, X(x), Y(2.55), u * 1.4); q.addColorStop(0, 'rgba(255,190,110,.5)'); q.addColorStop(1, 'rgba(255,190,110,0)'); b.fillStyle = q; b.fillRect(X(x - 1.5), Y(4), u * 3, u * 3); }
      ground('#a8743e', '#6e4622'); b.fillStyle = 'rgba(0,0,0,.14)'; for (let x = -N; x < N; x += 0.6) b.fillRect(X(x), g, 1.5, h - g);
    } else if (kind === 'hill') { // 산길 공터(노을)
      sky('#3d4a86', '#d9705a', '#ffcf86'); circ(2.4, 1.6, 0.55, '#fff0c0'); hills(1.7, 0.45, '#7a4f72', 0.7); hills(1.0, 0.3, '#5a3f5e', 1.2); for (const x of [-5.6, -4.4, 4.6, 5.8]) pine(x, 1.3, ['#2e2a40', '#38324a']); ground('#6d5a4a', '#43372f'); for (let i = 0; i < 40; i++) { const x = -N + R() * N * 2; box2(x, -0.3 * R(), 0.02, 0.18, '#8a7a4a'); }
    } else if (kind === 'hosp') { // 병실
      sky('#dfeef0', '#f4fafa'); box2(-N, 0, N * 2, 0.9, '#bfdcdc'); box2(-1.2, 1.2, 2.4, 1.5, '#ffffff'); box2(-1.1, 1.3, 2.2, 1.3, '#ffc99a'); box2(-0.03, 1.3, 0.06, 1.3, '#fff'); ground('#cfd9d8', '#a9b7b6'); box2(1.5, 0.1, 2.5, 0.32, '#f4f6fa'); box2(1.5, 0.4, 2.5, 0.18, '#ffffff'); box2(3.3, 0.55, 0.65, 0.22, '#e4ecf4'); box2(3.98, 0, 0.09, 1.15, '#8a9aa4'); box2(1.42, 0, 0.09, 0.8, '#8a9aa4');
    } else if (kind === 'tgate') { // 심연의 탑 앞
      sky('#070a1c', '#1c2450', '#3c3a6a'); for (let i = 0; i < 90; i++) { b.fillStyle = `rgba(255,255,255,${0.3 + R() * 0.6})`; b.fillRect(R() * w, R() * g * 0.9, 1.6, 1.6); } circ(-4.4, 3.8, 0.42, '#f4efd8'); hills(0.5, 0.15, '#12142c', 0.9);
      b.save(); b.translate(X(1.7), Y(-0.1)); b.rotate(0.085); b.fillStyle = '#4c4d6c'; b.fillRect(-1.5 * u, -u * 0.08, 3 * u, u * 0.6); /* 기울어도 밑동이 뜨지 않게 땅속까지 */ for (let f = 0; f < 8; f++) { const ww = (1.5 - f * 0.05) * u, y = -(f + 1) * u * 0.92; b.fillStyle = grad(y, y + u * 0.92, '#77789a', '#4c4d6c'); b.fillRect(-ww, y, ww * 2, u * 0.86); b.fillStyle = '#9a9bb8'; b.fillRect(-ww - u * 0.06, y - u * 0.05, ww * 2 + u * 0.12, u * 0.1); for (let i = -3; i <= 3; i++) { if (f === 0 && i === 0) continue; const ax = i * ww * 0.27, aw = ww * 0.09; b.fillStyle = (i * 7 + f * 3) % 5 === 0 ? '#ffce7a' : '#14152c'; b.beginPath(); b.arc(ax, y + u * 0.36, aw, Math.PI, TAU); b.lineTo(ax + aw, y + u * 0.78); b.lineTo(ax - aw, y + u * 0.78); b.fill(); } } b.fillStyle = '#0a0a18'; b.beginPath(); b.arc(0, -u * 0.7, u * 0.34, Math.PI, TAU); b.lineTo(u * 0.34, u * 0.5); b.lineTo(-u * 0.34, u * 0.5); b.fill(); b.restore();
      ground('#2a2c48', '#15162a');
    } else { // void: 탑 안쪽(버려진 공이 쌓인 곳)
      sky('#05060f', '#12132c', '#1e1a3e'); ground('#1c1a34', '#0b0a1a'); for (let y = 0; y < 9; y++) for (let x = -N; x < N; x += 0.27) { const top = 0.35 + 1.5 * Math.min(1, Math.max(0, Math.abs(x + 0.4) - 1.2) / 2.6) + 0.3 * Math.sin(x * 2.1), yy = (8 - y) * 0.2; if (yy > top) continue; const q = 0.15, X1 = x + (y % 2) * 0.13 + (R() - 0.5) * 0.08, Y1 = yy - 0.05; circ(X1, Y1, q, ['#6f719c', '#5c5e88', '#8486ae', '#6a5f8e'][Math.floor(R() * 4)]); b.strokeStyle = 'rgba(16,16,44,.8)'; b.lineWidth = 1.2; b.beginPath(); b.arc(X(X1), Y(Y1), q * u, 0, TAU); b.stroke(); const an = R() * 6; b.beginPath(); b.arc(X(X1) + Math.cos(an) * q * u * 0.9, Y(Y1) + Math.sin(an) * q * u * 0.9, q * u, an + 2.05, an + 4.23); b.stroke(); }
    }
  }
  const ARENA = { gym: 'gym', net: 'gym', tower: 'tower' };

  // ---------- 재생기 ----------
  let R = null, auto = false, saved = 0; // R: 지금 재생 중인 장면
  const Z = [0.3, -0.1, 0.75, -0.45, 0.1, 0.55, -0.25, 0.9];
  function run(text, title, end, uni) {
    R = { L: text.trim().split('\n').map((x) => x.trim()).filter(Boolean), i: 0, end, act: new Map(), n: 0, t: 0, busy: 0, mode: 'run', bg: 'gym', opt: '', cam: 0, zoom: ZOOM, zt: ZOOM, ball: null, bq: [], shake: 0, flash: 0, fade: title ? 1 : 0, ft: 0, last: null, sp: null, lb: '', uni: !!uni };
    SC.begin(); box.classList.add('on'); hideBox(); $('styCho').classList.remove('on'); $('styAuto').classList.toggle('on', auto); goalEl.classList.remove('on'); $('styLoc').classList.remove('on');
    if (title) { R.mode = 'title'; R.tt = 0; SC.S.title(); $('styTit').children[0].textContent = title[0]; $('styTit').children[1].textContent = title[1]; $('styTit').classList.add('on'); } else { $('styTit').classList.remove('on'); next(); }
  }
  const hideBox = () => $('styBox').classList.remove('on', 'done');
  function stop() { R = null; SC.S.amb(''); box.classList.remove('on'); hideBox(); }
  function finish() { const e = R.end; stop(); e(); }
  const A = (n) => R.act.get(n);
  const offNet = (x, from) => R.bg === 'net' && Math.abs(x) < 0.8 ? ((from || x || -1) > 0 ? 0.8 : -0.8) : x; // 네트 있는 배경에선 네트 자리에 겹쳐 서지 않게
  function put(n, x, face, pose) { x = offNet(x); const w = who(n); if (!w) return null; let a = A(n); if (!a) { a = { key: n, cid: w.cid, name: w.name, shade: w.shade, tall: w.tall, fit: '', idx: 400 + w.cid + (w.shade ? 200 : 0), y: 0, z: R.bg === 'bus' ? 0 : Z[R.n++ % Z.length], f: x > 0 ? -1 : 1, pose: 'stand', pt: 0, spd: 0 }; R.act.set(n, a); } a.fit = fitOf(a); a.x = x; a.mv = null; a.spd = 0; if (face) { a.f = face === 'L' ? -1 : 1; a.lock = true; } if (pose) a.pose = pose; return a; }
  // 옷: 유니폼이 온 3-2의 경기부터 대지고 유니폼, 그 전과 어린 시절·회상은 사복(서명고 시절의 시우만 서명고 유니폼)
  const uniAt = (ep, match) => ep.c > 3 || (ep.c === 3 && (ep.n > 1 || match));
  const fitOf = (a) => SC.wear((/mem/.test(R.opt) ? (R.bg === 'net' && /서명고|결승/.test(R.lb) ? 'seo' : 'cas') : a.tall < 1 ? 'cas' : R.uni ? 'uni' : 'cas'), a.cid);
  const later = (sec) => { R.busy = Math.max(R.busy, R.t + sec); };
  function walk(a, x, v, out) { x = offNet(x, a.x); const d = Math.abs(x - a.x); if (d < 0.02) { if (out) R.act.delete(a.key); return; } a.lock = false; if (/^(sit|bench|kneel|down|fall|slide)$/.test(a.pose)) a.pose = 'stand'; a.mv = { x, v: v || (d > 5 ? 3.4 : 2.1), out }; a.f = x > a.x ? 1 : -1; later(d / a.mv.v); }
  const TM = { jump: 0.75, spike: 0.95, recv: 0.6, set: 0.55, slide: 0.75, swing: 0.5 };
  function pose(a, p) { a.pt = 0; if (TM[p]) { a.act = { k: p, t: 0, T: TM[p], x0: a.x, back: /^(sit|bench|kneel|down|fall)$/.test(a.pose) ? 'stand' : a.pose }; later(TM[p]); if (p === 'slide') { SC.SFX.squeak(); a.lock = true; } else if (p === 'jump' || p === 'spike') SC.S.jump(); } else if (p === 'bow') { a.act = { k: 'bow', t: 0, T: 1.1, x0: a.x, back: 'stand' }; later(1.0); } else { a.act = null; a.pose = p; if (p === 'fall') { a.lock = true; SC.SFX.fail(); later(0.5); } } }
  function ballCmd(s) {
    if (s === 'off') { R.ball = null; R.bq = []; return; }
    let m = s.match(/^(\S+) hold$/); if (m) { R.ball = { hold: m[1], rot: 0 }; R.bq = []; const a = A(m[1]); if (a && a.pose === 'stand') a.pose = 'hold'; return; }
    m = s.match(/^roll (-?[\d.]+)>(-?[\d.]+)$/); if (m) { R.bq.push({ roll: 1, a: +m[1], b: +m[2], T: Math.abs(m[2] - m[1]) / 2.6 }); later(qLen()); return; }
    m = s.match(/^(\S+?)>(\S+?)(?::(\w+))?$/); if (!m) { console.warn('공 명령', s); return; }
    const [, a, b, k] = m, fast = k === 'fast', sp = k === 'spike'; if (fast) { R.bq.push({ a, b, k: 'recv', fast, T: 0.26, wind: 0.16 }); later(qLen()); return; } // 갑자기 빠르게 날아온 공을 받기
    const pv = R.bq[R.bq.length - 1], ch = sp && pv && pv.b === a && pv.k === 'set' && A(a); if (ch) { pv.k = 'toss'; pv.T = 0.95; } // 토스 받은 사람이 바로 때림: 때릴 높이까지 띄우고, 공이 오는 때에 맞춰 뛰어오름
    R.bq.push({ ch, a, b, k: k || (b[0] === '#' ? 'floor' : b[0] === '|' ? 'wall' : 'hold'), T: sp ? 0.26 : b[0] === '|' ? 0.42 : a[0] === '|' ? 0.6 : 0.72, wind: ch ? 0.001 : sp ? 0.42 : 0.12 }); later(qLen());
  }
  const qLen = () => R.bq.reduce((q, x) => q + (x.roll ? x.T : x.T + (x.t ? 0 : x.wind || 0)) + 0.05, 0);
  const pt = (n, hand) => { if (n[0] === '|') return [(R.wall || 0) - Math.sign(R.wall || 0) * V.C.BR * 1.6, parseFloat(n.slice(1)) || 1.7]; if (n[0] === '#') return [parseFloat(n.slice(1)), V.C.BR * 1.6]; const v = parseFloat(n); if (!isNaN(v) && ID[n] == null) return [v, 2.2]; const a = A(n); return a ? [a.x + a.f * 0.3, (V.CHARS[a.cid].cm < 100 ? 0.35 : hand || 1.05) * a.tall] : [0, 1]; };
  // 공이 닿는 곳 = 실제 자세의 팔·손·발 위치(리시브: 두 팔뚝 위, 토스: 이마 위 두 손, 축구부: 발등). 자세 좌표에 몸 크기를 곱함
  function touchPt(n, k) { const a = A(n); if (!a || (k !== 'recv' && k !== 'set')) return null; const c = V.CHARS[a.cid], s = V.ROLES[c.role].h / 1.9 * (a.tall || 1) * (c.cm < 100 ? 0.45 : 1), foot = c.name.startsWith('축구부') && k === 'recv', P2 = k === 'set' ? [0.13, 2.02] : foot ? [0.44, 0.52] : [0.47, 0.8]; return [a.x + a.f * P2[0] * s, P2[1] * s + V.C.BR * 1.5]; }
  const hitPt = (a) => { const s = V.ROLES[V.CHARS[a.cid].role].h / 1.9 * (a.tall || 1); return [a.x + a.f * 0.28 * s, 0.82 + 2.48 * s]; }; // 뛰어서 때리는 손
  const saves = (q) => q.k === 'spike' && A(q.b) && (q.rc || (q.on || []).some((l) => new RegExp('^\\*' + q.b + ' (recv|slide)').test(l))); // 받아 낸 스파이크
  const endPt = (q) => (q.k === 'toss' && A(q.b) ? hitPt(A(q.b)) : touchPt(q.b, saves(q) ? 'recv' : q.k) || pt(q.b, q.k === 'set' ? 1.95 : q.k === 'recv' ? 0.75 : 1.05));
  function emote(n, k) { const a = A(n); if (a) { a.em = { k, t: 0 }; SC.S.emote(k); } }
  const FX = { shake: () => { R.shake = 1; SC.S.rumble(); }, flash: () => { R.flash = 1; SC.S.flash(); }, zoom: () => { R.zt = 3.1; }, wide: () => { R.zt = 1.8; }, normal: () => { R.zt = ZOOM; }, whistle: () => SC.SFX.whistle(true), cheer: () => SC.S.cheer(), hit: () => { SC.SFX.spike(1); R.shake = 0.8; }, bell: () => SC.SFX.fx('light', 0.8), awaken: () => { const a = A('시우'); if (a) a.awk = true; FX.thunder(); }, thunder: () => { R.flash = 1; SC.SFX.fx('impact', 0.8); }, fall: () => SC.SFX.floor() };
  // 장소 → 깔리는 소리
  const ambOf = (k, lb, o) => /rain/.test(k + o) ? 'rain' : k === 'net' && /리그|결승|타이틀전/.test(lb) ? 'crowd' : /night/.test(o) && /street|gate|hill|camp|net/.test(k) && !/체육관/.test(lb) ? 'night' : { bus: 'bus', camp: 'birds', forest: 'birds', gate: 'birds', street: 'city', hill: 'wind', dojo: 'wind', hosp: 'hosp', tgate: 'dark', void: 'dark', tower: 'dark', stage: 'inside', room: 'inside', locker: 'inside', port: 'city', arena: 'wind', gym: 'inside', net: /탑/.test(lb) ? 'dark' : 'inside' }[k] || '';
  // 글자가 나올 때마다 말소리: 두 글자에 한 번, 띄어쓰기·문장부호는 조용히
  function blip(n0, n1) { if (n1 <= n0 || !R) return; const c = R.tx[n1 - 1]; if (!c || /[\s.,…?!~'"“”‘’·\-—()]/.test(c)) return; if (R.t - (R.vt == null ? -9 : R.vt) < 0.058) return; R.vt = R.t; const a = R.sp; if (R.cap) SC.S.type(); else if (a) SC.S.voice(a.cid, { kid: a.tall < 1, shade: a.shade, low: /sad|down|kneel/.test(a.pose) }); else if (R.vc != null) SC.S.voice(R.vc, {}); }
  // 체육관 이름 → 그 학교 체육관. 관중석처럼 이름만으로 모르면 그 챕터의 학교, 리그 경기장·초등학교 등은 기본 체육관
  const gymOf = (lb, ep) => { const n = SCHOOLS.of(lb) || (/관중석/.test(lb) && ep ? SCHOOLS.of(D.chapters[ep.c - 1].school) : null); return n ? 'gym:' + n : 'gym'; };
  // 경기 장소 = 경기 직전 대본의 마지막 장소
  const arenaOf = (ep) => { const L = (ep.pre || '').split('\n').filter((x) => /^@/.test(x.trim())).map((x) => x.trim().slice(1).split('|')[0].trim()).reverse(); for (const l of L) { const i = l.indexOf(' '), k = i < 0 ? l : l.slice(0, i), lb = i < 0 ? '' : l.slice(i + 1); if (k === 'stage') return 'gym:예술고'; if (k === 'dojo') return 'gym:선림고'; if ((k === 'gym' || k === 'net') && !/관중석/.test(lb)) return gymOf(lb, ep); if (/gate|forest|arena/.test(k) && SCHOOLS.of(lb)) return 'gym:' + SCHOOLS.of(lb); if (/camp|port/.test(k)) return 'gym'; } const n = SCHOOLS.of(D.chapters[ep.c - 1].school); return n ? 'gym:' + n : 'gym'; };
  function setBg(s) { // 「gym 대지고 체육관 | mem」
    const [l, o] = s.split('|').map((x) => x.trim()), i = l.indexOf(' '), k = i < 0 ? l : l.slice(0, i), lb = i < 0 ? '' : l.slice(i + 1);
    R.bg = k; R.opt = o || ''; R.act.clear(); R.n = 0; R.ball = null; R.hit = null; R.bq = []; R.sp = R.last = null; R.cam = 0; R.zoom = R.zt = ZOOM; R.lb = lb; R.wall = +((R.opt.match(/wall(-?[\d.]+)/) || [])[1] || 0); R.fade = 1; later(0.25);
    if (ARENA[k]) SC.setArena(k === 'tower' ? 'tower:' + ((lb.match(/(\d+)층/) || [0, 1])[1]) : gymOf(lb, cur)); else bgKey = '';
    SC.S.amb(ambOf(k, lb, R.opt));
    const L = $('styLoc'); L.textContent = lb; L.classList.toggle('on', !!lb); R.locT = 2.6;
  }
  function act1(l) { const c = l[0]; let m;
    if (c === '=' || c === '>' || c === '<' || c === '*') {
      const fast = l[1] === '>', body = l.slice(fast ? 2 : 1);
      for (const q of body.split(',').map((x) => x.trim()).filter(Boolean)) { const p = q.split(/\s+/), n = p[0];
        if (c === '=') { put(n, +p[1], /^[LR]$/.test(p[2]) ? p[2] : '', /^[LR]$/.test(p[2]) ? p[3] : p[2]); }
        else if (c === '>') { const two = p.length > 2; if (two) put(n, +p[1]); const a = A(n); if (a) walk(a, +p[two ? 2 : 1], fast ? 6 : 0); else console.warn('없는 인물 이동', l); }
        else if (c === '<') { const a = A(n); if (a) walk(a, +p[1], fast ? 6 : 0, true); else console.warn('없는 인물 퇴장', l); }
        else { const a = A(n); if (a) { if (/^[LR]$/.test(p[1])) { a.f = p[1] === 'L' ? -1 : 1; a.lock = true; } else if (p[1] === 'tire') { a.tire = a.x - a.f * 1.0; a.tr = 0; } else if (p[1] === 'untire') a.tire = null; else if (p[1] === 'blaze') { a.blaze = 1; SC.SFX.fx('awaken', 0.9); } else pose(a, p[1]); } else console.warn('없는 인물 동작', l); } }
    }
    else if (c === '!') { m = l.slice(1).trim().split(/\s+/); if (!A(m[0])) console.warn('없는 인물 표정', l); emote(m[0], m[1]); later(0.35); }
    else if (c === '^') (FX[l.slice(1)] || (() => console.warn('효과', l)))();
  }
  // 자세·이동은 공이 날아가기 시작할 때, 표정·효과는 공이 닿는 순간
  function onBall(q, hit) { if (!q.on) return; const L = q.on.filter((l) => hit || '*><'.includes(l[0])); q.on = q.on.filter((l) => !L.includes(l)); L.forEach(act1); }
  function next() {
    hideBox();
    while (R && R.i < R.L.length) {
      const l = R.L[R.i], c = l[0]; let m;
      if (c === '@') { if (R.t < R.busy) { R.mode = 'wait'; return; } setBg(l.slice(1)); }
      else if ('=><*!'.includes(c) || c === '^') { const q = R.bq[R.bq.length - 1]; if (q && c !== '=') (q.on = q.on || []).push(l); else act1(l); } // 공 명령 바로 뒤의 줄은 그 공에 맞춤
      else if (c === '~') { later(parseFloat(l.slice(1)) || 0.5); if (R.t < R.busy) { R.i++; R.mode = 'wait'; return; } }
      else if (l.startsWith('o ')) ballCmd(l.slice(2).trim());
      else { if (R.t < R.busy) { R.mode = 'wait'; return; } R.i++; say(l); return; }
      R.i++;
    }
    if (R) { if (R.t < R.busy) { R.mode = 'wait'; return; } finish(); }
  }
  function say(l) {
    if (l[0] === '?') { R.mode = 'choice'; const el = $('styCho'); el.innerHTML = ''; for (const q of l.slice(1).split('|')) { const [t, rep] = q.split('=>').map((x) => x.trim()), b = document.createElement('button'); b.textContent = t; b.onclick = (e) => { e.stopPropagation(); if (!R || R.mode !== 'choice') return; SC.S.pick(); el.classList.remove('on'); if (rep) R.L.splice(R.i, 0, ...rep.split('//').map((x) => x.trim())); next(); }; el.appendChild(b); } el.classList.add('on'); return; }
    const bx = $('styBox'); let nm = '', tx = l, a = null;
    if (l[0] === '#') { tx = l.slice(1).trim(); bx.classList.add('cap'); R.sp = null; R.cap = true; }
    else { const m = l.match(/^([^:(]+)(?:\((\w+)\))?:\s*(.*)$/); if (!m) { console.warn('대본 오류', l); return next(); } a = A(m[1]); const w = who(m[1]); nm = w ? w.name : m[1]; tx = m[3]; bx.classList.remove('cap'); R.cap = false; R.vc = w ? w.cid : null; R.sp = a || null;
      if (a) { if (m[2]) pose(a, m[2]); R.k = (R.k || 0) + 1; a.g = a.pose === 'stand' ? ['talk', 'talk2', 'stand', 'talk'][(R.k + a.cid) % 4] : null;
        const O = [...R.act.values()].filter((o) => o !== a && !o.mv), tgt = (R.last && R.last !== a && R.act.get(R.last.key)) || O.sort((p, q) => Math.abs(p.x - a.x) - Math.abs(q.x - a.x))[0];
        if (tgt && !a.lock && !a.mv && Math.abs(tgt.x - a.x) > 0.1) a.f = tgt.x > a.x ? 1 : -1; for (const o of O) if (!o.lock && !/^(down|fall|slide)$/.test(o.pose) && Math.abs(o.x - a.x) > 0.1) o.f = a.x > o.x ? 1 : -1; R.last = a; }
      const f = $('styFace'); if (w) { const q = w.shade ? 'brightness(.35) saturate(.4) hue-rotate(60deg)' : ''; f.style.filter = q; bx.classList.add('on'); VB.drawPortrait(f, w.cid, { bust: true, team: 0, awk: !!(a && a.awk), fit: a ? a.fit : SC.wear(R.uni ? 'uni' : 'cas', w.cid) }); } }
    $('styNm').textContent = nm; $('styTx').textContent = ''; bx.classList.add('on'); bx.classList.remove('done'); R.tx = tx; R.tn = 0; R.mode = 'say'; R.sayT = 0;
  }
  function tap() {
    if (!R) return;
    if (R.mode === 'title') { R.tt = 99; return; }
    if (R.mode === 'say') { if (R.tn < R.tx.length) { R.tn = R.tx.length; $('styTx').textContent = R.tx; $('styBox').classList.add('done'); R.sayT = 0; } else next(); return; }
    if (R.mode === 'wait') { settle(); R.busy = R.t; }
  }
  function settle() { // 움직임을 바로 끝냄
    while (R.bq.length) { const q = R.bq.shift(); land(q); onBall(q, true); }
    for (const a of [...R.act.values()]) { if (a.mv) { a.x = a.mv.x; if (a.mv.out) R.act.delete(a.key); a.mv = null; a.spd = 0; } if (a.act) { if (a.act.k === 'slide') a.x = offNet(a.act.x0 + a.f * 1.5, a.act.x0); a.pose = a.act.back; a.act = null; a.y = 0; } }
  }
  function land(q) { const B = R.ball || (R.ball = { rot: 0 }); if (q.roll) { B.x = q.b; B.y = V.C.BR * 1.6; B.hold = null; return; }
    const p = endPt(q); if (A(q.b)) B.z = A(q.b).z; B.x = p[0]; B.y = p[1]; B.hold = null; const a = A(q.b); if (a && (q.k === 'hold' || !R.bq.length)) { B.hold = q.b; if (a.pose === 'stand') a.pose = 'hold'; } }
  box.addEventListener('click', (e) => { if (e.target.closest('button')) return; tap(); });
  addEventListener('keydown', (e) => { if (!R || !box.classList.contains('on') || card.classList.contains('on')) return; if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) tap(); } });
  $('styAuto').onclick = (e) => { e.stopPropagation(); auto = !auto; $('styAuto').classList.toggle('on', auto); };
  $('stySkip').onclick = (e) => { e.stopPropagation(); if (R) { $('styTit').classList.remove('on'); $('styCho').classList.remove('on'); finish(); } };

  function frame(now, dt) {
    const E = SC.env(), c = E.ctx; if (!R) { c.fillStyle = '#05060f'; c.fillRect(0, 0, E.W, E.H); return; }
    R.t += dt; SC.S.tick();
    if (R.mode === 'title') { R.tt += dt; if (R.tt > 1.9) { $('styTit').classList.remove('on'); R.mode = 'run'; R.fade = 1; next(); if (!R) return; } }
    else if (R.mode === 'wait' && R.t >= R.busy) { next(); if (!R) return; }
    else if (R.mode === 'say') { if (R.tn < R.tx.length) { const n0 = Math.floor(R.tn); R.tn = Math.min(R.tx.length, R.tn + dt * 34); blip(n0, Math.floor(R.tn)); $('styTx').textContent = R.tx.slice(0, Math.floor(R.tn)); if (R.tn >= R.tx.length) { $('styTx').textContent = R.tx; $('styBox').classList.add('done'); R.sayT = 0; } } else { R.sayT += dt; if (auto && R.sayT > 0.9 + R.tx.length * 0.045) { next(); if (!R) return; } } }
    if (R.locT > 0) { R.locT -= dt; if (R.locT <= 0) $('styLoc').classList.remove('on'); }
    // 인물 움직임
    for (const a of [...R.act.values()]) {
      a.pt += dt; if (a.mv) { const d = a.mv.x - a.x, st = a.mv.v * dt; a.spd = a.mv.v; a.stp = (a.stp || 0) + st; if (a.stp > (a.mv.v > 4 ? 1.15 : 0.75)) { a.stp = 0; if (Math.abs(a.x) < 6) SC.S.step(R.bg, a.mv.v > 4); } if (Math.abs(d) <= st) { a.x = a.mv.x; const out = a.mv.out; a.mv = null; a.spd = 0; if (out) { R.act.delete(a.key); continue; } } else a.x += Math.sign(d) * st; }
      if (a.act) { const q = a.act; q.t += dt; const u = q.t / q.T; if (u >= 1) { a.act = null; a.y = 0; a.pose = q.back; if (q.k === 'slide') a.pose = 'kneel'; } else if (q.k === 'jump' || q.k === 'spike') { a.y = 4 * u * (1 - u) * (q.k === 'spike' ? 0.85 : 0.5); a.pose = q.k === 'jump' ? 'cheer' : u < 0.42 ? 'jump' : u < 0.6 ? 'swing' : 'follow'; } else if (q.k === 'slide') { a.pose = u < 0.75 ? 'slide' : 'down'; a.x = offNet(q.x0 + a.f * 1.5 * (1 - Math.pow(1 - Math.min(1, u * 1.3), 2)), q.x0); } else a.pose = q.k; }
      if (a.em) { a.em.t += dt; if (a.em.t > 1.6) a.em = null; }
    }
    // 공
    const q = R.bq[0]; if (q) { const B = R.ball || (R.ball = { rot: 0 }); if (q.t == null) { q.t = -(q.wind || 0); if (!q.roll) { const a = A(q.a); if (a) { const bp = A(q.b); if (!a.lock) { const tx = pt(q.b)[0]; if (Math.abs(tx - a.x) > 0.1) a.f = tx > a.x ? 1 : -1; } if (q.k === 'spike') { if (!q.ch) pose(a, 'spike'); q.w0 = B.x != null && !B.hold && Math.abs(B.x - a.x) < 1.6 ? [B.x, B.y] : [a.x + a.f * 0.3, 1.15]; } else if (a.pose === 'hold') a.pose = 'stand'; if (!B.hold && B.x != null && q.k !== 'spike' && Math.abs(B.x - a.x) < 0.6) { q.p = [B.x, B.y]; q.t = -0.02; } else q.p = q.k === 'spike' ? hitPt(a) : [a.x + a.f * 0.3, (B.hold ? 1.15 : B.y != null ? B.y : 1.1)]; } else q.p = pt(q.a); B.hold = null; B.x = q.p[0]; B.y = q.p[1]; q.z0 = a ? a.z : B.z != null ? B.z : 0.3; if (q.fast && A(q.b)) { const r = A(q.b); q.pr = 1; r.f = q.p[0] > r.x ? 1 : -1; pose(r, 'recv'); r.act.T = 0.95; r.act.back = 'stand'; } } else B.hold = null; }
      const t0 = q.t; q.t += dt; if (t0 < 0 && q.t >= 0) { q.rc = saves(q); if (q.k === 'spike' && A(q.a)) q.p = hitPt(A(q.a)); onBall(q); if (q.k === 'spike' || q.fast) { SC.SFX.spike(0.9); R.shake = q.fast ? 0.3 : 0.6; } else if (q.roll) SC.S.roll(); else SC.SFX.set(); }
      const u = clamp(q.t / q.T, 0, 1); if (q.roll) { B.x = lerp(q.a, q.b, 1 - (1 - u) * (1 - u)); B.y = V.C.BR * 1.6; B.rot += dt * 5 * Math.sign(q.b - q.a) * (1 - u); }
      else { const e = endPt(q), hh = q.fast ? 0.04 : q.k === 'spike' ? 0 : q.k === 'wall' ? 0.15 : q.a[0] === '|' ? 0.35 : 1.1; B.x = lerp(q.p[0], e[0], u); B.y = lerp(q.p[1], e[1], u) + hh * 4 * u * (1 - u); if (q.w0 && q.t < 0 && !q.ch) { const w = clamp(1 + q.t / q.wind, 0, 1), h = hitPt(A(q.a) || { x: q.p[0], f: 1, cid: 58 }); B.x = lerp(q.w0[0], h[0], w); B.y = lerp(q.w0[1], h[1], w) + 0.25 * 4 * w * (1 - w); } // 때리기 전: 손 높이까지 떠오름
        if (q.k === 'toss') { const r = A(q.b); if (r && !q.jp && q.T - q.t <= 0.42) { q.jp = 1; const nx = R.bq[1]; if (nx) { const tx = pt(nx.b)[0]; if (!r.lock && Math.abs(tx - r.x) > 0.1) r.f = tx > r.x ? 1 : -1; } pose(r, 'spike'); } }
        B.z = lerp(q.z0, A(q.b) ? A(q.b).z : 0.3, u); if (q.fast && q.t >= 0) (B.tr = B.tr || []).push([B.x, B.y, B.z, R.t]); if (q.t >= 0) B.rot += dt * 9; const r = A(q.b); if (r && !q.pr && u > 0.55 && (q.k === 'recv' || q.k === 'set')) { q.pr = 1; pose(r, q.k); } if (r && !r.lock && !r.mv && Math.abs(B.x - r.x) > 0.4) r.f = B.x > r.x ? 1 : -1; }
      if (u >= 1) { R.bq.shift(); land(q); if (q.rc) { SC.SFX.bump(); R.shake = 0.7; } else if (q.k === 'floor' || q.k === 'spike' || q.k === 'wall') { SC.SFX.floor(); if (R.ball && q.b[0] !== '|') R.ball.bn = { t: 0, d: Math.sign((q.p ? pt(q.b)[0] - q.p[0] : 1)) }; } else if (q.k === 'hold') SC.S.grab(); else if (q.k === 'recv') { SC.SFX.bump(); if (q.fast) { R.shake = 0.9; R.hit = { x: R.ball.x != null ? R.ball.x : pt(q.b)[0], y: R.ball.y || 0.7, z: R.ball.z || 0.3, t: 0 }; } } onBall(q, true); } }
    else if (R.ball && R.ball.bn) { const B = R.ball, n = B.bn, k0 = Math.floor(n.t * 5.2 / Math.PI); n.t += dt; if (Math.floor(n.t * 5.2 / Math.PI) > k0) SC.S.bounce(Math.max(0.2, 1 - n.t / 1.1)); if (n.t > 1.1) { B.bn = null; B.y = V.C.BR * 1.6; } else { B.x += n.d * dt * 0.9; B.rot += dt * 6 * n.d; B.y = V.C.BR * 1.6 + 0.75 * Math.abs(Math.sin(n.t * 5.2)) * Math.pow(1 - n.t / 1.1, 1.4); } }
    // 카메라: 말하는 사람과 모두의 가운데 사이
    const L = [...R.act.values()].filter((a) => Math.abs(a.x) < 5.5), xs = L.map((a) => a.x).concat(R.wall || []), mean = !L.length ? 0 : R.wall ? (Math.min(...xs) + Math.max(...xs)) / 2 : L.reduce((z, a) => z + a.x, 0) / L.length, foc = R.wall ? mean : R.sp ? R.sp.x * 0.45 + mean * 0.55 : mean, cl = ARENA[R.bg] ? 5 : CAMX - 0.1;
    R.cam += (clamp(foc, -cl, cl) - R.cam) * (1 - Math.exp(-dt * 2.6)); const far = L.length ? Math.max(...xs.map((x) => Math.abs(x - R.cam))) : 0, fit = E.W / 2 / E.s / Math.max(1, far + 0.9); R.zoom += (Math.min(R.zt, Math.max(1.25, fit)) - R.zoom) * (1 - Math.exp(-dt * 3));
    R.shake = Math.max(0, R.shake - dt * 2.5); R.flash = Math.max(0, R.flash - dt * 2.2); R.fade = Math.max(0, R.fade - dt * 2.4);
    c.save(); c.fillStyle = '#05060f'; c.fillRect(0, 0, E.W, E.H); if (R.shake) c.translate((Math.random() - 0.5) * R.shake * 9, (Math.random() - 0.5) * R.shake * 9);
    const fy = E.H * (E.H < 560 ? 0.69 : 0.72), pre = () => { c.translate(E.cx, fy); c.scale(R.zoom, R.zoom); c.translate(-E.cx, -E.floorY); }; SC.setCam(R.cam);
    if (ARENA[R.bg]) { c.save(); pre(); SC.gym(R.bg === 'net', R.wall); c.restore(); }
    else { paint(R.bg, R.lb); const k = R.zoom / ZOOM; c.save(); c.translate(E.cx, fy); c.scale(k, k); c.translate(-E.cx, -E.floorY); const bx = E.cx - bgCv.w / 2 - R.cam * E.s * ZOOM; c.drawImage(bgCv, bx, -bgCv.t, bgCv.w, bgCv.h); if (R.bg === 'bus') lights(c, E); c.restore(); }
    c.save(); pre(); if (R.bg !== 'bus') for (const a of R.act.values()) if (a.pose === 'bench' && !a.mv) benchAt(c, a, SC.SX(a.x - a.f * 0.12), SC.SY(0, a.z), E.s * V.ROLES[V.CHARS[a.cid].role].h / 1.9 * (a.tall || 1)); const H2 = new Map(); for (const a of [...R.act.values()].sort((p, q2) => p.z - q2.z)) { a.nod = R.sp === a && R.mode === 'say' && R.tn < R.tx.length; const keep = a.pose; if (a.blaze) aura(c, a.cid, SC.SX(a.x), SC.SY(a.y, a.z), SC.env().s, now, a.idx); if (R.sp === a && a.g && a.pose === 'stand') a.pose = a.g; H2.set(a, SC.actor(a, now, dt)); a.pose = keep; if (a.blaze && SMOKE[a.cid]) drawSmoke(c, SC.SX(a.x), SC.SY(a.y, a.z), SC.env().s, now, a.idx, 1, a.cid); }
    for (const a of R.act.values()) if (a.tire != null) { const d = a.tire - a.x, s = E.s; if (Math.abs(d) > 1.05) { const nx = a.x + Math.sign(d) * 1.05; a.tr += (nx - a.tire) * 3; if (a.mv && (a.td = (a.td || 0) - dt) <= 0) { a.td = 0.16; SC.S.drag(); } a.tire = nx; } drawTire(c, SC.SX(a.tire), SC.SY(0, a.z) - s * 0.3, SC.SX(a.x), SC.SY(a.y + 0.92 * (/fall|down/.test(a.pose) ? 0.3 : /kneel|sit/.test(a.pose) ? 0.6 : 1), a.z), Math.max(0, 1.1 - Math.abs(a.tire - a.x)) * s * 0.4, s, a.tr); }
    if (R.ball && R.ball.tr) { const T = R.ball.tr = R.ball.tr.filter((p) => R.t - p[3] < 0.16); c.save(); c.lineCap = 'round'; for (let i = 1; i < T.length; i++) { const k = 1 - (R.t - T[i][3]) / 0.16; c.strokeStyle = `rgba(255,255,255,${0.75 * k})`; c.lineWidth = V.C.BR * 2.6 * E.s * k; c.beginPath(); c.moveTo(SC.SX(T[i - 1][0]), SC.SY(T[i - 1][1], T[i - 1][2])); c.lineTo(SC.SX(T[i][0]), SC.SY(T[i][1], T[i][2])); c.stroke(); } c.restore(); } // 빠른 공 꼬리
    if (R.hit) { const h = R.hit; h.t += dt; const u = h.t / 0.32; if (u >= 1) R.hit = null; else { const x = SC.SX(h.x), y = SC.SY(h.y, h.z); c.save(); c.strokeStyle = `rgba(255,255,255,${1 - u})`; c.lineWidth = E.s * 0.05 * (1 - u); c.beginPath(); c.arc(x, y, E.s * (0.15 + u * 0.55), 0, TAU); c.stroke(); for (let i = 0; i < 8; i++) { const g = i / 8 * TAU + 0.3; c.beginPath(); c.moveTo(x + Math.cos(g) * E.s * (0.2 + u * 0.4), y + Math.sin(g) * E.s * (0.2 + u * 0.4)); c.lineTo(x + Math.cos(g) * E.s * (0.3 + u * 0.6), y + Math.sin(g) * E.s * (0.3 + u * 0.6)); c.stroke(); } c.restore(); } } // 받는 순간
    const B = R.ball; if (B) { let x, y; if (B.hold && A(B.hold) && H2.get(A(B.hold))) { [x, y] = H2.get(A(B.hold)).hand; } else if (B.x != null) { x = SC.SX(B.x); y = SC.SY(B.y, B.z != null ? B.z : 0.3); } if (x != null) SC.ball(x, y, V.C.BR * 1.55 * E.s, B.rot, B.hold && /mem/.test(R.opt) ? 'rgba(255,240,180,.8)' : ''); }
    if (R.bg === 'net') SC.netFront();
    for (const [a, p] of H2) if (p) { if (a.em) bubble(c, a, p); else if (R.sp === a && R.mode === 'say' && R.act.size > 1) { const y = p.hy - p.m * (0.3 + 0.03 * Math.sin(now / 160)); c.fillStyle = '#ffd36a'; c.beginPath(); c.moveTo(p.hx - p.m * 0.06, y - p.m * 0.08); c.lineTo(p.hx + p.m * 0.06, y - p.m * 0.08); c.lineTo(p.hx, y); c.fill(); } }
    c.restore(); weather(c, E, now); c.restore();
    if (/mem/.test(R.opt)) { c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = 'rgba(128,128,128,.72)'; c.fillRect(0, 0, E.W, E.H); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(255,214,150,.17)'; c.fillRect(0, 0, E.W, E.H); c.restore(); }
    if (/night/.test(R.opt)) { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#5a68a8'; c.fillRect(0, 0, E.W, E.H); c.restore(); }
    SC.vignette(); if (R.flash) { c.fillStyle = `rgba(255,255,255,${R.flash * 0.85})`; c.fillRect(0, 0, E.W, E.H); } if (R.fade) { c.fillStyle = `rgba(0,0,0,${Math.min(1, R.fade * 1.3)})`; c.fillRect(0, 0, E.W, E.H); }
  }
  function benchAt(c, a, x, y, m) { // 앉은 사람 밑의 긴 의자(버스는 배경에 좌석이 있음)
    const w = m * 0.85, t = m * 0.4, h = m * 0.075, r = (q, z, ww, hh, col) => { c.fillStyle = col; c.fillRect(q, z, ww, hh); };
    c.save(); c.fillStyle = 'rgba(10,6,8,.35)'; c.beginPath(); c.ellipse(x, y, w * 1.05, m * 0.06, 0, 0, TAU); c.fill();
    for (const q of [-0.8, 0.72]) { r(x + w * q, y - t, m * 0.07, t, '#23262e'); r(x + w * q - m * 0.05, y - m * 0.035, m * 0.17, m * 0.035, '#23262e'); }
    r(x - w, y - t, w * 2, h, '#7d5230'); r(x - w, y - t, w * 2, h * 0.35, '#a87446'); c.strokeStyle = 'rgba(20,12,10,.8)'; c.lineWidth = Math.max(1, m * 0.012); c.strokeRect(x - w, y - t, w * 2, h); c.restore();
  }
  function lights(c, E) { const u = E.s * ZOOM; for (let i = 0; i < 7; i++) { const p = ((R.t * 0.5 + i / 7) % 1), x = E.W * (1.15 - p * 1.3); c.fillStyle = `rgba(${i % 2 ? '255,205,120' : '140,180,255'},.55)`; c.beginPath(); c.ellipse(x, E.floorY - u * (1.75 + (i % 3) * 0.18), u * 0.13, u * 0.05, 0, 0, TAU); c.fill(); } }
  function weather(c, E, now) {
    const t = now / 1000; if (R.bg === 'rain' || /rain/.test(R.opt)) { c.strokeStyle = 'rgba(200,220,245,.38)'; c.lineWidth = 1.3; c.beginPath(); for (let i = 0; i < 90; i++) { const x = ((i * 97.3 + t * 90) % (E.W + 60)) - 30, y = ((i * 53.7 + t * (680 + (i % 5) * 60)) % (E.H + 40)) - 20; c.moveTo(x, y); c.lineTo(x - 3, y + 15); } c.stroke(); }
    if (R.bg === 'gate' && R.lb === '대지고') for (let i = 0; i < 16; i++) { const x = ((i * 131 - t * 34 * (1 + (i % 3) * 0.3)) % (E.W + 40) + E.W + 40) % (E.W + 40), y = (i * 71 + t * 26 * (1 + (i % 4) * 0.2)) % E.H; c.fillStyle = 'rgba(255,190,212,.85)'; c.beginPath(); c.ellipse(x, y + Math.sin(t + i) * 8, 4.2, 2.4, t + i, 0, TAU); c.fill(); }
    if (R.bg === 'void' || R.bg === 'tgate') for (let i = 0; i < 20; i++) { const x = (i * 119 + Math.sin(t * 0.5 + i) * 26) % E.W, y = ((i * 67 - t * 15) % E.H + E.H) % E.H; c.fillStyle = `rgba(170,160,255,${0.25 + 0.25 * Math.sin(t * 1.6 + i)})`; c.beginPath(); c.arc(x, y, 2.3, 0, TAU); c.fill(); }
  }
  function bubble(c, a, p) { // 머리 위 감정 표시
    const k = a.em.k, s = p.m * 0.3 * Math.min(1, a.em.t / 0.12) * (a.em.t > 1.35 ? (1.6 - a.em.t) / 0.25 : 1), x = p.hx + a.f * p.m * 0.12, y = p.hy - p.m * 0.4; if (s <= 0) return; c.save(); c.translate(x, y); c.lineJoin = 'round';
    if (k === '땀') { c.translate(-a.f * p.m * 0.28, p.m * 0.26); c.fillStyle = '#8fd4ff'; c.strokeStyle = '#2f6f9c'; c.lineWidth = s * 0.07; c.beginPath(); c.moveTo(0, -s * 0.5); c.quadraticCurveTo(s * 0.42, s * 0.15, 0, s * 0.3); c.quadraticCurveTo(-s * 0.42, s * 0.15, 0, -s * 0.5); c.fill(); c.stroke(); }
    else if (k === '화') { c.strokeStyle = '#e8302e'; c.lineWidth = s * 0.16; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.arc(s * 0.36, s * 0.36, s * 0.28, Math.PI, Math.PI * 1.5); c.stroke(); } }
    else if (k === '빛') { c.fillStyle = '#ffe45a'; c.strokeStyle = '#b07a00'; c.lineWidth = s * 0.06; for (const [ox, oy, z] of [[0, 0, 0.5], [s * 0.6, -s * 0.2, 0.28]]) { c.beginPath(); for (let i = 0; i < 8; i++) { const r = (i % 2 ? 0.16 : 1) * s * z, q = i * Math.PI / 4 - Math.PI / 2; c.lineTo(ox + Math.cos(q) * r, oy + Math.sin(q) * r); } c.closePath(); c.fill(); c.stroke(); } }
    else { c.fillStyle = '#fff'; c.strokeStyle = 'rgba(20,20,40,.75)'; c.lineWidth = s * 0.06; c.beginPath(); c.ellipse(0, 0, s * 0.62, s * 0.5, 0, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-a.f * s * 0.12, s * 0.44); c.lineTo(-a.f * s * 0.32, s * 0.78); c.lineTo(-a.f * s * 0.36, s * 0.36); c.fill(); c.fillStyle = { '!': '#e8302e', '!!': '#e8302e', '♪': '#2f9a5a' }[k] || '#2a3050'; c.font = `900 ${s * 0.78}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(k, 0, k === '…' ? -s * 0.12 : s * 0.05); }
    c.restore();
  }

  // ---------- 경기 만들기 ----------
  // 선수마다 등급이 달라도 이야기 속 세기에 맞춤: 네 능력치의 평균이 T가 되도록 더하거나 뺌(선수별 장단점은 그대로)
  // 스토리 안의 백시우: 팀 수준(T)에 지금 등급만큼 더함. C-면 +0, 등급이 오를 때마다 늘어 S+에서 공 +22 수 +11 스 +13 점 +19(등급 능력치 차이의 60%). 옛날 기억 장면(mem)의 시우는 제외
  const SIU_ST = [[0, 0, 0, 0], [2, 1, 1, 2], [4, 2, 3, 3], [5, 4, 4, 5], [7, 5, 6, 6], [8, 6, 8, 8], [11, 7, 9, 9], [12, 8, 11, 11], [14, 10, 12, 12], [17, 10, 13, 14], [19, 11, 13, 16], [22, 11, 13, 19]], siuUp = () => SIU_ST[window.LOBBY && LOBBY.siuG ? LOBBY.siuG() : 0].slice(); // 등급별(C- … S+)
  const plusTo = (cid, T) => { const v = V.statVals(cid, 0, V.autoAlloc(cid, V.poolOf(cid))), m = v.reduce((a, b) => a + b, 0) / 4; return v.map(() => Math.round(T - m)); };
  const full = (cid) => V.autoAlloc(cid, V.poolOf(cid));
  const ids = (s) => s.split(' ').map((n) => ID[n]);
  function match(ep) {
    const m = ep.m, C = D.power[ep.c - 1], mine = ids(m.u || '시우 태오 하린'), opp = ids(m.o), T = m.my || C[0], O = (m.op || C[1]) + (m.add || 0), G = m.goal || ['win'];
    const ot = opp.map((_, r) => O + (m.ace && r === (m.aceAt || 0) ? m.ace : 0));
    return { story: true, ep: ep.id, opp, any: true, name: m.name, lv: m.ai || C[2], bt: [0, 0, 0], st: opp.map(full), plus: opp.map((c, r) => plusTo(c, ot[r]).map((x, i) => x + (!i && m.atk && r === (m.aceAt || 0) ? m.atk : 0))), win: m.n || 5, L: 0, m: 0, rule: m.rule || null, sub: null, shade: !!m.shade, arena: m.tower ? 'tower:' + m.tower : arenaOf(ep), mod: Object.assign({ goal: G }, m.mod), loss: m.loss || null,
      mine: { any: true, name: m.us || '대지고', lineup: mine, main: m.me || 0, rot: m.rot || [0, 2, 1], st: mine.map(full), plus: mine.map((c, r) => plusTo(c, T + (m.mya && r === (m.me || 0) ? m.mya : 0)).map((v, i) => v + (c === 58 && !(m.mod && m.mod.mem) ? siuUp()[i] : 0))) } };
  }
  const GOAL = { win: (n) => `${n}점을 먼저 내서 승리`, pts: (n) => `${n}점 내기`, recv: (n) => `리시브 ${n}번`, slide: (n) => `슬라이딩 리시브 ${n}번`, block: (n) => `블로킹으로 공 건드리기 ${n}번`, spike: (n) => n < 2 ? `스파이크로 ${n}점` : `스파이크 득점 ${n}번`, feint: (n) => `페인트 득점 ${n}번`, hit: (n) => `스파이크 ${n}번`, quick: (n) => `속공 ${n}번`, fly: (n) => `최고 타점 갱신 ${n}번`, rally: (n) => `한 랠리에서 공을 ${n}번 이어 가기`, topspin: (n) => `PERFECT 스파이크 ${n}번`, wait: (n) => `떨어질 자리에 먼저 가서 받기 ${n}번`, ways: (n) => `서로 다른 방법 ${n}가지로 득점` };
  const PTOK = ['recv', 'slide', 'block', 'quick', 'wait'];
  const goalTx = (o) => { const [k, n] = o.mod.goal; return GOAL[k](k === 'win' ? o.win : n) + (k === 'pts' || k === 'ways' ? ` (상대가 ${o.win}점을 내기 전에)` : PTOK.includes(k) && n > 1 ? ' (득점해도 1번)' : ''); };

  // ---------- 경기 중 특별 규칙 ----------
  let M = null;
  const each = (g, side, f) => g.players.forEach((p) => { if (p.side === side) f(p); });
  const addSy = (p, v) => { p.sy = [v, v, v, v].map((x, i) => Math.round(((p.sy0 && p.sy0[i]) || 0) + x)); };
  const addSyV = (p, V4) => { p.sy = V4.map((x, i) => Math.round(((p.sy0 && p.sy0[i]) || 0) + x)); };
  // ---------- 이야기 장치(storyplay.js): 언제 | 할 일 ----------
  const sayEl = document.createElement('div'); sayEl.id = 'stySay'; sayEl.innerHTML = '<canvas></canvas><p></p>'; $('app').appendChild(sayEl);
  { const st = document.createElement('style'); st.textContent = `#stySay { position: absolute; left: 50%; top: 116px; transform: translate(-50%,-6px); z-index: 19; display: flex; align-items: center; gap: 10px; max-width: min(62%, 520px); padding: 5px 16px 5px 6px; border-radius: 14px; background: rgba(10,13,28,.74); color: #fff; opacity: 0; transition: opacity .18s, transform .18s; pointer-events: none; } #stySay.on { opacity: 1; transform: translate(-50%,0); } #stySay canvas { position: static; inset: auto; flex: none; width: 44px; height: 44px; border-radius: 10px; background: linear-gradient(160deg, #33407a, #161b38); } #stySay p { margin: 0; font-size: 14.5px; font-weight: 700; line-height: 1.35; word-break: keep-all; } #stySay b { display: block; font-size: 11px; color: #ffd36a; }
    #styGoal.g2 { background: linear-gradient(90deg, rgba(200,60,60,.85) var(--q), rgba(12,16,34,.78) var(--q)); }`; document.head.appendChild(st); }
  const off4 = (p) => p.of || (p.of = [0, 0, 0, 0]), setOff = (p, v) => { const o = off4(p), b = p.sy0 || [0, 0, 0, 0], y = p.sy || b; p.sy0 = b.map((x, i) => x + v[i] - o[i]); p.sy = y.map((x, i) => x + v[i] - o[i]); p.of = v.slice(); }; // 장치가 더한 능력치를 갈아끼움(다른 규칙과 섞여도 됨)
  function playInit(g, m) {
    const K = M.pl = { on: [], q: [], cur: null, t: 0, dark: m.dark || 0, darkT: m.dark || 0, gray: 0, grayT: 0, spot: m.spot || 0, sx: null, sus: 0, ways: new Set(), rdy: 0, tx: null, free: 0, rope: 1, call: 0, seen: {}, tri: new Set(), hot: 0, cam: 1.5, fl: [], jumps: 0, pj: false, side: 0, six: false, rec: 0 };
    for (const l of m.on || []) { const i = l.indexOf('|'); K.on.push([l.slice(0, i).trim(), l.slice(i + 1).split(';').map((x) => x.trim()).filter(Boolean)]); }
    if (m.lamp) K.darkT = K.dark = m.lamp; if (m.spot) K.spotT = m.spot;
    sayEl.classList.remove('on'); goalEl.classList.toggle('g2', !!m.fake); fire('start', g);
  }
  function fire(k, g, once) { const K = M && M.pl; if (!K) return; if (once !== false) { if (K.seen[k]) return; K.seen[k] = 1; } for (const [w, D2] of K.on) if (w === k) D2.forEach((d) => act2(d, g)); }
  function act2(d, g) { const K = M.pl; let m2;
    if ((m2 = d.match(/^(me|team|mate|opp|ace|@\S+?)(\+?)=?(-?[\d.]+(?:,-?[\d.]+){3})$/))) { const [, who2, add, v] = m2, v4 = v.split(',').map(Number), me = g.human[0], id = who2[0] === '@' ? ID[who2.slice(1)] : null; for (const p of g.players) if (who2 === 'me' ? p.side < 0 && p.role === me : who2 === 'team' ? p.side < 0 : who2 === 'mate' ? p.side < 0 && p.role !== me : who2 === 'opp' ? p.side > 0 : who2 === 'ace' ? p.side > 0 && p.role === ((M.o.aceAt) || 0) : p.cid === id) setOff(p, add ? off4(p).map((x, i) => x + v4[i]) : v4); return; }
    const [c, a] = d.split(/\s+/), me = g.players[g.human[0]];
    if (c === 'fly') { for (const p of g.players) if (p.R0.T.icarus) p.icStep = +a; return; } // 제니: 한 번에 높아지는 정도(m)
    if (c === 'blaze') { SC.SFX.fx('awaken', 1); K.bz = performance.now(); for (const p of g.players) if (a === 'me' ? p === me : a === 'mate' ? p.side < 0 && p !== me : a === 'opp' ? p.side > 0 : p.cid === ID[a] && (!M.o.raid || p.side > 0)) { /* 레이드: 우리 팀에 같은 선수가 있어도 상대만 각성 */ p.bz = 1; if (p.cid === ELIO && p.side > 0) p.fk3 = 1; if (p.cid === CLAIRE) p.mir = 1; } return; }
    if (c === 'root') { for (const p of g.players) if (p.side < 0 && p.cid === ID[a]) p.out = 1; return; } // 굳어서 아무것도 안 하는 동료(달리기·리시브·슬라이딩·속공·블로킹 모두 안 함)
    if (c === 'wt') { me.wt = +a; return; } if (c === 'free') { me.wt = 0; if (K.rope && M.o.mod.tire) { K.rope = 0; K.free = 1; K.tv = me.vx * 0.4 - 2.2; } return; }
    if (c === 'dark') { K.darkT = +a; return; } if (c === 'gray') { K.grayT = +a; return; } if (c === 'spot') { K.spotT = +a; return; }
    if (c === 'stam') { g.tmax[0] = 100 * a; g.tstam[0] = Math.min(g.tmax[0], a >= 1 ? 100 : g.tstam[0]); return; }
    if (c === 'flash') { K.flash = 1; return; } if (c === 'shake') { SC.shake(0.8); if (!(performance.now() - K.bz < 1500)) SC.S.rumble(); /* 각성 직후엔 땅울림을 겹치지 않음 */ return; } if (c === 'slow') { SC.slow(0.9); K.q = []; K.t = 0; return; } if (c === 'sfx') { SC.SFX.fx(a, 0.8); return; } if (c === 'name') { g.teamNames = [a, g.teamNames[1]]; return; }
    const i = d.indexOf(':'); if (i > 0) { K.q.push([d.slice(0, i).trim(), d.slice(i + 1).trim()]); if (K.q.length > 2) K.q.shift(); return; } console.warn('장치', d); }
  // 엔진 이벤트마다
  function playEv(g, m, e) { const K = M.pl; if (!K) return; const [t, x] = e, b = g.ball, me = g.players[g.human[0]], mine = b.lastSide === -1 && b.lastRole === g.human[0], us = b.lastSide === -1;
    if (t === 'toss' || t === 'serve') { K.tri.clear(); K.hot = 0; K.rec = 0; if (K.six) { K.six = false; each(g, 1, (p) => setOff(p, off4(p).map((v, i) => v - SIX[i]))); } }
    const touch = ['receive', 'dig', 'set', 'quick', 'soft', 'body'].includes(t);
    if (t === 'spike' || t === 'serve' || t === 'feint') { const h = g.players.find((p) => p.side === b.lastSide && p.role === b.lastRole); K.hideL = !!(!M.o.raid && h && h.side > 0 && h.bz && h.cid === RAUL) || b.eye === 2; } else if (touch || t === 'blk' || t === 'point' || t === 'toss') K.hideL = false; // 각성한 라울이 때린 공: 떨어질 곳을 숨김
    if (t === 'set') { const h = g.players.find((p) => p.side === b.lastSide && p.role === b.lastRole); if (h && h.fk3) fakeSet(g, K); } else if (K.fk && (touch || ['spike', 'feint', 'blk', 'block', 'point', 'toss'].includes(t))) { for (const q of K.fk) SC.pop(q.x, q.y); K.fk = null; } // 누가 때리면 가짜 공은 사라짐
    if (m.trio) { if (!us && ['receive', 'dig', 'set', 'spike', 'feint'].includes(t)) { K.tri.clear(); trioOff(g); } else if (us && touch) { K.tri.add(b.lastRole); if (K.tri.size === 2 && g.touches[0] === 2) { for (const p of g.players) if (p.side < 0 && !K.tri.has(p.role) && !p.tri) { p.tri = 1; setOff(p, off4(p).map((v, i) => v + TRI[i])); } } } else if (us && (t === 'spike' || t === 'feint')) { const p = g.players[b.lastRole]; if (p.tri) { K.hot = 1.1; SC.SFX.fx('light', 0.6); } trioOff(g); } }
    if (m.six && M.rally === 7 && !K.six) { K.six = true; each(g, 1, (p) => setOff(p, off4(p).map((v, i) => v + SIX[i]))); K.q.push(['바둑부원', K.seen.six ? '또 여섯 수를 넘었…!' : '여, 여섯 번째 수…! 안 읽힌다!']); K.seen.six = 1; }
    if (m.fake && mine) { if (t === 'spike') { K.sus = Math.min(100, K.sus + (e[3] === 'PERFECT' ? 24 : 15)); goalUI(); } else if (t === 'feint') { K.sus = Math.max(0, K.sus - 18); goalUI(); } if (K.sus >= 100 && !M.done) { M.done = true; K.q.push(['강윤', '…매니저. 너, 눈 뜨고 있었지.']); SC.S.rumble(); const G2 = g; setTimeout(() => { if (M && M.g === G2) SC.finish(false); }, 1500); } }
    if (m.heavy && t === 'receive' && mine) { SC.shake(0.7); SC.S.rumble(); setOff(me, off4(me).map((v, i) => v - (i === 1 ? m.heavy : 0))); }
    if (m.bolt && !us && (t === 'thHit' || t === 'serve' && (g.players.find((p) => p.side === b.lastSide && p.role === b.lastRole) || {}).thunderFull)) { // 천둥은 니시카와가 번개 점프로 때렸을 때만
      K.flash = 0.9; SC.shake(0.5); SC.SFX.thunder(); }
    if (m.goal && m.goal[0] === 'wait' && (t === 'receive' || t === 'dig') && mine) { if (K.okT > 0) { K.ring = 1; SC.SFX.fx('light', 0.5); hit(); } K.okT = 0; }
    if (t === 'stormMark') { K.bl = { x, t: g.time, d: 0.23 }; K.hideL = true; SC.SFX.zapBeat(); SC.shake(0.15); }
    if (t === 'huntRoar') { SC.SFX.fx('roar', 1); SC.shake(1); K.rr = performance.now(); }
    if (t === 'hueFlip') { SC.SFX.fx('dark', 0.7); K.hf = performance.now(); }
    if (t === 'huntEnd') { SC.SFX.fx('explode', 0.6); SC.shake(0.7); K.flash = 0.6; }
    if (t === 'stormBeat') { K.beat = 1; SC.SFX.boomBeat(); SC.shake(0.2); }
    /* 천둥 따라가기: 공이 나갈 때는 때리는 소리만. 천둥 소리·번쩍임을 넣으면 한 번 더 울린 것으로 세게 됨 */ if (t === 'sunGlow') { SC.SFX.fx('fire', 0.9); SC.shake(0.25); }
    if (t === 'point') { const w = g.serveSide, s = g.score; trioOff(g); K.call = 0; callOff(g);
      fire('pt' + (s[0] + s[1]), g); fire(w < 0 ? 'win1' : 'lose1', g); if (w < 0) fire('win' + s[0], g); fire('us' + s[0], g); fire('op' + s[1], g);
      if (m.lull) each(g, -1, (p) => { if (p.role === g.human[0]) return; if (w < 0) { p.cond = 3; p.condT = 60; p.condRally = false; } else if (p.cond === 3) { p.cond = 0; p.condT = 0; } });
      if (m.lamp) K.darkT = Math.max(0, m.lamp * (1 - s[0] / Math.max(1, M.o.win - 1)));
      if (m.fake) { K.sus = Math.max(0, K.sus - 9); goalUI(); }
      if (m.goal && m.goal[0] === 'ways') { if (w < 0) { const why = g.msg, k = why === '블로킹' ? '블로킹' : why === '서브 에이스' ? '서브' : M.fe ? '페인트' : /스파이크 득점|득점/.test(why) && us ? '스파이크' : ''; if (k && !K.ways.has(k)) { K.ways.add(k); hit(K.ways.size); } else goalUI(); } if (s[1] >= M.o.win && !M.done) { M.done = true; SC.finish(false); } }
    } }
  const TRI = [38, 0, 0, 16], SIX = [-10, -45, -40, -10], CALL = [6, 26, 26, 20];
  const trioOff = (g) => { for (const p of g.players) if (p.tri) { p.tri = 0; setOff(p, off4(p).map((v, i) => v - TRI[i])); } };
  const callOff = (g) => { for (const p of g.players) if (p.cl) { p.cl = 0; setOff(p, off4(p).map((v, i) => v - CALL[i])); } };
  // 틱마다
  function playTick(g, m) { const K = M.pl; if (!K) return; const me = g.players[g.human[0]], b = g.ball, air = me.state === 'air' && me.y > 0.12, dt = 1 / 60;
    if (M.n !== K.ln) { for (let i = (K.ln || 0) + 1; i <= M.n; i++) fire('n' + i, g); K.ln = M.n; }
    if (air && !K.pj) { K.jumps++; if (m.call && me.blocking) { K.call = 1; SC.S.shout(me.cid); fire('call1', g); for (const p of g.players) if (p.side < 0 && p !== me && !p.cl) { p.cl = 1; setOff(p, off4(p).map((v, i) => v + CALL[i])); } } if (m.reach && off4(me)[3] < 26) { setOff(me, off4(me).map((v, i) => (i === 3 ? Math.min(26, v + 18) : v))); if (off4(me)[3] < 26) K.q.push(['소인', ['아직 안 닿은 거예요!', '조금만 더…!', '방금 손끝이 스쳤어요!'][(K.jumps - 1) % 3]]); } } K.pj = air;
    if (m.tire) { const L = 1.15; if (K.tx == null) K.tx = me.x - 1.1; if (K.rope) { const d = K.tx - me.x; if (Math.abs(d) > L) { const nx = me.x + Math.sign(d) * L; K.drag = Math.min(1, (K.drag || 0) + dt * 6); if ((K.dt = (K.dt || 0) - dt) <= 0) { K.dt = 0.16; SC.S.drag(); } K.tx = nx; K.rot = (K.rot || 0); } else K.drag = Math.max(0, (K.drag || 0) - dt * 5); } else { K.tx += K.tv * dt; K.rot = (K.rot || 0) + K.tv * dt * 3; K.tv *= 1 - 0.5 * dt; } }
    if (m.goal && m.goal[0] === 'wait') { const ld = g.state === 'rally' ? V.snapshot(g).ld : null, coming = ld != null && ld < 0 && g.touches[0] === 0 && Math.abs(ld - me.x) < 1.15; K.rdy = coming && Math.abs(me.vx) < 0.7 && me.y < 0.05 ? K.rdy + dt : coming && Math.abs(me.vx) < 0.7 ? K.rdy : 0; if (K.rdy >= 0.22) K.okT = 0.5; else K.okT = Math.max(0, (K.okT || 0) - dt); }
    if (m.press && g.state === 'rally') { K.cam -= dt; if (K.cam <= 0) { K.cam = 0.5 + Math.random() * 1.7; K.fl.push({ x: Math.random(), y: 0.22 + Math.random() * 0.2, t: 0 }); SC.S.shutter(); } } }
  // 화면마다(실제 시간): 어둠·색·한마디
  function playFrame(el) { const K = M && M.pl; if (!K) return; const k = 1 - Math.exp(-el * 3); K.dark += (K.darkT - K.dark) * k; K.gray += (K.grayT - K.gray) * k; if (K.spotT != null) K.spot += (K.spotT - K.spot) * k; K.flash = Math.max(0, (K.flash || 0) - el * 3); K.hot = Math.max(0, K.hot - el); K.ring = Math.max(0, (K.ring || 0) - el * 2); for (const f of K.fl) f.t += el; K.fl = K.fl.filter((f) => f.t < 0.5);
    if (mv) { sayEl.classList.remove('on'); return; }
    K.t -= el; if (K.cur) { const L = K.cur[1].length, n0 = Math.floor(K.n); K.n = Math.min(L, K.n + el * 26); const n1 = Math.floor(K.n); if (n1 > n0) { sayEl.children[1].lastChild.textContent = K.cur[1].slice(0, n1); const ch = K.cur[1][n1 - 1], w = K.w; if (w && (K.bt = (K.bt || 0) + 1) % 2 && !/[\s.,…?!]/.test(ch)) SC.S.voice(w.cid, { shade: w.shade, kid: w.tall < 1, low: true }); } }
    if (K.t <= 0) { if (K.q.length) { K.cur = K.q.shift(); K.w = who(K.cur[0]); K.n = 0; K.t = 1.5 + K.cur[1].length * 0.085; const p = sayEl.children[1]; p.innerHTML = '<b></b><span></span>'; p.firstChild.textContent = K.w ? K.w.name : K.cur[0]; sayEl.classList.add('on'); const f = sayEl.children[0]; if (K.w) { f.style.filter = K.w.shade ? 'brightness(.35) saturate(.4) hue-rotate(60deg)' : ''; VB.drawPortrait(f, K.w.cid, { bust: true, team: 0, fit: SC.wear(VB.fit || 'uni', K.w.cid) }); } } else if (K.cur) { K.cur = null; sayEl.classList.remove('on'); } } }
  function drawFire(c, x, y, s, now, sd) { // 각성한 네로·대지고: 몸을 감싸는 불꽃
    c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y - s * 0.8, 0, x, y - s * 0.8, s * 1.25); g.addColorStop(0, `rgba(255,120,30,${0.34 + 0.06 * Math.sin(now / 130 + sd)})`); g.addColorStop(1, 'rgba(255,60,0,0)'); c.fillStyle = g; c.fillRect(x - s * 1.3, y - s * 2.1, s * 2.6, s * 2.4); c.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 14; i++) { const u = (now / (620 + (i % 3) * 110) + i / 14 + sd * 0.37) % 1, r = s * 0.2 * (1 - u) * (0.6 + (i % 3) * 0.25), fx = x + Math.sin(i * 2.4 + sd) * s * 0.42 * (1 - u * 0.5) + Math.sin(now / 160 + i) * s * 0.04, fy = y - s * (0.1 + u * 1.75); c.fillStyle = `rgba(255,${Math.round(170 - 120 * u)},${Math.round(60 * (1 - u))},${0.85 * (1 - u * 0.7)})`; c.beginPath(); c.moveTo(fx, fy - r * 2.2); c.quadraticCurveTo(fx + r * 1.1, fy - r * 0.2, fx, fy + r); c.quadraticCurveTo(fx - r * 1.1, fy - r * 0.2, fx, fy - r * 2.2); c.fill(); }
    c.restore(); }
  const RAUL = 25, ELIO = 43, CLAIRE = 52, FK3 = [0.3, 2.5, 4.4];
  // 각성한 엘리오의 가짜 공: 진짜와 똑같은 높이로 떠서 나머지 두 자리로 날아감(그림만 — 아무도 못 만짐). 바닥 그림자는 진짜 공에만 있음
  function fakeSet(g, K) { const b = g.ball, G = V.C.G + (b.ts || 0); if (b.vy <= 0) return; const T = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * (b.y - 3.4)))) / G, at = Math.abs(b.x + b.vx * T), sd = Math.sign(b.x) || 1;
    const real = FK3.reduce((a, z) => (Math.abs(z - at) < Math.abs(a - at) ? z : a)); K.fk = FK3.filter((z) => z !== real).map((z) => ({ x: b.x, y: b.y, px: b.x, py: b.y, vx: (sd * z - b.x) / T, vy: b.vy, tr: [] })); K.fkS = b.ts || 0; K.fkT = g.time; }
  function fakeStep(g, K) { const h = Math.max(0, g.time - K.fkT) / V.C.SUB; K.fkT = g.time; K.fk = K.fk.filter((q) => { q.px = q.x; q.py = q.y; for (let i = 0; i < V.C.SUB; i++) { const sp = Math.hypot(q.vx, q.vy); q.vx -= V.C.DRAG * sp * q.vx * h; q.vy -= (V.C.G + K.fkS + V.C.DRAG * sp * q.vy) * h; q.x += q.vx * h; q.y += q.vy * h; } return q.y > 2.2 || q.vy > 0; }); if (!K.fk.length) K.fk = null; }
  const heatT = new Map();
  // 각성 연기 색: glow 몸 뒤 빛(안·중간·밖) · puff 연기 · tongue 불꽃 혀(여러 색이면 번갈아)
  const SMOKE = { 25: { glow: ['190,28,34,.5', '110,12,22,.36', '20,0,6,0'], puff: ['3,2,6'], tongue: ['3,2,6'] },
    43: { glow: ['190,120,255,.5', '110,50,200,.34', '40,10,90,0'], puff: ['74,26,150', '96,40,184'], tongue: ['112,48,214', '84,30,170'] },
    52: { glow: ['255,236,170,.55', '255,200,80,.32', '255,190,60,0'], puff: ['255,252,240', '246,196,70'], tongue: ['255,255,250', '240,176,40'] },
    46: { glow: ['80,170,255,.5', '40,90,220,.32', '10,40,160,0'], puff: ['30,90,190', '70,150,235'], tongue: ['120,205,255', '40,120,230'] },
    45: { glow: ['255,190,90,.55', '255,110,30,.34', '200,40,0,0'], puff: ['235,110,30', '255,180,70'], tongue: ['255,225,140', '255,120,30'] },
    26: { glow: ['170,255,240,.5', '70,200,210,.32', '20,120,140,0'], puff: ['190,245,240', '90,200,205'], tongue: ['235,255,252', '120,225,225'] },
    6: { glow: ['255,245,130,.5', '190,150,255,.32', '80,50,200,0'], puff: ['90,70,170', '240,220,90'], tongue: ['255,250,170', '190,160,255'] } };
  const smkId = (p) => (p.rw && p.bor ? p.bor : p.cid); // 레이드 백시우: 빌려 쓰는 능력의 주인 색
  // 레이드 류현(승천): 몸을 감고 오르는 용. 랠리에서 공격할수록 길어짐
  function drawDragon(c, x, y, s, now, n) { const L = [0.35, 0.7, 1.25][Math.min(2, n)], N = Math.round(46 * L), at = (u) => [x + Math.sin(u * 9 - now / 260) * s * (0.5 + 0.12 * u), y - s * (0.1 + u * 1.55)];
    c.save(); c.lineCap = 'round'; for (const [w, col] of [[0.2, 'rgba(20,70,190,.55)'], [0.12, 'rgba(90,180,255,.95)'], [0.04, 'rgba(230,248,255,.95)']]) { c.strokeStyle = col; for (let i = 1; i <= N; i++) { const a = at((i - 1) / 46), b = at(i / 46); c.lineWidth = Math.max(1, s * w * (0.35 + 0.65 * i / N)); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } }
    const h = at(N / 46), q = at((N - 2) / 46), a = Math.atan2(h[1] - q[1], h[0] - q[0]); c.translate(h[0], h[1]); c.rotate(a); c.fillStyle = '#bfe6ff'; c.beginPath(); c.moveTo(s * 0.24, 0); c.lineTo(-s * 0.02, -s * 0.13); c.lineTo(-s * 0.2, -s * 0.2); c.lineTo(-s * 0.1, 0); c.lineTo(-s * 0.2, s * 0.2); c.lineTo(-s * 0.02, s * 0.13); c.closePath(); c.fill(); c.fillStyle = n >= 2 ? '#ffd23a' : '#1c4fb8'; c.beginPath(); c.arc(s * 0.05, -s * 0.04, s * 0.028, 0, TAU); c.fill(); c.restore(); }
  // 레이드 장치: 번개, 강풍, 멈춘 태양
  function raidBack(c, g, K, now, E, X, Y, s) {
    if (g.wind) { c.save(); c.lineCap = 'round'; const w = g.wind; for (let i = 0; i < 26; i++) { const u = ((now / (1500 + (i % 5) * 260) + i * 0.137) % 1), xx = w * (-10 + 20 * u), yy = 0.35 + ((i * 0.617) % 1) * 4.6 + Math.sin(now / 400 + i) * 0.12, a = Math.min(1, u * 6, (1 - u) * 6); if (i % 3) { c.strokeStyle = `rgba(210,250,250,${0.3 * a})`; c.lineWidth = Math.max(1, s * 0.022); c.beginPath(); c.moveTo(X(xx), Y(yy)); c.lineTo(X(xx - w * 0.9), Y(yy)); c.stroke(); } else { c.save(); c.translate(X(xx), Y(yy)); c.rotate(now / 240 + i); c.fillStyle = `rgba(150,225,170,${0.85 * a})`; c.beginPath(); c.ellipse(0, 0, s * 0.1, s * 0.045, 0, 0, TAU); c.fill(); c.restore(); } } c.restore(); }
  }
  // 천둥 따라가기(니시카와): 번개가 꽂히는 동안 조금 어둡고, 끝나면 캄캄. 나와 네트만 희미하게. 천둥마다 하늘이 살짝 번쩍(소리를 꺼도 알 수 있게)
  function stormDark(c, g, K, now, E, X, Y, s, v) {
    const S = g.storm, want = S ? (S.t < S.dk ? 0.5 : 0.97) : g.ball.eye === 2 && g.state === 'rally' ? 0.97 : 0, dt = Math.min(0.05, Math.max(0, (now - (K.dkT || now)) / 1000)); K.dkT = now; K.dk = (K.dk || 0) + (want - (K.dk || 0)) * (1 - Math.exp(-dt * (want ? 22 : 14))); K.beat = Math.max(0, (K.beat || 0) - dt * 9); if (K.dk < 0.01) return;
    const q = v.p[g.human[0] >= 0 ? g.human[0] : 0], x = X(q[0]), y = Y(q[1] + 0.8), R = s * 1.9, big = (E.W + E.H) * 3, G = c.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, `rgba(4,4,16,${K.dk * 0.12})`); G.addColorStop(0.45, `rgba(4,4,16,${K.dk * 0.4})`); G.addColorStop(1, `rgba(4,4,16,${K.dk})`);
    c.save(); c.fillStyle = G; c.fillRect(x - big, y - big, big * 2, big * 2); c.strokeStyle = `rgba(150,170,255,${0.4 * K.dk})`; c.lineWidth = Math.max(1.5, s * 0.05); c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(0), Y(1.8)); c.stroke();
    if (K.beat > 0) { const T = c.createLinearGradient(0, Y(7), 0, Y(1.5)); T.addColorStop(0, `rgba(150,145,225,${0.26 * K.beat})`); T.addColorStop(1, 'rgba(120,110,220,0)'); c.fillStyle = T; c.fillRect(x - big, Y(9), big * 2, Y(1.5) - Y(9)); } c.restore();
  }
  // 사냥터(라울): 어둠이 둘을 가둠. 벽은 캄캄하게, 바닥은 떨어질 구역이 보이게 조금만 어둡게. 양옆은 검붉은 연기 벽
  function huntBack(c, K, now, E, X, Y, s, v) {
    const on = v.ht ? 1 : 0, dt = Math.min(0.05, Math.max(0, (now - (K.htT || now)) / 1000)); K.htT = now; K.ha = (K.ha || 0) + (on - (K.ha || 0)) * (1 - Math.exp(-dt * (on ? 5 : 9))); if (K.ha < 0.01) return;
    const a = K.ha, big = (E.W + E.H) * 3, y0 = Math.min(Y(0, -4.5), Y(0, 4.5)), G = c.createLinearGradient(0, y0 - s * 6, 0, y0); G.addColorStop(0, `rgba(6,0,4,${0.97 * a})`); G.addColorStop(0.7, `rgba(38,2,8,${0.95 * a})`); G.addColorStop(1, `rgba(96,8,14,${0.88 * a})`);
    c.save(); c.fillStyle = G; c.fillRect(X(0) - big, y0 - big, big * 2, big); c.fillStyle = `rgba(14,0,4,${0.55 * a})`; c.fillRect(X(0) - big, y0, big * 2, big);
    for (const sx of [-10.6, 7.4]) for (let i = 0; i < 16; i++) { const u = (now / (1900 + (i % 5) * 260) + i / 16) % 1, r = s * (0.7 + 0.5 * ((i * 0.37) % 1) + 0.5 * u), px = X(sx + Math.sin(i * 2.1 + now / 900) * 0.5), py = Y(0) + s * 0.5 - s * u * 7; c.globalAlpha = a * Math.min(1, u * 5) * (1 - u) * 0.95; c.drawImage(puffCv(i % 3 ? '12,0,4' : '110,8,16'), px - r, py - r * 1.2, r * 2, r * 2.4); }
    c.restore();
  }
  // 막을까 받을까: 라울 몸을 감싸는 빛(빨강 = 뚫음, 보라 = 튕김)과 눈빛. 색이 바뀌면 번쩍
  function hueGlow(c, K, now, X, Y, s, v) {
    const q = v.ht ? v.p[v.ht[0]] : v.hc ? v.p[v.hc[0]] : null; if (!q) return; const red = v.ht ? 1 : v.hc[1], col = red ? '255,36,48' : '172,70,255', x = X(q[0]), y = Y(q[1] + 1), f = Math.max(0, 1 - (now - (K.hf || -9999)) / 260), r = s * (1.7 + 0.12 * Math.sin(now / 90) + f * 1.1), G = c.createRadialGradient(x, y, 0, x, y, r);
    c.save(); c.globalCompositeOperation = 'lighter'; G.addColorStop(0, `rgba(${col},${0.62 + 0.3 * f})`); G.addColorStop(0.5, `rgba(${col},${0.34 + 0.3 * f})`); G.addColorStop(1, `rgba(${col},0)`); c.fillStyle = G; c.fillRect(x - r, y - r, r * 2, r * 2);
    const u = (now - (K.rr || -9999)) / 700; if (u < 1) for (let i = 0; i < 3; i++) { const w = u * 1.3 - i * 0.16; if (w <= 0) continue; c.strokeStyle = `rgba(255,60,60,${0.8 * (1 - u)})`; c.lineWidth = Math.max(2, s * 0.12 * (1 - u)); c.beginPath(); c.arc(x, y, s * 6 * w, 0, TAU); c.stroke(); } // 포효
    c.restore();
  }
  function raidFront(c, g, K, now, E, X, Y, s, v) {
    hueGlow(c, K, now, X, Y, s, v);
    stormDark(c, g, K, now, E, X, Y, s, v);
    if (K.bl) { const a = 1 - Math.pow((g.time - K.bl.t) / (K.bl.d || 0.55), 3); if (a <= 0) K.bl = null; else { const x = X(K.bl.x), y0 = Y(0), n = 9, top = Y(7.5); c.save(); c.globalCompositeOperation = 'lighter'; for (const [w, col] of [[0.5, `rgba(150,120,255,${0.3 * a})`], [0.2, `rgba(255,240,140,${0.75 * a})`], [0.07, `rgba(255,255,255,${a})`]]) { c.strokeStyle = col; c.lineWidth = Math.max(1.5, s * w); c.beginPath(); c.moveTo(x + s * 0.5, top); for (let i = 1; i <= n; i++) { const k = Math.sin(K.bl.x * 13 + i * 2.7 + K.bl.t * 31); c.lineTo(i === n ? x : x + k * s * 0.42 * (1 - i / n * 0.5), top + (y0 - top) * i / n); } c.stroke(); } const q = c.createRadialGradient(x, y0, 0, x, y0, s * 1.5); q.addColorStop(0, `rgba(255,250,200,${0.8 * a})`); q.addColorStop(1, 'rgba(180,150,255,0)'); c.fillStyle = q; c.fillRect(x - s * 1.5, y0 - s * 1.5, s * 3, s * 2); c.restore(); } }
    g.players.forEach((p, i) => { if (p.zap && p.stunT > 0 && v.p[i]) { const x = X(v.p[i][0]), y = Y(v.p[i][1]); c.save(); c.strokeStyle = '#fff3a0'; c.lineWidth = Math.max(1.5, s * 0.035); for (let k = 0; k < 4; k++) { const a = Math.floor(now / 70) * 1.7 + k * 1.9; c.beginPath(); for (let m = 0; m < 4; m++) { const xx = x + Math.sin(a + m * 2.3) * s * 0.42, yy = y - s * (0.25 + k * 0.38 + m * 0.1); m ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); } c.restore(); } });
    if (g.sun && v.b) { const S = g.sun, on = S.on, k = on ? Math.min(1, Math.max(0, (S.t - S.T) / (5 / 60))) : 0 /* 60 Hz 기준 5프레임에 걸쳐 밝아짐 */, bx = X(v.b[0]), by = Y(v.b[1]), q = v.p[S.pi]; c.save(); c.globalCompositeOperation = 'lighter';
      const orb = (x, y, r, a) => { const G = c.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, `rgba(255,252,220,${a})`); G.addColorStop(0.35, `rgba(255,190,70,${0.6 * a})`); G.addColorStop(1, 'rgba(255,90,0,0)'); c.fillStyle = G; c.fillRect(x - r, y - r, r * 2, r * 2); };
      orb(bx, by, s * (0.6 + 0.9 * k), 0.5 + 0.5 * k); if (on && q) orb(X(q[0]), Y(q[1] + 1), s * (1 + k), 0.95 * k);
      if (on && S.path.length > 1) { c.globalAlpha = k; c.lineCap = 'round'; for (const [w, col] of [[0.42, 'rgba(255,130,20,.4)'], [0.18, 'rgba(255,210,90,.85)'], [0.07, 'rgba(255,255,240,1)']]) { c.strokeStyle = col; c.lineWidth = s * w; c.beginPath(); S.path.forEach((z, i) => (i ? c.lineTo(X(z[0]), Y(z[1])) : c.moveTo(X(z[0]), Y(z[1])))); c.stroke(); } }
      c.restore(); }
  }
  const smkOf = {}, puffCv = (col) => { let q0 = smkOf[col]; if (!q0) { q0 = smkOf[col] = document.createElement('canvas'); q0.width = q0.height = 64; const q = q0.getContext('2d'), g = q.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(0.45, `rgba(${col},.75)`); g.addColorStop(1, `rgba(${col},0)`); q.fillStyle = g; q.fillRect(0, 0, 64, 64); } return q0; };
  function drawSmoke(c, x, y, s, now, sd, front, cid) { const K = SMOKE[cid] || SMOKE[25]; // 각성한 라울·엘리오·클레르: 몸에서 이글이글 피어오르는 연기(front: 몸 앞으로 지나가는 옅은 몇 줄기)
    c.save(); if (!front) { const g = c.createRadialGradient(x, y - s * 0.9, s * 0.1, x, y - s * 0.9, s * 1.35); g.addColorStop(0, `rgba(${K.glow[0]})`); g.addColorStop(0.55, `rgba(${K.glow[1]})`); g.addColorStop(1, `rgba(${K.glow[2]})`); c.fillStyle = g; c.fillRect(x - s * 1.4, y - s * 2.3, s * 2.8, s * 2.8); }
    const n = front ? 4 : 17; for (let i = 0; i < n; i++) { // 부드러운 연기 덩어리: 올라가며 커지고 흩어짐
      const u = (now / (1150 + (i % 4) * 190) + i / n + sd * 0.31) % 1, r = s * (0.13 + 0.36 * u) * (0.8 + (i % 3) * 0.18), px = x + Math.sin(i * 2.4 + sd) * s * 0.34 * (1 - u * 0.3) + Math.sin(now / 260 + i * 1.7 + u * 6) * s * (0.03 + 0.13 * u), py = y - s * (0.05 + u * 2.3);
      c.globalAlpha = Math.min(1, u * 7) * Math.pow(1 - u, 0.8) * (front ? 0.3 : 0.72); c.drawImage(puffCv(K.puff[i % K.puff.length]), px - r, py - r * 1.25, r * 2, r * 2.5); }
    c.globalAlpha = 1; for (let i = 0; i < (front ? 4 : 13); i++) { // 이글거리는 검은 불꽃 혀
      const u = (now / (560 + (i % 3) * 120) + i / 13 + sd * 0.37) % 1, r = s * 0.2 * (1 - u) * (0.7 + (i % 3) * 0.25), px = x + Math.sin(i * 2.4 + sd + 1) * s * 0.42 * (1 - u * 0.5) + Math.sin(now / 130 + i) * s * 0.05, py = y - s * (0.12 + u * 1.7), w = Math.sin(now / 110 + i * 2) * r * 0.6;
      c.fillStyle = `rgba(${K.tongue[i % K.tongue.length]},${(front ? 0.5 : 0.92) * (1 - u * 0.6)})`; c.beginPath(); c.moveTo(px + w, py - r * 2.8); c.quadraticCurveTo(px + r * 1.1, py - r * 0.3, px, py + r); c.quadraticCurveTo(px - r * 1.1, py - r * 0.3, px + w, py - r * 2.8); c.fill(); }
    c.restore(); }
  const aura = (c, cid, x, y, s, now, sd) => (SMOKE[cid] ? drawSmoke(c, x, y, s, now, sd, 0, cid) : drawFire(c, x, y, s, now, sd));
  function drawTire(c, tx, ty, hx, hy, sag, s, rot) { // 밧줄(hx가 있을 때) + 타이어
    if (hx != null) { c.strokeStyle = '#6b5138'; c.lineWidth = Math.max(2, s * 0.055); c.beginPath(); c.moveTo(tx, ty); c.quadraticCurveTo((tx + hx) / 2, (ty + hy) / 2 + sag, hx, hy); c.stroke(); }
    c.save(); c.translate(tx, ty); c.rotate(rot || 0); c.fillStyle = '#17171b'; c.beginPath(); c.arc(0, 0, s * 0.36, 0, TAU); c.fill(); c.strokeStyle = '#000'; c.lineWidth = Math.max(1, s * 0.03); c.stroke(); c.strokeStyle = '#3d3d46'; c.lineWidth = Math.max(1.5, s * 0.05); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; c.beginPath(); c.moveTo(Math.cos(a) * s * 0.29, Math.sin(a) * s * 0.29); c.lineTo(Math.cos(a) * s * 0.35, Math.sin(a) * s * 0.35); c.stroke(); } c.fillStyle = '#6a6c76'; c.beginPath(); c.arc(0, 0, s * 0.17, 0, TAU); c.fill(); c.fillStyle = '#2a2b31'; c.beginPath(); c.arc(0, 0, s * 0.07, 0, TAU); c.fill(); c.restore(); }
  // 경기장 안 그림(선수 뒤 'b' · 선수 앞 'f')
  function world(c, v, now, part) { const K = M && M.pl; if (!K || mv) return; const m = M.o.mod, E = SC.env(), s = E.s, X = SC.SX, Y = SC.SY, me = v.p[M.g.human[0]];
    const oval = (x, w, col, st) => { c.beginPath(); c.ellipse(X(x), Y(0), w * s, w * s * 0.3, 0, 0, TAU); if (col) { c.fillStyle = col; c.fill(); } if (st) { c.strokeStyle = st; c.stroke(); } };
    if (part === 'b') {
      if (M.o.raid) huntBack(c, K, now, E, X, Y, s, v);
      M.g.players.forEach((p, i) => { if (p.bz && v.p[i]) aura(c, smkId(p), X(v.p[i][0]), Y(v.p[i][1]), s, now, i); });
      if (M.o.raid) raidBack(c, M.g, K, now, E, X, Y, s);
      if (m.read && M.last != null) { const a = M.last ? M.last * 3 : 0.4, b2 = M.last * 3 + 3, u = 0.27 + 0.1 * Math.sin(now / 260) + (M.same ? 0.1 : 0), z = 1.5; c.fillStyle = `rgba(255,60,70,${u})`; c.beginPath(); c.moveTo(X(a, -z), Y(0, -z)); c.lineTo(X(b2, -z), Y(0, -z)); c.lineTo(X(b2, z), Y(0, z)); c.lineTo(X(a, z), Y(0, z)); c.fill(); } // 읽힌 코스
      if (m.hole) { const u = 0.5 + 0.5 * Math.sin(now / 420); c.save(); c.lineWidth = Math.max(1.5, s * 0.045); c.setLineDash([s * 0.16, s * 0.12]); c.lineDashOffset = -now / 60; oval(m.hole, 0.85, `rgba(130,170,255,${0.12 + 0.1 * u})`, `rgba(170,200,255,${0.5 + 0.35 * u})`); c.restore(); } // 빈자리
      if (m.goal && m.goal[0] === 'wait' && me) { const r = K.okT > 0 ? 1 : clamp(K.rdy / 0.22, 0, 1); c.lineWidth = Math.max(2, s * 0.06); oval(me[0], 0.62 + (K.ring || 0) * 0.6, null, K.okT > 0 || K.ring ? `rgba(255,214,90,${0.95 - (K.ring || 0) * 0.3})` : `rgba(150,210,255,${0.25 + 0.6 * r})`); }
      if (m.tire && K.tx != null) { const tx = X(K.tx), ty = Y(0) - s * 0.3; const r = K.rope && me; drawTire(c, tx, ty, r ? X(me[0]) : null, r ? Y(me[1] + 0.92) : 0, r ? Math.max(0, 1.1 - Math.abs(K.tx - me[0]) - me[1]) * s * 0.5 : 0, s, K.rot);
        if (K.drag > 0.2) { c.fillStyle = `rgba(210,205,190,${0.35 * K.drag})`; for (let i = 0; i < 4; i++) { const u = (now / 420 + i / 4) % 1; c.beginPath(); c.arc(tx + (i % 2 ? 1 : -1) * s * (0.25 + u * 0.35), Y(0) - s * u * 0.22, s * 0.09 * (1 - u) + 1, 0, TAU); c.fill(); } } }
    } else {
      M.g.players.forEach((p, i) => { if (p.bz && SMOKE[smkId(p)] && v.p[i]) drawSmoke(c, X(v.p[i][0]), Y(v.p[i][1]), s, now, i, 1, smkId(p)); if (p.bz && p.rw && p.cid === 46 && v.p[i]) drawDragon(c, X(v.p[i][0]), Y(v.p[i][1]), s, now, (p.asc || 0) + 1); });
      if (M.o.raid) raidFront(c, M.g, K, now, E, X, Y, s, v);
      if (K.hot > 0 && v.b) { const x = X(v.b[0]), y = Y(v.b[1]), r = s * 0.8, g = c.createRadialGradient(x, y, 0, x, y, r), a = Math.min(1, K.hot * 1.6); g.addColorStop(0, `rgba(255,220,110,${0.85 * a})`); g.addColorStop(1, 'rgba(255,170,40,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
      if (m.trio && K.tri.size > 1 && K.hot <= 0) { c.save(); c.strokeStyle = 'rgba(255,214,90,.55)'; c.lineWidth = Math.max(1.5, s * 0.04); c.setLineDash([s * 0.12, s * 0.1]); c.beginPath(); [...K.tri].forEach((r, i) => { const p = v.p[r]; i ? c.lineTo(X(p[0]), Y(p[1] + 1)) : c.moveTo(X(p[0]), Y(p[1] + 1)); }); c.stroke(); c.restore(); }
      if (m.call && K.call && me) { const u = (now / 500) % 1; c.strokeStyle = `rgba(255,214,90,${0.7 * (1 - u)})`; c.lineWidth = Math.max(2, s * 0.05); c.beginPath(); c.arc(X(me[0]), Y(me[1] + 1.4), s * (0.3 + u * 1.4), 0, TAU); c.stroke(); }
      if (K.free > 0 && me && m.tire) { K.free = Math.max(0, K.free - 0.002); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const u = (now / 700 + i / 7) % 1; c.fillStyle = `rgba(255,226,140,${0.55 * (1 - u) * K.free})`; c.beginPath(); c.arc(X(me[0]) + Math.sin(i * 2.4) * s * 0.35, Y(me[1] + u * 1.9), s * 0.05, 0, TAU); c.fill(); } c.restore(); }
    } }
  function playVeil(c, W, H, v) { const K = M.pl; if (!K || mv) return;
    if (K.gray > 0.01) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'saturation'; c.fillStyle = `rgba(128,128,128,${K.gray})`; c.beginPath(); c.rect(0, 0, c.canvas.width, c.canvas.height); if (K.keep) { K.keep.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); } c.fill('evenodd'); c.restore(); } K.keep = null; // 라울의 사냥 구역(바닥 빨강·보라)은 색이 바래지 않게 비워 둠
    if (K.dark > 0.01) { c.fillStyle = `rgba(6,5,22,${K.dark})`; c.fillRect(0, 0, W, H); }
    if (K.spot > 0.02 && v.b) { const E = SC.env(), bx = clamp(SC.SX(v.b[0]), -80, W + 80), me = v.p[M.g.human[0]]; K.sx = K.sx == null ? bx : K.sx + (bx - K.sx) * 0.12; // 무대 조명: 공을 따라가는 빛기둥 + 내 발밑의 옅은 빛
      const y = E.floorY - E.s * 1.3, R = E.s * 3.1, g = c.createRadialGradient(K.sx, y, R * 0.45, K.sx, y, R); g.addColorStop(0, 'rgba(8,4,18,0)'); g.addColorStop(1, `rgba(8,4,18,${K.spot})`); c.fillStyle = g; c.fillRect(0, 0, W, H); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(255,240,205,${0.1 * K.spot})`; c.beginPath(); c.moveTo(K.sx - R * 0.12, 0); c.lineTo(K.sx + R * 0.12, 0); c.lineTo(K.sx + R * 0.72, E.floorY + E.s * 0.5); c.lineTo(K.sx - R * 0.72, E.floorY + E.s * 0.5); c.fill(); if (me) { const mx = SC.SX(me[0]), r = E.s * 0.9, g3 = c.createRadialGradient(mx, E.floorY - E.s * 0.8, 0, mx, E.floorY - E.s * 0.8, r * 1.3); g3.addColorStop(0, `rgba(150,180,255,${0.28 * K.spot})`); g3.addColorStop(1, 'rgba(150,180,255,0)'); c.fillStyle = g3; c.fillRect(mx - r * 1.5, E.floorY - E.s * 2.6, r * 3, E.s * 3.4); } c.restore(); }
    for (const f of K.fl) { const a = 1 - f.t / 0.5, x = f.x * W, y = f.y * H, r = H * 0.75, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${0.95 * a})`); g.addColorStop(0.3, `rgba(255,255,255,${0.5 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (K.flash > 0) { c.fillStyle = `rgba(255,255,255,${0.75 * K.flash})`; c.fillRect(0, 0, W, H); } }
  function init(g, o) {
    const m = o.mod; M = { o, g, n: 0, rally: 0, last: null, same: 0, done: false, pts: [0, 0] };
    const [k] = m.goal || ['win']; if (k !== 'win' && k !== 'pts') g.win = 999; // ways: 점수 제한은 아래 tick에서 봄
    if (m.slow) each(g, 1, (p) => { if (p.role !== 0) p.sy0 = [0, 0, -m.slow, 0]; }); // 상대 동료가 덜 움직임
    if (m.alone) each(g, -1, (p) => { if (p.role !== g.human[0]) p.sy0 = [-m.alone, -m.alone, -m.alone, 0]; });
    if (m.copy) each(g, 1, (p) => { const q = g.players.find((z) => z.side === -1 && z.role === p.role); p.sy0 = q.R0.sv.map((v, i) => v - p.R0.sv[i] + m.copy); });
    if (m.tire) each(g, 1, (p) => { if (p.R0.T.tire) M.tire = p; });
    for (const p of g.players) if (p.sy0) p.sy = p.sy0.slice();
    if (m.flat) each(g, 1, (p) => { p.sy0 = [m.flat, m.flat, m.flat, 0]; p.sy = p.sy0.slice(); });
    if (m.awk) each(g, -1, (p) => { if (p.cid === 58 || p.cid === V.MATE[58]) p.aw = true; });
    if (m.mem || m.awk) { g.noAwk = true; for (const p of g.players) if (p.sk === 'awaken') p.sk = ''; } // 회상: 각성 없음 · 10-9: 처음부터 각성한 모습
    playInit(g, m);
    if (m.subs) g.sub = m.subs[0]; if (m.swap) g.sub = sub(o, m.swap, 0);
    goalUI();
  }
  const sub = (o, S, i) => (S && S[i] ? { r: 0, at: (i + 1) * 3, cid: ID[S[i]], bt: 0, st: full(ID[S[i]]), plus: plusTo(ID[S[i]], o.T5 || 0) } : null);
  const winNow = (g, o) => { const w = o.win, lo = g && g.score ? Math.min(g.score[0], g.score[1]) : 0; return lo >= w - 1 ? lo + 2 : w; }; // 듀스면 2점 차가 나는 점수까지 목표가 올라감(점수판 가운데 숫자와 같은 계산)
  function goalUI() { const m = M.o.mod, [k, n] = m.goal || ['win']; goalEl.classList.toggle('on', !!M.o.story); if (M.o.story) goalEl.textContent = k === 'win' ? '목표: ' + GOAL.win(winNow(M.g, M.o)) : k === 'pts' ? '목표: ' + goalTx(M.o) : `목표: ${GOAL[k](n)} (${Math.min(n, M.n)}/${n})` + (k === 'ways' && M.pl && M.pl.ways.size ? ' · ' + [...M.pl.ways].join(', ') : ''); if (m.fake && M.pl) { goalEl.textContent += ` · ${m.fake} ${Math.round(M.pl.sus)}%`; goalEl.style.setProperty('--q', M.pl.sus + '%'); } }
  const hit = (n) => { if (M.done) return; M.n = n == null ? M.n + 1 : Math.max(M.n, n); goalUI(); if (M.n >= M.o.mod.goal[1]) ok(); };
  function ok() { M.done = true; SC.SFX.fx('light', 1); SC.banner('성공!'); const g = M.g; setTimeout(() => { if (!M || M.g !== g) return; if (M.o.loss) movie(M.o, g); else SC.finish(true); }, 900); }
  // 빈자리(사라가 서 있던 곳): 동료는 안에 들어가 서지 못함. 네트 쪽에서 오면 앞에서 멈추고(공이 더 뒤로 떨어질 때만 뛰어서 지나감), 뒤쪽(서브 뒤 등)에서 오면 멈추지 않고 앞으로 지나감. 내가 조작하는 선수는 자유
  const HOLE_R = 1.05;
  function keepOut(g, hx) {
    g.hole = { x: hx, r: HOLE_R, role: g.human[0] };
    const b = g.ball, G = V.C.G, T = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * Math.max(0, b.y - 0.5)))) / G, back = g.state === 'rally' && !b.held && b.x + b.vx * T < hx - HOLE_R; // 빈자리보다 뒤로 떨어질 공
    for (const p of g.players) {
      if (p.side > 0 || p.role === g.human[0]) continue;
      const a = hx - HOLE_R, z = hx + HOLE_R, was = p.hlX == null ? p.x : p.hlX, st = p.R.spd0 * V.C.SPEED / 60;
      if (p.y <= 0.01 && p.state !== 'air' && p.x > a && p.x < z) {
        if (was >= z && !back) { p.x = z; p.vx = 0; }
        else { if (was >= z) p.hlD = -1; else if (was <= a) p.hlD = 1; const d = p.hlD || 1; p.x = d > 0 ? Math.min(z, Math.max(p.x, was + st)) : Math.max(a, Math.min(p.x, was - st)); p.vx = d * Math.max(p.vx * d, p.R.spd0); }
      } else p.hlD = 0;
      p.hlX = p.x;
    }
  }
  function tick(g, o) {
    if (!M || M.g !== g) return; const m = o.mod, b = g.ball, [gk] = m.goal || ['win'], me = b.lastSide === -1 && b.lastRole === g.human[0];
    if (gk === 'win') { const w = winNow(g, o); if (w !== M.wn) { M.wn = w; goalUI(); } }
    if (M.pl && M.pl.fk) fakeStep(g, M.pl);
    if (m.hole) keepOut(g, m.hole);
    for (const e of g.events) { const [t, x, , q] = e;
      if (t === 'toss') { M.rally = 0; }
      if (['receive', 'dig', 'set', 'quick', 'spike', 'feint', 'block', 'serve'].includes(t)) { M.rally++; if (gk === 'rally' && g.state === 'rally') { M.n = Math.max(M.n, M.rally); hit(M.rally); } if (m.rally) each(g, 1, (p) => { if (p.role === 0) addSy(p, Math.min(m.rally, M.rally * m.rally / 16)); }); }
      playEv(g, m, e);
      if ((t === 'receive' || t === 'dig') && me && gk === 'recv') hit();
      if (t === 'dig' && me && gk === 'slide') hit();
      if (t === 'blk' && e[4] < 3 && gk === 'block') hit(); // 킬블록이 아니어도 우리 손에 닿으면 인정
      if ((t === 'spike' || t === 'feint') && me && gk === 'hit') hit();
      if (t === 'icarus' && me && gk === 'fly') hit();
      if (t === 'spike' && me && b.quickAtk && gk === 'quick') hit();
      if (t === 'spike' && me && q === 'PERFECT' && gk === 'topspin') hit();
      if (t === 'spike' || t === 'serve' || t === 'toss' || t === 'feint') M.sp = t === 'spike' && me; // 내가 때린 공으로 난 점수인지
      if (t === 'feint' && b.lastSide === -1) M.fe = 1; else if (t === 'spike' || t === 'serve' || t === 'toss') M.fe = 0;
      if (t === 'spike' && b.lastSide === -1 && m.read) { const ld = V.snapshot(g).ld, z = ld != null ? clamp(Math.floor(Math.abs(ld) / 3), 0, 2) : 0; /* 코트 3등분: 0 앞 · 1 가운데 · 2 뒤 */ M.same = M.last === z ? M.same + 1 : 0; M.last = z; if (M.same >= 1) SC.banner(M.same === 1 ? '같은 코스를 읽혔다!' : '계속 같은 코스!', '#ff9a8a'); each(g, 1, (p) => { if (p.role === 1) addSy(p, M.same ? m.read : 0); }); }
      if (t === 'point') { const w = g.serveSide, s = g.score;
        if (w === -1 && gk === 'spike' && M.sp) hit();
        if (w === -1 && (gk === 'feint' && M.fe || PTOK.includes(gk))) hit(); /* 득점도 목표로 쳐서 경기가 늘어지지 않게 */ if (gk === 'pts' && s[0] >= m.goal[1] && !M.done) ok();
        if (m.serious && s[0] >= m.serious[0] && !M.ser) { M.ser = 1; each(g, 1, (p) => { if (p.role === 0) addSy(p, m.serious[1]); }); if (m.serious[2]) { SC.banner(m.serious[2], '#ff8a5a'); SC.SFX.fx('awaken', 0.8); } } // 문구가 없으면 조용히 강해짐
        if (m.grow) each(g, 1, (p) => { if (p.role === 0) addSy(p, Math.min(m.grow * 6, m.grow * s[1])); });
        if (m.fade) each(g, -1, (p) => { if (p.role !== g.human[0]) { const v = -m.fade * (s[0] + s[1]); addSyV(p, [v, v, v * 2, v].map((z) => Math.max(-95, z))); } });
        if (m.fadeOpp) each(g, 1, (p) => { if (p.role !== 0) { const v = Math.max(-70, -m.fadeOpp * s[1]); addSy(p, v); } });
        if (m.subs && !g.sub) g.sub = m.subs.find((x) => x.at > s[0]) || null; if (m.swap && !g.sub) { const i = Math.floor(s[0] / 3); if (m.swap[i] && (i + 1) * 3 > s[0] && i !== M.sw) { M.sw = i; g.sub = sub(o, m.swap, i); } }
        M.fe = 0; M.sp = false; }
      if (m.quake && t === 'fail') SC.banner('버텨!', '#ff9a8a');
    }
    playTick(g, m);
  }
  // ---------- 지는 장면 영상: 목표를 이룬 뒤 나머지 경기를 플레이 영상처럼 보여 줌 ----------
  // 진짜 엔진으로 봇끼리 몇 랠리를 미리 돌려 '지는 랠리' 두 개를 고르고(find), 그것을 느린 화면·확대·속마음과 함께 다시 틂. 대사와 고르는 기준은 대본의 loss
  const mvEl = document.createElement('div'); mvEl.id = 'styMv'; mvEl.innerHTML = '<div class="k"></div><div class="bar t"></div><div class="bar b"></div><div class="th"><canvas></canvas><p></p></div><button>건너뛰기</button>'; $('app').appendChild(mvEl);
  { const st = document.createElement('style'); st.textContent = `#styMv { position: absolute; inset: 0; z-index: 31; display: none; color: #fff; user-select: none; -webkit-user-select: none; } #styMv.on { display: block; } #styMv .k { position: absolute; inset: 0; background: #000; opacity: 0; } #styMv .bar { position: absolute; left: 0; right: 0; height: 0; background: #000; transition: height .5s; } #styMv .t { top: 0; } #styMv .b { bottom: 0; } #styMv.play .bar { height: 7%; }
    #styMv .th { position: absolute; left: 0; right: 0; bottom: 7%; display: flex; align-items: flex-end; gap: 14px; padding: 26px 8% 10px 5%; background: linear-gradient(0deg, rgba(0,0,0,.82), rgba(0,0,0,0)); opacity: 0; transform: translateX(-24px); transition: opacity .22s, transform .3s; } #styMv .th.on { opacity: 1; transform: none; } #styMv .th canvas { position: static; inset: auto; flex: none; width: 92px; height: 92px; border-radius: 12px; background: linear-gradient(160deg, #33407a, #161b38); } #styMv .th p { margin: 0 0 22px; font-size: 21px; font-weight: 800; line-height: 1.4; word-break: keep-all; text-shadow: 0 2px 8px #000; }
    #styMv button { position: absolute; right: 12px; top: 11%; border: 1px solid rgba(255,255,255,.3); background: rgba(10,12,26,.6); color: #fff; border-radius: 999px; padding: 8px 14px; font-size: 13px; font-weight: 800; } #app.short #styMv .th canvas { width: 72px; height: 72px; } #app.short #styMv .th p { font-size: 18px; margin-bottom: 14px; }`; document.head.appendChild(st); }
  let mv = null;
  function movie(o, g0) {
    const L = o.loss, S0 = g0.score.slice(), black = mvEl.children[0], th = mvEl.children[3], tx = th.children[1];
    const q = mv = { gray: 0, grayT: 0, line: 0, cam: null, rate: 0, black: 0, blackT: 1, say: '', n: 0, ph: 'find', wait: 0.5, recs: [], best: [null, null], tries: 0, sd: (g0.rs | 0) ^ 0x5bd1e995, job: null };
    const nMax = 45, isLoss = (g) => g.serveSide === 1 && (g.state === 'point' || g.state === 'over');
    const make = (sd, sc) => { const g = SC.simGame(sd); g.score = sc.slice(); g.win = 7; return g; };
    const run1 = (g, J) => { V.step(g, [null, null], 1 / 60); J.i++; for (const e of g.events) { const t = e[0], us = g.ball.lastSide === -1; if (t === 'toss') J.toss = J.i; if (t === 'spike' || t === 'feint' || t === 'quick') { if (t !== 'quick') { J.sp = J.i; J.us = us; J.who = (us ? 0 : 3) + g.ball.lastRole; J.ft = t === 'feint'; } } if (t === 'block') J.bl = J.i; if ((t === 'fail' || t === 'dig') && us && g.ball.lastRole === 0) J.me = J.i; if (t === 'point') J.pt = J.i; } };
    // 지는 랠리에 점수 매기기: 원하는 방식(스파이크/블로킹)으로 졌는지, 시우가 관련됐는지
    const rate = (g, J) => { if (!isLoss(g) || !J.sp || J.ft || J.pt - J.sp > 110 || J.sp < 60) return 0; const bk = g.msg === '블로킹' && J.us && J.who === 0; if (L.by === 'block') return bk ? 10 : 0; if (J.us || g.msg === '블로킹' || g.msg === '아웃') return 0; return 5 + (J.who === 3 ? 3 : 0) + (J.me && J.me > J.sp ? 4 : 0) + (g.msg === '스파이크 득점' ? 2 : 0); };
    const sc0 = [[S0[0], S0[1]], [S0[0], 6]];
    // 1단계: 후보 랠리를 조금씩 계산(한 프레임에 몇 ms만)
    function find() {
      const end = performance.now() + 7;
      while (performance.now() < end) {
        if (!q.job) { if (q.tries >= nMax || (q.best[0] && q.best[1] && q.tries >= 14)) { q.ph = 'rec'; q.job = null; return; } q.tries++; const sd = (q.sd + q.tries * 7919) | 0; q.job = { sd, g: make(sd, sc0[0]), J: { i: 0 } }; }
        const { g, J, sd } = q.job; run1(g, J);
        if (g.state === 'point' || g.state === 'over' || J.i > 1500) { const p = J.i > 1500 ? 0 : rate(g, J), w = { sd, p, J }; if (p) { const [a, b] = q.best; if (!a || p > a.p) { q.best = [w, a || b]; } else if (!b || p > b.p) q.best[1] = w; } q.job = null; }
      }
    }
    // 2단계: 고른 랠리를 장면으로 저장
    function rec() {
      const end = performance.now() + 8, k = q.recs.length; if (k >= 2 || !q.best[k]) { q.ph = 'play'; startClip(0); return; }
      if (!q.job) q.job = { g: make(q.best[k].sd, q.best.length > 1 && k === 1 ? sc0[1] : sc0[0]), F: [], J: { i: 0 } };
      const { g, F, J } = q.job, pt = q.best[k].J.pt; while (performance.now() < end) { run1(g, J); const s = V.snapshot(g); if (s.st === 'over') s.st = 'point'; s.win = 7; F[J.i] = s; if (J.i >= pt + 70 || g.state === 'serve' && J.i > pt) { F[0] = F[1]; q.recs.push({ F, J: q.best[k].J, last: J.i }); q.job = null; return; } }
    }
    // 3단계: 장면 연출. to: 이 틱까지 · rate: 빠르기 · hold: 이 시간(초) 동안 거의 멈춤 · on: 따라갈 것 · z: 확대 · say: 속마음
    function shots(R, k) {
      const J = R.J, key = J.bl && J.us ? J.bl : J.sp, who = 'p' + J.who, st = Math.max(1, (J.toss || 1) - 8), L2 = k ? L.b : L.a;
      if (!k) return [Math.max(st, J.sp - 190), [{ to: J.sp - 30, rate: 1, z: 1.25, on: 'ball' }, { to: J.sp - 1, rate: 0.27, z: 1.95, on: who, say: L2[0] }, { to: key + 3, rate: 0.5, z: 1.9, on: 'ball', fx: 1 },
        { hold: 2.5, rate: 0.03, z: 2.5, on: 'p0', gray: 1, say: L2[1], beat: 1 }, { hold: 1.9, rate: 0.03, z: 2.9, on: 'p0', gray: 1, say: L2[2] }, { to: J.pt, rate: 0.55, z: 1.8, on: 'ball' }, { to: J.pt + 50, rate: 0.8, z: 1.3, on: 'ball', hit: 1 }]];
      return [Math.max(st, J.sp - 460), [{ to: J.sp - 110, rate: 2.4, z: 1.15, on: 'ball' }, { to: J.sp - 24, rate: 1, z: 1.4, on: 'ball' }, { to: J.sp - 1, rate: 0.2, z: 2, on: who, say: L2[0] }, { to: key + 2, rate: 0.5, z: 1.9, on: 'ball', fx: 1 },
        { to: J.pt - 1, rate: Math.min(0.5, Math.max(0.05, (J.pt - key) / (2.7 * 60))), z: 2.3, on: 'mid', gray: 1, say: L2[1], beat: 1 }, { to: J.pt + 1, rate: 1, z: 2.3, on: 'ball', hit: 2 }]];
    }
    function startClip(k) { const R = q.recs[k]; if (!R) { stopMv(); return; } const [t, S] = shots(R, k); Object.assign(q, { k, R, T: t, S, si: -1, cam: null, prevI: Math.floor(t) }); q.blackT = 0; mvEl.classList.add('play'); nextShot(); }
    function nextShot() { q.si++; q.st = 0; const s = q.S[q.si]; if (!s) { clipEnd(); return; } q.grayT = s.gray ? 1 : 0; q.rate = s.rate; if (s.say) say2(s.say); else if (!s.gray) say2(''); if (s.fx) { q.line = 1; R1flash(); } if (s.beat) q.hb = 0; if (s.hit) { SC.shake(s.hit === 2 ? 1.2 : 0.9); SC.S.rumble(); if (s.hit === 2) { q.black = 1; q.blackT = 1; } } }
    const R1flash = () => { q.fl = 1; };
    function clipEnd() { say2(''); q.blackT = 1; q.black = Math.max(q.black, q.k ? 1 : 0); q.ph = 'gap'; q.gt = 0; q.gn = 0; }
    function say2(t) { q.say = t; q.n = 0; th.classList.toggle('on', !!t); if (t) tx.textContent = ''; }
    // 두 랠리 사이: 어두운 화면에서 점수판만 넘어감 / 마지막 랠리 뒤: 정적 → 호루라기
    function gap(el) { q.gt += el; if (!q.k && q.recs[1]) { const a = q.recs[0].F[q.recs[0].last].sc[1], n = Math.max(0, 6 - a), i = Math.floor((q.gt - 0.55) / 0.42); if (i >= q.gn && q.gn < n) { q.gn++; SC.S.bounce(1.1); q.sc = [S0[0], a + q.gn]; q.black = 0.72; } if (q.gt > 0.55 + n * 0.42 + 0.35) { q.sc = null; q.ph = 'play'; startClip(1); } }
      else { if (q.gt > 1.1 && !q.wh) { q.wh = 1; SC.SFX.whistle(true); } if (q.gt > 2.3) stopMv(); } }
    function stopMv() { if (mv !== q) return; mv = null; mvEl.classList.remove('on', 'play'); th.classList.remove('on'); SC.movieEnd(o, S0); }
    q.stop = stopMv;
    // 매 프레임: 화면에 보일 두 장면(a, b)과 그 사이(u), 지나간 효과(ev)를 돌려줌
    q.tick = (el) => {
      if (q.ph === 'find' || q.ph === 'rec') { q.wait -= el; if (q.wait < 0) (q.ph === 'find' ? find : rec)(); }
      if (mv !== q) return null; const ev = [];
      if (q.ph === 'play') { const s = q.S[q.si]; q.st += el; q.T += el * 60 * s.rate; if (s.hold ? q.st >= s.hold : q.T >= s.to) { if (!s.hold) q.T = Math.max(q.T, s.to); nextShot(); } if (mv !== q) return null; }
      if (q.ph === 'gap') { q.T = Math.min(q.R.last, q.T + (q.k || !q.recs[1] ? 0 : el * 20)); gap(el); if (mv !== q) return null; }
      q.black += clamp(q.blackT * (q.ph === 'gap' && !q.k ? 0.72 : 1) - q.black, -el * 3, el * 3.4); black.style.opacity = q.black.toFixed(3); q.gray += (q.grayT - q.gray) * (1 - Math.exp(-el * 7)); q.line = Math.max(0, q.line - el * 2.4); q.fl = Math.max(0, (q.fl || 0) - el * 5);
      if (q.say && q.n < q.say.length) { const n0 = Math.floor(q.n); q.n = Math.min(q.say.length, q.n + el * 17); const n1 = Math.floor(q.n); if (n1 > n0) { tx.textContent = q.say.slice(0, n1); if (!/[\s.,…?!]/.test(q.say[n1 - 1])) SC.S.voice(58, { low: true }); } }
      if (q.gray > 0.3 && q.hb != null) { q.hb -= el; if (q.hb <= 0) { q.hb = 0.85; SC.S.heart(); } }
      if (!q.R) return { idle: 1 };
      const F = q.R.F, i = Math.min(q.R.last - 1, Math.floor(q.T)), u = clamp(q.T - i, 0, 1); for (let j = q.prevI + 1; j <= i; j++) if (F[j] && F[j].ev) ev.push(...F[j].ev); q.prevI = Math.max(q.prevI, i);
      let a = F[i] || F[1], b = F[i + 1] || a; if (q.sc) { a = Object.assign({}, a, { sc: q.sc }); b = Object.assign({}, b, { sc: q.sc }); }
      const s = q.S[Math.min(q.si, q.S.length - 1)], me = b.p[0], on = s.on, tgt = on === 'ball' ? [b.b[0], clamp(b.b[1], 1.1, 2.5)] : on === 'mid' ? [(b.b[0] + me[0]) / 2, Math.max(0.9, (b.b[1] + me[1] + 1) / 2)] : [b.p[+on[1]][0], b.p[+on[1]][1] + 1.15], z = on === 'mid' ? Math.min(s.z, 7.5 / Math.max(2.4, Math.abs(b.b[0] - me[0]))) : s.z;
      if (!q.cam) q.cam = [tgt[0], tgt[1], s.z]; else { const k = 1 - Math.exp(-el * (s.gray ? 4.5 : 6.5)); q.cam[0] += (tgt[0] - q.cam[0]) * k; q.cam[1] += (tgt[1] - q.cam[1]) * k; q.cam[2] += (Math.max(1, z) - q.cam[2]) * k; }
      return { a, b, u, ev, cam: q.cam, rate: q.ph === 'gap' ? 0.3 : q.rate };
    };
    goalEl.classList.remove('on'); black.style.opacity = 0; th.classList.remove('on'); tx.textContent = ''; mvEl.classList.add('on');
    const f = th.children[0]; VB.drawPortrait(f, 58, { bust: true, team: 0, fit: SC.wear(VB.fit || 'uni', 58) });
    SC.movie(q);
  }
  mvEl.addEventListener('click', (e) => { if (!mv) return; if (e.target.tagName === 'BUTTON') { mv.stop(); return; } const s = mv.ph === 'play' && mv.S[mv.si]; if (s && s.hold && mv.st > 0.5) mv.st = s.hold; });
  function mvVeil(c, W, H) { const q = mv; if (q.gray > 0.01) { c.save(); c.globalCompositeOperation = 'saturation'; c.fillStyle = `rgba(128,128,128,${0.9 * q.gray})`; c.fillRect(0, 0, W, H); c.restore(); const g = c.createRadialGradient(W / 2, H * 0.45, H * 0.16, W / 2, H * 0.45, H * 0.8); g.addColorStop(0, 'rgba(4,6,20,0)'); g.addColorStop(1, `rgba(4,6,20,${0.62 * q.gray})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
    if (q.line > 0) { c.save(); c.translate(W / 2, H * 0.45); c.fillStyle = `rgba(255,255,255,${0.75 * q.line})`; for (let i = 0; i < 44; i++) { const a = i / 44 * TAU + Math.sin(i * 12.9) * 0.1, r0 = H * (0.42 + 0.22 * Math.abs(Math.sin(i * 7.3))) * (1.25 - 0.25 * q.line), r1 = W, w = 0.006 + 0.012 * Math.abs(Math.sin(i * 3.1)); c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a - w) * r1, Math.sin(a - w) * r1); c.lineTo(Math.cos(a + w) * r1, Math.sin(a + w) * r1); c.fill(); } c.restore(); } // 집중선
    if (q.fl > 0) { c.fillStyle = `rgba(255,255,255,${0.7 * q.fl})`; c.fillRect(0, 0, W, H); } }
  function veil(c, W, H, now, v) { if (mv) mvVeil(c, W, H); else if (M && M.pl) playVeil(c, W, H, v); const m = M && M.o.mod; if (!m) return; if (m.dark) { const d = 0.5 + 0.5 * Math.sin(now / 1500); c.fillStyle = `rgba(6,4,20,${m.dark * d})`; c.fillRect(0, 0, W, H); } if (m.mem) { c.fillStyle = 'rgba(255,205,130,.16)'; c.fillRect(0, 0, W, H); } if (m.rain) { c.fillStyle = 'rgba(30,40,70,.25)'; c.fillRect(0, 0, W, H); } }
  function ready(o) { sayEl.classList.remove('on'); goalEl.classList.remove('g2'); if (!(o && o.mod)) { M = null; } goalEl.classList.remove('on'); }

  // ---------- 진행: 컷신 → 경기 → 컷신 → 보상 ----------
  let cur = null;
  const EP = []; D.chapters.forEach((ch, i) => ch.eps.forEach((e, j) => EP.push(Object.assign(e, { c: i + 1, n: j + 1, id: `${i + 1}-${j + 1}`, last: j === ch.eps.length - 1 }))));
  const byId = (id) => EP.find((e) => e.id === id);
  function play(id) { cur = byId(id); if (!cur) return; card.classList.remove('on'); run(cur.pre, [`챕터 ${cur.c} · ${D.chapters[cur.c - 1].t}`, `${cur.id}  ${cur.t}`], () => (cur.tut ? tut() : cur.m ? brief() : done()), uniAt(cur, false)); }
  function tut() { bgKey = ''; VB.fit = uniAt(cur, false) ? 'uni' : 'cas'; SC.off(); const h = /^hero\.(\d+)$/.exec(cur.tut); VB.startTut(h ? +h[1] : null, { list: h ? '' : cur.tut, // hero.번호: S+ 선수 전용 튜토리얼
    quit: leave, end: () => { SC.begin(); if (cur.m) brief(); else after(); } }); } // 진짜 튜토리얼 → (있으면) 경기 → 뒷이야기
  function after() { if (cur.post) run(cur.post, null, done, uniAt(cur, true)); else { SC.begin(); done(); } }
  const btns = (L) => `<div class="tbb">${L.map(([t], i) => `<button data-i="${i}" class="${i === L.length - 1 ? 'ok' : ''}">${t}</button>`).join('')}</div>`;
  function show(h, p, L) { card.innerHTML = `<div class="tb"><h2>${h}</h2>${p}${btns(L)}</div>`; card.classList.add('on'); card.querySelectorAll('button').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); card.classList.remove('on'); L[+b.dataset.i][1](); }; }); }
  function brief() { const o = match(cur), m = cur.m; VB.fit = m.mod && m.mod.mem ? (m.us === '서명고' ? 'seo' : 'cas') : uniAt(cur, true) ? 'uni' : 'cas'; o.T5 = (m.op || D.power[cur.c - 1][1]) + (m.swap || m.mod && m.mod.swap ? m.ace || 0 : 0); /* 이어서 나오는 챔피언도 첫 선수만큼 셈 */ bgKey = ''; const nm = (a) => a.map((c) => V.CHARS[c].name).join(' · ');
    show(cur.t, `<span class="goal">목표: ${goalTx(o)}</span><div class="vs">조작: <b>${V.CHARS[o.mine.lineup[o.mine.main]].name}</b><br>${nm(o.mine.lineup)} <b>대</b> ${nm(o.opp)}</div>${m.tip ? `<p>${SC.tx(m.tip)}</p>` : ''}`, [['그만하기', leave], ['시작', () => { SC.off(); VB.startCpu(o); }]]); }
  function over(o, won, sc) { goalEl.classList.remove('on'); sayEl.classList.remove('on'); LOBBY.onMatchEnd(won, false, sc, o); if (won) after(); else show('아쉽게 졌습니다', '<p>몇 번이든 다시 도전할 수 있습니다.</p>', [['그만하기', leave], ['다시 하기', () => { o.fin = 0; VB.startCpu(o); }]]); }
  function leave() { stop(); M = null; SC.end(); setTimeout(() => LOBBY.go('story'), 10); }
  function done() {
    const r = LOBBY.storyDone(cur), nx = EP[EP.indexOf(cur) + 1], open = nx && LOBBY.storyOpen(nx.id);
    const go = [['목록', () => { leave(); r.after && setTimeout(r.after, 60); }]]; if (open) go.push([`다음 이야기 (${nx.id})`, () => (r.after ? (leave(), setTimeout(r.after, 60)) : play(nx.id))]);
    show(`${cur.id} ${cur.t} 완료`, `${r.lines.length ? `<span class="goal">${r.lines.join('<br>')}</span>` : ''}${nx && !open ? `<p>${LOBBY.storyWhy(nx.id)}</p>` : ''}${cur.last && !nx ? '<p>스토리를 모두 끝냈습니다. 심연의 탑은 계속 이어집니다.</p>' : ''}`, r.after ? [['받기', go[0][1]]] : go);
  }
  const foeRaul = () => !!(M && M.pl && M.g.players.some((p) => p.side > 0 && p.bz && p.cid === RAUL));
  window.Story = { off() { goalEl.classList.remove('on', 'g2'); sayEl.classList.remove('on'); }, awkCol: (i) => { const p = M && M.pl && M.g.players[i]; return p && p.bz ? (p.cid === RAUL ? 'black' : p.cid === ELIO ? 'violet' : p.cid === CLAIRE ? 'white' : '') : ''; }, get fakes() { return M && M.pl && M.pl.fk; }, get hideLand() { return !!(M && M.pl && (M.pl.hideL || M.pl.fk)); }, get hideZone() { return foeRaul(); }, get gray() { return M && M.pl ? M.pl.gray : 0; }, keep(q) { if (M && M.pl) M.pl.keep = q; }, world, playFrame, frame, init, tick, veil, ready, over, play, EP, match, byId, goalTx, tap, get R() { return R; }, get cur() { return cur; }, who, ID, set auto(v) { auto = v; },
    towerBoss: (f) => { const n = f / 10; if (n !== Math.floor(n) || n < 1) return null; return D.tower[(n - 1) % D.tower.length]; } };
})();
