'use strict';
const { BOTS, BAITER, INSIDER, measure } = require('./bots.js');
const R = require('./rules.js');
const PLAYERS = 20000, SEED = 20261224;
const rows = [...BOTS, BAITER, INSIDER].map(b => measure(b, b.id === 'insider' ? 5000 : PLAYERS, SEED));
/* what the report tells a die roller, counted with the same function the screen uses:
   a habit in big type after the match, the same after a rematch, and "Still there" after a rematch */
const die = R.rng(SEED), later = R.rng(SEED + 1), rest = R.rng(SEED + 2), CARDS = 20000;
let named = 0, still = 0, again2 = 0;
for (let n = 0; n < CARDS; n++) {
  const m = R.createMatch({ seed: n + 1 }), roll = () => Math.floor(die() * 3);
  while (m.scouting) m.see(roll());
  while (!m.over) m.pick(roll());
  const card = R.evidence(m.history);
  if (R.note(card, R.result(m.log)).habit) named++;
  const dice = card.clear ? later : rest;
  const again = R.createMatch({ seed: n + 1 + CARDS, scout: 0, prior: m.history });
  while (!again.over) again.pick(Math.floor(dice() * 3));
  const back = R.compare(m.history, again.history, card.clear ? card.items[0] : null); /* no clear habit, so the rematch has nothing to look for */
  if (back && back.verdict === 'still') still++;
  if (R.note(R.evidence(again.history), R.result(again.log), back).habit) again2++;
}
const card = { matches: CARDS, named: named / CARDS, still: still / CARDS, rematch: again2 / CARDS };
console.log('die roller told in big type it has a habit:', (100 * card.named).toFixed(1) + '%  (bar ' + R.CLEAR + '), and "Still there" after a rematch:', (100 * card.still).toFixed(1) + '%, any habit in big type after a rematch:', (100 * card.rematch).toFixed(1) + '%');
require('fs').writeFileSync(__dirname + '/results.json', JSON.stringify({ seed: SEED, scout: R.SCOUT, rounds: R.ROUNDS, rows, card, time: require('./time.js').table() }, null, 1));
const pc = v => (100 * v).toFixed(1) + '%';
for (const r of rows) console.log(r.id.padEnd(11), 'players', r.players, '| pick nine:', pc(r.nine), '| read in the match, then in a rematch:', r.hit.map(pc).join(' '), '| most-used guess:', r.naive.map(pc).join(' '),
  '| two averaged:', pc(r.pair), '| kinds of reasons in a match:', r.reasons.toFixed(2),
  '| one counter alone:', Object.entries(r.alone).map(([k, v]) => k + ' ' + pc(v)).join(', '),
  '| match, pattern calls', pc(r.pattern.hit), 'x' + r.pattern.perMatch.toFixed(1), 'guesses', pc(r.guess.hit), 'x' + r.guess.perMatch.toFixed(1));
