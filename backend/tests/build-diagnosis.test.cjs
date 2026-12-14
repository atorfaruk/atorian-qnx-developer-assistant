const test = require('node:test');
const assert = require('node:assert/strict');

const {
  validateAiDiagnosis,
  parseBuildLog,
  buildDeterministicFallback
} = require('../build-diagnosis.cjs');

test('parses actual QCC error location and message', () => {
  const result = parseBuildLog(
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.summary.errors, 1);
  assert.equal(result.diagnostics[0].file, 'main.c');
  assert.equal(result.diagnostics[0].line, 10);
  assert.equal(result.diagnostics[0].column, 5);
  assert.equal(result.diagnostics[0].message, 'expected ; before return');
});

test('rejects target-specific QCC advice without architecture evidence', () => {
  const log = 'main.c:10:5: error: expected ; before return';
  const result = validateAiDiagnosis(
    'Run qcc -Vgcc_ntox86_64 to rebuild.',
    log
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('without an established architecture')
  ));
});

test('accepts a valid response when the build log establishes architecture', () => {
  const log = 'qcc -Vgcc_ntox86_64 -c main.c';
  const result = validateAiDiagnosis(
    'The build command uses the x86-64 QNX target.',
    log
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.issues, []);
});

test('rejects architecture evidence when target appears without a QCC invocation', () => {
  const log = 'Configured target: -Vgcc_ntox86_64';
  const result = validateAiDiagnosis(
    'Run qcc -Vgcc_ntox86_64 to rebuild.',
    log
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('without an established architecture')
  ));
});

test('accepts architecture evidence from a recognised QCC invocation', () => {
  const log = 'qcc -Vgcc_ntoaarch64le -c main.c';
  const result = validateAiDiagnosis(
    'The build command uses the AArch64 QNX target.',
    log
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.issues, []);
});

test('rejects architecture-specific advice when build log contains conflicting QCC targets', () => {
  const log = [
    'qcc -Vgcc_ntox86_64 -c main.c',
    'qcc -Vgcc_ntoaarch64le -c main.c'
  ].join('\n');

  const result = validateAiDiagnosis(
    'Run qcc -Vgcc_ntox86_64 to rebuild.',
    log
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('without an established architecture')
  ));
});


test('rejects unsupported environment initialization claims without source evidence', () => {
  const result = validateAiDiagnosis(
    'The QNX environment has not been sourced.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('environment was not sourced')
  ));
});

test('does not treat a source command in the build log as proof of successful initialization', () => {
  const result = validateAiDiagnosis(
    'The QNX environment has not been sourced.',
    'source /home/uspakie/qnx800/qnxsdp-env.sh\nmain.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('environment was not sourced')
  ));
});
test('rejects unsupported claim that host GCC was used', () => {
  const result = validateAiDiagnosis(
    'The host GCC compiler was used.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('host compiler invocation')
  ));
});

test('rejects unsupported claim that GCC was used instead of QCC', () => {
  const result = validateAiDiagnosis(
    'The build used GCC instead of QCC.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('host compiler invocation')
  ));
});

