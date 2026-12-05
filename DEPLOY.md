# PageGo V5.0.0 — คู่มือ Deploy (อัตโนมัติ + ทำเอง)

โค้ดเวอร์ชันเต็ม (Next.js 16 App Router + ระบบสมาชิกในฐานข้อมูล + ชำระเงินผ่าน EasyDonate) อยู่บน branch **`fullstack`** — deploy จาก `fullstack` ได้เลย **ไม่ต้อง merge เข้า `main`** (`main` เก็บเว็บ GitHub Pages เดิมไว้)

มี 3 วิธีให้เลือก:

| วิธี | รันเมื่อไหร่ | ตั้งค่าครั้งเดียว |
| --- | --- | --- |
| **A. Vercel Git Integration** | push เข้า Production Branch ทุกครั้ง | เชื่อม repo บน vercel.com |
| **B. GitHub Actions** (เวิร์กโฟลว์ `.github/workflows/deploy-vercel.yml` อยู่ใน repo แล้ว) | push เข้า `fullstack` ทุกครั้ง (หรือกดปุ่ม Run workflow) | เพิ่ม Secrets 3 ตัวใน GitHub |
| **C. Vercel CLI** (ทำเองตอนจำเป็น) | พิมพ์ `vercel --prod` | login + link |

เลือก A **หรือ** B อย่างใดอย่างหนึ่งก็พอ (ใช้ทั้งคู่จะ deploy สองรอบต่อ push) ส่วน C ใช้เมื่อต้องการยิง deploy เอง

## 1) วิธี A — เชื่อม Vercel Git Integration (ทำครั้งเดียว)

