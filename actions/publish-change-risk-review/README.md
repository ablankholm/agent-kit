# Publish a Change Risk Review

The Conversation tab opens with one sentence saying whether an area warrants attention and when, followed by one bullet per material finding. Each bullet states who experiences the change and when. Each actionable finding with a verified changed line gets its own native review thread. Reply to it, ask for a change or resolve it independently. One concern can span a range of lines. If another location shows the same issue, the thread links to that location. Findings without a verified line stay as brief entries in the overview.

Comments explain the observed behavior, the user impact under the relevant conditions and the next check. The JSON retains the evidence classification and full rationale. Clean and inconclusive reviews distinguish the verdict and show material coverage gaps.

Use the [example workflow](../../examples/change-risk-review/pr-review.yml) to run the publisher in a separate job after the read-only reviewer. Give only the publishing job `pull-requests: write`. Use a clean Linux runner with Node.js and GitHub CLI. The publisher uses the job’s GitHub token and needs no provider key or checkout.

## Choose when to fail the publisher check

Set `fail-on` in the publisher's trusted `with` block. It defaults to `never`. Reviews use GitHub's **Comment** event in every mode. If the repository requires conversation resolution, use **Resolve conversation** on each addressed thread.

| Input | When the publisher check fails |
| --- | --- |
| `never` | Review findings and availability issues stay advisory. |
| `findings` | A current report has material findings. |
| `unavailable` | The reviewer could not complete a review, evidence was insufficient, or the reviewed revisions are stale. |
| `findings-or-unavailable` | Either condition above applies. |

An eligible review is posted before the check evaluates the verdict. If the agent runs out of turns, loses provider access or produces an unusable response, see the warning in the Actions summary. No threads are created for that outage.

Repository owners decide whether to make the publisher job a required check. Resolving a conversation clears that thread only. A failed required check needs a successful new run. Invalid configuration, runner failures and delivery errors can still fail the workflow independently of this policy.

Upload the trusted reviewer’s `report.json` as the `change-risk-review` artifact in the same workflow run, or pass a matching `artifact-name`. Set the supporting report’s retention on the upload step. Keep the brief and evidence suitable for everyone who can read the PR.

For a manual dispatch on the default branch, pass the selected `pr-number`. For `pull_request_target`, the publisher takes the number from the event. It checks the repository, PR state, branches and reviewed revisions before posting. A rerun that already posted a review skips the duplicate. Separate workflow runs can publish fresh assessments.

To link an external decision on a finding, set `approved-source-links` in trusted workflow configuration. For example, use `'{"external:TEST-42":"https://tickets.example.com/browse/TEST-42"}'`. The publisher matches each finding’s evidence IDs against this map. Only include records whose existence and URLs may be disclosed to everyone who can read the PR. Raw external material and generated report prose also require an appropriate audience before publication.
