// VOLLEY ACE 서버 — 정적 파일 + WebSocket(/ws), 서버가 공 물리를 계산(60Hz), 상태를 30Hz로 전송
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const V = require('./public/game.js');
// WebRTC(P2P 직접 연결): 없으면 웹소켓만 사용
let RTC = null;
try { RTC = require('werift'); } catch (e) { console.log('werift 없음 — 웹소켓만 사용:', e.message); }

const PORT = Number(process.env.PORT) || 3000;
// Cloudflare TURN(중계): 직접 연결이 안 될 때(이중 NAT·통신사 NAT) UDP로 대신 이어 줌.
// 키는 공개 저장소에 넣지 않고 파이에만: ~/.spike-turn.json = {"keyId":"...","token":"..."} (또는 환경 변수 CF_TURN_KEY_ID, CF_TURN_TOKEN)
const os = require('os');
let turnCfg = null;
try {
  const f = process.env.TURN_FILE || path.join(os.homedir(), '.spike-turn.json');
  const j = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  const keyId = process.env.CF_TURN_KEY_ID || j.keyId, token = process.env.CF_TURN_TOKEN || j.token;
  if (keyId && token) turnCfg = { keyId: String(keyId).trim(), token: String(token).trim() };
} catch (e) { console.log('TURN 설정 읽기 실패:', e.message); }
console.log(turnCfg ? 'Cloudflare TURN 사용' : 'TURN 없음(직접 연결 안 되면 웹소켓)');
let turnIce = null, turnAt = 0, turnBusy = null;
async function getTurnIce() { // 24시간짜리 접속 정보를 받아 12시간마다 새로 받음
  if (!turnCfg || typeof fetch !== 'function') return null;
  if (turnIce && Date.now() - turnAt < 12 * 3600e3) return turnIce;
  if (turnBusy) return turnBusy;
  turnBusy = (async () => {
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(turnCfg.keyId)}/credentials/generate-ice-servers`, {
        method: 'POST', headers: { Authorization: 'Bearer ' + turnCfg.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }),
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (!Array.isArray(j.iceServers)) throw new Error('iceServers 없음');
      // 포트 53은 브라우저가 막는 경우가 있어 뺌
      turnIce = j.iceServers.map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)) })); turnAt = Date.now();
      console.log('TURN 접속 정보 갱신');
    } catch (e) { console.log('TURN 접속 정보 실패:', e.message); }
    turnBusy = null; return turnIce;
  })();
  return turnBusy;
}
getTurnIce();
// WebRTC가 쓰는 UDP 포트 범위(공유기 포트포워딩과 맞춤). 바꾸려면 ICE_PORTS=50000-50100 처럼 환경 변수로
const ICE_PORTS = (process.env.ICE_PORTS || '50000-50100').split('-').map(Number);
const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.json': 'application/json; charset=utf-8' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/ver') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(SVER); } // 지금 서버의 버전(화면이 새 버전을 알아차리는 데 씀)
  if (p === '/') p = '/index.html';
  const file = path.join(PUB, path.normalize(p));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    // 음악 파일: 아이폰 사파리는 부분 요청(Range)을 지원해야 재생함
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (m) {
      const start = m[1] ? Number(m[1]) : 0, end = m[2] ? Math.min(Number(m[2]), data.length - 1) : data.length - 1;
      res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${data.length}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
      return res.end(data.subarray(start, end + 1));
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': type === 'audio/mpeg' ? 'max-age=86400' : 'no-cache', 'Accept-Ranges': 'bytes', 'Content-Length': data.length });
    res.end(data);
  });
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
const rooms = new Map();

function newCode() {
  for (let i = 0; i < 1000; i++) {
    const c = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(c)) return c;
  }
  return null;
}
function clean(name, fallback) {
  return String(name || '').replace(/[<>]/g, '').slice(0, 8) || fallback;
}
function send(ws, m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
function broadcast(room, m) { const s = JSON.stringify(m); for (const c of room.clients) if (c && c.readyState === 1) c.send(s); }
// 실시간 데이터: 직접 연결(DataChannel)이 열려 있으면 그쪽, 아니면 웹소켓
function sendFast(ws, str) {
  if (ws.dc && ws.dc.readyState === 'open') { try { ws.dc.send(str); return; } catch (e) {} }
  if (ws.readyState === 1) ws.send(str);
}
async function setupRtc(ws, sdp) {
  closeRtc(ws);
  const pc = new RTC.RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }], icePortRange: ICE_PORTS }); // 공유기에서 이 UDP 포트들을 파이로 포트포워딩하면 데이터(LTE/5G)에서도 직접 연결
  ws.pc = pc;
  pc.iceConnectionStateChange.subscribe((st) => send(ws, { t: 'rtc-st', s: 'srv:' + st }));
  let answered = false; const pend = [];
  pc.onIceCandidate.subscribe((c) => {
    if (!c) return;
    const o = { t: 'rtc-ice', c: { candidate: c.candidate, sdpMid: c.sdpMid, sdpMLineIndex: c.sdpMLineIndex } };
    if (answered) send(ws, o); else pend.push(o); // 답변을 먼저 보내고 후보는 그 뒤에
  });
  pc.onDataChannel.subscribe((ch) => {
    const opened = () => { ws.dc = ch; console.log(`[${ws.room ? ws.room.code : '-'}] 직접 연결`); };
    if (ch.readyState === 'open') opened();
    ch.stateChanged.subscribe((st) => { if (st === 'open') opened(); else if (st === 'closed' && ws.dc === ch) ws.dc = null; });
    ch.onMessage.subscribe((d) => onMsg(ws, d.toString()));
  });
  await pc.setRemoteDescription(sdp);
  const ans = await pc.createAnswer();
  await pc.setLocalDescription(ans);
  send(ws, { t: 'rtc-answer', sdp: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } });
  answered = true; for (const o of pend) send(ws, o);
}
function closeRtc(ws) { if (ws.pc) { try { ws.pc.close(); } catch (e) {} } ws.pc = null; ws.dc = null; }

// 경기 기록(버그 추적용)을 Cloudflare로 보내고, 안 되면 Supabase spike_logs 표에 올림
const LOG_URL = 'https://spike-logs.butter3662.workers.dev/log';
const SB_URL = 'https://ictjkqbbcaigdvlysdaw.supabase.co', SB_KEY = 'sb_publishable_C7jZEKJn_nF2Y3Ngq5f80Q_RA5Wrfux';
const SVER = (() => { try { return require('./package.json').version; } catch (e) { return ''; } })();
function sendLog(room, why) {
  const g = room && room.game;
  if (!g || !g.log || g.log.length <= (g.logSentN || 0) || typeof fetch !== 'function') return;
  g.logSentN = g.log.length;
  const body = JSON.stringify({ ver: SVER, mode: 'online', info: Object.assign(V.logInfo(g), { why, code: room.code, humans: room.clients.map((c) => !!c) }), log: g.log });
  const old = () => fetch(SB_URL + '/rest/v1/spike_logs', { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body })
    .then((r) => { if (!r.ok) r.text().then((t) => console.log('기록 올리기 실패', r.status, t.slice(0, 120))); }).catch((e) => console.log('기록 올리기 실패', e.message));
  fetch(LOG_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).then((r) => { if (!r.ok && r.status !== 429) old(); }, old);
}
function makeGame(room) {
  sendLog(room, 'newgame');
  room.gopts = {
    teamNames: [room.clients[0] ? room.names[0] : '대기 중', room.clients[1] ? room.names[1] : '대기 중'],
    human: [room.clients[0] ? room.roles[0] : -1, room.clients[1] ? room.roles[1] : -1],
    lineup: [room.lineups[0], room.clients[1] ? room.lineups[1] : V.DEFAULT_LINEUP[1]],
    bt: [room.bts[0], room.clients[1] ? room.bts[1] : [0, 0, 0]],
    st: [room.sts[0], room.clients[1] ? room.sts[1] : null], // 능력치(게임 엔진이 규칙 안인지 다시 확인)
    rot: [room.rots[0], room.clients[1] ? room.rots[1] : null],
    svt: [room.svts[0], room.clients[1] ? room.svts[1] : null],
    sens: [room.sens[0], room.clients[1] ? room.sens[1] : null], // 센시티브 블로킹
    siu: [room.siu[0], room.clients[1] ? room.siu[1] : null], // 백시우 등급(스토리 진행)
    ready: 4, // 시작 전 4초 카운트다운
    seed: (Math.random() * 4294967296) | 0,
  };
  room.game = V.createGame(room.gopts);
  room.gtk = 0; room.fh = []; room.needInit = true; room.pz = null; room.forfeit = false; room.started = !!(room.clients[0] && room.clients[1]); // 예측용: 경기 틱(실제로 계산한 횟수), 최근 입력 기록
  for (const s of room.inputs || []) if (s) s.q = [];
}
// 예측용 입력 한 틱 묶음(숫자 배열로 작게): [l,r,rh,jh,sp,rp,jp,k0,k1,k2,lag,gz]
const packIn = (i) => (i ? [i.l, i.r, i.rh, i.jh, i.sp, i.rp, i.jp, i.k0, i.k1, i.k2, i.lag || 0, i.gz != null ? Math.round(i.gz * 1000) : -1] : 0);
// 일시정지 가능한 때: 득점 직후·경기 시작 전·서브 토스 전
const canPause = (g) => g.state === 'point' || g.state === 'ready' || (g.state === 'serve' && g.serveStage === 0);
function pzSend(room) {
  const z = room.pz, now = Date.now();
  broadcast(room, { t: 'pz', st: z ? z.st : 'none', by: z ? z.by : -1, rd: z ? z.rd : [0, 0], left: z && z.st === 'on' ? Math.max(0, Math.ceil((z.until - now) / 1000)) : 0, go: z && z.st === 'go' ? Math.max(0, Math.ceil((z.goAt - now) / 1000)) : 0 });
}
function pzTick(room) { // 일시정지 진행: 요청 15초 지나면 취소, 수락되면 가능한 때 멈춤, 최대 1분, 둘 다 준비되면 3초 뒤 재개
  const z = room.pz; if (!z) return false;
  const now = Date.now();
  if (z.st === 'req' && now - z.t0 > 15000) { room.pz = null; broadcast(room, { t: 'info', msg: '일시정지 요청이 응답 없이 취소됐습니다' }); pzSend(room); return false; }
  if (z.st === 'armed' && canPause(room.game)) { z.st = 'on'; z.until = now + 60000; z.rd = [0, 0]; pzSend(room); }
  if (z.st === 'on' && ((z.rd[0] && z.rd[1]) || now >= z.until)) { z.st = 'go'; z.goAt = now + 3000; pzSend(room); }
  if (z.st === 'go' && now >= z.goAt) { room.pz = null; pzSend(room); return false; }
  if ((z.st === 'on' || z.st === 'go') && room.tick % 30 === 0) pzSend(room);
  return z.st === 'on' || z.st === 'go';
}
function sendInit(room, ws) { const m = { t: 'init', opts: room.gopts, tk: room.gtk, s: V.stateOf(room.game) }; if (ws) send(ws, m); else broadcast(room, m); }
const roleOf = (r) => (Number(r) === 1 ? 1 : 0);
const cleanBt = (a) => [0, 1, 2].map((i) => Math.max(0, Math.min(V.BT_MAX, Math.round(Number(Array.isArray(a) ? a[i] : 0) || 0))));

function newInputState() { return { l: 0, r: 0, rh: 0, jh: 0, sc: 0, rc: 0, jc: 0, lsc: 0, lrc: 0, ljc: 0, k0: 0, k1: 0, k2: 0, lk0: 0, lk1: 0, lk2: 0 }; }

wss.on('connection', (ws) => {
  ws.room = null; ws.slot = -1;
  ws.on('message', (raw) => onMsg(ws, raw));
  ws.on('close', () => onClose(ws));
});

function onMsg(ws, raw) {
    ws.lastAt = Date.now();
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'rtc-offer' && ws.room && m.sdp) {
      if (!RTC) return send(ws, { t: 'rtc-err', msg: '서버 werift 없음' });
      setupRtc(ws, m.sdp).catch((e) => { console.log('rtc 실패', e.message); send(ws, { t: 'rtc-err', msg: String(e.message).slice(0, 60) }); closeRtc(ws); });
    } else if (m.t === 'rtc-ice' && ws.pc && m.c && m.c.candidate) {
      Promise.resolve(ws.pc.addIceCandidate(m.c)).catch(() => {});
    } else if (m.t === 'create' && !ws.room) {
      const code = newCode();
      if (!code) return send(ws, { t: 'err', msg: '방이 가득 찼습니다' });
      const room = { code, clients: [ws, null], names: [clean(m.name, '방장팀'), 'CPU'], roles: [roleOf(m.role), 0], lineups: [V.cleanLineup(m.lineup, 0), V.DEFAULT_LINEUP[1]], bts: [cleanBt(m.bt), [0, 0, 0]], rots: [V.cleanRot(m.rot), null], sts: [Array.isArray(m.st) ? m.st : null, null], svts: [Array.isArray(m.svt) ? m.svt : null, null], siu: [V.cleanSiu(m.siu), null], sens: [Array.isArray(m.sens) ? m.sens : null, null], inputs: [newInputState(), newInputState()], tick: 0 };
      makeGame(room);
      rooms.set(code, room);
      ws.room = room; ws.slot = 0;
      getTurnIce().then((ice) => send(ws, { t: 'joined', side: -1, code, ice }));
      console.log(`[${code}] 방 생성`);
    } else if (m.t === 'join' && !ws.room) {
      const room = rooms.get(String(m.code));
      if (!room) return send(ws, { t: 'err', msg: '방 번호가 없습니다' });
      const slot = room.clients[0] ? (room.clients[1] ? -1 : 1) : 0;
      if (slot < 0) return send(ws, { t: 'err', msg: '방이 꽉 찼습니다' });
      room.clients[slot] = ws; room.names[slot] = clean(m.name, '도전팀'); room.roles[slot] = roleOf(m.role);
      room.lineups[slot] = V.cleanLineup(m.lineup, slot); room.bts[slot] = cleanBt(m.bt); room.rots[slot] = V.cleanRot(m.rot); room.sts[slot] = Array.isArray(m.st) ? m.st : null; room.svts[slot] = Array.isArray(m.svt) ? m.svt : null; room.sens[slot] = Array.isArray(m.sens) ? m.sens : null; room.siu[slot] = V.cleanSiu(m.siu);
      room.inputs[slot] = newInputState();
      ws.room = room; ws.slot = slot;
      makeGame(room); // 사람이 들어오면 새 경기
      getTurnIce().then((ice) => send(ws, { t: 'joined', side: slot === 0 ? -1 : 1, code: room.code, ice }));
      broadcast(room, { t: 'info', msg: `${room.names[slot]} 입장! 새 경기 시작` });
      console.log(`[${room.code}] 참가`);
    } else if (m.t === 'in' && ws.room && Number.isFinite(m.tk)) { // 예측 방식: 이 입력을 적용할 경기 틱이 붙어 옴
      const s = ws.room.inputs[ws.slot], room = ws.room;
      (s.q || (s.q = [])).push(m); if (s.q.length > 240) s.q.shift();
      const sl = m.tk - (room.gtk + 1); s.slk = s.slk == null ? sl : Math.min(s.slk, sl); // 얼마나 일찍 도착했나(클라이언트가 앞서가는 정도를 맞추게)
    } else if (m.t === 'in' && ws.room) {
      const s = ws.room.inputs[ws.slot];
      s.l = m.l ? 1 : 0; s.r = m.r ? 1 : 0; s.rh = m.rh ? 1 : 0; s.jh = m.jh ? 1 : 0;
      for (const k of ['sc', 'rc', 'jc', 'k0', 'k1', 'k2']) if (Number.isFinite(m[k])) s[k] = m[k];
      if (Number.isFinite(m.vt)) s.vt = m.vt; // 누를 때 화면에 보이던 서버 틱
      if (!s.jh && Number.isFinite(m.gz)) s.gz = Math.max(0, Math.min(1, m.gz)); // 돌풍: 화면에서 본 게이지 값
    } else if (m.t === 'pzReq' && ws.room) { // 일시정지 요청: 랠리가 끝났거나 서브 전일 때만
      const room = ws.room, g = room.game;
      if (!(room.clients[0] && room.clients[1]) || g.state === 'over' || room.pz) return;
      if (!canPause(g)) return send(ws, { t: 'info', msg: '랠리 중에는 일시정지할 수 없습니다 (랠리가 끝나거나 서브 전에)' });
      room.pz = { st: 'req', by: ws.slot, t0: Date.now(), rd: [0, 0] }; pzSend(room);
    } else if (m.t === 'pzAns' && ws.room && ws.room.pz && ws.room.pz.st === 'req' && ws.room.pz.by !== ws.slot) {
      const room = ws.room;
      if (m.ok) { room.pz.st = 'armed'; } else { room.pz = null; broadcast(room, { t: 'info', msg: '일시정지 요청이 거절됐습니다' }); }
      pzSend(room);
    } else if (m.t === 'pzReady' && ws.room && ws.room.pz && ws.room.pz.st === 'on') {
      ws.room.pz.rd[ws.slot] = 1; pzSend(ws.room);
    } else if (m.t === 'ping') {
      sendFast(ws, JSON.stringify({ t: 'pong', c: m.c }));
    } else if (m.t === 'rematch' && ws.room && ws.room.game.state === 'over') {
      ws.room.forfeit = false; makeGame(ws.room);
    }
}
function onClose(ws) {
    closeRtc(ws);
    const room = ws.room;
    if (!room) return;
    room.clients[ws.slot] = null;
    if (!room.clients[0] && !room.clients[1]) { sendLog(room, 'closed'); rooms.delete(room.code); console.log(`[${room.code}] 방 삭제`); return; }
    room.names[ws.slot] = '';
    const g = room.game;
    if (room.started && g.state !== 'over' && !room.forfeit) { // 경기 중에 나가면(메뉴로 나감·응답 없음) 몰수패
      g.state = 'over'; g.winner = ws.slot === 0 ? 1 : -1; g.msg = '상대 이탈 — 몰수승'; g.forfeit = 1; room.forfeit = true; room.pz = null;
      broadcast(room, { t: 'gs', tk: room.gtk, s: V.stateOf(g), w: 3 });
      broadcast(room, { t: 'info', msg: '상대가 나가 몰수승입니다' });
      console.log(`[${room.code}] 몰수승 처리`);
      return;
    }
    makeGame(room); // 남은 사람은 새 친구를 기다림(CPU가 대신하지 않음)
    broadcast(room, { t: 'info', msg: '상대가 나갔습니다 — 다른 친구를 기다리는 중' });
}

function applyIn(s, m) {
  s.l = m.l ? 1 : 0; s.r = m.r ? 1 : 0; s.rh = m.rh ? 1 : 0; s.jh = m.jh ? 1 : 0;
  for (const k of ['sc', 'rc', 'jc', 'k0', 'k1', 'k2']) if (Number.isFinite(m[k])) s[k] = m[k];
}
function drainQ(s, T) { // 이 틱(T)까지 적용할 입력: 늦게 온 건 지금 적용하고, 그만큼 공 판정을 되돌려 봄(lag)
  if (!s.q || !s.q.length) return;
  const rest = [];
  for (const m of s.q) {
    if (m.tk <= T) { const pressed = (m.sc > s.sc) || (m.rc > s.rc) || (m.jc > s.jc); applyIn(s, m); if (pressed) s.vt = m.tk; }
    else rest.push(m);
  }
  s.q = rest;
}
function takeInput(s, tick) {
  const i = { lag: s.vt != null ? Math.max(0, Math.min(20, tick - s.vt)) : 0, l: s.l, r: s.r, rh: s.rh, jh: s.jh || 0, sp: s.sc > s.lsc ? 1 : 0, rp: s.rc > s.lrc ? 1 : 0, jp: s.jc > s.ljc ? 1 : 0 };
  for (const q of ['k0', 'k1', 'k2']) { i[q] = (s[q] || 0) > (s['l' + q] || 0) ? 1 : 0; s['l' + q] = s[q] || 0; } // 액티브 스킬 버튼
  s.lsc = s.sc; s.lrc = s.rc; s.ljc = s.jc;
  if (s.gz != null) { i.gz = s.gz; if (!s.jh) s.gz = null; }
  return i;
}

const DT = 1 / 60;
let lastT = process.hrtime.bigint(), acc = 0;
setInterval(() => {
  const now = process.hrtime.bigint();
  acc += Math.min(0.1, Number(now - lastT) / 1e9);
  lastT = now;
  while (acc >= DT) {
    acc -= DT;
    for (const room of rooms.values()) {
      const g = room.game;
      const paused = pzTick(room);
      for (const cl of room.clients) if (cl && cl.lastAt && Date.now() - cl.lastAt > 6000) { cl.lastAt = Date.now(); console.log(`[${room.code}] 응답 없음 — 연결 끊음`); try { cl.terminate(); } catch (e) {} } // 응답 없는 쪽은 끊음(→ 몰수패)
      const waiting = !(room.clients[0] && room.clients[1]) || paused || room.forfeit; // 두 명이 다 들어올 때까지·일시정지 중·몰수 뒤엔 경기 멈춤
      if (room.needInit) { room.needInit = false; sendInit(room); }
      let inputs = null;
      if (!waiting) {
        const T = room.gtk + 1;
        inputs = [0, 1].map((k) => { const s = room.inputs[k]; if (!room.clients[k]) return null; drainQ(s, T); const i = takeInput(s, T); s.vt = T; return i; });
        V.step(g, inputs, DT); room.gtk = T;
        room.fh.push([T, packIn(inputs[0]), packIn(inputs[1])]); if (room.fh.length > 8) room.fh.shift();
      }
      if (g.state === 'over' && !g.overLogged) { g.overLogged = true; sendLog(room, 'over'); }
      room.evs = (room.evs || []).concat(g.events);
      ++room.tick;
      room.evs = [];
      // 예측 방식: 매 틱 두 사람의 입력(최근 4틱 겹쳐서 — 빠진 패킷 보충)을 보내고, 0.25초마다 경기 상태 전체로 어긋남을 바로잡음
      if (!waiting) {
        const str = JSON.stringify({ t: 'fr', f: room.fh.slice(-4), sl: room.inputs.map((s) => (s && s.slk != null ? s.slk : null)) });
        for (const s of room.inputs) if (s && room.tick % 30 === 0) s.slk = null;
        for (const c of room.clients) if (c) sendFast(c, str);
      }
      if (room.tick % 15 === 0) { const m = { t: 'gs', tk: room.gtk, s: V.stateOf(g), w: waiting ? (paused ? 2 : room.forfeit ? 3 : 1) : 0 }; broadcast(room, m); } // 0.25초마다 전체 상태
    }
  }
}, 8);

server.listen(PORT, () => console.log(`배구 서버 실행 중: http://localhost:${PORT}`));
