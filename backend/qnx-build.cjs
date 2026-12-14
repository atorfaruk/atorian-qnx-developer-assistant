
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const QNX_CONFIG = {
  distribution: 'Ubuntu-24.04',
  environmentScript: '/home/uspakie/qnx800/qnxsdp-env.sh',
  buildRoot: path.join(os.tmpdir(), 'atorian-qnx-builds'),
  timeoutMs: 60000,
  maxFiles: 80,
  maxFileSize: 256 * 1024,
  maxTotalSize: 2 * 1024 * 1024,
  maxOutputSize: 1024 * 1024
};

const ALLOWED_EXTENSIONS = new Set([
  '.c', '.h', '.cc', '.cpp', '.hpp', '.cxx', '.hxx'
]);

function validateProjectFiles(files) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('No project files were provided.');
  }

  if (files.length > QNX_CONFIG.maxFiles) {
    throw new Error('Project exceeds the 80-file limit.');
  }

  let totalSize = 0;
  const validated = [];

  for (const file of files) {
    if (
      !file ||
      typeof file.path !== 'string' ||
      typeof file.content !== 'string'
    ) {
      throw new Error('Each file must contain a path and text content.');
    }

    const normalized = file.path.replace(/\\/g, '/');

    if (
      normalized.startsWith('/') ||
      /^[a-zA-Z]:/.test(normalized) ||
      normalized.split('/').some(part =>
        !part || part === '.' || part === '..'
      )
    ) {
      throw new Error('Unsafe project file path detected.');
    }

    if (!ALLOWED_EXTENSIONS.has(path.posix.extname(normalized).toLowerCase())) {
      throw new Error(`Unsupported source file: ${normalized}`);
    }

    const size = Buffer.byteLength(file.content, 'utf8');

    if (size > QNX_CONFIG.maxFileSize) {
      throw new Error(`File exceeds the 256 KB limit: ${normalized}`);
    }

    totalSize += size;

    if (totalSize > QNX_CONFIG.maxTotalSize) {
      throw new Error('Project exceeds the 2 MB total content limit.');
    }

    validated.push({
      path: normalized,
      content: file.content
    });
  }

  return validated;
}


function runProcess(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      ...options,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    let outputSize = 0;
    let settled = false;

    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (error) reject(error);
      else resolve(result);
    };

    const collect = (stream, destination) => {
      stream.on('data', chunk => {
        outputSize += chunk.length;

        if (outputSize > QNX_CONFIG.maxOutputSize) {
          child.kill();
          finish(new Error('Compiler output exceeded the 1 MB limit.'));
          return;
        }

        if (destination === 'stdout') stdout += chunk.toString();
        else stderr += chunk.toString();
      });
    };

    collect(child.stdout, 'stdout');
    collect(child.stderr, 'stderr');

    const timeoutMs = options.timeout || QNX_CONFIG.timeoutMs;

const timer = setTimeout(() => {
  child.kill();
  finish(new Error(`Process timed out after ${timeoutMs / 1000} seconds.`));
}, timeoutMs);

    child.on('error', error => finish(error));

    child.on('close', (code, signal) => {
      finish(null, {
        exitCode: code,
        signal,
        stdout,
        stderr,
        success: code === 0
      });
    });
  });
}


