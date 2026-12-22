# Change Risk Review

Ask how a change could leave users worse off. The skill compares what was promised, what the code does, what tests assert, and what users or operators were told. Its report traces the affected journey and names the smallest check or decision that would settle the finding.

## Install

For Codex:

```sh
codex plugin marketplace add ablankholm/agent-kit
codex plugin add change-risk-review@ablankholm
```

For Claude Code:

```sh
claude plugin marketplace add ablankholm/agent-kit
claude plugin install change-risk-review@ablankholm
```

## Run a review

> Run Change Risk Review on my working tree against main. Include staged and unstaged changes.

For a one-off review, give your agent a PR it can read:

> Run Change Risk Review on OWNER/REPO#123. Return the report in one pass without posting.

The PR alone is enough. Optionally supply a goal, priorities, or evidence sources inline or by path. Quint is optional. In a headless review, only an explicit trusted opt-in enables it. [Brief format](skills/change-risk-review/references/brief.md)

To automate reviews, connect your approved runner using the [PR workflow example](../../examples/change-risk-review/README.md). The [Quint setup action](../../actions/setup-quint/README.md) makes the approved CLI available to subsequent steps in the same job.
