# PurgePrint Landing Page Migration Plan (`landing-page.plan.md`)

> **Scope:** Complete migration plan from the **AuraPrint** landing page to **PurgePrint** (`purgeprint.com`) per `.AGENT/AGENT.md`. No application code is modified yet.

---

## 1. Current Codebase Audit

### 1.1 Existing Routes & App Entrypoints (`src/main.tsx`)
- `/` → `src/pages/HomePage.tsx` (Marketing landing page — **primary migration target**)
- `/tools` → `src/pages/ToolsPage.tsx` (Client-side pre-print utilities — **preserve intact**)
- `/download` → `src/pages/DownloadPage.tsx` (Windows `.exe` & macOS `.dmg` desktop installers — **preserve & surface on landing page**)
- `/upload` → `src/CustomerUploadPortal.tsx` (Mobile QR customer upload portal — **preserve intact**)
- `/shop-panel` → `src/App.tsx` (Counter / Shopkeeper web & Tauri terminal — **preserve intact**)
- `/admin` → `src/AdminPanel.tsx` (Super Admin panel — **preserve intact**)
- `/guides`, `/help`, `/about`, `/privacy`, `/terms` → `GuidesPage.tsx`, `HelpPage.tsx`, `LegalPage.tsx`

### 1.2 Branding Touchpoints to Migrate
- `index.html`: `<title>` and splash screen label (`AuraPrint` → `PurgePrint`).
- `src/config/siteConfig.ts`: `brandName` (`AuraPrint` → `PurgePrint`), `domain` (`purgeprint.com`), `github` release URLs (`fallbackWindowsUrl`, `fallbackMacUrl`, `releasesApiUrl`).
- `src/components/SiteLayout.tsx`: Header logo alt text, navigation links, footer links (`About AuraPrint` → `About PurgePrint`), and Dark/Light theme toggle integration.
- `src/pages/HomePage.tsx`: Full replacement with the 3D parallax PurgePrint landing page.

### 1.3 Original Pre-Print Tools to Preserve (`src/pages/ToolsPage.tsx`)
Every existing client-side tool in `ToolsPage.tsx` must remain 100% functional and directly linked from the new PurgePrint landing page:
1. **ID Card A4 Sheet Maker** (`id: 'idcard'`) — 2-on-1 / A4 layout with `Original`, `Crisp B&W` (`bw`), and `Magic Color` (`color`) filters.
2. **Passport Photo Grid Maker** (`id: 'passport'`) — Multi-copy A4 photo grid generator.
3. **Image to PDF & Compressor** (`id: 'img2pdf'`) — Client-side image-to-PDF conversion and compression with `triggerDownload`.

---

## 2. Migration & Component Architecture

