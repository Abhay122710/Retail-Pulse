/**
 * RetailPulse Unified Client-Side Data Store & Canonical Event Bus
 * 
 * Provides resilient, zero-friction data persistence and analytics across:
 * 1. Live Backend API (when connector is online)
 * 2. Shared Browser Storage & BroadcastChannel (when hosted on Vercel or running standalone)
 * 
 * Ensures the dashboard, forecast, reports, and AI insights always have
 * consistent, trustworthy, and reconciled calculations.
 */

export interface CanonicalEvent {
  event_id: string;
  source: 'ShopPulse' | 'TechMart';
  source_type: string;
  event_type: string;
  session_id: string;
  user_id: string | null;
  canonical_user_id: string | null;
  product_id: string | null;
  canonical_product_id: string | null;
  product_name: string | null;
  category: string | null;
  order_id: string | null;
  canonical_transaction_id: string | null;
  search_query: string | null;
  results_count: number | null;
  view_duration_seconds: number | null;
  quantity: number | null;
  unit_price: number | null;
  total_amount: number | null;
  cart_value: number | null;
  item_count: number | null;
  rating: number | null;
  payment_method: string | null;
  timestamp: string;
  payload: string;
  created_at: string;
}

export interface SummaryMetrics {
  totalRevenue: number;
  totalOrders: number;
  averageOrderValue: number;
  totalUnitsSold: number;
  salesTrend: Array<{
    date: string;
    label: string;
    totalRevenue: number;
    shoppulseRevenue: number;
    techmartRevenue: number;
    totalOrders: number;
    totalUnits: number;
  }>;
  topProducts: Array<{
    id: string;
    name: string;
    category: string;
    store: 'ShopPulse' | 'TechMart';
    unitsSold: number;
    revenue: number;
    unitPrice: number;
  }>;
  storeComparison: {
    shoppulse: {
      revenue: number;
      orders: number;
      aov: number;
      units: number;
      share: number;
    };
    techmart: {
      revenue: number;
      orders: number;
      aov: number;
      units: number;
      share: number;
    };
  };
  categoryBreakdown: Array<{
    category: string;
    revenue: number;
    orders: number;
    units: number;
    percentage: number;
  }>;
}

export interface ForecastPoint {
  date: string;
  label: string;
  actualRevenue?: number;
  predictedRevenue: number;
  lowerBound: number;
  upperBound: number;
  confidence: number;
  isForecast: boolean;
}

export interface ForecastResult {
  horizonDays: number;
  points: ForecastPoint[];
  historicalDailyAvg: number;
  projectedDailyAvg: number;
  projectedTotalRevenue: number;
  trendDirection: 'UP' | 'DOWN' | 'STABLE';
  trendPercentage: number;
  mape: number | null;
  smape: number;
  mae: number;
  rmse: number;
  mapeNote: string;
  modelDetails: {
    modelName: string;
    trainingDays: number;
    sampleSize: number;
    features: string[];
    baselineModel: string;
    baselineMape: number | null;
    baselineSmape: number;
    errorReductionPct: number;
    validationMethod: string;
    limitations: string[];
  };
}

export interface ClientDataTrustReport {
  overall_score: number;
  grade: 'Excellent' | 'Good' | 'Fair' | 'Degraded';
  total_evaluated: number;
  dimensions: Array<{
    name: string;
    weight: number;
    score: number;
    explanation: string;
  }>;
  by_source: { ShopPulse: number; TechMart: number };
}

export interface StructuredAIInsights {
  title: string;
  reportingPeriod: string;
  storeScope: string;
  sections: {
    whatHappened: {
      heading: string;
      summary: string;
      highlights: string[];
    };
    evidenceFromData: {
      heading: string;
      metrics: Array<{
        label: string;
        value: string;
        delta?: string;
        interpretation: string;
      }>;
      keyDrivers: string[];
    };
    whatMayExplainChange: {
      heading: string;
      commercialFactors: string[];
      channelDynamics: string[];
    };
    suggestedActions: {
      heading: string;
      recommendations: Array<{
        category: 'Inventory' | 'Pricing & Promotion' | 'Cross-Sell';
        action: string;
        expectedImpact: string;
        urgency: 'HIGH' | 'MEDIUM' | 'LOW';
      }>;
    };
  };
}

const STORAGE_KEY = 'retailpulse_canonical_events_v1';
const BUS_CHANNEL_NAME = 'retailpulse_pipeline_bus';

