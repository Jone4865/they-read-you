/* Who is told what, and when. No DOM here.
   The fan's screen and the big screen talk only through messages. The host sits between them and owns the clock.
   Both can live in one page. With a BroadcastChannel the big screen is a second window on the same computer. */
(function (root) {
'use strict';
const R = typeof module !== 'undefined' && module.exports ? require('./rules.js') : root.Rules;

const TIME = {
  BREATH: 1400,  /* before the first pick */
  LOOK: 550,     /* after a scouting pick */
  HALF: 1900,    /* eight picks watched */
  NINE: 1400,    /* the big screen goes dark, then a 9: this pick is the first one called */
  LEAD: 1500,    /* the crowd reads the call, the fan's buttons are still shut */
  PICK: 3000,
  OFFER: 4000,   /* peek or not */
  STEW: 5000,    /* to pick after a peek */
  HOLD: 450,     /* locked, not shown yet */
  SHOW: 1900,    /* the result */
  SCRAP: 1700,   /* somebody told */
  AWAY: 20000,   /* nobody is touching it */
  REPLAY: 32000, /* longest the replay can take before the report opens */
  HOME: 20000    /* the report, counted from the last touch */
};

function createLocalRoom(channel) {
  const subs = [];
  return {
    subscribe(fn, role) { subs.push({ fn, role }); },
    /* a message addressed to one screen never reaches the other */
    send(msg, to) {
      const copy = () => JSON.parse(JSON.stringify(msg));
      subs.slice().forEach(s => { if (!to || !s.role || s.role === to) s.fn(copy()); });
      if (channel && (!to || to === 'big')) channel.postMessage(copy());
    }
  };
}

/* rival: the second analyst from analyst.js, or null. It can only read a fan's second match and later ones */
function createHost(room, seeds, clock, rival) {
  const set = clock ? clock.set : (f, ms) => setTimeout(f, ms), clear = clock ? clock.clear : id => clearTimeout(id);
  let match = null, past = [], previous = null, target = null, first = null, ninth = null, number = 0, by = 'house', before = 'house';
  let phase = 'idle', timer = null, frozen = 0, asked = 0; /* asked: the round the peek was offered in */
  const later = (ms, fn) => { if (timer !== null) clear(timer); timer = set(() => { timer = null; fn(); }, ms); };
  /* Every message to the big screen goes through here. The ones that make up what it shows right now are kept,
     so a big screen that was closed or reloaded can be sent the same moment again. Nothing here goes to the fan */
  const FRESH = ['home', 'start', 'watch', 'saw', 'half', 'nine', 'crowd', 'reveal', 'scrapped', 'pause', 'end']; /* these replace the whole screen */
  let shown = [{ type: 'home' }], lost = false, resume = null; /* lost: the big screen went away during this match */
  const toBig = msg => { shown = FRESH.includes(msg.type) ? [msg] : shown.filter(m => m.type !== msg.type).concat(msg); room.send(msg, 'big'); };
  const both = msg => { room.send(msg, 'fan'); toBig(msg); };
  /* between two rounds: if the big screen is gone, nobody can see a call. Stop and say so */
  function hold(next) {
    phase = 'nobig'; resume = next;
    room.send({ type: 'nobig' }, 'fan');
    later(TIME.AWAY, home);
  }
  const goOn = () => { const next = resume; lost = false; resume = null; if (phase === 'nobig' && next) next(); };

  function start(again, second) {
    before = by; by = 'house';
    if (again && match && match.over) { if (second && rival) by = 'second'; previous = match.history; first = R.result(match.log); past = past.concat(previous); const card = R.evidence(previous); target = card.clear ? card.items[0] : null; number++; } /* only a clear habit is worth asking about again */
    else { past = []; previous = target = first = ninth = null; number = 1; }
    const s = seeds();
    match = R.createMatch({ seed: s[0], salt: s[1], prior: past, scout: again && past.length ? 0 : R.SCOUT, rival: by === 'second' ? rival : null, before: R.SCOUT + R.ROUNDS * (number - 1) }); /* it has already scouted a fan who plays again */
    phase = 'breath'; frozen = 0; asked = 0; lost = false;
    both({ type: 'start', number, scout: match.scout, by, target: target && target.text });
    later(TIME.BREATH, match.scouting ? scout : call);
  }
  /* 1. scouting: nothing is called, so there is nothing to hide and no clock on the pick */
  function scout() {
    if (lost) return hold(scout);
    phase = 'scout';
    room.send({ type: 'scout', n: match.seen + 1, of: match.scout }, 'fan');
    toBig({ type: 'watch', n: match.seen, of: match.scout, tally: match.tally });
    later(TIME.AWAY, home);
  }
  function saw(lane) {
    if (!match.see(lane)) return;
    phase = 'saw';
    both({ type: 'saw', n: match.seen, of: match.scout, tally: match.tally });
    later(TIME.LOOK, match.scouting ? scout : () => { phase = 'half'; both({ type: 'half', of: match.scout, tally: match.tally }); later(TIME.HALF, nine); });
  }
  /* one beat before the first call, so the crowd knows it starts here. Not in a rematch */
  function nine() {
    if (lost) return hold(nine);
    phase = 'nine'; both({ type: 'nine' }); later(TIME.NINE, call);
  }
  /* 2. a called round: the big screen first, the fan's buttons LEAD later */
  function call() {
    if (lost) return hold(call);
    phase = 'call';
    room.send(Object.assign({ type: 'sealed' }, match.sealInfo()), 'fan');
    toBig(Object.assign({ type: 'crowd', round: match.round, no: match.sealInfo().no, score: match.score() }, match.crowd()));
    later(TIME.LEAD, !asked && match.round === match.offer ? offer : () => open(TIME.PICK));
  }
  function offer() {
    phase = 'offer'; asked = match.round;
    both({ type: 'offer', round: match.round, ms: TIME.OFFER });
    later(TIME.OFFER, () => answer(false));
  }
  function answer(yes) {
    const c = yes && match.look();
    if (!c) { toBig({ type: 'passed', round: match.round }); return open(TIME.PICK); }
    room.send({ type: 'peeked', round: match.round, call: c.call, why: c.why }, 'fan'); /* the only call the fan's screen ever gets before a pick */
    toBig({ type: 'caughtPeeking', round: match.round });
    open(TIME.STEW);
  }
  function open(ms) {
    phase = 'open';
    both({ type: 'open', round: match.round, ms, peeked: match.looked });
    later(ms, () => lock(null));
  }
  function lock(lane) {
    const round = match.round, e = lane === null ? match.freeze() : match.pick(lane);
    phase = 'locked'; frozen = e.froze ? frozen + 1 : 0;
    both({ type: 'locked', round });
    later(TIME.HOLD, () => show('reveal', e, TIME.SHOW));
  }
  function show(type, e, ms) {
    phase = 'reveal';
    const m = Object.assign({ type, score: match.score() }, e);
    toBig(m);
    room.send(type === 'scrapped' ? { type, round: e.round, score: m.score } : m, 'fan'); /* what was heard is not confirmed until the replay */
    later(ms, after);
  }
  function after() {
    if (match.over) return end();
    if (frozen < 2) return call();
    phase = 'pause'; both({ type: 'pause' }); later(TIME.AWAY, home);
  }
  /* 3. the replay, the report, and back to the start */
  function end() {
    phase = 'end'; if (number === 1) ninth = match.log[0];
    both({ type: 'end', number, by, before: number > 1 ? before : null, log: match.log, picks: match.history.map(r => r.pick), scout: match.scout,
      result: R.result(match.log), basis: R.basis(match.log), card: R.evidence(match.history),
      offer: asked || null, offerNo: asked ? match.before + asked : null, ninth, first, habit: previous && R.compare(previous, match.history, target), known: past.length });
    later(TIME.REPLAY, home);
  }
  function home() {
    if (timer !== null) { clear(timer); timer = null; }
    phase = 'idle'; match = null; past = [];
    both({ type: 'home' });
  }
  room.subscribe(m => {
    if (m.type === 'restart') return start(!!m.again, m.by === 'second');
    if (m.type === 'home') return home();
    if (m.type === 'bigOn') { shown.forEach(x => room.send(x, 'big')); return goOn(); }
    if (m.type === 'bigOff') { lost = !!match; return; }
    if (!match) return;
    if (m.type === 'pick') {
      if (phase === 'scout' && m.n === match.seen + 1) return saw(m.lane);
      if (phase === 'open' && m.round === match.round && R.LANES[m.lane]) return lock(m.lane); /* anything else is early, stale or a double tap */
    }
    if (m.type === 'peek' && phase === 'offer' && m.round === match.round) return answer(!!m.look);
    if (m.type === 'heard' && m.round === match.round && (phase === 'call' || phase === 'offer' || phase === 'open') && !match.looked) {
      if (phase === 'offer') asked = 0; /* the peek was not answered yet, so it moves to the next round */
      frozen = 0;
      return show('scrapped', match.scrap(), TIME.SCRAP);
    }
    if (m.type === 'go' && phase === 'nobig') return goOn(); /* the fan plays on alone */
    if (m.type === 'go' && phase === 'pause') { frozen = 0; return call(); }
    /* the report is open, or somebody touched it: count down again from here */
    if (m.type === 'reading' && phase === 'end') { toBig({ type: 'report' }); room.send({ type: 'leaving', ms: TIME.HOME }, 'fan'); later(TIME.HOME, home); }
  }, 'host');
  return { get phase() { return phase; } };
}

const api = { TIME, createLocalRoom, createHost };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Room = api;
})(this);
