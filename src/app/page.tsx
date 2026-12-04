'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './pagego.css'

/* ============================== types ============================== */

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

interface User {
  id: string
  username: string
  role: string
  credits: number
  isVip: boolean
  vipUntil: string | null
  createdAt: string
  orderCount?: number
}

interface Order {
  id: string
  amount: number
  type: 'vip' | 'credits'
  status: 'pending' | 'paid' | 'failed' | string
  createdAt: string
  paidAt?: string | null
  referenceNo?: string | null
}

interface Campaign {
  id: string
  name: string
  description: string | null
  type: 'game' | 'general'
  coverUrl: string | null
  ctaUrl: string | null
  playUrl: string | null
  status: string
  clicks: number
  category?: { name: string } | null
  createdAt: string
}

interface Config {
  vipPrice: number
  vipDays: number
  topupAmounts: number[]
  version: string
  easyDonateConfigured: boolean
}

type Tab = 'home' | 'search' | 'hist' | 'favs' | 'me'

const CATS: Record<string, { name: string; icon: string; grad: string }> = {
  tech: { name: 'เทคโนโลยี', icon: '💻', grad: 'g-tech' },
  code: { name: 'เขียนโปรแกรม', icon: '⌨️', grad: 'g-biz' },
  ai: { name: 'AI & ML', icon: '🤖', grad: 'g-life' },
  web: { name: 'เว็บและแอป', icon: '🌐', grad: 'g-news' },
  mobile: { name: 'แอปมือถือ', icon: '📱', grad: 'g-sport' },
  cloud: { name: 'คลาวด์ / DevOps', icon: '☁️', grad: 'g-edu' },
  secure: { name: 'ความปลอดภัย', icon: '🔐', grad: 'g-ent' },
  game: { name: 'เกม', icon: '🎮', grad: 'g-game' },
  tool: { name: 'เครื่องมือดิจิทัล', icon: '⚡', grad: 'g-health' },
  career: { name: 'อาชีพและการเรียนรู้', icon: '🚀', grad: 'g-travel' },
}

const TAG2CAT: Record<string, string> = {}
for (const k of Object.keys(CATS)) TAG2CAT[k] = k
const KEY2CAT: Record<string, string> = {
  javascript: 'code', typescript: 'code', programming: 'code', node: 'code', python: 'code',
  react: 'web', webdev: 'web', css: 'web', html: 'web', frontend: 'web', nextjs: 'web',
  ai: 'ai', machinelearning: 'ai', llm: 'ai', datascience: 'ai', opensource: 'tech',
  android: 'mobile', ios: 'mobile', flutter: 'mobile', devops: 'cloud', kubernetes: 'cloud',
  docker: 'cloud', aws: 'cloud', security: 'secure', cybersecurity: 'secure',
  gamedev: 'game', gaming: 'game', productivity: 'tool', career: 'career', sql: 'code',
}

function metaOf(it: { tag: string }) {
  const key = TAG2CAT[it.tag] ?? KEY2CAT[it.tag] ?? 'tech'
  const c = CATS[key] ?? CATS.tech
  return { icon: c.icon, grad: c.grad, catName: c.name }
}

