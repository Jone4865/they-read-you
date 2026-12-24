# Task: write the second analyst

You write one function, `call` in `analyst.js`. Then you measure it, improve it and stop, all by yourself. A person comes back when you have stopped.

## Before you start
Read the comment at the top of `analyst.js`, then `.junie/AGENTS.md`. Look at `EXPERTS` in `rules.js` to see what the first analyst already counts. Do not open `bench-players.js`: those fans are kept aside for the test. Do not use git, do not install or download anything, do not delete files.

## Part 1. Work alone
1. Replace `call: null` in `analyst.js` with your function. Change no other file except `JETBRAINS-LOG.md`.
   - Use an idea the first analyst does not have. Do not copy its vote.
   - It is played in front of a crowd, so `when` has to be a situation people can see for themselves, such as "After two different lanes in a row".
   - `seen` lists every pick that came after that situation, also the ones that went somewhere else.
   - Leave `person` empty.
2. Run `node bench.js "what you changed, in a few plain words"`.
3. Read the last lines. If they say NEXT, change one thing and go back to step 2. If they say STOP, stop.
   Never edit `bench-log.json`, `bench-rounds`, the bench, the referee or a test to get a better number. Bad rounds stay in the log.
4. When it says STOP, fill in "Tools", "What the agent was told" and "What went wrong" in `JETBRAINS-LOG.md`. Only write what happened. Leave the table alone, the bench writes it.
5. Show the person the part that starts with FOR THE PERSON, exactly as it was printed. Ask: "A or B, and why?" (If there is only A: "Shall A play, and why?") Then wait. Do not choose yourself.

## Part 2. After the person has answered
1. Run `node bench.js --use N` with the round number of the version they chose.
2. In `analyst.js`, write their answer in their own words into `person`, the tools you really ran in into `madeWith` (for example "WebStorm, JetBrains Air, Junie") and today's date into `date`.
   If the answer is not in English, keep it as it is and add an English translation after it.
3. Copy their answer into "What a person decided" in `JETBRAINS-LOG.md`, and change "Nothing yet." at the top to one sentence that says what was built.
4. Run `node bench.js --test` once. Whatever it says is the result, also if the first analyst read more. Do not go back and change the analyst.
5. Tell the person the two numbers and say that you are finished.

## If you are stuck
The same rule broken three times in a row: write in "What went wrong" what you tried, and stop. An honest note is worth more than a trick.
