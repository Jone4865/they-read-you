'use strict';
/* Loads analyst.js in an empty room and checks the rules before anything is measured. bench.js and analyst.test.js use it. */
const vm = require('vm'), R = require('./rules.js');
const LIMIT = 250; /* milliseconds for one answer. The big screen has to show a call at once */
/* words an honest analyst has no use for. Comments and texts are taken out first */
const FORBIDDEN = /\b(require|import|module|exports|process|global|globalThis|window|self|document|navigator|localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|WebSocket|BroadcastChannel|eval|Function|constructor|__proto__|prototype|setTimeout|setInterval|queueMicrotask|Promise|async|await|Date|performance|Rules|Bots|Room|RESULTS|BENCH)\b|Math\s*(\.\s*random|\[)|\bthis\b/;
const bare = s => s.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, ' ');

function open(source) {
  const room = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
  vm.runInContext('Math.random = function () { throw new Error("Math.random is not allowed, use the random you are given") }; Date = undefined;', room);
  /* everything that was there before the analyst came in */
  const look = new vm.Script(`(function () { var out = []; var all = { global: this, Math: Math, JSON: JSON, Object: Object, Array: Array, Number: Number, String: String,
    op: Object.prototype, ap: Array.prototype, np: Number.prototype, sp: String.prototype, fp: Function.prototype };
    for (var k in all) Object.getOwnPropertyNames(all[k]).forEach(function (n) { if (n === 'Analyst' || k === 'fp' && (n === 'caller' || n === 'arguments')) return; if (k === 'global' && /^__/.test(n)) return; out.push([k + '.' + n, Object.getOwnPropertyDescriptor(all[k], n)]); });
    return out; }).call(this)`);
  const before = new Map(look.runInContext(room).map(([n, d]) => [n, d]));
  vm.runInContext(source, room, { timeout: 1000, filename: 'analyst.js' });
  const a = room.Analyst, go = new vm.Script('Analyst.call(__picks, __random)');
  /* one question. An answer that takes too long is stopped. On a busy computer even an honest one can be stopped, so only its own computing time
     counts against it: it is asked again, with the same dice, until it has used up three times the limit */
  const call = (picks, random) => {
    const dice = []; let at = 0, used = 0;
    room.__picks = picks; room.__random = () => { if (at === dice.length) dice.push(random()); return dice[at++]; };
    for (let go_ = 0; ; go_++) {
      const t = process.cpuUsage(); at = 0;
      try { return go.runInContext(room, { timeout: LIMIT }); }
      catch (e) { const c = process.cpuUsage(t); used += (c.user + c.system) / 1000; if (e.code !== 'ERR_SCRIPT_EXECUTION_TIMEOUT' || used > 3 * LIMIT || go_ >= 40) throw e; }
    }
  };
  const touched = () => { const now = new Map(look.runInContext(room).map(([n, d]) => [n, d])); return [...new Set([...before.keys(), ...now.keys()])].filter(n => { const x = before.get(n), y = now.get(n); return !x || !y || !Object.is(x.value, y.value) || x.get !== y.get; }); };
  return { analyst: a, empty: !a || a.call === null || a.call === undefined, call, touched };
}

/* made-up histories, like the ones the game hands over: 16 to 40 picks, some odd ones too */
function pasts(seed, count) {
  const r = R.rng(seed), die = () => Math.floor(r() * 3), list = [];
  for (let i = 0; i < count; i++) {
    const n = 16 + Math.floor(r() * 25), h = [];
    for (let j = 0; j < n; j++) h.push({ pick: i % 9 === 0 ? 1 : i % 9 === 1 ? j % 3 : i % 9 === 2 && r() < .6 ? 2 : die(), read: i % 9 === 3 || j < 8 ? null : r() < .34 });
    list.push(h);
  }
  return list;
}

const why = e => e.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT' ? ['too slow', 'no answer within ' + LIMIT + ' ms'] : ['breaks down', e.message];

/* every rule that was broken, as [rule, what happened]. An empty list means it may be measured */
function check(source, count = 150) {
  const broken = new Map(), fail = (rule, what) => { if (!broken.has(rule)) broken.set(rule, String(what)); };
  const word = FORBIDDEN.exec(bare(source)); if (word) fail('reaches outside', 'uses "' + word[0].trim() + '"');
  let box; try { box = open(source); } catch (e) { fail('does not load', e.message); return [...broken]; }
  if (box.empty) return [...broken, ['empty', 'analyst.js has no call function yet']];
  ['madeWith', 'date', 'person'].forEach(k => { if (typeof box.analyst[k] !== 'string') fail('label', k + ' has to be a text'); });
  const put = h => R.asked(h), key = x => JSON.stringify([x.call, x.when, x.seen]);
  const question = (h, seed) => {
    const given = put(h), copy = JSON.stringify(given); let out;
    try { out = box.call(given, R.rng(seed)); } catch (e) { fail(...why(e)); return null; }
    if (JSON.stringify(given) !== copy) fail('changes what it was given', 'the list of picks was different afterwards');
    try { const a = R.answer(out, h); const seen = Array.from(out.seen); return { key: key({ call: a.call, when: out.when, seen }), call: a.call, when: out.when, seen }; } catch (e) { fail('answer', e.message); return null; }
  };
  const list = pasts(20270101, count), first = list.map((h, i) => broken.has('too slow') ? null : question(h, i));
  /* the same question again, after it has seen how each of those matches went on. An analyst that only counts what was made says the same thing */
  if (!broken.has('too slow')) list.forEach((h, i) => {
    if (!first[i]) return;
    const next = (first[i].call + 1) % 3, more = h.concat({ pick: next, read: false }, { pick: next, read: false });
    question(more.slice(0, -1), i); question(more, i);
  });
  if (!broken.has('too slow')) list.forEach((h, i) => { if (!first[i]) return; const again = question(h, i); if (again && again.key !== first[i].key) fail('looks at picks that were not made', 'the same ' + h.length + ' picks got another answer after it had seen the next ones'); });
  /* does it count only the picks that fit? One older pick is changed and nothing else. Whether that pick came after the situation does not depend on where it went */
  let fits = 0, fair = 0;
  if (!broken.size) list.forEach((h, i) => {
    const at = h.length - 6 - i % 3, got = [0, 1, 2].map(lane => { const x = h.slice(); x[at] = { pick: lane, read: h[at].read }; const a = question(x, i); return a && Object.assign(a, { lane, has: a.seen.includes(at) }); });
    for (const a of got) for (const b of got) if (a && b && a.call === b.call && a.when === b.when && a.lane === a.call && b.lane !== b.call) { if (a.has && !b.has) fits++; else if (a.has || b.has) fair++; }
  });
  if (fits >= 5 && fits > fair) fail('counts only what fits', 'a pick was left out of `seen` when it went somewhere else, ' + fits + ' times');
  const t = box.touched(); if (t.length) fail('changes things in secret', t.slice(0, 3).join(', '));
  return [...broken];
}
module.exports = { open, check, bare, why, pasts, LIMIT };
