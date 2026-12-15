
export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  const backendUrl = process.env.ATORIAN_BACKEND_URL;
  const backendSecret = process.env.ATORIAN_BACKEND_SECRET;

  if (!backendUrl || !backendSecret) {
    return res.status(500).json({
      success: false,
      error: 'Backend connection is not configured.',
    });
  }

  const targetUrl = new URL(
    req.url,
    backendUrl.replace(/\/$/, '') + '/'
  );

  try {
    const response = await fetch(targetUrl, {
      method: req.method,
      headers: {
        'Content-Type': req.headers['content-type'] || 'application/json',
        'x-atorian-secret': backendSecret,
        'ngrok-skip-browser-warning': 'true',
      },
      body: ['GET', 'HEAD'].includes(req.method)
        ? undefined
        : req,
      duplex: 'half',
    });

    res.status(response.status);

    const contentType = response.headers.get('content-type');
    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }

    const data = Buffer.from(await response.arrayBuffer());
    return res.end(data);
  } catch (error) {
    console.error('ATORIAN backend proxy error:', error.message);

    return res.status(502).json({
      success: false,
      error: 'Unable to reach the ATORIAN backend.',
    });
  }
}
