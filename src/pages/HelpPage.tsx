import React, { useState } from 'react'
import { Mail, Send, CheckCircle2, ShieldCheck, Terminal, ChevronDown } from 'lucide-react'
import { SiteLayout } from '../components/SiteLayout'
import { ParallaxLayer, RevealBlock, TiltSurface } from '../components/ScrollParallax'
import { navigateTo, siteConfig } from '../config/siteConfig'

const HELP_FAQS = [
  {
    q: 'Customer sees "Counter Offline" when scanning QR',
    a: 'Keep PurgePrint Desktop Bridge or the Web Counter open in your browser on the shop PC — it sends a live heartbeat every 30 seconds to keep your counter online.',
  },
  {
    q: 'Printer receives jobs on the wrong paper or wrong printer',
    a: 'Open Settings → Printers & Network inside the Shopkeeper Portal to bind your B&W Laser printer and Color InkTank printer separately.',
  },
  {
    q: 'How quickly are uploaded Aadhaar / PDF files deleted?',
    a: 'Temporary cloud objects and local print buffers are deleted automatically right after the job is marked Printed or Rejected.',
  },
]

export default function HelpPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [sent, setSent] = useState(false)
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0)

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !message.trim()) return
    const subject = encodeURIComponent(`PurgePrint Support Request from ${name.trim()}`)
    const body = encodeURIComponent(`Name: ${name.trim()}\nEmail: ${email.trim() || 'Not provided'}\n\nMessage:\n${message.trim()}`)
    window.location.href = `mailto:${siteConfig.creator.email}?subject=${subject}&body=${body}`
    setSent(true)
  }

  return (
    <SiteLayout activePath="/help">
      <section className="bg-[#EFE8DD]/85 pt-28 sm:pt-32 pb-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <ParallaxLayer speed={0.05}>
            <div className="text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-[#FF5722]">Help &amp; Support</p>
              <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#303841]">
                How can we help?
              </h1>
              <p className="mt-3 text-base text-[#303841]/75">
                Quick troubleshooting guides and direct assistance for PurgePrint.
              </p>
            </div>
          </ParallaxLayer>

          {/* Interactive Quick Diagnostics */}
          <RevealBlock className="mt-10">
            <div className="rounded-3xl border border-[#76ABAE]/25 bg-white/90 p-6 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-1">
                <h2 className="font-display text-base font-bold text-[#303841]">Quick Troubleshooting</h2>
                <button
                  type="button"
                  onClick={() => navigateTo('/guides')}
                  className="text-xs font-bold text-[#FF5722] hover:underline cursor-pointer"
                >
                  Open Full Guides →
                </button>
              </div>
              {HELP_FAQS.map((faq, idx) => {
                const open = openFaqIdx === idx
                return (
                  <div key={faq.q} className="rounded-2xl border border-[#303841]/12 bg-[#FAF7F0] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      aria-expanded={open}
                      className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-xs sm:text-sm font-semibold text-[#303841] cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown className={`h-4 w-4 text-[#FF5722] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    {open && (
                      <div className="px-4 pb-3.5 text-xs text-[#303841]/80 leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </RevealBlock>

          {/* Quick Contact + Support Desk */}
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-5">
            <RevealBlock delayMs={50} className="md:col-span-3">
              <div className="h-full rounded-3xl border border-[#76ABAE]/20 bg-white/90 p-7 shadow-sm">
                <h2 className="font-display text-lg font-bold text-[#303841]">Send a Support Message</h2>
              <p className="mt-1 text-xs text-[#303841]/70">
                Report a bug, request a feature, or ask for print shop setup assistance.
              </p>

              {sent ? (
                <div className="mt-6 rounded-2xl bg-[#76ABAE]/15 border border-[#76ABAE]/30 p-5 text-sm text-[#303841] flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#76ABAE] mt-0.5" />
                  <div>
                    <p className="font-bold">Email draft opened!</p>
                    <p className="mt-1 text-xs">
                      You can also reach us directly at <span className="font-semibold text-[#FF5722]">{siteConfig.creator.email}</span>.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="mt-5 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#303841] mb-1">Your Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full rounded-xl border border-[#76ABAE]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#FF5722]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#303841] mb-1">Your Email (Optional)</label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[#76ABAE]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#FF5722]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#303841] mb-1">Message</label>
                    <textarea
                      required
                      rows={4}
                      value={message}
                      onChange={e => setMessage(e.target.value)}
                      placeholder="Describe your question or issue…"
                      className="w-full rounded-xl border border-[#76ABAE]/40 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#FF5722]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FF5722] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#E64A19] transition-colors shadow-sm"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send Message
                  </button>
                </form>
              )}
              </div>
            </RevealBlock>

            <RevealBlock delayMs={120} className="md:col-span-2">
              <TiltSurface className="h-full">
                <div className="h-full rounded-3xl bg-[#303841] p-7 text-[#EFE8DD] flex flex-col justify-between shadow-md">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[#FF5722]">Technical Support</p>
                    <h2 className="mt-2 font-display text-2xl font-bold">PurgePrint Helpdesk</h2>
                    <p className="mt-1 text-xs text-[#76ABAE]">Enterprise &amp; Counter Support</p>
                    <p className="mt-4 text-xs leading-relaxed text-[#EFE8DD]/80">
                      PurgePrint is built for high-throughput photocopy shops, cyber cafes, and service counters to eliminate WhatsApp print queues and cable bottlenecks.
                    </p>
                  </div>
                  <div className="mt-6 space-y-3 text-xs">
                    <a href={`mailto:${siteConfig.creator.email}`} className="flex items-center gap-2 text-[#EFE8DD] hover:text-[#FF5722] transition-colors">
                      <Mail className="h-4 w-4 text-[#FF5722]" />
                      {siteConfig.creator.email}
                    </a>
                    <div className="flex items-center gap-2 text-[#EFE8DD]/80">
                      <ShieldCheck className="h-4 w-4 text-[#76ABAE]" />
                      Zero telemetry &amp; client-side privacy
                    </div>
                    <div className="flex items-center gap-2 text-[#EFE8DD]/80">
                      <Terminal className="h-4 w-4 text-[#76ABAE]" />
                      Direct Windows spooler &amp; mDNS relay
                    </div>
                  </div>
                </div>
              </TiltSurface>
            </RevealBlock>
          </div>
        </div>
      </section>
    </SiteLayout>
  )
}
