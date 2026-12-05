# AuraPrint Features Overview

AuraPrint is a print-shop management and customer self-service platform combining free browser-based document tools on the landing page with a QR-powered Shop Portal for print counters.

---

## 1. Free Tools (Landing Page & `/tools`)

All free tools run **100% client-side in the browser**—no files are uploaded to any server, ensuring complete privacy.

### 1.1 Aadhaar & ID Card A4 Sheet Maker
- **Purpose:** Formats front and back photos of ID cards (Aadhaar, PAN, Voter ID, Driving License) onto a single print-ready A4 sheet.
- **Key Features:**
  - Separate Front & Back image upload slots.
  - **Smart Card Auto-Crop:** Automatic card boundary detection (`cardDetector.ts`).
  - **Image Filters:** `Original`, `Crisp B&W`, and `Magic Color` enhancement.
  - **Instant Export:** Generates a high-resolution A4 PDF/image ready for printing.

### 1.2 Passport Photo Sheet Maker
- **Purpose:** Creates multi-copy passport-size photo grids on standard print paper.
- **Key Features:**
  - Single photo upload with automatic grid tiling.
  - Supports standard passport dimensions for A4 or 4×6 photo sheets.
  - Instant download as a print-ready sheet.

### 1.3 Image to PDF & Compressor
- **Purpose:** Converts multiple images into a single, size-optimized PDF document.
- **Key Features:**
  - Multi-image upload with thumbnail previews and reordering.
  - **Compression Presets:** `High (90%)`, `Balanced (75%)`, and `Compact (55%)`.
  - **Instant Export:** Merges and compresses images into a single downloadable PDF.

---

## 2. Shop Portal

The Shop Portal connects walk-in customers with the print shop counter via QR code, alongside a desktop/cloud counter dashboard for shopkeepers.

### 2.1 Customer Upload Portal (`CustomerUploadPortal.tsx`)
- **Purpose:** Lets customers scan a shop's counter QR code to upload files and configure print jobs from their phone without sharing WhatsApp/email.
- **Key Features:**
  - **QR Scan-to-Print:** Opens the shop-specific upload page directly from the counter QR.
  - **Multi-Format Upload:** Supports PDFs, images, and documents.
  - **Print Customization:**
    - Paper sizes: `A4`, `Legal (8.5×14")`, and `4×6 Photo`.
    - Color mode (`B&W` / `Color`), copies, duplex (`Simplex`, `Duplex Long`, `Duplex Short`), page range, and rotation.
  - **Counter Status & Confirmation:** Shows live counter online/offline status and a job confirmation token upon submission.

### 2.2 Shop Counter & Desktop App (`App.tsx`)
- **Purpose:** Manages incoming print jobs, billing, and local/cloud printers at the shop counter.
- **Key Features:**
  - **Multi-Channel Job Queue:** Receives jobs from Wi-Fi/IPP, Web/Cloud, Relay, and Walk-in channels.
  - **Dual Printer Routing:** Routes B&W, Color, and Photo/Card jobs to designated local printers.
  - **Live Pricing & Billing:** Configurable rates (`bwSingle`, `bwDuplex`, `colorSingle`, `cardScan`) with payment tracking (`unpaid`, `paid_cash`, `paid_upi`, `khata`).
  - **Auto-Purge Privacy:** Automatically deletes customer files after printing.

### 2.3 Super Admin Panel (`AdminPanel.tsx`)
- **Purpose:** Centralized monitoring for registered print shops.
- **Key Features:**
  - **Shop Status & Volume:** Tracks registered shops, live counter status, and Print vs. Scan volume comparisons.
  - **Global Activity Feed:** Displays the last 50 jobs across shops with job previewing.
