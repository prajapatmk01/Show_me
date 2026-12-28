import { NextResponse } from "next/server";
import { createOffer, getStorageMode } from "@/lib/db";
import type { CreateOfferRequest, CreateOfferResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_OFFER_CONTENT_LENGTH = 50_000;
const MAX_WHATSAPP_LENGTH = 40;
const MAX_EMAIL_LENGTH = 120;
const MAX_NEXT_STEP_URL_LENGTH = 500;
const MAX_NEXT_STEP_LABEL_LENGTH = 160;

function validateOptionalText(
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

function validateOptionalHttpUrl(
  value: unknown
): { ok: true; value?: string } | { ok: false; error: string } {
  const base = validateOptionalText(
    value,
    "next_step_url",
    MAX_NEXT_STEP_URL_LENGTH
  );
  if (!base.ok || !base.value) {
    return base;
  }

  let parsed: URL;
  try {
    parsed = new URL(base.value);
  } catch {
    return {
      ok: false,
      error: "'next_step_url' must be a valid http:// or https:// URL.",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      ok: false,
      error: "'next_step_url' must start with http:// or https://.",
    };
  }

  return { ok: true, value: base.value };
}

export async function POST(request: Request) {
  let body: Partial<CreateOfferRequest>;
  try {
    body = (await request.json()) as Partial<CreateOfferRequest>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "Request body must be a JSON object." },
      { status: 400 }
    );
  }

  if (typeof body.content !== "string" || body.content.trim().length === 0) {
    return NextResponse.json(
      { error: "Offer content is required and must be non-empty." },
      { status: 400 }
    );
  }

  if (body.content.length > MAX_OFFER_CONTENT_LENGTH) {
    return NextResponse.json(
      {
        error: `Offer content exceeds maximum length of ${MAX_OFFER_CONTENT_LENGTH} characters.`,
      },
      { status: 400 }
    );
  }

  const whatsappRes = validateOptionalText(
    body.contact_whatsapp,
    "contact_whatsapp",
    MAX_WHATSAPP_LENGTH
  );
  if (!whatsappRes.ok) {
    return NextResponse.json({ error: whatsappRes.error }, { status: 400 });
  }

  const emailRes = validateOptionalText(
    body.contact_email,
    "contact_email",
    MAX_EMAIL_LENGTH
  );
  if (!emailRes.ok) {
    return NextResponse.json({ error: emailRes.error }, { status: 400 });
  }

  const nextStepUrlRes = validateOptionalHttpUrl(body.next_step_url);
  if (!nextStepUrlRes.ok) {
    return NextResponse.json({ error: nextStepUrlRes.error }, { status: 400 });
  }

  const nextStepLabelRes = validateOptionalText(
    body.next_step_label,
    "next_step_label",
    MAX_NEXT_STEP_LABEL_LENGTH
  );
  if (!nextStepLabelRes.ok) {
    return NextResponse.json(
      { error: nextStepLabelRes.error },
      { status: 400 }
    );
  }

  let expiresInDays: number | undefined;
  if (body.expires_in_days !== undefined && body.expires_in_days !== null) {
    if (
      typeof body.expires_in_days !== "number" ||
      !Number.isInteger(body.expires_in_days) ||
      body.expires_in_days < 1 ||
      body.expires_in_days > 365
    ) {
      return NextResponse.json(
        {
          error:
            "'expires_in_days' must be null or an integer between 1 and 365.",
        },
        { status: 400 }
      );
    }
    expiresInDays = body.expires_in_days;
  }

  const title =
    typeof body.title === "string" && body.title.trim().length > 0
      ? body.title.trim()
      : "Untitled Offer";
  const businessName =
    typeof body.business_name === "string" &&
    body.business_name.trim().length > 0
      ? body.business_name.trim()
      : "Business";

  try {
    const offer = await createOffer({
      title,
      business_name: businessName,
      content: body.content,
      ...(expiresInDays !== undefined
        ? { expires_in_days: expiresInDays }
        : {}),
      ...(whatsappRes.value ? { contact_whatsapp: whatsappRes.value } : {}),
      ...(emailRes.value ? { contact_email: emailRes.value } : {}),
      ...(nextStepUrlRes.value ? { next_step_url: nextStepUrlRes.value } : {}),
      ...(nextStepLabelRes.value
        ? { next_step_label: nextStepLabelRes.value }
        : {}),
    });

    const response: CreateOfferResponse = {
      id: offer.id,
      offer,
      share_path: `/o/${offer.id}`,
      storage_mode: getStorageMode(),
    };

    return NextResponse.json(response, { status: 201 });
  } catch (err) {
    console.error(
      "Failed to create offer:",
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "Failed to save offer." },
      { status: 500 }
    );
  }
}
