
const http = require('http');
const { spawn, execFile } = require('child_process');
const { buildProject } = require('./qnx-build.cjs');
const fs = require('fs');
const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const Groq = require('groq-sdk');
const { inspectProject } = require('./project-inspector.cjs');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const genAI = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});
const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});
const GEMINI_MODEL =
  process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const GROQ_MODEL =
  process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const QNX_BASE =
  process.env.QNX_BASE || 'C:\\Users\\Uspakie\\qnx800';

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

    if (message.includes('implicit declaration of function') || message.includes('not declared')) {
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

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, 'http://127.0.0.1:3001');

  if (url.pathname === '/api/health' && req.method === 'GET') {
    res.writeHead(200);
    res.end(JSON.stringify({
      status: 'online',
      application: 'ATORIAN QNX Developer Assistant',
      message: 'Local backend is working'
    }));
    return;
  }

if (url.pathname === '/api/environment' && req.method === 'GET') {
const wslArgs = [
  '-d',
  'Ubuntu-24.04',
  '--',
  'bash',
  '-lc',
'source /home/uspakie/qnx800/qnxsdp-env.sh; qcc -V 2>&1; if command -v qemu-system-x86_64 >/dev/null 2>&1; then echo "ATORIAN_QEMU_PATH=$(command -v qemu-system-x86_64)"; qemu-system-x86_64 --version | head -n 1; else echo "ATORIAN_QEMU_NOT_FOUND"; fi; ps -C qemu-system-x86_64 -o pid=,comm= || true'
];
  execFile(
    'wsl.exe',
    wslArgs,
    {
      timeout: 15000,
      windowsHide: true,
      maxBuffer: 1024 * 1024
    },
    (error, stdout, stderr) => {
      const compilerOutput = `${stdout || ''}\n${stderr || ''}`;
const qemuDetected = compilerOutput.includes('ATORIAN_QEMU_PATH=');

const qemuPathMatch = compilerOutput.match(/ATORIAN_QEMU_PATH=(.+)/);

const qemuVersionMatch = compilerOutput.match(/QEMU emulator version ([^\s]+)/);

const qemu = {
  detected: qemuDetected,
  path: qemuPathMatch ? qemuPathMatch[1].trim() : null,
  version: qemuVersionMatch ? qemuVersionMatch[1] : null
};

const qnxVmMatch = compilerOutput.match(/(?:^|\n)(\d+)\s+qemu-system-x86_64\b/m);
const qemuRunningMatch = compilerOutput.match(/ATORIAN_QEMU_RUNNING_PID=(\d+)/);
const qnxRuntime = {
  running: Boolean(qnxVmMatch),
  pid: qnxVmMatch ? Number(qnxVmMatch[1]) : null,
  emulatorRunning: Boolean(qnxVmMatch || qemuRunningMatch),
  status: qnxVmMatch
    ? 'QEMU process running with QNX image'
    : qemuRunningMatch
      ? 'QEMU running; QNX image not confirmed'
      : 'QEMU not running'
};
const compilerDetected =
  !error && compilerOutput.includes('gcc_ntox86_64');

const installationDetected =
  !error &&
  compilerOutput.includes('QNX_HOST=/home/uspakie/qnx800/host/linux/x86_64') &&
  compilerOutput.includes('QNX_TARGET=/home/uspakie/qnx800/target/qnx');

      res.writeHead(200, {
        'Content-Type': 'application/json'
      });

      res.end(JSON.stringify({
        success: compilerDetected,

        installation: {
          detected: compilerDetected,
          platform: 'Ubuntu 24.04 via WSL2',
          path: '/home/uspakie/qnx800'
        },

        compiler: {
          detected: compilerDetected,
          name: 'QNX SDP 8.0 qcc',
          targets: compilerDetected
            ? [
                'gcc_ntox86_64',
                'gcc_ntoaarch64le'
              ]
            : []
        },
target: {
  detected: installationDetected &&
    compilerOutput.includes('QNX_TARGET=/home/uspakie/qnx800/target/qnx'),
  path: '/home/uspakie/qnx800/target/qnx',
  note: 'This confirms the QNX target directory is configured. It does not verify a physical QNX device or runtime.'
},

       environmentScript: {
  detected: compilerDetected,
  path: '/home/uspakie/qnx800/qnxsdp-env.sh'
},

qemu: qemu,
qnxRuntime: qnxRuntime,
        output: stdout || '',
        error: error ? (stderr || error.message) : null,

        note: 'Compiler availability is checked by executing qcc -V through WSL. This does not verify connection to a QNX device.'
      }));
    }
  );

  return;
}

  if (url.pathname === '/api/analyze-log' && req.method === 'POST') {
    let body = '';
    let tooLarge = false;

    req.on('data', chunk => {
      body += chunk.toString();

      if (Buffer.byteLength(body, 'utf8') > 1024 * 1024) {
        tooLarge = true;
        res.writeHead(413);
        res.end(JSON.stringify({
          error: 'Log is too large. Maximum size is 1 MB.'
        }));
        req.destroy();
      }
    });

    req.on('end', () => {
      if (tooLarge) return;

      try {
        const payload = JSON.parse(body);
        const log = payload.log;

        if (typeof log !== 'string' || !log.trim()) {
          res.writeHead(400);
          res.end(JSON.stringify({
            error: 'Please provide non-empty build log text.'
          }));
          return;
        }

        const result = parseBuildLog(log);

        res.writeHead(200);
        res.end(JSON.stringify(result));
      } catch {
        if (!res.headersSent) {
          res.writeHead(400);
          res.end(JSON.stringify({
            error: 'Invalid JSON request.'
          }));
        }
      }
    });

    return;
  }

  if (url.pathname === '/api/project/inspect' && req.method === 'POST') {
    let body = '';
    let tooLarge = false;

    req.on('data', chunk => {
      if (tooLarge) return;

      body += chunk.toString();

      if (Buffer.byteLength(body, 'utf8') > 2.5 * 1024 * 1024) {
        tooLarge = true;
        res.writeHead(413);
        res.end(JSON.stringify({
          error: 'Project upload exceeds the 2.5 MB request limit.'
        }));
      }
    });

    req.on('end', () => {
      if (tooLarge) return;

      try {
        const payload = JSON.parse(body);

        if (!Array.isArray(payload.files)) {
          res.writeHead(400);
          res.end(JSON.stringify({
            error: 'Request must contain a files array.'
          }));
          return;
        }

        const result = inspectProject(payload.files);

        res.writeHead(200);
        res.end(JSON.stringify(result));
      } catch (error) {
        res.writeHead(400);
        res.end(JSON.stringify({
          error: error.message || 'Project inspection failed.'
        }));
      }
    });

    return;
  }
