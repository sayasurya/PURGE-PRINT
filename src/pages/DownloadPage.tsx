import React, { useEffect, useState } from 'react'
import { Download, Monitor, Laptop, CheckCircle2, ExternalLink } from 'lucide-react'
import { SiteLayout } from '../components/SiteLayout'
import { AdBanner } from '../components/AdBanner'
import { ParallaxLayer, RevealBlock, TiltSurface } from '../components/ScrollParallax'
import { navigateTo, siteConfig } from '../config/siteConfig'

interface ReleaseInfo {
  version: string
  publishedAt: string
  notes: string
  windowsUrl: string
  macUrl: string
  releasePageUrl: string
}

export default function DownloadPage() {
  const [release, setRelease] = useState<ReleaseInfo>({
    version: siteConfig.github.fallbackVersion,
    publishedAt: '',
    notes: 'Includes Dual Printer Routing, 4×6 Photo & Legal support, Instant QR Counter Portal, and Auto-Purge Privacy.',
    windowsUrl: siteConfig.github.fallbackWindowsUrl,
    macUrl: siteConfig.github.fallbackMacUrl,
    releasePageUrl: siteConfig.github.releasesPageUrl,
  })
  const [previousReleases, setPreviousReleases] = useState<ReleaseInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [activeSetupStep, setActiveSetupStep] = useState<1 | 2 | 3>(1)
  const [detectedOs] = useState<'win' | 'mac'>(() => {
    if (typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent)) {
      return 'mac'
    }
    return 'win'
  })

  useEffect(() => {
    let active = true
    fetch(siteConfig.github.releasesListApiUrl)
      .then(res => (res.ok ? res.json() : null))
      .then((list: Array<{
        tag_name?: string
        published_at?: string
        body?: string
        html_url?: string
        draft?: boolean
        assets?: Array<{ name: string; browser_download_url: string }>
      }> | null) => {
        if (!active || !Array.isArray(list)) return
        const published = list.filter(r => !r.draft)
        if (published.length === 0) return

        const mapRelease = (data: (typeof published)[number]): ReleaseInfo => {
          const assets = Array.isArray(data.assets) ? data.assets : []
          const winAsset = assets.find(a => /\.(exe|msi)$/i.test(a.name))
          const macAsset = assets.find(a => /\.(dmg|app\.tar\.gz)$/i.test(a.name))
          return {
            version: data.tag_name || siteConfig.github.fallbackVersion,
            publishedAt: data.published_at ? new Date(data.published_at).toLocaleDateString() : '',
            notes: data.body ? String(data.body).slice(0, 600) : release.notes,
            windowsUrl: winAsset?.browser_download_url || data.html_url || siteConfig.github.fallbackWindowsUrl,
            macUrl: macAsset?.browser_download_url || data.html_url || siteConfig.github.fallbackMacUrl,
            releasePageUrl: data.html_url || siteConfig.github.releasesPageUrl,
          }
        }

        const mapped = published.map(mapRelease)
        setRelease(mapped[0])
        setPreviousReleases(mapped.slice(1))
      })
      .catch(() => {
        // Keep fallback values cleanly
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <SiteLayout activePath="/download">
      <section className="bg-[#EFE8DD]/85 pt-28 sm:pt-32 pb-20 border-b border-[#76ABAE]/20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 text-center">
          <ParallaxLayer speed={0.05}>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#76ABAE]/30 bg-white/85 px-4 py-1 text-xs font-semibold uppercase tracking-wider text-[#303841] shadow-sm">
              <span className="pp-pulse-dot h-2 w-2 rounded-full bg-[#FF5722]" />
              {loading ? 'Checking latest release…' : `Version: ${release.version}`}
              {release.publishedAt && <span className="text-[#303841]/60">· {release.publishedAt}</span>}
            </span>

            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-[#303841] sm:text-5xl">
              PurgePrint Desktop Bridge
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-[#303841]/80 leading-relaxed">
              Turn any Windows or macOS counter PC into a zero-cable, QR-powered wireless print hub in under 2 minutes.
            </p>
          </ParallaxLayer>

          {/* Windows & macOS Download Cards */}
          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 text-left">
            <RevealBlock delayMs={0}>
              <TiltSurface className="h-full">
                <div className={`h-full rounded-3xl border bg-white p-8 sm:p-9 shadow-sm flex flex-col justify-between transition-colors ${detectedOs === 'win' ? 'border-[#FF5722]' : 'border-[#76ABAE]/30 hover:border-[#FF5722]'}`}>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF5722] text-white shadow-sm">
                        <Monitor className="h-6 w-6" />
                      </div>
                      {detectedOs === 'win' && (
                        <span className="rounded-full bg-[#FF5722]/15 border border-[#FF5722]/30 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF5722]">
                          Recommended for your PC
                        </span>
                      )}
                    </div>
                    <h2 className="mt-5 font-display text-2xl font-bold text-[#303841]">Windows 10 / 11</h2>
                    <p className="mt-2 text-sm text-[#303841]/80 leading-relaxed">
                      64-bit Installer (.exe) with bundled silent PDF &amp; photo spool engine. Native USB, Wi-Fi, and Windows spooler integration.
                    </p>
                  </div>
                  <a
                    href={release.windowsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5722] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#E64A19] transition-colors shadow-sm"
                  >
                    <Download className="h-4 w-4" />
                    Download for Windows ({release.version})
                  </a>
                </div>
              </TiltSurface>
            </RevealBlock>

            <RevealBlock delayMs={90}>
              <TiltSurface className="h-full">
                <div className={`h-full rounded-3xl border bg-[#303841] p-8 sm:p-9 text-[#EFE8DD] shadow-md flex flex-col justify-between transition-colors ${detectedOs === 'mac' ? 'border-[#FF5722]' : 'border-[#76ABAE]/30 hover:border-[#FF5722]'}`}>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#76ABAE]/20 text-[#76ABAE]">
                        <Laptop className="h-6 w-6" />
                      </div>
                      {detectedOs === 'mac' && (
                        <span className="rounded-full bg-[#76ABAE]/20 border border-[#76ABAE]/40 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#76ABAE]">
                          Recommended for your Mac
                        </span>
                      )}
                    </div>
                    <h2 className="mt-5 font-display text-2xl font-bold">macOS (Apple Silicon &amp; Intel)</h2>
                    <p className="mt-2 text-sm text-[#EFE8DD]/80 leading-relaxed">
                      Universal Disk Image (.dmg) for macOS 12 Monterey and newer. Native AirPrint &amp; CUPS printer relay support.
                    </p>
                  </div>
                  <a
                    href={release.macUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-8 inline-flex items-center justify-center gap-2 rounded-xl bg-[#76ABAE] px-6 py-3.5 text-sm font-bold text-[#303841] hover:bg-[#8DBEC0] transition-colors shadow-sm"
                  >
                    <Download className="h-4 w-4" />
                    Download for macOS ({release.version})
                  </a>
                </div>
              </TiltSurface>
            </RevealBlock>
          </div>

          <div className="mt-8">
            <a
              href={release.releasePageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF5722] hover:underline"
            >
              View all releases &amp; checksums on GitHub <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {previousReleases.length > 0 && (
            <div className="mt-10 mx-auto max-w-3xl rounded-2xl border border-[#76ABAE]/25 bg-white/80 p-5 text-left shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-bold text-[#303841]">Previous Releases (Rollback)</h3>
                <span className="text-xs text-[#303841]/60">Downgrade anytime if needed</span>
              </div>
              <div className="space-y-2">
                {previousReleases.map(prev => (
                  <div
                    key={prev.version}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#76ABAE]/15 bg-[#EFE8DD]/40 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-[#303841]">{prev.version}</span>
                      {prev.publishedAt && <span className="ml-2 text-[#303841]/60">{prev.publishedAt}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={prev.windowsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-[#303841] px-2.5 py-1 font-semibold text-white hover:bg-[#3A444F]"
                      >
                        Windows
                      </a>
                      <a
                        href={prev.macUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-[#76ABAE] px-2.5 py-1 font-semibold text-[#303841] hover:bg-[#8DBEC0]"
                      >
                        macOS
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Interactive 3-Step Setup + System Requirements */}
      <section className="bg-[#EFE8DD]/45 py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 grid grid-cols-1 gap-8 md:grid-cols-2">
          <RevealBlock delayMs={0}>
            <div className="rounded-3xl bg-white border border-[#76ABAE]/25 p-8 shadow-sm h-full flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-xl font-bold text-[#303841]">3-Step Counter Setup</h3>
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FF5722]">
                    Tap step to inspect
                  </span>
                </div>
                <div className="mt-6 space-y-3 text-sm text-[#303841]/80">
                  {[
                    {
                      step: 1 as const,
                      title: 'Install & Launch:',
                      desc: 'Run the PurgePrint installer on your counter PC and map your B&W and Color printers.',
                      tip: 'Supports HP LaserJet, Canon Pixma, Epson EcoTank & Brother via USB or LAN.',
                    },
                    {
                      step: 2 as const,
                      title: 'Print QR Standee:',
                      desc: 'Click "Print QR Standee" inside the app and display it at the counter.',
                      tip: 'One permanent QR link works over customer 4G/5G without Wi-Fi passwords.',
                    },
                    {
                      step: 3 as const,
                      title: 'Accept & Auto-Purge:',
                      desc: 'Customers scan, align IDs, and print jobs arrive directly in your live queue.',
                      tip: 'Files wipe automatically after spooling—0 bytes left on counter disk.',
                    },
                  ].map(item => {
                    const isOpen = activeSetupStep === item.step
                    return (
                      <button
                        key={item.step}
                        type="button"
                        onClick={() => setActiveSetupStep(item.step)}
                        className={`w-full text-left flex gap-3.5 rounded-2xl border p-3.5 transition-colors cursor-pointer ${
                          isOpen
                            ? 'border-[#FF5722] bg-[#FAF7F0]'
                            : 'border-[#303841]/10 bg-white hover:border-[#76ABAE]'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isOpen ? 'bg-[#FF5722] text-white' : 'bg-[#303841] text-white'
                          }`}
                        >
                          {item.step}
                        </span>
                        <div className="min-w-0">
                          <div>
                            <strong className="text-[#303841]">{item.title}</strong> {item.desc}
                          </div>
                          {isOpen && (
                            <p className="mt-1.5 text-xs font-medium text-[#FF5722]">{item.tip}</p>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigateTo('/shop-panel')}
                className="mt-6 w-full rounded-xl bg-[#303841] hover:bg-[#222831] px-4 py-2.5 text-xs font-bold text-[#EFE8DD] transition-colors cursor-pointer"
              >
                Or Launch Web Terminal in Browser →
              </button>
            </div>
          </RevealBlock>

          <RevealBlock delayMs={90}>
            <div className="rounded-3xl bg-white border border-[#76ABAE]/25 p-8 shadow-sm h-full">
              <h3 className="font-display text-xl font-bold text-[#303841]">System Requirements</h3>
              <ul className="mt-6 space-y-3.5 text-sm text-[#303841]/80">
                {[
                  'Windows 10 / Windows 11 (64-bit) or macOS 12+',
                  'Any Canon, HP, Epson, Brother, or Ricoh USB / Wi-Fi / LAN printer',
                  '4 GB RAM and 150 MB free disk space',
                  'Internet connection for Cloud QR orders (Local LAN works offline too)',
                ].map(req => (
                  <li key={req} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#76ABAE]" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 rounded-2xl bg-[#EFE8DD] border border-[#76ABAE]/30 p-4">
                <p className="text-xs font-bold text-[#303841]">Release Highlights ({release.version})</p>
                <p className="mt-1 text-xs leading-relaxed text-[#303841]/80 whitespace-pre-line">{release.notes}</p>
              </div>
            </div>
          </RevealBlock>
        </div>

        <AdBanner className="mt-12 px-4" />
      </section>
    </SiteLayout>
  )
}
