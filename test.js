'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('crypto');
const fs = require('fs'), path = require('path'), file = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const R = require('./rules.js');
const Room = require('./room.js');
const B = require('./bots.js'), { BOTS, BAITER, INSIDER, measure } = B;
const hist = s => s.map(([pick, read]) => ({ pick, read: read === null ? null : !!read }));
/* a match with the scouting picks already made */
const scouted = (opts, picks = [0, 2, 1, 2, 2, 0, 1, 2]) => { const m = R.createMatch(opts); picks.forEach(p => m.see(p)); return m; };

test('sha256 matches Node', () => {
  for (const m of ['', 'abc', '3|MID|0123456789abcdef', 'x'.repeat(200)])
    assert.equal(R.sha256(m), crypto.createHash('sha256').update(m).digest('hex'));
});

test('the call is fixed before the pick: any pick reveals the same call and hash', () => {
  for (let seed = 1; seed < 40; seed++) {
    const prefix = [0, 2, 1, 2].slice(0, seed % 5);
    const out = [0, 1, 2].map(last => {
      const m = scouted({ seed }); prefix.forEach(p => m.pick(p));
      const before = m.sealInfo(); const e = m.pick(last);
      assert.equal(e.hash, before.hash);
      assert.equal(R.sha256(e.text), before.hash);
      assert.equal(e.text.split('|')[1], R.LANES[e.call]);
      return e.call + before.hash;
    });
    assert.equal(new Set(out).size, 1);
  }
});

test('public seal info carries no call', () => {
  const m = scouted({ seed: 5 });
  assert.deepEqual(Object.keys(m.sealInfo()).sort(), ['hash', 'no', 'round']);
});

/* a pretend clock, so twenty seconds take no time */
function fakeClock() {
  let now = 0, n = 0; const jobs = new Map();
  return { set(f, ms) { jobs.set(++n, { at: now + ms, f }); return n; }, clear(id) { jobs.delete(id); }, get now() { return now; },
    run(ms) { const end = now + ms; for (;;) { const [id, j] = [...jobs].sort((a, b) => a[1].at - b[1].at)[0] || []; if (!j || j.at > end) break; now = j.at; jobs.delete(id); j.f(); } now = end; } };
}
const T = Room.TIME;
function booth(seed = 0) {
  const room = Room.createLocalRoom(), clock = fakeClock(), big = [], fan = [], order = [];
  const keep = (list, name) => m => { m.at = clock.now; list.push(m); order.push([name, m]); };
  room.subscribe(keep(big, 'big'), 'big'); room.subscribe(keep(fan, 'fan'), 'fan');
  let n = seed;
  const host = Room.createHost(room, () => [++n, n + 100], clock), send = m => room.send(m, 'host');
  const b = { room, clock, big, fan, order, host, send, cur: () => last(fan, 'sealed').round };
  b.begin = again => { send({ type: 'restart', again }); clock.run(T.BREATH); };
  b.scout = (lanes = [0, 2, 1, 2, 2, 0, 1, 2]) => { lanes.forEach((lane, i) => { send({ type: 'pick', n: i + 1, lane }); clock.run(T.LOOK); }); clock.run(T.HALF + T.NINE); };
  /* one called round. what: a lane, 'freeze' or 'heard'. look: what to do if the peek comes up */
  b.play = (what, look = false) => {
    const round = b.cur();
    if (what === 'heard') { send({ type: 'heard', round }); clock.run(T.SCRAP); return; }
    clock.run(T.LEAD);
    if (host.phase === 'offer') send({ type: 'peek', round, look });
    if (what === 'freeze') clock.run(look && last(fan, 'open').peeked ? T.STEW : T.PICK); else send({ type: 'pick', round, lane: what });
    clock.run(T.HOLD); clock.run(T.SHOW);
  };
  b.match = (lanes = [2, 0, 2, 1, 2, 2, 0, 2], look) => { b.begin(false); b.scout(); lanes.forEach(s => b.play(s, look)); return last(fan, 'end'); };
  return b;
}
const last = (list, type) => list.filter(m => m.type === type).pop();
const SECRET = ['call', 'why', 'kind', 'k', 'n', 'text', 'pick', 'lane'];

test('scouting: eight picks are watched, nothing is called, nobody is hurried', () => {
  const b = booth(); b.begin(false);
  assert.equal(last(b.fan, 'scout').of, 8);
  b.clock.run(15000); assert.equal(b.host.phase, 'scout'); /* no timer on these picks */
  b.scout([0, 0, 1, 2, 2, 2, 2, 0]);
  assert.equal(b.order.filter(([, m]) => m.type === 'crowd').length, 1); /* only round 1, after the half */
  assert.deepEqual(last(b.big, 'half').tally, [3, 1, 4]);
  const m = R.createMatch({ seed: 1 }); assert.equal(m.crowd(), null); assert.equal(m.pick(0), null); assert.equal(m.sealInfo(), null);
});

test("the fan's screen never gets the call before the pick, the big screen gets it every round", () => {
  for (let seed = 0; seed < 60; seed += 3) {
    const b = booth(seed); b.match();
    const calls = b.big.filter(m => m.type === 'crowd'); assert.equal(calls.length, 8);
    /* walk through every message in order. Between a call going up and its result, the fan is told nothing about it */
    let hidden = false;
    b.order.forEach(([who, m]) => {
      if (who === 'big' && m.type === 'crowd') { hidden = true; return; }
      if (m.type === 'reveal') { hidden = false; return; }
      if (who === 'fan' && hidden) {
        assert.ok(['sealed', 'offer', 'open', 'locked'].includes(m.type), m.type);
        assert.deepEqual(Object.keys(m).filter(k => SECRET.includes(k)), [], m.type);
      }
    });
    b.fan.filter(m => m.type === 'sealed').forEach((s, i) => {
      assert.deepEqual(Object.keys(s).sort(), ['at', 'hash', 'no', 'round', 'type']);
      const e = b.fan.filter(m => m.type === 'reveal')[i];
      assert.equal(e.call, calls[i].call); assert.equal(e.hash, s.hash); assert.equal(R.sha256(e.text), s.hash);
    });
    assert.equal(b.fan.some(m => ['crowd', 'watch', 'caughtPeeking', 'passed'].includes(m.type)), false);
  }
});

test('the crowd gets 1.5 seconds with the call before the buttons open, and early presses do nothing', () => {
  const b = booth(); b.begin(false); b.scout();
  for (let i = 1; i <= 8; i++) {
    const up = last(b.big, 'crowd').at;
    b.send({ type: 'pick', round: i, lane: 0 }); b.clock.run(T.LEAD - 1); b.send({ type: 'pick', round: i, lane: 0 });
    assert.equal(b.host.phase, 'call'); b.clock.run(1);
    if (b.host.phase === 'offer') b.send({ type: 'peek', round: i, look: false });
    assert.equal(last(b.fan, 'open').at - up, 1500); assert.equal(last(b.big, 'open').at, last(b.fan, 'open').at);
    b.send({ type: 'pick', round: i, lane: 1 }); b.clock.run(T.HOLD + T.SHOW);
  }
  assert.equal(b.fan.filter(m => m.type === 'reveal').length, 8);
});

