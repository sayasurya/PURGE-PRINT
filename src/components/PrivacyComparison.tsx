import React, { useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { t, type Lang } from '../lib/i18n'

interface PrivacyComparisonProps {
  lang: Lang
}

export const PrivacyComparison: React.FC<PrivacyComparisonProps> = ({ lang }) => {
  const gridRef = useRef<HTMLDivElement>(null)
  const problemRef = useRef<HTMLButtonElement>(null)
  const solutionRef = useRef<HTMLButtonElement>(null)

  const [active, setActive] = useState(false)
  const [warnCount, setWarnCount] = useState(0)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) {
      setActive(true)
      setWarnCount(47)
      return
    }

    let rafId: number | null = null
    let current = 0
    const target = 47

    const startCount = () => {
      const tick = () => {
        current += (target - current) * 0.12
        if (Math.abs(target - current) > 0.4) {
          setWarnCount(Math.round(current))
          rafId = requestAnimationFrame(tick)
        } else {
          setWarnCount(target)
          rafId = null
        }
      }
      rafId = requestAnimationFrame(tick)
    }

    const node = gridRef.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      setActive(true)
      startCount()
      return () => {
        if (rafId !== null) cancelAnimationFrame(rafId)
      }
    }

    const obs = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(true)
            startCount()
            obs.disconnect()
            break
          }
        }
      },
      { threshold: 0.25 }
    )
    obs.observe(node)

    return () => {
      obs.disconnect()
      if (rafId !== null) cancelAnimationFrame(rafId)
    }
  }, [])

  const handleTilt = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    el.style.transform = `rotateX(${(-ny * 9).toFixed(2)}deg) rotateY(${(nx * 11).toFixed(2)}deg) translateZ(0)`
  }

  const resetTilt = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.style.transform = ''
  }

  const problemFiles = [
    { ext: 'PDF', name: 'Aadhaar_Front_Back_Rahul.pdf' },
    { ext: 'JPG', name: 'PAN_Scan_Crooked.jpg' },
    { ext: 'PDF', name: 'Bank_Statement_Q4.pdf' },
    { ext: 'PDF', name: 'Resume_Final_Print.pdf' },
  ]

  const solutionSteps = [
    { num: '01', label: t(lang, 'compare_right_step_1') },
    { num: '02', label: t(lang, 'compare_right_step_2') },
    { num: '03', label: t(lang, 'compare_right_step_3') },
    { num: '04', label: t(lang, 'compare_right_step_4') },
  ]

  return (
    <section id="privacy" className="bg-white py-16 sm:py-24 border-b border-[#303841]/10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#303841]/15 bg-[#EFE8DD]/70 px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF5722]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF5722]" aria-hidden="true" />
            {t(lang, 'compare_badge')}
          </span>
          <h2 className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#303841] leading-[1.08]">
            {t(lang, 'compare_title')}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#303841]/75 max-w-prose leading-relaxed">
            {t(lang, 'compare_subtitle')}
          </p>
        </div>

        <div
          ref={gridRef}
          className="pp-privacy-grid grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-5 lg:gap-6 items-stretch"
        >
          {/* Left Card: Exposed & Slow */}
          <button
            ref={problemRef}
            type="button"
            onClick={() => setActive(v => !v)}
            onPointerMove={handleTilt}
            onPointerLeave={resetTilt}
            aria-pressed={active}
            className={`pp-p-card text-left rounded-2xl border border-[#303841]/15 bg-[#FAF7F0] p-5 sm:p-7 flex flex-col gap-4 shadow-sm hover:border-[#FF5722] hover:shadow-lg cursor-pointer ${
              active ? 'is-active' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#303841]/65">
                {t(lang, 'compare_left_tag')}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#FF5722]">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {t(lang, 'compare_left_status')}
              </span>
            </div>

            <div className="rounded-xl border border-[#303841]/15 bg-[#EFE8DD]/70 overflow-hidden w-full">
              <div className="flex items-center gap-1.5 px-3 py-2 border-b border-[#303841]/10 bg-white/80">
                <span className="h-2 w-2 rounded-full bg-[#303841]/25" />
                <span className="h-2 w-2 rounded-full bg-[#303841]/25" />
                <span className="h-2 w-2 rounded-full bg-[#303841]/25" />
                <span className="ml-2 rounded border border-[#303841]/15 bg-[#FAF7F0] px-2 py-0.5 font-mono text-[10px] text-[#303841]/70">
                  Downloads
                </span>
                <span className="rounded border border-[#303841]/15 bg-[#FAF7F0] px-2 py-0.5 font-mono text-[10px] text-[#303841]/70">
                  WhatsApp Web
                </span>
              </div>
              <ul className="p-2 space-y-1">
                {problemFiles.map(file => (
                  <li
                    key={file.name}
                    className="pp-p-file flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs text-[#303841]/80 bg-white/60"
                  >
                    <span className="font-mono text-[10px] font-bold text-[#FF5722] border border-[#FF5722]/60 rounded px-1.5 py-0.5 shrink-0">
                      {file.ext}
                    </span>
                    <span className="truncate font-medium">{file.name}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-baseline gap-3 rounded-xl border border-dashed border-[#303841]/30 bg-white/80 px-4 py-3 w-full">
              <span className="font-display text-2xl sm:text-3xl font-bold text-[#FF5722] tabular-nums shrink-0">
                {warnCount}
              </span>
              <span className="text-xs text-[#303841]/75 leading-snug">
                {t(lang, 'compare_left_stat')}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-auto">
              {[
                t(lang, 'compare_left_pill_1'),
                t(lang, 'compare_left_pill_2'),
                t(lang, 'compare_left_pill_3'),
              ].map(pill => (
                <span
                  key={pill}
                  className="rounded-full border border-[#303841]/15 bg-white px-2.5 py-1 text-[11px] font-medium text-[#303841]/75"
                >
                  {pill}
                </span>
              ))}
            </div>
          </button>

          {/* VS Divider */}
          <div className="flex items-center justify-center font-mono text-xs font-bold tracking-widest text-[#303841]/50 py-1 lg:px-1">
            VS
          </div>

          {/* Right Card: PurgePrint Counter Hub */}
          <button
            ref={solutionRef}
            type="button"
            onClick={() => setActive(v => !v)}
            onPointerMove={handleTilt}
            onPointerLeave={resetTilt}
            aria-pressed={active}
            className={`pp-p-card text-left rounded-2xl border border-[#76ABAE]/35 bg-[#303841] text-[#EFE8DD] p-5 sm:p-7 flex flex-col gap-4 shadow-md hover:border-[#FF5722] hover:shadow-xl cursor-pointer ${
              active ? 'is-active' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 w-full">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#EFE8DD]/75">
                {t(lang, 'compare_right_tag')}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#FF5722]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {t(lang, 'compare_right_status')}
              </span>
            </div>

            <div className="space-y-2 w-full">
              {solutionSteps.map((step, i) => (
                <div
                  key={step.num}
                  data-step={i + 1}
                  className="pp-p-step grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-xl border border-white/10 bg-[#222831] px-3 py-2.5 text-xs"
                >
                  <span className="font-mono text-[10px] font-bold text-[#76ABAE]">{step.num}</span>
                  <span className="text-[#EFE8DD] font-medium truncate">{step.label}</span>
                  <span className="pp-p-step-bar w-11 h-1 rounded-full bg-white/15 overflow-hidden">
                    <i />
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-baseline gap-3 rounded-xl border border-[#FF5722] bg-[#222831] px-4 py-3 w-full">
              <span className="font-display text-2xl sm:text-3xl font-bold text-[#FF5722] shrink-0">
                0 B
              </span>
              <span className="text-xs text-[#EFE8DD]/80 leading-snug">
                {t(lang, 'compare_right_stat')}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-auto">
              {[
                t(lang, 'compare_right_pill_1'),
                t(lang, 'compare_right_pill_2'),
                t(lang, 'compare_right_pill_3'),
              ].map(pill => (
                <span
                  key={pill}
                  className="rounded-full border border-white/15 bg-[#222831] px-2.5 py-1 text-[11px] font-medium text-[#EFE8DD]"
                >
                  {pill}
                </span>
              ))}
            </div>
          </button>
        </div>
      </div>
    </section>
  )
}
