# Security

Please report security problems privately, not in a public issue: [open a private report](https://github.com/buog/jigsaw/security/advisories/new). Say what you did and what happened. A small repository that shows it helps most.

Fixes go into the newest version, so please check that the problem is still there.

## What we most want to hear about

Jigsaw opens repositories it has never seen and treats them as untrusted. Tell us about a repository, or an answer from Claude, that can:

- make Claude read files outside the project, or files that are secret or ignored by git
- run code without you having allowed it for that project
- get out of the sandbox that tests and other checks run in
- change your folder, commit or push without you having asked for it
- get at your API key
- make the app install an update that we did not sign

The guide says [what Jigsaw keeps, sends and runs](docs/guide.md#privacy-and-safety). One limit is known: checks that run in the sandbox can see what your other open programs were started with, because macOS does not hide that.
