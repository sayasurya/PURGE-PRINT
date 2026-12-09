-- Phase 1: Shop configuration columns, Staff PINs, Pricing Slabs, and Mobile OTPs

ALTER TABLE shops ADD COLUMN upi_id TEXT DEFAULT '';
ALTER TABLE shops ADD COLUMN throttle_mode TEXT DEFAULT 'normal';
ALTER TABLE shops ADD COLUMN lang TEXT DEFAULT 'en';
ALTER TABLE shops ADD COLUMN purge_minutes INTEGER DEFAULT 30;
ALTER TABLE shops ADD COLUMN subscription_status TEXT DEFAULT 'trial';
ALTER TABLE shops ADD COLUMN trial_ends_at TEXT DEFAULT NULL;

CREATE TABLE IF NOT EXISTS staff_pins (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  staff_name TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  role TEXT DEFAULT 'staff',
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (shop_id) REFERENCES shops(shop_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_staff_pins_shop_id ON staff_pins(shop_id);

CREATE TABLE IF NOT EXISTS pricing_slabs (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color_mode TEXT DEFAULT 'bw',
  min_pages INTEGER DEFAULT 1,
  max_pages INTEGER DEFAULT 9999,
  price_per_page REAL NOT NULL,
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (shop_id) REFERENCES shops(shop_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_pricing_slabs_shop_id ON pricing_slabs(shop_id);

CREATE TABLE IF NOT EXISTS otp_codes (
  phone TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at TEXT DEFAULT (datetime('now'))
);
