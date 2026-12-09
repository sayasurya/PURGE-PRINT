import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  IndianRupee,
  Layers,
  Lock,
  Mail,
  Play,
  Printer,
  QrCode,
  RefreshCw,
  Sparkles,
  Wifi,
} from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { SiteLayout } from '../components/SiteLayout'
import { AdBanner } from '../components/AdBanner'
import { PurgePrintMark } from '../components/PurgePrintMark'
import { PrivacyComparison } from '../components/PrivacyComparison'
import { ScanToPrintSequence } from '../components/ScanToPrintSequence'
import { DemoQrModal } from '../components/DemoQrModal'
import { ParallaxLayer, RevealBlock, TiltSurface } from '../components/ScrollParallax'
import { navigateTo, siteConfig } from '../config/siteConfig'
import { t, useLang } from '../lib/i18n'

interface QueueRow {
  id: number
  name: string
  state: 'purged' | 'printing' | 'queued'
}

const SAMPLE_QUEUE_NAMES = [
  'Aadhaar_CR80.pdf',
  'Notes_A4.pdf',
  'PAN_Card.pdf',
  'Assignment_Print.pdf',
  'Tickets_2Copy.pdf',
]

// Configurable Phase 1 spotlight loop (supports 1–3 rounds, ~2.2s per card)
const HERO_SPOTLIGHT_ROUNDS = 2
const HERO_STEP_MS = 2400

