#!/usr/bin/env node

const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:8080").replace(/\/+$/, "");

const DEMO_OFFER = {
  business_name: "BrightMinds Academy",
  title: "Spring Term Coding Bootcamp — Fee Letter",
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

const GAP_QUESTION = "Can someone else use this seat?";
const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

function normalizeWhitespace(value) {
  return String(value).replace(/\s+/g, " ").trim();
}

function isQuoteInOffer(offerContent, citedQuote) {
  if (typeof citedQuote !== "string" || citedQuote.trim().length === 0) {
    return false;
  }
  if (offerContent.includes(citedQuote)) {
    return true;
  }
  return normalizeWhitespace(offerContent).includes(normalizeWhitespace(citedQuote));
}

function truncate(value, maxLen = 72) {
  const clean = normalizeWhitespace(value ?? "");
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

async function requestJson(path, options = {}, timeoutMs = 30000) {
  const url = `${BASE_URL}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  const rawText = await response.text();
  let json = null;
  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch {
    json = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    json,
    rawText,
  };
}

function printSummaryTable(results) {
  const colCheck = Math.max("Check".length, ...results.map((r) => r.name.length));
  const colStatus = 6;
  const colDetail = Math.max("Details".length, ...results.map((r) => r.detail.length));

  const border = `+-${"-".repeat(colCheck)}-+-${"-".repeat(colStatus)}-+-${"-".repeat(colDetail)}-+`;
  const row = (check, status, detail) =>
    `| ${check.padEnd(colCheck)} | ${status.padEnd(colStatus)} | ${detail.padEnd(colDetail)} |`;

  console.log("");
  console.log(`Show Me E2E Demo Verification (${BASE_URL})`);
  console.log(border);
  console.log(row("Check", "Result", "Details"));
  console.log(border);
  for (const r of results) {
    console.log(row(r.name, r.passed ? "PASS" : "FAIL", r.detail));
  }
  console.log(border);

  const passedCount = results.filter((r) => r.passed).length;
  console.log(`Summary: ${passedCount}/${results.length} checks passed.`);
}

async function main() {
  const results = [];
  const record = (name, passed, detail) => {
    results.push({ name, passed, detail });
  };

  // 1. Health check
  try {
    const health = await requestJson("/api/health", { method: "GET" }, 15000);
    if (health.ok && health.json && health.json.ok === true) {
      const mode = health.json.storage_mode ? `storage=${health.json.storage_mode}` : "ok=true";
      record("GET /api/health", true, `HTTP ${health.status} (${mode})`);
    } else {
      record(
        "GET /api/health",
        false,
        `HTTP ${health.status}, expected { ok: true }, got ${truncate(health.rawText, 60)}`
      );
    }
  } catch (err) {
    record("GET /api/health", false, `Request failed: ${err.message}`);
  }

  // 2. Create demo offer
  let offerId = null;
  let offerContent = DEMO_OFFER.content;

  try {
    const created = await requestJson(
      "/api/offers",
      {
        method: "POST",
        body: JSON.stringify(DEMO_OFFER),
      },
      20000
    );

    if (created.ok && created.json && typeof created.json.id === "string" && created.json.id.length > 0) {
      offerId = created.json.id;
      if (typeof created.json.offer?.content === "string" && created.json.offer.content.length > 0) {
        offerContent = created.json.offer.content;
      }
      record("POST /api/offers", true, `Created offerId=${offerId}`);
    } else {
      record(
        "POST /api/offers",
        false,
        `HTTP ${created.status}, expected offer id, got ${truncate(created.rawText, 60)}`
      );
    }
  } catch (err) {
    record("POST /api/offers", false, `Request failed: ${err.message}`);
  }

  if (!offerId) {
    record("Q1: Is GST included?", false, "Skipped (offer creation failed)");
    record("Q2: What if I leave in week two?", false, "Skipped (offer creation failed)");
    record("Q3: Can someone else use this seat?", false, "Skipped (offer creation failed)");
    record("Q4: Hindi GST question", false, "Skipped (offer creation failed)");
    record("GET /api/offers/[id] (Gap logged)", false, "Skipped (offer creation failed)");
    printSummaryTable(results);
    process.exit(1);
  }

  // 3. Judge Demo Verification Matrix
  const askCases = [
    {
      name: "Q1: Is GST included?",
      question: "Is GST included?",
      validate(data) {
        if (data?.status !== "answered") {
          return { passed: false, detail: `Expected status="answered", got "${data?.status}"` };
        }
        if (typeof data.answer !== "string" || data.answer.trim().length === 0) {
          return { passed: false, detail: "Expected non-empty answer" };
        }
        if (!isQuoteInOffer(offerContent, data.cited_quote)) {
          return {
            passed: false,
            detail: `cited_quote not found verbatim in offer: ${truncate(data.cited_quote, 50)}`,
          };
        }
        return { passed: true, detail: `answered | quote="${truncate(data.cited_quote, 52)}"` };
      },
    },
    {
      name: "Q2: What if I leave in week two?",
      question: "What if I leave in week two?",
      validate(data) {
        if (data?.status !== "answered") {
          return { passed: false, detail: `Expected status="answered", got "${data?.status}"` };
        }
        if (typeof data.answer !== "string" || data.answer.trim().length === 0) {
          return { passed: false, detail: "Expected non-empty answer" };
        }
        if (!isQuoteInOffer(offerContent, data.cited_quote)) {
          return {
            passed: false,
            detail: `cited_quote not found verbatim in offer: ${truncate(data.cited_quote, 50)}`,
          };
        }
        return { passed: true, detail: `answered | quote="${truncate(data.cited_quote, 52)}"` };
      },
    },
    {
      name: "Q3: Can someone else use this seat?",
      question: GAP_QUESTION,
      validate(data) {
        if (data?.status !== "gap") {
          return { passed: false, detail: `Expected status="gap", got "${data?.status}"` };
        }
        if (data.cited_quote !== null) {
          return {
            passed: false,
            detail: `Expected cited_quote=null, got ${JSON.stringify(data.cited_quote)}`,
          };
        }
        if (typeof data.answer !== "string" || data.answer.trim().length === 0) {
          return { passed: false, detail: "Expected non-empty gap answer" };
        }
        return { passed: true, detail: `gap | cited_quote=null` };
      },
    },
    {
      name: "Q4: Hindi GST question",
      question: "क्या इसमें GST शामिल है?",
      validate(data) {
        if (data?.status !== "answered") {
          return { passed: false, detail: `Expected status="answered", got "${data?.status}"` };
        }
        if (typeof data.answer !== "string" || !DEVANAGARI_REGEX.test(data.answer)) {
          return {
            passed: false,
            detail: `Expected Hindi/Devanagari answer, got "${truncate(data?.answer, 50)}"`,
          };
        }
        if (!isQuoteInOffer(offerContent, data.cited_quote)) {
          return {
            passed: false,
            detail: `cited_quote not found verbatim in offer: ${truncate(data.cited_quote, 50)}`,
          };
        }
        if (DEVANAGARI_REGEX.test(data.cited_quote)) {
          return {
            passed: false,
            detail: `Expected verbatim English cited_quote, got Devanagari: ${truncate(data.cited_quote, 45)}`,
          };
        }
        return {
          passed: true,
          detail: `answered (Devanagari) | quote="${truncate(data.cited_quote, 44)}"`,
        };
      },
    },
  ];

  for (const testCase of askCases) {
    try {
      const res = await requestJson(
        `/api/offers/${encodeURIComponent(offerId)}/ask`,
        {
          method: "POST",
          body: JSON.stringify({ question: testCase.question }),
        },
        45000
      );

      if (!res.ok || !res.json) {
        record(
          testCase.name,
          false,
          `HTTP ${res.status}: ${truncate(res.rawText, 60)}`
        );
        continue;
      }

      const verdict = testCase.validate(res.json);
      record(testCase.name, verdict.passed, verdict.detail);
    } catch (err) {
      record(testCase.name, false, `Request failed: ${err.message}`);
    }
  }

  // 4. Verify gap logged on GET /api/offers/[offerId]
  try {
    const fetched = await requestJson(
      `/api/offers/${encodeURIComponent(offerId)}`,
      { method: "GET" },
      15000
    );

    if (!fetched.ok || !fetched.json) {
      record(
        "GET /api/offers/[id] (Gap logged)",
        false,
        `HTTP ${fetched.status}: ${truncate(fetched.rawText, 60)}`
      );
    } else {
      const gaps = Array.isArray(fetched.json.gaps) ? fetched.json.gaps : [];
      const found = gaps.some(
        (g) =>
          typeof g?.question === "string" &&
          normalizeWhitespace(g.question).toLowerCase() === GAP_QUESTION.toLowerCase()
      );
      if (found) {
        record(
          "GET /api/offers/[id] (Gap logged)",
          true,
          `Found "${GAP_QUESTION}" in gaps (total=${gaps.length})`
        );
      } else {
        record(
          "GET /api/offers/[id] (Gap logged)",
          false,
          `Gap question missing from gaps (total=${gaps.length})`
        );
      }
    }
  } catch (err) {
    record("GET /api/offers/[id] (Gap logged)", false, `Request failed: ${err.message}`);
  }

  printSummaryTable(results);

  const allPassed = results.every((r) => r.passed);
  process.exit(allPassed ? 0 : 1);
}

main().catch((err) => {
  console.error("Unexpected error in verify-demo.mjs:", err);
  process.exit(1);
});
