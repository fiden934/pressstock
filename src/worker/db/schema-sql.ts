export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin','manager','approver','issuer','auditor')),
  designation TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  location TEXT,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_id TEXT REFERENCES categories(id),
  unit TEXT NOT NULL,
  reorder_level REAL NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL DEFAULT 0,
  description TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category_id);

CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  code TEXT,
  name TEXT NOT NULL UNIQUE,
  contact TEXT
);

CREATE TABLE IF NOT EXISTS suppliers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  contact TEXT,
  address TEXT,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS stock_ledger (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL REFERENCES items(id),
  store_id TEXT NOT NULL REFERENCES stores(id),
  movement_type TEXT NOT NULL,
  qty_in REAL NOT NULL DEFAULT 0,
  qty_out REAL NOT NULL DEFAULT 0,
  unit_price REAL NOT NULL DEFAULT 0,
  reference_type TEXT,
  reference_id TEXT,
  reference_no TEXT,
  department_id TEXT REFERENCES departments(id),
  counterparty_store_id TEXT REFERENCES stores(id),
  remarks TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ledger_item ON stock_ledger(item_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ledger_store ON stock_ledger(store_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ledger_ref ON stock_ledger(reference_id);

CREATE TABLE IF NOT EXISTS stock_balance (
  item_id TEXT NOT NULL REFERENCES items(id),
  store_id TEXT NOT NULL REFERENCES stores(id),
  qty REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (item_id, store_id)
);

CREATE TABLE IF NOT EXISTS receipts (
  id TEXT PRIMARY KEY,
  ref_no TEXT NOT NULL UNIQUE,
  supplier_id TEXT REFERENCES suppliers(id),
  store_id TEXT NOT NULL REFERENCES stores(id),
  received_date TEXT NOT NULL,
  challan_no TEXT,
  invoice_no TEXT,
  remarks TEXT,
  total_value REAL NOT NULL DEFAULT 0,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_receipts_date ON receipts(received_date);

CREATE TABLE IF NOT EXISTS receipt_lines (
  id TEXT PRIMARY KEY,
  receipt_id TEXT NOT NULL REFERENCES receipts(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id),
  qty REAL NOT NULL,
  unit_price REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_receipt_lines ON receipt_lines(receipt_id);

CREATE TABLE IF NOT EXISTS indents (
  id TEXT PRIMARY KEY,
  ref_no TEXT NOT NULL UNIQUE,
  department_id TEXT NOT NULL REFERENCES departments(id),
  store_id TEXT NOT NULL REFERENCES stores(id),
  requested_by_name TEXT,
  purpose TEXT,
  priority TEXT NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','issued','cancelled')),
  requested_by TEXT REFERENCES users(id),
  approved_by TEXT REFERENCES users(id),
  approved_at TEXT,
  rejection_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_indents_status ON indents(status, created_at);

CREATE TABLE IF NOT EXISTS indent_lines (
  id TEXT PRIMARY KEY,
  indent_id TEXT NOT NULL REFERENCES indents(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id),
  qty_requested REAL NOT NULL,
  qty_approved REAL NOT NULL DEFAULT 0,
  qty_issued REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_indent_lines ON indent_lines(indent_id);

CREATE TABLE IF NOT EXISTS issues (
  id TEXT PRIMARY KEY,
  ref_no TEXT NOT NULL UNIQUE,
  indent_id TEXT REFERENCES indents(id),
  store_id TEXT NOT NULL REFERENCES stores(id),
  issued_to TEXT,
  issue_date TEXT NOT NULL,
  remarks TEXT,
  total_value REAL NOT NULL DEFAULT 0,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS issue_lines (
  id TEXT PRIMARY KEY,
  issue_id TEXT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id),
  qty REAL NOT NULL,
  unit_price REAL NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_issue_lines ON issue_lines(issue_id);

CREATE TABLE IF NOT EXISTS transfers (
  id TEXT PRIMARY KEY,
  ref_no TEXT NOT NULL UNIQUE,
  from_store_id TEXT NOT NULL REFERENCES stores(id),
  to_store_id TEXT NOT NULL REFERENCES stores(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','dispatched','received','cancelled')),
  remarks TEXT,
  created_by TEXT REFERENCES users(id),
  dispatched_by TEXT REFERENCES users(id),
  dispatched_at TEXT,
  received_by TEXT REFERENCES users(id),
  received_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transfer_lines (
  id TEXT PRIMARY KEY,
  transfer_id TEXT NOT NULL REFERENCES transfers(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES items(id),
  qty REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transfer_lines ON transfer_lines(transfer_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT,
  actor_name TEXT,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  details TEXT,
  ip TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;
