// PurgePrint Cloudflare Edge API Client (Workers + D1 + R2)
// Replaces Supabase with high-performance edge compute & auto-expiring storage

export const CLOUDFLARE_WORKER_URL = 'https://purgeprint.sayasurya15.workers.dev'

export function getApiBaseUrl(): string {
  // If running in Tauri desktop or local file context, point to live Cloudflare Worker
  if (typeof window !== 'undefined') {
    const isTauri = Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__)
    if (isTauri || window.location.protocol === 'file:' || window.location.port === '1420') {
      return CLOUDFLARE_WORKER_URL
    }
  }
  return ''
}

export type ShopRecord = {
  shop_id: string
  shop_name: string
  shop_code?: string | null
  owner_name?: string
  owner_email?: string
  device_id?: string
  status?: string
  last_active_at?: number | null
  created_at?: string
}

export type StaffMember = {
  id: string
  shop_id: string
  name: string
  role: string
  is_active: number
  created_at: string
}

export type CloudPrintJob = {
  id: string
  shop_id: string
  customer_name: string
  customer_phone?: string
  file_key: string
  file_name: string
  file_size: number
  content_type: string
  pages: number
  copies: number
  color_mode: 'bw' | 'color'
  paper_size: string
  orientation: string
  is_card: number
  card_layout?: string
  total_price: number
  payment_status: string
  status: 'pending' | 'printed' | 'rejected'
  client_session_id?: string
  thumbnail_data?: string | null
  created_at: string
}

export type AdminAnalyticsSummary = {
  total_shops: number
  total_prints: number
  total_pages: number
  total_scans: number
  total_revenue: number
}

export type AdminShopItem = {
  shop_id: string
  shop_name: string
  owner_name: string
  owner_email: string
  status: string
  last_active_at: number
  created_at: string
  prints_count: number
  scans_count: number
  revenue_amount: number
  pending_jobs: number
  is_live: boolean
}

export type AdminRecentJob = {
  id: string
  shop_id: string
  customer_name: string
  file_name: string
  pages: number
  copies: number
  color_mode: string
  is_card: number
  total_price: number
  status: string
  created_at: string
}

export type AdminAnalyticsResponse = {
  ok: boolean
  summary: AdminAnalyticsSummary
  shops: AdminShopItem[]
  recent_activity: AdminRecentJob[]
  generated_at: string
}

export function isShopLive(lastActiveAt?: number | string | null): boolean {
  if (!lastActiveAt) return false
  const ts = typeof lastActiveAt === 'string' ? new Date(lastActiveAt).getTime() : lastActiveAt
  if (!ts || Number.isNaN(ts)) return false
  return Date.now() - ts <= 90_000
}

export const SHOP_TOKEN_KEY = 'purgeprint_shop_token'

export function getShopToken(): string {
  if (typeof window === 'undefined') return ''
  return localStorage.getItem(SHOP_TOKEN_KEY) || ''
}

export function setShopToken(token: string): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(SHOP_TOKEN_KEY, token)
}

export function clearShopToken(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(SHOP_TOKEN_KEY)
}

