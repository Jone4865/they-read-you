# They Read You

> Play: https://they-read-you.jonelab.workers.dev
> Code: https://github.com/Jone4865/they-read-you
> Video: https://youtu.be/RnV5bq4OJMU
>
> Nothing below has been tried on real people yet.

## Tagline
Everyone sees your next move. Except you.

## Short description
Cloud9 scouts its opponents. Now it's your turn. **Eight picks to learn you. They call the ninth.**

**Open the link and you are in the crowd first.** The big screen says "Next push: BOT". You know it, and the fan in the picture does not. "This fan went BOT in 5 of the first 8 picks." You let that fan pick, twice. That fan is virtual, and the page says so from the start. The two calls are what our analyst really called in one run. We chose that run: one of the two calls is wrong, and they are not the same lane. Then it is your turn to stand there. A button skips straight to it.

A fan stands with their back to the big screen and chooses a lane to push: TOP, MID or BOT. For the first eight picks the analyst only watches, and the big screen says so: "Still learning. No calls yet." Then the hall goes dark, a big 9 comes up, and the first call follows: "Next push: BOT. This fan went BOT in 5 of the first 8 picks." The crowd gets a second and a half to read it and one job: "Don't tell the fan." Only then do the fan's buttons open, for three seconds. Freezing counts as read, and the laptop says so before the ninth. Then the big screen puts the two lanes side by side, what was called and where the fan went. The same and the crowd laughs. Different and they cheer.

Picks 9 to 16 are all called. Once in there, at a pick drawn by lot from 11 to 15, the fan may peek at the call. If they do, the big screen tells the crowd: "They know you peeked", and the fan in the picture looks over a shoulder. Now the fan has to decide whether to flip or go there anyway, with everyone watching. That pick is left out of the score. A fan who never looks gets a different ending: "You never peeked", the fan in the picture with folded arms, and then what one look would have said.

At the end the fan turns around, sees what the crowd saw, and gets a scouting report. Its first line is "Cloud9 scouts its opponents. This is yours." It puts the score next to plain chance. If a habit is clear, the report names it. If not, it does not make one up: "We watched 16 picks and still can't describe you." Either way it ends on the ninth: "At pick nine they called BOT. You went TOP."

## How to try it
Open the link. It needs a mouse, a touch screen or the T, M and B keys.
1. **You are in the crowd.** Press "Let the fan pick" twice, or "Skip, my turn".
2. **Press "Start"**, after "Step up" if you watched first. Pick a lane eight times. There is no timer yet.
3. **From pick nine you have three seconds.** Somewhere in there you get one peek. Take it or leave it.
4. **Read your report,** and put three letters on today's board. Then press "Again. It remembers you".

For the booth version, press "Open the big screen" before you start, move the new window to a second display or beside the first, and let somebody else watch it. That window gets the calls. Yours does not. There is nothing to install and no login.

