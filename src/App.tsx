const IPP_PORT = 8631

import { useState, useEffect, useRef, useMemo } from 'react'
import {
  Printer, Settings, Wifi, FileText, Check, X, Moon, Sun,
  Copy, AlertTriangle, Loader2, FolderOpen, ChevronRight, RefreshCw, Plus, Send,
  QrCode, Globe, ShieldCheck, ShieldAlert, Network, HelpCircle, Palette, Monitor,
  Cloud, Store, ExternalLink, Volume2, VolumeX, Sparkles, CheckCircle2,
  Lock, Unlock, LogOut, Mail, Phone, MessageSquare, Laptop, ArrowRightLeft,
  Search, RotateCw, Download, Pause, Play, Receipt, ArrowUp, IndianRupee,
  UploadCloud, Eye, Minus, KeyRound, PanelLeftClose, PanelLeftOpen, SlidersHorizontal,
  Users, UserPlus, Trash2, Bell, MoreVertical
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import { invoke as tauriInvoke } from '@tauri-apps/api/core'
import { listen as tauriListen, UnlistenFn } from '@tauri-apps/api/event'
import { openPath, openUrl } from '@tauri-apps/plugin-opener'

const hasTauriRuntime = (): boolean =>
  typeof window !== 'undefined' &&
  Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)

async function invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!hasTauriRuntime()) {
    throw new Error('Desktop runtime unavailable in web mode')
  }
  return tauriInvoke<T>(cmd, args)
}

async function listen<T>(event: string, handler: (event: { payload: T }) => void): Promise<UnlistenFn> {
  if (!hasTauriRuntime()) {
    return () => {}
  }
  return tauriListen<T>(event, handler)
}
import { purgeApi, getApiBaseUrl, getShopToken, setShopToken, clearShopToken, type ShopRecord, type CloudPrintJob, type StaffMember } from './api/client'
import { LogoLoader } from './components/LogoLoader'
import { PurgePrintMark } from './components/PurgePrintMark'
import { ShopLoginView } from './features/counter/ShopLoginView'
import { generateThumbnailDataUrl } from './lib/thumbnail'

function buildUpiPaymentUri(upiId: string, payeeName: string, amount: number, note?: string): string {
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: (payeeName || 'PurgePrint Shop').trim(),
    am: Math.max(0, amount).toFixed(2),
    cu: 'INR',
  })
  if (note) params.set('tn', note)
  return `upi://pay?${params.toString()}`
}

/**
 * Converts an ISO-8601 or SQLite/D1 UTC timestamp (`YYYY-MM-DD HH:MM:SS`)
 * into a local `YYYY-MM-DD` date key.
 */
function toLocalDateKey(isoOrSqliteDate: string): string {
  const trimmed = (isoOrSqliteDate || '').trim()
  let d: Date
  if (!trimmed) {
    d = new Date()
  } else {
    let normalized = trimmed
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(normalized)) {
      normalized = normalized.replace(' ', 'T')
    }
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalized) && !/([zZ]|[+-]\d{2}(:?\d{2})?)$/.test(normalized)) {
      normalized += 'Z'
    }
    d = new Date(normalized)
    if (Number.isNaN(d.getTime())) {
      d = new Date()
    }
  }
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function isPendingOrActiveStatus(status: string): boolean {
  return status === 'pending' || status === 'queued' || status === 'processing'
}

type JobStatus = 'pending' | 'printing' | 'completed' | 'error' | 'canceled'
type PaymentStatus = 'unpaid' | 'paid_cash' | 'paid_upi' | 'khata'
type DuplexMode = 'simplex' | 'duplexlong' | 'duplexshort'

type PricingConfig = {
  currency: string
  bwSingle: number
  bwDuplex: number
  colorSingle: number
  cardScan: number
}

type PrintJob = {
  id: number | string
  local_job_id?: number
  token?: string
  name: string
  device: string
  user: string
  pages: number
  bytes: number
  format: string
  status: JobStatus
  message: string
  printer: string
  file_path?: string
  file_url?: string
  channel?: 'wifi' | 'web' | 'relay' | 'cloud' | 'walkin'
  customer?: string
  color_mode?: 'bw' | 'color'
  copies?: number
  duplex?: DuplexMode
  page_range?: string
  rotation?: number
  is_card?: boolean
  cloud_job_id?: string
  custom_price?: number
  payment_status?: PaymentStatus
  thumbnail_data?: string | null
  created_at?: string
}

type PrinterInfo = {
  name: string
  uri: string
  isSelf: boolean
  online: boolean
}

type RelayStatus = {
  host: string
  url: string
  forwarding: boolean
  warning: string
}

type DiscoveredHost = {
  name: string
  ip: string
  port: number
  host: string
  url: string
}

const statusStyle: Record<JobStatus, string> = {
  pending: 'bg-yellow-500/15 text-yellow-600 dark:text-yellow-400',
  printing: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  completed: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  error: 'bg-red-500/15 text-red-600 dark:text-red-400',
  canceled: 'bg-muted text-muted-foreground',
}

const statusLabel: Record<JobStatus, string> = {
  pending: 'Pending',
  printing: 'Printing…',
  completed: 'Printed',
  error: 'Failed',
  canceled: 'Rejected',
}

function playDoorbellChime(muted = false, volume = 0.22) {
  if (muted || volume <= 0) return
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const audioCtx = new AudioCtx()
    if (audioCtx.state === 'suspended') {
      audioCtx.resume()
    }
    const now = audioCtx.currentTime
    const vol = Math.min(1, Math.max(0.01, volume))

    // First tone (E5 ~ 659 Hz)
    const osc1 = audioCtx.createOscillator()
    const gain1 = audioCtx.createGain()
    osc1.type = 'sine'
    osc1.frequency.setValueAtTime(659.25, now)
    gain1.gain.setValueAtTime(vol, now)
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.35)
    osc1.connect(gain1)
    gain1.connect(audioCtx.destination)
    osc1.start(now)
    osc1.stop(now + 0.35)

    // Second tone (C5 ~ 523 Hz)
    const osc2 = audioCtx.createOscillator()
    const gain2 = audioCtx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(523.25, now + 0.16)
    gain2.gain.setValueAtTime(vol, now + 0.16)
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.65)
    osc2.connect(gain2)
    gain2.connect(audioCtx.destination)
    osc2.start(now + 0.16)
    osc2.stop(now + 0.65)
  } catch (e) {
    console.warn('Audio chime warning:', e)
  }
}

function generatePickupToken(id: number | string): string {
  const s = String(id)
  let hash = 0
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) % 9000
  }
  return String(1000 + Math.abs(hash))
}

function calculateJobCost(job: PrintJob, pricing: PricingConfig): number {
  if (typeof job.custom_price === 'number' && !Number.isNaN(job.custom_price)) {
    return job.custom_price
  }
  const pages = Math.max(1, job.pages || 1)
  const copies = Math.max(1, job.copies || 1)
  if (job.is_card) {
    return copies * pricing.cardScan
  }
  if (job.color_mode === 'color') {
    return pages * copies * pricing.colorSingle
  }
  const isDuplex = job.duplex === 'duplexlong' || job.duplex === 'duplexshort'
  const rate = isDuplex ? pricing.bwDuplex : pricing.bwSingle
  return pages * copies * rate
}

function HostOption({
  title,
  subtitle,
  address,
  selected,
  disabled,
  onSelect,
}: {
  title: string
  subtitle?: string
  address?: string
  selected: boolean
  disabled?: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      aria-pressed={selected}
      className={`w-full text-left flex items-center gap-3 p-4 transition-colors
        ${selected ? 'bg-primary/10' : 'hover:bg-muted/50'}
        ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
    >
      <span
        className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center
          ${selected ? 'border-primary' : 'border-muted-foreground/40'}`}
      >
        {selected && <span className="w-2 h-2 rounded-full bg-primary" />}
      </span>
      <span className="flex flex-col gap-0.5 min-w-0 flex-1">
        <span className={`text-sm truncate ${selected ? 'font-medium' : ''}`}>{title}</span>
        {subtitle && <span className="text-xs text-muted-foreground truncate">{subtitle}</span>}
      </span>
      {address && (
        <span className="font-mono text-xs text-muted-foreground shrink-0 select-all">{address}</span>
      )}
    </button>
  )
}

const PERMANENT_PUBLIC_URL =
  typeof window !== 'undefined' &&
  !Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__) &&
  window.location.protocol.startsWith('http') &&
  !window.location.hostname.includes('localhost') &&
  !window.location.hostname.includes('127.0.0.1')
    ? window.location.origin
    : 'https://purgeprint.sayasurya15.workers.dev'

function getDefaultPublicUrl(): string {
  return PERMANENT_PUBLIC_URL
}

function sanitizePublicUrl(_url: string | null | undefined): string {
  return PERMANENT_PUBLIC_URL
}

