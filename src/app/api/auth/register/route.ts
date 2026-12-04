import { NextRequest, NextResponse } from "next/server";
import { db, ensureDb } from "@/lib/db";
import {
  hashPassword,
  createSessionToken,
  publicUser,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "@/lib/auth";

/** POST /api/auth/register — สมัครสมาชิก บันทึกลงฐานข้อมูลจริง */
export async function POST(req: NextRequest) {
  await ensureDb();
  let body: { username?: unknown; password?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const username = String(body.username ?? "").trim();
  const password = String(body.password ?? "");

  if (username.length < 3 || username.length > 24) {
    return NextResponse.json({ error: "ชื่อผู้ใช้ต้องมีความยาว 3-24 ตัวอักษร" }, { status: 400 });
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
    return NextResponse.json(
      { error: "ชื่อผู้ใช้ใช้ได้เฉพาะ a-z, ตัวเลข, _ . - เท่านั้น" },
      { status: 400 }
    );
  }
  if (password.length < 6) {
    return NextResponse.json({ error: "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร" }, { status: 400 });
  }

  const exists = await db.user.findUnique({ where: { username } });
  if (exists) {
    return NextResponse.json({ error: "ชื่อผู้ใช้นี้ถูกใช้งานแล้ว กรุณาเลือกชื่ออื่น" }, { status: 409 });
  }

  const user = await db.user.create({
    data: {
      username,
      passwordHash: hashPassword(password),
      role: process.env.ADMIN_USERNAME && username === process.env.ADMIN_USERNAME ? "admin" : "user",
    },
  });

  const res = NextResponse.json({ user: publicUser(user) }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, createSessionToken(user.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