if (url.pathname === '/api/build' && req.method === 'POST') {
  let body = '';
  let tooLarge = false;

  req.on('data', chunk => {
    if (tooLarge) return;

    body += chunk.toString();

    if (Buffer.byteLength(body, 'utf8') > 2.5 * 1024 * 1024) {
      tooLarge = true;
    }
  });

  req.on('end', async () => {
    if (tooLarge) {
      res.writeHead(413);
      res.end(JSON.stringify({
        success: false,
        error: 'Build upload exceeds the 2.5 MB request limit.'
      }));
      return;
    }

    try {
      const payload = JSON.parse(body);

      if (payload.approved !== true) {
        res.writeHead(403);
        res.end(JSON.stringify({
          success: false,
          error: 'Explicit approval is required before building.'
        }));
        return;
      }

      if (!Array.isArray(payload.files) || payload.files.length === 0) {
        res.writeHead(400);
        res.end(JSON.stringify({
          success: false,
          error: 'Please provide project source files.'
        }));
        return;
      }

      const result = await buildProject(
        payload.files,
        payload.target || 'gcc_ntox86_64'
      );

      res.writeHead(200);
      res.end(JSON.stringify({
        success: result.success,
        exitCode: result.exitCode,
        target: result.target,
        compiler: result.compiler,
        output: result.output,
        errors: result.errors,
        artifact: result.artifact ? path.basename(result.artifact) : null,
        note: result.note
      }));

    } catch (error) {
      res.writeHead(400);
      res.end(JSON.stringify({
        success: false,
        error: error.message || 'Build request failed.'
      }));
    }
  });

  return;
}

