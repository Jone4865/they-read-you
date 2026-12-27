# They Read You

Everyone sees your next move. Except you.

A booth game for two screens. Cloud9 scouts its opponents. Now it's your turn. The fan turns their back to the big screen and chooses a lane to push: TOP, MID or BOT. Eight picks to learn you. They call the ninth. For picks 1 to 8 the analyst only watches. From pick 9 to 16 its call goes up on the big screen 1.5 seconds before the fan's buttons open for three seconds, so the whole crowd knows where the fan is expected to go. The fan does not.

Play it at https://they-read-you.jonelab.workers.dev, or open `dist.html`, which needs no internet. You sit in the crowd first and watch two picks of a virtual fan. Then it is your turn. "Skip, my turn" goes straight there.

At a booth, press "Skip, my turn", then "Open the big screen", and drag the new window to the screen behind the fan. The fan picks on the laptop. While nobody is playing, both screens repeat a short preview. The two picks from the crowd are only for a visitor without a big screen.

To put the booth's name and today's programme on the waiting big screen, change the one line in `booth.js` and keep that file next to `dist.html`. Without it the screen shows our own words.

The report offers "Again. It remembers you". That match skips the watching and calls from the first pick, and its report puts both scores side by side and says whether the habit it named last time is still there.

After a first match a fan can put three letters on today's board. Between fans the big screen shows the five who were read the least. The board is kept in this browser only and starts empty every day. Staff can take a row off at the bottom of any report.

Either window can be closed or reloaded. The big screen comes back to the same moment of the match. If it stays closed, the match waits and offers to open it again. If the laptop page is reloaded, both go back to the start.

## Run
```
node --test          # rules, messages, timing, report, today's board, and the referee with analysts that cheat on purpose
node sim.js          # 20,000 virtual players per row (5,000 in the last one), a few minutes, writes results.json
node time.js         # how long a match takes
node bench.js        # the first analyst against the one in analyst.js, under a minute
python3 bundle.py    # puts everything into dist.html
```
To play 100 fans in a row on the real page, run `python3 -m http.server 8000` here and open `http://localhost:8000/soak.html?fans=100&speed=40`. It puts today's board back when it is done. `http://localhost:8000/comeback.html` reloads the big screen again and again during a match and compares it with one that is never reloaded.

No dependencies. Tested with Node 24.

## Files
| File | What it does |
|---|---|
| `rules.js` | The analyst, the sealed call, the scouting report |
| `room.js` | Who is told what, and when. Owns the clock |
| `bots.js`, `sim.js`, `time.js` | Virtual players and the measurements. The results are in `MEASUREMENTS.md` |
| `board.js` | Today's board: who goes on, the order, and keeping it on the laptop |
| `app.js`, `scene.js` | The screens |
| `soak.html` | 100 fans in a row, sped up |
| `comeback.html` | The big screen reloaded in the middle of a match, next to one that never is |
| `analyst.js` | The second analyst, written with Junie. A fan can choose it from the second match on |
| `bench.js`, `bench-players.js`, `referee.js` | Measures both analysts on the same virtual fans, after checking that the second one keeps the rules |
| `booth.js` | One line for the booth |

## Limits
- Not tested on real people yet. The numbers are from virtual players we wrote.
- Both screens are windows on one computer. Nothing is sent over a network.
- Work done in JetBrains tools is logged in `JETBRAINS-LOG.md`: the second analyst in `analyst.js`, written with Junie in WebStorm.

Code: MIT. The pictures were made with Meta Muse (image generation and editing).