### 2.1 Files to Create
- `src/components/Parallax3D.tsx`: GPU-accelerated (`transform`, `opacity`, `clip-path` only) 3D parallax engine using `requestAnimationFrame` + scroll interpolation (`lerp`), supporting Z-depth layers, pointer/drag tilt, and `prefers-reduced-motion` fallback.
- `src/components/ScanToPrintSequence.tsx`: Sticky 3D stage for the 4-step **Scan to Print → Purged** lifecycle with interactive HUD step buttons (`01–04`), **Play / Pause 4-Step Demo** toggle, and centered coordinate origin.
- `src/components/PrivacyComparison.tsx`: **Print Shop Privacy Problem** comparison section (*Today's Shop PC WhatsApp/Downloads leak* vs. *PurgePrint zero-trace tunnel*).

### 2.2 Files to Update
- `src/pages/HomePage.tsx`:
  - **Hero 3D Assembly**: `PurgePrint · A4 · 01 · Purged` + `Scan to print` QR Standee with continuous idle levitation, mouse-reactive 3D tilt, sweeping orange laser scanline over the QR code, and floating `0 BYTES RETAINED` Z-depth badge.
  - **Privacy Comparison**: Placed between Hero and the 4-Step 3D Lifecycle.
  - **4-Step 3D Lifecycle**: `<ScanToPrintSequence />`.
  - **Preserved Tools Showcase**: Direct cards linking to `/tools` (ID Card A4 Sheet Maker, Passport Photo Grid Maker, Image to PDF & Compressor), `/upload`, and `/shop-panel`.
  - **Counter Terminal & Desktop Downloads**: OS auto-detection highlighting **Windows (`.exe`)** or **macOS (`.dmg` — Apple Silicon & Intel)** while keeping both installers and the **Web Terminal (`/shop-panel`)** one click away, wired to `siteConfig.github`.
- `src/components/SiteLayout.tsx`: Add Dark (`#111113`) / Light (`#F5F2EB`) theme toggle with `#FF5A1F` Purge Orange accents and accessible contrast in both themes.
- `src/config/siteConfig.ts` & `index.html`: Update brand metadata to `PurgePrint` / `purgeprint.com`.

---

## 3. 3D Parallax & Scroll Choreography Spec

### 3.1 Design Tokens & Theme Continuity
- **Dark Counter:** `#111113`
- **Daylight Paper-Wrap:** `#F5F2EB`
- **Purge Orange:** `#FF5A1F`
- Both themes maintain WCAG AA contrast for body text, HUD controls, and badges.

### 3.2 Sticky 3D Stage Keyframes (`p = 0.0 → 1.0`)
- **`p = 0.00 – 0.25` (01 · Scan from Phone):** 3D counter QR standee + 3D smartphone camera viewfinder locking onto the QR with a sweeping `#FF5A1F` scan beam. Fully visible at `p = 0` (zero blank frame).
- **`p = 0.25 – 0.50` (02 · Encrypted Upload):** Document packet lifts from the phone in Z-space, wraps inside folding 3D encryption armor, and seals with an `E2E ENCRYPTED` / `AES-256` 3D lock badge.
- **`p = 0.50 – 0.75` (03 · Get Print):** 3D counter printer hardware extrudes a warm-paper (`#F5F2EB`) physical sheet while rendering in RAM with instant UPI payment—zero local disk writes.
- **`p = 0.75 – 1.00` (04 · Auto-Delete / Purge):** Physical sheet remains intact below while the digital copy shreds into 3D vertical ribbons that twist, scatter across X/Y/Z, and dissolve as a live counter drops from `2.4 MB → 0 B`, ending with a 3D `PRINTED & PURGED — 0 BYTES LEFT` stamp.

### 3.3 Responsive & Performance Strategy
- Centered coordinate origin (`transform-origin: center center`) with responsive scale clamping across `390px` mobile to `1920px` desktop so no 3D element clips.
- Strict GPU-only properties (`transform`, `opacity`, `clip-path`) for 60fps.
- `prefers-reduced-motion: reduce` disables continuous levitation/lerp and renders clean static step frames.

---

## 4. Phased Implementation & Verification Checklist

1. **Phase 1 — Tokens & 3D Engine:** Update `siteConfig.ts`, `index.html`, `SiteLayout.tsx` (theme toggle), and create `Parallax3D.tsx`.
2. **Phase 2 — Storytelling Sections:** Create `PrivacyComparison.tsx` and `ScanToPrintSequence.tsx` (with `01–04` HUD + Play/Pause demo).
3. **Phase 3 — HomePage Assembly:** Migrate `HomePage.tsx` with Hero 3D QR Standee, preserved `/tools` links, and Windows (`.exe`) + macOS (`.dmg`) download section.
4. **Phase 4 — Verification (per `.AGENT/AGENT.md`):**
   - Run `npx tsc --noEmit | head -n 35` (0 TypeScript errors).
   - Run `npm run build | tail -n 25` (clean Vite production bundle).
   - Verify all 3 original tools in `/tools`, `/upload`, `/shop-panel`, both `.exe` and `.dmg` download links, centered 3D framing at `390px` and `1920px`, and Dark/Light theme contrast.
