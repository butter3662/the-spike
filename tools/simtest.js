// CPU 대 CPU로 엔진을 돌려 랠리·득점·로테이션이 제대로 되는지 확인
const V = require('../public/game.js');
const g = V.createGame();
const counts = {};
const servers = [];
let ticks = 0;
const dt = 1 / 60;
while (g.state !== 'over' && ticks < 60 * 60 * 30) {
  const prevState = g.state;
  V.step(g, [V.aiInput(g, -1), V.aiInput(g, 1)], dt);
  for (const e of g.events) counts[e.type] = (counts[e.type] || 0) + 1;
  for (const e of g.events) if (e.type === 'serve') {
    const s = g.players.find((p) => p.side === e.side && p.role === g.ball.lastRole);
    servers.push((e.side < 0 ? 'L' : 'R') + ':' + V.ROLES[s.role].key);
  }
  ticks++;
}
console.log('state', g.state, 'score', g.score, 'time(s)', (ticks / 60).toFixed(0));
console.log(counts);
console.log('serve order', servers.slice(0, 20).join(' '));
