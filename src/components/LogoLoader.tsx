import React from 'react'
import { PurgePrintMark } from './PurgePrintMark'

interface LogoLoaderProps {
  size?: number
  label?: string
  labelClassName?: string
}

export const LogoLoader: React.FC<LogoLoaderProps> = ({
  size = 160,
  label,
  labelClassName = 'text-xs font-semibold tracking-wider uppercase text-slate-400',
}) => {
  const iconBox = Math.round(size * 0.62)
  const ringSize = Math.round(size * 0.82)
  return (
    <div className="flex flex-col items-center justify-center gap-4">
      <div style={{ width: size, height: size }} className="relative flex items-center justify-center">
        <div
          style={{ width: ringSize, height: ringSize }}
          className="absolute rounded-full border-2 border-[#FF5722]/25 border-t-[#FF5722] animate-spin"
        />
        <div
          style={{ width: iconBox, height: iconBox }}
          className="relative rounded-2xl bg-[#FAF7F0] dark:bg-[#222831] shadow-lg ring-1 ring-[#303841]/15 dark:ring-white/10 p-3 flex items-center justify-center animate-pulse"
        >
          <PurgePrintMark className="w-full h-full text-[#303841] dark:text-[#EFE8DD]" />
        </div>
      </div>
      {label && <div className={labelClassName}>{label}</div>}
    </div>
  )
}
