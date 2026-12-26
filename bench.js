'use strict';
/* The first analyst against the one in analyst.js, on the same virtual fans.
     node bench.js "what changed"   one round of practice, on the fans in bots.js. Says NEXT or STOP at the end
     node bench.js --use 3          puts the version from round 3 back into analyst.js
     node bench.js --test           the test, on fans kept aside in bench-players.js. Only after a person has decided
     node bench.js --second ...      the same three commands for the second batch: its own log (bench-log-2.json), its own folder
                                    (bench-rounds-2) and new dice for the test. The first batch stays as it was.
                                    Practice in it stops when two versions that behave differently have been measured, or after eight rounds.
                                    `person` has to be empty while practising, so that the decision after it is a new one.
   Every round and every test run is numbered and kept in bench-log.json, the bad ones too. The versions are in bench-rounds.
   Each fan plays a first match against the first analyst. The rematch is then played twice from that same moment with the same dice,
   once per analyst, because the game offers the second analyst from the second match on. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const R = require('./rules.js'), { BOTS, BAITER } = require('./bots.js'), Referee = require('./referee.js');
const DIR = __dirname, DIARY = path.join(DIR, 'JETBRAINS-LOG.md'), PLAYERS = 1000;
/* the two batches of rounds. seed is for the dice of the test. marks are where the table goes in JETBRAINS-LOG.md */
const SETS = {
  first: { log: path.join(DIR, 'bench-log.json'), rounds: path.join(DIR, 'bench-rounds'), seed: 20270112, marks: ['<!-- rounds -->', '<!-- end of rounds -->'] },
  second: { second: true, log: path.join(DIR, 'bench-log-2.json'), rounds: path.join(DIR, 'bench-rounds-2'), seed: 20270419, marks: ['<!-- rounds, second batch -->', '<!-- end of rounds, second batch -->'] }
};
const LOG = SETS.first.log;
/* two versions are different only if the same picks get another call or another sentence this often */
const APART = .1;
const MOST = 8, FLAT = 3; /* practice stops after eight rounds, or after three in a row that did not beat the best one */
const mix = (seed, p, n) => (Math.imul(seed ^ (p * 7919 + n), 2654435761) ^ (p << 7)) >>> 0;

/* call: how to ask the second analyst, or null to measure the first one alone */
function duel(bot, players, seed, call) {
  let house = 0, second = 0, sum = 0, sq = 0;
  for (let p = 0; p < players; p++) {
    const r = R.rng(mix(seed, p, 1)), dice = R.rng(mix(seed, p, 2)), h = []; let told = null;
    while (h.length < R.SCOUT) h.push({ pick: bot.pick(h, r), read: null });
    while (h.length < R.SCOUT + R.ROUNDS) { const g = R.predict(h, dice, false, told), pick = bot.pick(h, r); told = g.from; h.push({ pick, read: g.call === pick }); }
    const rematch = ask => { const fan = R.rng(mix(seed, p, 3)), own = R.rng(mix(seed, p, 4)), past = h.slice(); let hits = 0;
      for (let i = 0; i < R.ROUNDS; i++) { const c = ask(past, own), pick = bot.pick(past, fan); if (c === pick) hits++; past.push({ pick, read: c === pick }); } return hits; };
    const a = rematch((past, own) => R.predict(past, own).call); house += a;
    if (call) { const b = rematch((past, own) => R.ask({ call }, past, own).call); second += b; sum += b - a; sq += (b - a) ** 2; }
  }
  /* how far the difference swings by luck alone, from the differences fan by fan (two standard errors) */
  const swing = call ? 2 * Math.sqrt(Math.max(0, sq - sum * sum / players) * players / Math.max(1, players - 1)) : 0;
  return { id: bot.id, name: bot.name, calls: players * R.ROUNDS, house, second: call ? second : null, swing: Math.round(swing) };
}
const total = rows => { const add = k => rows.reduce((a, r) => a + r[k], 0); return { calls: add('calls'), house: add('house'), second: rows[0].second === null ? null : add('second'), swing: Math.round(Math.sqrt(rows.reduce((a, r) => a + r.swing ** 2, 0))) }; };

/* the log: every round of practice and every run of the test, in order. Each entry carries the fingerprint of the one before it,
   so a round that was changed or taken out later is noticed */
