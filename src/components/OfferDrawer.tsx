"use client";

import { useEffect, useMemo, useRef } from "react";
import { BookOpenCheck, FileText, X } from "lucide-react";
import { useLocale } from "@/lib/i18n";

interface OfferDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  businessName: string;
  offerTitle: string;
  content: string;
  highlightedQuote?: string | null;
}

interface QuoteMatch {
  start: number;
  end: number;
}

function stripOuterQuotes(text: string): string {
  return text
    .trim()
    .replace(/^["'“”‘’`]+/, "")
    .replace(/["'“”‘’`]+$/, "")
    .trim();
}

function findWhitespaceNormalizedMatch(
  content: string,
  quote: string
): QuoteMatch | null {
  const normalizedChars: string[] = [];
  const indexMap: number[] = [];
  let inWhitespace = false;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    if (/\s/.test(ch)) {
      if (!inWhitespace && normalizedChars.length > 0) {
        normalizedChars.push(" ");
        indexMap.push(i);
        inWhitespace = true;
      }
    } else {
      normalizedChars.push(ch.toLowerCase());
      indexMap.push(i);
      inWhitespace = false;
    }
  }

  const normalizedContent = normalizedChars.join("");
  const normalizedQuote = quote.trim().replace(/\s+/g, " ").toLowerCase();

  if (!normalizedQuote) {
    return null;
  }

  const matchStart = normalizedContent.indexOf(normalizedQuote);
  if (matchStart === -1) {
    return null;
  }

  const start = indexMap[matchStart];
  const lastNormIdx = matchStart + normalizedQuote.length - 1;
  const end = (indexMap[lastNormIdx] ?? start) + 1;

  if (start === undefined || end <= start) {
    return null;
  }

  return { start, end };
}

function locateQuoteInOffer(
  content: string,
  rawQuote?: string | null
): QuoteMatch | null {
  if (!rawQuote || !content) {
    return null;
  }

  const candidates = [rawQuote.trim(), stripOuterQuotes(rawQuote)].filter(
    (value, idx, arr) => value.length > 0 && arr.indexOf(value) === idx
  );

  for (const candidate of candidates) {
    const exactIdx = content.indexOf(candidate);
    if (exactIdx !== -1) {
      return { start: exactIdx, end: exactIdx + candidate.length };
    }

    const lowerIdx = content.toLowerCase().indexOf(candidate.toLowerCase());
    if (lowerIdx !== -1) {
      return { start: lowerIdx, end: lowerIdx + candidate.length };
    }

    const normalized = findWhitespaceNormalizedMatch(content, candidate);
    if (normalized) {
      return normalized;
    }
  }

  return null;
}

export function OfferDrawer({
  isOpen,
  onClose,
  businessName,
  offerTitle,
  content,
  highlightedQuote,
}: OfferDrawerProps) {
  const markRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const { t } = useLocale();

  const quoteMatch = useMemo(
    () => locateQuoteInOffer(content, highlightedQuote),
    [content, highlightedQuote]
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    if (quoteMatch && markRef.current) {
      const timer = window.setTimeout(() => {
        markRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 120);
      return () => window.clearTimeout(timer);
    }

    closeButtonRef.current?.focus();
    return undefined;
  }, [isOpen, quoteMatch, highlightedQuote]);

  if (!isOpen) {
    return null;
  }

  const handleJumpToQuote = () => {
    markRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-drawer-title"
    >
      <div
        className="animate-backdrop-in fixed inset-0 bg-[#0B1B3B]/45 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-drawer-in relative z-10 flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_12px_36px_rgba(11,27,59,0.28)] sm:h-full sm:max-h-none sm:max-w-xl sm:rounded-none sm:border-l sm:border-[#DCE3F0]">
        <div className="mx-auto mt-3 h-1 w-8 rounded-full bg-[#C4C7C5] sm:hidden" />

        {/* Clean Docs-Style Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#DCE3F0] bg-gradient-to-r from-[#F4F8FF] to-white px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[#1A73E8]">
              <FileText className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p dir="auto" className="truncate text-xs font-medium text-[#5F6368]">
                {businessName}
              </p>
              <h2
                id="offer-drawer-title"
                dir="auto"
                className="font-display mt-0.5 text-base font-medium text-[#1F1F1F] sm:text-lg"
              >
                {offerTitle}
              </h2>
            </div>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#E8F0FE] hover:text-[#1F1F1F] focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
            aria-label="Close full offer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Cited-line banner */}
        {highlightedQuote && (
          <div className="flex items-center justify-between gap-3 border-b border-[#D3E3FD] bg-[#E8F0FE] px-5 py-2.5 text-xs text-[#0B57D0] sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <BookOpenCheck
                className="h-4 w-4 shrink-0 text-[#0B57D0]"
                aria-hidden="true"
              />
              <span className="truncate font-medium">
                {quoteMatch
                  ? "Highlighted exact cited line in the offer"
                  : "Viewing full offer text"}
              </span>
            </div>
            {quoteMatch && (
              <button
                type="button"
                onClick={handleJumpToQuote}
                className="shrink-0 rounded-full border border-[#D3E3FD] bg-white px-3 py-1 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#D3E3FD]/45"
              >
                Jump to quote
              </button>
            )}
          </div>
        )}

        {/* Google Docs Outer Canvas (#EEF2FA) framing Inner Document Page */}
        <div className="flex-1 overflow-y-auto bg-[#EEF2FA] px-4 py-4 sm:px-6 sm:py-6">
          <div className="rounded-2xl border border-[#DCE3F0] bg-white p-5 shadow-[0_4px_16px_-6px_rgba(15,23,42,0.08)] sm:p-7">
            <div className="mb-4 flex items-center justify-between border-b border-[#E5EAF3] pb-3">
              <span className="text-xs font-medium text-[#5F6368]">
                Source Document
              </span>
              <span className="rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-medium text-[#0B57D0]">
                Verified original text
              </span>
            </div>

            <div
              dir="auto"
              className="whitespace-pre-wrap text-[14px] leading-[1.7] text-[#1F1F1F] sm:text-[15px]"
            >
              {quoteMatch ? (
                <>
                  {content.slice(0, quoteMatch.start)}
                  <mark ref={markRef} className="offer-highlight">
                    {content.slice(quoteMatch.start, quoteMatch.end)}
                  </mark>
                  {content.slice(quoteMatch.end)}
                </>
              ) : (
                content
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-[#DCE3F0] bg-white px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#EAF0FA] px-5 text-sm font-medium text-[#041E49] transition-colors hover:bg-[#D3E3FD] focus:ring-2 focus:ring-[#1A73E8] focus:outline-none sm:w-auto"
          >
            {t.backToQa}
          </button>
        </div>
      </div>
    </div>
  );
}
