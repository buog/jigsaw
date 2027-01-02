# Contributing

Thanks for helping. Small, focused pull requests are the easiest to review. For anything large, [open an issue](https://github.com/buog/jigsaw/issues/new/choose) first. Please keep to the [code of conduct](CODE_OF_CONDUCT.md).

## Run it

[README.md](README.md#build-it-yourself) lists what to install. You need a Mac with Apple silicon, or Windows.

```bash
npm install
npm run app      # run while developing
npm run check    # types, lint, formatting and tests
npm run helper   # build the helper again, after changing desktop/helper/ or desktop/shared/
npm run package  # check everything and build Jigsaw.app
npm run release  # a signed version for the website, for maintainers (see desktop/scripts/release.sh)
npm run site     # run the website while changing it
```

The first `npm run app` takes a few minutes, as it compiles the Rust part. Drawing and chatting use your own Claude account. The tests do not.

Jigsaw that you build keeps its data in the same place as the one you downloaded, so both show the same boards.

## Send a change

1. Fork the repository and make a branch.
2. Make the change, with a test if code can tell right from wrong.
3. Run `npm run check`. It must pass. `npm run format` fixes the formatting. If you changed Rust, also run `cargo fmt` and `cargo clippy` in `desktop/src-tauri/`.
4. Open a pull request. Say what changes and how you checked it, with a screenshot if people can see it.

GitHub runs the same checks on a Mac and on Windows, and builds the helper, the website and the Rust part. On Windows it also installs the app and tries out the helper with `desktop/scripts/smoke.ts`, which works on a Mac too. For a first contribution they start once the maintainer allows it. The maintainer reviews and merges every pull request.

Writing it with a coding agent is fine. Read and try what it made before you send it.

## Where things are

The window and the helper exchange one JSON object per line. `desktop/shared/protocol.ts` types every command, so adding one means adding it there, in `desktop/helper/handlers.ts`, and calling it with `call()`.

| Folder                               | What is in it                                                    |
| ------------------------------------ | ---------------------------------------------------------------- |
| `desktop/shared/`                    | The board format, board ids and the protocol, used by both sides |
| `desktop/helper/claude/`             | Claude sessions, prompts, answering questions and making changes |
| `desktop/helper/drawing/`            | Drawing jobs, and checking every claim against the code          |
| `desktop/helper/storage/`            | Saved boards and chats, git, database tables and the sandbox     |
| `desktop/src/components/`            | Reusable UI. `ui/` holds shadcn/ui parts                         |
| `desktop/src/lib/`                   | Shared helpers: geometry, shortcuts and calls to the helper      |
| `desktop/src/features/board/layout/` | Where cards and wires go. Plain functions, no React              |
| `desktop/src/features/board/canvas/` | Camera, painting and cards                                       |
| `desktop/src/features/board/story/`  | The flows, steps and timing                                      |
| `desktop/src/features/brands/`       | Product logos, and which names they go with                      |
| `desktop/src/features/`              | One folder per feature, such as `chat/` and `settings/`          |
| `desktop/src-tauri/`                 | The Rust shell: the window, starting the helper, and updates     |
| `desktop/tests/`                     | Tests of all of the above, except the Rust shell                 |
| `desktop/evals/`                     | Compares the chat with Claude Code. Uses a lot of Claude         |

The website is plain HTML in `marketing/index.html`, with a little code in `marketing/src/`. The demo on it is the app itself: `marketing/demo/` only swaps the helper for saved data, so a change to the app shows there too. `marketing/record-demo.ts` saves that data again. `marketing/record-readme.ts` records the moving pictures in the README, so run it when the app looks different.

Colours are tokens at the top of `desktop/src/app/styles.css`. `--signal` is the accent.

## When a board is wrong

Fix how boards are made, not the one board: the prompt, a check, and a test with the mistake. [AGENTS.md](AGENTS.md) explains how, and lists the mistakes already handled. It is also what coding agents read when they work here.

## License

By contributing, you agree that your work is licensed under [Apache 2.0](LICENSE).
