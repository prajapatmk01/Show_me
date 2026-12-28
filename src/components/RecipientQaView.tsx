"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  FileSearch,
  FileText,
  Globe,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { OfferDrawer } from "@/components/OfferDrawer";
import { OfferFollowUpCard } from "@/components/OfferFollowUpCard";
import { DEMO_QUESTIONS } from "@/lib/demo-offer";
import type {
  AskResponse,
  CustomerResponse,
  Offer,
  OfferWithGaps,
} from "@/lib/types";

interface RecipientQaViewProps {
  offerId: string;
}

interface ConversationTurn {
  id: string;
  question: string;
  response?: AskResponse;
  error?: string;
}

interface ApiErrorPayload {
  error?: string;
}

function getReceiptStorageKey(offerId: string): string {
  return `show_me_customer_response_${offerId}`;
}

export function RecipientQaView({ offerId }: RecipientQaViewProps) {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [loadState, setLoadState] = useState<
    "loading" | "ready" | "not_found" | "error"
  >("loading");
  const [loadError, setLoadError] = useState<string | null>(null);

  const [questionInput, setQuestionInput] = useState("");
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [isAsking, setIsAsking] = useState(false);

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [highlightedQuote, setHighlightedQuote] = useState<string | null>(null);

  const [isFollowUpOpen, setIsFollowUpOpen] = useState(false);
  const [savedResponse, setSavedResponse] = useState<CustomerResponse | null>(
    null
  );

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const loadOffer = useCallback(async () => {
    setLoadState("loading");
    setLoadError(null);

    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(offerId)}`, {
        cache: "no-store",
      });

      if (res.status === 404) {
        setOffer(null);
        setLoadState("not_found");
        return;
      }

      if (!res.ok) {
        throw new Error("Could not load this offer right now.");
      }

      const data = (await res.json()) as OfferWithGaps;
      setOffer(data.offer);
      setLoadState("ready");
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load offer."
      );
      setLoadState("error");
    }
  }, [offerId]);

  useEffect(() => {
    void loadOffer();
  }, [loadOffer]);

  // Restore persisted customer confirmation receipt for this offer
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(getReceiptStorageKey(offerId));
      if (saved) {
        const parsed = JSON.parse(saved) as CustomerResponse;
        if (parsed && parsed.reference_code && parsed.offer_id === offerId) {
          setSavedResponse(parsed);
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, [offerId]);

  useEffect(() => {
    if (turns.length > 0 || isAsking) {
      feedEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [turns, isAsking]);

  const handleResponseSaved = (response: CustomerResponse | null) => {
    setSavedResponse(response);
    try {
      if (response) {
        window.localStorage.setItem(
          getReceiptStorageKey(offerId),
          JSON.stringify(response)
        );
      } else {
        window.localStorage.removeItem(getReceiptStorageKey(offerId));
      }
    } catch {
      // Ignore storage write errors
    }
  };

  const askQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isAsking || !offer) {
      return;
    }

    const turnId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setTurns((prev) => [...prev, { id: turnId, question: trimmed }]);
    setQuestionInput("");
    setIsAsking(true);

    try {
      const res = await fetch(
        `/api/offers/${encodeURIComponent(offer.id)}/ask`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: trimmed }),
        }
      );

      if (!res.ok) {
        const errPayload = (await res
          .json()
          .catch(() => ({}))) as ApiErrorPayload;
        throw new Error(
          errPayload.error ||
            "Could not check the offer right now. Please try again."
        );
      }

      const data = (await res.json()) as AskResponse;
      setTurns((prev) =>
        prev.map((item) =>
          item.id === turnId ? { ...item, response: data } : item
        )
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Network error while checking the offer.";
      setTurns((prev) =>
        prev.map((item) =>
          item.id === turnId ? { ...item, error: message } : item
        )
      );
    } finally {
      setIsAsking(false);
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void askQuestion(questionInput);
  };

  const handleOpenFullOffer = () => {
    setHighlightedQuote(null);
    setIsDrawerOpen(true);
  };

  const handleHighlightQuote = (quote: string) => {
    setHighlightedQuote(quote);
    setIsDrawerOpen(true);
  };

  // Loading view
  if (loadState === "loading") {
    return (
      <div className="studio-canvas min-h-screen">
        <BrandHeader compact showDashboardLink />
        <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
          <div className="space-y-4">
            <div className="h-28 animate-pulse rounded-[24px] bg-[#DCE3F0]/70" />
            <div className="h-44 animate-pulse rounded-[24px] bg-white/80" />
          </div>
        </main>
      </div>
    );
  }

  // Graceful 404 / Not Found card
  if (loadState === "not_found") {
    return (
      <div className="studio-canvas min-h-screen">
        <BrandHeader compact showDashboardLink />
        <main className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-24">
          <div className="studio-card w-full rounded-[24px] p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF7E0] text-[#B06000]">
              <FileSearch className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="font-display mt-5 text-xl font-medium text-[#1F1F1F]">
              Offer link not found
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#444746]">
              We couldn&apos;t find an offer with ID{" "}
              <code className="rounded-md bg-[#F0F4F9] px-1.5 py-0.5 text-xs font-medium text-[#1F1F1F]">
                {offerId}
              </code>
              . The link may be mistyped or no longer available.
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0842A0]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Go to Show Me</span>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // Network/unexpected error card
  if (loadState === "error" || !offer) {
    return (
      <div className="studio-canvas min-h-screen">
        <BrandHeader compact showDashboardLink />
        <main className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center sm:px-6">
          <div className="studio-card w-full rounded-[24px] p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FCE8E6] text-[#B3261E]">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="font-display mt-4 text-lg font-medium text-[#1F1F1F]">
              Unable to load offer
            </h1>
            <p className="mt-1.5 text-sm text-[#444746]">
              {loadError || "Please check your connection and try again."}
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void loadOffer()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-[#0B57D0] px-5 text-sm font-medium text-white hover:bg-[#0842A0]"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Try Again</span>
              </button>
              <Link
                href="/"
                className="inline-flex h-10 items-center rounded-full border border-[#DCE3F0] bg-white px-5 text-sm font-medium text-[#1F1F1F] hover:bg-[#F8FAFE]"
              >
                Home
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="studio-canvas flex min-h-screen flex-col text-[#1F1F1F]">
      <BrandHeader compact showDashboardLink />

      {/* Rich Deep-Navy / Google-Blue Offer Identity Banner */}
      <section className="relative overflow-hidden bg-gradient-to-r from-[#0C1E42] via-[#133273] to-[#1A63DB] text-white shadow-[0_12px_32px_-12px_rgba(12,30,66,0.45)]">
        <div
          className="pointer-events-none absolute -top-20 -right-12 h-56 w-56 rounded-full bg-[#4285F4]/30 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-[#D8E6FF] backdrop-blur-xs">
                <ShieldCheck
                  className="h-3.5 w-3.5 text-[#81C995]"
                  aria-hidden="true"
                />
                Verified Source Document
              </span>
              <span className="truncate text-xs font-medium text-[#C7DBFF]">
                {offer.business_name}
              </span>
            </div>
            <h1 className="font-display mt-2 text-lg leading-snug font-medium text-white sm:text-2xl">
              {offer.title}
            </h1>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenFullOffer}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 text-xs font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/25 focus:ring-2 focus:ring-white/60 focus:outline-none sm:flex-none sm:text-sm"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>Read full offer</span>
            </button>

            {savedResponse ? (
              <button
                type="button"
                onClick={() => setIsFollowUpOpen(true)}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[#E6F4EA] px-4 text-xs font-medium text-[#137333] shadow-xs ring-1 ring-[#CEEAD6] transition-colors hover:bg-[#CEEAD6] focus:ring-2 focus:ring-white/60 focus:outline-none sm:flex-none sm:text-sm"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {savedResponse.action === "accepted"
                    ? "Confirmed"
                    : "Callback Requested"}{" "}
                  · {savedResponse.reference_code}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsFollowUpOpen(true)}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-[#0B57D0] shadow-xs transition-colors hover:bg-[#E8F0FE] focus:ring-2 focus:ring-white/60 focus:outline-none sm:flex-none sm:text-sm"
              >
                <span>Ready to Proceed</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Pure, Spacious Document Q&A Conversation Feed */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-6 pb-40 sm:px-6">
        {turns.length === 0 ? (
          <div className="my-auto py-4 sm:py-8">
            <div className="studio-card rounded-[24px] px-5 py-7 text-center sm:px-8 sm:py-10">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-medium text-[#0B57D0]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Grounded strictly in this offer</span>
              </span>

              <h2 className="font-display mt-3.5 text-2xl leading-[1.2] font-medium tracking-[-0.015em] text-[#1F1F1F] sm:text-[28px]">
                Ask anything about this offer
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-[15px] leading-relaxed text-[#444746]">
                Ask in Hindi, Telugu, Kannada, Marathi, Hinglish, or English.
                Every answer cites the exact line from the document—with zero
                guesswork.
              </p>

              {/* Crisp M3 Suggestion Chips */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {DEMO_QUESTIONS.map((item) => {
                  const isGapTest = item.lang === "Gap test";
                  return (
                    <button
                      key={item.question}
                      type="button"
                      disabled={isAsking}
                      onClick={() => void askQuestion(item.question)}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3.5 py-2 text-left text-[13px] font-medium text-[#1F1F1F] transition-colors hover:border-[#B6CDF8] hover:bg-[#E8F0FE]/70 focus:ring-2 focus:ring-[#1A73E8] focus:outline-none disabled:opacity-50"
                    >
                      <span>{item.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          isGapTest
                            ? "bg-[#FEF7E0] text-[#B06000]"
                            : "bg-white text-[#5F6368] ring-1 ring-[#DCE3F0]"
                        }`}
                      >
                        {item.lang}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {turns.map((turn) => {
              const isPending = !turn.response && !turn.error;
              return (
                <div key={turn.id} className="animate-fade-in-up space-y-3">
                  {/* Right-aligned User Question Bubble */}
                  <div className="flex justify-end">
                    <div className="max-w-[86%] rounded-[20px] rounded-tr-[6px] bg-[#0B57D0] px-4 py-2.5 text-[15px] leading-relaxed text-white shadow-xs sm:max-w-[78%]">
                      {turn.question}
                    </div>
                  </div>

                  {/* Calm M3 Loading State */}
                  {isPending && (
                    <div className="studio-card max-w-[96%] rounded-[20px] p-5 sm:max-w-[90%]">
                      <div className="flex items-center gap-2.5 text-xs font-medium text-[#444746]">
                        <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-[#1A73E8]" />
                        <span>Checking offer line by line...</span>
                      </div>
                      <div className="mt-3.5 space-y-2.5">
                        <div className="h-3.5 w-11/12 animate-pulse rounded-full bg-[#EAF0FA]" />
                        <div className="h-3.5 w-3/4 animate-pulse rounded-full bg-[#EAF0FA]" />
                        <div className="mt-3 h-14 w-full animate-pulse rounded-2xl bg-[#F4F7FC]" />
                      </div>
                    </div>
                  )}

                  {/* Error Card */}
                  {turn.error && (
                    <div className="max-w-[96%] rounded-[20px] border border-[#F2B8B5] bg-[#FCE8E6] p-4 text-sm text-[#B3261E] sm:max-w-[90%]">
                      <div className="flex items-start gap-2.5">
                        <AlertCircle
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#B3261E]"
                          aria-hidden="true"
                        />
                        <div className="flex-1">
                          <p className="font-medium">
                            Couldn&apos;t check this question
                          </p>
                          <p className="mt-0.5 text-xs text-[#B3261E]/90">
                            {turn.error}
                          </p>
                          <button
                            type="button"
                            onClick={() => void askQuestion(turn.question)}
                            disabled={isAsking}
                            className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full border border-[#F2B8B5] bg-white px-3.5 text-xs font-medium text-[#B3261E] hover:bg-[#FCE8E6]/50"
                          >
                            <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            <span>Retry</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Verified Answer Card */}
                  {turn.response && turn.response.status === "answered" && (
                    <article className="studio-card max-w-[96%] rounded-[20px] p-5 sm:max-w-[90%]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-2.5 py-1 text-xs font-medium text-[#137333]">
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-[#137333]"
                            aria-hidden="true"
                          />
                          Verified from offer
                        </span>
                        {turn.response.language && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F4F9] px-2.5 py-1 text-xs font-medium text-[#444746]">
                            <Globe className="h-3 w-3" aria-hidden="true" />
                            {turn.response.language}
                          </span>
                        )}
                      </div>

                      <p className="mt-3.5 whitespace-pre-wrap text-[15px] leading-[1.6] font-normal text-[#1F1F1F]">
                        {turn.response.answer}
                      </p>

                      {turn.response.cited_quote && (
                        <div className="mt-4 rounded-2xl border border-[#DCE3F0] border-l-[3px] border-l-[#137333] bg-[#F8FAFE] p-3.5 sm:p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-medium tracking-wide text-[#137333] uppercase">
                              Exact line from the offer
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleHighlightQuote(
                                  turn.response?.cited_quote ?? ""
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0FE] px-3 py-1 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#D3E3FD]"
                            >
                              <BookOpen
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Show in offer</span>
                            </button>
                          </div>
                          <blockquote className="mt-2 text-sm leading-relaxed text-[#1F1F1F]">
                            &ldquo;{turn.response.cited_quote}&rdquo;
                          </blockquote>
                        </div>
                      )}
                    </article>
                  )}

                  {/* Honest Gap Card */}
                  {turn.response && turn.response.status === "gap" && (
                    <article className="max-w-[96%] rounded-[20px] border border-[#FDE293] bg-white p-5 shadow-[0_8px_30px_-12px_rgba(176,96,0,0.14)] sm:max-w-[90%]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF7E0] px-2.5 py-1 text-xs font-medium text-[#B06000]">
                          <AlertCircle
                            className="h-3.5 w-3.5 text-[#B06000]"
                            aria-hidden="true"
                          />
                          Not mentioned in offer
                        </span>
                        {turn.response.language && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F4F9] px-2.5 py-1 text-xs font-medium text-[#444746]">
                            <Globe className="h-3 w-3" aria-hidden="true" />
                            {turn.response.language}
                          </span>
                        )}
                      </div>

                      <p className="mt-3.5 whitespace-pre-wrap text-[15px] leading-[1.6] font-normal text-[#1F1F1F]">
                        {turn.response.answer}
                      </p>

                      <div className="mt-3.5 rounded-2xl bg-[#FEF7E0] px-3.5 py-3 text-[13px] leading-relaxed text-[#7A4100]">
                        The offer doesn&apos;t mention this. We&apos;ve sent
                        your question to the business so they can clarify.
                      </div>
                    </article>
                  )}
                </div>
              );
            })}
            <div ref={feedEndRef} className="h-4 scroll-mb-40" />
          </div>
        )}
      </main>

      {/* Floating Pill Prompt Composer with Clean Opaque-to-Transparent Canvas Fade */}
      <div className="sticky bottom-0 z-20 pointer-events-none">
        <div
          className="h-8 w-full bg-gradient-to-t from-[#F2F5FB] via-[#F2F5FB]/90 to-transparent"
          aria-hidden="true"
        />
        <div className="pointer-events-auto bg-[#F2F5FB]/98 pb-4 pt-1 backdrop-blur-md">
          <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
            {turns.length > 0 && (
              <div className="no-scrollbar mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {DEMO_QUESTIONS.map((item) => (
                  <button
                    key={item.question}
                    type="button"
                    disabled={isAsking}
                    onClick={() => void askQuestion(item.question)}
                    className="shrink-0 rounded-full border border-[#DCE3F0] bg-white px-3 py-1 text-xs font-medium text-[#444746] shadow-2xs transition-colors hover:border-[#B6CDF8] hover:bg-[#E8F0FE] hover:text-[#041E49] disabled:opacity-50"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="flex min-h-[54px] items-center gap-2 rounded-full border border-[#DCE3F0] bg-white py-1.5 pr-2 pl-5 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.16),0_1px_2px_rgba(15,23,42,0.06)] transition-all focus-within:border-[#1A73E8] focus-within:ring-2 focus-within:ring-[#1A73E8]/20"
            >
              <input
                ref={inputRef}
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                disabled={isAsking}
                maxLength={2000}
                placeholder="Ask anything in Hindi, Telugu, Kannada, Marathi, Hinglish, English..."
                aria-label="Ask a question about this offer"
                className="w-full min-w-0 bg-transparent text-[15px] text-[#1F1F1F] placeholder:text-[#5F6368] focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isAsking || !questionInput.trim()}
                aria-label="Send question"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B57D0] text-white transition-colors hover:bg-[#0842A0] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-[#E3E3E3] disabled:text-[#8E918F]"
              >
                <ArrowUp className="h-5 w-5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Full Source Offer Drawer */}
      <OfferDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        businessName={offer.business_name}
        offerTitle={offer.title}
        content={offer.content}
        highlightedQuote={highlightedQuote}
      />

      {/* Customer Follow-Up & Confirmation Receipt Slide-Over Sheet */}
      <OfferFollowUpCard
        isOpen={isFollowUpOpen}
        onClose={() => setIsFollowUpOpen(false)}
        offer={offer}
        savedResponse={savedResponse}
        onResponseSaved={handleResponseSaved}
      />
    </div>
  );
}
