import React from 'react'
import { SiteLayout } from '../components/SiteLayout'
import { ParallaxLayer, RevealBlock } from '../components/ScrollParallax'
import { navigateTo, siteConfig } from '../config/siteConfig'

interface LegalPageProps {
  type: 'privacy' | 'terms' | 'about'
}

export default function LegalPage({ type }: LegalPageProps) {
  const path =
    type === 'privacy' ? '/privacy-policy' : type === 'terms' ? '/terms' : '/about'

  return (
    <SiteLayout activePath={path}>
      <article className="mx-auto max-w-3xl px-4 pt-28 pb-16 sm:pt-32 sm:px-6">
        <div className="mb-8 flex flex-wrap gap-2">
          {[
            { label: 'Privacy Policy', href: '/privacy-policy', active: type === 'privacy' },
            { label: 'Terms of Service', href: '/terms', active: type === 'terms' },
            { label: 'About PurgePrint', href: '/about', active: type === 'about' },
          ].map(tab => (
            <button
              key={tab.href}
              type="button"
              onClick={() => navigateTo(tab.href)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                tab.active
                  ? 'bg-[#303841] text-[#EFE8DD] border-[#303841]'
                  : 'bg-white/85 text-[#303841] border-[#303841]/20 hover:border-[#FF5722]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <ParallaxLayer speed={0.04}>
          <RevealBlock>
        {type === 'privacy' && (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-[#FF5722]">Policy</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#303841] sm:text-4xl">
              Privacy Policy
            </h1>
            <p className="mt-2 text-xs text-[#76ABAE] font-medium">Last updated: November 2026 · {siteConfig.domain}</p>

            <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#303841]/90">
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">1. Overview</h2>
                <p className="mt-2">
                  At PurgePrint ({siteConfig.domain}), we take document privacy seriously. Whether you use our free
                  browser-based printing tools (/tools) or upload a document to a local print shop (/upload), your files
                  are handled strictly for printing and formatting.
                </p>
              </section>
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">2. Client-Side Print Tools (/tools)</h2>
                <p className="mt-2">
                  All image cropping, ID card layout generation, passport photo sheet creation, and Image-to-PDF
                  compression on our /tools page run 100% locally inside your browser. Your photos and documents are
                  never uploaded to our servers when using these tools.
                </p>
              </section>
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">3. Counter Upload &amp; Auto-Deletion</h2>
                <p className="mt-2">
                  When you scan a shop&apos;s QR code and submit a file to print, the file is transmitted securely to
                  temporary storage solely so the shop&apos;s PurgePrint desktop app can spool it to the printer.
                  Once printed or rejected, the temporary file is automatically deleted.
                </p>
              </section>
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">4. Cookies &amp; Data Storage</h2>
                <p className="mt-2">
                  We use local storage only for essential user preferences (such as selected language and printer options).
                  Customer upload pages (/upload) are lightweight and zero-tracking.
                </p>
              </section>
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">5. Contact &amp; Support</h2>
                <p className="mt-2">
                  For any privacy questions, contact the PurgePrint team at{' '}
                  <a href={`mailto:${siteConfig.creator.email}`} className="text-[#FF5722] font-semibold hover:underline">
                    {siteConfig.creator.email}
                  </a>.
                </p>
              </section>
            </div>
          </>
        )}

        {type === 'terms' && (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-[#FF5722]">Terms</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#303841] sm:text-4xl">
              Terms of Service
            </h1>
            <p className="mt-2 text-xs text-[#76ABAE] font-medium">Last updated: November 2026 · {siteConfig.domain}</p>

            <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#303841]/90">
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">1. Acceptance of Terms</h2>
                <p className="mt-2">
                  By accessing PurgePrint ({siteConfig.domain}), using our free browser tools, or installing the
                  PurgePrint Desktop application, you agree to these Terms of Service.
                </p>
              </section>
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">2. Acceptable Use</h2>
                <p className="mt-2">
                  You agree to use PurgePrint only for lawful document printing and personal formatting purposes.
                  Automated abuse, spamming print queues, or uploading malicious files is strictly prohibited.
                </p>
              </section>
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">3. Disclaimer of Warranties</h2>
                <p className="mt-2">
                  PurgePrint is provided &ldquo;as is&rdquo; without warranties of any kind. Shopkeepers are solely
                  responsible for their physical printers, paper stock, and verifying customer print jobs before printing.
                </p>
              </section>
              <section className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm">
                <h2 className="text-base font-bold text-[#303841]">4. Contact</h2>
                <p className="mt-2">
                  Questions regarding these terms can be sent to{' '}
                  <a href={`mailto:${siteConfig.creator.email}`} className="text-[#FF5722] font-semibold hover:underline">
                    {siteConfig.creator.email}
                  </a>.
                </p>
              </section>
            </div>
          </>
        )}

        {type === 'about' && (
          <>
            <p className="text-xs font-bold uppercase tracking-wider text-[#FF5722]">About</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#303841] sm:text-4xl">
              About PurgePrint
            </h1>

            <div className="mt-8 space-y-6 text-sm leading-relaxed text-[#303841]/90">
              <div className="rounded-2xl border border-[#76ABAE]/20 bg-white/70 p-6 shadow-sm space-y-4">
                <p>
                  <strong>PurgePrint</strong> was engineered to solve a daily headache at local photocopy shops,
                  cyber cafes, and college print counters: customers having to save the shopkeeper&apos;s phone number
                  on WhatsApp, share Wi-Fi passwords, or plug in untrusted USB drives just to print a document.
                </p>
                <p>
                  With PurgePrint, a shopkeeper installs a lightweight desktop app on Windows or macOS and places a
                  single QR standee on the counter. Customers scan, crop documents or ID cards, and print in seconds
                  — while temporary files are automatically purged once printed.
                </p>
                <p>
                  Alongside the desktop counter engine, PurgePrint provides free, 100% browser-based tools for students
                  and shopkeepers, including our ID Card A4 Sheet Maker, Passport Photo Sheet Maker, and Image-to-PDF Compressor.
                </p>
                <p>
                  Reach out anytime at{' '}
                  <a href={`mailto:${siteConfig.creator.email}`} className="text-[#FF5722] font-semibold hover:underline">
                    {siteConfig.creator.email}
                  </a>.
                </p>
              </div>
            </div>
          </>
        )}
          </RevealBlock>
        </ParallaxLayer>
      </article>
    </SiteLayout>
  )
}
