'use client';

import {
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Zap,
  Shield,
  Info,
  CalendarClock,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useMacroOverview } from '@/hooks/useMarketData';
import { StockLoader } from '@/components/ui/StockLoader';
import type { MacroEnvironment, MacroIndicator, MacroEvent } from '@/lib/types';

// ─── Environment gauge ────────────────────────────────────────────────────────

const ENV_STYLES = {
  Favorable:   { bar: 'from-green-500 to-emerald-400', badge: 'bg-green-500/[0.12] text-green-400 border-green-500/[0.25]', icon: CheckCircle2,   dot: 'bg-green-400', glow: 'shadow-[0_0_24px_4px_rgba(74,222,128,0.12)]' },
  Neutral:     { bar: 'from-blue-500 to-blue-400',    badge: 'bg-blue-500/[0.12] text-blue-400 border-blue-500/[0.25]',  icon: Info,            dot: 'bg-blue-400',  glow: 'shadow-[0_0_24px_4px_rgba(96,165,250,0.10)]' },
  Caution:     { bar: 'from-yellow-500 to-amber-400', badge: 'bg-yellow-500/[0.12] text-yellow-400 border-yellow-500/[0.25]', icon: AlertTriangle, dot: 'bg-yellow-400', glow: '' },
  Unfavorable: { bar: 'from-red-500 to-red-400',      badge: 'bg-red-500/[0.12] text-red-400 border-red-500/[0.25]',      icon: AlertTriangle,   dot: 'bg-red-400',   glow: '' },
} as const;

function EnvironmentGauge({ env }: { env: MacroEnvironment }) {
  const styles = ENV_STYLES[env.environmentLabel] ?? ENV_STYLES.Neutral;
  const Icon = styles.icon;

  return (
    <div className={cn(
      'relative rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6 overflow-hidden',
      'animate-slide-up',
    )}>
      {/* Background glow */}
      <div className="absolute -top-16 -right-16 w-48 h-48 bg-blue-600/[0.06] rounded-full blur-3xl pointer-events-none" />

      <div className="relative flex flex-col sm:flex-row sm:items-center gap-5">
        {/* Score circle */}
        <div className="flex items-center gap-4">
          <div className={cn(
            'relative w-20 h-20 rounded-full border-4 flex items-center justify-center shrink-0',
            env.environmentLabel === 'Favorable' ? 'border-green-500/40' :
            env.environmentLabel === 'Neutral'   ? 'border-blue-500/40' :
            env.environmentLabel === 'Caution'   ? 'border-yellow-500/40' :
                                                    'border-red-500/40',
            styles.glow,
          )}>
            <span className="font-mono font-bold text-2xl text-white/90">{env.environmentScore}</span>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1">
              <Icon className={cn('h-4 w-4', styles.badge.includes('green') ? 'text-green-400' : styles.badge.includes('yellow') ? 'text-yellow-400' : styles.badge.includes('red') ? 'text-red-400' : 'text-blue-400')} />
              <span className={cn('text-sm font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-lg border', styles.badge)}>
                {env.environmentLabel}
              </span>
            </div>
            <p className="text-xs text-white/50 max-w-sm leading-relaxed">{env.environmentSummary}</p>
          </div>
        </div>

        {/* Score bar */}
        <div className="sm:ml-auto sm:w-48 space-y-1.5">
          <div className="flex justify-between text-[10px] text-white/25 uppercase tracking-wide">
            <span>Unfavorable</span>
            <span>Favorable</span>
          </div>
          <div className="h-2 bg-white/[0.06] rounded-full overflow-hidden">
            <div
              className={cn('h-full rounded-full bg-gradient-to-r transition-all duration-700', styles.bar)}
              style={{ width: `${env.environmentScore}%` }}
            />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-white/30">
            <div className={cn('w-1.5 h-1.5 rounded-full animate-pulse', styles.dot)} />
            Risk sentiment: <span className="text-white/50 font-medium">{env.riskSentiment}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Signal badge ─────────────────────────────────────────────────────────────

function SignalBadge({ signal }: { signal: MacroIndicator['signal'] }) {
  if (signal === 'bullish') return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-green-500/[0.1] text-green-400 border border-green-500/[0.2]">
      <TrendingUp className="h-2.5 w-2.5" /> Bullish
    </span>
  );
  if (signal === 'bearish') return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-red-500/[0.1] text-red-400 border border-red-500/[0.2]">
      <TrendingDown className="h-2.5 w-2.5" /> Bearish
    </span>
  );
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide bg-white/[0.06] text-white/40 border border-white/[0.1]">
      <Minus className="h-2.5 w-2.5" /> Neutral
    </span>
  );
}

// ─── Individual indicator card ────────────────────────────────────────────────

