import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, MessageCircle, RefreshCw } from 'lucide-react';
import { OPEN_CHAT_EVENT } from '../components/common/ChatWidget';
import {
  getEstateDashboardEngagement,
  getEstateDashboardLeads,
  getEstateDashboardStats,
  ESTATE_DASHBOARD_API_URL,
} from './api';

const EMPTY_SOURCE = {
  stats: null,
  leads: null,
  engagement: null,
  pageInfo: null,
  errors: {},
};

const PLATFORM_LABELS = {
  facebook: 'Facebook',
  whatsapp: 'WhatsApp Business',
  website: 'Website Chat',
};

const METRICS = [
  { label: 'Total Leads', key: 'total_leads' },
  { label: 'Engaged Users', key: 'engaged_users' },
  { label: 'Total Messages', key: 'total_messages' },
  { label: 'Qualified Leads', key: 'qualified_leads' },
];

function formatMetric(value) {
  return typeof value === 'number' && Number.isFinite(value)
    ? value.toLocaleString()
    : '—';
}

function formatCell(value) {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}

function formatSummary(value) {
  if (value === null || value === undefined || value === '') return '—';

  const text = String(value)
    .replace(/^\s*-\s*/gm, '')
    .replace(/\*/g, '')
    .replace(/\n{3,}/g, '\n\n');
  const lines = text.split(/\r?\n/);
  return lines.map((line, index) => (
    <span key={`line-${index}`}>
      {line}
      {index < lines.length - 1 && <br />}
    </span>
  ));
}


const LEAD_STATUS_LABELS = {
  qualified_ready_for_call: '🔥 Hot Lead',
  hot_lead: '🔥 Hot Lead',
  hot: '🔥 Hot Lead',
  qualified_missing_call_time: '📞 Qualified Lead',
  qualified: '📞 Qualified Lead',
  warm_missing_contact_details: '📇 No Details Lead',
  warm_missing_contact: '📵 No Contact Lead',
  warm_lead: '🌤️ Warm Lead',
  warm: '🌤️ Warm Lead',
  new: '✨ New Lead',
};

function formatLeadStatus(status) {
  if (typeof status !== 'string' || !status.trim()) return status;
  const normalized = status.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return LEAD_STATUS_LABELS[normalized] || status;
}

function maskPhone(phone) {
  const s = String(phone).replace(/\s+/g, '');
  if (s.length <= 6) return '****';
  return s.slice(0, 4) + ' **** ' + s.slice(-3);
}

function getLeadTimestamp(lead) {
  const timestamp = lead.created_at ?? lead.createdAt ?? lead.updated_at ?? lead.timestamp;
  if (typeof timestamp === 'number') return timestamp;
  if (typeof timestamp !== 'string' || !timestamp.trim()) return Number.NEGATIVE_INFINITY;
  const parsed = Date.parse(timestamp);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

function formatLeadDateTime(lead) {
  const timestamp = getLeadTimestamp(lead);
  if (!Number.isFinite(timestamp)) return '—';

  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp);
}

const PLATFORM_ALIASES = {
  facebook: new Set(['facebook', 'facebook messenger', 'messenger', 'fb']),
  whatsapp: new Set(['whatsapp', 'whatsapp business', 'wa']),
  website: new Set(['web', 'website', 'website chat', 'web chat', 'webchat']),
};

function matchesPlatform(value, platform) {
  const normalized = String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ');
  return PLATFORM_ALIASES[platform]?.has(normalized) || false;
}

function filterLeadsByPlatform(data, platform) {
  const leads = Array.isArray(data.leads) ? data.leads : null;
  const filteredLeads = leads
    ? leads.filter((lead) => matchesPlatform(lead.platform || lead.channel, platform))
    : data.leads;
  const hasDifferentPlatformOnly = platform === 'facebook'
    && Boolean(leads?.length)
    && leads.every((lead) => {
      const channel = lead.platform || lead.channel;
      return channel && !matchesPlatform(channel, platform);
    });

  if (!hasDifferentPlatformOnly) {
    return { ...data, leads: filteredLeads };
  }

  return {
    ...data,
    stats: null,
    leads: filteredLeads,
    engagement: null,
    sourceMismatch: 'This backend returned Website Chat leads for the Facebook dashboard. Configure VITE_REAL_ESTATE_API_URL to use the Facebook Real Estate backend.',
  };
}

