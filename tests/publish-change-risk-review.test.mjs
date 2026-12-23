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
  evidence: [{ source: head + ':catalog.py:11', revision: head, excerpt: 'return []', role: 'actual behavior' }],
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
  const files = [{
    filename: 'catalog.py', status: 'modified',
    patch: '@@ -10,2 +10,2 @@\n def listing():\n-    return saved\n+    return []',
  }];
  const posted = [];
  async function api(path, payload) {
    const request = new URL(path, 'https://api.github.com');
    if (request.pathname === endpoint && !payload) return pr;
    if (request.pathname === '/repos/' + repo + '/compare/' + base + '...' + head) {
      assert.equal(payload, undefined);
      assert.equal(request.searchParams.get('per_page'), '1');
      return { files, merge_base_commit: { sha: base } };
    }
    assert.equal(request.pathname, endpoint + '/reviews');
    if (payload) {
      posted.push(payload);
      return { id: 10 };
    }
    return pages[Number(request.searchParams.get('page') || 1) - 1] || [];
  }
  return {
    pr, pages, files, posted,
    run: (report, sourceLinks, failOn) => publish({ report, repo, number, defaultBranch, runId, api, sourceLinks, failOn }),
  };
}

test('show the actual model outcome in the parent review without copying raw trace data', async () => {
  for (const [result, label] of [['counterexample', 'Counterexample found'],
    ['no_violation', 'No violation found within bounds'], ['evaluation_failed', 'Evaluation failed']]) {
    const f = fixture();
    const report = input();
    report.quint = { status: 'executed', result, detail: 'Simulation only.', trace: ['private-model-state'] };
    await f.run(report);
    assert.ok(f.posted[0].body.includes(label));
    assert.ok(!f.posted[0].body.includes('private-model-state'));
    assert.equal(f.posted[0].event, 'COMMENT');
  }
});

test('only trusted policy can fail the check, and only after the comment review', async () => {
  for (const mode of ['never', 'findings', 'unavailable', 'findings-or-unavailable']) {
    const f = fixture();
    const report = input();
    report.failOn = 'never';
    const run = () => f.run(report, {}, mode);
    const verify = async () => {
      if (mode === 'findings' || mode === 'findings-or-unavailable') {
        await assert.rejects(run(), /material findings/);
      } else {
        await run();
      }
    };
    await verify();
    assert.equal(f.posted[0].event, 'COMMENT');
    f.pages[0].push({ ...f.posted[0], user: { login: 'github-actions[bot]' } });
    await verify();
    assert.equal(f.posted.length, 1);
    await fixture().run(input('no_material_finding'), {}, mode);
  }
});

test('an outage never creates a thread and fails only on explicit opt-in', async () => {
  const f = fixture();
  const report = { ...input('insufficient_evidence'), review_unavailable: true };
  await f.run(report);
  await f.run(report, {}, 'findings');
  for (const mode of ['unavailable', 'findings-or-unavailable']) {
    await assert.rejects(f.run(report, {}, mode), /could not reach a verdict/);
  }
  await assert.rejects(f.run(report, {}, 'typo'), /Invalid fail-on/);
  assert.deepEqual(f.posted, []);
});

test('an outdated finding cannot trip a findings check', async () => {
  const f = fixture();
  f.pr.head.sha = '4'.repeat(40);
  await f.run(input(), {}, 'findings');
  assert.deepEqual(f.posted, []);
});

