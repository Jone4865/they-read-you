(function () {
'use strict';
const R = window.Rules, B = window.Bots, T = window.Room.TIME, S = R.LANES, N = R.ROUNDS;
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
const onlyBig = location.hash === '#big';
const channel = (() => { try { return new BroadcastChannel('they-read-you'); } catch (e) { return null; } })();

function seeds() {
  const a = new Uint32Array(2);
  if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
  else { a[0] = Date.now() >>> 0; a[1] = (Math.random() * 4294967296) >>> 0; }
  return a;
}
/* ---------- sound: small tones, no files. Every call sounds the same ---------- */
let ac = null;
function tone(f, len, type, vol, to, at) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + (at || 0);
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
}
/* the crowd goes off: down when the fan was read, up when they were not */
const noise = read => { if (read) return tone(300, .35, 'sawtooth', .09, 90); tone(440, .12, 'square', .07); tone(660, .12, 'square', .07, null, .1); tone(880, .25, 'square', .07, null, .2); };
const wake = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) {} };

Scene.mount($('fanArt'), $('behindArt'), $('cut'));
const mood = (id, m) => { $(id).setAttribute('class', 'art ' + m); };
mood('behindArt', 'wait'); mood('fanArt', 'wait');

/* ---------- the big screen ---------- */
const WORD = { t: 'CALLED IT', y: 'MISSED', flip: 'FLIPPED IT', stay: 'WENT ANYWAY', told: 'SOMEBODY TOLD', froze: 'FROZE' };
/* the second analyst. While analyst.js is empty this is null and nothing about it shows */
const RIVAL = R.rival(window.Analyst), WHO = RIVAL ? RIVAL.who : '';
/* what the big screen says between two fans. booth.js holds one line to change. Anything missing falls back to our own words, so it is never blank */
const line = (v, max, or) => typeof v === 'string' && v.trim() ? v.trim().replace(/\s+/g, ' ').slice(0, max) : or;
const booth = window.BOOTH && typeof window.BOOTH === 'object' ? window.BOOTH : {};
const BOOTH = { name: line(booth.name, 32, 'They Read You'), today: line(booth.today, 70, 'Next fan: stand in front and turn your back.') };
const HERE = window.matchMedia('(pointer: coarse)').matches ? 'this screen' : 'this laptop'; /* where the fan's buttons are */
/* a fact about the host, then whose turn it is. How we read the fan is our own method, and the report says so */
const YOURS = 'Cloud9 scouts its opponents. This\u00a0is\u00a0yours.';
const LIMIT = T.PICK / 1000 + ' seconds a pick from here. Freezing counts as read.';
/* said while there is still no clock, so there is time to read it. After the eighth pick it is only a reminder */
const AHEAD = 'From pick nine: ' + T.PICK / 1000 + ' seconds a pick. Freezing counts as read.', REMIND = T.PICK / 1000 + ' seconds a pick from here';
/* what the fan on the stage is doing: '' (on the phone), 'peek' or 'hold'. Any new screen puts the phone back */
const pose = p => { $('behind').dataset.fan = p; };
/* went: where the fan went. A result shows it next to the call, in letters as big as the word above them */
function led(call, result, small, why, went) {
  $('ledSmall').textContent = small === undefined ? 'Next push' : small;
  $('ledCall').textContent = call === null ? '' : typeof call === 'string' ? call : S[call];
  $('ledCall').hidden = call === null; $('ledTally').hidden = true;
  $('ledWhy').textContent = why ? R.say(why) : '';
  const side = (label, s) => { const li = el('li', label); li.append(el('b', S[s])); return li; }, duo = el('ul');
  if (result && result !== 'told') duo.append(side('Called', call), ...(S[went] ? [side('Went', went)] : []));
  $('ledResult').replaceChildren(...(result ? [el('strong', WORD[result]), duo] : []));
  $('led').className = 'led' + (result ? ' done ' + result : '') + (call === null || typeof call === 'string' ? ' off' : '');
  pose(''); faces(result === 'told' && window.ART && ART.told ? 'told' : '');
  mood('behindArt', result === 't' || result === 'told' || result === 'froze' ? 'laugh cheer' : result ? (window.ART && ART.arms ? 'cheer' : 'hold') : 'wait');
}
/* the first eight: what has been counted so far, on a dark screen. Yellow is kept for a call */
function learn(n, of, tally) {
  led(null, '', 'Watched ' + n + ' of ' + of);
  $('ledTally').hidden = false;
  $('ledTally').replaceChildren(...S.map((s, i) => { const li = el('li', s); li.append(el('b', String(tally[i]))); return li; }));
  $('ledWhy').textContent = n < of ? 'Still learning. No calls yet.' : of + ' picks is a small sample.';
}
/* the beat before the first call: the hall goes dark, then a 9 */
function nine() { led('9', '', ''); $('led').classList.add('nine'); }
/* today's board: the five fans read the least, letters on the left and the count on the right, so the fan's head covers neither */
const row = (r, me) => { const li = el('li', undefined, r.id === me ? 'me' : ''); li.append(el('b', String(r.rank)), el('strong', r.name), el('small', r.read + ' of ' + r.counted + (r.peeked ? ', peeked' : ''))); return li; };
function ledBoard(top, me) {
  led(null, '', 'Hardest to read today'); $('led').classList.add('board');
  $('ledTally').hidden = false; $('ledTally').replaceChildren(...top.map(r => row(r, me)));
}
/* cut to the crowd's faces, or back (no argument) */
const faces = m => { $('cut').setAttribute('class', 'art cut' + (m ? ' on ' + m : '')); const b = $('cut').querySelector('b'); if (b) b.textContent = m === 'told' ? WORD.told : ''; };
let run = 0; /* a new screen cancels whatever the last one was waiting for */
const wait = (ms, id) => new Promise(ok => setTimeout(() => { if (id === run) ok(); }, ms));
function show(name) { $('behind').hidden = name !== 'behind'; $('fan').hidden = name !== 'fan'; $('card').hidden = name !== 'card'; $('spots').hidden = $('cap').hidden = $('tag').hidden = true; $('dock').classList.remove('front'); faces(); window.scrollTo(0, 0); }
function dock(title, buttons) {
  $('title').textContent = title;
  $('dockRow').replaceChildren(...buttons.map(([label, fn, cls]) => { const b = el('button', label, cls); b.type = 'button'; b.addEventListener('click', fn); return b; }));
}
const task = (text, round, score) => { $('taskText').textContent = text; if (round !== undefined) $('taskRound').textContent = round; if (score !== undefined) $('taskScore').textContent = score; };
const tell = text => { $(onlyBig ? 'taskText' : 'dockText').textContent = text; };
const flipped = r => r.pick === r.call ? 'stay' : 'flip';

