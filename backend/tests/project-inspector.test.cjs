const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  inspectProject,
  detectFunctions,
  groupFunctionRecords
} = require('../project-inspector.cjs');

test('inspects a valid QNX C source file', () => {
  const result = inspectProject([
    {
      path: 'src/main.c',
      content: `
#include <stdio.h>
#include <sys/neutrino.h>

int main(void) {
    return 0;
}
`
    }
  ]);

  assert.equal(result.success, true);
  assert.ok(result.files.length > 0);
  assert.equal(result.summary.possibleMainEntryPoints, 1);
  assert.ok(result.includes.includes('sys/neutrino.h'));
  assert.ok(result.qnxAnalysis.detectedQnxHeaders.includes('sys/neutrino.h'));
});

test('detects QNX message-passing APIs', () => {
  const result = inspectProject([
    {
      path: 'src/server.c',
      content: `
#include <sys/neutrino.h>

void server(void) {
    MsgReceive(1, 0, 0, 0);
    MsgReply(1, 0, 0, 0);
}
`
    }
  ]);

  assert.ok(result.qnxAnalysis.detectedApis.includes('MsgReceive'));
  assert.ok(result.qnxAnalysis.detectedApis.includes('MsgReply'));
});

test('detects compiler commands in a Makefile', () => {
  const result = inspectProject([
    {
      path: 'Makefile',
      content: `
all:
\tqcc -Vgcc_ntox86_64 main.c -o application
`
    }
  ]);

  assert.ok(result.buildAnalysis.detectedCompilerCommands.length > 0);
});
test('rejects an empty project', () => {
  assert.throws(() => inspectProject([]));
});
test('rejects projects containing only unsupported file types', () => {
  assert.throws(
    () => inspectProject([
      {
        path: 'image.png',
        content: 'not source code'
      }
    ]),
    /No supported project files/
  );
});
test('rejects projects containing only unsafe file paths', () => {
  assert.throws(
    () => inspectProject([
      {
        path: '../outside.c',
        content: 'int main(void) { return 0; }'
      }
    ]),
    /No supported project files/
  );
});
test('detects a C function definition', () => {
  const result = detectFunctions(
    'int calculate_sum(int a, int b) { return a + b; }',
    'src/math.c'
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].name, 'calculate_sum');
  assert.equal(result[0].returnType, 'int');
  assert.equal(result[0].parameters, 'int a, int b');
  assert.equal(result[0].file, 'src/math.c');
  assert.equal(result[0].line, 1);
  assert.equal(result[0].classification, 'definition');
});

test('detects a function declaration', () => {
  const result = detectFunctions(
    'int initialize_server(int channel_id);',
    'include/server.h'
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].name, 'initialize_server');
  assert.equal(result[0].classification, 'declaration');
});

test('does not detect an ordinary function call', () => {
  const result = detectFunctions(
    'result = calculate_sum(a, b);',
    'src/main.c'
  );

  assert.equal(result.length, 0);
});
test('detects a multiline C function definition', () => {
  const result = detectFunctions(
    `int calculate_total(
      int price,
      int quantity
    ) {
      return price * quantity;
    }`,
    'src/math.c'
  );

  assert.equal(result.length, 1);
  assert.equal(result[0].name, 'calculate_total');
});
test('includes detected functions in the project inspection result', () => {
  const result = inspectProject([
    {
      path: 'src/main.c',
      content: `
        #include <stdio.h>

        int main(void) {
          return 0;
        }

        int calculate_sum(int a, int b) {
          return a + b;
        }
      `
    }
  ]);

  assert.equal(result.success, true);
  assert.equal(result.summary.detectedFunctions, 2);
  assert.equal(result.functions.length, 2);
  assert.ok(
    result.functions.some(fn => fn.name === 'main')
  );
  assert.ok(
    result.functions.some(fn => fn.name === 'calculate_sum')
  );
});
test('groups matching function declarations and definitions', () => {
  const grouped = groupFunctionRecords([
    {
      name: 'calculate_sum',
      returnType: 'int',
      parameters: 'int a, int b',
      file: 'include/math_utils.h',
      line: 5,
      classification: 'declaration'
    },
    {
      name: 'calculate_sum',
      returnType: 'int',
      parameters: 'int a, int b',
      file: 'src/math_utils.c',
      line: 10,
      classification: 'definition'
    }
  ]);

  assert.equal(grouped.length, 1);
  assert.equal(grouped[0].name, 'calculate_sum');
  assert.equal(grouped[0].declarations.length, 1);
  assert.equal(grouped[0].definitions.length, 1);

  assert.equal(
    grouped[0].declarations[0].file,
    'include/math_utils.h'
  );

  assert.equal(
    grouped[0].definitions[0].file,
    'src/math_utils.c'
  );
});
test('returns grouped functions in the project inspection result', () => {
  const result = inspectProject([
    {
      path: 'include/math_utils.h',
      content: 'int calculate_sum(int a, int b);'
    },
    {
      path: 'src/math_utils.c',
      content: `
        int calculate_sum(int a, int b)
        {
          return a + b;
        }
      `
    }
  ]);

  assert.equal(result.success, true);
  assert.equal(result.groupedFunctions.length, 1);

  const fn = result.groupedFunctions[0];

  assert.equal(fn.name, 'calculate_sum');
  assert.equal(fn.declarations.length, 1);
  assert.equal(fn.definitions.length, 1);

  assert.equal(fn.declarations[0].file, 'include/math_utils.h');
  assert.equal(fn.definitions[0].file, 'src/math_utils.c');
});
test('identifies declared and called functions with no definition', () => {
  const result = inspectProject([
    {
      path: 'include/device.h',
      content: 'int start_device(void);'
    },
    {
      path: 'src/main.c',
      content: `
        #include "device.h"

        int main(void) {
          return start_device();
        }
      `
    }
  ]);

  const startDevice = result.groupedFunctions.find(
    fn => fn.name === 'start_device'
  );

  assert.ok(startDevice);
  assert.equal(startDevice.declarations.length, 1);
  assert.equal(startDevice.definitions.length, 0);

  const missingDefinitionFinding = result.findings.find(
    finding =>
      finding.message.includes('"start_device"') &&
      finding.message.includes('no matching definition')
  );

  assert.ok(missingDefinitionFinding);
  assert.equal(missingDefinitionFinding.severity, 'warning');
  assert.equal(missingDefinitionFinding.file, 'include/device.h');
});
test('does not detect QNX APIs mentioned only in comments', () => {
  const result = inspectProject([
    {
      path: 'src/comments.c',
      content: `
        #include <stdio.h>

        // MsgReply(1, 0, 0, 0);
        /* ChannelCreate(0); */
        int main(void) {
          return 0;
        }
      `
    }
  ]);

  assert.equal(result.qnxAnalysis.detectedApis.includes('MsgReply'), false);
  assert.equal(result.qnxAnalysis.detectedApis.includes('ChannelCreate'), false);
});

test('does not detect QNX APIs mentioned only in strings', () => {
  const result = inspectProject([
    {
      path: 'src/strings.c',
      content: `
        #include <stdio.h>

        int main(void) {
          printf("MsgReply ChannelCreate");
          return 0;
        }
      `
    }
  ]);

  assert.equal(result.qnxAnalysis.detectedApis.includes('MsgReply'), false);
  assert.equal(result.qnxAnalysis.detectedApis.includes('ChannelCreate'), false);
});