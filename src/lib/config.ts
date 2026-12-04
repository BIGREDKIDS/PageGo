/** ค่าคงที่กลางของระบบชำระเงิน PageGo (client อ่านได้ผ่าน /api/config) */
export const VIP_PRICE = Number(process.env.VIP_PRICE || 99); // บาท / 30 วัน
export const VIP_DAYS = Number(process.env.VIP_DAYS || 30);
export const TOPUP_AMOUNTS = (process.env.TOPUP_AMOUNTS || "50,100,300,500")
  .split(",")
  .map((s) => Number(s.trim()))
  .filter((n) => Number.isFinite(n) && n > 0);
export const APP_VERSION = "V5.0.0";
export const APP_NAME = "PageGo";