const example = B.example();
let best = [], bestDay = ''; /* on the big screen: the top of today's board, as the laptop last sent it */
const fresh = () => best.length && bestDay === Board.dayOf(Date.now());

/* The waiting big screen plays a short preview, over and over, and so does the laptop while a big screen is connected: a 9, the call goes up, the crowd
   keeps quiet, the fan picks, the crowd goes off. Less motion: one still picture that says the same */
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const SHOWN = { nine: 1900, call: 2300, hush: 1400, back: 600, slam: 1000, faces: 1300, next: 2100, turn: 2300, booth: 4500, board: 6000 }; /* 15.2 seconds, and the booth's own line on the big screen */
async function reel(id, say) {
  const [hit, miss] = example;
  const board = async () => { $('spots').hidden = true; ledBoard(best); say('Fewest correct reads at picks 9 to 16.\nRandom picks: about 1 in 3.'); await wait(SHOWN.board, id); };
  while (calm.matches) { led(hit.call, '', undefined, hit.why); labels('You, back turned', 'Everyone else'); say("The crowd can see the fan's next move. The fan can't."); await wait(2 * SHOWN.board, id); if (onlyBig && fresh()) await board(); }
  for (;;) {
    nine(); say('Eight picks to learn you. They call the ninth.');
    await wait(SHOWN.nine, id);
    led(hit.call, '', undefined, hit.why); say('The crowd sees it first.');
    await wait(SHOWN.call, id);
    faces('wait'); say("They can't tell the fan.");
    await wait(SHOWN.hush, id);
    faces(); say('The fan picks ' + S[hit.pick] + '.');
    await wait(SHOWN.back, id);
    led(hit.call, 't', undefined, '', hit.pick);
    await wait(SHOWN.slam, id);
    faces('laugh'); say('Read. Everyone laughs.');
    await wait(SHOWN.faces, id);
    faces(); led(miss.call, '', undefined, miss.why); say('Then they call ' + S[miss.call] + '. The fan picks ' + S[miss.pick] + '.');
    await wait(SHOWN.next, id);
    led(miss.call, 'y', undefined, '', miss.pick);
    await wait(SHOWN.slam, id);
    faces('cheer'); say('Fooled them. Everyone cheers.');
    await wait(SHOWN.faces, id);
    faces(); led(null, '', 'Your turn'); say("Cloud9 scouts its opponents. Now it's your turn.");
    await wait(SHOWN.turn, id);
    if (onlyBig) { led(null, '', BOOTH.today); $('led').classList.add('yours'); say('One match takes about a minute.'); await wait(SHOWN.booth, id); }
    if (onlyBig && fresh()) await board();
  }
}
const stepUp = ['Step up', () => { wake(); seat(); }, 'go'];
const frontDock = () => { dock('They Read You', bigWas && !bigOn ? [stepUp, ['Open the big screen again', openBig]] : [stepUp]); $('dockRow').firstChild.focus({ preventScroll: true }); };
/* who is who in the picture */
const labels = (you, them) => { $('spots').querySelector('.you').textContent = you; $('spots').querySelector('.them').textContent = them; $('spots').hidden = false; };
const say = text => { $('cap').textContent = text; };
let seated = false; /* the front page is the seat in the crowd */
function front() { show('behind'); tell(''); $('dock').classList.add('front'); $('tag').hidden = $('cap').hidden = false; }
/* The front page. With a big screen connected this is a booth: the queue is the crowd, so the page only waits for the next fan.
   Without one, somebody has opened the page alone, and they sit in the crowd first */
