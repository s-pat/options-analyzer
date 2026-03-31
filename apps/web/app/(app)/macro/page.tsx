import dynamic from 'next/dynamic';
import { Header } from '@/components/layout/Header';
import { Globe } from 'lucide-react';

const MacroDashboard = dynamic(
  () => import('@/components/macro/MacroDashboard').then((m) => m.MacroDashboard),
  {
    loading: () => (
      <div className="space-y-4">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="rounded-2xl border border-white/[0.08] bg-white/[0.03] animate-pulse h-32" />
        ))}
      </div>
    ),
  },
);

export default function MacroPage() {
  return (
    <>
      <Header title="Macro Analytics" />
      <div className="flex-1 p-4 sm:p-6 space-y-5 overflow-x-hidden min-w-0">

        {/* Hero callout */}
        <div className="relative rounded-2xl border border-blue-500/[0.2] bg-blue-500/[0.05] p-5 overflow-hidden animate-slide-up">
          <div className="absolute -top-12 -right-12 w-40 h-40 bg-blue-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="relative flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/[0.15] border border-blue-500/[0.2] flex items-center justify-center shrink-0">
              <Globe className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <h2 className="font-semibold text-sm text-white/90 mb-1">Macro Environment for Options Buyers</h2>
              <p className="text-xs text-white/40 leading-relaxed max-w-xl">
                VIX regime, bond market signals, gold and dollar flow, and the upcoming economic calendar —
                all translated into plain-English guidance for sizing and timing mid-DTE options trades.
              </p>
            </div>
          </div>
        </div>

        {/* Main content */}
        <MacroDashboard />

      </div>
    </>
  );
}
