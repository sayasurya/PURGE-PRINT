import React, { useEffect, useRef, useState } from 'react'
import { Lock } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { PurgePrintMark } from './PurgePrintMark'
import { t, type Lang } from '../lib/i18n'

interface ScanToPrintSequenceProps {
  lang: Lang
  demoQrUrl: string
}

const DEMO_DURATION_MS = 9000
const STAGE_TARGETS = [0.12, 0.38, 0.64, 0.90]

function clamp01(v: number) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}
function lerp(a: number, b: number, tVal: number) {
  return a + (b - a) * tVal
}
function seg(p: number, a: number, b: number) {
  return clamp01((p - a) / (b - a))
}
function ease(tVal: number) {
  return tVal * tVal * (3 - 2 * tVal)
}
function smoothstep(a: number, b: number, x: number) {
  const tVal = clamp01((x - a) / (b - a))
  return tVal * tVal * (3 - 2 * tVal)
}

function setObj(
  el: HTMLElement | null,
  x: number,
  y: number,
  z: number,
  rx: number,
  ry: number,
  rz: number,
  sc: number,
  op: number
) {
  if (!el) return
  el.style.transform =
    `translate(-50%,-50%) translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) ` +
    `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) ` +
    `scale3d(${sc.toFixed(3)},${sc.toFixed(3)},${sc.toFixed(3)})`
  el.style.opacity = op.toFixed(3)
}

