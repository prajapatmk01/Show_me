import type { Offer } from "@/lib/types";

export const DEMO_OFFER = {
  business_name: "BrightMinds Academy",
  title: "Spring Term Coding Bootcamp — Fee Letter",
  contact_whatsapp: "+919876543210",
  contact_email: "admissions@brightminds.in",
  next_step_label: "Confirm enrollment & receive UPI deposit instructions (₹4,000)",
  content: `BRIGHTMINDS ACADEMY — HYDERABAD
SPRING TERM CODING BOOTCAMP (8 WEEKS) — OFFICIAL OFFER & FEE LETTER

Program Dates: 12 January 2027 to 6 March 2027
Schedule: Monday, Wednesday, and Friday from 6:00 PM to 8:30 PM IST (Live Online + Saturday Doubt Lab from 10:00 AM to 12:00 PM IST at our Banjara Hills campus).
Batch Size: Maximum 25 students per cohort with 1:1 mentor office hours.

1. Fee Structure & Taxes
Total Program Fee: ₹24,000 (inclusive of 18% GST).
An enrollment deposit of ₹4,000 is due within 3 days of accepting this letter to confirm your seat, and the remaining balance of ₹20,000 is payable on or before 10 January 2027 via UPI, NEFT, or card.
No additional exam fee or certificate fee is charged.

2. Curriculum & Deliverables
- Weeks 1–3: Python Fundamentals, Problem Solving & Git
- Weeks 4–6: Web APIs, Databases & Applied AI Projects
- Weeks 7–8: Capstone Project, Portfolio Review & Mock Interviews
All enrolled students receive a verified Completion Certificate upon submitting the capstone project and maintaining at least 75% attendance.

3. Refund & Withdrawal Policy
- Withdrawal before 12 January 2027: 100% refund of all fees paid (including the enrollment deposit).
- Withdrawal during Week 1 or Week 2 (on or before 25 January 2027): 50% refund of the total program fee, processed to the original payment method within 7 business days.
- Withdrawal after Week 2 (from 26 January 2027 onward): No refunds will be issued.

4. Equipment & Support
Students must bring their own laptop (Windows, Mac, or Linux with at least 8 GB RAM) and a stable internet connection.
For billing or admissions queries, contact admissions@brightminds.in between 9:30 AM and 6:30 PM IST (Monday–Saturday).`,
};

export interface DemoPreset {
  id: string;
  badge: string;
  region: string;
  business_name: string;
  title: string;
  contact_whatsapp?: string;
  contact_email?: string;
  next_step_url?: string;
  next_step_label?: string;
  content: string;
}

