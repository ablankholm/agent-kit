import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { anchorsFor } from './anchors.mjs';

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

function sentence(value, limit = 280) {
  if (typeof value !== 'string') return '';
  const segment = new Intl.Segmenter('en', { granularity: 'sentence' }).segment(value).containing(0);
  return prose(segment?.segment, limit);
}

function sourceLink(repo, scope, files, anchor) {
  const file = files.find(f => f.filename === anchor.path);
  const left = anchor.side === 'LEFT';
  const path = left && file?.previous_filename ? file.previous_filename : anchor.path;
  const revision = left ? scope.base : scope.head;
  const urlPath = path.split('/').map(part => encodeURIComponent(part)
    .replace(/[()]/g, c => '%' + c.charCodeAt(0).toString(16))).join('/');
  const range = anchor.start_line ? `L${anchor.start_line}-L${anchor.line}` : `L${anchor.line}`;
  return `[${prose(path, 160)} ${range}](https://github.com/${repo}/blob/${revision}/${urlPath}#${range})`;
}

// This map comes from trusted workflow configuration, separately from the report.
function approvedSources(item, sourceLinks) {
  const links = new Set();
  for (const evidence of Array.isArray(item.evidence) ? item.evidence : []) {
    const key = evidence?.source;
    if (typeof key !== 'string' || !/^external:[A-Za-z0-9_.:-]{1,120}$/.test(key)) continue;
    if (!sourceLinks || !Object.hasOwn(sourceLinks, key)) continue;
    const raw = sourceLinks[key];
    if (typeof raw !== 'string' || raw.length > 2048) continue;
    let url;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.search) continue;
    const href = url.href.replace(/[()<>]/g, c => '%' + c.charCodeAt(0).toString(16));
    links.add(`[${prose(key.slice(9), 120)}](${href})`);
    if (links.size === 4) break;
  }
  return [...links];
}

function buildReview(report, repo, files, scope, sourceLinks) {
  const verdict = verdicts.get(report.verdict);
  if (!verdict || !Array.isArray(report.findings) || report.findings.length > 5 ||
      !Array.isArray(report.coverage_gaps) ||
      (report.verdict === 'material_findings') !== Boolean(report.findings.length)) {
    throw new Error('Invalid report verdict or findings');
  }
  const count = report.findings.length;
  const sections = ['## Change Risk Review'];
  if (report.shipping_judgment) sections.push(prose(report.shipping_judgment, 280));
  const comments = [];
  if (!count) {
    if (!report.shipping_judgment) sections.push(`**${verdict}.**`);
    const gaps = report.coverage_gaps.slice(0, 2).map(gap => sentence(gap)).filter(Boolean);
    if (gaps.length) sections.push('**Coverage gaps**\n\n' + gaps.map(g => '- ' + g).join('\n'));
  }
  for (const item of report.findings) {
    const title = prose(item.title, 150);
    const outcome = sentence(item.observable_outcome);
    const action = sentence(item.resolution_or_check);
    if (!title || !outcome || !action) throw new Error('Finding needs a title, outcome and next check');
    const next = `**Possible check:** ${action}`;
    const [primary, ...related] = anchorsFor(item, files, scope);
    const open = sentence(item.remaining_uncertainty);
    const sources = approvedSources(item, sourceLinks);
    const citations = sources.length ? '\n\nSources: ' + sources.join(' · ') : '';
    if (!primary) {
      sections.push(`- **${title}** ${outcome} ${open && item.status !== 'demonstrated' ? open + ' ' : ''}${next}${citations}`);
      continue;
    }
    sections.push('- ' + sentence(item.summary_line || item.title, 220));
    const paragraphs = [`**${title}**`, outcome];
    const fact = sentence(item.demonstrated_fact);
    if (fact && fact !== outcome) paragraphs.push(fact);
    if (open && item.status !== 'demonstrated') paragraphs.push(`**To confirm:** ${open}`);
    paragraphs.push(next);
    const links = related.slice(0, 4).map(a => sourceLink(repo, scope, files, a));
    const body = paragraphs.join(' ') + (links.length ? '\n\nAlso see ' + links.join(' · ') : '') + citations;
    comments.push({ ...primary, body });
  }
  if (report.quint?.status === 'executed') {
    const label = new Map([
      ['counterexample', 'Counterexample found'],
      ['no_violation', 'No violation found within bounds'],
      ['evaluation_failed', 'Evaluation failed'],
    ]).get(report.quint.result);
    if (!label) throw new Error('Invalid model result');
    sections.push('**Quint: ' + label + '.** ' + sentence(report.quint.detail));
  }
  return { text: sections.join('\n\n'), comments };
}

// Only the trusted caller selects the job outcome. All posted reviews use COMMENT.
export async function publish({ failOn = 'never', ...options }) {
  if (!['never', 'findings', 'unavailable', 'findings-or-unavailable'].includes(failOn)) {
    throw new Error('Invalid fail-on setting');
  }
  const verdict = await postReview(options);
  if (verdict === 'material_findings' && ['findings', 'findings-or-unavailable'].includes(failOn)) {
    throw new Error('Change Risk Review reported material findings. See the review on the PR.');
  }
  if (verdict === 'insufficient_evidence' && ['unavailable', 'findings-or-unavailable'].includes(failOn)) {
    throw new Error('Change Risk Review could not reach a verdict. See the workflow summary.');
  }
}

async function postReview({ report, repo, number, defaultBranch, runId, api, sourceLinks = {} }) {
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
  if (!unresolved && (scoped.head !== pr.head.sha || scoped.base !== pr.base.sha)) {
    console.warn('::warning::The PR revisions changed. Skipping the stale review.');
    return 'insufficient_evidence';
  }
  if (report.review_unavailable === true && report.verdict === 'insufficient_evidence') {
    console.warn('::warning::No review was submitted. See the reviewer job summary.');
    return report.verdict;
  }

  const marker = `<!-- change-risk-review:run-${runId} -->`;
  for (let page = 1; ; page++) {
    const reviews = await api(`${endpoint}/reviews?per_page=100&page=${page}`);
    if (reviews.some(r => r.user?.login === 'github-actions[bot]' && r.body?.endsWith(marker))) {
      return report.verdict;
    }
    if (reviews.length < 100) break;
  }

  // GitHub's immutable comparison uses the PR merge base for the left-hand diff.
  const comparison = !unresolved && report.findings?.length
    ? await api(`repos/${repo}/compare/${scoped.base}...${scoped.head}?per_page=1`) : {};
  const { text, comments } = unresolved
    ? { text: '## Change Risk Review\n\n**Insufficient evidence.** Verify PR read access and rerun the review.', comments: [] }
    : buildReview(report, repo, comparison.files || [], { ...scoped, leftRevision: comparison.merge_base_commit?.sha }, sourceLinks);
  const footer = unresolved ? 'No revision was verified.' : `Reviewed commit \`${pr.head.sha.slice(0, 12)}\`.`;
  const body = `${text}\n\n${footer} [Workflow run and supporting report](https://github.com/${repo}/actions/runs/${runId})\n\n${marker}`;
  if (body.length > 65000) throw new Error('Review exceeds GitHub size limit');
  await api(`${endpoint}/reviews`, { body, event: 'COMMENT', commit_id: pr.head.sha, ...(comments.length ? { comments } : {}) });
  return report.verdict;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const report = JSON.parse(readFileSync(join(process.env.RUNNER_TEMP, 'review-report', 'report.json'), 'utf8'));
  await publish({
    failOn: process.env.REVIEW_FAIL_ON,
    sourceLinks: JSON.parse(process.env.APPROVED_SOURCE_LINKS || '{}'),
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
