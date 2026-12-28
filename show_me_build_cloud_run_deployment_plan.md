# Show Me — Build & Cloud Run Deployment Plan

## 1. Architecture Overview
One Cloud Run service hosting both the **Business (Sender)** experience and the **Customer (Recipient)** experience:

* `/` — **Sender Dashboard:** Paste an offer (or click "Load Demo Offer"), generate a shareable link, and view the live **Gap List** for that offer.
* `/o/[offerId]` — **Recipient View (Public, No Login):** Mobile-first chat/Q&A interface where the recipient asks questions in any language and sees either a **Cited Answer** or an **Honest Gap** notice.
* `POST /api/offers` — Saves the offer and returns a short `offerId` and shareable URL.
* `GET /api/offers/[offerId]` — Fetches offer metadata (title, business name, and gap list for the sender).
* `POST /api/offers/[offerId]/ask` — Sends the offer text + user question to Gemini, parses the structured JSON response, logs to `gaps` if `status === "gap"`, and returns the result.

---

## 2. Step-by-Step Build Plan

### Phase 1: Project Setup & Gemini Integration (1–2 hours)
- [ ] Initialize project (Next.js App Router with Tailwind CSS *or* FastAPI + Tailwind).
- [ ] Install official Gemini SDK (`@google/genai` for Node/TS or `google-genai` for Python).
- [ ] Configure environment variables:
  - `GEMINI_API_KEY`
  - `GOOGLE_CLOUD_PROJECT` (for Firestore)
- [ ] Build and test the `/api/offers/[offerId]/ask` endpoint with strict JSON Schema output:
  ```json
  {
    "status": "answered | gap",
    "language": "string",
    "answer": "string",
    "cited_quote": "string | null"
  }
  ```
- [ ] Verify with a quick test script that all 3 judge demo questions + 1 Hindi/Telugu question behave as expected.

### Phase 2: Database Layer (30–45 mins)
- [ ] Enable **Cloud Firestore** in your GCP project (Native mode, `asia-south1` / Mumbai for lowest latency in India).
- [ ] Implement 3 simple data functions:
  - `createOffer(title, businessName, content) -> offerId`
  - `getOffer(offerId) -> Offer`
  - `addGap(offerId, question, language)` & `getGaps(offerId) -> Gap[]`
- [ ] Add a local fallback (in-memory Map) when running without GCP credentials so local development is instant.

### Phase 3: Frontend UI — Mobile-First & Clean (2–3 hours)
- [ ] **Sender Page (`/`):**
  - Clean text area to paste an offer + optional title/business name.
  - **"Load Demo Offer"** button (pre-fills the exact offer needed for the 3 judge questions).
  - After creating: displays the shareable link with a **Copy Link** button, a **Preview as Customer** button, and the **Live Gap List** panel (with a manual Refresh button or auto-polling every 5s).
- [ ] **Recipient Page (`/o/[offerId]`):**
  - Clean header showing Business Name & Offer Title.
  - Suggested quick-tap language chips or sample prompts (optional, helpful for judges).
  - Input bar: *"Ask anything in Hindi, Telugu, Kannada, Marathi, English..."*
  - **Answer Card (Answered):** Displays the answer clearly, followed by a highlighted quote box: *"Exact line from the offer: '...'"*.
  - **Gap Card (Gap):** Displays an honest amber/neutral badge: *"The offer doesn't mention this. We've sent your question to the business so they can clarify."*
  - Collapsible **"Read full offer"** drawer so the recipient can verify the quote in context.

### Phase 4: Containerization & Cloud Run Deployment (30–45 mins)
- [ ] Add a production `Dockerfile` (listening on `$PORT`, defaulting to `8080`).
- [ ] Test the Docker build locally:
  ```bash
  docker build -t show-me .
  docker run -p 8080:8080 -e GEMINI_API_KEY=your_key show-me
  ```
- [ ] Deploy directly to Cloud Run in `asia-south1`:
  ```bash
  gcloud run deploy show-me \
    --source . \
    --region asia-south1 \
    --allow-unauthenticated \
    --set-env-vars GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
  ```
- [ ] Grant the Cloud Run service account the **Cloud Datastore User** (`roles/datastore.user`) IAM role so it can read/write Firestore.

---

## 3. Gemini System Prompt (Ready to Use)

```text
You are Show Me, an honest assistant that answers questions strictly using the provided OFFER TEXT.

RULES:
1. You may ONLY use facts explicitly stated in the OFFER TEXT. Never use outside knowledge, assumptions, or general policies.
2. Detect the language of the user's question (e.g., English, Hindi, Telugu, Kannada, Marathi, Hinglish) and write your `answer` in that exact same language.
3. If the OFFER TEXT explicitly answers the question:
   - Set `status` to "answered".
   - Write a clear, concise `answer` in the user's language.
   - Set `cited_quote` to the EXACT, verbatim sentence or line from the OFFER TEXT that proves the answer. Do NOT translate or alter `cited_quote`.
4. If the OFFER TEXT is silent, ambiguous, or does not contain the answer:
   - Set `status` to "gap".
   - Write a polite, honest `answer` in the user's language explaining that the offer does not mention this detail and the question has been shared with the business.
   - Set `cited_quote` to null.

OFFER TEXT:
"""
{offer_content}
"""
```

---

## 4. Pre-Demo Checklist
- [ ] Public Cloud Run URL loads in under 2 seconds on a mobile browser (no login required).
- [ ] "Load Demo Offer" creates a link in 1 click.
- [ ] Question 1 (*"Is GST included?"*) returns `answered` + exact fee line.
- [ ] Question 2 (*"What if I leave in week two?"*) returns `answered` + exact refund line.
- [ ] Question 3 (*"Can someone else use this seat?"*) returns `gap` + appears on the Sender's Gap List.
- [ ] Regional language test (Hindi or Telugu) returns an answer in that language with the exact English quote.