/* ============================================================
 * EasyDonate integration
 * 1) หน้าชำระเงิน: https://ezdn.app/{บัญชี EasyDonate}?name={orderId}&message=PageGoVIP&amount={amount}
 * 2) ตรวจยอดฝั่ง webhook: GET {EASYDONATE_API_BASE}{EASYDONATE_VERIFY_PATH}?referenceNo=...
 *    Header: Authorization: Bearer ${process.env.EASYDONATE_API_KEY}
 * ============================================================ */

export function buildPaymentUrl(orderId: string, amount: number, message = "PageGoVIP"): string {
  const account = process.env.EASYDONATE_ACCOUNT || "your-easydonate-username";
  const base = `https://ezdn.app/${account}`;
  const qs = new URLSearchParams({
    name: orderId,
    message,
    amount: String(amount),
  });
  return `${base}?${qs.toString()}`;
}

export interface VerifyResult {
  ok: boolean
  amount: number | null
  reason?: string
}

/**
 * ตรวจสอบยอดชำระจริงกับ easydonate.app ด้วย referenceNo
 * - ถ้าไม่ได้ตั้ง EASYDONATE_API_KEY และ EASYDONATE_SKIP_VERIFY=true (โหมด dev/test)
 *   จะข้ามการยิง API ภายนอกและใช้ยอดจาก webhook payload เทียบกับออเดอร์แทน
 */
export async function verifyPaymentWithEasyDonate(
  referenceNo: string,
  expectedAmount: number
): Promise<VerifyResult> {
  const apiKey = process.env.EASYDONATE_API_KEY;

  // โหมด dev/test: ไม่มี API key → คืน ok โดยไม่ระบุยอด (webhook จะใช้ยอดจาก payload เทียบกับออเดอร์แทน) — ห้ามใช้ใน production
  if (!apiKey && process.env.EASYDONATE_SKIP_VERIFY === "true") {
    return { ok: true, amount: null, reason: "skip_verify" };
  }
  if (!apiKey) {
    return { ok: false, amount: null, reason: "missing_api_key" };
  }

  const base = (process.env.EASYDONATE_API_BASE || "https://easydonate.app").replace(/\/+$/, "");
  const path = process.env.EASYDONATE_VERIFY_PATH || "/api/payments";
  try {
    const res = await fetch(
      `${base}${path}?referenceNo=${encodeURIComponent(referenceNo)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!res.ok) {
      return { ok: false, amount: null, reason: `easydonate_http_${res.status}` };
    }
    const data: unknown = await res.json();

    // รองรับหลายรูปแบบ response ที่แพลตฟอร์มนิยมใช้:
    // { amount } | { data: { amount } } | { payment: { amount } } | { donation: { amount } }
    const pick = (o: unknown): unknown => {
      if (o && typeof o === "object" && "amount" in (o as Record<string, unknown>)) {
        return (o as Record<string, unknown>).amount;
      }
      return undefined;
    };
    const holder = data as { data?: unknown; payment?: unknown; donation?: unknown } | null;
    const raw = pick(data) ?? pick(holder?.data) ?? pick(holder?.payment) ?? pick(holder?.donation);
    const amount = Number(raw);
    if (!Number.isFinite(amount)) {
      return { ok: false, amount: null, reason: "invalid_amount_in_response" };
    }
    return { ok: true, amount };
  } catch {
    return { ok: false, amount: null, reason: "easydonate_unreachable" };
  }
}