const print = x => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
const code = src => print(src.replace(/(madeWith|date|person): *('[^'\n]*'|"[^"\n]*")/g, "$1: ''")); /* the labels are not part of the analyst */
const read = (file = LOG) => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { rounds: [], finals: [] };
const seal = log => print(JSON.stringify([log.rounds, log.finals])); /* over everything, so the last entry is covered too */
const write = (log, file = LOG) => { log.seal = seal(log); fs.writeFileSync(file, JSON.stringify(log, null, 1) + '\n'); };
const chain = list => list.every((f, i) => f.run === i + 1 && f.before === (i ? print(JSON.stringify(list[i - 1])) : ''));
const intact = log => chain(log.rounds) && chain(log.finals) && (!log.rounds.length && !log.finals.length && !log.seal || log.seal === seal(log));
function record(list, entry) { list.push(Object.assign({ run: list.length + 1 }, entry, { before: list.length ? print(JSON.stringify(list[list.length - 1])) : '' })); return list; }
const scored = log => log.rounds.filter(r => !r.broken), best = log => scored(log).reduce((a, r) => (!a || r.second > a.second ? r : a), null);
/* what a version does, not how it is written: the call and the sentence it gives on the same histories with the same dice */
function cases() {
  const list = Referee.pasts(20270102, 500);
  for (let i = 0; i < 500; i++) { const bot = BOTS[i % BOTS.length], r = R.rng(9000 + i), h = [], n = 16 + i % 25; while (h.length < n) h.push({ pick: bot.pick(h, r), read: h.length < 8 ? null : r() < .4 }); list.push(h); }
  return list;
}
function behaviour(source) {
  const call = Referee.open(source).call;
  return cases().map((h, i) => { try { const a = R.answer(call(Object.freeze(R.asked(h).map(Object.freeze)), R.rng(i)), h); return a.call + '|' + a.why; } catch (e) { return 'breaks down'; } });
}
const apart = (a, b) => a.filter((x, i) => x !== b[i]).length / a.length;
const kept = (n, set = SETS.first) => path.join(set.rounds, String(n).padStart(2, '0') + '.js');
/* the best version, and the best one that behaves differently from it (null if there is none) */
function pair(log, set = SETS.first) {
  const list = scored(log).slice().sort((a, b) => b.second - a.second), seen = new Map();
  const of_ = r => { if (!seen.has(r.run)) seen.set(r.run, behaviour(fs.readFileSync(kept(r.run, set), 'utf8'))); return seen.get(r.run); };
  const a = list[0] || null, b = list.slice(1).find(r => r.analyst !== a.analyst && apart(of_(a), of_(r)) >= APART) || null;
  return { a, b, apart: b ? apart(of_(a), of_(b)) : 0 };
}
/* go on, or stop and let a person choose */
function done(log, set = SETS.first) {
  const list = scored(log), top = best(log);
  if (set.second) return log.rounds.length >= MOST ? 'the ' + MOST + ' rounds are used up' : list.length > 1 && pair(log, set).b ? 'two versions that behave differently have been measured' : '';
  if (log.rounds.length >= MOST) return 'the ' + MOST + ' rounds are used up';
  if (top && list.length - 1 - list.indexOf(top) >= FLAT) return FLAT + ' rounds in a row did not beat round ' + top.run;
  return '';
}
/* the rounds as a table in JETBRAINS-LOG.md, written by this program and not by hand */
function diary(log) {
  const cell = t => String(t).replace(/[|\n]/g, ' '), share = (k, n) => num(k) + ' of ' + num(n) + ' (' + (100 * k / n).toFixed(1) + '%)';
  const row = (name, r, what) => '| ' + [name, cell(what), r.broken ? 'not measured: ' + cell(r.broken.join(', ')) : share(r.house, r.calls), r.broken ? '' : share(r.second, r.calls)].join(' | ') + ' |';
  if (!log.rounds.length && !log.finals.length) return 'No round yet.';
  return ['| Round | What changed | First analyst | Second analyst |', '|---|---|---|---|', ...log.rounds.map(r => row('Practice ' + r.run, r, r.note)), ...log.finals.map(r => row('**Test ' + r.run + '**', r, 'fans kept aside'))].join('\n');
}
function keep(log, set) {
  write(log, set.log); if (!fs.existsSync(DIARY)) return;
  let s = fs.readFileSync(DIARY, 'utf8'); const [a, z] = set.marks;
  if (set.second && !s.includes(a)) s = s.replace(/\n*$/, '\n') + '\n## The second batch of rounds\n\nThe rounds and the test further up stay as they were. These are kept in `bench-log-2.json`, and their test has new dice. The changes to the bench for this batch and the task in `.junie/reason-task.md` were written with Claude Code, outside JetBrains tools. The bench writes this table itself.\n\n' + a + '\n' + z + '\n';
  const i = s.indexOf(a), j = s.indexOf(z);
  if (i >= 0 && j > i) fs.writeFileSync(DIARY, s.slice(0, i + a.length) + '\n' + diary(log) + '\n' + s.slice(j));
}

const num = n => n.toLocaleString('en-US'), of = (k, n) => (num(k) + ' of ' + num(n)).padStart(15) + ' (' + (100 * k / n).toFixed(1) + '%)';
function table(rows) {
  const t = total(rows), both = t.second !== null;
  console.log(''.padEnd(26) + 'first analyst'.padStart(23) + (both ? 'second analyst'.padStart(25) + '   difference' : ''));
  for (const r of [...rows, Object.assign({ name: 'All of them' }, t)]) console.log(r.name.padEnd(26) + of(r.house, r.calls).padStart(23) + (both ? of(r.second, r.calls).padStart(25) + '   ' + (r.second >= r.house ? '+' : '-') + num(Math.abs(r.second - r.house)) + ', luck alone swings about ' + num(r.swing) : ''));
  return t;
}
function verdict(t) {
  const d = t.second - t.house;
  return Math.abs(d) <= t.swing ? 'No clear difference. ' + num(Math.abs(d)) + ' picks ' + (d < 0 ? 'fewer' : 'more') + ' is within what luck does.'
    : d > 0 ? 'The second analyst read more: ' + num(d) + ' picks.' : 'The first analyst read more: ' + num(-d) + ' picks. Write it down as it is.';
}
/* the same three rematches for every version, with a mark under every pick the reason counted */
function show(call) {
  for (const [i, bot] of [BOTS[3], BOTS[2], BOTS[0]].entries()) {
    const r = R.rng(500 + i), h = []; while (h.length < 16) h.push({ pick: bot.pick(h, r), read: h.length < 8 ? null : r() < .4 });
    const raw = call(Object.freeze(R.asked(h).map(Object.freeze)), R.rng(1)), a = R.answer(raw, h), seen = Array.from(raw.seen);
    console.log('  Next push ' + R.LANES[a.call] + '. ' + R.say(a.why));
    console.log('    ' + h.map(x => R.LANES[x.pick]).join(' ')); console.log('    ' + h.map((x, j) => (seen.includes(j) ? (x.pick === a.call ? ' ^ ' : ' o ') : '   ')).join(' '));
  }
}
/* two versions side by side. Which one plays is a person's decision */
function choice(log, set) {
  const { a, b, apart: far } = pair(log, set);
  if (!a) { console.log('No version was measured, so there is nothing to choose.'); return; }
  console.log('\nFOR THE PERSON. Which one should play against the fans? The number matters, and so does whether a crowd gets the reason.');
  console.log('^ was counted and went where the call says. o was counted and went somewhere else.');
  [['A', a], ['B', b]].forEach(([name, r]) => { if (!r) return; console.log('\n' + name + '. Round ' + r.run + ': ' + of(r.second, r.calls).trim() + '. ' + r.note); show(Referee.open(fs.readFileSync(kept(r.run, set), 'utf8')).call); });
  console.log(b ? '\nOn 1,000 histories, A and B differ in the call or the sentence on ' + num(Math.round(far * 1000)) + '.' : '\nThere is only A: no other measured version behaves differently enough to be a second choice.');
}

function main(argv) {
  const set = argv.includes('--second') ? SETS.second : SETS.first, args = argv.filter(a => a !== '--second');
  const file = path.join(DIR, 'analyst.js'), test = args.includes('--test'), started = Date.now(), log = read(set.log);
  if (!intact(log)) { console.log(path.basename(set.log) + ' was changed by hand. Bring back the last version from Git first.'); return 1; }
  if (args[0] === '--use') {
    if (!log.rounds.some(r => r.run === +args[1] && !r.broken)) { console.log('There is no measured round ' + args[1] + '.'); return 1; }
    fs.writeFileSync(file, fs.readFileSync(kept(+args[1], set), 'utf8')); console.log('analyst.js is the version from round ' + args[1] + ' again.'); return 0;
  }
  const source = fs.readFileSync(file, 'utf8'), broken = Referee.check(source), empty = broken.some(b => b[0] === 'empty'), note = args.find(a => !a.startsWith('--')) || 'no note';
  if (empty && test) { console.log('analyst.js is still empty, so there is nothing to test. No run was counted.'); return 1; }
  if (!empty && !test && done(log, set)) { console.log('STOP. Practice is over: ' + done(log, set) + '.'); choice(log, set); return 1; }
  const refuse = list => { /* no number, and that is written down too */
    console.log('Not measured. analyst.js breaks the rules:'); list.forEach(([rule, what]) => console.log('  - ' + rule + ': ' + what));
    record(test ? log.finals : log.rounds, { at: new Date().toISOString(), analyst: code(source), note, broken: list.map(b => b[0]) }); keep(log, set);
    if (test) console.log('\nKept as run ' + log.finals.length + ' of the test.');
    else if (done(log, set)) { console.log('\nSTOP. Practice is over: ' + done(log, set) + '.'); choice(log, set); } else console.log('\nNEXT: fix this and run it again.');
    return 1;
  };
  if (test && !done(log, set)) { console.log('No run was counted. Practice is not over yet: node bench.js ' + (set.second ? '--second ' : '') + '"what changed"'); return 1; }
  if (test && !scored(log).some(r => r.analyst === code(source))) { console.log('No run was counted. This version of analyst.js was never measured in practice. Put one back with node bench.js ' + (set.second ? '--second ' : '') + '--use N.'); return 1; }
  if (!empty && broken.length) return refuse(broken);
  const box = empty ? null : Referee.open(source), call = box && box.call;
  if (set.second && !test && box && String(box.analyst.person || '').trim()) { console.log('No run was counted. In the second batch `person` in analyst.js has to be empty while practising. A person decides after STOP.'); return 1; }
  if (test && !(box.analyst.person.trim() && box.analyst.madeWith.trim())) { console.log('No run was counted. A person has to decide first: `person` and `madeWith` in analyst.js are empty.'); return 1; }
  console.log(empty ? 'analyst.js is still empty. Only the first analyst is measured.\n' : 'Rules: nothing broken.\n');
  const fans = test ? require('./bench-players.js') : [...BOTS, BAITER];
  console.log(test ? 'TEST, run ' + (log.finals.length + 1) + '. Fans kept aside.' : empty ? 'These are the practice fans.' : 'PRACTICE, round ' + (log.rounds.length + 1) + ' of ' + MOST + ' at most. These fans are for tuning, so this is not a result to report.');
  console.log('Picks read in the rematch. ' + num(PLAYERS) + ' virtual fans per row, ' + R.ROUNDS + ' calls each. Chance is 33.3%.\n');
  let rows; try { rows = fans.map(b => duel(b, PLAYERS, test ? set.seed : 20261224, call)); } catch (e) { return refuse([Referee.why(e)]); }
  const t = table(rows), at = new Date().toISOString();
  if (call) console.log('\n' + verdict(t));
  if (test) {
    const same = log.finals.find(f => f.analyst === code(source));
    record(log.finals, Object.assign({ at, analyst: code(source), rounds: log.rounds.length }, t, { rows })); keep(log, set);
    console.log('Kept as run ' + log.finals.length + ' of the test.' + (same ? ' The code is the same as in run ' + same.run + '.' : '') + ' Every run is reported, not the best one.');
  } else if (call) {
    record(log.rounds, Object.assign({ at, analyst: code(source), note }, t)); fs.mkdirSync(set.rounds, { recursive: true }); fs.writeFileSync(kept(log.rounds.length, set), source); keep(log, set);
    const end = done(log, set), top = best(log);
    if (end) { console.log('\nSTOP. Practice is over: ' + end + '.'); choice(log, set); } else console.log('\nNEXT: best so far is round ' + top.run + ' with ' + num(top.second) + '. Change one thing and run it again.');
  }
  console.log('\n' + ((Date.now() - started) / 1000).toFixed(0) + ' seconds');
  return 0;
}
module.exports = { duel, total, record, intact, seal, read, write, verdict, print, code, done, diary, main, MOST, SETS, APART, behaviour, apart, pair, kept };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
