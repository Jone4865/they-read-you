'use strict';
/* How long one match takes, from "My back is turned" to the last result. The real host runs on a pretend clock. */
const R = require('./rules.js'), Room = require('./room.js'), T = Room.TIME;
function play(scoutMs, pickMs, offerMs, look) {
  let now = 0, job = null, end = 0;
  const clock = { set(f, ms) { job = { at: now + ms, f }; return job; }, clear() { job = null; } };
  const step = to => { while (job && job.at <= to) { const j = job; now = j.at; job = null; j.f(); } now = to; };
  const room = Room.createLocalRoom(), send = m => room.send(m, 'host'); let seed = 7, todo = null;
  room.subscribe(m => {
    if (m.type === 'scout') todo = { at: now + scoutMs, msg: { type: 'pick', n: m.n, lane: m.n % 3 } };
    if (m.type === 'offer') todo = { at: now + offerMs, msg: { type: 'peek', round: m.round, look } };
    if (m.type === 'open') todo = { at: now + pickMs, msg: { type: 'pick', round: m.round, lane: m.round % 3 } };
    if (m.type === 'end') end = now;
  }, 'fan');
  Room.createHost(room, () => [seed++, seed], clock); send({ type: 'restart' });
  while (!end) { if (todo && (!job || todo.at <= job.at)) { const t = todo; todo = null; step(t.at); send(t.msg); } else step(job.at); }
  return Math.round(end / 100) / 10;
}
const table = () => ({
  quick: { scoutMs: 500, pickMs: 500, seconds: play(500, 500, 500, false) },
  slow: { scoutMs: 3000, pickMs: 2900, seconds: play(3000, 2900, 3900, true) },
  report: T.HOME / 1000
});
module.exports = { table };
if (require.main === module) {
  const f = __dirname + '/results.json', old = JSON.parse(require('fs').readFileSync(f)); old.time = table();
  require('fs').writeFileSync(f, JSON.stringify(old, null, 1)); console.log(old.time);
}