test('one peek a match, at a round that changes, showing the same sealed call', () => {
  const at = new Set();
  for (let seed = 0; seed < 80; seed++) {
    const b = booth(seed), end = b.match(undefined, true), p = b.fan.filter(m => m.type === 'peeked');
    assert.equal(b.fan.filter(m => m.type === 'offer').length, 1); assert.equal(p.length, 1);
    const r = end.log[p[0].round - 1];
    assert.equal(r.peeked, true); assert.equal(p[0].call, r.call); assert.equal(p[0].why, r.why);
    assert.equal(p[0].call, b.big.filter(m => m.type === 'crowd')[p[0].round - 1].call); /* what the crowd was looking at */
    assert.equal(R.sha256(r.text), b.fan.filter(m => m.type === 'sealed')[p[0].round - 1].hash); /* fixed before the peek */
    at.add(p[0].round);
  }
  assert.deepEqual([...at].sort(), [3, 4, 5, 6, 7]);
});

test('only the big screen is told that the fan peeked', () => {
  const b = booth(); b.match(undefined, true);
  assert.equal(b.big.filter(m => m.type === 'caughtPeeking').length, 1);
  assert.equal(b.fan.filter(m => m.type === 'caughtPeeking').length, 0);
  assert.equal(b.big.filter(m => m.type === 'peeked').length, 0);
});

test('a peek cannot be taken in any other round, or twice', () => {
  const b = booth(); b.begin(false); b.scout();
  b.send({ type: 'peek', round: 1, look: true }); b.clock.run(T.LEAD); b.send({ type: 'peek', round: 1, look: true });
  assert.equal(b.fan.some(m => m.type === 'peeked'), false);
  const m = scouted({ seed: 1, offer: 3 }); assert.equal(m.look(), null); m.pick(0); m.pick(0);
  assert.ok(m.look()); assert.equal(m.look(), null);
});

test('a peeked round is left out of the score, whatever the fan does with it', () => {
  for (let lane = 0; lane < 3; lane++) {
    const m = scouted({ seed: 9, offer: 4 }); [2, 2, 2].forEach(p => m.pick(p));
    const before = m.score(); m.look(); const e = m.pick(lane);
    assert.equal(e.counted, false); assert.equal(e.read, null); assert.deepEqual(m.score(), before);
    while (!m.over) m.pick(1);
    const q = R.result(m.log); assert.equal(q.counted, 7); assert.equal(q.peekNo, 12);
    assert.equal(q.read, m.log.filter(x => x.round !== 4 && x.read).length);
    const b = R.basis(m.log); assert.equal(b.pattern.n + b.guess.n, 7);
  }
  const m = scouted({ seed: 9, offer: 1 }); m.look(); assert.equal(m.freeze().read, null); assert.equal(m.score().read, 0);
});

test('nobody looks: the match says when the chance was, and all eight rounds count', () => {
  const end = booth(4).match(undefined, false);
  assert.ok(end.offer >= 3 && end.offer <= 7); assert.equal(end.result.peeked, false); assert.equal(end.result.counted, 8);
  /* saying nothing for four seconds is the same as not looking */
  const b = booth(4); b.begin(false); b.scout(); while (b.host.phase !== 'offer') { b.send({ type: 'pick', round: b.cur(), lane: 0 }); b.clock.run(50); }
  b.clock.run(T.OFFER); assert.equal(b.host.phase, 'open'); assert.equal(last(b.fan, 'open').peeked, false); assert.equal(b.big.filter(m => m.type === 'passed').length, 1);
});

test('"I heard that" scraps the round before the pick, never after it', () => {
  const b = booth(); b.begin(false); b.scout();
  b.play('heard');
  const s = last(b.fan, 'scrapped'); assert.deepEqual(Object.keys(s).filter(k => SECRET.includes(k)), []); /* it does not confirm what was heard */
  assert.equal(last(b.big, 'scrapped').counted, false); assert.equal(last(b.big, 'scrapped').pick, null);
  assert.equal(b.cur(), 2);
  b.clock.run(T.LEAD); b.send({ type: 'pick', round: 2, lane: 0 }); b.send({ type: 'heard', round: 2 }); /* too late: already locked */
  b.clock.run(T.HOLD); b.send({ type: 'heard', round: 2 });
  assert.equal(b.fan.filter(m => m.type === 'scrapped').length, 1); assert.equal(last(b.fan, 'reveal').counted, true);
  b.clock.run(T.SHOW); for (let i = 3; i <= 8; i++) b.play(1);
  const q = last(b.fan, 'end').result; assert.equal(q.counted, 7); assert.deepEqual(q.heard, [9]);
});

test('scrapping the round with the peek moves the peek on, and it is still offered once', () => {
  const m = scouted({ seed: 1, offer: 3 }); m.pick(0); m.pick(0); m.scrap(); assert.equal(m.offer, 4); assert.ok(m.look());
  for (let seed = 0; seed < 30; seed++) {
    const b = booth(seed); b.begin(false); b.scout(); let once = false;
    while (b.host.phase !== 'end') {
      b.clock.run(T.LEAD);
      if (b.host.phase === 'offer') { if (!once) { once = true; b.send({ type: 'heard', round: b.cur() }); b.clock.run(T.SCRAP); continue; } b.send({ type: 'peek', round: b.cur(), look: true }); }
      b.send({ type: 'pick', round: b.cur(), lane: 2 }); b.clock.run(T.HOLD + T.SHOW);
    }
    const end = last(b.fan, 'end'); assert.equal(end.result.peeked, true); assert.equal(end.result.counted, 6); assert.equal(end.offerNo, end.result.peekNo); assert.equal(end.offerNo, 8 + end.offer);
  }
});

test('a later "I heard that" does not wipe the peek from the ending, taken or not', () => {
  for (const look of [true, false]) for (let seed = 0; seed < 30; seed++) {
    const b = booth(seed); b.begin(false); b.scout(); let at = 0;
    while (b.host.phase !== 'end') {
      if (at && b.cur() > at) { b.play('heard'); continue; } /* somebody shouts in every round after the peek */
      b.play(2, look); const o = last(b.fan, 'offer'); if (o) at = o.round;
    }
    const end = last(b.fan, 'end'); assert.ok(at >= 3 && at <= 7);
    assert.equal(end.offer, at); assert.equal(end.result.peeked, look); assert.equal(b.fan.filter(m => m.type === 'offer').length, 1);
  }
});

