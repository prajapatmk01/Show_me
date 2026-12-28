import path from "path";
import mammoth from "mammoth";
import WordExtractor from "word-extractor";
import { extractPdfOffer, GeminiConfigError } from "./gemini";
import type { ExtractOfferResponse, ExtractSourceType } from "./types";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_EXTRACTED_CHARS = 50_000;
const MIN_NON_WHITESPACE_CHARS = 10;

const ALLOWED_EXTENSIONS = new Set<ExtractSourceType>([
  "pdf",
  "docx",
  "doc",
  "txt",
  "md",
]);

export class FileExtractError extends Error {
  readonly status: 400 | 413 | 422 | 503;

  constructor(status: 400 | 413 | 422 | 503, message: string) {
    super(message);
    this.name = "FileExtractError";
    this.status = status;
  }
}

function getSourceExtension(filename: string): ExtractSourceType | null {
  const ext = path.extname(filename).toLowerCase().replace(/^\./, "");
  if (ALLOWED_EXTENSIONS.has(ext as ExtractSourceType)) {
    return ext as ExtractSourceType;
  }
  return null;
}

function isPdfMagic(buf: Buffer): boolean {
  return (
    buf.length >= 5 &&
    buf[0] === 0x25 && // %
    buf[1] === 0x50 && // P
    buf[2] === 0x44 && // D
    buf[3] === 0x46 && // F
    buf[4] === 0x2d // -
  );
}

function isZipMagic(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    ((buf[2] === 0x03 && buf[3] === 0x04) ||
      (buf[2] === 0x05 && buf[3] === 0x06))
  );
}

function isOle2Magic(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
    buf[0] === 0xd0 &&
    buf[1] === 0xcf &&
    buf[2] === 0x11 &&
    buf[3] === 0xe0 &&
    buf[4] === 0xa1 &&
    buf[5] === 0xb1 &&
    buf[6] === 0x1a &&
    buf[7] === 0xe1
  );
}

function isRtfMagic(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString("ascii") === "{\\rtf";
}

function isLikelyBinaryText(buf: Buffer): boolean {
  if (isPdfMagic(buf) || isZipMagic(buf) || isOle2Magic(buf)) {
    return true;
  }
  // Reject common binary headers (PNG, JPEG, GIF, ELF, PE/MZ)
  if (
    buf.length >= 4 &&
    ((buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47) ||
      (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) ||
      (buf[0] === 0x47 &&
        buf[1] === 0x49 &&
        buf[2] === 0x46 &&
        buf[3] === 0x38) ||
      (buf[0] === 0x7f &&
        buf[1] === 0x45 &&
        buf[2] === 0x4c &&
        buf[3] === 0x46) ||
      (buf[0] === 0x4d && buf[1] === 0x5a))
  ) {
    return true;
  }

  // Reject NUL bytes in first 8 KB
  const checkLen = Math.min(buf.length, 8192);
  for (let i = 0; i < checkLen; i++) {
    if (buf[i] === 0x00) {
      return true;
    }
  }
  return false;
}

