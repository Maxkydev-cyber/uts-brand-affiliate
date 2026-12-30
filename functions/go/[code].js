import { ensureSchema, nowIso } from '../_lib/db.js';

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Dynamic LINE / Social Open Graph Partner Link Route: /go/<PARTNER_CODE>
 * - For LINE / Facebook / Twitter crawlers: serves personalized og:title with the partner's exact name & code
 *   + the official 1200x630 UTS VIP Privilege Voucher card image.
 * - For real visitors: records click into Cloudflare D1 and redirects smoothly to /index.html?ref=<CODE>&by=<NAME>.
 */
export async function onRequestGet(context) {
  const { request, env, params } = context;
  const code = decodeURIComponent(String(params.code || '')).trim().toUpperCase();
  const url = new URL(request.url);
  const origin = url.origin;
  const goal = url.searchParams.get('goal') || '';

  let partnerName = url.searchParams.get('by') || '';
  if (env && env.DB && code) {
    try {
      await ensureSchema(env.DB);
      const ref = await env.DB.prepare(`SELECT name FROM referrers WHERE code = ?`).bind(code).first();
      if (ref && ref.name) partnerName = ref.name;
      else {
        const mem = await env.DB.prepare(`SELECT name FROM members WHERE referral_code = ?`).bind(code).first();
        if (mem && mem.name) partnerName = mem.name;
      }
      const ua = request.headers.get('User-Agent') || '';
      const isBot = /line|facebookexternalhit|twitterbot|slackbot|discordbot|telegrambot|whatsapp/i.test(ua);
      if (!isBot) {
        context.waitUntil(
          env.DB.prepare(`INSERT INTO clicks (referral_code, referrer_name, source, created_at) VALUES (?, ?, 'go-link', ?)`)
            .bind(code, partnerName || code, nowIso())
            .run()
        );
      }
    } catch { /* fallback cleanly */ }
  }

  const dest = new URL('/index.html', origin);
  if (goal) dest.searchParams.set('goal', goal);
  if (code) dest.searchParams.set('ref', code);
  if (partnerName) dest.searchParams.set('by', partnerName);

  const safeTitle = partnerName
    ? `✦ สิทธิ์ส่วนลดพิเศษ UTS Brand จาก ${partnerName} (รหัส ${code}) — ลดเพิ่ม ฿50/กล่อง`
    : `✦ UTS Brand VIP Privilege Voucher (${code}) — รับส่วนลดพิเศษ ฿50/กล่อง (สูงสุด ฿150)`;
  const safeDesc = `กดลิงก์เพื่อรับราคาสมาชิก + ส่วนลดพาร์ทเนอร์อัตโนมัติ (รหัส ${code}) สำหรับผลิตภัณฑ์เสริมอาหาร UTS Brand 14 สูตรเฉพาะทาง มาตรฐาน GHPs/HACCP อย. ครบทุกสูตร`;
  const ogImg = `${origin}/assets/images/brand/og-uts-vip-card.png`;

  const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(safeTitle)}</title>
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="UTS Brand Official Affiliate Store" />
  <meta property="og:locale" content="th_TH" />
  <meta property="og:url" content="${escapeHtml(url.toString())}" />
  <meta property="og:title" content="${escapeHtml(safeTitle)}" />
  <meta property="og:description" content="${escapeHtml(safeDesc)}" />
  <meta property="og:image" content="${escapeHtml(ogImg)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(safeTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(safeDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImg)}" />
  <meta http-equiv="refresh" content="0;url=${escapeHtml(dest.toString())}" />
  <script>window.location.replace(${JSON.stringify(dest.toString())});</script>
</head>
<body style="font-family:sans-serif;background:#071535;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;">
  <div>
    <p style="font-size:18px;color:#F7DC91;font-weight:700;">กำลังเปิดสิทธิ์ส่วนลดพาร์ทเนอร์ ${escapeHtml(code)}...</p>
    <p><a href="${escapeHtml(dest.toString())}" style="color:#93C5FD;">คลิกที่นี่หากหน้าเว็บไม่เปลี่ยนอัตโนมัติ</a></p>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
