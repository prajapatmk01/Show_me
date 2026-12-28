import { GoogleGenAI, Type, type Schema } from "@google/genai";
import type {
  AskResponse,
  DraftOfferRequest,
  DraftOfferResponse,
  OfferCategory,
  VoiceAskResponse,
} from "./types";

const MODEL_NAME =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export class VoiceUnintelligibleError extends Error {
  constructor(
    message = "Could not hear a clear question. Please try speaking again."
  ) {
    super(message);
    this.name = "VoiceUnintelligibleError";
  }
}

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    status: {
      type: Type.STRING,
      enum: ["answered", "gap"],
    },
    language: {
      type: Type.STRING,
    },
    answer: {
      type: Type.STRING,
    },
    cited_quote: {
      type: Type.STRING,
      nullable: true,
    },
  },
  required: ["status", "language", "answer", "cited_quote"],
};

function buildSystemInstruction(offerContent: string): string {
  return `You are Show Me, an honest assistant that answers questions strictly using the provided OFFER TEXT.

RULES:
1. You may ONLY use facts explicitly stated in the OFFER TEXT. Never use outside knowledge, assumptions, inferences, or general policies (for example, never assume standard VAT, GST, sales tax, service fees, refund rights, or transfer policies unless explicitly written in the OFFER TEXT).
2. Detect the exact language and script of the user's question across any of 100+ world languages (e.g., English, Spanish, French, German, Arabic, Portuguese, Mandarin, Japanese, Korean, Hindi, Telugu, Kannada, Marathi, Hinglish, etc., in Latin, Arabic, Hebrew, Cyrillic, CJK, Hangul, Devanagari, Telugu, Kannada, or any other script) and write your \`answer\` in that exact same language and script.
3. If the OFFER TEXT explicitly answers the question:
   - Set \`status\` to "answered".
   - Write a clear, concise \`answer\` in the user's exact language and script.
   - Set \`cited_quote\` to the EXACT, verbatim, untranslated substring (sentence or line) copied directly from the OFFER TEXT that proves the answer. Do NOT translate, paraphrase, or alter \`cited_quote\` in any way.
4. If the OFFER TEXT is silent, ambiguous, or does not explicitly contain the answer:
   - Set \`status\` to "gap".
   - Write a polite, honest \`answer\` in the user's exact language and script explaining that the offer does not mention this detail and the question has been shared with the business so they can clarify.
   - Set \`cited_quote\` to null.

OFFER TEXT:
"""
${offerContent}
"""`;
}

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  const pairs: Array<[string, string]> = [
    ['"', '"'],
    ["'", "'"],
    ["“", "”"],
    ["‘", "’"],
  ];
  for (const [open, close] of pairs) {
    if (
      trimmed.length >= 2 &&
      trimmed.startsWith(open) &&
      trimmed.endsWith(close)
    ) {
      return trimmed.slice(open.length, trimmed.length - close.length).trim();
    }
  }
  return trimmed;
}

function normalizeWithIndexMap(text: string): {
  normalized: string;
  origStarts: number[];
  origEnds: number[];
} {
  let normalized = "";
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  let i = 0;
  const len = text.length;

  // Skip leading whitespace
  while (i < len && /\s/.test(text[i])) {
    i++;
  }

  while (i < len) {
    if (/\s/.test(text[i])) {
      const wsStart = i;
      while (i < len && /\s/.test(text[i])) {
        i++;
      }
      if (i < len) {
        normalized += " ";
        origStarts.push(wsStart);
        origEnds.push(i);
      }
    } else {
      normalized += text[i];
      origStarts.push(i);
      origEnds.push(i + 1);
      i++;
    }
  }

  return { normalized, origStarts, origEnds };
}

function tokenize(text: string): string[] {
  const matches = text.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  if (!matches) {
    return [];
  }
  return matches.filter((t) => t.length >= 2 || /\d/.test(t));
}

