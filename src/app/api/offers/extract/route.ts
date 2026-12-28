import { NextResponse } from "next/server";
import {
  extractOfferFromBuffer,
  FileExtractError,
  MAX_UPLOAD_BYTES,
} from "@/lib/extract";
import { GeminiConfigError } from "@/lib/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Request must be valid multipart/form-data." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "Missing 'file' field in multipart form data." },
      { status: 400 }
    );
  }

  if (fileEntry.size === 0) {
    return NextResponse.json(
      { error: "Uploaded file is empty." },
      { status: 400 }
    );
  }

  if (fileEntry.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "File is too large. Maximum allowed size is 10 MB." },
      { status: 413 }
    );
  }

  try {
    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.byteLength === 0) {
      return NextResponse.json(
        { error: "Uploaded file is empty." },
        { status: 400 }
      );
    }

    if (buffer.byteLength > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File is too large. Maximum allowed size is 10 MB." },
        { status: 413 }
      );
    }

    const extracted = await extractOfferFromBuffer(buffer, fileEntry.name);
    return NextResponse.json(extracted, { status: 200 });
  } catch (err) {
    if (err instanceof FileExtractError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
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
      "Error extracting offer file:",
      err instanceof Error ? err.message : "Unknown error"
    );
    return NextResponse.json(
      { error: "Failed to extract text from the uploaded file." },
      { status: 500 }
    );
  }
}
