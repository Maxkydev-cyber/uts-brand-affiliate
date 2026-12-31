import {
  ADMIN_SESSION_TTL_SECONDS,
  COMMISSION_PER_BOTTLE,
  DISCOUNT_PER_BOTTLE,
  MEMBER_SESSION_COOKIE,
  MEMBER_SESSION_TTL_SECONDS,
  POINTS_PER_BAHT,
  SESSION_COOKIE,
  STAMP_TARGET,
  STAMP_UNIT_POINTS,
  creditOrderPointsIfNeeded,
  deepClone,
  ensureSchema,
  getCurrentAdmin,
  getCurrentMember,
  hashPassword,
  jsonResponse,
  loadSettings,
  makeCookie,
  maskCustomerName,
  maskIdCard,
  normalizePhone,
  nowIso,
  parseCookies,
  randomToken,
  sanitizeSettingsForPublic,
  saveSettings,
  sendLinePushMessage,
  sha256Hex,
  verifySlipWithProvider,
} from '../_lib/db.js';
import { DEFAULT_SETTINGS } from '../_lib/defaults.js';

function calcGross(order, priceByBottles, defaultUnit) {
  const b = Math.max(1, parseInt(order.bottles || 1, 10) || 1);
  const m = String(order.package_name || '').match(/฿([\d,]+)/);
  if (m) {
    const parsed = parseInt(m[1].replace(/,/g, ''), 10);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return priceByBottles[b] || b * defaultUnit;
}

function buildPriceMap(settings) {
  const map = {};
  for (const pkg of settings.packages || []) {
    const b = parseInt(pkg.bottles || 1, 10) || 1;
    const pr = parseInt(pkg.price || 0, 10) || 0;
    if (pr > 0 && !map[b]) map[b] = pr;
  }
  return { map, defaultUnit: map[1] || 575 };
}

async function readJson(request) {
  const raw = await request.text();
  if (!raw || !raw.trim()) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function checkReferrerPayoutEligible(db, refCode) {
  const code = String(refCode || '').trim().toUpperCase();
  if (!code) return { eligible: false, error: '🔒 ไม่พบรหัสผู้แนะนำสำหรับออเดอร์นี้' };
  const m = await db
    .prepare(
      `SELECT phone_digits, name, kyc_status, bank_name, bank_account_name, bank_account_number, promptpay
       FROM members WHERE referral_code = ? LIMIT 1`
    )
    .bind(code)
    .first();
  if (!m) {
    return {
      eligible: false,
      error: `🔒 ล็อกการโอน: ไม่พบบัญชีพาร์ทเนอร์ที่ลงทะเบียน KYC สำหรับรหัส ${code} กรุณาสร้างบัญชีและยืนยัน KYC ก่อนโอนครับ`,
    };
  }
  if (String(m.kyc_status || '') !== 'verified') {
    return {
      eligible: false,
      error: `🔒 ล็อกการโอน: พาร์ทเนอร์ ${m.name} (${code}) ยังไม่ผ่านการยืนยันตัวตน KYC กรุณาอนุมัติ KYC ก่อนโอนค่าคอมครับ`,
    };
  }
  if (!String(m.bank_name || '').trim() || !String(m.bank_account_number || '').trim()) {
    return {
      eligible: false,
      error: `🔒 ล็อกการโอน: พาร์ทเนอร์ ${m.name} (${code}) ยังไม่ได้ผูกชื่อธนาคารและเลขที่บัญชีรับเงิน กรุณาระบุเลขบัญชีก่อนโอนครับ`,
    };
  }
  return { eligible: true, error: '', member: m };
}

function validateAdminPassword(pw) {
  if (pw.length < 6) return 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษรครับ';
  if (/\s/.test(pw)) return 'รหัสผ่านต้องไม่มีช่องว่างครับ';
  return null;
}

async function issueMemberCookie(db, phoneDigits, request) {
  const token = randomToken(24);
  const expiresAt = Date.now() / 1000 + MEMBER_SESSION_TTL_SECONDS;
  await db
    .prepare(`INSERT INTO member_sessions (token, phone_digits, expires_at, created_at) VALUES (?, ?, ?, ?)`)
    .bind(token, phoneDigits, expiresAt, nowIso())
    .run();
  return makeCookie(MEMBER_SESSION_COOKIE, token, MEMBER_SESSION_TTL_SECONDS, request);
}

function csvCell(v) {
  const s = String(v ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function onRequest(context) {
  const { request, env } = context;
  const db = env && env.DB;

  if (!db) {
    return jsonResponse(
      {
        ok: false,
        code: 'D1_NOT_BOUND',
        error: 'ยังไม่ได้ผูกฐานข้อมูล Cloudflare D1 (Binding name: DB) ใน Cloudflare Pages Settings → Bindings ครับ',
      },
      503
    );
  }

  try {
    await ensureSchema(db);
  } catch (err) {
    return jsonResponse({ ok: false, error: `D1 init error: ${err.message || err}` }, 500);
  }

  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  // ===== GET ROUTES =====
  if (method === 'GET') {
    if (path === '/api/health') {
      return jsonResponse({ ok: true, runtime: 'cloudflare-pages-d1', ts: nowIso() });
    }

    if (path === '/api/auth-status') {
      const user = await getCurrentAdmin(request, db);
      return jsonResponse({
        ok: true,
        authenticated: Boolean(user),
        username: user,
        sessionTimeoutMinutes: ADMIN_SESSION_TTL_SECONDS / 60,
      });
    }

    if (path === '/api/settings') {
      const isAdmin = Boolean(await getCurrentAdmin(request, db));
      const settings = await loadSettings(db);
      return jsonResponse({ ok: true, settings: sanitizeSettingsForPublic(settings, isAdmin) });
    }

    if (path.startsWith('/api/referrers/')) {
      const code = decodeURIComponent(path.slice('/api/referrers/'.length)).trim().toUpperCase();
      if (!code) return jsonResponse({ ok: false, error: 'Missing code' }, 400);
      const ref = await db.prepare(`SELECT code, name FROM referrers WHERE code = ?`).bind(code).first();
      if (ref) return jsonResponse({ ok: true, code: ref.code, name: ref.name });
      const mem = await db.prepare(`SELECT referral_code, name FROM members WHERE referral_code = ?`).bind(code).first();
      if (mem) return jsonResponse({ ok: true, code: mem.referral_code, name: mem.name });
      return jsonResponse({ ok: false, error: 'Not found' }, 404);
    }

    if (path.startsWith('/api/voucher/')) {
      const vcode = decodeURIComponent(path.slice('/api/voucher/'.length)).trim().toUpperCase();
      if (!vcode) return jsonResponse({ ok: false, error: 'กรุณากรอกรหัสคูปองแต้มสะสม' }, 400);
      const row = await db.prepare(`SELECT * FROM member_vouchers WHERE voucher_code = ?`).bind(vcode).first();
      if (!row) return jsonResponse({ ok: false, error: `ไม่พบรหัสคูปอง ${vcode} ในระบบ` }, 404);
      if (row.status !== 'active') {
        return jsonResponse({ ok: false, error: `คูปอง ${vcode} ถูกใช้งานไปแล้ว (ออเดอร์ ${row.used_order_id || '-'})` }, 400);
      }
      return jsonResponse({
        ok: true,
        voucher: {
          voucherCode: row.voucher_code,
          title: row.title,
          pointsCost: Number(row.points_cost),
          discountBaht: Number(row.discount_baht),
          ownerName: row.member_name,
        },
      });
    }

    if (path === '/api/line/webhook') {
      return jsonResponse({ ok: true, provider: 'uts-brand-line-webhook-cf' });
    }

    if (path === '/api/line/callback') {
      return Response.redirect(new URL('/member.html?line_login=connected', request.url).toString(), 302);
    }

    if (path === '/api/member/me') {
      const member = await getCurrentMember(request, db);
      if (!member) return jsonResponse({ ok: true, authenticated: false });

      const [ordersRes, clicksRes, txRes, voucherRes, settings] = await Promise.all([
        db.prepare(`SELECT * FROM orders ORDER BY created_at DESC, rowid DESC`).all(),
        db.prepare(`SELECT * FROM clicks WHERE referral_code = ? ORDER BY id DESC`).bind(member.referral_code).all(),
        db.prepare(`SELECT * FROM point_transactions WHERE phone_digits = ? ORDER BY id DESC`).bind(member.phone_digits).all(),
        db.prepare(`SELECT * FROM member_vouchers WHERE phone_digits = ? ORDER BY created_at DESC`).bind(member.phone_digits).all(),
        loadSettings(db),
      ]);

      const allOrders = ordersRes.results || [];
      const clicks = clicksRes.results || [];
      const ptTxs = txRes.results || [];
      const vouchers = voucherRes.results || [];
      const { map: priceByBottles, defaultUnit } = buildPriceMap(settings);

      const myOrders = [];
      const commissions = [];
      const commDailyMap = {};

      for (const raw of allOrders) {
        const o = { ...raw };
        const gross = calcGross(o, priceByBottles, defaultUnit);
        const disc = Number(o.coupon_discount_baht || 0);
        o.gross_baht = gross;
        o.net_baht = Math.max(0, gross - disc);

        const ownerDig = normalizePhone(o.member_phone_digits || '');
        const isMine = ownerDig ? ownerDig === member.phone_digits : normalizePhone(o.customer_phone) === member.phone_digits;
        if (isMine) myOrders.push(o);

        if (o.referral_code === member.referral_code && !o.self_referral_blocked) {
          const item = {
            orderId: o.order_id,
            createdAt: o.created_at,
            friendName: maskCustomerName(o.customer_name),
            bottles: Number(o.bottles || 1),
            packageName: o.package_name,
            commissionBaht: Number(o.referrer_commission_baht || 0),
            orderStatus: o.order_status,
            commissionStatus: o.commission_status,
            payoutSlipData: o.payout_slip_data || '',
            payoutSlipName: o.payout_slip_name || '',
            payoutPaidAt: o.payout_paid_at || '',
            payoutNote: o.payout_note || '',
            payoutFailedReason: o.payout_failed_reason || '',
          };
          commissions.push(item);
          if (o.order_status !== 'cancelled') {
            const dk = String(o.created_at || '').slice(0, 10);
            commDailyMap[dk] = (commDailyMap[dk] || 0) + item.commissionBaht;
          }
        }
      }

      const sumComm = (st) => commissions.filter((c) => c.commissionStatus === st).reduce((s, c) => s + c.commissionBaht, 0);
      const pendingBaht = sumComm('pending');
      const approvedBaht = sumComm('approved');
      const failedBaht = sumComm('failed');
      const paidBaht = sumComm('paid');
      const activeRefOrders = commissions.filter((c) => c.orderStatus !== 'cancelled');
      const conv = clicks.length > 0 ? Math.round((activeRefOrders.length / clicks.length) * 1000) / 10 : 0.0;

      const earnedPts = ptTxs.filter((t) => Number(t.points) > 0).reduce((s, t) => s + Number(t.points), 0);
      const redeemedPts = ptTxs.filter((t) => Number(t.points) < 0).reduce((s, t) => s + Math.abs(Number(t.points)), 0);
      const availPts = Math.max(0, ptTxs.reduce((s, t) => s + Number(t.points), 0));
      const pendingPts = myOrders
        .filter((o) => o.order_status === 'pending' || o.order_status === 'shipped')
        .reduce((s, o) => s + Number(o.points_earned || 0), 0);

      return jsonResponse({
        ok: true,
        authenticated: true,
        member: {
          phone: member.phone_display,
          phoneDigits: member.phone_digits,
          name: member.name,
          referralCode: member.referral_code,
          kycStatus: member.kyc_status,
          kycFullName: member.kyc_full_name,
          kycIdMasked: member.kyc_id_masked,
          kycDob: member.kyc_dob,
          kycDocName: member.kyc_doc_name,
          bankName: member.bank_name,
          bankAccountName: member.bank_account_name,
          bankAccountNumber: member.bank_account_number,
          promptpay: member.promptpay,
          updatedAt: member.updated_at,
        },
        summary: {
          myOrdersCount: myOrders.length,
          myTotalBottles: myOrders.filter((o) => o.order_status !== 'cancelled').reduce((s, o) => s + Number(o.bottles || 0), 0),
          myShippingCount: myOrders.filter((o) => o.order_status === 'shipped').length,
          refClicks: clicks.length,
          refOrdersCount: activeRefOrders.length,
          conversionRate: conv,
          pendingCommBaht: pendingBaht,
          approvedCommBaht: approvedBaht,
          failedCommBaht: failedBaht,
          paidCommBaht: paidBaht,
          totalEarnedBaht: pendingBaht + approvedBaht + failedBaht + paidBaht,
          discountPerBottle: Number(settings.discountPerBottle ?? DISCOUNT_PER_BOTTLE),
          commissionPerBottle: Number(settings.commissionPerBottle ?? COMMISSION_PER_BOTTLE),
        },
        myOrders,
        commissions,
        commissionDaily: Object.entries(commDailyMap)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([period, amount]) => ({ period, amount })),
        pointsSummary: {
          availablePoints: availPts,
          availableBaht: Math.round((availPts / POINTS_PER_BAHT) * 100) / 100,
          pendingPoints: pendingPts,
          totalEarnedPoints: earnedPts,
          totalRedeemedPoints: redeemedPts,
          pointsPerBaht: POINTS_PER_BAHT,
          stampUnitPoints: STAMP_UNIT_POINTS,
          stampTarget: STAMP_TARGET,
          stampCount: Math.min(STAMP_TARGET, Math.floor(availPts / STAMP_UNIT_POINTS)),
          stampsReadySets: Math.floor(availPts / (STAMP_UNIT_POINTS * STAMP_TARGET)),
        },
        pointTransactions: ptTxs,
        vouchers,
      });
    }

    if (path === '/api/report') {
      const admin = await getCurrentAdmin(request, db);
      if (!admin) return jsonResponse({ ok: false, error: 'กรุณาเข้าสู่ระบบแอดมินก่อนครับ' }, 401);

      const [ordersRes, refsRes, clicksRes, memsRes, txRes, vouchRes, settings] = await Promise.all([
        db.prepare(`SELECT * FROM orders ORDER BY created_at DESC, rowid DESC`).all(),
        db.prepare(`SELECT * FROM referrers ORDER BY created_at DESC`).all(),
        db.prepare(`SELECT * FROM clicks ORDER BY id DESC`).all(),
        db
          .prepare(
            `SELECT phone_digits, phone_display, name, referral_code, kyc_status, kyc_full_name, kyc_id_masked, kyc_dob, kyc_doc_name, bank_name, bank_account_name, bank_account_number, promptpay, created_at, updated_at
             FROM members ORDER BY updated_at DESC`
          )
          .all(),
        db.prepare(`SELECT * FROM point_transactions ORDER BY id DESC`).all(),
        db.prepare(`SELECT * FROM member_vouchers ORDER BY created_at DESC`).all(),
        loadSettings(db),
      ]);

      const orders = (ordersRes.results || []).map((o) => ({ ...o }));
      const referrers = refsRes.results || [];
      const clicks = clicksRes.results || [];
      const members = (memsRes.results || []).map((m) => ({ ...m }));
      const pointTxs = txRes.results || [];
      const vouchers = vouchRes.results || [];

      const memberByCode = Object.fromEntries(members.map((m) => [m.referral_code, m]));
      const activeOrders = orders.filter((o) => o.order_status !== 'cancelled');
      const refOrders = activeOrders.filter((o) => o.referral_code && !o.self_referral_blocked);
      const blockedSelfRefs = orders.filter((o) => o.self_referral_blocked);
      const { map: priceByBottles, defaultUnit } = buildPriceMap(settings);

      const dailyMap = {};
      const monthlyMap = {};
      const todayStr = nowIso().slice(0, 10);
      const monthStr = todayStr.slice(0, 7);
      const todayStats = { orders: 0, bottles: 0, grossBaht: 0, discountBaht: 0, netBaht: 0, commissionBaht: 0 };
      const monthStats = { orders: 0, bottles: 0, grossBaht: 0, discountBaht: 0, netBaht: 0, commissionBaht: 0 };
      let totalGross = 0;
      let totalNet = 0;

      for (const o of orders) {
        const gross = calcGross(o, priceByBottles, defaultUnit);
        const disc = Number(o.coupon_discount_baht || 0) + Number(o.points_discount_baht || 0);
        const net = Math.max(0, gross - disc);
        const comm = o.commission_status !== 'cancelled' ? Number(o.referrer_commission_baht || 0) : 0;
        o.gross_baht = gross;
        o.net_baht = net;
        if (o.order_status === 'cancelled') continue;

        totalGross += gross;
        totalNet += net;
        const dayKey = String(o.created_at || '').slice(0, 10) || todayStr;
        const monKey = dayKey.slice(0, 7);

        for (const [bmap, key] of [
          [dailyMap, dayKey],
          [monthlyMap, monKey],
        ]) {
          if (!bmap[key]) bmap[key] = { period: key, orders: 0, bottles: 0, grossBaht: 0, discountBaht: 0, netBaht: 0, commissionBaht: 0 };
          bmap[key].orders += 1;
          bmap[key].bottles += Number(o.bottles || 0);
          bmap[key].grossBaht += gross;
          bmap[key].discountBaht += disc;
          bmap[key].netBaht += net;
          bmap[key].commissionBaht += comm;
        }
        if (dayKey === todayStr) {
          todayStats.orders += 1;
          todayStats.bottles += Number(o.bottles || 0);
          todayStats.grossBaht += gross;
          todayStats.discountBaht += disc;
          todayStats.netBaht += net;
          todayStats.commissionBaht += comm;
        }
        if (monKey === monthStr) {
          monthStats.orders += 1;
          monthStats.bottles += Number(o.bottles || 0);
          monthStats.grossBaht += gross;
          monthStats.discountBaht += disc;
          monthStats.netBaht += net;
          monthStats.commissionBaht += comm;
        }
      }

      const refMap = {};
      const ensureRef = (code, name, contact = '-') => {
        if (!refMap[code]) {
          refMap[code] = {
            code,
            name: name || code,
            contact,
            clicks: 0,
            orders: 0,
            bottles: 0,
            pendingBaht: 0,
            approvedBaht: 0,
            failedBaht: 0,
            paidBaht: 0,
            totalEarnedBaht: 0,
            blockedAttempts: 0,
          };
        }
        return refMap[code];
      };

      for (const r of referrers) ensureRef(r.code, r.name, r.contact);
      for (const c of clicks) ensureRef(c.referral_code, c.referrer_name).clicks += 1;
      for (const o of orders) {
        if (!o.referral_code) continue;
        const entry = ensureRef(o.referral_code, o.referrer_name);
        if (o.self_referral_blocked) {
          entry.blockedAttempts += 1;
          continue;
        }
        if (o.order_status === 'cancelled') continue;
        entry.orders += 1;
        entry.bottles += Number(o.bottles || 0);
        const amt = Number(o.referrer_commission_baht || 0);
        if (o.commission_status === 'pending') entry.pendingBaht += amt;
        else if (o.commission_status === 'approved') entry.approvedBaht += amt;
        else if (o.commission_status === 'failed') entry.failedBaht += amt;
        else if (o.commission_status === 'paid') entry.paidBaht += amt;
        entry.totalEarnedBaht = entry.pendingBaht + entry.approvedBaht + entry.failedBaht + entry.paidBaht;
      }

      const leaderboard = Object.values(refMap)
        .sort((a, b) => b.totalEarnedBaht - a.totalEarnedBaht || b.orders - a.orders || b.clicks - a.clicks)
        .map((item) => {
          const m = memberByCode[item.code];
          return {
            ...item,
            memberPhoneDigits: m ? m.phone_digits : '',
            kycStatus: m ? m.kyc_status : 'unverified',
            bankName: m ? m.bank_name : '',
            bankAccountNumber: m ? m.bank_account_number : '',
            bankAccountName: m ? m.bank_account_name : '',
            promptpay: m ? m.promptpay : '',
          };
        });

      const ptsByMember = {};
      for (const t of pointTxs) ptsByMember[t.phone_digits] = (ptsByMember[t.phone_digits] || 0) + Number(t.points || 0);
      for (const m of members) {
        const mOrders = orders.filter((o) => normalizePhone(o.customer_phone) === m.phone_digits && o.order_status !== 'cancelled');
        const refEntry = refMap[m.referral_code];
        m.myOrdersCount = mOrders.length;
        m.myTotalBottles = mOrders.reduce((s, o) => s + Number(o.bottles || 0), 0);
        m.refClicks = refEntry ? refEntry.clicks : 0;
        m.refOrdersCount = refEntry ? refEntry.orders : 0;
        m.pendingBaht = refEntry ? refEntry.pendingBaht : 0;
        m.approvedBaht = refEntry ? refEntry.approvedBaht : 0;
        m.failedBaht = refEntry ? refEntry.failedBaht : 0;
        m.paidBaht = refEntry ? refEntry.paidBaht : 0;
        m.totalEarnedBaht = refEntry ? refEntry.totalEarnedBaht : 0;
        m.availablePoints = Math.max(0, ptsByMember[m.phone_digits] || 0);
        m.hasPassword = true;
      }

      const totalPtsEarned = pointTxs.filter((t) => Number(t.points) > 0).reduce((s, t) => s + Number(t.points), 0);
      const totalPtsRedeemed = pointTxs.filter((t) => Number(t.points) < 0).reduce((s, t) => s + Math.abs(Number(t.points)), 0);
      const circulatingPts = Math.max(0, pointTxs.reduce((s, t) => s + Number(t.points), 0));

      return jsonResponse({
        ok: true,
        summary: {
          totalOrders: orders.length,
          activeOrders: activeOrders.length,
          referralOrders: refOrders.length,
          organicOrders: activeOrders.filter((o) => !o.referral_code).length,
          blockedSelfReferrals: blockedSelfRefs.length,
          totalBottles: activeOrders.reduce((s, o) => s + Number(o.bottles || 0), 0),
          totalClicks: clicks.length,
          conversionRate: clicks.length > 0 ? Math.round((refOrders.length / clicks.length) * 1000) / 10 : 0.0,
          totalGrossSalesBaht: totalGross,
          totalNetSalesBaht: totalNet,
          totalCouponDiscountBaht: activeOrders.reduce((s, o) => s + Number(o.coupon_discount_baht || 0), 0),
          pendingCommissionBaht: orders.filter((o) => o.commission_status === 'pending').reduce((s, o) => s + Number(o.referrer_commission_baht || 0), 0),
          approvedCommissionBaht: orders.filter((o) => o.commission_status === 'approved').reduce((s, o) => s + Number(o.referrer_commission_baht || 0), 0),
          failedCommissionBaht: orders.filter((o) => o.commission_status === 'failed').reduce((s, o) => s + Number(o.referrer_commission_baht || 0), 0),
          paidCommissionBaht: orders.filter((o) => o.commission_status === 'paid').reduce((s, o) => s + Number(o.referrer_commission_baht || 0), 0),
          totalReferrers: referrers.length,
          todayDate: todayStr,
          currentMonth: monthStr,
          todaySales: todayStats,
          monthSales: monthStats,
        },
        salesBreakdown: {
          daily: Object.values(dailyMap).sort((a, b) => b.period.localeCompare(a.period)),
          monthly: Object.values(monthlyMap).sort((a, b) => b.period.localeCompare(a.period)),
        },
        leaderboard,
        members,
        products: settings.packages || [],
        orders,
        clicks,
        recentClicks: clicks.slice(0, 20),
        pointsSummary: {
          totalEarnedPoints: totalPtsEarned,
          totalRedeemedPoints: totalPtsRedeemed,
          circulatingPoints: circulatingPts,
          liabilityBaht: Math.round((circulatingPts / POINTS_PER_BAHT) * 100) / 100,
          redeemedBaht: Math.round((totalPtsRedeemed / POINTS_PER_BAHT) * 100) / 100,
          totalVouchers: vouchers.length,
          activeVouchers: vouchers.filter((v) => v.status === 'active').length,
          usedVouchers: vouchers.filter((v) => v.status === 'used').length,
          pointsPerBaht: POINTS_PER_BAHT,
        },
        pointTransactions: pointTxs,
        vouchers,
      });
    }

    if (path === '/api/export.csv') {
      const admin = await getCurrentAdmin(request, db);
      if (!admin) return jsonResponse({ ok: false, error: 'กรุณาเข้าสู่ระบบแอดมินก่อนครับ' }, 401);
      const { results } = await db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all();
      const header = [
        'order_id', 'created_at', 'customer_name', 'customer_phone', 'package_name', 'bottles',
        'payment_method', 'referral_code', 'referrer_name', 'coupon_discount_baht',
        'referrer_commission_baht', 'self_referral_blocked', 'order_status', 'commission_status',
        'shipping_carrier', 'tracking_number', 'tracking_url', 'has_payment_slip',
        'payment_verified', 'payment_verified_at',
      ];
      const lines = [header.join(',')];
      for (const r of results || []) {
        lines.push(
          [
            r.order_id, r.created_at, r.customer_name, r.customer_phone, r.package_name, r.bottles,
            r.payment_method, r.referral_code || '', r.referrer_name || '', r.coupon_discount_baht,
            r.referrer_commission_baht, r.self_referral_blocked, r.order_status, r.commission_status,
            r.shipping_carrier || '', r.tracking_number || '', r.tracking_url || '',
            r.payment_slip_data ? 'yes' : 'no', r.payment_verified ? 'verified' : 'unverified',
            r.payment_verified_at || '',
          ]
            .map(csvCell)
            .join(',')
        );
      }
      return new Response('\ufeff' + lines.join('\r\n'), {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="uts_brand_referral_orders.csv"',
        },
      });
    }

    return jsonResponse({ ok: false, error: 'Not found' }, 404);
  }

  // ===== POST / PATCH BODY =====
  const payload = await readJson(request);
  if (payload === null && method !== 'DELETE') {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400);
  }

  // ===== POST ROUTES =====
  if (method === 'POST') {
    if (path === '/api/login') {
      const username = String(payload.username || '').trim();
      const password = String(payload.password || '');
      if (!username || !password) return jsonResponse({ ok: false, error: 'กรุณากรอก Username และ Password' }, 400);
      const row = await db.prepare(`SELECT username, password_hash FROM admin_users WHERE username = ?`).bind(username).first();
      const hashed = await hashPassword(password);
      if (!row || row.password_hash !== hashed) {
        return jsonResponse({ ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' }, 401);
      }
      const token = randomToken(24);
      const ts = nowIso();
      await db
        .prepare(`INSERT INTO admin_sessions (token, username, expires_at, created_at) VALUES (?, ?, ?, ?)`)
        .bind(token, username, Date.now() / 1000 + ADMIN_SESSION_TTL_SECONDS, ts)
        .run();
      await db.prepare(`UPDATE admin_users SET last_login_at = ? WHERE username = ?`).bind(ts, username).run();
      return jsonResponse(
        { ok: true, authenticated: true, username, sessionTimeoutMinutes: ADMIN_SESSION_TTL_SECONDS / 60 },
        200,
        { 'Set-Cookie': makeCookie(SESSION_COOKIE, token, ADMIN_SESSION_TTL_SECONDS, request) }
      );
    }

    if (path === '/api/logout') {
      const token = parseCookies(request)[SESSION_COOKIE];
      if (token) await db.prepare(`DELETE FROM admin_sessions WHERE token = ?`).bind(token).run();
      return jsonResponse({ ok: true, authenticated: false }, 200, {
        'Set-Cookie': makeCookie(SESSION_COOKIE, '', 0, request),
      });
    }

    if (path === '/api/member/register') {
      const name = String(payload.name || '').trim();
      const phone = String(payload.phone || '').trim();
      const password = String(payload.password || '');
      const digits = normalizePhone(phone);
      if (!name || digits.length < 9 || password.length < 4) {
        return jsonResponse({ ok: false, error: 'กรุณากรอกชื่อ เบอร์โทรให้ถูกต้อง และรหัสผ่านอย่างน้อย 4 ตัวอักษร' }, 400);
      }
      const existing = await db.prepare(`SELECT phone_digits FROM members WHERE phone_digits = ?`).bind(digits).first();
      if (existing) {
        return jsonResponse({ ok: false, error: 'เบอร์โทรนี้สมัครพาร์ทเนอร์ไว้แล้ว กรุณาเข้าสู่ระบบครับ' }, 409);
      }
      const refRow = await db.prepare(`SELECT code FROM referrers WHERE contact_digits = ?`).bind(digits).first();
      const refCode = refRow ? refRow.code : `UTS-${digits.slice(-4)}`;
      const ts = nowIso();
      const pwHash = await hashPassword(password);
      await db
        .prepare(`INSERT OR IGNORE INTO referrers (code, name, contact, contact_digits, created_at) VALUES (?, ?, ?, ?, ?)`)
        .bind(refCode, name, phone, digits, ts)
        .run();
      await db
        .prepare(
          `INSERT INTO members (phone_digits, phone_display, name, password_hash, referral_code, kyc_status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'unverified', ?, ?)`
        )
        .bind(digits, phone, name, pwHash, refCode, ts, ts)
        .run();
      const cookie = await issueMemberCookie(db, digits, request);
      return jsonResponse(
        { ok: true, authenticated: true, phone, name, referralCode: refCode },
        200,
        { 'Set-Cookie': cookie }
      );
    }

    if (path === '/api/member/login') {
      const phone = String(payload.phone || '').trim();
      const password = String(payload.password || '');
      const digits = normalizePhone(phone);
      if (!digits || !password) return jsonResponse({ ok: false, error: 'กรุณากรอกเบอร์โทรศัพท์และรหัสผ่าน' }, 400);
      const row = await db.prepare(`SELECT * FROM members WHERE phone_digits = ?`).bind(digits).first();
      const hashed = await hashPassword(password);
      if (!row || row.password_hash !== hashed) {
        return jsonResponse({ ok: false, error: 'เบอร์โทรศัพท์หรือรหัสผ่านไม่ถูกต้อง' }, 401);
      }
      const cookie = await issueMemberCookie(db, digits, request);
      return jsonResponse(
        { ok: true, authenticated: true, phone: row.phone_display, name: row.name, referralCode: row.referral_code },
        200,
        { 'Set-Cookie': cookie }
      );
    }

    if (path === '/api/member/logout') {
      const token = parseCookies(request)[MEMBER_SESSION_COOKIE];
      if (token) await db.prepare(`DELETE FROM member_sessions WHERE token = ?`).bind(token).run();
      return jsonResponse({ ok: true, authenticated: false }, 200, {
        'Set-Cookie': makeCookie(MEMBER_SESSION_COOKIE, '', 0, request),
      });
    }

    if (path === '/api/member/kyc-bank') {
      const member = await getCurrentMember(request, db);
      if (!member) return jsonResponse({ ok: false, error: 'กรุณาเข้าสู่ระบบพาร์ทเนอร์ก่อนครับ' }, 401);
      const kycFull = String(payload.kycFullName || '').trim() || member.kyc_full_name;
      const rawId = String(payload.kycIdCard || '').trim();
      const kycIdMasked = rawId ? maskIdCard(rawId) : member.kyc_id_masked;
      const kycDob = String(payload.kycDob || '').trim() || member.kyc_dob;
      const kycDoc = String(payload.kycDocName || '').trim() || member.kyc_doc_name;
      const bankName = String(payload.bankName || '').trim();
      const bankAccName = String(payload.bankAccountName || '').trim();
      const bankAccNum = String(payload.bankAccountNumber || '').trim();
      const promptpay = String(payload.promptpay || '').trim();

      let kycStatus = member.kyc_status;
      if (kycFull && kycIdMasked && (kycStatus === 'unverified' || kycStatus === 'rejected')) {
        kycStatus = 'pending';
      }
      await db
        .prepare(
          `UPDATE members SET kyc_status = ?, kyc_full_name = ?, kyc_id_masked = ?, kyc_dob = ?, kyc_doc_name = ?,
           bank_name = ?, bank_account_name = ?, bank_account_number = ?, promptpay = ?, updated_at = ?
           WHERE phone_digits = ?`
        )
        .bind(kycStatus, kycFull, kycIdMasked, kycDob, kycDoc, bankName, bankAccName, bankAccNum, promptpay, nowIso(), member.phone_digits)
        .run();
      return jsonResponse({ ok: true, kycStatus, kycIdMasked });
    }

    if (path === '/api/member/redeem-points') {
      const member = await getCurrentMember(request, db);
      if (!member) return jsonResponse({ ok: false, error: 'กรุณาเข้าสู่ระบบพาร์ทเนอร์ก่อนแลกแต้มครับ' }, 401);
      const ptsCost = parseInt(payload.pointsCost || 0, 10) || 0;
      if (ptsCost < 200 || ptsCost % POINTS_PER_BAHT !== 0) {
        return jsonResponse({ ok: false, error: `กรุณาระบุจำนวนแต้มขั้นต่ำ 200 แต้ม และเป็นทวีคูณของ ${POINTS_PER_BAHT} แต้ม (20 แต้ม = 1 บาท)` }, 400);
      }
      const discountBaht = Math.floor(ptsCost / POINTS_PER_BAHT);
      const title = String(payload.title || `คูปองส่วนลดเงินสด ฿${discountBaht.toLocaleString('th-TH')} (แลก ${ptsCost.toLocaleString('th-TH')} แต้ม)`).trim();
      const balRow = await db
        .prepare(`SELECT COALESCE(SUM(points), 0) AS bal FROM point_transactions WHERE phone_digits = ?`)
        .bind(member.phone_digits)
        .first();
      const curPts = Number(balRow ? balRow.bal : 0);
      if (curPts < ptsCost) {
        return jsonResponse({ ok: false, error: `แต้มสะสมไม่เพียงพอ (มี ${curPts.toLocaleString('th-TH')} แต้ม ต้องการ ${ptsCost.toLocaleString('th-TH')} แต้ม)` }, 400);
      }
      const vcode = `PTS-${randomToken(3).toUpperCase()}`;
      const ts = nowIso();
      await db
        .prepare(
          `INSERT INTO member_vouchers (voucher_code, phone_digits, member_name, title, points_cost, discount_baht, status, used_order_id, created_at, used_at)
           VALUES (?, ?, ?, ?, ?, ?, 'active', '', ?, '')`
        )
        .bind(vcode, member.phone_digits, member.name, title, ptsCost, discountBaht, ts)
        .run();
      await db
        .prepare(
          `INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
           VALUES (?, ?, 'redeem', ?, ?, ?, ?, ?)`
        )
        .bind(member.phone_digits, member.name, -ptsCost, discountBaht, vcode, `แลก${title} (${vcode})`, ts)
        .run();
      return jsonResponse({
        ok: true,
        voucher: { voucher_code: vcode, title, points_cost: ptsCost, discount_baht: discountBaht, status: 'active', created_at: ts },
        availablePoints: curPts - ptsCost,
      });
    }

    if (path === '/api/referrers') {
      const code = String(payload.code || '').trim().toUpperCase();
      const name = String(payload.name || '').trim();
      const contact = String(payload.contact || '').trim();
      if (!code || !name || !contact) return jsonResponse({ ok: false, error: 'กรุณาระบุชื่อและช่องทางติดต่อให้ครบ' }, 400);
      await db
        .prepare(
          `INSERT INTO referrers (code, name, contact, contact_digits, created_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(code) DO UPDATE SET name = excluded.name, contact = excluded.contact, contact_digits = excluded.contact_digits`
        )
        .bind(code, name, contact, normalizePhone(contact), nowIso())
        .run();
      return jsonResponse({ ok: true, code, name, contact });
    }

    if (path === '/api/track-click') {
      const code = String(payload.code || '').trim().toUpperCase();
      const owner = String(payload.owner || '').trim();
      const source = String(payload.source || 'link').trim();
      if (!code) return jsonResponse({ ok: false, error: 'Missing code' }, 400);
      await db
        .prepare(`INSERT INTO clicks (referral_code, referrer_name, source, created_at) VALUES (?, ?, ?, ?)`)
        .bind(code, owner, source, nowIso())
        .run();
      return jsonResponse({ ok: true });
    }

    if (path === '/api/orders') {
      const name = String(payload.customerName || '').trim();
      const phone = String(payload.customerPhone || '').trim();
      const address = String(payload.customerAddress || '').trim();
      const payment = String(payload.paymentMethod || 'เก็บเงินปลายทาง (COD)').trim();
      const packageName = String(payload.package || '').trim();
      const product = String(payload.product || 'UTS Brand').trim();
      const note = String(payload.note || '').trim();
      const bottles = Math.max(1, parseInt(payload.bottles || 1, 10) || 1);
      const refCode = String(payload.referralCode || '').trim().toUpperCase() || null;
      let refName = String(payload.referrerName || '').trim() || null;

      if (!name || !phone || !address) return jsonResponse({ ok: false, error: 'ข้อมูลผู้รับไม่ครบถ้วน' }, 400);

      const currentMember = await getCurrentMember(request, db);
      let selfRefBlocked = 0;
      const customerDigits = normalizePhone(phone);
      const memberOwnerDigits = currentMember ? currentMember.phone_digits : customerDigits;

      if (refCode) {
        const refRow = await db.prepare(`SELECT * FROM referrers WHERE code = ?`).bind(refCode).first();
        if (refRow) {
          refName = refRow.name;
          if (refRow.contact_digits && (customerDigits === refRow.contact_digits || memberOwnerDigits === refRow.contact_digits)) {
            selfRefBlocked = 1;
          }
        }
      }

      const settings = await loadSettings(db);
      const discRate = Number(settings.discountPerBottle ?? DISCOUNT_PER_BOTTLE);
      const commRate = Number(settings.commissionPerBottle ?? COMMISSION_PER_BOTTLE);
      const prodId = String(payload.productId || payload.packageId || '').trim();
      const matchedPkg = (settings.packages || []).find((p) => (prodId && p.id === prodId) || p.name === product) || null;
      const matchedBundle = matchedPkg ? (matchedPkg.bundleOptions || []).find((b) => Number(b.qty || 0) === bottles) || null : null;
      const pkgBaseUnits = Math.max(1, Number((matchedPkg && matchedPkg.bottles) || 1));
      const unitMult = Math.max(1, Math.round(bottles / pkgBaseUnits));

      let discount = 0;
      let commission = 0;
      let commStatus = 'none';
      if (refCode && !selfRefBlocked) {
        if (matchedBundle && matchedBundle.discount_baht != null) discount = Math.max(0, Number(matchedBundle.discount_baht));
        else if (matchedPkg && matchedPkg.discountBaht != null) discount = Math.max(0, Number(matchedPkg.discountBaht) * unitMult);
        else discount = bottles * discRate;

        if (matchedBundle && matchedBundle.commission_baht != null) commission = Math.max(0, Number(matchedBundle.commission_baht));
        else if (matchedPkg && matchedPkg.commissionBaht != null) commission = Math.max(0, Number(matchedPkg.commissionBaht) * unitMult);
        else commission = bottles * commRate;

        commStatus = commission > 0 ? 'pending' : 'none';
      } else if (selfRefBlocked) {
        commStatus = 'blocked_self_ref';
      }

      const orderId = `UTS-${String(Date.now() % 1000000).padStart(6, '0')}`;
      const createdAt = nowIso();

      let pointsEarned = bottles * 120;
      if (matchedBundle && matchedBundle.points_earn != null) pointsEarned = Math.max(0, Number(matchedBundle.points_earn));
      else if (matchedPkg && matchedPkg.pointsEarn != null) pointsEarned = Math.max(0, Number(matchedPkg.pointsEarn) * unitMult);

      const voucherCode = String(payload.voucherCode || '').trim().toUpperCase();
      let pointsDiscount = 0;
      if (voucherCode) {
        const vrow = await db.prepare(`SELECT * FROM member_vouchers WHERE voucher_code = ?`).bind(voucherCode).first();
        if (!vrow || vrow.status !== 'active') {
          return jsonResponse({ ok: false, error: `คูปองแต้มสะสม ${voucherCode} ไม่ถูกต้องหรือถูกใช้งานไปแล้ว` }, 400);
        }
        pointsDiscount = Math.max(0, Number(vrow.discount_baht || 0));
        await db
          .prepare(`UPDATE member_vouchers SET status = 'used', used_order_id = ?, used_at = ? WHERE voucher_code = ?`)
          .bind(orderId, createdAt, voucherCode)
          .run();
      }

      let paymentSlipData = String(payload.paymentSlipData || '').trim();
      if (paymentSlipData && !paymentSlipData.startsWith('data:image/')) paymentSlipData = '';
      paymentSlipData = paymentSlipData.slice(0, 900000);
      const paymentSlipName = String(payload.paymentSlipName || '').trim().slice(0, 120);

      const payCfg = settings.payment || {};
      const svCfg = payCfg.slipVerify || {};
      const slipRawHash = String(payload.slipRawHash || '').trim().slice(0, 128);
      const slipSha256 = slipRawHash || (paymentSlipData ? await sha256Hex(paymentSlipData) : '');
      const slipQrPayload = String(payload.slipQrPayload || '').trim().slice(0, 400);
      const slipTransRef = String(payload.slipTransRef || '').trim().slice(0, 120);
      const slipSendingBank = String(payload.slipSendingBank || '').trim().slice(0, 100);
      const slipEditors = Array.isArray(payload.slipEditors)
        ? payload.slipEditors.map((x) => String(x || '').trim().slice(0, 40)).filter(Boolean)
        : [];

      let slipRiskLevel = '';
      const slipRiskFlags = [];
      let slipDuplicateOf = '';
      let slipApiStatus = '';
      let slipApiDetail = '';
      let paymentVerified = 0;
      let paymentVerifiedAt = '';

      if (paymentSlipData) {
        let dupRow = null;
        if (slipTransRef) {
          dupRow = await db
            .prepare(`SELECT order_id FROM orders WHERE order_status != 'cancelled' AND slip_trans_ref = ? LIMIT 1`)
            .bind(slipTransRef)
            .first();
        }
        if (!dupRow && slipSha256) {
          dupRow = await db
            .prepare(`SELECT order_id FROM orders WHERE order_status != 'cancelled' AND slip_sha256 = ? LIMIT 1`)
            .bind(slipSha256)
            .first();
        }
        if (dupRow) {
          slipDuplicateOf = dupRow.order_id;
          if (svCfg.blockDuplicateSlip !== false) {
            return jsonResponse(
              {
                ok: false,
                error: `🚨 ตรวจพบสลิปโอนเงินซ้ำกับออเดอร์ ${slipDuplicateOf}! กรุณาแนบสลิปการโอนใหม่สำหรับคำสั่งซื้อนี้ครับ`,
                duplicateOrderId: slipDuplicateOf,
              },
              400
            );
          }
          slipRiskLevel = 'duplicate';
          slipRiskFlags.push(`🚨 พบสลิปซ้ำกับออเดอร์ ${slipDuplicateOf}`);
        }
        if (slipEditors.length) {
          slipRiskFlags.push(`⚠️ พบร่องรอยโปรแกรมแต่งภาพในไฟล์ (${slipEditors.join(', ')})`);
          if (slipRiskLevel !== 'duplicate') slipRiskLevel = 'high';
        }
        if (slipTransRef) {
          slipRiskFlags.push(`✓ พบ Mini-QR ธนาคารไทย: ${slipSendingBank || 'ธนาคารไทย'} (Ref: ${slipTransRef})`);
          if (!slipRiskLevel) slipRiskLevel = 'low';
        } else {
          slipRiskFlags.push('🔍 ไม่พบ Mini-QR จากการสแกนเบื้องต้น (แนะนำแอดมินตรวจยอดกับแอปธนาคาร)');
          if (!slipRiskLevel) slipRiskLevel = 'medium';
        }

        const grossEst = matchedBundle ? Number(matchedBundle.price || 0) : matchedPkg ? Number(matchedPkg.price || 0) : bottles * 575;
        const expectedNet = Math.max(0, grossEst - discount - pointsDiscount);
        const apiRes = await verifySlipWithProvider(payCfg, expectedNet, slipQrPayload, paymentSlipData);
        slipApiStatus = apiRes.status || 'not_configured';
        slipApiDetail = JSON.stringify(apiRes);
        if (apiRes.message) slipRiskFlags.push(apiRes.message);
        if (apiRes.verified && slipRiskLevel !== 'duplicate') {
          slipRiskLevel = 'verified_api';
          if (svCfg.autoApproveOnApiPass !== false) {
            paymentVerified = 1;
            paymentVerifiedAt = createdAt;
          }
        } else if (slipApiStatus === 'mismatch' && slipRiskLevel !== 'duplicate') {
          slipRiskLevel = 'high';
        }
      }

      await db
        .prepare(
          `INSERT INTO orders (
             order_id, product, package_name, bottles,
             customer_name, customer_phone, customer_address, payment_method, note,
             referral_code, referrer_name, coupon_discount_baht, referrer_commission_baht,
             self_referral_blocked, order_status, commission_status,
             points_earned, voucher_code_used, points_discount_baht, member_phone_digits,
             payment_slip_data, payment_slip_name, payment_verified, payment_verified_at,
             slip_sha256, slip_qr_payload, slip_trans_ref, slip_sending_bank,
             slip_risk_level, slip_risk_flags, slip_duplicate_of, slip_api_status, slip_api_detail, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          orderId, product, packageName, bottles,
          name, phone, address, payment, note,
          refCode, refName, discount, commission,
          selfRefBlocked, commStatus,
          pointsEarned, voucherCode, pointsDiscount, memberOwnerDigits,
          paymentSlipData, paymentSlipName, paymentVerified, paymentVerifiedAt,
          slipSha256, slipQrPayload, slipTransRef, slipSendingBank,
          slipRiskLevel, JSON.stringify(slipRiskFlags), slipDuplicateOf, slipApiStatus, slipApiDetail, createdAt
        )
        .run();

      // Deduct stock if matched
      if (matchedPkg && Number(matchedPkg.stock ?? 50) > 0) {
        matchedPkg.stock = Math.max(0, Number(matchedPkg.stock) - 1);
        await saveSettings(db, settings);
      }

      // Optional live LINE Messaging API push notification on new order
      if (settings.linePlugin && settings.linePlugin.enabled && settings.linePlugin.messagingApi && settings.linePlugin.messagingApi.enabled && settings.linePlugin.messagingApi.notifyNewOrder) {
        const pushMsg = `🛒 ออเดอร์ใหม่ ${orderId}\nสินค้า: ${product} (${packageName})\nลูกค้า: ${name} (${phone})\nผู้แนะนำ: ${refCode || 'ตรง (ไม่มีโค้ด)'}\nชำระ: ${payment}`;
        context.waitUntil(sendLinePushMessage(settings.linePlugin, pushMsg));
      }

      // Check whether the customer's phone is already a registered partner (for 1-step post-checkout partner activation)
      let existingPartner = currentMember || null;
      if (!existingPartner && customerDigits) {
        existingPartner = await db.prepare(`SELECT name, referral_code FROM members WHERE phone_digits = ? LIMIT 1`).bind(customerDigits).first();
      }

      return jsonResponse({
        ok: true,
        orderId,
        referralCode: refCode,
        referrerName: refName,
        couponDiscountBaht: discount,
        referrerCommissionBaht: commission,
        selfReferralBlocked: Boolean(selfRefBlocked),
        orderStatus: 'pending',
        commissionStatus: commStatus,
        pointsEarned,
        voucherCodeUsed: voucherCode,
        pointsDiscountBaht: pointsDiscount,
        memberPhoneDigits: memberOwnerDigits,
        memberName: currentMember ? currentMember.name : (existingPartner ? existingPartner.name : null),
        isRegisteredPartner: Boolean(existingPartner),
        partnerLoggedIn: Boolean(currentMember),
        hasPaymentSlip: Boolean(paymentSlipData),
        paymentSlipName,
        paymentVerified: Boolean(paymentVerified),
        slipRiskLevel,
        slipRiskFlags,
        slipApiStatus,
        createdAt,
      });
    }

    if (path === '/api/line/webhook') {
      return jsonResponse({ ok: true, received: true });
    }

    // ===== ADMIN-ONLY POST ROUTES =====
    const admin = await getCurrentAdmin(request, db);
    if (!admin) return jsonResponse({ ok: false, error: 'กรุณาเข้าสู่ระบบแอดมินก่อนครับ' }, 401);

    if (path === '/api/admin/line/test-push') {
      const settings = await loadSettings(db);
      const evt = String(payload.eventType || 'new_order');
      const sampleText = String(payload.previewText || `🧪 ทดสอบแจ้งเตือน UTS Brand LINE Messaging API (${evt})`);
      const res = await sendLinePushMessage(settings.linePlugin, sampleText);
      return jsonResponse(res, res.ok ? 200 : 400);
    }

    if (path === '/api/settings') {
      const merged = await loadSettings(db);
      for (const k of ['productName', 'productSubtitle', 'topBarNote']) {
        if (k in payload && String(payload[k] || '').trim()) merged[k] = String(payload[k]).trim();
      }
      for (const k of ['discountPerBottle', 'commissionPerBottle']) {
        if (k in payload) merged[k] = Math.max(0, parseInt(payload[k], 10) || 0);
      }
      if (payload.theme && typeof payload.theme === 'object') {
        const curT = { ...deepClone(DEFAULT_SETTINGS.theme), ...(merged.theme || {}) };
        const inT = payload.theme;
        if (['uts_blue', 'health', 'beauty', 'luxury', 'cafe', 'tech', 'minimal'].includes(inT.themeId)) curT.themeId = inT.themeId;
        for (const tk of ['customPrimaryHex', 'brandName', 'brandTagline', 'brandLogoEmoji', 'brandLogoUrl', 'contactPhone', 'contactLine']) {
          if (tk in inT) curT[tk] = String(inT[tk] || '').trim();
        }
        if (inT.features && typeof inT.features === 'object') {
          curT.features = { ...curT.features, ...inT.features };
        }
        merged.theme = curT;
      }
      if (payload.linePlugin && typeof payload.linePlugin === 'object') {
        const curLp = deepClone(merged.linePlugin || DEFAULT_SETTINGS.linePlugin);
        const inLp = payload.linePlugin;
        if ('enabled' in inLp) curLp.enabled = Boolean(inLp.enabled);
        if (inLp.oaChat) {
          curLp.oaChat = { ...curLp.oaChat, ...inLp.oaChat, oaId: String(inLp.oaChat.oaId || curLp.oaChat.oaId || '@kwd9624f').trim() };
        }
        if (inLp.lineLogin) {
          const ll = inLp.lineLogin;
          curLp.lineLogin.enabled = Boolean(ll.enabled);
          if ('channelId' in ll) curLp.lineLogin.channelId = String(ll.channelId || '').trim();
          if ('callbackUrl' in ll) curLp.lineLogin.callbackUrl = String(ll.callbackUrl || '').trim();
          if ('demoSandboxWhenNoKey' in ll) curLp.lineLogin.demoSandboxWhenNoKey = Boolean(ll.demoSandboxWhenNoKey);
          if (ll.clearChannelSecret) curLp.lineLogin.channelSecret = '';
          else if (String(ll.channelSecret || '').trim()) curLp.lineLogin.channelSecret = String(ll.channelSecret).trim();
        }
        if (inLp.liff) {
          curLp.liff = { ...curLp.liff, ...inLp.liff, liffId: String(inLp.liff.liffId ?? curLp.liff.liffId ?? '').trim() };
        }
        if (inLp.messagingApi) {
          const ma = inLp.messagingApi;
          curLp.messagingApi.enabled = Boolean(ma.enabled);
          if ('adminTargetId' in ma) curLp.messagingApi.adminTargetId = String(ma.adminTargetId || '').trim();
          for (const ek of ['notifyNewOrder', 'notifySlipUploaded', 'notifyShipped', 'notifyCommissionPaid']) {
            if (ek in ma) curLp.messagingApi[ek] = Boolean(ma[ek]);
          }
          if (ma.clearAccessToken) curLp.messagingApi.channelAccessToken = '';
          else if (String(ma.channelAccessToken || '').trim()) curLp.messagingApi.channelAccessToken = String(ma.channelAccessToken).trim();
        }
        merged.linePlugin = curLp;
      }
      if (payload.payment && typeof payload.payment === 'object') {
        const curP = { ...deepClone(DEFAULT_SETTINGS.payment), ...(merged.payment || {}) };
        const inP = payload.payment;
        for (const bk of ['enableCod', 'enableTransfer', 'requireSlip']) if (bk in inP) curP[bk] = Boolean(inP[bk]);
        for (const sk of ['bankName', 'bankAccountName', 'promptpayName', 'paymentNote']) if (sk in inP) curP[sk] = String(inP[sk] || '').trim();
        for (const dk of ['bankAccountNumber', 'promptpayId']) if (dk in inP) curP[dk] = normalizePhone(inP[dk]);
        if ('customQrImage' in inP) {
          const qv = String(inP.customQrImage || '').trim();
          if (!qv || qv.startsWith('data:image/')) curP.customQrImage = qv.slice(0, 900000);
        }
        if (inP.slipVerify && typeof inP.slipVerify === 'object') {
          const curSv = { ...deepClone(DEFAULT_SETTINGS.payment.slipVerify), ...(curP.slipVerify || {}) };
          const inSv = inP.slipVerify;
          for (const bk of ['enableLocalGuard', 'blockDuplicateSlip', 'autoApproveOnApiPass', 'checkReceiverAccount']) {
            if (bk in inSv) curSv[bk] = Boolean(inSv[bk]);
          }
          if (['none', 'slipok', 'easyslip', 'thunder', 'custom'].includes(String(inSv.provider || '').toLowerCase())) {
            curSv.provider = String(inSv.provider).toLowerCase();
          }
          for (const sk of ['apiEndpoint', 'branchId']) if (sk in inSv) curSv[sk] = String(inSv[sk] || '').trim();
          if (inSv.clearApiKey) curSv.apiKey = '';
          else if (String(inSv.apiKey || '').trim()) curSv.apiKey = String(inSv.apiKey).trim();
          curP.slipVerify = curSv;
        }
        merged.payment = curP;
      }
      if (Array.isArray(payload.categories)) {
        const cats = [...new Set(payload.categories.map((c) => String(c || '').trim()).filter(Boolean))];
        if (cats.length) merged.categories = cats;
      }
      if (Array.isArray(payload.packages) && payload.packages.length > 0) {
        const activeCats = merged.categories || deepClone(DEFAULT_SETTINGS.categories);
        merged.packages = payload.packages.map((p, i) => {
          const cat = String(p.category || activeCats[0]).trim();
          if (cat && !activeCats.includes(cat)) activeCats.push(cat);
          return {
            ...p,
            id: String(p.id || `pkg-${i + 1}-${Date.now()}`),
            sku: String(p.sku || `UTS-PRD-${String(i + 1).padStart(2, '0')}`).trim().toUpperCase(),
            category: cat,
            bottles: Math.max(1, parseInt(p.bottles || 1, 10) || 1),
            price: Math.max(0, parseInt(p.price || 0, 10) || 0),
            comparePrice: Math.max(0, parseInt(p.comparePrice || 0, 10) || 0),
            discountBaht: Math.max(0, parseInt(p.discountBaht ?? DISCOUNT_PER_BOTTLE, 10) || 0),
            commissionBaht: Math.max(0, parseInt(p.commissionBaht ?? COMMISSION_PER_BOTTLE, 10) || 0),
            stock: Math.max(0, parseInt(p.stock ?? 50, 10) || 0),
            minStock: Math.max(0, parseInt(p.minStock ?? 10, 10) || 0),
            status: p.status === 'hidden' ? 'hidden' : 'active',
          };
        });
        merged.categories = activeCats;
      }
      await saveSettings(db, merged);
      return jsonResponse({ ok: true, settings: sanitizeSettingsForPublic(merged, true) });
    }

    if (path === '/api/admin/members') {
      const name = String(payload.name || '').trim();
      const phone = String(payload.phone || '').trim();
      const password = String(payload.password || '');
      const digits = normalizePhone(phone);
      if (!name || digits.length < 9) return jsonResponse({ ok: false, error: 'กรุณากรอกชื่อและเบอร์โทรศัพท์ให้ถูกต้อง (อย่างน้อย 9-10 หลัก)' }, 400);
      const pwErr = validateAdminPassword(password);
      if (pwErr) return jsonResponse({ ok: false, error: pwErr }, 400);
      const existing = await db.prepare(`SELECT phone_digits FROM members WHERE phone_digits = ?`).bind(digits).first();
      if (existing) return jsonResponse({ ok: false, error: 'เบอร์โทรนี้มีบัญชีสมาชิกอยู่ในระบบแล้วครับ' }, 409);
      const kycStatus = ['verified', 'pending', 'rejected', 'unverified'].includes(payload.kycStatus) ? payload.kycStatus : 'unverified';
      const refRow = await db.prepare(`SELECT code FROM referrers WHERE contact_digits = ?`).bind(digits).first();
      const refCode = refRow ? refRow.code : `UTS-${digits.slice(-4)}`;
      const ts = nowIso();
      await db
        .prepare(`INSERT OR IGNORE INTO referrers (code, name, contact, contact_digits, created_at) VALUES (?, ?, ?, ?, ?)`)
        .bind(refCode, name, phone, digits, ts)
        .run();
      await db
        .prepare(
          `INSERT INTO members (phone_digits, phone_display, name, password_hash, referral_code, kyc_status, kyc_full_name, bank_name, bank_account_name, bank_account_number, promptpay, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          digits, phone, name, await hashPassword(password), refCode, kycStatus,
          String(payload.kycFullName || '').trim(), String(payload.bankName || '').trim(),
          String(payload.bankAccountName || '').trim(), String(payload.bankAccountNumber || '').trim(),
          String(payload.promptpay || '').trim() || phone, ts, ts
        )
        .run();
      return jsonResponse({ ok: true, phoneDigits: digits, referralCode: refCode, name });
    }

    if (path === '/api/admin/points/adjust') {
      const pdig = normalizePhone(payload.phoneDigits || payload.phone || '');
      const pts = parseInt(payload.points || 0, 10) || 0;
      const note = String(payload.note || 'แอดมินปรับยอดแต้มแคมเปญ').trim();
      if (!pdig || pts === 0) return jsonResponse({ ok: false, error: 'กรุณาเลือกสมาชิกและระบุจำนวนแต้มที่ไม่ใช่ 0 ครับ' }, 400);
      const mem = await db.prepare(`SELECT name FROM members WHERE phone_digits = ?`).bind(pdig).first();
      if (!mem) return jsonResponse({ ok: false, error: 'ไม่พบสมาชิกในระบบ' }, 404);
      const txType = pts > 0 ? 'bonus' : 'redeem';
      await db
        .prepare(
          `INSERT INTO point_transactions (phone_digits, member_name, tx_type, points, baht_value, ref_id, note, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(pdig, mem.name, txType, pts, Math.round((Math.abs(pts) / POINTS_PER_BAHT) * 100) / 100, `ADM-${Date.now() % 100000}`, note, nowIso())
        .run();
      const balRow = await db.prepare(`SELECT COALESCE(SUM(points), 0) AS bal FROM point_transactions WHERE phone_digits = ?`).bind(pdig).first();
      return jsonResponse({ ok: true, phoneDigits: pdig, points: pts, newBalance: Number(balRow ? balRow.bal : 0) });
    }

    if (path === '/api/admin/payouts/pay-referrer') {
      const code = String(payload.code || '').trim().toUpperCase();
      if (!code) return jsonResponse({ ok: false, error: 'กรุณาระบุรหัสผู้แนะนำ' }, 400);
      const check = await checkReferrerPayoutEligible(db, code);
      if (!check.eligible) return jsonResponse({ ok: false, code: 'PAYOUT_LOCKED_KYC_BANK', error: check.error }, 400);
      const paidAt = nowIso();
      let slipData = String(payload.payoutSlipData || '').trim();
      if (slipData && !slipData.startsWith('data:image/')) slipData = '';
      slipData = slipData.slice(0, 900000);
      const slipName = String(payload.payoutSlipName || '').trim().slice(0, 120);
      const payoutNote = String(payload.payoutNote || '').trim().slice(0, 300);
      const res = await db
        .prepare(
          `UPDATE orders SET commission_status = 'paid', order_status = 'delivered', payout_paid_at = ?, payout_failed_reason = '',
             payout_slip_data = CASE WHEN ? != '' THEN ? ELSE payout_slip_data END,
             payout_slip_name = CASE WHEN ? != '' THEN ? ELSE payout_slip_name END,
             payout_note = CASE WHEN ? != '' THEN ? ELSE payout_note END
           WHERE referral_code = ? AND commission_status IN ('approved', 'failed') AND self_referral_blocked = 0`
        )
        .bind(paidAt, slipData, slipData, slipName, slipName, payoutNote, payoutNote, code)
        .run();
      return jsonResponse({ ok: true, code, paidOrders: Number(res.meta ? res.meta.changes : 0), payoutPaidAt: paidAt });
    }

    if (path === '/api/admin/upload-image') {
      const dataUrl = String(payload.dataUrl || '').trim();
      if (!/^data:image\/(?:jpeg|jpg|png|webp);base64,/i.test(dataUrl)) {
        return jsonResponse({ ok: false, error: 'รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WebP ครับ' }, 400);
      }
      if (dataUrl.length > 2_500_000) {
        return jsonResponse({ ok: false, error: 'ขนาดไฟล์รูปภาพใหญ่เกินกำหนด กรุณาย่อรูปให้ไม่เกิน 1.5 MB ครับ' }, 400);
      }
      return jsonResponse({ ok: true, imageUrl: dataUrl, sizeBytes: dataUrl.length });
    }

    if (path === '/api/admin/import-products') {
      const items = payload.items;
      const stockMode = payload.stockMode === 'add' ? 'add' : 'replace';
      if (!Array.isArray(items) || !items.length) return jsonResponse({ ok: false, error: 'ไม่มีรายการสินค้าสำหรับนำเข้า' }, 400);
      const settings = await loadSettings(db);
      const cats = [...(settings.categories || DEFAULT_SETTINGS.categories)];
      const pkgs = [...(settings.packages || [])];
      const bySku = Object.fromEntries(pkgs.filter((p) => p.sku).map((p) => [String(p.sku).toUpperCase(), p]));
      let created = 0, updated = 0, skipped = 0;

      for (let i = 0; i < items.length; i++) {
        const raw = items[i];
        if (!raw || typeof raw !== 'object') { skipped++; continue; }
        const name = String(raw.name || '').trim();
        let sku = String(raw.sku || '').trim().toUpperCase();
        if (!name && !sku) { skipped++; continue; }
        if (!sku) sku = `UTS-IMP-${Date.now() % 10000}-${String(i + 1).padStart(2, '0')}`;
        const cat = String(raw.category || cats[0]).trim();
        if (cat && !cats.includes(cat)) cats.push(cat);
        const price = Math.max(0, Math.round(Number(raw.price || 0)));
        const comparePrice = Math.max(0, Math.round(Number(raw.comparePrice || 0)));
        const stockIn = Math.max(0, Math.round(Number(raw.stock ?? 20)));
        const minStock = Math.max(0, Math.round(Number(raw.minStock ?? 10)));
        if (bySku[sku]) {
          const t = bySku[sku];
          if (name) t.name = name;
          if (cat) t.category = cat;
          if (price > 0) t.price = price;
          if (comparePrice > 0) t.comparePrice = comparePrice;
          t.stock = stockMode === 'add' ? Number(t.stock || 0) + stockIn : stockIn;
          t.minStock = minStock;
          updated++;
        } else {
          const item = {
            id: `prod-imp-${Date.now() % 1000000}-${i + 1}`,
            sku,
            category: cat,
            bottles: Math.max(1, Math.round(Number(raw.bottles || 1))),
            unitLabel: String(raw.unitLabel || '1 กล่อง'),
            name: name || `สินค้า ${sku}`,
            sub: String(raw.sub || ''),
            price,
            comparePrice,
            discountBaht: Math.max(0, Math.round(Number(raw.discountBaht ?? DISCOUNT_PER_BOTTLE))),
            commissionBaht: Math.max(0, Math.round(Number(raw.commissionBaht ?? COMMISSION_PER_BOTTLE))),
            stock: stockIn,
            minStock,
            status: raw.status === 'hidden' ? 'hidden' : 'active',
            badge: String(raw.badge || ''),
            image: String(raw.image || '').trim() || 'assets/images/products/syn-biota-14.png',
          };
          pkgs.push(item);
          bySku[sku] = item;
          created++;
        }
      }
      settings.categories = cats;
      settings.packages = pkgs;
      await saveSettings(db, settings);
      return jsonResponse({ ok: true, created, updated, skipped, totalProducts: pkgs.length, settings });
    }

    if (path.startsWith('/api/admin/stock/')) {
      const prodId = decodeURIComponent(path.slice('/api/admin/stock/'.length)).trim();
      const settings = await loadSettings(db);
      const found = (settings.packages || []).find((p) => String(p.id) === prodId);
      if (!found) return jsonResponse({ ok: false, error: 'ไม่พบสินค้าที่ต้องการแก้ไขสต็อก' }, 404);
      if ('stock' in payload) found.stock = Math.max(0, parseInt(payload.stock, 10) || 0);
      if ('minStock' in payload) found.minStock = Math.max(0, parseInt(payload.minStock, 10) || 0);
      if (payload.status === 'active' || payload.status === 'hidden') found.status = payload.status;
      await saveSettings(db, settings);
      return jsonResponse({ ok: true, product: found });
    }

    return jsonResponse({ ok: false, error: 'Not found' }, 404);
  }

  // ===== PATCH ROUTES (ALL ADMIN-ONLY) =====
  if (method === 'PATCH') {
    const admin = await getCurrentAdmin(request, db);
    if (!admin) return jsonResponse({ ok: false, error: 'กรุณาเข้าสู่ระบบแอดมินก่อนครับ' }, 401);

    if (path.startsWith('/api/orders/')) {
      const orderId = decodeURIComponent(path.slice('/api/orders/'.length)).trim();
      const action = String(payload.action || '').trim();
      const row = await db.prepare(`SELECT * FROM orders WHERE order_id = ?`).bind(orderId).first();
      if (!row) return jsonResponse({ ok: false, error: 'ไม่พบออเดอร์' }, 404);

      let newOrderStatus = row.order_status;
      let newCommStatus = row.commission_status;
      let newCarrier = row.shipping_carrier || '';
      let newTracking = row.tracking_number || '';
      let newTrackingUrl = row.tracking_url || '';
      let newPayVerified = Number(row.payment_verified || 0);
      let newPayVerifiedAt = row.payment_verified_at || '';
      let newPayoutSlipData = row.payout_slip_data || '';
      let newPayoutSlipName = row.payout_slip_name || '';
      let newPayoutPaidAt = row.payout_paid_at || '';
      let newPayoutNote = row.payout_note || '';
      let newPayoutFailedReason = row.payout_failed_reason || '';

      if (action === 'verify_payment') {
        newPayVerified = 1;
        newPayVerifiedAt = nowIso();
      } else if (action === 'api_recheck_slip') {
        const settingsNow = await loadSettings(db);
        const grossM = String(row.package_name || '').match(/฿([\d,]+)/);
        const grossEst = grossM ? parseInt(grossM[1].replace(/,/g, ''), 10) : Number(row.bottles || 1) * 575;
        const expNet = Math.max(0, grossEst - Number(row.coupon_discount_baht || 0) - Number(row.points_discount_baht || 0));
        const apiRes = await verifySlipWithProvider(settingsNow.payment, expNet, row.slip_qr_payload || '', row.payment_slip_data || '');
        const newApiStatus = apiRes.status || 'not_configured';
        let newRisk = row.slip_risk_level || 'medium';
        if (apiRes.verified) {
          newRisk = 'verified_api';
          newPayVerified = 1;
          newPayVerifiedAt = nowIso();
        } else if (newApiStatus === 'mismatch') {
          newRisk = 'high';
        }
        await db
          .prepare(`UPDATE orders SET slip_api_status = ?, slip_api_detail = ?, slip_risk_level = ?, payment_verified = ?, payment_verified_at = ? WHERE order_id = ?`)
          .bind(newApiStatus, JSON.stringify(apiRes), newRisk, newPayVerified, newPayVerifiedAt, orderId)
          .run();
        return jsonResponse({ ok: true, orderId, apiResult: apiRes, paymentVerified: Boolean(newPayVerified), slipRiskLevel: newRisk });
      } else if (action === 'update_shipping') {
        newCarrier = String(payload.shippingCarrier || '').trim();
        newTracking = String(payload.trackingNumber || '').trim();
        newTrackingUrl = String(payload.trackingUrl || '').trim();
        if (['pending', 'shipped', 'delivered'].includes(payload.orderStatus)) newOrderStatus = payload.orderStatus;
        if (newOrderStatus === 'delivered' && Number(row.referrer_commission_baht || 0) > 0 && row.commission_status !== 'paid') {
          newCommStatus = 'approved';
        }
      } else if (action === 'approve_delivery') {
        newOrderStatus = 'delivered';
        if (Number(row.referrer_commission_baht || 0) > 0 && row.commission_status !== 'paid') newCommStatus = 'approved';
      } else if (action === 'mark_paid') {
        if (Number(row.referrer_commission_baht || 0) > 0) {
          const check = await checkReferrerPayoutEligible(db, row.referral_code);
          if (!check.eligible) return jsonResponse({ ok: false, code: 'PAYOUT_LOCKED_KYC_BANK', error: check.error }, 400);
          newCommStatus = 'paid';
        }
        newOrderStatus = 'delivered';
        const sd = String(payload.payoutSlipData || '').trim();
        if (sd && sd.startsWith('data:image/')) newPayoutSlipData = sd.slice(0, 900000);
        if (payload.payoutSlipName) newPayoutSlipName = String(payload.payoutSlipName).trim().slice(0, 120);
        if ('payoutNote' in payload) newPayoutNote = String(payload.payoutNote || '').trim().slice(0, 300);
        newPayoutPaidAt = nowIso();
        newPayoutFailedReason = '';
      } else if (action === 'mark_payout_failed') {
        if (Number(row.referrer_commission_baht || 0) > 0) newCommStatus = 'failed';
        newPayoutFailedReason = String(payload.payoutFailedReason || 'เลขบัญชีธนาคารไม่ถูกต้อง / โอนไม่สำเร็จ').trim().slice(0, 240);
        newPayoutPaidAt = '';
      } else if (action === 'retry_payout') {
        if (Number(row.referrer_commission_baht || 0) > 0) newCommStatus = 'approved';
        newPayoutFailedReason = '';
      } else if (action === 'cancel_order') {
        newOrderStatus = 'cancelled';
        if (Number(row.referrer_commission_baht || 0) > 0) newCommStatus = 'cancelled';
      } else {
        return jsonResponse({ ok: false, error: 'Unsupported action' }, 400);
      }

      await db
        .prepare(
          `UPDATE orders SET order_status = ?, commission_status = ?, shipping_carrier = ?, tracking_number = ?, tracking_url = ?,
             payment_verified = ?, payment_verified_at = ?, payout_slip_data = ?, payout_slip_name = ?, payout_paid_at = ?,
             payout_note = ?, payout_failed_reason = ?
           WHERE order_id = ?`
        )
        .bind(
          newOrderStatus, newCommStatus, newCarrier, newTracking, newTrackingUrl,
          newPayVerified, newPayVerifiedAt, newPayoutSlipData, newPayoutSlipName, newPayoutPaidAt,
          newPayoutNote, newPayoutFailedReason, orderId
        )
        .run();

      const pointsCredited = newOrderStatus === 'delivered' ? await creditOrderPointsIfNeeded(db, row) : 0;
      return jsonResponse({
        ok: true,
        orderId,
        orderStatus: newOrderStatus,
        commissionStatus: newCommStatus,
        shippingCarrier: newCarrier,
        trackingNumber: newTracking,
        trackingUrl: newTrackingUrl,
        paymentVerified: Boolean(newPayVerified),
        paymentVerifiedAt: newPayVerifiedAt,
        hasPayoutSlip: Boolean(newPayoutSlipData),
        payoutSlipName: newPayoutSlipName,
        payoutPaidAt: newPayoutPaidAt,
        payoutNote: newPayoutNote,
        payoutFailedReason: newPayoutFailedReason,
        pointsCredited,
      });
    }

    if (path.startsWith('/api/admin/members/')) {
      const phoneDigits = normalizePhone(decodeURIComponent(path.slice('/api/admin/members/'.length)));
      const row = await db.prepare(`SELECT * FROM members WHERE phone_digits = ?`).bind(phoneDigits).first();
      if (!row) return jsonResponse({ ok: false, error: 'ไม่พบข้อมูลสมาชิก' }, 404);

      const updates = [];
      const params = [];
      if ('name' in payload) {
        const newName = String(payload.name || '').trim();
        if (!newName) return jsonResponse({ ok: false, error: 'ชื่อสมาชิกต้องไม่เป็นค่าว่าง' }, 400);
        updates.push('name = ?');
        params.push(newName);
        await db.prepare(`UPDATE referrers SET name = ? WHERE code = ?`).bind(newName, row.referral_code).run();
      }
      if ('kycStatus' in payload) {
        if (!['verified', 'pending', 'rejected', 'unverified'].includes(payload.kycStatus)) {
          return jsonResponse({ ok: false, error: 'Invalid KYC status' }, 400);
        }
        updates.push('kyc_status = ?');
        params.push(payload.kycStatus);
      }
      const fieldMap = {
        kycFullName: 'kyc_full_name',
        kycDob: 'kyc_dob',
        bankName: 'bank_name',
        bankAccountName: 'bank_account_name',
        bankAccountNumber: 'bank_account_number',
        promptpay: 'promptpay',
      };
      for (const [jk, col] of Object.entries(fieldMap)) {
        if (jk in payload) {
          updates.push(`${col} = ?`);
          params.push(String(payload[jk] || '').trim());
        }
      }
      let passwordReset = false;
      if ('newPassword' in payload && payload.newPassword != null && payload.newPassword !== '') {
        const newPw = String(payload.newPassword);
        const pwErr = validateAdminPassword(newPw);
        if (pwErr) return jsonResponse({ ok: false, error: pwErr }, 400);
        updates.push('password_hash = ?');
        params.push(await hashPassword(newPw));
        await db.prepare(`DELETE FROM member_sessions WHERE phone_digits = ?`).bind(phoneDigits).run();
        passwordReset = true;
      }
      if (!updates.length) return jsonResponse({ ok: false, error: 'ไม่มีข้อมูลที่ต้องการอัปเดต' }, 400);
      updates.push('updated_at = ?');
      params.push(nowIso(), phoneDigits);
      await db.prepare(`UPDATE members SET ${updates.join(', ')} WHERE phone_digits = ?`).bind(...params).run();
      const updated = await db
        .prepare(
          `SELECT phone_digits, phone_display, name, referral_code, kyc_status, kyc_full_name, kyc_id_masked, kyc_dob, kyc_doc_name, bank_name, bank_account_name, bank_account_number, promptpay, created_at, updated_at
           FROM members WHERE phone_digits = ?`
        )
        .bind(phoneDigits)
        .first();
      return jsonResponse({ ok: true, phoneDigits, passwordReset, member: updated });
    }

    if (path.startsWith('/api/admin/stock/')) {
      const prodId = decodeURIComponent(path.slice('/api/admin/stock/'.length)).trim();
      const settings = await loadSettings(db);
      const found = (settings.packages || []).find((p) => String(p.id) === prodId);
      if (!found) return jsonResponse({ ok: false, error: 'ไม่พบสินค้าที่ต้องการแก้ไขสต็อก' }, 404);
      if ('stock' in payload) found.stock = Math.max(0, parseInt(payload.stock, 10) || 0);
      if ('minStock' in payload) found.minStock = Math.max(0, parseInt(payload.minStock, 10) || 0);
      if (payload.status === 'active' || payload.status === 'hidden') found.status = payload.status;
      await saveSettings(db, settings);
      return jsonResponse({ ok: true, product: found });
    }
  }

  return jsonResponse({ ok: false, error: 'Not found' }, 404);
}
