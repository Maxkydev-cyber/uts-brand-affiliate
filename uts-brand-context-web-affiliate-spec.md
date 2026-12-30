# UTS Brand — Web Affiliate Project Context & Execution Spec

> **Purpose:** ไฟล์บริบทหลัก (Source of Truth) สำหรับส่งมอบให้ **Eva AI ใน Google Antigravity** เพื่อใช้พัฒนา **Web Affiliate Platform** ของแบรนด์อาหารเสริม **UTS Brand** (ประเทศไทย)

---

## 1. ข้อมูลแบรนด์และตัวตนทางธุรกิจ (Brand Identity)

* **ชื่อแบรนด์:** UTS Brand (ยูทีเอส แบรนด์)
* **นิติบุคคลเจ้าของแบรนด์:** บริษัท ยูทีเอส โปรดัก อินเตอร์ กรุ๊ป จำกัด
* **เว็บไซต์ทางการ:** `https://utsbrand.com`
* **เพจทางการ (Facebook):** `https://www.facebook.com/utsbrandofficial`
* **หมวดหมู่สินค้า:** ผลิตภัณฑ์เสริมอาหารและดูแลสุขภาพ (Multi-SKU Health Supplements)
* **จุดขายหลัก (Core Positioning):**
  * พัฒนาสูตรโดยทีมเภสัชกร
  * ผลิตภายใต้มาตรฐานโรงงาน **GHPs / HACCP**
  * มีโครงสร้างสินค้าครอบคลุมหลายกลุ่มเป้าหมาย (Multi-SKU) และมีทั้งราคาปลีก / ราคาสมาชิก / ชุดเซต (Bundles)

---

## 2. สรุปคอมเมนต์/รีวิวสาธารณะ & กฎป้องกันความสับสน (Guardrails)

* **สถานะรีวิว/เสียงผู้บริโภคภายนอก:**
  * ไม่พบฐานข้อมูลรีวิวอิสระหรือกระทู้สาธารณะจำนวนมากที่เป็นเอกฉันท์สำหรับ UTS Brand (ไทย)
  * **กฎเหล็กสำหรับ AI:** *ห้าม* สร้างรีวิวปลอม (Fabricated Testimonials), *ห้าม* ปั้นคะแนนดาวปลอม และ *ห้าม* เคลมตัวเลขผู้ใช้เกินจริง
* **Entity Disambiguation (สำคัญมาก):**
  * ห้ามนำข้อมูล บทความ หรือรีวิวของแบรนด์อื่นที่ใช้ตัวย่อ **"UTS"** ในต่างประเทศ (เช่น โบรกเกอร์/ฟอเร็กซ์, บริการขนส่ง หรือบริษัททัวร์) มาปะปนกับ UTS Brand (อาหารเสริมไทย) โดยเด็ดขาด
* **Compliance & Advertising Safety:**
  * ทุกหน้าสินค้าและ Landing Page ต้องแสดงข้อความกำกับมาตรฐาน: *"ผลิตภัณฑ์เสริมอาหาร ไม่มีผลในการป้องกันหรือรักษาโรค"*
  * หลีกเลี่ยงคำเคลมเชิงรักษาโรค (เช่น หายขาด, รักษา, ป้องกันโรค) ให้ใช้ภาษาด้านการดูแลสุขภาพและโภชนาการตามส่วนประกอบจริง

---

## 3. รายการสินค้าเบื้องต้น (Multi-SKU Catalog Mapping)

> **หมายเหตุ:** ควรตรวจสอบราคาปลีก ราคาสมาชิก เลขที่ อย. และสถานะสต็อกล่าสุดจากหน้าเว็บ/หลังบ้าน `utsbrand.com` ก่อนเปิดขายจริง

| กลุ่มเป้าหมาย (Goal Hub) | ตัวอย่าง SKU | แนวทางการจัดวางบนเว็บ |
| :--- | :--- | :--- |
| **ลำไส้ & ขับถ่าย / ไฟเบอร์** | SYN Biota14, S Togee | แนะนำจับคู่เซตดูแลระบบทางเดินอาหาร |
| **ภูมิคุ้มกัน & ฟื้นฟู** | Larch Arabinogalactan, AS Capsule | เน้นจุดขายสารสกัดและมาตรฐานการผลิต |
| **ผิวพรรณ & คอลลาเจน** | Pure Collagen Tripeptide, Rosehip Extract Plus | แยกชุดทดลอง 1 กล่อง vs เซต 3 กล่อง |
| **ดวงตา & การใช้งานหน้าจอ** | Lutein Complex Plus | เหมาะทำ Ad Landing Page เฉพาะกลุ่ม |
| **การนอน & พักผ่อน** | Dee Nigh | เน้นโภชนาการเพื่อการพักผ่อน |
| **โภชนาการ & การดูแลเฉพาะทาง** | Nutri S, UTS Insupo, Apple X, Majika | ควรมี FAQ ข้อควรระวังสำหรับผู้มีโรคประจำตัว |

---

## 4. โครงสร้างหน้า Landing Page (Wireframe & Components)

### Routes ที่ต้องรองรับ