export default function HomePage() {
  const [lang] = useLang()
  const [demoQrOpen, setDemoQrOpen] = useState(false)

  const demoQrUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : siteConfig.domain
    return `${origin}/upload?shop=demo&preview-portal=1`
  }, [])

  // Hero Blueprint Grid + Watermark Scroll Parallax (GPU transform only)
  const heroGridRef = useRef<HTMLDivElement>(null)
  const heroWatermarkRef = useRef<HTMLDivElement>(null)

  // Phase 1 (2-round spotlight) -> Phase 2 (settled pyramid) choreography
  const [heroRunKey, setHeroRunKey] = useState(0)
  const [heroStage, setHeroStage] = useState<{ settled: boolean; activeIdx: number }>({
    settled: false,
    activeIdx: 0,
  })

  useEffect(() => {
    setHeroStage({ settled: false, activeIdx: 0 })
    const totalSteps = Math.min(3, Math.max(1, HERO_SPOTLIGHT_ROUNDS)) * 3
    let step = 0
    const timer = window.setInterval(() => {
      step += 1
      if (step >= totalSteps) {
        window.clearInterval(timer)
        setHeroStage({ settled: true, activeIdx: 0 })
      } else {
        setHeroStage({ settled: false, activeIdx: step % 3 })
      }
    }, HERO_STEP_MS)

    return () => window.clearInterval(timer)
  }, [heroRunKey])

  const replayHeroSpotlight = () => {
    setHeroRunKey(k => k + 1)
  }

  useEffect(() => {
    const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reduceMQ.matches) return

    let sy = window.scrollY
    let smoothSy = window.scrollY
    let rafId = 0
    let active = true

    const onScroll = () => {
      sy = window.scrollY
    }

    window.addEventListener('scroll', onScroll, { passive: true })

    const tick = () => {
      if (!active) return
      smoothSy += (sy - smoothSy) * 0.1
      const clampedSy = Math.min(700, smoothSy)

      if (heroGridRef.current) {
        heroGridRef.current.style.transform = `translate3d(0,${(clampedSy * 0.14).toFixed(2)}px,0)`
      }
      if (heroWatermarkRef.current) {
        heroWatermarkRef.current.style.transform = `translate3d(-50%,calc(-50% + ${(clampedSy * 0.24).toFixed(2)}px),0)`
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => {
      active = false
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  const getHeroSlotPos = (idx: number): string => {
    if (heroStage.settled) {
      if (idx === 0) return 'pyramid-top'
      if (idx === 1) return 'pyramid-left'
      return 'pyramid-right'
    }
    if (idx === heroStage.activeIdx) return 'front'
    return (idx - heroStage.activeIdx + 3) % 3 === 1 ? 'back-left' : 'back-right'
  }

  // Live Counter Queue Ticker + Manual Spool Control
  const [queueRows, setQueueRows] = useState<QueueRow[]>([
    { id: 402, name: 'Resume_2026.pdf', state: 'purged' },
    { id: 403, name: 'PAN_Card_CR80.pdf', state: 'printing' },
    { id: 404, name: 'Notes_A4.pdf', state: 'queued' },
  ])
  const nextJobRef = useRef({ id: 405, idx: 0 })

  const advanceQueue = () => {
    setQueueRows(prev => {
      const advanced = prev.map(row => {
        if (row.state === 'printing') return { ...row, state: 'purged' as const }
        if (row.state === 'queued') return { ...row, state: 'printing' as const }
        return row
      })
      const nextId = nextJobRef.current.id++
      const nextName = SAMPLE_QUEUE_NAMES[nextJobRef.current.idx++ % SAMPLE_QUEUE_NAMES.length]
      return [...advanced, { id: nextId, name: nextName, state: 'queued' as const }].slice(-3)
    })
  }

  useEffect(() => {
    const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reduceMQ.matches) return

    const timer = window.setInterval(advanceQueue, 2600)
    return () => window.clearInterval(timer)
  }, [])

  const handlePlayFlow = () => {
    window.dispatchEvent(new CustomEvent('purgeprint-play-demo'))
  }

  return (
    <SiteLayout activePath="/">
      {/* ================= 1. HERO SECTION ================= */}
      <section className="relative bg-[#EFE8DD]/80 pt-28 pb-16 sm:pt-32 sm:pb-24 border-b border-[#303841]/12 overflow-hidden">
        {/* Scroll-Parallax Blueprint Grid + Watermark */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div
            ref={heroGridRef}
            className="absolute -inset-x-10 -top-24 -bottom-24 opacity-40"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(48,56,65,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(48,56,65,0.09) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              maskImage: 'radial-gradient(ellipse 75% 65% at 50% 45%, #000 0%, transparent 80%)',
              WebkitMaskImage: 'radial-gradient(ellipse 75% 65% at 50% 45%, #000 0%, transparent 80%)',
              willChange: 'transform',
            }}
          />
          <div
            ref={heroWatermarkRef}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display font-bold text-[clamp(4.5rem,17vw,14rem)] tracking-tighter text-[#303841]/[0.045] whitespace-nowrap select-none"
            style={{ willChange: 'transform' }}
          >
            PURGEPRINT
          </div>
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 xl:gap-14 items-center">
          {/* Left Column: Dual-Sided Headline + Direct Actions */}
          <div className="lg:col-span-6 max-w-xl flex flex-col items-start text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#303841]/15 bg-white/95 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#303841] shadow-sm">
              <span className="pp-pulse-dot h-2 w-2 rounded-full bg-[#FF5722]" aria-hidden="true" />
              {t(lang, 'hero_badge')}
            </span>

            <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-[#303841] sm:text-5xl lg:text-[3.45rem] lg:leading-[1.03]">
              {t(lang, 'hero_title_1')}
              <span className="block text-[#FF5722] mt-1.5">{t(lang, 'hero_title_2')}</span>
            </h1>

            <p className="mt-5 max-w-prose text-base leading-relaxed text-[#303841]/80 sm:text-lg">
              {t(lang, 'hero_subtitle')}
            </p>

            {/* Primary Live App Actions */}
            <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => navigateTo('/tools')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5722] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#E64A19] cursor-pointer"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {t(lang, 'cta_start_browser')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => navigateTo('/download')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#303841] px-6 py-3.5 text-sm font-bold text-[#EFE8DD] shadow-sm transition-colors hover:bg-[#222831] cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#76ABAE]" aria-hidden="true" />
                {t(lang, 'cta_download_desktop')}
              </button>
            </div>

            {/* Interactive Scan Demo QR + 4-Step 3D Flow Triggers */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setDemoQrOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#303841]/25 bg-white px-4 py-2.5 text-xs font-bold text-[#303841] hover:border-[#FF5722] transition-colors shadow-sm cursor-pointer"
              >
                <QrCode className="h-4 w-4 text-[#FF5722]" aria-hidden="true" />
                {t(lang, 'cta_show_qr')}
              </button>

              <button
                type="button"
                onClick={handlePlayFlow}
                className="inline-flex items-center gap-2 rounded-xl border border-[#303841]/15 bg-[#FAF7F0]/90 px-4 py-2.5 text-xs font-semibold text-[#303841] hover:border-[#FF5722] transition-colors cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 text-[#FF5722]" aria-hidden="true" />
                {t(lang, 'cta_watch_flow')}
              </button>
            </div>
          </div>

          {/* Right Column: Two-Phase Choreographed Hero Flow (Spotlight Rounds -> Settled Pyramid) */}
          <div className="lg:col-span-6 lg:pl-8 xl:pl-12">
            <div className="pp-hero-stage w-full select-none">
              {/* Card 01: Scanning Counter QR Standee */}
              <div
                data-pos={getHeroSlotPos(0)}
                data-settled={heroStage.settled ? 'true' : 'false'}
                className="pp-hero-card-slot"
              >
                <button
                  type="button"
                  onClick={() => setDemoQrOpen(true)}
                  aria-label={t(lang, 'cta_show_qr')}
                  className="w-full text-left rounded-2xl border border-[#76ABAE]/45 bg-[#262D35] p-3.5 xl:p-4 shadow-2xl grid gap-2.5 relative cursor-pointer hover:border-[#FF5722] transition-colors"
                >
                  <span className="absolute left-4 right-4 top-0 h-1 rounded-b bg-[#FF5722]" />
                  <div className="flex items-center justify-between gap-1 text-[#EFE8DD] pt-0.5">
                    <span className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold whitespace-nowrap">
                      <PurgePrintMark className="h-4 w-4 shrink-0 text-[#EFE8DD]" />
                      PurgePrint
                    </span>
                    <span className="font-mono text-[10px] text-[#76ABAE] uppercase font-semibold whitespace-nowrap">01 · QR</span>
                  </div>
                  <div className="relative rounded-xl bg-white p-2.5 grid place-items-center overflow-hidden shadow-inner">
                    <span className="pointer-events-none absolute left-2 top-2 h-3 w-3 border-l-2 border-t-2 border-[#FF5722]/85 rounded-tl-sm" />
                    <span className="pointer-events-none absolute right-2 top-2 h-3 w-3 border-r-2 border-t-2 border-[#FF5722]/85 rounded-tr-sm" />
                    <span className="pointer-events-none absolute left-2 bottom-2 h-3 w-3 border-l-2 border-b-2 border-[#FF5722]/85 rounded-bl-sm" />
                    <span className="pointer-events-none absolute right-2 bottom-2 h-3 w-3 border-r-2 border-b-2 border-[#FF5722]/85 rounded-br-sm" />
                    <QRCodeSVG
                      value={demoQrUrl}
                      size={102}
                      bgColor="#FFFFFF"
                      fgColor="#222831"
                      level="M"
                    />
                    <div
                      className={`${heroStage.settled || heroStage.activeIdx === 0 ? 'pp-hero-scanline' : 'opacity-0'} pointer-events-none absolute left-2 right-2 top-1/2 -translate-y-1/2 flex flex-col items-center`}
                    >
                      <span className="h-[2.5px] w-full rounded bg-[#FF5722] shadow-[0_0_16px_3px_#FF5722]" />
                      <span className="h-3.5 w-full bg-gradient-to-b from-[#FF5722]/30 to-transparent" />
                    </div>
                  </div>
                  <div className="text-center font-mono text-[10px] font-semibold uppercase tracking-wider text-[#EFE8DD]/90 whitespace-nowrap">
                    {t(lang, 'hero_card_standee_foot')}
                  </div>
                </button>
              </div>

              {/* Card 02: Printer Spooling & Printing Document */}
              <div
                data-pos={getHeroSlotPos(1)}
                data-settled={heroStage.settled ? 'true' : 'false'}
                className="pp-hero-card-slot"
              >
                <button
                  type="button"
                  onClick={handlePlayFlow}
                  aria-label="Printer printing document — play 4-step demo"
                  className="w-full text-left cursor-pointer group min-h-[168px] xl:min-h-[186px] flex flex-col"
                >
                  <div className="rounded-2xl border border-[#76ABAE]/45 bg-[#262D35] px-3.5 py-3 shadow-2xl group-hover:border-[#FF5722] transition-colors relative z-10">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] xl:text-[11px] font-bold uppercase tracking-wider text-[#EFE8DD] whitespace-nowrap">
                        <Printer className="h-3.5 w-3.5 shrink-0 text-[#FF5722]" aria-hidden="true" />
                        02 · PRINTING
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] xl:text-[10px] text-[#76ABAE] whitespace-nowrap">
                        <span className="pp-pulse-dot h-2 w-2 rounded-full bg-[#FF5722]" aria-hidden="true" />
                        Spooling
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full rounded-full bg-[#13171C] border border-white/10 shadow-inner" />
                  </div>

                  {/* Extruding Document Out of Printer Slot */}
                  <div className="mx-2.5 -mt-1 flex-1 overflow-hidden rounded-b-xl border-x border-b border-[#303841]/25 bg-[#DED5C8] shadow-xl flex flex-col">
                    <div
                      className={`${heroStage.settled || heroStage.activeIdx === 1 ? 'pp-hero-print-sheet' : ''} relative flex-1 bg-white px-3.5 pt-4 pb-3 space-y-2`}
                      style={heroStage.settled ? { animationDelay: '0.8s' } : undefined}
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#303841]/85 whitespace-nowrap">
                        <span className="font-semibold">A4 · CR80</span>
                        <span className="text-[#FF5722] font-bold">Laser</span>
                      </div>
                      <span
                        className={`${heroStage.settled || heroStage.activeIdx === 1 ? 'pp-hero-print-line' : ''} block h-2 w-[92%] rounded bg-[#303841]/25`}
                        style={heroStage.settled ? { animationDelay: '0.8s' } : undefined}
                      />
                      <span
                        className={`${heroStage.settled || heroStage.activeIdx === 1 ? 'pp-hero-print-line' : ''} block h-2 w-[76%] rounded bg-[#303841]/18`}
                        style={heroStage.settled ? { animationDelay: '0.9s' } : undefined}
                      />
                      <span
                        className={`${heroStage.settled || heroStage.activeIdx === 1 ? 'pp-hero-print-line' : ''} block h-2 w-[84%] rounded bg-[#303841]/22`}
                        style={heroStage.settled ? { animationDelay: '1.0s' } : undefined}
                      />
                      <span
                        className={`${heroStage.settled || heroStage.activeIdx === 1 ? 'pp-hero-print-pass' : 'opacity-0'} pointer-events-none absolute left-0 right-0 top-0 h-[2.5px] bg-[#FF5722] shadow-[0_0_14px_2px_#FF5722]`}
                        style={heroStage.settled ? { animationDelay: '0.8s' } : undefined}
                      />
                    </div>
                  </div>
                </button>
              </div>

              {/* Card 03: Cutting & Vanishing Auto-Purged File */}
              <div
                data-pos={getHeroSlotPos(2)}
                data-settled={heroStage.settled ? 'true' : 'false'}
                className="pp-hero-card-slot"
              >
                <button
                  type="button"
                  onClick={handlePlayFlow}
                  aria-label="Auto-purged confirmation — play 4-step demo"
                  className="w-full text-left rounded-2xl border border-[#303841]/20 bg-white p-3.5 xl:p-4 shadow-2xl hover:border-[#FF5722] transition-colors cursor-pointer min-h-[168px] xl:min-h-[186px] flex flex-col justify-between"
                >
                  <div className="flex items-center justify-between gap-1.5 font-mono text-[10px] xl:text-[10.5px] uppercase tracking-wider text-[#303841]/80 whitespace-nowrap">
                    <span className="font-bold">03 · PURGEPRINT</span>
                    <span
                      className={heroStage.settled || heroStage.activeIdx === 2 ? 'pp-hero-zero-flash font-bold' : 'font-semibold'}
                      style={heroStage.settled ? { animationDelay: '1.6s' } : undefined}
                    >
                      0 B LEFT
                    </span>
                  </div>

                  {/* Mini File Preview -> Sliced & Wiped */}
                  <div className="relative my-2.5 h-[74px] rounded-xl border border-[#303841]/15 bg-[#FAF7F0] p-2.5 overflow-hidden flex flex-col justify-center">
                    {/* Revealed Wiped Placeholder Under File */}
                    <div
                      className={`${heroStage.settled || heroStage.activeIdx === 2 ? 'pp-hero-wiped-reveal' : 'opacity-0'} absolute inset-1.5 rounded-lg border border-dashed border-[#FF5722]/50 bg-[#FF5722]/[0.06] grid place-items-center text-center`}
                      style={heroStage.settled ? { animationDelay: '1.6s' } : undefined}
                    >
                      <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#FF5722]">
                        File Wiped · Zero Trace
                      </span>
                    </div>

                    {/* Upper Sliced Half */}
                    <div
                      className={`${heroStage.settled || heroStage.activeIdx === 2 ? 'pp-hero-file-top' : ''} flex items-center gap-1.5 pb-1.5 border-b border-[#303841]/12`}
                      style={heroStage.settled ? { animationDelay: '1.6s' } : undefined}
                    >
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#FF5722]/15 px-1.5 py-0.5 font-mono text-[8.5px] font-bold text-[#FF5722] shrink-0">
                        <FileText className="h-2.5 w-2.5" aria-hidden="true" />
                        PDF
                      </span>
                      <span className="font-mono text-[9.5px] font-semibold text-[#303841] truncate">
                        Aadhaar_CR80.pdf
                      </span>
                    </div>

                    {/* Lower Sliced Half */}
                    <div
                      className={`${heroStage.settled || heroStage.activeIdx === 2 ? 'pp-hero-file-bot' : ''} pt-1.5 space-y-1.5`}
                      style={heroStage.settled ? { animationDelay: '1.6s' } : undefined}
                    >
                      <div className="flex items-center justify-between font-mono text-[8.5px] text-[#303841]/65">
                        <span>1.4 MB · E2E</span>
                        <span>Deleting...</span>
                      </div>
                      <span className="block h-1.5 w-[84%] rounded bg-[#303841]/20" />
                    </div>

                    {/* Horizontal Laser Cut Beam */}
                    <span
                      className={`${heroStage.settled || heroStage.activeIdx === 2 ? 'pp-hero-cut-beam' : 'opacity-0'} pointer-events-none absolute left-0 right-0 top-0 h-[2.5px] bg-[#FF5722] shadow-[0_0_12px_2px_#FF5722]`}
                      style={heroStage.settled ? { animationDelay: '1.6s' } : undefined}
                    />
                  </div>

                  <div>
                    <span
                      className={`${heroStage.settled || heroStage.activeIdx === 2 ? 'pp-hero-purge-pulse' : ''} inline-block rounded-md border-[1.5px] border-[#FF5722] px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#FF5722] -rotate-2`}
                      style={heroStage.settled ? { animationDelay: '1.6s' } : undefined}
                    >
                      {t(lang, 'hero_card_stamp')}
                    </span>
                  </div>
                </button>
              </div>
            </div>

            {heroStage.settled && (
              <div className="flex justify-center mt-2">
                <button
                  type="button"
                  onClick={replayHeroSpotlight}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#303841]/15 bg-[#FAF7F0]/90 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#303841]/70 hover:border-[#FF5722] hover:text-[#FF5722] transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Replay Spotlight
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================= 2. PROBLEM VS SOLUTION 3D COMPARISON ================= */}
      <PrivacyComparison lang={lang} />

      {/* ================= 3. VOLUMETRIC 3D 4-STAGE LIFECYCLE (#how) ================= */}
      <ScanToPrintSequence lang={lang} demoQrUrl={demoQrUrl} />

      {/* ================= 4. COMPLETE COUNTER OPERATIONS (NON-REPEATED FEATURES) ================= */}
      <section className="py-16 sm:py-24 bg-white/95 border-b border-[#303841]/10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <ParallaxLayer speed={0.04}>
            <div className="mb-10 max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#303841] sm:text-4xl">
                {t(lang, 'pillars_title')}
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-[#303841]/75 max-w-prose">
                {t(lang, 'pillars_subtitle')}
              </p>
            </div>
          </ParallaxLayer>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: t(lang, 'pillar_1_title'),
                desc: t(lang, 'pillar_1_desc'),
                tag: t(lang, 'pillar_1_tag'),
                cta: t(lang, 'pillar_1_cta'),
                icon: Wifi,
                accent: 'bg-[#FF5722] text-white',
                path: '/download',
              },
              {
                title: t(lang, 'pillar_2_title'),
                desc: t(lang, 'pillar_2_desc'),
                tag: t(lang, 'pillar_2_tag'),
                cta: t(lang, 'pillar_2_cta'),
                icon: IndianRupee,
                accent: 'bg-[#303841] text-[#EFE8DD]',
                path: '/shop-panel',
              },
              {
                title: t(lang, 'pillar_3_title'),
                desc: t(lang, 'pillar_3_desc'),
                tag: t(lang, 'pillar_3_tag'),
                cta: t(lang, 'pillar_3_cta'),
                icon: Lock,
                accent: 'bg-[#76ABAE] text-white',
                path: '/shop-panel',
              },
              {
                title: t(lang, 'pillar_4_title'),
                desc: t(lang, 'pillar_4_desc'),
                tag: t(lang, 'pillar_4_tag'),
                cta: t(lang, 'pillar_4_cta'),
                icon: Layers,
                accent: 'bg-[#EFE8DD] text-[#303841] border border-[#303841]/15',
                path: '/upload?shop=demo&preview-portal=1',
              },
            ].map((card, idx) => {
              const Icon = card.icon
              return (
                <RevealBlock key={card.title} delayMs={idx * 70}>
                  <TiltSurface className="h-full">
                    <button
                      type="button"
                      onClick={() => navigateTo(card.path)}
                      className="h-full w-full text-left rounded-2xl border border-[#76ABAE]/30 bg-[#FAF7F0] p-6 flex flex-col justify-between gap-5 hover:border-[#FF5722] hover:shadow-lg transition-colors cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${card.accent}`}>
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <span className="rounded-full bg-white border border-[#303841]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#303841]">
                            {card.tag}
                          </span>
                        </div>
                        <h3 className="mt-4 font-display text-lg font-bold text-[#303841]">{card.title}</h3>
                        <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#303841]/75">{card.desc}</p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF5722]">
                        {card.cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  </TiltSurface>
                </RevealBlock>
              )
            })}
          </div>
        </div>
      </section>

      {/* ================= 5. FREE BROWSER PRINT TOOLS (LOCKED: EXACT 3 TOOLS) ================= */}
      <section id="tools" className="bg-[#EFE8DD]/75 py-16 sm:py-24 border-b border-[#303841]/10">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <ParallaxLayer speed={0.04}>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#303841]">
                  {t(lang, 'tools_title')}
                </h2>
                <p className="mt-1.5 text-sm text-[#303841]/75 max-w-prose">
                  {t(lang, 'tools_subtitle')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('/tools')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#303841] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#222831] transition-colors shrink-0 cursor-pointer"
              >
                {t(lang, 'tools_open_all')} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </ParallaxLayer>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                title: t(lang, 'tool_1_title'),
                desc: t(lang, 'tool_1_desc'),
                tag: t(lang, 'tool_1_tag'),
                preview: (
                  <div className="mt-4 rounded-xl border border-[#303841]/12 bg-[#FAF7F0] p-3 flex items-center justify-center gap-2">
                    <div className="w-12 h-16 rounded border border-[#303841]/25 bg-white p-1.5 flex flex-col gap-1.5">
                      <span className="block h-3.5 w-full rounded-sm bg-[#76ABAE]/30 border border-[#76ABAE]/60" />
                      <span className="block h-3.5 w-full rounded-sm bg-[#FF5722]/20 border border-[#FF5722]/50" />
                    </div>
                    <div className="font-mono text-[10px] text-[#303841]/75 space-y-0.5">
                      <div className="font-bold text-[#303841]">Front + Back A4</div>
                      <div>85.6 × 54 mm CR80</div>
                    </div>
                  </div>
                ),
              },
              {
                title: t(lang, 'tool_2_title'),
                desc: t(lang, 'tool_2_desc'),
                tag: t(lang, 'tool_2_tag'),
                preview: (
                  <div className="mt-4 rounded-xl border border-[#303841]/12 bg-[#FAF7F0] p-3 flex items-center justify-center gap-3">
                    <div className="grid grid-cols-4 gap-1 rounded border border-[#303841]/25 bg-white p-1.5">
                      {Array.from({ length: 8 }).map((_, idx) => (
                        <span key={idx} className="h-3.5 w-2.5 rounded-[2px] bg-[#303841]/15 border border-[#76ABAE]/50" />
                      ))}
                    </div>
                    <div className="font-mono text-[10px] text-[#303841]/75 space-y-0.5">
                      <div className="font-bold text-[#303841]">6 / 8 / 12 Grid</div>
                      <div>3.5 × 4.5 cm Cut</div>
                    </div>
                  </div>
                ),
              },
              {
                title: t(lang, 'tool_3_title'),
                desc: t(lang, 'tool_3_desc'),
                tag: t(lang, 'tool_3_tag'),
                preview: (
                  <div className="mt-4 rounded-xl border border-[#303841]/12 bg-[#FAF7F0] p-3 flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="rounded bg-white border border-[#303841]/15 px-2 py-1 text-[#303841]/70 line-through">
                      4.2 MB
                    </span>
                    <span className="text-[#FF5722] font-bold">→</span>
                    <span className="rounded bg-[#FF5722]/15 border border-[#FF5722]/40 px-2 py-1 font-bold text-[#FF5722]">
                      180 KB PDF
                    </span>
                  </div>
                ),
              },
            ].map((tool, idx) => (
              <RevealBlock key={tool.title} delayMs={idx * 80}>
                <TiltSurface className="h-full">
                  <button
                    type="button"
                    onClick={() => navigateTo('/tools')}
                    className="h-full w-full text-left rounded-2xl bg-white border border-[#76ABAE]/30 p-6 shadow-sm transition-colors hover:border-[#FF5722] hover:shadow-md flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <span className="inline-block rounded-md bg-[#76ABAE]/15 border border-[#76ABAE]/30 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#303841]">
                        {tool.tag}
                      </span>
                      <h3 className="mt-3 font-display text-lg font-bold text-[#303841]">{tool.title}</h3>
                      <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#303841]/75">{tool.desc}</p>
                      {tool.preview}
                    </div>
                    <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#FF5722]">
                      {t(lang, 'tool_launch')} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </button>
                </TiltSurface>
              </RevealBlock>
            ))}
          </div>

          <AdBanner className="mt-10" />
        </div>
      </section>

      {/* ================= 6. SIMPLE SHOPKEEPER PRICING (₹149/MONTH) ================= */}
      <section id="pricing" className="bg-white/95 py-16 sm:py-24 border-b border-[#303841]/10">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <RevealBlock>
            <div className="rounded-3xl border border-[#303841]/15 bg-[#FAF7F0] p-7 sm:p-10 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#76ABAE]/35 bg-white px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF5722]">
                  {t(lang, 'pricing_badge')}
                </span>
                <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#303841] leading-tight">
                  {t(lang, 'pricing_title')}
                </h2>
                <p className="text-sm text-[#303841]/75 leading-relaxed max-w-prose">
                  {t(lang, 'pricing_subtitle')}
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs font-medium text-[#303841]/85">
                  {[
                    'Permanent Counter QR Standee',
                    'Windows & macOS Desktop Bridge',
                    'Dual B&W Laser / Color InkTank Routing',
                    'Auto-Purge Cloud & Local Privacy',
                  ].map(feat => (
                    <li key={feat} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[#FF5722] shrink-0" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <TiltSurface className="lg:col-span-5">
                <div className="rounded-2xl bg-[#303841] text-[#EFE8DD] p-6 sm:p-7 border border-[#76ABAE]/30 flex flex-col gap-4 shadow-xl">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-display text-4xl sm:text-5xl font-bold text-white">₹149</span>
                    <span className="text-sm font-medium text-[#EFE8DD]/75">
                      {t(lang, 'pricing_per_month')}
                    </span>
                  </div>
                  <p className="font-mono text-xs text-[#76ABAE] font-semibold">
                    {t(lang, 'pricing_meta')}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo('/shop-panel')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5722] hover:bg-[#E64A19] px-5 py-3 text-sm font-bold text-white transition-colors shadow-sm cursor-pointer"
                  >
                    {t(lang, 'pricing_cta')}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </TiltSurface>
            </div>
          </RevealBlock>
        </div>
      </section>

      {/* ================= 7. INTERACTIVE DESKTOP BRIDGE TERMINAL & CLOSING CTA ================= */}
      <section className="bg-[#EFE8DD]/85 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <ParallaxLayer speed={0.04}>
              <span className="inline-flex items-center gap-2 rounded-full border border-[#303841]/15 bg-white px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#303841]">
                {t(lang, 'bridge_badge')}
              </span>
              <h2 className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#303841] leading-[1.08]">
                {t(lang, 'bridge_title')}
              </h2>
              <p className="mt-3 text-sm sm:text-base text-[#303841]/75 max-w-prose leading-relaxed">
                {t(lang, 'bridge_subtitle')}
              </p>
            </ParallaxLayer>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => navigateTo('/download')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FF5722] hover:bg-[#E64A19] px-5 py-3 text-xs sm:text-sm font-bold text-white transition-colors shadow-sm cursor-pointer"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {t(lang, 'closing_get_win')}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('/shop-panel')}
                className="inline-flex items-center gap-2 rounded-xl bg-[#303841] hover:bg-[#222831] px-5 py-3 text-xs sm:text-sm font-bold text-[#EFE8DD] transition-colors cursor-pointer"
              >
                {t(lang, 'bridge_open_portal')}
              </button>
              <a
                href={`mailto:${siteConfig.creator.email}`}
                className="inline-flex items-center gap-2 rounded-xl border border-[#303841]/25 bg-white hover:border-[#FF5722] px-5 py-3 text-xs sm:text-sm font-bold text-[#303841] transition-colors"
              >
                <Mail className="h-4 w-4 text-[#FF5722]" aria-hidden="true" />
                {t(lang, 'closing_helpdesk')}
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <RevealBlock delayMs={100}>
              <TiltSurface>
                <div className="rounded-3xl border border-[#303841]/20 bg-[#303841] text-[#EFE8DD] shadow-2xl overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-3.5 bg-[#222831] border-b border-white/10">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#EFE8DD]/75">
                      PurgePrint Counter Terminal
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={advanceQueue}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#76ABAE]/40 bg-[#303841] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#EFE8DD] hover:border-[#FF5722] hover:text-[#FF5722] transition-colors cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                        Spool Next
                      </button>
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF5722]">
                        <i className="pp-pulse-dot h-2 w-2 rounded-full bg-[#FF5722]" aria-hidden="true" />
                        Live
                      </span>
                    </div>
                  </div>

                  <div className="p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap gap-2">
                      {['Windows .exe', 'macOS .dmg', 'Web Terminal'].map(tag => (
                        <span
                          key={tag}
                          className="rounded-md border border-white/15 bg-[#222831] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#76ABAE]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <ul className="space-y-2" aria-label="Sample counter print queue">
                      {queueRows.map(row => (
                        <li key={row.id}>
                          <button
                            type="button"
                            onClick={advanceQueue}
                            className="w-full text-left grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border border-white/10 bg-[#222831] hover:border-[#FF5722]/60 px-3.5 py-2.5 text-xs transition-colors cursor-pointer"
                          >
                            <span className="font-mono text-[11px] text-[#76ABAE]">#{row.id}</span>
                            <span className="truncate font-medium text-[#EFE8DD]">{row.name}</span>
                            <span
                              className={`rounded-md px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                                row.state === 'printing'
                                  ? 'border border-[#FF5722] bg-[#FF5722]/15 text-[#FF5722]'
                                  : row.state === 'purged'
                                    ? 'border border-dashed border-white/25 text-[#EFE8DD]/60'
                                    : 'border border-white/15 text-[#EFE8DD]/80'
                              }`}
                            >
                              {row.state === 'printing'
                                ? 'Printing…'
                                : row.state === 'purged'
                                  ? 'Purged'
                                  : 'Queued'}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[11px] uppercase tracking-wider text-[#EFE8DD]/70">
                      <span>{t(lang, 'bridge_retained_label')}</span>
                      <strong className="text-[#FF5722]">0 B</strong>
                    </div>
                  </div>
                </div>
              </TiltSurface>
            </RevealBlock>
          </div>
        </div>
      </section>

      {/* Interactive Live Scan Demo QR Modal */}
      <DemoQrModal
        open={demoQrOpen}
        onClose={() => setDemoQrOpen(false)}
        demoUrl={demoQrUrl}
        lang={lang}
        onOpenPortal={() => navigateTo('/upload?shop=demo&preview-portal=1')}
      />
    </SiteLayout>
  )
}
