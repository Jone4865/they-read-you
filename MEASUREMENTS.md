# How well does it read people?

**No real person has been measured yet.** These are 20,000 virtual players per row (5,000 in the last one), written by us. Each plays one match, with picks 1 to 8 watched and picks 9 to 16 called, then a rematch of 8 more called picks. Nobody peeks. Seed 20261224, `node sim.js`. Chance is 33.3%.

| Virtual player | Read at pick 9 | Read at picks 9 to 16 | Read in the rematch | Most-used lane only, 9 to 16 | One counter only, 9 to 16 | Two averaged, 9 to 16 |
|---|---|---|---|---|---|---|
| Rolls a die | 33.4% | 33.4% | 33.4% | 33.5% | 33.4% | 33.6% |
| Leaves after being read | 33.6% | 34.6% | 41.5% | 33.2% | 34.7% | 34.1% |
| Never twice in a row | 44.8% | 45.5% | 45.7% | 27.0% | 45.8% | 45.1% |
| Has a home lane | 58.6% | 61.1% | 65.3% | 68.6% | 47.5% | 63.4% |
| Rotates TOP, MID, BOT | 81.0% | 82.0% | 83.1% | 21.8% | 83.1% | 82.5% |
| Baits the scouting | 10.2% | 27.1% | 48.3% | 12.6% | 39.5% | 28.0% |
| Runs our own code against us | 0.0% | 0.0% | 0.0% | 24.9% | 25.2% | 19.9% |

The last three columns are simpler methods on the same picks. "Most-used lane" always calls the lane used most so far. "One counter" uses only how far the fan moves each time. "Two averaged" is the plain average of those two counters, with no weights.

- **Pick nine alone.** At the very first call the die is read 33.4% of the time, where chance is 33.3%. The home-lane fan is read 58.6% and the one who rotates 81.0%. The fan who leaves after being read is at 33.6%, no better than chance, because nothing has been called yet. The one who baits the scouting is at 10.2%, far below it. It is a single call, so for one fan it is simply right or wrong, and it swings a lot. The column says something only because it is an average over thousands of players.
- **How steady they are.** The home-lane fan goes BOT about 70% of the time: 55% on purpose, plus a third of the rest. So about 70% is the most anybody could read. The one who rotates steps to the next lane about 83% of the time (75% on purpose, plus a third of the rest). The one who baits goes BOT about 70% of the time while watched, and never after that.
- **The die** stays at one in three, so the analyst is not cheating.
- **Why seven counters?** Not for accuracy. Over the five habits in the table, the two averaged read 50.6% and our seven 50.1%, so a much simpler mix reads as well as ours does. "Most-used lane" alone beats us on the home lane, and one counter alone matches or beats us on the other four habits. We keep seven for the crowd, who hear a reason with every call. In one match those reasons come from 2.3 to 4.4 different counters on average, depending on the fan. Two counters can never give more than two. We have not tested whether a crowd enjoys that more. No single counter of the seven matched the vote on all four plain habits. The most even one, which lane follows which, came 0.5 to 3.4 points behind.
- **Where it is weak.** The player who only reacts to being read is hardly caught in the match, because nothing is called while we watch. A counter that looks only at that reads them 49.9% of the time, and our vote 34.6%. A fan who baits the scouting, by showing one habit and then dropping it, is read 27.1% of the time, less than a die.
- **What the report says.** In 20,000 die-roller matches the big line named a habit in 8.7%. In the rest it named none, and the strongest count was a small line that starts with "Faint hint". In a rematch it is 6.0%. After a rematch 0.9% were told the habit is "Still there".
- **Eight calls is a small sample.** Chance alone reads a fan 4 or more times in 26% of matches.

## A day of fans in a row
`soak.html` opens the real page twice, as the laptop and as the big screen, and plays 100 fans one after another without a reload. Only the waiting is shortened, 100 times. Each fan picks at random, some peek, and every one of them puts three letters on today's board. Run on December 25 in Chrome on a four-core Mac mini with 8 GB. It took 73 seconds.

| | Fans 1 to 20 | Fans 81 to 100 |
|---|---|---|
| From a press until the laptop page has changed, middle value | 0.4 ms | 0.3 ms |
| The same, slowest | 3.2 ms | 1.5 ms |
| From a press until the big screen has changed, middle value | 0.8 ms | 0.7 ms |
| The same, slowest | 46.6 ms | 18.3 ms |
| Elements on both screens together, most | 603 | 603 |
| Memory in use, middle value | 9.2 MB | 9.3 MB |

- **What it checks for every fan:** at the first pick both screens show exactly what the first fan saw. All eight calls match their fingerprints. The board holds one row more, and both screens show the same five. After the report the laptop is back at the start. It found nothing wrong. A copy we broke on purpose, so that the old score stayed on the screen, was caught at the second fan.
- **What it does not check:** a screen left on for a real day, a touch screen, heat, or the time the display needs to draw. The times above are for the page itself.

## The bench for a second analyst
`analyst.js` holds a second analyst written by Junie in WebStorm, and `node bench.js` measures it. Test on the fans kept aside, run once: the first analyst read 20,575 of 48,000 picks and the second 19,413. Luck alone moves these by about 263.

- Both analysts play the same virtual fans. Each fan plays a first match against the first analyst. The rematch is then played twice from that same moment, with the same dice, once per analyst.
- The fans for tuning are in `bots.js`. The fans for the test are in `bench-players.js` and are not shown while tuning.
- Tuning stops after eight rounds, or after three in a row that did not beat the best one. A person then chooses between the two best versions.
- Every round and every test run is numbered and kept, the bad ones too. Counts stand next to every percentage, together with how far luck alone would move them.
- `referee.js` turns an analyst away before it is measured if it answers with a pick that was not made yet, changes anything in secret, takes too long, reaches for another file or the clock, or counts only the picks that fit its reason. `analyst.test.js` tries this with analysts that cheat on purpose.
- The game shows the numbers as they come out, also if the second analyst reads fewer picks than the first.

## Methodology
1. **Question.** Can a fan feel what being scouted is like in about a minute, with a crowd that knows more than they do?
2. **Design.** Picks 1 to 8 are only watched. Picks 9 to 16 are called. The call goes up 1.5 seconds before the fan can pick, and only on the big screen. The fan then has 3 seconds.
3. **Prediction.** Seven counters, written by hand, vote. How much each one counts comes from this fan's own picks. Three of them start from our own guesses about people, such as leaving a lane after being read. No data from real people and no trained model.
4. **Fairness.** Call and reason are sealed with SHA-256 before the pick. Peeked and scrapped picks are left out of the score. Freezing counts as read.
5. **Measuring.** Seven virtual players, a fixed seed, and three simpler methods on the same picks. The bar for a "clear" habit was set on die rollers, because the report looks for many habits at once and would otherwise find one in anybody.
6. **Not known yet.** Whether a fan feels scouted, whether real people are easier to read than a die, and whether the crowd laughs. The first test is ten fans, one match each. Afterwards each fan is asked one open question: "What just happened to you?" Ten fans are 80 calls at most. Plain chance reads about 27 of 80, and 35 or more happens by chance in 3% of such tests, so that is our bar. If people are read 40% of the time, ten fans reach it only 28% of the time, so a miss would not prove much.
