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
    const productTitle = String(opts.productTitle || 'UTS Brand 14 สูตรเฉพาะทาง • พัฒนาโดยทีมเภสัชกร').trim();
    const fdaTag = String(opts.fdaTag || 'มาตรฐาน GHPs • HACCP • อย. ครบทุกสูตร').trim();

    const W = 1200;
    const H = 675;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]);
      }
    } catch { /* ignore */ }

    const img = await loadProductImage(opts.imageSrc || 'assets/images/products/syn-biota-14.png');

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
    ctx.font = '600 15px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText(fdaTag, 230, 524);
    ctx.restore();

    // Right Column
    const rx = 476;
    const rw = W - rx - 66;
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
    ctx.fillText('✦  UTS PRIVILEGE VOUCHER • สิทธิ์ส่วนลดพาร์ทเนอร์  ✦', rx + 18, 98);

    ctx.fillStyle = '#E0EEFF';
    ctx.font = '600 25px "Prompt", "Noto Sans Thai", sans-serif';
    const inviterText = `แนะนำโดย ${owner}`;
    ctx.fillText(inviterText.length > 34 ? `${inviterText.slice(0, 33)}…` : inviterText, rx, 160);

    const goldTextGrad = ctx.createLinearGradient(rx, 175, rx, 275);
    goldTextGrad.addColorStop(0, '#FFF8DC');
    goldTextGrad.addColorStop(0.5, '#F5D278');
    goldTextGrad.addColorStop(1, '#C9972C');
    ctx.fillStyle = goldTextGrad;
    ctx.font = '800 58px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText(`ลดเพิ่ม ฿${discount.toLocaleString('th-TH')} / กล่อง`, rx, 240);

    ctx.fillStyle = '#93C5FD';
    ctx.font = '600 20px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText(`${productTitle} • เซต 3 กล่อง ลดสูงสุด ฿${maxDisc.toLocaleString('th-TH')}`, rx, 290);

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
    ctx.font = '600 16px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText('รหัสผู้แนะนำ (รับราคาสมาชิก + ส่วนลดพิเศษอัตโนมัติ)', rx + 24, boxY + 38);

    ctx.fillStyle = '#FFE599';
    ctx.font = '800 44px "Prompt", monospace';
    ctx.fillText(code, rx + 24, boxY + 96);

    roundRectPath(ctx, rx + rw - 178, boxY + 38, 154, 52, 12);
    ctx.fillStyle = goldStroke;
    ctx.fill();
    ctx.fillStyle = '#0A1D47';
    ctx.textAlign = 'center';
    ctx.font = '800 18px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText('ใช้สิทธิ์ทันที →', rx + rw - 101, boxY + 71);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#DBEAFE';
    ctx.font = '500 16px "Noto Sans Thai", sans-serif';
    ctx.fillText('✓ พัฒนาสูตรโดยทีมเภสัชกร • โรงงานมาตรฐาน GHPs / HACCP', rx, 502);
    ctx.fillText('✓ บจก. ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป • จำสิทธิ์พาร์ทเนอร์นาน 30 วัน', rx, 532);

    ctx.fillStyle = 'rgba(219, 234, 254, 0.25)';
    ctx.fillRect(rx, 558, rw, 1.5);
    ctx.fillStyle = '#93C5FD';
    ctx.font = '500 14px "Prompt", "Noto Sans Thai", sans-serif';
    ctx.fillText('ผลิตภัณฑ์เสริมอาหาร ไม่มีผลในการป้องกันหรือรักษาโรค • สั่งซื้อผ่านลิงก์รับส่วนลดทันที', rx, 592);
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
  }

  function downloadCanvas(canvas, code) {
    if (!canvas) return false;
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `UTS-VIP-Voucher-${String(code || 'UTSBRAND').toUpperCase()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return true;
    } catch {
      return false;
    }
  }

  async function shareCardToLine(canvas, { code, message, onToast }) {
    if (canvas && navigator.share && navigator.canShare) {
      try {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob) {
          const file = new File([blob], `UTS-VIP-Voucher-${String(code || 'UTSBRAND').toUpperCase()}.png`, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: `UTS Brand Privilege Voucher (${code})`,
              text: message,
              files: [file]
            });
            if (onToast) onToast('แชร์การ์ดส่วนลดพาร์ทเนอร์เรียบร้อยแล้ว ✓');
            return true;
          }
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
      }
    }
    window.open(`https://line.me/R/msg/text/?${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    if (onToast) onToast('เปิดหน้าแชร์ LINE พร้อมข้อความและลิงก์พาร์ทเนอร์แล้วครับ');
    return true;
  }

  return { renderToCanvas, downloadCanvas, shareCardToLine };
})();
