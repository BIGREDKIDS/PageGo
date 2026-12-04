import { NextRequest, NextResponse } from "next/server";
import { db, ensureDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

/** POST /api/campaigns/[id]/click — นับสถิติการกดแบนเนอร์ (User Interactions) */
export async function POST(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  await ensureDb();
  const { id } = await ctx.params;
  const user = await getSessionUser();

  try {
    const campaign = await db.campaign.update({
      where: { id },
      data: { clicks: { increment: 1 } },
    });
    await db.userInteraction.create({
      data: {
        userId: user?.id ?? null,
        campaignId: id,
        action: "click",
      },
    });
    return NextResponse.json({ ok: true, clicks: campaign.clicks });
  } catch {
    return NextResponse.json({ ok: false, error: "ไม่พบแคมเปญนี้" }, { status: 404 });
  }
}