test('one advisory review has a compact overview and line comments for anchored findings', async () => {
  const f = fixture();
  const report = input();
  const second = {
    ...finding, title: 'Preview refresh hides releases',
    status: 'plausible',
    remaining_uncertainty: 'Only exposed when preview refresh is enabled',
    resolution_or_check: 'Activate refresh for one saved preview',
    evidence: [{ source: head + ':catalog.py:21', revision: head, excerpt: 'refresh()', role: 'actual behavior' }],
  };
  f.files[0].patch += '\n@@ -20,1 +20,2 @@\n def preview():\n+    refresh()';
  report.findings.push(second);
  await f.run(report);
  assert.equal(f.posted.length, 1);
  const [review] = f.posted;
  assert.equal(review.event, 'COMMENT');
  assert.equal(review.commit_id, head);
  assert.ok(review.body.includes("\n- " + second.title));
  assert.ok(review.body.includes(finding.title));
  assert.ok(!review.body.includes(second.resolution_or_check));
  assert.equal(review.comments.length, 2);
  for (const [index, line] of [11, 21].entries()) {
    const comment = review.comments.find(c => c.line === line);
    assert.ok(comment);
    assert.equal(comment.path, 'catalog.py');
    assert.equal(comment.side, 'RIGHT');
    assert.ok(comment.body.includes(report.findings[index].title));
    assert.ok(comment.body.includes(report.findings[index].resolution_or_check));
  }
  assert.ok(review.comments.find(c => c.line === 21).body.includes(second.remaining_uncertainty));
  assert.doesNotMatch(JSON.stringify(review), /plausible/i);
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
  const [review] = f.posted;
  const body = [review.body, ...review.comments.map(c => c.body)].join('\n');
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

test('findings with no usable changed line remain short actionable bullets', async () => {
  const f = fixture();
  const report = input();
  const cases = [
    ['Context line only', head + ':catalog.py:10'],
    ['Outside the patch', head + ':catalog.py:44'],
    ['No repository citation', 'https://docs.example.invalid/decision'],
    ['Stale source revision', '3'.repeat(40) + ':catalog.py:11'],
    ['Unavailable patch', head + ':binary.bin:1'],
  ];
  f.files.push({ filename: 'binary.bin', status: 'modified' });
  report.findings = cases.map(([title, source], index) => ({
    ...finding, title, evidence: [{ source, revision: source.slice(0, 40) }],
    resolution_or_check: 'Check condition ' + index,
    demonstrated_fact: 'Extensive supplemental context '.repeat(25),
  }));
  await f.run(report);
  assert.equal(f.posted.length, 1);
  const [review] = f.posted;
  assert.deepEqual(review.comments ?? [], []);
  for (const item of report.findings) {
    const lines = review.body.split('\n');
    assert.ok(lines.some(l => /^[-*] /.test(l) && l.includes(item.title)), item.title);
    assert.ok(review.body.includes(item.resolution_or_check));
  }
  assert.doesNotMatch(review.body, /Extensive supplemental context/);
});

test('a standalone user outcome appears in the conversation summary', async () => {
  const f = fixture();
  const report = input();
  report.shipping_judgment = 'Upgrade compatibility deserves a look before rollout.';
  report.findings[0].summary_line = 'Customers could lose access to saved releases after activation';
  await f.run(report);
  const [review] = f.posted;
  assert.match(review.body, /Change Risk Review\n\nUpgrade compatibility deserves a look before rollout&#46;\n\n- Customers/);
  assert.ok(review.body.includes(report.findings[0].summary_line));
  assert.doesNotMatch(review.body, /material finding/i);
});

test('each finding only links sources approved independently for the PR audience', async () => {
  const f = fixture();
  const report = input();
  report.findings[0].evidence = [...finding.evidence, { source: 'external:TEST-42' }, { source: 'external:PRIVATE' }];
  const links = { 'external:TEST-42': 'https://tickets.example.com/browse/TEST-42' };
  await f.run(report, links);
  assert.match(f.posted[0].comments[0].body, /Sources: .*tickets\.example\.com/);
  assert.doesNotMatch(f.posted[0].comments[0].body, /PRIVATE/);
  report.findings[0].evidence = [{ source: 'external:TEST-42' }];
  await f.run(report, links);
  assert.match(f.posted[1].body, /Sources: .*tickets\.example\.com/);
  await f.run(report, { 'external:TEST-42': 'https://user:password@example.com/' });
  assert.doesNotMatch(f.posted[2].body, /password/);
});