function IndicatorCard({ ind, delay = '' }: { ind: MacroIndicator; delay?: string }) {
  const isPos = ind.changePercent >= 0;
  const changeColor = isPos ? 'text-green-400' : 'text-red-400';

  return (
    <div className={cn(
      'rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 space-y-3',
      'animate-slide-up', delay,
    )}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-xs text-white/30 uppercase tracking-wide">{ind.symbol}</div>
          <div className="text-sm font-medium text-white/80 mt-0.5 leading-tight">{ind.name}</div>
        </div>
        <SignalBadge signal={ind.signal} />
      </div>

      {/* Price */}
      <div className="flex items-end gap-2">
        <span className="font-mono tabular-nums text-lg font-bold text-white/90">
          {ind.symbol === '^VIX' ? ind.price.toFixed(2) : `$${ind.price.toFixed(2)}`}
        </span>
        <span className={cn('font-mono tabular-nums text-xs pb-0.5', changeColor)}>
          {isPos ? '+' : ''}{ind.changePercent.toFixed(2)}%
        </span>
        {ind.level !== '—' && (
          <span className="ml-auto text-[10px] text-white/30 border border-white/[0.08] rounded-md px-2 py-0.5 font-medium">
            {ind.level}
          </span>
        )}
      </div>

      {/* Implication */}
      <p className="text-[11px] text-white/45 leading-relaxed border-t border-white/[0.05] pt-2.5">
        {ind.implication}
      </p>
    </div>
  );
}

// ─── Indicators grid ──────────────────────────────────────────────────────────

const INDICATOR_DELAYS = ['', 'delay-75', 'delay-150', 'delay-200', 'delay-300'];

function IndicatorsGrid({ env }: { env: MacroEnvironment }) {
  const indicators = [env.vix, env.equities, env.bonds, env.gold, env.dollar];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {indicators.map((ind, i) => (
        <IndicatorCard key={ind.symbol} ind={ind} delay={INDICATOR_DELAYS[i]} />
      ))}
    </div>
  );
}

// ─── Options advice panel ─────────────────────────────────────────────────────

