# Headless Change Risk Review

The action gives Claude the pinned skill, the PR target and approved read-only MCP connections. The agent chooses its searches and follow-up reads. Use a clean ephemeral runner and trusted default-branch settings. On manual dispatch the action checks PR eligibility and revisions before launching the agent.

Map an approved model credential to `anthropic-api-key`. GitHub MCP uses `github-mcp-token` or the job’s resolved `github-token`. Optional providers each use a separate secret. Only grant access to source material that the model provider and PR audience may receive.

## Read both revisions locally

Set `local-snapshots: 'true'` in the trusted workflow to let Claude search the repository and read numbered lines without a remote call for every file. The default is off. Use a fresh Linux runner with Git, Python 3.10 or newer and access to GitHub.com. The existing read-only job token is sufficient. Keep GitHub MCP for the PR description, diff, discussions, history and missing files. Other approved connections remain available. Bundled reviews skip this option.

After checking PR eligibility, [snapshot setup](snapshots.py) fetches only the two requested revisions at depth one. It copies text directly from Git objects into private temporary directories outside Claude’s working directory. No candidate checkout step, project setup, hooks or filters run. The [local reader](local_source.py) ships with the pinned action. It runs over standard input and output with a cleared environment and offers only `read_file` and literal `search` on those trees. It needs no network access, new secrets or package installation. Claude can read project instructions as untrusted text. They do not configure the agent. The snapshots are removed after use and never uploaded as artifacts.

Each tree accepts up to 25,000 regular files of at most 1 MiB each and 128 MiB combined. Links, submodules, binary files, non-UTF-8 text and LFS pointers are omitted. If setup fails or a tree exceeds the budget, the agent can still use remote tools. The report records limitations. The review step prints counts of tool results without a reported error for each revision and GitHub, without paths, queries or source text. These counts describe tool use, not coverage.

## Configure context providers

Pass the trusted JSON object in `mcp-providers` from an Actions variable such as `REVIEW_MCP_PROVIDERS`. Include only endpoints approved for your organization. Supply credentials separately using Actions secrets. Never put credentials, PR-selected endpoints or commands in this JSON. For each entry, choose a credential valid for that specific remote MCP service. A token for a different API or a Slack notification webhook may be unusable here.

| JSON key | Action secret input | Context |
| --- | --- | --- |
| `atlassian` | `atlassian-mcp-credential` | Jira issues and Confluence pages |
| `glean` | `glean-mcp-token` | Indexed records visible to the Glean identity |
| `slack` | `slack-mcp-token` | Conversations visible to the Slack identity |
| `sourcegraph` | `sourcegraph-token` | Indexed repositories and revision-specific file reads |

Example of a trusted `mcp-providers` value:

```json
{
  "atlassian": {"url": "https://mcp.atlassian.com/v2/mcp", "auth": "bearer"},
  "glean": {"url": "https://example-be.glean.com/mcp/default"},
  "slack": {"url": "https://mcp.slack.com/mcp"},
  "sourcegraph": {"url": "https://example.sourcegraphcloud.com/.api/mcp"}
}
```

