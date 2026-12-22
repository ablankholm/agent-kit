import assert from 'node:assert/strict';
import test from 'node:test';
import { publish } from '../actions/publish-change-risk-review/publish.mjs';

const repo = 'example/catalog';
const number = 42;
const base = '1'.repeat(40);
const head = '2'.repeat(40);
const defaultBranch = 'main';
const runId = '12345';
const finding = {
  title: 'Saved release disappears',
  status: 'demonstrated',
  user_and_conditions: 'Existing customers after activation',
  observable_outcome: 'Their saved version vanishes',
  resolution_or_check: 'Replay activation with an existing release',
};

function input(verdict = 'material_findings') {
  return {
    schema_version: 1,
    reviewed_scope: { target: repo + '#' + number, base, head },
    verdict,
    findings: verdict === 'material_findings' ? [{ ...finding }] : [],
    coverage_gaps: [],
    inquiries: [],
    quint: { status: 'off', detail: 'Opted out' },
  };
}

function fixture() {
  const endpoint = '/repos/' + repo + '/pulls/' + number;
  const pr = {
    number, state: 'open',
    base: { sha: base, ref: defaultBranch, repo: { full_name: repo } },
    head: { sha: head, repo: { full_name: repo } },
  };
  const pages = [[]];
  const posted = [];
  async function api(path, payload) {
    const request = new URL(path, 'https://api.github.com');
    if (request.pathname === endpoint && !payload) return pr;
    assert.equal(request.pathname, endpoint + '/reviews');
    if (payload) {
      posted.push(payload);
      return { id: 10 };
    }
    return pages[Number(request.searchParams.get('page') || 1) - 1] || [];
  }
  return {
    pr, pages, posted,
    run: (report) => publish({ report, repo, number, defaultBranch, runId, api }),
  };
}

test('advisory review names the affected user, outcome and next check', async () => {
  const f = fixture();
  await f.run(input());
  assert.equal(f.posted.length, 1);
  const review = f.posted[0];
  assert.equal(review.event, 'COMMENT');
  assert.equal(review.commit_id, head);
  for (const field of ['user_and_conditions', 'observable_outcome', 'resolution_or_check']) {
    assert.ok(review.body.includes(finding[field]), field);
  }
});

test('clean and insufficient verdicts are distinguishable and retain coverage gaps', async () => {
  const bodies = [];
  for (const verdict of ['no_material_finding', 'insufficient_evidence']) {
    const f = fixture();
    const report = input(verdict);
    report.coverage_gaps.push('Rollout notes unavailable');
    await f.run(report);
    assert.equal(f.posted.length, 1);
    const { body } = f.posted[0];
    assert.ok(body.includes(report.coverage_gaps[0]));
    bodies.push(body);
  }
  assert.match(bodies[0], /no[_ ]material/i);
  assert.match(bodies[1], /insufficient|not enough/i);
});

test('stale head, changed base, fork, closed PR and retargeted branch cannot post', async () => {
  for (const change of [
    (f) => { f.pr.head.sha = '3'.repeat(40); },
    (f) => { f.pr.base.sha = '4'.repeat(40); },
    (f) => { f.pr.head.repo.full_name = 'fork/catalog'; },
    (f) => { f.pr.state = 'closed'; },
    (f) => { f.pr.base.ref = 'release'; },
  ]) {
    const f = fixture();
    const report = input();
    change(f, report);
    await f.run(report);
    assert.deepEqual(f.posted, []);
  }
});

test('a report for another PR cannot post, even if its commits match', async () => {
  const f = fixture();
  const report = input();
  report.reviewed_scope.target = repo + '#43';
  await assert.rejects(f.run(report), /target/i);
  assert.deepEqual(f.posted, []);
});

test('a retry finds an existing review beyond the first page', async () => {
  const f = fixture();
  await f.run(input());
  const original = f.posted[0];
  f.pages[0] = Array.from({ length: 100 }, () => ({ user: { login: 'reader' }, body: 'Reviewed' }));
  f.pages.push([{ ...original, user: { login: 'github-actions[bot]', type: 'Bot' } }]);
  await f.run(input());
  assert.equal(f.posted.length, 1);
});

test('generated text cannot create a mention, heading, HTML or a clickable link', async () => {
  const f = fixture();
  const report = input();
  report.findings[0].observable_outcome =
    'The entry vanished\n\n# Extra heading\n@everyone <img src=x> [open](https://example.invalid/path)';
  await f.run(report);
  const { body } = f.posted[0];
  assert.ok(body.includes('The entry vanished'));
  // GitHub renders fenced and indented code as literal text.
  const markdown = body.replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '')
    .replace(/^ {4}.*$/gm, '');
  assert.doesNotMatch(markdown, /^# Extra heading\s*$/m);
  assert.doesNotMatch(markdown, /(?<!\\)@everyone|<img\s|(?<!\\)\[open\]\(https:/);
});

test('unresolved upstream fallback reports a gap without attributing findings to a commit', async () => {
  for (const target of [null, repo + '#' + number]) {
    const f = fixture();
    const report = input('insufficient_evidence');
    report.reviewed_scope = { target, base: null, head: null };
    await f.run(report);
    assert.equal(f.posted.length, 1);
    assert.match(f.posted[0].body, /insufficient evidence/i);
    assert.doesNotMatch(f.posted[0].body, /reviewed commit/i);
  }
});

test('a user-authored copy of the marker does not suppress a review', async () => {
  const f = fixture();
  await f.run(input());
  f.pages[0] = [{ body: f.posted[0].body, user: { login: 'reader' } }];
  await f.run(input());
  assert.equal(f.posted.length, 2);
});
