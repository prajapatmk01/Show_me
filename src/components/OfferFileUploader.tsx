"use client";

import { useRef, useState } from "react";
import {
  AlertCircle,
  FileUp,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react";
import type { ExtractOfferResponse } from "@/lib/types";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".doc", ".txt", ".md"] as const;
const ACCEPT_ATTR =
  ".pdf,.doc,.docx,.txt,.md,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown";

const FORMAT_CHIPS = ["PDF", "DOCX", "DOC", "TXT", "MD", "Max 10 MB"] as const;

interface OfferFileUploaderProps {
  disabled?: boolean;
  onExtracted: (result: ExtractOfferResponse) => void;
}

interface ApiErrorPayload {
  error?: string;
}

function hasAllowedExtension(filename: string): boolean {
  const lower = filename.toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function OfferFileUploader({
  disabled = false,
  onExtracted,
}: OfferFileUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingFileName, setUploadingFileName] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const isBusy = Boolean(uploadingFileName) || disabled;

  const processFile = async (file: File) => {
    setError(null);

    if (file.size === 0) {
      setError("This file appears to be empty. Please choose another file.");
      return;
    }

    if (!hasAllowedExtension(file.name)) {
      setError(
        "Unsupported file format. Please upload a PDF, DOCX, DOC, TXT, or MD document."
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      setError(
        `File is too large (${mb} MB). Maximum supported file size is 10 MB.`
      );
      return;
    }

    setUploadingFileName(file.name);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/offers/extract", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const errBody = (await res
          .json()
          .catch(() => ({}))) as ApiErrorPayload;
        throw new Error(
          errBody.error ||
            "Could not extract text from this file. Please try another format."
        );
      }

      const data = (await res.json()) as ExtractOfferResponse;
      onExtracted(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while reading your file."
      );
    } finally {
      setUploadingFileName(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isBusy) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (isBusy) {
      return;
    }
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleOpenPicker = () => {
    if (!isBusy) {
      fileInputRef.current?.click();
    }
  };

  const isPdfUploading = Boolean(
    uploadingFileName?.toLowerCase().endsWith(".pdf")
  );

  return (
    <div className="mt-5 space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_ATTR}
        disabled={isBusy}
        onChange={handleFileChange}
        className="sr-only"
        aria-label="Upload offer document"
      />

      <div
        role="button"
        tabIndex={isBusy ? -1 : 0}
        onClick={handleOpenPicker}
        onKeyDown={(event) => {
          if (!isBusy && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            handleOpenPicker();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-disabled={isBusy}
        className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center transition-all focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none sm:py-12 ${
          isBusy
            ? "cursor-wait border-[#D3E3FD] bg-[#F8F9FA]"
            : isDragging
              ? "cursor-copy border-[#1A73E8] bg-[#E8F0FE]/60"
              : "cursor-pointer border-[#DADCE0] bg-[#F8F9FA] hover:border-[#1A73E8]/60 hover:bg-[#F0F4F9]/60"
        }`}
      >
        {uploadingFileName ? (
          <div className="flex flex-col items-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#E8F0FE] text-[#0B57D0]">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
            </div>
            <p className="font-display mt-4 text-[15px] font-medium text-[#1F1F1F]">
              Reading {uploadingFileName}...
            </p>
            <p className="mt-1 text-xs text-[#5F6368]">
              {isPdfUploading
                ? "Extracting verbatim text and details with Gemini"
                : "Extracting verbatim text from your document"}
            </p>
          </div>
        ) : (
          <>
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-full transition-colors ${
                isDragging
                  ? "bg-[#D3E3FD] text-[#041E49]"
                  : "bg-[#E8F0FE] text-[#1A73E8]"
              }`}
            >
              {isDragging ? (
                <FileUp className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Upload className="h-5 w-5" aria-hidden="true" />
              )}
            </div>

            <p className="font-display mt-4 text-base font-medium text-[#1F1F1F]">
              {isDragging
                ? "Drop your offer file here"
                : "Drag and drop your offer document"}
            </p>
            <p className="mt-1 text-sm text-[#5F6368]">
              Fee letters, quotes, rate cards, or clinic packages
            </p>

            <span className="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0842A0]">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Choose File</span>
            </span>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
              {FORMAT_CHIPS.map((chip) => (
                <span
                  key={chip}
                  className="rounded-full border border-[#E3E3E3] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#5F6368]"
                >
                  {chip}
                </span>
              ))}
            </div>

            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#444746]">
              <Sparkles
                className="h-3.5 w-3.5 text-[#1A73E8]"
                aria-hidden="true"
              />
              <span>Digital &amp; scanned PDFs supported via Gemini</span>
            </p>
          </>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#F2B8B5] bg-[#FCE8E6] px-4 py-3 text-xs font-medium text-[#B3261E]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <p className="text-xs text-[#5F6368]">
        We&apos;ll extract your text into the editor so you can review and edit
        every line before creating a shareable link.
      </p>
    </div>
  );
}
