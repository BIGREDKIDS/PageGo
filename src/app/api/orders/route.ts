import { NextRequest, NextResponse } from "next/server";
import { db, ensureDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { buildPaymentUrl } from "@/lib/easydonate";
import { TOPUP_AMOUNTS, VIP_PRICE } from "@/lib/config";

/** GET /api/orders — รายการออเดอร์ของผู้ใช้ปัจจุบัน */
export async function GET() {
  await ensureDb();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ orders });
}

/**
 * POST /api/orders — สร้างออเดอร์ pending แล้วคืนลิงก์หน้าชำระเงิน EasyDonate
 * body: { type: 'vip' } หรือ { type: 'credits', amount: 50|100|300|500 }
 * ลิงก์: https://ezdn.app/{บัญชี}?name={orderId}&message=PageGoVIP&amount={amount}
 */
export async function POST(req: NextRequest) {
  await ensureDb();
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อน" }, { status: 401 });
  }

  let body: { type?: unknown; amount?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const type = body.type === "vip" || body.type === "credits" ? body.type : null;
  if (!type) {
    return NextResponse.json({ error: "type ต้องเป็น vip หรือ credits" }, { status: 400 });
  }

  let amount: number;
  if (type === "vip") {
    amount = VIP_PRICE;
  } else {
    amount = Number(body.amount);
    if (!TOPUP_AMOUNTS.includes(amount)) {
      return NextResponse.json(
        { error: `จำนวนเงินเติมต้องเป็น ${TOPUP_AMOUNTS.join(" / ")} บาท` },
        { status: 400 }
      );
    }
  }

  const order = await db.order.create({
    data: { userId: user.id, amount, type, status: "pending" },
  });

  return NextResponse.json(
    {
      order: {
        id: order.id,
        amount: order.amount,
        type: order.type,
        status: order.status,
        createdAt: order.createdAt.toISOString(),
      },
      payUrl: buildPaymentUrl(order.id, order.amount, type === "vip" ? "PageGoVIP" : "PageGoCredits"),
    },
    { status: 201 }
  );
}
