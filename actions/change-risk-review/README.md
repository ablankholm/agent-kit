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

## Supply external evidence

A trusted collector can pass `evidence-bundle-path` to a JSON file under `RUNNER_TEMP`. Bind it to the exact repository, PR, base and head. Limit it to 100,000 bytes, 100 sources, 100 gap entries and 100 optional `scope_status` entries. Use the latter for search scope, counts and pagination status. Use short unique alphanumeric IDs (periods, underscores and hyphens are allowed after the first character). Each source needs a revision or as-of date, applicable scope and passage. Optional `type`, `title` and `status` help explain provenance. The reviewer cites the ID and revision. Keep the ID-to-original-source mapping in the authorized collector.

```json
{
  "schema_version": 1,
  "reviewed_scope": {"base": "<base SHA>", "head": "<head SHA>", "target": "example/catalog#42"},
  "sources": [
    {"id": "E1", "type": "ticket", "revision": "2026-01-15", "scope": "Existing catalog releases", "status": "Approved", "text": "Existing releases stay visible after activation."}
  ],
  "coverage_gaps": ["The board scan ended at its configured result limit."]
}
```

Use read-only connectors in the collector. Look up linked work and separately search relevant board and backlog issues by feature and user journey, including older tickets. Include contrary decisions, amendments and scope exceptions. Record failed lookups and truncated searches. The action reads only the supplied bundle. Every passage, title and gap must be safe to send to the configured provider and disclose to the audience of the report and any PR review. Source IDs help with attribution and do not redact sensitive content.

### Reconcile multiple providers

Assign the same `canonical_id` when two providers return the same native record. Use a tenant-qualified native identifier or canonical URL. A Slack message is identified by its workspace, conversation and message timestamp. Record a reply under its own message identity. Leave identity absent when the source cannot be matched. Matching titles or similar wording alone cannot establish identity.

Each observation may supply `provider` (for example `glean`, `atlassian` or `slack`), `observed_at` (retrieval), `indexed_at` (indexing), `updated_at` (native update) and `reply_coverage` (which replies were actually read). Use timestamps with a timezone and omit unknown values. `scope_status` describes what each provider searched. Record missing permission, partial pagination or unavailable thread replies in `coverage_gaps`.

The reviewer consolidates exact copies with matching identity, revision, native update, passage, scope, title, type and status. It keeps all retrieval IDs, times and reply coverage. Different revisions or passages remain available side by side. If only Glean observations exist for a record, the report records that its live original was unverified. A newer fetch or index timestamp alone cannot settle a conflict about approved behavior.
