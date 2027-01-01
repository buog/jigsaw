# Jigsaw's chat beside Claude Code: findings

A record of one day, 30 December 2026. Jigsaw has changed since: gaps 1 to 9 below are fixed. Claude Opus 5.6 and Claude Code 2.1.352 on both sides, with the same effort, except that Jigsaw plans a change at medium before making it at high.

**In short:** where Jigsaw can look up what was asked, its answers are at least as good, shorter and clearer. It loses every time on git history and running tests, which it cannot do, and by a little on how it reports a finished change.

## After the first fixes

Gaps 1 to 6 were fixed on the same day: a tool that reads commits, tests that run in a sandbox once you allow it, a shorter report, links, and code with colours, also inside steps. The numbers further down are from before.

The four cases this touches were run again, three times on each side:

| Blind judge       | Before: Jigsaw, same, Claude Code | After: Jigsaw, same, Claude Code |
| ----------------- | --------------------------------- | -------------------------------- |
| Recent commits    | 0, 0, 3 (by a lot)                | 2, 0, 1                          |
| Do the tests pass | 0, 0, 3 (by a lot)                | 1, 0, 2                          |
| A small change    | 0, 0, 3                           | 0, 1, 2                          |

All of the new verdicts are by a little. With three runs each, that is close to even and not a win for either.

- One of Jigsaw's changes is marked as failing the project's tests. Applied to a clean copy later, it passes types and all 281 tests. A test about commits takes longer than its 5 second limit when the Mac is busy, which both sides ran into.
- Very large commits were cut off in this run. They are now shorter, and Claude can ask for one file of them. That was tested, but not run through the eval.
- Tests that need the internet or a local server fail in the sandbox. Claude is told to say so.

## What was run

11 cases, three times on each side: 66 runs, and 33 comparisons by a judge that was not told who wrote what. Before that came a pilot of 3 cases, and 4 messages in the real app.

| Blind judge                                       | Jigsaw better | Same | Claude Code better |
| ------------------------------------------------- | ------------- | ---- | ------------------ |
| The 8 cases about how the project works           | 15            | 1    | 8                  |
| Recent commits, do the tests pass, a small change | 0             | 0    | 9                  |
| All                                               | 15            | 1    | 17                 |

| Average                                                           | Jigsaw         | Claude Code   |
| ----------------------------------------------------------------- | -------------- | ------------- |
| Facts told, of those a good answer holds                          | 88%            | 99%           |
| Clear, 1 to 5                                                     | 4.6            | 4.1           |
| Direct, 1 to 5                                                    | 4.5            | 4.5           |
| Words for each message                                            | 258            | 331           |
| Seconds until the first text, and until done                      | 20, 21         | 15, 23        |
| Tokens written for each message                                   | 2244           | 2126          |
| File and line references, and those that would not open in Jigsaw | 213, 10 in all | 86, 57 in all |

The facts that Jigsaw missed are mostly the three answers about commits, which held none. Of the 9 wins in the second group, 6 were by a lot. All others, on both sides, were by a little.

How far to trust this: one repository, Jigsaw's own, and one judge, which is the same model as the writers. The answer read first won 19 of 33, close to even. Three runs of a case show a clear difference, such as 3 to 0, but not a small one. I checked by hand the verdicts on commits, tests and changes, and the claims behind the bugs below. The judge once called something false that is only imprecise: when the "Claude answered" notification is sent.

Claude Code ran in print mode, with the project's CLAUDE.md and without personal settings, plugins or hooks. How it looks in a terminal or in the Claude app was not tested, so the points on looks compare Jigsaw with the Markdown that Claude writes.

## Gaps, most important first