test('after a round without a pick the analyst draws again, so the call just heard is no free answer', () => {
  let same = 0, n = 0;
  for (let seed = 0; seed < 400; seed++) for (const how of ['scrap', 'freeze']) {
    const m = scouted({ seed, offer: 7 }, [2, 2, 0, 2, 1, 2, 2, 0]), was = m.crowd().call; m[how](); n++; if (m.crowd().call === was) same++;
  }
  assert.ok(same / n > .2 && same / n < .7, String(same / n)); /* repeating it every time would be 1 */
});

test('after a peek it is too late to say "I heard that"', () => {
  const b = booth(2); b.begin(false); b.scout();
  while (!b.fan.some(m => m.type === 'peeked')) { b.clock.run(T.LEAD); if (b.host.phase === 'offer') b.send({ type: 'peek', round: b.cur(), look: true }); else { b.send({ type: 'pick', round: b.cur(), lane: 0 }); b.clock.run(T.HOLD + T.SHOW); } }
  b.send({ type: 'heard', round: b.cur() }); assert.equal(b.fan.some(m => m.type === 'scrapped'), false);
});

test('every round scrapped: the match still ends, with nothing to score', () => {
  const end = booth().match(Array(8).fill('heard'));
  assert.equal(end.result.counted, 0); assert.equal(end.result.rate, null); assert.equal(end.offer, null);
});

test('freezing counts as read, cannot be undone, and teaches the analyst nothing', () => {
  const b = booth(); b.begin(false); b.scout();
  b.clock.run(T.LEAD + T.PICK); b.send({ type: 'pick', round: 1, lane: 0 }); b.clock.run(T.HOLD);
  assert.equal(last(b.fan, 'reveal').round, 1); assert.equal(last(b.fan, 'reveal').froze, true);
  assert.deepEqual(last(b.fan, 'reveal').score, { read: 1, fooled: 0, counted: 1, froze: 1 });
  b.clock.run(T.SHOW); for (let i = 2; i <= 8; i++) b.play(2);
  const end = last(b.fan, 'end'), q = end.result;
  assert.equal(end.log.length, 8); assert.equal(q.froze, 1); assert.equal(q.picks, 7); assert.equal(q.read, q.hit + 1);
  assert.equal(end.picks.length, 15); /* 8 scouting + 7 */
});

test('the report goes back to the start by itself, 20 seconds after the last touch', () => {
  const b = booth(); b.match(); assert.equal(b.host.phase, 'end');
  b.clock.run(12000); b.send({ type: 'reading' }); assert.equal(last(b.fan, 'leaving').ms, 20000);
  b.clock.run(19000); assert.equal(b.host.phase, 'end');
  b.send({ type: 'reading' }); b.clock.run(19999); assert.equal(b.host.phase, 'end'); /* a touch starts the count again */
  b.clock.run(1); assert.equal(b.host.phase, 'idle');
  assert.equal(b.fan[b.fan.length - 1].type, 'home'); assert.equal(b.big[b.big.length - 1].type, 'home');
  b.begin(false); assert.equal(last(b.fan, 'start').number, 1); assert.equal(last(b.fan, 'start').scout, 8); /* the next fan is a stranger */
});

test('a fan who walks away never blocks the booth, wherever they left', () => {
  const stops = { scouting: b => b.begin(false), called: b => { b.begin(false); b.scout(); }, 'replay closed': b => b.match() };
  for (const [name, go] of Object.entries(stops)) {
    const b = booth(); go(b); b.clock.run(45000);
    assert.equal(b.host.phase, 'idle', name); assert.equal(b.fan[b.fan.length - 1].type, 'home', name);
  }
  const b = booth(); b.begin(false); b.scout(); b.clock.run(2 * (T.LEAD + T.PICK + T.HOLD + T.SHOW)); assert.equal(b.host.phase, 'pause');
  b.send({ type: 'go' }); assert.equal(b.cur(), 3); assert.equal(b.host.phase, 'call');
});

test('double taps, stale rounds, bad lanes and extra picks are ignored', () => {
  const b = booth(); b.begin(false);
  b.send({ type: 'pick', n: 1, lane: 0 }); b.send({ type: 'pick', n: 1, lane: 0 }); b.clock.run(T.LOOK); b.send({ type: 'pick', n: 1, lane: 0 }); b.send({ type: 'pick', n: 2, lane: 7 });
  assert.equal(last(b.fan, 'scout').n, 2);
  for (let i = 2; i <= 8; i++) { b.send({ type: 'pick', n: i, lane: 0 }); b.clock.run(T.LOOK); }
  b.clock.run(T.HALF + T.NINE + T.LEAD);
  b.send({ type: 'pick', round: 2, lane: 0 }); b.send({ type: 'pick', round: 1, lane: 7 }); assert.equal(b.host.phase, 'open');
  b.send({ type: 'pick', round: 1, lane: 0 }); b.send({ type: 'pick', round: 1, lane: 1 }); b.clock.run(T.HOLD);
  assert.equal(b.fan.filter(m => m.type === 'reveal').length, 1); assert.equal(last(b.fan, 'reveal').pick, 0);
  const m = scouted({ seed: 3 }); assert.equal(m.see(0), false); for (let i = 0; i < 8; i++) m.pick(0);
  assert.equal(m.pick(0), null); assert.equal(m.freeze(), null); assert.equal(m.scrap(), null); assert.equal(m.history.length, 16); assert.equal(m.sealInfo(), null);
});

test('same seed and picks give the same match', () => {
  const run = () => { const m = scouted({ seed: 99, salt: 1 }); [0,1,2,0,1,2,0,1].forEach(p => m.pick(p)); return m.log; };
  assert.deepEqual(run(), run());
});

test('vote is a probability and round 1 is a fair random guess', () => {
  const counts = [0, 0, 0], r = R.rng(4);
  for (let i = 0; i < 30000; i++) counts[R.predict([], r).call]++;
  counts.forEach(c => assert.ok(Math.abs(c / 30000 - 1/3) < .01));
  const v = R.predict(hist([[0,1],[1,0],[1,0]]), r).vote;
  assert.ok(Math.abs(v[0] + v[1] + v[2] - 1) < 1e-9);
});

test('a player who never moves gets read', () => {
  const m = scouted({ seed: 8 }, Array(8).fill(2)); for (let i = 0; i < 8; i++) m.pick(2);
  assert.equal(m.score().read, 8);
});

test('die roller is read about a third of the time in the match and in a rematch, insider far less', () => {
  measure(BOTS[0], 1500, 1).hit.forEach(v => assert.ok(Math.abs(v - 1/3) < .02, String(v)));
  assert.ok(measure(INSIDER, 100, 1).hit[0] < .12);
});

test('after scouting, a player with a steady habit is read more often than a die', () => {
  for (const b of BOTS.slice(2)) { const h = measure(b, 600, 2).hit; assert.ok(h[0] > .42, b.id + ' ' + h); }
});