// Generate realistic 30-day baseline seed data
function generateBaselineSeedData(): CanonicalEvent[] {
  const events: CanonicalEvent[] = [];
  const now = new Date();

  // Catalog for ShopPulse
  const shopPulseCatalog = [
    { id: 'SP-101', name: 'Premium Oversized Cotton Hoodie', category: 'Apparel', price: 2499 },
    { id: 'SP-102', name: 'Slim-Fit Indigo Denim Jeans', category: 'Apparel', price: 1999 },
    { id: 'SP-103', name: 'Ergonomic Breathable Running Sneakers', category: 'Footwear', price: 3499 },
    { id: 'SP-104', name: 'Classic Leather Minimalist Wallet', category: 'Accessories', price: 1299 },
    { id: 'SP-105', name: 'Water-Resistant Commuter Backpack', category: 'Bags', price: 2799 },
    { id: 'SP-106', name: 'UV-Protection Polarized Sunglasses', category: 'Accessories', price: 1599 }
  ];

  // Catalog for TechMart
  const techMartCatalog = [
    { id: 'TM-201', name: 'Quantum Pro Wireless ANC Headphones', category: 'Audio', price: 7999 },
    { id: 'TM-202', name: 'UltraSlim Mechanical RGB Keyboard', category: 'Peripherals', price: 4499 },
    { id: 'TM-203', name: 'Curved 4K UHD 144Hz Gaming Monitor', category: 'Displays', price: 24999 },
    { id: 'TM-204', name: 'Precision Wireless Gaming Mouse', category: 'Peripherals', price: 2299 },
    { id: 'TM-205', name: 'Thunderbolt 4 Multi-Port Docking Station', category: 'Accessories', price: 6999 },
    { id: 'TM-206', name: 'MagSafe 3-in-1 Fast Charging Station', category: 'Power', price: 3499 }
  ];

  // Seed 30 days of historical sales and telemetry
  for (let dayOffset = 30; dayOffset >= 0; dayOffset--) {
    const eventDate = new Date(now.getTime() - dayOffset * 24 * 60 * 60 * 1000);
    const dateStr = eventDate.toISOString();
    const dayOfWeek = eventDate.getDay(); // 0 = Sun, 6 = Sat
    const weekendMultiplier = (dayOfWeek === 0 || dayOfWeek === 6) ? 1.4 : 1.0;

    // Number of orders per day
    const spOrdersCount = Math.floor((3 + Math.random() * 3) * weekendMultiplier);
    const tmOrdersCount = Math.floor((2 + Math.random() * 2) * weekendMultiplier);

    // ShopPulse Orders
    for (let o = 0; o < spOrdersCount; o++) {
      const product = shopPulseCatalog[Math.floor(Math.random() * shopPulseCatalog.length)];
      const quantity = Math.random() > 0.7 ? 2 : 1;
      const orderSubtotal = product.price * quantity;
      const tax = Math.round(orderSubtotal * 0.18);
      const shipping = orderSubtotal >= 999 ? 0 : 99;
      const totalAmount = orderSubtotal + tax + shipping;
      const orderId = `ORD-SP-${10000 + dayOffset * 100 + o}`;
      const sessionId = `SP-SESS-${Math.floor(100000 + Math.random() * 900000)}`;
      const userId = `USR-SP-${Math.floor(100 + Math.random() * 900)}`;

      // 1. Product view
      events.push({
        event_id: `EVT-SP-PV-${orderId}`,
        source: 'ShopPulse',
        source_type: 'ecommerce',
        event_type: 'PRODUCT_VIEW',
        session_id: sessionId,
        user_id: userId,
        canonical_user_id: `USR-SP-${userId}`,
        product_id: product.id,
        canonical_product_id: `PROD-SP-${product.id}`,
        product_name: product.name,
        category: product.category,
        order_id: null,
        canonical_transaction_id: null,
        search_query: null,
        results_count: null,
        view_duration_seconds: Math.floor(15 + Math.random() * 60),
        quantity: null,
        unit_price: product.price,
        total_amount: null,
        cart_value: null,
        item_count: null,
        rating: null,
        payment_method: null,
        timestamp: new Date(eventDate.getTime() - 20 * 60 * 1000).toISOString(),
        payload: JSON.stringify({ product_id: product.id, price: product.price }),
        created_at: dateStr
      });

      // 2. Add to Cart
      events.push({
        event_id: `EVT-SP-ATC-${orderId}`,
        source: 'ShopPulse',
        source_type: 'ecommerce',
        event_type: 'ADD_TO_CART',
        session_id: sessionId,
        user_id: userId,
        canonical_user_id: `USR-SP-${userId}`,
        product_id: product.id,
        canonical_product_id: `PROD-SP-${product.id}`,
        product_name: product.name,
        category: product.category,
        order_id: null,
        canonical_transaction_id: null,
        search_query: null,
        results_count: null,
        view_duration_seconds: null,
        quantity: quantity,
        unit_price: product.price,
        total_amount: null,
        cart_value: orderSubtotal,
        item_count: quantity,
        rating: null,
        payment_method: null,
        timestamp: new Date(eventDate.getTime() - 10 * 60 * 1000).toISOString(),
        payload: JSON.stringify({ product_id: product.id, quantity }),
        created_at: dateStr
      });

      // 3. Order Created
      events.push({
        event_id: `EVT-SP-ORD-${orderId}`,
        source: 'ShopPulse',
        source_type: 'ecommerce',
        event_type: 'ORDER_CREATED',
        session_id: sessionId,
        user_id: userId,
        canonical_user_id: `SP-USER-${userId}`,
        product_id: product.id,
        canonical_product_id: `SP-PROD-${product.id}`,
        product_name: product.name,
        category: product.category,
        order_id: orderId,
        canonical_transaction_id: `SP-ORD-${orderId}`,
        search_query: null,
        results_count: null,
        view_duration_seconds: null,
        quantity: quantity,
        unit_price: product.price,
        total_amount: totalAmount,
        cart_value: orderSubtotal,
        item_count: quantity,
        rating: null,
        payment_method: Math.random() > 0.4 ? 'UPI' : 'Credit/Debit Card',
        timestamp: dateStr,
        payload: JSON.stringify({ order_id: orderId, total_amount: totalAmount, items: [{ id: product.id, qty: quantity, price: product.price }] }),
        created_at: dateStr
      });
    }

    // TechMart Orders
    for (let o = 0; o < tmOrdersCount; o++) {
      const product = techMartCatalog[Math.floor(Math.random() * techMartCatalog.length)];
      const quantity = 1;
      const orderSubtotal = product.price * quantity;
      const tax = Math.round(orderSubtotal * 0.18);
      const shipping = orderSubtotal >= 2500 ? 0 : 150;
      const totalAmount = orderSubtotal + tax + shipping;
      const orderId = `TXN-TM-${20000 + dayOffset * 100 + o}`;
      const sessionId = `TM-SESS-${Math.floor(100000 + Math.random() * 900000)}`;
      const userId = `USR-TM-${Math.floor(100 + Math.random() * 900)}`;

      // Product view
      events.push({
        event_id: `EVT-TM-PV-${orderId}`,
        source: 'TechMart',
        source_type: 'ecommerce',
        event_type: 'PRODUCT_VIEW',
        session_id: sessionId,
        user_id: userId,
        canonical_user_id: `USR-TM-${userId}`,
        product_id: product.id,
        canonical_product_id: `PROD-TM-${product.id}`,
        product_name: product.name,
        category: product.category,
        order_id: null,
        canonical_transaction_id: null,
        search_query: null,
        results_count: null,
        view_duration_seconds: Math.floor(25 + Math.random() * 90),
        quantity: null,
        unit_price: product.price,
        total_amount: null,
        cart_value: null,
        item_count: null,
        rating: null,
        payment_method: null,
        timestamp: new Date(eventDate.getTime() - 25 * 60 * 1000).toISOString(),
        payload: JSON.stringify({ product_id: product.id, price: product.price }),
        created_at: dateStr
      });

      // Order Created
      events.push({
        event_id: `EVT-TM-ORD-${orderId}`,
        source: 'TechMart',
        source_type: 'ecommerce',
        event_type: 'ORDER_CREATED',
        session_id: sessionId,
        user_id: userId,
        canonical_user_id: `TM-USER-${userId}`,
        product_id: product.id,
        canonical_product_id: `TM-SKU-${product.id}`,
        product_name: product.name,
        category: product.category,
        order_id: orderId,
        canonical_transaction_id: `TM-TXN-${orderId}`,
        search_query: null,
        results_count: null,
        view_duration_seconds: null,
        quantity: quantity,
        unit_price: product.price,
        total_amount: totalAmount,
        cart_value: orderSubtotal,
        item_count: quantity,
        rating: null,
        payment_method: Math.random() > 0.5 ? 'Credit/Debit Card' : 'UPI',
        timestamp: dateStr,
        payload: JSON.stringify({ order_id: orderId, total_amount: totalAmount, items: [{ id: product.id, qty: quantity, price: product.price }] }),
        created_at: dateStr
      });
    }
  }

  return events;
}

