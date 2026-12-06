import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { INITIAL_CATALOG_SEED } from './catalogSeed.js';
import {
  AnomalyRecord,
  ForecastRecord,
  InventoryRecommendation
} from '../predictive/types.js';
import {
  CanonicalEvent,
  ExtractionRecord,
  InventoryTableRecord,
  OrderRecord,
  PipelineAuditEntry,
  PipelineCounters,
  ProductCatalogRecord,
  SessionRecord,
  SimulatorScenario,
  SourceId,
  SourceRecord
} from './types.js';

const MODULE_DIR = __dirname;
const PKG_ROOT = path.resolve(MODULE_DIR, '..', '..');
const DEFAULT_DATA_DIR = path.join(PKG_ROOT, 'data');
const DEFAULT_SQLITE_PATH = process.env.SQLITE_DB_PATH
  ? path.resolve(process.env.SQLITE_DB_PATH)
  : path.join(DEFAULT_DATA_DIR, 'retail_pulse.db');
const DEFAULT_LEGACY_JSON_PATH = path.join(DEFAULT_DATA_DIR, 'retail_pulse.json');

interface RawJsonShape {
  events?: CanonicalEvent[];
  sources?: SourceRecord[];
  extractions?: ExtractionRecord[];
  sessions?: SessionRecord[];
  forecasts?: ForecastRecord[];
  anomalies?: AnomalyRecord[];
  inventory_recommendations?: InventoryRecommendation[];
  pipeline_audit?: PipelineAuditEntry[];
  pipeline_counters?: Record<string, PipelineCounters>;
  scenarios?: SimulatorScenario[];
}

function emptyCounters(): PipelineCounters {
  return {
    total_processed: 0,
    records_accepted: 0,
    records_rejected: 0,
    records_deduplicated: 0,
    validation_errors: 0,
    last_successful_ingestion: null,
    last_failed_ingestion: null
  };
}

function resolveSchemaSql(): string {
  const candidates = [
    path.join(MODULE_DIR, 'schema.postgres.sql'),
    path.join(PKG_ROOT, 'src', 'models', 'schema.postgres.sql')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return fs.readFileSync(candidate, 'utf-8');
    }
  }
  throw new Error(`RetailPulse SQL schema file not found. Searched: ${candidates.join(', ')}`);
}

function clonePlain<T>(row: T): T {
  return Object.assign({}, row);
}

/**
 * ACID transactional SQLite persistence layer using Node 24 built-in node:sqlite.
 * Uses PostgreSQL-compatible schema (schema.postgres.sql), parameterized queries,
 * WAL concurrency mode, and optional JSON mirror for isolated legacy test suites.
 */
export class SQLiteDatabase {
  private conn!: DatabaseSync;
  private sqlitePath: string = DEFAULT_SQLITE_PATH;
  private jsonMirrorPath: string | null = null;
  private isPrimaryDb: boolean = true;

  constructor(customFilePath?: string) {
    this.loadDatabaseFile(customFilePath || DEFAULT_SQLITE_PATH);
  }

  /**
   * Returns active SQLite database file path.
   */
  public getDbPath(): string {
    return this.sqlitePath;
  }

