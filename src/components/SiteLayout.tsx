import React, { useEffect, useRef, useState } from 'react'
import { Globe, Menu, X } from 'lucide-react'
import { navigateTo, siteConfig } from '../config/siteConfig'
import { t, useLang } from '../lib/i18n'
import { PurgePrintMark, PurgePrintWordmark } from './PurgePrintMark'
import { PageScrollBackdrop, ScrollProgressBar } from './ScrollParallax'

interface SiteLayoutProps {
  children: React.ReactNode
  activePath?: string
}

export const SiteLayout: React.FC<SiteLayoutProps> = ({ children, activePath = '/' }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [lang, setLang] = useLang()
  const headerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 20)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false)
    }
    const onPointerDown = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [mobileMenuOpen])

  const navItems = [
    { label: t(lang, 'nav_home'), path: '/' },
    { label: t(lang, 'nav_tools'), path: '/tools' },
    { label: t(lang, 'nav_download'), path: '/download' },
    { label: t(lang, 'nav_guides'), path: '/guides' },
    { label: t(lang, 'nav_help'), path: '/help' },
  ]

  const isNavActive = (path: string) =>
    path === '/' ? activePath === '/' : activePath.startsWith(path)

  const go = (path: string) => {
    setMobileMenuOpen(false)
    navigateTo(path)
  }

  const toggleLang = () => {
    setLang(lang === 'en' ? 'hi' : 'en')
  }

  return (
    <div className="relative min-h-screen bg-[#EFE8DD] text-[#303841] antialiased selection:bg-[#FF5722] selection:text-white flex flex-col">
      <ScrollProgressBar />
      <PageScrollBackdrop />
      {/* Floating Pill Glassmorphic Header */}
      <header
        ref={headerRef}
        className="fixed top-4 left-0 right-0 z-50 mx-auto w-[calc(100%-32px)] max-w-[1120px] pointer-events-none"
      >
        <div
          className="pointer-events-auto flex items-center justify-between gap-3 rounded-full transition-[background-color,border-color,box-shadow] duration-200"
          style={{
            padding: '10px 14px 10px 18px',
            backgroundColor: scrolled ? 'rgba(255, 255, 255, 0.82)' : 'rgba(255, 255, 255, 0.68)',
            backdropFilter: 'blur(18px) saturate(180%)',
            WebkitBackdropFilter: 'blur(18px) saturate(180%)',
            border: scrolled
              ? '1px solid rgba(255, 255, 255, 0.85)'
              : '1px solid rgba(255, 255, 255, 0.75)',
            boxShadow: scrolled
              ? 'inset 0 1px 1px rgba(255, 255, 255, 0.95), 0 0 0 1px rgba(15, 23, 42, 0.06), 0 12px 34px rgba(15, 23, 42, 0.11)'
              : 'inset 0 1px 1px rgba(255, 255, 255, 0.9), 0 8px 30px rgba(15, 23, 42, 0.06)',
          }}
        >
          {/* Left: Brand Lockup */}
          <button
            type="button"
            onClick={() => go('/')}
            aria-label="PurgePrint — home"
            className="flex min-w-0 items-center gap-2.5 text-left group cursor-pointer rounded-full"
          >
            <span
              className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-[#181C24] text-white transition-transform duration-200 group-hover:scale-[1.03]"
              style={{
                boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 2px 8px rgba(15, 23, 42, 0.16)',
              }}
            >
              <PurgePrintMark className="h-[22px] w-[22px]" />
            </span>
            <span className="flex min-w-0 flex-col">
              <PurgePrintWordmark
                className="text-[15px] sm:text-base leading-tight"
                textColorClass="text-[#21252B]"
              />
              <span className="truncate text-[11px] font-medium leading-[1.15] text-[#64748B]">
                Auto-Purging Print Hub
              </span>
            </span>
          </button>

          {/* Center: Primary Navigation */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-4 lg:gap-7 xl:gap-8">
            {navItems.map(item => {
              const isActive = isNavActive(item.path)
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => go(item.path)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1 text-[14px] font-medium transition-colors duration-200 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'text-[#111827] font-semibold'
                      : 'text-[#475569] hover:text-[#111827]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-1/2 -bottom-0.5 h-1 w-1 -translate-x-1/2 rounded-full bg-[#FF5722]"
                    />
                  )}
                </button>
              )
            })}
          </nav>

          {/* Right: Language Toggle + Shopkeeper Portal CTA + Mobile Menu */}
          <div className="flex shrink-0 items-center gap-1.5 lg:gap-3">
            <button
              type="button"
              onClick={toggleLang}
              aria-label={lang === 'en' ? 'Switch language to Hindi' : 'Switch language to English'}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[14px] font-medium text-[#475569] hover:text-[#111827] hover:bg-slate-900/[0.04] transition-colors duration-200 cursor-pointer whitespace-nowrap"
            >
              <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{lang === 'en' ? 'हिंदी' : 'English'}</span>
            </button>

            <button
              type="button"
              onClick={() => go('/shop-panel')}
              className="hidden md:inline-flex items-center justify-center rounded-full bg-[#21252B] px-4 lg:px-5 py-2.5 text-[14px] font-semibold leading-none text-white transition-all duration-200 hover:bg-[#FF5722] hover:-translate-y-0.5 active:translate-y-0 cursor-pointer whitespace-nowrap"
              style={{
                boxShadow:
                  'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 4px 12px rgba(15, 23, 42, 0.14)',
              }}
            >
              {t(lang, 'nav_portal')}
            </button>

            <button
              type="button"
              aria-label="Toggle Menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-dropdown"
              onClick={() => setMobileMenuOpen(v => !v)}
              className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-full bg-slate-900/[0.05] text-[#21252B] hover:bg-slate-900/[0.1] transition-colors duration-200 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Frosted-Glass Dropdown Card */}
        {mobileMenuOpen && (
          <div
            id="mobile-nav-dropdown"
            className="pointer-events-auto md:hidden mt-2.5 rounded-3xl p-3 transition-all duration-200"
            style={{
              backgroundColor: scrolled ? 'rgba(255, 255, 255, 0.90)' : 'rgba(255, 255, 255, 0.80)',
              backdropFilter: 'blur(20px) saturate(180%)',
              WebkitBackdropFilter: 'blur(20px) saturate(180%)',
              border: scrolled
                ? '1px solid rgba(15, 23, 42, 0.08)'
                : '1px solid rgba(255, 255, 255, 0.78)',
              boxShadow:
                'inset 0 1px 1px rgba(255, 255, 255, 0.92), 0 16px 40px rgba(15, 23, 42, 0.12)',
            }}
          >
            <nav aria-label="Mobile" className="space-y-1">
              {navItems.map(item => {
                const isActive = isNavActive(item.path)
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => go(item.path)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-left text-[15px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-900/[0.06] text-[#111827] font-semibold'
                        : 'text-[#475569] hover:bg-slate-900/[0.04] hover:text-[#111827]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FF5722]" aria-hidden="true" />
                    )}
                  </button>
                )
              })}
            </nav>
            <div className="mt-2.5 border-t border-slate-900/[0.08] pt-2.5">
              <button
                type="button"
                onClick={() => go('/shop-panel')}
                className="flex w-full items-center justify-center rounded-full bg-[#21252B] px-5 py-3 text-[14px] font-semibold text-white transition-colors hover:bg-[#FF5722] cursor-pointer"
                style={{
                  boxShadow:
                    'inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 4px 12px rgba(15, 23, 42, 0.14)',
                }}
              >
                {t(lang, 'nav_portal')}
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main id="main" className="relative z-10 flex-1">
        {children}
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-[#76ABAE]/20 bg-[#303841] text-[#EFE8DD]/85">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 mb-8 border-b border-white/10">
            <button
              type="button"
              onClick={() => go('/')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <PurgePrintMark className="h-6 w-6 text-[#EFE8DD]" />
              <PurgePrintWordmark className="text-base" textColorClass="text-[#EFE8DD]" />
            </button>
            <p className="text-xs text-[#EFE8DD]/70 max-w-md">
              {siteConfig.tagline}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 pb-10 border-b border-white/10">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#FF5722] mb-3">Product</h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <button type="button" onClick={() => go('/')} className="hover:text-white cursor-pointer">
                    Home
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/download')} className="hover:text-white cursor-pointer">
                    Download Desktop Bridge
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/shop-panel')} className="hover:text-white cursor-pointer">
                    Shopkeeper Portal
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#76ABAE] mb-3">Free Tools</h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <button type="button" onClick={() => go('/tools')} className="hover:text-white cursor-pointer">
                    Aadhaar &amp; ID Card A4 Maker
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/tools')} className="hover:text-white cursor-pointer">
                    Passport Photo Grid Maker
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/tools')} className="hover:text-white cursor-pointer">
                    Image to PDF &amp; Compressor
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#76ABAE] mb-3">Resources</h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <button type="button" onClick={() => go('/guides')} className="hover:text-white cursor-pointer">
                    Printing Guides
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/help')} className="hover:text-white cursor-pointer">
                    Help &amp; Troubleshooting
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/about')} className="hover:text-white cursor-pointer">
                    About PurgePrint
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#FF5722] mb-3">Legal &amp; Support</h3>
              <ul className="space-y-2 text-xs">
                <li>
                  <button type="button" onClick={() => go('/privacy-policy')} className="hover:text-white cursor-pointer">
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => go('/terms')} className="hover:text-white cursor-pointer">
                    Terms of Service
                  </button>
                </li>
                <li>
                  <a href={`mailto:${siteConfig.creator.email}`} className="hover:text-white">
                    {siteConfig.creator.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#EFE8DD]/70">
            <p>
              © 2026 {siteConfig.brandName}. Zero cables. Zero saved files. Instant auto-purging print relay.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <a href={siteConfig.github.releasesPageUrl} target="_blank" rel="noreferrer" className="hover:text-white">
                Release Notes
              </a>
              <a href={`mailto:${siteConfig.creator.email}`} className="hover:text-white">
                Support
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
