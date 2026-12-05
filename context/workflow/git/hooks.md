# Git hooks

Applies when: adding a git hook, core.hooksPath, a hook that does not run, a hook that breaks on Windows, pre-commit or pre-push for a formatter, a hook blocking a commit or push it should not
Status: enforced

## Index

- [folder] Versioned hooks
- [convenience] A hook is a convenience, not a gate
- [pre-push] A formatter check runs in pre-push
- [verify] Verify
- [sources] Sources

## [folder] Versioned hooks

- Keep hooks in a versioned folder and point git at it with `core.hooksPath`, set by the
  project's install or build step so a fresh clone gets them without a manual step.
- Git ignores a hook without the executable bit. On a file system without one, set it in the
  index: `git update-index --chmod=+x <hook>`.
- Pin the folder to LF in `.gitattributes`. A CRLF in the shebang breaks the hook.

## [convenience] A hook is a convenience, not a gate

- CI runs the same check on every change: see `[scope]` in `git/github/ci.md`.
- So a hook that cannot run, because a tool or the dependencies are missing, warns and exits 0.
  Blocking there stops work without protecting anything.
- A hook that has nothing to check exits 0: a push that only deletes branches sends no files.

## [pre-push] A formatter check runs in pre-push

- A pre-commit hook that formats has to stage files mid-commit, which also commits edits the
  developer left unstaged in those files, and reformats files the commit was not about.
- A pre-push hook only reports, once per push. It reads the working tree, not the commits being
  pushed: commit what it fixes.

## [verify] Verify

- `git config core.hooksPath` names the versioned folder after a fresh install.
- `git ls-files -s <folder>` shows mode `100755` for each hook.
- Each hook was seen refusing a real violation and passing a clean change.

## [sources] Sources

- git-scm.com/docs/githooks: `core.hooksPath`, the executable bit, `commit-msg` and `pre-push`,
  the `pre-push` input lines.
- Learned in practice: the CRLF shebang, and the staging hazard of a formatting pre-commit hook.