## Why it works at a booth
- **The queue has a job.** They know the answer before the fan does, and they have to keep quiet.
- **It explains scouting by doing it to you.** The big screen opens with "Cloud9 scouts its opponents. Next up: this fan." and tells the crowd "You're the scouts." First they watch, then they use it. Cloud9 writes that its League of Legends data platform enabled "real-time opponent scouting and strategy development" ([Cloud9 case study](https://cloud9.gg/case-study/microsoft-case-study/)). How this game reads you is our own simple version, not Cloud9's method.
- **A visitor who is alone still gets the joke.** They sit in the crowd before they stand in front of it. While they make their first eight picks, they see each one being written down.
- **There is a reason to go again.** "Again. It remembers you" skips the watching and calls from the first pick. The report then puts both scores side by side and says whether the habit it named last time is still there. Not repeating yourself while somebody reads you is something players have to do too. We have not measured whether anyone gets better at it.
- **It fits a queue.** About 48 seconds for a quick fan and 91 for a slow one, then a replay of 15 to 20 seconds. The report goes back to the start by itself 20 seconds after the last touch.
- **It has something to show people walking by.** While nobody is playing, the big screen repeats a 15-second preview: the 9, the call, the crowd covering their mouths, the fan's pick, then the laugh or the cheer. After it comes one line of the booth's own, such as what is on today. Staff change it in `booth.js`. If it is empty or broken, our own words are there instead, so the screen is never blank.
- **There is something to beat.** A fan can put three letters on today's board, "Hardest to read today". Between fans the big screen shows the five who were read the least. The board is kept on the laptop, so it works and updates without Wi-Fi, and it starts empty every day. Only a first match counts, a peek is marked, and ties share a place. Eight calls are few, so the page says that part of a good place is luck. Staff can take a row off.
- **The hundredth fan gets the same game as the first.** `soak.html` plays 100 fans in a row on the real page, both screens, without a reload. Every fan started from the same clean screens, and the last 20 got their answers as fast as the first 20 ([numbers](MEASUREMENTS.md#a-day-of-fans-in-a-row)).
- **It is easy to run.** One laptop, one big screen, one file, no internet, three buttons. The fan picks on the laptop. The picture shows a phone, but there is no phone version.
- **It puts itself back together.** Close or reload the big screen in the middle of a match and it comes back to the same moment. We reloaded it 18 times during three matches, next to a second big screen that was never reloaded, and the two kept showing the same thing (`comeback.html`). If it stays closed, the match waits before the next pick and says so. Reload the laptop and both screens go back to the start.

## What if the crowd shouts the answer?
They will. The fan presses "I heard that". (Without a big screen nobody has seen the call, so the button is not there.) The big screen says SOMEBODY TOLD over a crowd staring at the one with both hands on her mouth. The pick is scrapped and the match moves on. It works only before the fan has picked, so nobody can wipe one after seeing how it went. The analyst then draws its next call by its odds. It can be the shouted lane again, so having heard it does not help.

## How it reads you
Seven small counters each look for one habit: a home lane, what you do after being read, which lane follows which, and so on. They vote on every call, and counters that have been right about you get a bigger say. No AI service is called. Predicting rock-paper-scissors this way is an old idea. What we have not seen elsewhere is showing the prediction to everyone except the player.

Every call carries its reason. The reason always comes from a counter that pushed for that call. It is not always the strongest one. Something counted at least twice in the fan's own picks goes ahead of our guesses and of a single sighting, and the same counter is read out twice in a row only when no other count pushed that way. It says "Hunch" when no count pushed at least half as hard as the strongest counter, or when the one it reads out pushed less than a quarter as hard. Sometimes nothing was counted, and sometimes something was seen once ("Hunch: after TOP, this fan went BOT once."). The same 4 of 7 can be a strong count in one match and a hunch in another. The report keeps the same word. Call and reason are locked before the pick. The fan's screen receives only the SHA-256 of `pick number|lane|reason|random number` and checks it afterwards. A peek shows that same locked call. The analyst never misses on purpose. A test walks through every message to make sure the call never reaches the fan's screen early.

## What we measured
**No real person has been measured yet.** These are 20,000 virtual players per row, written by us. Chance is 33.3%.

| Virtual player | Read at picks 9 to 16 |
|---|---|
| Rolls a die | 33.4% |
| Has a home lane, goes there about 70% of the time (55% on purpose, plus a third of the rest) | 61.1% |

The die stays at one in three, so the analyst is not cheating. It is not especially clever either. Nobody could read the home-lane fan more than about 70% of the time. Always calling the most-used lane reads the home-lane fan 68.6% of the time, better than we do, and the plain average of two counters does as well as our seven over all five habits we tried. We keep seven so that the crowd hears more than one kind of reason. The other virtual players, the simpler methods and the weak spots are in `MEASUREMENTS.md`.

## Built with
Plain HTML, CSS and JavaScript, no dependencies. The big screen is a second window on the same computer (BroadcastChannel).

## How we used JetBrains tools
We used WebStorm with Junie (Lite) to build a second analyst, on December 26.

- **What the agent wrote.** The `call` function in `analyst.js`. It looks for the fan's last three picks earlier in the history and calls what most often came next. Junie changed it and measured it eight times on virtual fans, and stopped there.
- **What a person confirmed.** Junie showed the two best versions and asked "A or B, and why?". Both read 21,530 of 48,000 and printed the same three example reasons, We checked afterwards: on 200,000 random pick histories, A and B gave the same answer every time, so there was nothing to choose between. The person confirmed A, the reply the tool suggested.
- **What went wrong.** None of the eight versions beat our first analyst. The best one read 21,530 of 48,000 practice picks against 25,284. On the fans kept aside for the test, run once, the second analyst read 19,413 of 48,000 and the first read 20,575. It lost, and the game says so with both numbers.

From the second match on, a fan can choose to be read by this analyst. The rest of the game, the bench and the referee included, was written with Claude Code, not in a JetBrains tool. Every practice round is in `JETBRAINS-LOG.md` and `bench-log.json`.

## AI use
The game and this text were written with Claude (Anthropic, via Claude Code). The second analyst in `analyst.js` was written by Junie (JetBrains). The pictures were made with Meta Muse (image generation and editing). The game itself calls no AI model.

## What is next
Real people. Ten fans, one first match each: how often they are read, whether they peek, and whether the crowd laughs. After the match each fan gets one open question: "What just happened to you?" That is how we find out if being scouted can be felt in a minute. We will also count how many press "Again" without being asked, and how many people stop to watch while nobody is playing. Ten fans are 80 calls at most, and plain chance reads about 27 of 80. We will only say that people are easier to read than a die at 35 or more. Ten fans may be too few to show it.

## Methodology
1. **The problem we picked.** Being scouted is something fans hear about and never feel. We wanted one to feel it in about a minute, in front of people who know more than they do.
2. **The match.** Picks 1 to 8 are only watched, picks 9 to 16 are called. A call goes up on the big screen 1.5 seconds before the fan can pick, and nowhere else. The fan then has 3 seconds.
3. **The prediction.** Seven counters written by hand vote, and how much each one counts comes from this fan's own picks. No data from real people and no trained model.
4. **Keeping it fair.** Call and reason are sealed before the pick. Peeked and scrapped picks are left out of the score, and the score always stands next to plain chance.
5. **Measuring.** Seven virtual players, a fixed seed and three simpler methods on the same picks. Then a whole day of fans in a row on the real page. Both are in `MEASUREMENTS.md`, with the places where a simpler method beats ours.
6. **What we took out.** An earlier version called from the first pick, with nothing to go on. Watching first made the calls mean something.

## Demo video script (1:55)
This matches the recorded cut. It has no sound, so the captions under the picture carry it. The fan is virtual and the picks are scripted, and no real person appears. Some parts are sped up or slowed down.

| Time | Picture | On-screen caption |
|---|---|---|
| 0:00 | From inside a drawn crowd. The big screen says "Next push: BOT" and why. The crowd covers their mouths | The map has three lanes: top, mid, bot. Pick the one you push next. |
| 0:04 | The same call, then the virtual fan picks | An analyst tries to guess your pick. The crowd sees the guess. You don't. |
| 0:08 | Read. The crowd laughs | Everyone here knew. The fan didn't. |
| 0:11 | Title card: "A booth game for Cloud9 fan events." | One fan plays. The whole line watches. |
| 0:15 | The fan's laptop, then the big screen beside it: "You're the scouts now" | Cloud9 scouts its opponents. Now it's your turn. |
| 0:21 | Picks 1 to 8, sped up. The counts for TOP, MID and BOT go up. Then the big 9 | Eight picks to learn you. They call the ninth. |
| 0:31 | The call for pick 9 goes up on the big screen only | Pick 9. Only the crowd sees the call: BOT. |
| 0:34 | MISSED: called BOT, went MID. The crowd cheers | The fan goes MID. Missed. |
| 0:36 | The call for pick 10 | Pick 10. The call is BOT again. |
| 0:39 | CALLED IT: BOT and BOT | The fan goes BOT. Called it. |
| 0:41 | Later picks, sped up | BOT is this fan's favourite lane, so BOT keeps coming up. |
| 0:45 | The laptop offers "Peek" or "Don't look" | Pick 14. The fan may peek at the call, once. |
| 0:48 | "They know you peeked". The fan looks back, picks BOT anyway: WENT ANYWAY | One look. And they all know. |
| 0:51 | Picks 15 and 16 | Picks 15 and 16. |
| 0:54 | CALLED IT on pick 16, slowed down | Read 4, fooled 3. The peeked pick doesn't count. |
| 0:57 | "What they saw": the replay on both screens | The fan turns around and sees what the crowd saw. |
| 1:01 | Close view of the report: "They read you 4 of 7" next to chance, and picks 9 to 16 | Read 4 of 7. Plain chance is 1 in 3. |
| 1:07 | "Hardest to read today" with one test entry | Three letters go on today's board: hardest to read. |
| 1:12 | Stills from the WebStorm screen recording, cropped and joined: the "A or B, and why?" question and the reply | Large text on the slide: Junie wrote and tested 8 versions. A person confirmed the suggested reply: A |
| 1:19 | The first lines of Junie's summary | Large text on the slide: None beat our first analyst. You can still play against the one we kept. |
| 1:25 | The report's two "Again" buttons, then "Read by the analyst built with Junie" | Same fan, two analysts. |
| 1:28 | Rematch picks, sped up | Junie's analyst calls TOP, then MID. |
| 1:33 | "7/8", with 4 of 7 and 7 of 8 side by side | Rematch: 7 of 8, but these picks repeat every six. In our virtual test, ours still read more. |
| 1:39 | Output of `node sim.js`, the die row and the home-lane row (33.4%, 61.1%) | A die gets read one time in three. A virtual fan with a home lane, almost twice as often. |
| 1:46 | The waiting screens for the next fan. The video does not show the network being turned off | Runs from one file, no internet needed. Next fan. |
| 1:50 to 1:55 | End card: title, tagline, play and code addresses | (none) |
