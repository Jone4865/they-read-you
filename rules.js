/* They Read You: rules only. No DOM. */
(function (root) {
'use strict';
/* The three places and what one of them is called. Every screen, reason, report and key reads them from here */
const LANES = ['TOP', 'MID', 'BOT'], LANE = 'lane';
const ring = (from, step, n) => Array.from({ length: n }, (_, i) => LANES[(from + i * step + 9) % 3]).join(', '); /* the names in turning order */
const SCOUT = 8;   /* picks the analyst only watches */
const ROUNDS = 8;  /* rounds it calls */
const PEEK = [3, 7]; /* the one peek is offered in one of these called rounds, drawn by lot each match */

/* ---------- SHA-256 (ASCII input), used to seal a call before the pick ---------- */
function sha256(msg) {
  const K = [], H = [];
  for (let n = 2, c = 0; c < 64; n++) {
    let p = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; }
    if (!p) continue;
    if (c < 8) H[c] = (Math.pow(n, 0.5) * 4294967296) >>> 0;
    K[c++] = (Math.pow(n, 1 / 3) * 4294967296) >>> 0;
  }
  const b = [];
  for (let i = 0; i < msg.length; i++) b.push(msg.charCodeAt(i) & 255);
  const bits = b.length * 8;
  b.push(128);
  while (b.length % 64 !== 56) b.push(0);
  for (let i = 7; i >= 0; i--) b.push(Math.floor(bits / Math.pow(2, i * 8)) & 255);
  const r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < b.length; o += 64) {
    const w = [];
    for (let i = 0; i < 16; i++) w[i] = ((b[o+4*i] << 24) | (b[o+4*i+1] << 16) | (b[o+4*i+2] << 8) | b[o+4*i+3]) >>> 0;
    for (let i = 16; i < 64; i++) {
      const s0 = r(w[i-15], 7) ^ r(w[i-15], 18) ^ (w[i-15] >>> 3);
      const s1 = r(w[i-2], 17) ^ r(w[i-2], 19) ^ (w[i-2] >>> 10);
      w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
    }
    let [a, c2, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & c2) ^ (a & c) ^ (c2 & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = c2; c2 = a; a = (t1 + t2) >>> 0;
    }
    [a, c2, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
  }
  return H.map(v => v.toString(16).padStart(8, '0')).join('');
}

function rng(seed) { /* mulberry32 */
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- experts: each returns a probability over the three places ----------
   why() gives [sentence, k, n]. k of n are counts from this player's own rounds. A hunch may have some: a count that hardly pushed the call.
   "~" marks where "this fan" or "you" goes, so the crowd and the fan read the same reason. */
const UNIFORM = [1/3, 1/3, 1/3];
const norm = v => { const s = v[0] + v[1] + v[2]; return v.map(x => x / s); };
const off = (from, to) => (to - from + 3) % 3;
const shift = (from, dist) => { const p = [0, 0, 0]; for (let k = 0; k < 3; k++) p[(from + k) % 3] = dist[k]; return norm(p); };
const times = (k, n) => k + ' of ' + n + (n === 1 ? ' time' : ' times');

const EXPERTS = [
  { id: 'favourite', p(h) {
      if (!h.length) return UNIFORM;
      const c = [.5, .5, .5]; h.forEach(r => c[r.pick]++); return norm(c);
    }, why(h, s) {
      const k = h.filter(r => r.pick === s).length;
      return ['~went ' + LANES[s] + ' in ' + k + ' of ' + (h.length === SCOUT ? 'the first ' + SCOUT + ' picks.' : h.length + ' picks so far.'), k, h.length];
    } },
  { id: 'outcome', /* stay or move, depending on whether the last round was read */
    p(h) {
      const last = h[h.length - 1];
      if (!last || typeof last.read !== 'boolean') return UNIFORM; /* nothing was called there: scouting, or a peek */
      /* starting assumption (ours, not measured on people): after being read, leave the lane */
      const d = last.read ? [.4, .8, .8] : [.8, .6, .6];
      for (let i = 1; i < h.length; i++) if (h[i-1].read === last.read) d[off(h[i-1].pick, h[i].pick)]++;
      return shift(last.pick, d);
    }, why(h, s) {
      const last = h[h.length - 1], stay = s === last.pick;
      let n = 0, k = 0;
      for (let i = 1; i < h.length; i++) if (h[i-1].read === last.read) { n++; if ((h[i].pick === h[i-1].pick) === stay) k++; }
      const after = last.read ? 'After being read' : 'After fooling them';
      if (!k) return ['people often ' + (stay ? 'stay after fooling them.' : 'move after being read.'), 0, 0]; /* not seen from this player: it is our starting assumption */
      return [after + ', ~' + (stay ? 'stayed' : 'moved') + ' ' + times(k, n) + '.', k, n];
    } },
  { id: 'step', /* overall habit of rotating one way, the other way, or staying */
    p(h) {
      if (h.length < 2) return UNIFORM;
      const d = [.5, .5, .5];
      for (let i = 1; i < h.length; i++) d[off(h[i-1].pick, h[i].pick)]++;
      return shift(h[h.length-1].pick, d);
    }, why(h, s) {
      const k = off(h[h.length-1].pick, s);
      let c = 0; for (let i = 1; i < h.length; i++) if (off(h[i-1].pick, h[i].pick) === k) c++;
      const word = k === 0 ? '~stayed put ' : k === 1 ? '~moved down the map (' + ring(0, 1, 4) + ') ' : '~moved up the map (' + ring(2, -1, 4) + ') '; /* the same words the report uses */
      return [word + times(c, h.length - 1) + '.', c, h.length - 1];
    } },
  { id: 'after-lane', p(h) { return follow(h, 1); }, why(h, s) { return whyFollow(h, s, 1); } },
  { id: 'two-moves', p(h) { return follow(h, 2); }, why(h, s) { return whyFollow(h, s, 2); } },
  { id: 'no-repeat', p(h) {
      if (!h.length) return UNIFORM;
      return shift(h[h.length-1].pick, [.2, .4, .4]);
    }, why(h) { return ['people avoid going ' + LANES[h[h.length-1].pick] + ' twice in a row.', 0, 0]; } },
  { id: 'overdue', p(h) {
      if (h.length < 2) return UNIFORM;
      const seen = [-1, -1, -1]; h.forEach((r, i) => { seen[r.pick] = i; });
      const min = Math.min(...seen);
      return norm(seen.map(v => v === min ? 1.5 : .5));
    }, why(h, s) { const i = h.map(r => r.pick).lastIndexOf(s); return [i < 0 ? '~never went ' + LANES[s] + ' so far.' : '~last went ' + LANES[s] + ' ' + (h.length - i) + ' picks ago.', 0, 0]; } }
];

function follow(h, k) {
  if (h.length <= k) return UNIFORM;
  const c = [.3, .3, .3];
  for (let i = k; i < h.length; i++) if (same(h, i, k)) c[h[i].pick]++;
  return norm(c);
}
function same(h, i, k) {
  for (let j = 1; j <= k; j++) if (h[i-j].pick !== h[h.length-j].pick) return false;
  return true;
}
function whyFollow(h, s, k) {
  let n = 0, c = 0;
  for (let i = k; i < h.length; i++) if (same(h, i, k)) { n++; if (h[i].pick === s) c++; }
  const seq = h.slice(-k).map(r => LANES[r.pick]).join(' then ');
  return ['After ' + seq + ', ~went ' + LANES[s] + ' ' + times(c, n) + '.', c, n];
}

const OWN = .5, SHARE = .25;
/* Weighted vote. Weights are rebuilt from history, so the call depends only on past rounds. */
/* redraw: nobody picked last round, so nothing was learned and the best guess would be the same call again,
   one the fan has just seen or heard. Draw by the odds instead of repeating it. */
/* told: the counter whose reason was shown for the call before this one */
function predict(history, random, redraw, told) {
  const w = EXPERTS.map(() => 1);
  for (let i = 0; i < history.length; i++) {
    if (history[i].peeked) continue; /* they had seen the call, so it says nothing about who predicts them well */
    const past = history.slice(0, i);
    EXPERTS.forEach((e, j) => {
      w[j] = Math.pow(w[j] * Math.exp(1.6 * (e.p(past)[history[i].pick] - 1/3)), .9);
    });
  }
  const ps = EXPERTS.map(e => e.p(history));
  const total = w.reduce((a, b) => a + b, 0);
  const vote = [0, 1, 2].map(s => ps.reduce((a, p, j) => a + w[j] * p[s], 0) / total);
  const max = Math.max(...vote);
  const best = [0, 1, 2].filter(s => vote[s] > max - 1e-9);
  let call = best[Math.floor(random() * best.length)];
  if (redraw) { const x = random(); call = x < vote[0] ? 0 : x < vote[0] + vote[1] ? 1 : 2; }
  /* kind: blind = nothing seen yet, hunch = our assumption, a single sighting or a count that hardly pushed, pattern = counted at least twice in this player's rounds */
  let why = 'Blind guess. No picks seen yet.', kind = 'blind', k = 0, n = 0, from = null;
  if (history.length) {
    /* counters that pushed this call, strongest first. A count from this player's own rounds is shown
       ahead of our guesses and of a single sighting, however hard those pushed. The word, pattern or hunch, is chosen below.
       The same counter is not read out twice in a row while another one pushed this call too: first one that counted something,
       then any other. Every reason on the screen comes from a counter that pushed for this very call. */
    const by = ps.map((p, j) => ({ j, v: w[j] * (p[call] - 1/3) })).filter(x => x.v > 1e-12).sort((a, b) => b.v - a.v).map(x => ({ v: x.v, id: EXPERTS[x.j].id, r: EXPERTS[x.j].why(history, call) }));
    const own = by.filter(x => x.r[1] >= 2 && x.v >= OWN * by[0].v), some = by.filter(x => x.v >= SHARE * by[0].v), fresh = x => x.id !== told, counted = x => x.r[1] >= 2 && fresh(x);
    const pick = own.find(fresh) || some.find(counted) || by.find(counted) || own[0] || some.find(fresh) || by.find(fresh) || by[0];
    const r = pick ? pick.r : ['nothing stands out yet.', 0, 0];
    from = pick ? pick.id : null; /* whose reason it is. No screen gets it */
    /* a pattern: a real count pushed this call at least OWN times as hard as the strongest counter, and the one read out at least SHARE times.
       A weaker count is shown as a hunch */
    kind = own.length && pick.v >= SHARE * by[0].v ? 'pattern' : 'hunch'; k = r[1]; n = r[2];
    why = kind === 'pattern' ? r[0] : 'Hunch: ' + (k ? once(r[0]) : r[0]);
  }
  return { call, vote, why, kind, k, n, from };
}
/* a single sighting says what was seen, so nobody takes it for "this lane was picked once" */
const once = t => t[0].toLowerCase() + t.slice(1).replace(/ (1 of \d+ times?|in 1 of .* picks.*)\.$/, ' once.');
/* the same reason, said to the crowd or to the fan */
function say(why, you) { const t = why.replace('~', you ? 'you ' : 'this fan '); return t[0].toUpperCase() + t.slice(1); }

/* ---------- a second analyst, from analyst.js ----------
   It gets the picks made so far and answers with a lane and with the earlier picks it counted. The game does the counting and
   writes the sentence, so the numbers in a reason cannot be made up. bench.js and the game both ask through here. */
function rival(a) {
  if (!a || typeof a.call !== 'function') return null; /* the file is still empty: nothing about it shows anywhere */
  return { call: a.call, who: /webstorm/i.test(a.madeWith || '') ? 'the analyst built in WebStorm' : /junie/i.test(a.madeWith || '') ? 'the analyst built with Junie' : 'a second analyst' }; /* only what the file itself says about how it was made */
}
const asked = history => history.map(r => ({ lane: r.pick, read: r.read }));
/* throws when the answer breaks the rules */
function answer(out, history) {
  if (!out || typeof out !== 'object') throw new Error('no answer');
  for (const f of ['call', 'when', 'seen']) { const d = Object.getOwnPropertyDescriptor(out, f); if (!d || !('value' in d)) throw new Error(f + ' has to be a plain value'); }
  const call = out.call, when = out.when, seen = Array.from(out.seen);
  if (![0, 1, 2].includes(call)) throw new Error('call has to be 0, 1 or 2');
  if (typeof when !== 'string' || !/^([A-Z][A-Za-z ,']{0,39})?$/.test(when)) throw new Error('when has to be a short phrase in plain letters, 40 at most, without numbers');
  if (seen.some(i => !Number.isInteger(i) || i < 0 || i >= history.length)) throw new Error('seen points at a pick that has not been made');
  if (new Set(seen).size !== seen.length) throw new Error('seen counts a pick twice');
  if (!when && seen.length && seen.length !== history.length) throw new Error('without a situation in when, seen has to be every pick');
  const n = seen.length, k = seen.filter(i => history[i].pick === call).length, kind = k >= 2 ? 'pattern' : 'hunch';
  const full = (when ? when + ', ' : '') + '~went ' + LANES[call] + ' ' + times(k, n) + '.';
  return { call, k, n, kind, why: kind === 'pattern' ? full : 'Hunch: ' + (k ? once(full) : 'nothing counted for this one yet.') };
}
function ask(second, history, random) {
  return answer(second.call(Object.freeze(asked(history).map(Object.freeze)), random), history);
}

/* ---------- a match: SCOUT picks are only watched, then ROUNDS calls, each sealed before the pick can be made ---------- */
function createMatch(opts) {
  const random = rng(opts.seed), base = opts.salt === undefined ? opts.seed ^ 0x9E3779B9 : opts.salt;
  const salt = rng(base), scout = opts.scout === undefined ? SCOUT : opts.scout;
  const history = [], log = [];
  const prior = (opts.prior || []).map(r => Object.assign({}, r)); /* earlier matches by this player */
  /* The number people see. Picks 1 to 8 are watched, the ninth is the first one called. A rematch goes on counting from 17 */
  const before = opts.before === undefined ? scout : opts.before;
  let seen = 0, sealed = null, looked = false, told = null;
  let offer = opts.offer === undefined ? PEEK[0] + Math.floor(rng(base ^ 0x5BD1E995)() * (PEEK[1] - PEEK[0] + 1)) : opts.offer;
  function seal() {
    sealed = null; looked = false;
    if (seen < scout || log.length >= ROUNDS) return;
    const past = prior.concat(history), redraw = log.length > 0 && log[log.length - 1].pick === null;
    let g = null, by = 'house';
    if (opts.rival) { /* if the second analyst breaks down, the first one steps in for this call, and the log says so */
      if (redraw) g = { call: Math.floor(random() * 3), why: 'Hunch: a die roll, because the last call is out in the open.', kind: 'hunch', k: 0, n: 0 };
      else try { g = ask(opts.rival, past, random); } catch (e) { g = null; }
      if (g) by = 'second';
    }
    if (!g) { g = predict(past, random, redraw, told); told = g.from; }
    const nonce = [0, 1].map(() => Math.floor(salt() * 4294967296).toString(16).padStart(8, '0')).join('');
    const no = before + log.length + 1, text = no + '|' + LANES[g.call] + '|' + g.why + '|' + nonce;
    sealed = Object.freeze({ round: log.length + 1, no, call: g.call, why: g.why, kind: g.kind, k: g.k, n: g.n, by, text, hash: sha256(text) });
  }
  /* read is true or false only when the round counts. A peeked or overheard round has read: null */
  function close(more) {
    const e = Object.freeze(Object.assign({}, sealed, { pick: null, froze: false, heard: false, peeked: looked, counted: !looked, read: null }, more));
    log.push(e); seal();
    return e;
  }
  seal();
  return {
    get scouting() { return seen < scout; },
    get seen() { return seen; },
    get scout() { return scout; },
    get tally() { const c = [0, 0, 0]; history.forEach(r => c[r.pick]++); return c; },
    get round() { return log.length + 1; },
    get before() { return before; },
    get over() { return log.length >= ROUNDS; },
    get offer() { return offer; },
    get looked() { return looked; },
    get history() { return history.map(r => Object.assign({}, r)); },
    get log() { return log.slice(); },
    see(lane) { /* a scouting pick: counted, nothing called */
      if (seen >= scout || !LANES[lane]) return false;
      history.push({ pick: lane, read: null }); seen++; seal();
      return true;
    },
    crowd() { return sealed && { call: sealed.call, why: sealed.why, kind: sealed.kind }; }, /* for the big screen only */
    sealInfo() { return sealed && { round: sealed.round, no: sealed.no, hash: sealed.hash }; }, /* all the fan's screen gets before the pick */
    /* the one peek: the same sealed call the crowd is looking at, never a different one */
    look() {
      if (!sealed || looked || sealed.round !== offer) return null;
      looked = true;
      return { call: sealed.call, why: sealed.why };
    },
    score() {
      const c = log.filter(r => r.counted), read = c.filter(r => r.read).length;
      return { read, fooled: c.length - read, counted: c.length, froze: log.filter(r => r.froze).length };
    },
    /* no pick in time: counts as read, but it is not a choice, so the analyst learns nothing from it */
    freeze() { return sealed && close({ froze: true, read: looked ? null : true }); },
    /* the fan heard the call from the crowd. Only before a pick, so nobody can wipe a round after seeing how it went */
    scrap() {
      if (!sealed || looked) return null;
      if (sealed.round === offer) offer++; /* the peek was not used up: it moves to the next round, if there is one */
      return close({ heard: true, counted: false });
    },
    pick(lane) {
      if (!sealed || !LANES[lane]) return null;
      const read = looked ? null : sealed.call === lane;
      history.push(looked ? { pick: lane, read, peeked: true } : { pick: lane, read });
      return close({ pick: lane, read });
    }
  };
}

/* the score next to plain chance. Freezes count in the score, but they are not picks, so the odds leave them out */
function result(log) {
  const c = log.filter(r => r.counted), real = c.filter(r => !r.froze), hit = real.filter(r => r.read).length;
  const read = c.filter(r => r.read).length, p = log.find(r => r.peeked);
  return { read, counted: c.length, rate: c.length ? read / c.length : null, froze: c.length - real.length,
    picks: real.length, hit, chance: atLeast(hit, real.length, 1/3), peeked: !!p, peekNo: p ? p.no : null, heard: log.filter(r => r.heard).map(r => r.no) };
}

/* ---------- evidence card: only counts from this match ---------- */
/* Set with sim.js: many patterns are searched at once, so the bar for "clear" is set on die-roller matches. */
const CLEAR = .02;
function choose(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }
/* chance that a die-roller does k or more out of n, each with probability p */
function atLeast(k, n, p) { let s = 0; for (let i = k; i <= n; i++) s += choose(n, i) * Math.pow(p, i) * Math.pow(1-p, n-i); return Math.min(1, s); }
/* chance that SOME lane reaches k of n for a die-roller */
function anyLaneAtLeast(k, n) {
  let hit = 0;
  for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) {
    const c = n - a - b;
    if (Math.max(a, b, c) >= k) hit += choose(n, a) * choose(n - a, b);
  }
  return hit / Math.pow(3, n);
}

function evidence(history) {
  const items = [];
  const top = list => { const c = [0, 0, 0]; list.forEach(s => c[s]++); const s = c.indexOf(Math.max(...c)); return { s, k: c[s], tie: c.filter(v => v === c[s]).length > 1 }; };
  const add = (id, k, n, chance, text, tip, lane) => { if (n >= 2) items.push({ id, k, n, chance, text, tip, lane, small: n < 5 }); };

  const fav = top(history.map(r => r.pick));
  if (!fav.tie) add('favourite', fav.k, history.length, anyLaneAtLeast(fav.k, history.length),
    'You went ' + LANES[fav.s] + ' ' + times(fav.k, history.length) + '.',
    'Spread it out. ' + LANES[fav.s] + ' was your home ' + LANE + '.', fav.s);

  const pairs = history.slice(1).map((r, i) => ({ prev: history[i], cur: r }));
  const rep = pairs.filter(x => x.cur.pick === x.prev.pick).length, n = pairs.length;
  if (n) {
    if (rep / n < 1/3) add('no-repeat', n - rep, n, atLeast(n - rep, n, 2/3),
      'You changed ' + LANE + 's ' + (n - rep) + ' of ' + n + ' times.', 'Going to the same ' + LANE + ' again is allowed. You ' + (rep ? 'rarely' : 'never') + ' did it.');
    else if (rep / n > 1/3) add('repeat', rep, n, atLeast(rep, n, 1/3),
      'You stayed in the same ' + LANE + ' ' + rep + ' of ' + n + ' times.', 'Break the streak sooner. You tended to stay.');
  }
  [['read', true, 'being read'], ['fooled', false, 'fooling them']].forEach(([id, flag, words]) => {
    const g = pairs.filter(x => x.prev.read === flag), m = g.length;
    if (m < 2) return;
    const stayed = g.filter(x => x.cur.pick === x.prev.pick).length, moved = m - stayed;
    const moves = moved / m >= 2/3;
    const k = moves ? moved : stayed;
    add(id + '-step', k, m, atLeast(k, m, moves ? 2/3 : 1/3),
      'After ' + words + ', you ' + (moves ? 'moved' : 'stayed') + ' ' + k + ' of ' + m + ' times.',
      'After ' + words + ', ' + (moves ? 'staying is also an option.' : 'leave the ' + LANE + ' sometimes.'));
    const t = top(g.map(x => x.cur.pick));
    if (!t.tie) add(id + '-lane', t.k, m, anyLaneAtLeast(t.k, m),
      'After ' + words + ', you went ' + LANES[t.s] + ' ' + t.k + ' of ' + m + ' times.',
      'After ' + words + ', ' + LANES[t.s] + ' was your reflex. Hold it back once.', t.s);
  });
  const len = history.length, picks = history.map(r => r.pick), used = [0, 1, 2].filter(s => picks.includes(s));
  /* two lanes, strictly taking turns, the whole match */
  const swapped = len >= 6 && used.length === 2 && picks.every((p, i) => !i || p !== picks[i-1]);
  if (swapped) items.push({ id: 'swap', k: len - 1, n: len - 1, chance: 6 / Math.pow(3, len), pair: [picks[0], picks[1]], small: false,
    text: 'You swapped between ' + LANES[used[0]] + ' and ' + LANES[used[1]] + ' all ' + len + ' times.',
    tip: 'Go to ' + LANES[3 - used[0] - used[1]] + ', or go to the same ' + LANE + ' twice.' });
  /* back to where you were two rounds ago (already said by the swap line) */
  const back = picks.filter((p, i) => i > 1 && p === picks[i-2]).length;
  if (!swapped && len > 3 && back / (len - 2) > .5) add('two-back', back, len - 2, atLeast(back, len - 2, 1/3),
    'You went back to your ' + LANE + ' from two picks ago ' + back + ' of ' + (len - 2) + ' times.',
    'Skip the ' + LANE + ' you left two picks ago, at least once.');
  /* one lane left out */
  if (used.length === 2 && len >= 6) {
    const s = 3 - used[0] - used[1];
    add('never', len, len, (3 * Math.pow(2, len) - 3) / Math.pow(3, len),
      'You never went ' + LANES[s] + ' in ' + len + ' picks.', 'Use ' + LANES[s] + '. Two ' + LANE + 's are easier to guess than three.', s);
  }
  /* turning the same way round the map */
  [[1, 'turn-right', 'down the map (' + ring(0, 1, 4) + ')'], [2, 'turn-left', 'up the map (' + ring(2, -1, 4) + ')']].forEach(([d, id, way]) => {
    const t = pairs.filter(x => off(x.prev.pick, x.cur.pick) === d).length;
    if (n > 2 && t / n > .5) add(id, t, n, 2 * atLeast(t, n, 1/3),
      'You moved ' + way + ' ' + t + ' of ' + n + ' times.', 'Turn the other way, or stay where you are once.');
  });
  /* where you go after each lane */
  [0, 1, 2].forEach(from => {
    const g = pairs.filter(x => x.prev.pick === from), m = g.length;
    if (m < 3) return;
    const t = top(g.map(x => x.cur.pick));
    if (!t.tie) add('after-' + LANES[from], t.k, m, anyLaneAtLeast(t.k, m),
      'After ' + LANES[from] + ', you went ' + LANES[t.s] + ' ' + t.k + ' of ' + m + ' times.',
      'After ' + LANES[from] + ', pick something other than ' + LANES[t.s] + '.', t.s);
  });
  items.sort((a, b) => (Math.abs(a.chance - b.chance) < 1e-9 ? b.n - a.n : a.chance - b.chance)); /* equal odds: longer count first */
  /* drop anything a die shows more often than not: that is not a habit */
  const shown = items.filter(i => i.chance <= .5).slice(0, 3);
  const clear = shown.length > 0 && shown[0].chance <= CLEAR;
  return {
    picks: history.length, items: shown, clear
  };
}

const pct = x => { const v = x * 100; return v >= 99.5 ? 'nearly all' : v < 1 ? 'under 1%' : Math.round(v) + '%'; };
/* the coach's note. A habit goes in big type only when it clears the bar, or when a clear one from last match came back.
   Otherwise the fan got away with it, and the best count is a small hint. sim.js counts with this same function. */
function note(card, q, before) {
  const top = card.items[0], after = before && before.after;
  if (card.clear) return { habit: true, big: top.tip, small: top.text + ' A die does as much in ' + pct(top.chance) + ' of matches.' };
  if (before && before.verdict === 'still') return { habit: true, big: before.tip, small: 'Same habit as last match, ' + after.k + ' of ' + after.n + ' this time.' };
  const over = q.picks && q.hit - q.picks / 3 >= 1;
  return { habit: false,
    big: before && before.verdict === 'broken' ? 'They had a habit on you. You dropped it.'
      : card.picks < 4 ? 'Too few picks to say anything about you.'
      : over ? 'They got you ' + q.hit + (q.chance <= .05 ? ' times, yet no single habit gives you away.' : ' times and can\'t prove a thing.')
      : 'We watched ' + card.picks + ' picks and still can\'t describe you.',
    small: top ? 'Faint hint: ' + top.text[0].toLowerCase() + top.text.slice(1) + ' A die does as much in ' + pct(top.chance) + ' of matches, and they look for many habits at once. It may be nothing.' : 'Not even a faint hint.' };
}

/* The last line of the report: the first call they ever made about this fan, told by somebody from the seats.
   again: the report is about a rematch, and pick nine was in the first match */
function ninth(r, again) {
  const at = (again ? 'Back at' : 'At') + ' pick nine ', said = at + 'they called ' + LANES[r.call] + '. ', own = r.kind === 'pattern';
  if (r.heard) return { big: said + 'Somebody told you.', small: 'We will never know where you were going.' };
  if (r.peeked) return { big: at + 'you looked. It said ' + LANES[r.call] + '. ' + (r.froze ? 'You froze.' : 'You went ' + LANES[r.pick] + '.'), small: 'We all saw you look, so it is left out of the score.' };
  if (r.froze) return { big: said + 'You froze.', small: 'You never picked, so it counts as read.' };
  return { big: said + 'You went ' + LANES[r.pick] + '.', small: r.read ? (own ? say(r.why, true) + ' We saw it coming.' : 'It was only a hunch. It landed anyway.')
    : own ? say(r.why, true) + ' Then you didn\'t.' : 'It was only a hunch, and it was wrong.' };
}

/* where the reads came from: calls a count of the player's own picks pushed hard, or hunches. Freezes are left out. */
function basis(log) {
  const real = log.filter(r => r.counted && !r.froze), side = p => { const g = real.filter(r => (r.kind === 'pattern') === p); return { n: g.length, hit: g.filter(r => r.read).length }; };
  /* the strongest reason that came true */
  const caught = real.filter(r => r.kind === 'pattern' && r.read).sort((a, b) => b.k * b.k / b.n - a.k * a.k / a.n || b.round - a.round)[0] || null;
  return { pattern: side(true), guess: side(false), caught: caught && { round: caught.round, no: caught.no, call: caught.call, why: caught.why } };
}

/* count one named habit again in another match */
function habit(history, item) {
  const pairs = history.slice(1).map((r, i) => ({ prev: history[i], cur: r }));
  const same = x => x.cur.pick === x.prev.pick;
  const [kind, what] = item.id.split(/-(?=step$|lane$)/);
  const picks = history.map(r => r.pick);
  if (item.id === 'swap') { const set = item.pair; return { k: pairs.filter(x => !same(x) && set.includes(x.prev.pick) && set.includes(x.cur.pick)).length, n: pairs.length, die: 2/9 }; }
  if (item.id === 'two-back') return { k: picks.filter((p, i) => i > 1 && p === picks[i-2]).length, n: Math.max(0, picks.length - 2), die: 1/3 };
  if (item.id === 'never') return { k: picks.filter(p => p !== item.lane).length, n: picks.length, die: 2/3 };
  if (kind === 'turn-right' || kind === 'turn-left') return { k: pairs.filter(x => (x.cur.pick - x.prev.pick + 3) % 3 === (item.id === 'turn-right' ? 1 : 2)).length, n: pairs.length, die: 1/3 };
  if (item.id.startsWith('after-')) { const from = LANES.indexOf(item.id.slice(6)), g = pairs.filter(x => x.prev.pick === from); return { k: g.filter(x => x.cur.pick === item.lane).length, n: g.length, die: 1/3 }; }
  if (item.id === 'favourite') return { k: history.filter(r => r.pick === item.lane).length, n: history.length, die: 1/3 };
  if (item.id === 'repeat') return { k: pairs.filter(same).length, n: pairs.length, die: 1/3 };
  if (item.id === 'no-repeat') return { k: pairs.filter(x => !same(x)).length, n: pairs.length, die: 2/3 };
  const g = pairs.filter(x => x.prev.read === (kind === 'read'));
  if (what === 'lane') return { k: g.filter(x => x.cur.pick === item.lane).length, n: g.length, die: 1/3 };
  const moved = / you moved /.test(item.text);
  return { k: g.filter(x => same(x) !== moved).length, n: g.length, die: moved ? 2/3 : 1/3 };
}
/* did last match's habit come back? Only asked about a clear one. "still" needs a count a die would reach in one match of five or fewer */
const STILL = .2;
function compare(before, after, item) {
  if (!item) return null;
  const a = habit(before, item), b = habit(after, item);
  return { text: item.text, tip: item.tip, before: a, after: b, verdict: !b.n ? 'unseen' : b.k / b.n <= b.die + 1e-9 ? 'broken' : atLeast(b.k, b.n, b.die) <= STILL ? 'still' : 'unsure' };
}

const api = { rival, asked, answer, ask, EXPERTS, pct, note, ninth, CLEAR, SCOUT, PEEK, say, basis, result, habit, compare, LANES, LANE, ROUNDS, sha256, rng, predict, createMatch, evidence, atLeast, anyLaneAtLeast };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Rules = api;
})(this);
