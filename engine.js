(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HunkwaveEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function hash(text) {
    let value = 2166136261;
    for (let index = 0; index < text.length; index += 1) {
      value ^= text.charCodeAt(index);
      value = Math.imul(value, 16777619);
    }
    return value >>> 0;
  }

  function fileName(path) {
    return path.replace(/^([ab]\/)/, '').split('/').pop() || path;
  }

  function classify(line) {
    if (line.startsWith('+++') || line.startsWith('---')) return 'meta';
    if (line.startsWith('+')) return 'add';
    if (line.startsWith('-')) return 'delete';
    if (line.startsWith(' ')) return 'context';
    return 'meta';
  }

  function parseDiff(source) {
    const text = String(source || '').replace(/\r\n/g, '\n');
    const lines = text.split('\n');
    const files = [];
    const events = [];
    let current = null;
    let hunk = null;

    function ensureFile(path) {
      if (!current) {
        current = { path: path || 'untitled.patch', name: fileName(path || 'untitled.patch'), hunks: [], additions: 0, deletions: 0, index: files.length };
        files.push(current);
      }
      return current;
    }

    lines.forEach((line, sourceLine) => {
      if (line.startsWith('diff --git ')) {
        const match = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
        const path = match ? match[2] : line.slice(11).trim();
        current = { path, name: fileName(path), hunks: [], additions: 0, deletions: 0, index: files.length };
        files.push(current);
        hunk = null;
        return;
      }
      if (line.startsWith('+++ ') && !current) ensureFile(line.slice(4).trim());
      if (line.startsWith('@@')) {
        ensureFile();
        const match = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/.exec(line);
        hunk = {
          header: line,
          oldStart: Number(match?.[1] || 0), oldCount: Number(match?.[2] || 1),
          newStart: Number(match?.[3] || 0), newCount: Number(match?.[4] || 1),
          label: match?.[5]?.trim() || `hunk ${ensureFile().hunks.length + 1}`,
          index: ensureFile().hunks.length
        };
        current.hunks.push(hunk);
        return;
      }
      const kind = classify(line);
      if (!current || !hunk || kind === 'meta') return;
      const content = line.slice(1);
      if (kind === 'add') current.additions += 1;
      if (kind === 'delete') current.deletions += 1;
      events.push({
        id: events.length,
        kind,
        content,
        sourceLine: sourceLine + 1,
        fileIndex: current.index,
        file: current.path,
        hunkIndex: hunk.index,
        hunk: hunk.label,
        weight: Math.min(1, Math.max(.12, content.trim().length / 92)),
        density: Math.min(1, (content.match(/[{}()[\];,:.=<>]/g) || []).length / 16),
        fingerprint: hash(`${current.path}:${hunk.index}:${kind}:${content}`)
      });
    });

    const additions = files.reduce((sum, file) => sum + file.additions, 0);
    const deletions = files.reduce((sum, file) => sum + file.deletions, 0);
    const hunks = files.reduce((sum, file) => sum + file.hunks.length, 0);
    return {
      files, events,
      stats: { files: files.length, hunks, additions, deletions, lines: events.length },
      seed: hash(text).toString(16).padStart(8, '0')
    };
  }

  function eventNote(event, scaleName) {
    const scales = {
      minor: [0, 2, 3, 5, 7, 8, 10],
      pentatonic: [0, 3, 5, 7, 10],
      lydian: [0, 2, 4, 6, 7, 9, 11]
    };
    const scale = scales[scaleName] || scales.minor;
    const root = 45 + (hash(event.file) % 12);
    const degree = event.fingerprint % scale.length;
    const direction = event.kind === 'delete' ? -12 : event.kind === 'context' ? -5 : 0;
    const octave = Math.min(24, Math.floor(event.density * 3) * 12);
    const midi = root + scale[degree] + direction + octave;
    return {
      midi,
      frequency: 440 * Math.pow(2, (midi - 69) / 12),
      duration: .045 + event.weight * .16,
      pan: event.fileIndex % 2 === 0 ? -.34 : .34
    };
  }

  function eventColor(event) {
    if (event.kind === 'add') return '#69f0cf';
    if (event.kind === 'delete') return '#ff6f91';
    return '#71809f';
  }

  return { hash, parseDiff, eventNote, eventColor };
});
