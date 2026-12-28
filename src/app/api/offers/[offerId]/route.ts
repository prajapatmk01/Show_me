import { NextResponse } from "next/server";
import {
  deleteOffer,
  getCustomerResponses,
  getGaps,
  getOffer,
  getStorageMode,
  isOfferExpired,
  updateGapResolved,
  updateResponseFollowedUp,
} from "@/lib/db";
import type { OfferWithGaps } from "@/lib/types";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ offerId: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { offerId } = await context.params;
  if (!offerId || !offerId.trim()) {
    return NextResponse.json({ error: "Missing offerId." }, { status: 400 });
  }

  try {
    const [offer, gaps, responses] = await Promise.all([
      getOffer(offerId),
      getGaps(offerId),
      getCustomerResponses(offerId),
    ]);

    if (!offer) {
      return NextResponse.json({ error: "Offer not found." }, { status: 404 });
    }

    if (isOfferExpired(offer)) {
      return NextResponse.json(
        {
          error: "This offer link has expired.",
          expired: true,
          business_name: offer.business_name,
          title: offer.title,
        },
        { status: 410 }
      );
    }

    const payload: OfferWithGaps = {
      offer,
      gaps,
      responses,
      storage_mode: getStorageMode(),
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    console.error(
      "Failed to fetch offer:",
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "Failed to fetch offer." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const { offerId } = await context.params;
  if (!offerId || !offerId.trim()) {
    return NextResponse.json({ error: "Missing offerId." }, { status: 400 });
  }

  let body: {
    gapId?: unknown;
    resolved?: unknown;
    responseId?: unknown;
    followed_up?: unknown;
  };
  try {
    body = (await request.json()) as {
      gapId?: unknown;
      resolved?: unknown;
      responseId?: unknown;
      followed_up?: unknown;
    };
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

  const isGapPatch =
    typeof body.gapId === "string" &&
    body.gapId.trim().length > 0 &&
    typeof body.resolved === "boolean";

  const isResponsePatch =
    typeof body.responseId === "string" &&
    body.responseId.trim().length > 0 &&
    typeof body.followed_up === "boolean";

  if (!isGapPatch && !isResponsePatch) {
    return NextResponse.json(
      {
        error:
          "Body must include either { gapId: string, resolved: boolean } or { responseId: string, followed_up: boolean }.",
      },
      { status: 400 }
    );
  }

  try {
    const offer = await getOffer(offerId);
    if (!offer) {
      return NextResponse.json({ error: "Offer not found." }, { status: 404 });
    }

    if (isGapPatch) {
      const updated = await updateGapResolved(
        offer.id,
        (body.gapId as string).trim(),
        body.resolved as boolean
      );
      if (!updated) {
        return NextResponse.json({ error: "Gap not found." }, { status: 404 });
      }

      return NextResponse.json(
        {
          gap: updated,
          storage_mode: getStorageMode(),
        },
        { status: 200 }
      );
    }

    const updatedResponse = await updateResponseFollowedUp(
      offer.id,
      (body.responseId as string).trim(),
      body.followed_up as boolean
    );
    if (!updatedResponse) {
      return NextResponse.json(
        { error: "Customer response not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        response: updatedResponse,
        storage_mode: getStorageMode(),
      },
      { status: 200 }
    );
  } catch (err) {
    console.error(
      "Failed to update offer activity:",
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "Failed to update offer activity." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { offerId } = await context.params;
  if (!offerId || !offerId.trim()) {
    return NextResponse.json({ error: "Missing offerId." }, { status: 400 });
  }

  try {
    const trimmedId = offerId.trim();
    const deleted = await deleteOffer(trimmedId);
    if (!deleted) {
      return NextResponse.json({ error: "Offer not found." }, { status: 404 });
    }

    return NextResponse.json(
      { deleted: true, id: trimmedId },
      { status: 200 }
    );
  } catch (err) {
    console.error(
      "Failed to delete offer:",
      err instanceof Error ? err.message : err
    );
    return NextResponse.json(
      { error: "Failed to delete offer." },
      { status: 500 }
    );
  }
}