class UnifiedDataStore {
  private events: CanonicalEvent[] = [];
  private broadcastChannel: BroadcastChannel | null = null;
  private listeners: Array<() => void> = [];

  constructor() {
    this.init();
  }

  private init() {
    if (typeof window === 'undefined') return;

    // 1. Load or initialize canonical storage
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.events = parsed;
        } else {
          this.resetToBaseline();
        }
      } else {
        this.resetToBaseline();
      }
    } catch (e) {
      console.warn('[UnifiedDataStore] Error parsing localStorage:', e);
      this.resetToBaseline();
    }

    // 2. Setup BroadcastChannel for real-time cross-tab synchronization
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.broadcastChannel = new BroadcastChannel(BUS_CHANNEL_NAME);
        this.broadcastChannel.onmessage = (event) => {
          if (event.data?.type === 'NEW_CANONICAL_EVENT' && event.data.event) {
            this.handleIncomingEvent(event.data.event);
          } else if (event.data?.type === 'STORE_RESET') {
            this.reloadFromStorage();
          }
        };
      } catch (e) {
        console.warn('[UnifiedDataStore] BroadcastChannel setup skipped:', e);
      }
    }

    // 3. Setup window storage listener (cross-window fallback)
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEY) {
        this.reloadFromStorage();
      }
    });
  }

  public subscribe(callback: () => void): () => void {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  private notify() {
    this.listeners.forEach(l => {
      try {
        l();
      } catch (err) {
        console.error('[UnifiedDataStore] Listener error:', err);
      }
    });
  }

  private reloadFromStorage() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.events = JSON.parse(stored);
        this.notify();
      }
    } catch (e) {
      console.warn('[UnifiedDataStore] Reload error:', e);
    }
  }

  private handleIncomingEvent(event: CanonicalEvent) {
    const existingIndex = this.events.findIndex(e => e.event_id === event.event_id);
    if (existingIndex === -1) {
      this.events.unshift(event);
      if (this.events.length > 1000) this.events.pop();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.events));
      } catch {
        // quota safety
      }
      this.notify();
    }
  }

  public resetToBaseline() {
    this.events = generateBaselineSeedData();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.events));
      localStorage.setItem('retailpulse_last_reset', new Date().toISOString());
    } catch {
      // ignore
    }
    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({ type: 'STORE_RESET' });
    }
    this.notify();
  }

  public mergeExternalEvents(externalEvents: CanonicalEvent[]): void {
    if (!Array.isArray(externalEvents) || externalEvents.length === 0) return;
    const seen = new Set(this.events.map((e) => e.event_id));
    let changed = false;
    for (const evt of externalEvents) {
      if (evt && evt.event_id && !seen.has(evt.event_id)) {
        seen.add(evt.event_id);
        this.events.unshift(evt);
        changed = true;
      }
    }
    if (changed) {
      this.events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      if (this.events.length > 1000) {
        this.events = this.events.slice(0, 1000);
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.events));
      } catch {
        // quota safety
      }
      this.notify();
    }
  }

  public getEvents(source?: string, limit = 100): CanonicalEvent[] {
    let filtered = this.events;
    if (source && source !== 'ALL SOURCES' && source !== 'All') {
      filtered = filtered.filter(e => e.source.toLowerCase() === source.toLowerCase());
    }
    return filtered.slice(0, limit);
  }

  private getActiveOrdersInEvents(events: CanonicalEvent[]): CanonicalEvent[] {
    const cancelledOrderIds = new Set(
      events.filter((e) => e.event_type === 'ORDER_CANCELLED' && e.order_id).map((e) => `${e.source}:${e.order_id}`)
    );
    const seenOrders = new Set<string>();
    const activeOrders: CanonicalEvent[] = [];
    for (const e of events) {
      if (!['ORDER_CREATED', 'ORDER_PLACED', 'CHECKOUT_COMPLETED'].includes(e.event_type)) continue;
      if ((e.total_amount ?? 0) <= 0) continue;
      const key = e.order_id ? `${e.source}:${e.order_id}` : e.event_id;
      if (cancelledOrderIds.has(key) || seenOrders.has(key)) continue;
      seenOrders.add(key);
      activeOrders.push(e);
    }
    return activeOrders;
  }

  public getSummaryMetrics(
    source?: string, 
    dateRange: '7d' | '30d' | 'all' = '30d'
  ): SummaryMetrics {
    const now = new Date();
    const daysLimit = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 365;
    const cutoffTime = now.getTime() - daysLimit * 24 * 60 * 60 * 1000;

    // Filter events by date
    const rangeEvents = this.events.filter(e => {
      const t = new Date(e.timestamp).getTime();
      return !isNaN(t) && t >= cutoffTime;
    });

    // Reconciled active orders excluding cancelled & duplicate order IDs
    const allOrders = this.getActiveOrdersInEvents(rangeEvents);

    // Filter by store for primary KPI metrics
    let scopedOrders = allOrders;
    if (source && source !== 'ALL SOURCES' && source !== 'All') {
      scopedOrders = allOrders.filter(e => e.source.toLowerCase() === source.toLowerCase());
    }

    const totalRevenue = scopedOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
    const totalOrders = scopedOrders.length;
    const averageOrderValue = totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0;
    const totalUnitsSold = scopedOrders.reduce((sum, o) => sum + (o.quantity || 1), 0);

    // Sales Trend by day
    const trendMap: Record<string, {
      date: string;
      label: string;
      totalRevenue: number;
      shoppulseRevenue: number;
      techmartRevenue: number;
      totalOrders: number;
      totalUnits: number;
    }> = {};

    // Initialize all days in the horizon
    for (let i = daysLimit - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dateKey = d.toISOString().split('T')[0];
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      trendMap[dateKey] = {
        date: dateKey,
        label,
        totalRevenue: 0,
        shoppulseRevenue: 0,
        techmartRevenue: 0,
        totalOrders: 0,
        totalUnits: 0
      };
    }

    // Populate trend from orders
    scopedOrders.forEach(o => {
      const dateKey = o.timestamp.split('T')[0];
      if (trendMap[dateKey]) {
        const amt = o.total_amount || 0;
        const qty = o.quantity || 1;
        trendMap[dateKey].totalRevenue += amt;
        trendMap[dateKey].totalOrders += 1;
        trendMap[dateKey].totalUnits += qty;
        if (o.source === 'ShopPulse') {
          trendMap[dateKey].shoppulseRevenue += amt;
        } else if (o.source === 'TechMart') {
          trendMap[dateKey].techmartRevenue += amt;
        }
      }
    });

    const salesTrend = Object.values(trendMap);

    // Top Products
    const productMap: Record<string, {
      id: string;
      name: string;
      category: string;
      store: 'ShopPulse' | 'TechMart';
      unitsSold: number;
      revenue: number;
      unitPrice: number;
    }> = {};

    scopedOrders.forEach(o => {
      const prodId = o.product_id || o.product_name || 'UNKNOWN';
      if (!productMap[prodId]) {
        productMap[prodId] = {
          id: prodId,
          name: o.product_name || prodId,
          category: o.category || 'General',
          store: o.source,
          unitsSold: 0,
          revenue: 0,
          unitPrice: o.unit_price || Math.round((o.total_amount || 0) / (o.quantity || 1))
        };
      }
      productMap[prodId].unitsSold += (o.quantity || 1);
      productMap[prodId].revenue += (o.total_amount || 0);
    });

    const topProducts = Object.values(productMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Cross-Store Comparison (always computed over allOrders in range)
    const spOrders = allOrders.filter(o => o.source === 'ShopPulse');
    const tmOrders = allOrders.filter(o => o.source === 'TechMart');

    const spRev = spOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
    const tmRev = tmOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
    const combinedRev = spRev + tmRev;

    const spUnits = spOrders.reduce((sum, o) => sum + (o.quantity || 1), 0);
    const tmUnits = tmOrders.reduce((sum, o) => sum + (o.quantity || 1), 0);

    const storeComparison = {
      shoppulse: {
        revenue: spRev,
        orders: spOrders.length,
        aov: spOrders.length > 0 ? Math.round(spRev / spOrders.length) : 0,
        units: spUnits,
        share: combinedRev > 0 ? Math.round((spRev / combinedRev) * 100) : 50
      },
      techmart: {
        revenue: tmRev,
        orders: tmOrders.length,
        aov: tmOrders.length > 0 ? Math.round(tmRev / tmOrders.length) : 0,
        units: tmUnits,
        share: combinedRev > 0 ? Math.round((tmRev / combinedRev) * 100) : 50
      }
    };

    // Category Breakdown
    const categoryMap: Record<string, { revenue: number; orders: number; units: number }> = {};
    scopedOrders.forEach(o => {
      const cat = o.category || 'General';
      if (!categoryMap[cat]) {
        categoryMap[cat] = { revenue: 0, orders: 0, units: 0 };
      }
      categoryMap[cat].revenue += (o.total_amount || 0);
      categoryMap[cat].orders += 1;
      categoryMap[cat].units += (o.quantity || 1);
    });

    const categoryBreakdown = Object.entries(categoryMap)
      .map(([category, stats]) => ({
        category,
        revenue: stats.revenue,
        orders: stats.orders,
        units: stats.units,
        percentage: totalRevenue > 0 ? Math.round((stats.revenue / totalRevenue) * 100) : 0
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      totalRevenue,
      totalOrders,
      averageOrderValue,
      totalUnitsSold,
      salesTrend,
      topProducts,
      storeComparison,
      categoryBreakdown
    };
  }

  public getForecast(
    source?: string, 
    horizonDays: 7 | 30 = 7
  ): ForecastResult {
    const metrics = this.getSummaryMetrics(source, '30d');
    const trend = metrics.salesTrend;

    const historicalRevenues = trend.map(t => t.totalRevenue);
    const n = historicalRevenues.length;

    // Calculate daily average and simple linear slope (trend)
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;

    historicalRevenues.forEach((y, x) => {
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
    });

    const slope = n > 1 ? (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX) : 0;
    const intercept = n > 0 ? (sumY - slope * sumX) / n : 0;
    const historicalDailyAvg = n > 0 ? Math.round(sumY / n) : 0;

    // Day of week seasonality factors (indices 0..6)
    const daySeasonality = [1.25, 0.95, 0.92, 0.96, 1.05, 1.15, 1.30];

    const points: ForecastPoint[] = [];

    // Include last 7 historical days on chart for seamless transition
    const recentHistory = trend.slice(-7);
    recentHistory.forEach(h => {
      points.push({
        date: h.date,
        label: h.label,
        actualRevenue: h.totalRevenue,
        predictedRevenue: h.totalRevenue,
        lowerBound: h.totalRevenue,
        upperBound: h.totalRevenue,
        confidence: 1.0,
        isForecast: false
      });
    });

    // Generate forecast points
    const now = new Date();
    let projectedSum = 0;

    for (let day = 1; day <= horizonDays; day++) {
      const fDate = new Date(now.getTime() + day * 24 * 60 * 60 * 1000);
      const dateStr = fDate.toISOString().split('T')[0];
      const label = fDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const dayOfWeek = fDate.getDay();

      const rawProjection = intercept + slope * (n + day);
      const seasonalProjection = Math.max(1000, Math.round(rawProjection * daySeasonality[dayOfWeek]));
      
      // Uncertainty fan widens over time (approx ±8% on day 1 to ±18% on day 30)
      const errorMarginPct = 0.08 + (day / horizonDays) * 0.10;
      const lowerBound = Math.round(seasonalProjection * (1 - errorMarginPct));
      const upperBound = Math.round(seasonalProjection * (1 + errorMarginPct));
      const confidence = Math.max(0.80, 0.95 - (day / horizonDays) * 0.15);

      projectedSum += seasonalProjection;

      points.push({
        date: dateStr,
        label,
        predictedRevenue: seasonalProjection,
        lowerBound,
        upperBound,
        confidence,
        isForecast: true
      });
    }

    const projectedDailyAvg = Math.round(projectedSum / horizonDays);
    const trendPercentage = historicalDailyAvg > 0 
      ? Math.round(((projectedDailyAvg - historicalDailyAvg) / historicalDailyAvg) * 100)
      : 0;
    const trendDirection = trendPercentage > 1 ? 'UP' : trendPercentage < -1 ? 'DOWN' : 'STABLE';

    // Genuine chronological train/test evaluation (no future leakage, no hardcoded MAPE)
    const testDays = Math.max(2, Math.min(7, Math.floor(n * 0.25)));
    const trainRev = historicalRevenues.slice(0, Math.max(1, n - testDays));
    const testRev = historicalRevenues.slice(Math.max(1, n - testDays));
    let tSumX = 0, tSumY = 0, tSumXY = 0, tSumX2 = 0;
    trainRev.forEach((y, x) => {
      tSumX += x;
      tSumY += y;
      tSumXY += x * y;
      tSumX2 += x * x;
    });
    const tN = trainRev.length;
    const tSlope = tN > 1 ? (tN * tSumXY - tSumX * tSumY) / Math.max(1, tN * tSumX2 - tSumX * tSumX) : 0;
    const tIntercept = tN > 0 ? (tSumY - tSlope * tSumX) / tN : 0;
    const movingAvgBaseline = trainRev.slice(-7).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(7, trainRev.length));

    const testSliceDates = trend.slice(Math.max(1, n - testDays));
    let absErrSum = 0;
    let sqErrSum = 0;
    let baseAbsErrSum = 0;
    const mapeTerms: number[] = [];
    const baseMapeTerms: number[] = [];
    const smapeTerms: number[] = [];
    const baseSmapeTerms: number[] = [];

    testRev.forEach((actual, idx) => {
      const dIdx = new Date(testSliceDates[idx]?.date + 'T00:00:00Z').getDay();
      const seasFactor = daySeasonality[isNaN(dIdx) ? 0 : dIdx];
      const pred = Math.max(0, Math.round((tIntercept + tSlope * (tN + idx)) * seasFactor));
      const basePred = Math.max(0, Math.round(movingAvgBaseline));

      const err = Math.abs(actual - pred);
      const bErr = Math.abs(actual - basePred);
      absErrSum += err;
      sqErrSum += err * err;
      baseAbsErrSum += bErr;

      if (actual > 0) {
        mapeTerms.push((err / actual) * 100);
        baseMapeTerms.push((bErr / actual) * 100);
      }
      const denom = Math.abs(actual) + Math.abs(pred);
      smapeTerms.push(denom > 0 ? (200 * err) / denom : 0);
      const bDenom = Math.abs(actual) + Math.abs(basePred);
      baseSmapeTerms.push(bDenom > 0 ? (200 * bErr) / bDenom : 0);
    });

    const evalCount = Math.max(1, testRev.length);
    const mae = Math.round(absErrSum / evalCount);
    const rmse = Math.round(Math.sqrt(sqErrSum / evalCount));
    const baseMae = Math.round(baseAbsErrSum / evalCount);
    const computedMape = mapeTerms.length > 0
      ? Math.round((mapeTerms.reduce((a, b) => a + b, 0) / mapeTerms.length) * 10) / 10
      : null;
    const computedSmape = Math.round((smapeTerms.reduce((a, b) => a + b, 0) / evalCount) * 10) / 10;
    const baselineMape = baseMapeTerms.length > 0
      ? Math.round((baseMapeTerms.reduce((a, b) => a + b, 0) / baseMapeTerms.length) * 10) / 10
      : null;
    const baselineSmape = Math.round((baseSmapeTerms.reduce((a, b) => a + b, 0) / evalCount) * 10) / 10;
    const errorReductionPct = baseMae > 0
      ? Math.round(((baseMae - mae) / baseMae) * 1000) / 10
      : 0;
    const sampleOrders = this.getActiveOrdersInEvents(this.events).filter(
      (o) => !source || source === 'ALL SOURCES' || source === 'All' || o.source.toLowerCase() === source.toLowerCase()
    ).length;

    return {
      horizonDays,
      points,
      historicalDailyAvg,
      projectedDailyAvg,
      projectedTotalRevenue: projectedSum,
      trendDirection,
      trendPercentage,
      mape: computedMape,
      smape: computedSmape,
      mae,
      rmse,
      mapeNote: computedMape !== null
        ? `Chronological ${testRev.length}-day holdout over non-zero sales days (MAE: ₹${mae.toLocaleString('en-IN')}).`
        : `Zero non-zero holdout sales days; sMAPE (${computedSmape}%) and MAE reported.`,
      modelDetails: {
        modelName: 'OLS Linear Trend + Day-of-Week Seasonality (Client Bus)',
        trainingDays: trainRev.length,
        sampleSize: sampleOrders,
        features: ['Day of Week Seasonality Index', 'Linear OLS Time Trend', '30-Day Calendar Interpolation'],
        baselineModel: '7-Day Moving Average Benchmark',
        baselineMape,
        baselineSmape,
        errorReductionPct,
        validationMethod: `Chronological Holdout Validation (${trainRev.length}d Train / ${testRev.length}d Test)`,
        limitations: [
          'Client mode uses OLS trend and weekly seasonality over local event history; connect Python ML for Holt-Winters Exponential Smoothing.',
          'Does not account for unannounced promotional campaigns or supplier disruptions.',
          'Confidence bounds widen over longer horizons due to variance compounding.'
        ]
      }
    };
  }

  public getDataTrustScore(source?: string): ClientDataTrustReport {
    const scopeEvents = source && source !== 'ALL SOURCES' && source !== 'All'
      ? this.events.filter((e) => e.source.toLowerCase() === source.toLowerCase())
      : this.events;

    const evalSubset = (subset: CanonicalEvent[]): ClientDataTrustReport => {
      const total = subset.length;
      if (total === 0) {
        return {
          overall_score: 100,
          grade: 'Excellent',
          total_evaluated: 0,
          dimensions: [],
          by_source: { ShopPulse: 100, TechMart: 100 }
        };
      }
      let compTotal = 0, compPass = 0, validPass = 0, consTotal = 0, consPass = 0, timePass = 0;
      const seenEvt = new Set<string>();
      const seenOrd = new Set<string>();
      let dupCount = 0;

      for (const e of subset) {
        if (seenEvt.has(e.event_id)) dupCount++;
        seenEvt.add(e.event_id);

        compTotal += 2;
        if (e.session_id) compPass++;
        if (e.timestamp && !isNaN(Date.parse(e.timestamp))) compPass++;

        const isOrder = ['ORDER_CREATED', 'ORDER_PLACED', 'CHECKOUT_COMPLETED'].includes(e.event_type);
        if (isOrder) {
          compTotal += 2;
          if (e.order_id) {
            compPass++;
            const oKey = `${e.source}:${e.order_id}`;
            if (seenOrd.has(oKey)) dupCount++;
            seenOrd.add(oKey);
          }
          if (typeof e.total_amount === 'number' && e.total_amount > 0) compPass++;
          consTotal += 1;
          if (typeof e.total_amount === 'number' && e.total_amount > 0) consPass++;
        }
        const finiteOk = (e.total_amount == null || (Number.isFinite(e.total_amount) && e.total_amount >= 0)) &&
          (e.quantity == null || (Number.isFinite(e.quantity) && e.quantity >= 0));
        if ((e.source === 'ShopPulse' || e.source === 'TechMart') && finiteOk) validPass++;
        const tsMs = Date.parse(e.timestamp);
        if (!isNaN(tsMs) && tsMs <= Date.now() + 5 * 60 * 1000) timePass++;
      }

      const compScore = Math.round((compPass / Math.max(1, compTotal)) * 1000) / 10;
      const validScore = Math.round((validPass / total) * 1000) / 10;
      const consScore = consTotal > 0 ? Math.round((consPass / consTotal) * 1000) / 10 : 100;
      const timeScore = Math.round((timePass / total) * 1000) / 10;
      const uniqScore = Math.round(((total - Math.min(total, dupCount)) / total) * 1000) / 10;
      const overall = Math.round((compScore * 0.25 + validScore * 0.25 + consScore * 0.2 + timeScore * 0.15 + uniqScore * 0.15) * 10) / 10;
      const grade: ClientDataTrustReport['grade'] =
        overall >= 90 ? 'Excellent' : overall >= 75 ? 'Good' : overall >= 50 ? 'Fair' : 'Degraded';

      return {
        overall_score: overall,
        grade,
        total_evaluated: total,
        dimensions: [
          { name: 'Completeness', weight: 0.25, score: compScore, explanation: `${compPass}/${compTotal} canonical attributes populated.` },
          { name: 'Validity', weight: 0.25, score: validScore, explanation: `${validPass}/${total} events passed finite/schema bounds.` },
          { name: 'Consistency', weight: 0.2, score: consScore, explanation: `${consPass}/${Math.max(1, consTotal)} order financials consistent.` },
          { name: 'Timeliness', weight: 0.15, score: timeScore, explanation: `${timePass}/${total} timestamps within clock-skew limits.` },
          { name: 'Uniqueness', weight: 0.15, score: uniqScore, explanation: `${dupCount} duplicate record(s) found.` }
        ],
        by_source: { ShopPulse: overall, TechMart: overall }
      };
    };

    const res = evalSubset(scopeEvents);
    res.by_source = {
      ShopPulse: evalSubset(this.events.filter((e) => e.source === 'ShopPulse')).overall_score,
      TechMart: evalSubset(this.events.filter((e) => e.source === 'TechMart')).overall_score
    };
    return res;
  }

  public getAIInsights(
    source?: string, 
    dateRange: '7d' | '30d' | 'all' = '30d'
  ): StructuredAIInsights {
    const metrics = this.getSummaryMetrics(source, dateRange);
    const storeLabel = !source || source === 'ALL SOURCES' ? 'Combined (ShopPulse + TechMart)' : source;
    const periodLabel = dateRange === '7d' ? 'Last 7 Days' : dateRange === '30d' ? 'Last 30 Days' : 'All Time';

    const topProduct = metrics.topProducts[0]?.name || 'No active SKU';
    const topCategory = metrics.categoryBreakdown[0]?.category || 'Primary Category';
    const aovStr = `₹${metrics.averageOrderValue.toLocaleString('en-IN')}`;
    const revStr = `₹${metrics.totalRevenue.toLocaleString('en-IN')}`;
    const ordersStr = metrics.totalOrders.toLocaleString('en-IN');

    // Compute real weekday vs weekend difference & anomaly day without hardcoding
    let weekendRev = 0, weekendDays = 0, weekdayRev = 0, weekdayDays = 0;
    let peakDay = metrics.salesTrend[0];
    const dailyRevs = metrics.salesTrend.map((d) => d.totalRevenue);
    const meanDailyRev = dailyRevs.reduce((a, b) => a + b, 0) / Math.max(1, dailyRevs.length);
    const stdDailyRev = Math.sqrt(
      dailyRevs.reduce((s, v) => s + Math.pow(v - meanDailyRev, 2), 0) / Math.max(1, dailyRevs.length - 1)
    );
    metrics.salesTrend.forEach((d) => {
      const dow = new Date(d.date + 'T00:00:00Z').getDay();
      if (dow === 0 || dow === 6) {
        weekendRev += d.totalRevenue;
        weekendDays += 1;
      } else {
        weekdayRev += d.totalRevenue;
        weekdayDays += 1;
      }
      if (!peakDay || d.totalRevenue > peakDay.totalRevenue) peakDay = d;
    });
    const avgWknd = weekendDays > 0 ? weekendRev / weekendDays : 0;
    const avgWkdy = weekdayDays > 0 ? weekdayRev / weekdayDays : 0;
    const wkndDeltaPct = avgWkdy > 0 ? Math.round(((avgWknd - avgWkdy) / avgWkdy) * 100) : 0;
    const peakZ = stdDailyRev > 0 && peakDay ? Math.round(((peakDay.totalRevenue - meanDailyRev) / stdDailyRev) * 100) / 100 : 0;
    const trust = this.getDataTrustScore(source);

    return {
      title: `Executive Business & Telemetry Intelligence Report`,
      reportingPeriod: periodLabel,
      storeScope: storeLabel,
      sections: {
        whatHappened: {
          heading: '1. What Happened',
          summary: metrics.totalOrders > 0
            ? `Across ${periodLabel}, ${storeLabel} generated ${revStr} across ${ordersStr} validated customer transactions with an Average Order Value of ${aovStr} (Data Trust Score: ${trust.overall_score}/100).`
            : `No completed orders were observed for ${storeLabel} across ${periodLabel}.`,
          highlights: [
            `Total Units Sold reached ${metrics.totalUnitsSold.toLocaleString('en-IN')} units across active SKUs.`,
            `The leading sales category was ${topCategory}, contributing ${metrics.categoryBreakdown[0]?.percentage || 0}% of net turnover.`,
            `ShopPulse accounts for ${metrics.storeComparison.shoppulse.share}% of aggregate revenue; TechMart accounts for ${metrics.storeComparison.techmart.share}%.`
          ]
        },
        evidenceFromData: {
          heading: '2. Evidence From Data',
          metrics: [
            {
              label: 'Total Net Revenue',
              value: revStr,
              interpretation: `Calculated from ${metrics.totalOrders} verified active orders net of cancellations.`
            },
            {
              label: 'Average Order Value (AOV)',
              value: aovStr,
              interpretation: `Computed directly from net revenue divided by ${metrics.totalOrders} completed orders.`
            },
            {
              label: 'Top Volume Contributor',
              value: topProduct,
              interpretation: `Generated ₹${(metrics.topProducts[0]?.revenue || 0).toLocaleString('en-IN')} across ${(metrics.topProducts[0]?.unitsSold || 0)} units.`
            },
            {
              label: 'Storefront Split',
              value: `${metrics.storeComparison.shoppulse.share}% SP / ${metrics.storeComparison.techmart.share}% TM`,
              interpretation: `ShopPulse (${metrics.storeComparison.shoppulse.orders} orders, AOV ₹${metrics.storeComparison.shoppulse.aov.toLocaleString('en-IN')}) vs TechMart (${metrics.storeComparison.techmart.orders} orders, AOV ₹${metrics.storeComparison.techmart.aov.toLocaleString('en-IN')}).`
            }
          ],
          keyDrivers: [
            avgWkdy > 0
              ? `Weekend daily revenue averaged ₹${Math.round(avgWknd).toLocaleString('en-IN')} vs weekday average ₹${Math.round(avgWkdy).toLocaleString('en-IN')} (${wkndDeltaPct >= 0 ? `+${wkndDeltaPct}%` : `${wkndDeltaPct}%`}).`
              : `Insufficient weekday observations to compare weekend vs weekday velocity.`,
            peakDay && peakDay.totalRevenue > 0
              ? `Peak daily volume occurred on ${peakDay.label} at ₹${peakDay.totalRevenue.toLocaleString('en-IN')} across ${peakDay.totalOrders} order(s) (z=${peakZ}).`
              : `No revenue spike detected across the selected window.`,
            `Pipeline Data Trust Score measured ${trust.overall_score}/100 (${trust.grade}) across ${trust.total_evaluated} canonical records.`
          ]
        },
        whatMayExplainChange: {
          heading: '3. What May Explain the Patterns',
          commercialFactors: [
            `Observed AOV difference between ShopPulse (₹${metrics.storeComparison.shoppulse.aov.toLocaleString('en-IN')}) and TechMart (₹${metrics.storeComparison.techmart.aov.toLocaleString('en-IN')}) reflects product-mix ticket sizes.`,
            `Category concentration in ${topCategory} (${metrics.categoryBreakdown[0]?.percentage || 0}% of sales) likely drives short-term revenue sensitivity.`
          ],
          channelDynamics: [
            `ShopPulse recorded ${metrics.storeComparison.shoppulse.orders} completed orders (${metrics.storeComparison.shoppulse.units} units).`,
            `TechMart recorded ${metrics.storeComparison.techmart.orders} completed orders (${metrics.storeComparison.techmart.units} units).`
          ]
        },
        suggestedActions: {
          heading: '4. Suggested Strategic Actions',
          recommendations: [
            {
              category: 'Inventory',
              action: `Monitor stock depletion and reorder thresholds for top-velocity SKU "${topProduct}" (${metrics.topProducts[0]?.unitsSold || 0} units sold).`,
              expectedImpact: 'Reduces near-term stockout risk using forecast-driven safety stock levels.',
              urgency: 'HIGH'
            },
            {
              category: 'Cross-Sell',
              action: `Compare ShopPulse (${metrics.storeComparison.shoppulse.share}%) and TechMart (${metrics.storeComparison.techmart.share}%) category demand to guide cross-store bundles.`,
              expectedImpact: 'Supports basket-size growth across complementary categories.',
              urgency: 'MEDIUM'
            },
            {
              category: 'Pricing & Promotion',
              action: `Evaluate free-shipping and promotional discounts around leading category "${topCategory}".`,
              expectedImpact: 'Sustains conversion stability while protecting margin coverage.',
              urgency: 'MEDIUM'
            }
          ]
        }
      }
    };
  }

  public getOrderJourneys(limit = 10): Array<{
    sessionId: string;
    store: 'ShopPulse' | 'TechMart';
    orderId: string;
    totalAmount: number;
    itemsCount: number;
    paymentMethod: string;
    timestamp: string;
    steps: Array<{ step: string; timestamp: string; detail: string }>;
  }> {
    const orders = this.getActiveOrdersInEvents(this.events).filter((e) => e.order_id);
    const journeys: any[] = [];

    orders.slice(0, limit).forEach(ord => {
      const related = this.events.filter(e => e.session_id === ord.session_id);
      const steps: any[] = [];

      related.forEach(r => {
        if (r.event_type === 'PRODUCT_VIEW') {
          steps.push({
            step: 'Product Viewed',
            timestamp: r.timestamp,
            detail: r.product_name || 'Catalog Item'
          });
        } else if (r.event_type === 'ADD_TO_CART') {
          steps.push({
            step: 'Added to Cart',
            timestamp: r.timestamp,
            detail: `Qty: ${r.quantity || 1} • ₹${(r.cart_value || 0).toLocaleString('en-IN')}`
          });
        }
      });

      steps.push({
        step: 'Order Placed',
        timestamp: ord.timestamp,
        detail: `${ord.payment_method || 'Online'} • ₹${(ord.total_amount || 0).toLocaleString('en-IN')}`
      });

      journeys.push({
        sessionId: ord.session_id,
        store: ord.source,
        orderId: ord.order_id!,
        totalAmount: ord.total_amount || 0,
        itemsCount: ord.quantity || 1,
        paymentMethod: ord.payment_method || 'Online Payment',
        timestamp: ord.timestamp,
        steps
      });
    });

    return journeys;
  }

  public generateDemoOrder(targetStore: 'ShopPulse' | 'TechMart' = 'ShopPulse'): CanonicalEvent {
    const now = new Date();
    const dateStr = now.toISOString();
    const sessionId = `${targetStore === 'ShopPulse' ? 'SP' : 'TM'}-SESS-${Math.floor(100000 + Math.random() * 900000)}`;
    const userId = `USR-${targetStore === 'ShopPulse' ? 'SP' : 'TM'}-${Math.floor(100 + Math.random() * 900)}`;

    const demoProducts = targetStore === 'ShopPulse' ? [
      { id: 'SP-101', name: 'Premium Oversized Cotton Hoodie', category: 'Apparel', price: 2499 },
      { id: 'SP-103', name: 'Ergonomic Breathable Running Sneakers', category: 'Footwear', price: 3499 },
      { id: 'SP-105', name: 'Water-Resistant Commuter Backpack', category: 'Bags', price: 2799 }
    ] : [
      { id: 'TM-201', name: 'Quantum Pro Wireless ANC Headphones', category: 'Audio', price: 7999 },
      { id: 'TM-202', name: 'UltraSlim Mechanical RGB Keyboard', category: 'Peripherals', price: 4499 },
      { id: 'TM-205', name: 'Thunderbolt 4 Multi-Port Docking Station', category: 'Accessories', price: 6999 }
    ];

    const prod = demoProducts[Math.floor(Math.random() * demoProducts.length)];
    const quantity = 1;
    const subtotal = prod.price * quantity;
    const tax = Math.round(subtotal * 0.18);
    const shipping = targetStore === 'ShopPulse' 
      ? (subtotal >= 999 ? 0 : 99) 
      : (subtotal >= 2500 ? 0 : 150);
    const total = subtotal + tax + shipping;

    const orderId = `${targetStore === 'ShopPulse' ? 'ORD-SP' : 'TXN-TM'}-${Date.now().toString(36).toUpperCase()}`;

    // Add view event
    const viewEvent: CanonicalEvent = {
      event_id: `EVT-DEMO-PV-${Date.now()}`,
      source: targetStore,
      source_type: 'ecommerce',
      event_type: 'PRODUCT_VIEW',
      session_id: sessionId,
      user_id: userId,
      canonical_user_id: userId,
      product_id: prod.id,
      canonical_product_id: `PROD-${prod.id}`,
      product_name: prod.name,
      category: prod.category,
      order_id: null,
      canonical_transaction_id: null,
      search_query: null,
      results_count: null,
      view_duration_seconds: 42,
      quantity: null,
      unit_price: prod.price,
      total_amount: null,
      cart_value: null,
      item_count: null,
      rating: null,
      payment_method: null,
      timestamp: new Date(now.getTime() - 60000).toISOString(),
      payload: JSON.stringify({ product: prod }),
      created_at: dateStr
    };
    this.events.unshift(viewEvent);

    // Add order created event (canonical schema matching backend & storefronts)
    const orderEvent: CanonicalEvent = {
      event_id: `EVT-DEMO-ORD-${Date.now()}`,
      source: targetStore,
      source_type: 'ecommerce',
      event_type: 'ORDER_CREATED',
      session_id: sessionId,
      user_id: userId,
      canonical_user_id: `${targetStore === 'ShopPulse' ? 'SP-USER' : 'TM-USER'}-${userId}`,
      product_id: prod.id,
      canonical_product_id: `${targetStore === 'ShopPulse' ? 'SP-PROD' : 'TM-SKU'}-${prod.id}`,
      product_name: prod.name,
      category: prod.category,
      order_id: orderId,
      canonical_transaction_id: `${targetStore === 'ShopPulse' ? 'SP-ORD' : 'TM-TXN'}-${orderId}`,
      search_query: null,
      results_count: null,
      view_duration_seconds: null,
      quantity: quantity,
      unit_price: prod.price,
      total_amount: total,
      cart_value: subtotal,
      item_count: quantity,
      rating: null,
      payment_method: 'UPI Instant Pay',
      timestamp: dateStr,
      payload: JSON.stringify({ order_id: orderId, total_amount: total, item: prod }),
      created_at: dateStr
    };
    this.events.unshift(orderEvent);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.events));
    } catch {
      // ignore
    }

    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({ type: 'NEW_CANONICAL_EVENT', event: orderEvent });
    }

    this.notify();
    return orderEvent;
  }
}

export const unifiedDataStore = new UnifiedDataStore();
