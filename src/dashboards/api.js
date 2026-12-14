async function platformRequest(platform, endpoint, options = {}) {
  let response;
  let data;
  const endpointPath = platform === 'real-estate' ? `estate/${endpoint}` : endpoint;
  const baseUrls = {
    facebook: import.meta.env.DEV
      ? '/facebook-api'
      : '/api/facebook',
    'real-estate': import.meta.env.DEV
      ? '/real-estate-api'
      : '/api/real-estate',
    whatsapp: import.meta.env.DEV
      ? '/whatsapp-api'
      : '/api/whatsapp',
  };
  const baseUrl = baseUrls[platform];

  try {
    const isRemoteUrl = /^https?:\/\//i.test(baseUrl);
    const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
    const requestUrl = isRemoteUrl || import.meta.env.DEV &&
      (platform === 'facebook' || platform === 'real-estate' || platform === 'whatsapp')
      ? `${normalizedBaseUrl}/${endpointPath}?${new URLSearchParams(options.query)}`
      : `${normalizedBaseUrl}?${new URLSearchParams({ endpoint, ...options.query })}`;
    response = await fetch(requestUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });

    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error(`Could not reach the ${platform} backend for ${endpoint}.`, { cause: error });
  }

  if (!response.ok) {
    const detail = data && typeof data === 'object' && typeof data.detail === 'string'
      ? `: ${data.detail}`
      : '';
    throw new Error(`${platform} backend request failed (${response.status})${detail}`);
  }

  if (!data || typeof data !== 'object') {
    throw new Error(`${platform} backend returned an invalid response for ${endpoint}.`);
  }

  return data;
}

async function youtubeRequest(path, options = {}) {
  let response;
  let data;
  const baseUrl = import.meta.env.DEV
    ? '/youtube-api'
    : '/api/youtube';
  const query = new URLSearchParams(options.query);
  const requestUrl = import.meta.env.DEV
    ? `${baseUrl}/${path}${query.size ? `?${query}` : ''}`
    : `${baseUrl}?${new URLSearchParams({ endpoint: path, ...options.query })}`;

  try {
    response = await fetch(requestUrl, {
      cache: 'no-store',
      credentials: 'include',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });

    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error(`Could not reach the YouTube backend for ${path}.`, { cause: error });
  }

  if (!response.ok) {
    const detail = data && typeof data === 'object' && typeof data.detail === 'string'
      ? `: ${data.detail}`
      : '';
    throw new Error(`YouTube backend request failed (${response.status})${detail}`);
  }

  return data;
}

export function getYouTubePinnedAnalytics(options) {
  return youtubeRequest('analytics/pinned', {
    ...options,
    query: { max_comments: '100', max_replies: '50', ...options?.query },
  });
}

// --- Visa extraction trigger ---

export async function triggerVisaExtraction(options = {}) {
  const url = import.meta.env.DEV ? '/visa-api/extract' : '/api/visa-extract';
  const response = await fetch(url, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    signal: options.signal,
  });
  if (!response.ok) throw new Error(`Extraction trigger failed (${response.status})`);
  return response.json();
}

// --- Visa backend (ai-lead-generator on port 8000) ---

async function visaRequest(platform, endpoint, options = {}) {
  const isDevelopment = import.meta.env.DEV;
  const baseUrl = isDevelopment ? '/visa-api' : '/api/facebook';
  const query = new URLSearchParams({
    ...(isDevelopment ? {} : { endpoint }),
    platform,
    ...(options.query || {}),
  });
  const requestUrl = isDevelopment
    ? `${baseUrl}/${endpoint}?${query}`
    : `${baseUrl}?${query}`;
  let response, data;
  try {
    response = await fetch(requestUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });
    const text = await response.text();
    if (text) {
      try { data = JSON.parse(text); } catch { data = text; }
    }
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error(`Could not reach the visa backend for ${endpoint}.`, { cause: error });
  }
  if (!response.ok) {
    const detail = data && typeof data === 'object' && typeof data.detail === 'string'
      ? `: ${data.detail}` : '';
    throw new Error(`Visa backend request failed (${response.status})${detail}`);
  }
  if (data === null || data === undefined) {
    throw new Error(`Visa backend returned an invalid response for ${endpoint}.`);
  }
  return data;
}

// Wraps our backend's flat stats response into the by_platform shape the dashboard expects.
export async function getVisaStats(platform, options) {
  const raw = await visaRequest(platform, 'stats', options);
  return {
    by_platform: [{
      platform: raw.platform,
      leads: raw.total_leads,
      engaged_users: raw.engaged_users,
      total_messages: raw.total_messages,
      qualified: raw.total_leads,
    }],
  };
}

export function getVisaLeads(platform, options) {
  return visaRequest(platform, 'leads', {
    ...options,
    query: { ...options?.query, limit: '200' },
  });
}

// Wraps our backend's flat engagement response into the by_platform shape the dashboard expects.
export async function getVisaEngagement(platform, options) {
  const raw = await visaRequest(platform, 'engagement', options);
  return {
    by_platform: [raw],
    total_users: raw.total_users,
    buckets: raw.buckets,
  };
}

// --- Shared platform backend (existing devtunnel backends) ---

export function getPlatformStats(platform, options) {
  return platformRequest(platform, 'stats', options);
}

export function getPlatformLeads(platform, options) {
  return platformRequest(platform, 'leads', {
    ...options,
    query: { ...options?.query, limit: '200' },
  });
}

export function getPlatformEngagement(platform, options) {
  return platformRequest(platform, 'engagement', options);
}

export function getPlatformPageInfo(platform, options) {
  return platformRequest(platform, 'page-info', options);
}

export const ESTATE_DASHBOARD_API_URL = (
  import.meta.env.DEV ? '/real-estate-api' : '/api/real-estate'
);

async function estateDashboardRequest(endpoint, platform, options = {}) {
  const platformEndpoint = `${endpoint}/${platform}`;
  const query = new URLSearchParams(import.meta.env.DEV
    ? options.query
    : { endpoint: platformEndpoint, ...options.query });
  const requestUrl = import.meta.env.DEV
    ? `${ESTATE_DASHBOARD_API_URL}/estate/${platformEndpoint}${query.size ? `?${query}` : ''}`
    : `${ESTATE_DASHBOARD_API_URL}?${query}`;
  let response;
  let data;

  try {
    response = await fetch(requestUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    });
    const text = await response.text();
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error(`Could not reach the ${platform} dashboard backend for ${endpoint}.`, { cause: error });
  }

  if (!response.ok) {
    const detail = data && typeof data === 'object' && typeof data.detail === 'string'
      ? `: ${data.detail}`
      : '';
    throw new Error(`${platform} dashboard request failed (${response.status})${detail}`);
  }

  if (data === null || typeof data !== 'object') {
    throw new Error(`${platform} dashboard backend returned an invalid response for ${endpoint}.`);
  }

  return data;
}

export function getEstateDashboardStats(platform, options) {
  return estateDashboardRequest('stats', platform, options);
}

export function getEstateDashboardLeads(platform, options) {
  return estateDashboardRequest('leads', platform, {
    ...options,
    query: { ...options?.query, limit: '200' },
  }).then((data) => (Array.isArray(data) ? { leads: data } : data));
}

export function getEstateDashboardEngagement(platform, options) {
  return estateDashboardRequest('engagement', platform, options);
}
