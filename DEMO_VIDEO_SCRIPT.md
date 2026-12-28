# Show Me — Demo Video Script (2:30 – 2:45)

> **Live Demo URL:** https://show-me-679014255276.asia-south1.run.app  
> **Target Length:** ~2 minutes 40 seconds (fits standard 2–3 min hackathon / Gemini Sprint submission limits)  
> **Tone:** Confident, clear, conversational, focused on real-world impact for Indian SMBs and customers.

---

## Pre-Recording Checklist (30 Seconds Before Hitting Record)
- [ ] Open **https://show-me-679014255276.asia-south1.run.app** in a clean browser window (1280×720 or 1920×1080, zoom at 100% or 110% so text reads crisply on video).
- [ ] Click **`+ New Offer`** if an old offer is cached so you start cleanly on the **New offer document** screen.
- [ ] Keep **one** browser window with clean tabs (hide bookmarks bar and desktop notifications).
- [ ] Optional: have a short sample PDF ready on your desktop if you want to briefly show **Upload File**, or just hover/click the 3 tabs to keep pacing tight under 3 minutes.

---

## Scene-by-Scene Script

### Scene 1 — The Hook & Problem (0:00 – 0:25)
**On Screen:** Start on **https://show-me-679014255276.asia-south1.run.app** showing the **Show Me** hero banner (`Turn any offer into a verified multilingual Q&A link`).

**Voiceover:**
> "Every day across India, coaching centers, clinics, schools, and local businesses send quotes and fee letters over WhatsApp—almost always in formal English.
>
> Immediately, two problems happen: first, the parent or customer thinks in Hindi, Telugu, Kannada, or Hinglish and hesitates to ask questions. Second, offers always have hidden gaps—things like GST, refund windows, or seat transfers—that the document never actually addressed.
>
> That's why we built **Show Me**: a zero-login smart link that lets customers ask questions in their own language with **exact, verifiable citations**, captures every missing policy automatically, and turns satisfied readers into confirmed customers."

---

### Scene 2 — Business Flow: Create a Smart Link in Seconds (0:25 – 0:55)
**On Screen:**
1. Slowly point out the 3 tabs in the Offer Creation Card: **`Paste Text`** → click **`Upload File`** (briefly show PDF/DOCX/DOC/TXT + *"Digital & scanned PDFs supported via Gemini"*) → click **`Draft with AI`** (briefly show the 5 SMB presets and *"AI never invents missing policies"*).
2. Click **`Load Demo Offer`** in the top-right of the card.
3. Pause 2 seconds on the newly generated Share Card (**Copy Link**, **Preview as Customer**, **Share on WhatsApp**) and the empty **Live Customer Activity** studio on the right (**Accepted: 0 | Callbacks: 0 | Open Gaps: 0**).

**Voiceover:**
> "Here's the **Sender Studio** for businesses. You don't even have to type or copy-paste—you can paste text, **upload a PDF or Word file**—including scanned WhatsApp fee sheets extracted directly by Gemini—or use **Draft with AI**, which organizes your bullet points into a clean offer without ever inventing fake prices or refund terms.
>
> For this demo, I'll click **Load Demo Offer** for *BrightMinds Academy's Spring Term Coding Bootcamp*. In one click, Show Me saves the offer to Cloud Firestore and gives us a WhatsApp-ready link—no customer login required."

---

### Scene 3 — Customer Flow: Multilingual Cited Q&A + Verbatim Proof (0:55 – 1:30)
**On Screen:**
1. Click **`Preview as Customer`** to open `/o/[offerId]` in a new tab.
2. Tap the quick chip **`Is GST included?`**.
3. Wait ~1 second for the **Verified from offer** card to appear, then click **`Show in offer`** inside the quote box.
4. Show the slide-over **Source Document** drawer highlighting `"Total Program Fee: ₹24,000 (inclusive of 18% GST)."` in blue, then close the drawer (`Back to Q&A` or `ESC`).
5. Tap **`हिंदी (GST?)`** (or **`తెలుగు (Refund?)`**). Point at the Hindi/Telugu answer paired with the **untranslated English quote**.

**Voiceover:**
> "Now let's open that link as a parent or student. No signup, mobile-first, ready to ask anything.
>
> Let's tap **'Is GST included?'** Gemini answers clearly—and right below, shows the **exact verbatim line** from the fee letter. Clicking **'Show in offer'** opens the original document and highlights that exact sentence so the customer never has to blindly trust an AI.
>
> Now watch what happens when a parent asks in **Hindi**—*'क्या इसमें GST शामिल है?'* Show Me replies naturally in Devanagari Hindi, while still quoting the **exact, untranslated English fee clause** from the source document. The same works seamlessly across Telugu, Kannada, Marathi, and Hinglish."

