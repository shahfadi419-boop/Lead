import proxyBackend, { PLATFORM_ENDPOINTS } from '../lib/backend-proxy.js';

const DASHBOARD_ENDPOINTS = new Set([
  ...PLATFORM_ENDPOINTS,
  'stats/web',
  'stats/messenger',
  'stats/whatsapp',
  'leads/web',
  'leads/messenger',
  'leads/whatsapp',
  'engagement/web',
  'engagement/messenger',
  'engagement/whatsapp',
]);

export default function handler(req, res) {
  return proxyBackend(req, res, {
    envName: 'REAL_ESTATE_API_URL',
    fallbackEnvName: 'VITE_REAL_ESTATE_API_URL',
    prefix: 'estate/',
    endpoints: DASHBOARD_ENDPOINTS,
  });
}
