-- Phase 2: Email/Password + Google OAuth Users, Shop Codes, Staff PINs (shop_staff), and Rate Limiting

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT DEFAULT '',
  password_hash TEXT DEFAULT NULL,
  google_id TEXT DEFAULT NULL UNIQUE,
  role TEXT DEFAULT 'owner',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

ALTER TABLE shops ADD COLUMN shop_code TEXT DEFAULT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_shops_shop_code ON shops(shop_code);

CREATE TABLE IF NOT EXISTS shop_staff (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  name TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  role TEXT DEFAULT 'staff',
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (shop_id) REFERENCES shops(shop_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_shop_staff_shop_id ON shop_staff(shop_id);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL
);
