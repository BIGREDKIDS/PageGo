/* ============================================================
 * EasyDonate integration — อ้างอิง API จริงจากเอกสารทางการ
 * (docs.easydonate.app และซอร์สโค้ดทางการ github.com/easydonate-th/connect)
 *
 * 1) หน้าชำระเงิน: https://ezdn.app/{บัญชี EasyDonate}?name={orderId}&message=PageGoVIP&amount={amount}
 * 2) Donation object ทางการ (ใช้ทั้ง webhook payload และ API response):
 *      { referenceNo: string, donatorName: string, message: string, amount: number, timestamp: number }
 *    - ระบบ PageGo กำหนดให้ donatorName = orderId ของออเดอร์ (กรอกให้อัตโนมัติผ่านลิงก์)
 * 3) ตรวจยอดฝั่ง webhook (pull API):
 *      GET {EASYDONATE_API_BASE | default https://api.easydonate.app}/api/v1/donations?page=N
 *      Header: Authorization: Bearer ${process.env.EASYDONATE_API_KEY}
 *      (Personal API key รูปแบบ ezdn_v1_* สร้างที่ Dashboard → Developer → API Keys
 *       ต้องมี scope read:donations — rate limit 60 request/นาที)
 *      Response envelope จริง (ยืนยันด้วย key จริง 5 ธ.ค. 2026):
 *        { statusCode, data: { size, total, totalPage, playingTransactionId, histories: Donation[] } }
 *      — ระบบกรองหา referenceNo ที่ตรงใน data.histories
 * หมายเหตุ: key ที่มี scope read:donations ใช้ตรวจยอดได้จริง (HTTP 200) — ไม่ต้องรอ
 * whitelist alpha; ช่วงที่ยังไม่มี key ให้ตั้ง EASYDONATE_SKIP_VERIFY=true เฉพาะช่วงทดสอบ
 * เท่านั้น (webhook จะเทียบยอดจาก payload กับออเดอร์แทน) และควรตั้ง EASYDONATE_WEBHOOK_SECRET
 * กันยิง webhook ปลอมเสมอ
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

interface DonationRecord {
  referenceNo?: unknown
  donatorName?: unknown
  message?: unknown
  amount?: unknown
  timestamp?: unknown
}

/**
 * สกัดรายการ Donation จากรูปแบบ response ของ EasyDonate (ยืนยันกับ key จริง 5 ธ.ค. 2026):
 * - envelope จริง: { statusCode, data: { size, total, totalPage, playingTransactionId, histories: Donation[] } }
 * - รองรับ fallback: array ตรง ๆ / { data: Donation[] } / object เดี่ยว
 */
export function extractDonationList(json: unknown): DonationRecord[] {
  if (!json || typeof json !== "object") return [];
  if (Array.isArray(json)) return json as DonationRecord[];
  const holder = json as { data?: unknown };
  const data = holder.data;
  if (Array.isArray(data)) return data as DonationRecord[];
  if (data && typeof data === "object") {
    const histories = (data as { histories?: unknown }).histories;
    if (Array.isArray(histories)) return histories as DonationRecord[];
    return [data as DonationRecord];
  }
  return [json as DonationRecord];
}

/**
 * ตรวจสอบยอดชำระจริงกับ EasyDonate ด้วย referenceNo
 * - มี EASYDONATE_API_KEY → ยิง GET /api/v1/donations แล้วกรองหา referenceNo ที่ตรง
 *   (ดึงหลายหน้าได้ตาม EASYDONATE_VERIFY_PAGES, ค่าเริ่มต้น 2 หน้า — ระวัง rate limit 60/นาที)
 * - ไม่มี key และ EASYDONATE_SKIP_VERIFY=true (โหมด dev/test เท่านั้น) → ข้ามการยิง API
 *   โดยคืน ok โดยไม่ระบุยอด (webhook จะใช้ยอดจาก payload เทียบกับออเดอร์แทน)
 */
export async function verifyPaymentWithEasyDonate(
  referenceNo: string,
  expectedAmount: number
): Promise<VerifyResult> {
  const apiKey = process.env.EASYDONATE_API_KEY;

  if (!apiKey && process.env.EASYDONATE_SKIP_VERIFY === "true") {
    return { ok: true, amount: null, reason: "skip_verify" };
  }
  if (!apiKey) {
    return { ok: false, amount: null, reason: "missing_api_key" };
  }

  const base = (process.env.EASYDONATE_API_BASE || "https://api.easydonate.app").replace(/\/+$/, "");
  const path = process.env.EASYDONATE_VERIFY_PATH || "/api/v1/donations";
  const pages = Math.min(Math.max(Number(process.env.EASYDONATE_VERIFY_PAGES) || 2, 1), 5);

  for (let page = 1; page <= pages; page++) {
    try {
      const res = await fetch(`${base}${path}?page=${page}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        return { ok: false, amount: null, reason: `easydonate_http_${res.status}` };
      }
      const json: unknown = await res.json();

      // รองรับทุกรูปแบบ envelope ของ EasyDonate (ดู extractDonationList)
      const list = extractDonationList(json);

      const hit = list.find(
        (d) => d && String(d.referenceNo ?? "") === referenceNo
      );
      if (hit) {
        const amount = Number(hit.amount);
        if (!Number.isFinite(amount)) {
          return { ok: false, amount: null, reason: "invalid_amount_in_response" };
        }
        return { ok: true, amount };
      }
      // เจอหน้าสุดท้ายแล้วยังไม่เจอ referenceNo → รายการอาจยังไม่ขึ้นใน API
    } catch {
      return { ok: false, amount: null, reason: "easydonate_unreachable" };
    }
  }
  return { ok: false, amount: null, reason: "reference_not_found" };
}
