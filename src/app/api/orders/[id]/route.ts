import { NextRequest, NextResponse } from "next/server";
import { db, ensureDb } from "@/lib/db";
import { getSessionUser, publicUser } from "@/lib/auth";

/** GET /api/orders/[id] — สถานะออเดอร์สำหรับ polling (เฉพาะเจ้าของออเดอร์) */
export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  await ensureDb();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const order = await db.order.findUnique({ where: { id } });
  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "ไม่พบออเดอร์นี้" }, { status: 404 });
  }

  const fresh = await db.user.findUnique({ where: { id: user.id } });
  return NextResponse.json({
    order: {
      id: order.id,
      amount: order.amount,
      type: order.type,
      status: order.status,
      referenceNo: order.referenceNo,
      createdAt: order.createdAt.toISOString(),
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    },
    user: fresh ? publicUser(fresh) : null,
  });
}
