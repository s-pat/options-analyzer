'use client';

import { useMemo, useState, type ComponentType } from 'react';
import Link from 'next/link';
import {
  TrendingUp, TrendingDown, Shield, BarChart3, Zap,
  Activity, Clock, ChevronRight, CheckCircle2, Circle,
  ArrowUpRight, ArrowDownRight, Minus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import type { Stock, OptionRecommendation } from '@/lib/types';

// ─────────────────────────────────────────────────────────────────────────────
// McMillan Principle Definitions
// Based on "Options as a Strategic Investment" by Lawrence G. McMillan
// ─────────────────────────────────────────────────────────────────────────────

interface Principle {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  description: string;
  condition: string;
  conditionDetail: string;
  strategies: string[];
  direction: 'bullish' | 'bearish' | 'neutral' | 'any';
  premiumSide: 'buy' | 'sell' | 'spread' | 'volatility';
  icon: ComponentType<{ className?: string }>;
  color: 'blue' | 'green' | 'red' | 'purple' | 'yellow' | 'orange' | 'emerald' | 'cyan';
  /** Is this principle currently active given the stock universe? */
  isActive: (stocks: Stock[]) => boolean;
  /** Count of stocks matching this principle */
  matchCount: (stocks: Stock[]) => number;
  /** Match a recommendation to this principle */
  matchRec: (rec: OptionRecommendation, stockMap: Map<string, Stock>) => boolean;
}

const PRINCIPLES: Principle[] = [
  {
    id: 'covered-writes',
    number: 1,
    title: 'Covered Call Writing',
    subtitle: 'Income Generation',
    description:
      "McMillan's cornerstone strategy: write slightly OTM calls against existing stock positions to generate 1–3% monthly income while reducing cost basis. Most effective when implied volatility is elevated relative to historical — options are overpriced and decay works in your favor.",
    condition: 'IV Rank > 50%, neutral-to-bullish trend',
    conditionDetail: 'Sell calls 5–15% OTM at 30–45 DTE. Target delta 0.25–0.40. Close at 50% profit.',
    strategies: ['Covered Call', 'Buy-Write', 'Diagonal Spread'],
    direction: 'bullish',
    premiumSide: 'sell',
    icon: TrendingUp,
    color: 'emerald',
    isActive: (stocks) => stocks.some((s) => s.ivRank > 50 && s.ema20 > s.ema50),
    matchCount: (stocks) => stocks.filter((s) => s.ivRank > 50 && s.ema20 > s.ema50).length,
    matchRec: (rec, stockMap) => {
      const s = stockMap.get(rec.stockSymbol);
      return (
        rec.optionType === 'call' &&
        rec.delta >= 0.2 && rec.delta <= 0.45 &&
        (s?.ivRank ?? 0) > 45
      );
    },
  },
  {
    id: 'buy-calls-trend',
    number: 2,
    title: 'Buying Calls in Uptrend',
    subtitle: 'Trend-Following with Leverage',
    description:
      'Purchase calls when the stock is in a confirmed uptrend and IV is below historical norms. McMillan emphasizes buying options only when they are cheap relative to expected moves — IV Rank below 40% signals that options are underpriced and offer favorable risk/reward.',
    condition: 'IV Rank < 40%, price > EMA50, RSI 45–68',
    conditionDetail: 'Buy calls 30–60 DTE. Target delta 0.40–0.60. Use bull call spread to reduce cost.',
    strategies: ['Long Call', 'Bull Call Spread', 'LEAPS Call'],
    direction: 'bullish',
    premiumSide: 'buy',
    icon: ArrowUpRight,
    color: 'blue',
    isActive: (stocks) => stocks.some((s) => s.ivRank < 40 && s.price > s.ema50 && s.rsi < 70),
    matchCount: (stocks) => stocks.filter((s) => s.ivRank < 40 && s.price > s.ema50 && s.rsi < 70).length,
    matchRec: (rec, stockMap) => {
      const s = stockMap.get(rec.stockSymbol);
      return (
        rec.optionType === 'call' &&
        (s?.ivRank ?? 100) < 45 &&
        (s?.price ?? 0) > (s?.ema50 ?? Infinity)
      );
    },
  },
  {
    id: 'protective-puts',
    number: 3,
    title: 'Protective Puts',
    subtitle: 'Portfolio Insurance',
    description:
      "Buy puts to protect long stock positions from downside risk. McMillan treats protective puts as insurance — the premium paid is the known, fixed cost of protection. Deploy when stocks are technically extended (high RSI) or after large gains to lock in profits.",
    condition: 'RSI > 68, stock extended above EMAs',
    conditionDetail: 'Buy puts 1–3 months out. Target delta –0.25 to –0.40. Roll down and out on rallies.',
    strategies: ['Protective Put', 'Married Put', 'Long Put'],
    direction: 'bearish',
    premiumSide: 'buy',
    icon: Shield,
    color: 'red',
    isActive: (stocks) => stocks.some((s) => s.rsi > 68 && s.price > s.ema20),
    matchCount: (stocks) => stocks.filter((s) => s.rsi > 68).length,
    matchRec: (rec, stockMap) => {
      const s = stockMap.get(rec.stockSymbol);
      return rec.optionType === 'put' && (s?.rsi ?? 0) > 65;
    },
  },
  {
    id: 'bull-spreads',
    number: 4,
    title: 'Bull Call Spreads',
    subtitle: 'Directional with Defined Risk',
    description:
      'Buy a lower-strike call, sell a higher-strike call. McMillan recommends vertical spreads when you have directional conviction but want to reduce the cost of the long option — ideal when IV is moderate and selling the upper call offsets meaningful premium.',
    condition: 'IV Rank 30–65%, confirmed uptrend (price > EMA50)',
    conditionDetail: 'Width = 5–10% of stock price. Long leg delta 0.40–0.55. Target 2:1 max gain:cost ratio.',
    strategies: ['Bull Call Spread', 'Bull Put Spread'],
    direction: 'bullish',
    premiumSide: 'spread',
    icon: BarChart3,
    color: 'blue',
    isActive: (stocks) =>
      stocks.some((s) => s.ivRank >= 30 && s.ivRank <= 65 && s.price > s.ema50),
    matchCount: (stocks) =>
      stocks.filter((s) => s.ivRank >= 30 && s.ivRank <= 65 && s.price > s.ema50).length,
    matchRec: (rec, stockMap) => {
      const s = stockMap.get(rec.stockSymbol);
      return (
        rec.optionType === 'call' &&
        (s?.ivRank ?? 0) >= 30 && (s?.ivRank ?? 0) <= 65 &&
        rec.delta >= 0.35 && rec.delta <= 0.60
      );
    },
  },
  {
    id: 'bear-spreads',
    number: 5,
    title: 'Bear Put Spreads',
    subtitle: 'Bearish with Cost Reduction',
    description:
      "Buy a higher-strike put, sell a lower-strike put to reduce the cost of the long put. McMillan's go-to defined-risk bearish strategy — selling the lower put eliminates much of the premium expense while maintaining a fully defined profit zone.",
    condition: 'IV Rank 30–65%, price < EMA50, bearish trend confirmed',
    conditionDetail: 'Width = 5–10% of stock price. Long leg delta –0.40 to –0.55. Close at 50% max profit.',
    strategies: ['Bear Put Spread', 'Bear Call Spread'],
    direction: 'bearish',
    premiumSide: 'spread',
    icon: ArrowDownRight,
    color: 'red',
    isActive: (stocks) =>
      stocks.some((s) => s.ivRank >= 30 && s.ivRank <= 65 && s.price < s.ema50),
    matchCount: (stocks) =>
      stocks.filter((s) => s.ivRank >= 30 && s.ivRank <= 65 && s.price < s.ema50).length,
    matchRec: (rec, stockMap) => {
      const s = stockMap.get(rec.stockSymbol);
      return (
        rec.optionType === 'put' &&
        (s?.ivRank ?? 0) >= 30 && (s?.ivRank ?? 0) <= 65 &&
        rec.delta <= -0.35 && rec.delta >= -0.60
      );
    },
  },
  {
    id: 'sell-volatility',
    number: 6,
    title: 'Sell Strangles / Straddles',
    subtitle: 'Harvest Elevated Premium',
    description:
      'Sell OTM strangles or ATM straddles when IV Rank is significantly elevated. McMillan demonstrates that high-IV options statistically overprice the expected move — option sellers collect this risk premium as IV mean-reverts after the event.',
    condition: 'IV Rank > 75%, no imminent binary catalyst',
    conditionDetail: 'Sell 1 SD OTM strangle at 30–45 DTE. Max risk = undefined. Always define risk via iron condor.',
    strategies: ['Short Strangle', 'Short Straddle', 'Iron Condor'],
    direction: 'neutral',
    premiumSide: 'sell',
    icon: Zap,
    color: 'purple',
    isActive: (stocks) => stocks.some((s) => s.ivRank > 75),
    matchCount: (stocks) => stocks.filter((s) => s.ivRank > 75).length,
    // Premium selling strategy — show stocks, not buy-side recs
    matchRec: () => false,
  },
  {
    id: 'buy-straddle',
    number: 7,
    title: 'Buy Straddles Before Catalysts',
    subtitle: 'Profit from Large Moves',
    description:
      'Simultaneously buy ATM calls and puts when expecting a large move in either direction. McMillan advocates straddles before earnings, FDA decisions, or major macro events when IV is still reasonable — the cost stays manageable while the payout can be significant.',
    condition: 'IV Rank < 30%, known catalyst 2–4 weeks away',
    conditionDetail: 'Buy ATM straddle 30–45 DTE before the event. Exit before IV crush. Target 50%+ move in underlying.',
    strategies: ['Long Straddle', 'Long Strangle'],
    direction: 'any',
    premiumSide: 'volatility',
    icon: Activity,
    color: 'yellow',
    isActive: (stocks) => stocks.some((s) => s.ivRank < 30),
    matchCount: (stocks) => stocks.filter((s) => s.ivRank < 30).length,
    matchRec: (rec, stockMap) => {
      const s = stockMap.get(rec.stockSymbol);
      return (s?.ivRank ?? 100) < 35 && rec.delta >= 0.40 && rec.delta <= 0.60;
    },
  },
  {
    id: 'theta-management',
    number: 8,
    title: 'Theta Decay Management',
    subtitle: '30–45 DTE Sweet Spot',
    description:
      'McMillan identifies the 30–45 DTE window as optimal for selling premium — theta decay accelerates into expiration while gamma risk remains manageable. Close shorts at 50% max profit. Never hold short options through earnings without hedging.',
    condition: 'Sell at 30–45 DTE, close at 50% profit or 21 DTE',
    conditionDetail: 'Roll to next cycle at 21 DTE if not yet at 50% profit. Buy back short strikes when stock moves 1 SD against you.',
    strategies: ['Covered Call', 'Cash-Secured Put', 'Credit Spread'],
    direction: 'any',
    premiumSide: 'sell',
    icon: Clock,
    color: 'orange',
    isActive: (stocks) => stocks.some((s) => s.ivRank > 40),
    matchCount: (stocks) => stocks.filter((s) => s.ivRank > 40).length,
    matchRec: (rec) => rec.dte >= 28 && rec.dte <= 52,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const COLOR_MAP = {
  blue:    { bg: 'bg-blue-500/[0.08]',    border: 'border-blue-500/[0.15]',    icon: 'text-blue-400',    badge: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
  green:   { bg: 'bg-green-500/[0.08]',   border: 'border-green-500/[0.15]',   icon: 'text-green-400',   badge: 'bg-green-500/10 text-green-400 border-green-500/20' },
  red:     { bg: 'bg-red-500/[0.08]',     border: 'border-red-500/[0.15]',     icon: 'text-red-400',     badge: 'bg-red-500/10 text-red-400 border-red-500/20' },
  purple:  { bg: 'bg-purple-500/[0.08]',  border: 'border-purple-500/[0.15]',  icon: 'text-purple-400',  badge: 'bg-purple-500/10 text-purple-400 border-purple-500/20' },
  yellow:  { bg: 'bg-yellow-500/[0.08]',  border: 'border-yellow-500/[0.15]',  icon: 'text-yellow-400',  badge: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' },
  orange:  { bg: 'bg-orange-500/[0.08]',  border: 'border-orange-500/[0.15]',  icon: 'text-orange-400',  badge: 'bg-orange-500/10 text-orange-400 border-orange-500/20' },
  emerald: { bg: 'bg-emerald-500/[0.08]', border: 'border-emerald-500/[0.15]', icon: 'text-emerald-400', badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  cyan:    { bg: 'bg-cyan-500/[0.08]',    border: 'border-cyan-500/[0.15]',    icon: 'text-cyan-400',    badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' },
};

function fmt(n: number, dec = 2) {
  return n.toFixed(dec);
}

// ─────────────────────────────────────────────────────────────────────────────
// Principle Card
// ─────────────────────────────────────────────────────────────────────────────

function PrincipleCard({
  principle,
  active,
  matchCount,
  selected,
  onClick,
}: {
  principle: Principle;
  active: boolean;
  matchCount: number;
  selected: boolean;
  onClick: () => void;
}) {
  const c = COLOR_MAP[principle.color];
  const Icon = principle.icon;

  return (
    <button
      onClick={onClick}
      className={cn(
        'relative text-left w-full rounded-2xl border p-4 transition-all duration-200 overflow-hidden',
        selected
          ? `${c.bg} ${c.border} ring-1 ring-inset ${c.border}`
          : 'bg-white/[0.02] border-white/[0.07] hover:bg-white/[0.04] hover:border-white/[0.12]',
      )}
    >
      {/* Number + status row */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={cn('w-8 h-8 rounded-xl border flex items-center justify-center shrink-0', selected ? `${c.bg} ${c.border}` : 'bg-white/[0.04] border-white/[0.08]')}>
            <Icon className={cn('h-4 w-4', selected ? c.icon : 'text-white/40')} />
          </div>
          <span className="text-[10px] font-mono text-white/25">#{principle.number}</span>
        </div>
        {active ? (
          <span className="flex items-center gap-1 text-[10px] font-medium text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">
            <CheckCircle2 className="h-2.5 w-2.5" />
            Active · {matchCount}
          </span>
        ) : (
          <span className="flex items-center gap-1 text-[10px] text-white/25 bg-white/[0.04] border border-white/[0.07] px-2 py-0.5 rounded-full">
            <Circle className="h-2.5 w-2.5" />
            Monitoring
          </span>
        )}
      </div>

      {/* Title */}
      <h3 className={cn('font-semibold text-sm mb-0.5', selected ? 'text-white' : 'text-white/80')}>
        {principle.title}
      </h3>
      <p className="text-[11px] text-white/35 mb-2">{principle.subtitle}</p>

      {/* Condition pill */}
      <div className={cn('inline-flex items-center text-[10px] px-2 py-0.5 rounded-lg border font-medium', c.badge)}>
        {principle.condition}
      </div>

      {/* Strategies */}
      <div className="flex flex-wrap gap-1 mt-2.5">
        {principle.strategies.map((s) => (
          <span key={s} className="text-[10px] text-white/30 bg-white/[0.04] border border-white/[0.06] px-1.5 py-0.5 rounded">
            {s}
          </span>
        ))}
      </div>

      {selected && (
        <div className="mt-3 pt-3 border-t border-white/[0.07]">
          <p className="text-[11px] text-white/50 leading-relaxed">{principle.description}</p>
          <p className="text-[11px] text-white/35 mt-2 leading-relaxed">
            <span className="text-white/50 font-medium">Execution: </span>
            {principle.conditionDetail}
          </p>
        </div>
      )}
    </button>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// High-IV Stock Card (for sell-volatility principle)
// ─────────────────────────────────────────────────────────────────────────────

function HighIVStockCard({ stock }: { stock: Stock }) {
  const trend = stock.price > stock.ema50 ? 'bullish' : stock.price < stock.ema50 ? 'bearish' : 'neutral';
  return (
    <Link
      href={`/options?symbol=${stock.symbol}`}
      className="group flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.12] px-4 py-3 transition-all duration-150"
    >
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-purple-500/[0.1] border border-purple-500/[0.2] flex items-center justify-center shrink-0">
          <span className="text-[10px] font-bold text-purple-400">{stock.symbol.slice(0, 3)}</span>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white/90">{stock.symbol}</span>
            <span className={cn(
              'text-[10px] font-medium px-1.5 py-0.5 rounded',
              trend === 'bullish' ? 'text-green-400 bg-green-500/10' : trend === 'bearish' ? 'text-red-400 bg-red-500/10' : 'text-white/40 bg-white/[0.05]',
            )}>
              {trend === 'bullish' ? '↑' : trend === 'bearish' ? '↓' : '↔'} {trend}
            </span>
          </div>
          <p className="text-[11px] text-white/35 mt-0.5">{stock.name}</p>
        </div>
      </div>
      <div className="flex items-center gap-4 text-right">
        <div>
          <p className="text-xs font-mono font-bold text-purple-400">{fmt(stock.ivRank, 0)}%</p>
          <p className="text-[10px] text-white/30">IV Rank</p>
        </div>
        <div>
          <p className="text-xs font-mono text-white/60">{fmt(stock.iv * 100, 0)}%</p>
          <p className="text-[10px] text-white/30">IV</p>
        </div>
        <div>
          <p className="text-xs font-mono text-white/60">{fmt(stock.hv30 * 100, 0)}%</p>
          <p className="text-[10px] text-white/30">HV30</p>
        </div>
        <ChevronRight className="h-3.5 w-3.5 text-white/20 group-hover:text-white/50 transition-colors" />
      </div>
    </Link>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Recommendation Card
// ─────────────────────────────────────────────────────────────────────────────

function RecCard({ rec, principle }: { rec: OptionRecommendation; principle: Principle }) {
  const c = COLOR_MAP[principle.color];
  const isCall = rec.optionType === 'call';

  return (
    <Link
      href={`/options?symbol=${rec.stockSymbol}`}
      className="group flex flex-col gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/[0.12] p-4 transition-all duration-150"
    >
      {/* Header row */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2.5">
          <div className={cn('w-9 h-9 rounded-xl border flex items-center justify-center shrink-0', c.bg, c.border)}>
            <span className="text-[10px] font-bold text-white/80">{rec.stockSymbol.slice(0, 3)}</span>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-white/90">{rec.stockSymbol}</span>
              <Badge
                variant="outline"
                className={cn('text-[10px] px-1.5 py-0', isCall ? 'border-green-500/30 text-green-400' : 'border-red-500/30 text-red-400')}
              >
                {isCall ? 'CALL' : 'PUT'}
              </Badge>
            </div>
            <p className="text-[11px] text-white/35">${fmt(rec.strike)} · {rec.dte}d</p>
          </div>
        </div>

        {/* Score */}
        <div className="text-right">
          <p className={cn('text-sm font-bold font-mono', c.icon)}>{rec.score}</p>
          <p className="text-[10px] text-white/30">score</p>
        </div>
      </div>

      {/* Greeks row */}
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          { label: 'Δ', value: fmt(rec.delta, 2) },
          { label: 'IV', value: `${fmt(rec.impliedVolatility * 100, 0)}%` },
          { label: 'θ', value: fmt(rec.theta, 2) },
          { label: 'cost', value: `$${rec.contractCost < 1000 ? fmt(rec.contractCost, 0) : (rec.contractCost / 1000).toFixed(1) + 'k'}` },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-lg bg-white/[0.03] py-1.5">
            <p className="text-[10px] text-white/30 font-mono">{label}</p>
            <p className="text-xs font-mono text-white/70 mt-0.5">{value}</p>
          </div>
        ))}
      </div>

      {/* Principle tag + rationale */}
      <div className="flex items-start gap-2">
        <span className={cn('shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded border', c.badge)}>
          #{principle.number}
        </span>
        <p className="text-[11px] text-white/40 leading-relaxed line-clamp-2">{rec.rationale}</p>
      </div>
    </Link>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Empty State
// ─────────────────────────────────────────────────────────────────────────────

function EmptyState({ principle }: { principle: Principle }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <Circle className="h-8 w-8 text-white/10 mb-3" />
      <p className="text-sm text-white/30 font-medium">No matching picks right now</p>
      <p className="text-xs text-white/20 mt-1 max-w-xs leading-relaxed">
        {principle.premiumSide === 'sell'
          ? `High-IV candidates for ${principle.strategies[0]} will appear here when market conditions align.`
          : `${principle.title} conditions aren't met in the current scan. Check back as market conditions change.`}
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Component
// ─────────────────────────────────────────────────────────────────────────────

interface PrincipleRecsProps {
  stocks: Stock[];
  recs: OptionRecommendation[];
}

export function PrincipleRecs({ stocks, recs }: PrincipleRecsProps) {
  const [selectedPrinciple, setSelectedPrinciple] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>('overview');

  // Build a stock lookup map
  const stockMap = useMemo(() => {
    const m = new Map<string, Stock>();
    for (const s of stocks) m.set(s.symbol, s);
    return m;
  }, [stocks]);

  // Compute active state and match counts per principle
  const principleStates = useMemo(
    () =>
      PRINCIPLES.map((p) => ({
        id: p.id,
        active: p.isActive(stocks),
        matchCount: p.matchCount(stocks),
      })),
    [stocks],
  );

  // Pre-compute matched recs per principle
  const recsByPrinciple = useMemo(() => {
    const out = new Map<string, OptionRecommendation[]>();
    for (const p of PRINCIPLES) {
      out.set(p.id, recs.filter((r) => p.matchRec(r, stockMap)));
    }
    return out;
  }, [recs, stockMap]);

  // High-IV stocks for sell-volatility principle
  const highIVStocks = useMemo(
    () => stocks.filter((s) => s.ivRank > 75).sort((a, b) => b.ivRank - a.ivRank).slice(0, 12),
    [stocks],
  );

  const activePrincipleCount = principleStates.filter((p) => p.active).length;

  const selected = selectedPrinciple ? PRINCIPLES.find((p) => p.id === selectedPrinciple) : null;

  return (
    <div className="space-y-6">

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Active Principles', value: `${activePrincipleCount} / 8`, color: 'text-green-400' },
          { label: 'Matching Picks', value: recs.length, color: 'text-blue-400' },
          { label: 'High-IV Stocks', value: stocks.filter((s) => s.ivRank > 60).length, color: 'text-purple-400' },
        ].map(({ label, value, color }) => (
          <div key={label} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 text-center">
            <p className={cn('text-2xl font-bold font-mono', color)}>{value}</p>
            <p className="text-[11px] text-white/30 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Tabs: Principles Overview vs filtered views */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl h-auto flex-wrap gap-1">
          <TabsTrigger value="overview" className="text-xs data-[state=active]:bg-white/[0.1] rounded-lg px-3 py-1.5">
            All Principles
          </TabsTrigger>
          {PRINCIPLES.map((p) => {
            const state = principleStates.find((s) => s.id === p.id);
            return (
              <TabsTrigger
                key={p.id}
                value={p.id}
                className="text-xs data-[state=active]:bg-white/[0.1] rounded-lg px-3 py-1.5 flex items-center gap-1.5"
              >
                {state?.active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 shrink-0" />
                )}
                #{p.number}
              </TabsTrigger>
            );
          })}
        </TabsList>

        {/* Overview tab: all principle cards */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {PRINCIPLES.map((p) => {
              const state = principleStates.find((s) => s.id === p.id)!;
              return (
                <PrincipleCard
                  key={p.id}
                  principle={p}
                  active={state.active}
                  matchCount={state.matchCount}
                  selected={selectedPrinciple === p.id}
                  onClick={() =>
                    setSelectedPrinciple((prev) => (prev === p.id ? null : p.id))
                  }
                />
              );
            })}
          </div>

          {/* Inline detail panel when a card is selected */}
          {selected && (
            <div className="mt-4">
              <PrincipleDetail
                principle={selected}
                recs={recsByPrinciple.get(selected.id) ?? []}
                highIVStocks={selected.id === 'sell-volatility' ? highIVStocks : []}
              />
            </div>
          )}
        </TabsContent>

        {/* Per-principle tabs */}
        {PRINCIPLES.map((p) => {
          const state = principleStates.find((s) => s.id === p.id)!;
          const matchedRecs = recsByPrinciple.get(p.id) ?? [];
          return (
            <TabsContent key={p.id} value={p.id} className="mt-4">
              <PrincipleCard
                principle={p}
                active={state.active}
                matchCount={state.matchCount}
                selected
                onClick={() => {}}
              />
              <div className="mt-4">
                <PrincipleDetail
                  principle={p}
                  recs={matchedRecs}
                  highIVStocks={p.id === 'sell-volatility' ? highIVStocks : []}
                />
              </div>
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Principle Detail — shows matching picks or high-IV stocks
// ─────────────────────────────────────────────────────────────────────────────

function PrincipleDetail({
  principle,
  recs,
  highIVStocks,
}: {
  principle: Principle;
  recs: OptionRecommendation[];
  highIVStocks: Stock[];
}) {
  const c = COLOR_MAP[principle.color];
  const showStocks = principle.id === 'sell-volatility';

  return (
    <div className={cn('rounded-2xl border p-5', c.bg, c.border)}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-white/80">
          {showStocks ? 'Premium Selling Candidates' : 'Matching Picks'}
        </h3>
        {showStocks ? (
          <span className="text-[11px] text-white/30">{highIVStocks.length} stocks · IV Rank &gt; 75%</span>
        ) : (
          <span className="text-[11px] text-white/30">{recs.length} contracts match</span>
        )}
      </div>

      {showStocks ? (
        highIVStocks.length > 0 ? (
          <div className="space-y-2">
            {highIVStocks.map((s) => (
              <HighIVStockCard key={s.symbol} stock={s} />
            ))}
          </div>
        ) : (
          <EmptyState principle={principle} />
        )
      ) : recs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {recs.slice(0, 12).map((r) => (
            <RecCard key={r.contractSymbol} rec={r} principle={principle} />
          ))}
        </div>
      ) : (
        <EmptyState principle={principle} />
      )}
    </div>
  );
}
