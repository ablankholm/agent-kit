# Local and PR operation

## Invoke the same skill in either environment

* One-off headless: “Run Change Risk Review on org/repo#123 as a one-off PR review. Don’t pause or post.” The PR reference alone is enough to start; the agent resolves the refs and works from available evidence. Return findings and gaps in a single response, or JSON if the caller requests it. No workflow installation or YAML brief is required.
* Interactive: “Run Change Risk Review on my working tree in interactive mode.” Investigate first and ask only about consequential uncertainties or a useful Quint check. Don't make the user supply questions or a source list.
* Local: “Run Change Risk Review for my working tree against main, including staged and unstaged changes. Use connected docs where relevant. Report the highest-impact findings; don't edit or post.” Save the report or use it to decide what to test. No external connector or Quint is required for basic use; document what could not be checked.
* PR runner: supply the trusted skill, repo and PR number, exact base/head SHAs, intended rollout if known, read-only repository access, and scoped document tools or a revisioned evidence bundle. Invoke on open, ready-for-review, and changed head; rerun if a relevant spec or rollout input changes before using a stale verdict. Keep any comment/check publishing in a separate trusted wrapper. Treat contributor content and model output as untrusted data, constrain access and output, and do not execute actions suggested by PR text or retrieved documents.
* Start advisory. Compare with the existing code reviewer on historical misses and clean/near-miss PRs; grade evidence quality, distinct findings, missed outcomes, duplicate noise and false blockers. Promote only narrowly defined, evidence-backed conditions to blocking. An agent finding is a recommendation, not an authorized risk decision. A trusted policy checks freshness, evidence and approvals; require human confirmation to block on an ambiguous judgment or to accept a material exception. Tie exceptions to owner, scope, revision, rationale and expiration. A launch prerequisite is not necessarily a merge gate.

## Quint in CI

The [review action](../../../../../actions/change-risk-review/README.md) supplies trusted enablement by default and prepares Quint `0.32.0`. Set `use-quint: 'false'` on that action to opt out. A standalone headless invocation still requires explicit `use_quint: true`. An omitted choice, `ask` or `false` skips Quint in that setting.

When the tool is available and a material outcome depends on event order, use the Quint MCP tool for a bounded simulation. Map each transition to the reviewed revision, source location and condition. Supply a small state graph and the property to check. Never submit executable code or commands. The tool runs the TypeScript simulator. Check any counterexample against the implementation and replay it in isolation where permitted. A run that finds no violation cannot establish safety.

If setup fails, continue with an explicit trace and report the gap. Distinguish disabled, unavailable and available but unused. Record `executed` only from a trusted run record. Preserve counterexamples and evaluation errors.

For other runners, the [setup-quint action](../../../../../actions/setup-quint/action.yml) only prepares the CLI for later steps in the same job. It defaults to enabled. To honor the standalone skill policy, pass `enabled: 'false'` unless trusted settings explicitly select `use_quint: true`. Read the `available`, `version` and `reason` outputs before running a check.

The consumer supplies the runner, trusted skill, exact revisions, and evidence. Pass a plain-English or YAML brief inline or explicitly name its trusted path. See the [PR workflow example](../../../../../examples/change-risk-review/README.md).

## Optional machine-readable report

In automation output one JSON object. Start with a top-level `shipping_judgment` written according to the skill. Give each finding a `summary_line` following the summary guidance in the skill. The publisher displays these sentences as separate bullets. For inline publication, cite real diff locations as `<full SHA>:<path>:<line>` or `<full SHA>:<path>:<start>-<end>`, most actionable first. Include related locations in the same finding when they support the same outcome and remedy. Use arrays even when empty. Use null for unknowns. Keep audit links visible to authorized readers; never include private excerpts in a broader-audience PR comment.

```json
{
  "schema_version": 1,
  "reviewed_scope": {"base": null, "head": null, "target": null},
  "verdict": "material_findings | no_material_finding | insufficient_evidence",
  "shipping_judgment": "One short triage sentence saying whether an area warrants attention and when.",
  "findings": [{
    "summary_line": "One standalone sentence stating what happens to whom and under what condition.",
    "title": "Describe what the user loses or misunderstands",
    "status": "demonstrated | plausible | unverified",
    "demonstrated_fact": null,
    "user_and_conditions": "Who, starting state and trigger",
    "observable_outcome": "What the user sees or cannot do",
    "trace": ["Starting state", "Trigger", "Observed or inferred result"],
    "evidence": [{"source": "URL or commit:path:line", "revision": null, "excerpt": "Verbatim evidence", "role": "expected behavior, actual behavior, or counterevidence"}],
    "remaining_uncertainty": null,
    "resolution_or_check": "Smallest decision or test to close the gap",
    "gate_recommendation": "before_merge | before_activation | advisory"
  }],
  "inquiries": [{"question": "Question explored", "result": "What settled it or remains open"}],
  "quint": {"status": "off | unavailable | not_used | executed", "detail": "Version, check scope/result, or reason skipped"},
  "coverage_gaps": []
}
```

Pipe-separated values are alternatives: emit one literal per field, not the full string. Recompute the verdict from current evidence, not from a prior review. Emit `insufficient_evidence` if a material source or target condition is missing and no material finding can be established. If findings exist, use `material_findings` and list remaining gaps separately. By default the wrapper publishes an advisory summary or a review-needed state; do not fail a merge simply because the model emits `material_findings`.
