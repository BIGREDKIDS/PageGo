import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const SECRET = process.env.AUTH_SECRET || "pagego-dev-secret-change-me";
if (!process.env.AUTH_SECRET) {
  console.warn(
    "[pagego] AUTH_SECRET is not set — using the dev fallback secret. Set AUTH_SECRET in production!"
  );
}
export const SESSION_COOKIE = "pg_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 วัน

/* ---------- password hashing (scrypt ในตัว Node ไม่ต้องพึ่งแพ็กเกจภายนอก) ---------- */

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const test = scryptSync(password, salt, 64);
  const ref = Buffer.from(hash, "hex");
  if (ref.length !== test.length) return false;
  return timingSafeEqual(test, ref);
}

/* ---------- session token: userId.expiry.hmac ---------- */

function sign(payload: string): string {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

export function createSessionToken(userId: string): string {
  const exp = Date.now() + SESSION_MAX_AGE * 1000;
  const payload = `${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx <= 0) return null;
  const payload = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = sign(payload);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
  const dot = payload.indexOf(".");
  if (dot <= 0) return null;
  const userId = payload.slice(0, dot);
  const exp = Number(payload.slice(dot + 1));
  if (!userId || !Number.isFinite(exp) || exp < Date.now()) return null;
  return userId;
}

/** ดึงผู้ใช้ปัจจุบันจาก cookie ของ request */
export async function getSessionUser() {
  const store = await cookies();
  const userId = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return db.user.findUnique({ where: { id: userId } });
}

/** ฟิลด์ที่ปลอดภัยสำหรับส่งกลับ client (ไม่รวม passwordHash) */
export function publicUser(u: {
  id: string;
  username: string;
  role: string;
  credits: number;
  isVip: boolean;
  vipUntil: Date | null;
  createdAt: Date;
}) {
  return {
    id: u.id,
    username: u.username,
    role: u.role,
    credits: u.credits,
    isVip: u.isVip,
    vipUntil: u.vipUntil ? u.vipUntil.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
  };
}
