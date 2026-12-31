// VOLLEY ACE 짧은 주소(volleyace.pages.dev): 들어온 요청(웹소켓 포함)을 그대로 게임 서버(라즈베리파이)에 이어 줌
// Cloudflare Pages 프로젝트 'volleyace'에 _worker.js로 올려 둠. 서버 주소는 저장소에 적지 않고 Pages 비밀값 ORIGIN에만 있음
const DOWN = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>VOLLEY ACE</title><p style="font:18px sans-serif;text-align:center;margin-top:35vh">게임 서버에 연결할 수 없습니다. 잠시 뒤 다시 들어와 주세요.</p>';
export default {
  async fetch(req, env) {
    const u = new URL(req.url), t = new URL(env.ORIGIN);
    u.protocol = t.protocol; u.hostname = t.hostname; u.port = t.port;
    const down = () => new Response(DOWN, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
    try {
      const r = await fetch(new Request(u.toString(), req));
      return r.status >= 502 && r.status <= 530 && !req.headers.get('upgrade') ? down() : r;
    } catch (e) { return down(); }
  },
};
