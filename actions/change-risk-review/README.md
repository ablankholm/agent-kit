# Headless Change Risk Review

Run this action from a trusted default-branch workflow on `pull_request_target`, or dispatch the workflow on that branch with `pr-number`. It accepts same-repository PRs targeting the default branch. Filter forks at the job level before allocating a runner. Pin this action by full commit SHA.

Use an ephemeral, clean Linux runner with Python 3, GitHub CLI, outbound GitHub and Anthropic access, and the standard GitHub Actions tools. Grant the job only `contents: read` and `pull-requests: read`. Pass a consumer-owned Anthropic key as `anthropic-api-key`. The optional `github-token` defaults to the job token. The action fetches a bounded PR description and up to 16 changed files at their exact base and head revisions, with a 100,000-byte combined file-content budget. It sends this evidence and the brief to Anthropic. Use only where disclosure to that provider is approved. It records omissions in the report.

Claude receives trusted skill instructions from the action package and the evidence as data. It runs once in a fresh temporary directory with tools disabled. Keep runner settings under trusted control and disable debug logging. Use a fresh job without earlier candidate execution or credential-bearing local configuration. The action writes an advisory JSON file and exposes its absolute path as `report-path`. Limit access to the report to readers authorized for all included evidence. For a private brief, use a trusted file and the `brief-path` input, since GitHub may display inline `with` values in workflow logs. Upload only the report, never the working directory or Claude's execution file.

Read the verdict and findings on the PR by adding the [publisher job](../../examples/change-risk-review/pr-review.yml) after the review job. It uses the JSON artifact as input and keeps the review visible after the download expires.

## Brief and Quint inputs

Supply optional plain English or YAML using either `brief` or `brief-path`. Paths resolve in the consumer workspace. Check out only trusted workflow content there before using `brief-path`. Keep source scopes and subgoals ordered. Unavailable external sources become coverage gaps.

Pass the setup action's three outputs as `quint-available`, `quint-version`, and `quint-reason`. A successful setup with no recorded execution reports `not_used`. The default reports `off`.

A caller that runs a bounded model separately can supply `model-result-path`, a trusted JSON file under the runner's temporary directory. Generate it only from an approved harness that records the actual command, scope, result and implementation mapping. Source data from a PR can inform the harness, while PR files and agent prose cannot supply this record. Set the literal head SHA from the reviewed event or API response. The action checks that revision and preserves the recorded result in the final report. The caller must verify the mapping and record any isolated replay or remaining implementation uncertainty.

```json
{
  "status": "executed",
  "head": "<exact 40-character PR head SHA>",
  "result": "counterexample",
  "command": "quint run release.qnt --backend=typescript --invariant=compatible --max-steps=1 --max-samples=1 --seed=42",
  "bounds": "One step, one sample, seed 42. Simulation.",
  "source_mapping": "catalog.py:18 at the recorded head maps activation to the visibility transition.",
  "detail": "Example record. The simulation lost visibility after activation. Implementation replay is pending."
}
```

Use one result literal from `counterexample`, `no_violation` or `evaluation_failed`. The latter covers a model evaluation that ran and failed. Successful setup and an available backend are separate prerequisites. Keep commands free of secrets. A model-only finding still requires source mapping and, where practical, isolated replay before attributing it to the implementation.
