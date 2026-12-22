# CI

Applies when: editing a CI workflow, deciding what CI runs, pinning actions, a build that needs secret settings in CI, placeholder environment variables, a host's config committed, a secret in the diff
Status: enforced

## Index

- [scope] Scope
- [actions] Workflow rules

## [scope] Scope

- Every gate that runs locally also runs in CI. Local hooks are a convenience, not a gate.
- One job per concern, so a failure names what broke. Together the jobs equal the one documented
  local command, so a local run and a CI run mean the same thing.
- Require one summary job that needs all the others, not each job. A required check that is renamed
  or removed never reports, and every pull request waits on it forever.
- A check that reports without blocking, such as a dependency audit whose advisories appear with
  no change to the repo, keeps its own job and stays out of the summary job's needs.
- A summary job must run when a job it needs fails, or it is skipped, and a skipped check counts as
  passing.
- Numbers that span jobs, such as merged coverage, are checked in their own job, from the data the
  others upload.
- CI never needs real data, secrets or special hardware. If a check does, it is a local test.
- A build that demands secret settings while CI never deploys gets placeholder values in the
  workflow's `env`, with a comment saying why, never the real secret. Prove it on a clean
  checkout with no local settings file.
- Before the first push of a change that adds a host's config, and again before merging, search the
  diff for the real values from the local secret file. A secret that was pushed is leaked, even once
  removed: replace it at the host. Public identifiers, such as an app or site ID, may be committed; secrets
  never.
- Pull requests from forks get no secrets. Never use `pull_request_target` to work around that:
  it hands secrets to unreviewed code.

## [actions] Workflow rules

- Pin third-party actions to a full commit SHA, with the version in a comment.
- Set `permissions: contents: read` unless a job needs more.
- Set `timeout-minutes` and cancel superseded runs.
- Install from the lock file strictly, so a stale lock file fails the build.
