import React from 'react';
import { MessageSquare, Bot } from 'lucide-react';
import { ChannelIcon } from '../common/ChannelIcon';
import { CHANNELS_INFO } from '../../data/scenarios';
import { analytics } from '../../services/analytics';

const CHANNEL_ORDER = ['facebook', 'whatsapp', 'youtube', 'website', 'tiktok', 'instagram'];
const COMING_SOON_CHANNELS = new Set(['tiktok', 'instagram']);

export function ChannelGrid({ onNavigate }) {
  const channels = [...CHANNELS_INFO].sort(
    (first, second) => CHANNEL_ORDER.indexOf(first.id) - CHANNEL_ORDER.indexOf(second.id),
  );

  const openChannel = (channel) => {
    analytics.track('conversation_selected', { channel: channel.id, source: 'channel_grid' });
    if (channel.id === 'website') {
      onNavigate('dashboard', 'website');
      return;
    }
    onNavigate(
      ['facebook', 'whatsapp', 'youtube'].includes(channel.id) ? 'dashboard' : 'experience',
      channel.id,
    );
  };

  return (
    <section id="channels-section" className="py-20 bg-white border-b border-slate-100 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-white px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-cyan-800">
            Multi-Channel Architecture
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-950 tracking-[-0.035em]">
            One Intelligence. Every Channel.
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            LeadHive AI unifies incoming conversations across major social and direct customer touchpoints, applying unified qualification and prioritization without fragmentation.
          </p>
        </div>

        {/* 6-Channel Grid */}
        <div className="grid grid-cols-1 auto-rows-fr gap-6 mt-14 md:grid-cols-2 lg:grid-cols-3">
          {channels.map((ch) => {
            const isComingSoon = COMING_SOON_CHANNELS.has(ch.id);

            return (
              <div
                key={ch.id}
                role={isComingSoon ? undefined : 'button'}
                tabIndex={isComingSoon ? undefined : 0}
                aria-label={isComingSoon ? undefined : `Open ${ch.name} ${ch.id === 'website' ? 'dashboard' : 'sandbox'}`}
                onClick={isComingSoon ? undefined : () => openChannel(ch)}
                onKeyDown={isComingSoon ? undefined : (event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openChannel(ch);
                  }
                }}
                className={`group relative h-full rounded-2xl border p-6 transition-all flex flex-col ${
                  isComingSoon
                    ? 'border-slate-200 bg-slate-50 shadow-none'
                    : 'cursor-pointer border-slate-200 bg-white shadow-subtle hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2'
                }`}
              >
                <div className={isComingSoon ? 'opacity-55 grayscale' : ''}>
                  {/* Card Header */}
                  <div className="flex items-center pb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <ChannelIcon channel={ch.id} className="w-10 h-10 rounded-xl" />
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">{ch.name}</h3>
                          {isComingSoon && (
                            <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                              Coming Soon
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">{ch.interactionType}</p>
                      </div>
                    </div>
                  </div>

                  {/* Channel Description */}
                  <p className="mt-4 min-h-[2.625rem] line-clamp-2 text-sm font-medium leading-normal text-slate-700">
                    {ch.description}
                  </p>

                  {/* Illustrative Conversation Preview Card */}
                  <div className="mt-4 p-3 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-semibold flex items-center gap-1">
                        <MessageSquare className="w-3 h-3 text-slate-400" />
                        Inbound Preview
                      </span>
                      <span className="italic text-[10px]">Simulated activity</span>
                    </div>
                    <p className="min-h-[2.5rem] line-clamp-2 rounded-lg border border-slate-100 bg-white p-2 text-xs leading-relaxed text-slate-700 shadow-xs">
                      "{ch.previewText}"
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-brand-700 font-medium pt-0.5">
                      <Bot className="w-3.5 h-3.5 text-brand-500" />
                      <span>LeadHive extracts intent & validates budget</span>
                    </div>
                  </div>
                </div>

              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
