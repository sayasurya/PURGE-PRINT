import React, { useEffect, useRef, useState } from 'react'
import { PurgePrintMark } from './PurgePrintMark'

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Top 2.5px scroll-progress bar smoothed via requestAnimationFrame.
 */
export const ScrollProgressBar: React.FC = () => {
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = barRef.current
    if (!el) return

    let current = 0
    let target = 0
    let rafId = 0
    let running = true

    const measureScroll = () => {
      const docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      target = Math.min(1, Math.max(0, window.scrollY / docH))
    }

    const frame = () => {
      if (!running) return
      current += (target - current) * 0.14
      if (Math.abs(target - current) < 0.0005) current = target
      el.style.transform = `scaleX(${current.toFixed(4)})`
      rafId = requestAnimationFrame(frame)
    }

    const onVis = () => {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(rafId)
      } else if (!running) {
        running = true
        rafId = requestAnimationFrame(frame)
      }
    }

    measureScroll()
    window.addEventListener('scroll', measureScroll, { passive: true })
    window.addEventListener('resize', measureScroll, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    rafId = requestAnimationFrame(frame)

    return () => {
      running = false
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', measureScroll)
      window.removeEventListener('resize', measureScroll)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2.5px] z-[60] pointer-events-none bg-transparent"
    >
      <div
        ref={barRef}
        className="h-full w-full origin-left bg-[#FF5722]"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  )
}

/**
 * Subtle multi-layer scroll-parallax backdrop rendered across pages.
 * Uses GPU translate3d only and stays calm under prefers-reduced-motion.
 */
export const PageScrollBackdrop: React.FC = () => {
  const layerSlowRef = useRef<HTMLDivElement>(null)
  const layerMidRef = useRef<HTMLDivElement>(null)
  const layerFastRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (prefersReducedMotion()) return

    let currentY = window.scrollY
    let targetY = window.scrollY
    let rafId = 0
    let running = true

    const onScroll = () => {
      targetY = window.scrollY
    }

    const frame = (now: number) => {
      if (!running) return
      currentY += (targetY - currentY) * 0.1
      const sec = now / 1000
      const drift = Math.sin(sec * 0.45) * 6

      if (layerSlowRef.current) {
        layerSlowRef.current.style.transform = `translate3d(0,${(-currentY * 0.06).toFixed(2)}px,0)`
      }
      if (layerMidRef.current) {
        layerMidRef.current.style.transform = `translate3d(0,${(-currentY * 0.14 + drift).toFixed(2)}px,0)`
      }
      if (layerFastRef.current) {
        layerFastRef.current.style.transform = `translate3d(0,${(-currentY * 0.22 - drift * 0.8).toFixed(2)}px,0)`
      }

      rafId = requestAnimationFrame(frame)
    }

    const onVis = () => {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(rafId)
      } else if (!running) {
        running = true
        rafId = requestAnimationFrame(frame)
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    rafId = requestAnimationFrame(frame)

    return () => {
      running = false
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Slow blueprint coordinate grid */}
      <div
        ref={layerSlowRef}
        className="absolute inset-x-0 -top-24 h-[140vh] opacity-[0.22]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(48,56,65,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(48,56,65,0.06) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          willChange: 'transform',
        }}
      />

      {/* Mid floating architectural PurgePrint marks & crop crosshairs */}
      <div ref={layerMidRef} className="absolute inset-0" style={{ willChange: 'transform' }}>
        <div className="hidden lg:block absolute right-[6%] top-[18%] opacity-[0.045] rotate-12 text-[#303841]">
          <PurgePrintMark className="h-36 w-36" />
        </div>
        <div className="hidden lg:block absolute left-[4%] top-[62%] opacity-[0.04] -rotate-12 text-[#303841]">
          <PurgePrintMark className="h-28 w-28" />
        </div>
        <span className="hidden md:block absolute left-[8%] top-[28%] font-mono text-sm text-[#76ABAE]/35">
          + CR80 · 85.6×54mm
        </span>
        <span className="hidden md:block absolute right-[7%] top-[74%] font-mono text-sm text-[#FF5722]/25">
          + 300 DPI · AUTO-PURGE
        </span>
      </div>

      {/* Fast subtle floating A4 corner registration guides */}
      <div ref={layerFastRef} className="absolute inset-0" style={{ willChange: 'transform' }}>
        <div className="hidden xl:block absolute left-[12%] top-[44%] h-14 w-10 rounded border border-[#303841]/10 bg-white/25 rotate-[-8deg]" />
        <div className="hidden xl:block absolute right-[11%] top-[52%] h-16 w-12 rounded border border-[#FF5722]/15 bg-[#FAF7F0]/35 rotate-[9deg]" />
      </div>
    </div>
  )
}

interface ParallaxLayerProps {
  children: React.ReactNode
  speed?: number
  className?: string
}

/**
 * Scroll-linked vertical parallax wrapper relative to its viewport center.
 */
export const ParallaxLayer: React.FC<ParallaxLayerProps> = ({
  children,
  speed = 0.08,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return

    let current = 0
    let target = 0
    let rafId = 0
    let running = true

    const measure = () => {
      const rect = el.getBoundingClientRect()
      const viewportCenter = window.innerHeight * 0.5
      const elCenter = rect.top + rect.height * 0.5
      const delta = elCenter - viewportCenter
      target = Math.max(-36, Math.min(36, delta * speed))
    }

    const frame = () => {
      if (!running) return
      current += (target - current) * 0.12
      if (Math.abs(target - current) < 0.05) current = target
      el.style.transform = `translate3d(0,${current.toFixed(2)}px,0)`
      rafId = requestAnimationFrame(frame)
    }

    const onVis = () => {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(rafId)
      } else if (!running) {
        running = true
        rafId = requestAnimationFrame(frame)
      }
    }

    measure()
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    rafId = requestAnimationFrame(frame)

    return () => {
      running = false
      cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [speed])

  return (
    <div ref={ref} className={className} style={{ willChange: 'transform' }}>
      {children}
    </div>
  )
}

interface RevealBlockProps {
  children: React.ReactNode
  delayMs?: number
  className?: string
}

/**
 * Lightweight scroll-reveal wrapper using IntersectionObserver.
 * Falls back to immediately visible under prefers-reduced-motion.
 */
export const RevealBlock: React.FC<RevealBlockProps> = ({
  children,
  delayMs = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState<boolean>(() => prefersReducedMotion())

  useEffect(() => {
    if (visible) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }

    const obs = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true)
            obs.disconnect()
            break
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [visible])

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: visible ? `${delayMs}ms` : '0ms',
      }}
      className={`transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
      } ${className}`}
    >
      {children}
    </div>
  )
}

interface TiltSurfaceProps {
  children: React.ReactNode
  className?: string
  intensity?: number
}

/**
 * Interactive 3D perspective pointer-tilt container (no scaling hover).
 */
export const TiltSurface: React.FC<TiltSurfaceProps> = ({
  children,
  className = '',
  intensity = 7,
}) => {
  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || prefersReducedMotion()) return
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    const nx = (e.clientX - rect.left) / rect.width - 0.5
    const ny = (e.clientY - rect.top) / rect.height - 0.5
    el.style.transform = `perspective(1000px) rotateX(${(-ny * intensity).toFixed(2)}deg) rotateY(${(nx * intensity).toFixed(2)}deg) translate3d(0,-2px,0)`
  }

  const handleLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.transform = ''
  }

  return (
    <div
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`transition-transform duration-200 ease-out ${className}`}
      style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
    >
      {children}
    </div>
  )
}
