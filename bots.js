/* Virtual opponents made up by us, and the measuring loop. They are not data about real people. */
(function (root) {
'use strict';
const R = typeof module !== 'undefined' && module.exports ? require('./rules.js') : root.Rules;

const any = r => Math.floor(r() * 3);
const other = (s, r) => (s + 1 + Math.floor(r() * 2)) % 3;
const BOTS = [
  { id: 'die', name: 'Die roller', rule: 'Every ' + R.LANE + ' with equal chance, ignores everything.', pick: (h, r) => any(r) },
  { id: 'leaver', name: 'Leaves after being read', rule: 'After a read, changes ' + R.LANE + ' 85% of the time. After fooling them, stays 65%. Goes anywhere while nothing is called.',
    pick(h, r) { const l = h[h.length-1]; if (!l || l.read === null) return any(r);
      return l.read ? (r() < .85 ? other(l.pick, r) : l.pick) : (r() < .65 ? l.pick : other(l.pick, r)); } },
  { id: 'alternator', name: 'Never twice in a row', rule: 'Repeats only 8% of the time, the way people often imitate randomness.',
    pick(h, r) { if (!h.length) return any(r); const l = h[h.length-1]; return r() < .08 ? l.pick : other(l.pick, r); } },
  { id: 'favourite', name: 'Has a home ' + R.LANE, rule: 'Goes ' + R.LANES[2] + ' about 70% of the time: 55% on purpose, plus a third of the rest.', rate: .7,
    pick: (h, r) => r() < .55 ? 2 : any(r) },
  { id: 'rotator', name: 'Rotates ' + R.LANES.join(', '), rule: 'Steps to the next ' + R.LANE + ' about 83% of the time: 75% on purpose, plus a third of the rest.', rate: .8333,
    pick(h, r) { if (!h.length) return any(r); return r() < .75 ? (h[h.length-1].pick + 1) % 3 : any(r); } }
];

/* A player who uses the scouting against the analyst: shows a habit while watched, then drops it. */
const BAITER = { id: 'baiter', name: 'Baits the scouting', rule: 'Goes ' + R.LANES[2] + ' about 70% of the time while scouted, then never goes ' + R.LANES[2] + ' again.', rate: .7,
  pick: (h, r) => h.length < R.SCOUT ? (r() < .55 ? 2 : any(r)) : r() < .5 ? 0 : 1 };

/* A player who has read our source code and runs the same analyst to avoid it. */
const INSIDER = { id: 'insider', name: 'Has read our source code', rule: 'Runs the same predictor and goes somewhere else.',
  pick(h, r) { return other(R.predict(h, r).call, r); } };

/* Every virtual player is watched for SCOUT picks, plays the called rounds, then plays them once more
   while the analyst remembers everything. Nobody peeks and nobody shouts here. */
/* What somebody watches before it is their turn: picks nine and ten of one run against the player with a home lane.
   The calls and the reasons are the analyst's own, and one of the two is wrong. We chose the run, so that two different lanes
   are called for two different reasons. With the same call twice it would look like a rule to memorize. */
const RUN = 6029;
function example() {
  const r = R.rng(RUN), m = R.createMatch({ seed: RUN }), go = () => BOTS[3].pick(m.history, r);
  while (m.scouting) m.see(go());
  return [0, 1].map(() => m.pick(go()));
}

const PARTS = 2;
function measure(bot, players, seed) {
  /* the counters on their own, on the same picks. Ties are broken with a separate die, so the other numbers do not move */
  const tie = R.rng(seed ^ 0x2545F491), alone = R.EXPERTS.map(() => 0);
  /* the simplest mix: the most-used lane and the last move, two counters averaged with no weights. A third separate die for its ties */
  const tie2 = R.rng(seed ^ 0x6C8E9CF5), two = ['favourite', 'step'].map(id => R.EXPERTS.find(e => e.id === id)); let pair = 0, reasons = 0;
  const r = R.rng(seed), hits = [0, 0], naive = [0, 0], split = { pattern: [0, 0], guess: [0, 0] };
  let nine = 0; /* the ninth pick, the first one called */
  for (let p = 0; p < players; p++) {
    const h = [];
    for (let i = 0; i < R.SCOUT; i++) h.push({ pick: bot.pick(h, r), read: null });
    let told = null;
    const kinds = new Set(); /* how many different counters gave a reason in this match */
    for (let m = 0; m < PARTS; m++) for (let i = 0; i < R.ROUNDS; i++) {
      if (!i) told = null; /* a new match */
      const g = R.predict(h, r, false, told); told = g.from; if (!m && g.from) kinds.add(g.from);
      /* baseline to compare with: guess the lane used most so far */
      const c = [0, 0, 0]; h.forEach(x => c[x.pick]++);
      const max = Math.max(...c), tied = [0, 1, 2].filter(s => c[s] === max);
      const base = tied[Math.floor(r() * tied.length)];
      const solo = m ? [] : R.EXPERTS.map(e => { const v = e.p(h), top = Math.max(...v), t = [0, 1, 2].filter(s => v[s] > top - 1e-9); return t[Math.floor(tie() * t.length)]; });
      let duo = -1;
      if (!m) { const a = two.map(e => e.p(h)), v = [0, 1, 2].map(s => a[0][s] + a[1][s]), top = Math.max(...v), t = [0, 1, 2].filter(s => v[s] > top - 1e-9); duo = t[Math.floor(tie2() * t.length)]; }
      const pick = bot.pick(h, r), read = g.call === pick;
      solo.forEach((s, j) => { if (s === pick) alone[j]++; });
      if (duo === pick) pair++;
      if (read) hits[m]++;
      if (read && !m && !i) nine++;
      if (base === pick) naive[m]++;
      if (!m) { const s = split[g.kind === 'pattern' ? 'pattern' : 'guess']; s[1]++; if (read) s[0]++; }
      h.push({ pick, read });
    }
    reasons += kinds.size;
  }
  const per = v => v.map(x => x / (players * R.ROUNDS));
  return { id: bot.id, name: bot.name, rule: bot.rule, players, nine: nine / players, hit: per(hits), naive: per(naive),
    alone: Object.fromEntries(R.EXPERTS.map((e, j) => [e.id, alone[j] / (players * R.ROUNDS)])),
    pair: pair / (players * R.ROUNDS), reasons: reasons / players,
    pattern: { perMatch: split.pattern[1] / players, hit: split.pattern[0] / split.pattern[1] }, guess: { perMatch: split.guess[1] / players, hit: split.guess[0] / split.guess[1] } };
}

const api = { BOTS, BAITER, INSIDER, example, measure };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Bots = api;
})(this);
