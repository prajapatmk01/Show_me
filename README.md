# Show Me

> **A smart link a business sends with any quote, fee letter, or estimate so customers can ask questions about it in their own language before saying yes.**

[![Live on Cloud Run](https://img.shields.io/badge/Live_Demo-Google_Cloud_Run-1A73E8?style=for-the-badge&logo=googlecloud&logoColor=white)](https://show-me-679014255276.asia-south1.run.app)
[![Powered by Gemini](https://img.shields.io/badge/AI-Gemini_3.5_Flash--Lite-0B57D0?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![Next.js 15](https://img.shields.io/badge/Next.js_15-TypeScript_%2B_Tailwind_v4-1F1F1F?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)

---

## Try It Live (30-Second Walkthrough)

Open the live app on Google Cloud Run (`asia-south1`):  
**https://show-me-679014255276.asia-south1.run.app**

1. Click **`Load Demo Offer`** to instantly generate a shareable link for *BrightMinds Academy — Spring Term Coding Bootcamp*.
2. Click **`Preview as Customer`** to open the zero-login public Q&A link (`/o/[offerId]`).
3. Tap **`Is GST included?`** → see the verified answer + exact quoted line, then click **`Show in offer`** to watch it highlight inside the original document.
4. Tap **`हिंदी (GST?)`** or **`తెలుగు (Refund?)`** → get an answer in Hindi or Telugu backed by the **verbatim untranslated English line**.
5. Tap **`Transfer seat?`** → Show Me refuses to guess and logs the missing detail directly to the business's **Live Gap List**.
6. Click **`Ready to Proceed →`** → submit **Accept Offer & Proceed** to receive an `SM-XXXX` **Confirmation Receipt** and see it appear live under **Follow-Ups** on the business dashboard.

---

## Why Show Me?

Across India, schools, clinics, coaching centers, freelancers, and local shops share formal English offers (fee letters, quotes, treatment estimates) over WhatsApp or email. Two things break trust immediately:

- **Language barriers:** Customers think and ask questions in Hindi, Telugu, Kannada, Marathi, Tamil, or Hinglish—not formal contract English.
- **Hidden gaps:** Offers often leave out real-world details (GST inclusion, refund windows, seat transferability). Customers hesitate to ask, or businesses waste hours answering the same missing terms.

**Show Me** turns any static offer into an interactive, **zero-hallucination** link that speaks the customer's language, cites exact lines for trust, catches every missing detail in real time, and closes the loop when the customer is ready to say yes.

---

## Key Features

### For Businesses (Sender Studio — `/`)
- **3 Ways to Create an Offer:**
  - **Paste Text** directly.
  - **Upload File** (`.pdf`, `.docx`, `.doc`, `.txt`, `.md` up to 10 MB)—including **scanned / photo PDFs** extracted verbatim via Gemini native inline PDF.
  - **Draft with AI** — guided intake across 5 SMB templates (*Coaching*, *Clinic*, *Freelance*, *Local Business*, *Custom*) that formats only the facts you provide and **never invents prices, GST %, or fake refund rules**.
- **Global Ready (100+ Languages & RTL):** Includes a live **6-language UI Switcher** (`English`, `Español`, `Français`, `العربية [RTL]`, `हिन्दी`, `తెలుగు`), `dir="auto"` RTL script support, **Global Demo Presets** (`₹` India, `$` US/Global, `€` EU), **16-country E.164 phone dial picker**, **Email (`mailto:`) + WhatsApp** follow-ups, optional **Link Expiration (`410 Gone`)**, and **1-click Delete Offer & Data** (GDPR/DPDP).
- **WhatsApp & Email Ready Sharing:** Instant shareable link with Copy Link, Customer Preview, and 1-click **Share on WhatsApp**.
- **Live Customer Activity Dashboard (4s Auto-Sync):**
  - **KPI Summary Strip:** Live counts of **Accepted**, **Callbacks**, and **Open Gaps**.
  - **Customer Follow-Ups:** Real-time acceptances and callback requests with `SM-XXXX` reference codes, 1-click **WhatsApp Customer**, and **Mark Contacted** tracking.
  - **Live Gap List:** Automatically captures every question your offer didn't cover, tagged by language, with **Mark Resolved** workflow.

### For Customers (Public Recipient View — `/o/[offerId]`)
- **Zero Login, Mobile-First:** Opens directly from WhatsApp in any mobile browser.
- **Strict Grounding (Zero Hallucination):** Powered by Gemini Structured Outputs—every answer is either backed by a verified verbatim quote or honestly flagged as *"Not mentioned in offer."*
- **Multilingual Text & Voice-to-Voice Q&A:** Tap the **Mic button** to speak in Hindi, Telugu, Kannada, Marathi, Hinglish, or English (no upfront language picker—powered by `gemini-3.5-flash-lite` inline audio) and hear verified answers read aloud via **Gemini Native TTS** (`Listen` / `Voice Reply`), while verifying the exact original English line inside a **Google Docs-style Full-Offer Drawer**.
- **Seamless Next Steps (`Ready to Proceed →`):** Clean slide-over sheet to **Accept Offer & Proceed** or **Request a Callback**, generating a **Verified Confirmation Receipt** (`SM-XXXX`) with a next-steps checklist and 1-click WhatsApp confirmation.

---

## How It Works (Architecture)

```mermaid
flowchart LR
    Biz["Business Owner (/)"] -->|Paste, Upload PDF/DOCX, or AI Draft| App
    Cust["Customer (/o/offerId)"] -->|Multilingual Q&A + Accept / Callback| App

    subgraph GCP["Google Cloud (asia-south1)"]
        App["Cloud Run: show-me\nNext.js 15 Standalone (Node 22)"]
        DB[("Cloud Firestore\noffers / gaps / responses")]
        SM["Secret Manager\nGEMINI_API_KEY"]
    end

    AI["Gemini 3.5 Flash-Lite\nStructured JSON + Inline PDF"]

    App <-->|Keyless ADC| DB
    SM -->|Mounted Secret| App
    App <-->|"@google/genai"| AI
```

---

## Quick Start (Run Locally)

### Prerequisites
- **Node.js `>= 20`**
- A **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)

### 1. Install & Configure
```bash
npm install
cp .env.example .env
```

Edit `.env` and add your Gemini API key:
```dotenv
GOOGLE_CLOUD_PROJECT=your-gcp-project-id
GEMINI_API_KEY=your_gemini_api_key_here
PORT=8080
```
*(Locally, Show Me automatically uses a zero-setup local JSON store in `.local-data/store.json`—no GCP credentials required until you deploy to Cloud Run!)*

### 2. Start the App
```bash
npm run dev
```
Open **http://localhost:8080** in your browser.

### 3. Run the Automated E2E Verification Suite
With the server running, verify all 7 core checks (health, offer creation, English GST citation, week-2 refund citation, seat-transfer gap logging, and Hindi multilingual Q&A):
```bash
npm run verify:demo
```

### 4. One-Command Guided Cloud Run Deployment (Windows PowerShell)
To be guided interactively through `gcloud` login, API enablement, Firestore provisioning, Secret Manager setup, IAM, Cloud Run deployment, and live verification:
```powershell
.\scripts\deploy-cloud-run.ps1
# or: npm run deploy:cloudrun
```

---

## Tech Stack

| Area | Stack |
| :--- | :--- |
| **Web App & API** | Next.js 15 (App Router, Standalone), React 19, TypeScript, Tailwind CSS v4 |
| **AI & Grounding** | `@google/genai` (`gemini-3.5-flash-lite`) with Structured JSON Outputs & inline PDF |
| **File Parsing** | Gemini Inline PDF (`.pdf`), `mammoth` (`.docx`), `word-extractor` (`.doc`), UTF-8 (`.txt`/`.md`) |
| **Database** | Google Cloud Firestore (Native Mode) with local JSON fallback for dev |
| **Cloud Hosting** | Google Cloud Run (`asia-south1`), Cloud Build, Artifact Registry, Secret Manager |

---

## Full Documentation

For deep architectural details, complete REST API schemas, Firestore data models, Docker configuration, IAM/security posture, and the step-by-step Google Cloud Run deployment runbook, see:

- **[DOCUMENTATION.md](./DOCUMENTATION.md)** — Complete Architecture, API & Cloud Run Deployment Guide
- **[show_me_product_technical_research.md](./show_me_product_technical_research.md)** — Product & Technical Research
- **[show_me_build_cloud_run_deployment_plan.md](./show_me_build_cloud_run_deployment_plan.md)** — Sprint Build & Deployment Plan
