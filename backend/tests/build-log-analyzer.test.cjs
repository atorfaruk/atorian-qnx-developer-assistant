const test = require('node:test');
const assert = require('node:assert/strict');
require('dotenv').config({ path: require('node:path').resolve(__dirname, '..', '.env') });

const API = 'http://127.0.0.1:3001/api/analyze-log';

async function analyze(log) {
  const response = await fetch(API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-atorian-secret': process.env.ATORIAN_BACKEND_SECRET },
    body: JSON.stringify({ log })
  });

  assert.equal(response.status, 200);
  return response.json();
}

test('extracts GCC/QCC errors with file, line and column', async () => {
  const result = await analyze(
    "main.c:1:33: error: expected ',' or ';' before 'return'"
  );

  assert.equal(result.summary.errors, 1);
  assert.equal(result.diagnostics[0].file, 'main.c');
  assert.equal(result.diagnostics[0].line, 1);
  assert.equal(result.diagnostics[0].column, 33);
});

test('suggests guidance for syntax errors', async () => {
  const result = await analyze(
    "main.c:1:33: error: expected ',' or ';' before 'return'"
  );

  assert.equal(result.suggestions.length, 1);
  assert.match(result.suggestions[0].suggestion, /missing semicolon/i);
});

test('recognises unused-variable warnings', async () => {
  const result = await analyze(
    "test.c:5:10: warning: unused variable 'x'"
  );

  assert.equal(result.summary.warnings, 1);
  assert.match(result.suggestions[0].suggestion, /variable/i);
});

test('recognises undefined linker references', async () => {
  const result = await analyze(
    "undefined reference to 'missing_function'"
  );

  assert.equal(result.summary.errors, 1);
  assert.equal(result.diagnostics[0].format, 'linker');
  assert.match(result.suggestions[0].suggestion, /symbol/i);
});

test('recognises MSVC-style diagnostics', async () => {
  const result = await analyze(
    'main.c(12,8): error C2143: syntax error'
  );

  assert.equal(result.diagnostics[0].format, 'msvc-style');
  assert.equal(result.diagnostics[0].line, 12);
  assert.equal(result.diagnostics[0].column, 8);
});

test('counts multiple errors and warnings correctly', async () => {
  const result = await analyze([
    'main.c:1:10: error: undefined variable',
    "main.c:2:10: warning: unused variable 'x'",
    'main.c:3:10: note: declared here'
  ].join('\n'));

  assert.equal(result.summary.total, 3);
  assert.equal(result.summary.errors, 1);
  assert.equal(result.summary.warnings, 1);
  assert.equal(result.summary.notes, 1);
});
