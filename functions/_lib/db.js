import { DEFAULT_SETTINGS } from './defaults.js';

export const DISCOUNT_PER_BOTTLE = 50;
export const COMMISSION_PER_BOTTLE = 100;
export const POINTS_PER_BAHT = 20;
export const STAMP_UNIT_POINTS = 100;
export const STAMP_TARGET = 10;

export const AUTH_SALT = 'synergy-pabop-2026';
export const DEFAULT_ADMIN_USER = 'admin';
export const DEFAULT_ADMIN_HASH = 'ed5d72c1959ccb2a606f1f6791e5ed88e2f444ef47a7069c1cdabb953d891d92';
export const SESSION_COOKIE = 'synergy_admin_session';
export const MEMBER_SESSION_COOKIE = 'synergy_member_session';
export const ADMIN_SESSION_TTL_SECONDS = 30 * 60;
export const MEMBER_SESSION_TTL_SECONDS = 8 * 60 * 60;

let schemaReadyPromise = null;

export function nowIso() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function normalizePhone(v) {
  return String(v || '').replace(/\D+/g, '');
}

export function maskIdCard(rawId) {
  const digits = normalizePhone(rawId);
  if (digits.length < 4) return '';
  return `X-XXXX-XXXXX-${digits.slice(-4, -2)}-${digits.slice(-2)}`;
}

export function maskCustomerName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'ลูกค้า';
  return `${parts[0]} ${parts[1].slice(0, 1)}***`;
}

export async function sha256Hex(text) {
  const data = new TextEncoder().encode(String(text || ''));
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password) {
  return sha256Hex(`${AUTH_SALT}:${password}`);
}

