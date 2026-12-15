
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
    });
  }

  const backendUrl = process.env.ATORIAN_BACKEND_URL;
  const backendSecret = process.env.ATORIAN_BACKEND_SECRET;

  if (!backendUrl || !backendSecret) {
    return res.status(500).json({
      success: false,
      error: 'Backend connection is not configured.',
    });
  }

  try {
    const targetUrl = new URL('/api/qnx/runtime-status', backendUrl);
    targetUrl.search = new URL(req.url, 'https://local.invalid').search;

    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'x-atorian-secret': backendSecret,
        'ngrok-skip-browser-warning': 'true',
      },
    });

    const data = await response.text();

    res.status(response.status);
    res.setHeader(
      'Content-Type',
      response.headers.get('content-type') || 'application/json'
    );

    return res.send(data);
  } catch (error) {
    console.error('Runtime status proxy error:', error.message);

    return res.status(502).json({
      success: false,
      error: 'QNX runtime status service unavailable.',
    });
  }
}
