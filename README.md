# Repo Board

A Mac app that draws how a repository works, from GitHub or a folder on your Mac, tells its stories as animation, and answers questions about it.

Click a part for the basics. Look inside it for a detailed drawing, with the board outside it greyed out around the edges. Ask for a fix and you get a prompt to paste into your coding agent; the app never edits a repository.

## Run it

You need macOS on Apple silicon, Node, Bun, Rust, git or `gh`, and Claude Code signed in. Reading a repository uses your Claude plan.

```bash
npm install
npm run helper   # build the helper program, again after changing helper/ or shared/
npm run app      # run while developing
npm run package  # build Repo Board.app
npm run check    # types, lint, formatting and tests
```

## How it fits together

```
React window  ⇄  Rust shell  ⇄  helper program  ⇄  Claude Code
   src/          src-tauri/        helper/
```

The window and the helper exchange one JSON object per line. `shared/protocol.ts` types every command, so adding one means adding it there, in `helper/handlers.ts`, and calling it with `call()`.

| Folder                                      | What is in it                                                    |
| ------------------------------------------- | ---------------------------------------------------------------- |
| `shared/`                                   | The board format, board ids and the protocol, used by both sides |
| `helper/claude/`                            | Read-only Claude sessions, prompts and answering questions       |
| `helper/drawing/`                           | Drawing jobs, and checking every claim against the code          |
| `helper/storage/`                           | Saved boards and downloaded repositories                         |
| `src/components/`                           | Reusable UI. `ui/` holds shadcn/ui parts                         |
| `src/lib/`                                  | Shared helpers: geometry, shortcuts and calls to the helper      |
| `src/features/board/layout/`                | Where cards and wires go. Plain functions, no React              |
| `src/features/board/canvas/`                | Camera, painting and cards                                       |
| `src/features/board/story/`                 | The flows, steps and timing                                      |
| `src/features/{chat,code,home,navigation}/` | One folder per feature                                           |

Colours are tokens at the top of `src/app/styles.css`. `--signal` is the accent. The app opens on the project last looked at, or the home screen the first time: see `restore` in `src/features/navigation/useNavigation.ts`.

## Accuracy and safety

- Each part, wire, story step and explanation needs an exact quote, which the helper finds in the file. Anything it cannot find is dropped. A quote shows where a claim came from; it does not prove the claim is right.
- A repository is treated as untrusted. Claude can only read files inside it, and its settings, hooks, MCP servers and CLAUDE.md are not loaded. Files that look like secrets, and files git ignores, stay unread.
- Data is kept in `~/Library/Application Support/dev.repoboard.desktop`.
