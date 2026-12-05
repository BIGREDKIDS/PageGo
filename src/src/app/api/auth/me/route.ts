import { NextResponse } from "next/server";
import { getSessionUser, publicUser } from "@/lib/auth";
import { db, ensureDb } from "@/lib/db";

/** GET /api/auth/me — ข้อมูลผู้ใช้ปัจจุบัน (เครดิต / สถานะ VIP / จำนวนออเดอร์) */
export async function GET() {
  await ensureDb();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null });
  }
  const orderCount = await db.order.count({ where: { userId: user.id } });
  return NextResponse.json({ user: { ...publicUser(user), orderCount } });
}