function preview() {
  const id = ++run;
  seated = !bigOn && !bigWas;
  front();
  if (seated) { tell("Cloud9 scouts its opponents. Here, a virtual fan. The calls are the analyst's own, from a run we chose."); return crowdFirst(id); }
  frontDock(); reel(id, say);
}
/* Two picks of a virtual fan, seen from the crowd. The visitor knows the call, then lets the fan pick. After that it is their turn */
const SEAT = ["You're the crowd. You\u00a0know. The\u00a0fan\u00a0doesn't.", 'Next call, same fan. Then it is your turn.'];
async function crowdFirst(id) {
  const skip = ['Skip, my turn', stepUp[1]], idle = ms => wait(ms, id).then(() => preview());
  for (let i = 0; i < example.length; i++) {
    const r = example[i]; let gone = false;
    faces(); led(r.call, '', undefined, r.why); labels('A virtual fan', "You're here"); say(SEAT[i]);
    const pressed = new Promise(ok => dock('They Read You', [['Let the fan pick', e => { gone = true; e.currentTarget.disabled = true; wake(); ok(); }, 'go'], skip]));
    $('dockRow').firstChild.focus({ preventScroll: true });
    /* the first time, one look at the row that has to keep quiet */
    if (!i && !calm.matches) wait(SHOWN.call + 700, id).then(() => { if (gone) return; faces('wait'); $('spots').hidden = true; say("Don't tell the fan."); wait(SHOWN.hush + 400, id).then(() => { if (!gone) { faces(); $('spots').hidden = false; } }); });
    if (i) wait(45000, id).then(() => { if (!gone) preview(); }); /* walked off in the middle */
    await pressed;
    faces(); $('spots').hidden = false; say('The fan picks.');
    await wait(600, id);
    led(r.call, r.read ? 't' : 'y', undefined, '', r.pick); $('spots').hidden = true; say('The fan goes ' + S[r.pick] + '.'); noise(r.read);
    await wait(1500, id);
    if (!calm.matches) faces(r.read ? 'laugh' : 'cheer');
    say(r.read ? 'Read. Everyone laughs.' : 'Fooled them. Everyone cheers.');
    await wait(1500, id);
  }
  tell(''); faces(); led(null, '', 'Your turn. Turn your back.'); $('led').classList.add('yours'); say("Cloud9 scouts its opponents. Now it's your turn.");
  dock('They Read You', [stepUp, ['Watch again', preview]]); $('dockRow').firstChild.focus({ preventScroll: true });
  idle(45000);
}
/* where to stand. The host is not running yet, so this page goes back by itself */
async function seat() {
  const id = ++run;
  show('behind'); led(null, '', 'The calls go up here'); labels('You, back turned', 'Everyone else');
  const ready = [bigOn ? 'My back is turned' : 'Start', () => { wake(); begin(false); }, 'go'];
  dock('Turn around', [ready, [bigOn || bigWas ? 'Open the big screen again' : 'Open the big screen', openBig]]);
  tell('Pick on ' + HERE + '. ' + (bigOn ? 'Keep your back to the big screen. If the crowd gives a call away, press “I heard that”.'
    : bigWas ? 'The big screen closed. Open it again, or start without it.' : 'Playing alone? Just start. With a crowd, open the big screen and turn your back to it.'));
  $('dockRow').firstChild.focus({ preventScroll: true });
  await wait(T.AWAY, id);
  preview();
}
/* the window has a name, so pressing this again brings back the same one */
function openBig() {
  const w = window.open(location.href.split('#')[0] + '#big', 'they-read-you-big', 'width=1280,height=760');
  if (w) { try { w.focus(); } catch (e) {} radio('hello'); }
  const text = w ? 'Drag the new window to the big screen. Keep this one in front of the fan.' : 'This page is not allowed to open a second window here. Open the file on its own and try again.';
  if (!$('card').hidden) $('secondNote').textContent = text; else if (!$('fan').hidden) $('note').textContent = text; else tell(text);
}
/* ---------- is the big screen there? ----------
   Either window can be closed or reloaded at any moment. The laptop asks every two seconds and the big screen answers.
   A big screen that comes back gets the current moment again. One that stays away stops the match between two rounds. */
let bigOn = false, bigWas = false, unanswered = 0, byeTimer = 0;
const radio = type => { if (channel) channel.postMessage({ type }); };
function bigState(on) {
  clearTimeout(byeTimer); unanswered = 0;
  const changed = on !== bigOn; bigOn = on; bigWas = bigWas || on;
  room.send({ type: on ? 'bigOn' : 'bigOff' }, 'host'); if (on) tellBoard();
  if (!changed) return;
  $('secondNote').textContent = on ? 'The big screen is connected. It gets the calls. This page does not.' : 'The big screen closed.';
  $('gone').hidden = on;
  if (!$('behind').hidden && !$('tag').hidden) { if (seated) preview(); else frontDock(); }
  else if (!$('behind').hidden && !$('spots').hidden) seat();
}
const fromBig = {
  bigReady() { bigState(true); },                      /* just opened, or answering "hello": send it the current moment */
  bigHere() { clearTimeout(byeTimer); unanswered = 0; if (!bigOn) bigState(true); },
  bigBye() { clearTimeout(byeTimer); byeTimer = setTimeout(() => { if (bigOn) bigState(false); }, 1500); radio('ping'); } /* a reload is back before this runs out */
};

/* ---------- the match, as the fan ---------- */
const room = window.Room.createLocalRoom(channel);
const send = msg => room.send(msg, 'host');
/* the number people see: 1 to 8 watched, 9 to 16 called, a rematch goes on from 17 */
const at = no => 'Pick ' + no + ' of ' + Math.max(2 * N, Math.ceil(no / N) * N);
let round = 1, scoutN = 0, scoutLane = 0, hashes = {}, state = 'idle', checks = 0, final = null, nudge = 0, last = null, lastWhy = '';
const KEYS = S.map(s => s[0].toLowerCase()); /* first letters. p, n and h are taken by the peek and by "I heard that" */
const picks = () => $('picks').querySelectorAll('button');
const begin = (again, by) => { ++run; send({ type: 'restart', again, by }); };

function bar(ms) { $('bar').className = ''; if (!ms) return; $('bar').style.setProperty('--t', ms + 'ms'); $('bar').getBoundingClientRect(); $('bar').className = 'run'; }
/* which controls are on the panel: picks, offer or still. "I heard that" keeps its place even when it is off.
   Without a big screen nobody else has seen the call, so there is nobody to hear it from and the button is not there at all */
function panel(name, enabled, heard) {
  heard = heard && bigOn; $('fan').classList.toggle('alone', !bigOn);
  $('picks').hidden = name !== 'picks'; $('offer').hidden = name !== 'offer'; $('still').hidden = name !== 'still';
  $('lost').hidden = name !== 'lost'; $('heard').style.visibility = heard ? '' : 'hidden';
  if (name === 'picks') picks().forEach(b => { b.disabled = !enabled; b.className = ''; });
}
const lit = on => { $('fan').classList.remove('lit'); if (on) { $('fan').getBoundingClientRect(); $('fan').classList.add('lit'); } };
function pips(total, at) {
  $('pips').className = '';
  if ($('pips').children.length !== total || at === 0) $('pips').replaceChildren(...Array.from({ length: total }, () => el('li')));
  [...$('pips').children].forEach((li, i) => li.classList.toggle('now', i === at));
}
/* alone, there is no big screen to show what is being counted, so the dots become the analyst's notes: each pick is written into the next one */
const notes = () => $('pips').classList.toggle('notes', !bigOn);
const counts = on => { $('cntRead').style.visibility = $('cntFooled').style.visibility = on ? '' : 'hidden'; };