test('a fan who baits the scouting is read less than a die, and no single counter beats the vote on every habit', () => {
  assert.ok(measure(BAITER, 1500, 3).hit[0] < .31);
  const rows = require('./results.json').rows.filter(r => ['leaver', 'alternator', 'favourite', 'rotator'].includes(r.id)); assert.equal(rows.length, 4);
  R.EXPERTS.forEach(e => assert.ok(rows.some(r => r.alone[e.id] < r.hit[0]), e.id));
});

test('evidence sentences count what happened', () => {
  const card = R.evidence(hist([[0,1],[2,1],[2,0],[2,0],[1,1],[2,1],[2,0],[2,0]]));
  const all = card.items.map(i => i.text).join(' ');
  assert.match(all, /You went BOT 6 of 8 times\./);
  assert.match(all, /After being read, you went BOT 4 of 4 times\./);
  assert.ok(card.items.every(i => i.chance > 0 && i.chance <= 1));
  assert.ok(card.items.filter(i => i.n < 5).every(i => i.small));
});

test('evidence says so when nothing stands out', () => {
  const card = R.evidence(hist([[0,0],[0,1],[1,0],[2,0],[2,1],[1,0],[0,0],[2,0]]));
  assert.equal(card.clear, card.items.length > 0 && card.items[0].chance <= R.CLEAR);
  const r = R.rng(3);
  for (let n = 0; n < 500; n++) {
    const c = R.evidence(Array.from({ length: 8 }, () => ({ pick: Math.floor(r() * 3), read: r() < 1/3 })));
    assert.ok(c.items.every(i => i.chance <= .5));
  }
});

test('chance figures', () => {
  assert.ok(Math.abs(R.atLeast(0, 8, 1/3) - 1) < 1e-12);
  assert.ok(Math.abs(R.atLeast(8, 8, 1/3) - 1/6561) < 1e-12);
  assert.equal(R.anyLaneAtLeast(3, 8), 1);
  assert.ok(Math.abs(R.anyLaneAtLeast(8, 8) - 3/6561) < 1e-12);
});

test('a rematch skips scouting, remembers the player and compares both matches', () => {
  const b = booth(); b.begin(false); b.scout(Array(8).fill(2)); for (let i = 0; i < 8; i++) b.play(2);
  const one = last(b.fan, 'end'); assert.equal(one.first, null);
  b.begin(true);
  const s = last(b.fan, 'start'); assert.equal(s.number, 2); assert.equal(s.scout, 0); assert.ok(s.target);
  assert.equal(b.host.phase, 'call'); for (let i = 0; i < 8; i++) b.play(2);
  const two = last(b.fan, 'end');
  assert.equal(two.first.read, one.result.read); assert.equal(two.known, 16); assert.equal(two.result.read, 8); assert.equal(two.habit.verdict, 'still');
  b.begin(false); assert.equal(last(b.fan, 'start').number, 1); assert.equal(last(b.fan, 'start').target, null);
});

test('a broken habit is reported as broken', () => {
  const h = a => hist(a.map(p => [p, 0]));
  const item = R.evidence(h([2,2,2,2,2,2,2,2])).items.find(i => i.id === 'favourite');
  assert.equal(R.compare(h([2,2,2,2,2,2,2,2]), h([0,1,0,1,2,0,1,0]), item).verdict, 'broken');
  R.evidence(h([0,1,2,0,1,2,0,1])).items.forEach(i => assert.equal(R.habit(h([0,1,2,0,1,2,0,1]), i).k, i.k));
});

test('every evidence item recounts to its own numbers', () => {
  const r = R.rng(12);
  for (let n = 0; n < 2000; n++) {
    const h = Array.from({ length: 8 }, () => ({ pick: Math.floor(r() * 3), read: r() < .4 }));
    R.evidence(h).items.forEach(i => { const c = R.habit(h, i); assert.deepEqual([c.k, c.n], [i.k, i.n]); });
  }
});

const play = (pickAt, seed = 5) => { const m = R.createMatch({ seed }); for (let i = 0; i < 16; i++) i < 8 ? m.see(pickAt(i)) : m.pick(pickAt(i)); return m.history; };

test('card: swapping between two lanes is the headline', () => {
  for (let seed = 1; seed < 50; seed++) {
    const card = R.evidence(play(i => i % 2, seed));
    assert.equal(card.items[0].text, `You swapped between ${R.LANES[0]} and ${R.LANES[1]} all 16 times.`);
    assert.ok(card.clear);
  }
});

test('card: turning the same way is named', () => {
  for (const [step, way] of [[1, 'down'], [2, 'up']]) {
    const card = R.evidence(play(i => (i * step) % 3));
    assert.match(card.items[0].text, new RegExp('You moved ' + way + ' the map .* 15 of 15 times'));
    assert.ok(card.clear);
  }
});

test('card: one lane only is named', () => {
  const card = R.evidence(play(() => 2));
  assert.equal(card.items[0].text, 'You went BOT 16 of 16 times.');
  assert.ok(card.clear);
});

test('card: a die roller is rarely told it has a clear habit', () => {
  const r = R.rng(77); let clear = 0; const N = 3000;
  for (let n = 0; n < N; n++) if (R.evidence(play(() => Math.floor(r() * 3), n + 1)).clear) clear++;
  assert.ok(clear / N < .12, String(clear / N));
});

test('card: new patterns recount to their own numbers', () => {
  for (const f of [i => i % 2, i => i % 3, i => [0,1,0,1,0,2,0,2][i % 8], i => [0,1,1,0,1,1,0,1][i % 8]]) {
    const h = play(f);
    R.evidence(h).items.forEach(i => { const c = R.habit(h, i); assert.deepEqual([c.k, c.n], [i.k, i.n], i.id); });
  }
});

test('the reason is sealed together with the call', () => {
  const m = scouted({ seed: 12 });
  for (let i = 0; i < 8; i++) { const shown = m.crowd(), e = m.pick([2, 2, 0, 2][i % 4]); assert.equal(e.why, shown.why); assert.deepEqual(e.text.split('|').slice(1, 3), [R.LANES[e.call], e.why]); }
});

test('a pattern call has been counted at least twice in this player own picks', () => {
  const r = R.rng(21), go = () => r() < .5 ? 2 : Math.floor(r() * 3); let seen = 0;
  for (let n = 0; n < 300; n++) {
    const m = R.createMatch({ seed: n + 1 }); while (m.scouting) m.see(go()); while (!m.over) m.pick(go());
    const picks = m.history.map(x => x.pick);
    m.log.forEach((e, i) => {
      if (e.kind !== 'pattern') return assert.match(e.why, /^Hunch/);
      seen++; assert.ok(e.k >= 2 && e.k <= e.n && e.n <= 8 + i); assert.match(e.why, new RegExp(`(^| )${e.k} of (${e.n} times|${e.n} picks so far|the first ${e.n} picks)\\.$`));
      const went = new RegExp(`^~went (${R.LANES.join('|')}) in `).exec(e.why); /* recount the plainest reason by hand */
      if (went) assert.equal(picks.slice(0, 8 + i).filter(x => R.LANES[x] === went[1]).length, e.k);
    });
    const b = R.basis(m.log);
    assert.equal(b.pattern.n + b.guess.n, 8); assert.equal(b.pattern.hit + b.guess.hit, m.score().read);
    if (b.caught) assert.ok(m.log[b.caught.round - 1].read && m.log[b.caught.round - 1].kind === 'pattern'); else assert.equal(b.pattern.hit, 0);
  }
  assert.ok(seen > 300);
});

