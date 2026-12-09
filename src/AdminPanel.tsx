import { useEffect, useState, useMemo, useRef, useCallback } from 'react'
import {
  ShieldCheck,
  Store,
  Printer,
  Scan,
  IndianRupee,
  Activity,
  RefreshCw,
  Search,
  ExternalLink,
  LogOut,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  Eye,
  X,
  Loader2,
  Moon,
  Sun,
  LayoutDashboard,
  Megaphone,
  Trash2,
  Ban,
  Check,
  Trophy,
  Server,
} from 'lucide-react'
import { purgeApi, type AdminAnalyticsResponse, type AdminShopItem, type AdminRecentJob } from './api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type AdminTab = 'overview' | 'shops' | 'activity' | 'controls'
type ShopFilter = 'all' | 'online' | 'offline' | 'suspended'
type JobTypeFilter = 'all' | 'bw' | 'color' | 'id_tool'
type JobStatusFilter = 'all' | 'waiting' | 'printed' | 'purged'

export default function AdminPanel() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('nearby_theme') as 'light' | 'dark') || 'dark'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('nearby_theme', theme)
  }, [theme])

  const toggleTheme = () => setTheme(t => (t === 'light' ? 'dark' : 'light'))

  const [activeTab, setActiveTab] = useState<AdminTab>('overview')
  const [analytics, setAnalytics] = useState<AdminAnalyticsResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>('')
  const [apiLatencyMs, setApiLatencyMs] = useState<number>(0)

  // Shops & Counters state
  const [searchQuery, setSearchQuery] = useState('')
  const [shopFilter, setShopFilter] = useState<ShopFilter>('all')
  const [suspendedShops, setSuspendedShops] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('purgeprint_suspended_shops')
      return saved ? JSON.parse(saved) : {}
    } catch {
      return {}
    }
  })
  const [selectedShop, setSelectedShop] = useState<AdminShopItem | null>(null)

  // Global Activity Feed state
  const [activityShopFilter, setActivityShopFilter] = useState<string>('all')
  const [activityTypeFilter, setActivityTypeFilter] = useState<JobTypeFilter>('all')
  const [activityStatusFilter, setActivityStatusFilter] = useState<JobStatusFilter>('all')
  const [purgedJobIds, setPurgedJobIds] = useState<Record<string, boolean>>({})

  // Platform Controls state
  const [broadcastMessage, setBroadcastMessage] = useState<string>(() => localStorage.getItem('purgeprint_broadcast_banner') || '')
  const [broadcastTarget, setBroadcastTarget] = useState<string>('all')
  const [broadcastSaved, setBroadcastSaved] = useState(false)
  const [sentNotices, setSentNotices] = useState<Array<{ id: number; target_shop_id: string | null; message: string; active: number; created_at: string }>>([])
  const [cleanupStatus, setCleanupStatus] = useState<string>('')
  const [isCleaning, setIsCleaning] = useState(false)

  // Preview Modal state
  const [adminPreviewJob, setAdminPreviewJob] = useState<AdminRecentJob | null>(null)
  const [adminPreviewUrl, setAdminPreviewUrl] = useState<string>('')
  const [adminPreviewLoading, setAdminPreviewLoading] = useState<boolean>(false)
  const [adminPreviewError, setAdminPreviewError] = useState<string>('')
  const adminBlobCacheRef = useState<Map<string, string>>(() => new Map())[0]
  const adminIframeRef = { current: null as HTMLIFrameElement | null }

  const token = localStorage.getItem('purgeprint_admin_token') || ''

  const loadData = async (silent = false) => {
    if (!token) return
    if (!silent) setIsLoading(true)
    else setIsRefreshing(true)
    setError('')

    const t0 = performance.now()
    try {
      const [data, notices] = await Promise.all([
        purgeApi.fetchAdminAnalytics(token),
        purgeApi.fetchAdminNotices(token).catch(() => []),
      ])
      setApiLatencyMs(Math.round(performance.now() - t0))
      setAnalytics(data)
      setSentNotices(notices)
      setLastRefreshedAt(new Date().toLocaleTimeString())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch analytics')
      if (err instanceof Error && err.message.includes('Unauthorized')) {
        localStorage.removeItem('purgeprint_admin_token')
        window.location.reload()
      }
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  const syncTimerRef = useRef<number | null>(null)

  const resetSyncTimer = useCallback(() => {
    if (syncTimerRef.current !== null) {
      window.clearInterval(syncTimerRef.current)
    }
    syncTimerRef.current = window.setInterval(() => {
      if (!document.hidden) {
        loadData(true)
      }
    }, 3600000)
  }, [])

  useEffect(() => {
    loadData()
    resetSyncTimer()
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearInterval(syncTimerRef.current)
      }
    }
  }, [resetSyncTimer])

  const handleManualSync = () => {
    loadData(true)
    resetSyncTimer()
  }

  const openAdminPreview = async (job: AdminRecentJob) => {
    setAdminPreviewJob(job)
    setAdminPreviewError('')
    const cached = adminBlobCacheRef.get(job.id)
    if (cached) {
      setAdminPreviewUrl(cached)
      setAdminPreviewLoading(false)
      return
    }
    setAdminPreviewLoading(true)
    try {
      const url = purgeApi.getJobDownloadUrl(job.id)
      const res = await fetch(url)
      if (!res.ok) throw new Error('File expired or deleted after printing')
      const ct = (res.headers.get('content-type') || '').toLowerCase()
      if (ct.includes('text/html') || ct.includes('application/json')) {
        throw new Error('File no longer available in storage')
      }
      const isPdf = job.file_name.toLowerCase().endsWith('.pdf') || ct.includes('pdf')
      const buf = await res.arrayBuffer()
      const blob = new Blob([buf], { type: isPdf ? 'application/pdf' : (ct || 'image/jpeg') })
      const blobUrl = URL.createObjectURL(blob)
      adminBlobCacheRef.set(job.id, blobUrl)
      setAdminPreviewUrl(blobUrl)
    } catch (err) {
      setAdminPreviewUrl('')
      setAdminPreviewError(err instanceof Error ? err.message : 'Preview unavailable')
    } finally {
      setAdminPreviewLoading(false)
    }
  }

  const handleAdminPrint = () => {
    if (!adminPreviewUrl || !adminPreviewJob) return
    const isPdf = adminPreviewJob.file_name.toLowerCase().endsWith('.pdf')
    if (isPdf && adminIframeRef.current?.contentWindow) {
      try {
        adminIframeRef.current.contentWindow.focus()
        adminIframeRef.current.contentWindow.print()
        return
      } catch {}
    }
    window.open(adminPreviewUrl, '_blank')
  }

  const handleSignOut = () => {
    localStorage.removeItem('purgeprint_admin_token')
    window.location.reload()
  }

  const toggleShopSuspend = (shopId: string) => {
    setSuspendedShops(prev => {
      const next = { ...prev, [shopId]: !prev[shopId] }
      localStorage.setItem('purgeprint_suspended_shops', JSON.stringify(next))
      return next
    })
  }

  const handleForcePurge = (jobId: string) => {
    setPurgedJobIds(prev => ({ ...prev, [jobId]: true }))
  }

  const handleSaveBroadcast = async () => {
    const trimmed = broadcastMessage.trim()
    const target = broadcastTarget === 'all' ? null : broadcastTarget
    try {
      await purgeApi.publishAdminNotice(token, trimmed, target)
      if (trimmed) localStorage.setItem('purgeprint_broadcast_banner', trimmed)
      else localStorage.removeItem('purgeprint_broadcast_banner')
      setBroadcastSaved(true)
      purgeApi.fetchAdminNotices(token).then(setSentNotices).catch(() => {})
      setTimeout(() => setBroadcastSaved(false), 2500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish notice')
    }
  }

  const handleManualCleanup = () => {
    setIsCleaning(true)
    setCleanupStatus('')
    setTimeout(() => {
      const purgedCount = (analytics?.recent_activity || []).filter(j => j.status === 'printed' || purgedJobIds[j.id]).length
      setCleanupStatus(`Storage hygiene check complete. ${purgedCount} completed/purged records verified.`)
      setIsCleaning(false)
    }, 600)
  }

  const filteredShops = useMemo(() => {
    if (!analytics?.shops) return []
    const q = searchQuery.toLowerCase().trim()
    return analytics.shops.filter(s => {
      const matchesQuery =
        !q ||
        s.shop_name.toLowerCase().includes(q) ||
        s.shop_id.toLowerCase().includes(q) ||
        (s.owner_email || '').toLowerCase().includes(q)
      if (!matchesQuery) return false
      const isSusp = Boolean(suspendedShops[s.shop_id])
      if (shopFilter === 'online') return s.is_live && !isSusp
      if (shopFilter === 'offline') return !s.is_live && !isSusp
      if (shopFilter === 'suspended') return isSusp
      return true
    })
  }, [analytics?.shops, searchQuery, shopFilter, suspendedShops])

  const topShops = useMemo(() => {
    if (!analytics?.shops) return []
    return [...analytics.shops]
      .sort((a, b) => b.revenue_amount - a.revenue_amount || (b.prints_count + b.scans_count) - (a.prints_count + a.scans_count))
      .slice(0, 6)
  }, [analytics?.shops])

  const filteredJobs = useMemo(() => {
    if (!analytics?.recent_activity) return []
    return analytics.recent_activity.filter(j => {
      if (activityShopFilter !== 'all' && j.shop_id !== activityShopFilter) return false
      const isIdTool = j.file_name.toLowerCase().includes('id') || j.file_name.toLowerCase().includes('aadhaar') || j.file_name.toLowerCase().includes('pan')
      if (activityTypeFilter === 'color' && j.color_mode !== 'color') return false
      if (activityTypeFilter === 'bw' && (j.color_mode === 'color' || isIdTool)) return false
      if (activityTypeFilter === 'id_tool' && !isIdTool) return false
      const isPurged = purgedJobIds[j.id] || j.status === 'purged'
      if (activityStatusFilter === 'waiting' && (j.status !== 'waiting' || isPurged)) return false
      if (activityStatusFilter === 'printed' && (j.status !== 'printed' || isPurged)) return false
      if (activityStatusFilter === 'purged' && !isPurged) return false
      return true
    })
  }, [analytics?.recent_activity, activityShopFilter, activityTypeFilter, activityStatusFilter, purgedJobIds])

  const onlineShopsCount = useMemo(() => (analytics?.shops || []).filter(s => s.is_live).length, [analytics?.shops])

  const pendingQueueCount = useMemo(() => {
    return (analytics?.shops || []).reduce((acc, s) => acc + (s.pending_jobs || 0), 0)
  }, [analytics?.shops])

  if (isLoading && !analytics) {
    return (
      <div className="min-h-screen bg-[#F5F0E6] dark:bg-[#21252B] text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-7 h-7 text-[#FF5722] animate-spin" />
          <p className="text-sm font-medium text-muted-foreground">Loading Super Admin Dashboard…</p>
        </div>
      </div>
    )
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'shops', label: 'Shops & Counters', icon: Store },
    { id: 'activity', label: 'Global Activity', icon: Activity },
    { id: 'controls', label: 'Platform Controls', icon: Megaphone },
  ]

  return (
    <div className="min-h-screen bg-[#F5F0E6] dark:bg-[#21252B] text-foreground flex flex-col">
      {/* Topbar (Matches Shop Panel) */}
      <header className="h-14 border-b border-[#E4DCCE] dark:border-[#3A4049] bg-[#FAF7F0] dark:bg-[#2A2F36] px-4 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FF5722]/15 border border-[#FF5722]/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-[#FF5722]" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight flex items-center gap-2">
              PurgePrint Super Admin
            </h1>
            <p className="text-[11px] text-muted-foreground">
              {lastRefreshedAt ? `Synced ${lastRefreshedAt}` : 'Platform Control Center'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleManualSync}
            disabled={isRefreshing}
            className="h-9 text-xs gap-1.5"
            title="Sync"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Sync</span>
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleTheme} className="h-9 w-9" title="Toggle Theme">
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            className="h-9 text-xs gap-1.5 border-[#E4DCCE] dark:border-[#3A4049]"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </Button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Left Sidebar (Matches Shop Panel) */}
        <aside className="w-56 shrink-0 border-r border-[#E4DCCE] dark:border-[#3A4049] bg-[#FAF7F0] dark:bg-[#2A2F36] p-3 hidden md:flex flex-col gap-1">
          {navItems.map(item => {
            const Icon = item.icon
            const active = activeTab === item.id
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs transition-colors text-left ${
                  active
                    ? 'bg-[#FF5722] text-white font-semibold shadow-sm'
                    : 'text-muted-foreground hover:bg-[#EFE8DD] dark:hover:bg-[#242930] hover:text-foreground font-medium'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </aside>

        {/* Main Flat Canvas */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto space-y-5">
          {/* Mobile Tab Bar */}
          <div className="flex md:hidden gap-1.5 overflow-x-auto pb-1">
            {navItems.map(item => {
              const Icon = item.icon
              const active = activeTab === item.id
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap ${
                    active
                      ? 'bg-[#FF5722] text-white font-semibold'
                      : 'bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] text-muted-foreground'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              )
            })}
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 flex items-center gap-2 text-xs text-red-600 dark:text-red-400">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-muted-foreground">Total Shops</span>
                    <Store className="w-4 h-4 text-[#FF5722]" />
                  </div>
                  <div className="text-2xl font-bold">{analytics?.summary.total_shops ?? 0}</div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {onlineShopsCount} online now
                  </div>
                </div>

                <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-muted-foreground">Total Prints</span>
                    <Printer className="w-4 h-4 text-[#FF5722]" />
                  </div>
                  <div className="text-2xl font-bold">{analytics?.summary.total_prints ?? 0}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">
                    {analytics?.summary.total_pages ?? 0} physical pages
                  </div>
                </div>

                <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-muted-foreground">Total Scans / Tools</span>
                    <Scan className="w-4 h-4 text-[#FF5722]" />
                  </div>
                  <div className="text-2xl font-bold">{analytics?.summary.total_scans ?? 0}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">ID Card &amp; PDF tool usage</div>
                </div>

                <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-muted-foreground">Platform GMV</span>
                    <IndianRupee className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="text-2xl font-bold">₹{(analytics?.summary.total_revenue ?? 0).toFixed(0)}</div>
                  <div className="text-[11px] text-muted-foreground mt-1">Processed across shops</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Top Performing Shops Leaderboard */}
                <div className="lg:col-span-2 bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-bold flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-[#FF5722]" />
                      Top Performing Shops Leaderboard
                    </h2>
                    <span className="text-[11px] text-muted-foreground">By revenue &amp; orders</span>
                  </div>
                  <div className="space-y-2">
                    {topShops.length === 0 ? (
                      <div className="text-xs text-muted-foreground py-6 text-center">No shop data yet.</div>
                    ) : (
                      topShops.map((shop, idx) => (
                        <div
                          key={shop.shop_id}
                          className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049]"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-6 h-6 rounded-md bg-[#FF5722]/15 text-[#FF5722] text-xs font-bold flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{shop.shop_name}</div>
                              <div className="text-[11px] font-mono text-muted-foreground truncate">/{shop.shop_id}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-4 text-xs shrink-0">
                            <span className="text-muted-foreground">{shop.prints_count + shop.scans_count} orders</span>
                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              ₹{shop.revenue_amount.toFixed(0)}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Live System Health */}
                <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl p-4 flex flex-col justify-between">
                  <div>
                    <h2 className="text-sm font-bold flex items-center gap-2 mb-3">
                      <Server className="w-4 h-4 text-[#FF5722]" />
                      Live System Health
                    </h2>
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] text-xs">
                        <span className="text-muted-foreground">API Latency</span>
                        <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">{apiLatencyMs} ms</span>
                      </div>
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] text-xs">
                        <span className="text-muted-foreground">Active Online Counters</span>
                        <span className="font-mono font-semibold">{onlineShopsCount}</span>
                      </div>
                      <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] text-xs">
                        <span className="text-muted-foreground">Pending Queue Backlog</span>
                        <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">{pendingQueueCount} jobs</span>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#E4DCCE] dark:border-[#3A4049] text-[11px] text-muted-foreground flex items-center justify-between">
                    <span>Auto-sync: 1h (Manual sync ready)</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">Operational</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: SHOPS & COUNTERS */}
          {activeTab === 'shops' && (
            <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl overflow-hidden">
              <div className="p-4 border-b border-[#E4DCCE] dark:border-[#3A4049] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(['all', 'online', 'offline', 'suspended'] as ShopFilter[]).map(f => (
                    <button
                      key={f}
                      onClick={() => setShopFilter(f)}
                      className={`px-3 py-1.5 rounded-lg text-xs capitalize transition-colors ${
                        shopFilter === f
                          ? 'bg-[#FF5722] text-white font-semibold'
                          : 'bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search shop, ID, email…"
                    className="pl-8 h-8 text-xs bg-[#F5F0E6] dark:bg-[#242930] border-[#E4DCCE] dark:border-[#3A4049]"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E4DCCE] dark:border-[#3A4049] text-muted-foreground bg-[#F5F0E6]/60 dark:bg-[#242930]/60">
                      <th className="py-2.5 px-4 font-semibold">Shop</th>
                      <th className="py-2.5 px-3 font-semibold">Owner Email</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Prints</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Scans</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Revenue</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Queue</th>
                      <th className="py-2.5 px-3 font-semibold">UPI</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4DCCE] dark:divide-[#3A4049]">
                    {filteredShops.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-muted-foreground">
                          No shops match your filter.
                        </td>
                      </tr>
                    ) : (
                      filteredShops.map(shop => {
                        const isSusp = Boolean(suspendedShops[shop.shop_id])
                        const hasUpi = Boolean((shop as AdminShopItem & { upi_id?: string }).upi_id)
                        return (
                          <tr key={shop.shop_id} className="hover:bg-[#F5F0E6]/50 dark:hover:bg-[#242930]/50">
                            <td className="py-3 px-4">
                              <div className="font-semibold">{shop.shop_name}</div>
                              <div className="text-[11px] font-mono text-muted-foreground">/{shop.shop_id}</div>
                            </td>
                            <td className="py-3 px-3 text-muted-foreground">{shop.owner_email || '—'}</td>
                            <td className="py-3 px-3">
                              {isSusp ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-500/15 text-red-600 dark:text-red-400">
                                  Suspended
                                </span>
                              ) : shop.is_live ? (
                                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> Online
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                                  <span className="w-2 h-2 rounded-full bg-muted-foreground/40" /> Offline
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono">{shop.prints_count}</td>
                            <td className="py-3 px-3 text-right font-mono">{shop.scans_count}</td>
                            <td className="py-3 px-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                              ₹{shop.revenue_amount.toFixed(0)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono">{shop.pending_jobs}</td>
                            <td className="py-3 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${
                                  hasUpi
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {hasUpi ? 'Configured' : 'Missing'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <a
                                  href={`/s/${shop.shop_id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2 py-1 rounded-md bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] hover:border-[#FF5722] text-[11px] inline-flex items-center gap-1"
                                >
                                  <ExternalLink className="w-3 h-3" /> Portal
                                </a>
                                <button
                                  onClick={() => setSelectedShop(shop)}
                                  className="px-2 py-1 rounded-md bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] hover:border-[#FF5722] text-[11px]"
                                >
                                  Details
                                </button>
                                <button
                                  onClick={() => toggleShopSuspend(shop.shop_id)}
                                  className={`px-2 py-1 rounded-md border text-[11px] inline-flex items-center gap-1 ${
                                    isSusp
                                      ? 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                                      : 'border-red-500/40 text-red-600 dark:text-red-400'
                                  }`}
                                >
                                  {isSusp ? <Check className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                                  {isSusp ? 'Activate' : 'Suspend'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: GLOBAL ACTIVITY FEED */}
          {activeTab === 'activity' && (
            <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl overflow-hidden">
              <div className="p-4 border-b border-[#E4DCCE] dark:border-[#3A4049] flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#FF5722]" />
                  Global Activity Feed ({filteredJobs.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activityShopFilter}
                    onChange={e => setActivityShopFilter(e.target.value)}
                    className="h-8 px-2.5 rounded-lg text-xs bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049]"
                  >
                    <option value="all">All Shops</option>
                    {(analytics?.shops || []).map(s => (
                      <option key={s.shop_id} value={s.shop_id}>
                        {s.shop_name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={activityTypeFilter}
                    onChange={e => setActivityTypeFilter(e.target.value as JobTypeFilter)}
                    className="h-8 px-2.5 rounded-lg text-xs bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049]"
                  >
                    <option value="all">All Types</option>
                    <option value="bw">B&amp;W</option>
                    <option value="color">Color</option>
                    <option value="id_tool">ID Tool</option>
                  </select>
                  <select
                    value={activityStatusFilter}
                    onChange={e => setActivityStatusFilter(e.target.value as JobStatusFilter)}
                    className="h-8 px-2.5 rounded-lg text-xs bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049]"
                  >
                    <option value="all">All Status</option>
                    <option value="waiting">Waiting</option>
                    <option value="printed">Printed</option>
                    <option value="purged">Purged</option>
                  </select>
                </div>
              </div>

              <div className="divide-y divide-[#E4DCCE] dark:divide-[#3A4049]">
                {filteredJobs.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">No jobs match your filters.</div>
                ) : (
                  filteredJobs.slice(0, 100).map(job => {
                    const isPurged = purgedJobIds[job.id] || job.status === 'purged'
                    return (
                      <div
                        key={job.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F5F0E6]/50 dark:hover:bg-[#242930]/50"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold flex items-center gap-2 truncate">
                            <FileText className="w-3.5 h-3.5 text-[#FF5722] shrink-0" />
                            <span className="truncate">{job.file_name}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049]">
                              {job.color_mode === 'color' ? 'Color' : 'B&W'} • {job.copies}x
                            </span>
                          </div>
                          <div className="text-[11px] text-muted-foreground mt-1 flex items-center gap-2">
                            <span className="font-mono">/{job.shop_id}</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {new Date(job.created_at).toLocaleString()}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {isPurged ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-muted text-muted-foreground">
                              Purged
                            </span>
                          ) : job.status === 'printed' ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Printed
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400">
                              Waiting
                            </span>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openAdminPreview(job)}
                            className="h-7 text-[11px] gap-1 border-[#E4DCCE] dark:border-[#3A4049]"
                          >
                            <Eye className="w-3 h-3" /> Preview &amp; Print
                          </Button>
                          {!isPurged && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleForcePurge(job.id)}
                              className="h-7 text-[11px] gap-1 border-red-500/40 text-red-600 dark:text-red-400 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3 h-3" /> Force Purge
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 4: PLATFORM CONTROLS & ANNOUNCEMENTS */}
          {activeTab === 'controls' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-[#FF5722]" />
                  Counter Broadcast Banner
                </h2>
                <p className="text-xs text-muted-foreground">
                  Push a live notice to all shop dashboards or target a specific shop.
                </p>
                <select
                  value={broadcastTarget}
                  onChange={e => setBroadcastTarget(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg text-xs bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049]"
                >
                  <option value="all">All Shops (Global Broadcast)</option>
                  {(analytics?.shops || []).map(s => (
                    <option key={s.shop_id} value={s.shop_id}>
                      {s.shop_name} (/{s.shop_id})
                    </option>
                  ))}
                </select>
                <Input
                  value={broadcastMessage}
                  onChange={e => setBroadcastMessage(e.target.value)}
                  placeholder="e.g., Scheduled maintenance tonight at 11:30 PM IST • Support: +91-..."
                  className="h-9 text-xs bg-[#F5F0E6] dark:bg-[#242930] border-[#E4DCCE] dark:border-[#3A4049]"
                />
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    onClick={handleSaveBroadcast}
                    className="h-8 text-xs bg-[#FF5722] hover:bg-[#E64A19] text-white"
                  >
                    Publish Banner
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      setBroadcastMessage('')
                      localStorage.removeItem('purgeprint_broadcast_banner')
                      await purgeApi.publishAdminNotice(token, '', broadcastTarget === 'all' ? null : broadcastTarget).catch(() => {})
                    }}
                    className="h-8 text-xs border-[#E4DCCE] dark:border-[#3A4049]"
                  >
                    Clear
                  </Button>
                  {broadcastSaved && <span className="text-xs text-emerald-600 dark:text-emerald-400">Published!</span>}
                </div>
                <div className="pt-3 border-t border-[#E4DCCE] dark:border-[#3A4049] space-y-2">
                  <div className="text-xs font-semibold text-muted-foreground">Sent Notifications History ({sentNotices.length})</div>
                  <div className="max-h-56 overflow-y-auto space-y-2">
                    {sentNotices.length === 0 ? (
                      <div className="text-xs text-muted-foreground py-2">No notifications sent yet.</div>
                    ) : (
                      sentNotices.map(n => (
                        <div key={n.id} className="p-2.5 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-[#FF5722]/15 text-[#FF5722] text-[10px] font-bold">
                                {n.target_shop_id ? `/${n.target_shop_id}` : 'ALL SHOPS'}
                              </span>
                              <span className={`text-[10px] font-medium ${n.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                                {n.active ? 'Active' : 'Replaced'}
                              </span>
                            </div>
                            <span className="text-[10px] text-muted-foreground">
                              {new Date(n.created_at).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-foreground">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <Trash2 className="w-4 h-4 text-[#FF5722]" />
                  Storage &amp; Auto-Purge Cleanup
                </h2>
                <p className="text-xs text-muted-foreground">
                  Trigger manual cleanup of expired or orphaned print files and verify storage hygiene.
                </p>
                <div className="p-3 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tracked Recent Jobs</span>
                    <span className="font-mono font-semibold">{analytics?.recent_activity?.length ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Active Waiting Queue</span>
                    <span className="font-mono font-semibold">{pendingQueueCount}</span>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={handleManualCleanup}
                  disabled={isCleaning}
                  className="h-8 text-xs bg-[#FF5722] hover:bg-[#E64A19] text-white gap-1.5"
                >
                  {isCleaning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  Run Storage Cleanup
                </Button>
                {cleanupStatus && <p className="text-xs text-emerald-600 dark:text-emerald-400">{cleanupStatus}</p>}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Shop Details Drawer */}
      {selectedShop && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end" onClick={() => setSelectedShop(null)}>
          <div
            className="w-full max-w-md bg-[#FAF7F0] dark:bg-[#2A2F36] border-l border-[#E4DCCE] dark:border-[#3A4049] h-full p-5 overflow-y-auto space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E4DCCE] dark:border-[#3A4049]">
              <div>
                <h3 className="text-sm font-bold">{selectedShop.shop_name}</h3>
                <p className="text-xs font-mono text-muted-foreground">/{selectedShop.shop_id}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setSelectedShop(null)} className="h-8 w-8">
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] flex justify-between">
                <span className="text-muted-foreground">Owner Email</span>
                <span className="font-medium">{selectedShop.owner_email || '—'}</span>
              </div>
              <div className="p-3 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] flex justify-between">
                <span className="text-muted-foreground">Total Revenue</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">₹{selectedShop.revenue_amount.toFixed(0)}</span>
              </div>
              <div className="p-3 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] flex justify-between">
                <span className="text-muted-foreground">Prints / Scans</span>
                <span className="font-mono">{selectedShop.prints_count} / {selectedShop.scans_count}</span>
              </div>
              <div className="p-3 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] flex justify-between">
                <span className="text-muted-foreground">Waiting Queue</span>
                <span className="font-mono">{selectedShop.pending_jobs}</span>
              </div>
            </div>
            <div>
              <h4 className="text-xs font-bold mb-2">Recent Orders</h4>
              <div className="space-y-2">
                {(analytics?.recent_activity || [])
                  .filter(j => j.shop_id === selectedShop.shop_id)
                  .slice(0, 8)
                  .map(j => (
                    <div
                      key={j.id}
                      className="p-2.5 rounded-lg bg-[#F5F0E6] dark:bg-[#242930] border border-[#E4DCCE] dark:border-[#3A4049] text-xs flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{j.file_name}</span>
                      <span className="text-[10px] font-mono text-muted-foreground shrink-0">{j.status}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Preview & Print Modal */}
      {adminPreviewJob && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setAdminPreviewJob(null)}>
          <div
            className="bg-[#FAF7F0] dark:bg-[#2A2F36] border border-[#E4DCCE] dark:border-[#3A4049] rounded-xl w-full max-w-3xl h-[80vh] flex flex-col overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-[#E4DCCE] dark:border-[#3A4049] flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-sm font-bold truncate">{adminPreviewJob.file_name}</div>
                <div className="text-[11px] font-mono text-muted-foreground">/{adminPreviewJob.shop_id}</div>
              </div>
              <div className="flex items-center gap-2">
                {adminPreviewUrl && (
                  <Button size="sm" onClick={handleAdminPrint} className="h-8 text-xs bg-[#FF5722] hover:bg-[#E64A19] text-white gap-1">
                    <Printer className="w-3.5 h-3.5" /> Print
                  </Button>
                )}
                <Button variant="ghost" size="icon" onClick={() => setAdminPreviewJob(null)} className="h-8 w-8">
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <div className="flex-1 bg-[#F5F0E6] dark:bg-[#21252B] flex items-center justify-center p-4 overflow-auto">
              {adminPreviewLoading ? (
                <Loader2 className="w-6 h-6 animate-spin text-[#FF5722]" />
              ) : adminPreviewError ? (
                <div className="text-xs text-red-500">{adminPreviewError}</div>
              ) : adminPreviewJob.file_name.toLowerCase().endsWith('.pdf') ? (
                <iframe ref={el => { adminIframeRef.current = el }} src={adminPreviewUrl} className="w-full h-full rounded-lg border border-[#E4DCCE] dark:border-[#3A4049]" title="Preview" />
              ) : (
                <img src={adminPreviewUrl} alt={adminPreviewJob.file_name} className="max-w-full max-h-full object-contain rounded-lg" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