const fan = {
  start(m) {
    ++run; clearTimeout(nudge); checks = 0; hashes = {}; final = null; last = null; lastWhy = ''; state = 'idle';
    $('sRead').textContent = $('sFooled').textContent = '0'; counts(false);
    $('reveal').hidden = true; mood('fanArt', 'wait'); lit(false); bar(0);
    show('fan'); panel('picks', false, false);
    pips(m.scout || N, 0); if (m.scout) notes(); $('part').textContent = m.number > 1 ? 'Rematch' : 'Eight to watch';
    $('ask').textContent = m.number > 1 ? LIMIT : '';
    $('note').textContent = m.by === 'second' ? 'Read by ' + WHO + '. It has every pick you made.' : m.number > 1 ? 'It already scouted you. ' + (m.target || 'It found no clear habit.') : 'They watch your first ' + m.scout + ' picks. They call the ninth before you make it.';
  },
  scout(m) {
    scoutN = m.n; state = 'scout';
    panel('picks', true, false); pips(m.of, m.n - 1); notes();
    $('part').textContent = at(m.n);
    $('ask').textContent = 'Where do you push?';
    if (m.n > m.of - 3) $('note').textContent = AHEAD;
    else if (m.n > 1) $('note').textContent = bigOn ? 'They are only watching. No calls yet.' : 'They write down every pick. No calls yet.';
    clearTimeout(nudge); nudge = setTimeout(() => { if (state === 'scout' && scoutN <= m.of - 3) $('note').textContent = 'Press ' + S[0] + ', ' + S[1] + ' or ' + S[2] + '. No timer yet.'; }, 5000);
  },
  saw(m) { const li = $('pips').children[m.n - 1]; li.className = 'seen'; if (!bigOn) li.textContent = S[scoutLane]; tone(260, .06, 'square', .05); },
  half(m) {
    clearTimeout(nudge); state = 'half'; panel('picks', false, false); $('ask').textContent = REMIND; /* stays up through the nine */
    $('part').textContent = 'Eight watched';
    $('note').textContent = bigOn ? 'They have ' + m.of + ' picks on you now.' : 'What they have on you: ' + S.map((s, i) => s + ' ' + m.tally[i]).join(', ') + '.';
  },
  nine() { state = 'nine'; $('part').textContent = at(9); $('note').textContent = 'They call this one. The big screen is behind you.'; tone(98, .9, 'sine', .2); },
  /* the call is up on the big screen. This page only knows its fingerprint */
  sealed(m) {
    round = m.round; hashes[m.round] = m.hash; state = 'call';
    $('reveal').hidden = true; mood('fanArt', 'wait'); counts(true); bar(0);
    panel('picks', false, true); pips(N, m.round - 1);
    $('part').textContent = at(m.no);
    /* alone, nobody reads the last reason out loud, so it stays up while the next call is hidden: 1.9 seconds is too short for it */
    const keep = !bigOn && lastWhy; lastWhy = '';
    $('note').textContent = keep ? "The next call is up. Don't turn around." : 'The call is up. They can all see it.';
    $('ask').textContent = keep || "Don't turn around";
    lit(true); tone(150, .22, 'sine', .16);
  },
  offer(m) {
    state = 'offer'; panel('offer', true, true); bar(m.ms);
    $('note').textContent = 'You get one peek at their call. This is it.';
    $('ask').textContent = 'Look, and this pick is left out of your score';
    tone(660, .1, 'square', .05); tone(660, .1, 'square', .05, null, .16);
  },
  peeked(m) { $('note').textContent = 'They expect ' + S[m.call] + '. ' + R.say(m.why, true); },
  open(m) {
    state = 'open'; panel('picks', true, !m.peeked); bar(m.ms);
    $('ask').textContent = m.peeked ? 'Go somewhere else, or go there anyway?' : 'Where do you push?';
    if (!m.peeked) $('note').textContent = '';
    for (let i = 0; i < m.ms / 1000; i++) tone(520, .07, 'square', .05, null, i);
  },
  locked() {
    state = 'locked'; bar(0);
    picks().forEach(b => { b.disabled = true; b.className = +b.dataset.lane === last ? 'on' : ''; });
    $('heard').style.visibility = 'hidden';
    $('ask').textContent = last === null ? 'Too slow' : 'Locked'; $('note').textContent = '';
    mood('fanArt', 'hold'); tone(180, .12, 'square', .1);
  },
  shown(m, cls, word, why) {
    state = 'reveal'; bar(0); last = null;
    $('sRead').textContent = m.score.read; $('sFooled').textContent = m.score.fooled;
    $('pips').children[m.round - 1].className = cls;
    $('rvSmall').textContent = m.call === undefined ? '' : 'They said'; $('rvCall').textContent = m.call === undefined ? '' : S[m.call]; $('rvWord').textContent = word;
    $('reveal').className = 'reveal ' + cls; $('reveal').hidden = true; $('reveal').getBoundingClientRect(); $('reveal').hidden = false;
    $('note').textContent = ''; $('ask').textContent = why;
  },
  reveal(m) {
    const cls = m.peeked ? 'n' : m.read ? 't' : 'y';
    fan.shown(m, cls, m.froze ? 'YOU FROZE' : m.peeked ? (flipped(m) === 'flip' ? 'YOU FLIPPED IT' : 'YOU WENT ANYWAY') : m.read ? 'THEY READ YOU' : 'YOU FOOLED THEM',
      m.peeked ? 'You peeked, so this one is left out' : m.froze ? 'Freezing counts as read' : lastWhy = 'Pick ' + m.no + ', why ' + S[m.call] + '? ' + R.say(m.why, true));
    mood('fanArt', m.read || m.froze ? 'laugh' : 'cheer');
    noise(m.read || m.froze);
  },
  scrapped(m) { panel('picks', false, false); fan.shown(m, 'n', 'PICK SCRAPPED', 'This one is left out of your score'); mood('fanArt', 'laugh'); tone(200, .3, 'square', .08); },
  pause() { state = 'pause'; $('reveal').hidden = true; mood('fanArt', 'wait'); $('note').textContent = 'You froze twice.'; $('ask').textContent = ''; panel('still'); $('still').focus({ preventScroll: true }); },
  /* the big screen went away. Nobody can see a call, so the match waits. It goes on by itself when the screen is back */
  nobig() { clearTimeout(nudge); state = 'nobig'; $('reveal').hidden = true; mood('fanArt', 'wait'); lit(false); bar(0); $('note').textContent = 'The big screen closed. The crowd sees nothing.'; $('ask').textContent = 'Open it and the match goes on from here'; panel('lost'); $('reopen').focus({ preventScroll: true }); },
  end(m) { final = m; state = 'end'; checks = m.log.filter(r => R.sha256(r.text) === hashes[r.round]).length; fill(m); rewind(m); },
  leaving(m) { leaveAt = performance.now() + m.ms; tick(); },
  home() { clearTimeout(nudge); clearInterval(ticking); ticking = 0; state = 'idle'; entry = null; tellBoard(); preview(); }
};
function pick(lane) {
  if (state === 'scout') { state = 'saw'; scoutLane = lane; picks().forEach(b => { b.disabled = true; b.className = +b.dataset.lane === lane ? 'on' : ''; }); send({ type: 'pick', n: scoutN, lane }); }
  else if (state === 'open') { last = lane; send({ type: 'pick', round, lane }); } /* locked here. Nothing after this can change it */
}
const answer = look => { if (state === 'offer') send({ type: 'peek', round, look }); };
const heard = () => { if ((state === 'call' || state === 'offer' || state === 'open') && $('heard').style.visibility !== 'hidden') send({ type: 'heard', round }); };

