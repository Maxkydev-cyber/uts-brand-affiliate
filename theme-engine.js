/**
 * UTS Brand — Multi-Business Theme & White-Label Brand Engine (V9 Dual-Mode)
 * Default theme: UTS Clean Clinical Royal Blue (matching the official UTS Brand logo)
 * Shared across index.html (Storefront), member.html (Member Portal), and admin.html (Back-Office).
 */
window.SynergyThemeEngine = (function () {
  const CACHE_KEY = 'uts_brand_v9_theme_cache_v1';

  const PRESETS = {
    uts_blue: {
      id: 'uts_blue',
      name: 'UTS Clinical Blue',
      thaiName: 'UTS น้ำเงินคลีน-การแพทย์ (ค่าเริ่มต้นแบรนด์)',
      icon: '💙',
      desc: 'โทนสีน้ำเงินรอยัล-ขาวสะอาดตามโลโก้ UTS Brand ดูน่าเชื่อถือระดับเภสัชกร พร้อมทองและเขียวใบไม้',
      swatches: ['#0B1F4D', '#163B8C', '#2563EB', '#C9972C'],
      vars: {
        '--green-950': '#0B1F4D',
        '--green-900': '#102B6B',
        '--green-800': '#163B8C',
        '--green-700': '#1D4ED8',
        '--green-600': '#2563EB',
        '--green-500': '#3B82F6',
        '--green-100': '#EBF2FF',
        '--green-50': '#F5F8FF',
        '--mint-accent': '#93C5FD',
        '--gold-600': '#B3831E',
        '--gold-500': '#C9972C',
        '--gold-100': '#FCF5E3',
        '--cream': '#F6F9FD',
        '--border': '#DCE6F5',
        '--health-green': '#2B7A4B',
        '--health-green-soft': '#E9F6EE'
      }
    },
    health: {
      id: 'health',
      name: 'Health & Wellness',
      thaiName: 'สุขภาพ อาหารเสริม & ออร์แกนิก',
      icon: '🌿',
      desc: 'โทนเขียวมรกต-ทอง สดชื่น น่าเชื่อถือ เหมาะกับอาหารเสริม สมุนไพร และสุขภาพ',
      swatches: ['#082919', '#197445', '#2fb06a', '#c99738'],
      vars: {
        '--green-950': '#082919',
        '--green-900': '#0d4227',
        '--green-800': '#135a36',
        '--green-700': '#197445',
        '--green-600': '#1f8a52',
        '--green-500': '#2fb06a',
        '--green-100': '#e7f6ed',
        '--green-50': '#f3faf5',
        '--mint-accent': '#7ce6ad',
        '--gold-600': '#b88728',
        '--gold-500': '#c99738',
        '--gold-100': '#fbf3e1',
        '--cream': '#f6f9f6',
        '--border': '#dce8e0',
        '--health-green': '#197445',
        '--health-green-soft': '#e7f6ed'
      }
    },
    beauty: {
      id: 'beauty',
      name: 'Beauty & Skincare',
      thaiName: 'ความงาม สกินแคร์ & คลินิก',
      icon: '🌸',
      desc: 'โทนโรสโกลด์-ชมพูกุหลาบหรูหรา อ่อนโยน เหมาะกับเครื่องสำอาง สกินแคร์ และบิวตี้',
      swatches: ['#4a152b', '#9d2b57', '#d85b86', '#c98a5b'],
      vars: {
        '--green-950': '#4a152b',
        '--green-900': '#6b1e3e',
        '--green-800': '#88264e',
        '--green-700': '#a83362',
        '--green-600': '#bf4274',
        '--green-500': '#d85b86',
        '--green-100': '#fcebf1',
        '--green-50': '#fff5f8',
        '--mint-accent': '#fbc2d5',
        '--gold-600': '#b37448',
        '--gold-500': '#c98a5b',
        '--gold-100': '#fdf3ea',
        '--cream': '#fdf9fa',
        '--border': '#f0dce3',
        '--health-green': '#2B7A4B',
        '--health-green-soft': '#E9F6EE'
      }
    },
    luxury: {
      id: 'luxury',
      name: 'Luxury & Fashion',
      thaiName: 'พรีเมียม น้ำหอม & ไฮเอนด์',
      icon: '🖤',
      desc: 'โทนดำออบซิเดียน-ทองแชมเปญ เรียบหรูระดับห้างสรรพสินค้า',
      swatches: ['#111114', '#26262c', '#c89b3c', '#e6c56f'],
      vars: {
        '--green-950': '#111114',
        '--green-900': '#1c1c21',
        '--green-800': '#2a2a32',
        '--green-700': '#3a3a45',
        '--green-600': '#b8892a',
        '--green-500': '#d4a644',
        '--green-100': '#f5f0e2',
        '--green-50': '#faf8f2',
        '--mint-accent': '#f0d58c',
        '--gold-600': '#a3781f',
        '--gold-500': '#c89b3c',
        '--gold-100': '#f8efd6',
        '--cream': '#f8f7f5',
        '--border': '#e5e0d5',
        '--health-green': '#2B7A4B',
        '--health-green-soft': '#E9F6EE'
      }
    },
    cafe: {
      id: 'cafe',
      name: 'Cafe & Wellness',
      thaiName: 'คาเฟ่ กาแฟ & โภชนาการธรรมชาติ',
      icon: '☕',
      desc: 'โทนเอสเปรสโซ-คาราเมลอุ่นละมุน',
      swatches: ['#361e12', '#6e3b1f', '#b8622a', '#d9984a'],
      vars: {
        '--green-950': '#361e12',
        '--green-900': '#4f2c19',
        '--green-800': '#6e3b1f',
        '--green-700': '#8c4b26',
        '--green-600': '#a6582a',
        '--green-500': '#cc773b',
        '--green-100': '#f9ede2',
        '--green-50': '#fdf6ef',
        '--mint-accent': '#f4c08d',
        '--gold-600': '#b87624',
        '--gold-500': '#d9984a',
        '--gold-100': '#fdf3e2',
        '--cream': '#fcf9f5',
        '--border': '#eadcd0',
        '--health-green': '#2B7A4B',
        '--health-green-soft': '#E9F6EE'
      }
    },
    minimal: {
      id: 'minimal',
      name: 'Minimal Modern',
      thaiName: 'มินิมอล สแกนดิเนเวีย คลีนตา',
      icon: '🤍',
      desc: 'โทนชาร์โคล-สเลตคลีนตา สไตล์มูจิ/มินิมอล',
      swatches: ['#18181b', '#3f3f46', '#52525b', '#a1a1aa'],
      vars: {
        '--green-950': '#18181b',
        '--green-900': '#27272a',
        '--green-800': '#3f3f46',
        '--green-700': '#52525b',
        '--green-600': '#63636e',
        '--green-500': '#71717a',
        '--green-100': '#f0f0f2',
        '--green-50': '#f7f7f8',
        '--mint-accent': '#d4d4d8',
        '--gold-600': '#85642a',
        '--gold-500': '#a8823c',
        '--gold-100': '#f7f2e6',
        '--cream': '#fafafa',
        '--border': '#e4e4e7',
        '--health-green': '#2B7A4B',
        '--health-green-soft': '#E9F6EE'
      }
    }
  };

  const DEFAULT_THEME = {
    themeId: 'uts_blue',
    customPrimaryHex: '',
    brandName: 'UTS Brand',
    brandTagline: 'บริษัท ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป จำกัด • พัฒนาสูตรโดยทีมเภสัชกร',
    brandLogoEmoji: 'UTS',
    brandLogoUrl: 'assets/images/brand/uts-logo.png',
    contactPhone: '02-934-8274',
    contactLine: '@kwd9624f',
    features: {
      affiliate: true,
      loyalty: true,
      excelImport: true
    }
  };

  function hexToRgb(hex) {
    const m = String(hex || '').trim().match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
    if (!m) return null;
    return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  }

  function mixHex(rgb, targetRgb, ratio) {
    const r = Math.round(rgb[0] * (1 - ratio) + targetRgb[0] * ratio);
    const g = Math.round(rgb[1] * (1 - ratio) + targetRgb[1] * ratio);
    const b = Math.round(rgb[2] * (1 - ratio) + targetRgb[2] * ratio);
    return '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('');
  }

  function buildCustomVars(hex, baseVars) {
    const rgb = hexToRgb(hex);
    if (!rgb) return baseVars;
    const black = [8, 12, 16];
    const white = [255, 255, 255];
    return {
      ...baseVars,
      '--green-950': mixHex(rgb, black, 0.72),
      '--green-900': mixHex(rgb, black, 0.52),
      '--green-800': mixHex(rgb, black, 0.32),
      '--green-700': mixHex(rgb, black, 0.14),
      '--green-600': mixHex(rgb, black, 0.04),
      '--green-500': mixHex(rgb, white, 0.16),
      '--green-100': mixHex(rgb, white, 0.88),
      '--green-50': mixHex(rgb, white, 0.94),
      '--mint-accent': mixHex(rgb, white, 0.58),
      '--cream': mixHex(rgb, white, 0.96),
      '--border': mixHex(rgb, white, 0.82)
    };
  }

  function normalizeTheme(raw) {
    const merged = {
      ...DEFAULT_THEME,
      ...(raw && typeof raw === 'object' ? raw : {}),
      features: {
        ...DEFAULT_THEME.features,
        ...(raw && raw.features && typeof raw.features === 'object' ? raw.features : {})
      }
    };
    if (!PRESETS[merged.themeId]) merged.themeId = 'uts_blue';
    return merged;
  }

  function saveCache(themeObj) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(normalizeTheme(themeObj)));
    } catch { /* ignore */ }
  }

  function loadCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) return normalizeTheme(JSON.parse(raw));
    } catch { /* ignore */ }
    return normalizeTheme(DEFAULT_THEME);
  }

  function applyTheme(rawTheme, persistCache = true) {
    const t = normalizeTheme(rawTheme);
    const preset = PRESETS[t.themeId] || PRESETS.uts_blue;
    const vars = t.customPrimaryHex ? buildCustomVars(t.customPrimaryHex, preset.vars) : preset.vars;

    const root = document.documentElement;
    Object.entries(vars).forEach(([k, v]) => root.style.setProperty(k, v));
    root.dataset.themeId = t.themeId;

    if (persistCache) saveCache(t);

    const logoHtml = t.brandLogoUrl
      ? `<img src="${t.brandLogoUrl.replace(/"/g, '&quot;')}" alt="${t.brandName.replace(/"/g, '&quot;')}" style="width:32px;height:32px;border-radius:8px;object-fit:contain;background:#fff;padding:2px;" />`
      : `<span style="font-weight:800;font-size:13px;letter-spacing:0.06em;">${t.brandLogoEmoji || 'UTS'}</span>`;

    const navBrandMark = document.querySelector('.brand-mark');
    const navBrandName = document.querySelector('.brand-title-text');
    if (navBrandMark) navBrandMark.innerHTML = logoHtml;
    if (navBrandName && t.brandName) navBrandName.textContent = t.brandName;

    const memberAvatar = document.querySelector('#memberApp .avatar');
    if (memberAvatar) memberAvatar.innerHTML = logoHtml;
    const authLogo = document.querySelector('#memberAuthGate .auth-logo');
    if (authLogo && t.brandLogoUrl) authLogo.innerHTML = logoHtml;
    const authTitle = document.querySelector('#memberAuthGate h1');
    if (authTitle && t.brandName) authTitle.textContent = `พอร์ทัลสมาชิก & พาร์ทเนอร์ ${t.brandName}`;

    const adminLogo = document.querySelector('#adminHomeBrand .logo-box');
    const adminTitle = document.querySelector('#adminHomeBrand h1');
    if (adminLogo && t.brandLogoUrl) adminLogo.innerHTML = logoHtml;
    if (adminTitle && t.brandName) adminTitle.textContent = `ระบบหลังบ้าน • ${t.brandName}`;

    const f = t.features || DEFAULT_THEME.features;
    const toggleVisible = (sel, show) => {
      document.querySelectorAll(sel).forEach((el) => {
        el.style.display = show ? '' : 'none';
      });
    };

    toggleVisible('#referral, a[href="#referral"], #refVipBanner, #tabCommBtn, #navTabReferrers, #bonusPayoutPanel', f.affiliate !== false);
    toggleVisible('#orderPointsSummary, #tabPointsBtn, #navTabPoints', f.loyalty !== false);
    const pvField = document.getElementById('pointsVoucherInput')?.closest('.field');
    if (pvField) pvField.style.display = f.loyalty !== false ? '' : 'none';
    toggleVisible('#openExcelImportStockBtn, #openExcelImportBtn', f.excelImport !== false);

    return t;
  }

  applyTheme(loadCache(), false);

  return {
    PRESETS,
    DEFAULT_THEME,
    normalizeTheme,
    applyTheme,
    loadCache,
    saveCache
  };
})();
