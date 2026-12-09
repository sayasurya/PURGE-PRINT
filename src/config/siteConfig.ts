export const siteConfig = {
  brandName: 'PurgePrint',
  domain: 'https://purgeprint.com',
  tagline: 'Instant zero-cable, auto-purging wireless counter print hub.',
  creator: {
    name: 'PurgePrint Team',
    role: 'Core Engineering & Support',
    email: 'support@purgeprint.com',
    githubUrl: 'https://github.com/sayasurya/AURA-PRINT',
    githubHandle: 'sayasurya',
    instagramHandle: 'purgeprint',
    instagramUrl: 'https://instagram.com/purgeprint',
  },
  support: {
    whatsappUrl: 'mailto:support@purgeprint.com?subject=PurgePrint%20Shop%20Support',
    email: 'support@purgeprint.com',
    helpPath: '/help',
  },
  github: {
    repoOwner: 'sayasurya',
    repoName: 'AURA-PRINT',
    releasesApiUrl: 'https://api.github.com/repos/sayasurya/AURA-PRINT/releases/latest',
    releasesListApiUrl: 'https://api.github.com/repos/sayasurya/AURA-PRINT/releases?per_page=10',
    releasesPageUrl: 'https://github.com/sayasurya/AURA-PRINT/releases',
    fallbackVersion: 'v0.2.0',
    fallbackWindowsUrl: 'https://github.com/sayasurya/AURA-PRINT/releases/latest',
    fallbackMacUrl: 'https://github.com/sayasurya/AURA-PRINT/releases/latest',
  },
  adsense: {
    // Replace with your approved AdSense publisher ID (e.g. 'ca-pub-1234567890123456')
    clientId: '',
    defaultSlot: '0000000000',
  },
} as const

export function navigateTo(path: string) {
  if (typeof window === 'undefined') return
  if (window.location.pathname + window.location.search === path) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const DEFAULT_ADMIN_EMAILS = ['suryasaya096@gmail.com']

function parseAdminEmails(): string[] {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
  const raw = env?.VITE_ADMIN_EMAILS
  if (!raw || !raw.trim()) {
    return DEFAULT_ADMIN_EMAILS
  }
  const parsed = raw
    .split(',')
    .map(email => email.trim().toLowerCase())
    .filter(Boolean)
  return parsed.length > 0 ? parsed : DEFAULT_ADMIN_EMAILS
}

export const ADMIN_EMAILS: string[] = parseAdminEmails()

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false
  return ADMIN_EMAILS.includes(email.trim().toLowerCase())
}