/* ---------- the replay, on both screens at once ---------- */
async function rewind(m) {
  const id = ++run, c = m.basis.caught;
  show('behind'); if (!onlyBig) dock('What they saw', [['Skip', card]]);
  task('', '', '');
  led(null, '', 'What they saw'); tell('You can turn around now.');
  await wait(1500, id);
  for (const r of m.log) {
    if (r.round === m.offer) continue; /* kept for last */
    const slow = c && r.round === c.round, went = 'Pick ' + r.no + '. ' + (r.heard ? 'Somebody told you.' : r.froze ? 'You froze.' : 'You went ' + S[r.pick] + '.'); /* one line a pick, so there is time to read it */
    tell(slow ? 'Pick ' + r.no + '. ' + (m.card.clear ? 'They had you here.' : 'This was their best hit.') : went);
    led(r.call, '', undefined, slow ? r.why : ''); await wait(slow ? 2000 : 450, id);
    tell(went);
    led(r.call, r.heard ? 'told' : r.froze ? 'froze' : r.read ? 't' : 'y', undefined, '', r.pick); await wait(slow || r.heard ? 1200 : 850, id);
  }
  const p = m.offer && m.log[m.offer - 1];
  if (p) await (p.peeked ? peeker : keeper)(p, id);
  if (onlyBig) return;
  card();
}
/* last scene, for a fan who used the peek */
async function peeker(p, id) {
  tell('Pick ' + p.no + '. You peeked.'); led(p.call, '', 'They know you peeked', p.why); $('led').classList.add('peek'); pose('peek');
  await wait(2400, id);
  tell(p.froze ? 'The whole crowd knew. Then you froze.' : 'The whole crowd knew. ' + (flipped(p) === 'flip' ? 'You flipped to ' + S[p.pick] + '.' : 'You went ' + S[p.pick] + ' anyway.'));
  led(p.call, p.froze ? 'froze' : flipped(p), undefined, '', p.pick); await wait(2200, id);
}
/* last scene, for a fan who never looked */
async function keeper(p, id) {
  led(null, '', 'You never peeked'); pose('hold'); tell('Pick ' + p.no + '. You kept your back turned.');
  await wait(2600, id);
  led(p.call, '', 'It would have said', p.why); pose('hold'); tell(p.heard ? 'Then somebody told you anyway.' : p.froze ? 'Then you froze.' : 'You went ' + S[p.pick] + '.');
  await wait(2600, id);
  led(p.call, p.heard ? 'told' : p.froze ? 'froze' : p.read ? 't' : 'y', undefined, '', p.pick);
  if (!p.heard && !p.froze) tell(p.read ? 'One look would have saved you.' : 'You did not need it.');
  await wait(2200, id);
}

/* ---------- the report ---------- */
let leaveAt = 0, ticking = 0;
function tick() {
  const put = () => { $('leaving').textContent = 'Back to the start in ' + many(Math.max(0, Math.ceil((leaveAt - performance.now()) / 1000)), 'second', 'seconds') + '. Touch anything to stay.'; };
  clearInterval(ticking); put(); ticking = setInterval(put, 500);
}
const reading = () => { if (!$('card').hidden) send({ type: 'reading' }); };
function card() { ++run; show('card'); $('card').focus({ preventScroll: true }); reading(); }
['pointerdown', 'keydown', 'wheel', 'input'].forEach(t => document.addEventListener(t, () => { if (performance.now() - (leaveAt - T.HOME) > 400) reading(); }, { passive: true }));

const many = (n, one, more) => n + ' ' + (n === 1 ? one : more);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
/* the score next to plain chance. Freezes are not picks, so the odds leave them out */
function luck(q, habit) {
  if (!q.counted) return 'No pick was left to score.';
  if (!q.picks) return 'You froze every time, so there is nothing to compare.';
  const die = q.picks / 3, head = (q.froze ? 'Of your ' + many(q.picks, 'real pick', 'real picks') + ', ' + q.hit + (q.hit === 1 ? ' was' : ' were') + ' read. ' : '') + 'A die would be read about ' + die.toFixed(1) + ' times in ' + q.picks + '. ';
  if (Math.abs(q.hit - die) < 1) return head + (habit ? 'So they did no better on you than on a die. The habit below is still worth breaking.' : 'So you mixed about as well as a die, and that is as hidden as anyone can plan to be.');
  if (q.hit < die) return head + 'You did better. Part of that is luck: nobody can plan to beat a die.';
  return head + 'Chance alone reaches ' + q.hit + ' or more in ' + R.pct(q.chance) + ' of matches.';
}
const score = q => q.read + '\u00a0of\u00a0' + q.counted;
function verdict(q) { return !q.counted ? 'Nothing to score' : q.read === 0 ? 'They never read you' : 'They read you ' + score(q); }

