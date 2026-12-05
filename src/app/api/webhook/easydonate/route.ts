import { NextRequest, NextResponse } from "next/server";
import { db, ensureDb } from "@/lib/db";
import { publicUser } from "@/lib/auth";
import { verifyPaymentWithEasyDonate } from "@/lib/easydonate";
import { VIP_DAYS } from "@/lib/config";

/**
 * POST /api/webhook/easydonate — รับแจ้งการชำระเงินจาก EasyDonate
 *
 * body ตาม Donation object ทางการ (docs.easydonate.app / easydonate-th/connect):
 *   { referenceNo: string, donatorName: string, message?: string, amount: number, timestamp?: number }
 *  - donatorName = orderId ที่ผู้ใช้กรอกในหน้า ezdn.app (ระบบกรอกให้อัตโนมัติ)
 *  - นำ donatorName ไปค้นหาออเดอร์ แล้วตรวจสอบยอดชำระจริงกับ API ของ EasyDonate
 *    (Header: Authorization: Bearer ${process.env.EASYDONATE_API_KEY})
 *  - หากยอดตรงกัน → ออเดอร์เป็น paid และมอบสิทธิ์อัตโนมัติ:
 *      vip     → user.isVip = true + ต่ออายุ VIP_DAYS วัน
 *      credits → user.credits += amount
 *  - idempotent: webhook ยิงซ้ำจะไม่เพิ่มเครดิต/ต่ออายุซ้ำ
 */
export async function POST(req: NextRequest) {
  await ensureDb();
  // (ทางเลือก) ตรวจ secret ของ webhook ถ้าตั้งค่า EASYDONATE_WEBHOOK_SECRET
  const secret = process.env.EASYDONATE_WEBHOOK_SECRET;
  if (secret) {
    const provided =
      req.headers.get("x-webhook-secret") ||
      new URL(req.url).searchParams.get("secret");
    if (provided !== secret) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }
  }

  let body: { referenceNo?: unknown; donatorName?: unknown; amount?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "รูปแบบ JSON ไม่ถูกต้อง" }, { status: 400 });
  }

  const referenceNo = String(body.referenceNo ?? "").trim();
  const donatorName = String(body.donatorName ?? "").trim();
  const amount = Number(body.amount);

  if (!referenceNo || !donatorName || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { ok: false, error: "ต้องมี referenceNo, donatorName และ amount ที่ถูกต้อง" },
      { status: 400 }
    );
  }

  const order = await db.order.findUnique({ where: { id: donatorName }, include: { user: true } });
  if (!order) {
    return NextResponse.json({ ok: false, error: "ไม่พบออเดอร์ที่ตรงกับ donatorName" }, { status: 404 });
  }

  // idempotent: ออเดอร์ที่ชำระแล้วไม่ประมวลผลซ้ำ
  if (order.status === "paid") {
    return NextResponse.json({
      ok: true,
      orderId: order.id,
      status: "paid",
      alreadyProcessed: true,
      user: publicUser(order.user),
    });
  }

  // ตรวจสอบยอดจริงกับ EasyDonate
  const verify = await verifyPaymentWithEasyDonate(referenceNo, order.amount);
  if (!verify.ok) {
    return NextResponse.json(
      { ok: false, orderId: order.id, error: "ตรวจสอบยอดชำระไม่ผ่าน", reason: verify.reason ?? "unknown" },
      { status: 422 }
    );
  }
  const paidAmount = verify.amount ?? amount;
  if (paidAmount + 0.001 < order.amount) {
    return NextResponse.json(
      {
        ok: false,
        orderId: order.id,
        error: "ยอดเงินไม่ตรงกับออเดอร์",
        expected: order.amount,
        received: paidAmount,
      },
      { status: 409 }
    );
  }

  // ยอดตรงกัน → mark paid + มอบสิทธิ์ใน transaction เดียวกัน
  await db.$transaction(async (tx) => {
    if (order.type === "vip") {
      const now = new Date();
      const base = order.user.vipUntil && order.user.vipUntil > now ? order.user.vipUntil : now;
      const vipUntil = new Date(base.getTime() + VIP_DAYS * 24 * 60 * 60 * 1000);
      await tx.user.update({
        where: { id: order.userId },
        data: { isVip: true, vipUntil },
      });
    } else {
      await tx.user.update({
        where: { id: order.userId },
        data: { credits: { increment: Math.round(paidAmount) } },
      });
    }
    await tx.order.update({
      where: { id: order.id },
      data: { status: "paid", paidAt: new Date(), referenceNo },
    });
  });

  const updatedUser = await db.user.findUnique({ where: { id: order.userId } });
  return NextResponse.json({
    ok: true,
    orderId: order.id,
    status: "paid",
    type: order.type,
    amount: order.amount,
    verifiedAmount: paidAmount,
    user: updatedUser ? publicUser(updatedUser) : null,
  });
}
