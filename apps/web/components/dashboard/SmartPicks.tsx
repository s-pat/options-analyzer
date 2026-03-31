'use client';

import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Flame,
  ShieldCheck,
  Zap,
  ChevronRight,
  Globe,
  AlertTriangle,
} from 'lucide-react';
import { useRecommendations, useMacroOverview } from '@/hooks/useMarketData';
import { StockLoader } from '@/components/ui/StockLoader';
import { cn } from '@/lib/utils';
import type { OptionRecommendation, MacroEnvironment } from '@/lib/types';

// ─── Verdict helpers ──────────────────────────────────────────────────────────

type Tier = 'strong' | 'good' | 'ok';

function scoreTier(score: number): Tier {
  if (score >= 75) return 'strong';
  if (score >= 62) return 'good';
  return 'ok';
}

const TIER_STYLES: Record<Tier, { badge: string; glow: string; border: string; accent: string }> = {
  strong: {
    badge: 'bg-green-500/[0.15] text-green-400 border border-green-500/[0.25]',
    glow: 'bg-green-500/[0.04]',
    border: 'border-green-500/[0.15]',
    accent: 'bg-green-400',
  },
  good: {
    badge: 'bg-blue-500/[0.15] text-blue-400 border border-blue-500/[0.25]',
    glow: 'bg-blue-500/[0.04]',
    border: 'border-blue-500/[0.12]',
    accent: 'bg-blue-400',
  },
  ok: {
    badge: 'bg-white/[0.07] text-white/50 border border-white/[0.10]',
    glow: '',
    border: 'border-white/[0.08]',
    accent: 'bg-white/30',
  },
};

function tierLabel(tier: Tier, score: number): string {
  if (tier === 'strong') return 'Strong Buy';
  if (tier === 'good') return score >= 70 ? 'Buy' : 'Lean Buy';
  return 'Watch';
}

// ─── Sub-score pill ───────────────────────────────────────────────────────────

function SubScore({ label, value }: { label: string; value: number }) {
  const color =
    value >= 75 ? 'text-green-400' : value >= 55 ? 'text-blue-400/80' : 'text-white/30';
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className={cn('font-mono tabular-nums text-xs font-bold', color)}>
        {value.toFixed(0)}
      </span>
      <span className="text-[9px] uppercase tracking-wide text-white/25">{label}</span>
    </div>
  );
}

// ─── Individual pick card ─────────────────────────────────────────────────────

function PickCard({ rec, index }: { rec: OptionRecommendation; index: number }) {
  const tier = scoreTier(rec.score);
  const styles = TIER_STYLES[tier];
  const isCall = rec.optionType === 'call';
  const label = tierLabel(tier, rec.score);

  const expDate = new Date(rec.expiration * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });

  const costDisplay =
    rec.contractCost < 100
      ? `$${rec.contractCost.toFixed(0)}`
      : `$${(rec.contractCost / 100).toFixed(2)}k`.replace('.00k', 'k');

  const delayClass = index === 0 ? '' : index === 1 ? 'delay-75' : index === 2 ? 'delay-150' : 'delay-200';

  return (
    <Link
      href={`/options?symbol=${rec.stockSymbol}`}
      className={cn(
        'group relative flex flex-col rounded-2xl border p-4 gap-3',
        'transition-all duration-200',
        'hover:scale-[1.015] hover:shadow-lg hover:shadow-black/40',
        styles.glow || 'bg-white/[0.03]',
        styles.border,
        'animate-slide-up',
        delayClass,
      )}
    >
      {/* Top accent line */}
      <div className={cn('absolute top-0 left-4 right-4 h-[2px] rounded-b-full opacity-60', styles.accent)} />

      {/* Header: symbol + verdict */}
      <div className="flex items-start justify-between gap-2 pt-1">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-bold text-base text-white/95 font-mono tracking-tight">
              {rec.stockSymbol}
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide shrink-0',
                isCall
                  ? 'bg-green-500/[0.12] text-green-400 border border-green-500/[0.2]'
                  : 'bg-red-500/[0.12] text-red-400 border border-red-500/[0.2]',
              )}
            >
              {isCall ? (
                <TrendingUp className="h-2.5 w-2.5" />
              ) : (
                <TrendingDown className="h-2.5 w-2.5" />
              )}
              {rec.optionType}
            </span>
          </div>
          <div className="text-[11px] text-white/35 mt-0.5 font-mono">
            ${rec.strike.toFixed(0)} · {expDate} · {rec.dte}d
          </div>
        </div>

        {/* Verdict badge */}
        <span className={cn('shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider', styles.badge)}>
          {tier === 'strong' && <Flame className="h-2.5 w-2.5" />}
          {tier === 'good' && <ShieldCheck className="h-2.5 w-2.5" />}
          {tier === 'ok' && <Zap className="h-2.5 w-2.5" />}
          {label}
        </span>
      </div>

      {/* Rationale */}
      <p className="text-[11px] text-white/50 leading-relaxed line-clamp-2 flex-1">
        {rec.rationale || `IV Rank ${(rec.ivScore ?? 0).toFixed(0)} · Delta ${rec.delta.toFixed(2)} · ${rec.dte}d to expiry`}
      </p>

      {/* Sub-scores */}
      <div className="flex items-center justify-between border-t border-white/[0.06] pt-2.5 gap-1">
        <SubScore label="IV" value={rec.ivScore} />
        <div className="w-px h-5 bg-white/[0.06]" />
        <SubScore label="Tech" value={rec.techScore} />
        <div className="w-px h-5 bg-white/[0.06]" />
        <SubScore label="Liq" value={rec.liquidityScore} />
        <div className="w-px h-5 bg-white/[0.06]" />
        <SubScore label="Edge" value={rec.riskRewardScore} />
      </div>

      {/* Footer: cost + delta + CTA */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div>
            <div className="font-mono tabular-nums text-sm font-bold text-white/90">
              {costDisplay}
              <span className="text-[10px] text-white/25 font-normal ml-0.5">/contract</span>
            </div>
          </div>
          <div className="text-[11px] text-white/30 font-mono">
            δ {rec.delta.toFixed(2)}
          </div>
          <div className="text-[11px] text-white/30 font-mono">
            IV {(rec.impliedVolatility * 100).toFixed(0)}%
          </div>
        </div>
        <div
          className={cn(
            'flex items-center gap-1 text-[11px] font-medium',
            'text-white/30 group-hover:text-blue-400 transition-colors',
          )}
        >
          Analyze
          <ChevronRight className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
        </div>
      </div>
    </Link>
  );
}

