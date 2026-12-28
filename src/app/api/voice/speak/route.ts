import { NextResponse } from "next/server";
import { GeminiConfigError, synthesizeSpeechWav } from "@/lib/gemini";
import type { VoiceSpeakRequest } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_SPEAK_TEXT_LENGTH = 1_500;

export async function POST(request: Request) {
  let body: Partial<VoiceSpeakRequest>;
  try {
    const parsed = (await request.json()) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object." },
        { status: 400 }
      );
    }
    body = parsed as Partial<VoiceSpeakRequest>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  if (typeof body.text !== "string") {
    return NextResponse.json(
      { error: "'text' is required and must be a string." },
      { status: 400 }
    );
  }

  const trimmedText = body.text.trim();
  if (trimmedText.length < 1 || trimmedText.length > MAX_SPEAK_TEXT_LENGTH) {
    return NextResponse.json(
      {
        error: `'text' must be between 1 and ${MAX_SPEAK_TEXT_LENGTH} characters.`,
      },
      { status: 400 }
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

  try {
    const { buffer, mimeType } = await synthesizeSpeechWav(trimmedText);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "no-store",
      },
    });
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
      "Voice synthesis failed:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Voice synthesis unavailable." },
      { status: 502 }
    );
  }
}
