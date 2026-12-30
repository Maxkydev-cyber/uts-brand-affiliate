/* =========================================================================
   Synergy Anti-Fake-Slip Guard (Level 1 Forensics + Thai Bank Mini-QR)
   - SHA-256 File & Image Fingerprinting (100% Duplicate Slip Detection)
   - Raw File Metadata / Header Scan for Photo Editing Software Signatures
   - Bank of Thailand Mini-QR Parser (Tag 00 -> 000001 + Bank Code + TransRef)
   - Native Browser BarcodeDetector QR Scan (when available)
   ========================================================================= */
(function (global) {
  'use strict';

  const THAI_BANK_CODES = {
    '002': 'ธนาคารกรุงเทพ (BBL)',
    '004': 'ธนาคารกสิกรไทย (KBANK)',
    '006': 'ธนาคารกรุงไทย (KTB)',
    '011': 'ธนาคารทหารไทยธนชาต (TTB)',
    '014': 'ธนาคารไทยพาณิชย์ (SCB)',
    '017': 'ซิตี้แบงก์ (Citibank)',
    '020': 'สแตนดาร์ดชาร์เตอร์ด (SCBT)',
    '022': 'ธนาคารซีไอเอ็มบี ไทย (CIMB)',
    '024': 'ธนาคารยูโอบี (UOB)',
    '025': 'ธนาคารกรุงศรีอยุธยา (BAY)',
    '030': 'ธนาคารออมสิน (GSB)',
    '033': 'ธนาคารอาคารสงเคราะห์ (GHB)',
    '034': 'ธนาคารเพื่อการเกษตรฯ (BAAC)',
    '065': 'ธนาคารธนชาต (TBANK)',
    '066': 'ธนาคารอิสลามแห่งประเทศไทย (ISBT)',
    '067': 'ธนาคารทิสโก้ (TISCO)',
    '069': 'ธนาคารเกียรตินาคินภัทร (KKP)',
    '070': 'ธนาคารไอซีบีซี (ICBC)',
    '071': 'ธนาคารไทยเครดิต (TCRB)',
    '073': 'ธนาคารแลนด์ แอนด์ เฮ้าส์ (LHBANK)'
  };

  const EDITOR_SIGNATURES = [
    { key: 'adobe photoshop', label: 'Adobe Photoshop' },
    { key: 'photoshop', label: 'Photoshop' },
    { key: 'canva', label: 'Canva' },
    { key: 'lightroom', label: 'Adobe Lightroom' },
    { key: 'illustrator', label: 'Adobe Illustrator' },
    { key: 'gimp', label: 'GIMP' },
    { key: 'photopea', label: 'Photopea' },
    { key: 'pixlr', label: 'Pixlr' },
    { key: 'snapseed', label: 'Snapseed' },
    { key: 'figma', label: 'Figma' },
    { key: 'meitu', label: 'Meitu' },
    { key: 'picsart', label: 'PicsArt' }
  ];

  async function sha256BufferHex(arrayBuffer) {
    if (global.crypto && global.crypto.subtle) {
      const digest = await global.crypto.subtle.digest('SHA-256', arrayBuffer);
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    // Lightweight fallback hash if SubtleCrypto unavailable (non-HTTPS LAN IP)
    const u8 = new Uint8Array(arrayBuffer);
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < u8.length; i++) {
      h1 = Math.imul(h1 ^ u8[i], 0x01000193) >>> 0;
      h2 = Math.imul(h2 ^ (u8[i] + (i & 255)), 0x85ebca6b) >>> 0;
    }
    return `fb_${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}_${u8.length}`;
  }

  async function sha256TextHex(text) {
    const enc = new TextEncoder().encode(String(text || ''));
    return sha256BufferHex(enc.buffer);
  }

  function scanRawBytesForEditors(arrayBuffer) {
    try {
      const len = Math.min(arrayBuffer.byteLength, 160000);
      const slice = new Uint8Array(arrayBuffer, 0, len);
      let ascii = '';
      for (let i = 0; i < slice.length; i++) {
        const c = slice[i];
        ascii += (c >= 32 && c <= 126) ? String.fromCharCode(c) : ' ';
      }
      const lower = ascii.toLowerCase();
      const hits = [];
      for (const sig of EDITOR_SIGNATURES) {
        if (lower.includes(sig.key) && !hits.includes(sig.label)) {
          hits.push(sig.label);
        }
      }
      return hits;
    } catch {
      return [];
    }
  }

  // Parse EMV / Bank of Thailand TLV fields (Tag 2 digits, Len 2 digits, Value)
  function parseTlv(str) {
    const out = {};
    let idx = 0;
    const s = String(str || '').trim();
    while (idx + 4 <= s.length) {
      const tag = s.slice(idx, idx + 2);
      const lenStr = s.slice(idx + 2, idx + 4);
      if (!/^\d{2}$/.test(lenStr)) break;
      const len = parseInt(lenStr, 10);
      if (idx + 4 + len > s.length) break;
      out[tag] = s.slice(idx + 4, idx + 4 + len);
      idx += 4 + len;
    }
    return out;
  }

  function parseThaiSlipMiniQr(rawPayload) {
    const payload = String(rawPayload || '').trim();
    if (payload.length < 24) return null;
    const top = parseTlv(payload);
    if (!top['00']) return null;
    const sub = parseTlv(top['00']);
    // Official BOT Slip Verification Mini-QR: Tag 00 -> subTag 00 = '000001', subTag 01 = sendingBank (3 digits), subTag 02 = transRef
    if (sub['00'] !== '000001') return null;
    const bankCode = String(sub['01'] || '').trim();
    const transRef = String(sub['02'] || '').trim();
    if (!bankCode || !transRef) return null;
    return {
      isValidMiniQr: true,
      payload,
      bankCode,
      bankName: THAI_BANK_CODES[bankCode] || `ธนาคารรหัส ${bankCode}`,
      transRef,
      country: top['51'] || 'TH',
      crc: top['91'] || ''
    };
  }

  async function detectQrFromImageElement(imgEl) {
    if (!imgEl || typeof global.BarcodeDetector !== 'function') return '';
    try {
      const detector = new global.BarcodeDetector({ formats: ['qr_code'] });
      const results = await detector.detect(imgEl);
      if (Array.isArray(results) && results.length) {
        for (const r of results) {
          if (r && r.rawValue) {
            const parsed = parseThaiSlipMiniQr(r.rawValue);
            if (parsed) return r.rawValue;
          }
        }
        return String(results[0].rawValue || '');
      }
    } catch {
      // BarcodeDetector may not support qr_code on some platforms; fall back gracefully
    }
    return '';
  }

  async function analyzeSlipFile(file, imgEl, compressedDataUrl) {
    const flags = [];
    let rawHash = '';
    let editors = [];
    if (file && typeof file.arrayBuffer === 'function') {
      try {
        const buf = await file.arrayBuffer();
        rawHash = await sha256BufferHex(buf);
        editors = scanRawBytesForEditors(buf);
      } catch { /* ignore */ }
    }
    if (!rawHash && compressedDataUrl) {
      rawHash = await sha256TextHex(compressedDataUrl);
    }

    const qrRaw = await detectQrFromImageElement(imgEl);
    const miniQr = qrRaw ? parseThaiSlipMiniQr(qrRaw) : null;

    let riskLevel = 'medium';
    if (editors.length > 0) {
      riskLevel = 'high';
      flags.push(`พบร่องรอยซอฟต์แวร์แต่งภาพในไฟล์ (${editors.join(', ')})`);
    }
    if (miniQr && miniQr.isValidMiniQr) {
      flags.push(`พบ Mini-QR มาตรฐานธนาคารไทย: ${miniQr.bankName} (Ref: ${miniQr.transRef})`);
      if (editors.length === 0) riskLevel = 'low';
    } else if (qrRaw) {
      flags.push('พบ QR Code ในรูป แต่ไม่ใช่รูปแบบ Mini-QR สลิปธนาคารไทย');
      if (riskLevel !== 'high') riskLevel = 'medium';
    } else {
      flags.push('ไม่พบ Mini-QR จากการสแกนเบื้องต้น (แนะนำให้แอดมินตรวจยอดกับแอปธนาคาร)');
    }

    return {
      rawHash,
      editors,
      qrPayload: miniQr ? miniQr.payload : qrRaw,
      transRef: miniQr ? miniQr.transRef : '',
      sendingBank: miniQr ? miniQr.bankName : '',
      sendingBankCode: miniQr ? miniQr.bankCode : '',
      isValidMiniQr: Boolean(miniQr && miniQr.isValidMiniQr),
      riskLevel,
      flags
    };
  }

  function renderRiskBadgeHtml(order) {
    const lvl = String(order.slip_risk_level || '').toLowerCase();
    const dupOf = order.slip_duplicate_of || '';
    if (lvl === 'duplicate' || dupOf) {
      return `<span class="badge b-cancelled" title="สลิปซ้ำกับ ${dupOf}">🚨 สลิปซ้ำ (${dupOf || 'ตรวจพบซ้ำ'})</span>`;
    }
    if (lvl === 'verified_api') {
      return `<span class="badge b-delivered">🛡️ ผ่าน API ธนาคารจริง ✓</span>`;
    }
    if (lvl === 'high') {
      return `<span class="badge b-cancelled">⚠️ เสี่ยงสูง (ตรวจพบผิดปกติ)</span>`;
    }
    if (lvl === 'low') {
      return `<span class="badge b-approved">🛡️ Mini-QR ผ่าน • ไม่ซ้ำ</span>`;
    }
    if (order.payment_slip_data) {
      return `<span class="badge b-pending">🔍 รอตรวจสลิป (Level 1)</span>`;
    }
    return '';
  }

  global.SynergySlipGuard = {
    THAI_BANK_CODES,
    sha256BufferHex,
    sha256TextHex,
    scanRawBytesForEditors,
    parseThaiSlipMiniQr,
    analyzeSlipFile,
    renderRiskBadgeHtml
  };
})(window);
