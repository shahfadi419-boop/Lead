import proxyBackendStream from '../lib/backend-stream.js';

export default function handler(req, res) {
  const platform = req.query.platform;
  if (!['web', 'messenger', 'whatsapp'].includes(platform)) {
    res.statusCode = 400;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    return res.end(JSON.stringify({ detail: 'A valid dashboard platform is required.' }));
  }

  return proxyBackendStream(req, res, {
    envNames: [
      'VITE_REAL_ESTATE_SSE_BASE',
      'VITE_REAL_ESTATE_API_URL',
      'REAL_ESTATE_API_URL',
    ],
    path: 'estate/dashboard/stream',
    query: { platform },
  });
}
