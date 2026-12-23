// 경기 기록 받는 곳(Cloudflare Worker "spike-logs" → D1 "spike-logs"). 쓰기만 됨: 읽는 주소는 없음(읽기는 Cloudflare 계정으로만)
// 표: logs(id, created_at, user_id, ver, mode, info JSON 글자, log gzip으로 줄인 JSON)
const MAX_BODY = 400000, DAY_BYTES = 20e6, DB_FULL = 450e6; // 한 건 최대 · 하루 최대(장난 방지) · 무료 한도 500 MB 가까이 차면 오래된 것부터 지움
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const out = (status, o) => new Response(JSON.stringify(o), { status, headers: Object.assign({ 'Content-Type': 'application/json' }, H) });
const gzip = (s) => new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
export default {
  async fetch(req, env, ctx) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: H });
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/log') return out(404, { ok: false });
    if (Number(req.headers.get('content-length') || 0) > MAX_BODY) return out(413, { ok: false });
    let r; try { const t = await req.text(); if (t.length > MAX_BODY) return out(413, { ok: false }); r = JSON.parse(t); } catch (e) { return out(400, { ok: false }); }
    if (!r || typeof r.ver !== 'string' || r.ver.length > 12 || !['cpu', 'league', 'online'].includes(r.mode) || !r.info || typeof r.info !== 'object' || !Array.isArray(r.log) || !r.log.length) return out(400, { ok: false });
    const info = JSON.stringify(r.info), uid = typeof r.user_id === 'string' && /^[0-9a-f-]{36}$/.test(r.user_id) ? r.user_id : null;
    if (info.length > 6000) return out(413, { ok: false });
    const mig = !!env.MIG && req.headers.get('x-mig') === env.MIG, now = new Date().toISOString(); // MIG: 옛 기록을 옮길 때만 잠깐 넣는 비밀값
    try {
      const log = await gzip(JSON.stringify(r.log));
      if (mig) { await env.DB.prepare('INSERT OR IGNORE INTO logs (id, created_at, user_id, ver, mode, info, log) VALUES (?,?,?,?,?,?,?)').bind(r.id, new Date(r.created_at).toISOString(), uid, r.ver, r.mode, info, log).run(); return out(200, { ok: true }); }
      const d = await env.DB.prepare('SELECT COALESCE(SUM(LENGTH(log)), 0) AS b FROM logs WHERE created_at >= ?').bind(now.slice(0, 10)).first();
      if (d.b > DAY_BYTES) return out(429, { ok: false });
      const w = await env.DB.prepare('INSERT INTO logs (created_at, user_id, ver, mode, info, log) VALUES (?,?,?,?,?,?)').bind(now, uid, r.ver, r.mode, info, log).run();
      if (w.meta.size_after > DB_FULL) ctx.waitUntil(env.DB.prepare('DELETE FROM logs WHERE id IN (SELECT id FROM logs ORDER BY id LIMIT 300)').run());
      return out(200, { ok: true });
    } catch (e) { console.log(JSON.stringify({ msg: 'insert failed', err: String(e && e.message) })); return out(500, { ok: false }); }
  },
};
