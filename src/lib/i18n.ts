import { useEffect, useState } from 'react'

export type Lang = 'en' | 'hi'

const STORAGE_KEY = 'purgeprint_lang'
const LANG_EVENT = 'purgeprint-lang-change'

export function getStoredLang(): Lang {
  if (typeof window === 'undefined') return 'en'
  const val = window.localStorage.getItem(STORAGE_KEY)
  return val === 'hi' ? 'hi' : 'en'
}

export function setStoredLang(lang: Lang) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(STORAGE_KEY, lang)
  window.dispatchEvent(new CustomEvent<Lang>(LANG_EVENT, { detail: lang }))
}

export function useLang(): [Lang, (lang: Lang) => void] {
  const [lang, setLangState] = useState<Lang>(getStoredLang)

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<Lang>
      if (custom.detail === 'en' || custom.detail === 'hi') {
        setLangState(custom.detail)
      }
    }
    window.addEventListener(LANG_EVENT, handler)
    return () => window.removeEventListener(LANG_EVENT, handler)
  }, [])

  return [lang, setStoredLang]
}

const DICT = {
  en: {
    nav_home: 'Home',
    nav_tools: 'Tools',
    nav_download: 'Download',
    nav_guides: 'Guides',
    nav_help: 'Help',
    nav_portal: 'Shopkeeper Portal',

    hero_badge: 'Zero WhatsApp · Zero Saved Files · Auto-Purging Print Hub',
    hero_title_1: 'Print from anywhere in the shop.',
    hero_title_2: 'Zero cables. Zero saved files.',
    hero_subtitle:
      'Customers scan your permanent counter QR, align Aadhaar/PAN IDs or PDFs on their phone, and route prints straight to your Laser or InkTank printer — without sharing WhatsApp numbers or leaving a copy behind.',
    cta_start_browser: 'Start Free in Browser',
    cta_download_desktop: 'Download Desktop Bridge',
    cta_show_qr: 'Scan Demo QR',
    cta_watch_flow: 'Play 4-Step 3D Flow',
    hero_card_stamp: 'AUTO-PURGED',
    hero_card_standee_foot: 'Scan · UPI · Print',
    hero_bytes_badge: '0 BYTES RETAINED',

    compare_badge: 'Dual-Sided Counter Reality',
    compare_title: 'WhatsApp printing leaks customer privacy — and clogs your counter.',
    compare_subtitle:
      'Every forward leaves sensitive IDs sitting on a shop PC while stealing 1.5 hours of daily counter time. Hover or tap either card to compare.',
    compare_left_tag: "Today's Xerox Counter",
    compare_left_status: 'Exposed & Slow',
    compare_left_stat: "strangers' files still in Downloads · ~1.5 hrs/day wasted cropping",
    compare_left_pill_1: 'Phone number shared',
    compare_left_pill_2: 'Saved on disk forever',
    compare_left_pill_3: 'Manual CR80 crop',
    compare_right_tag: 'PurgePrint Counter Hub',
    compare_right_status: 'Fast & Auto-Purged',
    compare_right_step_1: 'Permanent QR scan (no WhatsApp)',
    compare_right_step_2: 'CR80 auto-align + E2E tunnel',
    compare_right_step_3: '1-click Laser / InkTank + UPI',
    compare_right_step_4: 'Instant auto-purge after print',
    compare_right_stat: 'on disk · zero local copies · Cash & UPI tracked',
    compare_right_pill_1: 'No app required',
    compare_right_pill_2: 'Dual printer routing',
    compare_right_pill_3: 'Auto-deleted',

    scrolly_badge: '4-Stage Auto-Purge Lifecycle',
    scrolly_title: 'Printed on paper. Never saved on the counter PC.',
    scrolly_subtitle:
      'Scroll, move your cursor to orbit in 3D, click steps 01–04, or press play to watch a document print — and its digital copy shred to 0 B.',
    step_1_lbl: 'Scan',
    step_2_lbl: 'Upload & Align',
    step_3_lbl: 'Route & Print',
    step_4_lbl: 'Auto-Purge',
    step_1_title: 'Scan the permanent counter QR',
    step_1_desc: 'Opens instantly in Chrome or Safari. No app install, no Wi-Fi password, no WhatsApp number shared.',
    step_2_title: 'Encrypted upload & smart CR80 alignment',
    step_2_desc: 'PDFs and front/back Aadhaar or PAN cards straighten to exact A4 CR80 layout inside an E2E tunnel.',
    step_3_title: 'Bill Cash/UPI & route to Laser or InkTank',
    step_3_desc: 'Preview pages, set copies or duplex, track Cash or UPI, and print B&W or Color in one click.',
    step_4_title: 'Auto-purged the instant it prints',
    step_4_desc: 'Temporary cloud files and PC print buffers are wiped automatically. 0 bytes left for the next customer.',
    demo_play: 'Play 4-Step Demo',
    demo_pause: 'Pause Demo',
    demo_resume: 'Resume Demo',
    demo_replay: 'Replay Purge',

    pillars_title: 'Built for real counter operations.',
    pillars_subtitle:
      'Everything else a busy print studio needs daily — from offline LAN printing to daily cash tally and staff security.',
    pillar_1_title: 'Offline Wi-Fi & LAN Relay',
    pillar_1_desc: 'Broadband down? Accept local router QR uploads and forward print jobs across Windows PCs on Port 8631.',
    pillar_1_tag: 'Works Offline',
    pillar_1_cta: 'See Bridge Setup',
    pillar_2_title: 'Cash, UPI & Khata Ledger',
    pillar_2_desc: 'Track opening cash, Cash vs. UPI collections, refunds, 58mm UPI receipts, and 1-click daily CSV exports.',
    pillar_2_tag: 'Daily Register',
    pillar_2_cta: 'Open Shop Accounts',
    pillar_3_title: '4-Digit Owner PIN & Chimes',
    pillar_3_desc: 'Lock pricing, Shop ID, and sign-out from counter helpers with SHA-256 PIN security and audible order alerts.',
    pillar_3_tag: 'Staff Lock',
    pillar_3_cta: 'Open Counter Settings',
    pillar_4_title: 'A4, Legal, 4×6 & N-Up Portal',
    pillar_4_desc: 'Customers pick paper size, Crisp B&W shadow cleanup, Duplex, or 1–9 photos per sheet in English or हिंदी.',
    pillar_4_tag: 'EN / हिंदी Portal',
    pillar_4_cta: 'Try Customer Portal',
    tool_launch: 'Launch Free Tool',

    tools_title: 'Free Browser Print Tools',
    tools_subtitle: 'Runs 100% locally in your browser with instant 300 DPI PDF and JPG downloads. Zero uploads.',
    tools_open_all: 'Open All Tools',
    tool_1_title: 'Aadhaar & ID Card A4 Maker',
    tool_1_desc: 'Place front and back photos in exact CR80 (85.6 × 54 mm) size on one A4 sheet.',
    tool_1_tag: 'High Precision',
    tool_2_title: 'Passport Photo Grid Maker',
    tool_2_desc: 'Generate 6, 8, or 12 crisp 3.5 × 4.5 cm passport photos with cut guides on A4 or 4×6.',
    tool_2_tag: '300 DPI Export',
    tool_3_title: 'Image to PDF & Compressor',
    tool_3_desc: 'Combine multiple scanned photos into one PDF or compress files for online portals.',
    tool_3_tag: 'Multi-Page PDF',

    pricing_badge: 'Simple Shopkeeper Pricing',
    pricing_title: 'Save 1.5 hours every day for ₹5/day.',
    pricing_subtitle:
      'No more downloading WhatsApp files, renaming PDFs, or manually cropping Aadhaar cards. Start with a 14-day free trial.',
    pricing_per_month: '/month',
    pricing_meta: '₹5/day · 14-Day Free Trial · ₹1,499/yr',
    pricing_cta: 'Start 14-Day Free Trial',

    bridge_badge: 'Desktop Bridge & Web Terminal',
    bridge_title: 'Turn any counter PC into an auto-purging print hub.',
    bridge_subtitle:
      'Install the lightweight Windows or macOS Desktop Bridge for silent spooling, dual printer routing, and zero local file retention.',
    bridge_open_portal: 'Open Web Terminal',
    bridge_retained_label: 'Local copies retained',

    closing_title: 'Ready to upgrade your print counter?',
    closing_subtitle: 'Download PurgePrint Desktop Bridge for Windows/macOS or test the live Demo QR right now.',
    closing_get_win: 'Get Windows App',
    closing_helpdesk: 'Contact Helpdesk',

    demo_qr_title: 'Scan Demo QR',
    demo_qr_subtitle: 'Test the customer phone upload flow right now',
    demo_qr_hint: 'Scan with your phone camera or click below to preview the live mobile upload screen in demo mode.',
    demo_qr_open_btn: 'Open Live Customer Upload Demo',
    demo_qr_close: 'Close',
    counter_queue: 'Live Print Queue',
    counter_print_now: 'Print Now',
    counter_paid_upi: 'Paid via UPI',
    portal_upload_title: 'Upload & Print',
  },
  hi: {
    nav_home: 'होम',
    nav_tools: 'टूल्स',
    nav_download: 'डाउनलोड',
    nav_guides: 'गाइड',
    nav_help: 'सहायता',
    nav_portal: 'शॉपकीपर पोर्टल',

    hero_badge: 'बिना WhatsApp · बिना सेव की गई फाइलें · ऑटो-पर्ज प्रिंट हब',
    hero_title_1: 'दुकान में कहीं से भी प्रिंट करें।',
    hero_title_2: 'बिना केबल। बिना सेव की गई फाइल।',
    hero_subtitle:
      'ग्राहक आपका स्थायी काउंटर QR स्कैन करते हैं, फोन पर आधार/पैन ID या PDF सेट करते हैं, और सीधे Laser या InkTank प्रिंटर पर भेजते हैं — बिना WhatsApp नंबर शेयर किए और बिना कोई फाइल छोड़े।',
    cta_start_browser: 'ब्राउज़र में फ्री शुरू करें',
    cta_download_desktop: 'डेस्कटॉप ब्रिज डाउनलोड करें',
    cta_show_qr: 'डेमो QR स्कैन करें',
    cta_watch_flow: '4-स्टेप 3D फ्लो देखें',
    hero_card_stamp: 'ऑटो-पर्ज्ड',
    hero_card_standee_foot: 'स्कैन · UPI · प्रिंट',
    hero_bytes_badge: '0 बाइट्स शेष',

    compare_badge: 'काउंटर की दोनों ओर की हकीकत',
    compare_title: 'WhatsApp प्रिंटिंग से ग्राहक की प्राइवेसी खतरे में पड़ती है — और काउंटर धीमा होता है।',
    compare_subtitle:
      'हर फॉरवर्ड से निजी ID दुकान के PC पर रह जाती हैं और रोज़ 1.5 घंटे बर्बाद होते हैं। तुलना करने के लिए किसी भी कार्ड पर टैप करें।',
    compare_left_tag: 'आज का जेरॉक्स काउंटर',
    compare_left_status: 'असुरक्षित और धीमा',
    compare_left_stat: 'अजनबियों की फाइलें Downloads में · रोज़ ~1.5 घंटे क्रॉपिंग में बर्बाद',
    compare_left_pill_1: 'फ़ोन नंबर शेयर',
    compare_left_pill_2: 'PC पर हमेशा सेव',
    compare_left_pill_3: 'मैनुअल CR80 क्रॉप',
    compare_right_tag: 'PurgePrint काउंटर हब',
    compare_right_status: 'तेज़ और ऑटो-पर्ज्ड',
    compare_right_step_1: 'स्थायी QR स्कैन (बिना WhatsApp)',
    compare_right_step_2: 'CR80 ऑटो-अलाइन + एन्क्रिप्टेड टनल',
    compare_right_step_3: '1-क्लिक Laser / InkTank + UPI',
    compare_right_step_4: 'प्रिंट होते ही तुरंत ऑटो-पर्ज',
    compare_right_stat: 'डिस्क पर · कोई लोकल कॉपी नहीं · Cash व UPI हिसाब',
    compare_right_pill_1: 'किसी ऐप की ज़रूरत नहीं',
    compare_right_pill_2: 'ड्यूल प्रिंटर रूटिंग',
    compare_right_pill_3: 'ऑटो-डिलीट',

    scrolly_badge: '4-चरणीय ऑटो-पर्ज चक्र',
    scrolly_title: 'कागज़ पर प्रिंट। काउंटर PC पर कभी नहीं।',
    scrolly_subtitle:
      'स्क्रॉल करें, कर्सर से 3D घुमाएं, चरण 01–04 चुनें, या प्ले बटन दबाकर दस्तावेज़ प्रिंट होकर 0 B पर मिटने का लाइव दृश्य देखें।',
    step_1_lbl: 'स्कैन',
    step_2_lbl: 'अपलोड व अलाइन',
    step_3_lbl: 'रूट व प्रिंट',
    step_4_lbl: 'ऑटो-पर्ज',
    step_1_title: 'स्थायी काउंटर QR स्कैन करें',
    step_1_desc: 'Chrome या Safari में तुरंत खुलता है। कोई ऐप नहीं, कोई Wi-Fi पासवर्ड नहीं, कोई फ़ोन नंबर नहीं।',
    step_2_title: 'एन्क्रिप्टेड अपलोड और स्मार्ट CR80 अलाइनमेंट',
    step_2_desc: 'PDF और आगे-पीछे की आधार/पैन फोटो एन्क्रिप्टेड टनल में सीधे CR80 A4 लेआउट पर सेट होती हैं।',
    step_3_title: 'Cash/UPI बिलिंग व Laser/InkTank रूटिंग',
    step_3_desc: 'दुकानदार पेज प्रीव्यू देखता है, कॉपी सेट करता है और एक क्लिक में B&W या Color प्रिंटर पर भेजता है।',
    step_4_title: 'प्रिंट होते ही तुरंत ऑटो-पर्ज',
    step_4_desc: 'प्रिंट पूरा होते ही अस्थायी क्लाउड फाइल और PC बफर अपने आप मिट जाते हैं — 0 बाइट्स शेष।',
    demo_play: '4-स्टेप डेमो चलाएं',
    demo_pause: 'डेमो रोकें',
    demo_resume: 'फिर शुरू करें',
    demo_replay: 'दोबारा देखें',

    pillars_title: 'दुकान के हर काम के लिए तैयार।',
    pillars_subtitle:
      'ऑफलाइन LAN प्रिंटिंग से लेकर रोज़ाना कैश-UPI हिसाब और स्टाफ PIN सुरक्षा तक — हर ज़रूरी सुविधा एक जगह।',
    pillar_1_title: 'ऑफलाइन Wi-Fi व LAN रिले',
    pillar_1_desc: 'इंटरनेट बंद होने पर भी दुकान के राउटर QR से प्रिंट लें और पोर्ट 8631 पर दूसरे Windows PC पर भेजें।',
    pillar_1_tag: 'ऑफलाइन मोड',
    pillar_1_cta: 'ब्रिज सेटअप देखें',
    pillar_2_title: 'Cash, UPI व खाता रजिस्टर',
    pillar_2_desc: 'ओपनिंग कैश, UPI भुगतान, रिफंड, 58mm थर्मल रसीद और 1-क्लिक दैनिक CSV रिपोर्ट ट्रैक करें।',
    pillar_2_tag: 'दैनिक हिसाब',
    pillar_2_cta: 'शॉप अकाउंट खोलें',
    pillar_3_title: '4-अंकीय ओनर PIN व अलर्ट',
    pillar_3_desc: 'SHA-256 PIN लॉक से स्टाफ से रेट्स व सेटिंग्स सुरक्षित रखें और नए ऑर्डर पर साउंड अलर्ट पाएं।',
    pillar_3_tag: 'स्टाफ लॉक',
    pillar_3_cta: 'काउंटर सेटिंग खोलें',
    pillar_4_title: 'A4, Legal, 4×6 व N-Up पोर्टल',
    pillar_4_desc: 'ग्राहक खुद पेपर साइज, Crisp B&W फिल्टर, डुप्लेक्स या 1–9 फोटो ग्रिड हिंदी या English में चुन सकते हैं।',
    pillar_4_tag: 'EN / हिंदी पोर्टल',
    pillar_4_cta: 'ग्राहक पोर्टल आज़माएं',
    tool_launch: 'फ्री टूल खोलें',

    tools_title: 'मुफ़्त ब्राउज़र प्रिंट टूल्स',
    tools_subtitle: '100% आपके ब्राउज़र में चलता है और तुरंत 300 DPI PDF व JPG डाउनलोड देता है।',
    tools_open_all: 'सभी टूल्स खोलें',
    tool_1_title: 'आधार व ID कार्ड A4 मेकर',
    tool_1_desc: 'आगे और पीछे की फोटो को एक A4 शीट पर सटीक CR80 (85.6 × 54 mm) साइज में सेट करें।',
    tool_1_tag: 'सटीक CR80 साइज',
    tool_2_title: 'पासपोर्ट फोटो ग्रिड मेकर',
    tool_2_desc: 'A4 या 4×6 शीट पर कट गाइड के साथ 6, 8 या 12 स्पष्ट 3.5 × 4.5 cm पासपोर्ट फोटो बनाएं।',
    tool_2_tag: '300 DPI एक्सपोर्ट',
    tool_3_title: 'इमेज से PDF व कंप्रेसर',
    tool_3_desc: 'कई स्कैन की गई फोटो को एक PDF में जोड़ें या ऑनलाइन पोर्टल के लिए साइज कम करें।',
    tool_3_tag: 'मल्टी-पेज PDF',

    pricing_badge: 'सरल दुकानदार प्लान',
    pricing_title: 'रोज़ाना 1.5 घंटे बचाएं सिर्फ ₹5/दिन में।',
    pricing_subtitle:
      'WhatsApp से फाइल डाउनलोड करने, PDF रीनेम करने या आधार कार्ड क्रॉप करने की झंझट खत्म। 14 दिन का फ्री ट्रायल शुरू करें।',
    pricing_per_month: '/महीना',
    pricing_meta: '₹5/दिन · 14-दिन फ्री ट्रायल · ₹1,499/साल',
    pricing_cta: '14-दिन फ्री ट्रायल शुरू करें',

    bridge_badge: 'डेस्कटॉप ब्रिज व वेब टर्मिनल',
    bridge_title: 'किसी भी काउंटर PC को ऑटो-पर्जिंग प्रिंट हब बनाएं।',
    bridge_subtitle:
      'साइलेंट प्रिंटिंग, ड्यूल प्रिंटर रूटिंग और ज़ीरो-फाइल रिटेंशन के लिए Windows या macOS डेस्कटॉप ब्रिज इंस्टॉल करें।',
    bridge_open_portal: 'वेब टर्मिनल खोलें',
    bridge_retained_label: 'PC पर बची फाइलें',

    closing_title: 'अपने प्रिंट काउंटर को अपग्रेड करने के लिए तैयार हैं?',
    closing_subtitle: 'Windows/macOS के लिए PurgePrint डेस्कटॉप ब्रिज डाउनलोड करें या अभी डेमो QR टेस्ट करें।',
    closing_get_win: 'Windows ऐप लें',
    closing_helpdesk: 'हेल्पडेस्क से संपर्क करें',

    demo_qr_title: 'डेमो QR स्कैन करें',
    demo_qr_subtitle: 'अभी ग्राहक अपलोड फ्लो टेस्ट करें',
    demo_qr_hint: 'अपने फ़ोन के कैमरे से स्कैन करें या लाइव डेमो मोबाइल अपलोड स्क्रीन देखने के लिए नीचे क्लिक करें।',
    demo_qr_open_btn: 'लाइव ग्राहक अपलोड डेमो खोलें',
    demo_qr_close: 'बंद करें',
    counter_queue: 'लाइव प्रिंट कतार',
    counter_print_now: 'अभी प्रिंट करें',
    counter_paid_upi: 'UPI से भुगतान',
    portal_upload_title: 'अपलोड और प्रिंट',
  },
} as const

export type TranslationKey = keyof typeof DICT.en

export function t(lang: Lang, key: TranslationKey): string {
  return DICT[lang][key] || DICT.en[key]
}