export default function App() {
  // Broadcast & network
  const [isBroadcasting, setIsBroadcasting] = useState(false)
  const [broadcastError, setBroadcastError] = useState('')
  const [serverUrl, setServerUrl] = useState<string>('')
  const [localIps, setLocalIps] = useState<string[]>([])
  const [availablePrinters, setAvailablePrinters] = useState<PrinterInfo[]>([])

  // Dual Printer Selection (B&W vs Color)
  const [selectedBwPrinter, setSelectedBwPrinter] = useState<string>(() => {
    return localStorage.getItem('nearby_selected_bw_printer') || localStorage.getItem('nearby_selected_printer') || ''
  })
  const [selectedColorPrinter, setSelectedColorPrinter] = useState<string>(() => {
    return localStorage.getItem('nearby_selected_color_printer') || ''
  })

  const [isFetchingPrinters, setIsFetchingPrinters] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)

  // Network & IP selection state
  const [selectedIp, setSelectedIp] = useState<string>(() => {
    return localStorage.getItem('nearby_selected_ip') || ''
  })
  const [hostnameUrl, setHostnameUrl] = useState<string>('')
  const [useHostnameQr, setUseHostnameQr] = useState<boolean>(() => {
    return localStorage.getItem('nearby_use_hostname_qr') === 'true'
  })
  const [firewallStatus, setFirewallStatus] = useState<string>('')
  const [isFixingFirewall, setIsFixingFirewall] = useState<boolean>(false)

  // Dual-channel auto-print controls
  const [autoPrintWifi, setAutoPrintWifi] = useState<boolean>(() => {
    return localStorage.getItem('nearby_autoprint_wifi') === 'true'
  })
  const [autoPrintWeb, setAutoPrintWeb] = useState<boolean>(() => {
    return localStorage.getItem('nearby_autoprint_web') === 'true'
  })
  const [autoPrintCloud, setAutoPrintCloud] = useState<boolean>(() => {
    return localStorage.getItem('nearby_autoprint_cloud') === 'true'
  })

  // Permanent SaaS Shop Setup
  const [shopId, setShopId] = useState<string>(() => {
    const saved = localStorage.getItem('nearby_shop_unique_id')
    if ((saved === 'default_prints' || saved === 'auraprint_demo') && localStorage.getItem('nearby_shop_configured') !== 'true') return ''
    return saved || ''
  })
  const [shopName, setShopName] = useState<string>(() => {
    const saved = localStorage.getItem('nearby_shop_name')
    if ((saved === 'Print Studio' || saved === 'Demo Prints') && localStorage.getItem('nearby_shop_configured') !== 'true') return ''
    return saved || ''
  })
  const [ownerName, setOwnerName] = useState<string>(() => {
    const saved = localStorage.getItem('nearby_owner_name')
    if ((saved === 'Studio Owner' || saved === 'Demo Owner') && localStorage.getItem('nearby_shop_configured') !== 'true') return ''
    return saved || ''
  })
  const [publicAppUrl, setPublicAppUrl] = useState<string>(() => {
    const saved = localStorage.getItem('nearby_public_app_url')
    const sanitized = sanitizePublicUrl(saved)
    if (saved !== sanitized) {
      localStorage.setItem('nearby_public_app_url', sanitized)
    }
    return sanitized
  })
  const [isSavingShop, setIsSavingShop] = useState(false)
  const [shopSaveSuccess, setShopSaveSuccess] = useState(false)
  const [isSavingUpi, setIsSavingUpi] = useState(false)
  const [upiSaveSuccess, setUpiSaveSuccess] = useState(false)
  const [showShopModal, setShowShopModal] = useState<boolean>(() => {
    const savedId = localStorage.getItem('nearby_shop_unique_id')
    const savedName = localStorage.getItem('nearby_shop_name')
    const isConfigured = localStorage.getItem('nearby_shop_configured') === 'true'
    return !savedId || !savedName || !isConfigured
  })
  const [isCloudConnected, setIsCloudConnected] = useState(true)
  const [copiedLink, setCopiedLink] = useState(false)
  const [copiedLocalLink, setCopiedLocalLink] = useState(false)
  const [copiedIpp, setCopiedIpp] = useState(false)

  // Counter View Selection: 'both' | 'wifi' | 'cloud'
  const [counterTab, setCounterTab] = useState<'both' | 'wifi' | 'cloud'>(() => {
    return (localStorage.getItem('nearby_counter_tab') as 'both' | 'wifi' | 'cloud') || 'cloud'
  })
  const [modalQrTab, setModalQrTab] = useState<'wifi' | 'cloud'>('cloud')

  // Sidebar & Active Workspace Panel (eliminates doom-scrolling)
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => localStorage.getItem('auraprint_sidebar_open') !== 'false')
  const [activePanel, setActivePanel] = useState<'queue' | 'qr' | 'printers' | 'accounts'>('queue')
  const [expandedJobOptions, setExpandedJobOptions] = useState<Record<string | number, boolean>>({})

  // Queue View Filter: 'all' | 'cloud' | 'wifi' | 'completed'
  const [queueFilter, setQueueFilter] = useState<'all' | 'cloud' | 'wifi' | 'completed'>('all')
  const [queueDate, setQueueDate] = useState(() => toLocalDateKey(new Date().toISOString()))
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false)
  const [deleteAllConfirmText, setDeleteAllConfirmText] = useState('')
  const [isDeletingAll, setIsDeletingAll] = useState(false)
  const [showQueueActionsMenu, setShowQueueActionsMenu] = useState(false)
  const [adminNotice, setAdminNotice] = useState<{ id: number; message: string; target_shop_id?: string | null; created_at?: string } | null>(null)
  const [dismissedNoticeId, setDismissedNoticeId] = useState<number | null>(() => {
    const raw = localStorage.getItem('purgeprint_dismissed_notice_id')
    return raw ? Number(raw) : null
  })
  const [showNoticeHistory, setShowNoticeHistory] = useState(false)
  const [noticeHistory, setNoticeHistory] = useState<Array<{ id: number; message: string; target_shop_id?: string | null; created_at?: string }>>(() => {
    try {
      const raw = localStorage.getItem('purgeprint_notice_history')
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })
  const [cloudApiError, setCloudApiError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [isSpoolerPaused, setIsSpoolerPaused] = useState(false)
  const isSpoolerPausedRef = useRef(false)
  const [chimeMuted, setChimeMuted] = useState<boolean>(() => localStorage.getItem('purgeprint_chime_muted') === 'true')
  const chimeMutedRef = useRef(chimeMuted)
  const [upiQrModalJob, setUpiQrModalJob] = useState<PrintJob | null>(null)
  const [shopUpiId, setShopUpiId] = useState<string>(() => localStorage.getItem('nearby_shop_upi_id') || '')
  const [shopPayeeName, setShopPayeeName] = useState<string>(() => localStorage.getItem('nearby_shop_payee_name') || '')
  const [shopPhone, setShopPhone] = useState<string>(() => localStorage.getItem('purgeprint_shop_phone') || '')
  const [shopAddress, setShopAddress] = useState<string>(() => localStorage.getItem('purgeprint_shop_address') || '')
  const [autoPurgeWindow, setAutoPurgeWindow] = useState<'immediate' | '5m' | '15m'>(
    () => (localStorage.getItem('purgeprint_auto_purge') as 'immediate' | '5m' | '15m') || 'immediate'
  )
  const [previewJob, setPreviewJob] = useState<PrintJob | null>(null)
  const [resolvedPreviewUrl, setResolvedPreviewUrl] = useState<string>('')
  const [previewLoading, setPreviewLoading] = useState<boolean>(false)
  const [previewError, setPreviewError] = useState<string>('')
  const previewIframeRef = useRef<HTMLIFrameElement>(null)
  const jobBlobCacheRef = useRef<Map<string | number, string>>(new Map())
  const thumbFetchingRef = useRef<Set<string | number>>(new Set())
  const [jobThumbs, setJobThumbs] = useState<Record<string | number, string>>({})
  const [thumbLoadingIds, setThumbLoadingIds] = useState<Record<string | number, boolean>>({})
  const [isDraggingFile, setIsDraggingFile] = useState(false)

  // Cache a job's file into a local Blob URL so Preview & Reprint always work even after R2 auto-deletion
  const cacheJobBlobUrl = async (job: PrintJob): Promise<string> => {
    const cached = jobBlobCacheRef.current.get(job.id)
    if (cached) return cached

    const rawUrl = job.file_url || ''
    if (!rawUrl) throw new Error('No document URL available')
    if (rawUrl.startsWith('blob:') || rawUrl.startsWith('data:')) {
      jobBlobCacheRef.current.set(job.id, rawUrl)
      setJobThumbs(prev => (prev[job.id] === rawUrl ? prev : { ...prev, [job.id]: rawUrl }))
      return rawUrl
    }

    const res = await fetch(rawUrl)
    if (!res.ok) {
      throw new Error('File has already been deleted from cloud storage')
    }
    const respType = (res.headers.get('content-type') || '').toLowerCase()
    if (respType.includes('text/html') || respType.includes('application/json')) {
      throw new Error('Document file is no longer available')
    }

    const isPdf =
      job.format === 'pdf' ||
      job.name.toLowerCase().endsWith('.pdf') ||
      rawUrl.toLowerCase().includes('.pdf') ||
      respType.includes('pdf')

    const buf = await res.arrayBuffer()
    const blob = new Blob([buf], { type: isPdf ? 'application/pdf' : (respType || 'image/jpeg') })
    const blobUrl = URL.createObjectURL(blob)
    jobBlobCacheRef.current.set(job.id, blobUrl)
    setJobThumbs(prev => ({ ...prev, [job.id]: blobUrl }))
    return blobUrl
  }

  // Trigger Chrome / browser native print dialog directly on a Blob URL
  const triggerBrowserPrint = (url: string, isPdf: boolean) => {
    if (!url) return
    if (isPdf) {
      const iframe = document.createElement('iframe')
      iframe.style.position = 'fixed'
      iframe.style.right = '0'
      iframe.style.bottom = '0'
      iframe.style.width = '0'
      iframe.style.height = '0'
      iframe.style.border = '0'
      iframe.src = url
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus()
          iframe.contentWindow?.print()
        } catch {
          window.open(url, '_blank')
        }
        setTimeout(() => {
          iframe.remove()
        }, 60_000)
      }
      document.body.appendChild(iframe)
    } else {
      const w = window.open('', '_blank', 'width=800,height=900')
      if (!w) {
        window.open(url, '_blank')
        return
      }
      w.document.write(
        `<html><head><title>Print</title><style>body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;}img{max-width:100%;max-height:100vh;object-fit:contain;}</style></head><body><img src="${url}" onload="window.print();" /></body></html>`
      )
      w.document.close()
    }
  }

  // Resolve remote PDF/image URLs into local Blob URLs so Chrome/WebView2 native PDF viewer renders cleanly
  useEffect(() => {
    let cancelled = false

    if (!previewJob?.file_url) {
      setResolvedPreviewUrl('')
      setPreviewError('')
      setPreviewLoading(false)
      return
    }

    setPreviewError('')
    const cached = jobBlobCacheRef.current.get(previewJob.id)
    if (cached) {
      setResolvedPreviewUrl(cached)
      setPreviewLoading(false)
      return
    }

    setPreviewLoading(true)
    cacheJobBlobUrl(previewJob)
      .then(url => {
        if (!cancelled) {
          setResolvedPreviewUrl(url)
          setPreviewError('')
        }
      })
      .catch(err => {
        if (!cancelled) {
          setResolvedPreviewUrl('')
          setPreviewError(err instanceof Error ? err.message : 'Unable to load preview')
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [previewJob?.id, previewJob?.file_url])

  useEffect(() => {
    localStorage.setItem('auraprint_sidebar_open', String(sidebarOpen))
  }, [sidebarOpen])

  // Pricing & Billing Config
  const [pricing, setPricing] = useState<PricingConfig>(() => {
    try {
      const saved = localStorage.getItem('purgeprint_pricing') || localStorage.getItem('auraprint_pricing')
      if (saved) return JSON.parse(saved)
    } catch {}
    return {
      currency: '₹',
      bwSingle: 2,
      bwDuplex: 3,
      colorSingle: 10,
      cardScan: 30,
    }
  })

  // Staff Security & Cashier PIN Lock
  const hashOwnerPin = async (pin: string): Promise<string> => {
    if (!pin) return ''
    const data = new TextEncoder().encode(`purgeprint:${pin}`)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(hashBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
  }
  const [ownerPin, setOwnerPin] = useState<string>(() => localStorage.getItem('purgeprint_owner_pin') || '')
  const [pinDraft, setPinDraft] = useState<string>('')
  const [isStaffLocked, setIsStaffLocked] = useState<boolean>(() => Boolean(localStorage.getItem('purgeprint_owner_pin')))
  const [showPinPrompt, setShowPinPrompt] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [pinError, setPinError] = useState('')

  const [showQrModal, setShowQrModal] = useState(false)
  const [printStandeeType, setPrintStandeeType] = useState<'cloud' | 'wifi'>('cloud')
  const [showHelpModal, setShowHelpModal] = useState(false)
  const [isRejectingAll, setIsRejectingAll] = useState(false)
  const APP_VERSION = '0.2.1'
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'up-to-date' | 'available' | 'error'>('idle')
  const [latestRelease, setLatestRelease] = useState<{ tag: string; url: string; name?: string } | null>(null)
  const [releaseHistory, setReleaseHistory] = useState<Array<{ tag: string; name?: string; publishedAt?: string; url: string; windowsUrl?: string; macUrl?: string }>>([])
  const [updateError, setUpdateError] = useState('')

  // Shop Configuration, Mandatory Google OAuth & Permanent Shop ID Lock
  const [authLoading, setAuthLoading] = useState(true)
  const [authSession, setAuthSession] = useState<{ user?: { id?: string; email?: string; name?: string; picture?: string; role?: string } } | null>(null)
  const isStaffSession = authSession?.user?.role === 'staff'
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [needsShopSetup, setNeedsShopSetup] = useState(false)
  const [onboardingError, setOnboardingError] = useState('')
  const [deviceId] = useState<string>(() => {
    const saved = localStorage.getItem('nearby_device_id')
    if (saved) return saved
    const generated = `pc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    localStorage.setItem('nearby_device_id', generated)
    return generated
  })
  const [shopLocked, setShopLocked] = useState<boolean>(() => {
    const savedId = localStorage.getItem('nearby_shop_unique_id')
    const isConfigured = localStorage.getItem('nearby_shop_configured') === 'true'
    return localStorage.getItem('nearby_shop_locked') === 'true' || Boolean(savedId && isConfigured)
  })

  // Settings modal & sub-tab
  const [showSettings, setShowSettings] = useState(false)
  const [settingsTab, setSettingsTab] = useState<'cloud' | 'payments' | 'pricing' | 'staff' | 'hardware'>('cloud')
  const [staffList, setStaffList] = useState<StaffMember[]>([])
  const [staffLoading, setStaffLoading] = useState(false)
  const [staffError, setStaffError] = useState('')
  const [staffBusy, setStaffBusy] = useState(false)
  const [shopCode, setShopCode] = useState('')
  const [copiedShopCode, setCopiedShopCode] = useState(false)
  const [newStaffName, setNewStaffName] = useState('')
  const [newStaffPin, setNewStaffPin] = useState('')

  useEffect(() => {
    if (!showSettings || settingsTab !== 'staff' || isStaffSession) return
    let cancelled = false
    setStaffLoading(true)
    setStaffError('')
    purgeApi
      .listStaff(shopId || undefined)
      .then(res => {
        if (cancelled) return
        setStaffList(res.staff)
        if (res.shop_code) setShopCode(res.shop_code)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setStaffError(err instanceof Error ? err.message : 'Failed to load staff list.')
      })
      .finally(() => {
        if (!cancelled) setStaffLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [showSettings, settingsTab, shopId, isStaffSession])
  const [deviceName, setDeviceName] = useState<string>('')
  const [isSavingName, setIsSavingName] = useState(false)

  // Local relay
  const [relayHost, setRelayHost] = useState('')
  const [relayStatus, setRelayStatus] = useState<RelayStatus>({ host: '', url: '', forwarding: false, warning: '' })
  const [relayWarning, setRelayWarning] = useState('')
  const [discoveredHosts, setDiscoveredHosts] = useState<DiscoveredHost[]>([])
  const [isSavingRelay, setIsSavingRelay] = useState(false)
  const [relayBusy, setRelayBusy] = useState(false)
  const [relayResult, setRelayResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [proxyError, setProxyError] = useState('')
  const [firewallOk, setFirewallOk] = useState<boolean>(true)

  // Theme & persistent jobs
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('nearby_theme') as 'light' | 'dark') || 'dark'
  })
  const [jobs, setJobs] = useState<PrintJob[]>(() => {
    try {
      const saved = localStorage.getItem('auraprint_jobs_history')
      if (saved) return JSON.parse(saved)
    } catch {}
    return []
  })

  useEffect(() => {
    try {
      localStorage.setItem('auraprint_jobs_history', JSON.stringify(jobs.slice(0, 150)))
    } catch {}
  }, [jobs])

  // Fallback thumbnail prefetch only when thumbnail_data is missing (cached in jobBlobCacheRef to prevent re-fetch/flicker)
  useEffect(() => {
    for (const job of jobs) {
      if (job.thumbnail_data || !job.file_url) continue
      if (jobBlobCacheRef.current.has(job.id) || thumbFetchingRef.current.has(job.id)) continue
      if (job.file_url.startsWith('blob:') || job.file_url.startsWith('data:')) {
        jobBlobCacheRef.current.set(job.id, job.file_url)
        setJobThumbs(prev => (prev[job.id] === job.file_url ? prev : { ...prev, [job.id]: job.file_url! }))
        continue
      }
      thumbFetchingRef.current.add(job.id)
      setThumbLoadingIds(prev => ({ ...prev, [job.id]: true }))
      cacheJobBlobUrl(job)
        .catch(() => {})
        .finally(() => {
          thumbFetchingRef.current.delete(job.id)
          setThumbLoadingIds(prev => {
            if (!prev[job.id]) return prev
            const next = { ...prev }
            delete next[job.id]
            return next
          })
        })
    }
  }, [jobs])

  useEffect(() => {
    try {
      localStorage.setItem('auraprint_pricing', JSON.stringify(pricing))
    } catch {}
  }, [pricing])

  useEffect(() => {
    chimeMutedRef.current = chimeMuted
    localStorage.setItem('auraprint_chime_muted', String(chimeMuted))
  }, [chimeMuted])

  useEffect(() => {
    isSpoolerPausedRef.current = isSpoolerPaused
  }, [isSpoolerPaused])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    localStorage.setItem('nearby_theme', theme)
  }, [theme])

  // Dynamic environment detection (Tauri binary vs Web dev preview)
  const isTauri = typeof window !== 'undefined' && Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)
  const activePort = isTauri ? IPP_PORT : (window.location.port ? Number(window.location.port) : IPP_PORT)

  // Refs for auto-printing without stale closures
  const autoPrintWifiRef = useRef(autoPrintWifi)
  const autoPrintWebRef = useRef(autoPrintWeb)
  const autoPrintCloudRef = useRef(autoPrintCloud)
  const selectedBwPrinterRef = useRef(selectedBwPrinter)
  const selectedColorPrinterRef = useRef(selectedColorPrinter)
  const inFlight = useRef<Set<number | string>>(new Set())

  useEffect(() => {
    autoPrintWifiRef.current = autoPrintWifi
    localStorage.setItem('nearby_autoprint_wifi', String(autoPrintWifi))
  }, [autoPrintWifi])

  useEffect(() => {
    autoPrintWebRef.current = autoPrintWeb
    localStorage.setItem('nearby_autoprint_web', String(autoPrintWeb))
  }, [autoPrintWeb])

  useEffect(() => {
    autoPrintCloudRef.current = autoPrintCloud
    localStorage.setItem('nearby_autoprint_cloud', String(autoPrintCloud))
  }, [autoPrintCloud])

  useEffect(() => {
    selectedBwPrinterRef.current = selectedBwPrinter
    localStorage.setItem('nearby_selected_bw_printer', selectedBwPrinter)
    if (selectedBwPrinter) {
      invoke('set_selected_printer', { printer: selectedBwPrinter }).catch(() => {})
    }
  }, [selectedBwPrinter])

  useEffect(() => {
    selectedColorPrinterRef.current = selectedColorPrinter
    localStorage.setItem('nearby_selected_color_printer', selectedColorPrinter)
  }, [selectedColorPrinter])

  // Resolve target printer based on job color mode
  const getJobPrinter = (colorMode?: 'bw' | 'color'): string => {
    if (colorMode === 'color') {
      return selectedColorPrinterRef.current || selectedBwPrinterRef.current
    }
    return selectedBwPrinterRef.current || selectedColorPrinterRef.current
  }

  // Load printer name & initial relay status on mount (Desktop only)
  useEffect(() => {
    if (!hasTauriRuntime()) return
    invoke<string>('get_printer_name')
      .then(setDeviceName)
      .catch(() => {})
    invoke<RelayStatus>('get_relay_status')
      .then(status => {
        setRelayStatus(status)
        setRelayHost(status.host)
        setRelayWarning(status.warning)
      })
      .catch(() => {})
    invoke<{ running: boolean; error: string }>('get_local_proxy_status')
      .then(status => setProxyError(status.running ? '' : status.error))
      .catch(() => {})
    invoke('start_discovery').catch(e => console.error('Failed to start discovery:', e))
    invoke<DiscoveredHost[]>('get_discovered_hosts')
      .then(setDiscoveredHosts)
      .catch(() => {})
    invoke<boolean>('check_firewall_status')
      .then(setFirewallOk)
      .catch(() => {})
  }, [])

  // Listen for discovered hosts (Desktop only)
  useEffect(() => {
    if (!hasTauriRuntime()) return
    let unlisten: UnlistenFn | undefined
    let cancelled = false
    listen<DiscoveredHost[]>('discovered-hosts', e => {
      if (!cancelled) setDiscoveredHosts(e.payload)
    })
      .then(fn => {
        if (cancelled) fn()
        else unlisten = fn
      })
      .catch(e => console.error('Failed to subscribe to discovered hosts:', e))
    return () => {
      cancelled = true
      unlisten?.()
    }
  }, [])

  // Listen for relay warnings (Desktop only)
  useEffect(() => {
    if (!hasTauriRuntime()) return
    let unlisten: UnlistenFn | undefined
    let cancelled = false
    listen<string>('relay-warning', e => {
      if (!cancelled) setRelayWarning(e.payload)
    })
      .then(fn => {
        if (cancelled) fn()
        else unlisten = fn
      })
      .catch(e => console.error('Failed to subscribe to relay warnings:', e))
    return () => {
      cancelled = true
      unlisten?.()
    }
  }, [])

  // Load network details & IPs on mount (Desktop only)
  useEffect(() => {
    if (!hasTauriRuntime()) return
    invoke<{ ip: string; all_ips: string[]; hostname: string; hostname_url: string }>('get_network_details')
      .then(net => {
        setHostnameUrl(net.hostname_url)
        if (net.all_ips && net.all_ips.length > 0) {
          setLocalIps(net.all_ips)
          if (!selectedIp || !net.all_ips.includes(selectedIp)) {
            const best = net.ip || net.all_ips[0]
            setSelectedIp(best)
            localStorage.setItem('nearby_selected_ip', best)
          }
        }
      })
      .catch(() => {})
  }, [])

  const PRINTED_CACHE_PREFIX = 'auraprint_printed_history_'
  const getPrintedHistoryCacheKey = (userId: string, activeShopId: string) =>
    `${PRINTED_CACHE_PREFIX}${userId.toLowerCase()}_${activeShopId.toLowerCase()}`

  const invalidatePrintedHistoryCache = (userId?: string, activeShopId?: string) => {
    try {
      if (userId && activeShopId) {
        sessionStorage.removeItem(getPrintedHistoryCacheKey(userId, activeShopId))
        return
      }
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i)
        if (k && k.startsWith(PRINTED_CACHE_PREFIX)) {
          sessionStorage.removeItem(k)
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  // Cloudflare D1 Direct Query + 3-Second Edge Polling (strictly scoped to authenticated shopkeeper)
  useEffect(() => {
    const activeShopId = (shopId || '').trim().toLowerCase()
    if (!authSession || needsShopSetup || !activeShopId) {
      return
    }

    setCloudApiError(null)

    const mapCloudJobToPrintJob = (cj: CloudPrintJob, status: JobStatus): PrintJob => {
      const customerName = cj.customer_name || 'Customer'
      const fileName = cj.file_name || 'document.pdf'
      const isColor = cj.color_mode === 'color' || /color/i.test(customerName)
      return {
        id: `cloud_${cj.id}`,
        token: generatePickupToken(cj.id),
        cloud_job_id: String(cj.id),
        name: fileName,
        device: `Cloud: ${customerName}`,
        user: customerName,
        pages: cj.pages || 1,
        bytes: cj.file_size || 0,
        format: cj.content_type?.includes('pdf') ? 'pdf' : 'jpg',
        status,
        message: status === 'completed' ? 'Printed' : `Cloud Order from ${customerName}`,
        printer: '',
        file_url: status === 'pending' ? purgeApi.getJobDownloadUrl(cj.id) : '',
        channel: 'cloud',
        customer: customerName,
        color_mode: isColor ? 'color' : 'bw',
        copies: cj.copies || 1,
        duplex: /duplex/i.test(customerName) ? 'duplexlong' : 'simplex',
        rotation: 0,
        thumbnail_data: cj.thumbnail_data || undefined,
        page_range: '',
        payment_status: cj.payment_status === 'paid' ? 'paid_cash' : 'unpaid',
        is_card: cj.is_card === 1,
        created_at: cj.created_at,
      }
    }

    const userKey = String(authSession?.user?.id || authSession?.user?.email || 'user')
    const cacheKey = getPrintedHistoryCacheKey(userKey, activeShopId)
    const mergePrintedHistory = (history: CloudPrintJob[]) => {
      if (!history || history.length === 0) return
      const printedHistory = history.slice(0, 50).map(cj => mapCloudJobToPrintJob(cj, 'completed'))
      setJobs(prev => {
        const existingIds = new Set(prev.map(j => j.id))
        const missing = printedHistory.filter(j => !existingIds.has(j.id))
        return missing.length > 0 ? [...prev, ...missing] : prev
      })
    }

    // Fetch recent printed history once on sign-in / launch (cached in sessionStorage per user; strictly outside 3s polling loop)
    let loadedFromSession = false
    try {
      const cachedRaw = sessionStorage.getItem(cacheKey)
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw)
        if (Array.isArray(parsed)) {
          mergePrintedHistory(parsed as CloudPrintJob[])
          loadedFromSession = true
        }
      }
    } catch {
      sessionStorage.removeItem(cacheKey)
    }

    if (!loadedFromSession) {
      purgeApi
        .fetchJobs(activeShopId, 'printed')
        .then(history => {
          const top50 = Array.isArray(history) ? history.slice(0, 50) : []
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(top50))
          } catch {
            // Ignore quota errors
          }
          mergePrintedHistory(top50)
        })
        .catch(() => {})
    }

    const fetchPendingCloudJobs = async () => {
      try {
        const data = await purgeApi.fetchJobs(activeShopId, 'pending')
        setCloudApiError(null)

        if (data) {
          const pendingCloudJobs: PrintJob[] = data.map(cj => mapCloudJobToPrintJob(cj, 'pending'))

          setJobs(prev => {
            const prevMap = new Map(prev.map(j => [j.id, j]))
            const wifiJobs = prev.filter(j => j.channel !== 'cloud')
            const localProcessedCloudJobs = prev.filter(j => j.channel === 'cloud' && j.status !== 'pending')
            const localProcessedIds = new Set(localProcessedCloudJobs.map(j => j.cloud_job_id))

            const activePendingCloud = pendingCloudJobs
              .filter(j => !localProcessedIds.has(j.cloud_job_id))
              .map(j => {
                const existing = prevMap.get(j.id)
                if (existing) {
                  return {
                    ...j,
                    copies: existing.copies ?? j.copies,
                    duplex: existing.duplex ?? j.duplex,
                    page_range: existing.page_range ?? j.page_range,
                    rotation: existing.rotation ?? j.rotation,
                    color_mode: existing.color_mode ?? j.color_mode,
                    custom_price: existing.custom_price,
                    payment_status: existing.payment_status ?? j.payment_status,
                  }
                }
                return j
              })

            const prevPendingIds = new Set(prev.filter(j => j.channel === 'cloud' && j.status === 'pending').map(j => j.cloud_job_id))
            const newJobs = activePendingCloud.filter(j => !prevPendingIds.has(j.cloud_job_id))

            if (newJobs.length > 0 && prev.length > 0) {
              playDoorbellChime(chimeMutedRef.current)
            }

            if (autoPrintCloudRef.current && !isSpoolerPausedRef.current) {
              newJobs.forEach(job => {
                if (!inFlight.current.has(job.id)) {
                  handleAcceptCloudJob(job)
                }
              })
            }

            return [...activePendingCloud, ...localProcessedCloudJobs, ...wifiJobs]
          })
        }
      } catch (err: unknown) {
        console.error('Cloudflare D1 query error:', err)
        setCloudApiError(err instanceof Error ? err.message : String(err))
      }
    }

    fetchPendingCloudJobs()
    const pollInterval = setInterval(fetchPendingCloudJobs, 3000)
    setIsCloudConnected(true)

    return () => {
      clearInterval(pollInterval)
    }
  }, [shopId, authSession?.user?.email, needsShopSetup])

  // Desktop App Heartbeat: Update shops.last_active_at every 30 seconds to Cloudflare D1
  useEffect(() => {
    const activeShopId = (shopId || '').trim().toLowerCase()
    if (!authSession || needsShopSetup || !activeShopId) return

    const sendHeartbeat = () => {
      purgeApi.sendHeartbeat(activeShopId).catch(() => {})
    }

    sendHeartbeat()
    const hb = setInterval(sendHeartbeat, 30_000)
    return () => clearInterval(hb)
  }, [shopId, authSession?.user?.email, needsShopSetup])

  useEffect(() => {
    const activeShopId = (shopId || '').trim().toLowerCase()
    if (!activeShopId) return
    purgeApi
      .fetchShopNotice(activeShopId)
      .then(notice => {
        setAdminNotice(notice)
        if (notice) {
          setNoticeHistory(prev => {
            if (prev.some(n => n.id === notice.id)) return prev
            const updated = [notice, ...prev].slice(0, 20)
            localStorage.setItem('purgeprint_notice_history', JSON.stringify(updated))
            return updated
          })
        }
      })
      .catch(() => {})
  }, [shopId])

  const hydrateAuthSession = async () => {
    const token = getShopToken()
    if (!token) {
      setAuthSession(null)
      setNeedsShopSetup(false)
      setAuthLoading(false)
      return
    }
    try {
      const me = await purgeApi.getAuthMe()
      if (!me?.ok || !me.user) {
        throw new Error('Invalid session')
      }
      setAuthSession({ user: me.user })
      if (me.shop) {
        const cleanId = me.shop.shop_id
        const cleanName = me.shop.shop_name || ''
        const cleanOwner = me.shop.owner_name || me.user.name || ''
        localStorage.setItem('nearby_shop_unique_id', cleanId)
        localStorage.setItem('nearby_shop_name', cleanName)
        localStorage.setItem('nearby_owner_name', cleanOwner)
        localStorage.setItem('nearby_shop_configured', 'true')
        localStorage.setItem('nearby_shop_locked', 'true')
        setShopId(cleanId)
        setShopName(cleanName)
        setOwnerName(cleanOwner)
        setShopCode(me.shop.shop_code || '')
        setShopLocked(true)
        setNeedsShopSetup(false)
      } else {
        setOwnerName(prev => prev || me.user.name || '')
        setShopId(prev => prev === 'default_studio' ? '' : prev)
        setNeedsShopSetup(true)
      }
      setAuthError('')
    } catch (err: unknown) {
      clearShopToken()
      setAuthSession(null)
      setNeedsShopSetup(false)
      setAuthError(err instanceof Error ? err.message : 'Session verification failed')
    } finally {
      setAuthLoading(false)
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const tokenFromUrl = params.get('auth_token')
    const errorFromUrl = params.get('auth_error')
    if (tokenFromUrl) {
      setShopToken(tokenFromUrl)
      window.history.replaceState({}, '', window.location.pathname)
    } else if (errorFromUrl) {
      setAuthError(`Google sign-in failed: ${errorFromUrl}`)
      window.history.replaceState({}, '', window.location.pathname)
    }
    hydrateAuthSession()
  }, [])

  useEffect(() => {
    if (!hasTauriRuntime()) return
    let unlisten: UnlistenFn | null = null
    tauriListen<{ code?: string; search?: string; hash?: string }>('oauth-callback', async event => {
      const searchStr = event.payload?.search || ''
      const params = new URLSearchParams(searchStr.startsWith('?') ? searchStr.slice(1) : searchStr)
      const token = params.get('auth_token')
      const errParam = params.get('auth_error')
      setAuthBusy(false)
      if (errParam) {
        setAuthError(`Google sign-in failed: ${errParam}`)
        return
      }
      if (token) {
        setShopToken(token)
        setAuthLoading(true)
        await hydrateAuthSession()
      } else {
        setAuthError('Google sign-in completed without a session token.')
      }
    })
      .then(fn => {
        unlisten = fn
      })
      .catch(() => {})
    return () => {
      if (unlisten) unlisten()
    }
  }, [])

  const handleGoogleLogin = async () => {
    setAuthError('')
    setAuthBusy(true)
    try {
      if (hasTauriRuntime()) {
        const callbackUrl = await invoke<string>('start_google_oauth')
        await openUrl(purgeApi.getGoogleLoginUrl(callbackUrl))
      } else {
        const targetPath = window.location.pathname === '/' ? '/shop-panel' : window.location.pathname
        const redirectTo = `${window.location.origin}${targetPath}`
        window.location.href = purgeApi.getGoogleLoginUrl(redirectTo)
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Unable to start Google Sign-In')
      setAuthBusy(false)
    }
  }

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setOnboardingError('')

    const trimmedShopName = shopName.trim()
    const cleanId = shopId.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')

    if (!trimmedShopName) {
      setOnboardingError('Please enter your Shop Name.')
      return
    }
    if (!/^[a-z0-9_]{3,40}$/.test(cleanId)) {
      setOnboardingError('Unique Shop ID must be 3–40 characters (lowercase letters, numbers, and _ only).')
      return
    }

    setIsSavingShop(true)
    try {
      const cleanUrl = sanitizePublicUrl(publicAppUrl)
      const resolvedOwner = ownerName.trim() || 'Store Counter'

      // Save to Cloudflare D1
      await purgeApi.registerOrUpdateShop({
        shop_id: cleanId,
        shop_name: trimmedShopName,
        owner_name: resolvedOwner,
        device_id: deviceId,
      })

      localStorage.setItem('nearby_shop_unique_id', cleanId)
      localStorage.setItem('nearby_shop_name', trimmedShopName)
      localStorage.setItem('nearby_owner_name', resolvedOwner)
      localStorage.setItem('nearby_public_app_url', cleanUrl)
      localStorage.setItem('nearby_shop_configured', 'true')
      localStorage.setItem('nearby_shop_locked', 'true')

      setShopId(cleanId)
      setShopName(trimmedShopName)
      setOwnerName(resolvedOwner)
      setPublicAppUrl(cleanUrl)
      setShopLocked(true)
      setNeedsShopSetup(false)
      setShowShopModal(false)
    } catch (err: unknown) {
      setOnboardingError(err instanceof Error ? err.message : 'Failed to save shop details')
    } finally {
      setIsSavingShop(false)
    }
  }

  const handleSignOut = async () => {
    clearShopToken()
    invalidatePrintedHistoryCache()
    setAuthSession(null)
    setAuthError('')
    setNeedsShopSetup(false)
    setJobs([])
    setShopId('')
    setShopName('')
    setOwnerName('')
    setShopLocked(false)
    localStorage.removeItem('nearby_shop_unique_id')
    localStorage.removeItem('nearby_shop_name')
    localStorage.removeItem('nearby_owner_name')
    localStorage.removeItem('nearby_shop_configured')
    localStorage.removeItem('nearby_shop_locked')
    setShowSettings(false)
  }

  const handleSaveShop = async () => {
    const trimmedShopName = shopName.trim()
    if (!trimmedShopName) {
      alert('Please enter your Shop Name.')
      return
    }
    let cleanId = shopId.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')
    if (!cleanId) {
      cleanId = trimmedShopName.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '')
    }
    if (!cleanId) cleanId = 'shop_' + Math.floor(1000 + Math.random() * 9000)

    const cleanUrl = sanitizePublicUrl(publicAppUrl)
    setIsSavingShop(true)
    setShopSaveSuccess(false)
    try {
      localStorage.setItem('nearby_shop_unique_id', cleanId)
      localStorage.setItem('nearby_shop_name', trimmedShopName)
      localStorage.setItem('nearby_owner_name', ownerName.trim())
      localStorage.setItem('nearby_public_app_url', cleanUrl)
      localStorage.setItem('nearby_shop_configured', 'true')
      localStorage.setItem('nearby_shop_locked', 'true')
      setShopId(cleanId)
      setShopName(trimmedShopName)
      setPublicAppUrl(cleanUrl)
      setShopLocked(true)

      // Save to Cloudflare D1
      await purgeApi.registerOrUpdateShop({
        shop_id: cleanId,
        shop_name: trimmedShopName,
        owner_name: ownerName.trim() || 'Store Counter',
        device_id: deviceId,
      })

      setShopSaveSuccess(true)
      setTimeout(() => setShopSaveSuccess(false), 3000)
      setShowShopModal(false)
    } catch (err: unknown) {
      console.error('Failed to save shop:', err)
      alert(`Could not save shop to Cloudflare D1: ${String(err)}`)
    } finally {
      setIsSavingShop(false)
    }
  }

  const handleFixFirewall = async () => {
    setIsFixingFirewall(true)
    setFirewallStatus('')
    try {
      const res = await invoke<string>('fix_windows_firewall')
      setFirewallStatus(res)
      const ok = await invoke<boolean>('check_firewall_status')
      setFirewallOk(ok)
    } catch (err: unknown) {
      setFirewallStatus(`Error: ${String(err)}`)
    } finally {
      setIsFixingFirewall(false)
    }
  }

  const serverIp = (() => {
    try {
      if (!serverUrl) return ''
      const match = serverUrl.match(/:\/\/([^:/]+)/)
      return match ? match[1] : ''
    } catch {
      return ''
    }
  })()

  const activeIp = (selectedIp && localIps.includes(selectedIp))
    ? selectedIp
    : (localIps.find(ip => ip !== '127.0.0.1') || serverIp || localIps[0] || '127.0.0.1')

  const localPortalUrl = useHostnameQr && hostnameUrl
    ? hostnameUrl
    : (activeIp !== '127.0.0.1' ? `http://${activeIp}:${activePort}/portal` : (serverUrl ? `${serverUrl.replace(/\/$/, '')}/portal` : `http://localhost:${activePort}/portal`))

  const cleanShop = (shopId || 'my_shop').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_')
  const permanentCustomerUrl = `${sanitizePublicUrl(publicAppUrl)}/upload?shop=${cleanShop}`

  const handleCopyLink = () => {
    navigator.clipboard.writeText(permanentCustomerUrl)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2200)
  }

  const handleCopyLocalLink = () => {
    navigator.clipboard.writeText(localPortalUrl)
    setCopiedLocalLink(true)
    setTimeout(() => setCopiedLocalLink(false), 2200)
  }

  const handleCopyIpp = () => {
    navigator.clipboard.writeText(wirelessIppUrl)
    setCopiedIpp(true)
    setTimeout(() => setCopiedIpp(false), 2200)
  }

  const handlePrintLocalQrCard = () => {
    setPrintStandeeType('wifi')
    setTimeout(() => {
      window.print()
    }, 150)
  }

  const handlePrintPermanentQrCard = () => {
    setPrintStandeeType('cloud')
    setTimeout(() => {
      window.print()
    }, 150)
  }

  const maybeAutoPrint = (job: PrintJob) => {
    if (isSpoolerPausedRef.current) return
    const isWeb = job.channel === 'web'
    const allowed = isWeb ? autoPrintWebRef.current : autoPrintWifiRef.current
    if (!allowed) return
    if (job.bytes <= 0 || job.status !== 'pending') return
    if (inFlight.current.has(job.id)) return
    const printer = getJobPrinter(job.color_mode)
    if (!printer) return
    inFlight.current.add(job.id)
    invoke('print_file', {
      jobId: Number(job.id),
      printer,
      copiesOverride: job.copies,
      duplex: job.duplex,
      pageRange: job.page_range,
      rotation: job.rotation,
      colorOverride: job.color_mode,
      keepFile: true,
    })
      .catch((e: unknown) => console.error('Auto print failed:', e))
      .finally(() => inFlight.current.delete(job.id))
  }

  const upsertJob = (job: PrintJob) => {
    // Cloud jobs are tracked via Cloudflare state in handleAcceptCloudJob;
    // ignore local Tauri job_updated echoes so each cloud print shows only once.
    if (job.channel === 'cloud') return
    const enriched: PrintJob = {
      ...job,
      token: job.token || generatePickupToken(job.id),
      copies: job.copies || 1,
      duplex: job.duplex || 'simplex',
      rotation: job.rotation || 0,
      payment_status: job.payment_status || 'unpaid',
      created_at: job.created_at || new Date().toISOString(),
    }
    setJobs(prev => {
      const exists = prev.some(j => j.id === enriched.id)
      if (!exists && enriched.status === 'pending') {
        playDoorbellChime(chimeMutedRef.current)
      }
      return exists
        ? prev.map(j =>
            j.id === enriched.id
              ? {
                  ...enriched,
                  copies: j.copies ?? enriched.copies,
                  duplex: j.duplex ?? enriched.duplex,
                  page_range: j.page_range ?? enriched.page_range,
                  rotation: j.rotation ?? enriched.rotation,
                  color_mode: j.color_mode ?? enriched.color_mode,
                  custom_price: j.custom_price,
                  payment_status: j.payment_status ?? enriched.payment_status,
                }
              : j
          )
        : [enriched, ...prev]
    })
    maybeAutoPrint(enriched)
  }

  // Listen for local IPP & Web Print events (Desktop only)
  useEffect(() => {
    if (!hasTauriRuntime()) return
    const unlisteners: UnlistenFn[] = []
    let cancelled = false

    const register = (event: string) => {
      listen<PrintJob>(event, e => {
        if (cancelled) return
        upsertJob(e.payload)
      })
        .then(fn => {
          if (cancelled) fn()
          else unlisteners.push(fn)
        })
        .catch(err => console.error(`Failed to listen to ${event}:`, err))
    }

    register('new-print-job')
    register('job_updated')

    return () => {
      cancelled = true
      unlisteners.forEach(fn => fn())
    }
  }, [])

  // Poll server status & printer list (Desktop only)
  const refreshStatus = async () => {
    if (!hasTauriRuntime()) return
    try {
      let running = false
      let url = ''
      let error = ''
      try {
        const bs = await invoke<{ broadcasting?: boolean; running?: boolean; url?: string; last_error?: string; error?: string }>('get_broadcast_status')
        running = bs.broadcasting ?? bs.running ?? false
        url = bs.url || ''
        error = bs.last_error || bs.error || ''
      } catch {
        const s = await invoke<{ running?: boolean; broadcasting?: boolean; url?: string; error?: string; last_error?: string }>('get_server_status')
        running = s.running ?? s.broadcasting ?? false
        url = s.url || ''
        error = s.error || s.last_error || ''
      }
      setIsBroadcasting(running)
      setServerUrl(url)
      setBroadcastError(error)
    } catch (e) {
      console.error('Failed to get server status:', e)
    }
  }

  const refreshPrinters = async () => {
    if (!hasTauriRuntime()) {
      setIsFetchingPrinters(false)
      return
    }
    setIsFetchingPrinters(true)
    try {
      let list: PrinterInfo[] = []
      try {
        list = await invoke<PrinterInfo[]>('get_printers')
      } catch {
        list = await invoke<PrinterInfo[]>('get_available_printers')
      }
      setAvailablePrinters(list)

      const usable = list.filter(p => !p.isSelf)
      if (usable.length > 0) {
        const isVirtual = (name: string) => /pdf|onenote|fax|xps/i.test(name)
        const physical = usable.filter(p => !isVirtual(p.name))

        if (!selectedBwPrinter || !usable.some(p => p.name === selectedBwPrinter) || isVirtual(selectedBwPrinter)) {
          const hpLaserJet = usable.find(p => /laserjet/i.test(p.name))
          const defaultBw = hpLaserJet?.name
            || physical.find(p => p.online)?.name
            || physical[0]?.name
            || usable.find(p => p.online)?.name
            || usable[0].name
          setSelectedBwPrinter(defaultBw)
        }
        if (!selectedColorPrinter || !usable.some(p => p.name === selectedColorPrinter)) {
          const colorPrn = physical.find(p => /epson|canon|color|inktank/i.test(p.name))
          if (colorPrn) {
            setSelectedColorPrinter(colorPrn.name)
          }
        }
      }
    } catch (e) {
      console.error('Failed to load printers:', e)
    } finally {
      setIsFetchingPrinters(false)
    }
  }

  const refreshAll = async () => {
    if (!hasTauriRuntime()) {
      setIsRefreshing(false)
      return
    }
    setIsRefreshing(true)
    await Promise.all([refreshStatus(), refreshPrinters()])
    // Auto-restore local wireless IPP & mDNS broadcasting if stopped
    try {
      const net = await invoke<{ running?: boolean; port?: number }>('get_network_status').catch(() => null)
      if (net && !net.running) {
        await invoke('toggle_broadcast', { enable: true })
        await refreshStatus()
      }
    } catch {}
    setIsRefreshing(false)
  }

  useEffect(() => {
    refreshAll()
    const interval = setInterval(refreshStatus, 4000)
    return () => clearInterval(interval)
  }, [])

  const toggleBroadcast = async () => {
    try {
      const next = !isBroadcasting
      await invoke('toggle_broadcast', { enable: next })
      await refreshStatus()
    } catch (e: unknown) {
      console.error('Failed to toggle broadcast:', e)
      setBroadcastError(String(e))
    }
  }

  const toggleTheme = () => {
    setTheme(t => (t === 'light' ? 'dark' : 'light'))
  }

  const savePrinterName = async () => {
    if (!deviceName.trim()) return
    setIsSavingName(true)
    try {
      await invoke('update_printer_name', { name: deviceName.trim() })
    } catch (e) {
      console.error('Failed to update printer name:', e)
    } finally {
      setIsSavingName(false)
    }
  }

  const handleOpenFile = async (filePath?: string) => {
    if (!filePath) return
    try {
      await openPath(filePath)
    } catch (err) {
      console.error('Failed to open file:', err)
    }
  }

  // Update inline job controls (copies, duplex, page_range, rotation, payment_status, color_mode)
  const updateJobField = (jobId: number | string, patch: Partial<PrintJob>) => {
    setJobs(prev => prev.map(j => (j.id === jobId ? { ...j, ...patch } : j)))
  }

  // Move urgent job to top of queue
  const handleMoveJobToTop = (jobId: number | string) => {
    setJobs(prev => {
      const target = prev.find(j => j.id === jobId)
      if (!target) return prev
      return [target, ...prev.filter(j => j.id !== jobId)]
    })
  }

  // Handle Walk-in Drag & Drop or USB file upload directly into counter queue
  const handleWalkInFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i]
      try {
        const buffer = await file.arrayBuffer()
        const bytes = Array.from(new Uint8Array(buffer))
        const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf'
        const isPng = file.name.toLowerCase().endsWith('.png') || file.type === 'image/png'
        const contentType = isPdf ? 'application/pdf' : (isPng ? 'image/png' : 'image/jpeg')
        const objectUrl = URL.createObjectURL(file)
        const thumbnailData = await generateThumbnailDataUrl(file).catch(() => null)

        let pageCount = 1
        if (isPdf) {
          try {
            const txt = new TextDecoder('latin1').decode(buffer)
            const matches = txt.match(/\/Type\s*\/Page\b(?!s)/g)
            if (matches && matches.length > 0) pageCount = matches.length
          } catch {}
        }

        let localJobId: number = Date.now() + i
        if (hasTauriRuntime()) {
          localJobId = await invoke<number>('submit_cloud_job', {
            customer: 'Walk-in Counter',
            filename: file.name,
            data: bytes,
            contentType,
            copies: 1,
            colorMode: 'bw',
          })
        }

        setJobs(prev => {
          const existingIdx = prev.findIndex(j => Number(j.id) === localJobId || j.local_job_id === localJobId)
          if (existingIdx !== -1) {
            return prev.map((j, idx) =>
              idx === existingIdx
                ? { ...j, file_url: objectUrl, pages: pageCount, thumbnail_data: thumbnailData || j.thumbnail_data }
                : j
            )
          }
          const newJob: PrintJob = {
            id: localJobId,
            local_job_id: hasTauriRuntime() ? localJobId : undefined,
            token: generatePickupToken(localJobId),
            name: file.name,
            device: 'Counter USB / Walk-in',
            user: 'Walk-in Customer',
            pages: pageCount,
            bytes: bytes.length,
            format: isPdf ? 'pdf' : 'jpg',
            status: 'pending',
            message: 'Ready at counter',
            printer: '',
            file_url: objectUrl,
            thumbnail_data: thumbnailData || undefined,
            channel: 'walkin',
            customer: 'Walk-in',
            color_mode: 'bw',
            copies: 1,
            duplex: 'simplex',
            rotation: 0,
            page_range: '',
            payment_status: 'unpaid',
            created_at: new Date().toISOString(),
          }
          return [newJob, ...prev]
        })
      } catch (err) {
        console.error('Walk-in drop error:', err)
      }
    }
  }

  // Print 80mm Thermal / Slip Receipt
  const handlePrintReceipt = (job: PrintJob) => {
    const cost = calculateJobCost(job, pricing)
    const token = job.token || generatePickupToken(job.id)
    const w = window.open('', '_blank', 'width=340,height=500')
    if (!w) return
    w.document.write(`
      <html>
      <head>
        <title>Receipt #${token}</title>
        <style>
          body { font-family: monospace; width: 280px; margin: 0 auto; padding: 12px; color: #111; font-size: 12px; }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          .line { border-top: 1px dashed #333; margin: 8px 0; }
          .row { display: flex; justify-content: space-between; margin: 4px 0; }
        </style>
      </head>
      <body>
        <div class="center bold" style="font-size: 15px;">${shopName || 'PurgePrint Studio'}</div>
        ${shopPhone ? `<div class="center" style="font-size: 10px;">Ph: ${shopPhone}</div>` : ''}
        <div class="center" style="font-size: 11px;">Pickup Token: #${token}</div>
        <div class="line"></div>
        <div class="row"><span>Date:</span><span>${new Date().toLocaleString()}</span></div>
        <div class="row"><span>Customer:</span><span>${job.customer || job.user || 'Walk-in'}</span></div>
        <div class="row"><span>File:</span><span>${job.name.slice(0, 22)}</span></div>
        <div class="line"></div>
        <div class="row"><span>Pages x Copies:</span><span>${job.pages || 1} x ${job.copies || 1}</span></div>
        <div class="row"><span>Mode:</span><span>${job.color_mode === 'color' ? 'Color' : 'B&W'} (${job.duplex === 'duplexlong' || job.duplex === 'duplexshort' ? 'Duplex' : '1-Side'})</span></div>
        <div class="line"></div>
        <div class="row bold" style="font-size: 14px;"><span>TOTAL:</span><span>${pricing.currency}${cost.toFixed(2)}</span></div>
        <div class="row"><span>Payment:</span><span>${(job.payment_status || 'unpaid').replace('_', ' ').toUpperCase()}</span></div>
        ${(job.payment_status || 'unpaid') === 'unpaid' && /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(shopUpiId.trim()) ? (() => {
          const upiUri = buildUpiPaymentUri(shopUpiId.trim(), shopPayeeName.trim() || shopName || 'PurgePrint Shop', cost, `PurgePrint Order #${token}`)
          return `<div class="line"></div><div class="center bold" style="font-size: 12px; margin-bottom: 6px;">Scan to Pay ${pricing.currency}${cost.toFixed(2)}</div><div class="center" style="font-size: 10px; word-break: break-all;">${upiUri}</div>`
        })() : ''}
        <div class="line"></div>
        <div class="center" style="font-size: 10px; margin-top: 10px;">${shopAddress || 'Thank you for printing with PurgePrint!'}</div>
        <script>window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 300); }</script>
      </body>
      </html>
    `)
    w.document.close()
  }

  // Export Daily Accounting CSV
  const handleExportCsv = () => {
    const headers = ['Timestamp', 'Token', 'Customer', 'File', 'Channel', 'Pages', 'Copies', 'Color', 'Duplex', 'Status', 'Payment', 'Amount']
    const rows = jobs.map(j => [
      j.created_at || new Date().toISOString(),
      j.token || generatePickupToken(j.id),
      (j.customer || j.user || 'Walk-in').replace(/,/g, ' '),
      j.name.replace(/,/g, ' '),
      j.channel || 'wifi',
      j.pages || 1,
      j.copies || 1,
      j.color_mode || 'bw',
      j.duplex || 'simplex',
      j.status,
      j.payment_status || 'unpaid',
      calculateJobCost(j, pricing).toFixed(2),
    ])
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `auraprint_report_${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Accept and print a local job with inline overrides
  const handleAcceptLocalJob = async (job: PrintJob) => {
    if (!hasTauriRuntime()) {
      const isPdf = job.format === 'pdf' || job.name.toLowerCase().endsWith('.pdf')
      const url = jobBlobCacheRef.current.get(job.id) || job.file_url || ''
      if (url) {
        triggerBrowserPrint(url, isPdf)
      }
      setJobs(prev =>
        prev.map(j => (j.id === job.id ? { ...j, status: 'completed', message: 'Sent to Browser Print' } : j))
      )
      return
    }
    const printer = getJobPrinter(job.color_mode)
    if (!printer) {
      alert('Please select a printer in Dual Printer Assignment first.')
      return
    }
    inFlight.current.add(job.id)
    const targetId = job.local_job_id || Number(job.id)
    try {
      await invoke('print_file', {
        jobId: targetId,
        printer,
        copiesOverride: job.copies || 1,
        duplex: job.duplex || 'simplex',
        pageRange: job.page_range || undefined,
        rotation: job.rotation || 0,
        colorOverride: job.color_mode || 'bw',
        keepFile: true,
      })
      setJobs(prev =>
        prev.map(j => (j.id === job.id ? { ...j, status: 'completed', message: `Printed on ${printer}` } : j))
      )
    } catch (e) {
      console.error('Print failed', e)
      setJobs(prev =>
        prev.map(j => (j.id === job.id ? { ...j, status: 'error', message: `Print failed: ${String(e)}` } : j))
      )
    } finally {
      inFlight.current.delete(job.id)
    }
  }

  // One-click Reprint (Jam protection)
  const handleReprintJob = async (job: PrintJob) => {
    if (!hasTauriRuntime()) {
      const isPdf = job.format === 'pdf' || job.name.toLowerCase().endsWith('.pdf')
      try {
        const url = await cacheJobBlobUrl(job)
        triggerBrowserPrint(url, isPdf)
        setJobs(prev =>
          prev.map(j => (j.id === job.id ? { ...j, file_url: url, status: 'completed', message: 'Reprinted via Browser' } : j))
        )
      } catch (err) {
        alert(err instanceof Error ? err.message : 'File is no longer available for reprint.')
      }
      return
    }
    const printer = getJobPrinter(job.color_mode)
    if (!printer) {
      alert('Please select a printer first.')
      return
    }
    const targetId = job.local_job_id || (typeof job.id === 'number' ? job.id : Number(job.id))
    if (!targetId || Number.isNaN(targetId)) {
      if (job.channel === 'cloud' && job.cloud_job_id) {
        await handleAcceptCloudJob(job)
        return
      }
      alert('Cached file no longer available for reprint.')
      return
    }
    inFlight.current.add(job.id)
    setJobs(prev =>
      prev.map(j => (j.id === job.id ? { ...j, status: 'printing', message: `Reprinting on ${printer}…` } : j))
    )
    try {
      await invoke('print_file', {
        jobId: targetId,
        printer,
        copiesOverride: job.copies || 1,
        duplex: job.duplex || 'simplex',
        pageRange: job.page_range || undefined,
        rotation: job.rotation || 0,
        colorOverride: job.color_mode || 'bw',
        keepFile: true,
      })
      setJobs(prev =>
        prev.map(j => (j.id === job.id ? { ...j, status: 'completed', message: `Reprinted on ${printer}` } : j))
      )
    } catch (e) {
      console.error('Reprint failed', e)
      setJobs(prev =>
        prev.map(j => (j.id === job.id ? { ...j, status: 'error', message: `Reprint failed: ${String(e)}` } : j))
      )
    } finally {
      inFlight.current.delete(job.id)
    }
  }

  // Accept and print a Cloud job (Download from Cloudflare R2 -> Cache Blob -> Spool to Printer -> Auto-Delete R2)
  const handleAcceptCloudJob = async (job: PrintJob) => {
    if (!job.cloud_job_id) return
    if (!hasTauriRuntime()) {
      const isPdf = job.format === 'pdf' || job.name.toLowerCase().endsWith('.pdf')
      let cachedUrl = jobBlobCacheRef.current.get(job.id) || ''
      try {
        cachedUrl = await cacheJobBlobUrl(job)
        triggerBrowserPrint(cachedUrl, isPdf)
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Unable to load document for printing')
        return
      }
      await purgeApi.updateJobStatus(job.cloud_job_id, 'printed').catch(() => {})
      invalidatePrintedHistoryCache()
      setJobs(prev =>
        prev.map(j =>
          j.id === job.id
            ? { ...j, file_url: cachedUrl, status: 'completed', message: 'Sent to Browser Print' }
            : j
        )
      )
      return
    }
    const targetPrinter = getJobPrinter(job.color_mode)
    if (!targetPrinter) {
      alert('Please select a printer in Dual Printer Assignment first.')
      return
    }

    if (inFlight.current.has(job.id)) return
    inFlight.current.add(job.id)

    // Update status locally to printing
    setJobs(prev =>
      prev.map(j => (j.id === job.id ? { ...j, status: 'printing', message: `Printing on ${targetPrinter}…` } : j))
    )

    try {
      let localJobId = job.local_job_id
      if (!localJobId) {
        // 1. Download file bytes directly from Cloudflare R2
        const uint8 = await purgeApi.downloadJobBytes(job.cloud_job_id)
        const bytes = Array.from(uint8)

        // 2. Submit to local print queue (calculates real PDF page count in Rust)
        const isPdf = job.name.toLowerCase().endsWith('.pdf') || (job.file_url && job.file_url.toLowerCase().includes('.pdf'))
        const isPng = job.name.toLowerCase().endsWith('.png') || (job.file_url && job.file_url.toLowerCase().includes('.png'))
        const contentType = isPdf ? 'application/pdf' : (isPng ? 'image/png' : 'image/jpeg')

        const metaStr = job.customer || job.user || ''
        const copiesMatch = metaStr.match(/(\d+)\s+Cop(?:y|ies)/i)
        const paperMatch = metaStr.match(/\b(A4|Legal|4x6)\b/i)
        const orientMatch = metaStr.match(/\((portrait|landscape)\)/i)

        localJobId = await invoke<number>('submit_cloud_job', {
          customer: job.customer || job.user,
          filename: job.name,
          data: bytes,
          contentType,
          copies: job.copies || (copiesMatch ? Number(copiesMatch[1]) : 1),
          colorMode: job.color_mode || 'bw',
          paperSize: paperMatch ? paperMatch[1] : undefined,
          orientation: orientMatch ? orientMatch[1].toLowerCase() : undefined,
        })
      }

      // 3. Print the document with inline overrides (duplex, pageRange, rotation, keepFile: true for jam protection)
      await invoke('print_file', {
        jobId: localJobId,
        printer: targetPrinter,
        copiesOverride: job.copies || 1,
        duplex: job.duplex || 'simplex',
        pageRange: job.page_range || undefined,
        rotation: job.rotation || 0,
        colorOverride: job.color_mode || 'bw',
        keepFile: true,
      })

      // 4. Update status in Cloudflare D1 & AUTO-DELETE file from R2
      await purgeApi.updateJobStatus(job.cloud_job_id, 'printed').catch(() => {})
      invalidatePrintedHistoryCache()

      setJobs(prev =>
        prev.map(j =>
          j.id === job.id
            ? { ...j, local_job_id: localJobId, status: 'completed', message: `Printed on ${targetPrinter}` }
            : j
        )
      )
    } catch (err: unknown) {
      console.error('Cloud print execution failed:', err)
      setJobs(prev =>
        prev.map(j => (j.id === job.id ? { ...j, status: 'error', message: `Print failed: ${String(err)}` } : j))
      )
    } finally {
      inFlight.current.delete(job.id)
    }
  }

  // Reject a job
  const handleRejectJob = async (job: PrintJob) => {
    if (job.channel === 'cloud') {
      if (job.cloud_job_id) {
        try {
          // Cloudflare D1 update + R2 auto-delete
          await purgeApi.updateJobStatus(job.cloud_job_id, 'rejected')
          invalidatePrintedHistoryCache()
        } catch (e) {
          console.warn('Reject error:', e)
        }
      }
      setJobs(prev => prev.map(j => (j.id === job.id ? { ...j, status: 'canceled', message: 'Rejected' } : j)))
    } else {
      invoke('cancel_job', { jobId: Number(job.id) }).catch(e => console.error('Cancel failed', e))
    }
  }

  const handleCheckForUpdates = async () => {
    setUpdateStatus('checking')
    setUpdateError('')
    try {
      const res = await fetch('https://api.github.com/repos/sayasurya/AURA-PRINT/releases?per_page=10', {
        headers: { Accept: 'application/vnd.github+json' },
      })
      if (!res.ok) throw new Error(`GitHub API error (${res.status})`)
      const releases = (await res.json()) as Array<{
        tag_name?: string
        name?: string
        published_at?: string
        html_url?: string
        draft?: boolean
        assets?: Array<{ name: string; browser_download_url: string }>
      }>
      const published = (Array.isArray(releases) ? releases : []).filter(r => !r.draft)

      if (published.length === 0) {
        const tagRes = await fetch('https://api.github.com/repos/sayasurya/AURA-PRINT/tags')
        if (!tagRes.ok) throw new Error('Could not check releases')
        const tags = (await tagRes.json()) as Array<{ name: string }>
        if (!tags || tags.length === 0) {
          setLatestRelease({ tag: `v${APP_VERSION}`, url: 'https://github.com/sayasurya/AURA-PRINT/releases' })
          setReleaseHistory([])
          setUpdateStatus('up-to-date')
          return
        }
        const latestTag = tags[0].name
        const cleanLatest = latestTag.replace(/^v/i, '')
        setLatestRelease({ tag: latestTag, url: 'https://github.com/sayasurya/AURA-PRINT/releases' })
        setReleaseHistory(tags.slice(0, 8).map(t => ({ tag: t.name, url: `https://github.com/sayasurya/AURA-PRINT/releases/tag/${encodeURIComponent(t.name)}` })))
        setUpdateStatus(cleanLatest !== APP_VERSION ? 'available' : 'up-to-date')
        return
      }

      const mapped = published.map(r => {
        const assets = Array.isArray(r.assets) ? r.assets : []
        const winAsset = assets.find(a => /\.(exe|msi)$/i.test(a.name))
        const macAsset = assets.find(a => /\.(dmg|app\.tar\.gz)$/i.test(a.name))
        return {
          tag: String(r.tag_name || `v${APP_VERSION}`),
          name: r.name ? String(r.name) : undefined,
          publishedAt: r.published_at ? new Date(r.published_at).toLocaleDateString() : undefined,
          url: String(r.html_url || 'https://github.com/sayasurya/AURA-PRINT/releases'),
          windowsUrl: winAsset?.browser_download_url,
          macUrl: macAsset?.browser_download_url,
        }
      })

      const latest = mapped[0]
      setLatestRelease({ tag: latest.tag, url: latest.url, name: latest.name })
      setReleaseHistory(mapped)

      const cleanLatest = latest.tag.replace(/^v/i, '')
      const parseVer = (v: string) => v.split('.').map(n => parseInt(n, 10) || 0)
      const [lMaj, lMin, lPat] = parseVer(cleanLatest)
      const [cMaj, cMin, cPat] = parseVer(APP_VERSION)
      const isNewer = lMaj > cMaj || (lMaj === cMaj && lMin > cMin) || (lMaj === cMaj && lMin === cMin && lPat > cPat)

      setUpdateStatus(isNewer ? 'available' : 'up-to-date')
    } catch (err: unknown) {
      setUpdateStatus('error')
      setUpdateError(err instanceof Error ? err.message : 'Failed to check updates')
    }
  }

  // Reject all pending jobs and immediately clean up Cloudflare R2 files
  const handleRejectAllPending = async () => {
    const pendingList = pendingJobs
    if (pendingList.length === 0 || isRejectingAll) return
    setIsRejectingAll(true)
    try {
      const cloudJobs = pendingList.filter(j => j.channel === 'cloud' && j.cloud_job_id)
      if (cloudJobs.length > 0) {
        await purgeApi.rejectAllPending(shopId)
        invalidatePrintedHistoryCache()
      }

      const localJobs = pendingList.filter(j => j.channel !== 'cloud')
      for (const lj of localJobs) {
        await invoke('cancel_job', { jobId: Number(lj.id) }).catch(() => {})
      }

      const rejectedIds = new Set(pendingList.map(j => j.id))
      setJobs(prev =>
        prev.map(j => (rejectedIds.has(j.id) ? { ...j, status: 'canceled', message: 'Rejected (Bulk)' } : j))
      )
    } catch (err) {
      console.error('Reject All error:', err)
    } finally {
      setIsRejectingAll(false)
    }
  }

  const selectRelayHost = async (chosen: string) => {
    if (isSavingRelay) return
    setIsSavingRelay(true)
    setRelayResult(null)
    try {
      const next = await invoke<RelayStatus>('set_relay_host', { host: chosen })
      setRelayStatus(next)
      setRelayHost(next.host)
      setRelayWarning(next.warning)
      setRelayResult({
        ok: true,
        message: chosen ? `Relay forwarding enabled to ${chosen}` : 'Relay forwarding disabled.',
      })
    } catch (err: unknown) {
      setRelayResult({ ok: false, message: String(err) })
    } finally {
      setIsSavingRelay(false)
    }
  }

  const usablePrinters = availablePrinters.filter(p => !p.isSelf)
  const todayDateKey = toLocalDateKey(new Date().toISOString())
  const isViewingTodayOrUnfiltered = !queueDate || queueDate === todayDateKey

  const dateFilteredJobs = jobs.filter(j => {
    if (isViewingTodayOrUnfiltered && isPendingOrActiveStatus(j.status)) {
      return true
    }
    if (!queueDate) return true
    return toLocalDateKey(j.created_at || new Date().toISOString()) === queueDate
  })

  const pendingJobs = dateFilteredJobs.filter(j => isPendingOrActiveStatus(j.status))
  const pendingCloudJobs = pendingJobs.filter(j => j.channel === 'cloud')
  const pendingLocalJobs = pendingJobs.filter(j => j.channel !== 'cloud')

  useEffect(() => {
    const pendingCount = pendingJobs.length
    document.title =
      pendingCount > 0
        ? `PurgePrint · Queue (${pendingCount})`
        : 'PurgePrint — Instant QR Printing'
  }, [pendingJobs.length])

  const filteredJobs = dateFilteredJobs.filter(j => {
    if (queueFilter === 'cloud' && j.channel !== 'cloud') return false
    if (queueFilter === 'wifi' && j.channel === 'cloud') return false
    if (queueFilter === 'completed' && j.status !== 'completed') return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      const token = (j.token || generatePickupToken(j.id)).toLowerCase()
      const cust = (j.customer || j.user || '').toLowerCase()
      const fname = (j.name || '').toLowerCase()
      if (!token.includes(q) && !cust.includes(q) && !fname.includes(q)) return false
    }
    return true
  })

  const dailyCashStats = useMemo(() => {
    let total = 0
    let cash = 0
    let upi = 0
    let unpaid = 0
    let completedCount = 0
    for (const j of jobs) {
      if (j.status === 'canceled') continue
      const cost = calculateJobCost(j, pricing)
      if (j.status === 'completed') completedCount++
      total += cost
      if (j.payment_status === 'paid_cash') cash += cost
      else if (j.payment_status === 'paid_upi') upi += cost
      else if (j.payment_status !== 'khata') unpaid += cost
    }
    return { total, cash, upi, unpaid, completedCount }
  }, [jobs, pricing])

  const handleOpenSettings = () => {
    if (isStaffSession) return
    if (ownerPin && isStaffLocked) {
      setPinInput('')
      setPinError('')
      setShowPinPrompt(true)
      return
    }
    setShowSettings(true)
  }

  const handleUnlockWithPin = async (e: React.FormEvent) => {
    e.preventDefault()
    const raw = pinInput.trim()
    const hashed = await hashOwnerPin(raw)
    if (hashed === ownerPin || raw === ownerPin) {
      setIsStaffLocked(false)
      setShowPinPrompt(false)
      setShowSettings(true)
    } else {
      setPinError('Incorrect Owner PIN')
    }
  }

  const wirelessIppUrl = `ipp://${activeIp}:${activePort}/ipp/print`

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center">
        <LogoLoader
          size={160}
          label="Loading PurgePrint…"
          labelClassName="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
        />
      </div>
    )
  }

  if (!authSession) {
    return (
      <ShopLoginView
        authError={authError}
        authBusy={authBusy}
        onGoogleLogin={handleGoogleLogin}
        onTokenLogin={async token => {
          setShopToken(token)
          window.location.reload()
        }}
      />
    )
  }

  if (needsShopSetup) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-4">
        <form
          onSubmit={handleOnboardingSubmit}
          className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight">Register Your Print Shop</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Signed in as <span className="font-medium text-foreground">{authSession.user?.email}</span>
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={handleSignOut} className="text-xs gap-1">
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </Button>
          </div>

          {onboardingError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
              {onboardingError}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold block mb-1">Shop Name</label>
              <Input
                value={shopName}
                onChange={e => setShopName(e.target.value)}
                placeholder="e.g. Sri Sai Xerox & Prints"
                required
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Unique Shop ID</label>
              <Input
                value={shopId}
                onChange={e => setShopId(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
                placeholder="e.g. sri_sai_01"
                required
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                3–40 chars (lowercase letters, numbers, underscores). Permanently bound to your Google email.
              </p>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Owner / Counter Name</label>
              <Input
                value={ownerName}
                onChange={e => setOwnerName(e.target.value)}
                placeholder="e.g. Surya"
              />
            </div>
          </div>

          <Button type="submit" disabled={isSavingShop} className="w-full h-11 font-semibold">
            {isSavingShop ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving Shop…
              </>
            ) : (
              'Create Shop & Open Dashboard'
            )}
          </Button>
        </form>
      </div>
    )
  }



  return (
    <>
    <div id="app-main-ui" className={`${activePanel === 'queue' ? 'h-screen overflow-hidden' : 'min-h-screen'} bg-background text-foreground flex flex-col font-sans transition-colors duration-200`}>
      {/* Floating Pill Header */}
      <header className="sticky top-2.5 z-30 mx-auto w-[calc(100%-1rem)] sm:w-[calc(100%-1.5rem)] max-w-[1440px] rounded-2xl sm:rounded-full border border-border/80 bg-[#F5F0E6]/80 dark:bg-[#21252B]/80 backdrop-blur-sm shadow-lg px-3 sm:px-6 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-center sm:justify-between gap-2.5">
        <div className="flex items-center justify-center sm:justify-start gap-2.5 sm:gap-3 w-full sm:w-auto">
          <div className={`w-9 h-9 rounded-xl shadow-sm border p-1.5 flex items-center justify-center shrink-0 transition-colors ${theme === 'dark' ? 'bg-[#222831] border-[#3A4049] text-[#EFE8DD]' : 'bg-white border-[#E4DCCE] text-[#303841]'}`}>
            <PurgePrintMark className="w-full h-full" />
          </div>
          <div className="flex flex-col items-center sm:items-start min-w-0">
            <div className="flex items-center justify-center sm:justify-start gap-2.5">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                Purge<span className="text-[#FF5722]">Print</span>
              </h1>
            </div>
            {shopName ? (
              <div className="text-xs font-medium text-muted-foreground truncate max-w-[340px] text-center sm:text-left">
                {shopName} {ownerName ? <span className="text-muted-foreground/75">({ownerName})</span> : null}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowShopModal(true)}
                className="text-xs font-semibold text-amber-500 hover:text-amber-400 flex items-center gap-1 mt-0.5 animate-pulse text-left"
              >
                ⚠️ Click here to set your Shop Name &amp; Shop ID
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-1 sm:gap-1.5 w-full sm:w-auto">
          <Button
            variant={isSpoolerPaused ? 'destructive' : 'outline'}
            size="sm"
            onClick={() => setIsSpoolerPaused(p => !p)}
            title={isSpoolerPaused ? 'Resume Auto-Print Spooler' : 'Pause Auto-Print Spooler'}
            className="h-9 text-xs gap-1.5 font-semibold shadow-sm"
          >
            {isSpoolerPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{isSpoolerPaused ? 'Paused' : 'Active'}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setChimeMuted(m => !m)}
            title={chimeMuted ? 'Unmute Job Chime' : 'Mute Job Chime'}
            className="h-9 w-9"
          >
            {chimeMuted ? <VolumeX className="w-4 h-4 text-muted-foreground" /> : <Volume2 className="w-4 h-4 text-brand-teal" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={refreshAll}
            disabled={isRefreshing}
            title="Refresh printers"
            aria-label="Refresh printers"
            className="h-9 w-9"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>
          <Button variant="ghost" size="icon" onClick={toggleTheme} className="h-9 w-9" title="Toggle Theme">
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHelpModal(true)}
            className="gap-1.5 h-9 font-medium shadow-sm"
            title="Help & Support"
          >
            <HelpCircle className="w-4 h-4 text-sky-500" />
            <span className="hidden sm:inline">Help</span>
          </Button>

          {/* Notification Bell & History */}
          <div className="relative">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setShowNoticeHistory(v => !v)}
              className="h-9 w-9 relative shadow-sm border-border hover:border-[#FF5722]/50"
              title="Notification History"
            >
              <Bell className={`w-4 h-4 ${adminNotice && adminNotice.id !== dismissedNoticeId ? 'text-[#FF5722]' : 'text-muted-foreground'}`} />
              {adminNotice && adminNotice.id !== dismissedNoticeId && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF5722] animate-pulse" />
              )}
            </Button>
            {showNoticeHistory && (
              <div className="absolute right-0 mt-2 w-96 rounded-xl bg-card border border-border shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <Bell className="w-3.5 h-3.5 text-[#FF5722]" /> Notification History
                  </span>
                  <div className="flex items-center gap-2">
                    {noticeHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setNoticeHistory([])
                          localStorage.removeItem('purgeprint_notice_history')
                          if (adminNotice) {
                            setDismissedNoticeId(adminNotice.id)
                            localStorage.setItem('purgeprint_dismissed_notice_id', String(adminNotice.id))
                          }
                        }}
                        className="text-[11px] font-medium text-red-500 hover:text-red-600 dark:hover:text-red-400"
                      >
                        Clear All
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowNoticeHistory(false)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="max-h-96 overflow-y-auto divide-y divide-border">
                  {noticeHistory.length === 0 ? (
                    <div className="p-6 text-center text-xs text-muted-foreground">No notifications yet.</div>
                  ) : (
                    noticeHistory.map(n => (
                      <div key={n.id} className="p-3.5 text-xs space-y-1.5 hover:bg-muted/40">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-[#FF5722]/15 text-[#FF5722] text-[10px] font-bold">
                            {n.target_shop_id ? 'SHOP NOTICE' : 'BROADCAST'}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {n.created_at ? new Date(n.created_at).toLocaleString() : 'Just now'}
                          </span>
                        </div>
                        <p className="text-foreground leading-relaxed">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {isStaffSession ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                Staff: {authSession?.user?.name || 'Counter'}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                className="gap-1.5 h-9 font-medium shadow-sm"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={handleOpenSettings}
              className="gap-1.5 h-9 font-medium shadow-sm"
            >
              {ownerPin && isStaffLocked ? <Lock className="w-3.5 h-3.5 text-amber-500" /> : <Settings className="w-4 h-4 text-primary" />}
              <span>Settings</span>
            </Button>
          )}
        </div>
      </header>

      {/* Floating Admin Notice Banner */}
      {adminNotice && adminNotice.id !== dismissedNoticeId && (
        <div className="fixed top-16 right-4 z-40 w-80 sm:w-96 rounded-xl bg-card/95 backdrop-blur-md border border-[#FF5722]/40 shadow-xl p-3.5 flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#FF5722]/15 border border-[#FF5722]/30 flex items-center justify-center shrink-0 mt-0.5">
            <Bell className="w-4 h-4 text-[#FF5722]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="px-1.5 py-0.5 rounded bg-[#FF5722] text-white text-[10px] font-bold tracking-wide">
                {adminNotice.target_shop_id ? 'SHOP NOTICE' : 'PLATFORM NOTICE'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setDismissedNoticeId(adminNotice.id)
                  localStorage.setItem('purgeprint_dismissed_notice_id', String(adminNotice.id))
                }}
                className="text-muted-foreground hover:text-foreground"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs font-medium text-foreground leading-relaxed">{adminNotice.message}</p>
          </div>
        </div>
      )}

      {/* WORKSPACE CONTAINER */}
      <div className="flex-1 flex min-h-0 relative z-10">
        <main className="flex-1 min-w-0 min-h-0 flex flex-col">
          <div className={`flex-1 min-h-0 w-full mx-auto px-4 sm:px-6 pt-5 pb-2 flex flex-col gap-4 max-w-[1600px] ${activePanel === 'queue' ? 'overflow-hidden' : ''}`}>
            {/* PANEL 1: PRINT QUEUE (DEFAULT FOCUSED VIEW) */}
            {activePanel === 'queue' && (
              <section
                className={`flex-1 min-h-0 flex flex-col gap-4 rounded-2xl transition-colors ${isDraggingFile ? 'ring-2 ring-[#FF5722] bg-[#FF5722]/5 p-2' : ''}`}
                onDragOver={e => {
                  e.preventDefault()
                  setIsDraggingFile(true)
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={e => {
                  e.preventDefault()
                  setIsDraggingFile(false)
                  handleWalkInFiles(e.dataTransfer.files)
                }}
              >
                {/* Simple Top Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Print Queue</h2>
                    <p className="text-xs text-muted-foreground">
                      Review customer files, adjust copies if needed, and click Accept &amp; Print.
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap whitespace-nowrap w-full sm:w-auto pb-0.5 sm:pb-0">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 rounded-xl border border-border bg-card hover:bg-muted/60 text-[11px] sm:text-xs font-semibold transition-colors shadow-sm shrink-0">
                      <UploadCloud className="w-4 h-4 text-[#FF5722]" />
                      <span>Add Walk-In File</span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={e => {
                          handleWalkInFiles(e.target.files)
                          e.target.value = ''
                        }}
                      />
                    </label>

                    <label className="relative inline-flex items-center gap-1.5 sm:gap-2 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl border border-border bg-card text-[11px] sm:text-xs font-semibold text-foreground shadow-sm cursor-pointer hover:bg-muted/60 shrink-0">
                      <span className="font-mono">{queueDate ? queueDate.split('-').reverse().join('/') : 'dd/mm/yyyy'}</span>
                      <input
                        type="date"
                        value={queueDate}
                        onChange={e => setQueueDate(e.target.value)}
                        title="Filter queue by date (dd/mm/yyyy)"
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      />
                    </label>

                    {pendingJobs.length > 0 && (
                      <Button
                        size="sm"
                        onClick={handleRejectAllPending}
                        disabled={isRejectingAll}
                        className="h-8 sm:h-9 px-2.5 sm:px-3.5 text-[11px] sm:text-xs bg-red-600 hover:bg-red-700 text-white font-semibold gap-1 sm:gap-1.5 shadow-sm rounded-xl shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                        {isRejectingAll ? 'Clearing…' : `Reject All (${pendingJobs.length})`}
                      </Button>
                    )}

                    {jobs.length > 0 && (
                      <div className="relative shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setShowQueueActionsMenu(prev => !prev)}
                          title="More queue actions"
                          aria-label="More queue actions"
                          className="h-8 sm:h-9 w-8 sm:w-9 p-0 rounded-xl border-border/80 bg-card hover:bg-muted/60"
                        >
                          <MoreVertical className="w-4 h-4 text-foreground" />
                        </Button>
                        {showQueueActionsMenu && (
                          <>
                            <div
                              className="fixed inset-0 z-40"
                              onClick={() => setShowQueueActionsMenu(false)}
                            />
                            <div className="absolute right-0 mt-1.5 w-44 rounded-xl border border-border bg-card shadow-lg py-1 z-50">
                              <button
                                type="button"
                                onClick={() => {
                                  setShowQueueActionsMenu(false)
                                  setDeleteAllConfirmText('')
                                  setShowDeleteAllModal(true)
                                }}
                                className="w-full px-3 py-2 text-left text-xs font-semibold text-red-500 hover:bg-red-500/10 flex items-center gap-2 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Delete All</span>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Search + Filter Chips */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="Search by Token #, Customer Name, or File…"
                      className="pl-9 h-9 text-xs bg-card rounded-xl"
                    />
                  </div>

                  <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border text-xs overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setQueueFilter('all')}
                      className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                        queueFilter === 'all' ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      All ({dateFilteredJobs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setQueueFilter('cloud')}
                      className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-colors ${
                        queueFilter === 'cloud' ? 'bg-[#FF5722] text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      Cloud ({dateFilteredJobs.filter(j => j.channel === 'cloud').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setQueueFilter('wifi')}
                      className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-colors ${
                        queueFilter === 'wifi' ? 'bg-sky-600 text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Wifi className="w-3.5 h-3.5" />
                      Local ({dateFilteredJobs.filter(j => j.channel !== 'cloud').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setQueueFilter('completed')}
                      className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-colors ${
                        queueFilter === 'completed' ? 'bg-emerald-600 text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Printed ({dateFilteredJobs.filter(j => j.status === 'completed').length})
                    </button>
                  </div>
                </div>

                {cloudApiError && (
                  <div className="text-xs text-red-500 font-semibold flex items-center gap-2 bg-red-500/10 px-3 py-2 rounded-xl border border-red-500/20">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{cloudApiError}</span>
                  </div>
                )}

                {filteredJobs.length === 0 ? (
                  <div className="bg-card/50 border border-border border-dashed rounded-2xl p-12 flex flex-col items-center justify-center text-muted-foreground text-center gap-2.5">
                    <FileText className="w-10 h-10 opacity-30" />
                    <p className="text-sm font-semibold text-foreground">No print jobs waiting</p>
                    <p className="text-xs max-w-sm">
                      Customer QR uploads, Wi-Fi prints, or dragged USB files will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 flex flex-col rounded-3xl border border-slate-200/80 dark:border-slate-700/80 bg-card/40 overflow-hidden">
                    <div className="flex-1 min-h-0 overflow-y-auto p-4 queue-scroll">
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                      {filteredJobs.map(job => {
                        const pickupToken = job.token || generatePickupToken(job.id)
                        const jobCost = calculateJobCost(job, pricing)
                        const isImage =
                          /^(png|jpe?g|webp|gif|bmp)$/i.test(job.format || '') ||
                          /\.(png|jpe?g|webp|gif|bmp)$/i.test(job.name || '')
                        const thumbUrl =
                          job.thumbnail_data ||
                          jobThumbs[job.id] ||
                          jobBlobCacheRef.current.get(job.id) ||
                          (job.file_url && (job.file_url.startsWith('blob:') || job.file_url.startsWith('data:'))
                            ? job.file_url
                            : '')
                        const isThumbLoading = !thumbUrl && Boolean(thumbLoadingIds[job.id])
                        const customerLabel = (job.customer || job.user || 'Walk-in').trim() || 'Walk-in'
                        const cleanFileName = (job.name || '').replace(/\s*\[[^\]]*\]/g, '').trim() || job.name

                        const statusColors: Record<JobStatus, string> = {
                          pending: 'bg-amber-500/90 text-slate-950 font-semibold border border-amber-400/50',
                          printing: 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/30',
                          completed: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30',
                          error: 'bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/30',
                          canceled: 'bg-slate-200/80 text-slate-600 dark:bg-muted dark:text-muted-foreground border border-border/50',
                        }
                        const statusText: Record<JobStatus, string> = {
                          pending: 'Pending',
                          printing: 'Printing…',
                          completed: 'Printed',
                          error: 'Failed',
                          canceled: 'Rejected',
                        }

                        return (
                          <div
                            key={job.id}
                            className="group rounded-3xl border border-slate-200/80 dark:border-border/80 bg-white dark:bg-card hover:shadow-md hover:border-slate-300 dark:hover:border-border transition-all p-2.5 flex flex-col justify-between gap-2 min-w-0 overflow-hidden"
                          >
                            {/* 1. Compact Preview Box */}
                            <button
                              type="button"
                              onClick={() => setPreviewJob(job)}
                              title="Click to preview full file"
                              className="relative h-28 w-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-[#0F1318] border border-slate-200/60 dark:border-border/60 flex flex-col items-center justify-center transition-transform active:scale-[0.99] group/thumb shrink-0"
                            >
                              {job.thumbnail_data ? (
                                <img
                                  src={job.thumbnail_data}
                                  alt={cleanFileName}
                                  decoding="async"
                                  loading="eager"
                                  className="w-full h-full object-contain bg-black/5"
                                />
                              ) : isImage && thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={cleanFileName}
                                  decoding="async"
                                  loading="eager"
                                  className="w-full h-full object-contain bg-black/5"
                                />
                              ) : thumbUrl ? (
                                <iframe
                                  src={`${thumbUrl}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
                                  title={cleanFileName}
                                  className="w-full h-full border-0 pointer-events-none bg-white"
                                />
                              ) : isThumbLoading ? (
                                <div className="w-full h-full animate-pulse bg-slate-200/70 dark:bg-white/10" />
                              ) : (
                                <div className="flex flex-col items-center justify-center gap-1 p-2 text-center">
                                  <span className="text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/90 dark:bg-background/90 text-slate-500 dark:text-muted-foreground border border-slate-200/70 dark:border-border/60">
                                    {(job.format || 'PDF').slice(0, 4)}
                                  </span>
                                  <FileText className="w-7 h-7 text-slate-400 dark:text-muted-foreground/70" />
                                  <span className="text-[10px] font-medium text-slate-500 dark:text-muted-foreground">
                                    {job.pages || 1} {Number(job.pages || 1) === 1 ? 'page' : 'pages'}
                                  </span>
                                </div>
                              )}
                              <span className="absolute top-1.5 left-1.5 text-[10px] font-semibold font-mono px-2 py-0.5 rounded-full backdrop-blur-md bg-black/75 text-white border border-white/15 shadow-sm">
                                #{pickupToken}
                              </span>
                              <span className="absolute top-1.5 right-1.5 text-[10px] font-semibold font-mono px-2 py-0.5 rounded-full backdrop-blur-md bg-black/75 text-white border border-white/15 shadow-sm">
                                {pricing.currency}{jobCost.toFixed(0)}
                              </span>
                              <span className={`absolute bottom-1.5 right-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full backdrop-blur-md shadow-sm ${statusColors[job.status]}`}>
                                {statusText[job.status]}
                              </span>
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 transition-opacity flex items-center justify-center">
                                <span className="inline-flex items-center gap-1 bg-white/95 dark:bg-background/95 text-[#21252B] dark:text-foreground text-[11px] font-semibold px-2.5 py-1 rounded-full shadow">
                                  <Eye className="w-3 h-3" /> Full Preview
                                </span>
                              </div>
                            </button>

                            {/* 2. Typography Block */}
                            <div className="min-w-0 px-0.5">
                              <div
                                className="text-[13px] font-semibold text-[#21252B] dark:text-foreground leading-tight truncate"
                                title={customerLabel}
                              >
                                {customerLabel}
                              </div>
                              <div
                                className="text-[11px] text-slate-500 dark:text-slate-400 leading-none mt-1 truncate"
                                title={cleanFileName}
                              >
                                {cleanFileName} · {job.pages || 1} pg
                              </div>
                            </div>

                            {/* 3. Inline Print Controls */}
                            {job.status === 'pending' && (
                              <div className="flex items-center gap-1 min-w-0">
                                <div className="h-7 rounded-full border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/50 text-[11px] font-semibold inline-flex items-center px-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => updateJobField(job.id, { copies: Math.max(1, (job.copies || 1) - 1) })}
                                    className="p-0.5 hover:bg-white dark:hover:bg-background rounded-full"
                                    aria-label="Decrease copies"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="font-mono px-1.5 min-w-[1.1rem] text-center">{job.copies || 1}</span>
                                  <button
                                    type="button"
                                    onClick={() => updateJobField(job.id, { copies: Math.min(99, (job.copies || 1) + 1) })}
                                    className="p-0.5 hover:bg-white dark:hover:bg-background rounded-full"
                                    aria-label="Increase copies"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => updateJobField(job.id, { color_mode: job.color_mode === 'color' ? 'bw' : 'color' })}
                                  className={`h-7 px-2 rounded-full text-[11px] font-medium border transition-colors shrink-0 ${
                                    job.color_mode === 'color'
                                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30'
                                      : 'bg-slate-50 dark:bg-muted/50 text-[#21252B] dark:text-foreground border-slate-200 dark:border-border hover:bg-slate-100 dark:hover:bg-muted'
                                  }`}
                                >
                                  {job.color_mode === 'color' ? 'Color' : 'B&W'}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    updateJobField(job.id, {
                                      duplex: job.duplex === 'duplexlong' ? 'simplex' : 'duplexlong',
                                    })
                                  }
                                  className={`h-7 px-2 rounded-full text-[11px] font-medium border transition-colors truncate min-w-0 ${
                                    job.duplex === 'duplexlong' || job.duplex === 'duplexshort'
                                      ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30'
                                      : 'bg-slate-50 dark:bg-muted/50 text-[#21252B] dark:text-foreground border-slate-200 dark:border-border hover:bg-slate-100 dark:hover:bg-muted'
                                  }`}
                                >
                                  {job.duplex === 'duplexlong' || job.duplex === 'duplexshort' ? '2-Sided' : '1-Sided'}
                                </button>
                              </div>
                            )}

                            {/* 4. Two-Tier Action Footer */}
                            <div className="flex flex-col gap-1.5 mt-auto">
                              {/* Utility Micro-Bar */}
                              <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-100 dark:border-border/50">
                                <button
                                  type="button"
                                  onClick={() => setPreviewJob(job)}
                                  title="Customize & Preview"
                                  className="h-7 rounded-full text-[10px] font-medium bg-slate-50 hover:bg-slate-100 dark:bg-muted/50 dark:hover:bg-muted text-slate-700 dark:text-foreground flex items-center justify-center gap-1 min-w-0 px-1.5"
                                >
                                  <SlidersHorizontal className="w-3 h-3 shrink-0" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setUpiQrModalJob(job)}
                                  title="Show UPI QR"
                                  className="h-7 rounded-full text-[10px] font-medium bg-[#FF5722]/10 hover:bg-[#FF5722]/20 text-[#FF5722] flex items-center justify-center gap-1 min-w-0 px-1.5"
                                >
                                  <QrCode className="w-3 h-3 shrink-0" />
                                  <span>UPI</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handlePrintReceipt(job)}
                                  title="Receipt"
                                  className="h-7 rounded-full text-[10px] font-medium bg-slate-50 hover:bg-slate-100 dark:bg-muted/50 dark:hover:bg-muted text-slate-700 dark:text-foreground flex items-center justify-center gap-1 min-w-0 px-1.5"
                                >
                                  <Receipt className="w-3 h-3 shrink-0" />
                                  <span>Bill</span>
                                </button>
                              </div>

                              {/* Primary Decision Row */}
                              {job.status === 'pending' && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleRejectJob(job)}
                                    className="h-8 px-2.5 rounded-full text-[11px] font-semibold text-red-600 bg-red-50 hover:bg-red-100 dark:bg-red-500/10 dark:hover:bg-red-500/20 dark:text-red-400 border border-red-200/70 dark:border-red-500/30 shrink-0 inline-flex items-center justify-center gap-1"
                                  >
                                    <X className="w-3 h-3" />
                                    <span>Reject</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      job.channel === 'cloud'
                                        ? handleAcceptCloudJob(job)
                                        : handleAcceptLocalJob(job)
                                    }
                                    className="flex-1 h-8 px-3 rounded-full text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-1 whitespace-nowrap min-w-0"
                                  >
                                    <Check className="w-3 h-3 shrink-0" />
                                    <span className="truncate">Accept &amp; Print</span>
                                  </button>
                                </div>
                              )}

                              {(job.status === 'completed' || job.status === 'error') && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleReprintJob(job)}
                                    className="flex-1 h-8 px-3 rounded-full text-[11px] font-semibold border border-brand-teal/40 text-brand-teal hover:bg-brand-teal/10 flex items-center justify-center gap-1 whitespace-nowrap"
                                  >
                                    <RefreshCw className="w-3 h-3 shrink-0" />
                                    <span>Reprint</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )
                      })}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* PANEL 2: COUNTER & PRINTERS (2-COLUMN SIDE-BY-SIDE) */}
            {activePanel === 'qr' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start pb-28">
                {/* Left Column: Counter & Cloud Intake */}
                <section className="flex flex-col gap-5 min-w-0">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Customer Upload QR &amp; Standee</h2>
                    <p className="text-xs text-muted-foreground">
                      Customers scan this permanent QR code from their phone to send PDFs or ID card photos to your counter.
                    </p>
                  </div>

                  <div className="bg-card border border-border/80 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row items-center gap-6">
                    <div
                      className="p-3 bg-white rounded-2xl shadow-md border border-slate-200 cursor-pointer shrink-0"
                      onClick={() => {
                        setModalQrTab('cloud')
                        setShowQrModal(true)
                      }}
                      title="Click to enlarge QR"
                    >
                      <QRCodeSVG
                        id="permanent-counter-qr"
                        value={permanentCustomerUrl}
                        size={160}
                        level="M"
                        includeMargin={false}
                      />
                    </div>

                    <div className="flex flex-col gap-4 flex-1 w-full min-w-0">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <h3 className="font-bold text-base text-foreground">{shopName || 'Your Print Shop'}</h3>
                          <span className="text-xs font-mono text-muted-foreground">Shop ID: {shopId || 'Not configured'}</span>
                        </div>
                        {!shopLocked && (
                          <Button variant="outline" size="sm" onClick={() => setShowShopModal(true)} className="text-xs h-8 rounded-xl">
                            Set Shop ID
                          </Button>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-muted-foreground">Direct Upload Link</label>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs bg-muted/50 border border-border px-3 py-2 rounded-xl select-all truncate flex-1">
                            {permanentCustomerUrl}
                          </span>
                          <Button variant="outline" size="sm" onClick={handleCopyLink} className="h-9 px-3 text-xs gap-1.5 shrink-0 rounded-xl">
                            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                          </Button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          onClick={handlePrintPermanentQrCard}
                          className="bg-[#FF5722] hover:bg-[#E64A19] text-white font-semibold text-xs h-9 gap-1.5 rounded-xl"
                        >
                          <Printer className="w-4 h-4" /> Print Counter Standee
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => window.open(permanentCustomerUrl, '_blank')}
                          className="text-xs h-9 gap-1.5 rounded-xl"
                        >
                          <ExternalLink className="w-4 h-4" /> Open Customer Page
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Auto-Print Incoming Cloud Orders Card */}
                  <div className="bg-card border border-border/80 rounded-3xl p-5 shadow-sm flex items-center justify-between gap-4">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-sm font-bold text-foreground">Auto-Print Incoming Cloud Orders</span>
                      <span className="text-xs text-muted-foreground">
                        Automatically print incoming customer QR uploads without clicking Accept
                      </span>
                    </div>
                    <Switch checked={autoPrintCloud} onCheckedChange={setAutoPrintCloud} />
                  </div>
                </section>

                {/* Right Column: Printers & Local Wi-Fi */}
                <section className="flex flex-col gap-5 min-w-0">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Printers &amp; Local Wi-Fi</h2>
                    <p className="text-xs text-muted-foreground">
                      Choose which physical printers handle Black &amp; White vs. Color jobs, and share printers over local Wi-Fi.
                    </p>
                  </div>

                  {/* Dual Printer Assignment */}
                  <div className="bg-card border border-border/80 rounded-3xl p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-muted/40 border border-border/80 rounded-2xl flex flex-col gap-2">
                      <span className="text-xs font-bold text-foreground">Black &amp; White Printer</span>
                      <span className="text-[11px] text-muted-foreground">Used for standard documents &amp; Xerox</span>
                      <select
                        value={selectedBwPrinter}
                        onChange={e => setSelectedBwPrinter(e.target.value)}
                        className="w-full text-sm font-medium bg-background border border-border rounded-xl p-2.5 outline-none text-foreground cursor-pointer"
                      >
                        {usablePrinters.length === 0 && <option value="">No printers found</option>}
                        {usablePrinters.map(p => (
                          <option key={p.name} value={p.name}>
                            {p.name} {p.online ? '(Online)' : '(Offline)'}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="p-4 bg-muted/40 border border-border/80 rounded-2xl flex flex-col gap-2">
                      <span className="text-xs font-bold text-foreground">Color Printer</span>
                      <span className="text-[11px] text-muted-foreground">Used for color photos, cards &amp; forms</span>
                      <select
                        value={selectedColorPrinter}
                        onChange={e => setSelectedColorPrinter(e.target.value)}
                        className="w-full text-sm font-medium bg-background border border-border rounded-xl p-2.5 outline-none text-foreground cursor-pointer"
                      >
                        <option value="">Same as B&amp;W Printer</option>
                        {usablePrinters.map(p => (
                          <option key={p.name} value={p.name}>
                            {p.name} {p.online ? '(Online)' : '(Offline)'}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Local Wi-Fi & Windows LAN Bridge */}
                  <div className="bg-card border border-border/80 rounded-3xl p-5 shadow-sm flex flex-col gap-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                          <Wifi className="w-4 h-4 text-sky-500" /> Local Wi-Fi &amp; Windows LAN Bridge
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Print directly from phones or other Windows PCs on the same router without internet.
                        </p>
                      </div>
                      <Button size="sm" variant="outline" onClick={handlePrintLocalQrCard} className="gap-1.5 text-xs h-8 rounded-xl">
                        <Printer className="w-3.5 h-3.5" /> Print Wi-Fi Standee
                      </Button>
                    </div>

                    <div className="flex flex-col gap-2">
                      <HostOption
                        title="This PC (Share local printer over Wi-Fi / LAN)"
                        subtitle={`Broadcasting as '${deviceName || 'PurgePrint'}' at ${wirelessIppUrl}`}
                        selected={!relayStatus.forwarding}
                        disabled={isSavingRelay}
                        onSelect={() => selectRelayHost('')}
                      />
                      {discoveredHosts.map(h => (
                        <HostOption
                          key={h.host}
                          title={`Send to ${h.name}`}
                          subtitle={`Windows LAN PC · ${h.ip}:${h.port}`}
                          address={h.ip}
                          selected={relayStatus.forwarding && relayStatus.host === h.host}
                          disabled={isSavingRelay}
                          onSelect={() => selectRelayHost(h.host)}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <Input
                        value={relayHost}
                        onChange={e => setRelayHost(e.target.value)}
                        placeholder="Another PC IP (e.g. 192.168.1.15)"
                        className="font-mono text-xs h-9 flex-1 min-w-[200px] rounded-xl"
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isSavingRelay || !relayHost.trim()}
                        onClick={() => selectRelayHost(relayHost.trim())}
                        className="h-9 text-xs gap-1.5 rounded-xl bg-[#21252B] text-white hover:bg-[#303841] border-[#21252B] dark:bg-muted dark:text-foreground dark:border-border"
                      >
                        <Laptop className="w-3.5 h-3.5" /> Connect PC
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={relayBusy}
                        onClick={async () => {
                          setRelayBusy(true)
                          try {
                            await invoke('add_to_windows')
                          } catch (e) {
                            console.warn(e)
                          } finally {
                            setRelayBusy(false)
                          }
                        }}
                        className="h-9 text-xs text-[#FF5722] hover:bg-[#FF5722]/10 rounded-xl font-semibold"
                      >
                        + Add Virtual Printer
                      </Button>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* PANEL 4: DAILY CASH REGISTER & HISTORY */}
            {activePanel === 'accounts' && (
              <section className="flex flex-col gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Daily Cash Register &amp; History</h2>
                    <p className="text-xs text-muted-foreground">
                      Track today's total collections, unpaid orders, and export accounting records.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportCsv}
                    className="h-9 text-xs gap-1.5 font-semibold"
                  >
                    <Download className="w-4 h-4 text-brand-teal" /> Export CSV Report
                  </Button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-1">
                    <span className="text-xs text-muted-foreground font-medium">Total Collection</span>
                    <span className="text-2xl font-black text-foreground">
                      {pricing.currency}{dailyCashStats.total.toFixed(0)}
                    </span>
                  </div>
                  <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-1">
                    <span className="text-xs text-emerald-500 font-medium">Cash Received</span>
                    <span className="text-2xl font-black text-emerald-500">
                      {pricing.currency}{dailyCashStats.cash.toFixed(0)}
                    </span>
                  </div>
                  <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-1">
                    <span className="text-xs text-brand-teal font-medium">UPI / Digital</span>
                    <span className="text-2xl font-black text-brand-teal">
                      {pricing.currency}{dailyCashStats.upi.toFixed(0)}
                    </span>
                  </div>
                  <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-1">
                    <span className="text-xs text-amber-500 font-medium">Unpaid Pending</span>
                    <span className="text-2xl font-black text-amber-500">
                      {pricing.currency}{dailyCashStats.unpaid.toFixed(0)}
                    </span>
                  </div>
                </div>

                <div className="bg-card border border-border rounded-2xl p-4 flex flex-col gap-2">
                  <h3 className="text-sm font-bold text-foreground mb-1">Completed &amp; Recent Orders</h3>
                  {jobs.filter(j => j.status === 'completed').length === 0 ? (
                    <p className="text-xs text-muted-foreground py-6 text-center">No completed orders recorded yet.</p>
                  ) : (
                    jobs
                      .filter(j => j.status === 'completed')
                      .slice(0, 30)
                      .map(job => (
                        <div
                          key={job.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-muted/30 border border-border text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-foreground truncate">
                              #{job.token || generatePickupToken(job.id)} — {job.customer || 'Walk-in'}: {job.name}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {job.pages || 1} page(s) · {job.copies || 1} copy · {job.color_mode === 'color' ? 'Color' : 'B&W'}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-bold text-sm">
                              {pricing.currency}{calculateJobCost(job, pricing).toFixed(0)}
                            </span>
                            {(job.payment_status || 'unpaid') === 'unpaid' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setUpiQrModalJob(job)}
                                className="h-7 px-2 text-[11px] border-[#FF5722]/40 text-[#FF5722] hover:bg-[#FF5722]/10"
                              >
                                Show UPI QR
                              </Button>
                            )}
                            <Button size="sm" variant="outline" onClick={() => handlePrintReceipt(job)} className="h-7 px-2 text-[11px]">
                              Receipt
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => handleReprintJob(job)} className="h-7 px-2 text-[11px] text-brand-teal">
                              Reprint
                            </Button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </section>
            )}
          </div>

          {/* Floating Bottom Navigation Dock */}
          <div className="sticky bottom-4 sm:bottom-5 z-30 mx-auto mt-4 mb-4 sm:mb-5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl sm:rounded-full border border-border/80 bg-card/80 dark:bg-card/75 backdrop-blur-xl shadow-xl flex items-center justify-between sm:justify-center gap-1 sm:gap-1.5 w-[calc(100%-1rem)] sm:w-fit max-w-[calc(100%-1rem)] sm:max-w-[calc(100%-2rem)] overflow-x-auto">
            <button
              type="button"
              onClick={() => setActivePanel('queue')}
              className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors ${
                activePanel === 'queue'
                  ? 'bg-[#FF5722] text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <FileText className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Queue</span>
              {pendingJobs.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-bold">
                  {pendingJobs.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('qr')}
              className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors ${
                activePanel === 'qr'
                  ? 'bg-[#FF5722] text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <QrCode className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Counter &amp; Printers</span>
            </button>
            {!isStaffSession && (
              <button
                type="button"
                onClick={() => setActivePanel('accounts')}
                className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 shrink-0 transition-colors ${
                  activePanel === 'accounts'
                    ? 'bg-[#FF5722] text-white shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <IndianRupee className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Collections ({pricing.currency}{dailyCashStats.total.toFixed(0)})</span>
              </button>
            )}
            <div className="h-4 w-px bg-border mx-1 shrink-0 hidden sm:block" />
            <button
              type="button"
              onClick={() => setActivePanel('qr')}
              title={`B&W Printer: ${getJobPrinter('bw') || 'Not set by owner'}`}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-muted/50 border border-border/60 text-[11px] shrink-0 hover:border-[#FF5722]/50"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${getJobPrinter('bw') ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <span className="font-semibold">B&amp;W:</span>
              <span className="text-muted-foreground max-w-[90px] truncate">{getJobPrinter('bw') || 'Not Set'}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePanel('qr')}
              title={`Color Printer: ${getJobPrinter('color') || 'Not set by owner'}`}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-muted/50 border border-border/60 text-[11px] shrink-0 hover:border-[#FF5722]/50"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${getJobPrinter('color') ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              <span className="font-semibold">Color:</span>
              <span className="text-muted-foreground max-w-[90px] truncate">{getJobPrinter('color') || 'Not Set'}</span>
            </button>
          </div>
        </main>
      </div>

      {/* Edit Shop ID / SaaS Modal */}
      {showShopModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowShopModal(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col p-5 gap-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-border">
              <div className="flex items-center gap-2">
                <Store className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-base">Permanent Shop Configuration</h3>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowShopModal(false)} className="h-8 w-8">
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex flex-col gap-3.5 text-xs">
              <p className="text-[11px] text-muted-foreground leading-relaxed">
                Enter your shop details below. A permanent QR code will be generated for your counter.
              </p>

              <div>
                <label className="font-semibold block mb-1">
                  Shop Display Name <span className="text-red-500">*</span>
                </label>
                <Input
                  value={shopName}
                  onChange={e => {
                    const val = e.target.value
                    setShopName(val)
                    // Auto-slugify if shopId is empty or was auto-generated
                    if (!shopId || shopId === shopName.toLowerCase().replace(/[^a-z0-9]/g, '_')) {
                      setShopId(val.toLowerCase().replace(/[^a-z0-9]/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, ''))
                    }
                  }}
                  placeholder="e.g. Kunal Printing &amp; Xerox"
                  className="text-xs"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">
                    Permanent Shop ID <span className="text-red-500">*</span>
                  </label>
                  {shopLocked && (
                    <span className="text-[10px] font-bold text-amber-500 inline-flex items-center gap-1">
                      <Lock className="w-2.5 h-2.5" /> Locked
                    </span>
                  )}
                </div>
                <Input
                  value={shopId}
                  disabled={shopLocked}
                  onChange={e => !shopLocked && setShopId(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
                  placeholder="e.g. kunal_printing"
                  className={`font-mono text-xs ${shopLocked ? 'opacity-70 cursor-not-allowed' : ''}`}
                  required
                />
                <span className="text-[11px] text-muted-foreground mt-0.5 block">
                  Lowercase alphanumeric + underscore only. QR Link: <span className="font-mono text-indigo-500">{publicAppUrl}/upload?shop={shopId || 'your_shop'}</span>
                </span>
              </div>

              <div>
                <label className="font-semibold block mb-1">Owner / Counter Name</label>
                <Input
                  value={ownerName}
                  onChange={e => setOwnerName(e.target.value)}
                  placeholder="e.g. Kunal Kumar"
                  className="text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">Public Web App Domain</label>
                  <span className="text-[10px] font-bold text-amber-500 inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" /> Locked
                  </span>
                </div>
                <Input
                  value={PERMANENT_PUBLIC_URL}
                  disabled
                  className="font-mono text-xs opacity-70 cursor-not-allowed"
                />
                <span className="text-[11px] text-muted-foreground mt-0.5 block">
                  Permanent customer portal domain.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button variant="outline" size="sm" onClick={() => setShowShopModal(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleSaveShop}
                disabled={isSavingShop}
                className="bg-[#FF5722] hover:bg-[#E64A19] text-white font-semibold gap-1.5"
              >
                {isSavingShop ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Save &amp; Sync to Cloud
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged QR Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl shadow-2xl p-6 flex flex-col items-center gap-4 max-w-sm w-full text-center"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-bold text-sm text-foreground">{shopName}</span>
              <Button variant="ghost" size="icon" onClick={() => setShowQrModal(false)} className="h-8 w-8">
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* QR Image */}
            <div className="p-3 bg-white rounded-2xl shadow-md border border-slate-200">
              <QRCodeSVG
                id="modal-cloud-qr"
                value={permanentCustomerUrl}
                size={220}
                level="M"
                includeMargin={false}
              />
            </div>

            <div className="flex flex-col gap-1 w-full text-center">
              <span className="text-[11px] font-semibold text-muted-foreground">
                ☁️ Permanent Customer Self-Service QR (Any Internet / 4G / 5G)
              </span>
              <div className="font-mono text-xs px-3 py-1.5 rounded-lg select-all break-all text-indigo-600 bg-indigo-500/10">
                {permanentCustomerUrl}
              </div>
            </div>

            <div className="flex gap-2 w-full pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyLink}
                className="flex-1 text-xs"
              >
                {copiedLink ? 'Copied! ✓' : 'Copy Cloud Link'}
              </Button>
              <Button
                size="sm"
                onClick={handlePrintPermanentQrCard}
                className="flex-1 text-xs text-white bg-[#FF5722] hover:bg-[#E64A19]"
              >
                Print Standee
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Owner Settings Modal (Fixed-Size PurgePrint Layout) */}
      {showSettings && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-md p-4"
          onClick={() => setShowSettings(false)}
        >
          <div
            className="bg-card border border-border/80 rounded-2xl shadow-2xl w-[92vw] max-w-4xl h-[82vh] max-h-[760px] overflow-hidden flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            {/* Sticky Header */}
            <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-border/80 bg-card">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FF5722]/10 border border-[#FF5722]/20 flex items-center justify-center shrink-0">
                  <Settings className="w-4 h-4 text-[#FF5722]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-foreground tracking-tight truncate">Owner Settings</h2>
                  <p className="text-[11px] text-muted-foreground truncate">
                    Configure shop profile, payments &amp; UPI, pricing, staff PINs &amp; printers
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${cloudApiError ? 'bg-red-500/10 text-red-500 border-red-500/20' : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${cloudApiError ? 'bg-red-500' : 'bg-emerald-500'}`} />
                  Cloud Sync: {cloudApiError ? 'Offline' : 'Connected'}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowSettings(false)}
                  className="h-8 w-8 rounded-xl hover:bg-muted"
                  aria-label="Close settings"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Body: Fixed Left Sidebar + Scrollable Content */}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
              {/* Fixed Left Sidebar */}
              <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-border/80 bg-muted/30 p-3 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto">
                {[
                  { id: 'cloud' as const, label: 'Shop Profile', icon: Cloud },
                  { id: 'payments' as const, label: 'Payments & UPI', icon: QrCode },
                  { id: 'pricing' as const, label: 'Pricing & Security', icon: IndianRupee },
                  { id: 'staff' as const, label: 'Staff PINs', icon: Users },
                  { id: 'hardware' as const, label: 'Printers & Network', icon: Printer },
                ].map(tab => {
                  const Icon = tab.icon
                  const isActive = settingsTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSettingsTab(tab.id)}
                      className={`px-3 py-2.5 text-xs font-semibold rounded-xl transition-all flex items-center gap-2.5 whitespace-nowrap cursor-pointer border ${
                        isActive
                          ? 'bg-[#21252B] text-white border-[#21252B] shadow-sm'
                          : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-muted/60'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#FF5722]' : ''}`} />
                      <span>{tab.label}</span>
                    </button>
                  )
                })}
              </aside>

              {/* Scrollable Inner Content Body */}
              <div className="flex-1 min-h-0 overflow-y-auto p-6 flex flex-col gap-5 text-xs">
              {/* Tab: Cloud SaaS */}
              {settingsTab === 'cloud' && (
                <div className="flex flex-col gap-4">
                  <div className="p-3.5 bg-muted/40 border border-border/80 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="font-bold text-foreground text-xs block">Cloudflare Edge Architecture Status</span>
                      <span className="text-[11px] text-muted-foreground">Workers API + D1 SQLite + R2 Storage</span>
                    </div>
                    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${cloudApiError ? 'bg-red-500/10 text-red-500 border-red-500/20' : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${cloudApiError ? 'bg-red-500' : 'bg-emerald-500'}`} />
                      {cloudApiError ? 'Offline' : 'Connected'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-foreground text-xs">Permanent Shop ID</label>
                      {shopLocked && (
                        <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" /> Locked
                        </span>
                      )}
                    </div>
                    <Input
                      value={shopId}
                      disabled={shopLocked}
                      onChange={e => {
                        if (shopLocked) return
                        const val = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_')
                        setShopId(val)
                        localStorage.setItem('nearby_shop_unique_id', val)
                      }}
                      className={`font-mono text-xs ${shopLocked ? 'opacity-70 cursor-not-allowed' : ''}`}
                      placeholder="e.g. kunal_print"
                    />
                    <span className="text-[11px] text-muted-foreground">
                      {shopLocked
                        ? 'Your Permanent Shop ID is locked to protect your printed QR standee.'
                        : 'Choose carefully — once saved, Shop ID cannot be changed.'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="font-semibold text-foreground text-xs">Shop Name</label>
                      <Input
                        value={shopName}
                        onChange={e => {
                          const val = e.target.value
                          setShopName(val)
                          localStorage.setItem('nearby_shop_name', val)
                        }}
                        className="text-xs"
                        placeholder="e.g. Surya Xerox & Print"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="font-semibold text-foreground text-xs">Shop Phone Number</label>
                      <Input
                        value={shopPhone}
                        onChange={e => {
                          const val = e.target.value
                          setShopPhone(val)
                          localStorage.setItem('purgeprint_shop_phone', val)
                        }}
                        className="text-xs font-mono"
                        placeholder="e.g. +91 98765 43210"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="font-semibold text-foreground text-xs">Shop Address / Receipt Footer Note</label>
                    <Input
                      value={shopAddress}
                      onChange={e => {
                        const val = e.target.value
                        setShopAddress(val)
                        localStorage.setItem('purgeprint_shop_address', val)
                      }}
                      className="text-xs"
                      placeholder="e.g. Main Road, Near College Gate · Thank you!"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-foreground text-xs">Public Customer Portal Domain</label>
                      <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" /> Locked
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        value={PERMANENT_PUBLIC_URL}
                        disabled
                        className="font-mono text-xs opacity-70 cursor-not-allowed flex-1"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleCopyLink}
                        className="h-9 px-3 text-xs gap-1.5 shrink-0 rounded-xl"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                      </Button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-border/80 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-semibold text-foreground text-xs block">Account Session</span>
                      <span className="text-[11px] text-muted-foreground">Sign out of this shopkeeper session on this counter</span>
                    </div>
                    <Button
                      variant="outline"
                      onClick={handleSignOut}
                      className="text-red-500 hover:text-red-600 hover:bg-red-500/10 border-red-500/20 text-xs gap-1.5 rounded-xl shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </Button>
                  </div>
                </div>
              )}

              {/* Tab: Payments & UPI */}
              {settingsTab === 'payments' && (() => {
                const isValidVpa = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(shopUpiId.trim())
                return (
                <div className="flex flex-col gap-4">
                  <div className="p-3.5 bg-muted/40 border border-border/80 rounded-xl flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-foreground text-xs block">Dynamic UPI QR Status</span>
                      <span className="text-[11px] text-muted-foreground">Used on Counter QR modal, Customer Portal &amp; printed receipts</span>
                    </div>
                    <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${isValidVpa ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : 'bg-amber-500/10 text-amber-500 border-amber-500/20'}`}>
                      {isValidVpa ? 'Active' : 'Not Configured'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="font-semibold text-foreground text-xs">Shop UPI ID (VPA)</label>
                    <Input
                      value={shopUpiId}
                      onChange={e => {
                        const v = e.target.value
                        setShopUpiId(v)
                        localStorage.setItem('nearby_shop_upi_id', v)
                      }}
                      placeholder="e.g. suryaxerox@okaxis"
                      className="h-9 text-xs font-mono"
                    />
                    {shopUpiId.trim() && !isValidVpa && (
                      <span className="text-[11px] text-red-500">Enter a valid UPI ID in name@handle format.</span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="font-semibold text-foreground text-xs">Payee Display Name</label>
                    <Input
                      value={shopPayeeName}
                      onChange={e => {
                        const v = e.target.value
                        setShopPayeeName(v)
                        localStorage.setItem('nearby_shop_payee_name', v)
                      }}
                      placeholder={shopName || 'Shop Name'}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
                )
              })()}

              {/* Tab: Printers & Network */}
              {settingsTab === 'hardware' && (
                <div className="flex flex-col gap-4">
                  {/* Printer Assignment & Status */}
                  <div className="p-3.5 bg-muted/40 border border-border/80 rounded-xl flex flex-col gap-3">
                    <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                      <Printer className="w-3.5 h-3.5 text-[#FF5722]" /> Printer Selection
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-muted-foreground font-semibold block mb-1">Black &amp; White Printer</label>
                        <select
                          value={selectedBwPrinter}
                          onChange={e => setSelectedBwPrinter(e.target.value)}
                          className="w-full h-8 text-xs bg-background border border-border rounded-lg px-2 text-foreground"
                        >
                          {usablePrinters.length === 0 && <option value="">No printers found</option>}
                          {usablePrinters.map(p => (
                            <option key={p.name} value={p.name}>
                              {p.name} {p.online ? '(Online)' : '(Offline)'}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground font-semibold block mb-1">Color Printer</label>
                        <select
                          value={selectedColorPrinter}
                          onChange={e => setSelectedColorPrinter(e.target.value)}
                          className="w-full h-8 text-xs bg-background border border-border rounded-lg px-2 text-foreground"
                        >
                          <option value="">Same as B&amp;W Printer</option>
                          {usablePrinters.map(p => (
                            <option key={p.name} value={p.name}>
                              {p.name} {p.online ? '(Online)' : '(Offline)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    {usablePrinters.length > 0 && (
                      <div className="flex flex-col gap-1.5 pt-1">
                        {usablePrinters.map(p => (
                          <div key={p.name} className="p-2 bg-background border border-border rounded-lg flex items-center justify-between">
                            <span className="font-medium text-foreground">{p.name}</span>
                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${p.online ? 'bg-emerald-500/15 text-emerald-500' : 'bg-muted text-muted-foreground'}`}>
                              {p.online ? 'Online' : 'Offline'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Local Wi-Fi / LAN Bridge */}
                  <div className="flex flex-col gap-4 pt-2 border-t border-border/80">
                  {/* 1. Wireless Connection (IPP Address) */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] text-muted-foreground font-semibold uppercase tracking-wider flex items-center gap-1.5">
                      <Wifi className="w-3.5 h-3.5 text-sky-500" /> Wireless Connection (IPP Address)
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs bg-background border border-border px-2.5 py-2 rounded-lg text-foreground font-semibold select-all truncate flex-1">
                        {wirelessIppUrl}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCopyIpp}
                        className="h-9 px-3 text-xs gap-1.5 shrink-0"
                      >
                        {copiedIpp ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedIpp ? 'Copied!' : 'Copy IPP'}</span>
                      </Button>
                    </div>
                    <span className="text-[11px] text-muted-foreground">
                      Use this IPP address to print directly from Android / iPhone / Mac on the same Wi-Fi router.
                    </span>
                  </div>

                  {/* 2. Customer Web Portal URL (Shop Wi-Fi) */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] text-muted-foreground font-semibold uppercase tracking-wider flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-purple-500" /> Local Customer Web Portal URL (Shop Wi-Fi)
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs bg-background border border-border px-2.5 py-2 rounded-lg text-primary font-semibold select-all truncate flex-1">
                        {localPortalUrl}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCopyLocalLink}
                        className="h-9 px-3 text-xs gap-1.5 shrink-0"
                      >
                        {copiedLocalLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLocalLink ? 'Copied!' : 'Copy Link'}</span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => window.open(localPortalUrl, '_blank')}
                        className="h-9 px-2 text-xs gap-1 shrink-0 text-muted-foreground hover:text-foreground"
                        title="Open in Browser"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {/* 3. Active Network Adapter IP */}
                  <div className="flex flex-col gap-1.5">
                    <label className="font-semibold text-foreground text-xs">Active Network Adapter IP</label>
                    <select
                      value={activeIp}
                      onChange={e => {
                        setSelectedIp(e.target.value)
                        localStorage.setItem('nearby_selected_ip', e.target.value)
                      }}
                      className="font-mono bg-background border border-border rounded-lg p-2 outline-none text-foreground cursor-pointer text-xs"
                    >
                      {localIps.map(ip => (
                        <option key={ip} value={ip}>{ip}</option>
                      ))}
                    </select>
                  </div>

                  {/* 4. Local Wi-Fi Broadcast Toggle */}
                  <div className="p-3 bg-muted/40 border border-border/80 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="font-semibold block text-xs">Local Wi-Fi IPP &amp; mDNS Broadcast</span>
                      <span className="text-[11px] text-muted-foreground">
                        {isBroadcasting ? 'Broadcasting on local network (Port 8631)' : 'Broadcast currently disabled'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${isBroadcasting ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                      <Switch
                        checked={isBroadcasting}
                        onCheckedChange={toggleBroadcast}
                      />
                    </div>
                  </div>

                  {/* 5. Local Wi-Fi Auto-Print Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-muted/40 border border-border/80">
                      <div className="flex items-center gap-2">
                        <Wifi className="w-3.5 h-3.5 text-sky-500" />
                        <span className="text-xs font-semibold">Auto-Print: Wi-Fi Direct</span>
                      </div>
                      <Switch
                        checked={autoPrintWifi}
                        onCheckedChange={setAutoPrintWifi}
                      />
                    </div>
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-muted/40 border border-border/80">
                      <div className="flex items-center gap-2">
                        <Globe className="w-3.5 h-3.5 text-purple-500" />
                        <span className="text-xs font-semibold">Auto-Print: Web Portal</span>
                      </div>
                      <Switch
                        checked={autoPrintWeb}
                        onCheckedChange={setAutoPrintWeb}
                      />
                    </div>
                  </div>

                  {/* 6. Wi-Fi Stand Card */}
                  <div className="flex justify-end pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handlePrintLocalQrCard}
                      className="gap-1.5 text-xs h-8 rounded-lg"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print Local Wi-Fi Standee
                    </Button>
                  </div>

                  {/* Windows Firewall */}
                  <div className="pt-3 border-t border-border/80 flex flex-col gap-2">
                    <div className="p-3 bg-muted/40 border border-border/80 rounded-xl flex items-center justify-between">
                      <div>
                        <span className="font-semibold block text-xs text-foreground">Windows Firewall Port 8631</span>
                        <span className="text-[11px] text-muted-foreground">Required for mobile devices on same Wi-Fi</span>
                      </div>
                      <Button size="sm" onClick={handleFixFirewall} disabled={isFixingFirewall} className="text-xs h-7 bg-[#FF5722] hover:bg-[#E64A19] text-white rounded-lg">
                        {isFixingFirewall ? 'Allowing…' : 'Allow in Firewall'}
                      </Button>
                    </div>
                    {firewallStatus && <div className="text-xs p-2 bg-muted rounded font-mono">{firewallStatus}</div>}
                  </div>
                  </div>
                </div>
              )}

              {/* Tab: Pricing & Cashier Security */}
              {settingsTab === 'pricing' && (
                <div className="flex flex-col gap-4">
                  <div className="p-3.5 bg-muted/40 border border-border rounded-xl flex flex-col gap-3">
                    <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                      <IndianRupee className="w-3.5 h-3.5 text-[#FF5722]" /> Per-Page Billing Rates
                    </span>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-muted-foreground font-semibold block mb-1">Currency Symbol</label>
                        <select
                          value={pricing.currency}
                          onChange={e => setPricing(p => ({ ...p, currency: e.target.value }))}
                          className="w-full h-8 text-xs bg-background border border-border rounded-lg px-2"
                        >
                          <option value="₹">₹ (INR)</option>
                          <option value="$">$ (USD)</option>
                          <option value="€">€ (EUR)</option>
                          <option value="£">£ (GBP)</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground font-semibold block mb-1">B&amp;W 1-Sided (per page)</label>
                        <Input
                          type="number"
                          min="0"
                          step="0.5"
                          value={pricing.bwSingle}
                          onChange={e => setPricing(p => ({ ...p, bwSingle: Number(e.target.value) || 0 }))}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground font-semibold block mb-1">B&amp;W Duplex (per page)</label>
                        <Input
                          type="number"
                          min="0"
                          step="0.5"
                          value={pricing.bwDuplex}
                          onChange={e => setPricing(p => ({ ...p, bwDuplex: Number(e.target.value) || 0 }))}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-muted-foreground font-semibold block mb-1">Color Print (per page)</label>
                        <Input
                          type="number"
                          min="0"
                          step="0.5"
                          value={pricing.colorSingle}
                          onChange={e => setPricing(p => ({ ...p, colorSingle: Number(e.target.value) || 0 }))}
                          className="h-8 text-xs"
                        />
                      </div>
                      <div className="col-span-2">
                        <label className="text-[11px] text-muted-foreground font-semibold block mb-1">ID Card / Scan (per copy)</label>
                        <Input
                          type="number"
                          min="0"
                          step="1"
                          value={pricing.cardScan}
                          onChange={e => setPricing(p => ({ ...p, cardScan: Number(e.target.value) || 0 }))}
                          className="h-8 text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 bg-muted/40 border border-border rounded-xl flex flex-col gap-3">
                    <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-amber-500" /> Staff / Cashier Mode PIN Lock
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      Set a 4-digit PIN to prevent counter staff from changing Shop ID, pricing, or signing out. Leave blank to disable lock.
                    </p>
                    <div className="flex items-center gap-2">
                      <Input
                        type="password"
                        maxLength={6}
                        value={pinDraft}
                        onChange={async e => {
                          const val = e.target.value.replace(/\D/g, '')
                          setPinDraft(val)
                          const hashed = await hashOwnerPin(val)
                          setOwnerPin(hashed)
                          if (hashed) {
                            localStorage.setItem('purgeprint_owner_pin', hashed)
                          } else {
                            localStorage.removeItem('purgeprint_owner_pin')
                          }
                        }}
                        placeholder={ownerPin ? 'PIN set (enter new to change)' : 'Enter 4-digit Owner PIN'}
                        className="h-8 text-xs font-mono flex-1"
                      />
                      {ownerPin && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setIsStaffLocked(true)
                            setShowSettings(false)
                          }}
                          className="h-8 text-xs gap-1 text-amber-500 border-amber-500/30 hover:bg-amber-500/10"
                        >
                          <Lock className="w-3.5 h-3.5" /> Lock Now
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Privacy & Auto-Purge + Sound Alert */}
                  <div className="p-3.5 bg-muted/40 border border-border/80 rounded-xl flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="font-semibold text-foreground text-xs block">Privacy &amp; Auto-Purge</span>
                        <span className="text-[11px] text-muted-foreground">How long customer files stay in memory/queue</span>
                      </div>
                      <select
                        value={autoPurgeWindow}
                        onChange={e => {
                          const val = e.target.value as 'immediate' | '5m' | '15m'
                          setAutoPurgeWindow(val)
                          localStorage.setItem('purgeprint_auto_purge', val)
                        }}
                        className="h-8 text-xs bg-background border border-border rounded-lg px-2 text-foreground"
                      >
                        <option value="immediate">Immediately after print</option>
                        <option value="5m">5 minutes</option>
                        <option value="15m">15 minutes</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/80">
                      <div>
                        <span className="font-semibold text-foreground text-xs block">Sound Alert on New Cloud Order</span>
                        <span className="text-[11px] text-muted-foreground">Play chime when a customer uploads a file</span>
                      </div>
                      <Switch
                        checked={!chimeMuted}
                        onCheckedChange={checked => {
                          const muted = !checked
                          setChimeMuted(muted)
                          chimeMutedRef.current = muted
                          localStorage.setItem('purgeprint_chime_muted', String(muted))
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tab: Staff PINs */}
              {settingsTab === 'staff' && (
                <div className="flex flex-col gap-4">
                  {/* Shop Code Card */}
                  <div className="p-4 bg-muted/40 border border-border/80 rounded-xl flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-foreground text-xs block">Your Shop Code</span>
                      <span className="text-[11px] text-muted-foreground">
                        Staff enter this code with their PIN on the Staff PIN login tab.
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-sm font-bold tracking-wider px-3 py-1.5 rounded-lg bg-background border border-border text-[#FF5722]">
                        {shopCode || '—'}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!shopCode}
                        onClick={() => {
                          if (!shopCode) return
                          navigator.clipboard?.writeText(shopCode)
                          setCopiedShopCode(true)
                          setTimeout(() => setCopiedShopCode(false), 1800)
                        }}
                        className="h-8 text-xs gap-1 rounded-lg"
                      >
                        {copiedShopCode ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedShopCode ? 'Copied' : 'Copy'}
                      </Button>
                    </div>
                  </div>

                  {staffError && (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
                      {staffError}
                    </div>
                  )}

                  {/* Add Staff Member Form */}
                  <form
                    onSubmit={async e => {
                      e.preventDefault()
                      setStaffError('')
                      const name = newStaffName.trim()
                      const pin = newStaffPin.trim()
                      if (!name) {
                        setStaffError('Staff name is required.')
                        return
                      }
                      if (!/^\d{4,6}$/.test(pin)) {
                        setStaffError('PIN must be 4 to 6 digits.')
                        return
                      }
                      setStaffBusy(true)
                      try {
                        const res = await purgeApi.createStaff({ name, pin, shopId: shopId || undefined })
                        setStaffList(prev => [res.staff, ...prev])
                        setNewStaffName('')
                        setNewStaffPin('')
                      } catch (err: unknown) {
                        setStaffError(err instanceof Error ? err.message : 'Failed to add staff member.')
                      } finally {
                        setStaffBusy(false)
                      }
                    }}
                    className="p-4 bg-muted/40 border border-border/80 rounded-xl flex flex-col gap-3"
                  >
                    <span className="font-bold text-foreground text-xs flex items-center gap-1.5">
                      <UserPlus className="w-3.5 h-3.5 text-[#FF5722]" /> Add Staff Member
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <Input
                        value={newStaffName}
                        onChange={e => setNewStaffName(e.target.value)}
                        placeholder="Staff name (e.g. Rahul)"
                        className="h-8 text-xs sm:col-span-1"
                        required
                      />
                      <Input
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={newStaffPin}
                        onChange={e => setNewStaffPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="4–6 digit PIN"
                        className="h-8 text-xs font-mono sm:col-span-1"
                        required
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={staffBusy}
                        className="h-8 text-xs gap-1.5 bg-[#FF5722] hover:bg-[#E64A19] text-white rounded-lg"
                      >
                        {staffBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                        Add Staff
                      </Button>
                    </div>
                  </form>

                  {/* Staff List */}
                  <div className="border border-border/80 rounded-xl divide-y divide-border/80 overflow-hidden">
                    {staffLoading ? (
                      <div className="p-5 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading staff…
                      </div>
                    ) : staffList.length === 0 ? (
                      <div className="p-5 text-center text-xs text-muted-foreground">
                        No staff members added yet.
                      </div>
                    ) : (
                      staffList.map(member => (
                        <div key={member.id} className="px-4 py-3 flex items-center justify-between gap-3 bg-card">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-foreground text-xs truncate">{member.name}</span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  member.is_active
                                    ? 'bg-emerald-500/15 text-emerald-500'
                                    : 'bg-slate-500/15 text-muted-foreground'
                                }`}
                              >
                                {member.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={async () => {
                                const nextActive = !member.is_active
                                try {
                                  await purgeApi.toggleStaffActive(member.id, nextActive, shopId || undefined)
                                  setStaffList(prev =>
                                    prev.map(s => (s.id === member.id ? { ...s, is_active: nextActive ? 1 : 0 } : s))
                                  )
                                } catch (err: unknown) {
                                  setStaffError(err instanceof Error ? err.message : 'Update failed')
                                }
                              }}
                              className="h-7 px-2.5 text-[11px] rounded-lg"
                            >
                              {member.is_active ? 'Deactivate' : 'Activate'}
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete ${member.name}`}
                              onClick={async () => {
                                try {
                                  await purgeApi.deleteStaff(member.id, shopId || undefined)
                                  setStaffList(prev => prev.filter(s => s.id !== member.id))
                                } catch (err: unknown) {
                                  setStaffError(err instanceof Error ? err.message : 'Delete failed')
                                }
                              }}
                              className="h-7 w-7 text-red-500 hover:bg-red-500/10 hover:text-red-600 rounded-lg"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
              </div>
            </div>

            {/* Sticky Footer */}
            <div className="shrink-0 border-t border-border/80 bg-card px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                {shopName ? (
                  <div className="text-xs font-medium text-muted-foreground truncate max-w-[340px]">
                    {shopName} {ownerName ? <span className="text-muted-foreground/75">({ownerName})</span> : null}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowShopModal(true)}
                    className="text-xs font-semibold text-amber-500 hover:text-amber-400 flex items-center gap-1 animate-pulse text-left"
                  >
                    ⚠️ Click here to set your Shop Name &amp; Shop ID
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0 ml-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowSettings(false)}
                  className="h-9 px-4 text-xs font-semibold rounded-xl border-border/80"
                >
                  Close
                </Button>
                {settingsTab === 'cloud' && (
                  <Button
                    type="button"
                    onClick={handleSaveShop}
                    disabled={isSavingShop}
                    className={`h-9 px-4 text-xs font-semibold rounded-xl text-white gap-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 cursor-pointer ${
                      shopSaveSuccess
                        ? 'bg-emerald-600 hover:bg-emerald-700 hover:shadow-emerald-600/25'
                        : 'bg-[#FF5722] hover:bg-[#E64A19] hover:shadow-[#FF5722]/25'
                    }`}
                  >
                    {isSavingShop ? (
                      'Saving…'
                    ) : shopSaveSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Saved
                      </>
                    ) : (
                      'Save & Sync Shop Info'
                    )}
                  </Button>
                )}
                {settingsTab === 'payments' && (
                  <Button
                    type="button"
                    disabled={isSavingUpi || (shopUpiId.trim() !== '' && !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(shopUpiId.trim()))}
                    onClick={async () => {
                      setIsSavingUpi(true)
                      setUpiSaveSuccess(false)
                      try {
                        const tok = getShopToken()
                        if (tok && shopId) {
                          const res = await fetch(`${getApiBaseUrl()}/api/shops/upi`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` },
                            body: JSON.stringify({ shop_id: shopId, upi_id: shopUpiId.trim(), payee_name: shopPayeeName.trim() || shopName }),
                          })
                          if (!res.ok) throw new Error('Failed to save UPI settings')
                        }
                        setUpiSaveSuccess(true)
                        setTimeout(() => setUpiSaveSuccess(false), 3000)
                      } catch {
                        // ignore network error
                      } finally {
                        setIsSavingUpi(false)
                      }
                    }}
                    className={`h-9 px-4 text-xs font-semibold rounded-xl text-white gap-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 cursor-pointer ${
                      upiSaveSuccess
                        ? 'bg-emerald-600 hover:bg-emerald-700 hover:shadow-emerald-600/25'
                        : 'bg-[#FF5722] hover:bg-[#E64A19] hover:shadow-[#FF5722]/25'
                    }`}
                  >
                    {isSavingUpi ? (
                      'Saving…'
                    ) : upiSaveSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Saved
                      </>
                    ) : (
                      'Save & Sync UPI Settings'
                    )}
                  </Button>
                )}
                {(settingsTab === 'pricing' || settingsTab === 'staff' || settingsTab === 'hardware') && (
                  <Button
                    type="button"
                    onClick={() => setShowSettings(false)}
                    className="h-9 px-4 text-xs font-semibold rounded-xl bg-[#FF5722] hover:bg-[#E64A19] text-white transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#FF5722]/25 active:translate-y-0 cursor-pointer"
                  >
                    Done
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Windows-Grade Split-Pane Print Studio & Live Preview Modal */}
      {(() => {
        const activeJob = previewJob ? (jobs.find(j => j.id === previewJob.id) || previewJob) : null
        if (!activeJob) return null
        const activeToken = activeJob.token || generatePickupToken(activeJob.id)
        const activeCost = calculateJobCost(activeJob, pricing)
        const activePrinter = activeJob.printer || getJobPrinter(activeJob.color_mode)
        const isBw = activeJob.color_mode !== 'color'

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
            onClick={() => setPreviewJob(null)}
          >
            <div
              className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-5xl h-[88vh] overflow-hidden flex flex-col md:flex-row"
              onClick={e => e.stopPropagation()}
            >
              {/* LEFT PANE: Windows-Style Print Controls */}
              <div className="w-full md:w-[360px] shrink-0 border-b md:border-b-0 md:border-r border-border bg-card flex flex-col justify-between overflow-y-auto">
                <div className="p-5 flex flex-col gap-4">
                  {/* Modal Header */}
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-border">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Printer className="w-4 h-4 text-[#FF5722] shrink-0" />
                        <h3 className="font-bold text-base text-foreground">Print</h3>
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-muted text-foreground">
                          #{activeToken}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground truncate mt-0.5" title={activeJob.name}>
                        {activeJob.name}
                      </p>
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => setPreviewJob(null)} className="h-8 w-8 md:hidden">
                      <X className="w-4 h-4" />
                    </Button>
                  </div>

                  {/* 1. Destination Printer */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-foreground">Printer</label>
                    <select
                      value={activePrinter}
                      onChange={e => updateJobField(activeJob.id, { printer: e.target.value })}
                      className="w-full h-9 text-xs font-medium bg-background border border-border rounded-lg px-2.5 outline-none text-foreground cursor-pointer focus:ring-2 focus:ring-[#FF5722]/30"
                    >
                      {usablePrinters.length === 0 && <option value="">No printers detected</option>}
                      {usablePrinters.map(p => (
                        <option key={p.name} value={p.name}>
                          {p.name} {p.online ? '(Ready)' : '(Offline)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 2. Copies */}
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs font-semibold text-foreground">Copies</label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateJobField(activeJob.id, { copies: Math.max(1, (activeJob.copies || 1) - 1) })}
                        className="h-8 w-8 rounded-lg border border-border bg-background hover:bg-muted flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <Input
                        type="number"
                        min={1}
                        max={99}
                        value={activeJob.copies || 1}
                        onChange={e => updateJobField(activeJob.id, { copies: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })}
                        className="w-16 h-8 text-center font-mono text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => updateJobField(activeJob.id, { copies: Math.min(99, (activeJob.copies || 1) + 1) })}
                        className="h-8 w-8 rounded-lg border border-border bg-background hover:bg-muted flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 3. Pages */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-foreground">Pages</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updateJobField(activeJob.id, { page_range: '' })}
                        className={`h-8 rounded-lg border text-xs font-semibold transition-colors ${
                          !activeJob.page_range
                            ? 'border-[#FF5722] bg-[#FF5722]/10 text-[#FF5722]'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        All ({activeJob.pages || 1}p)
                      </button>
                      <input
                        type="text"
                        value={activeJob.page_range || ''}
                        onChange={e => updateJobField(activeJob.id, { page_range: e.target.value })}
                        placeholder="e.g. 1-5, 8"
                        className="h-8 rounded-lg border border-border bg-background px-2.5 font-mono text-xs outline-none focus:ring-2 focus:ring-[#FF5722]/30"
                      />
                    </div>
                  </div>

                  {/* 4. Color Mode */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-foreground">Color</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => updateJobField(activeJob.id, { color_mode: 'bw' })}
                        className={`h-8 rounded-lg border text-xs font-semibold transition-colors ${
                          isBw
                            ? 'border-[#303841] bg-[#303841] text-[#EFE8DD]'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Black &amp; White
                      </button>
                      <button
                        type="button"
                        onClick={() => updateJobField(activeJob.id, { color_mode: 'color' })}
                        className={`h-8 rounded-lg border text-xs font-semibold transition-colors ${
                          !isBw
                            ? 'border-[#FF5722] bg-[#FF5722] text-white'
                            : 'border-border bg-background text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Color
                      </button>
                    </div>
                  </div>

                  {/* 5. Two-Sided (Duplex) */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-foreground">Print on both sides</label>
                    <select
                      value={activeJob.duplex || 'simplex'}
                      onChange={e => updateJobField(activeJob.id, { duplex: e.target.value as DuplexMode })}
                      className="w-full h-9 text-xs font-medium bg-background border border-border rounded-lg px-2.5 outline-none text-foreground cursor-pointer"
                    >
                      <option value="simplex">Print on one side (1-Sided)</option>
                      <option value="duplexlong">Flip on long edge (Book)</option>
                      <option value="duplexshort">Flip on short edge (Notepad)</option>
                    </select>
                  </div>

                  {/* 6. Paper Size & Rotation */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-foreground">Paper Size</label>
                      <select
                        value={activeJob.format === '4x6' ? '4x6' : 'A4'}
                        onChange={e => updateJobField(activeJob.id, { format: e.target.value })}
                        className="w-full h-8 text-xs font-medium bg-background border border-border rounded-lg px-2 outline-none text-foreground"
                      >
                        <option value="A4">A4 (210 × 297 mm)</option>
                        <option value="Legal">Legal (8.5 × 14 in)</option>
                        <option value="4x6">4 × 6 Photo</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-xs font-semibold text-foreground">Orientation</label>
                      <button
                        type="button"
                        onClick={() => updateJobField(activeJob.id, { rotation: ((activeJob.rotation || 0) + 90) % 360 })}
                        className="h-8 rounded-lg border border-border bg-background hover:bg-muted text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Rotate {activeJob.rotation || 0}°</span>
                      </button>
                    </div>
                  </div>

                  {/* 7. Billing Summary */}
                  <div className="p-3 rounded-xl bg-muted/50 border border-border flex items-center justify-between">
                    <div>
                      <span className="text-[11px] text-muted-foreground block">Estimated Bill</span>
                      <span className="text-base font-black font-mono text-foreground">
                        {pricing.currency}{activeCost.toFixed(0)}
                      </span>
                    </div>
                    <select
                      value={activeJob.payment_status || 'unpaid'}
                      onChange={e => updateJobField(activeJob.id, { payment_status: e.target.value as PaymentStatus })}
                      className="h-8 text-xs font-bold bg-background border border-border rounded-lg px-2 outline-none"
                    >
                      <option value="unpaid">Unpaid</option>
                      <option value="paid_cash">Paid Cash</option>
                      <option value="paid_upi">Paid UPI</option>
                      <option value="khata">Credit</option>
                    </select>
                  </div>
                </div>

                {/* Sticky Bottom Print Actions */}
                <div className="p-4 border-t border-border bg-muted/20 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPreviewJob(null)}
                    className="flex-1 h-10 text-xs font-semibold"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      const j = activeJob
                      setPreviewJob(null)
                      if (j.status === 'completed' || j.status === 'error') {
                        handleReprintJob(j)
                      } else if (j.channel === 'cloud') {
                        handleAcceptCloudJob(j)
                      } else {
                        handleAcceptLocalJob(j)
                      }
                    }}
                    className="flex-[2] h-10 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-sm"
                  >
                    <Printer className="w-4 h-4" />
                    {activeJob.status === 'completed' ? 'Reprint Now' : 'Print Now'}
                  </Button>
                </div>
              </div>

              {/* RIGHT PANE: Live Visual Document Preview */}
              <div className="flex-1 bg-[#222831] flex flex-col min-w-0 min-h-[300px]">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-xs text-[#EFE8DD]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Eye className="w-4 h-4 text-[#76ABAE] shrink-0" />
                    <span className="font-medium truncate">
                      Live Preview · {isBw ? 'Black & White' : 'Color'} · {activeJob.pages || 1} page(s) × {activeJob.copies || 1}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {activeJob.file_path && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleOpenFile(activeJob.file_path)}
                        className="h-7 text-[11px] text-[#EFE8DD]/80 hover:text-white hover:bg-white/10 gap-1"
                      >
                        <FolderOpen className="w-3.5 h-3.5" /> Open OS App
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPreviewJob(null)}
                      className="hidden md:inline-flex p-1.5 rounded-lg hover:bg-white/10 text-[#EFE8DD]/70 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 p-4 sm:p-6 flex items-center justify-center overflow-auto">
                  {previewLoading ? (
                    <div className="flex flex-col items-center gap-2 text-xs text-[#EFE8DD]/70">
                      <Loader2 className="w-6 h-6 animate-spin text-[#76ABAE]" />
                      <span>Loading PDF preview…</span>
                    </div>
                  ) : previewError ? (
                    <div className="bg-white/5 border border-red-500/30 rounded-2xl p-8 flex flex-col items-center gap-3 text-center text-[#EFE8DD] max-w-sm">
                      <AlertTriangle className="w-10 h-10 text-amber-400" />
                      <div className="font-semibold text-sm">Preview Unavailable</div>
                      <p className="text-xs text-[#EFE8DD]/70">{previewError}</p>
                    </div>
                  ) : resolvedPreviewUrl ? (
                    (activeJob.format === 'pdf' ||
                      activeJob.name.toLowerCase().endsWith('.pdf') ||
                      (activeJob.file_url || '').toLowerCase().includes('.pdf')) ? (
                      <div className="w-full h-full flex flex-col gap-2">
                        <iframe
                          ref={previewIframeRef}
                          src={resolvedPreviewUrl}
                          title="Document Preview"
                          style={{
                            filter: isBw ? 'grayscale(100%)' : 'none',
                            transform: `rotate(${activeJob.rotation || 0}deg)`,
                          }}
                          className="w-full flex-1 min-h-[440px] rounded-xl border border-white/15 bg-white shadow-2xl transition-transform"
                        />
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              try {
                                previewIframeRef.current?.contentWindow?.focus()
                                previewIframeRef.current?.contentWindow?.print()
                              } catch {
                                triggerBrowserPrint(resolvedPreviewUrl, true)
                              }
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                          >
                            <Printer className="w-3.5 h-3.5" /> Print via Chrome PDF Dialog
                          </button>
                          <button
                            type="button"
                            onClick={() => window.open(resolvedPreviewUrl, '_blank')}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#76ABAE] hover:text-white"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> Open in Chrome PDF View
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white p-3 rounded-xl shadow-2xl max-h-full flex items-center justify-center">
                        <img
                          src={resolvedPreviewUrl || activeJob.file_url}
                          alt={activeJob.name}
                          style={{
                            filter: isBw ? 'grayscale(100%)' : 'none',
                            transform: `rotate(${activeJob.rotation || 0}deg)`,
                          }}
                          className="max-h-[70vh] max-w-full object-contain transition-transform"
                        />
                      </div>
                    )
                  ) : activeJob.file_path ? (
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-8 flex flex-col items-center gap-3 text-center text-[#EFE8DD] max-w-sm">
                      <FileText className="w-12 h-12 text-[#76ABAE]" />
                      <div className="font-semibold text-sm">{activeJob.name}</div>
                      <p className="text-xs text-[#EFE8DD]/60">
                        Local spool file cached at <span className="font-mono text-[#76ABAE]">{activeJob.file_path}</span>
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenFile(activeJob.file_path)}
                        className="border-[#76ABAE]/40 text-[#EFE8DD] hover:bg-white/10"
                      >
                        <FolderOpen className="w-3.5 h-3.5 mr-1.5" /> Open in System Viewer
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-[#EFE8DD]/50">No preview available for this job.</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Owner PIN Unlock Modal */}
      {showPinPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={() => setShowPinPrompt(false)}
        >
          <form
            onSubmit={handleUnlockWithPin}
            onClick={e => e.stopPropagation()}
            className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-xs p-5 flex flex-col gap-3.5"
          >
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-500" />
              <h3 className="font-bold text-sm">Owner Settings Locked</h3>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Enter the Owner PIN to unlock Settings, Pricing, and Shop Configuration.
            </p>
            {pinError && <div className="text-[11px] text-red-500 font-semibold">{pinError}</div>}
            <Input
              type="password"
              value={pinInput}
              onChange={e => setPinInput(e.target.value)}
              placeholder="Enter PIN…"
              className="font-mono text-sm text-center tracking-widest"
              autoFocus
            />
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowPinPrompt(false)} className="flex-1 text-xs">
                Cancel
              </Button>
              <Button type="submit" size="sm" className="flex-1 text-xs bg-[#FF5722] hover:bg-[#E64A19] text-white font-semibold">
                <Unlock className="w-3.5 h-3.5 mr-1" /> Unlock
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Help & Support Modal */}
      {showHelpModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowHelpModal(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[88vh]"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-sky-500" />
                <h2 className="text-base font-semibold">Help &amp; Support</h2>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowHelpModal(false)} className="h-8 w-8">
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="p-5 overflow-y-auto flex flex-col gap-4 text-xs">
              <div className="p-4 rounded-xl bg-brand-teal/10 border border-brand-teal/20 flex flex-col gap-1.5">
                <span className="font-bold text-sm text-brand-teal">
                  PurgePrint Support &amp; Assistance
                </span>
                <p className="text-muted-foreground leading-relaxed">
                  Commercial Print Counter &amp; LAN Printer Relay Engine for Modern Print Studios &amp; Quick-Service Centers.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <a
                  href="mailto:support@auraprint.app"
                  className="p-3 rounded-xl bg-muted/40 border border-border hover:border-brand-teal transition-colors flex items-center gap-3"
                >
                  <div className="p-2 rounded-lg bg-brand-teal/15 text-brand-teal">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block font-semibold text-foreground">Email Support</span>
                    <span className="text-[11px] text-brand-teal font-mono truncate block">support@auraprint.app</span>
                  </div>
                </a>

                <a
                  href="/help"
                  onClick={(e) => { e.preventDefault(); window.open('/help', '_blank'); }}
                  className="p-3 rounded-xl bg-muted/40 border border-border hover:border-brand-accent transition-colors flex items-center gap-3"
                >
                  <div className="p-2 rounded-lg bg-brand-accent/15 text-brand-accent">
                    <ExternalLink className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block font-semibold text-foreground">Help Center</span>
                    <span className="text-[11px] text-brand-accent font-mono truncate block">Documentation &amp; FAQs</span>
                  </div>
                </a>
              </div>

              <div className="p-3.5 rounded-xl bg-muted/40 border border-border flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="font-bold text-foreground block">App Updates</span>
                    <span className="text-[11px] text-muted-foreground">
                      Current Version: <span className="font-mono font-semibold text-foreground">v{APP_VERSION}</span>
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCheckForUpdates}
                    disabled={updateStatus === 'checking'}
                    className="h-8 text-xs gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${updateStatus === 'checking' ? 'animate-spin' : ''}`} />
                    {updateStatus === 'checking' ? 'Checking…' : 'Check for Updates'}
                  </Button>
                </div>

                {updateStatus === 'up-to-date' && (
                  <div className="text-[11px] text-emerald-500 font-semibold flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1.5 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>You are on the latest version ({latestRelease?.tag || `v${APP_VERSION}`}).</span>
                  </div>
                )}

                {updateStatus === 'available' && latestRelease && (
                  <div className="flex items-center justify-between gap-2 bg-indigo-500/10 border border-indigo-500/30 px-3 py-2 rounded-lg">
                    <div className="text-[11px] text-indigo-400 font-semibold">
                      New Release Available: <span className="font-mono font-bold">{latestRelease.tag}</span>
                      {latestRelease.name ? ` · ${latestRelease.name}` : ''}
                    </div>
                    <Button
                      size="sm"
                      onClick={() => window.open(latestRelease.url, '_blank')}
                      className="h-7 text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white gap-1 shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" /> Download
                    </Button>
                  </div>
                )}

                {updateStatus === 'error' && (
                  <div className="text-[11px] text-red-500 font-medium">
                    Update check failed: {updateError}
                  </div>
                )}

                {releaseHistory.length > 0 && (
                  <div className="pt-2 border-t border-border/60 space-y-1.5">
                    <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Existing Releases &amp; Rollback
                    </div>
                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                      {releaseHistory.map(rel => {
                        const isCurrent = rel.tag.replace(/^v/i, '') === APP_VERSION
                        return (
                          <div
                            key={rel.tag}
                            className="flex items-center justify-between gap-2 text-[11px] px-2.5 py-1.5 rounded-lg bg-background/60 border border-border/60"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono font-bold text-foreground">{rel.tag}</span>
                              {isCurrent && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-500 font-semibold">
                                  Current
                                </span>
                              )}
                              {rel.publishedAt && (
                                <span className="text-muted-foreground truncate">· {rel.publishedAt}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {rel.windowsUrl && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => window.open(rel.windowsUrl, '_blank')}
                                  className="h-6 px-2 text-[10px]"
                                >
                                  Win
                                </Button>
                              )}
                              {rel.macUrl && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => window.open(rel.macUrl, '_blank')}
                                  className="h-6 px-2 text-[10px]"
                                >
                                  Mac
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => window.open(rel.url, '_blank')}
                                className="h-6 px-1.5 text-[10px]"
                                title="Open release on GitHub"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="font-bold text-foreground text-xs uppercase tracking-wider">Quick Troubleshooting Guide</h3>
                <div className="p-3 rounded-xl bg-muted/30 border border-border flex flex-col gap-2 leading-relaxed text-muted-foreground">
                  <div>
                    <strong className="text-foreground">1. Customer sees &ldquo;Counter Offline&rdquo;:</strong> Keep this PurgePrint Desktop app open on your shop PC. It sends a live heartbeat every 30 seconds.
                  </div>
                  <div>
                    <strong className="text-foreground">2. Printer not printing:</strong> Check <em>Dual Printer Assignment</em> and make sure your physical printer (HP LaserJet / Epson / Canon) is selected instead of Microsoft Print to PDF.
                  </div>
                  <div>
                    <strong className="text-foreground">3. Windows-to-Windows LAN Sharing:</strong> Switch to the <strong>Local Wi-Fi</strong> tab to share a printer or forward jobs to another Windows PC on the same router. Allow Port 8631 in Settings → Firewall if blocked.
                  </div>
                  <div>
                    <strong className="text-foreground">4. Spam / Pending Queue Cleanup:</strong> Use the red <strong>Reject All</strong> button in the Print Queue to clear unwanted jobs and delete their cloud files immediately.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>

    {/* Printable Counter Standee Card (Full-Fledged A4 Portrait Fit) */}
    <div id="standee-print-area">
      <div
        style={{
          border: '2px solid #cbd5e1',
          borderRadius: '28px',
          width: '100%',
          height: '100%',
          margin: '0 auto',
          textAlign: 'center',
          background: '#ffffff',
          color: '#21252B',
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 8px 30px rgba(33, 37, 43, 0.08)',
        }}
      >
        {/* Top PurgePrint Banner */}
        <div
          style={{
            background: '#21252B',
            padding: '28px 36px',
            borderBottom: '6px solid #FF5722',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '18px',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1.5px solid rgba(255, 255, 255, 0.16)',
              padding: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#EFE8DD',
              flexShrink: 0,
            }}
          >
            <PurgePrintMark className="w-full h-full" />
          </div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '34px', fontWeight: 900, letterSpacing: '-0.8px', lineHeight: 1.05, color: '#ffffff' }}>
              Purge<span style={{ color: '#FF5722' }}>Print</span>
            </div>
            <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.14em', color: '#94a3b8', marginTop: '5px', textTransform: 'uppercase' }}>
              {printStandeeType === 'wifi'
                ? 'LOCAL WI-FI SELF-PRINT · AUTO-PURGING HUB'
                : 'INSTANT SELF-PRINT · AUTO-PURGING HUB'}
            </div>
          </div>
        </div>

        {/* Standee Body (Fills Remaining A4 Height) */}
        <div
          style={{
            flex: 1,
            padding: '32px 36px 28px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {/* Shop Name & Shop ID */}
          <div>
            <div style={{ fontSize: '34px', fontWeight: 900, color: '#21252B', textTransform: 'uppercase', letterSpacing: '0.02em', lineHeight: 1.12 }}>
              {shopName || 'PurgePrint Counter'}
            </div>
            {shopId && (
              <div
                style={{
                  display: 'inline-block',
                  marginTop: '10px',
                  padding: '5px 16px',
                  borderRadius: '999px',
                  background: '#f1f5f9',
                  border: '1px solid #e2e8f0',
                  fontSize: '13px',
                  fontWeight: 700,
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  color: '#475569',
                }}
              >
                Shop ID: {shopId}
              </div>
            )}
          </div>

          {/* Aesthetic QR Code with Viewfinder Corner Brackets & Centered Icon */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '18px' }}>
            <div
              style={{
                position: 'relative',
                padding: '24px',
                background: '#ffffff',
                borderRadius: '32px',
                border: '2px solid #e2e8f0',
                boxShadow: '0 10px 30px rgba(33, 37, 43, 0.08)',
              }}
            >
              {/* Signal-Orange L-shaped Viewfinder Brackets */}
              <span style={{ position: 'absolute', top: '12px', left: '12px', width: '26px', height: '26px', borderTop: '4px solid #FF5722', borderLeft: '4px solid #FF5722', borderTopLeftRadius: '10px' }} />
              <span style={{ position: 'absolute', top: '12px', right: '12px', width: '26px', height: '26px', borderTop: '4px solid #FF5722', borderRight: '4px solid #FF5722', borderTopRightRadius: '10px' }} />
              <span style={{ position: 'absolute', bottom: '12px', left: '12px', width: '26px', height: '26px', borderBottom: '4px solid #FF5722', borderLeft: '4px solid #FF5722', borderBottomLeftRadius: '10px' }} />
              <span style={{ position: 'absolute', bottom: '12px', right: '12px', width: '26px', height: '26px', borderBottom: '4px solid #FF5722', borderRight: '4px solid #FF5722', borderBottomRightRadius: '10px' }} />

              <div style={{ position: 'relative', width: '320px', height: '320px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <QRCodeSVG
                  value={printStandeeType === 'wifi' ? localPortalUrl : permanentCustomerUrl}
                  size={320}
                  level="H"
                  includeMargin={false}
                />
                {/* Centered PurgePrint Icon with White Halo */}
                <div
                  style={{
                    position: 'absolute',
                    width: '64px',
                    height: '64px',
                    borderRadius: '16px',
                    background: '#21252B',
                    border: '5px solid #ffffff',
                    boxShadow: '0 3px 12px rgba(0, 0, 0, 0.22)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '10px',
                    color: '#FF5722',
                  }}
                >
                  <PurgePrintMark className="w-full h-full" />
                </div>
              </div>
            </div>

            {/* Bold Scan Pill Label */}
            <div
              style={{
                display: 'inline-block',
                background: '#21252B',
                color: '#ffffff',
                fontSize: '15px',
                fontWeight: 800,
                letterSpacing: '0.1em',
                padding: '10px 26px',
                borderRadius: '999px',
                textTransform: 'uppercase',
              }}
            >
              SCAN WITH CAMERA TO PRINT
            </div>
          </div>

          {/* Bottom Steps, Privacy Trust Badge & Direct URL */}
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
            {/* Horizontal 3-Step Strip */}
            <div
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-around',
                gap: '10px',
                background: '#f8fafc',
                border: '1.5px solid #e2e8f0',
                borderRadius: '18px',
                padding: '16px 20px',
                fontSize: '15px',
                fontWeight: 700,
                color: '#21252B',
              }}
            >
              <span><span style={{ color: '#FF5722' }}>01</span> · Scan QR</span>
              <span style={{ color: '#94a3b8' }}>→</span>
              <span><span style={{ color: '#FF5722' }}>02</span> · Upload PDF / Photo</span>
              <span style={{ color: '#94a3b8' }}>→</span>
              <span><span style={{ color: '#FF5722' }}>03</span> · Pay &amp; Collect</span>
            </div>

            {/* Trust Badge */}
            <div
              style={{
                display: 'inline-block',
                background: '#FFF7ED',
                border: '1.5px solid #FED7AA',
                color: '#C2410C',
                borderRadius: '999px',
                padding: '8px 20px',
                fontSize: '14px',
                fontWeight: 700,
              }}
            >
              No WhatsApp Needed · Files Auto-Deleted After Printing
            </div>

            {/* Direct Upload URL Footer Bar */}
            <div
              style={{
                width: '100%',
                borderTop: '1.5px solid #e2e8f0',
                paddingTop: '14px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '13.5px',
                fontWeight: 600,
                color: '#475569',
                wordBreak: 'break-all',
              }}
            >
              {printStandeeType === 'wifi' ? localPortalUrl : permanentCustomerUrl}
            </div>
          </div>
        </div>
      </div>
    </div>

      {/* Counter Dynamic UPI QR Modal */}
      {upiQrModalJob && (() => {
        const amt = calculateJobCost(upiQrModalJob, pricing)
        const token = upiQrModalJob.token || generatePickupToken(upiQrModalJob.id)
        const isValidVpa = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(shopUpiId.trim())
        const upiUri = isValidVpa
          ? buildUpiPaymentUri(shopUpiId.trim(), shopPayeeName.trim() || shopName || 'PurgePrint Shop', amt, `PurgePrint Order #${token}`)
          : ''
        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setUpiQrModalJob(null)}
          >
            <div
              className="bg-[#FAF7F0] dark:bg-[#1E293B] border border-[#E4DCCE] dark:border-[#334155] rounded-2xl p-5 w-full max-w-xs shadow-xl flex flex-col items-center gap-3 text-slate-900 dark:text-[#F8FAFC]"
              onClick={e => e.stopPropagation()}
            >
              <div className="w-full flex items-center justify-between pb-2 border-b border-[#E4DCCE] dark:border-[#334155]">
                <span className="text-sm font-bold">Scan &amp; Pay via UPI</span>
                <button
                  type="button"
                  onClick={() => setUpiQrModalJob(null)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]"
                >
                  Close
                </button>
              </div>
              <div className="text-xs font-mono text-slate-600 dark:text-[#94A3B8]">Order #{token}</div>
              <div className="text-2xl font-black text-slate-900 dark:text-[#F8FAFC]">
                {pricing.currency}{amt.toFixed(2)}
              </div>
              {isValidVpa ? (
                <>
                  <div className="p-3 bg-white rounded-xl border border-[#E4DCCE] dark:border-[#334155]">
                    <QRCodeSVG value={upiUri} size={180} level="M" includeMargin={false} />
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] text-center">
                    {shopUpiId.trim()}
                  </div>
                </>
              ) : (
                <div className="w-full p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-200 text-xs text-center">
                  Configure a valid Shop UPI ID in Settings &rarr; Payments &amp; UPI first.
                </div>
              )}
              <Button
                size="sm"
                disabled={!isValidVpa}
                onClick={() => {
                  updateJobField(upiQrModalJob.id, { payment_status: 'paid_upi' })
                  setUpiQrModalJob(null)
                }}
                className="w-full h-9 text-xs bg-[#FF5722] hover:bg-[#E64A19] text-white font-semibold rounded-xl disabled:opacity-50"
              >
                Mark Paid (UPI)
              </Button>
            </div>
          </div>
        )
      })()}
      {/* Delete All Print Jobs Modal */}
      {showDeleteAllModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowDeleteAllModal(false)}
        >
          <div
            className="bg-card border border-border rounded-2xl p-5 w-full max-w-sm shadow-xl flex flex-col gap-3"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-red-500 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Delete All Print Jobs
              </span>
              <button
                type="button"
                onClick={() => setShowDeleteAllModal(false)}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              This will permanently clear all <span className="font-bold text-foreground">{jobs.length}</span> print jobs from your queue history. Type{' '}
              <span className="font-mono font-bold text-foreground">DELETE</span> below to confirm.
            </p>
            <Input
              value={deleteAllConfirmText}
              onChange={e => setDeleteAllConfirmText(e.target.value)}
              placeholder="Type DELETE to confirm"
              className="h-9 text-xs font-mono"
              autoFocus
            />
            <div className="flex items-center justify-end gap-2 pt-1">
              <Button size="sm" variant="outline" onClick={() => setShowDeleteAllModal(false)} className="h-8 text-xs">
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={deleteAllConfirmText !== 'DELETE' || isDeletingAll}
                onClick={async () => {
                  setIsDeletingAll(true)
                  try {
                    if (shopId) {
                      await purgeApi.deleteAllJobs(shopId).catch(() => 0)
                      invalidatePrintedHistoryCache()
                    }
                    if (hasTauriRuntime()) {
                      const localPending = jobs.filter(j => j.channel !== 'cloud' && j.status === 'pending')
                      for (const lj of localPending) {
                        await invoke('cancel_job', { jobId: Number(lj.id) }).catch(() => {})
                      }
                    }
                    for (const url of jobBlobCacheRef.current.values()) {
                      if (url.startsWith('blob:')) URL.revokeObjectURL(url)
                    }
                    jobBlobCacheRef.current.clear()
                    setJobThumbs({})
                    setJobs([])
                    localStorage.removeItem('auraprint_jobs_history')
                    localStorage.removeItem('purgeprint_jobs_history')
                    setShowDeleteAllModal(false)
                    setDeleteAllConfirmText('')
                  } finally {
                    setIsDeletingAll(false)
                  }
                }}
                className="h-8 text-xs bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-40"
              >
                {isDeletingAll ? 'Deleting…' : 'Confirm Delete All'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
