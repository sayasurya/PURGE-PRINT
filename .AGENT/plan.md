# AURA-PRINT — Master Architecture & Phase-Wise UI-Verifiable Implementation Plan (`PLAN.md`)

**Repository:** [sayasurya/AURA-PRINT](https://www.google.com/search?q=https://github.com/sayasurya/AURA-PRINT) (`main`, v0.2.0)  
**Target:** Transform AuraPrint into a ₹149/month Indian retail Xerox counter OS + 20-tool India-first client-side document hub, shipping **visible, manually testable UI outcomes in every single phase** while obeying `AGENTS.md` low-token rules.

---

## 1. Target System Architecture

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ 1. BROWSER CLIENT (React 18 + Vite + Tailwind + Radix UI + Web Workers)    │
│                                                                            │
│  ├── Public Hub (/, /tools/*)      100% Client-Side WASM/Canvas Engine     │
│  │    • 20 Free Tools (pdf-lib, PDF.js, qpdf-wasm, JSZip, Canvas)          │
│  │    • Zero file uploads to server • Dedicated SEO routes                 │
│  │                                                                         │
│  ├── Customer Portal (/u/:shopId)  Mobile-First Upload & Pay Flow          │
│  │    • 2-Tap Presets • Client Page Count & Photo Compression              │
│  │    • In-Browser PDF Unlock • Live Slab Price • UPI Deep Link            │
│  │    • Giant High-Contrast Token Status Screen                            │
│  │                                                                         │
│  ├── Shop Counter (/shop-panel)    Keyboard-First High-Contrast Dashboard  │
│  │    • Express vs. Bulk Lanes • Hotkeys • Pre-Print Fix & Split           │
│  │    • Add-On POS • Khata Ledger • Staff PIN • EOD Tally                  │
│  │                                                                         │
│  └── Second-Screen TV (/display/:shopId)  Live Token Board + Voice Callout │
└───────────────────────────────┬──────────────────────┬─────────────────────┘
                                │ HTTPS / REST / SSE   │ Local LAN HTTP (Offline Fallback)
                                ▼                      ▼
┌──────────────────────────────────────────┐  ┌──────────────────────────────────────┐
│ 2. CLOUDFLARE EDGE (worker/index.ts)     │  │ 3. TAURI v2 DESKTOP BRIDGE (Rust)    │
│  • Cloudflare D1 (SQLite migrations)     │  │    src-tauri/src/main.rs             │
│    - shops, staff_pins, print_jobs       │  │  • Silent Printing (SumatraPDF)      │
│    - job_items, pricing_slabs, addons    │  │  • Dual/Multi-Printer Status & Route │
│    - khata_accounts, khata_ledger        │  │  • WhatsApp/USB Hot-Folder Watcher   │
│    - daily_closings, subscriptions       │  │  • Local Wi-Fi Fallback Portal       │
│  • Ephemeral File Store (R2 / TTL purge) │  │    (src-tauri/src/portal.html)       │
│    - 15-min Jam Buffer / 24-hr DPDP TTL  │  └──────────────────────────────────────┘
│  • Auth: Google OAuth + Mobile OTP + PIN │
└──────────────────────────────────────────┘
```

### Key Architectural Decisions
- **Break the Monoliths First (Phase 0):** Splitting `src/App.tsx`, `src/CustomerUploadPortal.tsx`, and `worker/index.ts` into feature modules prevents Antigravity from reading 1,000+ line files on every task—cutting future token usage by 70%+ permanently.
- **100% Client-Side Free Tools:** All 20 landing-page tools run in browser Web Workers (`pdf-lib`, `pdfjs-dist`, `jszip`, Canvas). Zero Cloudflare Worker CPU or R2 bandwidth cost.
- **Hybrid Cloud + Local LAN Print Bridge:** Cloud handles QR intake, billing, and Khata; Tauri (`src-tauri/src/main.rs`) handles silent SumatraPDF dispatch, printer health, hot-folder intake, and offline LAN fallback when shop broadband drops.
- **Strict Scope Isolation per Phase:** Each phase touches only its listed files and ends with ONE capped verification command (`npx tsc --noEmit 2>&1 | head -n 35`) plus a manual browser check.

---

## 2. D1 Database Schema Additions (`migrations/`)

| Migration | New Tables / Columns | Purpose |
| :--- | :--- | :--- |
| `0002_auth_and_pricing.sql` | `shops` (`upi_id`, `throttle_mode`, `lang`, `purge_minutes`, `subscription_status`, `trial_ends_at`), `staff_pins`, `pricing_slabs` | Mobile OTP/PIN auth, ₹149/mo trial tracking, slab rates, rush-hour throttle |
| `0003_bundles_and_pos.sql` | `job_bundles` (`token_number`, `lane`, `payment_status`, `staff_pin_id`), `job_items` (`color_pages_json`, `is_reprint`), `addon_services`, `quick_cash_sales` | Multi-file 1-token bundles, Express/Bulk lanes, mixed color split, POS add-ons, physical xerox sales |
| `0004_khata_and_eod.sql` | `khata_customers`, `khata_entries`, `daily_closings` | Regular customer credit ledger, WhatsApp reminders, shift/EOD cash-vs-UPI reconciliation |

---

## 3. Phase-Wise Execution Plan (Every Phase Has a Visible UI Check)

### Phase 0 — Foundation, Visual Cleanup & Monolith Split
- **Goal:** Remove immediate live-site friction and modularize the codebase so every subsequent phase is fast and low-token.
- **Exact Files Touched:**
  - Add `AGENTS.md` at repo root
  - `src/components/LogoLoader.tsx` (remove blocking full-screen splash delay)
  - `src/components/AdBanner.tsx` (delete empty `SPONSORED · AURAPRINT FREE TOOLS` placeholder)
  - `src/index.css` & `tailwind.config.js` (add High-Contrast Daylight Counter theme tokens)
  - Modularize `src/App.tsx` → `src/features/counter/`, `src/CustomerUploadPortal.tsx` → `src/features/customer/`, `src/pages/ToolsPage.tsx` → `src/features/tools/`
- **Visible UI Outcome:**
  - Homepage loads immediately with zero splash spinner and zero empty ad banner.
  - Shop counter displays a crisp Daylight/Dark theme toggle in the header.
- **Manual UI Check Checklist:**
  - [ ] Hard-refresh `/` and confirm hero renders instantly without `LOADING AURAPRINT...` blocking screen.
  - [ ] Scroll below the 3 tool cards and confirm the empty `SPONSORED` bar is completely gone.
  - [ ] Open `/shop-panel` and confirm existing routes/components still render with zero console errors.
- **Check Command:** `npx tsc --noEmit 2>&1 | head -n 35`

---

### Phase 1 — Landing Page Conversion & Shop Portal Login Redesign
- **Goal:** Fix the #1 conversion leaks on `/` and `/shop-panel` so Indian shop owners understand the ₹149/mo value in 15 seconds.
- **Exact Files Touched:**
  - `src/pages/HomePage.tsx`, `src/components/SiteLayout.tsx`, `src/config/siteConfig.ts`
  - `src/features/counter/ShopLoginView.tsx` (replaces dead-end dark login card)
  - `src/lib/i18n.ts` (English + Hindi toggle dictionary)
  - `worker/index.ts` + `migrations/0002_auth_and_pricing.sql` (Mobile OTP + Staff PIN endpoints)
- **Visible UI Outcome:**
  - **Homepage (`/`):** Transparent **₹149/month (₹5/day · 14-Day Free Trial · ₹1,499/yr)** pricing section; interactive **"Scan Demo QR"** card in hero; primary CTA changed to **"Start Free in Browser"** (Desktop Bridge as secondary); English/हिंदी language switcher in navbar.
  - **Shop Portal (`/shop-panel`):** Split-screen login showing live counter preview on left + clean login box on right (Google + Mobile OTP + Staff 4-Digit PIN); top-left `← Back to AuraPrint` link; bottom-right WhatsApp Support button; plain privacy copy (removes *"registered Shop ID row"* jargon).
- **Manual UI Check Checklist:**
  - [ ] Switch `English ↔ हिंदी` in the navbar and verify hero + pricing labels switch cleanly.
  - [ ] Scan the homepage Demo QR from your phone and confirm it opens the live demo upload screen.
  - [ ] Open `/shop-panel` logged out: verify split-screen preview, `← Back to AuraPrint`, WhatsApp help link, Mobile OTP tab, Staff PIN tab, and zero database jargon.
- **Check Command:** `npx tsc --noEmit 2>&1 | head -n 35`

---

### Phase 2 — Customer Upload Portal Overhaul (20-Second Mobile Flow)
- **Goal:** Let walk-in customers configure, unlock, price, and pay for their own jobs on their phone in under 20 seconds.
- **Exact Files Touched:**
  - `src/features/customer/` (`QuickPresets.tsx`, `FileCart.tsx`, `PdfUnlockModal.tsx`, `PriceSummaryBar.tsx`, `TokenStatusScreen.tsx`)
  - `src/lib/clientPdfMeta.ts` (client-side page count, image auto-compression, encrypted PDF detection)
  - `src/api/client.ts` & `worker/index.ts` (bundle submission + token generation + live status polling)
- **Visible UI Outcome:**
  - **Upload Screen (`/u/:shopId`):** 4 giant visual 1-tap preset tiles (`B&W Single`, `B&W Back-to-Back`, `Color`, `Aadhaar/ID Card`); plain Indian terms (zero "Simplex/Duplex Long Edge"); multi-file cart with per-file copy/color controls; instant locked-PDF password prompt on phone; sticky bottom live bill bar (`Total: ₹28 → Pay & Send`); 1-tap `upi://pay` button.
  - **Post-Submit Screen:** Giant high-contrast boarding-pass card: **`TOKEN #42` | `3rd in Queue (~2 mins)` | `PAID ₹28`**, plus live shop status banner (`Busy` / `Color Offline`).
- **Manual UI Check Checklist:**
  - [ ] Test on mobile viewport (375px): upload 2 PDFs + 1 camera photo into a single cart with different color/copy settings.
  - [ ] Upload a password-protected PDF and confirm the inline password unlock prompt appears before submit.
  - [ ] Verify sticky total updates live as copies/pages/duplex change, and clicking `Pay via UPI` triggers a valid `upi://pay?...&am=...` URI.
  - [ ] Submit and verify giant `TOKEN #XX` card renders clearly at arm's length.
- **Check Command:** `npx tsc --noEmit 2>&1 | head -n 35`

---

### Phase 3 — Core Counter Speed & Crowd Management Dashboard
- **Goal:** Cut shopkeeper job-processing time to <15 seconds during peak college/court rush hours.
- **Exact Files Touched:**
  - `src/features/counter/` (`SplitQueueBoard.tsx`, `JobBundleCard.tsx`, `KeyboardShortcutBar.tsx`, `ReprintBufferDrawer.tsx`, `RushThrottleBar.tsx`, `AudioAlertManager.ts`)
  - `worker/index.ts` + `migrations/0003_bundles_and_pos.sql` (lane assignment, 15-min/24-hr reprint retention, throttle state)
- **Visible UI Outcome:**
  - **Split Queue:** Side-by-side **Express Lane (1–10 pgs)** and **Bulk Lane (11+ pgs)** with 1-click promote button.
  - **Keyboard Counter Mode:** Active row highlight + visible keycaps (`[Space] Preview`, `[Enter] Print`, `[P] Paid`, `[R] Reprint`, `[D] Done`) working without touching the mouse.
  - **Audible Ping & Toast:** Distinct chime + desktop notification toast when a new job arrives.
  - **Jam Recovery Drawer:** `Recent / Reprint (15m)` drawer with partial page-range input (`37-60`) and `₹0 Jam Reprint` toggle.
  - **Rush-Hour Throttle Pills:** Header switches for `Accepting All`, `Express Only`, `Pre-Paid UPI Only`, and `Color Offline` (immediately reflected on Customer Portal).
- **Manual UI Check Checklist:**
  - [ ] Submit a 3-page job and a 25-page job; verify they auto-land in Express vs. Bulk lanes and play distinct chimes.
  - [ ] Navigate, preview, mark paid, and complete a job using ONLY the keyboard (`↑/↓`, `Space`, `P`, `Enter`).
  - [ ] Open `Recent / Reprint` drawer, enter pages `2-4` with `Jam Reprint`, and confirm total does not double-charge.
  - [ ] Toggle `Color Offline` in Shop Panel and verify Customer Portal immediately disables Color mode with a banner.
- **Check Command:** `npx tsc --noEmit 2>&1 | head -n 35`

---

### Phase 4 — Pre-Print "Fix & Clean", Mixed Color Splitter & Second-Screen TV Board
- **Goal:** Eliminate Photoshop detouring, prevent costly color-print errors, and clear crowds away from the counter desk.
- **Exact Files Touched:**
  - `src/features/counter/` (`PrePrintFixToolbar.tsx`, `MixedColorSplitter.tsx`, `QueuePdfUnlocker.tsx`)
  - `src/pages/TokenDisplayPage.tsx` (new route `/display/:shopId` for shop TV / spare Android tablet)
  - `src/lib/imageClean.ts` (auto-deskew, shadow removal / Magic B&W, rotate, fit-to-A4)
- **Visible UI Outcome:**
  - **Preview Modal:** 4 big 1-click buttons (`Auto-Crop`, `Clean White B&W`, `Rotate 90°`, `Fit A4`) with instant before/after preview; inline red lock banner for encrypted PDFs with Indian e-Aadhaar password hint.
  - **Mixed Color Splitter:** Visual page thumbnail strip—clicking any page toggles its border between **Blue (Color)** and **Gray (B&W)**, auto-updating price and routing color vs. B&W pages to separate printers.
  - **Token TV Screen (`/display/:shopId`):** Full-screen high-contrast `NOW PRINTING` & `READY FOR PICKUP` board with optional Web Speech voice callout (*"Token 42 ready"*).
- **Manual UI Check Checklist:**
  - [ ] Open a dark/crooked phone photo in Preview and click `Clean White B&W` + `Rotate 90°` to inspect crisp white output.
  - [ ] On a 5-page PDF, click pages `1` and `4` to mark Color; verify split bill shows `2 Color + 3 B&W` accurately.
  - [ ] Open `/display/:shopId` in a second browser window, mark Token #42 ready in Shop Panel, and verify it flashes green + speaks aloud.
- **Check Command:** `npx tsc --noEmit 2>&1 | head -n 35`

---

### Phase 5 — Money Protection: Slab Pricing, Dynamic UPI, Add-On POS, Khata, Staff PIN & EOD Tally
- **Goal:** Turn ₹149/month into an undeniable ROI by plugging cash leaks and capturing high-margin services.
- **Exact Files Touched:**
  - `src/features/counter/` (`SlabPricingSettings.tsx`, `AddonPosBar.tsx`, `QuickCashXeroxModal.tsx`, `KhataLedgerTab.tsx`, `StaffPinSwitcher.tsx`, `EodClosingModal.tsx`, `StandeePosterGenerator.ts`)
  - `worker/index.ts` + `migrations/0004_khata_and_eod.sql`
- **Visible UI Outcome:**
  - **Settings:** Editable slab pricing table (`1–10 pgs`, `11–50 pgs`, `50+ pgs`) + customizable 6-chip Add-On POS bar (`Spiral Binding ₹30`, `Lamination ₹20`, `PVC ₹50`, `Scan ₹10`, `Folder ₹15`).
  - **Counter Quick-Bill:** `F2` floating keypad to log physical photocopy cash/UPI sales in 3 seconds.
  - **Khata Tab:** Searchable regular-customer ledger showing pending balances + 1-click `WhatsApp Reminder (with UPI link)` + `Settle` button.
  - **Staff PIN & EOD:** Top-right PIN switcher (locks owner settings/deletes) + `Close Day` modal displaying Cash vs. UPI vs. Khata vs. Jam Waste + `Send Daily Summary to Owner WhatsApp` + `Download Counter QR Standee (A4 PDF)`.
- **Manual UI Check Checklist:**
  - [ ] Set slab rule `11+ pgs = ₹1.50` and verify both Customer Portal and Shop Panel calculate a 20-page job as ₹30.
  - [ ] Attach `+ Spiral Binding ₹30` to a job and confirm counter UPI QR updates to the exact new total.
  - [ ] Log a `Khata` entry, click `WhatsApp Reminder`, and verify pre-filled `wa.me` message opens with exact balance.
  - [ ] Switch to a Staff PIN and verify Settings/Delete Revenue buttons are locked; click `Download Counter Standee` and inspect the A4 PDF.
- **Check Command:** `npx tsc --noEmit 2>&1 | head -n 35`

---

### Phase 6 — Tauri Desktop Print Bridge: Silent Print, Printer Failover, Hot-Folder & Offline LAN
- **Goal:** Make counter hardware rock-solid on low-spec Windows 7/10 shop PCs—even when broadband drops.
- **Exact Files Touched:**
  - `src-tauri/src/main.rs`, `src-tauri/src/portal.html`, `src-tauri/Cargo.toml`
  - `src/features/counter/PrinterHealthStrip.tsx`, `src/features/counter/WalkInDropZone.tsx`
- **Visible UI Outcome:**
  - **Header Printer Strip:** Live status pills (`Laser-1: Ready`, `Color-1: Offline`) with 1-click **"Reroute Pending B&W → Backup Printer"** failover button.
  - **WhatsApp/USB Bridge:** Persistent drag-and-drop bar at top of queue + `Hot-Folder Active (Desktop/AuraPrint-Drop)` badge that auto-ingests dropped files as Walk-In jobs.
  - **Offline LAN Indicator:** Automatic switch to `Offline LAN Mode (192.168.x.x)` banner with local QR when internet disconnects.
- **Manual UI Check Checklist:**
  - [ ] Drop a PDF into `Desktop/AuraPrint-Drop` (or drag from File Explorer) and confirm it appears in the live queue with auto-page-count.
  - [ ] Trigger a print job via Tauri and verify silent dispatch through SumatraPDF with zero Windows print popup.
  - [ ] Disconnect internet and verify `Offline LAN Mode` badge + local `portal.html` QR upload still pushes jobs to the queue.
- **Check Command:** `cargo check --manifest-path src-tauri/Cargo.toml --quiet 2>&1 | head -n 35`

---

### Phase 7 — Free Landing Page Tools Wave 1 (iLovePDF Hub + Tools #1–#10)
- **Goal:** Launch the searchable, filterable 100% client-side tool hub and the first 10 highest-volume PDF & Indian ID tools.
- **Exact Files Touched:**
  - `src/pages/ToolsPage.tsx` (category tabs + instant search bar + SEO routes `/tools/:slug`)
  - `src/features/tools/ToolShell.tsx` (shared dropzone, privacy badge, progress bar, post-export *"Print at AuraPrint Shop / Own a shop? ₹149/mo"* CTA)
  - `src/features/tools/` (10 tool modules: `MergePdf`, `SplitPdf`, `CompressExactKb`, `UnlockPdf`, `ProtectPdf`, `OrganizePages`, `PdfToImage`, `ImageToPdfV2`, `IdCardSheetV2`, `PassportPhotoV2`)
- **Visible UI Outcome:**
  - Filterable iLovePDF-style grid (`All`, `PDF Essentials`, `Indian ID & Exams`, `Photo & Print Prep`) with live search (`"aadhaar"`, `"200kb"`, `"merge"`).
  - 10 working standalone tool pages—each showing instant client-side output preview, file size reduction stats, and 1-click download.
- **Manual UI Check Checklist:**
  - [ ] Test search bar on `/tools` and verify instant filtering + clean `/tools/<slug>` URL navigation.
  - [ ] Run **Compress PDF** with target `200 KB` and verify downloaded file is strictly `<= 200 KB`.
  - [ ] Run **Unlock PDF** on a password-protected PDF and confirm browser Network tab shows **0 bytes uploaded** to any server.
  - [ ] Test **Aadhaar/ID Sheet V2** (batch 4-card A4) and **Passport Photo V2** (35×45mm + white/blue BG).
- **Check Command:** `npx tsc --noEmit 2>&1 | head -n 35`

---

### Phase 8 — Free Landing Page Tools Wave 2 (Tools #11–#20) + Thermal Receipt & Polish
- **Goal:** Complete all 20 viral Indian/print-prep tools and add final shop retention polish.
- **Exact Files Touched:**
  - `src/features/tools/` (10 tool modules: `ExamPhotoResizer`, `MaskAadhaar`, `NupBookletMaker`, `CleanScanEnhancer`, `CropPdfMargins`, `PageNumbersWatermark`, `SignPdfTransparent`, `GrayscaleInkSaver`, `DocToPdf`, `UpiPosterMaker`)
  - `src/features/counter/ThermalReceiptPrint.tsx` (58mm/80mm print layout)
  - `src/pages/HomePage.tsx` (showcase top tools + live counter metrics/testimonials slot)
- **Visible UI Outcome:**
  - Complete 20-tool hub live on `/tools` with dedicated SEO metadata per tool.
  - **Exam Resizer** shows exact SSC/UPSC/NEET/JEE presets + `Name & Date` strip preview.
  - **Mask Aadhaar** shows draggable/auto redaction over first 8 digits with flattened PDF output.
  - **N-Up Booklet** shows live 2-in-1 / 4-in-1 / 6-in-1 A4 sheet preview.
  - **Thermal Receipt** button in Shop Panel opens clean 58mm/80mm receipt print layout.
- **Manual UI Check Checklist:**
  - [ ] Test **Govt Exam Resizer** (`SSC Photo 20–50KB`) and verify exact pixel + KB output.
  - [ ] Test **Mask Aadhaar** and confirm copied text from the exported PDF does not contain the masked 8 digits.
  - [ ] Test **N-Up 4-in-1**, **Clean Scan**, **Sign PDF (transparent paper signature)**, and **UPI Poster Maker** end-to-end.
  - [ ] Click `Print Receipt (58mm)` on a completed Shop Panel job and inspect clean print preview.
- **Check Command:** `npm run build 2>&1 | tail -n 25`

---

## 4. Antigravity Execution Protocol (How to Run This Plan Without Hitting Rate Limits)

1. **1 Phase = 1 Fresh Chat Session:** Never run two phases in the same Antigravity thread. Start a fresh chat and prompt: *"Follow `AGENTS.md` and `PLAN.md`. Implement Phase X only."*
2. **Manual UI Gate Between Phases:** Always run `npm run dev`, verify every `[ ]` checkbox in your browser/phone, and only commit + move to Phase `X+1` after signing off.
3. **Never Touch Out-of-Scope Folders:** Phases 0–5 & 7–8 stay strictly inside `src/` + `worker/` (never touch `src-tauri/`). Only Phase 6 touches Rust/Tauri.
