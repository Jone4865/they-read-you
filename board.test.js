'use strict';
const test = require('node:test'), assert = require('node:assert'), B = require('./board.js');
const DAY = '2027-01-28', e = (name, read, counted = 8, more) => Object.assign({ name, number: 1, read, counted, peeked: false }, more);
const fill = list => list.reduce((rows, x) => B.add(rows, x, DAY), []);

test('board: lowest share read first, and more counted picks win when equal', () => {
  const t = B.table(fill([e('ANA', 3), e('BO', 1, 7, { peeked: true }), e('CY', 1), e('DI', 0, 7, { peeked: true }), e('ED', 0)]), DAY);
  assert.deepEqual(t.map(r => r.name), ['ED', 'DI', 'CY', 'BO', 'ANA']);
});
test('board: the same score shares a rank, earlier entry first', () => {
  const t = B.table(fill([e('ANA', 2), e('BO', 1), e('CY', 1), e('DI', 4)]), DAY);
  assert.deepEqual(t.map(r => [r.rank, r.name]), [[1, 'BO'], [1, 'CY'], [3, 'ANA'], [4, 'DI']]);
});
test('board: two fans may have the same three letters', () => { assert.equal(B.table(fill([e('JIN', 2), e('jin', 5)]), DAY).length, 2); });
test('board: a rematch or a match with too few counted picks stays off', () => {
  assert.equal(B.check(e('ANA', 0, 8, { number: 2 })), 'rematch'); assert.equal(B.check(e('ANA', 0, 5)), 'short'); assert.equal(B.check(e('ANA', 0, 6)), 'ok');
  assert.deepEqual(B.add([], e('ANA', 0, 8, { number: 2 }), DAY), []); assert.deepEqual(B.add([], e('ANA', 9, 8), DAY), []);
});
test('board: three letters at most, any alphabet, nothing without a letter', () => {
  assert.equal(B.letters(' m-i n a '), 'MIN'); assert.equal(B.letters('길동이요'), '길동이'); assert.equal(B.letters('<b>'), 'B'); assert.equal(B.letters('  !? '), ''); assert.equal(B.letters(null), '');
  assert.equal(B.check(e(' .. ', 1)), 'noname'); assert.deepEqual(B.add([], e('', 1), DAY), []);
});
test('board: a peek is marked, and yesterday is gone from the list and from the laptop', () => {
  const rows = fill([e('BO', 1, 7, { peeked: true })]), [r] = B.table(rows, DAY);
  assert.equal(r.peeked, true); assert.equal(r.counted, 7); assert.deepEqual(B.table(rows, '2027-01-29'), []);
  assert.deepEqual(B.add(rows, e('CY', 2), '2027-01-29').map(x => x.name), ['CY']);
});
test('board: staff can take a row off, and nothing changes the old list', () => {
  const rows = fill([e('ANA', 1), e('BO', 2)]), copy = JSON.stringify(rows), out = B.remove(rows, B.table(rows, DAY)[0].id);
  assert.deepEqual(B.table(out, DAY).map(r => r.name), ['BO']); assert.equal(JSON.stringify(rows), copy);
});
test('board: a missing, full or broken store never stops the game', () => {
  const none = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('full'); } };
  assert.deepEqual(B.load(none), []); assert.equal(B.save(none, []), false);
  const put = v => ({ getItem: () => v }); assert.deepEqual(B.load(put('{')), []); assert.deepEqual(B.load(put('{"a":1}')), []);
  const rows = fill([e('ANA', 1)]); assert.deepEqual(B.load(put(JSON.stringify([null, 3, { id: 1 }, Object.assign({}, rows[0], { name: '<img src=x>' }), rows[0]]))), rows);
});
test('board: a long day stays small, and the best of it keeps its place while it is stored', () => {
  let rows = []; for (let i = 0; i < 400; i++) rows = B.add(rows, e('F' + i % 90, i % 9), DAY);
  assert.equal(rows.length, 400); assert.equal(new Set(rows.map(r => r.id)).size, 400); assert.equal(B.table(rows, DAY)[0].read, 0); assert.ok(JSON.stringify(rows).length < 60000);
});
