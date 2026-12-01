# AuraPrint

**AuraPrint** is a zero-cable print-shop management platform combining a native **Windows & macOS desktop print spooler** (Tauri + Rust), a **Cloudflare Workers + D1 + R2** edge backend, a **customer QR upload portal**, and a **Google OAuth-protected shopkeeper dashboard**.

---

## Key Features

- **Mandatory Google OAuth & Row-Level Shop Isolation:** Shopkeepers authenticate with Google; Cloudflare Worker JWT verification and D1 `owner_email` checks ensure every shop only receives and manages its own print jobs.
- **Customer QR Upload Portal (`/upload?shop=<shop_id>`):** Walk-in customers scan a counter QR standee from their phone browser—no app install or login required—and preview/customize PDFs, images, and ID cards before submitting.
- **Native Desktop Spooler (Windows & macOS):** Fast Rust-powered print engine with dual B&W / Color printer routing, local Wi-Fi IPP/HTTP server, live PDF preview, cash register tracking, and automatic R2 file cleanup after printing.
- **Release Updates & Rollback:** Built-in update checker inside the app and on `/download` with support for rolling back to any previous Windows (`.exe`) or macOS (`.dmg`) release.

---

## Architecture

| Layer | Technology | Location |
| --- | --- | --- |
| Frontend & Shop Panel | React 18, TypeScript, Vite, Tailwind CSS | `src/` |
| Desktop Runtime | Tauri v2 + Rust + Axum | `src-tauri/` |
| Edge API & Auth | Cloudflare Workers (HMAC-SHA256 JWT + Google OAuth) | `worker/index.ts` |
| Database & Storage | Cloudflare D1 (`auraprint-db`) + R2 (`auraprint-temp-docs`) | `migrations/`, `wrangler.jsonc` |
| CI/CD Releases | GitHub Actions (`windows-latest` + `macos-latest`) | `.github/workflows/release.yml` |

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Locally
```bash
# Web dev server
npm run dev

# Desktop app (Tauri)
npm run tauri dev
```

### 3. Build & Deploy Cloudflare Worker
Configure Google OAuth secrets in Cloudflare (never commit `client_secret_*.json`):
```bash
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

Build frontend assets and deploy:
```bash
npm run build
npx wrangler deploy
```

---

## Cross-Platform Desktop Releases (Windows & macOS)

Pushing a version tag (`v*`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml) to build and publish:
- **Windows:** NSIS installer (`.exe`)
- **macOS:** Universal Apple Silicon + Intel disk image (`.dmg`) and `.app`

```bash
git tag v0.2.0
git push origin v0.2.0
```


Email: suryasaya096@gmail.com
Password: AuraPrint@2026!