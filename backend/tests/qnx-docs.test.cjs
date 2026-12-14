
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  extractArticle,
  isAllowedQnxUrl
} = require('../qnx-docs.cjs');

// --------------------------------------------------
// QNX documentation URL validation
// --------------------------------------------------

test('accepts official QNX SDP 8.0 documentation URLs', () => {
  assert.equal(
    isAllowedQnxUrl(
      'https://www.qnx.com/developers/docs/8.0/com.qnx.doc.neutrino.prog/topic/about.html'
    ),
    true
  );
});

test('rejects external documentation URLs', () => {
  assert.equal(
    isAllowedQnxUrl('https://example.com/documentation.html'),
    false
  );
});

test('rejects non-HTTPS documentation URLs', () => {
  assert.equal(
    isAllowedQnxUrl(
      'http://www.qnx.com/developers/docs/8.0/example.html'
    ),
    false
  );
});

test('rejects QNX documentation outside SDP 8.0', () => {
  assert.equal(
    isAllowedQnxUrl(
      'https://www.qnx.com/developers/docs/7.1/example.html'
    ),
    false
  );
});

test('rejects non-HTML documentation URLs', () => {
  assert.equal(
    isAllowedQnxUrl(
      'https://www.qnx.com/developers/docs/8.0/example.pdf'
    ),
    false
  );
});

test('rejects malformed URLs', () => {
  assert.equal(isAllowedQnxUrl('not-a-valid-url'), false);
});

// --------------------------------------------------
// QNX article extraction
// --------------------------------------------------

test('extracts an article title and text content', () => {
  const html = `
    <html>
      <body>
        <article>
          <h1>Message Passing</h1>
          <p>QNX supports message passing between processes.</p>
        </article>
      </body>
    </html>
  `;

  const result = extractArticle(html);

  assert.equal(result.title, 'Message Passing');
  assert.match(
    result.content,
    /QNX supports message passing between processes/
  );
});

test('removes HTML markup from extracted article content', () => {
  const html = `
    <article>
      <h1>QNX Development</h1>
      <p>Use <strong>QCC</strong> to compile applications.</p>
    </article>
  `;

  const result = extractArticle(html);

  assert.equal(
    result.content,
    'QNX Development Use QCC to compile applications.'
  );
});

test('removes scripts and styles from article content', () => {
  const html = `
    <article>
      <h1>QNX APIs</h1>
      <script>alert('test');</script>
      <style>.hidden { display: none; }</style>
      <p>ConnectAttach establishes a connection.</p>
    </article>
  `;

  const result = extractArticle(html);

  assert.doesNotMatch(result.content, /alert/);
  assert.doesNotMatch(result.content, /display: none/);
  assert.match(result.content, /ConnectAttach/);
});

test('decodes supported HTML entities', () => {
  const html = `
    <article>
      <h1>QNX &amp; Development</h1>
      <p>QNX&nbsp;uses &lt;QCC&gt; and &quot;C&quot;.</p>
    </article>
  `;

  const result = extractArticle(html);

  assert.equal(result.title, 'QNX &amp; Development');
  assert.match(result.content, /QNX uses <QCC> and "C"/);
});

test('returns null when an article is missing', () => {
  assert.equal(
    extractArticle('<html><body>No article here.</body></html>'),
    null
  );
});

test('returns null when an article is not closed', () => {
  assert.equal(
    extractArticle('<article><h1>Incomplete article</h1>'),
    null
  );
});
