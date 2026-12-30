# คู่มือติดตั้งและเชื่อมฐานข้อมูล Cloudflare Pages + D1 (UTS Brand Affiliate)

โปรเจกต์นี้พร้อมรันแบบ **Full-Stack จริงข้ามเครื่อง 100%** บน **Cloudflare Pages + Cloudflare Pages Functions + Cloudflare D1 (SQLite)** โดยมีไฟล์ครบชุดแล้ว:
- `functions/api/[[route]].js` — Backend API ครบทุก Endpoint (สมาชิก/พาร์ทเนอร์, ออเดอร์, สลิป 2 ระดับ, แต้ม U-Stamp, คูปอง, แอดมิน, LINE API Push)
- `functions/go/[code].js` — ลิงก์สั้นพาร์ทเนอร์ `/go/UTS-2492` ที่สร้างการ์ด Open Graph ชื่อพาร์ทเนอร์สำหรับ LINE อัตโนมัติ
- `migrations/0001_init.sql` — โครงสร้างตารางฐานข้อมูล SQLite D1 (ระบบสร้างตารางอัตโนมัติให้ด้วยเมื่อเปิดใช้งานครั้งแรก)
- `migrations/0002_seed_demo.sql` — ข้อมูลตัวอย่างสำหรับทดสอบ (แอดมินเริ่มต้น `admin` / `uts2026` + พาร์ทเนอร์ตัวอย่าง 5 บัญชี)

---

## วิธีติดตั้งผ่านหน้าเว็บ Cloudflare Dashboard (ง่ายที่สุด 4 ขั้นตอน — ไม่ต้องพิมพ์คำสั่ง)

### ขั้นที่ 1: สร้างฐานข้อมูล D1 (SQLite)
1. เข้าเมนูซ้าย **Storage & Databases → D1 SQL Database**
   - ลิงก์ตรงบัญชีคุณ: `https://dash.cloudflare.com/81d3bf1cf71e91700e9feadb31700e36/workers/d1`
2. กด **Create Database** → ตั้งชื่อ **`uts-brand-db`** → เลือก Location: **Asia-Pacific (APAC)** → กด **Create**

### ขั้นที่ 2: เชื่อม GitHub ขึ้น Cloudflare Pages
1. เข้าเมนูซ้าย **Compute (Workers) → Workers & Pages**
   - ลิงก์ตรงบัญชีคุณ: `https://dash.cloudflare.com/81d3bf1cf71e91700e9feadb31700e36/workers-and-pages`
2. กด **Create** → แท็บ **Pages** → **Connect to Git**
3. เลือก Repo **`Maxkydev-cyber/uts-brand-affiliate`** → Branch **`main`**
4. ตั้งค่า Build:
   - **Framework preset:** `None`
   - **Build command:** *(เว้นว่าง)*
   - **Build output directory:** `/` *(หรือเว้นว่าง)*
5. กด **Save and Deploy**

### ขั้นที่ 3: ผูกฐานข้อมูล D1 เข้ากับเว็บ Pages (สำคัญที่สุด)
1. เข้าโปรเจกต์ `uts-brand-affiliate` ที่เพิ่งสร้าง → แท็บ **Settings → Bindings**
2. กด **Add** → เลือก **D1 database**
   - **Variable name:** `DB` *(ต้องพิมพ์ตัวใหญ่ `DB` ตรงตามนี้)*
   - **D1 database:** เลือก `uts-brand-db`
3. กด **Save** แล้วไปที่แท็บ **Deployments** → กด **Retry deployment** 1 ครั้งเพื่อให้ Binding ทำงาน

### ขั้นที่ 4: ทดสอบว่าฐานข้อมูลทำงานจริงแล้ว
- เปิด `https://<your-site>.pages.dev/api/health` → ถ้าขึ้น `{"ok":true,"runtime":"cloudflare-pages-d1"}` แปลว่าเชื่อม D1 สำเร็จ 100%!
- ล็อกอินหลังบ้านที่ `/admin.html` ด้วย **`admin`** / **`uts2026`**
- *(ไม่บังคับ)* หากอยากใส่ข้อมูลพาร์ทเนอร์ตัวอย่าง 5 บัญชีลง D1 สามารถคัดลอก SQL ใน `migrations/0002_seed_demo.sql` ไปรันในแท็บ **Console** ของฐานข้อมูล `uts-brand-db` ได้เลยครับ

---

## วิธีติดตั้งผ่าน Terminal (Wrangler CLI — สำหรับนักพัฒนา)
```bash
npx wrangler login
npx wrangler d1 create uts-brand-db
# นำ database_id ที่ได้ไปใส่ใน wrangler.toml
npm run d1:migrate:remote
npm run deploy:cf
```
