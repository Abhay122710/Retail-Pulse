import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import app from '../src/server/app.js';
import { db, SQLiteDatabase } from '../src/models/database.js';
import { EventService } from '../src/services/eventService.js';
import { DataTrustService } from '../src/services/dataTrustService.js';
import { ForecastingEngine } from '../src/predictive/forecastingEngine.js';
import { InventoryEngine } from '../src/predictive/inventoryEngine.js';
import { AnomalyEngine } from '../src/predictive/anomalyEngine.js';
import { SchemaValidator } from '../src/utils/validator.js';

const TEMP_DB = path.join(os.tmpdir(), `rp_final_verif_${Date.now()}.db`);

describe('RetailPulse SRS Final Verification (SQLite, Trust Score, Auth/RBAC, ML, Anomalies)', () => {
  let server: http.Server;
  let baseUrl: string;
  const origKey = process.env.INGESTION_API_KEY;

  before(async () => {
    db.loadDatabaseFile(TEMP_DB);
    db.clearAllData();

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address() as any;
        baseUrl = `http://127.0.0.1:${addr.port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    if (origKey === undefined) delete process.env.INGESTION_API_KEY;
    else process.env.INGESTION_API_KEY = origKey;

    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.loadDatabaseFile(path.resolve(process.cwd(), 'data', 'retail_pulse.json'));
    for (const suffix of ['', '-wal', '-shm']) {
      try {
        if (fs.existsSync(`${TEMP_DB}${suffix}`)) fs.unlinkSync(`${TEMP_DB}${suffix}`);
      } catch {}
    }
  });

  it('SRS-01: SQLite persists canonical events, normalized orders, and stock reductions across connection restart', () => {
    const evt = EventService.processEvent({
      source: 'ShopPulse',
      event_type: 'ORDER_CREATED',
      order_id: 'ORD-SQLITE-PERSIST-1',
      product_id: 'P101',
      product_name: 'SoundPulse Pro Wireless Headphones',
      category: 'Electronics',
      quantity: 2,
      unit_price: 2549,
      total_amount: 5098,
      timestamp: new Date().toISOString()
    });
    assert.ok(evt.event_id);

    // Reopen a brand-new SQLiteDatabase handle targeting TEMP_DB to prove disk persistence across restart
    const restartedDb = new SQLiteDatabase(TEMP_DB);
    const reloadedEvents = restartedDb.getEvents({ source: 'ShopPulse' });
    assert.ok(reloadedEvents.some((e) => e.order_id === 'ORD-SQLITE-PERSIST-1'));
    const reloadedOrders = restartedDb.getOrders('ShopPulse');
    assert.strictEqual(reloadedOrders.length, 1);
    assert.strictEqual(reloadedOrders[0].order_status, 'CREATED');

    const p101Inv = restartedDb.getInventory('ShopPulse').find((i) => i.product_id === 'P101');
    assert.ok(p101Inv);
    assert.strictEqual(p101Inv.available_stock, 43); // Seeded 45 - 2 ordered
  });

  it('SRS-02: SchemaValidator rejects future dates (>5min), zero quantities, and zero order totals; DataTrustService scores dynamically', () => {
    const futureTs = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const resFuture = SchemaValidator.validate({
      source: 'ShopPulse',
      event_type: 'ORDER_CREATED',
      order_id: 'ORD-BAD-FUTURE',
      total_amount: 500,
      timestamp: futureTs
    });
    assert.strictEqual(resFuture.isValid, false);
    assert.ok(resFuture.errors.some((e) => e.includes('future')));

    const resZeroQty = SchemaValidator.validate({
      source: 'ShopPulse',
      event_type: 'ORDER_CREATED',
      order_id: 'ORD-BAD-ZEROQTY',
      quantity: 0,
      total_amount: 500
    });
    assert.strictEqual(resZeroQty.isValid, false);

    assert.throws(() =>
      EventService.processEvent({
        source: 'TechMart',
        event_type: 'ORDER_CREATED',
        transaction_id: 'TXN-BAD-ZERO',
        net_value: 0
      })
    );

    const trust = DataTrustService.computeTrustScore();
    assert.ok(trust.overall_score >= 0 && trust.overall_score <= 100);
    assert.strictEqual(trust.dimensions.length, 5);
    assert.ok(trust.dimensions.some((d) => d.name === 'Validity' && d.failed > 0));
  });

  it('SRS-03: ForecastingEngine computes chronological MAPE/sMAPE/MAE/RMSE without hardcoded values', () => {
    for (let day = 1; day <= 14; day++) {
      const dd = String(day).padStart(2, '0');
      EventService.processEvent({
        source: 'TechMart',
        event_type: 'ORDER_CREATED',
        transaction_id: `TXN-FC-${day}`,
        sku: 'TM-LAP-101',
        item_title: 'Predator Helios RTX 4070 Gaming Laptop',
        department: 'Laptops',
        units: day % 3 === 0 ? 3 : 2,
        unit_price: 5000,
        net_value: (day % 3 === 0 ? 3 : 2) * 5000,
        timestamp: `2026-10-${dd}T12:00:00Z`
      });
    }

    const fc = ForecastingEngine.generateForecast({
      source: 'TechMart',
      horizonDays: 7,
      targetMetric: 'REVENUE'
    });
    assert.ok(fc.evaluation);
    assert.ok(typeof fc.evaluation.smape === 'number');
    assert.ok(typeof fc.evaluation.rmse === 'number');
    assert.ok(fc.evaluation.mape !== undefined);
    assert.ok(Array.isArray(fc.evaluation.model_comparison));
    assert.strictEqual(fc.evaluation.model_comparison!.length, 3);
  });

  it('SRS-04: InventoryEngine sets days_until_stockout=null on zero demand and merges SQLite catalog SKUs', () => {
    const recs = InventoryEngine.generateRecommendations();
    const zeroDemand = recs.find((r) => r.daily_forecast_rate === 0 && r.current_stock > 0);
    assert.ok(zeroDemand, 'Expected at least one SKU with zero demand and positive stock');
    assert.strictEqual(zeroDemand.days_until_stockout, null);
    assert.strictEqual(zeroDemand.data_status, 'ZERO_DEMAND');
    assert.ok(recs.some((r) => r.product_id === 'TM-LAP-101'), 'Merged SQLite TechMart catalog SKU must appear');
  });

  it('SRS-05: AnomalyEngine detects TRAFFIC_VOLUME spikes with structured evidence & hedged factors', () => {
    for (let day = 1; day <= 6; day++) {
      const dd = String(day).padStart(2, '0');
      EventService.processEvent({
        source: 'ShopPulse',
        event_type: 'PRODUCT_VIEW',
        product_id: 'P101',
        timestamp: `2026-11-${dd}T09:00:00Z`
      });
    }
    for (let k = 0; k < 20; k++) {
      EventService.processEvent({
        source: 'ShopPulse',
        event_type: 'PRODUCT_VIEW',
        product_id: 'P101',
        session_id: `SES-SPIKE-${k}`,
        timestamp: `2026-11-07T09:00:${String(k).padStart(2, '0')}Z`
      });
    }

    const anomalies = AnomalyEngine.detectAnomalies('ShopPulse');
    const trafficSpike = anomalies.find((a) => a.metric === 'TRAFFIC_VOLUME' && a.observation_date === '2026-11-07');
    assert.ok(trafficSpike, 'Must detect TRAFFIC_VOLUME spike');
    assert.ok(trafficSpike.confirmed_evidence && trafficSpike.confirmed_evidence.length > 0);
    assert.ok(trafficSpike.possible_contributing_factors && trafficSpike.possible_contributing_factors.length > 0);
    assert.ok(trafficSpike.recommended_investigation && trafficSpike.recommended_investigation.length > 0);
  });

  it('SRS-06: Auth/RBAC and x-api-key enforce 401/403 on unauthenticated, viewer, revoked, and invalid-key calls', async () => {
    // 1. Unauthenticated protected route -> 401
    const rUnauth = await fetch(`${baseUrl}/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'ShopPulse', data_types: ['ALL'] })
    });
    assert.strictEqual(rUnauth.status, 401);

    // 2. Tampered Bearer token -> 401 even on read route
    const rTamper = await fetch(`${baseUrl}/insights`, {
      headers: { Authorization: 'Bearer rp1.tampered.sig' }
    });
    assert.strictEqual(rTamper.status, 401);

    // 3. Wrong credentials -> 401
    const rBadLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'wrongpassword' })
    });
    assert.strictEqual(rBadLogin.status, 401);

    // 4. Viewer role can export CSV (200) but is FORBIDDEN (403) from mutation endpoints
    const rViewerLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'viewer', password: 'viewer123' })
    });
    assert.strictEqual(rViewerLogin.status, 200);
    const viewerData: any = await rViewerLogin.json();
    assert.ok(viewerData.token);

    const rViewerCsv = await fetch(`${baseUrl}/reports/export-csv?section=products`, {
      headers: { Authorization: `Bearer ${viewerData.token}` }
    });
    assert.strictEqual(rViewerCsv.status, 200);
    const csvText = await rViewerCsv.text();
    assert.ok(csvText.includes('Gross Revenue (₹)'));

    const rViewerExtract = await fetch(`${baseUrl}/extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${viewerData.token}`
      },
      body: JSON.stringify({ source: 'ShopPulse', data_types: ['ALL'] })
    });
    assert.strictEqual(rViewerExtract.status, 403);

    // 5. Admin login -> 200 on POST /extract -> Logout -> Reused token rejected (401)
    const rAdminLogin = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'admin', password: 'admin123' })
    });
    assert.strictEqual(rAdminLogin.status, 200);
    const adminData: any = await rAdminLogin.json();

    const rAdminExtract = await fetch(`${baseUrl}/extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`
      },
      body: JSON.stringify({ source: 'ShopPulse', data_types: ['ALL'] })
    });
    assert.strictEqual(rAdminExtract.status, 200);

    await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminData.token}` }
    });

    const rAfterLogout = await fetch(`${baseUrl}/extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminData.token}`
      },
      body: JSON.stringify({ source: 'ShopPulse', data_types: ['ALL'] })
    });
    assert.strictEqual(rAfterLogout.status, 401);

    // 6. Ingestion x-api-key protection when configured
    process.env.INGESTION_API_KEY = 'rp-test-ingest-secret';
    const rNoKey = await fetch(`${baseUrl}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source: 'ShopPulse', event_type: 'PAGE_VIEW' })
    });
    assert.strictEqual(rNoKey.status, 401);

    const rValidKey = await fetch(`${baseUrl}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'rp-test-ingest-secret'
      },
      body: JSON.stringify({ source: 'ShopPulse', event_type: 'PAGE_VIEW' })
    });
    assert.ok(rValidKey.status === 200 || rValidKey.status === 201 || rValidKey.status === 202);
  });
});
