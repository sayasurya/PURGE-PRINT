import React, { useState } from 'react'
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  MessageCircle,
  ShieldAlert,
} from 'lucide-react'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { navigateTo, siteConfig } from '../../config/siteConfig'
import { PurgePrintMark } from '../../components/PurgePrintMark'
import { purgeApi } from '../../api/client'

interface ShopLoginViewProps {
  authError: string
  authBusy: boolean
  onGoogleLogin: () => void
  onTokenLogin: (token: string) => Promise<void>
}

type AuthTab = 'owner' | 'staff'
type OwnerMode = 'signin' | 'signup'

const GoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
)

export const ShopLoginView: React.FC<ShopLoginViewProps> = ({
  authError,
  authBusy,
  onGoogleLogin,
  onTokenLogin,
}) => {
  const [tab, setTab] = useState<AuthTab>('owner')
  const [ownerMode, setOwnerMode] = useState<OwnerMode>('signin')
  const [localError, setLocalError] = useState('')
  const [busy, setBusy] = useState(false)

  // Owner email/password state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Staff PIN state
  const [shopCode, setShopCode] = useState('')
  const [staffPin, setStaffPin] = useState('')

  const displayError = localError || authError
  const passwordsMismatch =
    ownerMode === 'signup' && confirmPassword.length > 0 && password !== confirmPassword
  const passwordTooShort =
    ownerMode === 'signup' && password.length > 0 && password.length < 8

  const switchTab = (next: AuthTab) => {
    setTab(next)
    setLocalError('')
  }

  const switchOwnerMode = (next: OwnerMode) => {
    setOwnerMode(next)
    setLocalError('')
    setPassword('')
    setConfirmPassword('')
  }

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError('')
    const normalizedEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setLocalError('Please enter a valid email address.')
      return
    }
    if (ownerMode === 'signup') {
      if (password.length < 8) {
        setLocalError('Password must be at least 8 characters long.')
        return
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.')
        return
      }
    } else if (!password) {
      setLocalError('Please enter your password.')
      return
    }

    setBusy(true)
    try {
      const res =
        ownerMode === 'signup'
          ? await purgeApi.signupOwner({
              email: normalizedEmail,
              password,
              confirmPassword,
            })
          : await purgeApi.loginOwner({
              email: normalizedEmail,
              password,
            })
      await onTokenLogin(res.token)
    } catch (err: unknown) {
      setLocalError(err instanceof Error ? err.message : 'Authentication failed.')
    } finally {
      setBusy(false)
    }
  }

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError('')
    const code = shopCode.trim().toUpperCase()
    const pin = staffPin.trim()
    if (!code) {
      setLocalError('Please enter your Shop Code (e.g. PP-4821).')
      return
    }
    if (!/^\d{4,6}$/.test(pin)) {
      setLocalError('Staff PIN must be 4 to 6 digits.')
      return
    }

    setBusy(true)
    try {
      const res = await purgeApi.loginStaff({ shop_code: code, pin })
      await onTokenLogin(res.token)
    } catch (err: unknown) {
      setLocalError(err instanceof Error ? err.message : 'Invalid Shop Code or Staff PIN.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#EFE8DD] text-[#303841] flex flex-col justify-between p-4 sm:p-6 relative">
      {/* Top-Left Back Link */}
      <div className="mx-auto w-full max-w-6xl">
        <button
          type="button"
          onClick={() => navigateTo('/')}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#303841]/80 hover:bg-[#303841]/10 hover:text-[#303841] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to PurgePrint
        </button>
      </div>

      {/* Centered Fixed-Width Login Card */}
      <div className="mx-auto w-full max-w-[430px] my-auto py-6">
        <div className="w-full rounded-3xl border border-[#76ABAE]/30 bg-white p-6 sm:p-7 shadow-xl flex flex-col gap-4">
          {/* Header Lockup */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl shadow-sm bg-[#181C24] p-2 flex items-center justify-center shrink-0">
              <PurgePrintMark className="w-full h-full text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-[#21252B]">Shopkeeper Sign In</h1>
              <p className="text-xs text-[#64748B]">Access your counter queue &amp; QR standee</p>
            </div>
          </div>

          {/* 2-Tab Switcher: Owner | Staff PIN */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#EFE8DD]/75 p-1">
            {(
              [
                { id: 'owner', label: 'Owner' },
                { id: 'staff', label: 'Staff PIN' },
              ] as const
            ).map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`rounded-lg py-2 text-xs font-semibold transition-all cursor-pointer ${
                  tab === item.id
                    ? 'bg-white text-[#21252B] shadow-sm'
                    : 'text-[#303841]/70 hover:text-[#21252B]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {displayError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <span>{displayError}</span>
            </div>
          )}

          {tab === 'owner' && (
            <div className="space-y-3.5">
              {/* Sign In | Sign Up Mode Toggle */}
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-semibold text-[#21252B]">
                  {ownerMode === 'signin' ? 'Sign in with email' : 'Create owner account'}
                </span>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => switchOwnerMode('signin')}
                    className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                      ownerMode === 'signin'
                        ? 'bg-white text-[#21252B] shadow-sm'
                        : 'text-slate-500 hover:text-[#21252B]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => switchOwnerMode('signup')}
                    className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                      ownerMode === 'signup'
                        ? 'bg-white text-[#21252B] shadow-sm'
                        : 'text-slate-500 hover:text-[#21252B]'
                    }`}
                  >
                    Sign Up
                  </button>
                </div>
              </div>

              <form onSubmit={handleOwnerSubmit} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-[#303841] block mb-1">Email</label>
                  <Input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="owner@printshop.com"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[#303841] block mb-1">
                    Password
                    {ownerMode === 'signup' && (
                      <span className="font-normal text-slate-500 ml-1">(min 8 chars)</span>
                    )}
                  </label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={ownerMode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {passwordTooShort && (
                    <p className="text-[11px] text-amber-600 mt-1">
                      Password must be at least 8 characters.
                    </p>
                  )}
                </div>

                {ownerMode === 'signup' && (
                  <div>
                    <label className="text-xs font-semibold text-[#303841] block mb-1">
                      Re-enter Password
                    </label>
                    <div className="relative">
                      <Input
                        type={showConfirmPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className="pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(v => !v)}
                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {passwordsMismatch && (
                      <p className="text-[11px] text-red-600 mt-1">Passwords do not match.</p>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  disabled={busy || authBusy || passwordsMismatch}
                  className="w-full h-10 font-semibold gap-2 text-sm bg-[#FF5722] hover:bg-[#E64A19] text-white shadow-sm cursor-pointer"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {ownerMode === 'signup' ? 'Create Account' : 'Sign In'}
                </Button>
              </form>

              {/* OR Divider */}
              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200" />
                <span className="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  OR
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              {/* Continue with Google */}
              <Button
                type="button"
                variant="outline"
                onClick={onGoogleLogin}
                disabled={authBusy || busy}
                className="w-full h-10 font-semibold gap-2.5 text-sm bg-white hover:bg-slate-50 text-[#21252B] border-slate-300 shadow-sm cursor-pointer"
              >
                {authBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Connecting to Google…
                  </>
                ) : (
                  <>
                    <GoogleIcon className="w-4 h-4" />
                    Continue with Google
                  </>
                )}
              </Button>

              <p className="text-center text-xs text-slate-500 pt-0.5">
                {ownerMode === 'signin' ? (
                  <>
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchOwnerMode('signup')}
                      className="font-semibold text-[#FF5722] hover:underline cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => switchOwnerMode('signin')}
                      className="font-semibold text-[#FF5722] hover:underline cursor-pointer"
                    >
                      Sign In
                    </button>
                  </>
                )}
              </p>
            </div>
          )}

          {tab === 'staff' && (
            <form onSubmit={handleStaffLogin} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-[#303841] block mb-1">Shop Code</label>
                <Input
                  type="text"
                  value={shopCode}
                  onChange={e => setShopCode(e.target.value.toUpperCase())}
                  placeholder="PP-4821"
                  className="font-mono uppercase tracking-wider"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#303841] block mb-1">
                  Staff PIN <span className="font-normal text-slate-500">(4–6 digits)</span>
                </label>
                <Input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={staffPin}
                  onChange={e => setStaffPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••"
                  className="font-mono tracking-widest"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={busy}
                className="w-full h-10 font-semibold gap-2 text-sm bg-[#21252B] hover:bg-[#FF5722] text-white cursor-pointer"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                Sign In as Staff
              </Button>
              <p className="text-[11px] text-center text-slate-500 leading-relaxed">
                Ask your shop owner for the Shop Code and your assigned Staff PIN.
              </p>
            </form>
          )}

          <p className="text-[11px] text-center text-[#303841]/60 leading-relaxed border-t border-slate-100 pt-3">
            Your shop&apos;s print queue is private to your counter. Customer files auto-purge after printing.
          </p>
        </div>
      </div>

      {/* Bottom-Right WhatsApp Support */}
      <div className="fixed bottom-5 right-5 z-40">
        <a
          href={siteConfig.support.whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-[#1EBE5D] transition-colors"
        >
          <MessageCircle className="h-4 w-4" />
          WhatsApp Support
        </a>
      </div>
    </div>
  )
}
