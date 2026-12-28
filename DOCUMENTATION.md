# Show Me — Comprehensive Technical & Deployment Documentation

> **Live Production Service:** https://show-me-679014255276.asia-south1.run.app  
> **GCP Project:** `gemini-sprints26hyd-1250` (`asia-south1` / Mumbai)  
> **Active Cloud Run Revision:** `show-me-00005-7jk` *(Global 100+ Languages + Voice-to-Voice + GDPR Privacy)*

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [System Architecture](#2-system-architecture)
3. [Repository Structure](#3-repository-structure)
4. [AI Grounding, Extraction & Drafting Engine](#4-ai-grounding-extraction--drafting-engine)
5. [Data Model & Persistence Layer](#5-data-model--persistence-layer)
6. [REST API Reference](#6-rest-api-reference)
7. [Frontend UI & Google Material Design 3 Theme](#7-frontend-ui--google-material-design-3-theme)
8. [Local Development Setup](#8-local-development-setup)
9. [Containerization (Docker)](#9-containerization-docker)
10. [Google Cloud Run Deployment Runbook](#10-google-cloud-run-deployment-runbook)
11. [Security, IAM & Secret Management](#11-security-iam--secret-management)
12. [Verification, Testing & Judge Demo Matrix](#12-verification-testing--judge-demo-matrix)
13. [Troubleshooting & Operations](#13-troubleshooting--operations)

---

## 1. Product Overview

### Problem Statement ("AI for India")
Indian SMBs—coaching centers, schools, clinics, freelancers, and local service businesses—typically share fee letters, estimates, quotes, and rate cards in formal English via WhatsApp or email. Two friction points happen immediately:

1. **Language & Comprehension Barrier:** Customers and decision-makers often think and ask questions in Hindi, Telugu, Kannada, Marathi, Tamil, Bengali, or transliterated scripts (Hinglish, Tenglish).
2. **Hidden Gaps & Ambiguity:** Offers frequently omit edge-case details (e.g., seat transferability, hidden GST, cancellation rules). Customers hesitate to ask, or businesses waste time repeatedly clarifying the same missing terms.

### How Show Me Solves It
**Show Me** turns any offer document into a **zero-login, shareable multilingual Q&A link** with an end-to-end conversion loop:

- **Business (Sender Studio — `/`):**
  1. **Add an offer** in three ways: **Paste Text**, **Upload File** (`.pdf`, `.docx`, `.doc`, `.txt`, `.md`—including scanned PDFs via Gemini), or **Draft with AI** (guided anti-hallucination builder)—or click **Load Demo Offer** for a 1-click judge demo.
  2. **Share the link** (`/o/[offerId]`) via Copy Link or 1-click WhatsApp share.
  3. **Monitor Live Customer Activity** in real time (4-second auto-sync): track **Customer Follow-Ups** (acceptances and callback requests with `SM-XXXX` reference codes) and the **Live Gap List** (questions the offer didn't answer).
- **Customer (Recipient View — `/o/[offerId]`):**
  1. Asks questions in any Indian language or English.
  2. Receives either a **Verified Answer** (in their exact language/script + the **verbatim untranslated line** from the original offer, highlightable inside a Google Docs-style full-offer drawer) or an **Honest Gap Notice** (zero guessing; question automatically logged to the business).
  3. When satisfied, clicks **`Ready to Proceed →`** to open the M3 Follow-Up Sheet to **Accept Offer & Proceed** or **Request a Callback**, receiving an instant **Verified Confirmation Receipt** (`SM-XXXX`) and 1-click WhatsApp confirmation.

---

## 2. System Architecture

Show Me is deployed as a **single-container full-stack monolith** on Google Cloud Run serving both the Next.js React UI and JSON REST APIs from one HTTPS endpoint.

### High-Level Architecture

```mermaid
flowchart LR
    Sender["Business Owner (Browser / Mobile)"]
    Customer["Customer (WhatsApp / Mobile Browser)"]

    subgraph GCP["Google Cloud Platform (asia-south1)"]
        CR["Cloud Run Service: show-me\nNext.js 15 Standalone (Node 22 Alpine)\nPort 8080 | Scale-to-Zero | CPU Boost"]
        FS[("Cloud Firestore\n(Native Mode - default)\noffers / gaps / responses")]
        SM["Secret Manager\ngemini-api-key:latest"]
        CB["Cloud Build + Artifact Registry\n(Source-based Dockerfile builds)"]
    end

    Gemini["Google Gemini API\ngemini-3.5-flash-lite\n(Structured JSON + Inline PDF)"]

    Sender -->|"HTTPS: /, /api/offers, /extract, /draft"| CR
    Customer -->|"HTTPS: /o/offerId, /ask, /respond"| CR
    CR -->|"ADC (Runtime Service Account)"| FS
    SM -->|"Mounted Env Secret: GEMINI_API_KEY"| CR
    CR -->|"@google/genai SDK"| Gemini
    CB -.->|"Deploys container image"| CR
```

### End-to-End Q&A & Follow-Up Flow

```mermaid
sequenceDiagram
    actor Biz as Business (/)
    actor Cust as Customer (/o/[offerId])
    participant App as Next.js Cloud Run App
    participant AI as Gemini 3.5 Flash-Lite
    participant DB as Cloud Firestore

    Biz->>App: POST /api/offers (paste, uploaded file, or AI draft)
    App->>DB: Create offers/{offerId}
    App-->>Biz: Shareable URL /o/{offerId}

    Cust->>App: POST /api/offers/{offerId}/ask ("क्या इसमें GST शामिल है?")
    App->>DB: Read offers/{offerId}
    App->>AI: Strict grounding prompt + JSON responseSchema
    AI-->>App: { status: "answered", language: "Hindi", answer, cited_quote }
    App->>App: verifyVerbatimQuote(offer.content, cited_quote)
    App-->>Cust: Hindi answer + exact English cited_quote

    Cust->>App: POST /api/offers/{offerId}/ask ("Can someone else use this seat?")
    App->>AI: Strict grounding prompt + JSON responseSchema
    AI-->>App: { status: "gap", cited_quote: null, answer }
    App->>DB: Create offers/{offerId}/gaps/{gapId}
    App-->>Cust: Honest Gap card (not mentioned in offer)

    Cust->>App: POST /api/offers/{offerId}/respond (action: "accepted")
    App->>DB: Create offers/{offerId}/responses/{responseId} (SM-XXXX)
    App-->>Cust: Verified Confirmation Receipt + WhatsApp CTA

    Biz->>App: Poll GET /api/offers/{offerId} (every 4s)
    App->>DB: Fetch offer + gaps + responses
    App-->>Biz: Live KPI Strip + Follow-Ups + Live Gap List
```

### Tech Stack Summary

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Framework** | Next.js 15 (`App Router`, `output: "standalone"`) + React 19 + TypeScript 5.8 | Single container, single URL, strict typing, fast standalone Docker runtime (~116–125 kB First Load JS). |
| **Styling & Icons** | Tailwind CSS v4 (`@tailwindcss/postcss`) + `lucide-react` | Google Material Design 3 tokens, crisp responsive mobile (`390px`) and desktop (`1280px`) layouts. |
| **AI SDK & Model** | `@google/genai` + **`gemini-3.5-flash-lite`** (configurable via `GEMINI_MODEL`) | Low latency, strong Indian language & transliterated script accuracy, Structured Outputs, native inline PDF OCR/extraction. |
| **Document Parsing** | Gemini native inline PDF + `mammoth` (`.docx`) + `word-extractor` (`.doc`) + UTF-8 (`.txt`/`.md`) | Pure JavaScript + multimodal API—zero native `node-gyp` / canvas binaries in `node:22-alpine`. |
| **Database** | Google Cloud Firestore (`@google-cloud/firestore`) + local JSON fallback | Serverless NoSQL with ADC keyless auth on Cloud Run; zero-setup local fallback for dev. |
| **Hosting & Secrets** | Google Cloud Run (`asia-south1`) + Secret Manager + Cloud Build | Managed HTTPS, scale-to-zero, `--cpu-boost` cold-start acceleration, encrypted secret mounting. |

---

## 3. Repository Structure

```text
Show_me/
├── Dockerfile                                # 3-stage node:22-alpine Next.js standalone image
├── .dockerignore                             # Excludes local env, .next, node_modules, docs
├── .gcloudignore                             # Excludes secrets & dev artifacts from --source uploads
├── .gitignore                                # Excludes .env*, .local-data/, build artifacts
├── .env.example                              # Template for local environment variables
├── next.config.ts                            # output: "standalone" + serverExternalPackages
├── package.json                              # Dependencies and npm scripts
├── postcss.config.mjs                        # Tailwind v4 PostCSS plugin
├── tsconfig.json                             # Strict TypeScript config with @/* path alias
├── DOCUMENTATION.md                          # This technical & deployment guide
├── show_me_product_technical_research.md     # Original product & technical research spec
├── show_me_build_cloud_run_deployment_plan.md# Original sprint build & deploy plan
├── scripts/
│   └── verify-demo.mjs                       # Automated 7-check Judge Demo E2E verification script
└── src/
    ├── types/
    │   └── word-extractor.d.ts               # TypeScript declarations for word-extractor
    ├── lib/
    │   ├── types.ts                          # Shared API & domain TypeScript interfaces
    │   ├── demo-offer.ts                     # Canonical BrightMinds Academy demo offer & prompts
    │   ├── db.ts                             # Firestore + local JSON/memory repository layer
    │   ├── gemini.ts                         # Grounded Q&A, verbatim verifier, PDF extract & AI draft
    │   └── extract.ts                        # Magic-byte validation + PDF/DOCX/DOC/TXT extraction
    ├── components/
    │   ├── BrandHeader.tsx                   # Top Google 4-color accent bar + frosted Workspace header
    │   ├── SenderDashboard.tsx               # Sender Studio (/): Create, Share, Live Activity & Gaps
    │   ├── OfferFileUploader.tsx             # M3 drag-and-drop uploader (PDF, DOCX, DOC, TXT, MD)
    │   ├── OfferDraftBuilder.tsx             # Guided AI Offer Drafter with 5 SMB category presets
    │   ├── RecipientQaView.tsx               # Public mobile-first Q&A interface (/o/[offerId])
    │   ├── OfferDrawer.tsx                   # Google Docs-style full-offer drawer + quote highlighter
    │   └── OfferFollowUpCard.tsx             # M3 slide-over sheet for Accept / Callback & Receipt
    └── app/
        ├── layout.tsx                        # Root HTML shell, Google Fonts <link> (offline-safe)
        ├── globals.css                       # Google M3 tokens, studio canvas, highlight & animations
        ├── page.tsx                          # Sender Dashboard page (/)
        ├── o/[offerId]/page.tsx              # Public Recipient Q&A page (/o/[offerId])
        └── api/
            ├── health/route.ts               # GET /api/health
            ├── offers/route.ts               # POST /api/offers
            ├── offers/extract/route.ts       # POST /api/offers/extract
            ├── offers/draft/route.ts         # POST /api/offers/draft
            └── offers/[offerId]/
                ├── route.ts                  # GET & PATCH /api/offers/[offerId]
                ├── ask/route.ts              # POST /api/offers/[offerId]/ask
                └── respond/route.ts          # POST /api/offers/[offerId]/respond
```

---

## 4. AI Grounding, Extraction & Drafting Engine

All Gemini calls live in `src/lib/gemini.ts` and use the official `@google/genai` SDK targeting `process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"`.

### 4.1 Strict Grounded Multilingual Q&A (`askOfferQuestion`)
- **Configuration:** `temperature: 0.1`, `responseMimeType: "application/json"`, strict `responseSchema`:
  ```json
  {
    "status": "answered | gap",
    "language": "string",
    "answer": "string",
    "cited_quote": "string | null"
  }
  ```
- **Grounding Rules:**
  1. Only facts explicitly written in `OFFER TEXT` may be used—zero external knowledge (e.g., never infer standard Indian GST rates or default refund rules).
  2. Detect the customer's exact language and script (English, Hindi, Telugu, Kannada, Marathi, Tamil, Bengali, Hinglish, Tenglish) and write `answer` in that same language/script.
  3. On `status: "answered"`, return `cited_quote` as an **exact, untranslated verbatim substring** from `OFFER TEXT`.
  4. On `status: "gap"`, return `cited_quote: null` and politely state the offer does not mention that detail.
- **Verbatim Quote Verification (`verifyVerbatimQuote`):**
  To guarantee the UI full-offer highlighter never fails due to minor whitespace or quoting differences, `verifyVerbatimQuote` runs a 5-stage deterministic check against `offerContent`:
  1. Exact substring match.
  2. Case-insensitive match (slicing original verbatim characters).
  3. Whitespace-normalized match with original start/end index mapping.
  4. High-recall token-overlap sentence fallback.
  5. Safe fallback without throwing.

### 4.2 Document Upload & Extraction (`src/lib/extract.ts` + `extractPdfOffer`)
Accepts `.pdf`, `.docx`, `.doc`, `.txt`, and `.md` files up to **10 MB** (`10 * 1024 * 1024` bytes), enforcing both extension allowlists and **magic-byte verification**:

| Format | Magic Bytes / Check | Extraction Engine | Notes |
| :--- | :--- | :--- | :--- |
| **`.pdf`** | `%PDF-` (`25 50 44 46 2D`) | Gemini native `inlineData` (`application/pdf`, `temperature: 0`) | Handles both digital PDFs and scanned/photo WhatsApp fee letters + Indian scripts; infers `business_name` and `title`. |
| **`.docx`** | ZIP (`50 4B 03 04` / `50 4B 05 06`) | `mammoth.extractRawText({ buffer })` | Pure JS; smart-routes OLE2 files saved with `.docx` extension to `word-extractor`. |
| **`.doc`** | OLE2 (`D0 CF 11 E0 A1 B1 1A E1`) | `word-extractor` (headers, body, footnotes, endnotes) | Smart-routes renamed `.docx` ZIP files to `mammoth`; rejects RTF (`{\rtf`) with friendly `422` guidance. |
| **`.txt` / `.md`** | Rejects binary headers / `\x00` null bytes in first 8 KB | UTF-8 `TextDecoder` | Strips BOM, normalizes line endings, infers title from `# Heading` or filename. |

Normalized output is validated (`>= 10` non-whitespace characters, else `422`) and truncated cleanly at `50,000` characters (`truncated: true` + `warning`) to stay aligned with `POST /api/offers`.

### 4.3 Anti-Hallucination Guided AI Offer Drafting (`draftOfferDocument`)
- **Configuration:** `temperature: 0.2`, Structured JSON Output returning `{ business_name, title, content }`.
- **Anti-Hallucination Safeguards:**
  - Formats **only** facts provided by the user across 5 SMB category presets (`coaching_education`, `clinic_healthcare`, `freelance_services`, `local_business`, `custom`).
  - Explicitly forbidden from inventing prices, GST %, refund percentages, dates, or bracketed placeholders like `[Insert Refund Policy]`.
  - Blank optional sections are omitted completely so Show Me's **Live Gap List** continues catching real policy omissions honestly.
  - Produces clean plain text with section headers and `- ` bullets (no markdown `**` or HTML) so verbatim citations highlight cleanly in `OfferDrawer`.

---

## 5. Data Model & Persistence Layer

Implemented in `src/lib/db.ts` behind a unified async repository interface.

### Storage Mode Switching
- **Cloud Firestore (`"firestore"`):** Activated automatically when `GOOGLE_CLOUD_PROJECT` is set **and** either `K_SERVICE` is present (auto-injected by Cloud Run) or `USE_FIRESTORE="true"`. Authenticates keylessly via Application Default Credentials (ADC).
- **Local Fallback (`"local"`):** Used during local development when `USE_FIRESTORE` is unset. Persists to `.local-data/store.json` with a `globalThis`-cached singleton (falling back to pure memory if the filesystem is read-only).

### Firestore Entity Relationship Schema

```mermaid
erDiagram
    OFFERS ||--o{ GAPS : "subcollection offers/{offerId}/gaps"
    OFFERS ||--o{ RESPONSES : "subcollection offers/{offerId}/responses"

    OFFERS {
        string id PK "8-char unambiguous lowercase alphanumeric"
        string title
        string business_name
        string content "Raw offer text (up to 50,000 chars)"
        string created_at "ISO-8601 UTC timestamp"
        string contact_whatsapp "Optional"
        string contact_email "Optional (auto-detected from content if omitted)"
        string next_step_url "Optional http(s) payment/booking URL"
        string next_step_label "Optional next step summary"
    }

    GAPS {
        string id PK "8-char ID"
        string offer_id FK
        string question "Customer question not covered in offer"
        string detected_language
        string created_at "ISO-8601 UTC timestamp"
        boolean resolved "Toggled by business via PATCH"
    }

    RESPONSES {
        string id PK "8-char ID"
        string offer_id FK
        string action "accepted | callback_requested"
        string customer_name
        string customer_contact "Phone, WhatsApp, or email"
        string note "Optional note or preferred time"
        string reference_code "Human-readable SM-XXXX code"
        string created_at "ISO-8601 UTC timestamp"
        boolean followed_up "Toggled by business via PATCH"
    }
```

---

## 6. REST API Reference

All endpoints live under `src/app/api/` and return JSON.

| Method & Endpoint | Request Payload | Success Response | Error Codes |
| :--- | :--- | :--- | :--- |
| **`GET /api/health`** | None | `200` `{ ok: true, storage_mode: "firestore" \| "local", gemini_configured: boolean }` | `500` |
| **`POST /api/offers`** | `{ content: string, title?: string, business_name?: string, contact_whatsapp?: string, contact_email?: string, next_step_url?: string, next_step_label?: string }` | `201` `{ id, offer, share_path, storage_mode }` | `400` (missing/oversized content or invalid URL), `500` |
| **`GET /api/offers/[offerId]`** | Path param `offerId` | `200` `{ offer, gaps, responses, storage_mode }` | `404` (offer not found), `500` |
| **`PATCH /api/offers/[offerId]`** | `{ gapId: string, resolved: boolean }` **or** `{ responseId: string, followed_up: boolean }` | `200` `{ gap }` or `{ response }` | `400`, `404`, `500` |
| **`POST /api/offers/[offerId]/ask`** | `{ question: string }` (1–2,000 chars) | `200` `{ status: "answered" \| "gap", language, answer, cited_quote, gap_id? }` | `400`, `404`, `503` (missing API key), `500` |
| **`POST /api/offers/[offerId]/respond`** | `{ action: "accepted" \| "callback_requested", customer_name: string, customer_contact: string, note?: string }` | `201` `{ response }` (includes `reference_code: "SM-XXXX"`) | `400`, `404`, `500` |
| **`POST /api/offers/extract`** | `multipart/form-data` with field `file` (`.pdf`, `.docx`, `.doc`, `.txt`, `.md`, ≤10 MB) | `200` `{ business_name, title, content, source_filename, source_type, truncated, warning? }` | `400` (unsupported/spoofed), `413` (>10 MB), `422` (unreadable/empty/RTF), `503`, `500` |
| **`POST /api/offers/draft`** | `{ category, business_name, summary, offer_title?, pricing_and_taxes?, schedule_or_validity?, refund_or_cancellation?, additional_terms? }` | `200` `{ business_name, title, content }` | `400`, `503`, `500` |

---

## 7. Frontend UI & Google Material Design 3 Theme

The UI follows an elevated **Google Material Design 3 / Google AI (Workspace + Gemini + NotebookLM)** visual language:

### Visual Design Tokens (`src/app/globals.css`)
- **Atmospheric Studio Canvas (`.studio-canvas`):** Cool `#F2F5FB` backdrop with soft top ambient Gemini aurora washes (`#4285F4`, `#6366F1`, `#34A853`) and a subtle 22px dot pattern so elevated white cards (`.studio-card`) have crisp contrast and depth.
- **Brand & Semantic Palette:**
  - Google Blue: `#0B57D0` (filled CTAs), `#1A73E8` (accents/links), `#D3E3FD` / `#E8F0FE` (tonal pills & Docs highlights).
  - Deep Google Navy Hero/Identity Gradients: `#0B1B3B → #122D68 → #1A56DB`.
  - Verified Citation (Google Green): `#137333` on `#E6F4EA`.
  - Honest Gap (Google Amber): `#B06000` on `#FEF7E0`.
  - Google 4-Color Accent Strip (`.google-accent-bar`): `#4285F4 → #34A853 → #FBBC04 → #EA4335`.
- **Typography (`src/app/layout.tsx`):** Loaded via standard Google Fonts `<link>` tags (`Plus Jakarta Sans`, `Roboto`, `Noto Sans`)—deliberately avoiding `next/font/google` build-time fetches so Docker and offline builds never fail—paired with native Indian script fallbacks (`Nirmala UI`, `Noto Sans Devanagari`, `Noto Sans Telugu`, `Noto Sans Kannada`).

### Key Screens & Components
1. **Sender Studio (`/` — `SenderDashboard.tsx`):**
   - Deep navy-to-blue hero banner with 3 glass step pills.
   - Offer Creation Card with M3 segmented mode tabs (**`Paste Text`** | **`Upload File`** | **`Draft with AI`**), pinned 1-click **`Load Demo Offer`** tonal pill, and collapsible **Follow-up & Next Step Details** (WhatsApp, email, booking URL, next step label).
   - Active Share Card with Copy Link, Preview as Customer, Share on WhatsApp, Read full offer, and Edit & Republish.
   - **Live Customer Activity** studio with 3 tonal KPI cards (**Accepted**, **Callbacks**, **Open Gaps**), segmented **`Follow-Ups`** | **`Live Gap List`** tabs, 4-second auto-polling, 1-click **WhatsApp Customer**, and **Mark Contacted / Mark Resolved** toggles.
2. **Recipient Q&A (`/o/[offerId]` — `RecipientQaView.tsx`):**
   - Deep navy-to-blue Offer Identity Banner with **`Read full offer`** and **`Ready to Proceed →`** (updates to **`✓ Confirmed · SM-XXXX`** after submission).
   - Unobstructed Q&A chat feed with Verified Answer cards (inline **`Show in offer`** pill) and Honest Gap cards, plus quick-tap English/Hindi/Telugu chips and a floating pill prompt composer with `#F2F5FB` gradient clearance.
3. **Full-Offer Source Drawer (`OfferDrawer.tsx`):**
   - Google Docs-style slide-over / mobile bottom sheet framing the original offer text, highlighting the verbatim `cited_quote` in `#D3E3FD` with `#1A73E8` underline and auto-scrolling directly to it.
4. **Customer Follow-Up Sheet (`OfferFollowUpCard.tsx`):**
   - Google M3 slide-over modal sheet (backdrop blur, ESC & click-outside close) for **Accept Offer & Proceed** or **Request a Callback**, transitioning into a `localStorage`-persisted **Verified Confirmation Receipt** with `SM-XXXX` reference ID, next-steps checklist, 1-click WhatsApp confirmation, and Copy Receipt Summary.

---

## 8. Local Development Setup

### Prerequisites
- **Node.js** `>= 20` (tested on Node `v22.17.1`, `npm 11.4.2`)
- **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)
- *(Optional)* **Docker** `>= 24` and **Google Cloud CLI (`gcloud`)** for container testing and Cloud Run deployment

### Environment Variables
Copy `.env.example` to `.env` (gitignored and excluded by `.gcloudignore`):

```dotenv
GOOGLE_CLOUD_PROJECT=gemini-sprints26hyd-1250
GEMINI_API_KEY=your_gemini_api_key_here
PORT=8080
# Optional overrides:
# GEMINI_MODEL=gemini-3.5-flash-lite
# USE_FIRESTORE=true   # Force Firestore locally (requires gcloud auth application-default login)
```

### Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Start development server on http://localhost:8080
npm run dev

# 3. Typecheck and build production standalone bundle
npm run typecheck
npm run build
```

---

## 9. Containerization (Docker)

Show Me uses a hardened **3-stage `node:22-alpine` Dockerfile** optimized for fast Cloud Run cold starts and minimal attack surface:

1. **`deps` stage:** Installs dependencies (`npm ci` when `package-lock.json` is present).
2. **`builder` stage:** Builds Next.js standalone output (`NEXT_TELEMETRY_DISABLED=1`, `npm run build`).
3. **`runner` stage:**
   - Runs as non-root user **`nextjs:nodejs` (UID/GID `1001`)**.
   - Binds **`HOSTNAME=0.0.0.0`** and respects injected **`PORT`** (defaults to `8080`).
   - Copies only `.next/standalone`, `.next/static`, and `public/`.
   - Starts directly with `CMD ["node", "server.js"]`.

### Test Docker Locally

```bash
docker build -t show-me .
docker run -p 8080:8080 -e GEMINI_API_KEY="YOUR_GEMINI_API_KEY" show-me
```

---

## 10. Google Cloud Run Deployment Runbook

> **Interactive One-Script Option:** Prefer a guided wizard? Run `.\scripts\deploy-cloud-run.ps1` (or `npm run deploy:cloudrun`) in PowerShell to walk interactively through authentication, APIs, Firestore, Secret Manager, IAM (with automatic lab-account fallback), Cloud Run deployment, and live E2E verification.

This runbook reproduces the exact verified deployment on project **`gemini-sprints26hyd-1250`** in **`asia-south1` (Mumbai)**.

### Step 1: Authenticate & Configure `gcloud`

```bash
gcloud auth login
gcloud config set core/project gemini-sprints26hyd-1250
gcloud config set run/region asia-south1
```

### Step 2: Enable Required Google Cloud APIs

```bash
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  firestore.googleapis.com \
  secretmanager.googleapis.com \
  --project=gemini-sprints26hyd-1250 \
  --quiet
```

### Step 3: Provision Cloud Firestore (Native Mode)

```bash
gcloud firestore databases create \
  --location=asia-south1 \
  --type=firestore-native \
  --project=gemini-sprints26hyd-1250 \
  --quiet
```

### Step 4: Store `GEMINI_API_KEY` in Secret Manager

Create the secret without trailing newlines (for example from a temporary file you delete immediately afterward):

```bash
gcloud secrets create gemini-api-key \
  --replication-policy=automatic \
  --data-file="/path/to/gemini-key.txt" \
  --project=gemini-sprints26hyd-1250 \
  --quiet
```

### Step 5: Configure Runtime Service Account IAM

- **Standard GCP Project (Recommended Least-Privilege):**
  Create a dedicated runtime service account (`show-me-sa`) and grant only `roles/datastore.user` (project) and `roles/secretmanager.secretAccessor` (secret `gemini-api-key`):
  ```bash
  gcloud iam service-accounts create show-me-sa \
    --display-name="Show Me Cloud Run Runtime" \
    --project=gemini-sprints26hyd-1250 \
    --quiet

  gcloud projects add-iam-policy-binding gemini-sprints26hyd-1250 \
    --member="serviceAccount:show-me-sa@gemini-sprints26hyd-1250.iam.gserviceaccount.com" \
    --role="roles/datastore.user" \
    --quiet

  gcloud secrets add-iam-policy-binding gemini-api-key \
    --member="serviceAccount:show-me-sa@gemini-sprints26hyd-1250.iam.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor" \
    --project=gemini-sprints26hyd-1250 \
    --quiet
  ```
- **Sprint / Lab Project (where `projects.setIamPolicy` is restricted):**
  Use the project's pre-bound Compute Engine service account (`679014255276-compute@developer.gserviceaccount.com`, which already has Firestore access) and grant secret-level access on `gemini-api-key`:
  ```bash
  gcloud secrets add-iam-policy-binding gemini-api-key \
    --member="serviceAccount:679014255276-compute@developer.gserviceaccount.com" \
    --role="roles/secretmanager.secretAccessor" \
    --project=gemini-sprints26hyd-1250 \
    --quiet
  ```

### Step 6: Deploy to Cloud Run (`asia-south1`)

```bash
gcloud run deploy show-me \
  --source . \
  --project=gemini-sprints26hyd-1250 \
  --region=asia-south1 \
  --service-account=679014255276-compute@developer.gserviceaccount.com \
  --no-invoker-iam-check \
  --set-env-vars=GOOGLE_CLOUD_PROJECT=gemini-sprints26hyd-1250 \
  --set-secrets=GEMINI_API_KEY=gemini-api-key:latest \
  --min-instances=0 \
  --max-instances=10 \
  --cpu-boost \
  --quiet
```

> **Why these flags matter:**
> - `--no-invoker-iam-check` enables public no-login access cleanly without tripping Domain Restricted Sharing org policies on `allUsers` IAM bindings.
> - `--set-env-vars=GOOGLE_CLOUD_PROJECT=...` is mandatory because Cloud Run Gen2 does **not** auto-inject `GOOGLE_CLOUD_PROJECT` (only `PORT`, `K_SERVICE`, `K_REVISION`, `K_CONFIGURATION`).
> - `--set-secrets=GEMINI_API_KEY=gemini-api-key:latest` keeps the API key out of plaintext revision config and build logs.
> - `--cpu-boost` temporarily doubles CPU during container startup to keep mobile load times crisp while preserving `--min-instances=0` scale-to-zero cost efficiency.

---

## 11. Security, IAM & Secret Management

- **Zero Secrets in Source or Builds:** `.env*` and `.local-data/` are excluded in `.gitignore`, `.dockerignore`, and `.gcloudignore`.
- **Keyless Firestore Authentication:** Uses Cloud Run's workload identity (ADC) via metadata server—never sets `GOOGLE_APPLICATION_CREDENTIALS` or mounts JSON key files.
- **Upload Hardening (`POST /api/offers/extract`):** Validates extension allowlist, 10 MB cap (both header and post-read buffer), binary magic bytes (`%PDF-`, ZIP, OLE2, RTF/NUL checks), and 50,000-character output cap.
- **URL Validation:** `next_step_url` only accepts `http://` or `https://` URLs (blocking `javascript:` or other schemes).
- **Non-Root Container:** Production Docker image executes strictly as `nextjs` (UID `1001`).

---

## 12. Verification, Testing & Judge Demo Matrix

### Automated End-to-End Verification Script
Run `scripts/verify-demo.mjs` against either local dev (`http://127.0.0.1:8080`) or live Cloud Run:

```bash
# Local
npm run verify:demo

# Live Cloud Run (PowerShell)
$env:BASE_URL="https://show-me-679014255276.asia-south1.run.app"
node scripts/verify-demo.mjs
```

### Verified Judge Demo Matrix (7/7 Passing on Production)

| Check / Demo Question | Expected Status | Verified Production Behavior (`asia-south1` + Firestore) |
| :--- | :--- | :--- |
| `GET /api/health` | `200 OK` | `{"ok":true,"storage_mode":"firestore","gemini_configured":true}` |
| `POST /api/offers` (BrightMinds Academy) | `201 Created` | Persisted to Firestore `offers/{id}` |
| *"Is GST included?"* | `answered` | Answers clearly + verbatim quote `"Total Program Fee: ₹24,000 (inclusive of 18% GST)."` |
| *"What if I leave in week two?"* | `answered` | Answers clearly + verbatim Week 1–2 50% refund quote |
| *"Can someone else use this seat?"* | `gap` | Refuses to guess (`cited_quote: null`) + logs to `offers/{id}/gaps` |
| *"क्या इसमें GST शामिल है?"* | `answered` | Replies in Devanagari Hindi + cites exact original English fee line |
| `GET /api/offers/[id]` | `200 OK` | Returns offer content, logged gap, and customer follow-up responses |

### Live Demo Walkthrough (2 Minutes)
1. Open **https://show-me-679014255276.asia-south1.run.app** and click **`Load Demo Offer`** (or demo **`Upload File`** / **`Draft with AI`**).
2. Click **`Preview as Customer`** to open `/o/[offerId]`.
3. Tap **`Is GST included?`** → click **`Show in offer`** to showcase the Docs-style verbatim quote highlighter.
4. Tap **`हिंदी (GST?)`** (or **`తెలుగు (Refund?)`**) to show multilingual answers paired with untranslated English citations.
5. Tap **`Transfer seat?`** → show the Honest Gap notice.
6. Click **`Ready to Proceed →`** → submit **Accept Offer & Proceed** → show the `SM-XXXX` **Verified Confirmation Receipt** & WhatsApp CTA.
7. Switch back to the Sender Studio tab → watch **Accepted: 1**, **Open Gaps: 1**, **Follow-Ups**, and **Live Gap List** synced automatically via Cloud Firestore!

---

## 13. Troubleshooting & Operations

### View Live Cloud Run Logs
```bash
gcloud logging read \
  "resource.type=cloud_run_revision AND resource.labels.service_name=show-me" \
  --project=gemini-sprints26hyd-1250 \
  --limit=20 \
  --quiet
```

### Check Active Revision & URL
```bash
gcloud run services describe show-me \
  --project=gemini-sprints26hyd-1250 \
  --region=asia-south1 \
  --format="json(status.url,status.latestReadyRevisionName,status.conditions)" \
  --quiet
```

### Common Issues & Fixes
- **Stale `.next` cache when running `npm run build` alongside `npm run dev`:** Stop the dev server, delete `.next/`, and re-run `npm run build`.
- **Gemini model returns `404 NOT_FOUND`:** Override the model without code edits by updating `--set-env-vars="GOOGLE_CLOUD_PROJECT=gemini-sprints26hyd-1250,GEMINI_MODEL=<new-model>"` on Cloud Run.
- **Cold-start latency during live judging:** Temporarily set `--min-instances=1` during the demo window, then return to `--min-instances=0` afterward to scale back to zero.
- **Teardown (when project is finished):**
  ```bash
  gcloud run services delete show-me --region=asia-south1 --project=gemini-sprints26hyd-1250 --quiet
  ```
