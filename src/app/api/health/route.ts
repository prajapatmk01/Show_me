import { NextResponse } from "next/server";
import { getStorageMode } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      ok: true,
      storage_mode: getStorageMode(),
      gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    },
    { status: 200 }
  );
}