function shellQuote(value) {
  return "'" + String(value).replace(/'/g, "'\\''") + "'";
}

function classifySourceFiles(validated) {
  const cSourceFiles = validated.filter(file =>
    path.posix.extname(file.path).toLowerCase() === '.c'
  );

  const cppSourceFiles = validated.filter(file =>
    ['.cc', '.cpp', '.cxx'].includes(
      path.posix.extname(file.path).toLowerCase()
    )
  );

  if (cSourceFiles.length > 0 && cppSourceFiles.length > 0) {
    throw new Error(
      'Mixed C and C++ projects are not supported yet. Use one source language per build.'
    );
  }

  const sourceFiles = cSourceFiles.length > 0
    ? cSourceFiles
    : cppSourceFiles;

  if (sourceFiles.length === 0) {
    throw new Error('No C or C++ source files were found in the project.');
  }

  return {
    sourceFiles,
    isCpp: cppSourceFiles.length > 0
  };
}
async function buildProject(files, target = 'gcc_ntox86_64') {
  const validated = validateProjectFiles(files);

  const allowedTargets = new Set([
    'gcc_ntox86_64',
    'gcc_ntoaarch64le'
  ]);

  if (!allowedTargets.has(target)) {
    throw new Error('Unsupported QNX compiler target.');
  }
     const { sourceFiles, isCpp } = classifySourceFiles(validated);

  fs.mkdirSync(QNX_CONFIG.buildRoot, { recursive: true });

  const buildDirectory = fs.mkdtempSync(
    path.join(QNX_CONFIG.buildRoot, 'build-')
  );
  try {
    for (const file of validated) {
      const destination = path.join(
        buildDirectory,
        ...file.path.split('/')
      );

      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.writeFileSync(destination, file.content, 'utf8');
    }

  const conversion = await runProcess(
  'wsl.exe',
  [
    '-d',
    QNX_CONFIG.distribution,
    '--',
    'wslpath',
    '-a',
    buildDirectory.replace(/\\/g, '/')
  ],
      { timeout: 10000 }
    );

    if (!conversion.success) {
      throw new Error(
        conversion.stderr || 'Could not prepare the WSL build directory.'
      );
    }

    const wslDirectory = conversion.stdout.trim();

    if (!wslDirectory.startsWith('/')) {
      throw new Error('WSL returned an invalid build directory.');
    }

    const sourceArguments = sourceFiles.map(file =>
      shellQuote(file.path)
    ).join(' ');

    const outputName = 'atorian-build-output';

    const script = [
      `cd ${shellQuote(wslDirectory)}`,
      `source ${shellQuote(QNX_CONFIG.environmentScript)}`,
      `qcc -V${target} ${isCpp ? '-x c++' : ''} -Wall -Wextra ${sourceArguments} -o ${outputName}`
    ].join(' && ');

    const result = await runProcess(
      'wsl.exe',
      [
        '-d',
        QNX_CONFIG.distribution,
        '--',
        'bash',
        '-lc',
        script
      ],
      { timeout: QNX_CONFIG.timeoutMs }
    );

    return {
      success: result.success,
      exitCode: result.exitCode,
      target,
      compiler: 'QNX SDP 8.0 qcc',
      output: result.stdout,
      errors: result.stderr,
      artifact: result.success
        ? path.join(buildDirectory, outputName)
        : null,
      note: 'Compilation result only. Runtime execution on a QNX target has not been performed.'
    };
  } finally {
    // Keep the build directory temporarily so successful artifacts
    // can be inspected and retrieved by the backend.
  }
}

async function buildIpcTestRunner(target = 'gcc_ntox86_64') {
  const allowedTargets = new Set(['gcc_ntox86_64']);

  if (!allowedTargets.has(target)) {
    throw new Error('IPC test runner currently supports gcc_ntox86_64 only.');
  }

  const sourcePath = path.join(
    process.cwd(),
    'qnx-ipc',
    'ipc_test_runner.c'
  );

  if (!fs.existsSync(sourcePath)) {
    throw new Error('IPC test runner source file was not found.');
  }

  fs.mkdirSync(QNX_CONFIG.buildRoot, { recursive: true });

  const buildDirectory = fs.mkdtempSync(
    path.join(QNX_CONFIG.buildRoot, 'ipc-test-')
  );

  const sourceName = 'ipc_test_runner.c';
  const headerPath = path.join(path.dirname(sourcePath), 'msg_defs.h');
  const outputName = 'atorian-ipc-test-runner';

  if (!fs.existsSync(headerPath)) {
    throw new Error('IPC message definitions header was not found.');
  }

  try {
    fs.copyFileSync(
      sourcePath,
      path.join(buildDirectory, sourceName)
    );

    fs.copyFileSync(
      headerPath,
      path.join(buildDirectory, 'msg_defs.h')
    );

    const conversion = await runProcess(
      'wsl.exe',
      [
        '-d',
        QNX_CONFIG.distribution,
        '--',
        'wslpath',
        '-a',
        buildDirectory.replace(/\\/g, '/')
      ],
      { timeout: 10000 }
    );

    if (!conversion.success) {
      throw new Error(
        conversion.stderr || 'Could not prepare the IPC build directory.'
      );
    }

    const wslDirectory = conversion.stdout.trim();

    if (!wslDirectory.startsWith('/')) {
      throw new Error('WSL returned an invalid IPC build directory.');
    }

    const script = [
      `cd ${shellQuote(wslDirectory)}`,
      `source ${shellQuote(QNX_CONFIG.environmentScript)}`,
      `qcc -V${target} -Wall -Wextra -Werror -O2 -static ${shellQuote(sourceName)} -o ${shellQuote(outputName)}`
    ].join(' && ');

    const result = await runProcess(
      'wsl.exe',
      [
        '-d',
        QNX_CONFIG.distribution,
        '--',
        'bash',
        '-lc',
        script
      ],
      { timeout: QNX_CONFIG.timeoutMs }
    );

    return {
      success: result.success,
      exitCode: result.exitCode,
      target,
      compiler: 'QNX SDP 8.0 qcc',
      output: result.stdout,
      errors: result.stderr,
      artifact: result.success
        ? path.join(buildDirectory, outputName)
        : null,
      note: 'Statically linked QNX IPC test runner. Runtime execution requires explicit approval.'
    };
  } finally {
    // Preserve the artifact for the existing artifact registry.
  }
}

module.exports = {
  QNX_CONFIG,
  validateProjectFiles,
  classifySourceFiles,
  buildProject,
  buildIpcTestRunner
};