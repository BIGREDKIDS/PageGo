import { NextRequest, NextResponse } from "next/server";
import { db, ensureDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

/** GET /api/campaigns — รายการแคมเปญที่ active (สาธารณะ) กรองด้วย type ได้ */
export async function GET(req: NextRequest) {
  await ensureDb();
  const type = req.nextUrl.searchParams.get("type");
  const campaigns = await db.campaign.findMany({
    where: {
      status: "active",
      ...(type === "game" || type === "general" ? { type } : {}),
    },
    include: { category: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ campaigns });
}

/** POST /api/campaigns — เพิ่มแคมเปญ (เฉพาะแอดมิน) */
export async function POST(req: NextRequest) {
  await ensureDb();
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "เฉพาะผู้ดูแลระบบเท่านั้น" }, { status: 403 });
  }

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

  const name = String(body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "กรุณากรอกชื่อแคมเปญ" }, { status: 400 });
  }

  let categoryId: string | null = null;
  const categoryName = String(body.categoryName ?? "").trim();
  if (categoryName) {
    const cat = await db.category.upsert({
      where: { name: categoryName },
      create: { name: categoryName },
      update: {},
    });
    categoryId = cat.id;
  }

  const campaign = await db.campaign.create({
    data: {
      name,
      description: body.description ? String(body.description) : null,
      type: body.type === "game" ? "game" : "general",
      coverUrl: body.coverUrl ? String(body.coverUrl) : null,
      ctaUrl: body.ctaUrl ? String(body.ctaUrl) : null,
      playUrl: body.playUrl ? String(body.playUrl) : null,
      status: body.status === "inactive" ? "inactive" : "active",
      categoryId,
    },
    include: { category: true },
  });
  return NextResponse.json({ campaign }, { status: 201 });
}
