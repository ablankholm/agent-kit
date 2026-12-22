# Review a pull request with GitHub Actions

The [example workflow](pr-review.yml) runs Change Risk Review on an opened or updated pull request and posts a short overview on the Conversation tab and a separate review thread for each finding with a verified line. Reviewers can see who might lose access or encounter a regression, what evidence supports the finding, and what to test before rollout. Run it manually when you want to review one PR with a specific question. For a one-off review in your own agent, follow the [local instructions](../../plugins/change-risk-review/README.md).

## Add the workflow

1. Copy [pr-review.yml](pr-review.yml) to `.github/workflows/change-risk-review.yml` in the consuming repository. Replace all three `REVIEWED_COMMIT_SHA` placeholders with the full 40-character commit ID of the agent-kit revision you reviewed. The three actions use the same version of the skill and tooling. Update the pins together when adopting a new version.
2. Under **Settings → Secrets and variables → Actions**, make an approved Anthropic API key available to the repository. The example maps `secrets.ANTHROPIC_API_KEY` to the Claude action's `anthropic-api-key` input. To reuse an existing repository or organization secret, change that one expression to its name. API calls use the account associated with the key. Only the review step needs it.
3. Choose a trusted Linux runner. The example defaults to `ubuntu-24.04`. Set the Actions repository **variable** `CHANGE_RISK_REVIEW_RUNNER` to an eligible runner label if the repository requires a fixed outbound IP, a managed image or a larger machine. The runner needs Python 3, GitHub CLI and network access to GitHub and the provider. Optional Quint setup also needs a matching installed CLI or access to Node, npm and its registry. Use an isolated, clean runner for each job.
4. Confirm the provider is approved to receive the PR description and changed source and that repository readers may see the resulting report. Put the workflow on the default branch. It reads same-repository PRs targeting that branch, skips forks and gives the agent read-only repository permissions. The default example does not check out or execute candidate code.
5. Open a PR or select **Actions → Change Risk Review → Run workflow** on the default branch and enter a PR number. Read **Change Risk Review** on the PR’s Conversation tab. Discuss or resolve individual findings in their threads under **Files changed**. For supporting evidence, follow the run link and download the **change-risk-review** artifact. Set `retention-days` on the upload step to choose how long to keep the JSON. The review stays on the PR after the artifact expires.

The separate [publisher](../../actions/publish-change-risk-review/README.md) uses `pull-requests: write` to submit a comment review. It gets the report from the same run. The model job retains read-only access. Before enabling publication, make sure the PR audience can see the evidence and brief reflected in the summary.

Leave `fail-on: never` for advisory reviews and ordinary GitHub thread resolution. To fail the publisher check for material findings, choose `findings`. The [publisher settings](../../actions/publish-change-risk-review/README.md#choose-when-to-fail-the-publisher-check) also cover unavailable reviews. Repository rules determine which checks and conversations must be resolved before merging.

## Connect read-only MCPs

Set the repository variable `REVIEW_MCP_PROVIDERS` to the trusted endpoint configuration for the services your team uses. Map each corresponding Actions secret in the workflow. A provider is registered only when its endpoint is configured and its credential is present. An omitted secret leaves that provider and its tools out of the session. Existing organization secrets can be mapped directly to action inputs if this repository has access to them.

The agent chooses whichever available source can answer its current question. For example, it can search Sourcegraph for a consumer, Jira for competing acceptance criteria, Confluence for a dated decision, Slack for a later reply, or Glean for records across those systems. Jira and Confluence share an Atlassian MCP connection; select the tools and access scopes for the products you want. [Configuration and credentials](../../actions/change-risk-review/README.md)

## Set review priorities

The default review needs only the PR. Supply a plain-English or YAML brief to prioritize a goal, ordered subgoals and ordered evidence scopes. For example, ask “Can someone who saved a report before this change still open it after rollout?” For non-sensitive priorities, pass it inline with `brief`. GitHub may display inline inputs in logs. Use `brief-path` for a file from a trusted checkout. Keep tooling policy and access decisions in the workflow. Source hints in a brief do not grant access to external systems. The agent reports consequential gaps when a source cannot be read. [Brief format](../../plugins/change-risk-review/skills/change-risk-review/references/brief.md)

## Decide whether to model a sequence

The baseline review works without Quint. Enable setup for questions where ordering matters, such as a queued job completing after a retry. The manual switch installs or reuses the approved CLI version and passes availability to the reviewer. A successful setup alone yields no model result.

To report an executed check, run a bounded, maintainer-reviewed model in a separate trusted step, record what source revision and conditions it represents, and pass its result through `model-result-path` using the [model record format](../../actions/change-risk-review/README.md). Keep a counterexample or evaluation error visible. Where practical, replay the sequence against an isolated implementation. A repository using another approved agent can call the [setup action](../../actions/setup-quint/README.md) independently, supply the trusted skill and exact PR revisions, and return the same [report format](../../plugins/change-risk-review/skills/change-risk-review/references/operation.md).