1. เข้า [vercel.com](https://vercel.com) → **Add New… → Project** → **Import Git Repository** → เลือก `BIGREDKIDS/PageGo`
2. ⚠️ **Production Branch: เลือก `fullstack`** — ค่าเริ่มต้นคือ `main` ซึ่งเป็นเว็บ SPA เก่า ถ้าไม่เปลี่ยน production จะขึ้นเว็บเก่าแทนเวอร์ชันเต็ม
3. Framework Preset: **Next.js** (ตรวจจับอัตโนมัติ) · Root Directory: เว้นว่าง · Build/Install Command: ค่าเริ่มต้น (`postinstall` รัน `prisma generate` ให้แล้ว)
4. ตั้ง **Environment Variables** (ตารางข้อ 2) แล้วกด **Deploy**
5. หลังจากนี้ทุก push เข้า `fullstack` → Vercel build + ขึ้น production อัตโนมัติ (push ไป branch อื่นได้ preview URL)

## 2) Environment Variables บน Vercel (Project → Settings → Environment Variables)

ตั้งให้ครบทั้ง **Production และ Preview** (เลือก All Environments ได้เลย):

| ตัวแปร | ค่าแนะนำ | หมายเหตุ |
| --- | --- | --- |
| `AUTH_SECRET` | สตริงสุ่มยาว เช่น `openssl rand -hex 32` | ไม่ตั้งจะใช้ dev fallback (ไม่ปลอดภัย) |
| `EASYDONATE_ACCOUNT` | `balloon56` | ใช้สร้างลิงก์ชำระเงิน `https://ezdn.app/balloon56` |
| `EASYDONATE_API_KEY` | key รูปแบบ `ezdn_v1_*` ของคุณ (Dashboard → Developer → API Keys, scope `read:donations`) | webhook ตรวจยอดจริงผ่าน `GET https://api.easydonate.app/api/v1/donations` (Bearer) — ยืนยันแล้วว่า key แบบนี้ใช้ตรวจยอดได้จริง (HTTP 200 ทดสอบ 5 ธ.ค. 2026) |
| `EASYDONATE_SKIP_VERIFY` | **false / ว่าง** ใน production | ใส่ `true` เฉพาะเวลาทดสอบเท่านั้น (webhook เทียบยอดจาก payload แทนการยิง API) |
| `EASYDONATE_WEBHOOK_SECRET` | (แนะนำ) สตริงสุ่ม | ต้องส่ง header `x-webhook-secret` มากับ webhook ทุกครั้ง |
| `VIP_PRICE` / `VIP_DAYS` / `TOPUP_AMOUNTS` | 99 / 30 / 50,100,300,500 | มีค่า default ถ้าไม่ตั้ง |
| `ADMIN_USERNAME` | username ที่จะเป็นแอดมิน | ได้สิทธิ์ตอนสมัครสมาชิกด้วยชื่อนี้ |
| `DATABASE_URL` | **ไม่ต้องตั้ง** (SQLite auto → `/tmp/pagego.db`) | ดูหัวข้อ 4 ถ้าต้องการ Postgres จริง |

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

## 6) วิธี B — GitHub Actions deploy อัตโนมัติ

ไฟล์ `.github/workflows/deploy-vercel.yml` ถูกเพิ่มใน repo แล้ว: ทุกครั้งที่ push เข้า `fullstack` GitHub Actions จะ pull env → build → deploy ขึ้น production ของ Vercel ให้เอง

ตั้ง Secrets 3 ตัวให้ครบก่อน (GitHub → repo → **Settings → Secrets and variables → Actions → New repository secret**):

| Secret | หาค่าจาก |
| --- | --- |
| `VERCEL_TOKEN` | vercel.com → คลิกรูปโปรไฟล์ → **Account Settings → Tokens** → Add Token (scope: Full Account) — คัดลอกค่าที่แสดงให้เก็บไว้ (แสดงครั้งเดียว) |
| `VERCEL_ORG_ID` | รัน `vercel link` ที่เครื่องแล้วเปิดไฟล์ `.vercel/project.json` → ฟิลด์ `orgId` |
| `VERCEL_PROJECT_ID` | ไฟล์เดียวกัน → ฟิลด์ `projectId` (หรือ Project → Settings → General → Project ID) |

ข้อควรรู้:

- ต้องมี project บน Vercel แล้วอย่างน้อยหนึ่งตัว (ทำวิธี A หรือ C ครั้งแรกก่อน) เพราะ ORG/PROJECT ID อ้างถึง project นั้น
- ถ้ายังไม่ได้ใส่ Secrets งานจะ **ข้ามการ deploy และแจ้ง notice** ในหน้า Actions (ไม่ fail) — ใส่เมื่อไหร่ก็เริ่มทำงานทันที push ถัดไป
- ดูผลได้ที่ GitHub repo → **Actions** tab → workflow "Deploy to Vercel" (หรือกด **Run workflow** เพื่อ deploy ทันทีไม่ต้องรอ push)

## 7) วิธี C — Deploy เองด้วย Vercel CLI (กรณีต้องทำมือ)

```bash
npm install -g vercel     # ติดตั้งครั้งเดียว
vercel login              # เปิดลิงก์ยืนยันในเบราว์เซอร์

git clone https://github.com/BIGREDKIDS/PageGo && cd PageGo
git checkout fullstack
vercel link               # เลือก scope/team + project ที่มีอยู่ (สร้าง .vercel/project.json)

# ตั้ง env ครั้งแรก (ถามค่าทีละตัว — ถ้าตั้งผ่านเว็บตามข้อ 2 แล้วข้ามได้)
vercel env add AUTH_SECRET production
vercel env add EASYDONATE_ACCOUNT production
vercel env add EASYDONATE_API_KEY production
vercel env add EASYDONATE_SKIP_VERIFY production   # ตอบ false

vercel --prod             # build + deploy ขึ้น production ทันที (เอา URL ที่ได้ไปตั้ง webhook ในข้อ 3)
```

คำสั่งที่ใช้บ่อย: `vercel ls` ดูรายการ deployment · `vercel logs <deployment-url>` ดู log · `vercel --prod` รันซ้ำเมื่อโค้ดเปลี่ยน · ในสคริปต์ใช้รูปแบบ `echo "ค่า" | vercel env add ชื่อตัวแปร production` ได้เลย

## 8) Checklist เมื่อทำเองทั้งหมด

- [ ] Project บน Vercel พร้อมแล้ว (วิธี A ต้องเลือก Production Branch = `fullstack`)
- [ ] Env ครบตามข้อ 2 — อย่าลืม `EASYDONATE_SKIP_VERIFY=false` และให้ครบทุก environment
- [ ] Deploy สำเร็จ → เปิด `https://<your-app>.vercel.app` ได้
- [ ] ตั้ง Webhook URL ในแดชบอร์ด EasyDonate = `https://<your-app>.vercel.app/api/webhook/easydonate`
- [ ] (ถ้าใช้วิธี B) เพิ่ม Secrets 3 ตัวตามข้อ 6 แล้ว
- [ ] ทดสอบตามข้อ 5: สมัคร → ออเดอร์ → webhook → paid → VIP/เครดิตเข้าอัตโนมัติ
