# Jigsaw guide

How Jigsaw works in more detail. To install it, see [Get started](../README.md#get-started).

## Getting around a board

| To                   | Do this                                   |
| -------------------- | ----------------------------------------- |
| Move around          | Scroll                                    |
| Zoom                 | Pinch, or hold ⌘ while you scroll         |
| Find a part          | Press ⌘F. It looks inside other parts too |
| Go from part to part | Hold ⌥ and press an arrow key             |
| Look inside a part   | Press ⌘↩                                  |

Drawn parts link to the lines of code they came from. Databases show the tables that part uses. In a flow, little boxes show how many requests wait in line or how many tries are left.

## Asking and changing

Ask a question, or say what to change. If the answer is about something that moves, Claude offers to play it on the board. If there is something to decide, it asks, and you answer with a click. Your chats are kept on your computer.

Claude works in a copy, and only a finished change goes into your folder. The board then shows what is different. Undo it, or commit and push it from there. Nothing is committed or pushed until you say so.

For a repository opened from GitHub you get a prompt for your coding agent instead.

## Sharing a board

Choose Share as picture in the More menu. Anyone can look at the picture, and open the board from it in Jigsaw. It leaves out the code, file names, changes and chats.

## Keeping up with your code

A folder's board shows the branch you have checked out. After a checkout, a commit or a pull, Jigsaw lists what changed since you last looked, marks those parts, and has Claude update the board from those changes. Coming back to a branch brings its board back without Claude, and so do changes to only docs, tests or images.

- **Switching branches.** Click the name of the branch. What you have not committed comes along, and if it is in the way, nothing is switched.
- **Pulling.** If GitHub has newer commits, a Pull button appears.
- **Repositories from GitHub.** Their boards follow the main branch there.
- **Folders without git.** They have no history to follow. The Changes tab offers to start git there, which saves a first commit on your computer.

To stop all this, turn off "Keep up to date" in Settings.

### Reading a change

Claude puts commits that belong together into one change and says what is different in plain words. Each change links to its pull request or commits on GitHub.

Open a change to see, on the parts it affected, how they worked before and how they work now. Each comes with the changed lines that prove it. Claude writes that the first time you open it, and Jigsaw checks that the lines are really in the commit.

If something now travels between the parts in another way, you can watch it on the board and switch between before and now. Claude starts making that when you open the change, which takes about a minute.

## What it costs

Every drawing uses your Claude usage. Jigsaw runs the Claude Code on your computer, with the account you are signed in to there. To pay per use instead, choose "API key" in Settings (⌘,) and paste an Anthropic API key. It is kept in your Mac's Keychain, or in the Credential Manager of Windows.

A repository takes a few minutes. You can use the board as soon as it is there. The insides of all its parts are then drawn in the background, two at a time, and that counts too. Anything deeper is drawn once you go there. Turn off "Draw ahead" in Settings to stop that.

## Choosing a model

Jigsaw uses Claude Opus 5.6. You can pick another model in Settings (⌘,), one for drawing and one for chat. If your Claude Code uses its own model names, for example through a cloud provider, give one with `BOARD_MODEL`:

```bash
open --env BOARD_MODEL=your-model-name -a "Jigsaw"
```

## Private repositories

To open private repositories from GitHub, you also need the [GitHub CLI](https://cli.github.com), signed in with `gh auth login`.

## Updates

When a new version is out, an Update Jigsaw button appears at the top right. It installs the version and opens Jigsaw again, and your boards stay.

## On Windows

Jigsaw works the same on Windows 10 and later, but for this:

- **Git comes first.** Install it from [git-scm.com](https://git-scm.com).
- **Keys.** Use Ctrl where this guide says ⌘, and Alt where it says ⌥.
- **No running of tests.** Claude can read and change your code, but not run its tests. On a Mac they run in the sandbox of macOS, and Windows has nothing like it that is safe enough for code you may not know.

## Privacy and safety

- Boards and downloaded repositories stay on your computer, in `~/Library/Application Support/io.github.buog.jigsaw` on a Mac and `%APPDATA%\io.github.buog.jigsaw` on Windows.
- Jigsaw asks getjigsaw.vercel.app whether a new version is out when it opens, and every few hours after that. It sends nothing about you or your code.
- The code Claude reads is sent to the provider your Claude Code uses, as in any Claude Code session.
- Claude can only read files inside the repository. Files that look like secrets, and files git ignores, stay unread.
- Claude runs nothing of a project on Windows, and on a Mac not until you allow it for that project, and only for a folder of your own. Its tests and other checks then run in a copy that is thrown away, in the sandbox of macOS: without internet, and without access to your other files. macOS does let them see what your other open programs were started with, which can include keys, so allow only projects you trust. Settings takes it back.
- A repository's own Claude settings, hooks, MCP servers and `CLAUDE.md` are not loaded.