export function randomToken(bytes = 24) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function parseCookies(request) {
  const raw = request.headers.get('Cookie') || '';
  const out = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function makeCookie(name, value, maxAgeSeconds, request) {
  const isHttps = (request.url || '').startsWith('https://');
  return `${name}=${encodeURIComponent(value)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSeconds}${isHttps ? '; Secure' : ''}`;
}

export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export async function ensureSchema(db) {
  if (!db) return;
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const statements = [
        `CREATE TABLE IF NOT EXISTS admin_users (username TEXT PRIMARY KEY, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'superadmin', created_at TEXT NOT NULL, last_login_at TEXT)`,
        `CREATE TABLE IF NOT EXISTS admin_sessions (token TEXT PRIMARY KEY, username TEXT NOT NULL, expires_at REAL NOT NULL, created_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS members (phone_digits TEXT PRIMARY KEY, phone_display TEXT NOT NULL, name TEXT NOT NULL, password_hash TEXT NOT NULL, referral_code TEXT NOT NULL, kyc_status TEXT NOT NULL DEFAULT 'unverified', kyc_full_name TEXT DEFAULT '', kyc_id_masked TEXT DEFAULT '', kyc_dob TEXT DEFAULT '', kyc_doc_name TEXT DEFAULT '', bank_name TEXT DEFAULT '', bank_account_name TEXT DEFAULT '', bank_account_number TEXT DEFAULT '', promptpay TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS member_sessions (token TEXT PRIMARY KEY, phone_digits TEXT NOT NULL, expires_at REAL NOT NULL, created_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS referrers (code TEXT PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL, contact_digits TEXT NOT NULL, created_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS clicks (id INTEGER PRIMARY KEY AUTOINCREMENT, referral_code TEXT NOT NULL, referrer_name TEXT, source TEXT DEFAULT 'link', created_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS orders (order_id TEXT PRIMARY KEY, product TEXT NOT NULL, package_name TEXT NOT NULL, bottles INTEGER NOT NULL, customer_name TEXT NOT NULL, customer_phone TEXT NOT NULL, customer_address TEXT NOT NULL, payment_method TEXT NOT NULL, note TEXT DEFAULT '', referral_code TEXT, referrer_name TEXT, coupon_discount_baht INTEGER NOT NULL DEFAULT 0, referrer_commission_baht INTEGER NOT NULL DEFAULT 0, self_referral_blocked INTEGER NOT NULL DEFAULT 0, order_status TEXT NOT NULL DEFAULT 'pending', commission_status TEXT NOT NULL DEFAULT 'none', shipping_carrier TEXT DEFAULT '', tracking_number TEXT DEFAULT '', tracking_url TEXT DEFAULT '', points_earned INTEGER NOT NULL DEFAULT 0, voucher_code_used TEXT DEFAULT '', points_discount_baht INTEGER NOT NULL DEFAULT 0, member_phone_digits TEXT DEFAULT '', payment_slip_data TEXT DEFAULT '', payment_slip_name TEXT DEFAULT '', payment_verified INTEGER NOT NULL DEFAULT 0, payment_verified_at TEXT DEFAULT '', slip_sha256 TEXT DEFAULT '', slip_qr_payload TEXT DEFAULT '', slip_trans_ref TEXT DEFAULT '', slip_sending_bank TEXT DEFAULT '', slip_risk_level TEXT DEFAULT '', slip_risk_flags TEXT DEFAULT '[]', slip_duplicate_of TEXT DEFAULT '', slip_api_status TEXT DEFAULT '', slip_api_detail TEXT DEFAULT '', payout_slip_data TEXT DEFAULT '', payout_slip_name TEXT DEFAULT '', payout_paid_at TEXT DEFAULT '', payout_note TEXT DEFAULT '', payout_failed_reason TEXT DEFAULT '', created_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS point_transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, phone_digits TEXT NOT NULL, member_name TEXT DEFAULT '', tx_type TEXT NOT NULL, points INTEGER NOT NULL, baht_value REAL NOT NULL DEFAULT 0, ref_id TEXT DEFAULT '', note TEXT DEFAULT '', created_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS member_vouchers (voucher_code TEXT PRIMARY KEY, phone_digits TEXT NOT NULL, member_name TEXT DEFAULT '', title TEXT NOT NULL, points_cost INTEGER NOT NULL, discount_baht INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'active', used_order_id TEXT DEFAULT '', created_at TEXT NOT NULL, used_at TEXT DEFAULT '')`,
      ];
      await db.batch(statements.map((sql) => db.prepare(sql)));
      await db
        .prepare(`INSERT OR IGNORE INTO admin_users (username, password_hash, role, created_at) VALUES (?, ?, 'superadmin', ?)`)
        .bind(DEFAULT_ADMIN_USER, DEFAULT_ADMIN_HASH, nowIso())
        .run();
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  await schemaReadyPromise;
}

export function enrichProductItem(p, idx, defaultCats) {
  const fallbackImgs = [
    'assets/images/products/syn-biota-14.png',
    'assets/images/products/lutein-complex-plus.png',
    'assets/images/products/calsea.png',
    'assets/images/products/pure-collagen-tripeptide.png',
    'assets/images/products/dee-nigh.png',
  ];
  const bottles = Math.max(1, parseInt(p.bottles ?? 1, 10) || 1);
  const price = Math.max(0, parseInt(p.price ?? 0, 10) || 0);
  const comparePrice = Math.max(0, parseInt(p.comparePrice ?? 0, 10) || 0);
  const discountBaht = Math.max(0, p.discountBaht != null ? (parseInt(p.discountBaht, 10) || 0) : bottles * DISCOUNT_PER_BOTTLE);
  const commissionBaht = Math.max(0, p.commissionBaht != null ? (parseInt(p.commissionBaht, 10) || 0) : bottles * COMMISSION_PER_BOTTLE);
  const defaultPts = price > 0 ? Math.max(0, Math.round(((price * 0.01) * POINTS_PER_BAHT) / 10) * 10) : 0;
  const pointsEarn = Math.max(0, p.pointsEarn != null ? (parseInt(p.pointsEarn, 10) || 0) : defaultPts);
  const stock = Math.max(0, p.stock != null ? (parseInt(p.stock, 10) || 0) : 50);
  const minStock = Math.max(0, p.minStock != null ? (parseInt(p.minStock, 10) || 0) : 10);
  const status = p.status === 'hidden' ? 'hidden' : 'active';
  const cat = String(p.category || '').trim() || defaultCats[0] || 'สุขภาพและโภชนาการ';
  return {
    ...p,
    id: String(p.id || `pkg-${idx + 1}`),
    sku: String(p.sku || `UTS-PRD-${String(idx + 1).padStart(2, '0')}`).trim().toUpperCase(),
    category: cat,
    bottles,
    unitLabel: String(p.unitLabel || `${bottles} กล่อง`).trim(),
    name: String(p.name || `สินค้า #${idx + 1}`).trim(),
    sub: String(p.sub || '').trim(),
    price,
    comparePrice,
    discountBaht,
    commissionBaht,
    pointsEarn,
    stock,
    minStock,
    status,
    badge: String(p.badge || '').trim(),
    image: String(p.image || '').trim() || fallbackImgs[idx % fallbackImgs.length],
  };
}

export async function loadSettings(db) {
  const base = deepClone(DEFAULT_SETTINGS);
  try {
    const row = await db.prepare(`SELECT value_json FROM settings WHERE key = 'product_settings'`).first();
    if (!row || !row.value_json) return base;
    const saved = JSON.parse(row.value_json);
    const merged = { ...base, ...saved };
    merged.payment = {
      ...base.payment,
      ...(saved.payment || {}),
      slipVerify: {
        ...base.payment.slipVerify,
        ...((saved.payment && saved.payment.slipVerify) || {}),
      },
    };
    merged.theme = {
      ...base.theme,
      ...(saved.theme || {}),
      features: {
        ...base.theme.features,
        ...((saved.theme && saved.theme.features) || {}),
      },
    };
    const lp = deepClone(base.linePlugin);
    if (saved.linePlugin && typeof saved.linePlugin === 'object') {
      if ('enabled' in saved.linePlugin) lp.enabled = Boolean(saved.linePlugin.enabled);
      for (const mk of ['oaChat', 'lineLogin', 'liff', 'messagingApi']) {
        if (saved.linePlugin[mk] && typeof saved.linePlugin[mk] === 'object') {
          lp[mk] = { ...lp[mk], ...saved.linePlugin[mk] };
        }
      }
    }
    merged.linePlugin = lp;
    const cats = (merged.categories || []).map((c) => String(c || '').trim()).filter(Boolean);
    merged.categories = cats.length ? cats : deepClone(base.categories);
    merged.packages = (merged.packages || base.packages).map((p, i) => enrichProductItem(p, i, merged.categories));
    return merged;
  } catch {
    return base;
  }
}

export async function saveSettings(db, settings) {
  await db
    .prepare(
      `INSERT INTO settings (key, value_json, updated_at) VALUES ('product_settings', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
    )
    .bind(JSON.stringify(settings), nowIso())
    .run();
}

export function sanitizeSettingsForPublic(settings, isAdmin = false) {
  const out = deepClone(settings);
  const pay = out.payment || {};
  const sv = pay.slipVerify || {};
  const rawKey = String(sv.apiKey || '').trim();
  sv.hasApiKey = Boolean(rawKey);
  sv.apiKeyMasked = rawKey.length > 6 ? `${rawKey.slice(0, 4)}••••${rawKey.slice(-4)}` : rawKey ? '••••••' : '';
  if (!isAdmin) sv.apiKey = '';
  pay.slipVerify = sv;
  out.payment = pay;

  const lp = out.linePlugin || {};
  const ll = lp.lineLogin || {};
  const rawSecret = String(ll.channelSecret || '').trim();
  ll.hasChannelSecret = Boolean(rawSecret);
  ll.channelSecretMasked = rawSecret.length > 6 ? `${rawSecret.slice(0, 4)}••••${rawSecret.slice(-4)}` : rawSecret ? '••••••' : '';
  if (!isAdmin) ll.channelSecret = '';
  lp.lineLogin = ll;

  const ma = lp.messagingApi || {};
  const rawTok = String(ma.channelAccessToken || '').trim();
  ma.hasAccessToken = Boolean(rawTok);
  ma.accessTokenMasked = rawTok.length > 8 ? `${rawTok.slice(0, 6)}••••${rawTok.slice(-4)}` : rawTok ? '••••••' : '';
  if (!isAdmin) ma.channelAccessToken = '';
  lp.messagingApi = ma;

  out.linePlugin = lp;
  return out;
}

export async function getCurrentAdmin(request, db) {
  const cookies = parseCookies(request);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  const row = await db.prepare(`SELECT username, expires_at FROM admin_sessions WHERE token = ?`).bind(token).first();
  const nowSec = Date.now() / 1000;
  if (!row || Number(row.expires_at) < nowSec) {
    if (row) await db.prepare(`DELETE FROM admin_sessions WHERE token = ?`).bind(token).run();
    return null;
  }
  await db
    .prepare(`UPDATE admin_sessions SET expires_at = ? WHERE token = ?`)
    .bind(nowSec + ADMIN_SESSION_TTL_SECONDS, token)
    .run();
  return row.username;
}

export async function getCurrentMember(request, db) {
  const cookies = parseCookies(request);
  const token = cookies[MEMBER_SESSION_COOKIE];
  if (!token) return null;
  const row = await db.prepare(`SELECT phone_digits, expires_at FROM member_sessions WHERE token = ?`).bind(token).first();
  const nowSec = Date.now() / 1000;
  if (!row || Number(row.expires_at) < nowSec) {
    if (row) await db.prepare(`DELETE FROM member_sessions WHERE token = ?`).bind(token).run();
    return null;
  }
  await db
    .prepare(`UPDATE member_sessions SET expires_at = ? WHERE token = ?`)
    .bind(nowSec + MEMBER_SESSION_TTL_SECONDS, token)
    .run();
  const member = await db.prepare(`SELECT * FROM members WHERE phone_digits = ?`).bind(row.phone_digits).first();
  return member || null;
}

export async function creditOrderPointsIfNeeded(db, orderRow) {
  const pts = parseInt(orderRow.points_earned || 0, 10) || 0;
  if (pts <= 0) return 0;
  const pdig = normalizePhone(orderRow.member_phone_digits || orderRow.customer_phone || '');
  if (!pdig) return 0;
  const exists = await db
    .prepare(`SELECT id FROM point_transactions WHERE tx_type = 'earn' AND ref_id = ? LIMIT 1`)
    .bind(orderRow.order_id)
    .first();
  if (exists) return 0;
  const bahtVal = Math.round((pts / POINTS_PER_BAHT) * 100) / 100;
  await db
    .prepare(
      `INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
       VALUES (?, ?, 'earn', ?, ?, ?, ?, ?)`
    )
    .bind(pdig, orderRow.customer_name || '', pts, bahtVal, orderRow.order_id, `รับแต้ม U-Stamp จากออเดอร์ ${orderRow.order_id}`, nowIso())
    .run();
  return pts;
}

export async function sendLinePushMessage(linePlugin, text) {
  const ma = (linePlugin && linePlugin.messagingApi) || {};
  const enabled = Boolean(linePlugin && linePlugin.enabled && ma.enabled);
  const token = String(ma.channelAccessToken || '').trim();
  const to = String(ma.adminTargetId || '').trim();
  if (!enabled) return { ok: false, mode: 'disabled', error: 'ยังไม่ได้เปิดใช้งานโมดูล LINE Messaging API' };
  if (!token || !to) {
    return {
      ok: true,
      mode: 'sandbox',
      message: 'โหมดจำลอง (Sandbox) — ยังไม่ได้กรอก Channel Access Token หรือ Admin Target ID จริง ข้อความพร้อมส่งทันทีเมื่อใส่คีย์ครับ',
      previewText: text,
    };
  }
  try {
    const resp = await fetch('https://api.line.me/v2/bot/message/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ to, messages: [{ type: 'text', text: String(text || '').slice(0, 4800) }] }),
    });
    if (resp.ok) {
      return { ok: true, mode: 'live', message: 'ส่งข้อความแจ้งเตือนผ่าน LINE Messaging API สำเร็จ ✓' };
    }
    const errText = await resp.text().catch(() => '');
    return { ok: false, mode: 'live', error: `LINE API ตอบกลับ HTTP ${resp.status}: ${errText.slice(0, 200)}` };
  } catch (err) {
    return { ok: false, mode: 'live', error: `เชื่อมต่อ LINE API ไม่สำเร็จ: ${err.message || err}` };
  }
}

export async function verifySlipWithProvider(payCfg, expectedAmount, qrPayload, slipDataUrl) {
  const sv = (payCfg && payCfg.slipVerify) || {};
  const provider = String(sv.provider || 'none').trim().toLowerCase();
  const apiKey = String(sv.apiKey || '').trim();
  if (provider === 'none' || !apiKey) {
    return { status: 'not_configured', verified: false, message: '' };
  }
  const endpoint = String(sv.apiEndpoint || '').trim();
  let url = endpoint;
  if (!url) {
    if (provider === 'slipok') url = `https://api.slipok.com/api/line/apikey/${String(sv.branchId || '').trim()}`;
    else if (provider === 'easyslip') url = 'https://developer.easyslip.com/api/v1/verify';
    else if (provider === 'thunder') url = 'https://api.thunder.in.th/v1/verify';
  }
  if (!url || !qrPayload) {
    return { status: 'skipped', verified: false, message: 'ยังไม่มีข้อมูล QR Payload สำหรับตรวจผ่าน API ธนาคาร' };
  }
  try {
    const headers = { 'Content-Type': 'application/json' };
    let bodyObj = { data: qrPayload, amount: expectedAmount };
    if (provider === 'slipok') {
      headers['x-authorization'] = apiKey;
      bodyObj = { data: qrPayload, amount: expectedAmount, log: true };
    } else {
      headers.Authorization = `Bearer ${apiKey}`;
      bodyObj = { payload: qrPayload, amount: expectedAmount };
    }
    const resp = await fetch(url, { method: 'POST', headers, body: JSON.stringify(bodyObj) });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return { status: 'api_error', verified: false, message: `API ตรวจสลิปตอบกลับ HTTP ${resp.status}`, raw: data };
    }
    const slipAmt = Number((data.data && (data.data.amount?.amount ?? data.data.amount)) ?? expectedAmount);
    if (expectedAmount > 0 && Math.abs(slipAmt - expectedAmount) > 1) {
      return { status: 'mismatch', verified: false, message: `⚠️ ยอดโอนในสลิป (฿${slipAmt}) ไม่ตรงกับยอดสั่งซื้อ (฿${expectedAmount})`, raw: data };
    }
    return { status: 'verified', verified: true, message: `✓ ตรวจสลิปผ่าน ${provider.toUpperCase()} เรียบร้อย (฿${slipAmt})`, raw: data };
  } catch (err) {
    return { status: 'api_error', verified: false, message: `เชื่อมต่อ API ตรวจสลิปไม่สำเร็จ: ${err.message || err}` };
  }
}
