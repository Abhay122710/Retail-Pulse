import React, { useEffect, useState } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { unifiedDataStore } from '../services/dataStore';
import { retailPulseApiService } from '../services/retailPulseApiService';
import {
  Sparkles,
  RefreshCw,
  CheckCircle2
} from 'lucide-react';

export const PulseAIPage: React.FC = () => {
  const { selectedSource, selectSource, isConnectorConnected, backendAnomalies } = useDashboard();
  const [dateRange, setDateRange] = useState<'7d' | '30d' | 'all'>('30d');
  const [generating, setGenerating] = useState(false);

  const [insights, setInsights] = useState(() =>
    unifiedDataStore.getAIInsights(selectedSource, dateRange)
  );

  useEffect(() => {
    const base = unifiedDataStore.getAIInsights(selectedSource, dateRange);
    if (backendAnomalies.length > 0) {
      const topAnom = backendAnomalies[0];
      base.sections.evidenceFromData.keyDrivers = [
        ...base.sections.evidenceFromData.keyDrivers.slice(0, 2),
        `Live ML Anomaly Alert (${topAnom.metric}): ${topAnom.explanation}`
      ];
    }
    setInsights(base);
  }, [selectedSource, dateRange, backendAnomalies]);

  const handleRefreshInsights = async () => {
    setGenerating(true);
    try {
      const fresh = unifiedDataStore.getAIInsights(selectedSource, dateRange);
      if (isConnectorConnected) {
        const aiResp = await retailPulseApiService.askPulseAI(
          `Provide an executive summary including anomalies and revenue drivers for ${selectedSource}`,
          selectedSource
        );
        const summaryTxt = (aiResp as any)?.answer || aiResp?.data?.answer || aiResp?.data?.response;
        if (summaryTxt) {
          fresh.sections.whatHappened.summary = `${summaryTxt}`;
        }
      }
      setInsights(fresh);
    } finally {
      setGenerating(false);
    }
  };

  const handleSourceChange = (src: any) => {
    selectSource(src);
  };

  const handleRangeChange = (range: '7d' | '30d' | 'all') => {
    setDateRange(range);
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn pb-12">

      {/* 1. Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading tracking-tight">
              AI Business Insights
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-100 text-violet-800 dark:bg-violet-950/70 dark:text-violet-300 border border-violet-200 dark:border-violet-800 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-violet-600 dark:text-violet-400" />
              Pattern Analysis
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Automated intelligence translating raw transaction logs and clickstream telemetry into structured commercial insights.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Store Scope Filter */}
          <div className="flex items-center rounded-full bg-neutral-100 dark:bg-white/5 p-0.5 border border-neutral-200/60 dark:border-white/10 text-xs">
            {(['ALL SOURCES', 'ShopPulse', 'TechMart'] as const).map((store) => (
              <button
                key={store}
                onClick={() => handleSourceChange(store)}
                className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${selectedSource === store
                    ? 'bg-white dark:bg-white/15 text-neutral-900 dark:text-white shadow-2xs font-bold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
              >
                {store === 'ALL SOURCES' ? 'All Stores' : store}
              </button>
            ))}
          </div>

          {/* Date Range Selector */}
          <div className="flex items-center rounded-full bg-neutral-100 dark:bg-white/5 p-0.5 border border-neutral-200/60 dark:border-white/10 text-xs">
            {(['7d', '30d', 'all'] as const).map((range) => (
              <button
                key={range}
                onClick={() => handleRangeChange(range)}
                className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer uppercase ${dateRange === range
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-black shadow-2xs font-bold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
              >
                {range === '7d' ? '7 Days' : range === '30d' ? '30 Days' : 'All Time'}
              </button>
            ))}
          </div>

          {/* Refresh Insights Button */}
          <button
            onClick={handleRefreshInsights}
            disabled={generating}
            className="px-4 py-2 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold hover:scale-105 active:scale-95 transition-all flex items-center gap-2 cursor-pointer shadow-sm disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? 'Analyzing...' : 'Generate Insights'}</span>
          </button>
        </div>
      </div>

      {/* 2. Structured Insights Document */}
      <div className="space-y-6">

        {/* Section 1: What Happened */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold text-xs">
              1
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white font-heading">
                What Happened
              </h2>
              <p className="text-xs text-neutral-400">High-level synthesis of recorded commercial performance</p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-800/30 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 font-medium leading-relaxed">
            {insights.sections.whatHappened.summary}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {insights.sections.whatHappened.highlights.map((h, i) => (
              <div key={i} className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 text-xs text-neutral-600 dark:text-neutral-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{h}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Section 2: Evidence From Data */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center font-bold text-xs">
              2
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white font-heading">
                Evidence From Data
              </h2>
              <p className="text-xs text-neutral-400">Audited metrics validating the observed trajectories</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {insights.sections.evidenceFromData.metrics.map((m, i) => (
              <div key={i} className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-1">
                <div className="text-[11px] font-bold text-neutral-500 uppercase">{m.label}</div>
                <div className="text-xl font-black text-neutral-950 dark:text-white">{m.value}</div>
                <div className="text-[11px] text-neutral-400 pt-1 leading-normal">{m.interpretation}</div>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-2">
            <span className="text-xs font-bold text-neutral-900 dark:text-white">Underlying Empirical Drivers:</span>
            <ul className="list-disc list-inside space-y-1 text-xs text-neutral-600 dark:text-neutral-300">
              {insights.sections.evidenceFromData.keyDrivers.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Section 3: What May Explain the Patterns */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold text-xs">
              3
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white font-heading">
                What May Explain the Change
              </h2>
              <p className="text-xs text-neutral-400">Underlying commercial factors, customer habits, and storefront dynamics</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-2">
              <span className="text-xs font-bold text-neutral-900 dark:text-white">Commercial Drivers:</span>
              <ul className="space-y-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                {insights.sections.whatMayExplainChange.commercialFactors.map((f, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-indigo-500 font-bold">•</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-2">
              <span className="text-xs font-bold text-neutral-900 dark:text-white">Channel Dynamics:</span>
              <ul className="space-y-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                {insights.sections.whatMayExplainChange.channelDynamics.map((f, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-violet-500 font-bold">•</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Section 4: Suggested Actions */}
        <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs">
              4
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white font-heading">
                Suggested Strategic Actions
              </h2>
              <p className="text-xs text-neutral-400">High-ROI recommendations based on inventory velocities and pricing elasticity</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {insights.sections.suggestedActions.recommendations.map((rec, i) => (
              <div
                key={i}
                className="p-5 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {rec.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${rec.urgency === 'HIGH'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}>
                      {rec.urgency} URGENCY
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-neutral-900 dark:text-white leading-snug">
                    {rec.action}
                  </p>
                </div>

                <div className="pt-3 border-t border-neutral-200/60 dark:border-white/10 text-[11px] text-neutral-500 dark:text-neutral-400">
                  <strong>Expected Impact:</strong> {rec.expectedImpact}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
};