if (url.pathname === '/api/assistant/chat' && req.method === 'POST') {
  let body = '';

  req.on('data', chunk => {
    body += chunk;

    if (body.length > 20000) {
      req.destroy();
    }
  });

  req.on('end', async () => {
    try {
      const data = JSON.parse(body);

      if (
        typeof data.message !== 'string' ||
        !data.message.trim() ||
        data.message.length > 8000
      ) {
        res.writeHead(400);
        return res.end(JSON.stringify({
          success: false,
          error: 'Please provide a message of up to 8000 characters.'
        }));
      }

      const prompt = `
You are ATORIAN QNX Developer Assistant.

You help developers understand QNX 8.0, C/C++ development,
QNX project structures, build errors, and development tools.

Rules:
- Give technically accurate, practical answers.
- Never invent QNX APIs, commands, or documentation.
- Distinguish verified facts from assumptions.
- If you are unsure, say so.
- Do not claim to have inspected files or executed commands
  unless the application actually provided that capability.

User message:
${data.message.trim()}
`;

let reply;
let providerUsed = 'Google Gemini';
let modelUsed = GEMINI_MODEL;

const isTemporaryError = (error) => {
  const status = Number(error.status || error.code);

  return (
    [408, 429, 500, 502, 503, 504].includes(status) ||
    /fetch failed|timeout|timed out|ECONNRESET|ETIMEDOUT|EAI_AGAIN/i.test(
      error.message || ''
    )
  );
};

try {
  // 1. Primary: Gemini 3.8 Flash
  const result = await genAI.models.generateContent({
    model: GEMINI_MODEL,
    contents: prompt
  });

  reply = result.text;

} catch (primaryError) {
  if (!isTemporaryError(primaryError)) {
    throw primaryError;
  }

  console.warn(
    'ATORIAN: Gemini primary unavailable. Trying Flash-Lite.'
  );

  try {
    // 2. First fallback: Gemini Flash-Lite
    modelUsed = 'gemini-3.5-flash-lite';

    const result = await genAI.models.generateContent({
      model: modelUsed,
      contents: prompt
    });

    reply = result.text;

  } catch (fallbackError) {
    if (!isTemporaryError(fallbackError)) {
      throw fallbackError;
    }

    console.warn(
      'ATORIAN: Gemini Flash-Lite unavailable. Trying Groq.'
    );

    // 3. Second fallback: Groq
    const groqResult = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [
        {
          role: 'system',
          content: prompt.slice(0, prompt.lastIndexOf('User message:'))
        },
        {
          role: 'user',
          content: data.message.trim()
        }
      ]
    });

    providerUsed = 'Groq';
    modelUsed = groqResult.model || GROQ_MODEL;
    reply = groqResult.choices[0]?.message?.content;
  }
}

if (!reply) {
  throw new Error('AI provider returned an empty response.');
}

res.writeHead(200, {
  'Content-Type': 'application/json'
});

res.end(JSON.stringify({
  success: true,
  provider: providerUsed,
  model: modelUsed,
  reply
}));


    } catch (error) {
      console.error('ATORIAN AI provider error:', error.message);

      res.writeHead(502, {
        'Content-Type': 'application/json'
      });

      res.end(JSON.stringify({
        success: false,
        error: 'ATORIAN could not complete the request. Please try again.',
        details: error.status || 'Provider error'
      }));
    }
  });

  return;
}

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Route not found' }));
});

server.listen(3001, '127.0.0.1', () => {
  console.log('ATORIAN backend running at http://127.0.0.1:3001');
});