| #   | Gap                                                                                                                                                                                                                               | Seen in                        | Proposed fix                                                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **It cannot see git history.** Asked what the newest commit changed, it said it could not know and to run `git show` and paste the output. The app's own Changes list showed that commit at the time.                             | Lost 3 of 3 by a lot, real app | Give it a tool of our own that reads commits and their changes, with the same limits on private files. The code for that is in `helper/storage/commits.ts`. No need to let it run commands. |
| 2   | **It cannot run anything, also not after a change.** Asked whether the tests pass, it said to run them yourself. After a change, Claude Code ran `npm run check` each time. Jigsaw cannot check its own, though all 3 were right. | Lost 3 of 3 by a lot           | A decision for you. Running a stranger's tests runs their code. One way: only in a folder of your own, only in the copy, and only after you allow it for that project.                      |
| 3   | **The report on a finished change is weak.** It says the same thing twice, first as the plan and then again at the end. It does not say that a test was added, what was left alone, or that nothing was run.                      | Lost 3 of 3 by a little        | Ask for only what is new at the end: what was left alone, what was tested and what was not.                                                                                                 |
| 4   | **Links are not links.** `[git check-ignore](https://git-scm.com/...)` is shown with its brackets and address.                                                                                                                    | Real app                       | Teach `parse-answer.ts` links, and open them in the browser.                                                                                                                                |
| 5   | **Code inside a numbered step breaks.** The fence is shown as text and all lines run together.                                                                                                                                    | Parser, checked directly       | Parse fences that are indented, as part of their step.                                                                                                                                      |
| 6   | **Code is hard to read.** No colours, and it is cut after 8 lines behind "More", also when the code is what was asked for. The app has colours in its code window already.                                                        | Real app                       | Colour it like the code window, and show far more lines before cutting.                                                                                                                     |
| 7   | **An answer that was cut off by quitting is lost.** It is saved only before and after the answer.                                                                                                                                 | Code                           | Save it every few seconds while it is written.                                                                                                                                              |
| 8   | **Searches are not shown.** Only opened files are listed as steps, so while it searches the line stays at "Reading the code".                                                                                                     | Code                           | Also show "Searching for ...".                                                                                                                                                              |
| 9   | **Stopping looks like a failure.** "Stopped" is in the red of an error.                                                                                                                                                           | Real app                       | Show it in grey.                                                                                                                                                                            |
| 10  | **Smaller formatting.** Italics, quotes, rules and strikethrough show their marks. A list that goes on after a code block starts at 1 again. "line 40" and paths without a line cannot be clicked.                                | Parser, real app               | Add these kinds to the parser, or use a Markdown library that never makes HTML.                                                                                                             |
| 11  | **The line that shows progress was partly hidden** behind the box you type in, for one message in a long chat.                                                                                                                    | Real app, once                 | Look into `toEnd` in `ChatThread.tsx`. Not explained yet.                                                                                                                                   |

Also: 10 of Jigsaw's 213 file references had only a file name, such as `verify.ts:60`, so clicking them gives an error. The app could find the file by its name if there is only one.

## Bugs in the app that came up on the way

Both were fixed afterwards.

- **Bedrock and Vertex are switched off.** `cleanEnvironment` in `helper/claude/access.ts` drops every `CLAUDE_CODE_` variable, also `CLAUDE_CODE_USE_BEDROCK` and `CLAUDE_CODE_USE_VERTEX`. Checked by calling it. The README says the code goes to the provider your Claude Code uses, which is then not true for somebody who sets it that way. The more important of the two.
- **"Up to date" during an unfinished merge or rebase.** The board waits then, but the status can still say it is up to date (`helper/drawing/news.ts`). Read in the code, not tried.

## The same on both sides, or good as it is

- Time until an answer is done: 21 and 23 seconds.
- All 6 changes, 3 on each side, did what was asked, and passed the types and tests of the project.
- A message sent while it worked was answered next, and Stop worked.

## Differences that are meant to be there

- It gets the board, can point at parts, and offers to play flows.
- It makes changes in a copy, proposes them first, and can undo and commit them.
- It does not load a repository's settings, hooks, MCP servers or CLAUDE.md, and it leaves private files and files outside the project unread.
- Commits and pushes from the app skip the project's git hooks. The commit window says so.
- It is asked for plain words, short answers, and file and line references.

## Differences to decide on

- **CLAUDE.md is not loaded for answers**, also not in your own folder. When it makes a change it is told to read it.
- **Effort is fixed**, at medium for answers and high for changes. It cannot be picked, unlike the model.
- **No web.** It cannot look up documentation.
- **It has a system prompt of its own**, in place of Claude Code's.

## Run it again

`npm run eval` runs everything, and `npm run eval -- --cases how,where --runs 1` a small part. Results go to `desktop/evals/results/`, which git ignores. It asks the chat code in this folder about the code at commit 827abdb.
