
const BASE_URL = 'https://www.qnx.com/developers/docs/8.0/';

const START_PAGES = [
  'com.qnx.doc.qnxsdp.nav/topic/bookset.html',
  'com.qnx.doc.qnxsdp.nav/topic/programming.html',
  'com.qnx.doc.neutrino.prog/topic/about.html',
  'com.qnx.doc.neutrino.sys_arch/topic/about.html',
  'com.qnx.doc.qnxsdp.quickstart/topic/about.html',
  'com.qnx.doc.neutrino.getting_started/topic/about.html',
  'com.qnx.doc.neutrino.lib_ref/topic/about.html',
  'com.qnx.doc.neutrino.utilities/topic/about.html',
  'com.qnx.doc.neutrino.lib_ref/topic/p/pthread_mutex_lock.html',
  'com.qnx.doc.neutrino.lib_ref/topic/p/pthread_mutex_init.html',
  'com.qnx.doc.neutrino.lib_ref/topic/p/pthread_mutex_unlock.html',
'com.qnx.doc.neutrino.lib_ref/topic/p/pthread_mutex_destroy.html',
  'com.qnx.doc.neutrino.building/topic/about.html',
  'com.qnx.doc.neutrino.lib_ref/topic/m/msgsend.html',
  'com.qnx.doc.neutrino.lib_ref/topic/m/msgreceive.html',
'com.qnx.doc.neutrino.lib_ref/topic/c/connectattach.html',
'com.qnx.doc.neutrino.lib_ref/topic/c/channelcreate.html',
'com.qnx.doc.neutrino.lib_ref/topic/c/connectdetach.html'
];



const MAX_PAGE_BYTES = 1024 * 1024;
const MAX_PAGES = 250;
const REQUEST_TIMEOUT = 10000;

function isAllowedQnxUrl(value) {
  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      url.hostname === 'www.qnx.com' &&
      url.pathname.startsWith('/developers/docs/8.0/') &&
      url.pathname.endsWith('.html')
    );
  } catch {
    return false;
  }
}

async function fetchQnxPage(url) {
  if (!isAllowedQnxUrl(url)) {
    throw new Error('URL is outside the approved QNX documentation area.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      redirect: 'error',
      headers: { Accept: 'text/html' }
    });

    if (!response.ok) {
      throw new Error(`QNX documentation returned HTTP ${response.status}.`);
    }

    const contentType = response.headers.get('content-type') || '';

    if (!contentType.includes('text/html')) {
      throw new Error('QNX documentation response is not HTML.');
    }

    const declaredSize = Number(response.headers.get('content-length') || 0);

    if (declaredSize > MAX_PAGE_BYTES) {
      throw new Error('QNX documentation page exceeds the size limit.');
    }

    const html = await response.text();

    if (Buffer.byteLength(html, 'utf8') > MAX_PAGE_BYTES) {
      throw new Error('QNX documentation page exceeds the size limit.');
    }

    return html;
  } finally {
    clearTimeout(timeout);
  }
}

function extractArticle(html) {
  const start = html.indexOf('<article');

  if (start === -1) return null;

  const end = html.indexOf('</article>', start);

  if (end === -1) return null;

  const article = html.slice(start, end);

  const title = article.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '';

  const text = article
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

  return {
    title: title.replace(/<[^>]*>/g, '').trim(),
    content: text
  };
}

function getCollectionPrefix(url) {
  const parsed = new URL(url);
  const match = parsed.pathname.match(
    /^(.*\/com\.qnx\.doc\.[^/]+\/topic\/)/
  );

  return match ? match[1] : null;
}

function extractCollectionLinks(html, currentUrl) {
  const prefix = getCollectionPrefix(currentUrl);

  if (!prefix) return [];

  const links = [...html.matchAll(/href=["']([^"']+)["']/gi)];
  const discovered = new Set();

  for (const match of links) {
    try {
      const nextUrl = new URL(match[1], currentUrl);
      nextUrl.hash = '';

      if (
        isAllowedQnxUrl(nextUrl.href) &&
        nextUrl.pathname.startsWith(prefix) &&
        nextUrl.pathname !== new URL(currentUrl).pathname
      ) {
        discovered.add(nextUrl.href);
      }
    } catch {
      // Ignore invalid links.
    }
  }

  return [...discovered];
}


function deduplicateDocuments(documents) {
  const uniqueDocuments = new Map();

  for (const doc of documents) {
    const existing = uniqueDocuments.get(doc.content);

    if (existing) {
      existing.sourceUrls.push(doc.url);
      continue;
    }

    uniqueDocuments.set(doc.content, {
      ...doc,
      sourceUrls: [doc.url]
    });
  }

  return [...uniqueDocuments.values()];
}

