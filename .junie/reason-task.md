# Task: a reason the crowd understands

The big screen shows what `analyst.js` found: "After this same three pick pattern, this fan went BOT 2 of 2 times." Nobody in the crowd knows which pattern. Make two versions, **A and B, that explain themselves in noticeably different ways**, and let a person choose.

Read `.junie/AGENTS.md` and the comment at the top of `analyst.js` first. Change only `analyst.js`, `JETBRAINS-LOG.md` and `jetbrains.json`. Never edit the bench, the referee, a test, `bench-log*.json` or `bench-rounds*`. Do not open `bench-players.js`. No git, no installs, no downloads, no deleting.

## Before the first round
Comments are part of a version's fingerprint, so do this first:
- The first line of `analyst.js` still says "EMPTY: nobody has written it yet". Make that comment true.
- Set `person: ''`. The old answer was about the old versions.

## Make A and B
- A crowd should understand `when` at once, with no explanation. It goes into: "<when>, this fan went BOT 2 of 3 times." At most 40 letters, commas allowed, no digits.
- Real lane names are welcome ("After BOT, MID, BOT"). `analyst.js` cannot read `rules.js`, so typing TOP, MID, BOT there is the one exception to the rule in AGENTS.md.
- `seen` lists every pick after that situation, also the ones that went elsewhere.
- A and B must differ in what they look for or say, not only in how the code is written.

Measure with the second batch only, one command per version:
`node bench.js --second "what you changed"`

Practice ends at once when a second version behaves differently (or after eight rounds), so measure only versions you would show as A or B, not drafts. Bad rounds stay in the log.

## Ask, then wait
Show the person everything from FOR THE PERSON on, exactly as printed. Ask: **"A or B, and why?"** (If there is only A, say so and ask "Shall A play, and why?") Then stop and wait. Never choose or answer for them, and never write an answer they did not give.

## After the answer
1. `node bench.js --second --use N` (the round they chose).
2. In `analyst.js`: their answer in their own words in `person` (add an English translation if needed), on one line in double quotes with no double quotes or backslashes inside (use single quotes for quoted words), the tools you really used in `madeWith` (include "WebStorm" only if you ran in it), today's date in `date`.
3. `node bench.js --second --test`, once. A loss is a result. Do not change the analyst afterwards.
4. Append a short section at the end of `JETBRAINS-LOG.md`: your tool and model, what you were told, what A and B were, what went wrong, what the person said. Only what happened. Do not edit older lines or the tables.
5. Add one entry to `jetbrains.json` with the same fields as the first (`tool`, `date`, `what`, `human`). Leave the first as it is.
6. `node --test`, then `python3 bundle.py`. Report both test numbers and stop.
