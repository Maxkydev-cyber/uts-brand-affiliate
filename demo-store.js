/**
 * Static Demo Mode Store (localStorage fallback when no Python/SQLite backend is running).
 * Keeps the Sales Page + Referral Engine + Admin Report Dashboard + CSV Export 100% interactive
 * on free static hosts (Netlify Drop, GitHub Pages, Vercel, Firebase Hosting).
 */
window.SynergyDemoStore = (function () {
  const KEY = 'uts_brand_static_db_v10';
  const SETTINGS_KEY = 'uts_brand_settings_v10';
  const POINTS_PER_BAHT = 20; // มาตรฐาน 20 แต้ม = 1 บาท (รองรับแลกพอยต์พาร์ตเนอร์ในอนาคต)
  const STAMP_UNIT_POINTS = 100; // 1 แสตมป์ = 100 แต้ม (10 แสตมป์ = 1,000 แต้ม = คูปอง ฿50)
  const STAMP_TARGET = 10;
  const AUTH_SESSION_KEY = 'uts_brand_admin_auth_v1';
  const MEMBER_SESSION_KEY = 'uts_brand_member_auth_v1';
  const ADMIN_SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes Admin idle timeout
  const MEMBER_SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours Member session timeout
  const AUTH_SALT = 'synergy-pabop-2026';
  const ADMIN_USER = 'admin';
  const ADMIN_HASH = 'ed5d72c1959ccb2a606f1f6791e5ed88e2f444ef47a7069c1cdabb953d891d92';
  const DEMO_MEMBER_HASH = 'c129a1e223c5149850b8cb31ed1440a10daf0a97bff03a7ffcca93b898b56cf3';

  function maskIdCard(raw) {
    const d = String(raw || '').replace(/\D+/g, '');
    if (d.length < 4) return '';
    return `X-XXXX-XXXXX-${d.slice(-4, -2)}-${d.slice(-2)}`;
  }

  function maskFriendName(name) {
    const parts = String(name || '').trim().split(/\s+/);
    if (parts.length <= 1) return parts[0] || 'ลูกค้า';
    return `${parts[0]} ${parts[1].slice(0, 1)}***`;
  }

  async function sha256Hex(text) {
    const data = new TextEncoder().encode(text);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  function setMemberSession(digits) {
    try {
      sessionStorage.setItem(MEMBER_SESSION_KEY, JSON.stringify({
        phoneDigits: digits,
        expiresAt: Date.now() + MEMBER_SESSION_TTL_MS
      }));
    } catch { /* ignore */ }
  }

  function getMemberSessionDigits() {
    try {
      const raw = sessionStorage.getItem(MEMBER_SESSION_KEY);
      if (!raw) return null;
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.phoneDigits) return null;
        if (parsed.expiresAt && Date.now() > Number(parsed.expiresAt)) {
          sessionStorage.removeItem(MEMBER_SESSION_KEY);
          return null;
        }
        // Sliding expiration on activity
        setMemberSession(parsed.phoneDigits);
        return parsed.phoneDigits;
      }
      // Backward compatibility for plain phoneDigits string
      setMemberSession(raw);
      return raw;
    } catch { /* ignore */ }
    return null;
  }

  async function login(username, password) {
    const u = String(username || '').trim();
    const p = String(password || '');
    if (u !== ADMIN_USER) return { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
    const hash = await sha256Hex(`${AUTH_SALT}:${p}`);
    if (hash !== ADMIN_HASH) return { ok: false, error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' };
    try {
      const now = Date.now();
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
        username: u,
        loggedInAt: now,
        expiresAt: now + ADMIN_SESSION_TTL_MS
      }));
    } catch { /* ignore */ }
    return { ok: true, authenticated: true, username: u, sessionTimeoutMinutes: 30 };
  }

  function logout() {
    try { sessionStorage.removeItem(AUTH_SESSION_KEY); } catch { /* ignore */ }
    return { ok: true, authenticated: false };
  }

  function getAuth() {
    try {
      const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.username === ADMIN_USER) {
          if (parsed.expiresAt && Date.now() > Number(parsed.expiresAt)) {
            sessionStorage.removeItem(AUTH_SESSION_KEY);
            return { ok: true, authenticated: false, username: null, expired: true };
          }
          // Sliding expiration on active check
          parsed.expiresAt = Date.now() + ADMIN_SESSION_TTL_MS;
          sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(parsed));
          return { ok: true, authenticated: true, username: parsed.username, sessionTimeoutMinutes: 30 };
        }
      }
    } catch { /* ignore */ }
    return { ok: true, authenticated: false, username: null };
  }
  const DEFAULT_SETTINGS = {
    "storeId": "uts-brand",
    "productName": "UTS Brand — Official Health & Wellness",
    "productSubtitle": "ผลิตภัณฑ์เสริมอาหารพัฒนาสูตรโดยทีมเภสัชกร มาตรฐานโรงงาน GHPs / HACCP",
    "topBarNote": "บริษัท ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป จำกัด • มาตรฐาน GHPs / HACCP • เลข อย. ครบทุก 14 สูตร",
    "discountPerBottle": 50,
    "commissionPerBottle": 100,
    "theme": {
        "themeId": "uts_blue",
        "customPrimaryHex": "",
        "brandName": "UTS Brand",
        "brandTagline": "บริษัท ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป จำกัด",
        "brandLogoEmoji": "UTS",
        "brandLogoUrl": "assets/images/brand/uts-logo.png",
        "contactPhone": "02-934-8274",
        "contactLine": "@kwd9624f",
        "features": {
            "affiliate": true,
            "loyalty": true,
            "excelImport": true
        }
    },
    "payment": {
        "enableCod": true,
        "enableTransfer": true,
        "bankName": "ธนาคารกสิกรไทย (KBANK)",
        "bankAccountName": "บจก. ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป",
        "bankAccountNumber": "0982445671",
        "promptpayId": "0105561016872",
        "promptpayName": "บจก. ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป",
        "customQrImage": "",
        "requireSlip": true,
        "paymentNote": "โอนชำระผ่าน PromptPay QR แล้วแนบสลิป ระบบ Anti-Fake-Slip ตรวจสอบทันทีและจัดส่งภายใน 24 ชม.",
        "slipVerify": {
            "enableLocalGuard": true,
            "blockDuplicateSlip": true,
            "provider": "none",
            "apiEndpoint": "",
            "apiKey": "",
            "branchId": "",
            "autoApproveOnApiPass": true,
            "checkReceiverAccount": true
        }
    },
    "linePlugin": {
        "enabled": true,
        "oaChat": {
            "enabled": true,
            "oaId": "@kwd9624f",
            "prefillTemplate": "สนใจ {product} ({bundle}) จากหมวด {goal}{refPart} ขอคำแนะนำเพิ่มเติมครับ"
        },
        "lineLogin": {
            "enabled": true,
            "channelId": "",
            "channelSecret": "",
            "callbackUrl": "",
            "demoSandboxWhenNoKey": true
        },
        "liff": {
            "enabled": false,
            "liffId": "",
            "autoBindProfile": true
        },
        "messagingApi": {
            "enabled": false,
            "channelAccessToken": "",
            "adminTargetId": "",
            "notifyNewOrder": true,
            "notifySlipUploaded": true,
            "notifyShipped": true,
            "notifyCommissionPaid": true
        }
    },
    "categories": [
        "ลำไส้ & ขับถ่าย",
        "ภูมิคุ้มกัน & ฟื้นฟู",
        "ผิวพรรณ & ชะลอวัย",
        "ดวงตา & หน้าจอ",
        "กระดูก & ข้อเข่า",
        "การนอน & เฉพาะทาง"
    ],
    "packages": [
        {
            "id": "uts-syn-biota-14",
            "sku": "UTS-SYN-14",
            "slug": "syn-biota-14",
            "goalSlug": "gut-health",
            "category": "ลำไส้ & ขับถ่าย",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "ซินไบโอต้า 14 (Syn Biota 14)",
            "nameTh": "ซินไบโอต้า 14",
            "nameEn": "Syn Biota 14",
            "sub": "ซินไบโอติกผสานโพรไบโอติก 14 สายพันธุ์ และพรีไบโอติก ดูแลสมดุลจุลินทรีย์ในลำไส้และระบบขับถ่าย",
            "fdaNumber": "10-1-18260-5-0189",
            "keyIngredients": [
                "Lactobacillus 9 สายพันธุ์",
                "Bifidobacterium 5 สายพันธุ์",
                "Inulin / Prebiotic Fiber"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล พร้อมน้ำสะอาด ก่อนอาหารหรือก่อนนอน",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 48,
            "minStock": 10,
            "status": "active",
            "badge": "ขายดีกลุ่มลำไส้",
            "image": "assets/images/products/syn-biota-14.png",
            "poster": "assets/images/posters/syn-biota-14.jpg"
        },
        {
            "id": "uts-nutri-s",
            "sku": "UTS-NTR-01",
            "slug": "nutri-s",
            "goalSlug": "gut-health",
            "category": "ลำไส้ & ขับถ่าย",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 5 ซอง (100 กรัม)",
            "name": "ไฟเบอร์ นูทรีเอส (Nutri S Fiber)",
            "nameTh": "ไฟเบอร์ นูทรีเอส",
            "nameEn": "Nutri S Fiber",
            "sub": "ใยอาหารจากพืชธรรมชาติและสารสกัดผักผลไม้ ชงดื่มง่าย รสอร่อย เพิ่มกากใยช่วยกระตุ้นการขับถ่าย",
            "fdaNumber": "10-1-18260-5-0098",
            "keyIngredients": [
                "Psyllium Husk",
                "Inulin",
                "Wheat Grass & Alfalfa Extract",
                "Apple Fiber"
            ],
            "howToTake": "ชง 1 ซอง กับน้ำเย็น 150–200 มล. คนให้ละลาย ดื่มวันละ 1 ซอง ก่อนนอน",
            "price": 380,
            "comparePrice": 690,
            "discountBaht": 30,
            "commissionBaht": 70,
            "pointsEarn": 80,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 690,
                    "price": 380,
                    "discount_baht": 30,
                    "commission_baht": 70,
                    "points_earn": 80
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 2070,
                    "price": 1090,
                    "discount_baht": 90,
                    "commission_baht": 210,
                    "points_earn": 260,
                    "badge": "คุ้มสุด"
                }
            ],
            "stock": 62,
            "minStock": 10,
            "status": "active",
            "badge": "ชงดื่มง่าย",
            "image": "assets/images/products/nutri-s.png",
            "poster": "assets/images/posters/nutri-s.jpg"
        },
        {
            "id": "uts-s-togee",
            "sku": "UTS-STG-01",
            "slug": "s-togee",
            "goalSlug": "gut-health",
            "category": "ลำไส้ & ขับถ่าย",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "เอส โตจิ (S-Togee)",
            "nameTh": "เอส โตจิ",
            "nameEn": "S-Togee",
            "sub": "สูตรดูแลสมดุลร่างกายและการเผาผลาญ ผสานสารสกัดสมุนไพรธรรมชาติและไฟเบอร์คุณภาพ",
            "fdaNumber": "10-1-18260-5-0057",
            "keyIngredients": [
                "EstroG-100 Botanical Complex",
                "Prebiotic Blend",
                "Natural Plant Extracts"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล พร้อมมื้ออาหารหรือตามคำแนะนำบนฉลาก",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 35,
            "minStock": 10,
            "status": "active",
            "badge": "",
            "image": "assets/images/products/s-togee.png",
            "poster": "assets/images/posters/s-togee.jpg"
        },
        {
            "id": "uts-larch",
            "sku": "UTS-LRC-01",
            "slug": "larch-arabinogalactan",
            "goalSlug": "immunity",
            "category": "ภูมิคุ้มกัน & ฟื้นฟู",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "ลาร์ซ อะราบิโนกาแล็คแทน (Larch Arabinogalactan)",
            "nameTh": "ลาร์ซ อะราบิโนกาแล็คแทน",
            "nameEn": "Larch Arabinogalactan",
            "sub": "สารสกัดจากต้นลาร์ซธรรมชาติ (Larch Arabinogalactan) โภชนาการดูแลสมดุลภูมิคุ้มกันและลำไส้เล็ก",
            "fdaNumber": "10-1-18260-5-0194",
            "keyIngredients": [
                "Larch Arabinogalactan",
                "Prebiotic Polysaccharide"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล พร้อมน้ำสะอาด",
            "price": 565,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 565,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1620,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 390,
                    "badge": "แนะนำ"
                }
            ],
            "stock": 40,
            "minStock": 10,
            "status": "active",
            "badge": "สูตรเด่นภูมิคุ้มกัน",
            "image": "assets/images/products/larch-arabinogalactan.png",
            "poster": "assets/images/posters/larch-arabinogalactan.jpg"
        },
        {
            "id": "uts-cosa",
            "sku": "UTS-COS-01",
            "slug": "cosa",
            "goalSlug": "immunity",
            "category": "ภูมิคุ้มกัน & ฟื้นฟู",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "โคซา (Cosa)",
            "nameTh": "โคซา",
            "nameEn": "Cosa",
            "sub": "ผสานสารสกัดสมุนไพรและวิตามินสำคัญ เสริมโภชนาการดูแลความสดชื่นและการฟื้นฟูร่างกายประจำวัน",
            "fdaNumber": "10-1-18260-5-0124",
            "keyIngredients": [
                "Cordyceps Extract",
                "Plu Kaow Extract",
                "Beta-Glucan",
                "Vitamin C & Zinc"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล หลังอาหาร",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 44,
            "minStock": 10,
            "status": "active",
            "badge": "",
            "image": "assets/images/products/cosa.png",
            "poster": "assets/images/posters/cosa.jpg"
        },
        {
            "id": "uts-as-capsule",
            "sku": "UTS-ASC-01",
            "slug": "as-capsule",
            "goalSlug": "immunity",
            "category": "ภูมิคุ้มกัน & ฟื้นฟู",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "แอส แคปซูล (As Capsule)",
            "nameTh": "แอส แคปซูล",
            "nameEn": "As Capsule",
            "sub": "ผลิตภัณฑ์เสริมอาหารสูตรดูแลความกระฉับกระเฉงและโภชนาการประจำวัน พัฒนาสูตรโดยทีมเภสัชกร",
            "fdaNumber": "10-1-18260-5-0034",
            "keyIngredients": [
                "Botanical Extract Complex",
                "Antioxidant Blend",
                "Essential Micronutrients"
            ],
            "howToTake": "รับประทานวันละ 1 แคปซูล พร้อมน้ำสะอาด",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 28,
            "minStock": 10,
            "status": "active",
            "badge": "",
            "image": "assets/images/products/as-capsule.png",
            "poster": ""
        },
        {
            "id": "uts-pure-collagen",
            "sku": "UTS-COL-01",
            "slug": "pure-collagen-tripeptide",
            "goalSlug": "skin-collagen",
            "category": "ผิวพรรณ & ชะลอวัย",
            "bottles": 1,
            "unitLabel": "1 กระปุก • 60,000 มก.",
            "name": "เพียวคอลลาเจน ไตรเปปไทด์ (Pure Collagen Tripeptide)",
            "nameTh": "เพียวคอลลาเจน ไตรเปปไทด์",
            "nameEn": "Pure Collagen Tripeptide",
            "sub": "คอลลาเจนไตรเปปไทด์บริสุทธิ์ 100% โมเลกุลขนาดเล็ก ละลายง่าย ไม่คาว ดูแลผิวพรรณ ผม เล็บ และข้อต่อ",
            "fdaNumber": "10-1-18260-5-0073",
            "keyIngredients": [
                "Fish Collagen Tripeptide 100% (60,000 mg)",
                "ไม่เติมน้ำตาล",
                "ไม่เจือสีสังเคราะห์"
            ],
            "howToTake": "ตักวันละ 1–2 ช้อนตวง ผสมในน้ำเปล่า กาแฟ หรือเครื่องดื่มที่ชอบ",
            "price": 290,
            "comparePrice": 590,
            "discountBaht": 25,
            "commissionBaht": 55,
            "pointsEarn": 60,
            "bundleOptions": [
                {
                    "label": "1 กระปุก (ทดลอง)",
                    "qty": 1,
                    "retail_price": 590,
                    "price": 290,
                    "discount_baht": 25,
                    "commission_baht": 55,
                    "points_earn": 60
                },
                {
                    "label": "เซต 3 กระปุก (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 1770,
                    "price": 840,
                    "discount_baht": 75,
                    "commission_baht": 165,
                    "points_earn": 200,
                    "badge": "ขายดีสุด"
                }
            ],
            "stock": 75,
            "minStock": 12,
            "status": "active",
            "badge": "คอลลาเจนเพียว 100%",
            "image": "assets/images/products/pure-collagen-tripeptide.png",
            "poster": "assets/images/posters/pure-collagen-tripeptide.jpg"
        },
        {
            "id": "uts-majika",
            "sku": "UTS-MJK-01",
            "slug": "majika",
            "goalSlug": "skin-collagen",
            "category": "ผิวพรรณ & ชะลอวัย",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "เมจิก้า (Majika)",
            "nameTh": "เมจิก้า",
            "nameEn": "Majika",
            "sub": "สูตรดูแลผิวออร่าจากภายใน ผสานแอล-กลูตาไธโอน สารสกัดเมล็ดองุ่น แอล-ซิสเทอีน และวิตามินซี",
            "fdaNumber": "10-1-18260-5-0051",
            "keyIngredients": [
                "L-Glutathione",
                "L-Cysteine",
                "Grape Seed Extract",
                "Vitamin C & E"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล ก่อนนอนหรือท้องว่าง",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 38,
            "minStock": 10,
            "status": "active",
            "badge": "ดูแลผิวออร่า",
            "image": "assets/images/products/majika.png",
            "poster": "assets/images/posters/majika.jpg"
        },
        {
            "id": "uts-rosehip",
            "sku": "UTS-RSH-01",
            "slug": "rosehip-extract-plus",
            "goalSlug": "skin-collagen",
            "category": "ผิวพรรณ & ชะลอวัย",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "โรสฮิปเอ็กซ์แทรค พลัส (Rosehip Extract Plus)",
            "nameTh": "โรสฮิปเอ็กซ์แทรค พลัส",
            "nameEn": "Rosehip Extract Plus",
            "sub": "สารสกัดผลกุหลาบป่า (Rosehip) แหล่งวิตามินซีธรรมชาติและสารต้านอนุมูลอิสระ ดูแลผิวและภูมิคุ้มกันทุกวัน",
            "fdaNumber": "10-1-18260-5-0037",
            "keyIngredients": [
                "Rosehip Extract",
                "Beta-Glucan",
                "Natural Vitamin C",
                "Citrus Bioflavonoids"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล พร้อมมื้ออาหาร",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 42,
            "minStock": 10,
            "status": "active",
            "badge": "",
            "image": "assets/images/products/rosehip-extract-plus.png",
            "poster": "assets/images/posters/rosehip-extract-plus.jpg"
        },
        {
            "id": "uts-apple-x",
            "sku": "UTS-APX-01",
            "slug": "apple-x",
            "goalSlug": "skin-collagen",
            "category": "ผิวพรรณ & ชะลอวัย",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "แอปเปิล เอ็กซ์ (Apple-X)",
            "nameTh": "แอปเปิล เอ็กซ์",
            "nameEn": "Apple-X",
            "sub": "สารสกัดจากแอปเปิลสายพันธุ์พิเศษ อุดมด้วยโพลีฟีนอล ดูแลความสดใสอ่อนเยาว์จากภายในสู่ภายนอก",
            "fdaNumber": "10-1-18260-5-0185",
            "keyIngredients": [
                "Apple Extract (Polyphenols)",
                "Antioxidant Phytonutrients",
                "Vitamin Complex"
            ],
            "howToTake": "รับประทานวันละ 1 แคปซูล หลังอาหารเช้า",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 30,
            "minStock": 10,
            "status": "active",
            "badge": "",
            "image": "assets/images/products/apple-x.png",
            "poster": "assets/images/posters/apple-x.jpg"
        },
        {
            "id": "uts-lutein",
            "sku": "UTS-LTN-01",
            "slug": "lutein-complex-plus",
            "goalSlug": "eye-care",
            "category": "ดวงตา & หน้าจอ",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "ลูทีนคอมเพล็ก พลัส (Lutein Complex Plus)",
            "nameTh": "ลูทีนคอมเพล็ก พลัส",
            "nameEn": "Lutein Complex Plus",
            "sub": "ดูแลดวงตาสำหรับผู้ทำงานหน้าจอคอมพิวเตอร์และมือถือ ผสานลูทีน ซีแซนทีน และสารสกัดบิลเบอร์รี",
            "fdaNumber": "10-1-18260-5-0033",
            "keyIngredients": [
                "Marigold Extract (Lutein & Zeaxanthin)",
                "Bilberry Extract",
                "Vitamin A & E"
            ],
            "howToTake": "รับประทานวันละ 1 แคปซูล หลังอาหารเช้า",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ยอดนิยม"
                }
            ],
            "stock": 54,
            "minStock": 10,
            "status": "active",
            "badge": "ขายดีกลุ่มดวงตา",
            "image": "assets/images/products/lutein-complex-plus.png",
            "poster": "assets/images/posters/lutein-complex-plus.jpg"
        },
        {
            "id": "uts-calsea",
            "sku": "UTS-CLS-01",
            "slug": "calsea",
            "goalSlug": "bone-joint",
            "category": "กระดูก & ข้อเข่า",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "แคลซี (Calsea)",
            "nameTh": "แคลซี",
            "nameEn": "Calsea",
            "sub": "แคลเซียมจากสาหร่ายทะเลสีแดง (Aquamin) ผสานคอลลาเจนไทป์ทู และวิตามินดี 3 ดูแลโภชนาการกระดูกและข้อ",
            "fdaNumber": "10-1-18260-5-0031",
            "keyIngredients": [
                "Aquamin Red Algae Calcium",
                "Undenatured Collagen Type II (UC-II)",
                "Vitamin D3 & K2"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล หลังอาหาร",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 46,
            "minStock": 10,
            "status": "active",
            "badge": "Aquamin + UC-II",
            "image": "assets/images/products/calsea.png",
            "poster": "assets/images/posters/calsea.jpg"
        },
        {
            "id": "uts-dee-nigh",
            "sku": "UTS-DNG-01",
            "slug": "dee-nigh",
            "goalSlug": "sleep-balance",
            "category": "การนอน & เฉพาะทาง",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "ดีไนท์ (Dee-Nigh)",
            "nameTh": "ดีไนท์",
            "nameEn": "Dee-Nigh",
            "sub": "โภชนาการเพื่อการพักผ่อนยามค่ำคืน ผสานกาบา (GABA), แอล-ธีอะนีน และสารสกัดคาโมมายล์ ตื่นมาสดชื่น",
            "fdaNumber": "10-1-18260-5-0168",
            "keyIngredients": [
                "PharmaGABA",
                "L-Theanine",
                "Chamomile Extract",
                "Tart Cherry Extract"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล ก่อนนอน 30–60 นาที",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ประหยัดเพิ่ม"
                }
            ],
            "stock": 50,
            "minStock": 10,
            "status": "active",
            "badge": "พักผ่อนสบาย",
            "image": "assets/images/products/dee-nigh.png",
            "poster": "assets/images/posters/dee-nigh.jpg"
        },
        {
            "id": "uts-insupo",
            "sku": "UTS-ISP-01",
            "slug": "uts-insupo",
            "goalSlug": "sleep-balance",
            "category": "การนอน & เฉพาะทาง",
            "bottles": 1,
            "unitLabel": "1 กล่อง • 30 แคปซูล",
            "name": "ยูทีเอส อินซูโป (UTS Insupo)",
            "nameTh": "ยูทีเอส อินซูโป",
            "nameEn": "UTS Insupo",
            "sub": "ผสานสารสกัดมะระขี้นกและอบเชย เสริมโภชนาการสำหรับผู้ที่ใส่ใจการควบคุมอาหารและสมดุลร่างกายประจำวัน",
            "fdaNumber": "10-1-18260-5-0015",
            "keyIngredients": [
                "Bitter Melon Extract (มะระขี้นก)",
                "Cinnamon Extract",
                "Gymnema Extract",
                "Chromium"
            ],
            "howToTake": "รับประทานวันละ 1–2 แคปซูล ก่อนอาหาร (ผู้มีโรคประจำตัวควรปรึกษาแพทย์/เภสัชกร)",
            "price": 575,
            "comparePrice": 1250,
            "discountBaht": 50,
            "commissionBaht": 100,
            "pointsEarn": 120,
            "bundleOptions": [
                {
                    "label": "1 กล่อง (ทดลอง)",
                    "qty": 1,
                    "retail_price": 1250,
                    "price": 575,
                    "discount_baht": 50,
                    "commission_baht": 100,
                    "points_earn": 120
                },
                {
                    "label": "เซต 3 กล่อง (คุ้มสุด)",
                    "qty": 3,
                    "retail_price": 3750,
                    "price": 1650,
                    "discount_baht": 150,
                    "commission_baht": 300,
                    "points_earn": 400,
                    "badge": "ดูแลต่อเนื่อง"
                }
            ],
            "stock": 36,
            "minStock": 10,
            "status": "active",
            "badge": "สูตรเฉพาะทาง",
            "image": "assets/images/products/uts-insupo.png",
            "poster": "assets/images/posters/uts-insupo.jpg"
        }
    ]
};

  function getSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const cats = (Array.isArray(parsed.categories) && parsed.categories.length)
          ? parsed.categories
          : DEFAULT_SETTINGS.categories;
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          theme: {
            ...DEFAULT_SETTINGS.theme,
            ...(parsed.theme && typeof parsed.theme === 'object' ? parsed.theme : {}),
            features: {
              ...DEFAULT_SETTINGS.theme.features,
              ...(parsed.theme && parsed.theme.features ? parsed.theme.features : {})
            }
          },
          payment: {
            ...DEFAULT_SETTINGS.payment,
            ...(parsed.payment && typeof parsed.payment === 'object' ? parsed.payment : {}),
            slipVerify: {
              ...DEFAULT_SETTINGS.payment.slipVerify,
              ...((parsed.payment && parsed.payment.slipVerify) || {})
            }
          },
          linePlugin: {
            ...DEFAULT_SETTINGS.linePlugin,
            ...(parsed.linePlugin && typeof parsed.linePlugin === 'object' ? parsed.linePlugin : {}),
            oaChat: { ...DEFAULT_SETTINGS.linePlugin.oaChat, ...((parsed.linePlugin && parsed.linePlugin.oaChat) || {}) },
            lineLogin: { ...DEFAULT_SETTINGS.linePlugin.lineLogin, ...((parsed.linePlugin && parsed.linePlugin.lineLogin) || {}) },
            liff: { ...DEFAULT_SETTINGS.linePlugin.liff, ...((parsed.linePlugin && parsed.linePlugin.liff) || {}) },
            messagingApi: { ...DEFAULT_SETTINGS.linePlugin.messagingApi, ...((parsed.linePlugin && parsed.linePlugin.messagingApi) || {}) }
          },
          categories: cats,
          packages: (Array.isArray(parsed.packages) && parsed.packages.length >= 1)
            ? parsed.packages.map((p, idx) => ({
                id: p.id || `pkg-${idx + 1}`,
                sku: p.sku || `SYN-PRD-${String(idx + 1).padStart(2, '0')}`,
                category: p.category || cats[0],
                bottles: Math.max(1, Number(p.bottles) || 1),
                unitLabel: p.unitLabel || `${Math.max(1, Number(p.bottles) || 1)} กล่อง`,
                name: String(p.name || 'สินค้าใหม่').trim(),
                sub: String(p.sub || '').trim(),
                price: Math.max(0, Number(p.price) || 0),
                comparePrice: Math.max(0, Number(p.comparePrice) || 0),
                discountBaht: Math.max(0, Number(p.discountBaht ?? (Math.max(1, Number(p.bottles) || 1) * (parsed.discountPerBottle ?? 100))) || 0),
                commissionBaht: Math.max(0, Number(p.commissionBaht ?? (Math.max(1, Number(p.bottles) || 1) * (parsed.commissionPerBottle ?? 100))) || 0),
                pointsEarn: Math.max(0, Number(p.pointsEarn ?? (Math.round(((Number(p.price) || 0) * 0.01) * POINTS_PER_BAHT / 10) * 10)) || 0),
                stock: Math.max(0, Number(p.stock ?? 50) || 0),
                minStock: Math.max(0, Number(p.minStock ?? 10) || 0),
                status: p.status === 'hidden' ? 'hidden' : 'active',
                badge: String(p.badge || '').trim(),
                slug: p.slug || '', goalSlug: p.goalSlug || 'gut-health', nameTh: p.nameTh || p.name || '', nameEn: p.nameEn || '', fdaNumber: p.fdaNumber || '', keyIngredients: Array.isArray(p.keyIngredients) ? p.keyIngredients : [], howToTake: p.howToTake || '', bundleOptions: Array.isArray(p.bundleOptions) ? p.bundleOptions : [], poster: p.poster || '', image: String(p.image || '').trim() || 'assets/images/products/syn-biota-14.png'
              }))
            : DEFAULT_SETTINGS.packages
        };
      }
    } catch { /* ignore */ }
    return JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  }

  function saveSettings(next) {
    const cur = getSettings();
    const cats = (Array.isArray(next.categories) && next.categories.length >= 1)
      ? Array.from(new Set(next.categories.map((c) => String(c || '').trim()).filter(Boolean)))
      : cur.categories;
    const cleanPkgs = (Array.isArray(next.packages) && next.packages.length >= 1)
      ? next.packages.map((p, idx) => {
          const cat = String(p.category || cats[0] || 'ทั่วไป').trim();
          if (cat && !cats.includes(cat)) cats.push(cat);
          return {
            id: p.id || `pkg-${idx + 1}-${Date.now()}`,
            sku: String(p.sku || `SYN-PRD-${String(idx + 1).padStart(2, '0')}`).trim().toUpperCase(),
            category: cat,
            bottles: Math.max(1, Number(p.bottles) || 1),
            unitLabel: p.unitLabel || `${Math.max(1, Number(p.bottles) || 1)} กล่อง`,
            name: String(p.name || 'สินค้าใหม่').trim(),
            sub: String(p.sub || '').trim(),
            price: Math.max(0, Number(p.price) || 0),
            comparePrice: Math.max(0, Number(p.comparePrice) || 0),
            discountBaht: Math.max(0, Number(p.discountBaht ?? (Math.max(1, Number(p.bottles) || 1) * (next.discountPerBottle ?? cur.discountPerBottle ?? 100))) || 0),
            commissionBaht: Math.max(0, Number(p.commissionBaht ?? (Math.max(1, Number(p.bottles) || 1) * (next.commissionPerBottle ?? cur.commissionPerBottle ?? 100))) || 0),
            pointsEarn: Math.max(0, Number(p.pointsEarn ?? (Math.round(((Number(p.price) || 0) * 0.01) * POINTS_PER_BAHT / 10) * 10)) || 0),
            stock: Math.max(0, Number(p.stock ?? 50) || 0),
            minStock: Math.max(0, Number(p.minStock ?? 10) || 0),
            status: p.status === 'hidden' ? 'hidden' : 'active',
            badge: String(p.badge || '').trim(),
            slug: p.slug || '', goalSlug: p.goalSlug || 'gut-health', nameTh: p.nameTh || p.name || '', nameEn: p.nameEn || '', fdaNumber: p.fdaNumber || '', keyIngredients: Array.isArray(p.keyIngredients) ? p.keyIngredients : [], howToTake: p.howToTake || '', bundleOptions: Array.isArray(p.bundleOptions) ? p.bundleOptions : [], poster: p.poster || '', image: String(p.image || '').trim() || 'assets/images/products/syn-biota-14.png'
          };
        })
      : cur.packages;
    const merged = {
      ...cur,
      ...next,
      theme: {
        ...DEFAULT_SETTINGS.theme,
        ...(cur.theme || {}),
        ...(next.theme && typeof next.theme === 'object' ? next.theme : {}),
        features: {
          ...DEFAULT_SETTINGS.theme.features,
          ...((cur.theme && cur.theme.features) || {}),
          ...((next.theme && next.theme.features) || {})
        }
      },
      payment: {
        ...DEFAULT_SETTINGS.payment,
        ...(cur.payment || {}),
        ...(next.payment && typeof next.payment === 'object' ? next.payment : {}),
        slipVerify: {
          ...DEFAULT_SETTINGS.payment.slipVerify,
          ...((cur.payment && cur.payment.slipVerify) || {}),
          ...((next.payment && next.payment.slipVerify) || {})
        }
      },
      linePlugin: {
        ...DEFAULT_SETTINGS.linePlugin,
        ...(cur.linePlugin || {}),
        ...(next.linePlugin && typeof next.linePlugin === 'object' ? next.linePlugin : {}),
        oaChat: {
          ...DEFAULT_SETTINGS.linePlugin.oaChat,
          ...((cur.linePlugin && cur.linePlugin.oaChat) || {}),
          ...((next.linePlugin && next.linePlugin.oaChat) || {})
        },
        lineLogin: {
          ...DEFAULT_SETTINGS.linePlugin.lineLogin,
          ...((cur.linePlugin && cur.linePlugin.lineLogin) || {}),
          ...((next.linePlugin && next.linePlugin.lineLogin) || {})
        },
        liff: {
          ...DEFAULT_SETTINGS.linePlugin.liff,
          ...((cur.linePlugin && cur.linePlugin.liff) || {}),
          ...((next.linePlugin && next.linePlugin.liff) || {})
        },
        messagingApi: {
          ...DEFAULT_SETTINGS.linePlugin.messagingApi,
          ...((cur.linePlugin && cur.linePlugin.messagingApi) || {}),
          ...((next.linePlugin && next.linePlugin.messagingApi) || {})
        }
      },
      categories: cats,
      discountPerBottle: Math.max(0, Number(next.discountPerBottle ?? 100) || 0),
      commissionPerBottle: Math.max(0, Number(next.commissionPerBottle ?? 100) || 0),
      packages: cleanPkgs
    };
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged)); } catch { /* ignore */ }
    return { ok: true, settings: merged };
  }

  function resetSettings() {
    try { localStorage.removeItem(SETTINGS_KEY); } catch { /* ignore */ }
    return { ok: true, settings: getSettings() };
  }

  function normPhone(v) {
    return String(v || '').replace(/\D+/g, '');
  }

  function nowStr() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function seedData() {
    const samplePaySlip = '';
    const samplePayoutSlip = '';
    return {
      members: [
        { phone_digits: '0891234567', phone_display: '0891234567', name: 'คุณนัท', password_hash: DEMO_MEMBER_HASH, referral_code: 'UTS-4567', kyc_status: 'verified', kyc_full_name: 'นายณัฐพล สุขเจริญ', kyc_id_masked: 'X-XXXX-XXXXX-45-67', kyc_dob: '1991-05-14', kyc_doc_name: 'id-card-nut.jpg', bank_name: 'ธนาคารกสิกรไทย (KBANK)', bank_account_name: 'นายณัฐพล สุขเจริญ', bank_account_number: '0982445671', promptpay: '0891234567', created_at: '2026-12-28 16:20:00', updated_at: '2026-12-29 19:00:00' },
        { phone_digits: '0916667788', phone_display: '0916667788', name: 'คุณฟ้า สดใส', password_hash: DEMO_MEMBER_HASH, referral_code: 'UTS-7788', kyc_status: 'pending', kyc_full_name: 'นางสาวฟ้าใส สดใส', kyc_id_masked: 'X-XXXX-XXXXX-77-88', kyc_dob: '1996-03-15', kyc_doc_name: 'id-card-fah.jpg', bank_name: 'ธนาคารกสิกรไทย (KBANK)', bank_account_name: 'นางสาวฟ้าใส สดใส', bank_account_number: '0123456789', promptpay: '0916667788', created_at: '2026-12-28 18:11:45', updated_at: '2026-12-29 21:14:47' },
        { phone_digits: '0842223344', phone_display: '0842223344', name: 'คุณเจ', password_hash: DEMO_MEMBER_HASH, referral_code: 'UTS-3344', kyc_status: 'pending', kyc_full_name: 'นายเจษฎา ใจดี', kyc_id_masked: 'X-XXXX-XXXXX-33-44', kyc_dob: '1994-08-22', kyc_doc_name: 'id-card-jay.jpg', bank_name: 'ธนาคารไทยพาณิชย์ (SCB)', bank_account_name: 'นายเจษฎา ใจดี', bank_account_number: '4028112234', promptpay: '0842223344', created_at: '2026-12-28 18:10:00', updated_at: '2026-12-29 19:10:00' },
        { phone_digits: '0825558899', phone_display: '0825558899', name: 'คุณแพรว', password_hash: DEMO_MEMBER_HASH, referral_code: 'UTS-8899', kyc_status: 'unverified', kyc_full_name: '', kyc_id_masked: '', kyc_dob: '', kyc_doc_name: '', bank_name: '', bank_account_name: '', bank_account_number: '', promptpay: '', created_at: '2026-12-28 16:21:00', updated_at: '2026-12-28 16:21:00' },
        { phone_digits: '0812345678', phone_display: '0812345678', name: 'คุณสมชาย ใจดี', password_hash: DEMO_MEMBER_HASH, referral_code: 'UTS-SOMCHAI', kyc_status: 'verified', kyc_full_name: 'นายสมชาย ใจดี', kyc_id_masked: 'X-XXXX-XXXXX-56-78', kyc_dob: '1990-04-10', kyc_doc_name: 'id-card-somchai.jpg', bank_name: 'ธนาคารกสิกรไทย (KBANK)', bank_account_name: 'นายสมชาย ใจดี', bank_account_number: '0812345678', promptpay: '0812345678', created_at: '2026-12-28 21:34:23', updated_at: '2026-12-29 10:00:00' }
      ],
      referrers: [
        { code: 'UTS-4567', name: 'คุณนัท', contact: '0891234567', contact_digits: '0891234567', created_at: '2026-12-28 16:20:00' },
        { code: 'UTS-7788', name: 'คุณฟ้า สดใส', contact: '0916667788', contact_digits: '0916667788', created_at: '2026-12-28 18:11:45' },
        { code: 'UTS-3344', name: 'คุณเจ', contact: '0842223344', contact_digits: '0842223344', created_at: '2026-12-28 18:10:00' },
        { code: 'UTS-8899', name: 'คุณแพรว', contact: '0825558899', contact_digits: '0825558899', created_at: '2026-12-28 16:21:00' },
        { code: 'UTS-SOMCHAI', name: 'คุณสมชาย ใจดี', contact: '0812345678', contact_digits: '0812345678', created_at: '2026-12-28 21:34:23' }
      ],
      clicks: [
        { id: 1, referral_code: 'UTS-4567', referrer_name: 'คุณนัท', source: 'goal_gut-health', created_at: '2026-12-29 10:22:00' },
        { id: 2, referral_code: 'UTS-4567', referrer_name: 'คุณนัท', source: 'goal_eye-care', created_at: '2026-12-29 11:15:00' },
        { id: 3, referral_code: 'UTS-4567', referrer_name: 'คุณนัท', source: 'line_voucher', created_at: '2026-12-29 14:40:00' },
        { id: 4, referral_code: 'UTS-3344', referrer_name: 'คุณเจ', source: 'goal_immunity', created_at: '2026-12-29 15:10:00' },
        { id: 5, referral_code: 'UTS-3344', referrer_name: 'คุณเจ', source: 'url_visit', created_at: '2026-12-29 16:05:00' },
        { id: 6, referral_code: 'UTS-8899', referrer_name: 'คุณแพรว', source: 'goal_skin-collagen', created_at: '2026-12-29 17:30:00' },
        { id: 7, referral_code: 'UTS-SOMCHAI', referrer_name: 'คุณสมชาย ใจดี', source: 'url_visit', created_at: '2026-12-30 09:20:00' }
      ],
      orders: [
        { order_id: 'ORD-UTS101', product: 'ซินไบโอต้า 14 (Syn Biota 14)', package_name: 'ซินไบโอต้า 14 • เซต 3 กล่อง (คุ้มสุด) • ฿1,650', bottles: 3, customer_name: 'คุณต้น พลังบวก', customer_phone: '0867771122', member_phone_digits: '0867771122', customer_address: '88/9 นิมมานเหมินท์ เมือง เชียงใหม่ 50200', payment_method: 'โอนผ่าน PromptPay QR', note: 'ดูแลลำไส้ทั้งครอบครัว', referral_code: 'UTS-4567', referrer_name: 'คุณนัท', coupon_discount_baht: 150, referrer_commission_baht: 300, self_referral_blocked: 0, order_status: 'delivered', commission_status: 'paid', shipping_carrier: 'Flash Express', tracking_number: 'TH0148293011A', tracking_url: 'https://www.flashexpress.co.th/fle/tracking?se=TH0148293011A', points_earned: 400, payment_slip_data: samplePaySlip, payment_slip_name: 'slip-uts101.png', payment_verified: 1, payment_verified_at: '2026-12-28 17:05:00', payout_slip_data: samplePayoutSlip, payout_slip_name: 'payout-uts4567.png', payout_paid_at: '2026-12-29 18:30:00', payout_note: 'โอนเข้าบัญชี KBANK คุณนัท เรียบร้อย', created_at: '2026-12-28 16:23:18' },
        { order_id: 'ORD-UTS102', product: 'ลูทีนคอมเพล็ก พลัส (Lutein Complex Plus)', package_name: 'ลูทีนคอมเพล็ก พลัส • เซต 3 กล่อง (คุ้มสุด) • ฿1,650', bottles: 3, customer_name: 'คุณบีม สุขใจ', customer_phone: '0812345678', member_phone_digits: '0812345678', customer_address: '123/4 สุขุมวิท 55 วัฒนา กรุงเทพฯ 10110', payment_method: 'เก็บเงินปลายทาง (COD)', note: 'ทำงานหน้าจอทุกวัน', referral_code: 'UTS-4567', referrer_name: 'คุณนัท', coupon_discount_baht: 150, referrer_commission_baht: 300, self_referral_blocked: 0, order_status: 'delivered', commission_status: 'approved', shipping_carrier: 'J&T Express', tracking_number: '828910442211', tracking_url: 'https://www.jtexpress.co.th/service/track?bills=828910442211', points_earned: 400, payment_verified: 1, created_at: '2026-12-29 10:22:08' },
        { order_id: 'ORD-UTS103', product: 'แคลซี (Calsea)', package_name: 'แคลซี • 1 กล่อง (ทดลอง) • ฿575', bottles: 1, customer_name: 'คุณโอ๊ต ฟิตเนส', customer_phone: '0889992211', member_phone_digits: '0889992211', customer_address: '99/3 รัชดาภิเษก ดินแดง กรุงเทพฯ 10400', payment_method: 'โอนผ่าน PromptPay QR', note: 'ส่งหลัง 17.00 น.', referral_code: 'UTS-4567', referrer_name: 'คุณนัท', coupon_discount_baht: 50, referrer_commission_baht: 100, self_referral_blocked: 0, order_status: 'shipped', commission_status: 'pending', shipping_carrier: 'SPX Express', tracking_number: 'SPXTH0499182736', tracking_url: 'https://spx.co.th/track?SPXTH0499182736', points_earned: 120, payment_slip_data: samplePaySlip, payment_slip_name: 'slip-uts103.png', payment_verified: 1, payment_verified_at: '2026-12-29 14:10:00', created_at: '2026-12-29 13:45:00' },
        { order_id: 'ORD-UTS104', product: 'ซินไบโอต้า 14 (Syn Biota 14)', package_name: 'ซินไบโอต้า 14 • 1 กล่อง (ทดลอง) • ฿575', bottles: 1, customer_name: 'คุณฟ้า สดใส', customer_phone: '0916667788', member_phone_digits: '0916667788', customer_address: '15/8 หาดใหญ่ สงขลา 90110', payment_method: 'เก็บเงินปลายทาง (COD)', note: '', referral_code: 'UTS-3344', referrer_name: 'คุณเจ', coupon_discount_baht: 50, referrer_commission_baht: 100, self_referral_blocked: 0, order_status: 'shipped', commission_status: 'pending', shipping_carrier: 'Flash Express', tracking_number: 'TH0199887766Z', tracking_url: 'https://www.flashexpress.co.th/fle/tracking?se=TH0199887766Z', points_earned: 120, created_at: '2026-12-29 18:11:45' },
        { order_id: 'ORD-UTS105', product: 'ลาร์ซ อะราบิโนกาแล็คแทน (Larch Arabinogalactan)', package_name: 'ลาร์ซ อะราบิโนกาแล็คแทน • เซต 3 กล่อง (คุ้มสุด) • ฿1,620', bottles: 3, customer_name: 'คุณเอ็ม รักสุขภาพ', customer_phone: '0834445566', member_phone_digits: '0834445566', customer_address: '210 ถ.มิตรภาพ เมือง ขอนแก่น 40000', payment_method: 'โอนผ่าน PromptPay QR', note: 'ซื้อให้คุณแม่ด้วย', referral_code: 'UTS-3344', referrer_name: 'คุณเจ', coupon_discount_baht: 150, referrer_commission_baht: 300, self_referral_blocked: 0, order_status: 'delivered', commission_status: 'approved', shipping_carrier: 'J&T Express', tracking_number: '828911223344', tracking_url: 'https://www.jtexpress.co.th/service/track?bills=828911223344', points_earned: 390, payment_slip_data: samplePaySlip, payment_slip_name: 'slip-uts105.png', payment_verified: 1, payment_verified_at: '2026-12-29 12:30:00', created_at: '2026-12-29 11:25:00' },
        { order_id: 'ORD-UTS106', product: 'เพียวคอลลาเจน ไตรเปปไทด์ (Pure Collagen Tripeptide)', package_name: 'เพียวคอลลาเจน ไตรเปปไทด์ • เซต 3 กระปุก (คุ้มสุด) • ฿840', bottles: 3, customer_name: 'คุณฟ้า สดใส', customer_phone: '0916667788', member_phone_digits: '0916667788', customer_address: '15/8 หาดใหญ่ สงขลา 90110', payment_method: 'โอนผ่าน PromptPay QR', note: '', referral_code: null, referrer_name: null, coupon_discount_baht: 0, referrer_commission_baht: 0, self_referral_blocked: 0, order_status: 'delivered', commission_status: 'none', shipping_carrier: 'Flash Express', tracking_number: 'TH0199001122A', tracking_url: 'https://www.flashexpress.co.th/fle/tracking?se=TH0199001122A', points_earned: 200, payment_slip_data: samplePaySlip, payment_slip_name: 'slip-uts106.png', payment_verified: 1, payment_verified_at: '2026-12-28 19:20:00', created_at: '2026-12-28 19:00:00' },
        { order_id: 'ORD-UTS107', product: 'ดีไนท์ (Dee-Nigh)', package_name: 'ดีไนท์ • เซต 3 กล่อง (คุ้มสุด) • ฿1,650', bottles: 3, customer_name: 'คุณนัท (ทดสอบซื้อใช้โค้ดตัวเอง)', customer_phone: '0891234567', member_phone_digits: '0891234567', customer_address: '55/1 ลาดพร้าว กรุงเทพฯ 10230', payment_method: 'เก็บเงินปลายทาง (COD)', note: '', referral_code: 'UTS-4567', referrer_name: 'คุณนัท', coupon_discount_baht: 0, referrer_commission_baht: 0, self_referral_blocked: 1, order_status: 'pending', commission_status: 'blocked_self_ref', shipping_carrier: '', tracking_number: '', tracking_url: '', points_earned: 400, created_at: '2026-12-29 16:26:10' },
        { order_id: 'ORD-UTS108', product: 'เมจิก้า (Majika)', package_name: 'เมจิก้า • เซต 3 กล่อง (คุ้มสุด) • ฿1,650', bottles: 3, customer_name: 'คุณพลอย ใจเย็น', customer_phone: '0871112233', member_phone_digits: '0871112233', customer_address: '77/12 อารีย์ พญาไท กรุงเทพฯ 10400', payment_method: 'เก็บเงินปลายทาง (COD)', note: 'ฝากนิติคอนโด', referral_code: 'UTS-8899', referrer_name: 'คุณแพรว', coupon_discount_baht: 150, referrer_commission_baht: 300, self_referral_blocked: 0, order_status: 'delivered', commission_status: 'approved', shipping_carrier: 'ไปรษณีย์ไทย (EMS)', tracking_number: 'EF123456789TH', tracking_url: 'https://track.thailandpost.co.th/?trackNumber=EF123456789TH', points_earned: 400, created_at: '2026-12-29 15:11:05' },
        { order_id: 'ORD-UTS109', product: 'ไฟเบอร์ นูทรีเอส (Nutri S Fiber)', package_name: 'ไฟเบอร์ นูทรีเอส • เซต 3 กล่อง (คุ้มสุด) • ฿1,090', bottles: 3, customer_name: 'คุณนุ่น วัยใส', customer_phone: '0901062006', member_phone_digits: '0901062006', customer_address: '15/3 รังสิต ปทุมธานี 12130', payment_method: 'โอนผ่าน PromptPay QR', note: '', referral_code: 'UTS-SOMCHAI', referrer_name: 'คุณสมชาย ใจดี', coupon_discount_baht: 90, referrer_commission_baht: 210, self_referral_blocked: 0, order_status: 'delivered', commission_status: 'paid', shipping_carrier: 'Flash Express', tracking_number: 'TH0199000666B', tracking_url: 'https://www.flashexpress.co.th/fle/tracking?se=TH0199000666B', points_earned: 260, payment_slip_data: samplePaySlip, payment_slip_name: 'slip-uts109.png', payment_verified: 1, payout_slip_data: samplePayoutSlip, payout_slip_name: 'payout-somchai.png', payout_paid_at: '2026-12-30 09:40:00', payout_note: 'โอนค่าคอมเรียบร้อย', created_at: '2026-12-29 20:09:00' },
        { order_id: 'ORD-UTS110', product: 'ยูทีเอส อินซูโป (UTS Insupo)', package_name: 'ยูทีเอส อินซูโป • 1 กล่อง (ทดลอง) • ฿575', bottles: 1, customer_name: 'คุณดาว ออฟฟิศ', customer_phone: '0928884433', member_phone_digits: '0928884433', customer_address: '34/5 สาทรใต้ สาทร กรุงเทพฯ 10120', payment_method: 'โอนผ่าน PromptPay QR', note: 'รอแอดมินยืนยันสลิป', referral_code: 'UTS-SOMCHAI', referrer_name: 'คุณสมชาย ใจดี', coupon_discount_baht: 50, referrer_commission_baht: 100, self_referral_blocked: 0, order_status: 'pending', commission_status: 'pending', shipping_carrier: '', tracking_number: '', tracking_url: '', points_earned: 120, payment_slip_data: samplePaySlip, payment_slip_name: 'slip-uts110.png', payment_verified: 0, slip_risk_level: 'low', created_at: '2026-12-30 11:12:00' }
      ]
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    const init = seedData();
    save(init);
    return init;
  }

  function save(db) {
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch { /* ignore */ }
  }

  function upsertReferrer(code, name, contact) {
    const db = load();
    const cleanCode = String(code || '').trim().toUpperCase();
    const existing = db.referrers.find((r) => r.code === cleanCode);
    if (existing) {
      existing.name = name;
      existing.contact = contact;
      existing.contact_digits = normPhone(contact);
    } else {
      db.referrers.unshift({
        code: cleanCode,
        name,
        contact,
        contact_digits: normPhone(contact),
        created_at: nowStr()
      });
    }
    save(db);
    return { ok: true, code: cleanCode, name, contact };
  }

  function trackClick(code, owner, source) {
    const db = load();
    db.clicks.unshift({
      id: Date.now(),
      referral_code: String(code || '').trim().toUpperCase(),
      referrer_name: owner || '',
      source: source || 'link',
      created_at: nowStr()
    });
    save(db);
    return { ok: true };
  }

  function createOrder(payload) {
    const db = load();
    const bottles = Math.max(1, Number(payload.bottles) || 1);
    const refCode = payload.referralCode ? String(payload.referralCode).trim().toUpperCase() : null;
    let refName = payload.referrerName || null;
    let blocked = 0;
    const custDigits = normPhone(payload.customerPhone);
    const loggedInDigits = getMemberSessionDigits();
    const memberOwnerDigits = loggedInDigits || custDigits;
    const ownerMember = loggedInDigits ? (db.members || []).find((x) => x.phone_digits === loggedInDigits) : null;

    if (refCode) {
      const refRow = db.referrers.find((r) => r.code === refCode);
      if (refRow) {
        refName = refRow.name;
        if (refRow.contact_digits && ((custDigits && custDigits === refRow.contact_digits) || (memberOwnerDigits && memberOwnerDigits === refRow.contact_digits))) {
          blocked = 1;
        }
      }
    }

    const st = getSettings();
    const pid = payload.productId || payload.packageId;
    const matchedPkg = (st.packages || []).find((p) => (pid && p.id === pid) || p.name === payload.product);
    const matchedBundle = matchedPkg && Array.isArray(matchedPkg.bundleOptions)
      ? matchedPkg.bundleOptions.find((b) => Number(b.qty) === bottles)
      : null;
    const pkgBaseUnits = Math.max(1, Number((matchedPkg && matchedPkg.bottles) || 1));
    const unitMult = Math.max(1, Math.round(bottles / pkgBaseUnits));
    const prodDisc = matchedBundle && matchedBundle.discount_baht !== undefined
      ? Number(matchedBundle.discount_baht)
      : (matchedPkg && matchedPkg.discountBaht !== undefined ? Number(matchedPkg.discountBaht) * unitMult : (bottles * st.discountPerBottle));
    const prodComm = matchedBundle && matchedBundle.commission_baht !== undefined
      ? Number(matchedBundle.commission_baht)
      : (matchedPkg && matchedPkg.commissionBaht !== undefined ? Number(matchedPkg.commissionBaht) * unitMult : (bottles * st.commissionPerBottle));
    const discount = refCode && !blocked ? Math.max(0, prodDisc) : 0;
    const commission = refCode && !blocked ? Math.max(0, prodComm) : 0;
    const commStatus = refCode ? (blocked ? 'blocked_self_ref' : (commission > 0 ? 'pending' : 'none')) : 'none';
    const orderId = `ORD-${String(Date.now()).slice(-6)}`;
    const createdAt = nowStr();
    const pointsEarned = matchedBundle && matchedBundle.points_earn !== undefined
      ? Math.max(0, Number(matchedBundle.points_earn) || 0)
      : (matchedPkg && matchedPkg.pointsEarn !== undefined ? Math.max(0, Number(matchedPkg.pointsEarn) || 0) * unitMult : (bottles * 120));

    db.vouchers = db.vouchers || [];
    db.pointTransactions = db.pointTransactions || [];
    const voucherCode = String(payload.voucherCode || '').trim().toUpperCase();
    let pointsDiscount = 0;
    if (voucherCode) {
      const vrow = db.vouchers.find((v) => v.voucher_code === voucherCode);
      if (!vrow || vrow.status !== 'active') {
        return { ok: false, error: `คูปองแต้มสะสม ${voucherCode} ไม่ถูกต้องหรือถูกใช้งานไปแล้ว` };
      }
      pointsDiscount = Math.max(0, Number(vrow.discount_baht) || 0);
      vrow.status = 'used';
      vrow.used_order_id = orderId;
      vrow.used_at = createdAt;
    }

    const slipData = String(payload.paymentSlipData || '').startsWith('data:image/') ? String(payload.paymentSlipData).slice(0, 900000) : '';
    const slipName = String(payload.paymentSlipName || '').trim().slice(0, 120);
    const slipSha = String(payload.slipRawHash || '').trim().slice(0, 128) || (slipData ? `len_${slipData.length}_${slipData.slice(24, 64)}` : '');
    const slipQr = String(payload.slipQrPayload || '').trim().slice(0, 400);
    const slipTransRef = String(payload.slipTransRef || '').trim().slice(0, 120);
    const slipSendingBank = String(payload.slipSendingBank || '').trim().slice(0, 100);
    const slipEditors = Array.isArray(payload.slipEditors) ? payload.slipEditors.filter(Boolean) : [];
    const svCfg = (st.payment && st.payment.slipVerify) || DEFAULT_SETTINGS.payment.slipVerify;

    let slipRiskLevel = '';
    const slipRiskFlags = [];
    let slipDuplicateOf = '';
    if (slipData) {
      const dup = (db.orders || []).find((o) =>
        o.order_status !== 'cancelled' && (
          (slipTransRef && o.slip_trans_ref && o.slip_trans_ref === slipTransRef) ||
          (slipSha && o.slip_sha256 && o.slip_sha256 === slipSha)
        )
      );
      if (dup) {
        slipDuplicateOf = dup.order_id;
        if (svCfg.blockDuplicateSlip !== false) {
          return {
            ok: false,
            error: `🚨 ตรวจพบสลิปโอนเงินซ้ำกับออเดอร์ ${dup.order_id}! กรุณาแนบสลิปการโอนใหม่สำหรับคำสั่งซื้อนี้ครับ`,
            duplicateOrderId: dup.order_id
          };
        }
        slipRiskLevel = 'duplicate';
        slipRiskFlags.push(`🚨 พบสลิปซ้ำกับออเดอร์ ${dup.order_id}`);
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
      if (svCfg.provider && svCfg.provider !== 'none') {
        slipRiskFlags.push(`ℹ️ โหมดออนไลน์สาธิต: ตั้งค่าผู้ให้บริการ ${svCfg.provider.toUpperCase()} แล้ว (ตรวจเรียลไทม์เมื่อรันบน Python/Docker Server)`);
      }
    }

    db.orders.unshift({
      order_id: orderId,
      product: payload.product || 'UTS Brand Health Supplement',
      package_name: payload.package || '',
      bottles,
      customer_name: payload.customerName,
      customer_phone: payload.customerPhone,
      customer_address: payload.customerAddress,
      payment_method: payload.paymentMethod,
      note: payload.note || '',
      referral_code: refCode,
      referrer_name: refName,
      coupon_discount_baht: discount,
      referrer_commission_baht: commission,
      self_referral_blocked: blocked,
      order_status: 'pending',
      commission_status: commStatus,
      shipping_carrier: '',
      tracking_number: '',
      tracking_url: '',
      points_earned: pointsEarned,
      voucher_code_used: voucherCode,
      points_discount_baht: pointsDiscount,
      member_phone_digits: memberOwnerDigits,
      payment_slip_data: slipData,
      payment_slip_name: slipName,
      payment_verified: 0,
      payment_verified_at: '',
      slip_sha256: slipSha,
      slip_qr_payload: slipQr,
      slip_trans_ref: slipTransRef,
      slip_sending_bank: slipSendingBank,
      slip_risk_level: slipRiskLevel,
      slip_risk_flags: JSON.stringify(slipRiskFlags),
      slip_duplicate_of: slipDuplicateOf,
      slip_api_status: (svCfg.provider && svCfg.provider !== 'none') ? 'demo_configured' : 'not_configured',
      slip_api_detail: '',
      created_at: createdAt
    });
    save(db);
    // Deduct 1 stock unit from matched catalog item
    if (st && Array.isArray(st.packages)) {
      const targetPkg = st.packages.find((p) => (payload.productId && p.id === payload.productId) || p.name === payload.product);
      if (targetPkg && Number(targetPkg.stock ?? 50) > 0) {
        targetPkg.stock = Number(targetPkg.stock ?? 50) - 1;
        saveSettings(st);
      }
    }
    const existingPartner = ownerMember || (db.members || []).find((m) => m.phone_digits === custDigits) || null;
    return {
      ok: true,
      orderId,
      referralCode: refCode,
      referrerName: refName,
      couponDiscountBaht: discount,
      referrerCommissionBaht: commission,
      selfReferralBlocked: Boolean(blocked),
      orderStatus: 'pending',
      commissionStatus: commStatus,
      pointsEarned,
      voucherCodeUsed: voucherCode,
      pointsDiscountBaht: pointsDiscount,
      memberPhoneDigits: memberOwnerDigits,
      memberName: ownerMember ? ownerMember.name : (existingPartner ? existingPartner.name : null),
      isRegisteredPartner: Boolean(existingPartner),
      partnerLoggedIn: Boolean(ownerMember),
      hasPaymentSlip: Boolean(slipData),
      paymentSlipName: slipName,
      slipRiskLevel,
      slipRiskFlags,
      createdAt
    };
  }

  function buildDemoSlipSvgDataUrl(bankTitle, colorHex, amountBaht, senderName, refCode, dateStr, isSuspicious) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="470" viewBox="0 0 360 470">
      <rect width="360" height="470" rx="18" fill="#ffffff"/>
      <rect width="360" height="78" rx="18" fill="${colorHex}"/>
      <rect y="58" width="360" height="20" fill="${colorHex}"/>
      <text x="180" y="34" fill="#ffffff" font-family="sans-serif" font-size="18" font-weight="700" text-anchor="middle">${bankTitle}</text>
      <text x="180" y="58" fill="#e2f8ec" font-family="sans-serif" font-size="12" text-anchor="middle">${isSuspicious ? '⚠ ตัวอย่างสลิปต้องสงสัย (Demo Test)' : 'โอนเงินสำเร็จ • E-Slip Verified Demo'}</text>
      <circle cx="180" cy="116" r="22" fill="${isSuspicious ? '#fee2e2' : '#dcfce7'}"/>
      <text x="180" y="123" fill="${isSuspicious ? '#dc2626' : '#15803d'}" font-family="sans-serif" font-size="22" font-weight="700" text-anchor="middle">${isSuspicious ? '!' : '✓'}</text>
      <text x="180" y="162" fill="#0f172a" font-family="sans-serif" font-size="26" font-weight="800" text-anchor="middle">฿${Number(amountBaht || 0).toLocaleString('th-TH', { minimumFractionDigits: 2 })}</text>
      <text x="180" y="184" fill="#64748b" font-family="sans-serif" font-size="11" text-anchor="middle">${dateStr}</text>
      <line x1="28" y1="204" x2="332" y2="204" stroke="#e2e8f0" stroke-dasharray="5,4"/>
      <text x="28" y="232" fill="#64748b" font-family="sans-serif" font-size="11">จากผู้โอน</text>
      <text x="332" y="232" fill="#0f172a" font-family="sans-serif" font-size="13" font-weight="700" text-anchor="end">${senderName}</text>
      <text x="28" y="264" fill="#64748b" font-family="sans-serif" font-size="11">ไปยังบัญชีร้านค้า</text>
      <text x="332" y="264" fill="#0f172a" font-family="sans-serif" font-size="12" font-weight="700" text-anchor="end">บจก. ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป</text>
      <text x="332" y="282" fill="#475569" font-family="monospace" font-size="11" text-anchor="end">KBANK • 0982445671</text>
      <text x="28" y="314" fill="#64748b" font-family="sans-serif" font-size="11">เลขที่อ้างอิง (Ref)</text>
      <text x="332" y="314" fill="#0f172a" font-family="monospace" font-size="11" font-weight="700" text-anchor="end">${refCode}</text>
      <rect x="28" y="340" width="304" height="96" rx="12" fill="#f8fafc" stroke="#e2e8f0"/>
      <rect x="44" y="356" width="64" height="64" rx="6" fill="#0f172a"/>
      <rect x="52" y="364" width="18" height="18" fill="#ffffff"/>
      <rect x="82" y="364" width="18" height="18" fill="#ffffff"/>
      <rect x="52" y="394" width="18" height="18" fill="#ffffff"/>
      <rect x="78" y="390" width="10" height="10" fill="#ffffff"/>
      <text x="122" y="376" fill="#0f172a" font-family="sans-serif" font-size="12" font-weight="700">BOT Mini-QR ตรวจสอบสลิป</text>
      <text x="122" y="396" fill="#475569" font-family="monospace" font-size="10">Ref: ${refCode}</text>
      <text x="122" y="414" fill="${isSuspicious ? '#b91c1c' : '#15803d'}" font-family="sans-serif" font-size="10" font-weight="700">${isSuspicious ? '⚠ ตรวจพบ Metadata แก้ไขภาพ' : '✓ โครงสร้างสลิปธนาคารปกติ'}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function ensureDemoSlipsSeeded(db) {
    if (!db || !Array.isArray(db.orders)) return;
    if (db.orders.some((o) => o.payment_slip_data)) return;
    const transferOrders = db.orders.filter((o) => o.order_status !== 'cancelled' && String(o.payment_method || '').includes('โอน'));
    if (!transferOrders.length) return;
    const st = getSettings();
    const priceByB = {};
    (st.packages || []).forEach((p) => { if (!priceByB[p.bottles]) priceByB[p.bottles] = Number(p.price) || 1200; });
    const calcNet = (o) => Math.max(0, (priceByB[o.bottles] || o.bottles * 1200) - (Number(o.coupon_discount_baht) || 0) - (Number(o.points_discount_baht) || 0));

    // Sample 1: Pending slip with valid KBANK Mini-QR ready for Admin to inspect & approve!
    if (transferOrders[0]) {
      const o = transferOrders[0];
      const net = calcNet(o);
      o.payment_slip_data = buildDemoSlipSvgDataUrl('K PLUS • กสิกรไทย', '#138f2d', net, o.customer_name, '014251229900118822', o.created_at, false);
      o.payment_slip_name = `kplus-slip-${o.order_id}.png`;
      o.payment_verified = 0;
      o.payment_verified_at = '';
      o.slip_sha256 = 'a94f3c8e12b704d6f891a2c3e4567890abcd1234ef5678901234567890abcdef';
      o.slip_trans_ref = '014251229900118822';
      o.slip_sending_bank = 'ธนาคารกสิกรไทย (KBANK)';
      o.slip_risk_level = 'low';
      o.slip_risk_flags = JSON.stringify([
        '✓ พบ Mini-QR ธนาคารไทย: ธนาคารกสิกรไทย (KBANK) (Ref: 014251229900118822)',
        '✓ ไม่พบสลิปซ้ำในฐานข้อมูล และไม่พบร่องรอยโปรแกรมแต่งภาพ'
      ]);
    }
    // Sample 2: Pending high-risk slip (Photoshop metadata detected!) to demo Anti-Fake-Slip alert!
    if (transferOrders[1]) {
      const o = transferOrders[1];
      const net = calcNet(o);
      o.payment_slip_data = buildDemoSlipSvgDataUrl('SCB EASY • ไทยพาณิชย์', '#4e2a84', net, o.customer_name, '20261229SCB009911', o.created_at, true);
      o.payment_slip_name = `edited-slip-demo-${o.order_id}.png`;
      o.payment_verified = 0;
      o.payment_verified_at = '';
      o.slip_sha256 = 'c2b95bfad9aa776a991234567890abcdef1234567890abcdef1234567890aaaa';
      o.slip_trans_ref = '';
      o.slip_sending_bank = '';
      o.slip_risk_level = 'high';
      o.slip_risk_flags = JSON.stringify([
        '⚠️ พบร่องรอยโปรแกรมแต่งภาพในไฟล์ (Adobe Photoshop, Canva)',
        '🔍 ไม่พบ Mini-QR จากการสแกนเบื้องต้น (แนะนำแอดมินตรวจยอดกับแอปธนาคารก่อนอนุมัติ)'
      ]);
    }
    // Sample 3: Already verified slip so Verified KPI card shows real confirmed amount!
    if (transferOrders[2]) {
      const o = transferOrders[2];
      const net = calcNet(o);
      o.payment_slip_data = buildDemoSlipSvgDataUrl('K PLUS • กสิกรไทย', '#138f2d', net, o.customer_name, '014251228877665544', o.created_at, false);
      o.payment_slip_name = `kplus-verified-${o.order_id}.png`;
      o.payment_verified = 1;
      o.payment_verified_at = o.created_at;
      o.slip_sha256 = '77e210ab98cd76ef543210fedcba9876543210abcdef1234567890abcdef9988';
      o.slip_trans_ref = '014251228877665544';
      o.slip_sending_bank = 'ธนาคารกสิกรไทย (KBANK)';
      o.slip_risk_level = 'low';
      o.slip_risk_flags = JSON.stringify([
        '✓ พบ Mini-QR ธนาคารไทย: ธนาคารกสิกรไทย (KBANK) (Ref: 014251228877665544)',
        '✓ แอดมินตรวจสอบและยืนยันยอดเงินเข้าบัญชีเรียบร้อยแล้ว'
      ]);
    }
    save(db);
  }

  function buildDemoPayoutSlipSvgDataUrl(amountBaht, recipientName, bankLabel, accNo, refCode, dateStr) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="460" viewBox="0 0 360 460">
      <rect width="360" height="460" rx="18" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
      <rect width="360" height="74" rx="18" fill="#0C2152"/>
      <rect y="52" width="360" height="22" fill="#0C2152"/>
      <text x="24" y="34" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="700">สลิปโอนจ่ายค่าคอมมิชชั่น UTS Brand</text>
      <text x="24" y="56" fill="#dbeafe" font-family="sans-serif" font-size="12">✓ โอนเงินสำเร็จ • ${dateStr}</text>
      <circle cx="318" cy="38" r="16" fill="#22c55e"/>
      <text x="318" y="44" fill="#ffffff" font-family="sans-serif" font-size="18" font-weight="800" text-anchor="middle">✓</text>
      <text x="180" y="114" fill="#64748b" font-family="sans-serif" font-size="12" text-anchor="middle">ยอดโอนค่าคอมมิชชั่นให้ผู้แนะนำ</text>
      <text x="180" y="152" fill="#0C2152" font-family="sans-serif" font-size="32" font-weight="800" text-anchor="middle">฿${Number(amountBaht || 0).toLocaleString('th-TH')}.00</text>
      <line x1="28" y1="176" x2="332" y2="176" stroke="#e2e8f0" stroke-dasharray="5 5"/>
      <text x="28" y="206" fill="#64748b" font-family="sans-serif" font-size="11">จากบัญชีร้านค้า</text>
      <text x="332" y="206" fill="#0f172a" font-family="sans-serif" font-size="12" font-weight="700" text-anchor="end">บจก. ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป</text>
      <text x="28" y="238" fill="#64748b" font-family="sans-serif" font-size="11">ไปยังผู้แนะนำ</text>
      <text x="332" y="238" fill="#0f172a" font-family="sans-serif" font-size="12" font-weight="700" text-anchor="end">${recipientName}</text>
      <text x="28" y="268" fill="#64748b" font-family="sans-serif" font-size="11">ธนาคาร / เลขบัญชี</text>
      <text x="332" y="268" fill="#0f5132" font-family="monospace" font-size="11" font-weight="700" text-anchor="end">${bankLabel} • ${accNo}</text>
      <text x="28" y="300" fill="#64748b" font-family="sans-serif" font-size="11">เลขที่อ้างอิง (Ref)</text>
      <text x="332" y="300" fill="#0f172a" font-family="monospace" font-size="11" font-weight="700" text-anchor="end">${refCode}</text>
      <rect x="28" y="330" width="304" height="92" rx="12" fill="#f0fdf4" stroke="#bbf7d0"/>
      <text x="180" y="366" fill="#15803d" font-family="sans-serif" font-size="13" font-weight="800" text-anchor="middle">✓ โอนค่าคอมมิชชั่นเรียบร้อยแล้ว</text>
      <text x="180" y="388" fill="#166534" font-family="sans-serif" font-size="11" text-anchor="middle">บันทึกหลักฐานและวันเวลาโอนเข้าระบบอัตโนมัติ</text>
      <text x="180" y="408" fill="#475569" font-family="monospace" font-size="10" text-anchor="middle">${dateStr}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  function ensureDemoPayoutSlipsSeeded(db) {
    if (!db || !Array.isArray(db.orders)) return;
    const paidOrders = db.orders.filter((o) => o.commission_status === 'paid' && Number(o.referrer_commission_baht || 0) > 0);
    if (!paidOrders.length) return;
    const memberByCode = {};
    (db.members || []).forEach((m) => { memberByCode[m.referral_code] = m; });
    let changed = false;
    paidOrders.forEach((o) => {
      if (!o.payout_paid_at) {
        o.payout_paid_at = o.created_at || nowStr();
        changed = true;
      }
      if (!o.payout_slip_data) {
        const m = memberByCode[o.referral_code] || {};
        const bankShort = (m.bank_name || 'KBANK').replace(/^ธนาคาร/, '').slice(0, 18);
        const acc = m.bank_account_number || '0982445671';
        const rName = m.bank_account_name || o.referrer_name || o.referral_code;
        o.payout_slip_data = buildDemoPayoutSlipSvgDataUrl(
          o.referrer_commission_baht, rName, bankShort, acc, `PAY-${o.order_id.replace('ORD-', '')}`, o.payout_paid_at
        );
        o.payout_slip_name = `payout-slip-${o.order_id}.png`;
        o.payout_note = o.payout_note || 'โอนค่าคอมมิชชั่นรอบปกติเรียบร้อยแล้ว';
        changed = true;
      }
    });
    if (changed) save(db);
  }

  function ensurePointsSeeded(db) {
    ensureDemoSlipsSeeded(db);
    ensureDemoPayoutSlipsSeeded(db);
    if (!Array.isArray(db.pointTransactions) || !Array.isArray(db.vouchers)) {
      const ts = nowStr();
      db.pointTransactions = db.pointTransactions || [];
      db.vouchers = db.vouchers || [];
      if (db.pointTransactions.length === 0) {
        const st = getSettings();
        const ptsByB = {};
        (st.packages || []).forEach((p) => { if (!ptsByB[p.bottles]) ptsByB[p.bottles] = Number(p.pointsEarn) || 240; });
        (db.orders || []).forEach((o, i) => {
          if (!o.points_earned) o.points_earned = ptsByB[o.bottles] || (o.bottles * 240);
          if (o.order_status === 'delivered') {
            const pdig = normPhone(o.customer_phone);
            if (pdig) {
              db.pointTransactions.push({
                id: 100 + i,
                phone_digits: pdig,
                member_name: o.customer_name,
                tx_type: 'earn',
                points: o.points_earned,
                baht_value: Math.round((o.points_earned / POINTS_PER_BAHT) * 100) / 100,
                ref_id: o.order_id,
                note: `รับแต้มจากคำสั่งซื้อ ${o.order_id}`,
                created_at: o.created_at
              });
            }
          }
        });
        db.pointTransactions.unshift(
          { id: 903, phone_digits: '0891234567', member_name: 'คุณนัท', tx_type: 'bonus', points: 840, baht_value: 42, ref_id: 'CAMP-STAMP', note: 'โบนัสสะสมยอดซื้อประจำเดือน (ครบ 10 แสตมป์พร้อมแลก)', created_at: ts },
          { id: 902, phone_digits: '0891234567', member_name: 'คุณนัท', tx_type: 'redeem', points: -1000, baht_value: 50, ref_id: 'PTS-VIP50', note: 'แลกคูปองส่วนลดเงินสด ฿50 (PTS-VIP50)', created_at: ts },
          { id: 901, phone_digits: '0891234567', member_name: 'คุณนัท', tx_type: 'bonus', points: 1400, baht_value: 70, ref_id: 'CAMP-WELCOME', note: 'โบนัสต้อนรับสมาชิก VIP & สะสมแสตมป์ครบ 10 ดวง', created_at: ts }
        );
        db.vouchers.unshift({
          voucher_code: 'PTS-VIP50',
          phone_digits: '0891234567',
          member_name: 'คุณนัท',
          title: 'คูปองส่วนลดเงินสด ฿50 (แลก 1,000 แต้ม)',
          points_cost: 1000,
          discount_baht: 50,
          status: 'active',
          used_order_id: '',
          created_at: ts,
          used_at: ''
        });
        save(db);
      }
    }
    return db;
  }

  function creditOrderPointsDemo(db, row) {
    ensurePointsSeeded(db);
    const pts = Number(row.points_earned) || (Number(row.bottles || 1) * 240);
    if (pts <= 0) return 0;
    const pdig = normPhone(row.member_phone_digits || row.customer_phone);
    if (!pdig) return 0;
    if (db.pointTransactions.some((t) => t.tx_type === 'earn' && t.ref_id === row.order_id)) return 0;
    db.pointTransactions.unshift({
      id: Date.now(),
      phone_digits: pdig,
      member_name: row.customer_name || '',
      tx_type: 'earn',
      points: pts,
      baht_value: Math.round((pts / POINTS_PER_BAHT) * 100) / 100,
      ref_id: row.order_id,
      note: `รับแต้มจากคำสั่งซื้อ ${row.order_id} (${row.product})`,
      created_at: nowStr()
    });
    return pts;
  }

  function validateVoucher(vcode) {
    const db = ensurePointsSeeded(load());
    const clean = String(vcode || '').trim().toUpperCase();
    const v = (db.vouchers || []).find((x) => x.voucher_code === clean);
    if (!v) return { ok: false, error: `ไม่พบรหัสคูปอง ${clean} ในระบบ` };
    if (v.status !== 'active') return { ok: false, error: `คูปอง ${clean} ถูกใช้งานไปแล้ว` };
    return { ok: true, voucher: { voucherCode: v.voucher_code, title: v.title, pointsCost: v.points_cost, discountBaht: v.discount_baht, ownerName: v.member_name } };
  }

  function memberRedeemPoints(pointsCost, customTitle) {
    const digits = getMemberSessionDigits();
    if (!digits) return { ok: false, error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนแลกแต้มครับ' };
    const pts = Math.round(Number(pointsCost) || 0);
    if (pts < 200 || pts % POINTS_PER_BAHT !== 0) {
      return { ok: false, error: `ระบุแต้มขั้นต่ำ 200 แต้ม และเป็นทวีคูณของ ${POINTS_PER_BAHT} แต้ม (20 แต้ม = 1 บาท)` };
    }
    const db = ensurePointsSeeded(load());
    const m = (db.members || []).find((x) => x.phone_digits === digits);
    if (!m) return { ok: false, error: 'ไม่พบบัญชีสมาชิก' };
    const curBal = db.pointTransactions.filter((t) => t.phone_digits === digits).reduce((s, t) => s + Number(t.points || 0), 0);
    if (curBal < pts) return { ok: false, error: `แต้มสะสมไม่เพียงพอ (มี ${curBal.toLocaleString('th-TH')} แต้ม)` };

    const discountBaht = Math.floor(pts / POINTS_PER_BAHT);
    const title = String(customTitle || `คูปองส่วนลดเงินสด ฿${discountBaht.toLocaleString('th-TH')} (แลก ${pts.toLocaleString('th-TH')} แต้ม)`).trim();
    const vcode = `PTS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const ts = nowStr();
    const voucher = { voucher_code: vcode, phone_digits: digits, member_name: m.name, title, points_cost: pts, discount_baht: discountBaht, status: 'active', used_order_id: '', created_at: ts, used_at: '' };
    db.vouchers.unshift(voucher);
    db.pointTransactions.unshift({
      id: Date.now(), phone_digits: digits, member_name: m.name, tx_type: 'redeem',
      points: -pts, baht_value: discountBaht, ref_id: vcode, note: `แลก${title} (${vcode})`, created_at: ts
    });
    save(db);
    return { ok: true, voucher, availablePoints: curBal - pts };
  }

  function adminAdjustPoints(phoneDigits, points, note) {
    const pdig = normPhone(phoneDigits);
    const pts = Math.round(Number(points) || 0);
    if (!pdig || pts === 0) return { ok: false, error: 'กรุณาเลือกสมาชิกและระบุจำนวนแต้มที่ไม่ใช่ 0 ครับ' };
    const db = ensurePointsSeeded(load());
    const m = (db.members || []).find((x) => x.phone_digits === pdig);
    if (!m) return { ok: false, error: 'ไม่พบสมาชิกในระบบ' };
    db.pointTransactions.unshift({
      id: Date.now(), phone_digits: pdig, member_name: m.name,
      tx_type: pts > 0 ? 'bonus' : 'redeem',
      points: pts, baht_value: Math.round((Math.abs(pts) / POINTS_PER_BAHT) * 100) / 100,
      ref_id: `ADM-${String(Date.now()).slice(-5)}`, note: String(note || 'แอดมินปรับยอดแต้มแคมเปญ').trim(), created_at: nowStr()
    });
    save(db);
    const newBalance = db.pointTransactions.filter((t) => t.phone_digits === pdig).reduce((s, t) => s + Number(t.points || 0), 0);
    return { ok: true, phoneDigits: pdig, points: pts, newBalance };
  }

  function checkReferrerPayoutEligible(db, refCode) {
    const code = String(refCode || '').trim().toUpperCase();
    if (!code) return { eligible: false, error: '🔒 ไม่พบรหัสผู้แนะนำสำหรับออเดอร์นี้' };
    const m = (db.members || []).find((x) => x.referral_code === code);
    if (!m) {
      return { eligible: false, error: `🔒 ล็อกการโอน: ไม่พบบัญชีสมาชิกที่ลงทะเบียน KYC สำหรับรหัส ${code} กรุณาสร้างบัญชีสมาชิกและยืนยัน KYC ก่อนโอนครับ` };
    }
    if (m.kyc_status !== 'verified') {
      return { eligible: false, error: `🔒 ล็อกการโอน: ผู้แนะนำ ${m.name} (${code}) ยังไม่ผ่านการยืนยันตัวตน KYC กรุณาอนุมัติ KYC ก่อนโอนค่าคอมครับ` };
    }
    if (!String(m.bank_name || '').trim() || !String(m.bank_account_number || '').trim()) {
      return { eligible: false, error: `🔒 ล็อกการโอน: ผู้แนะนำ ${m.name} (${code}) ยังไม่ได้ผูกชื่อธนาคารและเลขที่บัญชีรับเงิน กรุณาระบุเลขบัญชีก่อนโอนครับ` };
    }
    return { eligible: true, member: m };
  }

  function updateOrder(orderId, action, extra = {}) {
    const db = load();
    const row = db.orders.find((o) => o.order_id === orderId);
    if (!row) return { ok: false, error: 'ไม่พบออเดอร์' };
    if (action === 'verify_payment') {
      row.payment_verified = 1;
      row.payment_verified_at = nowStr();
    } else if (action === 'update_shipping') {
      row.shipping_carrier = String(extra.shippingCarrier || '').trim();
      row.tracking_number = String(extra.trackingNumber || '').trim();
      row.tracking_url = String(extra.trackingUrl || '').trim();
      if (['pending', 'shipped', 'delivered'].includes(extra.orderStatus)) {
        row.order_status = extra.orderStatus;
      } else {
        row.order_status = 'shipped';
      }
      if (row.order_status === 'delivered' && row.referrer_commission_baht > 0 && row.commission_status !== 'paid') {
        row.commission_status = 'approved';
      }
    } else if (action === 'approve_delivery') {
      row.order_status = 'delivered';
      if (row.referrer_commission_baht > 0 && row.commission_status !== 'paid') row.commission_status = 'approved';
    } else if (action === 'mark_paid') {
      if (Number(row.referrer_commission_baht || 0) > 0) {
        const chk = checkReferrerPayoutEligible(db, row.referral_code);
        if (!chk.eligible) return { ok: false, code: 'PAYOUT_LOCKED_KYC_BANK', error: chk.error };
        row.commission_status = 'paid';
      }
      row.order_status = 'delivered';
      if (extra.payoutSlipData && String(extra.payoutSlipData).startsWith('data:image/')) {
        row.payout_slip_data = String(extra.payoutSlipData).slice(0, 900000);
      }
      if (extra.payoutSlipName) row.payout_slip_name = String(extra.payoutSlipName).slice(0, 120);
      if ('payoutNote' in extra) row.payout_note = String(extra.payoutNote || '').trim().slice(0, 300);
      row.payout_paid_at = nowStr();
      row.payout_failed_reason = '';
    } else if (action === 'mark_payout_failed') {
      const reason = String(extra.payoutFailedReason || '').trim().slice(0, 240) || 'เลขบัญชีธนาคารไม่ถูกต้อง / โอนไม่สำเร็จ';
      if (Number(row.referrer_commission_baht || 0) > 0) row.commission_status = 'failed';
      row.payout_failed_reason = reason;
      row.payout_paid_at = '';
    } else if (action === 'retry_payout') {
      if (Number(row.referrer_commission_baht || 0) > 0) row.commission_status = 'approved';
      row.payout_failed_reason = '';
    } else if (action === 'cancel_order') {
      row.order_status = 'cancelled';
      if (row.referrer_commission_baht > 0) row.commission_status = 'cancelled';
    }
    let pointsCredited = 0;
    if (row.order_status === 'delivered') {
      pointsCredited = creditOrderPointsDemo(db, row);
    }
    save(db);
    return {
      ok: true,
      orderId,
      orderStatus: row.order_status,
      commissionStatus: row.commission_status,
      shippingCarrier: row.shipping_carrier || '',
      trackingNumber: row.tracking_number || '',
      trackingUrl: row.tracking_url || '',
      paymentVerified: Boolean(row.payment_verified),
      paymentVerifiedAt: row.payment_verified_at || '',
      hasPayoutSlip: Boolean(row.payout_slip_data),
      payoutSlipName: row.payout_slip_name || '',
      payoutPaidAt: row.payout_paid_at || '',
      payoutNote: row.payout_note || '',
      payoutFailedReason: row.payout_failed_reason || '',
      pointsCredited
    };
  }

  function getReport() {
    const db = ensurePointsSeeded(load());
    const orders = db.orders;
    const referrers = db.referrers;
    const clicks = db.clicks;

    const active = orders.filter((o) => o.order_status !== 'cancelled');
    const refOrders = active.filter((o) => o.referral_code && !o.self_referral_blocked);
    const blocked = orders.filter((o) => o.self_referral_blocked);
    const totalClicks = clicks.length;
    const conversionRate = totalClicks > 0 ? Math.round((refOrders.length / totalClicks) * 1000) / 10 : 0;

    // Revenue calculation using current product settings
    const st = getSettings();
    const priceByBottles = {};
    (st.packages || []).forEach((pkg) => {
      const b = Number(pkg.bottles) || 1;
      const pr = Number(pkg.price) || 0;
      if (pr > 0 && !priceByBottles[b]) priceByBottles[b] = pr;
    });
    const defaultUnitPrice = priceByBottles[1] || 1200;

    function calcGross(o) {
      const b = Math.max(1, Number(o.bottles) || 1);
      const m = String(o.package_name || '').match(/฿([\d,]+)/);
      if (m) {
        const parsed = Number(m[1].replace(/,/g, ''));
        if (parsed > 0) return parsed;
      }
      if (priceByBottles[b]) return priceByBottles[b];
      return b * defaultUnitPrice;
    }

    const todayStr = nowStr().slice(0, 10);
    const monthStr = todayStr.slice(0, 7);
    const dailyMap = {};
    const monthlyMap = {};
    const todaySales = { orders: 0, bottles: 0, grossBaht: 0, discountBaht: 0, netBaht: 0, commissionBaht: 0 };
    const monthSales = { orders: 0, bottles: 0, grossBaht: 0, discountBaht: 0, netBaht: 0, commissionBaht: 0 };
    let totalGross = 0;
    let totalNet = 0;

    orders.forEach((o) => {
      const gross = calcGross(o);
      const disc = (Number(o.coupon_discount_baht) || 0) + (Number(o.points_discount_baht) || 0);
      const net = Math.max(0, gross - disc);
      const comm = o.commission_status !== 'cancelled' ? (Number(o.referrer_commission_baht) || 0) : 0;
      o.gross_baht = gross;
      o.net_baht = net;
      if (o.order_status === 'cancelled') return;

      totalGross += gross;
      totalNet += net;
      const dayKey = String(o.created_at || '').slice(0, 10) || todayStr;
      const monKey = dayKey.slice(0, 7);

      [[dailyMap, dayKey], [monthlyMap, monKey]].forEach(([map, key]) => {
        if (!map[key]) {
          map[key] = { period: key, orders: 0, bottles: 0, grossBaht: 0, discountBaht: 0, netBaht: 0, commissionBaht: 0 };
        }
        map[key].orders += 1;
        map[key].bottles += Number(o.bottles) || 0;
        map[key].grossBaht += gross;
        map[key].discountBaht += disc;
        map[key].netBaht += net;
        map[key].commissionBaht += comm;
      });

      if (dayKey === todayStr) {
        todaySales.orders += 1;
        todaySales.bottles += Number(o.bottles) || 0;
        todaySales.grossBaht += gross;
        todaySales.discountBaht += disc;
        todaySales.netBaht += net;
        todaySales.commissionBaht += comm;
      }
      if (monKey === monthStr) {
        monthSales.orders += 1;
        monthSales.bottles += Number(o.bottles) || 0;
        monthSales.grossBaht += gross;
        monthSales.discountBaht += disc;
        monthSales.netBaht += net;
        monthSales.commissionBaht += comm;
      }
    });

    const dailySales = Object.values(dailyMap).sort((a, b) => b.period.localeCompare(a.period));
    const monthlySales = Object.values(monthlyMap).sort((a, b) => b.period.localeCompare(a.period));

    const summary = {
      totalOrders: orders.length,
      activeOrders: active.length,
      referralOrders: refOrders.length,
      organicOrders: active.filter((o) => !o.referral_code).length,
      blockedSelfReferrals: blocked.length,
      totalBottles: active.reduce((s, o) => s + o.bottles, 0),
      totalClicks,
      conversionRate,
      totalGrossSalesBaht: totalGross,
      totalNetSalesBaht: totalNet,
      totalCouponDiscountBaht: active.reduce((s, o) => s + o.coupon_discount_baht, 0),
      pendingCommissionBaht: orders.filter((o) => o.commission_status === 'pending').reduce((s, o) => s + o.referrer_commission_baht, 0),
      approvedCommissionBaht: orders.filter((o) => o.commission_status === 'approved').reduce((s, o) => s + o.referrer_commission_baht, 0),
      failedCommissionBaht: orders.filter((o) => o.commission_status === 'failed').reduce((s, o) => s + o.referrer_commission_baht, 0),
      paidCommissionBaht: orders.filter((o) => o.commission_status === 'paid').reduce((s, o) => s + o.referrer_commission_baht, 0),
      totalReferrers: referrers.length,
      todayDate: todayStr,
      currentMonth: monthStr,
      todaySales,
      monthSales
    };

    const refMap = {};
    referrers.forEach((r) => {
      refMap[r.code] = {
        code: r.code, name: r.name, contact: r.contact,
        clicks: 0, orders: 0, bottles: 0,
        pendingBaht: 0, approvedBaht: 0, failedBaht: 0, paidBaht: 0, totalEarnedBaht: 0, blockedAttempts: 0
      };
    });
    clicks.forEach((c) => {
      if (!refMap[c.referral_code]) {
        refMap[c.referral_code] = {
          code: c.referral_code, name: c.referrer_name || c.referral_code, contact: '-',
          clicks: 0, orders: 0, bottles: 0,
          pendingBaht: 0, approvedBaht: 0, failedBaht: 0, paidBaht: 0, totalEarnedBaht: 0, blockedAttempts: 0
        };
      }
      refMap[c.referral_code].clicks += 1;
    });
    orders.forEach((o) => {
      if (!o.referral_code) return;
      if (!refMap[o.referral_code]) {
        refMap[o.referral_code] = {
          code: o.referral_code, name: o.referrer_name || o.referral_code, contact: '-',
          clicks: 0, orders: 0, bottles: 0,
          pendingBaht: 0, approvedBaht: 0, failedBaht: 0, paidBaht: 0, totalEarnedBaht: 0, blockedAttempts: 0
        };
      }
      const entry = refMap[o.referral_code];
      if (o.self_referral_blocked) { entry.blockedAttempts += 1; return; }
      if (o.order_status === 'cancelled') return;
      entry.orders += 1;
      entry.bottles += o.bottles;
      if (o.commission_status === 'pending') entry.pendingBaht += o.referrer_commission_baht;
      else if (o.commission_status === 'approved') entry.approvedBaht += o.referrer_commission_baht;
      else if (o.commission_status === 'failed') entry.failedBaht += o.referrer_commission_baht;
      else if (o.commission_status === 'paid') entry.paidBaht += o.referrer_commission_baht;
      entry.totalEarnedBaht = entry.pendingBaht + entry.approvedBaht + entry.failedBaht + entry.paidBaht;
    });

    const memberByCode = {};
    (db.members || []).forEach((m) => { memberByCode[m.referral_code] = m; });

    const leaderboard = Object.values(refMap).sort((a, b) =>
      (b.totalEarnedBaht - a.totalEarnedBaht) || (b.orders - a.orders) || (b.clicks - a.clicks)
    ).map((item) => {
      const m = memberByCode[item.code];
      return {
        ...item,
        memberPhoneDigits: m ? m.phone_digits : '',
        kycStatus: m ? m.kyc_status : 'unverified',
        bankName: m ? m.bank_name : '',
        bankAccountNumber: m ? m.bank_account_number : '',
        bankAccountName: m ? m.bank_account_name : '',
        promptpay: m ? m.promptpay : ''
      };
    });

    const pointTxs = db.pointTransactions || [];
    const vouchers = db.vouchers || [];
    const ptsByMem = {};
    pointTxs.forEach((t) => { ptsByMem[t.phone_digits] = (ptsByMem[t.phone_digits] || 0) + Number(t.points || 0); });

    const enrichedMembers = (db.members || []).map((m) => {
      const mOrders = orders.filter((o) => normPhone(o.customer_phone) === m.phone_digits && o.order_status !== 'cancelled');
      const refEntry = refMap[m.referral_code];
      const safe = { ...m };
      delete safe.password_hash;
      return {
        ...safe,
        myOrdersCount: mOrders.length,
        myTotalBottles: mOrders.reduce((s, o) => s + (Number(o.bottles) || 0), 0),
        refClicks: refEntry ? refEntry.clicks : 0,
        refOrdersCount: refEntry ? refEntry.orders : 0,
        pendingBaht: refEntry ? refEntry.pendingBaht : 0,
        approvedBaht: refEntry ? refEntry.approvedBaht : 0,
        failedBaht: refEntry ? refEntry.failedBaht : 0,
        paidBaht: refEntry ? refEntry.paidBaht : 0,
        totalEarnedBaht: refEntry ? refEntry.totalEarnedBaht : 0,
        availablePoints: Math.max(0, ptsByMem[m.phone_digits] || 0),
        hasPassword: true
      };
    });

    const totalPtsEarned = pointTxs.filter((t) => t.points > 0).reduce((s, t) => s + Number(t.points), 0);
    const totalPtsRedeemed = pointTxs.filter((t) => t.points < 0).reduce((s, t) => s + Math.abs(Number(t.points)), 0);
    const circulatingPts = Math.max(0, pointTxs.reduce((s, t) => s + Number(t.points), 0));
    const pointsSummary = {
      totalEarnedPoints: totalPtsEarned,
      totalRedeemedPoints: totalPtsRedeemed,
      circulatingPoints: circulatingPts,
      liabilityBaht: Math.round((circulatingPts / POINTS_PER_BAHT) * 100) / 100,
      redeemedBaht: Math.round((totalPtsRedeemed / POINTS_PER_BAHT) * 100) / 100,
      totalVouchers: vouchers.length,
      activeVouchers: vouchers.filter((v) => v.status === 'active').length,
      usedVouchers: vouchers.filter((v) => v.status === 'used').length,
      pointsPerBaht: POINTS_PER_BAHT
    };

    return {
      ok: true,
      mode: 'static_demo',
      summary,
      salesBreakdown: { daily: dailySales, monthly: monthlySales },
      leaderboard,
      members: enrichedMembers,
      products: st.packages || [],
      orders,
      clicks,
      recentClicks: clicks.slice(0, 20),
      pointsSummary,
      pointTransactions: pointTxs,
      vouchers
    };
  }

  // --- Member Portal Static Demo Methods ---
  async function memberRegister(name, phone, password) {
    const cleanName = String(name || '').trim();
    const digits = normPhone(phone);
    if (!cleanName || digits.length < 9 || String(password || '').length < 4) {
      return { ok: false, error: 'กรุณากรอกชื่อ เบอร์โทรให้ถูกต้อง และรหัสผ่านอย่างน้อย 4 ตัวอักษร' };
    }
    const db = load();
    db.members = db.members || [];
    if (db.members.find((m) => m.phone_digits === digits)) {
      return { ok: false, error: 'เบอร์โทรนี้สมัครสมาชิกไว้แล้ว กรุณาเข้าสู่ระบบครับ' };
    }
    const existingRef = (db.referrers || []).find((r) => r.contact_digits === digits);
    const refCode = existingRef ? existingRef.code : `UTS-${digits.slice(-4)}`;
    const hash = await sha256Hex(`${AUTH_SALT}:${password}`);
    const ts = nowStr();
    if (!existingRef) {
      db.referrers.unshift({ code: refCode, name: cleanName, contact: phone, contact_digits: digits, created_at: ts });
    }
    db.members.unshift({
      phone_digits: digits, phone_display: phone, name: cleanName, password_hash: hash, referral_code: refCode,
      kyc_status: 'unverified', kyc_full_name: '', kyc_id_masked: '', kyc_dob: '', kyc_doc_name: '',
      bank_name: '', bank_account_name: '', bank_account_number: '', promptpay: '', created_at: ts, updated_at: ts
    });
    save(db);
    setMemberSession(digits);
    return { ok: true, authenticated: true, phone, name: cleanName, referralCode: refCode };
  }

  async function memberLogin(phone, password) {
    const digits = normPhone(phone);
    if (!digits || !password) return { ok: false, error: 'กรุณากรอกเบอร์โทรศัพท์และรหัสผ่าน' };
    const db = load();
    const m = (db.members || []).find((x) => x.phone_digits === digits);
    const hash = await sha256Hex(`${AUTH_SALT}:${password}`);
    if (!m || m.password_hash !== hash) {
      return { ok: false, error: 'เบอร์โทรศัพท์หรือรหัสผ่านไม่ถูกต้อง' };
    }
    setMemberSession(digits);
    return { ok: true, authenticated: true, phone: m.phone_display, name: m.name, referralCode: m.referral_code };
  }

  function memberLogout() {
    try { sessionStorage.removeItem(MEMBER_SESSION_KEY); } catch { /* ignore */ }
    return { ok: true, authenticated: false };
  }

  function memberSaveKycBank(payload) {
    const digits = getMemberSessionDigits();
    if (!digits) return { ok: false, error: 'กรุณาเข้าสู่ระบบสมาชิกก่อนครับ' };
    const db = load();
    const m = (db.members || []).find((x) => x.phone_digits === digits);
    if (!m) return { ok: false, error: 'ไม่พบข้อมูลสมาชิก' };
    if (payload.kycFullName) m.kyc_full_name = String(payload.kycFullName).trim();
    if (payload.kycIdCard) m.kyc_id_masked = maskIdCard(payload.kycIdCard);
    if (payload.kycDob) m.kyc_dob = String(payload.kycDob).trim();
    if (payload.kycDocName) m.kyc_doc_name = String(payload.kycDocName).trim();
    m.bank_name = String(payload.bankName || '').trim();
    m.bank_account_name = String(payload.bankAccountName || '').trim();
    m.bank_account_number = String(payload.bankAccountNumber || '').trim();
    m.promptpay = String(payload.promptpay || '').trim();
    if (m.kyc_full_name && m.kyc_id_masked && (m.kyc_status === 'unverified' || m.kyc_status === 'rejected')) {
      m.kyc_status = 'pending';
    }
    m.updated_at = nowStr();
    save(db);
    return { ok: true, kycStatus: m.kyc_status, kycIdMasked: m.kyc_id_masked };
  }

  function validateAdminPassword(pw) {
    const s = String(pw || '');
    if (s.length < 6) return 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษรครับ';
    if (/\s/.test(s)) return 'รหัสผ่านต้องไม่มีช่องว่างครับ';
    return null;
  }

  async function adminCreateMember(payload) {
    const cleanName = String(payload.name || '').trim();
    const phone = String(payload.phone || '').trim();
    const digits = normPhone(phone);
    if (!cleanName || digits.length < 9) {
      return { ok: false, error: 'กรุณากรอกชื่อและเบอร์โทรศัพท์ให้ถูกต้อง (อย่างน้อย 9-10 หลัก)' };
    }
    const pwErr = validateAdminPassword(payload.password);
    if (pwErr) return { ok: false, error: pwErr };

    const db = load();
    db.members = db.members || [];
    if (db.members.find((x) => x.phone_digits === digits)) {
      return { ok: false, error: 'เบอร์โทรนี้มีบัญชีสมาชิกอยู่ในระบบแล้วครับ' };
    }
    const existingRef = (db.referrers || []).find((r) => r.contact_digits === digits);
    const refCode = existingRef ? existingRef.code : `UTS-${digits.slice(-4)}`;
    const hash = await sha256Hex(`${AUTH_SALT}:${payload.password}`);
    const ts = nowStr();
    if (!existingRef) {
      db.referrers.unshift({ code: refCode, name: cleanName, contact: phone, contact_digits: digits, created_at: ts });
    }
    const kycStatus = ['verified', 'pending', 'rejected', 'unverified'].includes(payload.kycStatus) ? payload.kycStatus : 'unverified';
    db.members.unshift({
      phone_digits: digits,
      phone_display: phone,
      name: cleanName,
      password_hash: hash,
      referral_code: refCode,
      kyc_status: kycStatus,
      kyc_full_name: String(payload.kycFullName || '').trim(),
      kyc_id_masked: '',
      kyc_dob: '',
      kyc_doc_name: '',
      bank_name: String(payload.bankName || '').trim(),
      bank_account_name: String(payload.bankAccountName || '').trim(),
      bank_account_number: String(payload.bankAccountNumber || '').trim(),
      promptpay: String(payload.promptpay || phone).trim(),
      created_at: ts,
      updated_at: ts
    });
    save(db);
    return { ok: true, phoneDigits: digits, referralCode: refCode, name: cleanName };
  }

  async function adminUpdateMember(phoneDigits, payload) {
    const db = load();
    const digits = normPhone(phoneDigits);
    const m = (db.members || []).find((x) => x.phone_digits === digits);
    if (!m) return { ok: false, error: 'ไม่พบข้อมูลสมาชิก' };

    if ('name' in payload) {
      const n = String(payload.name || '').trim();
      if (!n) return { ok: false, error: 'ชื่อสมาชิกต้องไม่เป็นค่าว่าง' };
      m.name = n;
      const refRow = (db.referrers || []).find((r) => r.code === m.referral_code);
      if (refRow) refRow.name = n;
    }
    if ('kycStatus' in payload) {
      if (!['verified', 'pending', 'rejected', 'unverified'].includes(payload.kycStatus)) {
        return { ok: false, error: 'Invalid KYC status' };
      }
      m.kyc_status = payload.kycStatus;
    }
    if ('kycFullName' in payload) m.kyc_full_name = String(payload.kycFullName || '').trim();
    if ('kycDob' in payload) m.kyc_dob = String(payload.kycDob || '').trim();
    if ('bankName' in payload) m.bank_name = String(payload.bankName || '').trim();
    if ('bankAccountName' in payload) m.bank_account_name = String(payload.bankAccountName || '').trim();
    if ('bankAccountNumber' in payload) m.bank_account_number = String(payload.bankAccountNumber || '').trim();
    if ('promptpay' in payload) m.promptpay = String(payload.promptpay || '').trim();

    let passwordReset = false;
    if ('newPassword' in payload && payload.newPassword !== undefined && payload.newPassword !== null) {
      const pwErr = validateAdminPassword(payload.newPassword);
      if (pwErr) return { ok: false, error: pwErr };
      m.password_hash = await sha256Hex(`${AUTH_SALT}:${payload.newPassword}`);
      passwordReset = true;
      try {
        if (getMemberSessionDigits() === digits) {
          sessionStorage.removeItem(MEMBER_SESSION_KEY);
        }
      } catch { /* ignore */ }
    }
    m.updated_at = nowStr();
    save(db);
    return { ok: true, phoneDigits: m.phone_digits, kycStatus: m.kyc_status, passwordReset };
  }

  function adminUpdateMemberKyc(phoneDigits, kycStatus) {
    const db = load();
    const m = (db.members || []).find((x) => x.phone_digits === normPhone(phoneDigits));
    if (!m) return { ok: false, error: 'ไม่พบข้อมูลสมาชิก' };
    m.kyc_status = kycStatus;
    m.updated_at = nowStr();
    save(db);
    return { ok: true, phoneDigits: m.phone_digits, kycStatus };
  }

  function getMemberMe() {
    const digits = getMemberSessionDigits();
    if (!digits) return { ok: true, authenticated: false };
    const db = ensurePointsSeeded(load());
    const m = (db.members || []).find((x) => x.phone_digits === digits);
    if (!m) return { ok: true, authenticated: false };

    const st = getSettings();
    const priceByBottles = {};
    (st.packages || []).forEach((pkg) => {
      const b = Number(pkg.bottles) || 1;
      const pr = Number(pkg.price) || 0;
      if (pr > 0 && !priceByBottles[b]) priceByBottles[b] = pr;
    });
    const defaultUnit = priceByBottles[1] || 1200;

    const myOrders = [];
    const commissions = [];
    const commDaily = {};
    (db.orders || []).forEach((o) => {
      const b = Math.max(1, Number(o.bottles) || 1);
      const gross = priceByBottles[b] || (b * defaultUnit);
      const disc = Number(o.coupon_discount_baht) || 0;
      const enriched = { ...o, gross_baht: gross, net_baht: Math.max(0, gross - disc) };
      const ownerDig = normPhone(o.member_phone_digits || '');
      if (ownerDig ? ownerDig === digits : normPhone(o.customer_phone) === digits) myOrders.push(enriched);
      if (o.referral_code === m.referral_code && !o.self_referral_blocked) {
        const c = {
          orderId: o.order_id, createdAt: o.created_at, friendName: maskFriendName(o.customer_name),
          bottles: o.bottles, packageName: o.package_name, commissionBaht: Number(o.referrer_commission_baht) || 0,
          orderStatus: o.order_status, commissionStatus: o.commission_status,
          payoutSlipData: o.payout_slip_data || '',
          payoutSlipName: o.payout_slip_name || '',
          payoutPaidAt: o.payout_paid_at || '',
          payoutNote: o.payout_note || '',
          payoutFailedReason: o.payout_failed_reason || ''
        };
        commissions.push(c);
        if (o.order_status !== 'cancelled') {
          const day = String(o.created_at || '').slice(0, 10);
          commDaily[day] = (commDaily[day] || 0) + c.commissionBaht;
        }
      }
    });

    const clicks = (db.clicks || []).filter((c) => c.referral_code === m.referral_code);
    const activeRef = commissions.filter((c) => c.orderStatus !== 'cancelled');
    const pendingComm = commissions.filter((c) => c.commissionStatus === 'pending').reduce((s, c) => s + c.commissionBaht, 0);
    const approvedComm = commissions.filter((c) => c.commissionStatus === 'approved').reduce((s, c) => s + c.commissionBaht, 0);
    const failedComm = commissions.filter((c) => c.commissionStatus === 'failed').reduce((s, c) => s + c.commissionBaht, 0);
    const paidComm = commissions.filter((c) => c.commissionStatus === 'paid').reduce((s, c) => s + c.commissionBaht, 0);

    const memTxs = (db.pointTransactions || []).filter((t) => t.phone_digits === digits);
    const memVouchers = (db.vouchers || []).filter((v) => v.phone_digits === digits);
    const earnedPts = memTxs.filter((t) => t.points > 0).reduce((s, t) => s + Number(t.points), 0);
    const redeemedPts = memTxs.filter((t) => t.points < 0).reduce((s, t) => s + Math.abs(Number(t.points)), 0);
    const availPts = Math.max(0, memTxs.reduce((s, t) => s + Number(t.points), 0));
    const pendingPts = myOrders.filter((o) => o.order_status === 'pending' || o.order_status === 'shipped').reduce((s, o) => s + (Number(o.points_earned) || 0), 0);

    return {
      ok: true,
      authenticated: true,
      member: {
        phone: m.phone_display, phoneDigits: m.phone_digits, name: m.name, referralCode: m.referral_code,
        kycStatus: m.kyc_status, kycFullName: m.kyc_full_name, kycIdMasked: m.kyc_id_masked,
        kycDob: m.kyc_dob, kycDocName: m.kyc_doc_name, bankName: m.bank_name,
        bankAccountName: m.bank_account_name, bankAccountNumber: m.bank_account_number,
        promptpay: m.promptpay, updatedAt: m.updated_at
      },
      summary: {
        myOrdersCount: myOrders.length,
        myTotalBottles: myOrders.filter((o) => o.order_status !== 'cancelled').reduce((s, o) => s + o.bottles, 0),
        myShippingCount: myOrders.filter((o) => o.order_status === 'shipped').length,
        refClicks: clicks.length,
        refOrdersCount: activeRef.length,
        conversionRate: clicks.length > 0 ? Math.round((activeRef.length / clicks.length) * 1000) / 10 : 0,
        pendingCommBaht: pendingComm,
        approvedCommBaht: approvedComm,
        failedCommBaht: failedComm,
        paidCommBaht: paidComm,
        totalEarnedBaht: pendingComm + approvedComm + failedComm + paidComm,
        discountPerBottle: st.discountPerBottle,
        commissionPerBottle: st.commissionPerBottle
      },
      myOrders,
      commissions,
      commissionDaily: Object.entries(commDaily).sort((a, b) => a[0].localeCompare(b[0])).map(([period, amount]) => ({ period, amount })),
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
        stampsReadySets: Math.floor(availPts / (STAMP_UNIT_POINTS * STAMP_TARGET))
      },
      pointTransactions: memTxs,
      vouchers: memVouchers
    };
  }

  function exportCsv() {
    const db = load();
    const header = ['order_id', 'created_at', 'customer_name', 'customer_phone', 'package_name', 'bottles', 'payment_method', 'referral_code', 'referrer_name', 'coupon_discount_baht', 'referrer_commission_baht', 'self_referral_blocked', 'order_status', 'commission_status', 'shipping_carrier', 'tracking_number', 'tracking_url', 'has_payment_slip', 'payment_verified', 'payment_verified_at'];
    const escCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = db.orders.map((r) => [
      r.order_id, r.created_at, r.customer_name, r.customer_phone, r.package_name, r.bottles,
      r.payment_method, r.referral_code || '', r.referrer_name || '', r.coupon_discount_baht,
      r.referrer_commission_baht, r.self_referral_blocked, r.order_status, r.commission_status,
      r.shipping_carrier || '', r.tracking_number || '', r.tracking_url || '',
      r.payment_slip_data ? 'yes' : 'no', r.payment_verified ? 'verified' : 'unverified', r.payment_verified_at || ''
    ].map(escCsv).join(','));
    const csv = '\ufeff' + [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'uts_brand_orders.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 200);
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  function adminBulkImportProducts(items, stockMode = 'replace') {
    if (!Array.isArray(items) || !items.length) {
      return { ok: false, error: 'ไม่มีรายการสินค้าสำหรับนำเข้า' };
    }
    const st = getSettings();
    const cats = Array.isArray(st.categories) ? [...st.categories] : [...DEFAULT_SETTINGS.categories];
    const pkgs = Array.isArray(st.packages) ? st.packages.map((p) => ({ ...p })) : [];
    const bySku = {};
    pkgs.forEach((p) => {
      const k = String(p.sku || '').trim().toUpperCase();
      if (k) bySku[k] = p;
    });

    let created = 0, updated = 0, skipped = 0;
    items.forEach((raw, idx) => {
      if (!raw || typeof raw !== 'object') { skipped += 1; return; }
      const name = String(raw.name || '').trim();
      let sku = String(raw.sku || '').trim().toUpperCase();
      if (!name && !sku) { skipped += 1; return; }
      if (!sku) sku = `SYN-IMP-${String(Date.now()).slice(-4)}-${String(idx + 1).padStart(2, '0')}`;

      const cat = String(raw.category || cats[0] || 'สินค้าทั่วไป').trim();
      if (cat && !cats.includes(cat)) cats.push(cat);

      const price = Math.max(0, Math.round(Number(raw.price) || 0));
      const comparePrice = Math.max(0, Math.round(Number(raw.comparePrice) || 0));
      const discountBaht = Math.max(0, Math.round(Number(raw.discountBaht ?? 100) || 0));
      const commissionBaht = Math.max(0, Math.round(Number(raw.commissionBaht ?? 100) || 0));
      const stockIn = Math.max(0, Math.round(Number(raw.stock ?? 20) || 0));
      const minStock = Math.max(0, Math.round(Number(raw.minStock ?? 10) || 0));
      const bottles = Math.max(1, Math.round(Number(raw.bottles) || 1));
      const unitLabel = String(raw.unitLabel || `${bottles} ชิ้น/กล่อง`).trim();
      const sub = String(raw.sub || '').trim();
      const badge = String(raw.badge || '').trim();
      const image = String(raw.image || '').trim() || 'assets/images/products/syn-biota-14.png';
      const status = raw.status === 'hidden' ? 'hidden' : 'active';

      if (bySku[sku]) {
        const t = bySku[sku];
        if (name) t.name = name;
        if (cat) t.category = cat;
        if (price > 0) t.price = price;
        if (comparePrice > 0) t.comparePrice = comparePrice;
        if (raw.discountBaht !== undefined) t.discountBaht = discountBaht;
        if (raw.commissionBaht !== undefined) t.commissionBaht = commissionBaht;
        t.stock = stockMode === 'add' ? Math.max(0, Number(t.stock) || 0) + stockIn : stockIn;
        t.minStock = minStock;
        if (raw.unitLabel) t.unitLabel = unitLabel;
        if (sub) t.sub = sub;
        if (badge) t.badge = badge;
        if (raw.image) t.image = image;
        t.status = status;
        updated += 1;
      } else {
        const nextItem = {
          id: `prod-imp-${Date.now()}-${idx + 1}`,
          sku, category: cat, bottles, unitLabel,
          name: name || `สินค้า ${sku}`,
          sub, price, comparePrice, discountBaht, commissionBaht, stock: stockIn, minStock, status, badge, image
        };
        pkgs.push(nextItem);
        bySku[sku] = nextItem;
        created += 1;
      }
    });

    const saved = saveSettings({ ...st, categories: cats, packages: pkgs });
    return { ok: true, created, updated, skipped, totalProducts: pkgs.length, settings: saved.settings };
  }

  function adminUpdateStock(prodId, payload) {
    const st = getSettings();
    const target = (st.packages || []).find((p) => String(p.id) === String(prodId));
    if (!target) return { ok: false, error: 'ไม่พบสินค้าที่ต้องการแก้ไขสต็อก' };
    if ('stock' in payload) target.stock = Math.max(0, Number(payload.stock) || 0);
    if ('minStock' in payload) target.minStock = Math.max(0, Number(payload.minStock) || 0);
    if ('status' in payload && ['active', 'hidden'].includes(payload.status)) target.status = payload.status;
    saveSettings(st);
    return { ok: true, product: target };
  }

  function payAllApprovedForReferrer(code, extra = {}) {
    const clean = String(code || '').trim().toUpperCase();
    const db = load();
    const chk = checkReferrerPayoutEligible(db, clean);
    if (!chk.eligible) return { ok: false, code: 'PAYOUT_LOCKED_KYC_BANK', error: chk.error };
    const paidAt = nowStr();
    let paidOrders = 0;
    (db.orders || []).forEach((o) => {
      if (o.referral_code === clean && (o.commission_status === 'approved' || o.commission_status === 'failed') && !o.self_referral_blocked) {
        o.commission_status = 'paid';
        o.order_status = 'delivered';
        o.payout_paid_at = paidAt;
        o.payout_failed_reason = '';
        if (extra.payoutSlipData && String(extra.payoutSlipData).startsWith('data:image/')) {
          o.payout_slip_data = String(extra.payoutSlipData).slice(0, 900000);
        }
        if (extra.payoutSlipName) o.payout_slip_name = String(extra.payoutSlipName).slice(0, 120);
        if (extra.payoutNote) o.payout_note = String(extra.payoutNote).trim().slice(0, 300);
        paidOrders += 1;
      }
    });
    save(db);
    return { ok: true, code: clean, paidOrders, payoutPaidAt: paidAt };
  }

  return {
    upsertReferrer, trackClick, createOrder, updateOrder, getReport, exportCsv, payAllApprovedForReferrer, adminUpdateStock, adminBulkImportProducts,
    validateVoucher, memberRedeemPoints, adminAdjustPoints,
    getSettings, saveSettings, resetSettings, login, logout, getAuth,
    memberRegister, memberLogin, memberLogout, memberSaveKycBank, adminUpdateMemberKyc, adminCreateMember, adminUpdateMember, getMemberMe
  };
})();