* `/` — Main Hub Landing Page (รวมทุกกลุ่มอาการ)
* `/c/[goal_slug]` — Dedicated Landing Page แยกตามกลุ่มอาการ (เช่น `/c/gut-health`, `/c/eye-care`, `/c/sleep`, `/c/skin-collagen`)
* `/go/[partner_code]` — บันทึก Cookie/Attribution ของพาร์ทเนอร์แล้ว Redirect ไปยัง `/` หรือ `/c/[goal_slug]` พร้อมเก็บค่า UTM

### ลำดับ Section บนหน้า Landing Page

1. **`<AffiliateTopBar />`**: แถบแจ้งเตือนชื่อ/โค้ดพาร์ทเนอร์ผู้แนะนำ (แสดงเมื่อมี Attribution Cookie)
2. **`<GoalHero />`**: Headline ปลอดภัยตามกฎ Compliance + ตรามาตรฐาน GHPs/HACCP + ปุ่มคัดกรองด่วน (Quick Goal Pills)
3. **`<SymptomCatalogHub />`**: Tab/Card เลือกตามปัญหาสุขภาพ แสดง SKU หลัก + SKU เสริม (Cross-sell)
4. **`<PricingBundleCard />`**:
   * เปรียบเทียบ **1 กล่อง (ทดลอง)** vs **เซต 3 กล่อง (คุ้มสุด)**
   * แยกให้ชัดระหว่าง **ราคาปลีก** vs **ราคาสมาชิก/สิทธิ์พิเศษผ่านลิงก์ Affiliate**
   * **Stock Guardrail:** หาก `stock_status === "out_of_stock"` ให้ซ่อนปุ่มซื้อแล้วแสดง *"แจ้งเตือนเมื่อสินค้าเข้า / แนะนำสูตรใกล้เคียง"*
5. **`<ComplianceTrustBlock />`**: ตารางสารสกัดสำคัญ, ช่องแสดงเลข อย., ตรามาตรฐาน GHPs/HACCP และ Disclaimer มาตรฐาน (ไม่มีรีวิวปลอม)
6. **`<LineHandoffCTA />`**: ปุ่มแอด LINE แบบ Deep-link พร้อมข้อความ Pre-filled แนบชื่อสินค้าที่ดูอยู่และรหัสพาร์ทเนอร์ (เช่น *"สนใจ \[ชื่อสินค้า\] จากหน้า \[ชื่อหมวด\] รหัสผู้แนะนำ: \[REF_CODE\]"*)
7. **`<FaqAccordion />`**: คำถามที่พบบ่อย (ทานคู่กันได้ไหม, ข้อควรระวังโรคประจำตัว, การจัดส่ง, วิธีเช็กของแท้)
8. **`<StickyMobileBar />`**: แถบลอยด้านล่างบนมือถือ (`[ปรึกษาทาง LINE]` | `[ดูเซตโปรโมชัน]`)

---

## 5. สคริปต์ Data Schema สำหรับแต่ละ SKU (JSON Template)

```json
{
  "slug": "lutein-complex-plus",
  "name_th": "ลูทีน คอมเพล็กซ์ พลัส",
  "goal_tags": ["eye-care", "screen-fatigue"],
  "key_ingredients": ["Lutein", "Bilberry Extract"],
  "fda_number": "TODO_VERIFY_FROM_LABEL",
  "retail_price": 0,
  "member_price": 0,
  "bundle_options": [
    { "label": "1 กล่อง (ทดลอง)", "qty": 1, "price": 0 },
    { "label": "เซต 3 กล่อง (คุ้มสุด)", "qty": 3, "price": 0 }
  ],
  "stock_status": "in_stock",
  "affiliate_enabled": true,
  "image_path": "/images/products/lutein-complex-plus.webp"
}
```

---

## 6. โครงสร้างโฟลเดอร์โปรเจกต์ที่แนะนำ (รวมโฟลเดอร์รูปภาพ)

```text
uts-affiliate-project/
├── context/
│   └── uts-brand-context.md       # ไฟล์นี้ (Source of Truth)
├── public/
│   └── images/
│       ├── brand/                 # โลโก้ UTS Brand, ตรา GHPs/HACCP
│       ├── heroes/                # รูปแบนเนอร์ Hero แยกตามกลุ่มอาการ
│       └── products/              # รูปสินค้าแต่ละ SKU (ตั้งชื่อไฟล์ตรงกับ slug)
└── src/
    ├── components/                # AffiliateTopBar, GoalHero, SymptomCatalogHub ฯลฯ
    ├── data/                      # catalog.json (ข้อมูลสินค้าจริง)
    └── pages/ หรือ app/           # Routes: /, /c/[goal_slug], /go/[partner_code]
```

---

## 7. Prompt สั่งงาน Eva AI (Copy ไปวางเริ่มงานได้เลย)

```text
Read `context/uts-brand-context.md` completely as your source of truth.
Build the UTS Brand Web Affiliate platform following these constraints:
1. Never fabricate reviews, star ratings, or medical cure claims.
2. Strictly ignore any unrelated global "UTS" brands/entities.
3. Implement symptom-based catalog hubs (/c/[goal_slug]), affiliate link attribution (/go/[partner_code]), graceful out_of_stock handling, and LINE pre-filled handoff CTA.
4. Map product images from `/public/images/products/<slug>.webp` (use clean placeholders if an image file is missing).
Start by generating the folder structure, `src/data/catalog.json` template, and core Landing Page components.
```