function fmt(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'เมื่อสักครู่'
  if (m < 60) return `${m} นาทีที่แล้ว`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} ชม.ที่แล้ว`
  const d = Math.floor(h / 24)
  if (d < 8) return `${d} วันที่แล้ว`
  return new Date(iso).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })
}

function lsGet(key: string): Item[] {
  try {
    const raw = localStorage.getItem(key)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((x) => x && typeof x === 'object') : []
  } catch {
    return []
  }
}

function lsSet(key: string, v: Item[]) {
  try {
    localStorage.setItem(key, JSON.stringify(v.slice(0, 100)))
  } catch {
    /* ignore */
  }
}

/* ============================== page ============================== */

export default function PageGo() {
  const [splash, setSplash] = useState(true)
  const [tab, setTab] = useState<Tab>('home')
  const [user, setUser] = useState<User | null>(null)
  const [cfg, setCfg] = useState<Config | null>(null)

  // feed / search
  const [items, setItems] = useState<Item[]>([])
  const [feedLoading, setFeedLoading] = useState(true)
  const [feedErr, setFeedErr] = useState('')
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [results, setResults] = useState<Item[] | null>(null)
  const [searching, setSearching] = useState(false)

  // favs / history (localStorage)
  const [favs, setFavs] = useState<Item[]>([])
  const [hist, setHist] = useState<Item[]>([])
  const [detail, setDetail] = useState<Item | null>(null)

  // auth
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authForm, setAuthForm] = useState({ username: '', password: '', confirm: '' })
  const [authErr, setAuthErr] = useState('')
  const [authBusy, setAuthBusy] = useState(false)

  // orders / payment
  const [orders, setOrders] = useState<Order[]>([])
  const [pay, setPay] = useState<{ order: Order; payUrl: string } | null>(null)
  const [payStatus, setPayStatus] = useState<'pending' | 'paid' | 'timeout'>('pending')
  const [topupOpen, setTopupOpen] = useState(false)
  const [busyOrder, setBusyOrder] = useState(false)
  const [payUrlFallback, setPayUrlFallback] = useState('')

  // campaigns (PromoterHub)
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [campFilter, setCampFilter] = useState<'all' | 'game' | 'general'>('all')
  const [campsLoading, setCampsLoading] = useState(true)
  const [campForm, setCampForm] = useState({
    name: '', description: '', type: 'game', categoryName: '', coverUrl: '', ctaUrl: '', playUrl: '',
  })
  const [campBusy, setCampBusy] = useState(false)

  const [toast, setToast] = useState('')
  const toastTimer = useRef<number | null>(null)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2400)
  }, [])

  /* ---------- data loading ---------- */

  const loadUser = useCallback(async () => {
    try {
      const r = await fetch('/api/auth/me')
      const d = await r.json()
      setUser(d.user ?? null)
    } catch {
      /* ignore */
    }
  }, [])

  const loadOrders = useCallback(async () => {
    try {
      const r = await fetch('/api/orders')
      if (!r.ok) return
      const d = await r.json()
      setOrders(d.orders ?? [])
    } catch {
      /* ignore */
    }
  }, [])

  const loadFeed = useCallback(async (catKey: string) => {
    setFeedLoading(true)
    setFeedErr('')
    try {
      const r = await fetch(`/api/content?cat=${encodeURIComponent(catKey)}`)
      const d = await r.json()
      if (!r.ok || d.error) throw new Error(d.error ?? 'error')
      setItems(d.items ?? [])
    } catch {
      setFeedErr('โหลดเนื้อหาไม่สำเร็จ ลองกดรีเฟรชอีกครั้ง')
      setItems([])
    } finally {
      setFeedLoading(false)
    }
  }, [])

  const loadCampaigns = useCallback(async () => {
    setCampsLoading(true)
    try {
      const r = await fetch('/api/campaigns')
      const d = await r.json()
      setCampaigns(d.campaigns ?? [])
    } catch {
      /* ignore */
    } finally {
      setCampsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUser()
    fetch('/api/config').then((r) => r.json()).then(setCfg).catch(() => {})
    const t = window.setTimeout(() => setSplash(false), 450)
    setFavs(lsGet('pagego_v5_favs'))
    setHist(lsGet('pagego_v5_hist'))
    return () => window.clearTimeout(t)
  }, [loadUser])

  useEffect(() => {
    loadFeed(cat)
  }, [cat, loadFeed])

  useEffect(() => {
    if (user) loadOrders()
    else setOrders([])
  }, [user, loadOrders])

  useEffect(() => {
    loadCampaigns()
  }, [loadCampaigns])

  /* ---------- actions ---------- */

  const openItem = useCallback((it: Item) => {
    window.open(it.url, '_blank', 'noopener')
    setHist((prev) => {
      if (prev[0]?.id === it.id) return prev
      const next = [it, ...prev.filter((x) => x.id !== it.id)].slice(0, 100)
      lsSet('pagego_v5_hist', next)
      return next
    })
  }, [])

  const showDetail = useCallback((it: Item) => setDetail(it), [])

  const toggleFav = useCallback(
    (it: Item) => {
      setFavs((prev) => {
        const has = prev.some((x) => x.id === it.id)
        const next = has ? prev.filter((x) => x.id !== it.id) : [it, ...prev]
        lsSet('pagego_v5_favs', next)
        showToast(has ? 'นำออกจากรายการโปรดแล้ว' : 'เพิ่มในรายการโปรดแล้ว')
        return next
      })
    },
    [showToast]
  )

  const trackClick = useCallback(async (id: string) => {
    try {
      await fetch(`/api/campaigns/${id}/click`, { method: 'POST' })
    } catch {
      /* ignore */
    }
  }, [])

  const doSearch = useCallback(async () => {
    const query = q.trim()
    if (!query) {
      setResults(null)
      return
    }
    setSearching(true)
    try {
      const r = await fetch(`/api/content?q=${encodeURIComponent(query)}`)
      const d = await r.json()
      setResults(d.items ?? [])
    } catch {
      setResults([])
    } finally {
      setSearching(false)
    }
  }, [q])

  const copyText = useCallback(
    async (text: string, label = 'คัดลอกแล้ว') => {
      try {
        await navigator.clipboard.writeText(text)
        showToast(label)
      } catch {
        showToast('คัดลอกไม่สำเร็จ')
      }
    },
    [showToast]
  )

  /* ---------- auth ---------- */

  const submitAuth = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      setAuthErr('')
      const username = authForm.username.trim()
      const password = authForm.password
      if (authMode === 'register' && password !== authForm.confirm) {
        setAuthErr('รหัสผ่านทั้งสองช่องไม่ตรงกัน')
        return
      }
      setAuthBusy(true)
      try {
        const r = await fetch(`/api/auth/${authMode === 'login' ? 'login' : 'register'}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        })
        const d = await r.json()
        if (!r.ok) {
          setAuthErr(d.error ?? 'ทำรายการไม่สำเร็จ')
          return
        }
        setUser(d.user)
        setAuthForm({ username: '', password: '', confirm: '' })
        showToast(authMode === 'login' ? `ยินดีต้อนรับกลับ ${d.user.username}` : 'สมัครสมาชิกสำเร็จ เริ่มใช้งานได้เลย')
      } catch {
        setAuthErr('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ')
      } finally {
        setAuthBusy(false)
      }
    },
    [authForm, authMode, showToast]
  )

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      /* ignore */
    }
    setUser(null)
    showToast('ออกจากระบบแล้ว')
  }, [showToast])

  /* ---------- orders / payment ---------- */

  const startOrder = useCallback(
    async (type: 'vip' | 'credits', amount?: number) => {
      if (!user) {
        setTab('me')
        showToast('กรุณาเข้าสู่ระบบก่อนสั่งซื้อ')
        return
      }
      setBusyOrder(true)
      setPayUrlFallback('')
      try {
        const r = await fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(type === 'vip' ? { type } : { type, amount }),
        })
        const d = await r.json()
        if (!r.ok) {
          showToast(d.error ?? 'สร้างออเดอร์ไม่สำเร็จ')
          return
        }
        setPayStatus('pending')
        setPay({ order: d.order, payUrl: d.payUrl })
        const w = window.open(d.payUrl, '_blank', 'noopener,noreferrer')
        if (!w) {
          setPayUrlFallback(d.payUrl)
          showToast('เปิดหน้าต่างใหม่ถูกบล็อก — กดปุ่มเปิดหน้าชำระเงินในหน้าต่างนี้')
        }
        loadOrders()
      } catch {
        showToast('เกิดข้อผิดพลาด กรุณาลองอีกครั้ง')
      } finally {
        setBusyOrder(false)
      }
    },
    [user, showToast, loadOrders]
  )

  const checkOrder = useCallback(
    async (id: string) => {
      try {
        const r = await fetch(`/api/orders/${id}`)
        const d = await r.json()
        if (d.order?.status === 'paid') {
          showToast('ชำระเงินสำเร็จ สิทธิ์ถูกอัปเดตแล้ว')
          if (d.user) setUser(d.user)
          loadOrders()
        } else {
          showToast('ยังไม่พบการชำระเงิน — ระบบจะอัปเดตอัตโนมัติเมื่อได้รับ webhook')
        }
      } catch {
        showToast('ตรวจสอบสถานะไม่สำเร็จ')
      }
    },
    [showToast, loadOrders]
  )

  /* polling สถานะออเดอร์ทุก 3 วินาที (สูงสุด 2 นาที) */
  useEffect(() => {
    if (!pay || pay.order.status === 'paid') return
    const start = Date.now()
    const timer = window.setInterval(async () => {
      try {
        const r = await fetch(`/api/orders/${pay.order.id}`)
        if (!r.ok) return
        const d = await r.json()
        if (d.order?.status === 'paid') {
          setPay((p) => (p ? { ...p, order: { ...p.order, status: 'paid' } } : p))
          setPayStatus('paid')
          if (d.user) setUser(d.user)
          loadOrders()
          showToast(
            pay.order.type === 'vip'
              ? 'ชำระเงินสำเร็จ เปิดใช้งาน VIP แล้ว'
              : `ชำระเงินสำเร็จ เพิ่มเครดิต +${d.order.amount} บาท`
          )
        } else if (Date.now() - start > 120_000) {
          setPayStatus('timeout')
        }
      } catch {
        /* keep polling */
      }
    }, 3000)
    return () => window.clearInterval(timer)
  }, [pay, showToast, loadOrders])

  /* ---------- admin (PromoterHub) ---------- */

  const addCampaign = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!campForm.name.trim()) {
        showToast('กรุณากรอกชื่อแคมเปญ')
        return
      }
      setCampBusy(true)
      try {
        const r = await fetch('/api/campaigns', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(campForm),
        })
        const d = await r.json()
        if (!r.ok) {
          showToast(d.error ?? 'เพิ่มแคมเปญไม่สำเร็จ')
          return
        }
        setCampaigns((prev) => [d.campaign, ...prev])
        setCampForm({ name: '', description: '', type: 'game', categoryName: '', coverUrl: '', ctaUrl: '', playUrl: '' })
        showToast('เพิ่มแคมเปญแล้ว')
      } catch {
        showToast('เกิดข้อผิดพลาด')
      } finally {
        setCampBusy(false)
      }
    },
    [campForm, showToast]
  )

  const deleteCampaign = useCallback(
    async (id: string) => {
      try {
        const r = await fetch(`/api/campaigns/${id}`, { method: 'DELETE' })
        if (!r.ok) {
          showToast('ลบไม่สำเร็จ')
          return
        }
        setCampaigns((prev) => prev.filter((c) => c.id !== id))
        showToast('ลบแคมเปญแล้ว')
      } catch {
        showToast('เกิดข้อผิดพลาด')
      }
    },
    [showToast]
  )

  const toggleCampaign = useCallback(
    async (c: Campaign) => {
      try {
        const r = await fetch(`/api/campaigns/${c.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: c.status === 'active' ? 'inactive' : 'active' }),
        })
        const d = await r.json()
        if (!r.ok) {
          showToast('อัปเดตไม่สำเร็จ')
          return
        }
        setCampaigns((prev) => prev.map((x) => (x.id === c.id ? { ...x, status: d.campaign.status } : x)))
      } catch {
        showToast('เกิดข้อผิดพลาด')
      }
    },
    [showToast]
  )

  /* ---------- derived ---------- */

  const top5 = useMemo(() => [...items].sort((a, b) => b.likes - a.likes).slice(0, 5), [items])
  const visibleCamps = useMemo(
    () =>
      campaigns
        .filter((c) => c.status === 'active')
        .filter((c) => (campFilter === 'all' ? true : c.type === campFilter)),
    [campaigns, campFilter]
  )
  const detailFav = detail ? favs.some((x) => x.id === detail.id) : false

  /* ============================== render ============================== */

  return (
    <div id="app">
      <div className={`splash${splash ? '' : ' off'}`}>
        <div className="big">P</div>
        <h1>PageGo</h1>
        <p>Full-Stack Edition · {cfg?.version ?? 'V5.0.0'}</p>
        <div className="dot" />
      </div>

      {/* ---------------- HOME ---------------- */}
      <main className={`screen${tab === 'home' ? ' on' : ''}`}>
        <div className="home-top">
          <div className="hdr">
            <div className="hdr-row">
              <div className="logo">P</div>
              <div className="brand">
                <b>PageGo</b>
                <span>เนื้อหาจริงจากแหล่งทั่วโลก · Full-Stack {cfg?.version ?? 'V5.0.0'}</span>
              </div>
              <div className="hdr-ic">
                <button className="icbtn" title="โหลดเนื้อหาใหม่" onClick={() => loadFeed(cat)}>
                  <svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.34-5.66" /><path d="M20 4v4h-4" /></svg>
                </button>
                {user?.isVip ? (
                  <span className="vip-badge hdr-vip">VIP</span>
                ) : (
                  <button className="icbtn" title="สมาชิก" onClick={() => setTab('me')}>
                    <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4.5 20c1.2-3.4 4-5 7.5-5s6.3 1.6 7.5 5" /></svg>
                  </button>
                )}
              </div>
            </div>
            <button className="searchbar" onClick={() => setTab('search')}>
              <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <span>ค้นหาเนื้อหาจากทั่วโลก…</span>
            </button>
          </div>
          <div className="chips">
            <button className={`chip${cat === 'all' ? ' on' : ''}`} onClick={() => setCat('all')}>ทั้งหมด</button>
            {Object.keys(CATS).map((k) => (
              <button key={k} className={`chip${cat === k ? ' on' : ''}`} onClick={() => setCat(k)}>
                {CATS[k].icon} {CATS[k].name}
              </button>
            ))}
          </div>
        </div>

        <div className="vipban" onClick={() => (user ? startOrder('vip') : setTab('me'))}>
          <div className="vb-l">
            <div className="vb-t">PageGo VIP</div>
            <div className="vb-s">
              {user?.isVip && user.vipUntil
                ? `สิทธิ์ VIP ถึง ${new Date(user.vipUntil).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}`
                : `ปลดล็อกสิทธิพิเศษ · ${cfg?.vipPrice ?? 99} บาท / ${cfg?.vipDays ?? 30} วัน · จ่ายผ่าน EasyDonate`}
            </div>
          </div>
          <div className="vb-cta">{user ? (user.isVip ? 'ต่ออายุ' : 'สมัครเลย') : 'เข้าสู่ระบบ'}</div>
        </div>

        <div className="sec">
          <div className="sec-h">
            <h2>PromoterHub</h2>
            <span className="secsub">แบนเนอร์จากฐานข้อมูล</span>
            <div className="seg-mini">
              {(['all', 'game', 'general'] as const).map((f) => (
                <button key={f} className={campFilter === f ? 'on' : ''} onClick={() => setCampFilter(f)}>
                  {f === 'all' ? 'ทั้งหมด' : f === 'game' ? 'เกม' : 'ทั่วไป'}
                </button>
              ))}
            </div>
          </div>
          {campsLoading ? (
            <div className="skel camp-skel" />
          ) : visibleCamps.length === 0 ? (
            <div className="empty-hint">ยังไม่มีแคมเปญ — เพิ่มได้ในแท็บฉัน (ผู้ดูแลระบบ)</div>
          ) : (
            <div className="camp-strip">
              {visibleCamps.map((c) => (
                <article key={c.id} className={`camp ${c.type === 'game' ? 'camp-game' : 'camp-general'}`}>
                  <div className="camp-cv">
                    {c.coverUrl ? (
                      <img src={c.coverUrl} alt={c.name} />
                    ) : (
                      <span className="camp-ph">{c.name.slice(0, 2).toUpperCase()}</span>
                    )}
                    <span className="camp-badge">{c.category?.name ?? (c.type === 'game' ? 'เกม' : 'ทั่วไป')}</span>
                  </div>
                  <div className="camp-body">
                    <b>{c.name}</b>
                    {c.description && <span className="camp-desc">{c.description}</span>}
                    <div className="camp-actions">
                      {c.playUrl && (
                        <a
                          className="camp-btn play"
                          href={c.playUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackClick(c.id)}
                        >
                          Play Now
                        </a>
                      )}
                      {c.ctaUrl && (
                        <a
                          className="camp-btn go"
                          href={c.ctaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackClick(c.id)}
                        >
                          Go to Site
                        </a>
                      )}
                    </div>
                    <div className="camp-meta">{fmt(c.clicks)} ครั้งที่กด</div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="sec">
          <div className="sec-h">
            <h2>อันดับฮิต</h2>
            <span className="secsub">เรียงตามความนิยมจริง</span>
            <span className="link" onClick={() => setTab('search')}>ค้นหาเพิ่ม</span>
          </div>
          <div className="trend">
            {top5.map((it, i) => (
              <div className="trow" key={it.id} onClick={() => showDetail(it)}>
                <div className={`trk r${i + 1}`}>{i + 1}</div>
                <div className="tt">{it.title}</div>
                <div className="th">♥ {fmt(it.likes)}</div>
              </div>
            ))}
            {!feedLoading && top5.length === 0 && <div className="empty-hint">ยังไม่มีข้อมูลอันดับ</div>}
          </div>
        </div>

        <div className="sec">
          <div className="sec-h">
            <h2>แนะนำสำหรับคุณ</h2>
            <span className="secsub">{feedLoading ? 'กำลังโหลด…' : `จากแหล่งจริง ${items.length} รายการ`}</span>
            <span className="link" onClick={() => loadFeed(cat)}>รีเฟรช</span>
          </div>
          {feedLoading ? (
            <div className="grid">
              {[0, 1, 2, 3].map((i) => (
                <div className="skel-card" key={i}>
                  <div className="skel skel-cv" />
                  <div className="skel skel-l1" />
                  <div className="skel skel-l2" />
                </div>
              ))}
            </div>
          ) : feedErr ? (
            <div className="empty">
              <div className="em">📡</div>
              <p>{feedErr}</p>
              <button onClick={() => loadFeed(cat)}>ลองอีกครั้ง</button>
            </div>
          ) : (
            <div className="grid">
              {items.map((it) => {
                const m = metaOf(it)
                const fav = favs.some((x) => x.id === it.id)
                return (
                  <div className="gcard" key={it.id} onClick={() => showDetail(it)}>
                    <div className={`cv ${m.grad}`}>
                      <span>{m.icon}</span>
                      <span className="bdg">{m.catName}</span>
                      <button
                        className={`fav-mini${fav ? ' on' : ''}`}
                        title="รายการโปรด"
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleFav(it)
                        }}
                      >
                        ♥
                      </button>
                    </div>
                    <div className="gc-body">
                      <div className="gc-t">{it.title}</div>
                      <div className="gc-m">
                        <span>{it.author}</span>
                        <span className="dv">·</span>
                        <span>♥ {fmt(it.likes)}</span>
                        <span className="dv">·</span>
                        <span>{timeAgo(it.date)}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
              {items.length === 0 && <div className="empty-hint">ไม่พบเนื้อหาในหมวดนี้</div>}
            </div>
          )}
        </div>
      </main>

      {/* ---------------- SEARCH ---------------- */}
      <main className={`screen${tab === 'search' ? ' on' : ''}`}>
        <div className="pgttl">ค้นหา</div>
        <div className="searchwrap">
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input
            value={q}
            placeholder="พิมพ์คำที่ต้องการค้นหา…"
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && doSearch()}
            aria-label="คำค้นหา"
          />
          <button className="qbtn" title="ค้นหา" onClick={doSearch}>ค้นหา</button>
          {q && (
            <button
              className="qbtn clear"
              title="ล้าง"
              onClick={() => {
                setQ('')
                setResults(null)
              }}
            >
              ✕
            </button>
          )}
        </div>
        <div className="kw">
          {['react', 'ai', 'nextjs', 'python', 'typescript'].map((k) => (
            <button
              className="chip"
              key={k}
              onClick={() => {
                setQ(k)
                setSearching(true)
                fetch(`/api/content?q=${encodeURIComponent(k)}`)
                  .then((r) => r.json())
                  .then((d) => setResults(d.items ?? []))
                  .catch(() => setResults([]))
                  .finally(() => setSearching(false))
              }}
            >
              {k}
            </button>
          ))}
        </div>
        <div className="body-pad">
          {searching && (
            <div>
              {[0, 1, 2].map((i) => (
                <div className="lrow" key={i}>
                  <div className="skel skel-thumb" />
                  <div className="tt">
                    <div className="skel skel-l1" />
                    <div className="skel skel-l2" />
                  </div>
                </div>
              ))}
            </div>
          )}
          {!searching && results === null && (
            <div className="empty">
              <div className="em">🔍</div>
              <p>พิมพ์คำค้นหา แล้วระบบจะค้นเนื้อหาจริงจาก Hacker News ให้ทันที</p>
            </div>
          )}
          {!searching && results?.length === 0 && (
            <div className="empty">
              <div className="em">🫥</div>
              <p>ไม่พบผลลัพธ์สำหรับคำนี้ ลองคำอื่นดูนะ</p>
            </div>
          )}
          {!searching &&
            results?.map((it) => {
              const m = metaOf(it)
              return (
                <div className="lrow" key={it.id} onClick={() => openItem(it)}>
                  <div className={`lthumb ${m.grad}`}>{m.icon}</div>
                  <div className="tt">
                    <b>{it.title}</b>
                    <div className="lmeta">
                      <span>{it.author}</span>
                      <span>♥ {fmt(it.likes)}</span>
                      <span>💬 {fmt(it.comments)}</span>
                      <span>{timeAgo(it.date)}</span>
                    </div>
                  </div>
                  <button
                    className="xbtn"
                    title="รายการโปรด"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleFav(it)
                    }}
                  >
                    ♥
                  </button>
                </div>
              )
            })}
        </div>
      </main>

      {/* ---------------- HISTORY ---------------- */}
      <main className={`screen${tab === 'hist' ? ' on' : ''}`}>
        <div className="pgttl-row">
          <div className="pgttl">
            ประวัติการดู <small>{hist.length} รายการ</small>
          </div>
          {hist.length > 0 && (
            <button
              className="linkbtn"
              onClick={() => {
                setHist([])
                lsSet('pagego_v5_hist', [])
                showToast('ล้างประวัติแล้ว')
              }}
            >
              ล้างทั้งหมด
            </button>
          )}
        </div>
        {hist.length === 0 ? (
          <div className="empty">
            <div className="em">🕰️</div>
            <p>ยังไม่มีประวัติการอ่าน — เปิดบทความจากหน้าแรกได้เลย</p>
            <button onClick={() => setTab('home')}>ไปหน้าแรก</button>
          </div>
        ) : (
          <div className="body-pad">
            {hist.map((it) => {
              const m = metaOf(it)
              return (
                <div className="lrow" key={it.id} onClick={() => openItem(it)}>
                  <div className={`lthumb ${m.grad}`}>{m.icon}</div>
                  <div className="tt">
                    <b>{it.title}</b>
                    <div className="lmeta">
                      <span>{it.author}</span>
                      <span>{timeAgo(it.date)}</span>
                    </div>
                  </div>
                  <button
                    className="xbtn"
                    title="ลบ"
                    onClick={(e) => {
                      e.stopPropagation()
                      setHist((prev) => {
                        const next = prev.filter((x) => x.id !== it.id)
                        lsSet('pagego_v5_hist', next)
                        return next
                      })
                    }}
                  >
                    ✕
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* ---------------- FAVS ---------------- */}
      <main className={`screen${tab === 'favs' ? ' on' : ''}`}>
        <div className="pgttl">
          รายการโปรด <small>{favs.length} รายการ</small>
        </div>
        {favs.length === 0 ? (
          <div className="empty">
            <div className="em">💜</div>
            <p>แตะรูปหัวใจบนการ์ดเพื่อบันทึกบทความที่ชอบไว้ที่นี่</p>
            <button onClick={() => setTab('home')}>ไปหน้าแรก</button>
          </div>
        ) : (
          <div className="body-pad">
            {favs.map((it) => {
              const m = metaOf(it)
              return (
                <div className="lrow" key={it.id} onClick={() => openItem(it)}>
                  <div className={`lthumb ${m.grad}`}>{m.icon}</div>
                  <div className="tt">
                    <b>{it.title}</b>
                    <div className="lmeta">
                      <span>{it.author}</span>
                      <span>♥ {fmt(it.likes)}</span>
                    </div>
                  </div>
                  <button
                    className="xbtn"
                    title="นำออก"
                    onClick={(e) => {
                      e.stopPropagation()
                      toggleFav(it)
                    }}
                  >
                    ✕
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* ---------------- ME ---------------- */}
      <main className={`screen${tab === 'me' ? ' on' : ''}`}>
        <div className="pgttl">
          ฉัน <small>ฐานข้อมูลจริง · Full-Stack</small>
        </div>

        {!user ? (
          <>
            <div className="pgsub">
              เข้าสู่ระบบหรือสมัครสมาชิกเพื่อใช้ระบบ VIP และเครดิต — ข้อมูลถูกจัดเก็บในฐานข้อมูลจริง (ไม่ใช่ LocalStorage)
            </div>
            <div className="me-card">
              <div className="seg" role="tablist">
                <button
                  className={authMode === 'login' ? 'on' : ''}
                  onClick={() => {
                    setAuthMode('login')
                    setAuthErr('')
                  }}
                >
                  เข้าสู่ระบบ
                </button>
                <button
                  className={authMode === 'register' ? 'on' : ''}
                  onClick={() => {
                    setAuthMode('register')
                    setAuthErr('')
                  }}
                >
                  สมัครสมาชิก
                </button>
              </div>
              <form onSubmit={submitAuth}>
                <div className="fgroup">
                  <label htmlFor="f-username">ชื่อผู้ใช้</label>
                  <input
                    id="f-username"
                    className="finput"
                    placeholder="เช่น pagego_fan"
                    value={authForm.username}
                    onChange={(e) => setAuthForm((f) => ({ ...f, username: e.target.value }))}
                    autoComplete="username"
                    required
                  />
                </div>
                <div className="fgroup">
                  <label htmlFor="f-password">รหัสผ่าน</label>
                  <input
                    id="f-password"
                    className="finput"
                    type="password"
                    placeholder="อย่างน้อย 6 ตัวอักษร"
                    value={authForm.password}
                    onChange={(e) => setAuthForm((f) => ({ ...f, password: e.target.value }))}
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    required
                  />
                </div>
                {authMode === 'register' && (
                  <div className="fgroup">
                    <label htmlFor="f-confirm">ยืนยันรหัสผ่าน</label>
                    <input
                      id="f-confirm"
                      className="finput"
                      type="password"
                      placeholder="พิมพ์รหัสผ่านอีกครั้ง"
                      value={authForm.confirm}
                      onChange={(e) => setAuthForm((f) => ({ ...f, confirm: e.target.value }))}
                      autoComplete="new-password"
                      required
                    />
                  </div>
                )}
                {authErr && <div className="ferr">{authErr}</div>}
                <button className="pbtn" type="submit" disabled={authBusy}>
                  {authBusy ? 'กำลังดำเนินการ…' : authMode === 'login' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
                </button>
              </form>
            </div>
            <div className="hint">
              สมาชิกจะได้รับ <b>เครดิต</b> และสามารถอัปเกรดเป็น <b>VIP</b> ได้ พร้อมชำระเงินอัตโนมัติผ่าน EasyDonate
            </div>
          </>
        ) : (
          <>
            <div className="me-card">
              <div className="me-top">
                <div className="avatar">{user.username.charAt(0).toUpperCase()}</div>
                <div className="me-info">
                  <b>
                    {user.username} {user.isVip && <span className="vip-badge">VIP</span>}
                  </b>
                  <div className="sub">
                    สมาชิกตั้งแต่{' '}
                    {new Date(user.createdAt).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}
                    {user.isVip && user.vipUntil
                      ? ` · VIP ถึง ${new Date(user.vipUntil).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}`
                      : ''}
                  </div>
                </div>
              </div>
              <div className="me-stats">
                <div>
                  <b>{user.credits.toLocaleString('th-TH')}</b>
                  <span>เครดิต (บาท)</span>
                </div>
                <div>
                  <b>{user.isVip ? 'VIP' : 'ทั่วไป'}</b>
                  <span>สถานะสมาชิก</span>
                </div>
                <div>
                  <b>{user.orderCount ?? orders.length}</b>
                  <span>ออเดอร์ทั้งหมด</span>
                </div>
              </div>
            </div>

            <div className="set">
              <div className="row" onClick={() => startOrder('vip')}>
                <div className="em">👑</div>
                <div className="grow">
                  <b>{user.isVip ? 'ต่ออายุ VIP' : 'สมัครสมาชิก VIP'}</b>
                  <div className="sub">
                    {cfg?.vipPrice ?? 99} บาท / {cfg?.vipDays ?? 30} วัน · ชำระผ่าน EasyDonate ระบบเปิดให้ใช้ทันทีเมื่อตรวจพบการชำระ
                  </div>
                </div>
                <span className="chev">
                  <svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" /></svg>
                </span>
              </div>
              <div className="row" onClick={() => setTopupOpen(true)}>
                <div className="em">💳</div>
                <div className="grow">
                  <b>เติมเครดิต</b>
                  <div className="sub">{(cfg?.topupAmounts ?? [50, 100, 300, 500]).join(' / ')} บาท · รับยอดอัตโนมัติผ่าน webhook</div>
                </div>
                <span className="chev">
                  <svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" /></svg>
                </span>
              </div>
            </div>

            <div className="grp">ประวัติการสั่งซื้อ</div>
            <div className="body-pad">
              {orders.length === 0 ? (
                <div className="empty-hint">ยังไม่มีออเดอร์ — ลองกดสมัคร VIP หรือเติมเครดิตด้านบน</div>
              ) : (
                orders.map((o) => (
                  <div className="lrow ord" key={o.id}>
                    <div className={`lthumb ${o.type === 'vip' ? 'g-game' : 'g-health'}`}>
                      {o.type === 'vip' ? '👑' : '💳'}
                    </div>
                    <div className="tt">
                      <b>{o.type === 'vip' ? `สมัคร/ต่ออายุ VIP (${o.amount} บาท)` : `เติมเครดิต ${o.amount} บาท`}</b>
                      <div className="lmeta">
                        <span className={`ostat st-${o.status}`}>
                          {o.status === 'paid' ? 'ชำระแล้ว' : o.status === 'failed' ? 'ล้มเหลว' : 'รอการชำระ'}
                        </span>
                        <span>
                          {new Date(o.createdAt).toLocaleString('th-TH', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span>#{o.id.slice(-8)}</span>
                      </div>
                    </div>
                    {o.status === 'pending' && (
                      <button className="xbtn chk" title="ตรวจสอบสถานะ" onClick={() => checkOrder(o.id)}>
                        ↻
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            {user.role === 'admin' && (
              <>
                <div className="grp">แอดมิน — PromoterHub ({campaigns.length} แคมเปญ)</div>
                <div className="body-pad">
                  {campaigns.map((c) => (
                    <div className="lrow ord" key={c.id}>
                      <div className={`lthumb ${c.type === 'game' ? 'g-game' : 'g-travel'}`}>
                        {c.type === 'game' ? '🎮' : '📢'}
                      </div>
                      <div className="tt">
                        <b>{c.name}</b>
                        <div className="lmeta">
                          <span className={`ostat ${c.status === 'active' ? 'st-paid' : 'st-pending'}`}>
                            {c.status === 'active' ? 'แสดงอยู่' : 'ซ่อน'}
                          </span>
                          <span>{fmt(c.clicks)} ครั้งที่กด</span>
                        </div>
                      </div>
                      <button className="xbtn chk" title="สลับแสดง/ซ่อน" onClick={() => toggleCampaign(c)}>
                        ⇄
                      </button>
                      <button className="xbtn" title="ลบ" onClick={() => deleteCampaign(c.id)}>
                        ✕
                      </button>
                    </div>
                  ))}
                  <form className="camp-form" onSubmit={addCampaign}>
                    <div className="grp">เพิ่มแคมเปญใหม่</div>
                    <div className="fgroup">
                      <input
                        className="finput"
                        placeholder="ชื่อแคมเปญ *"
                        value={campForm.name}
                        onChange={(e) => setCampForm((f) => ({ ...f, name: e.target.value }))}
                      />
                    </div>
                    <div className="fgroup">
                      <input
                        className="finput"
                        placeholder="คำอธิบายสั้น"
                        value={campForm.description}
                        onChange={(e) => setCampForm((f) => ({ ...f, description: e.target.value }))}
                      />
                    </div>
                    <div className="frow2">
                      <select
                        className="finput"
                        value={campForm.type}
                        onChange={(e) => setCampForm((f) => ({ ...f, type: e.target.value }))}
                        aria-label="ประเภท"
                      >
                        <option value="game">เกม (แดง-ดำ)</option>
                        <option value="general">ทั่วไป (ขาว-น้ำเงิน)</option>
                      </select>
                      <input
                        className="finput"
                        placeholder="หมวดหมู่ (RPG/Action/…)"
                        value={campForm.categoryName}
                        onChange={(e) => setCampForm((f) => ({ ...f, categoryName: e.target.value }))}
                      />
                    </div>
                    <div className="fgroup">
                      <input
                        className="finput"
                        placeholder="ลิงก์ภาพหน้าปก (ไม่ใส่ได้ ระบบสร้างให้)"
                        value={campForm.coverUrl}
                        onChange={(e) => setCampForm((f) => ({ ...f, coverUrl: e.target.value }))}
                      />
                    </div>
                    <div className="frow2">
                      <input
                        className="finput"
                        placeholder="ลิงก์ Play Now"
                        value={campForm.playUrl}
                        onChange={(e) => setCampForm((f) => ({ ...f, playUrl: e.target.value }))}
                      />
                      <input
                        className="finput"
                        placeholder="ลิงก์ Go to Site"
                        value={campForm.ctaUrl}
                        onChange={(e) => setCampForm((f) => ({ ...f, ctaUrl: e.target.value }))}
                      />
                    </div>
                    <button className="pbtn" type="submit" disabled={campBusy}>
                      {campBusy ? 'กำลังเพิ่ม…' : 'เพิ่มแคมเปญ'}
                    </button>
                  </form>
                </div>
              </>
            )}

            <div className="set">
              <div className="row" onClick={logout}>
                <div className="em">🚪</div>
                <div className="grow">
                  <b>ออกจากระบบ</b>
                  <div className="sub">จบเซสชันปัจจุบันบนอุปกรณ์นี้</div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* ---------------- NAV ---------------- */}
      <nav className="nav">
        <button className={tab === 'home' ? 'on' : ''} onClick={() => setTab('home')}>
          <svg viewBox="0 0 24 24"><path d="M3 10.6 12 3.4l9 7.2V20a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 20Z" /><path d="M9.5 21.5v-6h5v6" /></svg>
          <span>หน้าแรก</span>
        </button>
        <button className={tab === 'search' ? 'on' : ''} onClick={() => setTab('search')}>
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <span>ค้นหา</span>
        </button>
        <button className={tab === 'hist' ? 'on' : ''} onClick={() => setTab('hist')}>
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6" /><path d="M12 7.2v5l3.3 2" /></svg>
          <span>ประวัติ</span>
        </button>
        <button className={tab === 'favs' ? 'on' : ''} onClick={() => setTab('favs')}>
          <svg viewBox="0 0 24 24"><path d="M12 20.3C7.2 16.9 3.5 13.6 3.5 9.7A4.6 4.6 0 0 1 8.2 5c1.6 0 3 .8 3.8 2 .8-1.2 2.2-2 3.8-2a4.6 4.6 0 0 1 4.7 4.7c0 3.9-3.7 7.2-8.5 10.6Z" /></svg>
          <span>โปรด</span>
        </button>
        <button className={tab === 'me' ? 'on' : ''} onClick={() => setTab('me')}>
          <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4" /><path d="M4.5 20c1.2-3.4 4-5 7.5-5s6.3 1.6 7.5 5" /></svg>
          <span>ฉัน</span>
        </button>
      </nav>

      {/* ---------------- DETAIL ---------------- */}
      <div className={`detail${detail ? ' show' : ''}`} aria-hidden={!detail}>
        {detail && (
          <>
            <div className="d-top">
              <button className="icbtn" title="กลับ" onClick={() => setDetail(null)}>
                <svg viewBox="0 0 24 24"><path d="m15 4.5-7.5 7.5L15 19.5" /></svg>
              </button>
              <div className="sp" />
              <button className="icbtn" title="คัดลอกลิงก์" onClick={() => copyText(detail.url)}>
                <svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="2.6" /><circle cx="17.5" cy="5.5" r="2.6" /><circle cx="17.5" cy="18.5" r="2.6" /><path d="m8.4 10.8 6.8-4M8.4 13.2l6.8 4" /></svg>
              </button>
            </div>
            <div className={`d-hero ${metaOf(detail).grad}`}>
              <span>{metaOf(detail).icon}</span>
              <span className="bdg">{metaOf(detail).catName}</span>
            </div>
            <div className="d-body">
              <div className="d-title">{detail.title}</div>
              <div className="d-meta">
                <span className="cat">{metaOf(detail).catName}</span>
                <span>โดย {detail.author}</span>
                <span>· {detail.source}</span>
                <span>· {timeAgo(detail.date)}</span>
              </div>
              <div className="d-stats">
                <div>
                  <b>{fmt(detail.likes)}</b>
                  <span>ถูกใจ</span>
                </div>
                <div>
                  <b>{fmt(detail.comments)}</b>
                  <span>ความคิดเห็น</span>
                </div>
                <div>
                  <b>{detail.source}</b>
                  <span>แหล่งที่มา</span>
                </div>
              </div>
              {detail.desc && <p className="d-p">{detail.desc}</p>}
              <a className="d-open" href={detail.url} target="_blank" rel="noopener noreferrer" onClick={() => openItem(detail)}>
                เปิดบทความฉบับเต็มจากต้นทาง ↗
              </a>
              <div className="d-note">เนื้อหาทั้งหมดมาจากแหล่งจริง (Dev.to / Hacker News) ระบบดึงผ่าน API ฝั่งเซิร์ฟเวอร์</div>
            </div>
            <div className="d-bar">
              <button className={`fb${detailFav ? ' liked' : ''}`} onClick={() => toggleFav(detail)}>
                <svg viewBox="0 0 24 24"><path d="M12 20.3C7.2 16.9 3.5 13.6 3.5 9.7A4.6 4.6 0 0 1 8.2 5c1.6 0 3 .8 3.8 2 .8-1.2 2.2-2 3.8-2a4.6 4.6 0 0 1 4.7 4.7c0 3.9-3.7 7.2-8.5 10.6Z" /></svg>
                <span>{detailFav ? 'ถูกใจแล้ว' : 'ถูกใจ'}</span>
              </button>
              <button className="fb" onClick={() => copyText(detail.url, 'คัดลอกลิงก์แล้ว')}>
                <svg viewBox="0 0 24 24"><path d="M9.5 14.5 14.5 9.5" /><path d="m11 6.5 2.2-2.2a4 4 0 0 1 5.7 5.7L16.6 12.3" /><path d="m13 17.5-2.2 2.2a4 4 0 0 1-5.7-5.7l2.3-2.3" /></svg>
                <span>คัดลอกลิงก์</span>
              </button>
              <button className="fb" onClick={() => openItem(detail)}>
                <svg viewBox="0 0 24 24"><path d="M14 4h6v6" /><path d="M20 4 10.5 13.5" /><path d="M18 13.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4.5" /></svg>
                <span>เปิดต้นทาง</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* ---------------- PAYMENT DIALOG ---------------- */}
      <div className={`notif${pay ? ' show' : ''}`} aria-hidden={!pay}>
        {pay && (
          <>
            <div className="n-top">
              <b>ชำระเงินผ่าน EasyDonate</b>
              <button
                className="icbtn"
                title="ปิด"
                onClick={() => {
                  setPay(null)
                  setPayStatus('pending')
                  setPayUrlFallback('')
                }}
              >
                <svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <div className="n-list">
              <div className="pay-sum">
                <b>{pay.order.amount.toLocaleString('th-TH')} ฿</b>
                <span>{pay.order.type === 'vip' ? `สมัคร / ต่ออายุ VIP (${cfg?.vipDays ?? 30} วัน)` : 'เติมเครดิตเข้าบัญชีสมาชิก'}</span>
              </div>

              <div className="oid-box">
                <div className="oid-txt">
                  <div className="lbl">รหัสออเดอร์ (ถูกกรอกในช่อง Name ให้อัตโนมัติ)</div>
                  <code>{pay.order.id}</code>
                </div>
                <button className="copy" onClick={() => copyText(pay.order.id, 'คัดลอกรหัสออเดอร์แล้ว')}>
                  คัดลอก
                </button>
              </div>

              <div className="oid-box">
                <div className="oid-txt">
                  <div className="lbl">ข้อความ (Message)</div>
                  <code>{pay.order.type === 'vip' ? 'PageGoVIP' : 'PageGoCredits'}</code>
                </div>
                <div className="oid-txt">
                  <div className="lbl">ยอด (Amount)</div>
                  <code>{pay.order.amount} ฿</code>
                </div>
              </div>

              <a className="pbtn" href={pay.payUrl} target="_blank" rel="noopener noreferrer">
                เปิดหน้าชำระเงิน EasyDonate ↗
              </a>
              <div className="payurl" onClick={() => copyText(pay.payUrl, 'คัดลอกลิงก์ชำระเงินแล้ว')}>
                {pay.payUrl}
              </div>

              {pay.order.status === 'pending' && payStatus === 'pending' && (
                <div className="pay-state">
                  <div className="spin" />
                  กำลังตรวจสอบการชำระเงินอัตโนมัติ (ทุก 3 วินาที)…
                </div>
              )}
              {pay.order.status === 'paid' && (
                <div className="pay-state ok">
                  ชำระเงินสำเร็จ — {pay.order.type === 'vip' ? 'เปิดใช้งาน VIP แล้ว' : `เพิ่มเครดิต +${pay.order.amount} บาท`}
                </div>
              )}
              {pay.order.status === 'pending' && payStatus === 'timeout' && (
                <div className="pay-state warn">
                  ยังไม่พบการชำระ — เมื่อคุณชำระเงินสำเร็จ EasyDonate จะแจ้ง webhook และสิทธิ์จะถูกเปิดให้อัตโนมัติ
                </div>
              )}

              <div className="hint">
                ขั้นตอน: กดปุ่มด้านบน → หน้า ezdn.app จะกรอกรหัสออเดอร์ ข้อความ และยอดเงินให้พร้อม → ชำระเงิน →
                EasyDonate ส่ง webhook มาที่ <code>/api/webhook/easydonate</code> → ระบบตรวจยอดและเปิดสิทธิ์ให้อัตโนมัติ
              </div>
            </div>
          </>
        )}
      </div>

      {/* ---------------- TOPUP DIALOG ---------------- */}
      <div className={`notif${topupOpen ? ' show' : ''}`} aria-hidden={!topupOpen}>
        <div className="n-top">
          <b>เติมเครดิต</b>
          <button className="icbtn" title="ปิด" onClick={() => setTopupOpen(false)}>
            <svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="n-list">
          <div className="pgsub">เลือกยอดเติม — เครดิตจะเข้าบัญชีทันทีเมื่อระบบตรวจพบการชำระเงินจริง</div>
          <div className="amt-grid">
            {(cfg?.topupAmounts ?? [50, 100, 300, 500]).map((a) => (
              <button
                key={a}
                className="amt"
                disabled={busyOrder}
                onClick={() => {
                  setTopupOpen(false)
                  startOrder('credits', a)
                }}
              >
                <b>{a} ฿</b>
                <span>เครดิต +{a}</span>
              </button>
            ))}
          </div>
          <div className="hint">เครดิตใช้สำหรับสิทธิ์ในแอป เช่น ปลดล็อกเนื้อหา และฟีเจอร์พิเศษในอนาคต</div>
        </div>
      </div>

      <div className={`toast${toast ? ' show' : ''}`}>{toast}</div>
    </div>
  )
}
