'use client';

import { Header } from '@/components/layout/Header';
import { PrincipleRecs } from '@/components/principles/PrincipleRecs';
import { Card, CardContent } from '@/components/ui/card';
import { useStocks, useRecommendations } from '@/hooks/useMarketData';
import { BookOpen, AlertCircle, RefreshCw } from 'lucide-react';
import { StockLoader } from '@/components/ui/StockLoader';

export default function PrinciplesPage() {
  const { data: stocks, isLoading: stocksLoading, error: stocksError } = useStocks();
  const { data: recs, isLoading: recsLoading } = useRecommendations(50);

  const isLoading = stocksLoading || (!recs && recsLoading);

  return (
    <>
      <Header title="McMillan Principles" />
      <div className="flex-1 p-6 space-y-5">

        {/* Book attribution banner */}
        <div className="relative rounded-2xl border border-blue-500/[0.2] bg-blue-500/[0.05] p-5 overflow-hidden animate-slide-up">
          <div className="absolute -top-10 -right-10 w-36 h-36 bg-blue-500/[0.08] rounded-full blur-2xl pointer-events-none" />
          <div className="relative flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/[0.15] border border-blue-500/[0.2] flex items-center justify-center shrink-0">
              <BookOpen className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <h2 className="font-semibold text-sm text-white/90 mb-1">
                Recommendations Based on McMillan&apos;s 8 Core Principles
              </h2>
              <p className="text-xs text-white/40 leading-relaxed">
                Sourced from{' '}
                <span className="text-white/60 font-medium italic">Options as a Strategic Investment</span>
                {' '}by Lawrence G. McMillan — the definitive reference for serious options traders.
                Each principle is evaluated against live market data to surface aligned opportunities.
              </p>
              <div className="flex items-center gap-4 mt-2.5">
                <div className="flex items-center gap-1.5 text-[11px] text-white/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                  Green = principle active in current market
                </div>
                <div className="flex items-center gap-1 text-[11px] text-white/25">
                  <RefreshCw className="h-2.5 w-2.5" />
                  30s refresh
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Risk disclaimer */}
        <div className="flex items-start gap-3 rounded-xl border border-yellow-600/[0.2] bg-yellow-950/[0.1] px-4 py-3 animate-slide-up" style={{ animationDelay: '50ms' }}>
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-yellow-500/70" />
          <span className="text-xs text-yellow-500/70 leading-relaxed">
            Principle matching is algorithmic and educational — not financial advice.
            McMillan&apos;s strategies involve significant risk. Always size positions appropriately and do your own research.
          </span>
        </div>

        {/* Content */}
        {isLoading ? (
          <Card className="rounded-2xl border-white/[0.08] bg-white/[0.03] animate-slide-up" style={{ animationDelay: '100ms' }}>
            <CardContent className="flex flex-col items-center justify-center py-24 gap-3">
              <StockLoader
                size="md"
                message="Loading market data & recommendations…"
                subtitle="Evaluating McMillan conditions across the stock universe"
              />
            </CardContent>
          </Card>
        ) : stocksError ? (
          <Card className="rounded-2xl border-white/[0.08] bg-white/[0.03]">
            <CardContent className="flex items-center gap-3 py-8 text-destructive">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-medium text-sm">Failed to load market data</p>
                <p className="text-xs text-white/30 mt-1">{stocksError.message}</p>
              </div>
            </CardContent>
          </Card>
        ) : stocks ? (
          <div className="animate-slide-up" style={{ animationDelay: '100ms' }}>
            <PrincipleRecs stocks={stocks.stocks} recs={recs ?? []} />
          </div>
        ) : null}

      </div>
    </>
  );
}
