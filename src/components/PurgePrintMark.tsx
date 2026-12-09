import React from 'react'

interface PurgePrintMarkProps {
  className?: string
  accentColor?: string
}

/**
 * Geometric folded-paper "P" mark inspired by the PurgePrint identity:
 * charcoal/ink stem + folded top loop + signal orange folded corner triangle.
 */
export const PurgePrintMark: React.FC<PurgePrintMarkProps> = ({
  className = 'h-7 w-7',
  accentColor = '#FF5722',
}) => (
  <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={className}>
    <rect x="8.5" y="6" width="7" height="28" fill="currentColor" />
    <path d="M15.5 6h18v9l-9.5 9.5h-8.5z" fill="currentColor" />
    <path d="M25 6h8.5v8.5z" fill={accentColor} />
  </svg>
)

interface PurgePrintWordmarkProps {
  className?: string
  textColorClass?: string
}

export const PurgePrintWordmark: React.FC<PurgePrintWordmarkProps> = ({
  className = 'text-lg',
  textColorClass = 'text-[#303841]',
}) => (
  <span className={`font-display font-bold tracking-tight ${textColorClass} ${className}`}>
    Purge<span className="text-[#FF5722]">Print</span>
  </span>
)
