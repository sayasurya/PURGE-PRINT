import { useEffect, useState, type ReactNode } from 'react'
import { ShieldCheck, Lock, AlertCircle, ArrowRight } from 'lucide-react'
import { purgeApi } from '../api/client'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { PurgePrintMark } from './PurgePrintMark'

type AdminRouteProps = {
  children: ReactNode
}

export const SUPER_ADMIN_EMAIL = 'suryasaya096@gmail.com'

export default function AdminRoute({ children }: AdminRouteProps) {
  const [authLoading, setAuthLoading] = useState(true)
  const [adminToken, setAdminToken] = useState<string | null>(null)
  const [emailInput, setEmailInput] = useState(SUPER_ADMIN_EMAIL)
  const [passwordInput, setPasswordInput] = useState('')
  const [authError, setAuthError] = useState('')
  const [isSigningIn, setIsSigningIn] = useState(false)

  useEffect(() => {
    const savedToken = localStorage.getItem('purgeprint_admin_token')
    if (savedToken) {
      // Validate token with analytics endpoint
      purgeApi
        .fetchAdminAnalytics(savedToken)
        .then(() => {
          setAdminToken(savedToken)
        })
        .catch(() => {
          localStorage.removeItem('purgeprint_admin_token')
          setAdminToken(null)
        })
        .finally(() => {
          setAuthLoading(false)
        })
    } else {
      setAuthLoading(false)
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError('')
    setIsSigningIn(true)

    const cleanEmail = emailInput.trim().toLowerCase()
    if (cleanEmail !== SUPER_ADMIN_EMAIL.toLowerCase()) {
      setAuthError(`Access restricted exclusively to ${SUPER_ADMIN_EMAIL}`)
      setIsSigningIn(false)
      return
    }

    try {
      const data = await purgeApi.adminLogin(cleanEmail, passwordInput)
      if (data.token) {
        localStorage.setItem('purgeprint_admin_token', data.token)
        setAdminToken(data.token)
      } else {
        throw new Error('Failed to acquire token')
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Invalid admin password')
    } finally {
      setIsSigningIn(false)
    }
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#303841] flex flex-col items-center justify-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-[#EFE8DD] flex items-center justify-center shadow-2xl p-2">
          <PurgePrintMark className="w-10 h-10 text-[#303841]" />
        </div>
        <span className="text-xs font-semibold text-[#EFE8DD]/70 uppercase tracking-wider animate-pulse">
          Verifying Super Admin Session…
        </span>
      </div>
    )
  }

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#303841] text-[#EFE8DD] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#252c34] border border-[#76ABAE]/30 rounded-2xl p-7 shadow-2xl flex flex-col gap-6">
          <div className="flex flex-col items-center text-center gap-2">
            <div className="w-12 h-12 rounded-xl bg-[#76ABAE]/20 border border-[#76ABAE]/30 flex items-center justify-center text-[#76ABAE]">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[#EFE8DD]">Platform Super Admin</h1>
            <p className="text-xs text-[#EFE8DD]/60">
              Private analytics &amp; multi-tenant shop control portal
            </p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-4 text-xs">
            {authError && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center gap-2 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="font-semibold text-[#EFE8DD]/80">Super Admin Email</label>
              <Input
                type="email"
                value={emailInput}
                disabled
                className="bg-[#303841] border-[#76ABAE]/30 text-[#76ABAE] font-mono text-xs cursor-not-allowed opacity-90"
              />
              <span className="text-[10px] text-[#EFE8DD]/40">
                Locked to authorized platform owner account
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="font-semibold text-[#EFE8DD]/80">Admin Password</label>
              <Input
                type="password"
                required
                value={passwordInput}
                onChange={e => setPasswordInput(e.target.value)}
                placeholder="Enter admin password…"
                className="bg-[#303841] border-[#76ABAE]/30 text-[#EFE8DD] text-xs focus:ring-2 focus:ring-[#FF5722]"
                autoFocus
              />
            </div>

            <Button
              type="submit"
              disabled={isSigningIn}
              className="mt-2 bg-[#FF5722] hover:bg-[#E64A19] text-white font-bold h-10 gap-2 transition-all shadow-lg"
            >
              {isSigningIn ? (
                'Authenticating…'
              ) : (
                <>
                  <Lock className="w-4 h-4" /> Enter Admin Console <ArrowRight className="w-4 h-4 ml-auto" />
                </>
              )}
            </Button>
          </form>

          <div className="pt-4 border-t border-[#76ABAE]/10 flex items-center justify-between text-[11px] text-[#EFE8DD]/40">
            <span>Edge Security: Cloudflare D1 + Worker</span>
            <span>Zero-Trust Encrypted</span>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