export const GLOBAL_DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: "brightminds-in",
    badge: "₹ India • Education",
    region: "India",
    ...DEMO_OFFER,
  },
  {
    id: "northstar-us",
    badge: "$ US / Global • Agency",
    region: "US / Global",
    business_name: "NorthStar Design Studio",
    title: "Product Website Redesign — Fixed-Scope Proposal",
    contact_whatsapp: "+14155550192",
    contact_email: "hello@northstardesign.co",
    next_step_label:
      "Approve scope to receive your Stripe 40% kickoff invoice ($3,400 USD)",
    content: `NORTHSTAR DESIGN STUDIO — SAN FRANCISCO & REMOTE
PRODUCT WEBSITE REDESIGN — CLIENT PROPOSAL & TERMS

Project Window: 6 weeks from kickoff deposit receipt.
Communication: Dedicated Slack channel + weekly 30-minute video check-ins on Thursdays at 10:00 AM PT.

1. Investment & Taxes
Total Fixed Fee: $8,500 USD (excludes any applicable local sales tax or VAT outside California; US B2B services carry 0% California sales tax).
Payment Schedule: 40% kickoff deposit ($3,400 USD) upon acceptance via Stripe, ACH, or wire transfer; 30% ($2,550 USD) upon Figma design sign-off; final 30% ($2,550 USD) prior to production launch.
Domain registration and third-party hosting subscriptions are billed directly to the client.

2. Scope & Deliverables
- UX Audit, Sitemap & Wireframes for up to 8 core pages
- Responsive Design System in Figma (Desktop & Mobile) with 2 rounds of structured revisions per milestone
- Production build in Next.js + CMS handoff, technical SEO metadata, and 14 days of post-launch bug-fix support

3. Cancellation & Refund Policy
- Cancellation before kickoff workshop begins: 100% refund of the kickoff deposit.
- Cancellation during Design Phase (Weeks 1–3): Client retains completed Figma files; 50% of the kickoff deposit is non-refundable.
- Cancellation after Development Phase begins (Week 4 onward): Completed milestone payments are non-refundable.

4. Ownership & Support
Full intellectual property transfers to the client upon receipt of final payment.
Questions? Email hello@northstardesign.co (Monday–Friday, 9:00 AM – 6:00 PM PT).`,
  },
  {
    id: "claramed-eu",
    badge: "€ Europe • Clinic",
    region: "Europe",
    business_name: "ClaraMed Dental Zurich",
    title: "Clear Aligner Orthodontic Treatment — Cost Estimate",
    contact_whatsapp: "+41445550148",
    contact_email: "care@claramed-dental.eu",
    next_step_label:
      "Confirm treatment plan to book your 3D digital scan appointment",
    content: `CLARAMED DENTAL ZURICH — TREATMENT ESTIMATE
CLEAR ALIGNER ORTHODONTIC PACKAGE (12 MONTHS)

Estimated Duration: 10 to 12 months with in-clinic progress reviews every 6 weeks (Monday–Friday, 8:30 AM – 6:30 PM CET).

1. Treatment Fee & VAT
Total Package Price: €3,200 EUR (0% VAT — medical orthodontic care is VAT-exempt under EU/Swiss healthcare rules).
Payment Options: Full payment on scan day (5% courtesy reduction to €3,040 EUR), or 3 interest-free installments (€1,200 initial scan deposit + €1,000 at Month 3 + €1,000 at Month 6) via SEPA, Visa, or Mastercard.

2. What Is Included
- Full 3D intraoral scan, digital smile simulation, and custom aligner trays
- All scheduled 6-week orthodontic check-ups and up to 1 refinement set if clinically required
- 1 set of clear night retainers upon treatment completion

3. Rescheduling & Withdrawal Policy
- Appointment rescheduling is free with at least 24 hours' notice; missed appointments without notice incur a €45 administrative fee.
- Withdrawal before custom aligners are manufactured: 100% refund minus €180 for the initial 3D diagnostic scan.
- Once custom aligner fabrication begins: Deposit is non-refundable; unused future installment charges are cancelled.

4. Patient Support
Contact care@claramed-dental.eu for treatment or insurance reimbursement documentation.`,
  },
] as const;

export interface SuggestedQuestion {
  label: string;
  question: string;
  lang: string;
}

export const DEMO_QUESTIONS: readonly SuggestedQuestion[] = [
  { label: "Is GST included?", question: "Is GST included?", lang: "English" },
  {
    label: "Leave in week 2?",
    question: "What if I leave in week two?",
    lang: "English",
  },
  {
    label: "Transfer seat?",
    question: "Can someone else use this seat?",
    lang: "Gap test",
  },
  {
    label: "हिंदी (GST?)",
    question: "क्या इसमें GST शामिल है?",
    lang: "Hindi",
  },
  {
    label: "తెలుగు (Refund?)",
    question: "రెండో వారంలో మానేస్తే రీఫండ్ వస్తుందా?",
    lang: "Telugu",
  },
];

export const GLOBAL_QUESTIONS: readonly SuggestedQuestion[] = [
  {
    label: "Total cost & taxes?",
    question: "What is the total cost and are taxes included?",
    lang: "English",
  },
  {
    label: "Refund / cancellation?",
    question: "What is the refund or cancellation policy?",
    lang: "English",
  },
  {
    label: "¿Incluye impuestos?",
    question: "¿El precio total incluye impuestos o IVA?",
    lang: "Español",
  },
  {
    label: "هل السعر شامل الضريبة؟",
    question: "هل السعر شامل الضريبة وما هي سياسة الإلغاء؟",
    lang: "العربية",
  },
  {
    label: "क्या टैक्स शामिल है?",
    question: "क्या कुल कीमत में टैक्स शामिल है?",
    lang: "हिन्दी",
  },
];

export function getSuggestedQuestionsForOffer(
  offer: Pick<Offer, "business_name" | "title" | "content">
): readonly SuggestedQuestion[] {
  const combined = `${offer.business_name} ${offer.title} ${offer.content}`.toLowerCase();
  if (
    combined.includes("brightminds") ||
    combined.includes("gst") ||
    combined.includes("coding bootcamp")
  ) {
    return DEMO_QUESTIONS;
  }
  return GLOBAL_QUESTIONS;
}
