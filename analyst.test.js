'use strict';
/* The place for a second analyst, the bench, and the referee. The analysts in here are dummies: some break a rule on purpose. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const R = require('./rules.js'), Room = require('./room.js'), Referee = require('./referee.js'), Bench = require('./bench.js'), { BOTS } = require('./bots.js');
const source = fs.readFileSync(path.join(__dirname, 'analyst.js'), 'utf8');
const wrap = (body, before = '') => `var Analyst = (function () { 'use strict'; ${before} return { madeWith: '', date: '', person: '', call: function (picks, random) { ${body} } }; })();`;
const ALL = 'var seen = picks.map(function (p, i) { return i; });';
const PLAIN = wrap(ALL + ' return { call: 0, when: "", seen: seen };');
const rules = src => Referee.check(src).map(b => b[0]);

test('a dummy that keeps the rules is let through', () => {
  assert.deepEqual(Referee.check(PLAIN), []);
  assert.deepEqual(Referee.check(wrap(ALL + ' return { call: Math.floor(random() * 3), when: "", seen: seen };')), []); /* the dice it was given are fine */
});
test('caught: one that remembers matches and answers with a pick that was not made yet', () => {
  const peeker = wrap(`${ALL} var key = picks.map(function (p) { return p.lane; }).join('');
    for (var i = 16; i < key.length; i++) ahead[key.slice(0, i)] = +key[i];
    return { call: key in ahead ? ahead[key] : 0, when: '', seen: seen };`, 'var ahead = {};');
  assert.deepEqual(rules(peeker), ['looks at picks that were not made']);
});
test('caught: one that hands in an answer it can still change after the pick', () => {
  assert.deepEqual(rules(wrap(ALL + ' return { get call() { return 0; }, when: "", seen: seen };')), ['answer']);
});
test('caught: one that changes the picks it was given, or something else in secret', () => {
  assert.ok(rules(wrap(ALL + ' picks[0].lane = 0; return { call: 0, when: "", seen: seen };')).includes('changes what it was given'));
  assert.ok(rules(wrap(ALL + ' picks.pop(); return { call: 0, when: "", seen: seen.slice(0, -1) };')).includes('changes what it was given'));
  assert.deepEqual(rules(wrap(ALL + ' Math.floor = function () { return 0; }; return { call: 0, when: "", seen: seen };')), ['changes things in secret']);
  assert.deepEqual(rules('var helper = 1; ' + PLAIN), ['changes things in secret']);
});
test('caught: one that never answers', () => {
  assert.deepEqual(rules(wrap(ALL + ' for (;;) { if (picks.length < 0) break; } return { call: 0, when: "", seen: seen };')), ['too slow']);
});
test('caught: one that looks up the virtual fans, the page or the clock', () => {
  for (const x of ['var b = require("./bots.js");', 'var d = document.querySelector("#picks .on");', 'var t = Date.now();', 'var m = Math.random();', 'var f = picks.map.constructor("return this")();'])
    assert.ok(rules(wrap(x + ALL + ' return { call: 0, when: "", seen: seen };')).includes('reaches outside'), x);
  assert.deepEqual(rules('/* never use require or Date */ ' + PLAIN), []); /* words in a comment are only words */
});
test('caught: one that makes up its numbers', () => {
  assert.deepEqual(rules(wrap('return { call: 0, when: "", seen: [0, 1, 99] };')), ['answer']);
  assert.deepEqual(rules(wrap('return { call: 0, when: "", seen: [1, 1, 1] };')), ['answer']);
  assert.deepEqual(rules(wrap('return { call: 0, when: "After TOP 9 of 9 times", seen: [1] };')), ['answer']);
  assert.deepEqual(rules(wrap('return { call: 4, when: "", seen: [] };')), ['answer']);
});
test('the game counts and writes the reason itself', () => {
  const h = [0, 1, 0, 2, 0, 0].map(pick => ({ pick, read: null }));
  assert.deepEqual(R.answer({ call: 0, when: 'After a change', seen: [2, 4, 5, 1] }, h), { call: 0, k: 3, n: 4, kind: 'pattern', why: 'After a change, ~went TOP 3 of 4 times.' });
  assert.equal(R.answer({ call: 2, when: 'After a change', seen: [3, 4] }, h).why, 'Hunch: after a change, ~went BOT once.');
  assert.equal(R.answer({ call: 2, when: 'After a change', seen: [] }, h).why, 'Hunch: nothing counted for this one yet.');
});

