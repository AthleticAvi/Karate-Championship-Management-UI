# Orchestrated run

Applies when: told to work a milestone or a parent issue autonomously, orchestrating several issues, handing issues to sub-agents, merging agent PRs, the run issue, issues in parallel, a git worktree per sub-agent, a later PR behind main, a port already in use, a lock shared by agents, cannot delete a branch checked out in a worktree, a review command that cannot see the worktree, reviews skipped under an owner's exception, green tests but the host behaves differently, checking a host preview before merging
Status: enforced

## Index

- [role] The orchestrator delivers nothing itself
- [order] Order
- [parallel] Independent issues in parallel
- [hand-off] The hand-off prompt
- [merge-gate] The merge gate
- [merge] Merge and move main
- [keep-going] Nothing blocks the run
- [resume] A usage limit pauses the run, it does not end it
- [run-issue] The run issue
- [verify] Verify

## [role] The orchestrator delivers nothing itself

- It reads the milestone or parent issue and the issues under it. It writes no code and reads
  no more of the codebase than a merge gate needs.
- It hands each issue to a fresh sub-agent, checks the result, merges it, and moves on.
- It keeps its own context small: issue numbers, PR numbers, outcomes.
- **The owner's instruction to run is the grant to merge,** for the PRs of this run only. It
  is the "told to" the tracker rules require before an agent merges, and replaces "stop after one
  PR" in `delivery/agent-runs/unattended.md`, for this run.

## [order] Order

- Order the issues by their dependencies ("Depends on #N"), not by number. Break ties by the
  lowest number.
- Skip issues that are closed, taken by someone else, or are the run issue itself.
- Open the run issue before the first hand-off: see `[run-issue]`.
- Before each hand-off, local `main` matches the remote and the working tree is clean.

## [parallel] Independent issues in parallel

- Issues with no dependency between them and no file in common may run at the same time. Each
  sub-agent works in its own git worktree on its own branch. State the batch in the run issue's
  body before its first hand-off: see `[run-issue]`.
- **The orchestrator creates each worktree and its branch,** from the updated `main`. The branch
  is named as `[naming]` in `git/branches.md` says, with a type from its list for the issue's
  work type: documenting work takes `docs`. Never a work type name the list does not hold.
- **Start the orchestrator session at the repo root.** A sub-agent's review commands run in the
  session's working directory, not in its worktree, so outside a git repo they cannot run.
  Where a review tool cannot target the worktree, the sub-agent reviews its own diff by hand
  against the same checklist and says so in the evidence comment.
- Each issue owns the files it names. Files shared across issues, such as layouts, shared
  components, styles and config, are read-only to those agents: they record problems in them as
  findings outside scope.
- After the batch merges, the orchestrator collects those findings into one new issue under the
  milestone and hands it off.
- Never two parallel PRs editing one shared file.
- **A fixed port, a database or a device is shared by every worktree.** State a lock in the run
  issue's body: a folder outside every worktree, made with `mkdir`, which fails when another agent
  holds it, with a file in it naming the holder and the start time, and removed when
  done. Only the orchestrator clears a lock left behind, once its holder has reported back or stopped. Use throwaway data, and stop only processes you started. "Port
  already in use" in one suite is most likely the other agent's run: wait and run again. Learned in practice.
- Merge one at a time through `[merge-gate]`. Once one merges, the next PR's branch no longer
  contains the current `main`. Before gating it, merge `main` into its branch, never rebase,
  push, and wait for CI. A conflict goes to a sub-agent with the "continue" text in
  `[hand-off]`.

The hand-off for a parallel issue is the new-issue text in `[hand-off]`, with these lines added.
The "continue" text for a parallel issue takes the same lines:

```
Work only in the worktree at <path> on branch <branch>, which exists already. Skip the flow
steps that branch from or switch to main: work from your branch. Change only the files this
issue owns. Shared files are read-only: record problems in them in run issue #<R>. If a review
command cannot see the worktree, review the diff by hand against its checklist and say so in
the evidence comment.
```

## [hand-off] The hand-off prompt

Start a fresh sub-agent per hand-off, never a copy of the orchestrator's own context, and send
one of these texts with the numbers filled in. Nothing else, so every sub-agent starts the same
way.

A new issue:

```
Work issue #<N> unattended, inside orchestrated run #<R>.
Read CLAUDE.md first, then pick up context through its router: only the domain READMEs and
workflow files this issue needs, nothing else. Classify the work. Follow
delivery/agent-runs/unattended.md and delivery/flow.md in the workflow, from the issue to an
open PR. Do not merge. Report back: the PR number, whether it is a draft, and what you
recorded in run issue #<R>.
```

