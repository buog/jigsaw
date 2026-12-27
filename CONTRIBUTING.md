# Contributing

Thanks for helping. Small, focused pull requests are the easiest to review. For anything large, open an issue first.

## Run it

[README.md](README.md#get-started) lists what to install.

```bash
npm install
npm run app      # run while developing
npm run check    # types, lint, formatting and tests
npm run helper   # build the helper again, after changing helper/ or shared/
npm run package  # check everything and build Repo Board.app
```

`npm run check` must pass.

## Where things are

The window and the helper exchange one JSON object per line. `shared/protocol.ts` types every command, so adding one means adding it there, in `helper/handlers.ts`, and calling it with `call()`.

| Folder                                      | What is in it                                                    |
| ------------------------------------------- | ---------------------------------------------------------------- |
| `shared/`                                   | The board format, board ids and the protocol, used by both sides |
| `helper/claude/`                            | Read-only Claude sessions, prompts and answering questions       |
| `helper/drawing/`                           | Drawing jobs, and checking every claim against the code          |
| `helper/storage/`                           | Saved boards, downloaded repositories and database tables        |
| `src/components/`                           | Reusable UI. `ui/` holds shadcn/ui parts                         |
| `src/lib/`                                  | Shared helpers: geometry, shortcuts and calls to the helper      |
| `src/features/board/layout/`                | Where cards and wires go. Plain functions, no React              |
| `src/features/board/canvas/`                | Camera, painting and cards                                       |
| `src/features/board/story/`                 | The flows, steps and timing                                      |
| `src/features/brands/`                      | Product logos, and which names they go with                      |
| `src/features/{chat,code,home,navigation}/` | One folder per feature                                           |

Colours are tokens at the top of `src/app/styles.css`. `--signal` is the accent.

## When a board is wrong

Fix how boards are made, not the one board: the prompt, a check, and a test with the mistake. [AGENTS.md](AGENTS.md) explains how, and lists the mistakes already handled. It is also what coding agents read when they work here.

## License

By contributing, you agree that your work is licensed under [Apache 2.0](LICENSE).