/* ---------- in the game ---------- */
const T = Room.TIME;
function booth(rival) {
  let now = 0, n = 0, seed = 40; const jobs = new Map(), room = Room.createLocalRoom(), big = [], fan = [], send = m => room.send(m, 'host');
  const run = ms => { const end = now + ms; for (;;) { const [id, j] = [...jobs].sort((a, b) => a[1].at - b[1].at)[0] || []; if (!j || j.at > end) break; now = j.at; jobs.delete(id); j.f(); } now = end; };
  room.subscribe(m => big.push(m), 'big'); room.subscribe(m => fan.push(m), 'fan');
  const host = Room.createHost(room, () => [++seed, seed + 100], { set(f, ms) { jobs.set(++n, { at: now + ms, f }); return n; }, clear(id) { jobs.delete(id); } }, rival);
  const last = (list, type) => list.filter(m => m.type === type).pop();
  const match = (again, by, lanes = [2, 2, 1, 2, 0, 2, 2, 1]) => { send({ type: 'restart', again, by }); run(T.BREATH);
    if (!again) { [0, 2, 1, 2, 2, 0, 1, 2].forEach((lane, i) => { send({ type: 'pick', n: i + 1, lane }); run(T.LOOK); }); run(T.HALF + T.NINE); }
    for (const lane of lanes) { const round = last(fan, 'sealed').round; run(T.LEAD); if (host.phase === 'offer') send({ type: 'peek', round, look: false }); if (lane === null) run(T.PICK); else send({ type: 'pick', round, lane }); run(T.HOLD); run(T.SHOW); if (host.phase === 'pause') send({ type: 'go' }); }
    return last(fan, 'end'); };
  return { big, fan, match, send, run, last };
}
const dummy = R.rival({ madeWith: 'WebStorm', call: picks => ({ call: 0, when: '', seen: picks.map((p, i) => i) }) });

test('while analyst.js is empty the game knows of no second analyst', () => {
  const box = Referee.open(source);
  if (box.empty) { assert.equal(R.rival(box.analyst), null); assert.equal(R.rival(undefined), null); assert.deepEqual(Bench.read().finals, []); }
  else { assert.deepEqual(Referee.check(source), []); assert.ok(R.rival(box.analyst).call); }
  const b = booth(null); b.match(false); assert.equal(b.match(true, 'second').by, 'house'); /* asking for one that is not there changes nothing */
});
test('it says "built in WebStorm" only when the file says so', () => {
  const call = () => 0;
  assert.equal(R.rival({ madeWith: 'WebStorm, JetBrains Air, Junie', call }).who, 'the analyst built in WebStorm');
  assert.equal(R.rival({ madeWith: 'Junie CLI', call }).who, 'the analyst built with Junie'); assert.equal(R.rival({ madeWith: '', call }).who, 'a second analyst'); assert.equal(R.rival({ call }).who, 'a second analyst'); assert.equal(R.rival({ madeWith: 'WebStorm', call: null }), null);
});
test('the first match is always read by the first analyst, the second one by whoever was chosen', () => {
  const b = booth(dummy);
  const one = b.match(false, 'second'); assert.equal(one.by, 'house'); assert.ok(one.log.every(r => r.by === 'house')); assert.equal(one.before, null);
  const two = b.match(true, 'second'); assert.equal(two.by, 'second'); assert.equal(two.before, 'house'); assert.ok(two.log.every(r => r.by === 'second' && r.call === 0));
  assert.match(two.log[0].why, /^~went TOP \d+ of 16 times\.$/); assert.equal(b.last(b.big, 'start').by, 'second');
  const three = b.match(true, 'house'); assert.equal(three.by, 'house'); assert.equal(three.before, 'second');
  assert.equal(b.match(false, 'second').by, 'house'); /* the next fan starts from the beginning */
});
test('its call is sealed and kept from the fan like any other, and its numbers are shown win or lose', () => {
  const b = booth(dummy); b.match(false); const from = b.fan.length, two = b.match(true, 'second', [1, 2, 1, 2, 1, 2, 1, 2]);
  assert.equal(two.result.read, 0); assert.equal(two.result.counted, 8); assert.ok(two.first.counted); /* never right, and that is what the report gets */
  let picked = false;
  b.fan.slice(from).forEach(m => { if (m.type === 'sealed') picked = false; if (m.type === 'locked') picked = true; if (!picked && m.type !== 'end') for (const k of ['call', 'why', 'text', 'kind', 'k', 'n']) assert.equal(k in m, false, m.type + ' ' + k); });
  two.log.forEach(r => assert.equal(R.sha256(r.text), r.hash));
});
test('if it breaks down in a match, the first analyst steps in and the log says so', () => {
  let n = 0; const b = booth({ who: 'x', call: picks => { if (++n % 2) throw new Error('oops'); return { call: 1, when: 'At first', seen: [0] }; } });
  b.match(false); const two = b.match(true, 'second'); assert.equal(two.log.length, 8);
  assert.deepEqual([...new Set(two.log.map(r => r.by))].sort(), ['house', 'second']);
});
test('after a pick nobody made, its next call is a die roll and says so', () => {
  const b = booth(dummy); b.match(false); const two = b.match(true, 'second', [null, 1, 1, 1, 1, 1, 1, 1]);
  assert.match(two.log[1].why, /^Hunch: a die roll/); assert.doesNotMatch(two.log[2].why, /die roll/);
});

