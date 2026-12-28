import path from "path";
import { NextResponse } from "next/server";
import { addGap, getOffer, isOfferExpired } from "@/lib/db";
import {
  askOfferVoiceQuestion,
  GeminiConfigError,
  VoiceUnintelligibleError,
} from "@/lib/gemini";
import type { VoiceAskResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_AUDIO_BYTES = 8 * 1024 * 1024; // 8 MB (~60s cap)

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/wav",
  "audio/mpeg",
]);

const EXTENSION_MIME_MAP: Record<string, string> = {
  ".webm": "audio/webm",
  ".mp4": "audio/mp4",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".opus": "audio/ogg",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".mpeg": "audio/mpeg",
};

function normalizeAudioMime(rawType: string, filename: string): string | null {
  const base = rawType.split(";")[0]?.trim().toLowerCase() ?? "";

  if (base && base !== "application/octet-stream") {
    const aliased =
      base === "audio/x-wav" || base === "audio/wave"
        ? "audio/wav"
        : base === "audio/m4a" || base === "audio/x-m4a" || base === "video/mp4"
          ? "audio/mp4"
          : base === "audio/mp3"
            ? "audio/mpeg"
            : base === "video/webm"
              ? "audio/webm"
              : base;

    if (ALLOWED_AUDIO_MIMES.has(aliased)) {
      return aliased;
    }
    return null;
  }

  const ext = path.extname(filename || "").toLowerCase();
  const inferred = EXTENSION_MIME_MAP[ext];
  return inferred && ALLOWED_AUDIO_MIMES.has(inferred) ? inferred : null;
}

interface RouteContext {
  params: Promise<{ offerId: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const { offerId } = await context.params;
  if (!offerId || !offerId.trim()) {
    return NextResponse.json({ error: "Missing offerId." }, { status: 400 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Request must be valid multipart/form-data." },
      { status: 400 }
    );
  }

  const audioEntry = formData.get("audio");
  if (!(audioEntry instanceof File)) {
    return NextResponse.json(
      { error: "Missing 'audio' field in multipart form data." },
      { status: 400 }
    );
  }

  if (audioEntry.size === 0) {
    return NextResponse.json(
      { error: "Uploaded audio recording is empty." },
      { status: 400 }
    );
  }

  if (audioEntry.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "Audio recording is too large. Maximum allowed size is 8 MB." },
      { status: 413 }
    );
  }

  const mimeType = normalizeAudioMime(audioEntry.type, audioEntry.name);
  if (!mimeType) {
    return NextResponse.json(
      {
        error:
          "Unsupported audio format. Please record or upload audio/webm, audio/mp4, audio/ogg, audio/wav, or audio/mpeg.",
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

    const buffer = Buffer.from(await audioEntry.arrayBuffer());
    if (buffer.byteLength === 0) {
      return NextResponse.json(
        { error: "Uploaded audio recording is empty." },
        { status: 400 }
      );
    }

    if (buffer.byteLength > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio recording is too large. Maximum allowed size is 8 MB." },
        { status: 413 }
      );
    }

    const result = await askOfferVoiceQuestion(offer.content, buffer, mimeType);
    const responsePayload: VoiceAskResponse = {
      transcript: result.transcript,
      status: result.status,
      language: result.language,
      answer: result.answer,
      cited_quote: result.cited_quote,
    };

    if (result.status === "gap") {
      const gap = await addGap(offer.id, result.transcript, result.language);
      responsePayload.gap_id = gap.id;
    }

    return NextResponse.json(responsePayload, { status: 200 });
  } catch (err) {
    if (err instanceof VoiceUnintelligibleError) {
      return NextResponse.json({ error: err.message }, { status: 422 });
    }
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
      "Error answering voice question:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to process voice question. Please try again." },
      { status: 500 }
    );
  }
}
