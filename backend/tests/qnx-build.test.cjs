const test = require('node:test');
const assert = require('node:assert/strict');

const {
  validateProjectFiles,
  classifySourceFiles
} = require('../qnx-build.cjs');

test('accepts valid C and C++ source files', () => {
  const files = [
    { path: 'main.c', content: 'int main(void) { return 0; }' },
    { path: 'app.cpp', content: 'int main() { return 0; }' },
    { path: 'src/helper.cc', content: 'void helper() {}' },
    { path: 'include/helper.hpp', content: '#pragma once' }
  ];

  assert.equal(validateProjectFiles(files).length, 4);
});

test('rejects an empty project', () => {
  assert.throws(
    () => validateProjectFiles([]),
    /No project files/
  );
});

test('rejects unsafe project paths', () => {
  assert.throws(
    () => validateProjectFiles([
      { path: '../outside.c', content: 'int main() { return 0; }' }
    ]),
    /Unsafe project file path/
  );
});

test('rejects unsupported file extensions', () => {
  assert.throws(
    () => validateProjectFiles([
      { path: 'notes.txt', content: 'test' }
    ]),
    /Unsupported source file/
  );
});

test('rejects files without text content', () => {
  assert.throws(
    () => validateProjectFiles([
      { path: 'main.c', content: 123 }
    ]),
    /Each file must contain/
  );
});
test('accepts a C++ project with headers', () => {
  const files = [
    { path: 'main.cpp', content: 'int main() { return 0; }' },
    { path: 'include/app.hpp', content: '#pragma once' }
  ];

  assert.equal(validateProjectFiles(files).length, 2);
});

test('accepts C source projects', () => {
  const files = [
    { path: 'main.c', content: 'int main(void) { return 0; }' }
  ];

  assert.equal(validateProjectFiles(files).length, 1);
});
test('classifies C projects correctly', () => {
  const files = validateProjectFiles([
    { path: 'main.c', content: 'int main(void) { return 0; }' }
  ]);

  const result = classifySourceFiles(files);

  assert.equal(result.isCpp, false);
  assert.equal(result.sourceFiles.length, 1);
  assert.equal(result.sourceFiles[0].path, 'main.c');
});

test('classifies C++ projects correctly', () => {
  const files = validateProjectFiles([
    { path: 'main.cpp', content: 'int main() { return 0; }' }
  ]);

  const result = classifySourceFiles(files);

  assert.equal(result.isCpp, true);
  assert.equal(result.sourceFiles.length, 1);
  assert.equal(result.sourceFiles[0].path, 'main.cpp');
});

test('rejects mixed C and C++ projects', () => {
  const files = validateProjectFiles([
    { path: 'main.c', content: 'int main(void) { return 0; }' },
    { path: 'helper.cpp', content: 'void helper() {}' }
  ]);

  assert.throws(
    () => classifySourceFiles(files),
    /Mixed C and C\+\+ projects are not supported/
  );
});