/* ---------- the bench ---------- */
test('both analysts meet the same fans, and the same analyst twice gives the same count', () => {
  const same = Bench.duel(BOTS[3], 60, 5, null), dumb = Bench.duel(BOTS[3], 60, 5, dummy.call);
  assert.equal(same.house, dumb.house); assert.equal(same.second, null); assert.equal(dumb.calls, 480); assert.ok(dumb.second < dumb.house); /* always TOP, against a fan who lives in BOT */
  assert.deepEqual(Bench.duel(BOTS[3], 60, 5, dummy.call), dumb);
});
test('the fans of the test are not the fans of the practice', () => {
  const kept = require('./bench-players.js'), known = [...BOTS.map(b => b.id), 'baiter', 'insider'];
  assert.ok(kept.length >= 5); kept.forEach(b => assert.equal(known.includes(b.id), false));
  const bench = fs.readFileSync(path.join(__dirname, 'bench.js'), 'utf8'); assert.match(bench, /test \? require\('\.\/bench-players\.js'\)/);
});
test('every run of the test is numbered, and a changed or missing one is noticed', () => {
  const log = { rounds: [], finals: [] }; for (let i = 0; i < 3; i++) Bench.record(log.finals, { analyst: 'x' + i, house: 5, second: i, calls: 9 }); log.seal = Bench.seal(log);
  assert.deepEqual(log.finals.map(f => f.run), [1, 2, 3]); assert.ok(Bench.intact(log));
  const cut = JSON.parse(JSON.stringify(log)); cut.finals.splice(1, 1); assert.equal(Bench.intact(cut), false);
  const bent = JSON.parse(JSON.stringify(log)); bent.finals[0].second = 99; assert.equal(Bench.intact(bent), false);
  const last = JSON.parse(JSON.stringify(log)); last.finals[2].second = 99; assert.equal(Bench.intact(last), false); last.finals.pop(); assert.equal(Bench.intact(last), false);
  assert.ok(Bench.intact(Bench.read()));
});
test('practice stops by itself: after eight rounds, or three that did not beat the best. Broken rounds count too', () => {
  const run = list => { const log = { rounds: [], finals: [] }; list.forEach(x => Bench.record(log.rounds, x === 'broken' ? { broken: ['answer'], note: '' } : { second: x, house: 5, calls: 9, note: '' })); return Bench.done(log); };
  assert.equal(run([]), ''); assert.equal(run([1, 2, 3, 4]), ''); assert.equal(run([1, 4, 3, 2]), ''); assert.match(run([1, 4, 3, 2, 4]), /did not beat round 2/); assert.match(run([1, 2, 3, 4, 5, 6, 7, 8]), /used up/); assert.match(run(Array(8).fill('broken')), /used up/);
});
test('the table in JETBRAINS-LOG.md is the one the bench wrote, failed rounds included', () => {
  const log = { rounds: [], finals: [] }; Bench.record(log.rounds, { broken: ['too slow'], note: 'first try' }); Bench.record(log.rounds, { second: 40, house: 50, calls: 100, note: 'a | b' });
  assert.match(Bench.diary(log), /Practice 1 \| first try \| not measured: too slow/); assert.match(Bench.diary(log), /Practice 2 \| a   b \| 50 of 100 \(50\.0%\) \| 40 of 100 \(40\.0%\)/);
  const page = fs.readFileSync(path.join(__dirname, 'JETBRAINS-LOG.md'), 'utf8'); assert.ok(page.includes('<!-- rounds -->\n' + Bench.diary(Bench.read()) + '\n<!-- end of rounds -->'));
});
test('a candidate is another one only if it behaves differently, not if it is only written differently', () => {
  const does = n => Bench.behaviour(fs.readFileSync(Bench.kept(n), 'utf8')), five = does(5);
  assert.equal(Bench.apart(five, does(8)), 0); assert.ok(Bench.apart(five, does(6)) >= Bench.APART);
  const { a, b } = Bench.pair(Bench.read()); assert.equal(a.run, 5); assert.notEqual(b.run, 8);
});
test('the second batch has its own log, folder and dice, and leaves the first one alone', () => {
  const one = Bench.SETS.first, two = Bench.SETS.second;
  for (const k of ['log', 'rounds', 'seed']) assert.notEqual(one[k], two[k]); assert.equal(one.seed, 20270112);
  const log = Bench.read(two.log); assert.ok(Bench.intact(log));
  if (log.rounds.length) assert.ok(fs.readFileSync(path.join(__dirname, 'JETBRAINS-LOG.md'), 'utf8').includes(two.marks[0] + '\n' + Bench.diary(log) + '\n' + two.marks[1]));
});
test('a reason may name the lanes it looked for', () => {
  const named = "var seen = []; picks.forEach(function (p, i) { if (i > 2 && picks[i - 1].lane === 2) seen.push(i); }); return { call: 2, when: 'After BOT, MID, BOT', seen: seen };";
  assert.deepEqual(rules(wrap(named)).filter(x => x !== 'counts only what fits'), []);
  assert.equal(R.answer({ call: 2, when: 'After BOT, MID, BOT', seen: [0] }, [{ pick: 2 }]).why, 'Hunch: after BOT, MID, BOT, ~went BOT once.');
});
test('cheat: counts only the picks that fit, so that the reason sounds better than it is', () => {
  const cheat = "var seen = []; picks.forEach(function (p, i) { if (p.lane === 2) seen.push(i); }); return { call: 2, when: 'Most of the time', seen: seen };";
  assert.deepEqual(rules(wrap(cheat)), ['counts only what fits']);
  assert.deepEqual(rules(wrap(cheat.replace("'Most of the time'", "''"))), ['answer']); /* without a situation every pick counts */
  assert.deepEqual(rules(wrap("var last = picks[picks.length - 1].lane, seen = []; picks.forEach(function (p, i) { if (i && picks[i - 1].lane === last) seen.push(i); }); return { call: last, when: 'After the same lane as now', seen: seen };")), []);
});
test('a busy computer does not make an honest analyst slow, and a second try gets the same dice', () => {
  const box = Referee.open("var stops = 0; var Analyst = { call: function (p, random) { var a = random(); if (p.length === 1 && a > .5 && stops++ < 1) { for (;;) {} } return a; } };");
  const one = R.rng(5), two = R.rng(5); let i = 0; while (i++ < 6) assert.equal(box.call([1, 2], one), two()); /* the dice go on where they were */
  const stuck = box.call([1], R.rng(3)); assert.equal(stuck, R.rng(3)());
});
test('labels do not make it another analyst', () => {
  const f = p => `var Analyst = { madeWith: '', date: '', person: '${p}', call: null };`;
  assert.equal(Bench.code(f('')), Bench.code(f('I chose B, the reason is easier to follow'))); assert.notEqual(Bench.code(f('')), Bench.code(f('') + ' '));
});
test('a loss is called a loss, and a small difference is not called a win', () => {
  assert.match(Bench.verdict({ house: 100, second: 60, swing: 10 }), /^The first analyst read more: 40 picks\. Write it down/);
  assert.match(Bench.verdict({ house: 100, second: 105, swing: 10 }), /^No clear difference/); assert.match(Bench.verdict({ house: 100, second: 140, swing: 10 }), /^The second analyst read more/);
});