---

### Scene 4 — Zero Hallucination: The Honest Gap List (1:30 – 1:50)
**On Screen:**
1. Tap **`Transfer seat?`** (*"Can someone else use this seat?"*).
2. Pause 2 seconds on the amber **`Not mentioned in offer`** Honest Gap card.

**Voiceover:**
> "Now here's the hardest problem in AI: what if the offer doesn't mention something? Let's ask, **'Can someone else use this seat?'**
>
> Our fee letter says nothing about seat transfers. Instead of guessing or hallucinating a policy, Show Me uses strict Gemini Structured Outputs to return an **Honest Gap**—telling the customer transparently that the offer doesn't cover this, and automatically sending their question to the business."

---

### Scene 5 — Closing the Loop: Customer Acceptance & Live Business Dashboard (1:50 – 2:20)
**On Screen:**
1. Click **`Ready to Proceed →`** in the top dark-blue banner (showing how clean the Q&A chat stays—no cluttered inline boxes!).
2. In the slide-over Follow-Up sheet, keep **Accept Offer & Proceed** selected, enter:
   - Name: `Priya Sharma`
   - Phone: `+91 98480 12345`
   - Note: `Prefer evening batch`
3. Click **`Confirm Acceptance`**. Briefly show the **Verified Confirmation Receipt** with the `SM-XXXX` reference code and **`Send Confirmation on WhatsApp`** button, then close the sheet (pointing out the banner now shows **`✓ Confirmed · SM-XXXX`**).
4. Switch back to the **Sender Studio** tab (`/`). Watch the KPI strip update automatically (**Accepted: 1**, **Open Gaps: 1**):
   - Show Priya Sharma's **Offer Accepted** card under **`Follow-Ups (1)`** with the **`WhatsApp Customer`** and **`Mark Contacted`** buttons.
   - Click the **`Live Gap List (1)`** tab to show `"Can someone else use this seat?"` logged in real time!

**Voiceover:**
> "Once the customer's doubts are cleared, what happens next? They click **'Ready to Proceed'** right in the header. A clean sheet slides open where they can either request a callback or **Accept Offer & Proceed**.
>
> They enter their name and WhatsApp number, hit confirm, and immediately receive a **Verified Confirmation Receipt** with a unique reference code and a one-click WhatsApp confirmation button.
>
> Switching back to the business dashboard—without even hitting refresh—the business sees **Accepted: 1** with Priya's details and a one-click **WhatsApp Customer** follow-up button, and under **Live Gap List**, the unanswered seat-transfer question is already waiting so the business knows exactly what to clarify next."

---

### Scene 6 — Architecture & Closing (2:20 – 2:40)
**On Screen:** Show the live **Sender Studio** (or briefly flash the architecture diagram in `README.md` / `DOCUMENTATION.md`) and end cleanly on the live Cloud Run URL.

**Voiceover:**
> "Under the hood, Show Me is a single-container **Next.js 15** application running live on **Google Cloud Run** in `asia-south1` Mumbai, powered by **Gemini 3.5 Flash-Lite** with Structured Outputs and native inline PDF extraction, **Cloud Firestore** for real-time persistence, and **Secret Manager** for secure API credentials.
>
> **Show Me** turns everyday Indian business quotes into clear, multilingual, zero-hallucination conversations—helping customers say yes with confidence, and helping businesses never miss a question or a lead. Thanks for watching!"

---

## Quick Timing Guide
| Segment | Duration | Goal |
| :--- | :--- | :--- |
| **1. Hook & Problem** | 0:25 | Anchor the real "AI for India" WhatsApp offer pain point |
| **2. Business Creation** | 0:30 | Show Paste / PDF Upload / AI Draft + 1-click Demo Link |
| **3. Cited Multilingual Q&A** | 0:35 | Prove verbatim highlighting + Hindi/Telugu answers |
| **4. Honest Gap Detection** | 0:20 | Prove strict zero-hallucination grounding |
| **5. Customer Follow-Up & Live Sync** | 0:30 | Close the full loop from Q&A → `SM-XXXX` Receipt → Live Dashboard |
| **6. Stack & Outro** | 0:20 | Highlight Cloud Run + Gemini + Firestore + Secret Manager |
| **Total** | **~2:40** | Crisp, zero filler, hits every judging criterion |