A failed gate, or work interrupted mid-issue (see `[resume]`):

```
Continue issue #<N> on branch <branch>, PR #<P> if one exists, inside orchestrated run #<R>.
Do not start over and do not open a second PR. What is left: <failed checks, or "unknown,
inspect the branch">. Read CLAUDE.md, then follow delivery/agent-runs/unattended.md and
delivery/flow.md from where the branch stands to a PR that passes. Do not merge. Report back
as for a new issue.
```

A red `main` has no issue: the orchestrator opens one under the milestone with a "Done when" of
"`main` passes its checks", then hands it off as a new issue.

## [merge-gate] The merge gate

Check each of these yourself. Never merge on the sub-agent's report alone.

- The PR is not a draft, targets `main`, and closes its issue.
- Every CI check passed.
- The branch contains the current `main`.
- The body follows the PR description rules; the evidence comment exists and lists every review
  finding with what was done about it.
- Nothing in the PR does what `[forbidden]` in `delivery/agent-runs/unattended.md` forbids, and
  it is not a draft held for an architecture or scope decision.
- Every review in `[bar]` in `delivery/agent-runs/unattended.md` ran. Only two things stand in
  for one: a hand review of the diff that the evidence comment says replaced a review tool that
  could not see the worktree, and the items the PR names as skipped under an owner's exception
  recorded in `CLAUDE.md`, within its scope and before its end. Nothing else is accepted.
- A change that touches response headers, server routes or anything else the host's edge
  handles was checked on a real host preview. A green suite that builds without the host's
  integrations does not prove the host behaves the same. Learned in practice.

A failed gate goes to a new sub-agent with the PR number and the failed checks. After two failed
attempts, leave the PR unmerged, record it in the run issue, and carry on.

## [merge] Merge and move main

1. Merge with a merge commit. Never squash, rebase or fast forward.
2. Delete the branch on the remote. Remove its worktree, if it has one, then delete the local
   branch: git refuses to delete a branch a worktree has checked out.
3. Update local `main` to the remote.
4. Confirm the issue is closed. If not, close it with a link to the PR.
5. If `main` fails its checks after the merge, the next hand-off is the repair: see
   `[hand-off]`.

## [keep-going] Nothing blocks the run

- An issue left with a draft or unmerged PR stays open. Its dependents are skipped. Both are
  recorded in the run issue. Independent issues carry on.
- The run ends when no runnable issue is left.

## [resume] A usage limit pauses the run, it does not end it

- The host's usage window can run out mid-run. The run waits for the reset and continues: the
  host's automatic continue at the usage limit must be on before the run starts, and the
  machine must not sleep through the reset.
- On resume, trust no memory of the run. Rebuild it from the tracker: the run issue, the open and
  merged PRs of the run, the state of each issue, and the branches.
- A merged PR whose issue is still open: finish `[merge]` from step 2.
- An open PR: run `[merge-gate]` on it.
- A branch with no PR, or a sub-agent that did not report back: hand it off with the "continue"
  text in `[hand-off]`. Never start that issue again on a new branch.
- A lock from `[parallel]` whose holder no longer runs: clear it before the next hand-off.
- Record the interruption in the run issue only if it changed something.

## [run-issue] The run issue

One issue per run, opened under the same milestone, or linked from the parent issue. It is the
owner's review point, not a ledger. It is the agreed channel for findings in this run, in place
of the PR body alone.

Its body states the run's scope and each parallel batch, edited in before the batch's first
hand-off. Its comments record only:

- Deviations from an issue or its plan, and why.
- Decisions forced by circumstances, with the option taken and the reason.
- Blockers and how they were overcome, or why they were not.
- Issues skipped or left unmerged, and why.
- Findings outside an issue's scope.

Never record routine progress, a per-issue status line, or what the PRs already show. Sub-agents
add their own entries as comments. At the end, the orchestrator adds one closing comment: the
issues left open and why, or that none were. The owner closes the run issue.

## [verify] Verify

- Every merged PR passed every gate check, checked by the orchestrator.
- `main` holds merge commits only, and no merged branch remains.
- Every issue closed by the run has a merged PR.
- The run issue's body holds the scope and the batches; its comments hold only the five kinds
  of entry above and the closing comment.
- After a resume, no issue has two branches or two PRs.
- No two PRs of a parallel batch changed the same file, and no worktree of the run remains.
