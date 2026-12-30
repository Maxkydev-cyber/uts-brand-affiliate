-- UTS Brand Web Affiliate & U-Stamp Loyalty — Cloudflare D1 (SQLite) Schema
-- Compatible 1:1 with server.py SQLite tables

CREATE TABLE IF NOT EXISTS admin_users (
    username TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'superadmin',
    created_at TEXT NOT NULL,
    last_login_at TEXT
);

CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    expires_at REAL NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS members (
    phone_digits TEXT PRIMARY KEY,
    phone_display TEXT NOT NULL,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    referral_code TEXT NOT NULL,
    kyc_status TEXT NOT NULL DEFAULT 'unverified',
    kyc_full_name TEXT DEFAULT '',
    kyc_id_masked TEXT DEFAULT '',
    kyc_dob TEXT DEFAULT '',
    kyc_doc_name TEXT DEFAULT '',
    bank_name TEXT DEFAULT '',
    bank_account_name TEXT DEFAULT '',
    bank_account_number TEXT DEFAULT '',
    promptpay TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS member_sessions (
    token TEXT PRIMARY KEY,
    phone_digits TEXT NOT NULL,
    expires_at REAL NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS referrers (
    code TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    contact TEXT NOT NULL,
    contact_digits TEXT NOT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS clicks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    referral_code TEXT NOT NULL,
    referrer_name TEXT,
    source TEXT DEFAULT 'link',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
    order_id TEXT PRIMARY KEY,
    product TEXT NOT NULL,
    package_name TEXT NOT NULL,
    bottles INTEGER NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    note TEXT DEFAULT '',
    referral_code TEXT,
    referrer_name TEXT,
    coupon_discount_baht INTEGER NOT NULL DEFAULT 0,
    referrer_commission_baht INTEGER NOT NULL DEFAULT 0,
    self_referral_blocked INTEGER NOT NULL DEFAULT 0,
    order_status TEXT NOT NULL DEFAULT 'pending',
    commission_status TEXT NOT NULL DEFAULT 'none',
    shipping_carrier TEXT DEFAULT '',
    tracking_number TEXT DEFAULT '',
    tracking_url TEXT DEFAULT '',
    points_earned INTEGER NOT NULL DEFAULT 0,
    voucher_code_used TEXT DEFAULT '',
    points_discount_baht INTEGER NOT NULL DEFAULT 0,
    member_phone_digits TEXT DEFAULT '',
    payment_slip_data TEXT DEFAULT '',
    payment_slip_name TEXT DEFAULT '',
    payment_verified INTEGER NOT NULL DEFAULT 0,
    payment_verified_at TEXT DEFAULT '',
    slip_sha256 TEXT DEFAULT '',
    slip_qr_payload TEXT DEFAULT '',
    slip_trans_ref TEXT DEFAULT '',
    slip_sending_bank TEXT DEFAULT '',
    slip_risk_level TEXT DEFAULT '',
    slip_risk_flags TEXT DEFAULT '[]',
    slip_duplicate_of TEXT DEFAULT '',
    slip_api_status TEXT DEFAULT '',
    slip_api_detail TEXT DEFAULT '',
    payout_slip_data TEXT DEFAULT '',
    payout_slip_name TEXT DEFAULT '',
    payout_paid_at TEXT DEFAULT '',
    payout_note TEXT DEFAULT '',
    payout_failed_reason TEXT DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS point_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone_digits TEXT NOT NULL,
    member_name TEXT DEFAULT '',
    tx_type TEXT NOT NULL,
    points INTEGER NOT NULL,
    baht_value REAL NOT NULL DEFAULT 0,
    ref_id TEXT DEFAULT '',
    note TEXT DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS member_vouchers (
    voucher_code TEXT PRIMARY KEY,
    phone_digits TEXT NOT NULL,
    member_name TEXT DEFAULT '',
    title TEXT NOT NULL,
    points_cost INTEGER NOT NULL,
    discount_baht INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'active',
    used_order_id TEXT DEFAULT '',
    created_at TEXT NOT NULL,
    used_at TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_referral_code ON orders(referral_code);
CREATE INDEX IF NOT EXISTS idx_orders_member_phone ON orders(member_phone_digits);
CREATE INDEX IF NOT EXISTS idx_orders_slip_sha256 ON orders(slip_sha256);
CREATE INDEX IF NOT EXISTS idx_orders_slip_trans_ref ON orders(slip_trans_ref);
CREATE INDEX IF NOT EXISTS idx_members_ref_code ON members(referral_code);
CREATE INDEX IF NOT EXISTS idx_clicks_ref_code ON clicks(referral_code);
CREATE INDEX IF NOT EXISTS idx_points_phone ON point_transactions(phone_digits);
CREATE INDEX IF NOT EXISTS idx_vouchers_phone ON member_vouchers(phone_digits);
