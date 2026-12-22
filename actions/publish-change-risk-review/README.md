# Publish a Change Risk Review

The publisher adds an advisory review to the PR’s Conversation tab. Reviewers can read the verdict, affected users, observable outcomes, recommended checks and evidence gaps there. A link leads to the workflow run for the supporting JSON. Each review identifies the commit it covers.

Use the [example workflow](../../examples/change-risk-review/pr-review.yml) to run the publisher in a separate job after the read-only reviewer. Give only the publishing job `pull-requests: write`. Use a clean Linux runner with Node.js and GitHub CLI. The publisher uses the job’s GitHub token and needs no provider key or checkout.

Upload the trusted reviewer’s `report.json` as the `change-risk-review` artifact in the same workflow run, or pass a matching `artifact-name`. Set the supporting report’s retention on the upload step. Keep the brief and evidence suitable for everyone who can read the PR.

For a manual dispatch on the default branch, pass the selected `pr-number`. For `pull_request_target`, the publisher takes the number from the event. It checks the repository, PR state, branches and reviewed revisions before posting. A rerun that already posted a review skips the duplicate. Separate workflow runs can publish fresh assessments.