// ─── Skeleton loader ──────────────────────────────────────────────────────────

function PickSkeleton() {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3 animate-pulse">
      <div className="flex items-start justify-between">
        <div className="space-y-1.5">
          <div className="shimmer h-4 w-20 rounded" />
          <div className="shimmer h-3 w-28 rounded" />
        </div>
        <div className="shimmer h-6 w-20 rounded-lg" />
      </div>
      <div className="shimmer h-8 w-full rounded" />
      <div className="flex gap-2 pt-1 border-t border-white/[0.06]">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="flex-1 space-y-1">
            <div className="shimmer h-3 w-full rounded" />
            <div className="shimmer h-2 w-full rounded" />
          </div>
        ))}
      </div>
      <div className="shimmer h-4 w-32 rounded" />
    </div>
  );
}

// ─── Macro environment banner ─────────────────────────────────────────────────

const MACRO_BANNER = {
  Favorable:   { bg: 'bg-green-500/[0.05] border-green-500/[0.15]',  dot: 'bg-green-400', text: 'text-green-400/80' },
  Neutral:     { bg: 'bg-blue-500/[0.04] border-blue-500/[0.12]',    dot: 'bg-blue-400',  text: 'text-blue-400/80'  },
  Caution:     { bg: 'bg-yellow-500/[0.04] border-yellow-500/[0.15]', dot: 'bg-yellow-400', text: 'text-yellow-400/80' },
  Unfavorable: { bg: 'bg-red-500/[0.04] border-red-500/[0.12]',      dot: 'bg-red-400',   text: 'text-red-400/80'  },
} as const;

function MacroBanner({ macro }: { macro: MacroEnvironment }) {
  const styles = MACRO_BANNER[macro.environmentLabel] ?? MACRO_BANNER.Neutral;
  const isWarning = macro.environmentLabel === 'Caution' || macro.environmentLabel === 'Unfavorable';

  return (
    <Link
      href="/macro"
      className={cn(
        'flex items-center gap-3 rounded-xl border px-4 py-2.5',
        'hover:opacity-80 transition-opacity',
        styles.bg,
      )}
    >
      <Globe className={cn('h-3.5 w-3.5 shrink-0', styles.text)} />
      <div className="flex-1 min-w-0">
        <span className={cn('text-[11px] font-medium', styles.text)}>
          Macro: {macro.environmentLabel}
        </span>
        <span className="text-[11px] text-white/30 ml-2 hidden sm:inline">
          {macro.environmentSummary}
        </span>
      </div>
      {isWarning && <AlertTriangle className="h-3 w-3 text-yellow-400/60 shrink-0" />}
      <div className="flex items-center gap-1.5 text-[10px] text-white/25 shrink-0">
        <div className={cn('w-1.5 h-1.5 rounded-full', styles.dot)} />
        VIX {macro.vix.price.toFixed(1)} · {macro.riskSentiment}
        <ChevronRight className="h-3 w-3 ml-0.5" />
      </div>
    </Link>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────

export function SmartPicks() {
  const { data, isLoading, error } = useRecommendations(20);
  const { data: macroData } = useMacroOverview();

  const picks = (data?.recommendations ?? [])
    .filter((r) => r.score >= 60)
    .slice(0, 6);

  return (
    <section className="space-y-3">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_2px_rgba(96,165,250,0.5)]" />
          <h2 className="text-sm font-semibold text-white/80">Top Trade Ideas</h2>
          <span className="text-xs text-white/25">highest-confidence picks right now</span>
        </div>
        <Link
          href="/today"
          className="flex items-center gap-1 text-[11px] text-white/30 hover:text-blue-400 transition-colors"
        >
          View all picks
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {/* Macro environment banner */}
      {macroData && <MacroBanner macro={macroData} />}

      {/* Loading */}
      {isLoading && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => <PickSkeleton key={i} />)}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] px-5 py-8 text-center">
          <p className="text-sm text-white/30">Could not load picks right now.</p>
        </div>
      )}

      {/* No qualifying picks */}
      {!isLoading && !error && picks.length === 0 && (
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] px-5 py-8 text-center">
          <p className="text-sm text-white/30">No high-confidence picks found at the moment.</p>
          <p className="text-xs text-white/20 mt-1">Check back during market hours.</p>
        </div>
      )}

      {/* Cards grid */}
      {picks.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {picks.map((rec, i) => (
            <PickCard key={rec.contractSymbol} rec={rec} index={i} />
          ))}
        </div>
      )}

      {/* Footer note */}
      {picks.length > 0 && (
        <p className="text-[10px] text-white/20 text-right">
          Algorithmic scores only — not financial advice. Always do your own research.
        </p>
      )}
    </section>
  );
}