  /**
   * Opens or switches database target cleanly.
   * When given legacy retail_pulse.json, maps directly to primary retail_pulse.db.
   * When given an isolated test *.json fixture path, uses an isolated SQLite DB in OS temp
   * and writes atomic .json + .json.bak snapshots so SEC-06/legacy tests remain valid.
   */
  public loadDatabaseFile(filePath: string): void {
    const resolved = path.resolve(filePath);
    const parentDir = path.dirname(resolved);
    // Validate directory access upfront (required for A4-T5 filesystem failure test)
    fs.mkdirSync(parentDir, { recursive: true });

    const baseName = path.basename(resolved).toLowerCase();
    const isPrimaryJson = baseName === 'retail_pulse.json';
    const isJsonFixture = baseName.endsWith('.json') && !isPrimaryJson;

    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // Ignore already closed handles
      }
    }

    if (isJsonFixture) {
      const hash = crypto.createHash('sha1').update(resolved).digest('hex').slice(0, 10);
      const testDbDir = path.join(os.tmpdir(), 'retailpulse-test-dbs');
      fs.mkdirSync(testDbDir, { recursive: true });
      this.sqlitePath = path.join(testDbDir, `${baseName.replace(/\.json$/i, '')}-${hash}.db`);
      this.jsonMirrorPath = resolved;
      this.isPrimaryDb = false;
    } else if (isPrimaryJson) {
      this.sqlitePath = path.join(parentDir, 'retail_pulse.db');
      this.jsonMirrorPath = null;
      this.isPrimaryDb = true;
    } else {
      this.sqlitePath = resolved;
      this.jsonMirrorPath = null;
      this.isPrimaryDb = resolved === DEFAULT_SQLITE_PATH;
    }

    fs.mkdirSync(path.dirname(this.sqlitePath), { recursive: true });
    this.conn = new DatabaseSync(this.sqlitePath);
    this.conn.exec('PRAGMA busy_timeout = 10000;');
    this.conn.exec('PRAGMA journal_mode = WAL;');
    this.conn.exec('PRAGMA synchronous = NORMAL;');
    this.conn.exec('PRAGMA foreign_keys = ON;');

    this.ensureSchemaAndSeed();

    // If an isolated JSON fixture already existed with data on reload, hydrate SQLite from it
    if (this.jsonMirrorPath && fs.existsSync(this.jsonMirrorPath)) {
      const countRow = this.conn.prepare('SELECT COUNT(*) AS cnt FROM canonical_events').get() as { cnt: number };
      if (!countRow || countRow.cnt === 0) {
        try {
          const parsed = JSON.parse(fs.readFileSync(this.jsonMirrorPath, 'utf-8')) as RawJsonShape;
          this.importRawJson(parsed);
        } catch {
          // Corrupt JSON ignored; SQLite schema remains intact
        }
      }
    }
  }

  private runInTransaction<T>(fn: () => T): T {
    this.conn.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.conn.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.conn.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure if connection aborted
      }
      throw err;
    }
  }

  private ensureSchemaAndSeed(): void {
    // Fast read check to avoid contending write locks when many test processes boot at once
    const existingMigration = this.conn
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'")
      .get() as { name?: string } | undefined;

    if (existingMigration?.name) {
      const v1 = this.conn
        .prepare('SELECT version FROM schema_migrations WHERE version = 1')
        .get() as { version?: number } | undefined;
      if (v1?.version === 1) {
        return;
      }
    }

    const ddl = resolveSchemaSql();
    this.runInTransaction(() => {
      this.conn.exec(ddl);

      const hasV1 = this.conn
        .prepare('SELECT version FROM schema_migrations WHERE version = 1')
        .get() as { version?: number } | undefined;

      if (!hasV1) {
        const now = new Date().toISOString();
        this.conn
          .prepare('INSERT OR IGNORE INTO schema_migrations (version, description, applied_at) VALUES (?, ?, ?)')
          .run(1, 'Initial PostgreSQL-compatible relational schema + catalog seed', now);
      }

      this.seedDefaultSourcesAndCatalog();

      // Auto-migrate baseline retail_pulse.json once when initializing primary DB
      if (this.isPrimaryDb) {
        const evCount = this.conn.prepare('SELECT COUNT(*) AS cnt FROM canonical_events').get() as { cnt: number };
        const jsonCandidate = path.join(path.dirname(this.sqlitePath), 'retail_pulse.json');
        const legacyPath = fs.existsSync(jsonCandidate) ? jsonCandidate : DEFAULT_LEGACY_JSON_PATH;
        if (evCount.cnt === 0 && fs.existsSync(legacyPath)) {
          try {
            const raw = JSON.parse(fs.readFileSync(legacyPath, 'utf-8')) as RawJsonShape;
            this.importRawJsonInner(raw);
          } catch (err) {
            console.error('[SQLiteDatabase] Auto-migration from retail_pulse.json failed:', err);
          }
        }
      }
    });
  }

  private seedDefaultSourcesAndCatalog(): void {
    const upsertSource = this.conn.prepare(`
      INSERT OR IGNORE INTO data_sources (source_id, source_name, source_type, status, last_seen, event_count)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    upsertSource.run('ShopPulse', 'ShopPulse General E-Commerce', 'ecommerce', 'Connected', null, 0);
    upsertSource.run('TechMart', 'TechMart Electronics Store', 'ecommerce', 'Connected', null, 0);

    const now = new Date().toISOString();
    const upsertProduct = this.conn.prepare(`
      INSERT OR IGNORE INTO products (
        canonical_product_id, source, source_product_id, product_name, category,
        unit_price, unit_cost, initial_stock, supplier_lead_time_days,
        min_order_quantity, target_service_level, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const upsertInventory = this.conn.prepare(`
      INSERT OR IGNORE INTO inventory (
        product_id, source, available_stock, reserved_stock, incoming_replenishment,
        stock_data_source, last_replenished_at, updated_at
      ) VALUES (?, ?, ?, 0, 0, 'STORE_CATALOG_SEED', ?, ?)
    `);

    for (const item of INITIAL_CATALOG_SEED) {
      upsertProduct.run(
        item.canonical_product_id,
        item.source,
        item.source_product_id,
        item.product_name,
        item.category,
        item.unit_price,
        item.unit_cost,
        item.initial_stock,
        item.supplier_lead_time_days,
        item.min_order_quantity,
        item.target_service_level,
        now
      );
      upsertInventory.run(item.source_product_id, item.source, item.initial_stock, now, now);
    }
  }

  private importRawJson(raw: RawJsonShape): void {
    this.runInTransaction(() => {
      this.importRawJsonInner(raw);
    });
  }

  private importRawJsonInner(raw: RawJsonShape): void {
    if (Array.isArray(raw.sources)) {
      const stmt = this.conn.prepare(`
        INSERT INTO data_sources (source_id, source_name, source_type, status, last_seen, event_count)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(source_id) DO UPDATE SET
          source_name = excluded.source_name,
          source_type = excluded.source_type,
          status = excluded.status,
          last_seen = excluded.last_seen,
          event_count = excluded.event_count
      `);
      for (const s of raw.sources) {
        stmt.run(s.source_id, s.source_name, s.source_type || 'ecommerce', s.status || 'Connected', s.last_seen ?? null, s.event_count || 0);
      }
    }

    if (Array.isArray(raw.sessions)) {
      const stmt = this.conn.prepare(`
        INSERT INTO sessions (session_id, source, user_id, started_at, last_activity)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(session_id) DO UPDATE SET
          last_activity = excluded.last_activity,
          user_id = COALESCE(excluded.user_id, sessions.user_id)
      `);
      for (const ses of raw.sessions) {
        stmt.run(ses.session_id, ses.source, ses.user_id ?? null, ses.started_at, ses.last_activity);
      }
    }

    if (Array.isArray(raw.events)) {
      // Old retail_pulse.json was stored newest-first; insert oldest-first so seq preserves chronological order
      const ordered = [...raw.events].reverse();
      const seenEventIds = new Set<string>();
      const insertEvt = this.conn.prepare(`
        INSERT OR IGNORE INTO canonical_events (
          event_id, source, source_type, event_type, session_id, user_id, canonical_user_id,
          product_id, canonical_product_id, product_name, category, order_id, canonical_transaction_id,
          search_query, results_count, view_duration_seconds, quantity, unit_price, total_amount,
          cart_value, item_count, rating, payment_method, timestamp, payload, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      for (let idx = 0; idx < ordered.length; idx++) {
        const e = ordered[idx];
        let evtId = e.event_id || `EVT-MIG-${idx}`;
        if (seenEventIds.has(evtId)) {
          evtId = `${evtId}-MIG-${idx}`;
        }
        seenEventIds.add(evtId);

        const ts = e.timestamp || new Date().toISOString();
        const createdAt = e.created_at || ts;
        const sessionId = e.session_id || 'UNKNOWN-SESSION';
        const info = insertEvt.run(
          evtId,
          e.source,
          e.source_type || 'ecommerce',
          e.event_type,
          sessionId,
          e.user_id ?? null,
          e.canonical_user_id ?? null,
          e.product_id ?? null,
          e.canonical_product_id ?? null,
          e.product_name ?? null,
          e.category ?? null,
          e.order_id ?? null,
          e.canonical_transaction_id ?? null,
          e.search_query ?? null,
          e.results_count ?? null,
          e.view_duration_seconds ?? null,
          e.quantity ?? null,
          e.unit_price ?? null,
          e.total_amount ?? null,
          e.cart_value ?? null,
          e.item_count ?? null,
          e.rating ?? null,
          e.payment_method ?? null,
          ts,
          typeof e.payload === 'string' ? e.payload : JSON.stringify(e.payload || {}),
          createdAt
        );
        if (info.changes > 0) {
          this.syncOrderAndInventoryOnEvent({ ...e, event_id: evtId, session_id: sessionId, timestamp: ts, created_at: createdAt });
        }
      }
    }

    if (Array.isArray(raw.extractions)) {
      const stmt = this.conn.prepare(`
        INSERT OR IGNORE INTO extraction_history (
          extraction_id, source, data_type, records_extracted, started_at, completed_at, status, extracted_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const ext of [...raw.extractions].reverse()) {
        stmt.run(
          ext.extraction_id,
          ext.source,
          ext.data_type,
          ext.records_extracted ?? 0,
          ext.started_at,
          ext.completed_at,
          ext.status,
          ext.extracted_data ? JSON.stringify(ext.extracted_data) : null
        );
      }
    }

    if (Array.isArray(raw.forecasts)) {
      const stmt = this.conn.prepare(`
        INSERT OR REPLACE INTO forecasts (forecast_key, source, product_id, horizon_days, data_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (const f of raw.forecasts) {
        const key = `${f.source}:${f.product_id || ''}:${f.horizon_days || 7}`;
        stmt.run(key, f.source, f.product_id ?? null, f.horizon_days || 7, JSON.stringify(f), f.created_at || new Date().toISOString());
      }
    }

    if (Array.isArray(raw.anomalies)) {
      const stmt = this.conn.prepare(`
        INSERT OR REPLACE INTO anomalies (anomaly_id, source, metric, severity, observation_date, acknowledged, data_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const a of raw.anomalies) {
        stmt.run(
          a.anomaly_id,
          a.source,
          a.metric,
          a.severity,
          a.observation_date,
          a.acknowledged ? 1 : 0,
          JSON.stringify(a),
          a.created_at || new Date().toISOString()
        );
      }
    }

    if (Array.isArray(raw.inventory_recommendations)) {
      const stmt = this.conn.prepare(`
        INSERT OR REPLACE INTO inventory_recommendations (product_key, source, data_json, created_at)
        VALUES (?, ?, ?, ?)
      `);
      for (const r of raw.inventory_recommendations) {
        stmt.run(`${r.source}:${r.product_id}`, r.source, JSON.stringify(r), r.created_at || new Date().toISOString());
      }
    }

    if (Array.isArray(raw.pipeline_audit)) {
      const stmt = this.conn.prepare(`
        INSERT OR IGNORE INTO validation_records (
          audit_id, timestamp, source, stage, status, event_type, error_details, quality_flags, correlation_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const entry of [...raw.pipeline_audit].reverse()) {
        stmt.run(
          entry.audit_id,
          entry.timestamp,
          entry.source,
          entry.stage,
          entry.status,
          entry.event_type ?? null,
          entry.error_details ? JSON.stringify(entry.error_details) : null,
          null,
          entry.correlation_id || 'INGEST'
        );
      }
    }

    if (raw.pipeline_counters && typeof raw.pipeline_counters === 'object') {
      const stmt = this.conn.prepare(`
        INSERT OR REPLACE INTO pipeline_counters (
          source_key, total_processed, records_accepted, records_rejected,
          records_deduplicated, validation_errors, last_successful_ingestion, last_failed_ingestion
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const [k, c] of Object.entries(raw.pipeline_counters)) {
        stmt.run(
          k,
          c.total_processed || 0,
          c.records_accepted || 0,
          c.records_rejected || 0,
          c.records_deduplicated || 0,
          c.validation_errors || 0,
          c.last_successful_ingestion ?? null,
          c.last_failed_ingestion ?? null
        );
      }
    }

    if (Array.isArray(raw.scenarios)) {
      const stmt = this.conn.prepare(`
        INSERT OR REPLACE INTO scenarios (id, name, created_at, data_json)
        VALUES (?, ?, ?, ?)
      `);
      for (const sc of raw.scenarios) {
        stmt.run(sc.id, sc.name, sc.created_at || new Date().toISOString(), JSON.stringify(sc));
      }
    }
  }

  private syncOrderAndInventoryOnEvent(event: CanonicalEvent): void {
    const now = event.timestamp || new Date().toISOString();
    if (event.event_type === 'ORDER_CREATED' && event.order_id) {
      const orderKey = `${event.source}:${event.order_id}`;
      const qty = Math.max(1, Number(event.quantity ?? event.item_count ?? 1));
      const totalAmount = Number(event.total_amount ?? 0);

      this.conn
        .prepare(`
          INSERT OR IGNORE INTO orders (
            order_key, order_id, canonical_transaction_id, source, session_id,
            canonical_user_id, order_status, payment_method, product_id, product_name,
            category, quantity, total_amount, order_timestamp, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'CREATED', ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          orderKey,
          event.order_id,
          event.canonical_transaction_id ?? null,
          event.source,
          event.session_id,
          event.canonical_user_id ?? event.user_id ?? null,
          event.payment_method ?? null,
          event.product_id ?? null,
          event.product_name ?? null,
          event.category ?? null,
          qty,
          totalAmount,
          now,
          event.created_at || now
        );

      if (event.product_id) {
        this.conn
          .prepare(`
            UPDATE inventory
            SET available_stock = MAX(0, available_stock - ?), updated_at = ?
            WHERE source = ? AND product_id = ?
          `)
          .run(qty, now, event.source, event.product_id);
      }
    } else if (event.event_type === 'ORDER_CANCELLED' && event.order_id) {
      const orderKey = `${event.source}:${event.order_id}`;
      const existing = this.conn
        .prepare('SELECT order_status, product_id, quantity FROM orders WHERE order_key = ?')
        .get(orderKey) as { order_status?: string; product_id?: string | null; quantity?: number } | undefined;

      if (existing && existing.order_status !== 'CANCELLED') {
        this.conn.prepare("UPDATE orders SET order_status = 'CANCELLED' WHERE order_key = ?").run(orderKey);
        if (existing.product_id && existing.quantity) {
          this.conn
            .prepare(`
              UPDATE inventory
              SET available_stock = available_stock + ?, updated_at = ?
              WHERE source = ? AND product_id = ?
            `)
            .run(existing.quantity, now, event.source, existing.product_id);
        }
      }
    }
  }

  /**
   * Synchronizes isolated JSON fixture + .bak snapshot when test suite loads a .json fixture path.
   */
  public save(): void {
    if (!this.jsonMirrorPath) {
      return;
    }
    const countersMap: Record<string, PipelineCounters> = {};
    const counterRows = this.conn.prepare('SELECT * FROM pipeline_counters').all() as unknown as Array<
      PipelineCounters & { source_key: string }
    >;
    for (const row of counterRows) {
      const { source_key, ...rest } = row;
      countersMap[source_key] = clonePlain(rest);
    }

    const payload: RawJsonShape = {
      events: this.getEvents(),
      sources: this.getSources(),
      extractions: this.getExtractions(),
      sessions: (this.conn.prepare('SELECT * FROM sessions').all() as unknown as SessionRecord[]).map(clonePlain),
      forecasts: this.getForecasts(),
      anomalies: this.getAnomalies(),
      inventory_recommendations: this.getInventoryRecommendations(),
      pipeline_audit: this.getPipelineAudit(500),
      pipeline_counters: countersMap,
      scenarios: this.getScenarios()
    };

    const dir = path.dirname(this.jsonMirrorPath);
    fs.mkdirSync(dir, { recursive: true });
    if (fs.existsSync(this.jsonMirrorPath)) {
      fs.copyFileSync(this.jsonMirrorPath, `${this.jsonMirrorPath}.bak`);
    }
    const tmpPath = `${this.jsonMirrorPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.jsonMirrorPath);
    // Ensure .bak exists on initial creation as required by SEC-06
    if (!fs.existsSync(`${this.jsonMirrorPath}.bak`)) {
      fs.copyFileSync(this.jsonMirrorPath, `${this.jsonMirrorPath}.bak`);
    }
  }

  public clearAllData(): void {
    this.runInTransaction(() => {
      this.conn.exec(`
        DELETE FROM canonical_events;
        DELETE FROM orders;
        DELETE FROM validation_records;
        DELETE FROM pipeline_counters;
        DELETE FROM extraction_history;
        DELETE FROM sessions;
        DELETE FROM forecasts;
        DELETE FROM anomalies;
        DELETE FROM inventory_recommendations;
        DELETE FROM scenarios;
        DELETE FROM data_sources;
        DELETE FROM products;
        DELETE FROM inventory;
      `);
      this.seedDefaultSourcesAndCatalog();
    });
    if (this.jsonMirrorPath) {
      this.save();
    }
  }

  public insertCanonicalEvent(event: CanonicalEvent): { inserted: boolean; event: CanonicalEvent } {
    const result = this.runInTransaction(() => {
      // 1. Check duplicate by event_id
      if (event.event_id) {
        const byId = this.conn
          .prepare('SELECT * FROM canonical_events WHERE event_id = ?')
          .get(event.event_id) as Record<string, any> | undefined;
        if (byId) {
          return { inserted: false, event: this.rowToCanonicalEvent(byId) };
        }
      }

      // 2. Check duplicate order_id on ORDER_CREATED
      if (event.event_type === 'ORDER_CREATED' && event.order_id) {
        const byOrder = this.conn
          .prepare("SELECT * FROM canonical_events WHERE source = ? AND event_type = 'ORDER_CREATED' AND order_id = ?")
          .get(event.source, event.order_id) as Record<string, any> | undefined;
        if (byOrder) {
          return { inserted: false, event: this.rowToCanonicalEvent(byOrder) };
        }
      }

      // 3. Check duplicate timing fingerprint
      const sessionId = event.session_id || 'UNKNOWN-SESSION';
      const ts = event.timestamp || new Date().toISOString();
      const byTiming = this.conn
        .prepare('SELECT * FROM canonical_events WHERE source = ? AND session_id = ? AND event_type = ? AND timestamp = ?')
        .get(event.source, sessionId, event.event_type, ts) as Record<string, any> | undefined;
      if (byTiming) {
        return { inserted: false, event: this.rowToCanonicalEvent(byTiming) };
      }

      const prefix = event.source === 'ShopPulse' ? 'SP' : event.source === 'TechMart' ? 'TM' : 'RP';
      const finalEventId = event.event_id || `EVT-${prefix}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
      const createdAt = event.created_at || new Date().toISOString();
      const storedEvent: CanonicalEvent = {
        ...event,
        event_id: finalEventId,
        session_id: sessionId,
        timestamp: ts,
        created_at: createdAt
      };

      this.conn
        .prepare(`
          INSERT INTO canonical_events (
            event_id, source, source_type, event_type, session_id, user_id, canonical_user_id,
            product_id, canonical_product_id, product_name, category, order_id, canonical_transaction_id,
            search_query, results_count, view_duration_seconds, quantity, unit_price, total_amount,
            cart_value, item_count, rating, payment_method, timestamp, payload, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          storedEvent.event_id,
          storedEvent.source,
          storedEvent.source_type || 'ecommerce',
          storedEvent.event_type,
          storedEvent.session_id,
          storedEvent.user_id ?? null,
          storedEvent.canonical_user_id ?? null,
          storedEvent.product_id ?? null,
          storedEvent.canonical_product_id ?? null,
          storedEvent.product_name ?? null,
          storedEvent.category ?? null,
          storedEvent.order_id ?? null,
          storedEvent.canonical_transaction_id ?? null,
          storedEvent.search_query ?? null,
          storedEvent.results_count ?? null,
          storedEvent.view_duration_seconds ?? null,
          storedEvent.quantity ?? null,
          storedEvent.unit_price ?? null,
          storedEvent.total_amount ?? null,
          storedEvent.cart_value ?? null,
          storedEvent.item_count ?? null,
          storedEvent.rating ?? null,
          storedEvent.payment_method ?? null,
          storedEvent.timestamp,
          typeof storedEvent.payload === 'string' ? storedEvent.payload : JSON.stringify(storedEvent.payload || {}),
          storedEvent.created_at
        );

      this.conn
        .prepare(`
          INSERT INTO data_sources (source_id, source_name, source_type, status, last_seen, event_count)
          VALUES (?, ?, ?, 'Connected', ?, 1)
          ON CONFLICT(source_id) DO UPDATE SET
            status = 'Connected',
            last_seen = excluded.last_seen,
            event_count = data_sources.event_count + 1
        `)
        .run(
          storedEvent.source,
          storedEvent.source === 'ShopPulse'
            ? 'ShopPulse General E-Commerce'
            : storedEvent.source === 'TechMart'
              ? 'TechMart Electronics Store'
              : storedEvent.source,
          storedEvent.source_type || 'ecommerce',
          storedEvent.timestamp
        );

      this.syncOrderAndInventoryOnEvent(storedEvent);
      return { inserted: true, event: storedEvent };
    });

    if (result.inserted && this.jsonMirrorPath) {
      this.save();
    }
    return result;
  }

  public insertEvent(event: CanonicalEvent): { inserted: boolean; event: CanonicalEvent } {
    return this.insertCanonicalEvent(event);
  }

  private rowToCanonicalEvent(row: Record<string, any>): CanonicalEvent {
    return {
      event_id: row.event_id,
      source: row.source,
      source_type: row.source_type,
      event_type: row.event_type,
      session_id: row.session_id,
      user_id: row.user_id ?? null,
      canonical_user_id: row.canonical_user_id ?? null,
      product_id: row.product_id ?? null,
      canonical_product_id: row.canonical_product_id ?? null,
      product_name: row.product_name ?? null,
      category: row.category ?? null,
      order_id: row.order_id ?? null,
      canonical_transaction_id: row.canonical_transaction_id ?? null,
      search_query: row.search_query ?? null,
      results_count: row.results_count ?? null,
      view_duration_seconds: row.view_duration_seconds ?? null,
      quantity: row.quantity ?? null,
      unit_price: row.unit_price ?? null,
      total_amount: row.total_amount ?? null,
      cart_value: row.cart_value ?? null,
      item_count: row.item_count ?? null,
      rating: row.rating ?? null,
      payment_method: row.payment_method ?? null,
      timestamp: row.timestamp,
      payload: row.payload,
      created_at: row.created_at
    };
  }

  public getEvents(options?: { source?: string; limit?: number; session_id?: string }): CanonicalEvent[] {
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (options?.source && !['all', 'all sources'].includes(options.source.toLowerCase())) {
      clauses.push('LOWER(source) = LOWER(?)');
      params.push(options.source);
    }
    if (options?.session_id) {
      clauses.push('session_id = ?');
      params.push(options.session_id);
    }

    let sql = 'SELECT * FROM canonical_events';
    if (clauses.length > 0) {
      sql += ` WHERE ${clauses.join(' AND ')}`;
    }
    sql += ' ORDER BY seq DESC';

    if (options?.limit && options.limit > 0) {
      sql += ' LIMIT ?';
      params.push(options.limit);
    }

    const rows = this.conn.prepare(sql).all(...params) as Array<Record<string, any>>;
    return rows.map((r) => this.rowToCanonicalEvent(r));
  }

  public getSources(): SourceRecord[] {
    const rows = this.conn.prepare('SELECT * FROM data_sources ORDER BY source_id ASC').all() as unknown as SourceRecord[];
    return rows.map(clonePlain);
  }

  public getProducts(source?: string): ProductCatalogRecord[] {
    const hasFilter = source && !['all', 'all sources'].includes(source.toLowerCase());
    const sql = hasFilter
      ? 'SELECT * FROM products WHERE LOWER(source) = LOWER(?) ORDER BY source_product_id ASC'
      : 'SELECT * FROM products ORDER BY source ASC, source_product_id ASC';
    const rows = (hasFilter ? this.conn.prepare(sql).all(source!) : this.conn.prepare(sql).all()) as unknown as ProductCatalogRecord[];
    return rows.map(clonePlain);
  }

  public getInventory(source?: string): InventoryTableRecord[] {
    const hasFilter = source && !['all', 'all sources'].includes(source.toLowerCase());
    const sql = hasFilter
      ? 'SELECT * FROM inventory WHERE LOWER(source) = LOWER(?) ORDER BY product_id ASC'
      : 'SELECT * FROM inventory ORDER BY source ASC, product_id ASC';
    const rows = (hasFilter ? this.conn.prepare(sql).all(source!) : this.conn.prepare(sql).all()) as unknown as InventoryTableRecord[];
    return rows.map(clonePlain);
  }

  public getOrders(source?: string): OrderRecord[] {
    const hasFilter = source && !['all', 'all sources'].includes(source.toLowerCase());
    const sql = hasFilter
      ? 'SELECT * FROM orders WHERE LOWER(source) = LOWER(?) ORDER BY order_timestamp DESC'
      : 'SELECT * FROM orders ORDER BY order_timestamp DESC';
    const rows = (hasFilter ? this.conn.prepare(sql).all(source!) : this.conn.prepare(sql).all()) as unknown as OrderRecord[];
    return rows.map(clonePlain);
  }

  public insertExtraction(record: ExtractionRecord): void {
    this.runInTransaction(() => {
      this.conn
        .prepare(`
          INSERT INTO extraction_history (
            extraction_id, source, data_type, records_extracted, started_at, completed_at, status, extracted_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          record.extraction_id,
          record.source,
          record.data_type,
          record.records_extracted ?? 0,
          record.started_at,
          record.completed_at,
          record.status,
          record.extracted_data ? JSON.stringify(record.extracted_data) : null
        );
    });
    if (this.jsonMirrorPath) {
      this.save();
    }
  }

  public getExtractions(source?: string): ExtractionRecord[] {
    const hasFilter = source && !['all', 'all sources'].includes(source.toLowerCase());
    const sql = hasFilter
      ? 'SELECT * FROM extraction_history WHERE LOWER(source) = LOWER(?) ORDER BY seq DESC'
      : 'SELECT * FROM extraction_history ORDER BY seq DESC';
    const rows = (hasFilter ? this.conn.prepare(sql).all(source!) : this.conn.prepare(sql).all()) as Array<Record<string, any>>;
    return rows.map((row) => ({
      extraction_id: row.extraction_id,
      source: row.source,
      data_type: row.data_type,
      records_extracted: row.records_extracted,
      started_at: row.started_at,
      completed_at: row.completed_at,
      status: row.status,
      extracted_data: row.extracted_data ? JSON.parse(row.extracted_data) : undefined
    }));
  }

  public upsertSession(sessionId: string, source: SourceId, userId: string | null, timestamp: string): void {
    this.runInTransaction(() => {
      this.conn
        .prepare(`
          INSERT INTO sessions (session_id, source, user_id, started_at, last_activity)
          VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(session_id) DO UPDATE SET
            last_activity = excluded.last_activity,
            user_id = COALESCE(excluded.user_id, sessions.user_id)
        `)
        .run(sessionId, source, userId ?? null, timestamp, timestamp);
    });
    if (this.jsonMirrorPath) {
      this.save();
    }
  }

  public getSessionsCount(source?: string): number {
    const hasFilter = source && !['all', 'all sources'].includes(source.toLowerCase());
    const row = (hasFilter
      ? this.conn.prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE LOWER(source) = LOWER(?)').get(source!)
      : this.conn.prepare('SELECT COUNT(*) AS cnt FROM sessions').get()) as { cnt: number };
    return row?.cnt || 0;
  }

  public saveForecast(record: ForecastRecord): void {
    const key = `${record.source}:${record.product_id || ''}:${record.horizon_days || 7}`;
    this.runInTransaction(() => {
      this.conn
        .prepare(`
          INSERT INTO forecasts (forecast_key, source, product_id, horizon_days, data_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(forecast_key) DO UPDATE SET
            data_json = excluded.data_json,
            created_at = excluded.created_at
        `)
        .run(key, record.source, record.product_id ?? null, record.horizon_days || 7, JSON.stringify(record), record.created_at || new Date().toISOString());
    });
    if (this.jsonMirrorPath) {
      this.save();
    }
  }

  public getForecasts(filter?: { source?: string; product_id?: string | null }): ForecastRecord[] {
    const clauses: string[] = [];
    const params: Array<string> = [];
    if (filter?.source && !['all', 'all sources'].includes(filter.source.toLowerCase())) {
      clauses.push('LOWER(source) = LOWER(?)');
      params.push(filter.source);
    }
    if (filter && filter.product_id !== undefined) {
      if (filter.product_id === null) {
        clauses.push('product_id IS NULL');
      } else {
        clauses.push('product_id = ?');
        params.push(filter.product_id);
      }
    }
    let sql = 'SELECT data_json FROM forecasts';
    if (clauses.length > 0) sql += ` WHERE ${clauses.join(' AND ')}`;
    sql += ' ORDER BY created_at DESC';
    const rows = this.conn.prepare(sql).all(...params) as Array<{ data_json: string }>;
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public saveAnomalies(records: AnomalyRecord[]): void {
    this.runInTransaction(() => {
      const stmt = this.conn.prepare(`
        INSERT INTO anomalies (anomaly_id, source, metric, severity, observation_date, acknowledged, data_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(anomaly_id) DO UPDATE SET
          severity = excluded.severity,
          data_json = excluded.data_json
      `);
      for (const rec of records) {
        stmt.run(
          rec.anomaly_id,
          rec.source,
          rec.metric,
          rec.severity,
          rec.observation_date,
          rec.acknowledged ? 1 : 0,
          JSON.stringify(rec),
          rec.created_at || new Date().toISOString()
        );
      }
    });
    if (this.jsonMirrorPath) {
      this.save();
    }
  }

  public getAnomalies(filter?: { source?: string; metric?: string; severity?: string }): AnomalyRecord[] {
    const clauses: string[] = [];
    const params: string[] = [];
    if (filter?.source && !['all', 'all sources'].includes(filter.source.toLowerCase())) {
      clauses.push('LOWER(source) = LOWER(?)');
      params.push(filter.source);
    }
    if (filter?.metric) {
      clauses.push('metric = ?');
      params.push(filter.metric);
    }
    if (filter?.severity) {
      clauses.push('severity = ?');
      params.push(filter.severity);
    }
    let sql = 'SELECT data_json, acknowledged FROM anomalies';
    if (clauses.length > 0) sql += ` WHERE ${clauses.join(' AND ')}`;
    sql += ' ORDER BY observation_date DESC, created_at DESC';
    const rows = this.conn.prepare(sql).all(...params) as Array<{ data_json: string; acknowledged: number }>;
    return rows.map((r) => {
      const parsed = JSON.parse(r.data_json) as AnomalyRecord;
      return { ...parsed, acknowledged: Boolean(r.acknowledged) };
    });
  }

  public acknowledgeAnomaly(anomalyId: string): boolean {
    const updated = this.runInTransaction(() => {
      const row = this.conn.prepare('SELECT data_json FROM anomalies WHERE anomaly_id = ?').get(anomalyId) as { data_json: string } | undefined;
      if (!row) return false;
      const parsed = JSON.parse(row.data_json);
      parsed.acknowledged = true;
      this.conn
        .prepare('UPDATE anomalies SET acknowledged = 1, data_json = ? WHERE anomaly_id = ?')
        .run(JSON.stringify(parsed), anomalyId);
      return true;
    });
    if (updated && this.jsonMirrorPath) {
      this.save();
    }
    return updated;
  }

  public saveInventoryRecommendations(records: InventoryRecommendation[]): void {
    this.runInTransaction(() => {
      const stmt = this.conn.prepare(`
        INSERT INTO inventory_recommendations (product_key, source, data_json, created_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(product_key) DO UPDATE SET
          data_json = excluded.data_json,
          created_at = excluded.created_at
      `);
      for (const rec of records) {
        stmt.run(`${rec.source}:${rec.product_id}`, rec.source, JSON.stringify(rec), rec.created_at || new Date().toISOString());
      }
    });
    if (this.jsonMirrorPath) {
      this.save();
    }
  }

  public getInventoryRecommendations(source?: string): InventoryRecommendation[] {
    const hasFilter = source && !['all', 'all sources'].includes(source.toLowerCase());
    const sql = hasFilter
      ? 'SELECT data_json FROM inventory_recommendations WHERE LOWER(source) = LOWER(?) ORDER BY created_at DESC'
      : 'SELECT data_json FROM inventory_recommendations ORDER BY created_at DESC';
    const rows = (hasFilter ? this.conn.prepare(sql).all(source!) : this.conn.prepare(sql).all()) as Array<{ data_json: string }>;
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public recordPipelineAudit(entry: Omit<PipelineAuditEntry, 'audit_id' | 'timestamp'>): PipelineAuditEntry {
    const fullEntry: PipelineAuditEntry = {
      audit_id: `AUD-${Date.now().toString(36)}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toISOString(),
      ...entry
    };

    this.runInTransaction(() => {
      this.conn
        .prepare(`
          INSERT INTO validation_records (
            audit_id, timestamp, source, stage, status, event_type, error_details, quality_flags, correlation_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          fullEntry.audit_id,
          fullEntry.timestamp,
          fullEntry.source,
          fullEntry.stage,
          fullEntry.status,
          fullEntry.event_type ?? null,
          fullEntry.error_details ? JSON.stringify(fullEntry.error_details) : null,
          null,
          fullEntry.correlation_id || 'INGEST'
        );

      const keys = [fullEntry.source, 'ALL'];
      for (const k of keys) {
        const current = this.getPipelineCountersRow(k);
        current.total_processed += 1;
        if (fullEntry.status === 'ACCEPTED') {
          current.records_accepted += 1;
          current.last_successful_ingestion = fullEntry.timestamp;
        } else if (fullEntry.status === 'REJECTED') {
          current.records_rejected += 1;
          if (fullEntry.stage === 'VALIDATION') {
            current.validation_errors += 1;
          }
          current.last_failed_ingestion = fullEntry.timestamp;
        } else if (fullEntry.status === 'DEDUPLICATED') {
          current.records_deduplicated += 1;
        }

        this.conn
          .prepare(`
            INSERT INTO pipeline_counters (
              source_key, total_processed, records_accepted, records_rejected,
              records_deduplicated, validation_errors, last_successful_ingestion, last_failed_ingestion
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(source_key) DO UPDATE SET
              total_processed = excluded.total_processed,
              records_accepted = excluded.records_accepted,
              records_rejected = excluded.records_rejected,
              records_deduplicated = excluded.records_deduplicated,
              validation_errors = excluded.validation_errors,
              last_successful_ingestion = excluded.last_successful_ingestion,
              last_failed_ingestion = excluded.last_failed_ingestion
          `)
          .run(
            k,
            current.total_processed,
            current.records_accepted,
            current.records_rejected,
            current.records_deduplicated,
            current.validation_errors,
            current.last_successful_ingestion,
            current.last_failed_ingestion
          );
      }
    });

    if (this.jsonMirrorPath) {
      this.save();
    }
    return fullEntry;
  }

  private getPipelineCountersRow(sourceKey: string): PipelineCounters {
    const row = this.conn
      .prepare('SELECT * FROM pipeline_counters WHERE source_key = ?')
      .get(sourceKey) as (PipelineCounters & { source_key: string }) | undefined;
    if (!row) {
      return emptyCounters();
    }
    const { source_key: _ignored, ...counters } = row;
    return clonePlain(counters);
  }

  public getPipelineAudit(limit = 100, source?: string): PipelineAuditEntry[] {
    const hasFilter = source && !['all', 'all sources'].includes(source.toLowerCase());
    const sql = hasFilter
      ? 'SELECT * FROM validation_records WHERE LOWER(source) = LOWER(?) ORDER BY seq DESC LIMIT ?'
      : 'SELECT * FROM validation_records ORDER BY seq DESC LIMIT ?';
    const rows = (hasFilter ? this.conn.prepare(sql).all(source!, limit) : this.conn.prepare(sql).all(limit)) as Array<Record<string, any>>;
    return rows.map((row) => ({
      audit_id: row.audit_id,
      timestamp: row.timestamp,
      source: row.source,
      stage: row.stage,
      status: row.status,
      event_type: row.event_type ?? undefined,
      error_details: row.error_details ? JSON.parse(row.error_details) : undefined,
      correlation_id: row.correlation_id
    }));
  }

  public getPipelineCounters(source?: string): PipelineCounters {
    const key = source && !['all', 'all sources'].includes(source.toLowerCase()) ? source : 'ALL';
    return this.getPipelineCountersRow(key);
  }

  public saveScenario(scenario: SimulatorScenario): void {
    this.runInTransaction(() => {
      this.conn
        .prepare(`
          INSERT INTO scenarios (id, name, created_at, data_json)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            name = excluded.name,
            data_json = excluded.data_json
        `)
        .run(scenario.id, scenario.name, scenario.created_at || new Date().toISOString(), JSON.stringify(scenario));
    });
    if (this.jsonMirrorPath) {
      this.save();
    }
  }

  public getScenarios(): SimulatorScenario[] {
    const rows = this.conn.prepare('SELECT data_json FROM scenarios ORDER BY created_at DESC').all() as Array<{ data_json: string }>;
    return rows.map((r) => JSON.parse(r.data_json));
  }

  public deleteScenario(id: string): boolean {
    const deleted = this.runInTransaction(() => {
      const info = this.conn.prepare('DELETE FROM scenarios WHERE id = ?').run(id);
      return info.changes > 0;
    });
    if (deleted && this.jsonMirrorPath) {
      this.save();
    }
    return deleted;
  }
}

export { SQLiteDatabase as JSONDatabase };
export const db = new SQLiteDatabase();