function shopAuthHeaders(): Record<string, string> {
  const token = getShopToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

export const purgeApi = {
  getGoogleLoginUrl(redirectTo: string): string {
    return `${CLOUDFLARE_WORKER_URL}/api/auth/google/start?redirect_to=${encodeURIComponent(redirectTo)}`
  },

  async getAuthMe(): Promise<{
    ok: boolean
    user: { email: string; name: string; picture?: string; role: string; shop_id?: string }
    shop: ShopRecord | null
  }> {
    const base = getApiBaseUrl()
    const token = getShopToken()
    if (!token) throw new Error('Not signed in')
    const res = await fetch(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Session expired')
    }
    return data
  },

  async signupOwner(payload: {
    email: string
    password: string
    confirmPassword: string
  }): Promise<{ ok: boolean; token: string }> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; token?: string; error?: string }
    if (!res.ok || !data.ok || !data.token) {
      throw new Error(data.error || 'Could not create account.')
    }
    return { ok: true, token: data.token }
  },

  async loginOwner(payload: {
    email: string
    password: string
  }): Promise<{ ok: boolean; token: string }> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; token?: string; error?: string }
    if (!res.ok || !data.ok || !data.token) {
      throw new Error(data.error || 'Invalid email or password.')
    }
    return { ok: true, token: data.token }
  },

  async loginStaff(payload: {
    shop_code: string
    pin: string
  }): Promise<{ ok: boolean; token: string }> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/auth/staff-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; token?: string; error?: string }
    if (!res.ok || !data.ok || !data.token) {
      throw new Error(data.error || 'Invalid Shop Code or Staff PIN.')
    }
    return { ok: true, token: data.token }
  },

  async listStaff(shopId?: string): Promise<{ ok: boolean; shop_id: string; shop_code: string; staff: StaffMember[] }> {
    const base = getApiBaseUrl()
    const qs = shopId ? `?shop_id=${encodeURIComponent(shopId)}` : ''
    const res = await fetch(`${base}/api/shop/staff${qs}`, {
      headers: { ...shopAuthHeaders() },
    })
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean
      shop_id?: string
      shop_code?: string
      staff?: StaffMember[]
      error?: string
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Failed to load staff list.')
    }
    return {
      ok: true,
      shop_id: data.shop_id || '',
      shop_code: data.shop_code || '',
      staff: data.staff || [],
    }
  },

  async createStaff(payload: { name: string; pin: string; shopId?: string }): Promise<{ ok: boolean; staff: StaffMember }> {
    const base = getApiBaseUrl()
    const qs = payload.shopId ? `?shop_id=${encodeURIComponent(payload.shopId)}` : ''
    const res = await fetch(`${base}/api/shop/staff${qs}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...shopAuthHeaders() },
      body: JSON.stringify({ name: payload.name, pin: payload.pin }),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; staff?: StaffMember; error?: string }
    if (!res.ok || !data.ok || !data.staff) {
      throw new Error(data.error || 'Failed to add staff member.')
    }
    return { ok: true, staff: data.staff }
  },

  async toggleStaffActive(id: string, is_active: boolean, shopId?: string): Promise<void> {
    const base = getApiBaseUrl()
    const qs = shopId ? `?shop_id=${encodeURIComponent(shopId)}` : ''
    const res = await fetch(`${base}/api/shop/staff/${encodeURIComponent(id)}${qs}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...shopAuthHeaders() },
      body: JSON.stringify({ is_active }),
    })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      throw new Error(data.error || 'Failed to update staff status.')
    }
  },

  async deleteStaff(id: string, shopId?: string): Promise<void> {
    const base = getApiBaseUrl()
    const qs = shopId ? `?shop_id=${encodeURIComponent(shopId)}` : ''
    const res = await fetch(`${base}/api/shop/staff/${encodeURIComponent(id)}${qs}`, {
      method: 'DELETE',
      headers: { ...shopAuthHeaders() },
    })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      throw new Error(data.error || 'Failed to delete staff member.')
    }
  },

  // Register or update shop info (requires Google OAuth session)
  async registerOrUpdateShop(data: {
    shop_id: string
    shop_name: string
    owner_name?: string
    owner_email?: string
    device_id?: string
  }): Promise<{ ok: boolean; shop_id: string; shop_name: string }> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/shops/register-or-update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...shopAuthHeaders() },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }))
      throw new Error(err.error || 'Failed to register shop')
    }
    return res.json()
  },

  // Desktop counter ping (every 30s)
  async sendHeartbeat(shopId: string): Promise<void> {
    const base = getApiBaseUrl()
    await fetch(`${base}/api/shops/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...shopAuthHeaders() },
      body: JSON.stringify({ shop_id: shopId }),
    }).catch(() => {})
  },

  // Check shop status for customer upload portal
  async getShopStatus(shopId: string): Promise<{ ok: boolean; shop?: ShopRecord; is_live: boolean }> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/shops/${encodeURIComponent(shopId)}/status`)
    if (!res.ok) return { ok: false, is_live: false }
    return res.json()
  },

  // Customer uploads file to Cloudflare R2 + metadata to D1
  async uploadJob(formData: FormData): Promise<{ ok: boolean; job_id: string; message: string }> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/jobs/upload`, {
      method: 'POST',
      body: formData,
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }))
      throw new Error(err.error || 'Failed to upload document')
    }
    return res.json()
  },

  // Shopkeeper queries incoming jobs (strictly requires Google OAuth ownership of shopId)
  async fetchJobs(shopId: string, status = 'pending'): Promise<CloudPrintJob[]> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/jobs/${encodeURIComponent(shopId)}?status=${encodeURIComponent(status)}`, {
      headers: shopAuthHeaders(),
    })
    if (res.status === 401 || res.status === 403) {
      const err = await res.json().catch(() => ({ error: 'Unauthorized' }))
      throw new Error(err.error || 'Unauthorized')
    }
    if (!res.ok) return []
    const data = await res.json()
    return data.jobs || []
  },

  // Download raw file bytes from R2
  async downloadJobBytes(jobId: string): Promise<Uint8Array> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/jobs/${encodeURIComponent(jobId)}/download`, {
      headers: shopAuthHeaders(),
    })
    if (!res.ok) throw new Error(`Download failed: ${res.statusText}`)
    const arrayBuffer = await res.arrayBuffer()
    return new Uint8Array(arrayBuffer)
  },

  // Get direct file URL for preview (includes token if available)
  getJobDownloadUrl(jobId: string, overrideToken?: string): string {
    const base = getApiBaseUrl()
    const token = overrideToken || getShopToken() || (typeof window !== 'undefined' ? localStorage.getItem('purgeprint_admin_token') || '' : '')
    const qs = token ? `?token=${encodeURIComponent(token)}` : ''
    return `${base}/api/jobs/${encodeURIComponent(jobId)}/download${qs}`
  },

  // Update status (printed / rejected) -> triggers instant R2 auto-deletion
  async updateJobStatus(jobId: string, status: 'printed' | 'rejected'): Promise<void> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/jobs/${encodeURIComponent(jobId)}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...shopAuthHeaders() },
      body: JSON.stringify({ status }),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err.error || 'Failed to update job status')
    }
  },

  // Reject all pending jobs
  async rejectAllPending(shopId: string): Promise<number> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/jobs/reject-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...shopAuthHeaders() },
      body: JSON.stringify({ shop_id: shopId }),
    })
    if (!res.ok) return 0
    const data = await res.json()
    return data.rejected_count || 0
  },

  // Permanently delete all jobs for a shop from D1 + R2
  async deleteAllJobs(shopId: string): Promise<number> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/jobs/delete-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...shopAuthHeaders() },
      body: JSON.stringify({ shop_id: shopId }),
    })
    if (!res.ok) return 0
    const data = await res.json()
    return data.deleted_count || 0
  },

  // Admin authentication (exclusive to suryasaya096@gmail.com)
  async adminLogin(email: string, password: string): Promise<{ ok: boolean; token: string; admin: { email: string; role: string } }> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Invalid admin credentials')
    }
    return data
  },

  // Admin real-time analytics fetch
  async fetchAdminAnalytics(token: string): Promise<AdminAnalyticsResponse> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/admin/analytics`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Failed to fetch admin analytics')
    }
    return data
  },

  async publishAdminNotice(
    token: string,
    message: string,
    targetShopId?: string | null
  ): Promise<{ ok: boolean; target_shop_id: string | null; message: string }> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/admin/notice`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ message, target_shop_id: targetShopId || null }),
    })
    const data = await res.json()
    if (!res.ok || !data.ok) {
      throw new Error(data.error || 'Failed to publish notice')
    }
    return data
  },

  async fetchShopNotice(
    shopId: string
  ): Promise<{ id: number; target_shop_id: string | null; message: string; created_at: string } | null> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/shops/notice?shop_id=${encodeURIComponent(shopId)}`)
    if (!res.ok) return null
    const data = await res.json()
    return data?.notice || null
  },

  async fetchAdminNotices(
    token: string
  ): Promise<Array<{ id: number; target_shop_id: string | null; message: string; active: number; created_at: string }>> {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/api/admin/notices`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return []
    const data = await res.json()
    return data?.notices || []
  },
}