export const ScanToPrintSequence: React.FC<ScanToPrintSequenceProps> = ({ lang, demoQrUrl }) => {
  const sectionRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const planeBackRef = useRef<HTMLDivElement>(null)
  const planeMidRef = useRef<HTMLDivElement>(null)
  const planeFrontRef = useRef<HTMLDivElement>(null)

  const objStandeeRef = useRef<HTMLDivElement>(null)
  const objPhoneRef = useRef<HTMLDivElement>(null)
  const objTransferRef = useRef<HTMLDivElement>(null)
  const objPrinterRef = useRef<HTMLDivElement>(null)
  const objSheetRef = useRef<HTMLDivElement>(null)
  const objPurgeRef = useRef<HTMLDivElement>(null)
  const objStampRef = useRef<HTMLDivElement>(null)

  const glowStandeeRef = useRef<HTMLDivElement>(null)
  const glowPhoneRef = useRef<HTMLDivElement>(null)
  const glowTransferRef = useRef<HTMLDivElement>(null)
  const glowPrinterRef = useRef<HTMLDivElement>(null)
  const glowSheetRef = useRef<HTMLDivElement>(null)
  const glowPurgeRef = useRef<HTMLDivElement>(null)

  const scanlineRef = useRef<HTMLDivElement>(null)
  const shieldLRef = useRef<HTMLDivElement>(null)
  const shieldRRef = useRef<HTMLDivElement>(null)
  const padlockRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const sheetPassRef = useRef<HTMLDivElement>(null)
  const stripsRef = useRef<Array<HTMLSpanElement | null>>([])
  const chipsRef = useRef<Array<HTMLSpanElement | null>>([])
  const byteCountRef = useRef<HTMLElement>(null)
  const hudFillRef = useRef<HTMLDivElement>(null)

  const [activeStage, setActiveStage] = useState(0)
  const [demoState, setDemoState] = useState<'idle' | 'playing' | 'paused' | 'done'>('idle')
  const [forceInteractive, setForceInteractive] = useState(false)
  const forceInteractiveRef = useRef(false)

  const controllerRef = useRef<{
    startDemo: () => void
    pauseDemo: () => void
    resumeDemo: () => void
    replayDemo: () => void
    jumpToStage: (idx: number) => void
  } | null>(null)

  useEffect(() => {
    const track = trackRef.current
    const stage = stageRef.current
    const scene = sceneRef.current
    if (!track || !stage || !scene) return

    const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reduced = reduceMQ.matches

    let targetP = 0
    let currentP = 0
    let trackTop = 0
    let trackSpan = 1
    let sceneScale = 1
    let lastStageIdx = -1
    let lastByte = ''

    let localDemoState: 'idle' | 'playing' | 'paused' | 'done' = 'idle'
    let demoStart = 0
    let demoElapsed = 0

    let camX = 0
    let camY = 0
    let camTX = 0
    let camTY = 0

    const measure = () => {
      const sw = stage.clientWidth || window.innerWidth
      const sh = stage.clientHeight || window.innerHeight
      let s = Math.min(1.18, sw / 820, (sh * 0.68) / 560)
      if (s < 0.42) s = 0.42
      sceneScale = s
      const rect = track.getBoundingClientRect()
      trackTop = rect.top + window.scrollY
      trackSpan = Math.max(1, track.offsetHeight - window.innerHeight)
    }

    const renderScene = (p: number, timeSec: number) => {
      if (planeBackRef.current) {
        planeBackRef.current.style.transform = `translate3d(0,${(-30 * p).toFixed(2)}px,-220px)`
      }
      if (planeMidRef.current) {
        planeMidRef.current.style.transform = `translate3d(0,${(-20 * p).toFixed(2)}px,0px)`
      }
      if (planeFrontRef.current) {
        planeFrontRef.current.style.transform = `translate3d(0,${(-36 * p).toFixed(2)}px,120px)`
      }

      /* Organic 3D orbital float for the 4 perimeter feature badges */
      const chipConfigs = [
        { fx: 0.55, fy: 0.48, px: 0.3, py: 1.1, ax: 28, ay: 32, az: 40, phase: 0 },
        { fx: 0.51, fy: 0.44, px: 2.1, py: 0.7, ax: 30, ay: 34, az: 45, phase: 1.57 },
        { fx: 0.47, fy: 0.53, px: 4.2, py: 2.5, ax: 26, ay: 28, az: 38, phase: 3.14 },
        { fx: 0.59, fy: 0.49, px: 3.4, py: 4.8, ax: 28, ay: 30, az: 42, phase: 4.71 },
      ]
      chipsRef.current.forEach((chip, i) => {
        if (!chip) return
        const c = chipConfigs[i]
        const dx =
          Math.sin(timeSec * c.fx + c.px) * c.ax +
          Math.cos(timeSec * (c.fx * 0.56)) * (c.ax * 0.45) +
          Math.sin(p * Math.PI * 2 + c.phase) * 22
        const dy =
          Math.cos(timeSec * c.fy + c.py) * c.ay +
          Math.sin(timeSec * (c.fy * 0.58)) * (c.ay * 0.45) +
          Math.cos(p * Math.PI * 2 + c.phase) * 18
        const dz = Math.sin(timeSec * 0.41 + c.phase) * c.az
        const rz = Math.sin(timeSec * 0.36 + c.px) * 4.5
        const ry = Math.cos(timeSec * 0.32 + c.py) * 8
        chip.style.transform = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,${dz.toFixed(2)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`
      })

      const f1 = Math.sin(timeSec * 0.9) * 4
      const f2 = Math.sin(timeSec * 0.7 + 1.2) * 3
      const f3 = Math.sin(timeSec * 1.1 + 2.4) * 3.5

      /* ---------- Stage 1: SCAN ---------- */
      const standeeIn = ease(seg(p, 0, 0.08))
      const standeeFade = 1 - smoothstep(0.24, 0.38, p) * 0.72
      setObj(
        objStandeeRef.current,
        -190,
        14 + f1,
        lerp(-120, 0, standeeIn),
        lerp(10, 4, standeeIn),
        lerp(-24, -6, ease(seg(p, 0, 0.14))),
        0,
        1,
        standeeFade
      )
      if (glowStandeeRef.current) {
        glowStandeeRef.current.style.opacity = (
          (0.5 + Math.sin(timeSec * 1.6) * 0.2) *
          (1 - smoothstep(0.24, 0.38, p))
        ).toFixed(3)
      }

      const scanP = seg(p, 0.02, 0.22)
      if (scanlineRef.current) {
        scanlineRef.current.style.transform = `translateY(${lerp(-70, 70, scanP).toFixed(2)}px)`
        scanlineRef.current.style.opacity = (
          smoothstep(0.01, 0.04, p) *
          (1 - smoothstep(0.2, 0.24, p))
        ).toFixed(3)
      }

      const phoneIn = ease(seg(p, 0.02, 0.16))
      const phoneFade = smoothstep(0.02, 0.06, p) * (1 - smoothstep(0.36, 0.44, p))
      setObj(
        objPhoneRef.current,
        -20,
        lerp(110, 6, phoneIn) + f2,
        lerp(-220, 70, phoneIn),
        0,
        lerp(18, -4, phoneIn),
        0,
        1,
        phoneFade
      )
      if (glowPhoneRef.current) {
        glowPhoneRef.current.style.opacity = (
          phoneFade *
          (0.4 + Math.sin(timeSec * 1.3) * 0.15)
        ).toFixed(3)
      }

      /* ---------- Stage 2: UPLOAD & CR80 ALIGN ---------- */
      const docMove = ease(seg(p, 0.32, 0.52))
      const docFade = smoothstep(0.26, 0.3, p) * (1 - smoothstep(0.52, 0.58, p))
      const docArc = Math.sin(docMove * Math.PI)
      setObj(
        objTransferRef.current,
        lerp(-20, 185, docMove),
        lerp(6, -75, docMove) - docArc * 28 + f2 * 0.6,
        lerp(70, 140, docArc) + docMove * 30,
        0,
        lerp(0, -16, docMove),
        lerp(-5, 6, docMove),
        lerp(1, 0.85, docMove),
        docFade
      )
      if (glowTransferRef.current) {
        glowTransferRef.current.style.opacity = (
          docFade *
          (0.45 + Math.sin(timeSec * 1.5 + 1) * 0.15)
        ).toFixed(3)
      }

      const shP = ease(seg(p, 0.3, 0.42))
      const shFade = smoothstep(0.28, 0.32, p) * (1 - smoothstep(0.52, 0.56, p))
      if (shieldLRef.current && shieldRRef.current) {
        shieldLRef.current.style.opacity = shFade.toFixed(3)
        shieldRRef.current.style.opacity = shFade.toFixed(3)
        shieldLRef.current.style.transform = `rotateY(${lerp(-115, 0, shP).toFixed(2)}deg)`
        shieldRRef.current.style.transform = `rotateY(${lerp(115, 0, shP).toFixed(2)}deg)`
      }

      const plP = ease(seg(p, 0.4, 0.46))
      if (padlockRef.current) {
        padlockRef.current.style.opacity = (
          smoothstep(0.39, 0.43, p) *
          (1 - smoothstep(0.52, 0.56, p))
        ).toFixed(3)
        padlockRef.current.style.transform = `translate(-50%,-50%) translateZ(36px) scale(${lerp(0.4, 1, plP).toFixed(3)})`
      }

      /* ---------- Stage 3: BILL, ROUTE & PRINT ---------- */
      const prIn = ease(seg(p, 0.46, 0.54))
      const prFade = smoothstep(0.46, 0.52, p)
      setObj(objPrinterRef.current, 185, -118 + f3 * 0.3, 0, 0, lerp(10, 0, prIn), 0, 1, prFade)
      if (glowPrinterRef.current) {
        glowPrinterRef.current.style.opacity = (prFade * (0.4 + Math.sin(timeSec * 2) * 0.2)).toFixed(3)
      }

      const shExtrude = ease(seg(p, 0.56, 0.74))
      const sheetFade = smoothstep(0.53, 0.57, p)
      setObj(objSheetRef.current, 185, 50 + f3 * 0.3, 0, 0, 0, 0, 1, sheetFade)
      if (sheetRef.current) {
        sheetRef.current.style.clipPath = `inset(0 0 ${((1 - shExtrude) * 100).toFixed(2)}% 0)`
      }
      if (glowSheetRef.current) {
        glowSheetRef.current.style.opacity = (sheetFade * (0.35 + Math.sin(timeSec * 1.8) * 0.15)).toFixed(3)
      }

      const passP = seg(p, 0.6, 0.72)
      if (sheetPassRef.current) {
        sheetPassRef.current.style.transform = `translateY(${lerp(0, 246, passP).toFixed(2)}px)`
        sheetPassRef.current.style.opacity = (
          smoothstep(0.58, 0.61, p) *
          (1 - smoothstep(0.7, 0.74, p))
        ).toFixed(3)
      }

      /* ---------- Stage 4: AUTO-PURGE ---------- */
      const puFade = smoothstep(0.74, 0.78, p) * (1 - smoothstep(0.94, 0.99, p))
      setObj(objPurgeRef.current, 55, -138 + f2 * 0.5, 110, 0, 0, 0, 1, puFade)
      if (glowPurgeRef.current) {
        glowPurgeRef.current.style.opacity = (puFade * (0.4 + Math.sin(timeSec * 1.7 + 2) * 0.2)).toFixed(3)
      }

      const shatterP = ease(seg(p, 0.8, 0.96))
      stripsRef.current.forEach((strip, i) => {
        if (!strip) return
        const dir = i % 2 ? 1 : -1
        const dx = (i - 3.5) * 28 * shatterP * 1.35
        const dy = -150 * shatterP * (0.6 + (i % 3) * 0.2)
        const dz = dir * 210 * shatterP
        const rx = 50 * shatterP * dir
        const rz = (i - 3.5) * 12 * shatterP
        strip.style.transform = `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,${dz.toFixed(2)}px) rotateX(${rx.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`
        strip.style.opacity = (1 - smoothstep(0.3, 1, shatterP)).toFixed(3)
      })

      const stP = ease(seg(p, 0.86, 0.94))
      if (objStampRef.current) {
        objStampRef.current.style.opacity = smoothstep(0.85, 0.9, p).toFixed(3)
        objStampRef.current.style.transform = `translate(-50%,-50%) translate3d(-75px,-6px,140px) rotate(${lerp(-14, -6, stP).toFixed(2)}deg) scale(${lerp(1.35, 1, stP).toFixed(3)})`
      }

      const bytes = Math.round(lerp(2516582, 0, ease(seg(p, 0.78, 0.94))))
      const bStr = bytes <= 0 ? '0 B' : `${(bytes / 1048576).toFixed(1)} MB`
      if (bStr !== lastByte && byteCountRef.current) {
        lastByte = bStr
        byteCountRef.current.textContent = bStr
      }

      if (hudFillRef.current) {
        hudFillRef.current.style.transform = `scaleX(${p.toFixed(4)})`
      }

      const idx = p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3
      if (idx !== lastStageIdx) {
        lastStageIdx = idx
        setActiveStage(idx)
      }
    }

    const onScroll = () => {
      if (localDemoState === 'playing') return
      const sy = window.scrollY
      targetP = clamp01((sy - trackTop) / trackSpan)
    }

    const onStagePointerMove = (e: PointerEvent) => {
      if ((reduced && !forceInteractiveRef.current) || e.pointerType === 'touch') return
      const r = stage.getBoundingClientRect()
      const nx = (e.clientX - r.left) / r.width - 0.5
      const ny = (e.clientY - r.top) / r.height - 0.5
      camTY = nx * 28
      camTX = -ny * 18
    }

    const onStagePointerLeave = () => {
      camTX = 0
      camTY = 0
    }

    const stopDemo = () => {
      if (localDemoState === 'playing' || localDemoState === 'paused') {
        localDemoState = 'idle'
        setDemoState('idle')
      }
    }

    const activateStageForPlay = () => {
      if (sectionRef.current) {
        sectionRef.current.classList.add('is-demo-forced')
      }
      forceInteractiveRef.current = true
      setForceInteractive(true)
    }

    const startDemo = () => {
      activateStageForPlay()
      measure()
      targetP = 0
      currentP = 0
      localDemoState = 'playing'
      demoElapsed = 0
      demoStart = performance.now()
      setDemoState('playing')
      document.documentElement.scrollTop = trackTop
      renderScene(0, demoStart / 1000)
    }

    const pauseDemo = () => {
      if (localDemoState !== 'playing') return
      localDemoState = 'paused'
      setDemoState('paused')
    }

    const resumeDemo = () => {
      if (localDemoState !== 'paused') return
      localDemoState = 'playing'
      demoStart = performance.now() - demoElapsed
      setDemoState('playing')
    }

    const replayDemo = () => {
      activateStageForPlay()
      measure()
      targetP = 0
      currentP = 0
      localDemoState = 'playing'
      demoElapsed = 0
      demoStart = performance.now()
      setDemoState('playing')
      document.documentElement.scrollTop = trackTop
      renderScene(0, demoStart / 1000)
    }

    const jumpToStage = (idx: number) => {
      activateStageForPlay()
      stopDemo()
      measure()
      const y = trackTop + STAGE_TARGETS[idx] * trackSpan
      targetP = STAGE_TARGETS[idx]
      window.scrollTo({ top: y, behavior: 'smooth' })
    }

    controllerRef.current = { startDemo, pauseDemo, resumeDemo, replayDemo, jumpToStage }

    const onExternalPlay = () => {
      startDemo()
    }
    window.addEventListener('purgeprint-play-demo', onExternalPlay)

    const onWheelOrTouch = () => {
      if (localDemoState === 'playing') stopDemo()
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure, { passive: true })
    stage.addEventListener('pointermove', onStagePointerMove, { passive: true })
    stage.addEventListener('pointerleave', onStagePointerLeave)
    stage.addEventListener('wheel', onWheelOrTouch, { passive: true })
    stage.addEventListener('touchstart', onWheelOrTouch, { passive: true })

    const onReduceChange = (e: MediaQueryListEvent) => {
      reduced = e.matches
    }
    if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', onReduceChange)

    let rafId = 0
    let running = true

    const frame = (now: number) => {
      if (!running) return
      const timeSec = now / 1000

      if (localDemoState === 'playing') {
        demoElapsed = now - demoStart
        const dp = Math.min(1, demoElapsed / DEMO_DURATION_MS)
        const y = trackTop + dp * trackSpan
        document.documentElement.scrollTop = y
        targetP = dp
        if (dp >= 1) {
          localDemoState = 'done'
          setDemoState('done')
        }
      }

      currentP += (targetP - currentP) * 0.085
      if (Math.abs(targetP - currentP) < 0.0005) currentP = targetP

      camX += (camTX - camX) * 0.08
      camY += (camTY - camY) * 0.08

      if (!reduced || forceInteractiveRef.current) {
        scene.style.transform = `scale(${sceneScale.toFixed(4)}) rotateX(${camX.toFixed(3)}deg) rotateY(${camY.toFixed(3)}deg)`
        renderScene(currentP, timeSec)
      }

      rafId = requestAnimationFrame(frame)
    }

    const onVisibility = () => {
      if (document.hidden) {
        running = false
        cancelAnimationFrame(rafId)
      } else if (!running) {
        running = true
        rafId = requestAnimationFrame(frame)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    measure()
    onScroll()
    renderScene(reduced && !forceInteractiveRef.current ? 0.5 : 0, 0)
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure).catch(() => {})
    }
    window.addEventListener('load', measure, { passive: true })
    rafId = requestAnimationFrame(frame)

    return () => {
      running = false
      cancelAnimationFrame(rafId)
      window.removeEventListener('purgeprint-play-demo', onExternalPlay)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      window.removeEventListener('load', measure)
      stage.removeEventListener('pointermove', onStagePointerMove)
      stage.removeEventListener('pointerleave', onStagePointerLeave)
      stage.removeEventListener('wheel', onWheelOrTouch)
      stage.removeEventListener('touchstart', onWheelOrTouch)
      document.removeEventListener('visibilitychange', onVisibility)
      if (reduceMQ.removeEventListener) reduceMQ.removeEventListener('change', onReduceChange)
    }
  }, [])

  const stages = [
    { num: '01', lbl: t(lang, 'step_1_lbl'), title: t(lang, 'step_1_title'), desc: t(lang, 'step_1_desc') },
    { num: '02', lbl: t(lang, 'step_2_lbl'), title: t(lang, 'step_2_title'), desc: t(lang, 'step_2_desc') },
    { num: '03', lbl: t(lang, 'step_3_lbl'), title: t(lang, 'step_3_title'), desc: t(lang, 'step_3_desc') },
    { num: '04', lbl: t(lang, 'step_4_lbl'), title: t(lang, 'step_4_title'), desc: t(lang, 'step_4_desc') },
  ]

  const handleDemoClick = () => {
    const ctrl = controllerRef.current
    if (!ctrl) return
    if (demoState === 'playing') ctrl.pauseDemo()
    else if (demoState === 'paused') ctrl.resumeDemo()
    else if (demoState === 'done') ctrl.replayDemo()
    else ctrl.startDemo()
  }

  const demoIcon = demoState === 'playing' ? '❚❚' : demoState === 'done' ? '↻' : '▶'
  const demoLabel =
    demoState === 'playing'
      ? t(lang, 'demo_pause')
      : demoState === 'paused'
        ? t(lang, 'demo_resume')
        : demoState === 'done'
          ? t(lang, 'demo_replay')
          : t(lang, 'demo_play')

  return (
    <section
      ref={sectionRef}
      id="how"
      aria-labelledby="how-heading"
      className={`pp-scrolly-section relative bg-[#222831] text-[#EFE8DD] border-b border-[#3C454F] ${
        forceInteractive ? 'is-demo-forced' : ''
      }`}
    >
      {/* Theater Intro */}
      <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-16 sm:pt-24 pb-8 sm:pb-12 text-center flex flex-col items-center gap-4">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#76ABAE]/35 bg-[#303841] px-3.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#FF5722]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FF5722]" aria-hidden="true" />
          {t(lang, 'scrolly_badge')}
        </span>
        <h2
          id="how-heading"
          className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#EFE8DD] leading-[1.05] max-w-[22ch]"
        >
          {t(lang, 'scrolly_title')}
        </h2>
        <p className="text-sm sm:text-base text-[#EFE8DD]/75 max-w-[54ch] leading-relaxed">
          {t(lang, 'scrolly_subtitle')}
        </p>
      </div>

      {/* Volumetric Sticky 3D Track */}
      <div ref={trackRef} className="pp-scrolly-track">
        <div ref={stageRef} className="pp-scrolly-stage">
          <div className="pp-stage-3d">
            <div className="pp-camera">
              {/* BACK PLANE */}
              <div ref={planeBackRef} className="pp-plane" aria-hidden="true">
                <div className="pp-draft-grid" />
                <span className="hidden sm:block absolute left-[8%] top-[22%] font-mono text-lg text-[#76ABAE]/40">+</span>
                <span className="hidden sm:block absolute right-[9%] top-[18%] font-mono text-lg text-[#76ABAE]/40">+</span>
                <span className="hidden sm:block absolute left-[11%] bottom-[24%] font-mono text-lg text-[#76ABAE]/40">+</span>
                <span className="hidden sm:block absolute right-[7%] bottom-[28%] font-mono text-lg text-[#76ABAE]/40">+</span>
              </div>

              {/* MID PLANE — CENTERED VOLUMETRIC SCENE */}
              <div ref={planeMidRef} className="pp-plane">
                <div ref={sceneRef} className="pp-scene">
                  {/* 1. QR STANDEE */}
                  <div ref={objStandeeRef} className="pp-obj w-[220px] h-[286px]">
                    <div ref={glowStandeeRef} className="pp-obj-glow" />
                    <div className="relative w-full h-full" style={{ transformStyle: 'preserve-3d' }}>
                      <div className="absolute inset-0 rounded-[16px] bg-[#303841] border border-[#76ABAE]/45 p-4 grid grid-rows-[auto_1fr_auto] gap-2.5 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between font-display font-bold text-sm text-[#EFE8DD]">
                          <span className="flex items-center gap-1.5">
                            <PurgePrintMark className="h-4 w-4 text-[#EFE8DD]" />
                            PurgePrint
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-[#76ABAE]">A4 · QR</span>
                        </div>
                        <div className="relative rounded-xl bg-[#FAF7F0] p-2.5 grid place-items-center overflow-hidden">
                          <QRCodeSVG
                            value={demoQrUrl}
                            size={146}
                            bgColor="#FAF7F0"
                            fgColor="#222831"
                            level="M"
                          />
                          <div
                            ref={scanlineRef}
                            className="absolute left-2 right-2 top-1/2 h-[3px] rounded bg-[#FF5722] shadow-[0_0_16px_3px_#FF5722]"
                          />
                        </div>
                        <div className="text-center font-mono text-[11px] font-semibold tracking-wider uppercase text-[#EFE8DD]/85">
                          Scan · UPI · Print
                        </div>
                      </div>
                      <div className="pp-sd-side" />
                      <div className="pp-sd-base" />
                    </div>
                  </div>

                  {/* 2. SMARTPHONE */}
                  <div ref={objPhoneRef} className="pp-obj w-[164px] h-[308px]">
                    <div ref={glowPhoneRef} className="pp-obj-glow" />
                    <div className="relative w-full h-full" style={{ transformStyle: 'preserve-3d' }}>
                      <div className="absolute inset-0 rounded-[26px] border border-[#76ABAE]/45 bg-gradient-to-br from-[#3C454F] via-[#303841] to-[#222831] shadow-2xl" />
                      <div
                        className="absolute inset-[7px] rounded-[20px] border border-white/10 bg-[#222831] flex flex-col gap-2.5 p-3 overflow-hidden"
                        style={{ transform: 'translateZ(6px)' }}
                      >
                        <div className="w-12 h-1.5 rounded-full bg-[#3C454F] mx-auto" />
                        <div className="relative flex-1 rounded-xl border border-white/10 bg-[#303841]/60 grid place-items-center overflow-hidden">
                          <div className="relative w-16 h-16">
                            <span className="absolute left-1/2 top-0 bottom-0 w-[2px] -translate-x-1/2 bg-[#FF5722]/60" />
                            <span className="absolute top-1/2 left-0 right-0 h-[2px] -translate-y-1/2 bg-[#FF5722]/60" />
                            <span className="pp-ring-spin absolute inset-0 rounded-full border-2 border-[#FF5722] border-r-transparent opacity-85" />
                          </div>
                        </div>
                        <div className="text-center font-mono text-[11px] font-bold uppercase tracking-wider text-[#76ABAE]">
                          CR80 · E2E TUNNEL
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3. ENCRYPTED TRANSFER / CR80 ID DOCUMENT */}
                  <div ref={objTransferRef} className="pp-obj w-[216px] h-[262px]">
                    <div ref={glowTransferRef} className="pp-obj-glow" />
                    <div className="relative w-full h-full" style={{ transformStyle: 'preserve-3d' }}>
                      <div className="absolute inset-0 rounded-[12px] border border-[#76ABAE]/45 bg-[#FAF7F0] p-4 flex flex-col gap-2.5 shadow-2xl overflow-hidden text-[#303841]">
                        <div
                          className="absolute top-0 right-0 w-0 h-0"
                          style={{
                            borderStyle: 'solid',
                            borderWidth: '0 26px 26px 0',
                            borderColor: 'transparent #222831 transparent transparent',
                          }}
                        />
                        <div className="font-mono text-xs font-bold text-[#FF5722]">ID_CR80_A4.pdf</div>
                        <div className="rounded-md border border-[#76ABAE]/60 bg-white p-2 space-y-1.5">
                          <div className="h-2.5 w-12 rounded bg-[#303841]/75" />
                          <div className="h-2 w-full rounded bg-[#303841]/20" />
                          <div className="h-2 w-4/5 rounded bg-[#303841]/20" />
                        </div>
                        <div className="rounded-md border border-[#76ABAE]/60 bg-white p-2 space-y-1.5">
                          <div className="h-2 w-4/5 rounded bg-[#303841]/20" />
                          <div className="h-2 w-3/5 rounded bg-[#303841]/20" />
                        </div>
                      </div>
                      <div ref={shieldLRef} className="pp-shield pp-shield-l" />
                      <div ref={shieldRRef} className="pp-shield pp-shield-r" />
                      <div
                        ref={padlockRef}
                        className="absolute left-1/2 top-1/2 inline-flex items-center gap-2 rounded-lg bg-[#FF5722] text-white px-3.5 py-2 font-mono text-xs font-bold tracking-wider uppercase whitespace-nowrap shadow-xl opacity-0"
                      >
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        E2E ENCRYPTED
                      </div>
                    </div>
                  </div>

                  {/* 4. COUNTER PRINT HUB (DUAL LASER / INKTANK) */}
                  <div ref={objPrinterRef} className="pp-obj w-[296px] h-[92px]">
                    <div ref={glowPrinterRef} className="pp-obj-glow" />
                    <div className="relative w-full h-full" style={{ transformStyle: 'preserve-3d' }}>
                      <div className="absolute inset-0 rounded-[14px] bg-[#303841] border border-[#76ABAE]/45 shadow-2xl overflow-hidden flex items-center justify-between px-5 pb-2">
                        <div>
                          <div className="font-mono text-xs font-bold tracking-wider text-[#EFE8DD]">
                            PURGEPRINT HUB
                          </div>
                          <div className="font-mono text-[11px] font-semibold text-[#76ABAE] mt-0.5">
                            LASER · INKTANK · UPI PAID
                          </div>
                        </div>
                        <span className="h-3 w-3 rounded-full bg-[#FF5722] shadow-[0_0_0_5px_rgba(255,87,34,0.22)] shrink-0" />
                      </div>
                      <div className="pp-pr-top" />
                      <div className="absolute left-5 right-5 bottom-2.5 h-2 rounded-full bg-[#222831] border border-white/10" />
                    </div>
                  </div>

                  {/* 5. EXTRUDED WARM-PAPER PHYSICAL PRINT SHEET */}
                  <div ref={objSheetRef} className="pp-obj w-[216px] h-[248px]">
                    <div ref={glowSheetRef} className="pp-obj-glow" />
                    <div
                      ref={sheetRef}
                      className="relative w-full h-full rounded-[8px] bg-[#FAF7F0] border border-[#E2D9CC] p-4 flex flex-col justify-between shadow-2xl overflow-hidden text-[#303841]"
                    >
                      <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#303841]/70">
                        Job #402 · A4 · CR80
                      </div>
                      <div className="space-y-2.5">
                        <div className="rounded border border-[#303841]/15 bg-white p-2.5 space-y-1.5">
                          <div className="h-2 w-4/5 rounded bg-[#303841]/25" />
                          <div className="h-2 w-3/5 rounded bg-[#303841]/20" />
                        </div>
                        <div className="rounded border border-[#303841]/15 bg-white p-2.5 space-y-1.5">
                          <div className="h-2 w-11/12 rounded bg-[#303841]/25" />
                          <div className="h-2 w-2/3 rounded bg-[#303841]/20" />
                        </div>
                      </div>
                      <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#FF5722] border-t border-[#303841]/15 pt-2">
                        Printed · Zero Local Copy
                      </div>
                      <div
                        ref={sheetPassRef}
                        className="absolute left-0 right-0 top-0 h-[3px] bg-[#FF5722] shadow-[0_0_16px_3px_#FF5722]"
                      />
                    </div>
                  </div>

                  {/* 6. 8-STRIP SHATTERING DIGITAL COPY */}
                  <div ref={objPurgeRef} className="pp-obj w-[212px] h-[136px]">
                    <div ref={glowPurgeRef} className="pp-obj-glow" />
                    <div className="relative w-full h-full flex" style={{ transformStyle: 'preserve-3d' }}>
                      {Array.from({ length: 8 }).map((_, i) => (
                        <span
                          key={i}
                          ref={el => {
                            stripsRef.current[i] = el
                          }}
                          className="pp-strip"
                        />
                      ))}
                    </div>
                  </div>

                  {/* 7. PRINTED & PURGED STAMP */}
                  <div ref={objStampRef} className="pp-obj w-[320px] sm:w-[360px] opacity-0">
                    <div className="rounded-xl border-2 border-[#FF5722] bg-[#303841]/95 px-5 py-4 text-center shadow-2xl grid gap-1.5">
                      <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#FF5722]">
                        PRINTED &amp; PURGED
                      </div>
                      <div className="font-mono text-xs font-semibold tracking-widest uppercase text-[#EFE8DD]">
                        <b ref={byteCountRef} className="text-[#FF5722] font-bold">
                          2.4 MB
                        </b>{' '}
                        LEFT ON PC &amp; CLOUD
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* FRONT PLANE FLOATING CHIPS */}
              <div ref={planeFrontRef} className="pp-plane hidden md:block" aria-hidden="true">
                {[
                  { label: 'No App Required', pos: 'left-[5%] top-[28%]' },
                  { label: 'CR80 Auto-Align', pos: 'right-[5%] top-[26%]' },
                  { label: 'Laser / InkTank Route', pos: 'left-[6%] bottom-[27%]' },
                  { label: 'TTL: 0s After Print', pos: 'right-[5%] bottom-[30%]' },
                ].map((item, i) => {
                  const isCurrent = activeStage === i
                  return (
                    <span
                      key={item.label}
                      ref={el => {
                        chipsRef.current[i] = el
                      }}
                      style={{ willChange: 'transform' }}
                      className={`absolute ${item.pos} rounded-full border px-3.5 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider shadow-lg transition-colors duration-300 ${
                        isCurrent
                          ? 'border-[#FF5722] bg-[#303841] text-[#FF5722]'
                          : 'border-[#76ABAE]/40 bg-[#303841]/90 text-[#EFE8DD]/85'
                      }`}
                    >
                      {item.label}
                    </span>
                  )
                })}
              </div>
            </div>
          </div>

          {/* HUD CONTROLS & STEP RAIL */}
          <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between px-4 sm:px-8 pt-20 pb-6 sm:pb-8">
            <div className="flex flex-col items-center gap-2.5">
              <div className="pointer-events-auto flex items-center gap-2 sm:gap-5 px-3 sm:px-5 py-2 rounded-full border border-[#76ABAE]/30 bg-[#303841]/90 shadow-lg">
                {stages.map((st, idx) => {
                  const isActive = activeStage === idx
                  return (
                    <button
                      key={st.num}
                      type="button"
                      onClick={() => controllerRef.current?.jumpToStage(idx)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
                        isActive ? 'text-[#EFE8DD] font-bold' : 'text-[#EFE8DD]/60 hover:text-[#EFE8DD]'
                      }`}
                    >
                      <span
                        className={`inline-grid place-items-center w-5 h-5 rounded-full border text-[10px] transition-colors ${
                          isActive
                            ? 'bg-[#FF5722] border-[#FF5722] text-white'
                            : 'border-[#76ABAE]/40 text-[#EFE8DD]/80'
                        }`}
                      >
                        {st.num}
                      </span>
                      <span className={isActive ? 'inline' : 'hidden sm:inline'}>{st.lbl}</span>
                    </button>
                  )
                })}
              </div>

              <div className="w-[min(420px,76vw)] h-[3px] rounded-full bg-white/15 overflow-hidden">
                <div
                  ref={hudFillRef}
                  className="h-full w-full bg-[#FF5722] origin-left shadow-[0_0_12px_1px_#FF5722]"
                  style={{ transform: 'scaleX(0)' }}
                />
              </div>

              <div className="pointer-events-auto">
                <button
                  type="button"
                  onClick={handleDemoClick}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FF5722] hover:bg-[#E64A19] text-white px-4 py-1.5 text-xs font-bold shadow-md transition-colors cursor-pointer"
                >
                  <span className="font-mono text-[11px]">{demoIcon}</span>
                  <span>{demoLabel}</span>
                </button>
              </div>
            </div>

            <div className="self-center text-center max-w-[560px] w-full rounded-2xl bg-[#222831]/80 border border-white/10 px-4 py-3">
              <h3 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[#EFE8DD]">
                {stages[activeStage].title}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#EFE8DD]/75 leading-relaxed">
                {stages[activeStage].desc}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Reduced-motion static fallback */}
      <div className="pp-static-flow mx-auto max-w-6xl px-4 sm:px-6 pb-16 space-y-6">
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => controllerRef.current?.startDemo()}
            className="inline-flex items-center gap-2 rounded-full bg-[#FF5722] hover:bg-[#E64A19] text-white px-5 py-2.5 text-xs font-bold shadow-md transition-colors cursor-pointer"
          >
            <span className="font-mono text-[11px]">▶</span>
            <span>{t(lang, 'demo_play')}</span>
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {stages.map(st => (
            <article
              key={st.num}
              className="rounded-2xl border border-[#76ABAE]/30 bg-[#303841] p-5 flex flex-col gap-2"
            >
              <span className="font-mono text-xs font-bold text-[#FF5722]">
                {st.num} · {st.lbl}
              </span>
              <h3 className="font-display text-base font-bold text-[#EFE8DD]">{st.title}</h3>
              <p className="text-xs text-[#EFE8DD]/75 leading-relaxed">{st.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
