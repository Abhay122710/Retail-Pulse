import React, { useState } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { unifiedDataStore } from '../services/dataStore';
import {
  Info,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

export const PredictiveAnalyticsPage: React.FC = () => {
  const { selectedSource, selectSource, theme, backendInventory, backendAnomalies } = useDashboard();
  const [horizonDays, setHorizonDays] = useState<7 | 30>(7);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);

  const isDark = theme === 'dark';

  const forecast = unifiedDataStore.getForecast(selectedSource, horizonDays);
  const points = forecast.points;
  const criticalStockCount = backendInventory.filter(
    (r: any) => r.stockout_risk_level === 'CRITICAL' || r.stockout_risk_level === 'HIGH'
  ).length;
  const activeAnomaliesCount = backendAnomalies.length;

  // Insufficient data guard
  if (!points || points.length === 0) {
    return (
      <div className="p-12 text-center rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 space-y-3">
        <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-neutral-900 dark:text-white">Insufficient Historical Telemetry</h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-md mx-auto">
          At least 7 days of order history are required to produce a mathematically grounded forecast. Use Settings to generate demo orders or reset data.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn pb-12">
      
      {/* 1. Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading tracking-tight">
            Revenue Forecasting
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Historical trajectory and forward sales projections for {selectedSource === 'ALL SOURCES' ? 'All Stores' : selectedSource}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Store Scope Filter */}
          <div className="flex items-center rounded-full bg-neutral-100 dark:bg-white/5 p-0.5 border border-neutral-200/60 dark:border-white/10 text-xs">
            {(['ALL SOURCES', 'ShopPulse', 'TechMart'] as const).map((store) => (
              <button
                key={store}
                onClick={() => selectSource(store)}
                className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                  selectedSource === store
                    ? 'bg-white dark:bg-white/15 text-neutral-900 dark:text-white shadow-2xs font-bold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {store === 'ALL SOURCES' ? 'All Stores' : store}
              </button>
            ))}
          </div>

          {/* Horizon Toggle */}
          <div className="flex items-center rounded-full bg-neutral-100 dark:bg-white/5 p-0.5 border border-neutral-200/60 dark:border-white/10 text-xs">
            {([7, 30] as const).map((h) => (
              <button
                key={h}
                onClick={() => setHorizonDays(h)}
                className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer ${
                  horizonDays === h
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-black shadow-2xs font-bold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {h}-Day Horizon
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Key Forecast Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
        
        {/* Metric 1: Projected Total Revenue */}
        <div className="p-5 sm:p-6 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
            Projected {horizonDays}-Day Total
          </div>
          <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading">
            ₹{forecast.projectedTotalRevenue.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-neutral-400 mt-1">
            Expected sum over next {horizonDays} calendar days
          </div>
        </div>

        {/* Metric 2: Projected Daily Run Rate */}
        <div className="p-5 sm:p-6 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
            Projected Daily Avg
          </div>
          <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading">
            ₹{forecast.projectedDailyAvg.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-neutral-400 mt-1">
            vs 30-day historical avg ₹{forecast.historicalDailyAvg.toLocaleString('en-IN')}
          </div>
        </div>

        {/* Metric 3: Projected Direction */}
        <div className="p-5 sm:p-6 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 mb-1">
            Trajectory & Error Metric
          </div>
          <div className="flex items-center gap-2">
            <span className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading">
              {forecast.trendDirection === 'UP' ? '+ ' : ''}{forecast.trendPercentage}%
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
              forecast.trendDirection === 'UP'
                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
            }`}>
              {forecast.trendDirection}
            </span>
          </div>
          <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
            {forecast.mape !== null
              ? `Validation MAPE: ${forecast.mape}% • sMAPE: ${forecast.smape}%`
              : `Holdout sMAPE: ${forecast.smape}% (MAE: ₹${forecast.mae.toLocaleString('en-IN')})`}
          </div>
        </div>

      </div>

      {/* 3. Combined Historical + Forecast Chart */}
      <div className="p-5 sm:p-7 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white font-heading">
              Historical Sales vs Forward Projections
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Solid line represents recorded actuals; dashed line indicates future projection with bounded uncertainty fan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
              <span className="w-3 h-0.5 bg-indigo-600" />
              Actual Historical
            </span>
            <span className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
              <span className="w-3 h-0.5 bg-violet-500 border-dashed" />
              Predicted Sales
            </span>
            <span className="flex items-center gap-1.5 text-neutral-400">
              <span className="w-3 h-2 bg-violet-200/50 dark:bg-violet-900/40 rounded-xs" />
              Confidence Bounds
            </span>
          </div>
        </div>

        <div className="h-80 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={points} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="forecastFan" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#262626' : '#E5E7EB'} />
              <XAxis 
                dataKey="label" 
                stroke={isDark ? '#A3A3A3' : '#737373'} 
                fontSize={11} 
                tickLine={false} 
              />
              <YAxis 
                stroke={isDark ? '#A3A3A3' : '#737373'} 
                fontSize={11} 
                tickLine={false} 
                tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} 
              />
              <Tooltip 
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="p-3.5 rounded-2xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xl text-xs border border-white/10 space-y-1">
                        <div className="font-bold text-[11px] opacity-75">{label} ({data.isForecast ? 'Forecast' : 'Actual'})</div>
                        <div className="text-sm font-black text-violet-400 dark:text-violet-600">
                          {data.isForecast ? 'Predicted' : 'Actual'}: ₹{data.predictedRevenue.toLocaleString('en-IN')}
                        </div>
                        {data.isForecast && (
                          <div className="text-[10px] opacity-80">
                            Range: ₹{data.lowerBound.toLocaleString('en-IN')} – ₹{data.upperBound.toLocaleString('en-IN')}
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              {/* Confidence Band for forecast */}
              <Area 
                type="monotone" 
                dataKey="upperBound" 
                stroke="transparent" 
                fill="url(#forecastFan)" 
              />
              {/* Actuals Line */}
              <Line 
                type="monotone" 
                dataKey="actualRevenue" 
                stroke="#4F46E5" 
                strokeWidth={2.5} 
                dot={{ r: 3, fill: '#4F46E5' }} 
              />
              {/* Forecast Line */}
              <Line 
                type="monotone" 
                dataKey="predictedRevenue" 
                stroke="#8B5CF6" 
                strokeWidth={2.5} 
                strokeDasharray="4 4" 
                dot={{ r: 3, fill: '#8B5CF6' }} 
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4. Plain-Language Explanation */}
      <div className="p-5 sm:p-6 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 space-y-2">
        <div className="flex items-center gap-2 text-neutral-900 dark:text-white font-bold text-sm">
          <Info className="w-4 h-4 text-indigo-500" />
          <span>Forecast Summary & Plain-Language Explanation</span>
        </div>
        <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
          Over the upcoming <strong>{horizonDays}-day horizon</strong>, total gross revenue across {selectedSource === 'ALL SOURCES' ? 'both stores' : selectedSource} is projected at <strong>₹{forecast.projectedTotalRevenue.toLocaleString('en-IN')}</strong>, pacing at approximately <strong>₹{forecast.projectedDailyAvg.toLocaleString('en-IN')} per day</strong> ({forecast.trendPercentage >= 0 ? `+${forecast.trendPercentage}%` : `${forecast.trendPercentage}%`} versus the preceding 30-day baseline). {forecast.mapeNote}
          {(criticalStockCount > 0 || activeAnomaliesCount > 0) && (
            <> Live backend alerts: <strong>{criticalStockCount}</strong> SKU(s) at elevated stockout risk and <strong>{activeAnomaliesCount}</strong> statistical anomaly alert(s) detected.</>
          )}
        </p>
      </div>

      {/* 5. Expandable "How this forecast works" Technical Evidence Area */}
      <div className="rounded-3xl border border-neutral-200/80 dark:border-white/10 bg-white dark:bg-neutral-900/60 overflow-hidden shadow-xs">
        <button
          onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
          className="w-full p-5 sm:p-6 flex items-center justify-between text-left hover:bg-neutral-50 dark:hover:bg-white/5 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-neutral-900 dark:text-white">
                How this forecast works (Methodology & Evidence)
              </h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Model architecture, sample size, validation method, baseline comparisons, and limitations.
              </p>
            </div>
          </div>
          {showTechnicalDetails ? <ChevronUp className="w-4 h-4 text-neutral-400" /> : <ChevronDown className="w-4 h-4 text-neutral-400" />}
        </button>

        {showTechnicalDetails && (
          <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-neutral-200/60 dark:border-white/10 space-y-4 text-xs animate-fadeIn">
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-1">
                <span className="font-bold text-neutral-500 text-[10px] uppercase">Actual Model Used</span>
                <p className="font-semibold text-neutral-900 dark:text-white">{forecast.modelDetails.modelName}</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-1">
                <span className="font-bold text-neutral-500 text-[10px] uppercase">Training Window & Sample Size</span>
                <p className="font-semibold text-neutral-900 dark:text-white">
                  {forecast.modelDetails.trainingDays} days ({forecast.modelDetails.sampleSize} verified orders)
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-1">
                <span className="font-bold text-neutral-500 text-[10px] uppercase">Validation & Error Metric</span>
                <p className="font-semibold text-neutral-900 dark:text-white">
                  {forecast.modelDetails.validationMethod} ({forecast.mape !== null ? `MAPE: ${forecast.mape}%` : `sMAPE: ${forecast.smape}%`}, MAE: ₹{forecast.mae.toLocaleString('en-IN')})
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-2">
              <span className="font-bold text-neutral-900 dark:text-white text-xs">Baseline Model Comparison:</span>
              <p className="text-neutral-600 dark:text-neutral-300">
                Against the <strong>{forecast.modelDetails.baselineModel}</strong> (baseline {forecast.modelDetails.baselineMape !== null ? `MAPE: ${forecast.modelDetails.baselineMape}%` : `sMAPE: ${forecast.modelDetails.baselineSmape}%`}), the active model achieves a computed <strong>{forecast.modelDetails.errorReductionPct}% error change</strong> on held-out chronological observations (RMSE: ₹{forecast.rmse.toLocaleString('en-IN')}).
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 space-y-2">
              <span className="font-bold text-neutral-900 dark:text-white text-xs">Real-World Practical Limitations:</span>
              <ul className="list-disc list-inside space-y-1 text-neutral-600 dark:text-neutral-300">
                {forecast.modelDetails.limitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>

          </div>
        )}
      </div>

    </div>
  );
};
