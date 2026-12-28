# Contributing

Thanks for helping. Small, focused pull requests are the easiest to review. For anything large, open an issue first.

## Run it

[README.md](README.md#get-started) lists what to install.

```bash
npm install
npm run app      # run while developing
npm run check    # types, lint, formatting and tests
npm run helper   # build the helper again, after changing desktop/helper/ or desktop/shared/
npm run package  # check everything and build Jigsaw.app
npm run release  # a signed version for the website, for maintainers (see desktop/scripts/release.sh)
npm run site     # run the website while changing it
```

`npm run check` must pass.

## Where things are

The window and the helper exchange one JSON object per line. `desktop/shared/protocol.ts` types every command, so adding one means adding it there, in `desktop/helper/handlers.ts`, and calling it with `call()`.

| Folder                                              | What is in it                                                    |
| --------------------------------------------------- | ---------------------------------------------------------------- |
| `desktop/shared/`                                   | The board format, board ids and the protocol, used by both sides |
| `desktop/helper/claude/`                            | Read-only Claude sessions, prompts and answering questions       |
| `desktop/helper/drawing/`                           | Drawing jobs, and checking every claim against the code          |
| `desktop/helper/storage/`                           | Saved boards, downloaded repositories and database tables        |
| `desktop/src/components/`                           | Reusable UI. `ui/` holds shadcn/ui parts                         |
| `desktop/src/lib/`                                  | Shared helpers: geometry, shortcuts and calls to the helper      |
| `desktop/src/features/board/layout/`                | Where cards and wires go. Plain functions, no React              |
| `desktop/src/features/board/canvas/`                | Camera, painting and cards                                       |
| `desktop/src/features/board/story/`                 | The flows, steps and timing                                      |
| `desktop/src/features/brands/`                      | Product logos, and which names they go with                      |
| `desktop/src/features/{chat,code,home,navigation}/` | One folder per feature                                           |

The website is plain HTML in `marketing/index.html`. The demo on it is the app itself: `marketing/demo/` only swaps the helper for saved data, so a change to the app shows there too. `marketing/record-demo.ts` saves that data again.

Colours are tokens at the top of `desktop/src/app/styles.css`. `--signal` is the accent.

## When a board is wrong

Fix how boards are made, not the one board: the prompt, a check, and a test with the mistake. [AGENTS.md](AGENTS.md) explains how, and lists the mistakes already handled. It is also what coding agents read when they work here.

## License

By contributing, you agree that your work is licensed under [Apache 2.0](LICENSE).
