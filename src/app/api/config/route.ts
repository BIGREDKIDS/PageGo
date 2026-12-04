import { NextResponse } from "next/server";
import { VIP_PRICE, VIP_DAYS, TOPUP_AMOUNTS, APP_VERSION } from "@/lib/config";

/** GET /api/config — ค่าตั้งต้นสาธารณะสำหรับหน้าชำระเงิน */
export async function GET() {
  return NextResponse.json({
    vipPrice: VIP_PRICE,
    vipDays: VIP_DAYS,
    topupAmounts: TOPUP_AMOUNTS,
    version: APP_VERSION,
    easyDonateConfigured: Boolean(process.env.EASYDONATE_ACCOUNT),
  });
}
