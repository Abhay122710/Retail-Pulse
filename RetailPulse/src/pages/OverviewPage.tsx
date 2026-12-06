import React, { useState } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { unifiedDataStore } from '../services/dataStore';
import {
  DollarSign,
  ShoppingCart,
  TrendingUp,
  Package,
  ArrowUpRight,
  ShoppingBag,
  Cpu
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';

export const OverviewPage: React.FC = () => {
  const { 
    selectedSource, 
    selectSource, 
    setActiveTab, 
    lastUpdatedText,
    backendInventory,
    theme 
  } = useDashboard();

  const [dateRange, setDateRange] = useState<'7d' | '30d' | 'all'>('30d');

  const metrics = unifiedDataStore.getSummaryMetrics(selectedSource, dateRange);

  const isDark = theme === 'dark';

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn pb-12">
      
      {/* 1. Header Toolbar: Scope, Filters, and Freshness Indicator */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading tracking-tight">
            Business Performance Overview
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Consolidated intelligence from ShopPulse and TechMart.
          </p>
        </div>

        {/* Filters and Connection Badge */}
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

          {/* Date Range Selector */}
          <div className="flex items-center rounded-full bg-neutral-100 dark:bg-white/5 p-0.5 border border-neutral-200/60 dark:border-white/10 text-xs">
            {(['7d', '30d', 'all'] as const).map((range) => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`px-3 py-1.5 rounded-full font-semibold transition-all cursor-pointer uppercase ${
                  dateRange === range
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-black shadow-2xs font-bold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                {range === '7d' ? '7 Days' : range === '30d' ? '30 Days' : 'All Time'}
              </button>
            ))}
          </div>

          {/* Connection Freshness Pill linking to Settings */}
          <button
            onClick={() => setActiveTab('settings')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/15 text-[11px] font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-all cursor-pointer shadow-2xs"
            title="Inspect Pipeline Connection"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Synced: {lastUpdatedText}</span>
          </button>
        </div>
      </div>

      {/* 2. Core Four Factual KPI Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        
        {/* Metric 1: Total Revenue */}
        <div className="p-5 sm:p-6 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Total Revenue</span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <DollarSign className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading">
              ₹{metrics.totalRevenue.toLocaleString('en-IN')}
            </div>
          </div>
          <p className="text-[11px] text-neutral-400 mt-2">
            Net collected from completed orders
          </p>
        </div>

        {/* Metric 2: Total Orders */}
        <div className="p-5 sm:p-6 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Total Orders</span>
              <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <ShoppingCart className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading">
              {metrics.totalOrders.toLocaleString('en-IN')}
            </div>
          </div>
          <p className="text-[11px] text-neutral-400 mt-2">
            Unique verified checkout checkouts
          </p>
        </div>

        {/* Metric 3: Average Order Value (AOV) */}
        <div className="p-5 sm:p-6 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Average Order Value</span>
              <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-950/60 text-violet-600 dark:text-violet-400 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading">
              ₹{metrics.averageOrderValue.toLocaleString('en-IN')}
            </div>
          </div>
          <p className="text-[11px] text-neutral-400 mt-2">
            Revenue divided by order count
          </p>
        </div>

        {/* Metric 4: Total Units Sold */}
        <div className="p-5 sm:p-6 rounded-3xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-white/10 flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between text-neutral-500 dark:text-neutral-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Total Units Sold</span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading">
              {metrics.totalUnitsSold.toLocaleString('en-IN')}
            </div>
          </div>
          <p className="text-[11px] text-neutral-400 mt-2">
            Items dispatched across catalog
          </p>
        </div>

      </div>

      {/* 3. Main Sales Trend Chart */}
      <div className="p-5 sm:p-7 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white font-heading">
              Sales Revenue Trend
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Daily revenue progression across {dateRange === '7d' ? 'the last 7 days' : dateRange === '30d' ? 'the last 30 days' : 'all recorded time'}.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
              <span className="w-3 h-3 rounded-full bg-indigo-500" />
              Combined Revenue
            </span>
          </div>
        </div>

        <div className="h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={metrics.salesTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366F1" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#6366F1" stopOpacity={0.0} />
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
                      <div className="p-3 rounded-2xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 shadow-xl text-xs border border-white/10 space-y-1">
                        <div className="font-bold text-[11px] opacity-75">{label}</div>
                        <div className="text-sm font-black text-indigo-400 dark:text-indigo-600">
                          Total: ₹{data.totalRevenue.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[11px] opacity-80">Orders: {data.totalOrders} • Units: {data.totalUnits}</div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area 
                type="monotone" 
                dataKey="totalRevenue" 
                stroke="#6366F1" 
                strokeWidth={2.5} 
                fillOpacity={1} 
                fill="url(#revenueGrad)" 
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 4. Two-Column Grid: ShopPulse vs TechMart Comparison & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* ShopPulse vs TechMart Comparison */}
        <div className="p-5 sm:p-7 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white font-heading">
              ShopPulse vs TechMart Comparison
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Cross-store revenue share, order frequency, and average order value.
            </p>
          </div>

          {/* Visual Share Bar */}
          <div>
            <div className="flex justify-between text-xs font-bold mb-2">
              <span className="text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                <ShoppingBag size={14} /> ShopPulse ({metrics.storeComparison.shoppulse.share}%)
              </span>
              <span className="text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                TechMart ({metrics.storeComparison.techmart.share}%) <Cpu size={14} />
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden flex">
              <div 
                className="bg-purple-600 transition-all duration-500" 
                style={{ width: `${metrics.storeComparison.shoppulse.share}%` }} 
              />
              <div 
                className="bg-sky-500 transition-all duration-500" 
                style={{ width: `${metrics.storeComparison.techmart.share}%` }} 
              />
            </div>
          </div>

          {/* Side by Side Comparative Breakdown Cards */}
          <div className="grid grid-cols-2 gap-4 pt-2">
            
            {/* ShopPulse Column */}
            <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-800/40 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-purple-100 dark:bg-purple-900 flex items-center justify-center text-purple-600 dark:text-purple-300">
                  <ShoppingBag size={12} />
                </div>
                <span className="font-bold text-xs text-purple-900 dark:text-purple-200">ShopPulse</span>
              </div>
              <div className="text-lg font-black text-purple-950 dark:text-white">
                ₹{metrics.storeComparison.shoppulse.revenue.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-purple-800/80 dark:text-purple-300/80 space-y-0.5">
                <div>Orders: <strong>{metrics.storeComparison.shoppulse.orders}</strong></div>
                <div>AOV: <strong>₹{metrics.storeComparison.shoppulse.aov.toLocaleString('en-IN')}</strong></div>
                <div>Units: <strong>{metrics.storeComparison.shoppulse.units}</strong></div>
              </div>
            </div>

            {/* TechMart Column */}
            <div className="p-4 rounded-2xl bg-sky-50/60 dark:bg-sky-950/30 border border-sky-200/60 dark:border-sky-800/40 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-sky-100 dark:bg-sky-900 flex items-center justify-center text-sky-600 dark:text-sky-300">
                  <Cpu size={12} />
                </div>
                <span className="font-bold text-xs text-sky-900 dark:text-sky-200">TechMart</span>
              </div>
              <div className="text-lg font-black text-sky-950 dark:text-white">
                ₹{metrics.storeComparison.techmart.revenue.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-sky-800/80 dark:text-sky-300/80 space-y-0.5">
                <div>Orders: <strong>{metrics.storeComparison.techmart.orders}</strong></div>
                <div>AOV: <strong>₹{metrics.storeComparison.techmart.aov.toLocaleString('en-IN')}</strong></div>
                <div>Units: <strong>{metrics.storeComparison.techmart.units}</strong></div>
              </div>
            </div>

          </div>

          <div className="text-[11px] text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-white/5 p-3 rounded-xl border border-neutral-200/60 dark:border-white/10">
            <strong>Key Insight:</strong> ShopPulse drives frequent repeat orders in lifestyle goods, while TechMart generates higher revenue density through high-ticket consumer electronics.
          </div>
        </div>

        {/* Top-Selling Products Table */}
        <div className="p-5 sm:p-7 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-neutral-950 dark:text-white font-heading">
                Top-Selling Products
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Ranked by net revenue contribution.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('reports')}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Full Report</span>
              <ArrowUpRight size={13} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200/70 dark:border-white/10 text-neutral-400 dark:text-neutral-500 font-bold uppercase tracking-wider text-[10px]">
                  <th className="pb-2.5">Product</th>
                  <th className="pb-2.5">Store</th>
                  <th className="pb-2.5 text-right">Units</th>
                  <th className="pb-2.5 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                {metrics.topProducts.map((prod, idx) => {
                  const invMatch = backendInventory.find(
                    (i: any) => i.product_id === prod.id || i.product_name === prod.name
                  );
                  const stockNote = invMatch
                    ? ` • Stock: ${invMatch.current_stock ?? 'N/A'} (${invMatch.stockout_risk_level})`
                    : '';
                  return (
                  <tr key={prod.id + idx} className="hover:bg-neutral-50 dark:hover:bg-white/5 transition-colors">
                    <td className="py-2.5 pr-2">
                      <div className="font-semibold text-neutral-900 dark:text-white truncate max-w-[200px]" title={prod.name}>
                        {prod.name}
                      </div>
                      <div className="text-[10px] text-neutral-400">{prod.category}{stockNote}</div>
                    </td>
                    <td className="py-2.5 pr-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        prod.store === 'ShopPulse'
                          ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                          : 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      }`}>
                        {prod.store}
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-medium text-neutral-700 dark:text-neutral-300">
                      {prod.unitsSold}
                    </td>
                    <td className="py-2.5 text-right font-bold text-neutral-900 dark:text-white">
                      ₹{prod.revenue.toLocaleString('en-IN')}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>

    </div>
  );
};
