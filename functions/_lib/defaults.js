// Auto-synced from server.py DEFAULT_SETTINGS (14 UTS Brand SKUs + Theme + Payment + LINE Plugin)
export const DEFAULT_SETTINGS = {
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
    "paymentNote": "โอนชำระผ่าน PromptPay QR แล้วแนบสลิป ระบบตรวจสอบและจัดส่งภายใน 24 ชม.",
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