function splitOfferSegments(offerContent: string): string[] {
  const segments: string[] = [];
  const lines = offerContent.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    segments.push(line);

    const sentences = line.split(/(?<=[.!?])\s+/);
    if (sentences.length > 1) {
      for (const sentence of sentences) {
        const cleaned = sentence.trim();
        if (cleaned) {
          segments.push(cleaned);
        }
      }
    }
  }

  return segments;
}

export function verifyVerbatimQuote(
  offerContent: string,
  citedQuote: string | null | undefined
): string | null {
  if (!citedQuote || typeof citedQuote !== "string") {
    return null;
  }

  const trimmed = citedQuote.trim();
  if (!trimmed) {
    return null;
  }

  const unquoted = stripWrappingQuotes(trimmed);
  const candidates = unquoted !== trimmed ? [trimmed, unquoted] : [trimmed];

  // 1. Exact substring match
  for (const candidate of candidates) {
    if (candidate && offerContent.includes(candidate)) {
      return candidate;
    }
  }

  // 2. Case-insensitive exact substring match -> slice original verbatim text
  const lowerOffer = offerContent.toLowerCase();
  for (const candidate of candidates) {
    if (!candidate) continue;
    const idx = lowerOffer.indexOf(candidate.toLowerCase());
    if (idx !== -1) {
      return offerContent.slice(idx, idx + candidate.length);
    }
  }

  // 3. Whitespace-normalized match -> map back to exact original substring
  const { normalized, origStarts, origEnds } =
    normalizeWithIndexMap(offerContent);
  const lowerNormalized = normalized.toLowerCase();

  for (const candidate of candidates) {
    const normCandidate = candidate.replace(/\s+/g, " ").trim().toLowerCase();
    if (!normCandidate) continue;
    const normIdx = lowerNormalized.indexOf(normCandidate);
    if (normIdx !== -1) {
      const endNormIdx = normIdx + normCandidate.length - 1;
      const origStart = origStarts[normIdx];
      const origEnd = origEnds[endNormIdx];
      if (origStart !== undefined && origEnd !== undefined) {
        return offerContent.slice(origStart, origEnd).trim();
      }
    }
  }

  // 4. Strong token-overlap sentence/line fallback
  const targetCandidate = unquoted || trimmed;
  const candidateTokens = new Set(tokenize(targetCandidate));
  if (candidateTokens.size > 0) {
    const segments = splitOfferSegments(offerContent);
    let bestSegment: string | null = null;
    let bestScore = 0;

    for (const segment of segments) {
      const segTokens = new Set(tokenize(segment));
      if (segTokens.size === 0) continue;

      let overlap = 0;
      for (const token of candidateTokens) {
        if (segTokens.has(token)) {
          overlap++;
        }
      }

      const recall = overlap / candidateTokens.size;
      const precision = overlap / segTokens.size;
      const f1 =
        recall + precision > 0
          ? (2 * recall * precision) / (recall + precision)
          : 0;

      const strongEnough =
        (candidateTokens.size <= 2 && recall === 1 && overlap >= 1) ||
        (overlap >= 2 && recall >= 0.65);

      if (strongEnough && f1 > bestScore) {
        bestScore = f1;
        bestSegment = segment;
      }
    }

    if (bestSegment) {
      return bestSegment;
    }
  }

  // 5. Safe fallback without crashing
  return targetCandidate;
}

function parseGeminiJson<T>(rawText: string): T {
  let cleaned = rawText.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return JSON.parse(cleaned) as T;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      "GEMINI_API_KEY is not configured on the server."
    );
  }
  return new GoogleGenAI({ apiKey });
}

