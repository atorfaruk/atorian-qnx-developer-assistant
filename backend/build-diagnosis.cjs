function validateAiDiagnosis(reply, log, environment = {}) {
  const issues = [];

  if (typeof reply !== 'string' || !reply.trim()) {
    return {
      valid: false,
      issues: ['AI response is empty or invalid.']
    };
  }

  const text = reply;
  const buildLog = String(log || '');

 const establishedTargets = [
  ...new Set(
    [...buildLog.matchAll(
      /\bqcc\s+-V(gcc_ntox86_64|gcc_ntoaarch64le)\b/gi
    )].map(match => match[1].toLowerCase())
  )
];

const targetEstablished = establishedTargets.length === 1;


  // 1. Detect corrupted UTF-8 text.
  if (/[\uFFFD]|[\u00C3\u00C2][\u0080-\u00BF]|\u00E2(?:[\u0080-\u00BF]|\u20AC[\u00A0-\u00BF\u2010-\u2122])/u.test(text)) {
    issues.push('Possible corrupted UTF-8 characters.');
  }

  // 2. Reject legacy QNX versions and paths.
  if (/\bQNX\s*[67](?:\.x)?\b|target\/qnx[67]\b/i.test(text)) {
    issues.push('Unsupported legacy QNX version or path.');
  }

  // 3. Reject incorrect QCC target syntax.
  if (/qcc\s+-V\s+gcc_nt(?:ox86_64|oaarch64le)/i.test(text)) {
    issues.push('Incorrect spacing in QCC target syntax.');
  }

  // 4. Reject target-specific commands without evidence.
  if (!targetEstablished &&
      /qcc\s+-V(?:gcc_ntox86_64|gcc_ntoaarch64le)\b/i.test(text)) {
    issues.push('Target-specific command supplied without an established architecture.');
  }
  // 5. Reject QNX paths unless the exact absolute path is verified.
  // Environment-variable paths remain unverified because their expansion
  // has not been established by this validator.
  const verifiedPaths = new Set(
    Array.isArray(environment.verifiedPaths)
      ? environment.verifiedPaths.filter(
          value => typeof value === 'string' && value.startsWith('/')
        )
      : []
  );

  const environmentVariablePath =
    /(?:\$QNX_(?:TARGET|HOST)|\$\{QNX_(?:TARGET|HOST)\})(?:\/|\\)/i.test(text);

  const qnxAbsolutePaths = [
    ...text.matchAll(
      /\/home\/uspakie\/qnx800\/(?:target|host)\/[^\s"'<>]+/gi
    )
  ].map(match =>
    match[0].replace(/[.,;:!?)}\]]+$/, '')
  );

  const unverifiedQnxPath =
    environmentVariablePath ||
    qnxAbsolutePaths.some(candidate => !verifiedPaths.has(candidate));

  if (unverifiedQnxPath) {
    issues.push(
      'Unverified QNX target, host or compiler directory path.'
    );
  }
  // 6. Reject unsupported claims about environment initialization.
  const definitiveEnvironmentClaim =
    /(?:^|[.!?]\s+)(?:the\s+)?(?:qnx\s+)?environment(?:\s+script)?\s+(?:has not been sourced|was not sourced|is not sourced|hasn't been sourced|wasn't sourced)\b/im;

  if (definitiveEnvironmentClaim.test(text)) {
    issues.push(
      'Unsupported claim that the QNX environment was not sourced.'
    );
  }
  // 7. Verify host compiler claims against actual command lines.
  const hostCompilerInvocationPresent =
    /(?:^|\n)\s*(?:PS\s+[^>\r\n]+>\s*|[+$#]\s*)?(?:[^\s"'<>]*[\\/])?(?:gcc(?:-\d+(?:\.\d+)*)?|clang(?:-\d+(?:\.\d+)*)?|cc)(?:\.exe)?\s+-[A-Za-z]/im.test(buildLog);

  const hostCompilerClaim =
    /host\s+(?:gcc(?:\s+compiler)?|compiler)\s+(?:was\s+|is\s+|has been\s+)?(?:used|invoked|executed)|qcc\s+(?:fell back|falls back)\s+to\s+(?:the\s+)?host\s+gcc|instead of qcc,?\s+(?:the\s+)?host\s+compiler|\b(?:gcc|clang)\s+(?:was\s+)?used\s+instead of\s+qcc|\bbuild\s+(?:used|ran|invoked)\s+(?:the\s+)?(?:host\s+)?(?:gcc|clang)\b/i.test(text);

  if (hostCompilerClaim && !hostCompilerInvocationPresent) {
    issues.push('Unsupported claim about host compiler invocation.');
  }

  // 8. Reject QCC invocation claims without an actual QCC command.
  const qccInvocationPresent =
    /(?:^|\n)\s*(?:PS\s+[^>\r\n]+>\s*|[+$#]\s*)?(?:[^\s"'<>]*[\\/])?qcc(?:\.exe)?\s+-[A-Za-z]/im.test(buildLog);
const positiveQccInvocationClaim =
  /\bqcc\b\s+(?:was\s+|has been\s+)?(?:invoked|executed|run|used)\b|\b(?:the build|the compiler|the command|I|we)\s+(?:already\s+)?(?:invoked|executed|ran|run)\b.{0,40}\bqcc\b/i.test(text);

const negativeQccInvocationStatement =
  /\bqcc\b.{0,80}\b(?:not|never|without|wasn't|isn't|hasn't|haven't|didn't)\b.{0,40}\b(?:invoked|executed|ran|run|used)\b/i.test(text);

const qccInvocationClaim =
  positiveQccInvocationClaim && !negativeQccInvocationStatement;

  if (qccInvocationClaim && !qccInvocationPresent) {
    issues.push('Unsupported claim about QCC invocation without command evidence.');
  }
  // 9. Reject source-code claims when source text is absent.
  const sourceTextSupplied = /^\s*#\s*include\s*[<"]|^\s*(?:int|void|char|struct)\s+\w+\s*\(/m.test(buildLog);

  if (!sourceTextSupplied &&
      /(?:main\.c|source file)\s+(?:contains|includes)\s+[`'"]?#include/i.test(text)) {
    issues.push('Unsupported claim about inspected source code.');
  }

  // 9. Reject unsupported SDK and development-package repair recommendations.
  const repairAction =
    /\b(?:reinstall|re-install|repair|replace|restore)\b/i;

  const repairTarget =
    /\b(?:QNX\s+SDK|QNX\s+SDP|QNX\s+installation|SDK\s+installation|Neutrino|libc|C\s+Library|development\s+headers?|headers?|SDK\s+packages?|development\s+packages?|SDK\s+components?)\b/i;

  const repairSentences = text.match(/[^.!?\n]+[.!?]?/g) || [];

  const unsupportedRepairRecommendation = repairSentences.some(sentence => {
    const action = repairAction.exec(sentence);

    if (!action || !repairTarget.test(sentence)) {
      return false;
    }


const precedingText = sentence.slice(0, action.index);
const followingText = sentence.slice(action.index + action[0].length);

const explicitlyProhibited =
  /\b(?:do\s+not|don't|never|must\s+not|should\s+not|without\s+evidence)\b/i
    .test(precedingText);

const evidenceBasedCondition =
  /\b(?:only\s+if|if|when|provided\s+that|unless)\b.{0,120}\b(?:proven|confirmed|verified|evidence|demonstrated|established)\b/i
    .test(followingText);

return !explicitlyProhibited && !evidenceBasedCondition;

  });

  if (unsupportedRepairRecommendation) {
    issues.push(
      'Unjustified QNX SDK, Neutrino or development-package repair recommendation.'
    );
  }
  return {
    valid: issues.length === 0,
    issues
  };
}

function parseBuildLog(log) {
  const diagnostics = [];

  for (const line of log.split(/\r?\n/)) {
    let match;

    match = line.match(
      /^(.+):(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.*)$/i
    );

    if (match) {
      diagnostics.push({
        file: match[1],
        line: Number(match[2]),
        column: Number(match[3]),
        severity: match[4].toLowerCase(),
        message: match[5],
        format: 'gcc-qcc'
      });
      continue;
    }

    match = line.match(
      /^(.+):(\d+):\s*(fatal error|error|warning|note):\s*(.*)$/i
    );

    if (match) {
      diagnostics.push({
        file: match[1],
        line: Number(match[2]),
        column: null,
        severity: match[3].toLowerCase(),
        message: match[4],
        format: 'gcc-qcc'
      });
      continue;
    }

    match = line.match(
      /^(.+)\((\d+),(\d+)\):\s*(fatal error|error|warning|note)\s*(?:[A-Z]+\d+)?\s*:\s*(.*)$/i
    );

    if (match) {
      diagnostics.push({
        file: match[1],
        line: Number(match[2]),
        column: Number(match[3]),
        severity: match[4].toLowerCase(),
        message: match[5],
        format: 'msvc-style'
      });
      continue;
    }

    if (/undefined reference to|cannot find -l|cannot find library|undefined symbol/i.test(line)) {
      diagnostics.push({
        file: null,
        line: null,
        column: null,
        severity: 'error',
        message: line.trim(),
        format: 'linker'
      });
      continue;
    }

    if (/make(?:\.exe)?: \*\*\*/i.test(line)) {
      diagnostics.push({
        file: null,
        line: null,
        column: null,
        severity: 'error',
        message: line.trim(),
        format: 'make'
      });
    }
  }

  const errors = diagnostics.filter(
    item => item.severity === 'error' || item.severity === 'fatal error'
  );

  const warnings = diagnostics.filter(
    item => item.severity === 'warning'
  );

  const notes = diagnostics.filter(
    item => item.severity === 'note'
  );

  const suggestions = [];

  for (const item of diagnostics) {
    const message = item.message.toLowerCase();
    let suggestion = null;

    if (/expected .+ before/.test(message)) {
      suggestion = 'Check the expression immediately before the reported location. A missing semicolon, comma or closing delimiter may be responsible. Review the preceding statement and surrounding syntax.';
    } else if (message.includes('implicit declaration of function') || message.includes('not declared')) {
      suggestion = 'Check the function declaration, required header and spelling.';
    } else if (message.includes('no such file or directory') || message.includes('cannot find')) {
      suggestion = 'Check whether the referenced file or library exists and whether its search path is correct.';
    } else if (message.includes('undefined reference') || message.includes('undefined symbol')) {
      suggestion = 'Check whether the symbol is implemented and whether its object file or library is included in the link.';
    } else if (message.includes('unused variable')) {
      suggestion = 'Check whether the variable is needed. Remove it if unnecessary or use it appropriately.';
    } else if (message.includes('multiple definition')) {
      suggestion = 'Check whether the same symbol is defined in more than one source or object file.';
    } else if (/make(?:\.exe)?: \*\*\*/i.test(message)) {
      suggestion = 'Inspect preceding compiler or linker diagnostics. This make error may be a consequence of an earlier failure.';
    }

    if (suggestion) {
      suggestions.push({
        diagnostic: item.message,
        suggestion
      });
    }
  }

  return {
    success: true,
    summary: {
      total: diagnostics.length,
      errors: errors.length,
      warnings: warnings.length,
      notes: notes.length
    },
    diagnostics,
    suggestions,
    parser: 'ATORIAN extended local diagnostic parser',
    limitation: 'Recognised diagnostic patterns are extracted. Suggestions are general checks, not verified fixes. Unrecognised output may be missed.'
  };
}

function escapeMarkdownText(value) {
  return String(value ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/([\\`*_{}\[\]()#+\-.!|>~])/g, '\\$1');
}

function buildDeterministicFallback(localAnalysis, sources) {
  const summary = localAnalysis.summary || {
    total: 0,
    errors: 0,
    warnings: 0,
    notes: 0
  };

  const diagnostics = Array.isArray(localAnalysis.diagnostics)
    ? localAnalysis.diagnostics
    : [];

  const suggestions = Array.isArray(localAnalysis.suggestions)
    ? localAnalysis.suggestions
    : [];

  const lines = [
    '## Deterministic build-log analysis',
    '',
   '**AI response status:** An AI-generated diagnosis was unavailable or rejected by technical safety validation. This report uses local parser findings only and is not an AI-verified diagnosis.',
    '',
    'This analysis uses only findings extracted by the local build-log parser.',
    '',
    '## Parser summary',
    '',
    `- Errors: ${summary.errors}`,
    `- Warnings: ${summary.warnings}`,
    `- Notes: ${summary.notes}`,
    `- Total recognised diagnostics: ${summary.total}`,
    ''
  ];

  if (diagnostics.length > 0) {
    lines.push('## Findings extracted from the build log', '');

    for (const item of diagnostics) {
     const location = [
  item.file ? escapeMarkdownText(item.file) : null,
  item.line != null ? `line ${item.line}` : null,
  item.column != null ? `column ${item.column}` : null
].filter(Boolean).join(', ');
      lines.push(
        `- **${String(item.severity || 'diagnostic').toUpperCase()}**` +
       `${location ? ` (${location})` : ''}: ${escapeMarkdownText(item.message)}`
      );
    }
  } else {
    lines.push(
      '## Findings',
      '',
      'The local parser did not recognise any compiler, linker or Make diagnostics in the supplied log.',
      '',
      'This does not establish that the build is error-free. The log may contain diagnostic formats the parser does not recognise.'
    );
  }

  if (suggestions.length > 0) {
    lines.push(
      '',
      '## General checks suggested by the local parser',
      '',
      'These are general checks, not verified fixes. Review them against the actual source code and build configuration.'
    );

    for (const item of suggestions) {
lines.push(`- **${escapeMarkdownText(item.diagnostic)}** \u2014 ${item.suggestion}`);
    }
  }

  lines.push(
    '',
    '## Evidence still needed',
    '',
    'To investigate further, provide the exact compiler/build command, the relevant build configuration and the source context around any reported location.',
    '',
    'No SDK repair, environment change, compiler target or filesystem path is assumed by this fallback.'
  );

  if (Array.isArray(sources) && sources.length > 0) {
    lines.push(
      '',
      '## Retrieved documentation references',
      '',
      'The backend retrieved the documentation references listed separately below. Their retrieval alone does not establish that they confirm a particular fix.'
    );
  } else {
    lines.push(
      '',
      'No matching official QNX documentation references were retrieved for this request.'
    );
  }

  return lines.join('\n');
}

module.exports = {
  validateAiDiagnosis,
  parseBuildLog,
  buildDeterministicFallback
};
