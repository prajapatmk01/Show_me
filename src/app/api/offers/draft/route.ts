import { NextResponse } from "next/server";
import { draftOfferDocument, GeminiConfigError } from "@/lib/gemini";
import type { DraftOfferRequest, OfferCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<OfferCategory>([
  "coaching_education",
  "clinic_healthcare",
  "freelance_services",
  "local_business",
  "custom",
]);

function validateOptionalField(
  value: unknown,
  fieldName: string,
  maxLength: number
): { ok: true; value?: string } | { ok: false; error: string } {
  if (value === undefined || value === null) {
    return { ok: true, value: undefined };
  }
  if (typeof value !== "string") {
    return { ok: false, error: `'${fieldName}' must be a string.` };
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return { ok: true, value: undefined };
  }
  if (trimmed.length > maxLength) {
    return {
      ok: false,
      error: `'${fieldName}' exceeds maximum length of ${maxLength} characters.`,
    };
  }
  return { ok: true, value: trimmed };
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (
    typeof body.category !== "string" ||
    !VALID_CATEGORIES.has(body.category as OfferCategory)
  ) {
    return NextResponse.json(
      {
        error:
          "Invalid 'category'. Must be one of: coaching_education, clinic_healthcare, freelance_services, local_business, custom.",
      },
      { status: 400 }
    );
  }

  if (typeof body.business_name !== "string") {
    return NextResponse.json(
      { error: "'business_name' is required." },
      { status: 400 }
    );
  }
  const businessName = body.business_name.trim();
  if (businessName.length < 1 || businessName.length > 120) {
    return NextResponse.json(
      { error: "'business_name' must be between 1 and 120 characters." },
      { status: 400 }
    );
  }

  if (typeof body.summary !== "string") {
    return NextResponse.json(
      { error: "'summary' is required." },
      { status: 400 }
    );
  }
  const summary = body.summary.trim();
  if (summary.length < 10 || summary.length > 6_000) {
    return NextResponse.json(
      { error: "'summary' must be between 10 and 6,000 characters." },
      { status: 400 }
    );
  }

  const offerTitleRes = validateOptionalField(
    body.offer_title,
    "offer_title",
    160
  );
  if (!offerTitleRes.ok) {
    return NextResponse.json({ error: offerTitleRes.error }, { status: 400 });
  }

  const pricingRes = validateOptionalField(
    body.pricing_and_taxes,
    "pricing_and_taxes",
    2_000
  );
  if (!pricingRes.ok) {
    return NextResponse.json({ error: pricingRes.error }, { status: 400 });
  }

  const scheduleRes = validateOptionalField(
    body.schedule_or_validity,
    "schedule_or_validity",
    2_000
  );
  if (!scheduleRes.ok) {
    return NextResponse.json({ error: scheduleRes.error }, { status: 400 });
  }

  const refundRes = validateOptionalField(
    body.refund_or_cancellation,
    "refund_or_cancellation",
    2_000
  );
  if (!refundRes.ok) {
    return NextResponse.json({ error: refundRes.error }, { status: 400 });
  }

  const termsRes = validateOptionalField(
    body.additional_terms,
    "additional_terms",
    4_000
  );
  if (!termsRes.ok) {
    return NextResponse.json({ error: termsRes.error }, { status: 400 });
  }

  if (!process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json(
      {
        error:
          "AI service is not configured. Please set GEMINI_API_KEY on the server.",
      },
      { status: 503 }
    );
  }

  const draftRequest: DraftOfferRequest = {
    category: body.category as OfferCategory,
    business_name: businessName,
    summary,
    ...(offerTitleRes.value ? { offer_title: offerTitleRes.value } : {}),
    ...(pricingRes.value ? { pricing_and_taxes: pricingRes.value } : {}),
    ...(scheduleRes.value ? { schedule_or_validity: scheduleRes.value } : {}),
    ...(refundRes.value ? { refund_or_cancellation: refundRes.value } : {}),
    ...(termsRes.value ? { additional_terms: termsRes.value } : {}),
  };

  try {
    const draft = await draftOfferDocument(draftRequest);
    return NextResponse.json(draft, { status: 200 });
  } catch (err) {
    if (err instanceof GeminiConfigError) {
      return NextResponse.json(
        {
          error:
            "AI service is not configured. Please set GEMINI_API_KEY on the server.",
        },
        { status: 503 }
      );
    }

    console.error(
      "Error drafting offer document:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to generate offer draft. Please try again." },
      { status: 500 }
    );
  }
}
