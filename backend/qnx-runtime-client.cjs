
const net = require('net');
const fs = require('fs');

const QNX_RUNTIME_HOST =
  process.env.QNX_RUNTIME_HOST || '127.0.0.1';

const QNX_RUNTIME_PORT =
  Number(process.env.QNX_RUNTIME_PORT || 18001);

const MAX_BINARY_SIZE = 5 * 1024 * 1024;
const MAX_OUTPUT_SIZE = 64 * 1024;
const CONNECTION_TIMEOUT_MS = 5000;
const EXECUTION_TIMEOUT_MS = 25000;

function runOnQnx(binaryPath) {
  return new Promise((resolve, reject) => {
    let binary;

    try {
      binary = fs.readFileSync(binaryPath);
    } catch (error) {
      return reject(
        new Error(`Cannot read executable: ${error.message}`)
      );
    }

    if (binary.length === 0 || binary.length > MAX_BINARY_SIZE) {
      return reject(
        new Error('Executable must be between 1 byte and 5 MB.')
      );
    }

    const socket = new net.Socket();
    let response = Buffer.alloc(0);
    let settled = false;
    let headerParsed = false;
    let expectedOutputLength = null;
    let exitCode = null;

    const cleanup = () => {
      socket.removeAllListeners();
      socket.destroy();
    };

    const fail = error => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };

    const succeed = output => {
      if (settled) return;
      settled = true;
      cleanup();

      resolve({
        success: exitCode === 0,
        exitCode,
        output: output.toString('utf8'),
        timedOut: exitCode === 124
      });
    };

    socket.setTimeout(EXECUTION_TIMEOUT_MS);

    socket.on('timeout', () => {
      fail(new Error('QNX runtime execution timed out.'));
    });

    socket.on('error', error => {
      fail(
        new Error(`QNX runtime connection failed: ${error.message}`)
      );
    });

   socket.on('connect', () => {
  const secret = process.env.QNX_RUNTIME_SECRET;

  if (!secret) {
    return fail(new Error('QNX runtime secret is not configured.'));
  }

  const requestHeader = Buffer.from(
    `ATORIAN-RUN\n${secret}\n${binary.length}\n`,
    'ascii'
  );

  socket.write(Buffer.concat([requestHeader, binary]));
});
    socket.on('data', chunk => {
      if (settled) return;

      response = Buffer.concat([response, chunk]);

      if (response.length > MAX_OUTPUT_SIZE + 128) {
        return fail(new Error('QNX response exceeded the allowed size.'));
      }

      if (!headerParsed) {
        const separator = response.indexOf('\n');

        if (separator === -1) return;

        const resultHeader = response
          .subarray(0, separator)
          .toString('ascii')
          .trim();

        const match = resultHeader.match(/^ATORIAN-RESULT (-?\d+)$/);

        if (!match) {
          return fail(new Error('Invalid QNX response header.'));
        }

        exitCode = Number(match[1]);

        const secondSeparator = response.indexOf('\n', separator + 1);

        if (secondSeparator === -1) return;

        const lengthText = response
          .subarray(separator + 1, secondSeparator)
          .toString('ascii')
          .trim();

        if (!/^\d+$/.test(lengthText)) {
          return fail(new Error('Invalid QNX output length.'));
        }

        expectedOutputLength = Number(lengthText);

        if (expectedOutputLength > MAX_OUTPUT_SIZE) {
          return fail(new Error('QNX output exceeded the 64 KB limit.'));
        }

        response = response.subarray(secondSeparator + 1);
        headerParsed = true;
      }

      if (
        headerParsed &&
        response.length >= expectedOutputLength
      ) {
        if (response.length !== expectedOutputLength) {
          return fail(new Error('Unexpected extra data in QNX response.'));
        }

        succeed(response);
      }
    });

    socket.on('end', () => {
      if (!settled) {
        fail(new Error('QNX agent closed the connection before completing its response.'));
      }
    });

    socket.connect({
      host: QNX_RUNTIME_HOST,
      port: QNX_RUNTIME_PORT
    });
  });
}

module.exports = { runOnQnx };
