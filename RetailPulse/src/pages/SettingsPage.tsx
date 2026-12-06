import React, { useState } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { unifiedDataStore } from '../services/dataStore';
import { 
  Radio, 
  CheckCircle2, 
  ShoppingBag, 
  Sparkles, 
  ArrowRight,
  Send,
  Trash2,
  Clock
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { 
    isConnectorConnected, 
    lastUpdatedText, 
    sendTestEvent,
    trustScoreReport,
    selectedSource
  } = useDashboard();

  const trust = trustScoreReport || unifiedDataStore.getDataTrustScore(selectedSource);
  const liveForecast = unifiedDataStore.getForecast(selectedSource, 7);

  const [generatingStore, setGeneratingStore] = useState<'ShopPulse' | 'TechMart'>('ShopPulse');
  const [isGenerating, setIsGenerating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const events = unifiedDataStore.getEvents(undefined, 500);
  const orderJourneys = unifiedDataStore.getOrderJourneys(6);
  const spEventsCount = events.filter(e => e.source === 'ShopPulse').length;
  const tmEventsCount = events.filter(e => e.source === 'TechMart').length;

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      await sendTestEvent(generatingStore);
      setFeedbackMsg(`Successfully placed new demo order in ${generatingStore}!`);
      setTimeout(() => setFeedbackMsg(null), 4000);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleReset = () => {
    setResetting(true);
    try {
      unifiedDataStore.resetToBaseline();
      setFeedbackMsg('Data store restored to clean 30-day baseline data.');
      setTimeout(() => setFeedbackMsg(null), 4000);
    } finally {
      setTimeout(() => setResetting(false), 500);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn pb-12">
      
      {/* Page Title & Status Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading tracking-tight">
              Settings & Data Pipeline
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {isConnectorConnected ? 'Live API Mode' : 'Browser Bus Mode'}
            </span>
          </div>
          <p className="text-neutral-500 dark:text-neutral-400 text-xs sm:text-sm mt-1">
            System connectivity, live event bus health, telemetry inspection, and demo order generation.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
          <Clock className="w-3.5 h-3.5" />
          <span>Last sync: <strong>{lastUpdatedText}</strong></span>
        </div>
      </div>

      {feedbackMsg && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Grid: Service Health & Record Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Service 1: Ingestion Connector */}
        <div className="p-5 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                Ingestion Engine
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isConnectorConnected 
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' 
                  : 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
              }`}>
                {isConnectorConnected ? 'REST API' : 'Shared Bus'}
              </span>
            </div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Radio className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Pipeline Event Bus</h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">BroadcastChannel & Storage Bus</p>
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-neutral-200/60 dark:border-white/10 text-xs text-neutral-600 dark:text-neutral-400 flex justify-between items-center">
            <span>Latency: <strong>&lt; 5ms</strong></span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Trust {trust.overall_score}/100 ({trust.grade})</span>
          </div>
        </div>

        {/* Service 2: Storefront Feeds */}
        <div className="p-5 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                Active Stores
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                2 Connected
              </span>
            </div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">ShopPulse & TechMart</h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Multi-source schema mapping</p>
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-neutral-200/60 dark:border-white/10 text-xs text-neutral-600 dark:text-neutral-400 flex justify-between items-center">
            <span>SP: <strong>{spEventsCount}</strong> events</span>
            <span>TM: <strong>{tmEventsCount}</strong> events</span>
          </div>
        </div>

        {/* Service 3: ML Intelligence Engine */}
        <div className="p-5 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                Analytics Engine
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300">
                {isConnectorConnected ? 'Python ML (ETS)' : 'Client OLS+ETS'}
              </span>
            </div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-9 h-9 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-neutral-900 dark:text-white">Predictive & Insights</h3>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Historical trend & seasonality</p>
              </div>
            </div>
          </div>
          <div className="pt-3 border-t border-neutral-200/60 dark:border-white/10 text-xs text-neutral-600 dark:text-neutral-400 flex justify-between items-center">
            <span>
              {liveForecast.mape !== null
                ? <>Model MAPE: <strong>{liveForecast.mape}%</strong></>
                : <>Model sMAPE: <strong>{liveForecast.smape}%</strong></>}
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Evaluated</span>
          </div>
        </div>

      </div>

      {/* Demonstration Controls: Single Generate Action & Baseline Reset */}
      <div className="p-6 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-950 dark:text-white font-heading">
              Demonstration & Testing Controls
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
              Simulate an end-to-end customer order from either storefront to verify live dashboard updates.
            </p>
          </div>

          <button
            onClick={handleReset}
            disabled={resetting}
            className="self-start sm:self-auto px-3.5 py-1.5 rounded-full border border-neutral-200 dark:border-white/10 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/10 transition-all flex items-center gap-1.5 cursor-pointer"
            title="Restore baseline 30-day demo dataset"
          >
            <Trash2 className="w-3.5 h-3.5 text-neutral-400" />
            <span>{resetting ? 'Resetting...' : 'Reset to Baseline'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <div className="flex items-center rounded-full bg-neutral-100 dark:bg-neutral-800 p-0.5 text-xs font-medium border border-neutral-200/60 dark:border-white/10">
            <button
              onClick={() => setGeneratingStore('ShopPulse')}
              className={`px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                generatingStore === 'ShopPulse'
                  ? 'bg-purple-600 text-white font-bold shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              ShopPulse Store
            </button>
            <button
              onClick={() => setGeneratingStore('TechMart')}
              className={`px-3 py-1.5 rounded-full transition-all cursor-pointer ${
                generatingStore === 'TechMart'
                  ? 'bg-sky-600 text-white font-bold shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              TechMart Store
            </button>
          </div>

          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-4 py-2 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold shadow-sm hover:scale-105 active:scale-95 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            <span>{isGenerating ? 'Injecting Order...' : `Generate Live ${generatingStore} Order`}</span>
          </button>
        </div>
      </div>

      {/* Order Journey Inspector: Visual Funnel Tracking */}
      <div className="p-6 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 space-y-4">
        <div>
          <h2 className="text-base font-bold text-neutral-950 dark:text-white font-heading">
            Live Order Journey Inspector
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Traces complete customer session funnels: Product Browsing &rarr; Cart Addition &rarr; Checkout &rarr; Order Placed.
          </p>
        </div>

        <div className="space-y-3">
          {orderJourneys.map((journey, idx) => (
            <div 
              key={journey.orderId + idx}
              className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/70 dark:border-white/10 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    journey.store === 'ShopPulse'
                      ? 'bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300'
                      : 'bg-sky-100 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300'
                  }`}>
                    {journey.store}
                  </span>
                  <span className="font-mono font-bold text-neutral-900 dark:text-white">{journey.orderId}</span>
                  <span className="text-neutral-400">•</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    ₹{journey.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
                <span className="text-neutral-400 text-[11px]">
                  {new Date(journey.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
              </div>

              {/* Steps progression */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {journey.steps.map((st, sIdx) => (
                  <React.Fragment key={st.step + sIdx}>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-white/10">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                      <span className="font-semibold text-neutral-800 dark:text-neutral-200">{st.step}:</span>
                      <span className="text-neutral-500 dark:text-neutral-400">{st.detail}</span>
                    </div>
                    {sIdx < journey.steps.length - 1 && (
                      <ArrowRight className="w-3 h-3 text-neutral-300 dark:text-neutral-600" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

    </div>
  );
};
