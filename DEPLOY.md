# PageGo V5.0.0 — คู่มือขึ้น Production บน Vercel

แอปนี้คือ Next.js 16 App Router (branch `fullstack`) เมื่อ merge เข้า `main` และเชื่อม Vercel Git Integration แล้ว **ทุกครั้งที่ push/merge เข้า `main` Vercel จะ build และขึ้น production ให้อัตโนมัติ**

## 1) เชื่อม Vercel (ทำครั้งเดียว)

1. เข้า [vercel.com](https://vercel.com) → **Add New… → Project** → **Import Git Repository** → เลือก `BIGREDKIDS/PageGo`
2. Framework Preset: **Next.js** (ตรวจจับอัตโนมัติ) · Root Directory: เว้นว่าง (โค้ดอยู่ราก repo)
3. Install/Build Command: ใช้ค่าเริ่มต้น — `package.json` ตั้ง `postinstall: prisma generate` และ build script รัน `prisma generate` ให้เรียบร้อยแล้ว
4. ตั้ง **Environment Variables** (ตารางด้านล่าง) แล้วกด **Deploy**

## 2) Environment Variables ที่ต้องตั้งบน Vercel

| ตัวแปร | ค่าแนะนำ | หมายเหตุ |
| --- | --- | --- |
| `AUTH_SECRET` | สตริงสุ่มยาว เช่น `openssl rand -hex 32` | ไม่ตั้งจะใช้ dev fallback (ไม่ปลอดภัย) |
| `EASYDONATE_ACCOUNT` | ชื่อบัญชี EasyDonate ของคุณ | ใช้สร้างลิงก์ `https://ezdn.app/{บัญชี}` |
| `EASYDONATE_API_KEY` | key รูปแบบ `ezdn_v1_*` จาก Dashboard → Developer → API Keys (scope `read:donations`) | webhook จะตรวจยอดจริงผ่าน Bearer — ปัจจุบัน API ยังเป็น closed alpha ต้องขอเข้า whitelist กับทีม EasyDonate ก่อน |
| `EASYDONATE_SKIP_VERIFY` | **ว่าง / false** ใน production | ใส่ `true` เฉพาะเวลาทดสอบเท่านั้น (webhook เทียบยอดจาก payload แทนการยิง API) |
| `EASYDONATE_WEBHOOK_SECRET` | (แนะนำ) สตริงสุ่ม | ต้องส่ง header `x-webhook-secret` มากับ webhook |
| `VIP_PRICE` / `VIP_DAYS` / `TOPUP_AMOUNTS` | 99 / 30 / 50,100,300,500 | มีค่า default ถ้าไม่ตั้ง |
| `ADMIN_USERNAME` | username ที่จะเป็นแอดมิน | ได้สิทธิ์ตอนสมัครสมาชิกด้วยชื่อนี้ |
| `DATABASE_URL` | **ไม่ต้องตั้ง** (SQLite auto) | ดูหัวข้อ 4 ถ้าต้องการ Postgres |

## 3) Webhook ฝั่ง EasyDonate

- URL ที่ต้องตั้งในแดชบอร์ด EasyDonate: `https://<your-app>.vercel.app/api/webhook/easydonate`
- Payload ที่ระบบรอรับ = Donation object ทางการของ EasyDonate (docs.easydonate.app / ซอร์สโค้ดทางการ easydonate-th/connect):
  ```json
  { "referenceNo": "...", "donatorName": "<orderId>", "message": "PageGoVIP", "amount": 99, "timestamp": 1760000000 }
  ```
- ระบบจะค้นหาออเดอร์ด้วย `donatorName` (orderId) ตรวจยอดกับ `GET https://api.easydonate.app/api/v1/donations` (Authorization: Bearer — กรองหา `referenceNo` ที่ตรง) แล้วเปิด VIP / เพิ่มเครดิตอัตโนมัติแบบ idempotent
- ถ้าตั้ง `EASYDONATE_WEBHOOK_SECRET` ไว้ ต้องส่ง header `x-webhook-secret: <secret>` (หรือ `?secret=`) มาด้วยทุกครั้ง

## 4) ข้อจำกัด SQLite บน Vercel (อ่านก่อนใช้จริง)

- Serverless ของ Vercel เขียนไฟล์ได้เฉพาะ `/tmp` และรีเซ็ตเมื่อ cold start → ข้อมูลสมาชิก/ออเดอร์คงอยู่ต่อเนื่อง**ภายใน instance เดียวกันเท่านั้น** (เหมาะกับ demo / ผู้ใช้จำนวนน้อย)
- ระบบสร้างตารางอัตโนมัติตอน cold start (`ensureDb` ใน `src/lib/db.ts`) จึงใช้งานได้ทันทีโดยไม่ต้องรัน migrate
- **สำหรับ production จริง:** เปลี่ยน `provider = "postgresql"` ใน `prisma/schema.prisma`, รัน `prisma db push` หนึ่งครั้ง, แล้วตั้ง `DATABASE_URL` ของ Supabase/Neon บน Vercel — โค้ดอื่นไม่ต้องแก้

## 5) ทดสอบหลัง deploy

1. เปิดเว็บ → สมัครสมาชิก → กด "ฉัน" ต้องเห็นโปรไฟล์จากฐานข้อมูล
2. กดสมัคร VIP / เติมเครดิต → ได้ออเดอร์ pending + ลิงก์ ezdn.app เปิดแท็บใหม่
3. จำลอง webhook (หรือรอ EasyDonate ยิงจริง):
   ```bash
   curl -X POST https://<your-app>.vercel.app/api/webhook/easydonate \
     -H 'content-type: application/json' \
     -d '{"referenceNo":"TEST1","donatorName":"<orderId>","amount":99}'
   ```
4. หน้าเว็บ (polling ทุก 3 วินาที) ต้องเปลี่ยนเป็น paid และสิทธิ์ VIP/เครดิตเข้าอัตโนมัติ
