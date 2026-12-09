import React, { useEffect } from 'react'
import { ExternalLink, ShieldCheck, X } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { PurgePrintMark } from './PurgePrintMark'
import { t, type Lang } from '../lib/i18n'

interface DemoQrModalProps {
  open: boolean
  onClose: () => void
  demoUrl: string
  lang: Lang
  onOpenPortal: () => void
}

export const DemoQrModal: React.FC<DemoQrModalProps> = ({
  open,
  onClose,
  demoUrl,
  lang,
  onOpenPortal,
}) => {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#222831]/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-qr-modal-title"
        className="w-full max-w-sm rounded-3xl border border-[#76ABAE]/35 bg-[#FAF7F0] text-[#303841] p-6 shadow-2xl flex flex-col items-center gap-4 text-center"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <PurgePrintMark className="h-6 w-6 text-[#303841]" />
            <div className="text-left">
              <h2 id="demo-qr-modal-title" className="font-display text-base font-bold leading-tight">
                {t(lang, 'demo_qr_title')}
              </h2>
              <p className="text-[11px] text-[#303841]/70">{t(lang, 'demo_qr_subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'demo_qr_close')}
            className="h-8 w-8 rounded-xl border border-[#303841]/15 bg-white hover:border-[#FF5722] flex items-center justify-center text-[#303841] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="w-full rounded-2xl bg-[#303841] p-4 flex flex-col items-center gap-3 shadow-md">
          <div className="flex items-center justify-between w-full text-[11px] font-mono text-[#EFE8DD]/80">
            <span className="font-bold text-[#EFE8DD]">PURGEPRINT DEMO COUNTER</span>
            <span className="text-[#FF5722]">LIVE QR</span>
          </div>
          <div className="rounded-xl bg-white p-3 shadow-sm">
            <QRCodeSVG value={demoUrl} size={196} level="M" includeMargin={false} />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-semibold text-[#EFE8DD]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#76ABAE]" aria-hidden="true" />
            Zero WhatsApp · Auto-Purged After Print
          </span>
        </div>

        <p className="text-xs text-[#303841]/75 leading-relaxed">{t(lang, 'demo_qr_hint')}</p>

        <button
          type="button"
          onClick={() => {
            onClose()
            onOpenPortal()
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5722] hover:bg-[#E64A19] px-5 py-3 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
        >
          <span>{t(lang, 'demo_qr_open_btn')}</span>
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
