# Kaggle Submission Guide — Gemini 4 Sprints (Hyderabad Edition)

Use this document to copy-paste every field cleanly into your Kaggle Writeup submission form. Every character limit, screenshot, thumbnail, and video file is aligned with the **latest global production Cloud Run release (`show-me-00005-7jk`)** featuring **100+ languages, RTL support, 6-language UI switcher, Multilingual Voice-to-Voice, E.164/Email/WhatsApp follow-ups, and GDPR/DPDP privacy controls**.

---

## 1. Basic Details

### Title * *(74 / 80 characters)*
```text
Show Me — Global Multilingual Voice & Cited Offer Q&A Link for Businesses
```

### Writeup URL * *(Click "Edit" and use this clean slug)*
```text
show-me-multilingual-offer-qa
```
*(Full URL becomes: `kaggle.com/competitions/gemini-4-sprints-hyderabad-edition/writeups/show-me-multilingual-offer-qa`)*

### Subtitle *(137 / 140 characters)*
```text
Turn any quote, PDF, or fee letter into a zero-login link with cited 100+ language voice Q&A, live Gap List, and 1-click acceptance.
```

### Card and Thumbnail Image *(560 × 280 px)*
- Upload the pre-generated pixel-exact thumbnail:
  **`submission-assets/kaggle-thumbnail-560x280.png`** *(exact 560 × 280 px PNG)*

### Submission Track
- **Main Track** *(automatically selected — no action needed)*

---

## 2. Media Gallery

> **Important Kaggle Rule:** Videos **must** be hosted on YouTube.

### Step A — Upload Final Sub-3-Minute Full HD Demo Video to YouTube
1. Upload **`show-me-demo-global-1080p.mp4`** (`<= 3:00`, `1920×1080` Full HD, `30 fps`, Gemini Native TTS narration covering 6-language UI + Arabic RTL, Paste / PDF Upload / AI Draft, Global Presets, Verbatim Quote Highlight, Hindi Q&A, **Voice-to-Voice Mic & Listen**, Honest Gap List, E.164 + WhatsApp/Email Confirmation Receipt, and Live Firestore Dashboard + GDPR Delete) to YouTube as **Unlisted** (or **Public**).
   - **Suggested YouTube Title:** `Show Me — Global Multilingual Voice & Cited Offer Q&A Link (Gemini 4 Sprints Hyderabad)`
   - **Suggested YouTube Description:** `Live Demo: https://show-me-679014255276.asia-south1.run.app — Born for India's multilingual SMBs and built for businesses worldwide. Turn any quote, fee letter, or PDF into a zero-login link with 100+ language Voice-to-Voice Q&A, exact verbatim citations, RTL support, a live Gap List, and 1-click customer acceptance. Built with Gemini 3.5 Flash-Lite, Gemini Native TTS, Next.js 15, Cloud Run, and Cloud Firestore.`
2. Paste your YouTube video URL into Kaggle's **Media Gallery → Add videos or photos**.

### Step B — Upload Gallery Screenshots *(All 4 Updated to Latest `show-me-00005-7jk` Global UI)*
Upload these 4 high-resolution `1920×1080` screenshots from **`submission-assets/`**:
1. **`submission-assets/01-sender-studio.png`** — Global Google Material Design 3 Sender Studio with 6-language UI Switcher (`EN`, `ES`, `FR`, `العربية`, `हिन्दी`, `తెలుగు`), Global Demo Presets, and Paste / Upload PDF / Draft with AI tabs.
2. **`submission-assets/02-cited-highlight.png`** — Public Customer Q&A showing `Voice Reply` toggle, `Listen` pill, verified answer, and Google Docs-style verbatim quote highlight.
3. **`submission-assets/03-hindi-voice-and-gap.png`** — Multilingual Devanagari Hindi Q&A with untranslated English citation, Mic voice input & `Listen` button, plus zero-hallucination Honest Gap card.
4. **`submission-assets/04-live-followups-and-gaps.png`** — Real-time Cloud Firestore Business Dashboard showing Accepted KPI, `SM-XXXX` Follow-Up card (`WhatsApp Customer` + `Email Customer`), Live Gap List, and GDPR `Delete Offer & Data`.

---

## 3. Project Description *(Copy-Paste Directly Into Kaggle Editor)*