function inferTitleFromFilename(filename: string): string {
  const base = path.basename(filename, path.extname(filename));
  const cleaned = base.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return "";
  }
  return cleaned
    .split(" ")
    .map((word) => {
      if (!word) return "";
      if (word === word.toUpperCase() && word.length > 1) {
        return word;
      }
      return word[0].toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function inferTitleFromTextOrFilename(
  text: string,
  filename: string,
  checkMarkdownHeading: boolean
): string {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (checkMarkdownHeading && lines.length > 0) {
    const mdMatch = lines[0].match(/^#{1,3}\s+(.+)$/);
    if (mdMatch && mdMatch[1].trim().length >= 3) {
      return mdMatch[1].trim().slice(0, 120);
    }
  }

  const fromName = inferTitleFromFilename(filename);
  if (fromName) {
    return fromName.slice(0, 120);
  }

  if (lines.length > 0 && lines[0].length <= 90) {
    return lines[0];
  }

  return "";
}

function normalizeAndValidateContent(raw: string): {
  content: string;
  truncated: boolean;
  warning?: string;
} {
  const cleaned = raw
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();

  const nonWhitespaceCount = cleaned.replace(/\s+/g, "").length;
  if (nonWhitespaceCount < MIN_NON_WHITESPACE_CHARS) {
    throw new FileExtractError(
      422,
      "No readable text could be extracted from this file."
    );
  }

  if (cleaned.length > MAX_EXTRACTED_CHARS) {
    return {
      content: cleaned.slice(0, MAX_EXTRACTED_CHARS).trimEnd(),
      truncated: true,
      warning: `Document exceeded ${MAX_EXTRACTED_CHARS.toLocaleString("en-US")} characters and was truncated to fit the offer limit. Please review before creating a link.`,
    };
  }

  return {
    content: cleaned,
    truncated: false,
  };
}

async function extractDocxBuffer(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return result.value ?? "";
  } catch {
    throw new FileExtractError(
      422,
      "Could not read this .docx file. It may be password-protected or corrupted."
    );
  }
}

async function extractLegacyDocBuffer(buffer: Buffer): Promise<string> {
  try {
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    const parts = [
      doc.getHeaders({ includeFooters: false }),
      doc.getBody(),
      doc.getFootnotes(),
      doc.getEndnotes(),
    ]
      .map((part) => (typeof part === "string" ? part.trim() : ""))
      .filter((part) => part.length > 0);

    return parts.join("\n\n");
  } catch {
    throw new FileExtractError(
      422,
      "Could not read this legacy .doc file (it may be password-protected, corrupted, or RTF-formatted). Please save as .docx or .pdf and try again."
    );
  }
}

export async function extractOfferFromBuffer(
  buffer: Buffer,
  originalFilename: string
): Promise<ExtractOfferResponse> {
  const filename = path.basename(originalFilename || "upload").trim() || "upload";

  if (buffer.byteLength === 0) {
    throw new FileExtractError(400, "Uploaded file is empty.");
  }

  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new FileExtractError(
      413,
      "File is too large. Maximum allowed size is 10 MB."
    );
  }

  const ext = getSourceExtension(filename);
  if (!ext) {
    throw new FileExtractError(
      400,
      "Unsupported file type. Please upload a .pdf, .docx, .doc, .txt, or .md file."
    );
  }

  if (ext === "pdf") {
    if (!isPdfMagic(buffer)) {
      throw new FileExtractError(
        400,
        "Invalid PDF file. The uploaded file does not start with a valid PDF header."
      );
    }

    try {
      const extracted = await extractPdfOffer(buffer);
      const { content, truncated, warning } = normalizeAndValidateContent(
        extracted.content
      );

      return {
        business_name: extracted.business_name ?? "",
        title: extracted.title ?? inferTitleFromFilename(filename),
        content,
        source_filename: filename,
        source_type: "pdf",
        truncated,
        ...(warning ? { warning } : {}),
      };
    } catch (err) {
      if (err instanceof FileExtractError) {
        throw err;
      }
      if (err instanceof GeminiConfigError) {
        throw new FileExtractError(
          503,
          "AI service is not configured. Please set GEMINI_API_KEY on the server to extract PDF files."
        );
      }
      throw new FileExtractError(
        422,
        "Could not extract readable text from this PDF. It may be password-protected, corrupted, or blank."
      );
    }
  }

  if (ext === "docx") {
    let rawText: string;
    if (isZipMagic(buffer)) {
      rawText = await extractDocxBuffer(buffer);
    } else if (isOle2Magic(buffer)) {
      rawText = await extractLegacyDocBuffer(buffer);
    } else {
      throw new FileExtractError(
        400,
        "Invalid .docx file. The file contents do not match a valid Word document."
      );
    }

    const { content, truncated, warning } =
      normalizeAndValidateContent(rawText);

    return {
      business_name: "",
      title: inferTitleFromTextOrFilename(content, filename, false),
      content,
      source_filename: filename,
      source_type: "docx",
      truncated,
      ...(warning ? { warning } : {}),
    };
  }

  if (ext === "doc") {
    let rawText: string;
    if (isOle2Magic(buffer)) {
      rawText = await extractLegacyDocBuffer(buffer);
    } else if (isZipMagic(buffer)) {
      rawText = await extractDocxBuffer(buffer);
    } else if (isRtfMagic(buffer)) {
      throw new FileExtractError(
        422,
        "This .doc file is in RTF format, which cannot be parsed directly. Please re-save it as .docx or .pdf and try again."
      );
    } else {
      throw new FileExtractError(
        400,
        "Invalid .doc file. The file contents do not match a valid Word document."
      );
    }

    const { content, truncated, warning } =
      normalizeAndValidateContent(rawText);

    return {
      business_name: "",
      title: inferTitleFromTextOrFilename(content, filename, false),
      content,
      source_filename: filename,
      source_type: "doc",
      truncated,
      ...(warning ? { warning } : {}),
    };
  }

  // .txt or .md
  if (isLikelyBinaryText(buffer)) {
    throw new FileExtractError(
      400,
      "Invalid text file. The uploaded file appears to contain binary data."
    );
  }

  const decoded = new TextDecoder("utf-8", { fatal: false }).decode(buffer);
  const { content, truncated, warning } = normalizeAndValidateContent(decoded);

  return {
    business_name: "",
    title: inferTitleFromTextOrFilename(content, filename, true),
    content,
    source_filename: filename,
    source_type: ext,
    truncated,
    ...(warning ? { warning } : {}),
  };
}