test('never and rarely are not mixed up', () => {
  const tip = a => (R.evidence(hist(a.map(p => [p, null]))).items.find(i => i.id === 'no-repeat') || {}).tip;
  assert.match(tip([0,1,0,2,1,2,0,1,0,2,1,2,0,1,2,0]), /You never did it/);
  assert.match(tip([0,0,1,0,2,1,2,0,1,0,2,1,2,0,1,2]), /You rarely did it/);
});

test('the numbers on the screen belong to this version of the game', () => {
  const saved = require('./results.json'); assert.equal(saved.scout, R.SCOUT); assert.equal(saved.rounds, R.ROUNDS);
  saved.rows.forEach(x => { assert.equal(x.hit.length, 2); assert.ok(x.nine >= 0 && x.nine <= 1); assert.equal(Object.keys(x.alone).length, 7); });
  assert.ok(saved.card.named < .1 && saved.card.still < .05); assert.equal(saved.rows[saved.rows.length - 1].id, 'insider');
});

/* ---------- the coach's note ---------- */
const roll = (r, seed) => { const m = R.createMatch({ seed }), go = () => Math.floor(r() * 3); while (m.scouting) m.see(go()); while (!m.over) m.pick(go()); return m; };
test('the big line of the report names a habit only when it is clear, and never next to "as well as a die"', () => {
  const r = R.rng(31); let named = 0; const N = 3000, TIPS = new RegExp('home #|allowed|streak|option|sometimes|reflex|Skip the #|Two #s|Turn the other|pick something other|same # twice'.replace(/#/g, R.LANE));
  for (let n = 0; n < N; n++) {
    const m = roll(r, n + 1), card = R.evidence(m.history), q = R.result(m.log), t = R.note(card, q, null);
    assert.equal(t.habit, card.clear); assert.equal(TIPS.test(t.big), card.clear, t.big);
    if (card.clear) named++; else assert.match(t.small, /^(Faint hint: |Not even a faint hint)/);
    if (q.chance > .05) assert.doesNotMatch(t.big, /yet no single habit/);
  }
  assert.ok(named / N < .12, String(named / N));
});
test('after a rematch: "still" needs a clear habit and a real count, and the note agrees with it', () => {
  const r = R.rng(32); let asked = 0, still = 0; const N = 4000;
  for (let n = 0; n < N; n++) {
    const one = roll(r, n + 1), card = R.evidence(one.history);
    if (!card.clear) continue;
    asked++;
    const again = R.createMatch({ seed: n + 9999, scout: 0, prior: one.history }); while (!again.over) again.pick(Math.floor(r() * 3));
    const h = R.compare(one.history, again.history, card.items[0]), next = R.evidence(again.history), t = R.note(next, R.result(again.log), h);
    if (h.verdict === 'still') { still++; assert.ok(R.atLeast(h.after.k, h.after.n, h.after.die) <= .2); assert.equal(t.habit, true); }
    if (h.verdict === 'broken' && !next.clear) assert.equal(t.big, 'They had a habit on you. You dropped it.');
  }
  assert.ok(asked > 200); assert.ok(still / N < .05, String(still / N));
  /* a mixed first match leaves nothing to look for */
  const b = booth(3); b.begin(false); b.scout([0, 1, 1, 2, 0, 0, 2, 1]); [2, 0, 2, 2, 1, 0, 1, 1].forEach(s => b.play(s));
  assert.equal(last(b.fan, 'end').card.clear, false); b.begin(true); assert.equal(last(b.fan, 'start').target, null);
  for (let i = 0; i < 8; i++) b.play(i % 3); assert.equal(last(b.fan, 'end').habit, null);
});
test('a hunch says what was seen once, and it was seen exactly once', () => {
  const r = R.rng(41); let seen = 0;
  for (let n = 0; n < 1500; n++) {
    const m = roll(r, n + 1), picks = m.history.map(x => R.LANES[x.pick]);
    m.log.forEach((e, i) => {
      if (e.kind === 'pattern') return;
      assert.doesNotMatch(e.why, /seen once before|nothing repeats yet| 1 of \d| 0 of \d/);
      const x = new RegExp('^Hunch: after (S)(?: then (S))?, ~went (S) once\\.$'.replace(/S/g, R.LANES.join('|'))).exec(e.why); if (!x) return;
      seen++; const past = picks.slice(0, 8 + i), k = x[2] ? 2 : 1, tail = x[2] ? [x[1], x[2]] : [x[1]];
      assert.deepEqual(past.slice(-k), tail);
      assert.equal(past.filter((p, j) => j >= k && p === x[3] && tail.every((t, z) => past[j - k + z] === t)).length, 1);
    });
  }
  assert.ok(seen > 100, String(seen));
});

/* ---------- either window can go away ---------- */
const view = list => { /* what the big screen shows after these messages: the last full screen and what was put on top of it */
  const FULL = ['home', 'start', 'watch', 'saw', 'half', 'nine', 'crowd', 'reveal', 'scrapped', 'pause', 'end']; const i = list.findLastIndex(m => FULL.includes(m.type));
  const top = new Map(); list.slice(i).forEach(m => { const x = { ...m }; delete x.at; top.set(m.type, x); }); return [...top.values()];
};
test('a big screen that is reloaded at any moment gets exactly what it was showing', () => {
  for (let seed = 0; seed < 12; seed++) {
    const b = booth(seed); let checks = 0;
    const reload = () => { const before = view(b.big), n = b.big.length, fan = b.fan.length; b.send({ type: 'bigOff' }); b.send({ type: 'bigOn' }); assert.deepEqual(view(b.big.slice(n)), before); assert.equal(b.fan.length, fan); checks++; }; /* and the fan is told nothing */
    b.begin(false); reload();
    [0, 2, 1, 2, 2, 0, 1, 2].forEach((lane, i) => { b.send({ type: 'pick', n: i + 1, lane }); reload(); b.clock.run(T.LOOK); reload(); }); b.clock.run(T.HALF); reload(); assert.equal(b.host.phase, 'nine'); b.clock.run(T.NINE);
    for (let i = 1; i <= 8; i++) {
      reload(); b.clock.run(T.LEAD); reload();
      if (b.host.phase === 'offer') { b.send({ type: 'peek', round: i, look: seed % 2 === 0 }); reload(); }
      b.send({ type: 'pick', round: i, lane: 2 }); reload(); b.clock.run(T.HOLD); reload(); b.clock.run(T.SHOW);
    }
    reload(); b.send({ type: 'reading' }); reload(); b.clock.run(T.HOME); reload();
    assert.equal(b.big[b.big.length - 1].type, 'home'); assert.ok(checks > 40);
    assert.equal(b.fan.filter(m => m.type === 'reveal').length, 8); assert.equal(b.fan.some(m => m.type === 'nobig'), false);
  }
});
test('a big screen that comes back in the middle of a match stops its waiting preview first (comeback.html looks at the real screens)', () => {
  const a = require('fs').readFileSync(__dirname + '/app.js', 'utf8'), i = a.indexOf("if (away && t !== 'home') { ++run; away = false;"); assert.ok(i > 0 && i < a.indexOf('f(e.data);', i));
});
test('reloading the big screen never sends the fan a call before the pick', () => {
  for (let seed = 0; seed < 20; seed++) {
    const b = booth(seed); b.begin(false); b.scout();
    for (let i = 1; i <= 8; i++) {
      const n = b.fan.length; b.send({ type: 'bigOff' }); b.clock.run(400); b.send({ type: 'bigOn' }); b.clock.run(T.LEAD - 400); b.send({ type: 'bigOn' });
      if (b.host.phase === 'offer') b.send({ type: 'peek', round: i, look: false });
      b.send({ type: 'bigOff' }); b.send({ type: 'bigOn' });
      b.fan.slice(n).forEach(m => assert.deepEqual(Object.keys(m).filter(k => SECRET.includes(k)), [], m.type));
      b.send({ type: 'pick', round: i, lane: 1 }); b.clock.run(T.HOLD + T.SHOW);
    }
  }
});
test('a big screen that stays closed stops the match between two rounds, and it goes on when the screen is back', () => {
  const b = booth(6); b.begin(false); b.scout(); b.clock.run(T.LEAD); b.send({ type: 'bigOff' });
  b.send({ type: 'pick', round: 1, lane: 0 }); b.clock.run(T.HOLD + T.SHOW); /* the round that was running is finished */
  assert.equal(b.host.phase, 'nobig'); assert.equal(b.fan[b.fan.length - 1].type, 'nobig'); assert.deepEqual(Object.keys(b.fan[b.fan.length - 1]).sort(), ['at', 'type']);
  const calls = b.big.filter(m => m.type === 'crowd').length; b.clock.run(5000); assert.equal(b.big.filter(m => m.type === 'crowd').length, calls);
  b.send({ type: 'bigOn' }); assert.equal(b.host.phase, 'call'); assert.equal(b.cur(), 2); assert.equal(last(b.big, 'crowd').round, 2);
  for (let i = 2; i <= 8; i++) b.play(1); assert.equal(last(b.fan, 'end').log.length, 8);
  /* or the fan plays on alone, and is not asked again */
  const c = booth(6); c.begin(false); c.send({ type: 'pick', n: 1, lane: 0 }); c.send({ type: 'bigOff' }); c.clock.run(T.LOOK); assert.equal(c.host.phase, 'nobig');
  c.send({ type: 'go' }); assert.equal(c.host.phase, 'scout'); for (let i = 2; i <= 8; i++) { c.send({ type: 'pick', n: i, lane: 0 }); c.clock.run(T.LOOK); } c.clock.run(T.HALF + T.NINE); assert.equal(c.host.phase, 'call');
  /* or everybody leaves */
  const d = booth(6); d.begin(false); d.send({ type: 'pick', n: 1, lane: 0 }); d.send({ type: 'bigOff' }); d.clock.run(T.LOOK + T.AWAY); assert.equal(d.host.phase, 'idle'); assert.equal(d.big[d.big.length - 1].type, 'home');
  /* a match that starts without a big screen is never stopped */
  const e = booth(6); e.send({ type: 'bigOff' }); e.match(); assert.equal(e.fan.some(m => m.type === 'nobig'), false);
});

test('what the text says about the peek, the shouted call, the word hunch and the ten fans is what the code does', () => {
  const file = f => require('fs').readFileSync(require('path').join(__dirname, f), 'utf8'), front = file('SUBMISSION.md'), text = file('MEASUREMENTS.md'), app = file('app.js');
  assert.ok(front.includes(`drawn by lot from ${R.PEEK[0] + 8} to ${R.PEEK[1] + 8}`));
  let same = 0, all = 0; for (let seed = 1; seed <= 600; seed++) { const m = scouted({ seed, offer: 7 }, [2, 2, 0, 2, 1, 2, 2, 0]), was = m.crowd().call; m.scrap(); all++; if (m.crowd().call === was) same++; }
  assert.ok(same > all * .3 && same < all * .8 && front.includes('It can be the shouted lane again'));
  assert.doesNotMatch(app + file('rules.js'), /'[^'\n]*(only guessing|was a guess|only guessed)[^'\n]*'/); assert.ok(front.includes('It says "Hunch" when no count pushed at least half as hard as the strongest counter, or when the one it reads out pushed less than a quarter as hard'));
  const tail = (p, k) => { let s = 0; for (let i = k; i <= 80; i++) { let c = 1; for (let j = 0; j < i; j++) c = c * (80 - j) / (j + 1); s += c * p ** i * (1 - p) ** (80 - i); } return s; };
  assert.ok(tail(1 / 3, 35) < .05 && tail(1 / 3, 34) > .05); assert.ok(text.includes(`happens by chance in ${Math.round(tail(1 / 3, 35) * 100)}% of such tests`) && text.includes(`only ${Math.round(tail(.4, 35) * 100)}% of the time`) && front.includes('at 35 or more'));
});
test('the numbers in MEASUREMENTS.md and SUBMISSION.md are the ones in results.json', () => {
  const file = n => require('fs').readFileSync(require('path').join(__dirname, n), 'utf8');
  const saved = require('./results.json'), text = file('MEASUREMENTS.md'), front = file('SUBMISSION.md'), pc = v => (v * 100).toFixed(1) + '%';
  const table = text.split('\n').filter(l => /^\| .*%/.test(l)).slice(0, saved.rows.length).map(l => l.split('|').slice(2, 8).map(x => x.trim()));
  assert.deepEqual(table, saved.rows.map(r => [r.nine, ...r.hit, r.naive[0], r.alone.step, r.pair].map(pc)));
  const row = id => saved.rows.find(r => r.id === id), gaps = ['leaver', 'alternator', 'favourite', 'rotator'].map(id => (row(id).hit[0] - row(id).alone['after-lane']) * 100);
  const five = saved.rows.filter(r => ['leaver', 'alternator', 'favourite', 'rotator', 'baiter'].includes(r.id)), mean = f => pc(five.reduce((a, r) => a + f(r), 0) / five.length), kinds = saved.rows.map(r => r.reasons);
  for (const s of [`the two averaged read ${mean(r => r.pair)} and our seven ${mean(r => r.hit[0])}`, `${Math.min(...kinds).toFixed(1)} to ${Math.max(...kinds).toFixed(1)} different counters`, `In a rematch it is ${pc(saved.card.rematch)}`, `named a habit in ${pc(saved.card.named)}`, `After a rematch ${pc(saved.card.still)} were told`, `reads them ${pc(row('leaver').alone.outcome)} of the time, and our vote ${pc(row('leaver').hit[0])}`,
    `is read ${pc(row('baiter').hit[0])} of the time`, `${Math.min(...gaps).toFixed(1)} to ${Math.max(...gaps).toFixed(1)} points behind`, `4 or more times in ${Math.round(R.atLeast(4, 8, 1/3) * 100)}% of matches`]) assert.ok(text.includes(s), s);
  five.filter(r => r.id !== 'favourite').forEach(r => assert.ok(r.alone.step >= r.hit[0], r.id)); /* "one counter alone matches or beats us on the other four" */
  for (const s of [`| Rolls a die | ${pc(row('die').hit[0])} |`, `| ${pc(row('favourite').hit[0])} |`, `reads the home-lane fan ${pc(row('favourite').naive[0])} of the time`, `(${pc(row('die').hit[0])}, ${pc(row('favourite').hit[0])})`,
    `About ${Math.round(saved.time.quick.seconds)} seconds for a quick fan and ${Math.round(saved.time.slow.seconds)} for a slow one`]) assert.ok(front.includes(s), s);
  for (const n of ['MEASUREMENTS.md', 'SUBMISSION.md', 'README.md']) assert.doesNotMatch(file(n), /\bsites?\b|\battack|\bA, MID/i, n);
});

/* ---------- pick nine ---------- */
test('the first call is pick nine everywhere: screens, seal, log, report. A rematch goes on from 17', () => {
  const b = booth(11); b.begin(false); b.scout([2, 2, 0, 2, 1, 2, 2, 0]);
  assert.equal(last(b.fan, 'sealed').no, 9); assert.equal(last(b.big, 'crowd').no, 9); assert.equal(last(b.big, 'crowd').round, 1);
  [2, 0, 2, 1, 2, 2, 0, 2].forEach(s => b.play(s));
  const one = last(b.fan, 'end'); assert.deepEqual(one.log.map(r => r.no), [9, 10, 11, 12, 13, 14, 15, 16]);
  one.log.forEach(r => assert.equal(r.text.split('|')[0], String(r.no)));
  assert.deepEqual(one.ninth, one.log[0]); assert.equal(one.offerNo, one.offer + 8);
  b.begin(true); [2, 0, 2, 1, 2, 2, 0, 2].forEach(s => b.play(s));
  const two = last(b.fan, 'end'); assert.deepEqual(two.log.map(r => r.no), [17, 18, 19, 20, 21, 22, 23, 24]); assert.deepEqual(two.ninth, one.log[0]);
  assert.deepEqual(b.big.filter(m => m.type === 'crowd').map(m => m.no), [...one.log, ...two.log].map(r => r.no));
  b.begin(true); assert.equal(last(b.fan, 'sealed').no, 25);
});
test('one beat before the ninth, once, under a second and a half, and it gives nothing away', () => {
  const b = booth(12); b.begin(false); b.scout(); [0, 1, 2, 0, 1, 2, 0, 1].forEach(s => b.play(s)); b.begin(true); for (let i = 0; i < 8; i++) b.play(1);
  for (const list of [b.fan, b.big]) { const n = list.filter(m => m.type === 'nine'); assert.equal(n.length, 1); assert.deepEqual(Object.keys(n[0]).sort(), ['at', 'type']); }
  assert.ok(T.NINE < 1500); assert.equal(b.big.find(m => m.type === 'crowd').at - last(b.big, 'nine').at, T.NINE);
});
test('the report closes on pick nine, whatever happened there', () => {
  const line = (what, look, again) => { const m = scouted({ seed: 5, offer: look ? 1 : 4 }); if (look) m.look(); const c = m.crowd().call; const e = what === 'heard' ? m.scrap() : what === 'freeze' ? m.freeze() : m.pick(what === 'read' ? c : (c + 1) % 3); return [R.ninth(e, again), R.LANES[c], R.LANES[(c + 1) % 3], e]; };
  let [t, c, o] = line('read'); assert.equal(t.big, `At pick nine they called ${c}. You went ${c}.`);
  [t, c, o] = line('fooled'); assert.equal(t.big, `At pick nine they called ${c}. You went ${o}.`); assert.match(t.small, /Then you didn't\.$|only a hunch, and it was wrong\.$/);
  [t, c, o] = line('heard'); assert.equal(t.big, `At pick nine they called ${c}. Somebody told you.`);
  [t, c, o] = line('freeze'); assert.equal(t.big, `At pick nine they called ${c}. You froze.`);
  [t, c, o] = line('fooled', true); assert.equal(t.big, `At pick nine you looked. It said ${c}. You went ${o}.`); assert.match(t.small, /left out/);
  [t, c, o] = line('freeze', true); assert.equal(t.big, `At pick nine you looked. It said ${c}. You froze.`);
  [t, c, o] = line('read', false, true); assert.equal(t.big, `Back at pick nine they called ${c}. You went ${c}.`);
  const r = R.rng(8); for (let n = 0; n < 1500; n++) { const e = roll(r, n + 1).log[0], x = R.ninth(e); assert.equal(e.no, 9); assert.doesNotMatch(x.big + x.small, /undefined|null|~|Hunch/); assert.equal(/only a hunch/.test(x.small), e.kind !== 'pattern'); assert.equal(/only a hunch/.test(x.small), /^Hunch/.test(e.why)); }
  /* the peek cannot land on the ninth today. The line is there in case that changes */
  assert.ok(R.PEEK[0] > 1);
});

test('what a visitor watches first: counted reasons, one call wrong, and no rule to memorize', () => {
  const x = B.example(); assert.deepEqual(x.map(e => e.no), [9, 10]); assert.deepEqual(x.map(e => e.read), [true, false]);
  assert.equal(R.say(x[0].why), 'This fan went ' + R.LANES[x[0].call] + ' in ' + x[0].k + ' of the first 8 picks.');
  x.forEach(e => { assert.equal(e.kind, 'pattern'); assert.equal(R.sha256(e.text), e.hash); assert.ok(e.k / e.n >= .5); });
  assert.ok(new Set(x.map(e => e.call)).size > 1); assert.ok(new Set(x.map(e => e.pick)).size > 1); assert.ok(new Set(x.map(e => e.why.replace(/[0-9]+/g, ''))).size > 1);
});
test('no words from another game on any screen, and no message says which counter gave the reason', () => {
  const r = R.rng(77), said = [];
  for (let n = 0; n < 1500; n++) { const m = roll(r, n + 1), c = R.evidence(m.history), t = R.note(c, R.result(m.log)); said.push(t.big, t.small, ...c.items.map(i => i.text + i.tip), ...m.log.map(x => x.why)); }
  assert.doesNotMatch(said.join(' '), /\bsites?\b|\brounds?\b|\battack|\bspots?\b/i);
  const page = require('fs').readFileSync(require('path').join(__dirname, 'index.html'), 'utf8').replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, ' ');
  assert.doesNotMatch(page, /\bsites?\b|\brounds?\b|\battack/i);
  const b = booth(9); b.match(); b.big.concat(b.fan).forEach(m => assert.equal('from' in m, false)); last(b.fan, 'end').log.forEach(x => assert.equal('from' in x, false));
});

test('one reason, said to the crowd and to the fan', () => {
  assert.equal(R.say('~went BOT 3 of 4 times.', true), 'You went BOT 3 of 4 times.');
  assert.equal(R.say('After BOT, ~went TOP 2 of 2 times.'), 'After BOT, this fan went TOP 2 of 2 times.');
});
/* what the reason on the screen promises */
const pushes = (h, call) => { /* counted again from outside: how hard each counter pushed for this call */
  const w = R.EXPERTS.map(() => 1);
  h.forEach((x, i) => { const past = h.slice(0, i); R.EXPERTS.forEach((e, j) => { w[j] = Math.pow(w[j] * Math.exp(1.6 * (e.p(past)[x.pick] - 1/3)), .9); }); });
  return R.EXPERTS.map((e, j) => ({ id: e.id, v: w[j] * (e.p(h)[call] - 1/3), counted: e.why(h, call)[1] >= 2 })).filter(x => x.v > 1e-12);
};
test('every reason comes from a counter that pushed for that call, and one is repeated only when no other count did', () => {
  let again = 0, all = 0;
  for (const bot of [...B.BOTS, B.BAITER]) for (let g = 0; g < 60; g++) {
    const r = R.rng(900 + g), h = []; let told = null; while (h.length < 8) h.push({ pick: bot.pick(h, r), read: null });
    for (let i = 0; i < 8; i++) {
      const c = R.predict(h, r, false, told), by = pushes(h, c.call), me = by.find(x => x.id === c.from); assert.ok(me, c.why); all++;
      if (c.kind === 'pattern') assert.ok(me.counted && me.v >= .25 * Math.max(...by.map(x => x.v)) - 1e-9, c.why); else assert.match(c.why, /^Hunch: /);
      const top = Math.max(...by.map(x => x.v)), ahead = by.filter(x => x.v > me.v + 1e-12); /* the two reasons the text gives, and nothing else */
      assert.ok(ahead.every(x => x.id === told || (me.counted && !x.counted)), 'not the strongest: ' + c.why);
      assert.equal(c.kind === 'hunch', !by.some(x => x.counted && x.v >= .5 * top) || me.v < .25 * top, 'the word hunch');
      if (c.from === told) { again++; assert.ok(!by.some(x => x.id !== told && x.counted), c.why); }
      told = c.from; const pick = bot.pick(h, r); h.push({ pick, read: pick === c.call });
    }
  }
  assert.ok(again < all * .15, again + ' of ' + all);
});
test('the two matches where a visitor heard one reason over and over', () => {
  for (const s of ['BBTMBMTTMTBBMTMB', 'MTBMBTTMBTMMBTBM']) {
    const m = R.createMatch({ seed: 1 }), p = [...s].map(c => 'TMB'.indexOf(c)); p.slice(0, 8).forEach(x => m.see(x)); p.slice(8).forEach(x => m.pick(x));
    const kinds = m.log.map(e => e.why.replace(/^Hunch: /, '').toLowerCase().replace(/top|mid|bot|\d+/g, '#'));
    kinds.forEach((k, i) => assert.notEqual(k, kinds[i - 1])); assert.ok(new Set(kinds).size >= 4, kinds.join(' / '));
  }
});
test('how steady the virtual fans are: about 70% and 83%, as the tables say', () => {
  for (const [id, hit, claim] of [['favourite', (h, i) => h[i] === 2, /70%/], ['rotator', (h, i) => i && h[i] === (h[i - 1] + 1) % 3, /83%/]]) {
    const bot = B.BOTS.find(b => b.id === id), r = R.rng(77), rate = +/\d\d/.exec(claim.source)[0] / 100; let k = 0, n = 0;
    for (let g = 0; g < 2000; g++) { const h = []; for (let i = 0; i < 8; i++) { h.push({ pick: bot.pick(h, r), read: null }); if (i) { n++; if (hit(h.map(x => x.pick), i)) k++; } } }
    assert.ok(Math.abs(k / n - rate) < .015, id + ' ' + k / n); assert.match(bot.rule, claim);
  }
});
test('the waiting big screen always has words, and booth staff change one line in one file', () => {
  const line = file('booth.js').split('\n').filter(l => l.startsWith('window.BOOTH')); assert.equal(line.length, 1);
  const app = file('app.js'); assert.match(app, /'They Read You'\)/); assert.match(app, /'Next fan: stand in front and turn your back\.'\)/);
  assert.match(file('dist.html'), /<script src="booth\.js"><\/script>/); /* still a file of its own after bundling */
});
test('nothing in here is skipped', () => { for (const f of ['test.js', 'analyst.test.js']) assert.doesNotMatch(file(f).replace(/^.*nothing in here is skipped.*$/m, ''), /\bskip: |test\.(skip|todo)/); });

