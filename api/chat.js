function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { detail: 'Only POST requests are supported.' });
  }

  const backendBaseUrl = process.env.CHAT_API_URL || process.env.VITE_CHAT_API_URL;
  if (!backendBaseUrl) {
    return sendJson(res, 500, { detail: 'The chat backend URL is not configured.' });
  }

  let payload = req.body;
  if (typeof payload === 'string') {
    try {
      payload = JSON.parse(payload);
    } catch {
      return sendJson(res, 400, { detail: 'A valid JSON request body is required.' });
    }
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return sendJson(res, 400, { detail: 'A valid JSON request body is required.' });
  }

  let upstreamUrl;
  try {
    const baseUrl = new URL(backendBaseUrl);
    if (baseUrl.protocol !== 'https:') {
      return sendJson(res, 500, { detail: 'The chat backend URL must use HTTPS.' });
    }
    upstreamUrl = new URL(`${baseUrl.toString().replace(/\/+$/, '')}/chat`);
  } catch (error) {
    console.error('Invalid chat backend URL', error);
    return sendJson(res, 500, { detail: 'The chat backend URL is invalid.' });
  }

  let upstreamResponse;
  try {
    upstreamResponse = await fetch(upstreamUrl, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Tunnel-Skip-AntiPhishing-Page': 'true',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    console.error('Chat request could not reach the backend', error);
    const timedOut = error.name === 'TimeoutError';
    return sendJson(res, timedOut ? 504 : 502, {
      detail: timedOut
        ? 'The chat backend request timed out.'
        : 'Could not reach the chat backend.',
    });
  }

  const body = Buffer.from(await upstreamResponse.arrayBuffer());
  res.statusCode = upstreamResponse.status;
  res.setHeader(
    'Content-Type',
    upstreamResponse.headers.get('content-type') || 'application/json',
  );
  res.setHeader('Cache-Control', 'no-store');
  return res.end(body);
}
