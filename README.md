<div align="center">
  <img src="docs/images/icon.png" width="112" alt="Jigsaw icon" />
  <h1>Jigsaw</h1>
  <p>See how a codebase works before you read it.</p>
</div>

![A repository drawn as a board](docs/images/board.png)

Jigsaw is a Mac app. Point it at a GitHub repository or a folder, and Claude reads the code and draws it as a board you can explore.

- **See the whole thing.** The main parts, how they connect, and what each one is built with. Scroll to move around, and pinch or hold ⌘ while you scroll to zoom. Press ⌘F to find a part, also inside other parts. Hold ⌥ and press an arrow key to go from part to part, and press ⌘↩ to look inside one.
- **Watch it work.** Play a flow and follow it across the board, one step at a time. Where requests wait in line or tries run out, little boxes show how many.
- **Look inside.** Open a part to see what it is made of. Databases show the tables that part uses.
- **Check it.** Drawn parts link to the lines of code they came from.
- **Ask.** Ask a question, or say what to change. Claude makes the change and shows on the board what is different. Undo it, or commit and push it from there. For a repository opened from GitHub you get a prompt for your coding agent instead. If the answer is about something that moves, Claude offers to play it on the board. If there is something to decide, it asks, and you answer with a click. Your chats are kept on your Mac.
- **Share it.** Choose Share as picture in the More menu. Anyone can look at the picture, and open the board from it in Jigsaw. It leaves out the code, file names, changes and chats.

It only changes your code when you ask it to. It works in a copy, and only a finished change goes into your folder. You can undo it, and nothing is committed or pushed until you say so.

## Play a flow

![A flow playing on the board](docs/images/flow.gif)

## Look inside a part

![The inside of one part of the board](docs/images/inside.png)

These pictures show Jigsaw, drawn by Jigsaw.

## Get started

You need a Mac with Apple silicon, macOS 12 or later, and a paid Claude plan or an Anthropic API key. Jigsaw runs on [Claude Code](https://claude.com/claude-code). On first launch you sign in with your Claude plan, and the app gets Claude Code if you do not have it yet. To use an API key, add it in Settings.

1. [Download Jigsaw](https://getjigsaw.vercel.app/Jigsaw.dmg) and drag it to Applications.
2. Open it and choose a folder, or open a repository from GitHub, such as `owner/name`.

To open private repositories, you also need the [GitHub CLI](https://cli.github.com), signed in with `gh auth login`.

When a new version is out, an Update Jigsaw button appears at the top right. It installs the version and opens Jigsaw again, and your boards stay.

### Build it yourself

This needs:

- [Node](https://nodejs.org) 22.12 or later, [Bun](https://bun.sh) and [Rust](https://rustup.rs) 1.90 or later
- Git, and Apple's command line tools (`xcode-select --install`)

```bash
git clone https://github.com/buog/jigsaw.git
cd jigsaw
npm install
npm run package
open "desktop/src-tauri/target/release/bundle/macos/Jigsaw.app"
```

## What it uses

Jigsaw runs the Claude Code on your Mac, with the account you are signed in to there. To pay per use instead, choose "API key" in Settings (⌘,) and paste an Anthropic API key. It is kept in your Mac's Keychain.

**Boards follow your code.** A folder's board shows the branch you have checked out. After a checkout, a commit or a pull, Jigsaw lists what changed since you last looked, marks those parts, and has Claude update the board from those changes. Coming back to a branch brings its board back without Claude, and so do changes to only docs, tests or images. To switch, click the name of the branch. What you have not committed comes along, and if it is in the way, nothing is switched. If GitHub has newer commits, a Pull button appears. Claude puts commits that belong together into one change and says what is different in plain words. Each change links to its pull request or commits on GitHub. Open a change to see, on the parts it affected, how they worked before and how they work now. Each comes with the changed lines that prove it. Claude writes that the first time you open it, and Jigsaw checks that the lines are really in the commit. If something now travels between the parts in another way, you can watch it on the board and switch between before and now. Claude starts making that when you open the change, which takes about a minute. Boards of repositories from GitHub follow the main branch there. To stop all this, turn off "Keep up to date" in Settings. A folder without git has no history to follow. Its Changes tab offers to start git there, which saves a first commit on your Mac.

**Every drawing uses your Claude usage.** A repository takes a few minutes. You can use the board as soon as it is there. The insides of all its parts are then drawn in the background, two at a time, and that counts too. Anything deeper is drawn once you go there. Turn off "Draw ahead" in Settings to stop that.

It uses Claude Opus 5.6. You can pick another model in Settings (⌘,), one for drawing and one for chat. If your Claude Code uses its own model names, for example through a cloud provider, give one with `BOARD_MODEL`:

```bash
open --env BOARD_MODEL=your-model-name -a "Jigsaw"
```

## Privacy and safety

- Boards and downloaded repositories stay on your Mac, in `~/Library/Application Support/io.github.buog.jigsaw`.
- Jigsaw asks getjigsaw.vercel.app whether a new version is out when it opens, and every few hours after that. It sends nothing about you or your code.
- The code Claude reads is sent to the provider your Claude Code uses, as in any Claude Code session.
- Claude can only read files inside the repository. Files that look like secrets, and files git ignores, stay unread.
- Claude runs nothing of a project until you allow it for that project, and only for a folder of your own. Its tests and other checks then run in a copy that is thrown away, in the sandbox of macOS: without internet, and without access to your other files. macOS does let them see what your other open programs were started with, which can include keys, so allow only projects you trust. Settings takes it back.
- A repository's own Claude settings, hooks, MCP servers and `CLAUDE.md` are not loaded.

## How far to trust a board

Every part, connection, flow step and explanation needs an exact quote from the code. The app looks the quote up in the file and drops what it cannot find. That shows where a claim came from, not that it is right, so check the code before you rely on it.

## How it is built

```
React window  ⇄  Rust shell  ⇄  helper program  ⇄  Claude Code
   src/          src-tauri/        helper/
```

The app is in `desktop/`, and its website is in `marketing/`.

[CONTRIBUTING.md](CONTRIBUTING.md) explains the code and how to change it. [Bug reports](https://github.com/buog/jigsaw/issues/new/choose) are welcome, above all about boards that are wrong. Report security problems [privately](SECURITY.md).

## License

[Apache 2.0](LICENSE). Jigsaw is an independent project, not made or endorsed by Anthropic. Product logos come from [Simple Icons](https://simpleicons.org) and belong to their owners.
