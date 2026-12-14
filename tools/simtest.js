// CPU 대 CPU로 엔진을 돌려 랠리·득점·로테이션이 제대로 되는지 확인
const V = require('../public/game.js');
let total = {}, games = 0, secs = 0, why = {};
for (let n = 0; n < 5; n++) {
  const g = V.createGame();
  let ticks = 0;
  while (g.state !== 'over' && ticks < 60 * 60 * 30) {
    V.step(g, [V.aiInput(g, -1), V.aiInput(g, 1)], 1 / 60);
    for (const e of g.events) {
      const key = e[0] + (e[3] && e[0] !== 'point' ? ':' + e[3] : '');
      total[key] = (total[key] || 0) + 1;
      if (e[0] === 'point') why[e[3]] = (why[e[3]] || 0) + 1;
    }
    ticks++;
  }
  games++; secs += ticks / 60;
  console.log('game', n, g.state, g.score.join(':'), (ticks / 60).toFixed(0) + 's');
}
console.log(total);
console.log('득점 사유', why);
