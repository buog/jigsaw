<div align="center">
  <img src="docs/images/icon.png" width="112" alt="Jigsaw icon" />
  <h1>Jigsaw</h1>
  <p>See how a codebase works before you read it.</p>
</div>

![A repository drawn as a board](docs/images/board.png)

Jigsaw is a Mac app. Point it at a GitHub repository or a folder, and Claude reads the code and draws it as a board you can explore.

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

These pictures show Jigsaw, drawn by Jigsaw.

## Get started

You need a Mac with Apple silicon, macOS 12 or later, and a paid Claude plan or an Anthropic API key. Jigsaw runs on [Claude Code](https://claude.com/claude-code). On first launch you choose between the two, and the app installs Claude Code if you do not have it yet.

1. [Download Jigsaw](https://github.com/buog/jigsaw/releases/latest/download/Jigsaw.dmg) and drag it to Applications.
2. Open it. macOS says it can't check the app, because it isn't registered with Apple yet. Open System Settings, then Privacy & Security, and choose Open Anyway.
3. Add a repository, such as `owner/name`, or choose a folder.

To open private repositories, you also need the [GitHub CLI](https://cli.github.com).

### Build it yourself

This needs:

- [Node](https://nodejs.org) 22 or later, [Bun](https://bun.sh) and [Rust](https://rustup.rs) 1.90 or later
- Git

```bash
git clone https://github.com/buog/jigsaw.git
cd jigsaw
npm install
npm run package
open "desktop/src-tauri/target/release/bundle/macos/Jigsaw.app"
```

## What it uses

Jigsaw runs the Claude Code on your Mac, with the account you are signed in to there. To pay per use instead, choose "API key" in Settings (⌘,) and paste an Anthropic API key. It is kept in your Mac's Keychain. Claude Code has to be installed either way.

**Boards follow GitHub.** While a project is open, Jigsaw looks for new commits every minute. It lists what was merged since you last looked, marks the parts that changed, and has Claude update the board from those changes. If only docs, tests or images changed, it does not use Claude. Turn off "Follow GitHub" in Settings to stop that. Folders on your Mac are not followed; use Redraw for those.

**Every drawing uses your Claude usage.** A repository takes a few minutes. While you look at a board, the insides of its parts are drawn in the background, two at a time, and that counts too. Turn off "Draw ahead" in Settings to stop that.

It uses Claude Opus 5.6. You can pick another model in Settings (⌘,), one for drawing and one for chat. If your Claude Code uses its own model names, for example through a cloud provider, give one with `BOARD_MODEL`:

```bash
open --env BOARD_MODEL=your-model-name -a "Jigsaw"
```

## Privacy and safety

- Boards and downloaded repositories stay on your Mac, in `~/Library/Application Support/io.github.buog.jigsaw`.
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

The app is in `desktop/`, and its website is in `marketing/`.

[CONTRIBUTING.md](CONTRIBUTING.md) explains the code and how to change it. Bug reports are welcome, above all about boards that are wrong.

## License

[Apache 2.0](LICENSE). Jigsaw is an independent project, not made or endorsed by Anthropic. Product logos come from [Simple Icons](https://simpleicons.org) and belong to their owners.
