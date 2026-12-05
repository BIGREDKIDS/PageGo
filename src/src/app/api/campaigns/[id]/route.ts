import { NextRequest, NextResponse } from "next/server";
import { db, ensureDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

/** PATCH /api/campaigns/[id] — แก้ไขแคมเปญ (เฉพาะแอดมิน) */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }

  const { id } = await ctx.params;
  let body: {
    name?: unknown;
    description?: unknown;
    type?: unknown;
    coverUrl?: unknown;
    ctaUrl?: unknown;
    playUrl?: unknown;
    status?: unknown;
    categoryName?: unknown;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "รูปแบบข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }

  const data: Record<string, unknown> = {};
  if (body.name != null) data.name = String(body.name).trim();
  if (body.description !== undefined) data.description = body.description ? String(body.description) : null;
  if (body.type != null) data.type = body.type === "game" ? "game" : "general";
  if (body.coverUrl !== undefined) data.coverUrl = body.coverUrl ? String(body.coverUrl) : null;
  if (body.ctaUrl !== undefined) data.ctaUrl = body.ctaUrl ? String(body.ctaUrl) : null;
  if (body.playUrl !== undefined) data.playUrl = body.playUrl ? String(body.playUrl) : null;
  if (body.status != null) data.status = body.status === "inactive" ? "inactive" : "active";
  if (body.categoryName !== undefined) {
    const categoryName = String(body.categoryName).trim();
    if (categoryName) {
      const cat = await db.category.upsert({
        where: { name: categoryName },
        create: { name: categoryName },
        update: {},
      });
      data.categoryId = cat.id;
    } else {
      data.categoryId = null;
    }
  }

  try {
    const campaign = await db.campaign.update({ where: { id }, data, include: { category: true } });
    return NextResponse.json({ campaign });
  } catch {
    return NextResponse.json({ error: "ไม่พบแคมเปญนี้" }, { status: 404 });
  }
}

/** DELETE /api/campaigns/[id] — ลบแคมเปญ (เฉพาะแอดมิน) */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }
  const { id } = await ctx.params;
  try {
    await db.campaign.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "ไม่พบแคมเปญนี้" }, { status: 404 });
  }
}
