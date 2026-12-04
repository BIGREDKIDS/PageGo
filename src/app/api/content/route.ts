import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/content — ฟีดเนื้อหาจริง (server-side fetch + cache 10 นาที)
 * - ไม่มี q: บทความจาก dev.to (กรองด้วย cat ได้)
 * - มี q: ค้นหาจาก Hacker News (Algolia)
 * ทดแทนการยิง API ตรง ๆ จาก client แบบเดิม (localStorage SPA)
 */

export const dynamic = "force-dynamic";

const DEVTO = "https://dev.to/api/articles";
const HNSEARCH = "https://hn.algolia.com/api/v1/search";
const TTL = 10 * 60 * 1000;

interface Item {
  id: string
  title: string
  desc: string
  author: string
  url: string
  likes: number
  comments: number
  date: string
  tag: string
  source: string
}

const cache = new Map<string, { at: number; items: Item[] }>()

function cacheGet(key: string): Item[] | null {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL) return hit.items
  if (hit) cache.delete(key)
  return null
}

function cacheSet(key: string, items: Item[]) {
  if (cache.size > 40) cache.clear()
  cache.set(key, { at: Date.now(), items })
}

function mapDevto(a: {
  id: number
  title: string
  description?: string
  user?: { name?: string; username?: string }
  url?: string
  path?: string
  positive_reactions_count?: number
  comments_count?: number
  published_at?: string
  tag_list?: string[]
}): Item {
  return {
    id: `dt-${a.id}`,
    title: a.title ?? "",
    desc: (a.description ?? "").slice(0, 180),
    author: (a.user && (a.user.name || a.user.username)) || "Dev.to",
    url: a.url || (a.path ? `https://dev.to${a.path}` : "https://dev.to"),
    likes: a.positive_reactions_count ?? 0,
    comments: a.comments_count ?? 0,
    date: a.published_at ?? new Date().toISOString(),
    tag: (a.tag_list && a.tag_list[0]) || "tech",
    source: "dev.to",
  }
}

function mapHn(h: {
  objectID: string
  title?: string
  story_title?: string
  url?: string
  story_url?: string
  author?: string
  points?: number
  num_comments?: number
  created_at?: string
}): Item {
  const title = h.title || h.story_title || "(ไม่มีหัวข้อ)"
  return {
    id: `hn-${h.objectID}`,
    title,
    desc: "",
    author: h.author ?? "HN",
    url: h.url || h.story_url || `https://news.ycombinator.com/item?id=${h.objectID}`,
    likes: h.points ?? 0,
    comments: h.num_comments ?? 0,
    date: h.created_at ?? new Date().toISOString(),
    tag: "hn",
    source: "Hacker News",
  }
}

async function fetchJson(url: string, timeoutMs = 9000): Promise<unknown> {
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { accept: "application/json" },
  })
  if (!res.ok) throw new Error(`http_${res.status}`)
  return res.json()
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const q = (sp.get("q") ?? "").trim()
  const catKey = (sp.get("cat") ?? "all").trim()
  const perPage = Math.min(Math.max(Number(sp.get("per_page") ?? 30), 5), 40)

  try {
    if (q) {
      const key = `q:${q.toLowerCase()}`
      const cached = cacheGet(key)
      if (cached) return NextResponse.json({ items: cached })
      const data = (await fetchJson(`${HNSEARCH}?query=${encodeURIComponent(q)}&hitsPerPage=${perPage}`)) as {
        hits?: Parameters<typeof mapHn>[0][]
      }
      const items = (data.hits ?? []).filter((h) => h.title || h.story_title).map(mapHn)
      cacheSet(key, items)
      return NextResponse.json({ items })
    }

    const cat = CATS[catKey]
    const tag = cat ? cat.tag : ""
    const key = `tag:${tag || "all"}`
    const cached = cacheGet(key)
    if (cached) return NextResponse.json({ items: cached })

    const url = tag
      ? `${DEVTO}?tag=${encodeURIComponent(tag)}&top=1&per_page=${perPage}`
      : `${DEVTO}?top=1&per_page=${perPage}`
    const data = (await fetchJson(url)) as Parameters<typeof mapDevto>[]
    const items = Array.isArray(data) ? data.map(mapDevto) : []
    cacheSet(key, items)
    return NextResponse.json({ items })
  } catch {
    const cached = cacheGet(`tag:${CATS[catKey]?.tag ?? ""}`) ?? cacheGet(`q:${q.toLowerCase()}`)
    if (cached) return NextResponse.json({ items: cached, stale: true })
    return NextResponse.json({ items: [], error: "ดึงเนื้อหาไม่สำเร็จ กรุณาลองใหม่" }, { status: 502 })
  }
}

const CATS: Record<string, { tag: string; name: string; icon: string }> = {
  tech: { tag: "technology", name: "เทคโนโลยี", icon: "💻" },
  code: { tag: "programming", name: "เขียนโปรแกรม", icon: "⌨️" },
  ai: { tag: "ai", name: "AI & ML", icon: "🤖" },
  web: { tag: "webdev", name: "เว็บและแอป", icon: "🌐" },
  mobile: { tag: "mobile", name: "แอปมือถือ", icon: "📱" },
  cloud: { tag: "devops", name: "คลาวด์ / DevOps", icon: "☁️" },
  secure: { tag: "security", name: "ความปลอดภัย", icon: "🔐" },
  game: { tag: "gamedev", name: "เกม", icon: "🎮" },
  tool: { tag: "productivity", name: "เครื่องมือดิจิทัล", icon: "⚡" },
  career: { tag: "career", name: "อาชีพและการเรียนรู้", icon: "🚀" },
}
