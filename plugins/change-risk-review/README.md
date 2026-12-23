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

The PR alone is enough. Optionally supply a goal, priorities, or evidence sources inline or in a [brief](skills/change-risk-review/references/brief.md). In an interactive session, the skill offers Quint when a sequence of events is hard to reason about. A standalone headless run skips Quint unless you explicitly set `use_quint: true`.

## Automate PR reviews

Start with the [PR workflow example](../../examples/change-risk-review/README.md). The [review action](../../actions/change-risk-review/README.md) prepares Quint by default. The reviewer can then simulate a sequence such as a delayed retry overwriting a newer change. It skips simulation when inspection is enough and continues the review if setup fails. To opt out, set `use-quint: 'false'` on the review action.