function fill(m) {
  const q = m.result, c = m.card, b = m.basis, note = R.note(c, q, m.habit), all = m.known + m.picks.length;
  $('cardTop').textContent = YOURS + (m.number > 1 ? ' Match ' + m.number + '.' : '') + (m.by === 'second' ? ' Read by ' + WHO + '.' : '');
  $('verdict').textContent = verdict(q);
  $('gauge').hidden = !q.counted; $('gFill').style.width = (q.rate || 0) * 100 + '%'; $('gYou').textContent = 'You: ' + Math.round((q.rate || 0) * 100) + '%';
  $('gauge').setAttribute('aria-label', 'You were read ' + Math.round((q.rate || 0) * 100) + '% of the time. Chance is 33%.');
  $('luck').textContent = luck(q, note.habit);
  $('left').textContent = [q.peeked ? 'You peeked at pick ' + q.peekNo + ', so it is left out. The big screen told everyone.' : m.offer ? 'You had one peek, at pick ' + m.offerNo + ', and never looked.' : '',
    q.heard.length ? 'You heard the crowd at pick' + (q.heard.length > 1 ? 's ' : ' ') + list(q.heard) + ', so ' + (q.heard.length > 1 ? 'they are' : 'it is') + ' left out.' : '',
    q.froze ? 'You froze ' + (q.froze === 1 ? 'once' : q.froze + ' times') + ', and that counts as read.' : ''].filter(Boolean).join(' ');
  boardFor(m);
  $('strip').replaceChildren(...m.log.map(r => {
    const li = el('li', undefined, (!r.counted ? 'n' : r.read ? 't' : 'y') + (r.kind === 'pattern' && r.counted && r.pick !== null ? ' p' : ''));  // the yellow marks add up to the line under them
    li.append(el('i', String(r.no)), r.pick === null ? '–' : S[r.pick]);
    li.append(el('small', r.peeked ? 'peeked' : r.heard ? 'heard' : r.froze ? 'froze' : 'call ' + S[r.call]));
    li.setAttribute('aria-label', 'Pick ' + r.no + ': ' + (r.pick === null ? 'no pick' : 'you ' + S[r.pick]) + ', call ' + S[r.call] + (!r.counted ? ', left out' : r.read ? ', read' : ', fooled them') + (!r.counted || r.pick === null ? '' : r.kind === 'pattern' ? ', from counting your picks' : ', a hunch'));
    return li; }));
  $('basis').replaceChildren(b.pattern.n ? el('i') : '', document.createTextNode(b.pattern.n ? many(b.pattern.n, 'call', 'calls') + ' came from a strong count of your picks: ' + b.pattern.hit + ' hit.' + (b.guess.n ? ' ' + many(b.guess.n, 'was a hunch', 'were hunches') + ': ' + b.guess.hit + ' hit.' : '') : b.guess.n ? 'No count of your picks was strong. ' + many(b.guess.n, 'call was a hunch', 'calls were hunches') + ': ' + b.guess.hit + ' hit.' : ''));
  $('caughtTop').textContent = b.caught ? 'Pick ' + b.caught.no + (note.habit ? '. They had you' : '. Their best hit') : b.guess.hit ? 'Only a hunch got you' : 'They never had you';
  $('caught').textContent = b.caught ? R.say(b.caught.why, true) + ' So they called ' + S[b.caught.call] + ', and that is where you went.' : (b.pattern.n ? 'They called ' + (b.pattern.n === 1 ? 'once' : b.pattern.n + ' times') + ' from a strong count of your picks, and ' + (b.pattern.n === 1 ? 'that was wrong.' : 'were wrong every time.') : 'Every call was a hunch.') + (b.guess.hit ? (b.pattern.n ? ' What did land was a hunch.' : b.guess.hit === 1 ? ' One of them landed.' : ' ' + b.guess.hit + ' of them landed.') : ' They had nothing solid on you.');
  $('tip').textContent = note.big; $('fact').textContent = note.small;
  const nine = R.ninth(m.ninth, m.number > 1); $('nineBig').textContent = nine.big; $('nineSmall').textContent = nine.small;
  $('versus').hidden = !m.first;
  if (m.first) {
    /* the numbers stay as they came out, whichever analyst did better */
    const by = b => RIVAL && (m.by === 'second' || m.before === 'second') ? (b === 'second' ? ', ' + WHO : ', the first analyst') : '';
    $('vsAName').textContent = 'Last match' + by(m.before); $('vsBName').textContent = 'This match' + by(m.by);
    $('vsA').textContent = score(m.first); $('vsB').textContent = score(q);
    const h = m.habit, VERDICT = { broken: 'Habit broken. ', still: 'Still there. ', unsure: 'Not sure it is still there. ', unseen: 'It never came up. ' };
    $('vsHabit').textContent = !h ? 'They found no clear habit last time, so there was none to break.' : VERDICT[h.verdict] + 'Last time: ' + h.text + (h.after.n ? ' This time ' + h.after.k + ' of ' + h.after.n + '.' : '');
  }
  $('fine').textContent = (m.scout ? 'The first ' + m.scout + ' picks they watched: ' + m.picks.slice(0, m.scout).map(s => S[s]).join(', ') + '. ' : '') + 'They have seen ' + all + ' of your picks. ' + (all < 30 ? 'That is still a small sample.' : '');
  $('sealCheck').textContent = checks + ' of ' + N + ' matched in this match.';
  $('rows').replaceChildren(...m.log.map(r => { const tr = el('tr'); tr.append(el('td', String(r.no)), el('td', r.froze ? 'froze' : r.heard ? 'heard it' : S[r.pick] + (r.peeked ? ' (peeked)' : '')), el('td', S[r.call]), el('td', R.say(r.why, true))); return tr; }));
  const stood = m.by === 'second' ? m.log.filter(r => r.by !== 'second').length : 0;
  $('stood').textContent = stood ? 'The first analyst stepped in for ' + many(stood, 'call', 'calls') + ', because the second one broke down.' : '';
}

