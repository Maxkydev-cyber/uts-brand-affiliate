/* =========================================================================
   Synergy PromptPay EMVCo QR Engine (100% Pure JS — Zero External API)
   - Official Bank of Thailand PromptPay EMVCo Payload + CRC16-CCITT (0x1021)
   - Full ISO/IEC 18004 QR Code Matrix Encoder (Byte Mode, EC Level M, V1-V10)
   - Renders High-DPI Scannable QR Card to <canvas> + Download PNG
   ========================================================================= */
(function (global) {
  'use strict';

  // --- 1. PromptPay EMVCo Payload Builder ---
  function tlv(tag, value) {
    const v = String(value ?? '');
    const len = String(v.length).padStart(2, '0');
    return `${tag}${len}${v}`;
  }

  function crc16Ccitt(str) {
    let crc = 0xffff;
    for (let i = 0; i < str.length; i++) {
      crc ^= (str.charCodeAt(i) & 0xff) << 8;
      for (let b = 0; b < 8; b++) {
        crc = (crc & 0x8000) ? (((crc << 1) ^ 0x1021) & 0xffff) : ((crc << 1) & 0xffff);
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  function sanitizePromptPayTarget(raw) {
    const digits = String(raw || '').replace(/\D+/g, '');
    if (!digits) return null;
    if (digits.length === 15) {
      return { subTag: '03', value: digits, kind: 'ewallet', display: digits };
    }
    if (digits.length === 13) {
      return { subTag: '02', value: digits, kind: 'taxid', display: digits };
    }
    if (digits.length === 10 && digits.startsWith('0')) {
      return { subTag: '01', value: '0066' + digits.slice(1), kind: 'mobile', display: digits };
    }
    if (digits.length === 11 && digits.startsWith('66')) {
      return { subTag: '01', value: '00' + digits, kind: 'mobile', display: '0' + digits.slice(2) };
    }
    if (digits.length >= 9) {
      return { subTag: '01', value: '0066' + digits.replace(/^0+/, ''), kind: 'mobile', display: digits };
    }
    return null;
  }

  function buildPromptPayPayload(targetRaw, amountBaht) {
    const target = sanitizePromptPayTarget(targetRaw);
    if (!target) return '';
    const amt = Number(amountBaht);
    const hasAmt = Number.isFinite(amt) && amt > 0;

    const merchantInfo = tlv('00', 'A000000677010111') + tlv(target.subTag, target.value);
    const parts = [
      tlv('00', '01'),                         // Payload Format Indicator
      tlv('01', hasAmt ? '12' : '11'),         // 12 = Dynamic (with amount), 11 = Static
      tlv('29', merchantInfo),                 // PromptPay Merchant Account Info
      tlv('53', '764'),                        // Currency: THB (ISO 4217 = 764)
      hasAmt ? tlv('54', amt.toFixed(2)) : '', // Transaction Amount
      tlv('58', 'TH'),                         // Country Code: Thailand
      '6304'                                   // CRC Tag + Length placeholder
    ];
    const body = parts.join('');
    return body + crc16Ccitt(body);
  }

  // --- 2. Pure-JS ISO/IEC 18004 QR Code Encoder (Byte Mode, EC Level M, V1..V10) ---
  // GF(256) with primitive polynomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const rem = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1];
      rem[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  // EC Level M specs for Versions 1..10: [totalCodewords, ecPerBlock, [[numBlocks, dataCwPerBlock], ...], alignmentCoords]
  const QR_SPECS_M = [
    null,
    { total: 26,  ec: 10, blocks: [[1, 16]],          align: [] },
    { total: 44,  ec: 16, blocks: [[1, 28]],          align: [6, 18] },
    { total: 70,  ec: 26, blocks: [[1, 44]],          align: [6, 22] },
    { total: 100, ec: 18, blocks: [[2, 32]],          align: [6, 26] },
    { total: 134, ec: 24, blocks: [[2, 43]],          align: [6, 30] },
    { total: 172, ec: 16, blocks: [[4, 27]],          align: [6, 34] },
    { total: 196, ec: 18, blocks: [[4, 31]],          align: [6, 22, 38] },
    { total: 242, ec: 22, blocks: [[2, 38], [2, 39]], align: [6, 24, 42] },
    { total: 292, ec: 22, blocks: [[3, 36], [2, 37]], align: [6, 26, 46] },
    { total: 346, ec: 26, blocks: [[4, 43], [1, 44]], align: [6, 28, 50] }
  ];

  // Version info bits for V7..V10 (18 bits, Golay(18,6))
  const VERSION_INFO_BITS = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3
  };

  function encodeQrMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || ''));
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const spec = QR_SPECS_M[v];
      const capDataCw = spec.blocks.reduce((s, [n, d]) => s + n * d, 0);
      const countBits = v <= 9 ? 8 : 16;
      const neededBits = 4 + countBits + bytes.length * 8;
      if (neededBits <= capDataCw * 8) {
        version = v;
        break;
      }
    }
    if (!version) throw new Error('Payload too long for QR V1-V10');

    const spec = QR_SPECS_M[version];
    const capDataCw = spec.blocks.reduce((s, [n, d]) => s + n * d, 0);
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    // Byte mode indicator = 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    // Terminator + byte alignment + pad codewords
    const maxDataBits = capDataCw * 8;
    const termLen = Math.min(4, maxDataBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (bits.length < maxDataBits) {
      pushBits(padBytes[padIdx % 2], 8);
      padIdx++;
    }

    const dataCw = new Uint8Array(capDataCw);
    for (let i = 0; i < capDataCw; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      dataCw[i] = b;
    }

    // Split into RS blocks & interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const [numBlocks, dataLen] of spec.blocks) {
      for (let i = 0; i < numBlocks; i++) {
        const blk = dataCw.slice(offset, offset + dataLen);
        offset += dataLen;
        dataBlocks.push(blk);
        ecBlocks.push(rsComputeRemainder(blk, spec.ec));
      }
    }

    const finalCw = [];
    const maxBlkLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxBlkLen; i++) {
      for (const b of dataBlocks) if (i < b.length) finalCw.push(b[i]);
    }
    for (let i = 0; i < spec.ec; i++) {
      for (const e of ecBlocks) finalCw.push(e[i]);
    }

    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size)); // 0=white, 1=black
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        modules[r][c] = dark ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    // Finder patterns + separators
    const drawFinder = (tr, tc) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = tr + dr, c = tc + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const dark =
            (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) ||
            (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6)) ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4);
          setFunc(r, c, dark);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const coords = spec.align;
    for (let i = 0; i < coords.length; i++) {
      for (let j = 0; j < coords.length; j++) {
        const cr = coords[i], cc = coords[j];
        if (
          (cr === 6 && cc === 6) ||
          (cr === 6 && cc === size - 7) ||
          (cr === size - 7 && cc === 6)
        ) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(cr + dr, cc + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Dark module + reserve format areas
    setFunc(size - 8, 8, true);
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      if (i < 7) isFunc[size - 1 - i][8] = 1;
    }

    // Version info for V7..V10
    if (version >= 7 && VERSION_INFO_BITS[version]) {
      const vbits = VERSION_INFO_BITS[version];
      for (let i = 0; i < 18; i++) {
        const bit = ((vbits >>> i) & 1) === 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Place data bits in zigzag
    const bitStream = [];
    for (const cw of finalCw) {
      for (let b = 7; b >= 0; b--) bitStream.push((cw >>> b) & 1);
    }
    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? (size - 1 - step) : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (!isFunc[r][c]) {
            modules[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }

    // Apply best mask (0..7)
    const maskFn = [
      (r, c) => (r + c) % 2 === 0,
      (r, c) => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0,
      (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
      (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
      (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
      (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
    ];

    function computeFormatBits(maskIdx) {
      // EC Level M = 00
      const data = (0b00 << 3) | maskIdx;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      return ((data << 10) | rem) ^ 0x5412;
    }

    function applyFormat(mat, maskIdx) {
      const fmt = computeFormatBits(maskIdx);
      for (let i = 0; i <= 5; i++) mat[8][i] = (fmt >>> (14 - i)) & 1;
      mat[8][7] = (fmt >>> 8) & 1;
      mat[8][8] = (fmt >>> 7) & 1;
      mat[7][8] = (fmt >>> 6) & 1;
      for (let i = 9; i < 15; i++) mat[14 - i][8] = (fmt >>> (14 - i)) & 1;

      for (let i = 0; i < 8; i++) mat[8][size - 1 - i] = (fmt >>> i) & 1;
      for (let i = 0; i < 7; i++) mat[size - 1 - i][8] = (fmt >>> (14 - i)) & 1;
      mat[size - 8][8] = 1;
    }

    function penaltyScore(mat) {
      let score = 0;
      for (let r = 0; r < size; r++) {
        let runColor = mat[r][0], runLen = 1;
        for (let c = 1; c < size; c++) {
          if (mat[r][c] === runColor) {
            runLen++;
            if (runLen === 5) score += 3;
            else if (runLen > 5) score += 1;
          } else { runColor = mat[r][c]; runLen = 1; }
        }
      }
      for (let c = 0; c < size; c++) {
        let runColor = mat[0][c], runLen = 1;
        for (let r = 1; r < size; r++) {
          if (mat[r][c] === runColor) {
            runLen++;
            if (runLen === 5) score += 3;
            else if (runLen > 5) score += 1;
          } else { runColor = mat[r][c]; runLen = 1; }
        }
      }
      for (let r = 0; r < size - 1; r++) {
        for (let c = 0; c < size - 1; c++) {
          const v = mat[r][c];
          if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) score += 3;
        }
      }
      let darkCount = 0;
      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) darkCount += mat[r][c];
      const pct = Math.abs((darkCount * 100) / (size * size) - 50);
      score += Math.floor(pct / 5) * 10;
      return score;
    }

    let bestMat = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const candidate = modules.map((row) => Int8Array.from(row));
      const fn = maskFn[m];
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && fn(r, c)) candidate[r][c] ^= 1;
        }
      }
      applyFormat(candidate, m);
      const sc = penaltyScore(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        bestMat = candidate;
      }
    }

    return { size, version, matrix: bestMat };
  }

  // --- 3. Render Styled Thai PromptPay QR Card to <canvas> ---
  function renderPromptPayCard(canvas, opts) {
    if (!canvas) return null;
    const {
      promptpayId = '',
      amount = 0,
      accountName = '',
      bankName = '',
      customQrImage = ''
    } = opts || {};

    const ctx = canvas.getContext('2d');
    const W = 420;
    const H = 500;
    canvas.width = W;
    canvas.height = H;

    // White rounded card background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // Official Thai QR Payment Navy Header Bar
    ctx.fillStyle = '#113566';
    ctx.fillRect(0, 0, W, 68);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('THAI QR PAYMENT', W / 2, 32);
    ctx.fillStyle = '#a7d7ff';
    ctx.font = '600 13px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText('พร้อมเพย์ • PromptPay (สแกนได้ทุกแอปธนาคาร)', W / 2, 54);

    const drawFooter = () => {
      const amtNum = Number(amount) || 0;
      ctx.fillStyle = '#0d4227';
      ctx.font = '700 22px "Prompt", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        amtNum > 0
          ? `ยอดโอนสุทธิ ฿${amtNum.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
          : 'สแกน QR เพื่อระบุยอดโอน',
        W / 2,
        430
      );

      ctx.fillStyle = '#2e4a3b';
      ctx.font = '600 13px "Noto Sans Thai", sans-serif';
      ctx.fillText(String(accountName || bankName || 'บัญชีร้านค้า').slice(0, 38), W / 2, 456);

      ctx.fillStyle = '#607a6c';
      ctx.font = '500 12px "Prompt", monospace';
      const cleanId = String(promptpayId || '').replace(/\D+/g, '');
      ctx.fillText(cleanId ? `PromptPay ID: ${cleanId}` : 'Custom Merchant QR', W / 2, 478);
    };

    if (customQrImage && /^data:image\//.test(customQrImage)) {
      const img = new Image();
      img.onload = () => {
        const box = 300;
        const x = (W - box) / 2;
        const y = 92;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x - 8, y - 8, box + 16, box + 16);
        ctx.drawImage(img, x, y, box, box);
        drawFooter();
      };
      img.src = customQrImage;
      drawFooter();
      return { payload: '', mode: 'custom_image' };
    }

    const payload = buildPromptPayPayload(promptpayId, amount);
    if (!payload) {
      ctx.fillStyle = '#f3f7f4';
      ctx.fillRect(60, 100, 300, 300);
      ctx.fillStyle = '#64748b';
      ctx.font = '600 15px "Prompt", "Noto Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ยังไม่ได้ตั้งค่า PromptPay ID', W / 2, 245);
      ctx.font = '400 13px "Noto Sans Thai", sans-serif';
      ctx.fillText('กรุณาตั้งค่าที่เมนูหลังบ้าน 💳 ชำระเงิน', W / 2, 272);
      drawFooter();
      return { payload: '', mode: 'unconfigured' };
    }

    const qr = encodeQrMatrix(payload);
    const quiet = 4;
    const totalModules = qr.size + quiet * 2;
    const qrPx = 308;
    const cell = qrPx / totalModules;
    const startX = (W - qrPx) / 2;
    const startY = 86;

    // Clean quiet-zone white box with subtle border
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(startX - 4, startY - 4, qrPx + 8, qrPx + 8);
    ctx.strokeStyle = '#dbe7df';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(startX - 4, startY - 4, qrPx + 8, qrPx + 8);

    ctx.fillStyle = '#0c1f17';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.matrix[r][c]) {
          ctx.fillRect(
            Math.floor(startX + (c + quiet) * cell),
            Math.floor(startY + (r + quiet) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }

    drawFooter();
    return { payload, version: qr.version, size: qr.size, mode: 'emvco' };
  }

  global.SynergyPromptPay = {
    buildPromptPayPayload,
    crc16Ccitt,
    encodeQrMatrix,
    renderPromptPayCard,
    sanitizePromptPayTarget
  };
})(window);
