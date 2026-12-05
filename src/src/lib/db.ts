import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "fs";
import path from "path";

/**
 * หมายเหตุ deployment:
 * - Local/sandbox: SQLite ที่ db/custom.db (สร้างโฟลเดอร์ให้อัตโนมัติ)
 * - Vercel: filesystem เขียนได้เฉพาะ /tmp → ใช้ file:/tmp/pagego.db
 *   (ข้อมูลคงอยู่ต่อเนื่องภายใน instance เดียวกันเท่านั้น — สำหรับ production
 *   จริงแนะนำเปลี่ยน provider เป็น postgresql และตั้ง DATABASE_URL ของ
 *   Supabase/Neon — ดูคู่มือ DEPLOY.md)
 */
function resolveDatabaseUrl(): string {
  const fromEnv = process.env.DATABASE_URL;
  if (fromEnv) return fromEnv;
  if (process.env.VERCEL) return "file:/tmp/pagego.db";
  const dir = path.join(process.cwd(), "db");
  try {
    mkdirSync(dir, { recursive: true });
  } catch {
    /* โฟลเดอร์สร้างไม่ได้ (read-only fs) — ปล่อยให้ Prisma รายงานข้อผิดพลาดเอง */
  }
  return `file:${path.join(dir, "custom.db")}`;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ["error"],
    datasourceUrl: resolveDatabaseUrl(),
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/* ---------- สร้างตารางอัตโนมัติ (จำเป็นบน Vercel: /tmp เริ่มว่างทุกครั้งที่ cold start) ---------- */

/** DDL ตรงกับ prisma/schema.prisma (SQLite) — IF NOT EXISTS ทำให้เรียกซ้ำได้ปลอดภัย */
const DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'user',
    "credits" INTEGER NOT NULL DEFAULT 0,
    "isVip" BOOLEAN NOT NULL DEFAULT false,
    "vipUntil" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "User_username_key" ON "User"("username")`,
  `CREATE TABLE IF NOT EXISTS "Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "referenceNo" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "Order_userId_idx" ON "Order"("userId")`,
  `CREATE INDEX IF NOT EXISTS "Order_status_idx" ON "Order"("status")`,
  `CREATE TABLE IF NOT EXISTS "Category" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Category_name_key" ON "Category"("name")`,
  `CREATE TABLE IF NOT EXISTS "Campaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "type" TEXT NOT NULL DEFAULT 'general',
    "coverUrl" TEXT,
    "ctaUrl" TEXT,
    "playUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'active',
    "clicks" INTEGER NOT NULL DEFAULT 0,
    "categoryId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Campaign_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE SET NULL ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "Campaign_status_idx" ON "Campaign"("status")`,
  `CREATE INDEX IF NOT EXISTS "Campaign_type_idx" ON "Campaign"("type")`,
  `CREATE INDEX IF NOT EXISTS "Campaign_categoryId_idx" ON "Campaign"("categoryId")`,
  `CREATE TABLE IF NOT EXISTS "Promotion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "imageUrl" TEXT,
    "linkUrl" TEXT,
    "code" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS "UserInteraction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "campaignId" TEXT,
    "action" TEXT NOT NULL DEFAULT 'click',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE INDEX IF NOT EXISTS "UserInteraction_campaignId_idx" ON "UserInteraction"("campaignId")`,
];

let ensurePromise: Promise<void> | null = null;

/**
 * เตรียม schema ให้พร้อมก่อนใช้งาน db — เรียกเป็นบรรทัดแรกของทุก route handler
 * ที่แตะฐานข้อมูล (idempotent: รันจริงครั้งเดียวต่อ process)
 */
export function ensureDb(): Promise<void> {
  if (!ensurePromise) {
    ensurePromise = (async () => {
      for (const stmt of DDL) {
        await db.$executeRawUnsafe(stmt);
      }
    })().catch((err) => {
      ensurePromise = null;
      throw err;
    });
  }
  return ensurePromise;
}