test('rejects QCC invocation claims when the build log has no QCC command', () => {
  const result = validateAiDiagnosis(
    'The build log confirms that qcc was invoked.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('QCC invocation')
  ));
});
test('accepts truthful negative QCC invocation statements', () => {
  const result = validateAiDiagnosis(
    'QCC was not invoked. The supplied log does not contain a QCC command.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, true);
});

test('accepts future QCC build recommendations without claiming prior invocation', () => {
  const result = validateAiDiagnosis(
    'After correcting the source, ask the user to confirm the intended target architecture before providing the QCC build command.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, true);
});

test('rejects unsupported QNX SDK repair recommendations', () => {
  const result = validateAiDiagnosis(
    'Reinstall the QNX SDK to fix this issue.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('repair recommendation')
  ));
});

test('rejects empty AI responses', () => {
  const result = validateAiDiagnosis(
    '   ',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.includes('AI response is empty or invalid.'));
});

test('rejects corrupted UTF-8 sequences in AI responses', () => {
  const corruptedSamples = [
    'line\u00E2\u00AF10',
    '\u00E2\u0085 Confirmed',
    '\u00E2\u00AA Likely',
    '\u00E2\u20AC\u00AF',
    'QNX \uFFFD error'
  ];

  for (const sample of corruptedSamples) {
    const result = validateAiDiagnosis(
      `The diagnosis contains ${sample}.`,
      'main.c:10:5: error: expected ; before return'
    );

    assert.equal(result.valid, false, `Expected rejection for ${sample}`);
    assert.ok(
      result.issues.some(issue => issue.includes('corrupted UTF-8')),
      `Expected encoding validation issue for ${sample}`
    );
  }
});

test('accepts valid Unicode punctuation and accented text in AI responses', () => {
  const result = validateAiDiagnosis(
    'QNX — development uses café terminology in QNX SDP 8.0.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.issues, []);
});
test('fallback uses actual parser findings and labels suggestions as general checks', () => {
  const parsed = parseBuildLog(
    'main.c:10:5: error: expected ; before return'
  );

  const fallback = buildDeterministicFallback(parsed, []);

 assert.match(fallback, /AI-generated diagnosis was unavailable or rejected by technical safety validation/);
  assert.match(fallback, /Errors: 1/);
 assert.ok(fallback.includes('main\\.c, line 10, column 5'));
  assert.match(fallback, /expected ; before return/);
  assert.match(fallback, /general checks, not verified fixes/i);
  assert.match(fallback, /No matching official QNX documentation references/);
  assert.match(fallback, /—/);
  assert.doesNotMatch(fallback, /â€”/);
});

test('fallback does not invent diagnostics when parser finds none', () => {
  const parsed = parseBuildLog('Build started\nProcessing files...');
  const fallback = buildDeterministicFallback(parsed, []);

  assert.equal(parsed.summary.total, 0);
  assert.match(fallback, /did not recognise any compiler, linker or Make diagnostics/i);
  assert.match(fallback, /does not establish that the build is error-free/i);
});

test('fallback distinguishes retrieved documentation references', () => {
  const parsed = parseBuildLog(
    'main.c:10:5: error: expected ; before return'
  );

  const fallback = buildDeterministicFallback(parsed, [
    { title: 'QNX Compiler Documentation' }
  ]);

  assert.match(fallback, /Retrieved documentation references/);
  assert.match(fallback, /does not establish that they confirm a particular fix/);
});

test('parser counts multiple diagnostic types correctly', () => {
  const result = parseBuildLog([
    'main.c:1:10: error: undefined variable',
    "main.c:2:10: warning: unused variable 'x'",
    'main.c:3:10: note: declared here'
  ].join('\n'));

  assert.equal(result.summary.total, 3);
  assert.equal(result.summary.errors, 1);
  assert.equal(result.summary.warnings, 1);
  assert.equal(result.summary.notes, 1);
});

test('accepts an exact QNX target path supplied as verified environment evidence', () => {
  const result = validateAiDiagnosis(
    'The verified QNX target directory is /home/uspakie/qnx800/target/qnx.',
    'main.c:10:5: error: expected ; before return',
    {
      verifiedPaths: ['/home/uspakie/qnx800/target/qnx']
    }
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.issues, []);
});

test('rejects a QNX path that is not included in verified environment evidence', () => {
  const result = validateAiDiagnosis(
    'The compiler is located at /home/uspakie/qnx800/host/linux/aarch64/bin.',
    'main.c:10:5: error: expected ; before return',
    {
      verifiedPaths: ['/home/uspakie/qnx800/target/qnx']
    }
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('Unverified QNX')
  ));
});

test('rejects guessed QNX include subdirectories even when the target root is verified', () => {
  const result = validateAiDiagnosis(
    'Add -I$QNX_TARGET/usr/include to the compiler command.',
    'main.c:10:5: error: expected ; before return',
    {
      verifiedPaths: ['/home/uspakie/qnx800/target/qnx']
    }
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('Unverified QNX')
  ));
});

test('preserves path rejection for existing two-argument validator calls', () => {
  const result = validateAiDiagnosis(
    'The target directory is /home/uspakie/qnx800/target/qnx.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, false);
  assert.ok(result.issues.some(issue =>
    issue.includes('Unverified QNX')
  ));
});


test('accepts conditional SDK repair advice requiring evidence of damage', () => {
  const result = validateAiDiagnosis(
    'Reinstall the QNX SDK only if the installation is proven damaged.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.issues, []);
});


test('accepts advice explicitly discouraging unnecessary SDK repair', () => {
  const result = validateAiDiagnosis(
    'Reinstalling the QNX SDK is not recommended.',
    'main.c:10:5: error: expected ; before return'
  );

  assert.equal(result.valid, true);
  assert.deepEqual(result.issues, []);
});


test('escapes Markdown injected through build-log diagnostics', () => {
  const parsed = parseBuildLog(
    'main.c:10:5: error: [click](https://evil.example) **bad**'
  );

  const fallback = buildDeterministicFallback(parsed, []);

  assert.ok(
    fallback.includes('\\[click\\]\\(https://evil\\.example\\) \\*\\*bad\\*\\*')
  );
  assert.doesNotMatch(fallback, /\]\(https:\/\/evil\.example\)/);
});

test('escapes Markdown injected through diagnostic filenames', () => {
  const parsed = parseBuildLog(
    '[click](https://evil.example):10:5: error: expected ; before return'
  );

  const fallback = buildDeterministicFallback(parsed, []);

  assert.ok(
    fallback.includes('\\[click\\]\\(https://evil\\.example\\)')
  );

  assert.doesNotMatch(fallback, /\]\(https:\/\/evil\.example\)/);
});

test('escapes Markdown injected through diagnostic suggestion labels', () => {
  const parsed = parseBuildLog(
    'main.c:10:5: error: [click](https://evil.example) undefined reference'
  );

  const fallback = buildDeterministicFallback(parsed, []);

  assert.ok(
    fallback.includes('\\[click\\]\\(https://evil\\.example\\)')
  );

  assert.doesNotMatch(fallback, /\]\(https:\/\/evil\.example\)/);
});
