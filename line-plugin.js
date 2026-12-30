/**
 * UTS Brand — Modular Jigsaw LINE API Plugin Engine (Dual-Mode: Server + Static Demo)
 * Modules (each independently toggleable from Admin -> LINE API Plugin Config):
 *   1. oaChat       — Official Account Deep-Link + Pre-filled Product/Partner Message
 *   2. lineLogin    — LINE Login OAuth 2.0 1-Click Member Auth (+ Sandbox Demo Mode)
 *   3. liff         — LINE Front-end Framework (LIFF) SDK Auto-Init + ShareTargetPicker
 *   4. messagingApi — Server-Side LINE Messaging API Push Alerts (New Order, Slip, Shipped, Commission Paid)
 */
window.UTSLinePlugin = (function () {
  const DEFAULT_CONFIG = {
    enabled: true,
    oaChat: {
      enabled: true,
      oaId: '@kwd9624f',
      prefillTemplate: 'สนใจ {product} ({bundle}) จากหมวด {goal}{refPart} ขอคำแนะนำเพิ่มเติมครับ'
    },
    lineLogin: {
      enabled: true,
      channelId: '',
      channelSecret: '',
      callbackUrl: '',
      demoSandboxWhenNoKey: true
    },
    liff: {
      enabled: false,
      liffId: '',
      autoBindProfile: true
    },
    messagingApi: {
      enabled: false,
      channelAccessToken: '',
      adminTargetId: '',
      notifyNewOrder: true,
      notifySlipUploaded: true,
      notifyShipped: true,
      notifyCommissionPaid: true
    }
  };

  let activeConfig = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  let liffReady = false;

  function normalizeConfig(raw) {
    const r = (raw && typeof raw === 'object') ? raw : {};
    return {
      enabled: r.enabled !== false,
      oaChat: { ...DEFAULT_CONFIG.oaChat, ...(r.oaChat || {}) },
      lineLogin: { ...DEFAULT_CONFIG.lineLogin, ...(r.lineLogin || {}) },
      liff: { ...DEFAULT_CONFIG.liff, ...(r.liff || {}) },
      messagingApi: { ...DEFAULT_CONFIG.messagingApi, ...(r.messagingApi || {}) }
    };
  }

  function getConfig() {
    try {
      if (window.SynergyDemoStore && window.SynergyDemoStore.getSettings) {
        const st = window.SynergyDemoStore.getSettings();
        if (st && st.linePlugin) {
          activeConfig = normalizeConfig(st.linePlugin);
        }
      }
    } catch { /* ignore */ }
    return activeConfig;
  }

  function setConfig(raw) {
    activeConfig = normalizeConfig(raw);
    return activeConfig;
  }

  function isModuleActive(moduleName) {
    const cfg = getConfig();
    if (!cfg.enabled) return false;
    const mod = cfg[moduleName];
    return Boolean(mod && mod.enabled);
  }

  function buildOaDeepLink({ product = 'ผลิตภัณฑ์ UTS Brand', bundle = 'เซต 3 กล่อง', goal = 'ทั้งหมด', refCode = '' } = {}) {
    const cfg = getConfig();
    const oaId = String((cfg.oaChat && cfg.oaChat.oaId) || '@kwd9624f').trim() || '@kwd9624f';
    const tpl = String((cfg.oaChat && cfg.oaChat.prefillTemplate) || DEFAULT_CONFIG.oaChat.prefillTemplate);
    const refPart = refCode ? ` รหัสผู้แนะนำ: ${refCode}` : '';
    const msg = tpl
      .replace(/\{product\}/g, product)
      .replace(/\{bundle\}/g, bundle)
      .replace(/\{goal\}/g, goal)
      .replace(/\{ref\}/g, refCode || '-')
      .replace(/\{refPart\}/g, refPart);
    return `https://line.me/R/oaMessage/${encodeURIComponent(oaId)}/?${encodeURIComponent(msg)}`;
  }

  function buildLineLoginUrl() {
    const cfg = getConfig();
    const ll = cfg.lineLogin || {};
    if (!ll.channelId) return '';
    const redirectUri = ll.callbackUrl || `${window.location.origin}/api/line/callback`;
    const state = 'uts_' + Math.random().toString(36).slice(2, 10);
    try { sessionStorage.setItem('uts_line_oauth_state', state); } catch { /* ignore */ }
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: ll.channelId,
      redirect_uri: redirectUri,
      state,
      scope: 'profile openid'
    });
    return `https://access.line.me/oauth2/v2.1/authorize?${params.toString()}`;
  }

  function initLiffIfEnabled() {
    const cfg = getConfig();
    if (!cfg.enabled || !cfg.liff || !cfg.liff.enabled || !cfg.liff.liffId) return Promise.resolve(false);
    if (liffReady && window.liff) return Promise.resolve(true);

    return new Promise((resolve) => {
      const boot = () => {
        if (!window.liff) return resolve(false);
        window.liff.init({ liffId: cfg.liff.liffId })
          .then(() => { liffReady = true; resolve(true); })
          .catch(() => resolve(false));
      };
      if (window.liff) return boot();
      const s = document.createElement('script');
      s.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
      s.async = true;
      s.onload = boot;
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  }

  function buildNotificationPreview(eventType, sampleData = {}) {
    const now = new Date().toLocaleString('th-TH', { hour12: false });
    if (eventType === 'commission_paid') {
      return {
        header: '💰 โอนค่าคอมมิชชั่น UTS Brand สำเร็จ',
        badge: 'PAYOUT PAID',
        color: '#0C2152',
        lines: [
          `พาร์ทเนอร์: ${sampleData.partner || 'คุณนัท (UTS-4567)'}`,
          `ยอดโอนสุทธิ: ฿${Number(sampleData.amount || 300).toLocaleString('th-TH')}.00`,
          `บัญชีรับเงิน: ${sampleData.bank || 'KBANK • 0982445671'}`,
          `อ้างอิงออเดอร์: ${sampleData.orderId || 'ORD-UTS101'}`,
          `เวลาโอน: ${now}`
        ]
      };
    }
    if (eventType === 'shipped') {
      return {
        header: '🚚 อัปเดตการจัดส่งพัสดุ UTS Brand',
        badge: 'SHIPPED',
        color: '#1C48A6',
        lines: [
          `เลขที่คำสั่งซื้อ: ${sampleData.orderId || 'ORD-UTS104'}`,
          `สินค้า: ${sampleData.product || 'ซินไบโอต้า 14 (เซต 3 กล่อง)'}`,
          `ขนส่ง: ${sampleData.carrier || 'Flash Express'}`,
          `เลขพัสดุ: ${sampleData.tracking || 'TH0199887766Z'}`,
          `เวลาอัปเดต: ${now}`
        ]
      };
    }
    return {
      header: '🛒 แจ้งเตือนคำสั่งซื้อใหม่ • UTS Brand',
      badge: 'NEW ORDER',
      color: '#071535',
      lines: [
        `เลขที่คำสั่งซื้อ: ${sampleData.orderId || 'ORD-UTS111'}`,
        `สินค้า: ${sampleData.product || 'ลูทีนคอมเพล็ก พลัส • เซต 3 กล่อง'}`,
        `ยอดชำระสุทธิ: ฿${Number(sampleData.amount || 1500).toLocaleString('th-TH')}.00`,
        `ผู้แนะนำ (Affiliate): ${sampleData.ref || 'UTS-4567 (คุณนัท)'}`,
        `เวลาสั่งซื้อ: ${now}`
      ]
    };
  }

  function getStatusSummary(rawCfg) {
    const c = normalizeConfig(rawCfg || getConfig());
    if (!c.enabled) return { connectedCount: 0, totalModules: 4, label: 'ปิดใช้งานปลั๊กอิน', liveApiReady: false };
    const mods = [c.oaChat.enabled, c.lineLogin.enabled, c.liff.enabled, c.messagingApi.enabled];
    const connectedCount = mods.filter(Boolean).length;
    const liveApiReady = Boolean(
      (c.messagingApi.enabled && c.messagingApi.channelAccessToken && c.messagingApi.adminTargetId) ||
      (c.lineLogin.enabled && c.lineLogin.channelId) ||
      (c.liff.enabled && c.liff.liffId)
    );
    return {
      connectedCount,
      totalModules: 4,
      liveApiReady,
      label: liveApiReady ? `เชื่อมต่อ LINE API (${connectedCount}/4)` : `เปิดใช้งาน ${connectedCount}/4 โมดูล`
    };
  }

  return {
    DEFAULT_CONFIG,
    normalizeConfig,
    getConfig,
    setConfig,
    isModuleActive,
    buildOaDeepLink,
    buildLineLoginUrl,
    initLiffIfEnabled,
    buildNotificationPreview,
    getStatusSummary
  };
})();
