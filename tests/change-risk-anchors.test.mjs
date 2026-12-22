import test from 'node:test';
import assert from 'node:assert/strict';
import { anchorFor, anchorsFor } from '../actions/publish-change-risk-review/anchors.mjs';

const scope = {base: 'a'.repeat(40), head: 'b'.repeat(40), leftRevision: 'a'.repeat(40)};
const file = {filename: 'new.js', previous_filename: 'old.js', status: 'renamed',
  patch: '@@ -2,2 +2,3 @@ f\n same\n-old\n+first\n+second\n@@ -10 +11 @@\n-old\n+new\n\\ No newline at end of file'};
const cite = (revision, where) => ({revision, source: revision + ':' + where});
const locate = (evidence, files = [file], refs = scope) => anchorFor({evidence}, files, refs);

test('finds the first cited changed line and uses the PR file path for a renamed deletion', () => {
  assert.deepEqual(locate([cite(scope.head, 'new.js:2-4')]), {path:'new.js', side:'RIGHT', line:4, start_line:3, start_side:'RIGHT'});
  assert.deepEqual(locate([cite(scope.base, 'old.js:10')]), {path:'new.js', side:'LEFT', line:10});
  assert.equal(locate([cite(scope.base, 'new.js:10')]), null);
});

test('handles added and deleted files and skips unusable evidence', () => {
  const removed = {filename:'gone', status:'removed', patch:'@@ -1 +0,0 @@\n-goodbye'};
  assert.deepEqual(locate([{}, cite(scope.base, 'gone:1')], [removed]), {path:'gone', side:'LEFT', line:1});
  const added = {filename:'hello', status:'added', patch:'@@ -0,0 +1 @@\n+hello'};
  assert.deepEqual(locate([cite(scope.head, 'hello:1')], [added]), {path:'hello', side:'RIGHT', line:1});
});

test('rejects ambiguous, context-only, mismatched, malformed or missing locations', () => {
  for (const where of ['new.js:2', 'new.js:999', 'new.js:4-3', 'new.js:3\n', 'new.js:3-']) {
    assert.equal(locate([cite(scope.head, where)]), null);
  }
  const evidence = [cite(scope.head, 'new.js:3')];
  assert.equal(locate(evidence, [file,file]), null);
  assert.equal(locate([{...evidence[0],revision:scope.base}]), null);
  assert.equal(locate([cite(scope.base, 'old.js:3')], [file], {...scope,leftRevision:null}), null);
  for (const patch of [undefined, '@@ BAD @@\n+wrong', file.patch + '\n+overflow', '@@ -3 +3,2 @@\n-a\n+b']) {
    assert.equal(locate(evidence, [{...file,patch}]), null);
  }
});

test('keeps distinct citations and hunk ranges without duplicate threads', () => {
  const evidence = [cite(scope.head, 'new.js:2-11'), cite(scope.head, 'new.js:4'), cite(scope.base, 'old.js:10')];
  assert.deepEqual(anchorsFor({evidence}, [file], scope), [
    {path:'new.js', line:4, side:'RIGHT', start_line:3, start_side:'RIGHT'},
    {path:'new.js', line:11, side:'RIGHT'},
    {path:'new.js', line:10, side:'LEFT'},
  ]);
  assert.equal(locate([cite(scope.base, 'old.js:3')], [file], {base:scope.base,head:scope.head}), null);
});

test('a repository-qualified citation anchors only on the reviewed repository', () => {
  const refs = {...scope, target:'example/service#7'};
  const evidence = cite(scope.head, 'new.js:3');
  const qualified = repo => [{...evidence, source:repo + '@' + evidence.source}];
  assert.equal(locate(qualified('example/service'), [file], refs).line, 3);
  assert.equal(locate(qualified('example/caller'), [file], refs), null);
});
