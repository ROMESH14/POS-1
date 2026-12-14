import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scryptSync } from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveDbPath() {
  if (process.env.POS_DB_PATH) {
    return process.env.POS_DB_PATH;
  }
  return path.join(__dirname, 'pos.db');
}

export const dbPath = resolveDbPath();
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    sku TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL DEFAULT 'General',
    price REAL NOT NULL CHECK (price >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    low_stock_threshold INTEGER NOT NULL DEFAULT 5,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    subtotal REAL NOT NULL,
    discount REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL,
    paid REAL NOT NULL,
    change_due REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'cash',
    status TEXT NOT NULL DEFAULT 'completed',
    cashier_id INTEGER,
    cashier_name TEXT,
    voided_at TEXT,
    void_reason TEXT
  );

  CREATE TABLE IF NOT EXISTS sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER NOT NULL,
    product_id INTEGER,
    name_at_sale TEXT NOT NULL,
    price_at_sale REAL NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0),
    line_total REAL NOT NULL,
    FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('manager', 'cashier')),
    password_hash TEXT NOT NULL,
    salt TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

function columnExists(table, column) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  return cols.some((c) => c.name === column);
}

function ensureColumn(table, column, definition) {
  if (!columnExists(table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('products', 'category', "TEXT NOT NULL DEFAULT 'General'");
ensureColumn('products', 'low_stock_threshold', 'INTEGER NOT NULL DEFAULT 5');
ensureColumn('sales', 'status', "TEXT NOT NULL DEFAULT 'completed'");
ensureColumn('sales', 'cashier_id', 'INTEGER');
ensureColumn('sales', 'cashier_name', 'TEXT');
ensureColumn('sales', 'voided_at', 'TEXT');
ensureColumn('sales', 'void_reason', 'TEXT');

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function seedDefaults() {
  const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (userCount === 0) {
    const admin = hashPassword('admin123');
    const cashier = hashPassword('cashier123');
    db.prepare(
      `INSERT INTO users (username, display_name, role, password_hash, salt)
       VALUES (?, ?, ?, ?, ?)`
    ).run('admin', 'Store Manager', 'manager', admin.hash, admin.salt);
    db.prepare(
      `INSERT INTO users (username, display_name, role, password_hash, salt)
       VALUES (?, ?, ?, ?, ?)`
    ).run('cashier', 'Cashier', 'cashier', cashier.hash, cashier.salt);
  }

  const seedSetting = (key, value) => {
    const existing = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(key);
    if (!existing) {
      db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)`).run(key, value);
    }
  };

  seedSetting('store_name', 'Small Store');
  seedSetting('store_address', '');
  seedSetting('store_phone', '');
  seedSetting('receipt_header', '');
  seedSetting('receipt_footer', 'Thank you for shopping with us!');
  seedSetting('logo_data', '');
  seedSetting('show_cashier', '1');
  seedSetting('paper_type', 'thermal');
  seedSetting('paper_width', '80');
}

seedDefaults();

export function checkpointDatabase() {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
}

export function verifyPassword(password, salt, expectedHash) {
  const hash = scryptSync(password, salt, 64).toString('hex');
  return hash === expectedHash;
}

export function hashNewPassword(password) {
  return hashPassword(password);
}

export default db;
