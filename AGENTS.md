# Working on Jigsaw

Jigsaw is a product. People point it at repositories we have never seen, and Claude draws them with the prompt and checks in this repository. `README.md` says how to run it and where things are.

## A fix must hold for the next drawing

When someone points out a problem on a board, first find where it came from:

- **The app showed it badly.** Fix the app. Every board, old and new, gets the fix.
- **Claude drew it badly**: a wrong or missing part, name, text, row, group or flow. Fix how boards are made, never the saved board:
  1. Say what is wanted in `desktop/helper/claude/prompts.ts`, and in the field descriptions in `desktop/shared/board.ts`, which Claude reads too.
  2. If code can tell right from wrong, check it in `desktop/helper/drawing/rules.ts`. A drawing that breaks a rule goes back to Claude to be fixed. A prompt alone gets ignored now and then. If code can only suspect a mistake, have `desktop/helper/drawing/draw.ts` ask about it once, as it does for tables that are not listed.
  3. Add a test in `desktop/tests/rules.test.ts` with the mistake that was reported.
- **Often it is both.** When the app starts to show, hide or rely on something, check that the prompt still asks for the right thing. Stop asking for text that is no longer shown.

Write rules for any repository, never for the one the problem was found in. Then draw a real repository again and look at the result. Redrawing starts from the last board and keeps what is right in it, so a new rule for how things are named or grouped shows only where the prompt or a check calls the old way wrong. Boards drawn before a fix keep the old mistake until they are redrawn, so say so.

## What drawings have got wrong before

| Mistake                                                               | Prompt | Checked     |
| --------------------------------------------------------------------- | ------ | ----------- |
| Texts too long to read in the panel or while a step plays             | yes    | yes         |
| The same thing explained twice                                        | yes    | no          |
| A summary that reads like a tagline or is copied from the README      | yes    | yes         |
| A group with the same name as a part in it                            | yes    | yes         |
| A group that does not say what it is about, or only lists its parts   | yes    | yes         |
| Too many parts inside a part                                          | yes    | yes         |
| Database rows that are not the exact names of its tables              | yes    | yes         |
| A store, app or agent without its basics, such as its framework       | yes    | yes         |
| More than a name in what a part is built with                         | yes    | yes         |
| Plain files listed as something the repository is built with          | yes    | set by code |
| An agent that does not say how hard its model thinks                  | yes    | asked once  |
| Tables the subject uses that are not listed                           | yes    | asked once  |
| Tables listed that the subject does not use                           | yes    | no          |
| Code names where a newcomer needs plain words                         | yes    | no          |
| The inside of a part named after the repository                       | yes    | set by code |
| A before and after without the changed lines that prove it            | yes    | yes         |
| A part called new when only its settings were                         | yes    | mostly      |
| Changes listed commit by commit, in the words of the commit           | yes    | mostly      |
| A change that can be watched, but is not offered to be                | yes    | asked once  |
| Flows of a busy queue, worker or store that show one thing at a time  | yes    | asked once  |
| A part shown as the wrong kind of thing, such as an agent as a server | yes    | agents only |
| Boxes where the amount explains nothing, such as one more save        | yes    | yes         |
| Boxes with a made-up limit, or that change with nothing coming        | yes    | yes         |
| Another board each time the same code is drawn                        | yes    | no          |

Add a row when a new kind of mistake is fixed.

## Code

- The app is in `desktop/`, its website in `marketing/`. The demo on the website runs the app's own components, so check it after changing `desktop/shared/protocol.ts`.
- `npm run check` must pass. Rebuild the helper after changing `desktop/helper/` or `desktop/shared/`; `npm run package` does all of it.
- Small components and plain functions, kept apart from React where possible. One short comment in plain English where the reason is not obvious.
- Text in the app is short and plain, without em dashes.
