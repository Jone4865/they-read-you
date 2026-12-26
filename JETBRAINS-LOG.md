# What we built in JetBrains tools

**We built the second analyst in `analyst.js`, using all matching three-pick contexts.** Everything in this repository up to and including commit e48423e was written with Claude Code, outside JetBrains tools. That includes the empty place in `analyst.js`, the bench that measures it, the referee that checks its rules, and the task text in `.junie/analyst-task.md`.

The job for WebStorm and Junie is the second analyst itself: the `call` function in `analyst.js`. This page is filled in while that happens, not afterwards.

## Tools
Junie (gpt-6-luna), Node.js; the IDE and version were not provided in this session.

Checked afterwards from our screen recording: the IDE was WebStorm and Junie ran in Lite mode.

## What the agent was told
Do the job in .junie/analyst-task.md. Work alone through Part 1 until the bench says STOP. Then show me A and B, ask me to choose, and wait. After my answer, do Part 2 and finish.

## Every round
The bench writes this table itself, the rounds that failed or got worse included.

<!-- rounds -->
| Round | What changed | First analyst | Second analyst |
|---|---|---|---|
| Practice 1 | three-pick lane shapes | 25,284 of 48,000 (52.7%) | 18,276 of 48,000 (38.1%) |
| Practice 2 | split three-lane directions | 25,284 of 48,000 (52.7%) | 18,276 of 48,000 (38.1%) |
| Practice 3 | use four recent matching cases | 25,284 of 48,000 (52.7%) | 18,043 of 48,000 (37.6%) |
| Practice 4 | exact three pick context | 25,284 of 48,000 (52.7%) | 21,468 of 48,000 (44.7%) |
| Practice 5 | use all matching contexts | 25,284 of 48,000 (52.7%) | 21,530 of 48,000 (44.9%) |
| Practice 6 | exact four pick context | 25,284 of 48,000 (52.7%) | 19,837 of 48,000 (41.3%) |
| Practice 7 | back off when four pick pattern is sparse | 25,284 of 48,000 (52.7%) | 21,316 of 48,000 (44.4%) |
| Practice 8 | fixed three pick context again | 25,284 of 48,000 (52.7%) | 21,530 of 48,000 (44.9%) |
| **Test 1** | fans kept aside | 20,575 of 48,000 (42.9%) | 19,413 of 48,000 (40.4%) |
<!-- end of rounds -->

## What went wrong
All eight practice versions passed the referee, but none beat the first analyst overall. The best was round 5 (21,530 of 48,000 versus 25,284), using exact three-pick contexts and all matching examples. Longer contexts and adaptations scored lower.

## What a person decided
A, use all matching contexts.

Checked afterwards: A (round 5) and B (round 8) gave the same answer on all 200,000 random pick histories tried, so there was nothing to choose between. The person confirmed A, the reply the tool suggested.
