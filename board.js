/* Today's board: who was read the least. Rules only, no DOM. It lives on the booth's laptop and needs no network. */
(function (root) {
'use strict';
const MIN = 6, SHOW = 5, KEEP = 500, KEY = 'they-read-you-board';
/* three letters, the way arcade machines did it. Any alphabet */
const letters = text => (String(text === undefined || text === null ? '' : text).normalize('NFC').toUpperCase().match(/[\p{L}\p{N}]/gu) || []).slice(0, 3).join('');
const dayOf = t => { const d = new Date(t), two = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
const whole = n => Number.isInteger(n) && n >= 0;
/* only a first match counts: in a rematch the analyst already knows the fan, so the scores do not compare */
function check(e) {
  if (e.number !== 1) return 'rematch';
  if (!whole(e.read) || !whole(e.counted) || e.read > e.counted || e.counted < MIN) return 'short';
  return letters(e.name) ? 'ok' : 'noname';
}
function add(rows, e, day) {
  if (check(e) !== 'ok') return rows;
  const today = rows.filter(r => r.day === day), id = today.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  return today.concat({ id, day, name: letters(e.name), read: e.read, counted: e.counted, peeked: !!e.peeked }).slice(-KEEP);
}
/* lowest share read first. If equal, more counted picks first. Still equal: the same rank, earlier entry first */
function table(rows, day) {
  const cmp = (a, b) => a.read * b.counted - b.read * a.counted || b.counted - a.counted;
  const list = rows.filter(r => r.day === day).sort((a, b) => cmp(a, b) || a.id - b.id);
  let rank = 0; return list.map((r, i) => { if (!i || cmp(list[i - 1], r)) rank = i + 1; return { rank, id: r.id, name: r.name, read: r.read, counted: r.counted, peeked: r.peeked }; });
}
const remove = (rows, id) => rows.filter(r => r.id !== id);
/* what is stored may be missing, full or broken. The game goes on without it */
const good = r => r && typeof r === 'object' && whole(r.id) && typeof r.day === 'string' && typeof r.name === 'string' && letters(r.name) === r.name && r.name && whole(r.read) && whole(r.counted) && r.counted >= MIN && r.read <= r.counted;
function load(store) { try { const a = JSON.parse(store.getItem(KEY)); return Array.isArray(a) ? a.filter(good) : []; } catch (e) { return []; } }
function save(store, rows) { try { store.setItem(KEY, JSON.stringify(rows)); return true; } catch (e) { return false; } }
const api = { MIN, SHOW, KEY, letters, dayOf, check, add, table, remove, load, save };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Board = api;
})(typeof window !== 'undefined' ? window : globalThis);
