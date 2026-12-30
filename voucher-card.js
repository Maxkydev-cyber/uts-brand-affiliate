/**
 * UTS Brand — Clinical Royal Blue & Gold VIP Gift Voucher Card Generator (HTML5 Canvas 1200x675)
 * Shared by index.html and member.html so every partner gets a personalized,
 * embossed Royal-Navy-and-Gold voucher card ready to download or share into LINE.
 */
window.SynergyVoucherCard = (function () {
  const imageCache = {};

  function loadProductImage(src = 'assets/images/products/syn-biota-14.png') {
    if (imageCache[src]) return Promise.resolve(imageCache[src]);
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        imageCache[src] = img;
        resolve(img);
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  async function renderToCanvas(canvas, opts = {}) {
    if (!canvas) return;
    const owner = String(opts.owner || 'พาร์ทเนอร์ UTS Brand').trim();
    const code = String(opts.code || 'UTS-PARTNER1').trim().toUpperCase();
    const discount = Math.max(0, Number(opts.discountPerBottle ?? 50) || 50);
    const maxDisc = discount * 3;
    const productTitle = String(opts.productTitle || 'UTS Brand 14 สูตรเฉพาะทาง').trim();
    const fdaTag = String(opts.fdaTag || 'มาตรฐาน GHPs • HACCP • อย. ครบทุกสูตร').trim();

    function drawFittedText(ctx, text, x, y, maxW, weight, startSize, family = '"Prompt", "Noto Sans Thai", sans-serif') {
      let sz = startSize;
      ctx.font = `${weight} ${sz}px ${family}`;
      while (sz > 13 && ctx.measureText(text).width > maxW) {
        sz -= 1;
        ctx.font = `${weight} ${sz}px ${family}`;
      }
      ctx.fillText(text, x, y, maxW);
    }

    const W = 1200;
    const H = 675;
    const renderSeq = (canvas._utsRenderSeq || 0) + 1;
    canvas._utsRenderSeq = renderSeq;

    const doRender = (async () => {
      try {
        if (document.fonts && document.fonts.ready) {
          await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]);
        }
      } catch { /* ignore */ }

      const img = await loadProductImage(opts.imageSrc || 'assets/images/products/syn-biota-14.png');

      // Abort if a newer render started while we were awaiting fonts/image
      if (canvas._utsRenderSeq !== renderSeq) return;

      // Only resize if dimensions differ (resizing wipes the canvas; we always repaint the full opaque card right after)
      if (canvas.width !== W) canvas.width = W;
      if (canvas.height !== H) canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Clean Clinical Royal Navy Background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#071535');
    bgGrad.addColorStop(0.5, '#133175');
    bgGrad.addColorStop(1, '#091A42');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle ambient glows
    const glow1 = ctx.createRadialGradient(230, 140, 20, 230, 140, 440);
    glow1.addColorStop(0, 'rgba(147, 197, 253, 0.25)');
    glow1.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, W, H);

    const glow2 = ctx.createRadialGradient(980, 560, 20, 980, 560, 440);
    glow2.addColorStop(0, 'rgba(201, 151, 44, 0.24)');
    glow2.addColorStop(1, 'rgba(201, 151, 44, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, W, H);

    // Subtle diagonal clinical grid lines
    ctx.save();
    ctx.strokeStyle = 'rgba(219, 234, 254, 0.05)';
    ctx.lineWidth = 1;
    for (let i = -H; i < W + H; i += 30) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + H, H);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Outer Voucher Card Frame
    const pad = 28;
    const vx = pad, vy = pad, vw = W - pad * 2, vh = H - pad * 2;
    const cardGrad = ctx.createLinearGradient(vx, vy, vx + vw, vy + vh);
    cardGrad.addColorStop(0, '#0C2152');
    cardGrad.addColorStop(0.55, '#173C8F');
    cardGrad.addColorStop(1, '#0A1D47');

    ctx.save();
    roundRectPath(ctx, vx, vy, vw, vh, 26);
    ctx.fillStyle = cardGrad;
    ctx.fill();

    const goldStroke = ctx.createLinearGradient(vx, vy, vx + vw, vy + vh);
    goldStroke.addColorStop(0, '#FBE6AE');
    goldStroke.addColorStop(0.35, '#C9972C');
    goldStroke.addColorStop(0.65, '#F7DC91');
    goldStroke.addColorStop(1, '#B3831E');
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = goldStroke;
    ctx.stroke();

    roundRectPath(ctx, vx + 14, vy + 14, vw - 28, vh - 28, 18);
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = 'rgba(219, 234, 254, 0.32)';
    ctx.stroke();
    ctx.restore();

    // Perforated Divider
    const splitX = 432;
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = 'rgba(247, 220, 145, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(splitX, vy + 24);
    ctx.lineTo(splitX, vy + vh - 24);
    ctx.stroke();
    ctx.restore();

    // Left Column: UTS Crest + Product Frame + FDA Pill
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#F7DC91';
    ctx.font = '700 16px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText('UTS BRAND • OFFICIAL PARTNER', 230, 88);

    const fx = 76, fy = 132, fw = 308, fh = 324;
    roundRectPath(ctx, fx - 5, fy - 5, fw + 10, fh + 10, 22);
    ctx.fillStyle = goldStroke;
    ctx.fill();

    roundRectPath(ctx, fx, fy, fw, fh, 18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    if (img) {
      ctx.save();
      roundRectPath(ctx, fx + 8, fy + 8, fw - 16, fh - 16, 14);
      ctx.clip();
      const ratio = Math.min((fw - 16) / img.width, (fh - 16) / img.height);
      const dw = img.width * ratio;
      const dh = img.height * ratio;
      ctx.drawImage(img, fx + (fw - dw) / 2, fy + (fh - dh) / 2, dw, dh);
      ctx.restore();
    }

    roundRectPath(ctx, 60, 496, 340, 44, 22);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#EFF6FF';
    drawFittedText(ctx, fdaTag, 230, 524, 316, '600', 15);
    ctx.restore();

    // Right Column
    const rx = 476;
    const rw = W - rx - 72;
    ctx.save();
    roundRectPath(ctx, rx, 72, 415, 40, 20);
    ctx.fillStyle = 'rgba(247, 220, 145, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(247, 220, 145, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#FCE6A6';
    ctx.font = '700 15px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('✦  UTS PRIVILEGE VOUCHER • สิทธิ์ส่วนลดพาร์ทเนอร์  ✦', rx + 18, 98, 380);

    ctx.fillStyle = '#E0EEFF';
    const inviterText = `แนะนำโดย ${owner}`;
    drawFittedText(ctx, inviterText, rx, 160, rw, '600', 25);

    const goldTextGrad = ctx.createLinearGradient(rx, 175, rx, 275);
    goldTextGrad.addColorStop(0, '#FFF8DC');
    goldTextGrad.addColorStop(0.5, '#F5D278');
    goldTextGrad.addColorStop(1, '#C9972C');
    ctx.fillStyle = goldTextGrad;
    drawFittedText(ctx, `ลดเพิ่ม ฿${discount.toLocaleString('th-TH')} / กล่อง`, rx, 240, rw, '800', 58);

    ctx.fillStyle = '#93C5FD';
    drawFittedText(ctx, `${productTitle} • เซต 3 กล่อง ลดสูงสุด ฿${maxDisc.toLocaleString('th-TH')}`, rx, 290, rw, '600', 20);

    // Code Ticket Box
    const boxY = 324, boxH = 128;
    roundRectPath(ctx, rx, boxY, rw, boxH, 18);
    ctx.fillStyle = 'rgba(7, 21, 53, 0.78)';
    ctx.fill();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = '#F5D278';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#BFDBFE';
    drawFittedText(ctx, 'รหัสผู้แนะนำ (รับราคาสมาชิก + ส่วนลดพิเศษอัตโนมัติ)', rx + 24, boxY + 38, rw - 216, '600', 16);

    ctx.fillStyle = '#FFE599';
    drawFittedText(ctx, code, rx + 24, boxY + 96, rw - 216, '800', 44, '"Prompt", monospace');

    roundRectPath(ctx, rx + rw - 178, boxY + 38, 154, 52, 12);
    ctx.fillStyle = goldStroke;
    ctx.fill();
    ctx.fillStyle = '#0A1D47';
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText('ใช้สิทธิ์ทันที →', rx + rw - 101, boxY + 71);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#DBEAFE';
    drawFittedText(ctx, '✓ พัฒนาสูตรโดยทีมเภสัชกร • โรงงานมาตรฐาน GHPs / HACCP', rx, 502, rw, '500', 16);
    drawFittedText(ctx, '✓ บจก. ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป • จำสิทธิ์พาร์ทเนอร์นาน 30 วัน', rx, 532, rw, '500', 16);

    ctx.fillStyle = 'rgba(219, 234, 254, 0.25)';
    ctx.fillRect(rx, 558, rw, 1.5);
    ctx.fillStyle = '#93C5FD';
    drawFittedText(ctx, 'ผลิตภัณฑ์เสริมอาหาร ไม่มีผลในการป้องกันหรือรักษาโรค • สั่งซื้อผ่านลิงก์รับส่วนลดทันที', rx, 592, rw, '500', 14);
    ctx.restore();

    // Ticket Side Notches
    [vx, vx + vw].forEach((nx) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(nx, H / 2, 22, 0, Math.PI * 2);
      ctx.fillStyle = '#071535';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#E5BF69';
      ctx.stroke();
      ctx.restore();
    });
    })();

    canvas._utsRenderPromise = doRender;
    return doRender;
  }

  function isInAppBrowser() {
    const ua = navigator.userAgent || '';
    return /Line\/|LIFF|FBAN|FBAV|Instagram|MicroMessenger|Messenger/i.test(ua);
  }

  function buildExternalBrowserUrl() {
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('openExternalBrowser', '1');
      return u.toString();
    } catch {
      const sep = window.location.href.includes('?') ? '&' : '?';
      return window.location.href + sep + 'openExternalBrowser=1';
    }
  }

  function openInAppSaveModal(dataUrl, code, canvas) {
    let modal = document.getElementById('utsVoucherSaveModal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'utsVoucherSaveModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:310;background:rgba(7,21,53,0.78);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;';

    const safeCode = String(code || 'UTSBRAND').toUpperCase();
    const extUrl = buildExternalBrowserUrl();
    const inLine = /Line\/|LIFF/i.test(navigator.userAgent || '');

    modal.innerHTML = `
      <div style="background:#ffffff;width:100%;max-width:540px;border-radius:22px;overflow:hidden;box-shadow:0 24px 64px rgba(3,10,26,0.48);border:1.5px solid #D9AE4E;font-family:'Prompt','Noto Sans Thai',sans-serif;">
        <div style="background:linear-gradient(135deg,#071535 0%,#14347D 100%);color:#ffffff;padding:14px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
          <strong style="font-size:15px;">🖼️ บันทึกภาพการ์ด VIP (${safeCode})</strong>
          <button type="button" id="utsCloseSaveModal" aria-label="ปิด" style="width:32px;height:32px;border-radius:999px;border:1px solid rgba(255,255,255,0.35);background:rgba(255,255,255,0.12);color:#fff;font-size:20px;line-height:1;cursor:pointer;">×</button>
        </div>
        <div style="padding:16px;text-align:center;">
          <div style="background:#EBF2FF;border:1px solid #BFDBFE;border-radius:14px;padding:10px 12px;margin-bottom:12px;font-size:13px;color:#0C2152;line-height:1.55;text-align:left;">
            <strong>📱 วิธีบันทึกภาพในแอป LINE / โซเชียล:</strong><br/>
            แตะค้างที่รูปการ์ดด้านล่างประมาณ <strong>2 วินาที</strong> แล้วเลือก <strong>"บันทึกรูปภาพ"</strong> หรือ <strong>"ดาวน์โหลดรูปภาพ"</strong>
          </div>
          <img id="utsSaveableImg" src="${dataUrl}" alt="UTS VIP Gift Voucher ${safeCode}" style="width:100%;height:auto;border-radius:14px;border:1px solid #DCE5F4;box-shadow:0 10px 26px rgba(7,21,53,0.16);-webkit-touch-callout:default;user-select:auto;" />
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:14px;">
            <button type="button" id="utsNativeShareImgBtn" style="display:none;width:100%;padding:11px 16px;border-radius:999px;border:none;background:linear-gradient(135deg,#06C755,#05A948);color:#fff;font-family:'Prompt',sans-serif;font-weight:700;font-size:13.5px;cursor:pointer;">
              📤 แชร์ / บันทึกภาพผ่านเมนูเครื่อง
            </button>
            <a href="${extUrl}" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;width:100%;padding:10px 16px;border-radius:999px;border:1.5px solid #D9AE4E;background:#FDF8EB;color:#071535;font-family:'Prompt',sans-serif;font-weight:700;font-size:13px;text-decoration:none;box-sizing:border-box;">
              🌐 ${inLine ? 'เปิดในเบราว์เซอร์หลัก (Chrome / Safari) เพื่อดาวน์โหลดตรง' : 'เปิดลิงก์ในเบราว์เซอร์หลัก'}
            </a>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
    modal.querySelector('#utsCloseSaveModal').addEventListener('click', () => modal.remove());

    // Show native file-share button if supported by the mobile WebView/OS
    if (canvas && navigator.share && navigator.canShare) {
      canvas.toBlob((blob) => {
        if (!blob) return;
        const file = new File([blob], `UTS-VIP-Voucher-${safeCode}.png`, { type: 'image/png' });
        try {
          if (navigator.canShare({ files: [file] })) {
            const shareBtn = modal.querySelector('#utsNativeShareImgBtn');
            if (shareBtn) {
              shareBtn.style.display = 'block';
              shareBtn.addEventListener('click', async () => {
                try {
                  await navigator.share({ title: `UTS VIP Voucher (${safeCode})`, files: [file] });
                } catch { /* ignore cancel */ }
              });
            }
          }
        } catch { /* ignore */ }
      }, 'image/png');
    }
  }

  async function downloadCanvas(canvas, code) {
    if (!canvas) return false;
    try {
      // Always wait for any in-flight render so we NEVER export a blank/white canvas
      if (canvas._utsRenderPromise) {
        try { await canvas._utsRenderPromise; } catch { /* ignore */ }
      }
      const safeCode = String(code || 'UTSBRAND').toUpperCase();
      const dataUrl = canvas.toDataURL('image/png');

      // LINE / Facebook / Instagram In-App Browsers block <a download="data:..."> and show "ดาวน์โหลดรูปไม่ได้"
      if (isInAppBrowser()) {
        openInAppSaveModal(dataUrl, safeCode, canvas);
        return true;
      }

      // Standard browsers (Chrome / Brave / Safari / Edge / Firefox): prefer Blob URL download for high reliability
      if (canvas.toBlob) {
        return await new Promise((resolve) => {
          canvas.toBlob((blob) => {
            if (!blob || blob.size < 2048) {
              openInAppSaveModal(dataUrl, safeCode, canvas);
              resolve(true);
              return;
            }
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = `UTS-VIP-Voucher-${safeCode}.png`;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => a.remove(), 200);
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
            resolve(true);
          }, 'image/png');
        });
      }

      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `UTS-VIP-Voucher-${safeCode}.png`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => a.remove(), 200);
      return true;
    } catch {
      return false;
    }
  }

  async function shareCardToLine(canvas, { code, message, onToast }) {
    if (canvas && canvas._utsRenderPromise) {
      try { await canvas._utsRenderPromise; } catch { /* ignore */ }
    }
    const safeCode = String(code || 'UTSBRAND').toUpperCase();
    let pngBlob = null;
    if (canvas && canvas.toBlob) {
      try {
        pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      } catch { /* ignore */ }
    }

    // 1. Mobile Native Share Sheet (iOS / Android): attaches the exact personalized PNG card + link
    if (pngBlob && navigator.share && navigator.canShare) {
      try {
        const file = new File([pngBlob], `UTS-VIP-Voucher-${safeCode}.png`, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `UTS Brand Privilege Voucher (${safeCode})`,
            text: message,
            files: [file]
          });
          if (onToast) onToast('แชร์การ์ดส่วนลดพาร์ทเนอร์เรียบร้อยแล้ว ✓');
          return true;
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
    }

    // 2. Desktop / LINE URL fallback: copy personalized PNG card to clipboard so user can ⌘V / Ctrl+V directly in LINE chat,
    //    AND open LINE share URL (which now renders the official OG Rich Card preview automatically!)
    let copiedImg = false;
    if (pngBlob && navigator.clipboard && window.ClipboardItem) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        copiedImg = true;
      } catch { /* clipboard image permission optional */ }
    }

    window.open(`https://line.me/R/msg/text/?${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    if (onToast) {
      onToast(
        copiedImg
          ? 'เปิดหน้าแชร์ LINE + คัดลอกภาพการ์ด VIP ลงคลิปบอร์ดแล้ว (กด ⌘V / Ctrl+V วางภาพการ์ดในแชท LINE ได้ทันที) ✓'
          : 'เปิดหน้าแชร์ LINE พร้อมลิงก์การ์ดพรีวิวและรหัสพาร์ทเนอร์แล้วครับ'
      );
    }
    return true;
  }

  return { renderToCanvas, downloadCanvas, shareCardToLine };
})();
