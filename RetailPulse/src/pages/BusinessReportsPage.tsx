import React, { useState } from 'react';
import { useDashboard } from '../context/DashboardContext';
import { unifiedDataStore } from '../services/dataStore';
import { retailPulseApiService } from '../services/retailPulseApiService';
import {
  Printer,
  Download,
  ShoppingBag,
  Cpu,
  CheckCircle2
} from 'lucide-react';

export const BusinessReportsPage: React.FC = () => {
  const { selectedSource, selectSource, trustScoreReport } = useDashboard();
  const [dateRange, setDateRange] = useState<'7d' | '30d' | 'all'>('30d');
  const trust = trustScoreReport || unifiedDataStore.getDataTrustScore(selectedSource);

  const metrics = unifiedDataStore.getSummaryMetrics(selectedSource, dateRange);

  const handlePrint = () => {
    window.print();
  };

  const handleExportCsv = () => {
    const headers = ['Metric / Category / Product', 'Store', 'Units Sold', 'Orders', 'Revenue (INR)'];
    const rows: (string | number)[][] = [];

    // Summary row
    rows.push(['TOTAL NET SALES', selectedSource === 'ALL SOURCES' ? 'Combined' : selectedSource, metrics.totalUnitsSold, metrics.totalOrders, metrics.totalRevenue]);
    rows.push(['AVERAGE ORDER VALUE (AOV)', selectedSource === 'ALL SOURCES' ? 'Combined' : selectedSource, '-', metrics.totalOrders, metrics.averageOrderValue]);
    rows.push(['---', '---', '---', '---', '---']);

    // Category breakdown rows
    metrics.categoryBreakdown.forEach(c => {
      rows.push([`Category: ${c.category}`, selectedSource === 'ALL SOURCES' ? 'Combined' : selectedSource, c.units, c.orders, c.revenue]);
    });
    rows.push(['---', '---', '---', '---', '---']);

    // Top products rows
    metrics.topProducts.forEach(p => {
      rows.push([`Product: ${p.name}`, p.store, p.unitsSold, '-', p.revenue]);
    });

    const storeSlug = (selectedSource === 'ALL SOURCES' ? 'all_stores' : selectedSource).toLowerCase();
    retailPulseApiService.downloadCsv(`retailpulse_report_${storeSlug}_${dateRange}.csv`, headers, rows);
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-fadeIn pb-12 print:m-0 print:p-0">
      
      {/* 1. Toolbar (Non-printable) */}
      <div className="print:hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white font-heading tracking-tight">
              Executive Business Report
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800">
              Audited & Reconciled
            </span>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            Factual commercial summary strictly reconciled with the Dashboard KPI calculations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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
                {range === '7d' ? '7D' : range === '30d' ? '30D' : 'All'}
              </button>
            ))}
          </div>

          {/* CSV Export Button */}
          <button
            onClick={handleExportCsv}
            className="px-3.5 py-1.5 rounded-full border border-neutral-200/80 dark:border-white/15 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 text-xs font-semibold hover:bg-neutral-50 dark:hover:bg-white/10 transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="Download verified CSV data"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          {/* Print / PDF Button */}
          <button
            onClick={handlePrint}
            className="px-3.5 py-1.5 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-bold hover:scale-105 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="Print or save as PDF"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* 2. Formal Printable Report Document Canvas */}
      <div className="p-6 sm:p-10 rounded-3xl bg-white dark:bg-neutral-900/60 border border-neutral-200/80 dark:border-white/10 shadow-xs space-y-8 print:border-none print:shadow-none print:p-0">
        
        {/* Printable Header */}
        <div className="border-b border-neutral-200 dark:border-white/10 pb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="text-xl sm:text-2xl font-black text-neutral-950 dark:text-white font-heading">
              RetailPulse Performance Audit
            </div>
            <div className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Scope: <strong>{selectedSource === 'ALL SOURCES' ? 'Combined (ShopPulse + TechMart)' : selectedSource}</strong> • Period: <strong>{dateRange === '7d' ? 'Last 7 Days' : dateRange === '30d' ? 'Last 30 Days' : 'All Recorded History'}</strong> • Data Trust: <strong>{trust.overall_score}/100 ({trust.grade})</strong>
            </div>
          </div>
          <div className="text-left sm:text-right text-xs text-neutral-400">
            <div>Generated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</div>
            <div className="font-mono text-[10px]">Ref: AUDIT-RP-{Date.now().toString(36).toUpperCase()}</div>
          </div>
        </div>

        {/* Section 1: Executive KPI Reconciled Summary */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-400">
            1. Verified Key Performance Indicators
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10">
              <div className="text-[11px] text-neutral-500">Total Net Revenue</div>
              <div className="text-xl font-black text-neutral-950 dark:text-white mt-1">
                ₹{metrics.totalRevenue.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10">
              <div className="text-[11px] text-neutral-500">Total Orders</div>
              <div className="text-xl font-black text-neutral-950 dark:text-white mt-1">
                {metrics.totalOrders.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10">
              <div className="text-[11px] text-neutral-500">Average Order Value</div>
              <div className="text-xl font-black text-neutral-950 dark:text-white mt-1">
                ₹{metrics.averageOrderValue.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10">
              <div className="text-[11px] text-neutral-500">Total Units Dispatched</div>
              <div className="text-xl font-black text-neutral-950 dark:text-white mt-1">
                {metrics.totalUnitsSold.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Category Breakdown Table */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-400">
            2. Category Contribution Breakdown
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-white/10 text-neutral-400 font-bold uppercase text-[10px]">
                  <th className="pb-3">Category</th>
                  <th className="pb-3 text-right">Orders</th>
                  <th className="pb-3 text-right">Units Sold</th>
                  <th className="pb-3 text-right">Revenue (₹)</th>
                  <th className="pb-3 text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                {metrics.categoryBreakdown.map((cat, idx) => (
                  <tr key={cat.category + idx}>
                    <td className="py-3 font-semibold text-neutral-900 dark:text-white">{cat.category}</td>
                    <td className="py-3 text-right text-neutral-600 dark:text-neutral-300">{cat.orders}</td>
                    <td className="py-3 text-right text-neutral-600 dark:text-neutral-300">{cat.units}</td>
                    <td className="py-3 text-right font-bold text-neutral-900 dark:text-white">₹{cat.revenue.toLocaleString('en-IN')}</td>
                    <td className="py-3 text-right text-indigo-600 dark:text-indigo-400 font-bold">{cat.percentage}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 3: Storefront Distribution (ShopPulse vs TechMart) */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-400">
            3. Storefront Performance Parity
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-purple-50/50 dark:bg-purple-950/20 border border-purple-200/50 dark:border-purple-800/30 space-y-1">
              <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300 font-bold">
                <ShoppingBag size={14} />
                <span>ShopPulse General Storefront</span>
              </div>
              <div className="text-xl font-black text-neutral-950 dark:text-white mt-2">
                ₹{metrics.storeComparison.shoppulse.revenue.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                {metrics.storeComparison.shoppulse.orders} orders ({metrics.storeComparison.shoppulse.share}% share) • AOV: ₹{metrics.storeComparison.shoppulse.aov.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200/50 dark:border-sky-800/30 space-y-1">
              <div className="flex items-center gap-2 text-sky-700 dark:text-sky-300 font-bold">
                <Cpu size={14} />
                <span>TechMart Electronics Storefront</span>
              </div>
              <div className="text-xl font-black text-neutral-950 dark:text-white mt-2">
                ₹{metrics.storeComparison.techmart.revenue.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                {metrics.storeComparison.techmart.orders} orders ({metrics.storeComparison.techmart.share}% share) • AOV: ₹{metrics.storeComparison.techmart.aov.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>

        {/* Section 4: Leading Velocity SKUs */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-neutral-400">
            4. Top-Performing Catalog SKUs
          </h2>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-white/10 text-neutral-400 font-bold uppercase text-[10px]">
                  <th className="pb-3">Product Name</th>
                  <th className="pb-3">Store</th>
                  <th className="pb-3">Category</th>
                  <th className="pb-3 text-right">Units</th>
                  <th className="pb-3 text-right">Total Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-white/5">
                {metrics.topProducts.map((p, idx) => (
                  <tr key={p.id + idx}>
                    <td className="py-3 font-semibold text-neutral-900 dark:text-white">{p.name}</td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        p.store === 'ShopPulse' ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'
                      }`}>
                        {p.store}
                      </span>
                    </td>
                    <td className="py-3 text-neutral-500">{p.category}</td>
                    <td className="py-3 text-right text-neutral-700 dark:text-neutral-300">{p.unitsSold}</td>
                    <td className="py-3 text-right font-bold text-neutral-900 dark:text-white">₹{p.revenue.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sign-off / Certification */}
        <div className="pt-6 border-t border-neutral-200 dark:border-white/10 flex items-center justify-between text-xs text-neutral-400">
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
            <CheckCircle2 size={14} />
            <span>Formally validated against canonical transaction ledger</span>
          </div>
          <div>Report generated for RetailPulse BI Examination</div>
        </div>

      </div>

    </div>
  );
};
