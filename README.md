<div align="center">
  <img src="docs/images/icon.png" width="112" alt="Repo Board icon" />
  <h1>Repo Board</h1>
  <p>See how a codebase works before you read it.</p>
</div>

![A repository drawn as a board](docs/images/board.png)

Repo Board is a Mac app. Point it at a GitHub repository or a folder, and Claude reads the code and draws it as a board you can explore.

- **See the whole thing.** The main parts, how they connect, and what each one is built with.
- **Watch it work.** Play a flow and follow it across the board, one step at a time.
- **Look inside.** Open a part to see what it is made of. Databases show the tables that part uses.
- **Check it.** Drawn parts link to the lines of code they came from.
- **Ask.** Ask a question, or describe a fix and get a prompt for your coding agent. Your chats are kept on your Mac.

It only reads your code. It never changes a repository.

## Play a flow

![A flow playing on the board](docs/images/flow.gif)

## Look inside a part

![The inside of one part of the board](docs/images/inside.png)

These pictures show Repo Board, drawn by Repo Board.

## Get started

There is no download yet, so you build it yourself. You need:

- A Mac with Apple silicon, macOS 12 or later
- [Claude Code](https://claude.com/claude-code), installed and signed in
- [Node](https://nodejs.org) 22 or later, [Bun](https://bun.sh) and [Rust](https://rustup.rs) 1.90 or later
- Git, and the [GitHub CLI](https://cli.github.com) if you want to open private repositories

```bash
git clone https://github.com/buog/create.git repo-board
cd repo-board
npm install
npm run package
open "src-tauri/target/release/bundle/macos/Repo Board.app"
```

Then add a repository, such as `owner/name`, or choose a folder.

## What it uses

Repo Board runs the Claude Code on your Mac, with the account you are signed in to there. It has no sign-in of its own and never sees your credentials.

**Every drawing uses your Claude usage.** A repository takes a few minutes. While you look at a board, the insides of its parts are drawn in the background, two at a time, and that counts too. Choose "Stop drawing ahead" in the board's menu to turn it off.

It uses Claude Opus 5.6. To use another model, start it with `BOARD_MODEL`:

```bash
open --env BOARD_MODEL=claude-sonnet-5-6 "src-tauri/target/release/bundle/macos/Repo Board.app"
```

## Privacy and safety

- Boards and downloaded repositories stay on your Mac, in `~/Library/Application Support/dev.repoboard.desktop`.
- The code Claude reads is sent to the provider your Claude Code uses, as in any Claude Code session.
- Claude can only read files inside the repository. Files that look like secrets, and files git ignores, stay unread.
- A repository's own Claude settings, hooks, MCP servers and `CLAUDE.md` are not loaded.

## How far to trust a board

Every part, connection, flow step and explanation needs an exact quote from the code. The app looks the quote up in the file and drops what it cannot find. That shows where a claim came from, not that it is right, so check the code before you rely on it.

## How it is built

```
React window  ⇄  Rust shell  ⇄  helper program  ⇄  Claude Code
   src/          src-tauri/        helper/
```

[CONTRIBUTING.md](CONTRIBUTING.md) explains the code and how to change it. Bug reports are welcome, above all about boards that are wrong.

## License

[Apache 2.0](LICENSE). Repo Board is an independent project, not made or endorsed by Anthropic. Product logos come from [Simple Icons](https://simpleicons.org) and belong to their owners.