function AdvicePanel({ env }: { env: MacroEnvironment }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 animate-slide-up delay-100">
      {/* Advice */}
      <div className="rounded-2xl border border-blue-500/[0.12] bg-blue-500/[0.04] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-blue-500/[0.15] border border-blue-500/[0.2] flex items-center justify-center shrink-0">
            <Zap className="h-3.5 w-3.5 text-blue-400" />
          </div>
          <h3 className="text-xs font-semibold text-white/70 uppercase tracking-wide">Options Buying Advice</h3>
        </div>
        <ul className="space-y-2.5">
          {env.optionsAdvice.map((bullet, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[12px] text-white/55 leading-relaxed">
              <ChevronRight className="h-3 w-3 text-blue-400/60 mt-0.5 shrink-0" />
              {bullet}
            </li>
          ))}
        </ul>
      </div>

      {/* Risks */}
      <div className="rounded-2xl border border-yellow-500/[0.12] bg-yellow-500/[0.03] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-yellow-500/[0.12] border border-yellow-500/[0.18] flex items-center justify-center shrink-0">
            <Shield className="h-3.5 w-3.5 text-yellow-400/80" />
          </div>
          <h3 className="text-xs font-semibold text-white/70 uppercase tracking-wide">Key Macro Risks</h3>
        </div>
        <ul className="space-y-2.5">
          {env.keyRisks.map((risk, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[12px] text-white/55 leading-relaxed">
              <AlertTriangle className="h-3 w-3 text-yellow-400/60 mt-0.5 shrink-0" />
              {risk}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ─── Event calendar ───────────────────────────────────────────────────────────

const IMPACT_STYLES = {
  high:   { dot: 'bg-red-400',    badge: 'bg-red-500/[0.1] text-red-400 border-red-500/[0.2]',       label: 'High' },
  medium: { dot: 'bg-yellow-400', badge: 'bg-yellow-500/[0.1] text-yellow-400 border-yellow-500/[0.2]', label: 'Medium' },
  low:    { dot: 'bg-white/30',   badge: 'bg-white/[0.06] text-white/40 border-white/[0.1]',          label: 'Low' },
};

function EventRow({ event, isLast }: { event: MacroEvent; isLast: boolean }) {
  const impact = IMPACT_STYLES[event.impact] ?? IMPACT_STYLES.low;
  const isUrgent = event.daysUntil <= 7;

  const dateObj = new Date(event.date + 'T12:00:00Z');
  const dateLabel = dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });

  return (
    <div className={cn('flex items-start gap-4 py-3.5', !isLast && 'border-b border-white/[0.05]')}>
      {/* Date column */}
      <div className="w-24 shrink-0 text-right">
        <div className={cn('text-[11px] font-mono font-medium tabular-nums', isUrgent ? 'text-yellow-400' : 'text-white/50')}>
          {dateLabel}
        </div>
        <div className="text-[10px] text-white/25 mt-0.5">
          {event.daysUntil === 0 ? 'Today' : event.daysUntil === 1 ? 'Tomorrow' : `${event.daysUntil}d`}
        </div>
      </div>

      {/* Timeline dot */}
      <div className="flex flex-col items-center shrink-0 pt-1">
        <div className={cn('w-2 h-2 rounded-full', impact.dot, isUrgent && 'animate-pulse')} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium text-white/85">{event.event}</span>
          <span className={cn('inline-flex items-center px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wide border', impact.badge)}>
            {impact.label} Impact
          </span>
        </div>
        <p className="text-[11px] text-white/40 mt-1 leading-relaxed">{event.description}</p>
      </div>
    </div>
  );
}

function EventCalendar({ events }: { events: MacroEvent[] }) {
  if (events.length === 0) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-8 text-center animate-slide-up delay-150">
        <CalendarClock className="h-8 w-8 text-white/20 mx-auto mb-3" />
        <p className="text-sm text-white/30">No major events in the next 60 days.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 animate-slide-up delay-150">
      <div className="flex items-center gap-2 mb-4">
        <CalendarClock className="h-4 w-4 text-white/40" />
        <h3 className="text-sm font-semibold text-white/70">Upcoming Macro Events</h3>
        <span className="ml-auto text-[11px] text-white/25">{events.length} events in next 60 days</span>
      </div>
      <div>
        {events.map((event, i) => (
          <EventRow key={`${event.date}-${event.event}`} event={event} isLast={i === events.length - 1} />
        ))}
      </div>
    </div>
  );
}

// ─── DTE guidance card ────────────────────────────────────────────────────────

function DTEGuidance({ env }: { env: MacroEnvironment }) {
  // Find the next high-impact event
  const nextHighImpact = env.upcomingEvents.find(e => e.impact === 'high');
  const vixLevel = env.vix.price;

  let dteRec = '30–45 DTE';
  let dteReason = 'Balanced IV decay vs. time for the trade to develop.';

  if (vixLevel > 28) {
    dteRec = '21–30 DTE';
    dteReason = 'High VIX means expensive premium — shorter tenor reduces total cost and exposure.';
  } else if (vixLevel < 15) {
    dteRec = '45–60 DTE';
    dteReason = 'Low IV makes longer-dated options relatively cheap — more time for the thesis to play out.';
  }

  if (nextHighImpact && nextHighImpact.daysUntil <= 14) {
    dteRec = `${nextHighImpact.daysUntil + 5}–${nextHighImpact.daysUntil + 21} DTE`;
    dteReason = `${nextHighImpact.event} is in ${nextHighImpact.daysUntil} days — target expiry after the event to capture any IV expansion, then sell before it if possible.`;
  }

  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 space-y-3 animate-slide-up delay-200">
      <div className="flex items-center gap-2">
        <Clock className="h-4 w-4 text-white/40" />
        <h3 className="text-sm font-semibold text-white/70">Mid-DTE Guidance for Current Conditions</h3>
      </div>
      <div className="flex items-start gap-4">
        <div className="shrink-0 rounded-xl border border-blue-500/[0.2] bg-blue-500/[0.08] px-4 py-3 text-center">
          <div className="font-mono font-bold text-lg text-blue-400">{dteRec}</div>
          <div className="text-[10px] text-white/30 uppercase tracking-wide mt-0.5">Recommended</div>
        </div>
        <p className="text-[12px] text-white/50 leading-relaxed pt-1">{dteReason}</p>
      </div>
    </div>
  );
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function MacroSkeleton() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6 animate-pulse h-28" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4 h-36 animate-pulse" />
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-5 h-40 animate-pulse" />
        ))}
      </div>
    </div>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function MacroDashboard() {
  const { data, isLoading, error } = useMacroOverview();

  if (isLoading && !data) return (
    <div className="space-y-4">
      <div className="flex justify-center py-12">
        <StockLoader size="md" message="Fetching macro indicators…" />
      </div>
      <MacroSkeleton />
    </div>
  );

  if (error) return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-8 text-center">
      <AlertTriangle className="h-8 w-8 text-red-400/60 mx-auto mb-3" />
      <p className="text-sm text-white/40">Failed to load macro data. Check API connectivity.</p>
    </div>
  );

  if (!data) return null;

  const generatedAt = new Date(data.generatedAt).toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit',
  });

  return (
    <div className="space-y-4">
      {/* Timestamp */}
      <div className="flex items-center justify-between">
        <p className="text-xs text-white/25">
          Macro snapshot · Updated {generatedAt} · Refreshes every 2 min
        </p>
        <p className="text-[10px] text-white/20">Not financial advice</p>
      </div>

      {/* Environment gauge */}
      <EnvironmentGauge env={data} />

      {/* 5 indicators */}
      <IndicatorsGrid env={data} />

      {/* Advice + risks */}
      <AdvicePanel env={data} />

      {/* DTE guidance */}
      <DTEGuidance env={data} />

      {/* Event calendar */}
      <EventCalendar events={data.upcomingEvents} />
    </div>
  );
}