async function fetchPriorityDocuments() {
  const urls = START_PAGES.map(
    page => new URL(page, BASE_URL).href
  );

  const documents = [];
  let nextIndex = 0;
  const concurrency = 5;

  async function worker() {
    while (true) {
      const index = nextIndex++;

      if (index >= urls.length) return;

      const url = urls[index];

      try {
        const html = await fetchQnxPage(url);
        const article = extractArticle(html);

        if (article?.content) {
          documents.push({
            title: article.title || 'QNX Documentation',
            url,
            content: article.content
          });
        }
      } catch (error) {
        console.warn(
          'QNX priority documentation warning:',
          url,
          error.message
        );
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, urls.length) },
      () => worker()
    )
  );

  const uniqueDocuments = deduplicateDocuments(documents);

  console.log('QNX priority documentation retrieval:', {
    attempted: urls.length,
    retrieved: uniqueDocuments.length
  });

  return uniqueDocuments;
}

async function crawlQnxDocumentation() {
  const queue = START_PAGES.map(
    page => new URL(page, BASE_URL).href
  );

  const visited = new Set();
  const documents = [];
  const failed = [];

  while (queue.length > 0 && visited.size < MAX_PAGES) {
    const url = queue.shift();

    if (visited.has(url)) continue;

    visited.add(url);

    try {
      const html = await fetchQnxPage(url);
      const article = extractArticle(html);

      if (article?.content) {
        documents.push({
          title: article.title || 'QNX Documentation',
          url,
          content: article.content
        });
      }

      const links = extractCollectionLinks(html, url);

      for (const nextUrl of links) {
        if (!visited.has(nextUrl) && !queue.includes(nextUrl)) {
          queue.push(nextUrl);
        }
      }
    } catch (error) {
      failed.push({ url, error: error.message });
      console.warn(
        'QNX documentation retrieval warning:',
        error.message
      );
    }
  }

  console.log('QNX documentation crawl summary:', {
    retrieved: documents.length,
    attempted: visited.size,
    failed: failed.length,
    remaining: queue.length
  });

  const uniqueDocuments = deduplicateDocuments(documents);

  console.log('Documentation deduplication:', {
    before: documents.length,
    after: uniqueDocuments.length,
    duplicatesRemoved: documents.length - uniqueDocuments.length
  });

  return uniqueDocuments;
}

let documentationCache = null;
let documentationCacheTime = 0;
let priorityFetchPromise = null;
let backgroundCrawlPromise = null;

const DOCUMENTATION_CACHE_TTL = 60 * 60 * 1000;
function startBackgroundDocumentationCrawl() {
  if (backgroundCrawlPromise) return backgroundCrawlPromise;

  console.log('Starting background QNX documentation crawl.');

  backgroundCrawlPromise = crawlQnxDocumentation()
    .then(documents => {
      documentationCache = deduplicateDocuments([
        ...(documentationCache || []),
        ...documents
      ]);

      documentationCacheTime = Date.now();

      console.log('Background QNX documentation indexing completed:', {
        cachedDocuments: documentationCache.length
      });

      return documentationCache;
    })
   .catch(error => {
  console.warn(
    'Background QNX documentation crawl failed:',
    error.message
  );

  return documentationCache || [];
})
    .finally(() => {
      backgroundCrawlPromise = null;
    });

  return backgroundCrawlPromise;
}

