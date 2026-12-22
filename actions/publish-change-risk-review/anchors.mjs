// Return a changed line only after validating every hunk in this file's patch.
function changedRanges(patch, side, first, last) {
  if (typeof patch !== 'string' || !patch) return null;
  const lines = patch.split('\n');
  if (lines.at(-1) === '') lines.pop();

  let oldLine, newLine, oldEnd, newEnd;
  const ranges = [];
  let run;
  let previousWasContent = false;
  for (const text of lines) {
    if (text.startsWith('@@')) {
      if (oldLine !== oldEnd || newLine !== newEnd) return null;
      const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(?: .*)?$/.exec(text);
      if (!header) return null;
      const oldStart = Number(header[1]), oldCount = Number(header[2] ?? 1);
      const newStart = Number(header[3]), newCount = Number(header[4] ?? 1);
      if ((!oldStart && oldCount) || (!newStart && newCount) || (!oldCount && !newCount)) return null;
      // A zero-length range starts immediately after the given line.
      oldLine = oldStart + (oldCount === 0 ? 1 : 0);
      newLine = newStart + (newCount === 0 ? 1 : 0);
      if (oldLine < oldEnd || newLine < newEnd) return null;
      oldEnd = oldLine + oldCount;
      newEnd = newLine + newCount;
      if (!Number.isSafeInteger(oldEnd) || !Number.isSafeInteger(newEnd)) return null;
      previousWasContent = false;
      run = undefined;
      continue;
    }
    if (text === '\\ No newline at end of file' && previousWasContent) {
      previousWasContent = false;
      continue;
    }
    const mark = text[0];
    if (oldLine === undefined || !['+', '-', ' '].includes(mark)) return null;
    previousWasContent = true;
    const line = side === 'LEFT' ? oldLine : newLine;
    if (mark === (side === 'LEFT' ? '-' : '+') && first <= line && line <= last) {
      if (run && line === run.line + 1) {
        run.start_line ??= run.line;
        run.start_side = side;
        run.line = line;
      } else {
        run = {line, side};
        ranges.push(run);
      }
    } else {
      run = undefined;
    }
    if (mark !== '+') oldLine++;
    if (mark !== '-') newLine++;
    if (oldLine > oldEnd || newLine > newEnd) return null;
  }
  return oldLine === oldEnd && newLine === newEnd ? ranges : null;
}

export function anchorsFor(finding, files, scope) {
  if (!Array.isArray(finding?.evidence) || !Array.isArray(files) || !scope || scope.base === scope.head) return [];
  const anchors = new Map();
  for (const evidence of finding.evidence) {
    if (typeof evidence?.source !== 'string' || /[\r\n\0]/.test(evidence.source)) continue;
    const repoPrefix = scope.target?.split('#')[0] + '@';
    const location = scope.target && evidence.source.startsWith(repoPrefix)
      ? evidence.source.slice(repoPrefix.length) : evidence.source;
    const match = /^([0-9a-f]{40}):(.+):([1-9]\d*)(?:-([1-9]\d*))?$/.exec(location);
    if (!match || match[1] !== evidence.revision) continue;
    const [, revision, path, start, end = start] = match;
    const side = revision === scope.head ? 'RIGHT' : 'LEFT';
    if (side === 'LEFT' && (revision !== scope.base || scope.leftRevision !== revision)) continue;
    const first = Number(start), last = Number(end);
    if (!Number.isSafeInteger(last) || first > last) continue;
    const matches = files.filter(file => {
      if (!file || typeof file.filename !== 'string') return false;
      if (side === 'RIGHT') return file.status !== 'removed' && file.filename === path;
      return file.status !== 'added' && (file.status === 'renamed' ? file.previous_filename : file.filename) === path;
    });
    if (matches.length !== 1) continue;
    const [file] = matches;
    for (const range of changedRanges(file.patch, side, first, last) ?? []) {
      const key = JSON.stringify([file.filename, range.line, side]);
      const previous = anchors.get(key);
      if (!previous || (range.start_line ?? range.line) < (previous.start_line ?? previous.line)) {
        anchors.set(key, {path: file.filename, ...range});
      }
    }
  }
  return [...anchors.values()];
}

export function anchorFor(finding, files, scope) {
  return anchorsFor(finding, files, scope)[0] ?? null;
}
