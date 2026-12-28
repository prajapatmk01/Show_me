# Show Me — Product & Technical Research

## 1. Problem & Opportunity (AI for India)
In everyday Indian commerce—schools, clinics, freelancers, coaching centers, and local shops—businesses send unstructured or semi-structured offers (fee letters, estimates, quotes, rate cards) via WhatsApp or email. 

Two friction points happen immediately:
1. **Language & Comprehension Barrier:** Offers are usually written in formal English, while the decision-maker (parent, patient, customer) thinks and asks questions in Hindi, Telugu, Kannada, Marathi, or Hinglish.
2. **Hidden Gaps & Ambiguity:** Customers hesitate to ask "dumb" questions or ask questions the offer never actually addressed (e.g., seat transferability, hidden GST, refund windows). Businesses repeatedly lose trust or time answering the same missing details.

**Show Me** solves both with a zero-friction, no-login web link: the customer asks in their own language, gets an answer *strictly* grounded in the offer with the exact quoted line, and any unanswered question automatically surfaces on the business's **Gap List**.

---

## 2. Core Technical Challenges & Solutions

### A. Strict Grounding (Zero Hallucination)
* **Challenge:** LLMs naturally try to be helpful by inferring or using general world knowledge (e.g., guessing standard Indian GST rules when the document doesn't mention GST).
* **Solution:** 
  * Use **Gemini 2.5 Flash** (fast, low-latency, strong multilingual support for Indian languages, cost-effective).
  * Enforce **Structured Outputs (JSON Schema)** via the Gemini API (`response_mime_type: "application/json"`).
  * Instruct the model that the provided `OFFER_TEXT` is the *only* source of truth. If the answer is not explicitly stated, it **must** return `status: "gap"` and leave `cited_quote` null.

### B. Multilingual Q&A with Exact English Citations
* **Challenge:** A user asks in Telugu or Hindi about an English fee letter. The answer should be in the user's language, but the citation must match the *exact* original sentence in the offer so the user can verify it.
* **Solution:**
  * Prompt Gemini to:
    1. Detect the language of the user's question.
    2. Write the `answer` in that exact language (including transliterated scripts like Hinglish/Tenglish if the user used them).
    3. Return `cited_quote` as a **verbatim substring** from the original offer text without translating it.
  * On the frontend, optionally highlight the `cited_quote` inside a collapsible "View Full Offer" drawer for maximum trust.

### C. Cloud Run Persistence (Stateless Containers)
* **Challenge:** Cloud Run containers are stateless and ephemeral. Storing offers and gap lists in local memory or a local SQLite file will wipe data whenever the container scales to zero or restarts.
* **Solution:**
  * **Recommended (Production-ready & Free Tier):** **Google Cloud Firestore (Native Mode)**. It requires zero schema migrations, works seamlessly with Cloud Run via Application Default Credentials (no API keys to manage), and handles concurrent reads/writes cleanly.
  * **Fallback (Ultra-fast local dev):** Use a tiny repository interface that defaults to an in-memory/JSON store locally and switches to Firestore when `GOOGLE_CLOUD_PROJECT` is set.

---

## 3. Recommended Tech Stack (Sprint-Optimized)

| Layer | Choice | Why |
| :--- | :--- | :--- |
| **Frontend + Backend** | **Next.js (App Router)** *or* **FastAPI + Single-page HTML/Tailwind** | Single container, single Cloud Run URL, fast iteration. *(FastAPI + Jinja/Alpine/Tailwind is lightest; Next.js is great if you prefer React/TypeScript).* |
| **AI Model** | **Gemini 2.5 Flash** (`@google/genai` or `google-genai`) | Best speed-to-intelligence ratio for real-time Q&A and Indian languages. |
| **Database** | **Cloud Firestore** | Serverless, native GCP integration, free tier covers hackathon + demo traffic easily. |
| **Hosting** | **Google Cloud Run** | One-command deploy (`gcloud run deploy --source .`), automatic HTTPS, scales to zero. |

---

## 4. Data Model

### Collection: `offers`
```json
{
  "id": "abc12345",
  "title": "Spring Term Coding Bootcamp — Fee Letter",
  "business_name": "BrightMinds Academy",
  "content": "Full raw text of the pasted offer...",
  "created_at": "2026-12-28T10:00:00Z"
}
```

### Subcollection / Collection: `gaps`
```json
{
  "id": "gap_001",
  "offer_id": "abc12345",
  "question": "Can someone else use this seat?",
  "detected_language": "English",
  "created_at": "2026-12-28T10:05:00Z",
  "resolved": false
}
```

---

## 5. Judge Demo Verification Matrix

To ensure a flawless live demo, pre-load a "Try Sample Offer" button on the Sender page containing a realistic fee letter with explicit fee/GST and refund clauses, and **no** mention of seat transferability.

| Demo Question | Expected Status | Expected Behavior |
| :--- | :--- | :--- |
| *"Is GST included?"* | `answered` | Answers clearly + displays the exact fee/GST sentence from the offer underneath. |
| *"What if I leave in week two?"* | `answered` | Answers clearly + displays the exact refund policy sentence underneath. |
| *"Can someone else use this seat?"* | `gap` | Politely states the offer does not mention this + logs the question to the business's **Gap List** in real time. |
| *(Bonus)* *"क्या इसमें GST शामिल है?"* | `answered` | Answers in Hindi + cites the exact original English fee line. |