function MetricCards({ stats, loading, label }) {
  return (
    <section
      aria-label={`${label} metrics`}
      className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-4"
    >
      {METRICS.map(({ label: metricLabel, key }, index) => (
        <div
          key={key}
          className={`min-h-24 px-5 py-5 sm:px-6 ${
            index > 0 ? 'border-l border-slate-200' : ''
          } ${index === 2 ? 'max-md:border-l-0' : ''} ${
            index > 1 ? 'max-md:border-t border-slate-200' : ''
          }`}
        >
          <p className="text-sm text-slate-500">{metricLabel}</p>
          <p className="mt-2 text-2xl font-semibold leading-none text-slate-900">
            {loading && !stats ? 'Loading…' : formatMetric(stats?.[key])}
          </p>
        </div>
      ))}
    </section>
  );
}

function LeadsTable({ data, loading, label }) {
  const leads = Array.isArray(data.leads)
    ? data.leads
      .map((lead, index) => ({ lead, index, timestamp: getLeadTimestamp(lead) }))
      .sort((a, b) => b.timestamp - a.timestamp || a.index - b.index)
      .map(({ lead }) => lead)
    : [];
  const leadsLoading = loading && data.leads === null && !data.errors.leads;
  const sharedColumns = [
    { label: 'Name', value: (lead) => lead.name },
    { label: 'Phone', value: (lead) => lead.phone ? maskPhone(lead.phone) : '—' },
  ];
  const sourceColumns = ['Real Estate', 'Website Chat', 'WhatsApp Business'].includes(label)
    ? [
      ...sharedColumns,
      { label: 'Property Type', value: (lead) => lead.property_type },
      { label: 'City / Area', value: (lead) => lead.city_or_area },
      { label: 'Budget', value: (lead) => lead.budget_range || lead.budget },
      { label: 'Preferred Call Time', value: (lead) => lead.preferred_call_time },
      { label: 'Platform', value: (lead) => lead.platform },
      { label: 'Status', value: (lead) => formatLeadStatus(lead.stage) },
      { label: 'Summary', value: (lead) => lead.summary || '—' },
    ]
    : label === 'Visa'
      ? [
        ...sharedColumns,
        { label: 'Visa Interest', value: (lead) => lead.visa_interest },
        { label: 'Country', value: (lead) => lead.country },
        { label: 'Preferred Call Time', value: (lead) => lead.preferred_calling_time || lead.preferred_call_time },
        { label: 'Platform', value: (lead) => lead.platform },
        { label: 'Status', value: (lead) => formatLeadStatus(lead.lead_status || lead.stage) },
        { label: 'Summary', value: (lead) => lead.summary || '—' },
      ]
      : [
        ...sharedColumns,
        { label: 'Interest', value: (lead) => lead.visa_interest || lead.property_type },
        { label: 'Country', value: (lead) => lead.country },
        { label: 'Preferred Call Time', value: (lead) => lead.preferred_calling_time || lead.preferred_call_time },
        { label: 'Platform', value: (lead) => lead.platform },
        { label: 'Status', value: (lead) => formatLeadStatus(lead.lead_status || lead.stage) },
        { label: 'Summary', value: (lead) => lead.summary || '—', render: formatSummary },
      ];
  const columns = [
    ...sourceColumns,
    { label: 'Date & Time', value: formatLeadDateTime },
  ];

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
        <h3 className="text-sm font-semibold text-slate-900">{label} Leads</h3>
        <span className="text-xs text-slate-500">
          {data.errors.leads ? 'Error loading leads' : `${leads.length} leads`}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1150px] border-collapse text-center">
          <thead>
            <tr className="border-b border-slate-200">
              {columns.map(({ label: columnLabel }) => (
                <th
                  key={columnLabel}
                  scope="col"
                  className="whitespace-nowrap border-r border-slate-300 px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.12em] text-slate-700 last:border-r-0"
                >
                  {columnLabel}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {leads.length ? leads.map((lead, index) => (
              <tr
                key={lead.thread_id || lead.id || `${label}-${index}`}
                className="border-b border-slate-300 last:border-0"
              >
                {columns.map(({ label: columnLabel, value }) => (
                  <td
                    key={columnLabel}
                    className={
                      columnLabel === 'Summary'
                        ? 'w-[360px] min-w-[360px] max-w-[360px] whitespace-normal border-r border-slate-300 px-4 py-3 text-left align-top text-sm leading-6 text-slate-600 last:border-r-0'
                        : 'whitespace-nowrap border-r border-slate-300 px-4 py-3 text-sm text-slate-600 last:border-r-0'
                    }
                  >
                    {columnLabel === 'Summary'
                      ? formatSummary(value(lead))
                      : formatCell(value(lead))}
                  </td>
                ))}
              </tr>
            )) : (
              <tr>
                <td colSpan={columns.length} className="px-5 py-7 text-center text-sm text-slate-500">
                  {leadsLoading
                    ? `Loading ${label} leads…`
                    : data.errors.leads
                      ? `Could not load ${label} leads. Use Refresh to try again.`
                      : `No ${label} leads yet.`}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LiveExperienceLink({ label, href, platform, displayPhoneNumber, linkText }) {
  const isWhatsApp = platform === 'whatsapp';
  const text = isWhatsApp
    ? linkText || 'WhatsApp Experience Center'
    : linkText || 'Facebook Experience Center';

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${label} ${text}`}
      className={`inline-flex min-h-14 w-[420px] max-w-full items-center justify-center gap-3 rounded-xl border-2 px-5 py-3 text-center text-base font-bold shadow-md transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
        isWhatsApp
          ? 'border-emerald-500 bg-[#25D366] text-white hover:border-emerald-600 hover:bg-emerald-600 focus-visible:ring-emerald-500'
          : 'border-[#1877F2] bg-[#1877F2] text-white hover:border-[#166FE5] hover:bg-[#166FE5] focus-visible:ring-blue-500'
      }`}
    >
      <span
        aria-hidden="true"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white ${
          isWhatsApp ? 'bg-white/20' : 'bg-white/20'
        }`}
      >
        {isWhatsApp ? 'W' : 'f'}
      </span>
      <span className="flex flex-col items-center whitespace-nowrap leading-tight">
        <span>{text}</span>
        {displayPhoneNumber && (
          <span className="mt-1 text-sm font-semibold">{displayPhoneNumber}</span>
        )}
      </span>
      <ExternalLink size={18} className="shrink-0" aria-hidden="true" />
    </a>
  );
}

function SourceDashboard({ label, data, loading, showConnectionStatus }) {
  const engagement = data.engagement || {};
  const buckets = Array.isArray(engagement.buckets) ? engagement.buckets : [];

  return (
    <section aria-label={`${label} dashboard`} className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-xl font-bold text-slate-900">{label}</h2>
        {showConnectionStatus && (
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
            data.errors.stats
              || data.sourceMismatch
              ? 'bg-red-50 text-red-700'
              : data.stats
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-slate-100 text-slate-600'
          }`}>
            {data.errors.stats || data.sourceMismatch
              ? 'Connection unavailable'
              : data.stats
                ? 'Connected'
                : 'Connecting…'}
          </span>
        )}
      </div>

      {data.sourceMismatch && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {data.sourceMismatch}
        </p>
      )}
      {Object.keys(data.errors).length > 0 && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Some {label} data could not be loaded. Check this backend connection and use Refresh to try again.
        </p>
      )}
      {data.hasUnsegmentedEngagement && (
        <p className="text-xs text-slate-500">
          Separate {label} engagement data is not available from the backend.
        </p>
      )}

      <MetricCards
        stats={data.stats}
        loading={loading}
        label={label}
      />
      <LeadsTable data={data} loading={loading} label={label} />

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-sm font-semibold text-slate-900">
            {label} Engagement
          </h3>
          <p className="mt-1 text-xs text-slate-500">Engagement grouped by conversation depth</p>
        </div>
        <div className="space-y-4 px-5 py-6">
          {data.errors.engagement ? (
            <p className="text-sm text-red-600">Could not load engagement data. Use Refresh to try again.</p>
          ) : buckets.length ? buckets.map((bucket) => (
            <div key={bucket.label} className="flex items-center gap-3 text-sm">
              <span className="w-32 shrink-0 text-slate-600">{bucket.label}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-500"
                  style={{ width: `${Math.min(Math.max(Number(bucket.percentage) || 0, 0), 100)}%` }}
                />
              </div>
              <span className="w-12 text-right text-slate-500">{formatMetric(bucket.users)}</span>
            </div>
          )) : (
            <p className="text-sm text-slate-500">
              {loading && data.engagement === null
                ? 'Loading engagement data…'
                : data.hasUnsegmentedEngagement
                  ? `Separate ${label} engagement data is not available from the backend.`
                  : 'No engagement data yet.'}
            </p>
          )}
          <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-5">
            <div>
              <p className="text-sm text-slate-500">Conversion Rate</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {typeof data.stats?.qualified_leads === 'number' &&
                typeof engagement.total_users === 'number'
                  ? `${(engagement.total_users
                    ? (data.stats.qualified_leads / engagement.total_users) * 100
                    : 0).toFixed(1)}%`
                  : '—'}
              </p>
            </div>
            <div className="text-center">
              <p className="text-sm text-slate-500">Total Qualified</p>
              <p className="mt-1 text-xl font-bold text-emerald-600">
                {formatMetric(data.stats?.qualified_leads)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-slate-500">Total Users</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatMetric(engagement.total_users)}
              </p>
            </div>
          </div>
        </div>
      </section>
    </section>
  );
}

export function SharedChannelDashboard({ platform, onNavigate }) {
  const [dashboard, setDashboard] = useState({});
  const [loading, setLoading] = useState(true);
  const [sourceReady, setSourceReady] = useState(false);
  const activeRequest = useRef(null);
  const loadedSources = useRef(new Set());

  const source = platform === 'facebook'
    ? 'messenger'
    : platform === 'website'
      ? 'web'
      : 'whatsapp';

  const loadSource = useCallback(async (source, signal, force = false) => {
    if (!force && loadedSources.current.has(source)) return true;

    const requests = [
      ['stats',      () => getEstateDashboardStats(source, { signal })],
      ['leads',      () => getEstateDashboardLeads(source, { signal })],
      ['engagement', () => getEstateDashboardEngagement(source, { signal })],
    ];

    setDashboard((current) => ({
      ...current,
      [source]: current[source] || { ...EMPTY_SOURCE },
    }));

    let allRequestsSucceeded = true;
    await Promise.all(requests.map(async ([key, request]) => {
      try {
        const value = await request();
        if (signal.aborted) return;
        setDashboard((current) => {
          const sourceData = current[source] || { ...EMPTY_SOURCE };
          const errors = { ...sourceData.errors };
          delete errors[key];
          return {
            ...current,
            [source]: { ...sourceData, [key]: value, errors },
          };
        });
      } catch (error) {
        if (signal.aborted) return;
        allRequestsSucceeded = false;
        console.error(`[${source} dashboard] Could not load ${key}`, error);
        setDashboard((current) => {
          const sourceData = current[source] || { ...EMPTY_SOURCE };
          return {
            ...current,
            [source]: {
              ...sourceData,
              errors: { ...sourceData.errors, [key]: error },
            },
          };
        });
      }
    }));

    if (!signal.aborted && allRequestsSucceeded) loadedSources.current.add(source);
    return !signal.aborted && allRequestsSucceeded;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    activeRequest.current = controller;
    setSourceReady(false);
    setLoading(!loadedSources.current.has(source));
    loadSource(source, controller.signal).then((loaded) => {
      if (controller.signal.aborted) return;
      setSourceReady(loaded);
      setLoading(false);
      if (activeRequest.current === controller) activeRequest.current = null;
    });

    return () => {
      controller.abort();
      if (activeRequest.current === controller) activeRequest.current = null;
    };
  }, [loadSource, platform]);

  // SSE updates only the selected platform's stats, engagement, and leads.
  useEffect(() => {
    if (!sourceReady) return;
    const encodedPlatform = encodeURIComponent(source);
    const streamUrl = import.meta.env.DEV
      ? `/real-estate-sse/estate/dashboard/stream?platform=${encodedPlatform}`
      : `/api/real-estate-stream?platform=${encodedPlatform}`;
    const es = new EventSource(streamUrl);

    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        setDashboard((current) => ({
          ...current,
          [source]: { ...payload, errors: {} },
        }));
      } catch (error) {
        console.error(`[SSE ${source}] parse error`, error);
      }
    };

    es.onerror = () => console.warn(`[SSE ${source}] connection error, browser will retry`);

    return () => es.close();
  }, [source, sourceReady]);

  const refreshDashboard = async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setSourceReady(false);
    loadedSources.current.delete(source);
    let loaded = false;
    try {
      loaded = await loadSource(source, controller.signal, true);
    } finally {
      if (controller.signal.aborted) return;
      setSourceReady(loaded);
      setLoading(false);
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  };

  const title = PLATFORM_LABELS[platform];
  const whatsappNumber = (
    import.meta.env.VITE_WHATSAPP_NUMBER || '923099104811'
  ).replace(/\D/g, '');
  const whatsappLiveExperienceUrl = whatsappNumber ? `https://wa.me/${whatsappNumber}` : null;
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-slate-900"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              Back to LeadHive
            </button>
            <p className="text-sm text-slate-500">
              {new Intl.DateTimeFormat('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              }).format(new Date())}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              {platform === 'facebook' ? 'Facebook Lead Dashboard' : `${title} Lead Dashboard`}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {platform === 'facebook'
                ? 'Facebook Real Estate lead performance and engagement overview.'
                : 'Lead performance and engagement overview.'}
            </p>
          </div>
          <div className="flex flex-wrap items-start gap-3">
            <button
              type="button"
              onClick={refreshDashboard}
              disabled={loading}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
              Refresh
            </button>
          </div>
        </header>

        <section
          aria-label="Live experiences"
          className="flex min-h-10 flex-wrap items-center gap-3"
        >
          {platform === 'facebook' && (
            <LiveExperienceLink
              label="Real Estate"
              href="https://www.facebook.com/messages/t/1451401514714679"
              platform="facebook"
              linkText="Click for live experience"
            />
          )}
          {platform === 'whatsapp' && whatsappLiveExperienceUrl && (
            <LiveExperienceLink
              label="WhatsApp Business"
              href={whatsappLiveExperienceUrl}
              platform="whatsapp"
            />
          )}
          {platform === 'website' && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event(OPEN_CHAT_EVENT))}
              aria-label="Open Website Chat live experience"
              className="inline-flex min-h-14 w-[420px] max-w-full items-center justify-center gap-3 rounded-xl border-2 border-brand-600 bg-brand-500 px-5 py-3 text-center text-base font-bold text-white shadow-md transition hover:-translate-y-0.5 hover:border-brand-700 hover:bg-brand-600 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/20">
                <MessageCircle size={18} aria-hidden="true" />
              </span>
              <span>Click for live experience</span>
            </button>
          )}
        </section>

        {platform === 'facebook' ? (
          <SourceDashboard
            label="Real Estate"
            data={filterLeadsByPlatform(dashboard[source] || EMPTY_SOURCE, 'facebook')}
            loading={loading}
            showConnectionStatus
          />
        ) : platform === 'website' ? (
          <SourceDashboard
            label="Website Chat"
            data={filterLeadsByPlatform(dashboard[source] || EMPTY_SOURCE, 'website')}
            loading={loading}
            showConnectionStatus
          />
        ) : (
          <SourceDashboard
            label={title}
            data={filterLeadsByPlatform(dashboard[source] || EMPTY_SOURCE, 'whatsapp')}
            loading={loading}
            showConnectionStatus
          />
        )}
      </div>
    </main>
  );
}
