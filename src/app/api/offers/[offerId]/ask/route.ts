import { NextResponse } from "next/server";
import { addGap, getOffer, isOfferExpired } from "@/lib/db";
import { askOfferQuestion, GeminiConfigError } from "@/lib/gemini";
import type { AskRequest, AskResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_QUESTION_LENGTH = 2_000;

interface RouteContext {
  params: Promise<{ offerId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { offerId } = await context.params;
  if (!offerId || !offerId.trim()) {
    return NextResponse.json({ error: "Missing offerId." }, { status: 400 });
  }

  let body: Partial<AskRequest>;
  try {
    body = (await request.json()) as Partial<AskRequest>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (
    !body ||
    typeof body !== "object" ||
    typeof body.question !== "string" ||
    body.question.trim().length === 0
  ) {
    return NextResponse.json(
      { error: "Question is required and must be non-empty." },
      { status: 400 }
    );
  }

  const trimmedQuestion = body.question.trim();
  if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
    return NextResponse.json(
      {
        error: `Question exceeds maximum length of ${MAX_QUESTION_LENGTH} characters.`,
      },
      { status: 400 }
    );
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

    if (!process.env.GEMINI_API_KEY?.trim()) {
      return NextResponse.json(
        {
          error:
            "AI service is not configured. Please set GEMINI_API_KEY on the server.",
        },
        { status: 503 }
      );
    }

    const result = await askOfferQuestion(offer.content, trimmedQuestion);
    const responsePayload: AskResponse = {
      status: result.status,
      language: result.language,
      answer: result.answer,
      cited_quote: result.cited_quote,
    };

    if (result.status === "gap") {
      const gap = await addGap(offer.id, trimmedQuestion, result.language);
      responsePayload.gap_id = gap.id;
    }

    return NextResponse.json(responsePayload, { status: 200 });
  } catch (err) {
    if (err instanceof GeminiConfigError) {
      return NextResponse.json(
        { error: "AI service is not configured on the server." },
        { status: 503 }
      );
    }

    console.error(
      "Error answering offer question:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to process question. Please try again." },
      { status: 500 }
    );
  }
}