Use the Glean endpoint issued by your tenant administrator and an MCP-scoped credential. For Slack, use an approved OAuth credential with the required search or history scopes. The Atlassian example expects a bearer credential authorized for its v2 MCP endpoint. Grant Jira and Confluence permissions separately to the identity as needed. Supplying an existing Jira REST credential does not establish that it can authenticate to Atlassian MCP. [Glean MCP authentication](https://docs.glean.com/administration/platform/mcp/about) · [Slack MCP authentication](https://docs.slack.dev/ai/slack-mcp-server/) · [Atlassian service account authentication](https://support.atlassian.com/atlassian-ai-gateway/docs/authenticate-with-a-service-account/)

If the secret for an optional provider is unset or blank, its server and tool permissions are omitted. A supplied secret with no configured endpoint also leaves the provider disabled. An optional `tools` array narrows a connection to named reads, for example `["searchConfluence", "getConfluenceContent"]` for Confluence alone. A nonblank secret enables an authentication attempt; an expired token or restricted identity can still cause a read to fail. The review records consequential gaps and uses other authorized sources when possible. The order of entries gives no provider priority.

An explicit `evidence-bundle-path` selects a bundled review without external tools. That mode uses collected passages and bounded changed-file snapshots. The default live mode lets the agent follow clues through its enabled MCPs. Keep secret inputs out of briefs, reports and logs.

Read the verdict and findings on the PR by adding the [publisher job](../../examples/change-risk-review/pr-review.yml) after the review job. It uses the JSON artifact as input and keeps the review visible after the download expires.

If the agent is unavailable, exceeds its budget or returns an unusable report, the action records an Actions warning and writes an `insufficient_evidence` report with `review_unavailable: true` and no findings. The [publisher's fail-on setting](../publish-change-risk-review/README.md#choose-when-to-fail-the-publisher-check) controls whether review outcomes fail its check. The default is advisory.

## Verify test results and report delivery

Give the reviewer `checks: read` alongside `contents: read` and `pull-requests: read`. If you supply a separate GitHub MCP credential, it also needs permission to [read check runs](https://docs.github.com/en/rest/checks/runs#list-check-runs-for-a-git-reference). Pending checks and inaccessible results are different from a verified pass. The agent can still inspect test assertions if check results are unavailable.

Claude submits a [structured report](report-schema.json). The [SDK](https://code.claude.com/docs/en/agent-sdk/structured-outputs) can correct a format error once in the same session. The action consumes only a successful final structured result, validates the target, verdict and registered citations, and adds the trusted Quint record. A scope mismatch or a stale external citation stops publication. No second investigation runs automatically.

The reviewer logs counts of check lookups and report submissions. When a review is unavailable, the job summary gives a safe reason without printing source text or the rejected report. A green advisory job can still mean no review was posted.

## Brief and Quint inputs

Supply optional plain English or YAML using either `brief` or `brief-path`. Paths resolve in the consumer workspace. Check out only trusted workflow content there before using `brief-path`. Keep source scopes and subgoals ordered. Unavailable external sources become coverage gaps.

**Quint is enabled by default.** After checking the PR, the reviewer uses the [setup implementation](../setup-quint/README.md) to reuse or install `0.32.0` for this job. Supply trusted Node and npm on PATH. Fresh runners without a matching installation may need registry access on every run. To skip both setup and modeling set `use-quint: 'false'`. The standalone skill retains its own consent settings.

Claude can choose one material question about ordering, such as a retry racing cancellation. The bundled [local MCP tool](quint_mcp.py) accepts up to eight Boolean flags, twelve guarded updates with head file and line references, and a forbidden combination. Its only external process is the approved CLI. It generates fixed identifiers and Boolean expressions, runs with a cleared environment in a temporary directory and accepts no programs, file inputs, URLs or command options. It uses the TypeScript simulator with seed 42, up to 64 samples of eight steps and a 15 second timeout. No separate verifier is needed for this simulation.

The trusted tool records the result against the head SHA, separately from Claude’s answer. The supporting report includes the proposed model, source references and any counterexample trace. A source reference records the agent’s interpretation. Confirm the mapping and replay the sequence in isolation where practical. Simulation cannot establish implementation correctness. The PR shows the result without publishing the raw model. An opt-out reports `off`, a failed setup reports `unavailable` and a skipped simulation reports `not_used`. All three allow baseline review.

For a separately managed setup, pass its three outputs as `quint-available`, `quint-version` and `quint-reason`. This skips a second installation even if provisioning failed. Use the same job and preserve the launcher on PATH. A supplied execution record takes precedence over the built-in simulation.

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

### Quint setup time and reuse options

With Quint enabled, setup runs before the reviewer decides whether to simulate. In four hosted runs that installed Quint `0.32.0` from scratch, setup took about 8 to 10 seconds per run. Two timings also included initial PR preparation. Times can vary with the runner and registry.

If 8 to 10 seconds per run is unacceptable for your workflow, or if setup time grows substantially in the future, consider either of these ways to reuse Quint.

- **Preinstall Quint in your runner image.** The action already reuses a matching CLI in a trusted location such as `/usr/local/bin`. A reviewed image can also pin the full dependency tree.
- **Restore a [GitHub Actions cache](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching).** This requires workflow configuration. A trusted workflow can cache the installation by OS, architecture, Node version and exact Quint version. PR jobs can restore it read-only, verify its integrity and add its `bin` directory under `RUNNER_TOOL_CACHE` to `PATH` before review. Include restore time when comparing runs.

The [setup action](../setup-quint/setup.mjs) checks the exact CLI version. Fresh npm installs disable lifecycle scripts but still resolve transitive dependencies at install time. A version check alone cannot verify the integrity of a restored installation.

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