export async function askOfferQuestion(
  offerContent: string,
  question: string
): Promise<AskResponse> {
  const ai = getGeminiClient();
  const systemInstruction = buildSystemInstruction(offerContent);

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: question.trim(),
    config: {
      systemInstruction,
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  });

  const rawText = response.text;
  if (!rawText || !rawText.trim()) {
    throw new Error("Empty response returned by Gemini.");
  }

  let parsed: Partial<AskResponse>;
  try {
    parsed = parseGeminiJson<Partial<AskResponse>>(rawText);
  } catch {
    throw new Error("Failed to parse structured JSON response from Gemini.");
  }

  const status: "answered" | "gap" =
    parsed.status === "answered" ? "answered" : "gap";
  const language =
    typeof parsed.language === "string" && parsed.language.trim().length > 0
      ? parsed.language.trim()
      : "English";
  const answer =
    typeof parsed.answer === "string" && parsed.answer.trim().length > 0
      ? parsed.answer.trim()
      : status === "gap"
        ? "This offer does not mention this detail. Your question has been shared with the business."
        : "Please refer to the cited line from the offer.";

  const citedQuote =
    status === "answered"
      ? verifyVerbatimQuote(offerContent, parsed.cited_quote)
      : null;

  return {
    status,
    language,
    answer,
    cited_quote: citedQuote,
  };
}

export interface PdfExtractResult {
  business_name: string | null;
  title: string | null;
  content: string;
}

const EXTRACT_PDF_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    business_name: {
      type: Type.STRING,
      nullable: true,
    },
    title: {
      type: Type.STRING,
      nullable: true,
    },
    content: {
      type: Type.STRING,
    },
  },
  required: ["business_name", "title", "content"],
};

const EXTRACT_PDF_PROMPT = `Extract ALL visible text verbatim from the attached PDF document (including digital text, tables, headers, footers, and scanned pages).

RULES:
1. Preserve EVERY exact number, currency symbol or code ($, €, £, ₹, ¥, AED, USD, EUR, GBP, INR, etc.), date, percentage, VAT/GST/sales tax/service fee wording, fee amount, schedule, and refund/cancellation clause verbatim.
2. Preserve headings and render tables as clean, readable plain-text lines without dropping any values.
3. Preserve the original language and script across any world language (Latin, Arabic, Hebrew, Cyrillic, CJK, Hangul, Devanagari, Telugu, Kannada, etc.). Do NOT translate, summarize, paraphrase, omit clauses, or invent text.
4. Set \`business_name\` ONLY if a business/organization name is explicitly printed in the document; otherwise set \`business_name\` to null.
5. Set \`title\` ONLY if a document or offer title is explicitly printed in the document; otherwise set \`title\` to null.
6. Set \`content\` to the complete verbatim extracted text of the document (or an empty string if no readable text exists).`;

export async function extractPdfOffer(
  buffer: Buffer
): Promise<PdfExtractResult> {
  const ai = getGeminiClient();

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: [
      {
        inlineData: {
          mimeType: "application/pdf",
          data: buffer.toString("base64"),
        },
      },
      {
        text: EXTRACT_PDF_PROMPT,
      },
    ],
    config: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: EXTRACT_PDF_SCHEMA,
    },
  });

  const rawText = response.text;
  if (!rawText || !rawText.trim()) {
    throw new Error("Empty response returned while extracting PDF.");
  }

  let parsed: Partial<PdfExtractResult>;
  try {
    parsed = parseGeminiJson<Partial<PdfExtractResult>>(rawText);
  } catch {
    throw new Error("Failed to parse PDF extraction JSON response from Gemini.");
  }

  return {
    business_name:
      typeof parsed.business_name === "string" &&
      parsed.business_name.trim().length > 0
        ? parsed.business_name.trim()
        : null,
    title:
      typeof parsed.title === "string" && parsed.title.trim().length > 0
        ? parsed.title.trim()
        : null,
    content: typeof parsed.content === "string" ? parsed.content : "",
  };
}

const DRAFT_OFFER_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    business_name: {
      type: Type.STRING,
    },
    title: {
      type: Type.STRING,
    },
    content: {
      type: Type.STRING,
    },
  },
  required: ["business_name", "title", "content"],
};

