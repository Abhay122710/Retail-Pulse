-- RetailPulse Centralized Relational Warehouse Schema (PostgreSQL-Compatible DDL)
-- Executed natively in SQLite (backend/Node 24 node:sqlite) and compatible with PostgreSQL 14+

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  description TEXT NOT NULL,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS data_sources (
  source_id TEXT PRIMARY KEY,
  source_name TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'ecommerce',
  status TEXT NOT NULL DEFAULT 'Connected',
  last_seen TEXT,
  event_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  canonical_product_id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  source_product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_price REAL NOT NULL DEFAULT 0,
  unit_cost REAL,
  initial_stock INTEGER NOT NULL DEFAULT 0,
  supplier_lead_time_days INTEGER,
  min_order_quantity INTEGER,
  target_service_level REAL DEFAULT 0.95,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_products_source_pid ON products (source, source_product_id);

CREATE TABLE IF NOT EXISTS inventory (
  product_id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  available_stock INTEGER NOT NULL DEFAULT 0,
  reserved_stock INTEGER NOT NULL DEFAULT 0,
  incoming_replenishment INTEGER NOT NULL DEFAULT 0,
  stock_data_source TEXT NOT NULL DEFAULT 'DEMO_ESTIMATED',
  last_replenished_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_inventory_source ON inventory (source);

CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  user_id TEXT,
  started_at TEXT NOT NULL,
  last_activity TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_source ON sessions (source);

CREATE TABLE IF NOT EXISTS canonical_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'ecommerce',
  event_type TEXT NOT NULL,
  session_id TEXT NOT NULL,
  user_id TEXT,
  canonical_user_id TEXT,
  product_id TEXT,
  canonical_product_id TEXT,
  product_name TEXT,
  category TEXT,
  order_id TEXT,
  canonical_transaction_id TEXT,
  search_query TEXT,
  results_count INTEGER,
  view_duration_seconds INTEGER,
  quantity INTEGER,
  unit_price REAL,
  total_amount REAL,
  cart_value REAL,
  item_count INTEGER,
  rating REAL,
  payment_method TEXT,
  timestamp TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_source_ts ON canonical_events (source, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_events_type_ts ON canonical_events (event_type, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_events_session ON canonical_events (session_id);
CREATE INDEX IF NOT EXISTS idx_events_product ON canonical_events (product_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_events_unique_order ON canonical_events (source, order_id)
  WHERE event_type = 'ORDER_CREATED' AND order_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_events_dedup_timing ON canonical_events (source, session_id, event_type, timestamp);

CREATE TABLE IF NOT EXISTS orders (
  order_key TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  canonical_transaction_id TEXT,
  source TEXT NOT NULL,
  session_id TEXT NOT NULL,
  canonical_user_id TEXT,
  order_status TEXT NOT NULL DEFAULT 'CREATED',
  payment_method TEXT,
  product_id TEXT,
  product_name TEXT,
  category TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  total_amount REAL NOT NULL DEFAULT 0,
  order_timestamp TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_orders_source_ts ON orders (source, order_timestamp DESC);

CREATE TABLE IF NOT EXISTS validation_records (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  audit_id TEXT NOT NULL UNIQUE,
  timestamp TEXT NOT NULL,
  source TEXT NOT NULL,
  stage TEXT NOT NULL,
  status TEXT NOT NULL,
  event_type TEXT,
  error_details TEXT,
  quality_flags TEXT,
  correlation_id TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_validation_ts ON validation_records (source, timestamp DESC);

CREATE TABLE IF NOT EXISTS pipeline_counters (
  source_key TEXT PRIMARY KEY,
  total_processed INTEGER NOT NULL DEFAULT 0,
  records_accepted INTEGER NOT NULL DEFAULT 0,
  records_rejected INTEGER NOT NULL DEFAULT 0,
  records_deduplicated INTEGER NOT NULL DEFAULT 0,
  validation_errors INTEGER NOT NULL DEFAULT 0,
  last_successful_ingestion TEXT,
  last_failed_ingestion TEXT
);

CREATE TABLE IF NOT EXISTS extraction_history (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  extraction_id TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,
  data_type TEXT NOT NULL,
  records_extracted INTEGER NOT NULL DEFAULT 0,
  started_at TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  status TEXT NOT NULL,
  extracted_data TEXT
);

CREATE TABLE IF NOT EXISTS forecasts (
  forecast_key TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  product_id TEXT,
  horizon_days INTEGER NOT NULL,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS anomalies (
  anomaly_id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  metric TEXT NOT NULL,
  severity TEXT NOT NULL,
  observation_date TEXT NOT NULL,
  acknowledged INTEGER NOT NULL DEFAULT 0,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inventory_recommendations (
  product_key TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scenarios (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  data_json TEXT NOT NULL
);
