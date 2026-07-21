'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { hash, parseDiff, eventNote } = require('../engine.js');

const SAMPLE = `diff --git a/src/hello.js b/src/hello.js
index 1234567..89abcde 100644
--- a/src/hello.js
+++ b/src/hello.js
@@ -1,3 +1,4 @@ function hello(name) {
-  return 'hello ' + name;
+  const greeting = \`hello \${name}\`;
+  return greeting;
 }
`;

test('parses files, hunks, additions, and deletions', () => {
  const result = parseDiff(SAMPLE);
  assert.equal(result.stats.files, 1);
  assert.equal(result.stats.hunks, 1);
  assert.equal(result.stats.additions, 2);
  assert.equal(result.stats.deletions, 1);
  assert.equal(result.files[0].path, 'src/hello.js');
});

test('creates a stable fingerprint', () => {
  assert.equal(parseDiff(SAMPLE).seed, parseDiff(SAMPLE).seed);
  assert.notEqual(parseDiff(SAMPLE).seed, parseDiff(`${SAMPLE}\n+// changed`).seed);
  assert.equal(hash('hunkwave'), hash('hunkwave'));
});

test('maps change types to valid notes deterministically', () => {
  const result = parseDiff(SAMPLE);
  const addition = result.events.find((event) => event.kind === 'add');
  const note = eventNote(addition, 'pentatonic');
  assert.ok(note.frequency > 20 && note.frequency < 5000);
  assert.deepEqual(note, eventNote(addition, 'pentatonic'));
});

test('returns an empty score for non-diff input', () => {
  const result = parseDiff('hello world');
  assert.equal(result.stats.files, 0);
  assert.equal(result.events.length, 0);
});