async function getQnxDocumentation() {
  const now = Date.now();
if (
  documentationCache !== null &&
  documentationCache.length > 0 &&
  now - documentationCacheTime < DOCUMENTATION_CACHE_TTL
) {
  console.log('Using cached QNX documentation.');
  return documentationCache;
}

if (backgroundCrawlPromise) {
  console.log('Waiting for background QNX documentation crawl.');
  return backgroundCrawlPromise;
}

if (priorityFetchPromise) {
  return priorityFetchPromise;
}
  priorityFetchPromise = (async () => {
    console.log('Loading priority QNX documentation.');

    try {
      const documents = await fetchPriorityDocuments();

      documentationCache = deduplicateDocuments([
        ...(documentationCache || []),
        ...documents
      ]);

      documentationCacheTime = Date.now();

    const backgroundPromise = startBackgroundDocumentationCrawl();

return documentationCache.length > 0
  ? documentationCache
  : backgroundPromise;
    } catch (error) {
      console.warn(
        'Priority QNX documentation retrieval failed:',
        error.message
      );

      documentationCache = documentationCache || [];
      documentationCacheTime = Date.now();

     const backgroundPromise = startBackgroundDocumentationCrawl();

return documentationCache.length > 0
  ? documentationCache
  : backgroundPromise;
    }
  })().finally(() => {
    priorityFetchPromise = null;
  });

  return priorityFetchPromise;
}
function searchQnxDocuments(query, limit = 5) {
  if (typeof query !== 'string' || !query.trim()) {
    throw new Error('A documentation search query is required.');
  }

  const terms = [...new Set(
    query.toLowerCase().match(/[a-z0-9_]+/g) || []
  )];

  const stopWords = new Set([
    'qnx', 'the', 'a', 'an', 'is', 'are', 'was', 'were',
    'how', 'what', 'why', 'when', 'where', 'which',
   'to', 'of', 'in', 'on', 'for', 'and', 'or',
'with', 'do', 'does', 'can', 'i', 'my', 'me', 'it'
  ]);

  const searchTerms = terms.filter(term => !stopWords.has(term));

  if (searchTerms.length === 0) {
    throw new Error('Please provide more specific search terms.');
  }

  const safeLimit = Math.min(
    10,
    Math.max(1, Number.isInteger(limit) ? limit : 5)
  );

  return getQnxDocumentation().then(documents => {
    const results = documents.map(doc => {
      const title = doc.title.toLowerCase();
      const content = doc.content.toLowerCase();

      let score = 0;
      const matchedTerms = [];
      const titleTokens = new Set(
  (doc.title.match(/[A-Za-z0-9_]+/g) || []).flatMap(token => {
    const lowerToken = token.toLowerCase();

    const camelParts = token
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .toLowerCase()
      .split(/[_\s]+/);

    return [
      lowerToken,
      ...lowerToken.split('_'),
      ...camelParts
    ];
  })
);

      // Detect an exact technical API name, such as ConnectAttach.

      for (const term of searchTerms) {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

       const titleVariants = term === 'initialize'
  ? ['initialize', 'init']
  : [term];

const titleMatches = titleVariants.filter(variant =>
  titleTokens.has(variant)
).length;

        const contentMatches =
          (content.match(new RegExp(escaped, 'g')) || []).length;

        if (titleMatches > 0 || contentMatches > 0) {
          matchedTerms.push(term);
        }

        // Strong preference for title matches.
        score += titleMatches * 20;

        // Prevent repeated mentions from dominating relevance.
        score += Math.min(contentMatches, 3);
      }
// Strongly prioritize documents that explicitly reference the requested QNX header.
const headerRequested = /(?:<\s*)?sys\/neutrino\.h(?:\s*>)?/i.test(query);
const exactHeaderMatch = headerRequested && /\bsys\/neutrino\.h\b/i.test(content);

if (exactHeaderMatch) {
  score += 100;
}
      // Exact title match gets a substantial priority boost.
      const normalizedTitle = title
        .replace(/[^a-z0-9_]+/g, ' ')
        .trim();

      const normalizedTerms = searchTerms.join(' ');

      if (normalizedTitle === normalizedTerms) {
        score += 100;
      }
// Reward documents whose titles match more of the search terms.
const titleTerms = new Set(
  normalizedTitle.replace(/_/g, ' ').split(/\s+/)
);

const titleCoverage = searchTerms.filter(term => {
  const variants = term === 'initialize'
    ? ['initialize', 'init']
    : [term];

  return variants.some(variant => titleTerms.has(variant));
}).length;

score += (titleCoverage / searchTerms.length) * 60;

      // Reward coverage, but do not let it override title relevance.
      score += (matchedTerms.length / searchTerms.length) * 10;

      // Penalize generic documentation pages.
      if (title.includes('glossary')) score -= 20;
      if (title.startsWith('about ')) score -= 12;
      if (title.includes('table of contents')) score -= 15;

      return {
        title: doc.title,
        url: doc.url,
        sourceUrls: doc.sourceUrls || [doc.url],
        content: doc.content,
        score,
        matchedTerms
      };
    });

    const isApiLookup = /^[A-Za-z_][A-Za-z0-9_]*$/.test(query.trim());

return results
  .filter(result => result.score >= (isApiLookup ? 20 : 1))
  .sort((a, b) => b.score - a.score)
  .slice(0, safeLimit);
  });
}

module.exports = {
  getQnxDocumentation,
  searchQnxDocuments,
  extractArticle,
  isAllowedQnxUrl
};