```markdown
## The Problem (Born for India, Built for the World)

Businesses everywhere—coaching centers, clinics, schools, freelance studios, and local shops across India and globally—send fee letters, treatment estimates, and proposals as static English text or PDFs over WhatsApp and email.

Three friction points happen immediately:
1. **Language & Typing Barriers:** Customers and parents think and speak in Hindi, Telugu, Spanish, Arabic, French, Kannada, or Hinglish—and most prefer tapping a mic on their phone rather than typing on a mobile keyboard.
2. **Hidden Policy Gaps:** Offers routinely omit everyday edge cases (GST/VAT inclusion, cancellation rules, seat transferability). Customers hesitate to ask, and businesses lose deals or spend hours repeating missing terms.
3. **No Clear Next Step:** Even after questions are answered, there is no structured conversion loop connecting customer acceptance back to the business.

---

## What We Built: Show Me

**Show Me** is a zero-login smart link that turns any business offer into a **verified 100+ language Text & Voice-to-Voice Q&A and conversion studio**:

- **Live Production App (Google Cloud Run — `asia-south1`):** https://show-me-679014255276.asia-south1.run.app
- **Sample Public Customer Link (BrightMinds Academy):** https://show-me-679014255276.asia-south1.run.app/o/6kmtxeat

### 1. Frictionless Global Offer Creation (Sender Studio — `/`)
- **3 Input Modes:** **Paste Text**, **Upload Document** (`.pdf`, `.docx`, `.doc`, `.txt`, `.md` up to 10 MB—including **scanned/photo PDFs** extracted verbatim via Gemini native inline PDF), or **Draft with AI** (5 business templates that format only supplied facts and never invent prices, taxes, or refund rules).
- **Global Demo Presets & 6-Language UI Chrome:** Instant 1-click presets (*BrightMinds Academy ₹ India*, *NorthStar Design Studio $ US/Global*, *ClaraMed Dental Zurich € EU*) plus a live **6-language UI Switcher** (`English`, `Español`, `Français`, `العربية [full RTL]`, `हिन्दी`, `తెలుగు`).
- **Privacy & Lifecycle Controls (GDPR / DPDP Ready):** Optional **Link Expiration** (`7d`, `30d`, `90d`, or `Never`, returning HTTP `410 Gone` after expiry) and 1-click **`Delete Offer & Data`** cascading cleanly across Firestore subcollections.

### 2. Zero-Hallucination Multilingual Text & Voice-to-Voice Q&A (`/o/[offerId]`)
- **Speak in 100+ Languages (Speech-to-Text + Grounded Q&A):** Customers tap the **Mic button** and speak naturally in Hindi, Telugu, Spanish, Arabic, French, Hinglish, or English—no language picker needed. A single multimodal call to `gemini-3.5-flash-lite` transcribes and answers strictly from the offer.
- **Hear Verified Answers Aloud (Voice-to-Voice):** Powered by **Gemini Native TTS (`gemini-2.5-flash-preview-tts`)** wrapped into pure-Node RIFF/WAV (zero `ffmpeg` dependency on Cloud Run) with a 28+ locale `speechSynthesis` fallback. Every card has a **`Listen` / `Stop`** pill, and a **`Voice Reply`** header toggle enables hands-free voice-to-voice conversation.
- **Google Docs-Style Verbatim Quote Highlighter & Full RTL (`dir="auto"`):** Every verified answer cites the **exact, untranslated original line**. Clicking **Show in offer** opens a slide-over document viewer and highlights that exact sentence inline, with automatic RTL rendering for Arabic, Urdu, and Hebrew.
- **Honest Gap Detection:** If the offer is silent (e.g., *"Can someone else use this seat?"*), Show Me refuses to guess, displays an amber **Not mentioned in offer** notice, and logs the question (typed or spoken transcript) straight to the business's **Live Gap List**.

### 3. Closing the Loop: Multi-Channel Follow-Up & Live Activity
- Clicking **Ready to Proceed →** opens a sleek Google Material Design 3 slide-over sheet (keeping the Q&A chat 100% unobstructed) with a **16-country E.164 phone dial picker**.
- Customers can **Accept Offer & Proceed** or **Request a Callback**, instantly receiving a **Verified Confirmation Receipt (`SM-XXXX`)**, next-steps checklist, **Send Confirmation on WhatsApp**, and **Email Confirmation (`mailto:`)**.
- Back on `/`, **Cloud Firestore** syncs live every 4 seconds—updating **Accepted / Callbacks / Open Gaps** KPIs, surfacing customer **Follow-Ups** (`WhatsApp Customer`, `Email Customer`, `Mark Contacted`), and tracking every unanswered question in the **Live Gap List**.

---

## How Gemini Powers Show Me

Show Me uses the official `@google/genai` SDK across four strictly constrained pipelines:
1. **Grounded Multilingual Text & Audio Q&A (`gemini-3.5-flash-lite`, `temperature: 0.1`):** Strict JSON `responseSchema` (`{ transcript?, status: "answered" | "gap" | "unintelligible", language, answer, cited_quote }`) + 5-stage deterministic verbatim quote verifier (`verifyVerbatimQuote`) + WAV silence guard.
2. **Multilingual Voice Synthesis (`gemini-2.5-flash-preview-tts` with `gemini-2.5-pro-preview-tts` fallback):** Pure-Node 44-byte RIFF/WAV synthesis (`Kore` voice), zero external binaries.
3. **Native Multimodal PDF Extraction (`gemini-3.5-flash-lite`, `temperature: 0`):** Direct inline PDF parsing supporting scanned fee sheets and international currencies (`$`, `€`, `£`, `₹`, `¥`).
4. **Anti-Hallucination Guided Drafting (`gemini-3.5-flash-lite`, `temperature: 0.2`):** Structures only supplied inputs and omits blank policies rather than fabricating terms.

---

## Architecture & Google Cloud Production Stack

- **Next.js 15 Standalone Container (`node:22-alpine`):** Hardened 3-stage Docker build running as non-root `nextjs` user on `0.0.0.0:$PORT`.
- **Google Cloud Run (`asia-south1`, multi-region ready via `scripts/deploy-cloud-run.ps1`):** Deployed via `--source .`, `--no-invoker-iam-check`, `--cpu-boost`, and scale-to-zero (`--min-instances=0`).
- **Cloud Firestore (Native Mode) + Secret Manager:** Keyless ADC persistence for `offers`, `gaps`, and `responses`; `GEMINI_API_KEY` mounted securely via `--set-secrets`.
- **Verified End-to-End (14/14 Live Production Checks Passing):** BrightMinds India judge matrix (7/7), Voice-to-Voice TTS/STT/silence (3/3), and Global USD/Spanish/Arabic RTL/GDPR Delete (4/4).
```