const CATEGORY_LABELS: Record<OfferCategory, string> = {
  coaching_education: "Coaching / Education",
  clinic_healthcare: "Clinic / Healthcare",
  freelance_services: "Freelance / Services",
  local_business: "Local Business / Quote",
  custom: "Custom Offer",
};

const DRAFT_SYSTEM_INSTRUCTION = `You are Show Me, an honest offer-drafting assistant for businesses worldwide.
Your job is to format the user's supplied notes into a clean, clear, customer-ready offer document.

STRICT ANTI-HALLUCINATION RULES:
1. ONLY organize, structure, and format facts explicitly supplied in the user's JSON input.
2. NEVER invent, estimate, or assume any prices, currency amounts, discounts, VAT/GST/sales tax percentages, service fees, installment plans, refund/cancellation percentages, dates, timings, warranties, contact details, or seat/transfer policies.
3. If an optional field is absent or blank, OMIT that section completely. NEVER insert placeholders like "[Insert VAT/GST%]", "[TBD]", or boilerplate like "Standard refund terms apply" or "Terms and conditions apply". Leaving unstated policies out ensures customer questions about missing details are honestly captured.
4. Preserve exact numbers, currency symbols or codes ($, €, £, ₹, ¥, AED, USD, EUR, GBP, INR, etc.), dates, and the user's language and script.
5. Format \`content\` as clean plain text with clear section headers (e.g., OVERVIEW, PRICING & TAXES, SCHEDULE, REFUND POLICY) and "- " bullet points where each bullet states a self-contained fact so individual lines can be quoted verbatim. Do NOT use markdown bold (**), markdown heading hashes (#), or HTML tags.
6. Keep \`business_name\` matching the user's input. If \`offer_title\` is supplied, use it cleanly; otherwise create a concise descriptive title based strictly on the provided facts.`;

const MAX_DRAFT_CONTENT_LENGTH = 50_000;

