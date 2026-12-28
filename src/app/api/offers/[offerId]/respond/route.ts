import { NextResponse } from "next/server";
import { addCustomerResponse, getOffer, isOfferExpired } from "@/lib/db";
import type { CustomerResponseAction } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_ACTIONS = new Set<CustomerResponseAction>([
  "accepted",
  "callback_requested",
]);

interface RouteContext {
  params: Promise<{ offerId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { offerId } = await context.params;
  if (!offerId || !offerId.trim()) {
    return NextResponse.json({ error: "Missing offerId." }, { status: 400 });
  }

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
    typeof body.action !== "string" ||
    !VALID_ACTIONS.has(body.action as CustomerResponseAction)
  ) {
    return NextResponse.json(
      {
        error:
          "Invalid 'action'. Must be either 'accepted' or 'callback_requested'.",
      },
      { status: 400 }
    );
  }

  if (typeof body.customer_name !== "string") {
    return NextResponse.json(
      { error: "'customer_name' is required." },
      { status: 400 }
    );
  }
  const customerName = body.customer_name.trim();
  if (customerName.length < 1 || customerName.length > 100) {
    return NextResponse.json(
      { error: "'customer_name' must be between 1 and 100 characters." },
      { status: 400 }
    );
  }

  if (typeof body.customer_contact !== "string") {
    return NextResponse.json(
      { error: "'customer_contact' is required." },
      { status: 400 }
    );
  }
  const customerContact = body.customer_contact.trim();
  if (customerContact.length < 3 || customerContact.length > 100) {
    return NextResponse.json(
      { error: "'customer_contact' must be between 3 and 100 characters." },
      { status: 400 }
    );
  }

  let note: string | undefined;
  if (body.note !== undefined && body.note !== null) {
    if (typeof body.note !== "string") {
      return NextResponse.json(
        { error: "'note' must be a string." },
        { status: 400 }
      );
    }
    const trimmedNote = body.note.trim();
    if (trimmedNote.length > 500) {
      return NextResponse.json(
        { error: "'note' exceeds maximum length of 500 characters." },
        { status: 400 }
      );
    }
    if (trimmedNote.length > 0) {
      note = trimmedNote;
    }
  }

  try {
    const offer = await getOffer(offerId);
    if (!offer) {
      return NextResponse.json({ error: "Offer not found." }, { status: 404 });
    }

    if (isOfferExpired(offer)) {
      return NextResponse.json(
        { error: "This offer link has expired.", expired: true },
        { status: 410 }
      );
    }

    const response = await addCustomerResponse(offer.id, {
      action: body.action as CustomerResponseAction,
      customer_name: customerName,
      customer_contact: customerContact,
      ...(note ? { note } : {}),
    });

    return NextResponse.json({ response }, { status: 201 });
  } catch (err) {
    console.error(
      "Failed to save customer response:",
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "Failed to save customer response." },
      { status: 500 }
    );
  }
}
