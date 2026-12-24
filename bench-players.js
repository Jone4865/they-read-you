'use strict';
/* Virtual fans kept aside for the test (`node bench.js --test`). They were written once, before a second analyst existed, and nobody tunes on them.
   While working on analyst.js, do not open this file. Practice uses the ones in bots.js. They are not data about real people. */
const any = r => Math.floor(r() * 3), other = (s, r) => (s + 1 + Math.floor(r() * 2)) % 3, end = h => h[h.length - 1];
module.exports = [
  { id: 'mover', name: 'Moves house', rule: 'Has a home lane and picks a new one every ten picks. Goes home about 70% of the time.', pick: (h, r) => r() < .55 ? (2 * Math.floor(h.length / 10) + 1) % 3 : any(r) },
  { id: 'stubborn', name: 'Stays after being read', rule: 'After a read, stays 70% of the time. After fooling them, moves 70% of the time. Goes anywhere while nothing is called.',
    pick(h, r) { const l = end(h); return !l || l.read === null ? any(r) : l.read === (r() < .7) ? l.pick : other(l.pick, r); } },
  { id: 'pairs', name: 'Goes in pairs', rule: 'After a change, goes to the same lane again 75% of the time. After two in a row, moves on 85% of the time.',
    pick(h, r) { const l = end(h), p = h[h.length - 2]; if (!l) return any(r); const twice = p && p.pick === l.pick; return r() < (twice ? .15 : .75) ? l.pick : other(l.pick, r); } },
  { id: 'mirror', name: 'There and back', rule: 'Goes back to the lane from two picks ago 65% of the time, otherwise anywhere.', pick: (h, r) => h.length > 1 && r() < .65 ? h[h.length - 2].pick : any(r) },
  { id: 'balancer', name: 'Keeps it even', rule: 'Goes to the lane used least so far 60% of the time, otherwise anywhere.',
    pick(h, r) { const c = [0, 0, 0]; h.forEach(x => c[x.pick]++); const low = Math.min(...c), t = [0, 1, 2].filter(s => c[s] === low); return r() < .6 ? t[Math.floor(r() * t.length)] : any(r); } },
  { id: 'chance', name: 'Another die roller', rule: 'Every lane with equal chance. Nobody can read this one more than a third of the time.', pick: (h, r) => any(r) }
];