test('index.html shows the same pictures as dist.html: every path in scene.js is a real file', () => {
  const vm = require('vm'), fs = require('fs'), path = require('path'), w = {}; w.window = w;
  const box = vm.createContext(new Proxy(w, { has: () => true, get: (t, k) => k in t ? t[k] : k === 'ART' ? t.ART : globalThis[k] }));
  vm.runInContext(file('scene.js'), box);
  assert.equal(Object.keys(w.ART).length, 13);
  for (const k in w.ART) assert.ok(fs.existsSync(path.join(__dirname, w.ART[k])), k + ' ' + w.ART[k]);
});

test('alone, a reason stays up through the next call, and the three-second rule is said while there is no clock', () => {
  const app = require('fs').readFileSync(require('path').join(__dirname, 'app.js'), 'utf8');
  const room = Room.TIME, words = t => t.split(/\s+/).length; let longest = 0;
  for (let seed = 1; seed <= 300; seed++) { const m = scouted({ seed }), r = R.rng(seed); while (!m.over) { const e = m.pick(Math.floor(r() * 3)); longest = Math.max(longest, words('Pick ' + e.no + ', why ' + R.LANES[e.call] + '? ' + R.say(e.why, true))); } }
  assert.ok(longest / ((room.SHOW + room.LEAD) / 1000) < 6, longest + ' words'); /* the longest one. It was above 9 a second */
  assert.match(app, /const keep = !bigOn && lastWhy; lastWhy = '';/); assert.match(app, /if \(m\.n > m\.of - 3\) \$\('note'\)\.textContent = AHEAD;/);
  assert.ok(room.HALF + room.NINE > 3000 && /REMIND = T\.PICK \/ 1000 \+ ' seconds a pick from here'/.test(app));
});