export async function draftOfferDocument(
  input: DraftOfferRequest
): Promise<DraftOfferResponse> {
  const ai = getGeminiClient();

  const cleanInput: Record<string, string> = {
    category: CATEGORY_LABELS[input.category] ?? "Custom Offer",
    business_name: input.business_name.trim(),
    summary: input.summary.trim(),
  };

  if (input.offer_title?.trim()) {
    cleanInput.offer_title = input.offer_title.trim();
  }
  if (input.pricing_and_taxes?.trim()) {
    cleanInput.pricing_and_taxes = input.pricing_and_taxes.trim();
  }
  if (input.schedule_or_validity?.trim()) {
    cleanInput.schedule_or_validity = input.schedule_or_validity.trim();
  }
  if (input.refund_or_cancellation?.trim()) {
    cleanInput.refund_or_cancellation = input.refund_or_cancellation.trim();
  }
  if (input.additional_terms?.trim()) {
    cleanInput.additional_terms = input.additional_terms.trim();
  }

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Draft a structured plain-text offer document strictly from this JSON input:\n${JSON.stringify(cleanInput, null, 2)}`,
    config: {
      systemInstruction: DRAFT_SYSTEM_INSTRUCTION,
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: DRAFT_OFFER_SCHEMA,
    },
  });

  const rawText = response.text;
  if (!rawText || !rawText.trim()) {
    throw new Error("Empty response returned while drafting offer.");
  }

  let parsed: Partial<DraftOfferResponse>;
  try {
    parsed = parseGeminiJson<Partial<DraftOfferResponse>>(rawText);
  } catch {
    throw new Error("Failed to parse offer draft JSON response from Gemini.");
  }

  const businessName =
    typeof parsed.business_name === "string" &&
    parsed.business_name.trim().length > 0
      ? parsed.business_name.trim()
      : input.business_name.trim();

  const title =
    typeof parsed.title === "string" && parsed.title.trim().length > 0
      ? parsed.title.trim()
      : input.offer_title?.trim() || `${businessName} Offer`;

  const rawContent =
    typeof parsed.content === "string" ? parsed.content.trim() : "";
  if (!rawContent) {
    throw new Error("Gemini returned an empty offer draft.");
  }

  const content =
    rawContent.length > MAX_DRAFT_CONTENT_LENGTH
      ? rawContent.slice(0, MAX_DRAFT_CONTENT_LENGTH).trimEnd()
      : rawContent;

  return {
    business_name: businessName,
    title,
    content,
  };
}

const VOICE_ASK_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    transcript: {
      type: Type.STRING,
    },
    status: {
      type: Type.STRING,
      enum: ["answered", "gap", "unintelligible"],
    },
    language: {
      type: Type.STRING,
    },
    answer: {
      type: Type.STRING,
    },
    cited_quote: {
      type: Type.STRING,
      nullable: true,
    },
  },
  required: ["transcript", "status", "language", "answer", "cited_quote"],
};

interface RawVoiceAskPayload {
  transcript?: string;
  status?: "answered" | "gap" | "unintelligible";
  language?: string;
  answer?: string;
  cited_quote?: string | null;
}

function buildVoiceSystemInstruction(offerContent: string): string {
  return `${buildSystemInstruction(offerContent)}

ADDITIONAL VOICE TRANSCRIPTION RULES:
5. First, transcribe the user's spoken question verbatim into \`transcript\` in its exact spoken language and native script across any world language (e.g., Latin for English/Spanish/French/German/Portuguese/Hinglish, Arabic script for Arabic/Urdu, Hebrew script for Hebrew, Cyrillic for Russian, CJK/Hangul for Mandarin/Japanese/Korean, Devanagari for Hindi/Marathi, Telugu script for Telugu, Kannada script for Kannada, etc.).
6. If the audio is silent, contains only background noise/static, or has no clear intelligible question:
   - Set \`status\` to "unintelligible".
   - Set \`transcript\` to "".
   - Set \`language\` to "Unknown".
   - Set \`answer\` to "".
   - Set \`cited_quote\` to null.
7. Otherwise, answer the transcribed question strictly following RULES 1–4 above.`;
}

function isSilentWav(audioBuffer: Buffer): boolean {
  if (
    audioBuffer.byteLength <= 44 ||
    audioBuffer.subarray(0, 4).toString("ascii") !== "RIFF" ||
    audioBuffer.subarray(8, 12).toString("ascii") !== "WAVE"
  ) {
    return false;
  }
  // Check peak 16-bit PCM amplitude across sampled audio payload
  let maxAmp = 0;
  for (let i = 44; i + 1 < audioBuffer.byteLength; i += 8) {
    const sample = Math.abs(audioBuffer.readInt16LE(i));
    if (sample > maxAmp) {
      maxAmp = sample;
      if (maxAmp >= 64) return false;
    }
  }
  return true;
}

