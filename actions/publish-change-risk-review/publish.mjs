import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const verdicts = new Map([
  ['material_findings', 'Material findings'],
  ['no_material_finding', 'No material finding demonstrated'],
  ['insufficient_evidence', 'Insufficient evidence'],
]);

// Keep layout, mentions and links under the publisher's control.
function prose(value, limit = 600) {
  if (typeof value !== 'string') return '';
  const normalized = value.replace(/[\p{Cc}\p{Cf}\s]+/gu, ' ').trim();
  const clipped = normalized.length > limit ? normalized.slice(0, limit - 1) + '…' : normalized;
  let escaped = '';
  for (const c of clipped) {
    const token = /[\p{L}\p{N} ]/u.test(c) ? c : `&#${c.codePointAt(0)};`;
    if (escaped.length + token.length > limit * 2) return escaped + '…';
    escaped += token;
  }
  return escaped;
}

function summary(report) {
  const verdict = verdicts.get(report.verdict);
  if (!verdict || !Array.isArray(report.findings) || !Array.isArray(report.coverage_gaps)
      || (report.verdict === 'material_findings') !== Boolean(report.findings.length)) {
    throw new Error('Invalid report verdict or findings');
  }
  const sections = ['## Change Risk Review', `**${verdict}.**`];
  for (const [index, item] of report.findings.slice(0, 5).entries()) {
    const title = prose(item.title, 150);
    const outcome = prose(item.observable_outcome);
    if (!title || !outcome) throw new Error('Finding is missing its title or outcome');
    const status = prose(item.status, 24);
    const lines = [`### ${index + 1}. ${title}`, status && `**Status:** ${status}`];
    for (const [label, value] of [
      ['Who is affected', item.user_and_conditions], ['Outcome', item.observable_outcome],
      ['Evidence', item.demonstrated_fact], ['Open question', item.remaining_uncertainty],
      ['Recommended check', item.resolution_or_check], ['When', item.gate_recommendation?.replaceAll('_', ' ')],
    ]) {
      if (prose(value)) lines.push(`**${label}:** ${prose(value)}`);
    }
    sections.push(lines.filter(Boolean).join('\n\n'));
  }
  const gaps = report.coverage_gaps.slice(0, 3).map(s => prose(s, 300)).filter(Boolean);
  if (gaps.length) sections.push('**Coverage gaps**\n' + gaps.map(s => `- ${s}`).join('\n'));
  if (report.quint?.status === 'executed') {
    sections.push(`**Quint:** ${prose(report.quint.result, 64)}. ${prose(report.quint.detail)}`);
  }
  return sections.join('\n\n');
}

export async function publish({ report, repo, number, defaultBranch, runId, api }) {
  if (!/^[1-9]\d*$/.test(String(number)) || !/^[1-9]\d*$/.test(String(runId))) {
    throw new Error('Invalid workflow target');
  }
  const endpoint = `repos/${repo}/pulls/${number}`;
  const pr = await api(endpoint);
  if (pr.state !== 'open' || pr.head.repo?.full_name !== repo ||
      pr.base.repo?.full_name !== repo || pr.base.ref !== defaultBranch) return;
  const scoped = report.reviewed_scope;
  if (report.schema_version !== 1 || !scoped) throw new Error('Unsupported review report');
  const target = `${repo}#${number}`;
  const unresolved = report.verdict === 'insufficient_evidence' &&
    (scoped.target === null || scoped.target === target) && scoped.head === null && scoped.base === null;
  if (!unresolved && scoped.target !== target) throw new Error('Report target mismatch');
  if (!unresolved && (scoped.head !== pr.head.sha || scoped.base !== pr.base.sha)) return;

  const marker = `<!-- change-risk-review:run-${runId} -->`;
  for (let page = 1; ; page++) {
    const reviews = await api(`${endpoint}/reviews?per_page=100&page=${page}`);
    if (reviews.some(r => r.user?.login === 'github-actions[bot]' && r.body?.endsWith(marker))) return;
    if (reviews.length < 100) break;
  }

  const text = unresolved
    ? '## Change Risk Review\n\n**Insufficient evidence.** The reviewer could not read the target or its comparison. Verify read access and rerun the review.'
    : summary(report);
  const footer = unresolved ? 'No revision was verified.' : `Reviewed commit \`${pr.head.sha.slice(0, 12)}\`.`;
  const body = `${text}\n\n${footer} [Workflow run and supporting report](https://github.com/${repo}/actions/runs/${runId})\n\n${marker}`;
  if (body.length > 65000) throw new Error('Review exceeds GitHub size limit');
  await api(`${endpoint}/reviews`, { body, event: 'COMMENT', commit_id: pr.head.sha });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = JSON.parse(readFileSync(join(process.env.RUNNER_TEMP, 'review-report', 'report.json'), 'utf8'));
  await publish({
    report, repo: process.env.GITHUB_REPOSITORY, number: process.env.PR_NUMBER,
    defaultBranch: process.env.DEFAULT_BRANCH, runId: process.env.GITHUB_RUN_ID,
    api(endpoint, payload) {
      const args = ['api', endpoint];
      if (payload) args.push('--method', 'POST', '--input', '-');
      return JSON.parse(execFileSync('gh', args, {
        input: payload ? JSON.stringify(payload) : undefined, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
        stdio: ['pipe', 'pipe', 'ignore'],
      }));
    },
  });
}
