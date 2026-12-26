/* The second analyst. EMPTY: nobody has written it yet, and the game shows nothing about it while `call` is null.

   It gets the picks a fan has made so far and says where the fan goes next. A fan can choose it from the second match on.

   call(picks, random) gets
     picks    every pick so far, oldest first: [{ lane, read }]. lane is 0 (TOP), 1 (MID) or 2 (BOT).
              read is true if that pick had been called right, false if it had been called wrong, null if nothing counted there.
              There are always at least 16 picks, because the first match is over.
     random   a function that returns a number from 0 to 1. Use it for ties. Math.random and the clock are not allowed.
   and returns { call, when, seen }
     call     0, 1 or 2: the lane the fan goes to next
     when     the situation you looked for, in plain words, for example "After two different lanes in a row". 40 letters at most, no numbers. "" for all picks.
     seen     the places in `picks` that came right after that situation, for example [3, 7, 12]. All of them, also where the fan
              went somewhere else
   The game counts how many of the picks in `seen` went to `call` and writes the sentence:
     "After two different lanes in a row, this fan went BOT 2 of 3 times."

   Rules, checked by `node bench.js` before it measures anything:
     same picks, same answer. Nothing is remembered between calls. Nothing it was given is changed.
     Nothing left out of `seen` because it does not fit. No pick that has not been made. No other file, page, network or clock.
     An answer within 250 ms. */
var Analyst = (function () {
  'use strict';
  return {
    madeWith: '',  /* the tools it was really made with, for example "WebStorm, JetBrains Air, Junie". The game says "built in WebStorm" only if this does. Leave it empty if it was not */
    date: '',      /* the day it was made */
    person: '',    /* what a person decided or changed by hand */
    call: function (picks, random) {
      function shape(a, b, c) {
        if (a === b && b === c) return 0;
        if (a === b) return 1;
        if (b === c) return 2;
        if (a === c) return 3;
        return (b - a + 3) % 3 === (c - b + 3) % 3 ? 4 : 5;
      }
      var when = [
        'After the same lane three times',
        'After staying then moving',
        'After moving then staying',
        'After a lane returned after one pick',
        'After moving the same way twice',
        'After moving in opposite directions'
      ];
      var current = picks.length - 1;
      var target = shape(picks[current - 2].lane, picks[current - 1].lane, picks[current].lane);
      var seen = [];
      for (var i = 3; i < picks.length; i++) {
        if (shape(picks[i - 3].lane, picks[i - 2].lane, picks[i - 1].lane) === target) {
          seen.push(i);
        }
      }
      var counts = [0, 0, 0], recent = seen.slice(-4);
      recent.forEach(function (index) { counts[picks[index].lane]++; });
      var high = Math.max(counts[0], counts[1], counts[2]);
      var best = [0, 1, 2].filter(function (lane) { return counts[lane] === high; });
      return { call: best[Math.min(best.length - 1, Math.floor(random() * best.length))], when: when[target], seen: seen };
    }
  };
})();