---

## 4. Attachments

### Project Links *(Click "Add a link" for each)*

| Link Title | URL |
| :--- | :--- |
| **Live Production App (Google Cloud Run)** | `https://show-me-679014255276.asia-south1.run.app` |
| **Sample Customer Voice & Q&A Link (BrightMinds Academy)** | `https://show-me-679014255276.asia-south1.run.app/o/6kmtxeat` |
| **GitHub Repository** | `<Paste your public GitHub repo URL after pushing>` *(make sure `.env` is NOT pushed — `.gitignore` excludes it)* |
| **Demo Video (YouTube — under 3 min)** | `<Paste your YouTube URL after uploading show-me-demo-global-1080p.mp4>` |

### Files *(Optional — max 100 MB)*
- Optionally attach **`DOCUMENTATION.md`** (architecture diagrams, REST API reference, Firestore schema, and Cloud Run deployment runbook).
- **Do NOT upload `.env` or `node_modules/`!**

---

## 5. DOI Citation
- **Opt in to DOI creation:** **Recommended (Checked / Enabled)** for a permanent, citable portfolio link after the competition ends.

---

## Pre-Submit Final Checklist
- [ ] Upload **`show-me-demo-global-1080p.mp4`** (`<= 3:00`) to YouTube (**Unlisted** or **Public**) and verify 1080p playback in an incognito tab.
- [ ] Push your project to a **public** GitHub repository (confirm `.env` is NOT on GitHub).
- [ ] Upload **`submission-assets/kaggle-thumbnail-560x280.png`** as the **Card and Thumbnail Image**.
- [ ] Add your YouTube link + all 4 refreshed `1920×1080` PNG screenshots from **`submission-assets/`** to **Media Gallery**.
- [ ] Paste **Title**, **Writeup URL slug**, **Subtitle**, **Project Description**, and **Project Links**.
