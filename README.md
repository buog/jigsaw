<div align="center">
  <img src="docs/images/icon.png" width="112" alt="Jigsaw icon" />
  <h1>Jigsaw</h1>
  <p>See how a codebase works before you read it.</p>
  <p>
    <a href="https://jigsaw.town/Jigsaw.dmg"><b>Download for Mac</b></a> &nbsp;·&nbsp;
    <a href="https://jigsaw.town">Try it in your browser</a> &nbsp;·&nbsp;
    <a href="docs/guide.md">Guide</a>
  </p>
</div>

![A customer's picture travels across the board of Supabase, from part to part](docs/images/flow.gif)

Jigsaw is a free Mac app. Point it at a GitHub repository or a folder, and Claude reads the code and draws it as a board you can explore.

- **See the whole thing.** The main parts, how they connect, and what each one is built with.
- **Watch it work.** Play a flow and follow it across the board, one step at a time.
- **Look inside.** Open a part to see what it is made of.
- **See what changed.** New commits are explained in plain words, on the parts they affect.
- **Ask, or change it.** Claude answers on the board, or makes the change and shows what is different.
- **Share it.** Save a board as a picture that others can open in Jigsaw.

## Look inside a part

![Opening the Auth part of Supabase to see what it is made of](docs/images/inside.gif)

## Ask about the code

![Asking how a message reaches every app, while the parts in the answer light up](docs/images/ask.gif)

These are recordings of the app with the code of [Supabase](https://github.com/supabase/supabase). The answer is sped up. [Try this board in your browser](https://jigsaw.town).

## Get started

You need a Mac with Apple silicon, macOS 12 or later, and a paid Claude plan or an Anthropic API key.

1. [Download Jigsaw](https://jigsaw.town/Jigsaw.dmg) and drag it to Applications.
2. Open it and sign in with your Claude plan, or add an API key in Settings.
3. Choose a folder, or open a repository from GitHub, such as `owner/name`.

The first board takes a few minutes. Jigsaw runs on [Claude Code](https://claude.com/claude-code), and gets it for you if you do not have it yet. Every drawing uses your Claude usage. The [guide](docs/guide.md) says how to use less, and how everything else works.

## Can I trust it?

**With your code.** Boards stay on your computer. The code Claude reads goes to the provider your Claude Code uses, as in any Claude Code session. Your code only changes when you ask for it, and nothing is committed or pushed until you say so. Read more in [Privacy and safety](docs/guide.md#privacy-and-safety).

**To be right.** Every part, connection, flow step and explanation needs an exact quote from the code. The app looks the quote up in the file and drops what it cannot find. That shows where a claim came from, not that it is right, so check the code before you rely on it.

## Build it yourself

This needs:

- [Node](https://nodejs.org) 22.12 or later, [Bun](https://bun.sh) and [Rust](https://rustup.rs) 1.90 or later
- Git
- On a Mac with Apple silicon: Apple's command line tools (`xcode-select --install`)
- On Windows 10 or later: the [C++ build tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) of Visual Studio

```bash
git clone https://github.com/buog/jigsaw.git
cd jigsaw
npm install
npm run package
```

The app is then in `desktop/src-tauri/target/release/bundle`: `macos/Jigsaw.app` on a Mac, and an installer in `nsis` on Windows. There is no Windows download yet. The [guide](docs/guide.md#on-windows) says what is different there.

## How it is built

```
React window  ⇄  Rust shell  ⇄  helper program  ⇄  Claude Code
   src/          src-tauri/        helper/
```

The app is in `desktop/`, and its website is in `marketing/`.

[CONTRIBUTING.md](CONTRIBUTING.md) explains the code and how to change it. [Bug reports](https://github.com/buog/jigsaw/issues/new/choose) are welcome, above all about boards that are wrong. Report security problems [privately](SECURITY.md).

## License

[Apache 2.0](LICENSE). Jigsaw is an independent project, not made or endorsed by Anthropic. Product logos come from [Simple Icons](https://simpleicons.org) and belong to their owners.
