# Collect Atlassian evidence

Use this optional action from a trusted workflow, immediately before the Change Risk Review action in the same job. Pass its `bundle-path` output as `evidence-bundle-path`. The file is bound to the same-repository PR number and exact base and head commits. Checkout and candidate execution are unnecessary.

The workflow owner sets these inputs on the trusted ref:

| Inputs | Meaning |
| --- | --- |
| `site-url`, optional `cloud-id` | Approved HTTPS tenant origin such as `https://example.atlassian.net`. Set the tenant UUID for scoped API tokens using the Atlassian gateway. |
| `jira-user`, `jira-token`, `confluence-user`, `confluence-token` | Dedicated read accounts. Supply the matching email and API token separately for each service. Use secret references for credentials. Grant Jira access only to approved projects and boards and Confluence access only to approved spaces and pages. |
| `jira-projects`, `jira-board-ids`, `confluence-space-ids` | Comma-separated project keys, numeric board IDs and numeric space IDs. |
| `search-terms` | One feature name, previous name or phrase per line. Choose terms that also identify prior decisions and unlinked tickets. |
| `pr-number`, `github-token` | Same-repository PR number and read-only PR access. The job token is the default. |

The collector reads PR-linked issue descriptions, statuses, update dates, parents and linked issues in allowed projects. It separately pages through the accessible board and backlog within the approved projects, comparing summaries and descriptions locally against the configured terms. An issue requires no backlink to match. Closed, old and unlinked items retain their status, release identifiers and source date. Direct observations carry a tenant-specific canonical URL, observation time and available source update time. The action searches each configured Confluence space for the terms and for tenant page links discovered in the PR or ticket text, then fetches matching pages with versioned storage content. Only GET requests go to the fixed service endpoints. Redirects are rejected. [Jira board API](https://developer.atlassian.com/cloud/jira/software/rest/api-group-board/) · [Confluence search](https://developer.atlassian.com/cloud/confluence/rest/v1/api-group-search/) · [Confluence pages](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/)

Scope records show visible issue and match counts. Missing permissions may appear as empty pages. Limits include 20 pages of 50 issues per board or backlog, four pages per Confluence query, 30 retained sources and 100,000 bytes per bundle. Gaps identify truncation and failures. The reviewer still receives accessible evidence when one service is unavailable. A clean search cannot establish that an unseen decision or ticket does not exist.

**Audience.** Ticket IDs, titles, page links, update dates, scope names and passages can all disclose restricted information. Grant provider access only for approved material. The collector emits a private file path, and the runner-local file has owner-only permissions. Keep the file, prompt and execution log out of artifacts, PRs and step summaries. A report derived from this bundle needs its own audience decision before upload or publication. GitHub repository visibility alone does not establish matching Jira or Confluence access.