/* ---------- today's board. The laptop keeps it, the big screen is sent the first five rows ---------- */
const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
let rows = Board.load(store), entry = null, mine = 0;
const today = () => Board.dayOf(Date.now()), table = () => Board.table(rows, today());
const place = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const tellBoard = me => { if (channel) channel.postMessage({ type: 'board', day: today(), top: table().slice(0, Board.SHOW), me: me || 0 }); };
function drawBoard() {
  const t = table(), at = t.find(r => r.id === mine), show = t.slice(0, Board.SHOW);
  $('today').hidden = !at; $('today').replaceChildren(...show.concat(at && !show.includes(at) ? [at] : []).map(r => row(r, mine)));
  $('staff').hidden = !t.length;
  $('staffList').replaceChildren(...show.map(r => { const li = el('li', r.name + ', ' + r.read + ' of ' + r.counted + ' '), b = el('button', 'Take it off'); b.type = 'button'; b.setAttribute('aria-label', 'Take ' + r.name + ' off the board'); b.addEventListener('click', () => { rows = Board.remove(rows, r.id); Board.save(store, rows); drawBoard(); tellBoard(); }); li.append(b); return li; }));
  return at && { at, of: t.length, tied: t.some(r => r.id !== at.id && r.rank === at.rank) };
}
function boardFor(m) {
  entry = { number: m.number, read: m.result.read, counted: m.result.counted, peeked: !!m.result.peeked }; mine = 0;
  const why = Board.check(Object.assign({ name: 'A' }, entry));
  $('letters').value = ''; $('board').hidden = why !== 'ok';
  $('boardSay').textContent = why === 'short' ? 'Too few picks counted for today\'s board.' : why === 'rematch' ? 'Only a first match goes on today\'s board.' : '';
  drawBoard();
}
$('letters').addEventListener('input', () => { if (!$('letters').matches(':placeholder-shown')) $('boardSay').textContent = ''; });
$('board').addEventListener('submit', e => {
  e.preventDefault(); if (!entry || mine) return;
  const next = Board.add(rows, Object.assign({ name: $('letters').value }, entry), today());
  if (next === rows) { $('boardSay').textContent = 'Type one to three letters first.'; $('letters').focus(); return; }
  rows = next; mine = rows[rows.length - 1].id; Board.save(store, rows);
  const p = drawBoard(); $('board').hidden = true; tellBoard(mine);
  $('card').focus({ preventScroll: true });
  $('boardSay').textContent = p.of === 1 ? 'You are the first one on it today.' : p.at.rank > Board.SHOW ? (bigOn ? 'You are on it. The big screen shows the first five.' : 'You are on it.') : (p.tied ? 'Tied for ' : 'You are ') + place(p.at.rank) + ' of ' + p.of + ' today. Read the least comes first, and part of it is luck.';
});

/* names on the page come from rules.js too */
picks().forEach((b, i) => { b.textContent = S[i]; });
document.querySelectorAll('.lane').forEach(e => { e.textContent = R.LANE; });
$('keys').textContent = KEYS.map(k => k.toUpperCase()).join(', ').replace(/, (?=[^,]*$)/, ' and ');
$('rematch').addEventListener('click', () => { wake(); begin(true, 'house'); });
/* who reads the next match. Only after a first one, and only when there is a second analyst */
if (RIVAL) { $('rematch').textContent = 'Again, read by the first analyst'; $('rival').textContent = 'Again, read by ' + WHO; $('rival').hidden = false; $('rival').addEventListener('click', () => { wake(); begin(true, 'second'); }); }
$('fresh').addEventListener('click', () => send({ type: 'home' }));
$('replay').addEventListener('click', () => rewind(final));
['still', 'alone'].forEach(id => $(id).addEventListener('click', () => send({ type: 'go' })));
['reopen', 'reopenCard', 'second'].forEach(id => $(id).addEventListener('click', openBig));
$('peek').addEventListener('click', () => answer(true));
$('pass').addEventListener('click', () => answer(false));
$('heard').addEventListener('click', heard);
$('picks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(+b.dataset.lane); });
document.addEventListener('keydown', e => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || $('fan').hidden) return;
  const k = e.key.toLowerCase(), lane = { '1': 0, '2': 1, '3': 2, [KEYS[0]]: 0, [KEYS[1]]: 1, [KEYS[2]]: 2 }[k];
  if (lane !== undefined) pick(lane); else if (k === 'p') answer(true); else if (k === 'n') answer(false); else if (k === 'h') heard();
});