export async function askOfferVoiceQuestion(
  offerContent: string,
  audioBuffer: Buffer,
  mimeType: string
): Promise<VoiceAskResponse> {
  if (mimeType === "audio/wav" && isSilentWav(audioBuffer)) {
    throw new VoiceUnintelligibleError();
  }

  const ai = getGeminiClient();
  const systemInstruction = buildVoiceSystemInstruction(offerContent);

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: [
      {
        inlineData: {
          mimeType,
          data: audioBuffer.toString("base64"),
        },
      },
      {
        text: "Transcribe the spoken question in its exact language/script and answer strictly using the OFFER TEXT.",
      },
    ],
    config: {
      systemInstruction,
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: VOICE_ASK_SCHEMA,
    },
  });

  const rawText = response.text;
  if (!rawText || !rawText.trim()) {
    throw new Error("Empty response returned by Gemini for voice question.");
  }

  let parsed: RawVoiceAskPayload;
  try {
    parsed = parseGeminiJson<RawVoiceAskPayload>(rawText);
  } catch {
    throw new Error("Failed to parse structured JSON response from Gemini.");
  }

  const transcript =
    typeof parsed.transcript === "string" ? parsed.transcript.trim() : "";

  if (
    parsed.status === "unintelligible" ||
    transcript.length === 0 ||
    /^[\[\(]?\s*(silence|silent|no speech|inaudible|background noise|music|none)\s*[\]\)]?\.?$/i.test(
      transcript
    )
  ) {
    throw new VoiceUnintelligibleError();
  }

  const status: "answered" | "gap" =
    parsed.status === "answered" ? "answered" : "gap";
  const language =
    typeof parsed.language === "string" && parsed.language.trim().length > 0
      ? parsed.language.trim()
      : "English";
  const answer =
    typeof parsed.answer === "string" && parsed.answer.trim().length > 0
      ? parsed.answer.trim()
      : status === "gap"
        ? "This offer does not mention this detail. Your question has been shared with the business."
        : "Please refer to the cited line from the offer.";

  const citedQuote =
    status === "answered"
      ? verifyVerbatimQuote(offerContent, parsed.cited_quote)
      : null;

  return {
    transcript,
    status,
    language,
    answer,
    cited_quote: citedQuote,
  };
}

export function pcmToWavBuffer(
  pcmBuffer: Buffer,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  const dataSize = pcmBuffer.byteLength;

  const header = Buffer.alloc(44);
  header.write("RIFF", 0, 4, "ascii");
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8, 4, "ascii");
  header.write("fmt ", 12, 4, "ascii");
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // AudioFormat 1 = PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, 4, "ascii");
  header.writeUInt32LE(dataSize, 40);

  return Buffer.concat([header, pcmBuffer]);
}

const DEFAULT_TTS_MODEL = "gemini-2.5-flash-preview-tts";
const FALLBACK_TTS_MODEL = "gemini-2.5-pro-preview-tts";

export async function synthesizeSpeechWav(
  text: string
): Promise<{ buffer: Buffer; mimeType: string }> {
  const ai = getGeminiClient();
  const trimmedText = text.trim();
  const primaryModel =
    process.env.GEMINI_TTS_MODEL?.trim() || DEFAULT_TTS_MODEL;
  const modelsToTry =
    primaryModel === FALLBACK_TTS_MODEL
      ? [primaryModel]
      : [primaryModel, FALLBACK_TTS_MODEL];

  let lastError: unknown;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: trimmedText,
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: "Kore",
              },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      const audioPart = parts.find(
        (part) =>
          part.inlineData &&
          typeof part.inlineData.data === "string" &&
          part.inlineData.data.length > 0
      );

      if (!audioPart?.inlineData?.data) {
        throw new Error(`No audio data returned by TTS model ${model}.`);
      }

      const rawBuffer = Buffer.from(audioPart.inlineData.data, "base64");
      if (rawBuffer.byteLength === 0) {
        throw new Error(`Empty audio buffer returned by TTS model ${model}.`);
      }

      const rawMime = (
        audioPart.inlineData.mimeType || "audio/L16;codec=pcm;rate=24000"
      ).toLowerCase();

      if (rawMime.startsWith("audio/wav") || rawMime.startsWith("audio/x-wav")) {
        return { buffer: rawBuffer, mimeType: "audio/wav" };
      }

      if (rawMime.startsWith("audio/mpeg") || rawMime.startsWith("audio/mp3")) {
        return { buffer: rawBuffer, mimeType: "audio/mpeg" };
      }

      const rateMatch = rawMime.match(/rate=(\d+)/);
      const parsedRate = rateMatch ? Number.parseInt(rateMatch[1], 10) : 24000;
      const sampleRate =
        Number.isFinite(parsedRate) && parsedRate >= 8000 && parsedRate <= 96000
          ? parsedRate
          : 24000;

      return {
        buffer: pcmToWavBuffer(rawBuffer, sampleRate, 1, 16),
        mimeType: "audio/wav",
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Voice synthesis failed.");
}