/* ---------- the big screen in a second window. This is the only screen that is sent the call ---------- */
const tallyText = s => 'Read ' + s.read + ', fooled ' + s.fooled;
/* On this screen "they" is always the crowd and the analyst, and "you" is the fan. When the crowd is spoken to, the fan is "the fan" */
let away = true; /* true while nobody is playing */
const big = {
  home() { const id = ++run; away = true; big.shown = null; faces(); $('spots').hidden = true; reel(id, text => task(text, BOOTH.name, booth.today && calm.matches ? BOOTH.today : 'Next fan, step up')); },
  start(m) { ++run; away = false; faces(); $('spots').hidden = true; led(null, '', m.by === 'second' ? 'Read by ' + WHO : m.number > 1 ? 'It remembers this fan' : 'Cloud9 scouts its opponents. Next up: this fan.'); $('led').classList.toggle('yours', m.number === 1 || m.by === 'second'); task(m.number > 1 ? 'Same fan. No scouting this time.' : "You're the scouts now", '', ''); },
  watch(m) { learn(m.n, m.of, m.tally); task(m.n ? 'Can you spot a habit?' : "You're the scouts. Can you spot a habit?", at(Math.min(m.n + 1, m.of)), ''); },
  saw(m) { big.watch(m); },
  half(m) { learn(m.of, m.of, m.tally); task('They call the ninth. Only you will see it.', '', ''); },
  nine() { nine(); task('Eight watched. This one is called.', at(9), ''); },
  crowd(m) { led(m.call, '', undefined, m.why); task("Don't tell the fan.", at(m.no), m.round === 1 ? '' : tallyText(m.score)); },
  offer() { task('The fan may peek. Will they?'); },
  passed() { task("The fan didn't look."); },
  caughtPeeking() { $('ledSmall').textContent = 'They know you peeked'; $('led').classList.add('peek'); pose('peek'); task('The fan just looked. Flip or stay?'); },
  open(m) { if (!m.peeked) task("The fan is picking. Don't tell."); },
  locked() { task('Locked in'); },
  reveal(m) {
    led(m.call, m.froze ? 'froze' : m.peeked ? flipped(m) : m.read ? 't' : 'y', undefined, '', m.pick);
    task((m.froze ? 'The fan froze.' : 'The fan went ' + S[m.pick] + '.') + (m.peeked ? ' Not counted.' : ''), at(m.no), tallyText(m.score));
  },
  scrapped(m) { led(m.call, 'told'); task('The fan heard you. Pick scrapped.', at(m.no), tallyText(m.score)); },
  pause() { led(null, '', 'Where did the fan go?'); task(''); },
  end(m) { final = m; rewind(m); },
  report() {
    if (!final || big.shown === final) return; big.shown = final;
    ++run; const q = final.result;
    led(q.counted ? q.read + '/' + q.counted : '', '', YOURS); $('led').classList.add('yours'); $('ledWhy').textContent = q.counted ? 'They read you ' + many(q.read, 'time', 'times') + ' in ' + q.counted + '. Chance is 1 in 3.' : 'Nothing to score';
    task(R.ninth(final.ninth, final.number > 1).big, '', '');
  }
};
if (onlyBig) {
  document.body.classList.add('onlybig'); show('behind'); big.home();
  if (!channel) return;
  let heardAt = performance.now();
  const leave = () => { if (!away) big.home(); };
  channel.onmessage = e => {
    const t = e.data.type; heardAt = performance.now();
    if (t === 'ping') return radio('bigHere');
    if (t === 'hello') return radio('bigReady');
    if (t === 'board') { best = e.data.top; bestDay = e.data.day; if (e.data.me && big.shown) { ++run; ledBoard(best, e.data.me); task(best.some(r => r.id === e.data.me) ? 'This fan is on the board' : 'Fewest correct reads at picks 9 to 16', '', ''); } return; } /* never changes what a match is showing */
    const f = big[t]; if (typeof f !== 'function') return;
    if (away && t !== 'home') { ++run; away = false; faces(); $('spots').hidden = true; } /* back in the middle of a match: the waiting preview must stop first */
    f(e.data);
  };
  setInterval(() => { if (performance.now() - heardAt > 7000) leave(); }, 1000); /* the laptop went away without a word */
  window.addEventListener('pagehide', () => radio('bigBye'));
  window.addEventListener('pageshow', e => { if (e.persisted) radio('bigReady'); });
  calm.addEventListener('change', () => { if (away) big.home(); });
  radio('bigReady');
  return;
}
window.Room.createHost(room, seeds, null, RIVAL);
if (channel) {
  channel.onmessage = e => { const f = fromBig[e.data.type]; if (f) f(); };
  setInterval(() => { if (bigOn && ++unanswered > 3) bigState(false); radio('ping'); }, 2000);
  window.addEventListener('pagehide', () => radio('home'));
  window.addEventListener('pageshow', e => { if (e.persisted) radio('hello'); });
  radio('hello'); /* a big screen that is already open answers, and goes back to the start with this page */
}
calm.addEventListener('change', () => { if (!$('behind').hidden && !$('tag').hidden) preview(); });
room.subscribe(m => { const f = fan[m.type]; if (typeof f === 'function') f(m); }, 'fan');

const saved = window.RESULTS;
$('bench').replaceChildren(...saved.rows.map(r => { const tr = el('tr'), n = el('td', r.name); n.append(el('small', r.rule)); tr.append(n, ...[r.nine, ...r.hit, r.naive[0], r.alone.step, r.pair].map(v => el('td', (v * 100).toFixed(1) + '%'))); return tr; }));
const num = n => n.toLocaleString('en-US'), most = saved.rows[0].players, few = saved.rows.find(r => r.players !== most);
$('benchNote').textContent = 'No real person has been measured yet. These are virtual players we wrote ourselves: ' + num(most) + ' per row' + (few ? ' (' + num(few.players) + ' in the last one)' : '') + ', one match each of ' + saved.scout + ' watched picks and ' + saved.rounds + ' called ones, then a rematch of ' + saved.rounds + ' more. Nobody peeks. Chance is 33.3%.';
$('weak').textContent = 'It has a blind side: a fan who shows a habit while scouted and then drops it is read only ' + (saved.rows.find(r => r.id === 'baiter').hit[0] * 100).toFixed(1) + '% of the time, less than a die.';
$('reasons').textContent = Math.min(...saved.rows.map(r => r.reasons)).toFixed(1) + ' to ' + Math.max(...saved.rows.map(r => r.reasons)).toFixed(1);
$('dieRate').textContent = 'In ' + num(saved.card.matches) + ' die-roller matches, the note above still named a habit in ' + (saved.card.named * 100).toFixed(1) + '% of them, and in ' + (saved.card.rematch * 100).toFixed(1) + '% after a rematch.';
$('boothTime').textContent = 'A match takes about ' + Math.round(saved.time.quick.seconds) + ' seconds for a quick fan and ' + Math.round(saved.time.slow.seconds) + ' for a slow one, then a short replay.';
/* the last test run of each batch of bench.js, whichever analyst did better. An older version keeps its numbers, and says that it is older.
   Hidden while there is no second analyst */
const tested = ((window.BENCH && window.BENCH.batches) || []).filter(runs => runs.length);
$('duel').hidden = !RIVAL || !tested.length;
if (RIVAL) $('duel').textContent = tested.map((runs, i) => { const x = runs[runs.length - 1];
  return (i ? 'Later, with new dice for those fans, the first analyst against ' : 'The first analyst against ') + (x.analyst === window.BENCH.now ? WHO : 'an earlier version of ' + WHO) +
    ', on virtual fans kept aside for the test: ' + num(x.house) + ' and ' + num(x.second) + ' of ' + num(x.calls) + ' picks read. ' + (runs.length === 1 ? 'The test was run once.' : 'The test was run ' + runs.length + ' times. This is the last one.'); }).join(' ');
/* work log from jetbrains.json. The block stays hidden while that file is empty */
const log = window.JETBRAINS || [];
$('built').hidden = !log.length;
$('builtList').replaceChildren(...log.map(x => { const li = el('li', x.what); li.append(el('small', x.tool + ', ' + x.date + '. ' + x.human)); return li; }));
preview();
})();
