"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarOff,
  Check,
  CheckCircle2,
  FileSearch,
  FileText,
  Globe,
  Loader2,
  Mic,
  RefreshCw,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { OfferDrawer } from "@/components/OfferDrawer";
import { OfferFollowUpCard } from "@/components/OfferFollowUpCard";
import { getSuggestedQuestionsForOffer } from "@/lib/demo-offer";
import { useLocale } from "@/lib/i18n";
import {
  formatVoiceTimer,
  getExtensionForAudioMime,
  MAX_RECORDING_SECONDS,
  useVoiceQa,
} from "@/lib/useVoiceQa";
import type {
  AskResponse,
  CustomerResponse,
  Offer,
  OfferWithGaps,
  VoiceAskResponse,
} from "@/lib/types";

interface RecipientQaViewProps {
  offerId: string;
}

interface ConversationTurn {
  id: string;
  question: string;
  isVoice?: boolean;
  response?: AskResponse;
  error?: string;
}

interface ApiErrorPayload {
  error?: string;
  expired?: boolean;
  business_name?: string;
  title?: string;
}

interface ExpiredMeta {
  businessName?: string;
  title?: string;
}

function getReceiptStorageKey(offerId: string): string {
  return `show_me_customer_response_${offerId}`;
}

export function RecipientQaView({ offerId }: RecipientQaViewProps) {
  const { t } = useLocale();

  const [offer, setOffer] = useState<Offer | null>(null);
  const [expiredMeta, setExpiredMeta] = useState<ExpiredMeta | null>(null);
  const [loadState, setLoadState] = useState<
    "loading" | "ready" | "not_found" | "expired" | "error"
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
  const offerRef = useRef<Offer | null>(null);
  offerRef.current = offer;

  const isAskingRef = useRef(false);
  isAskingRef.current = isAsking;

  const voiceReplyEnabledRef = useRef(true);
  const speakTurnRef = useRef<
    (turnId: string, text: string, language?: string) => Promise<void>
  >(async () => {});
  const setVoiceErrorRef = useRef<(msg: string | null) => void>(() => {});

  const suggestedQuestions = useMemo(
    () => (offer ? getSuggestedQuestionsForOffer(offer) : []),
    [offer]
  );

  const handleVoiceBlobRecorded = useCallback(
    async (audioBlob: Blob, mimeType: string) => {
      const currentOffer = offerRef.current;
      if (!currentOffer || isAskingRef.current) {
        return;
      }

      const turnId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setVoiceErrorRef.current(null);
      setTurns((prev) => [
        ...prev,
        {
          id: turnId,
          question: "🎤 Transcribing voice question...",
          isVoice: true,
        },
      ]);
      setIsAsking(true);

      try {
        const ext = getExtensionForAudioMime(mimeType);
        const formData = new FormData();
        formData.append("audio", audioBlob, `question.${ext}`);

        const res = await fetch(
          `/api/offers/${encodeURIComponent(currentOffer.id)}/ask-voice`,
          {
            method: "POST",
            body: formData,
          }
        );

        if (res.status === 410) {
          setTurns((prev) => prev.filter((item) => item.id !== turnId));
          setExpiredMeta({
            businessName: currentOffer.business_name,
            title: currentOffer.title,
          });
          setLoadState("expired");
          return;
        }

        if (res.status === 422) {
          const errPayload = (await res
            .json()
            .catch(() => ({}))) as ApiErrorPayload;
          setTurns((prev) => prev.filter((item) => item.id !== turnId));
          setVoiceErrorRef.current(
            errPayload.error ||
              "Could not hear a clear question. Please try speaking again."
          );
          return;
        }

        if (!res.ok) {
          const errPayload = (await res
            .json()
            .catch(() => ({}))) as ApiErrorPayload;
          throw new Error(
            errPayload.error ||
              "Could not process your voice question. Please try again."
          );
        }

        const data = (await res.json()) as VoiceAskResponse;
        setTurns((prev) =>
          prev.map((item) =>
            item.id === turnId
              ? {
                  ...item,
                  question: data.transcript || "Voice question",
                  response: {
                    status: data.status,
                    language: data.language,
                    answer: data.answer,
                    cited_quote: data.cited_quote,
                    gap_id: data.gap_id,
                  },
                }
              : item
          )
        );

        if (voiceReplyEnabledRef.current && data.answer) {
          void speakTurnRef.current(turnId, data.answer, data.language);
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Network error while checking your voice question.";
        setTurns((prev) =>
          prev.map((item) =>
            item.id === turnId
              ? {
                  ...item,
                  question: "Voice question",
                  error: message,
                }
              : item
          )
        );
      } finally {
        setIsAsking(false);
      }
    },
    []
  );

  const {
    isRecordingSupported,
    isRecording,
    elapsedSec,
    voiceError,
    setVoiceError,
    voiceReplyEnabled,
    toggleVoiceReply,
    speakingTurnId,
    loadingAudioTurnId,
    startRecording,
    cancelRecording,
    stopAndSubmitRecording,
    speakTurn,
    stopSpeaking,
    unlockAudio,
  } = useVoiceQa({ onRecorded: handleVoiceBlobRecorded });

  voiceReplyEnabledRef.current = voiceReplyEnabled;
  speakTurnRef.current = speakTurn;
  setVoiceErrorRef.current = setVoiceError;

  const loadOffer = useCallback(async () => {
    setLoadState("loading");
    setLoadError(null);
    setExpiredMeta(null);

    try {
      const res = await fetch(`/api/offers/${encodeURIComponent(offerId)}`, {
        cache: "no-store",
      });

      if (res.status === 410) {
        const errPayload = (await res
          .json()
          .catch(() => ({}))) as ApiErrorPayload;
        setOffer(null);
        setExpiredMeta({
          businessName: errPayload.business_name,
          title: errPayload.title,
        });
        setLoadState("expired");
        return;
      }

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

    stopSpeaking();
    unlockAudio();
    setVoiceError(null);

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

      if (res.status === 410) {
        setTurns((prev) => prev.filter((item) => item.id !== turnId));
        setExpiredMeta({
          businessName: offer.business_name,
          title: offer.title,
        });
        setLoadState("expired");
        return;
      }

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

  const renderListenButton = (turnId: string, response: AskResponse) => {
    const isLoadingAudio = loadingAudioTurnId === turnId;
    const isPlayingAudio = speakingTurnId === turnId;

    return (
      <button
        type="button"
        onClick={() => void speakTurn(turnId, response.answer, response.language)}
        aria-label={
          isPlayingAudio
            ? "Stop reading answer"
            : isLoadingAudio
              ? "Preparing audio"
              : "Listen to answer"
        }
        className={`ms-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors focus:ring-2 focus:ring-[#1A73E8] focus:outline-none ${
          isPlayingAudio
            ? "bg-[#D3E3FD] text-[#041E49]"
            : isLoadingAudio
              ? "bg-[#E8F0FE] text-[#0B57D0]"
              : "bg-[#F0F4F9] text-[#444746] hover:bg-[#D3E3FD] hover:text-[#041E49]"
        }`}
      >
        {isLoadingAudio ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            <span>{t.speaking}</span>
          </>
        ) : isPlayingAudio ? (
          <>
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
            <span>{t.stop}</span>
          </>
        ) : (
          <>
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.listen}</span>
          </>
        )}
      </button>
    );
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

  // Graceful 410 Gone / Offer Expired card
  if (loadState === "expired") {
    return (
      <div className="studio-canvas min-h-screen">
        <BrandHeader compact showDashboardLink />
        <main className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center sm:px-6 sm:py-24">
          <div className="studio-card w-full rounded-[24px] p-8">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#FEF7E0] text-[#B06000]">
              <CalendarOff className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="font-display mt-5 text-xl font-medium text-[#1F1F1F]">
              {t.offerExpiredTitle}
            </h1>
            {(expiredMeta?.businessName || expiredMeta?.title) && (
              <div className="mt-3 rounded-2xl border border-[#DCE3F0] bg-[#F8FAFE] px-4 py-2.5">
                {expiredMeta.businessName && (
                  <p dir="auto" className="text-xs font-medium text-[#5F6368]">
                    {expiredMeta.businessName}
                  </p>
                )}
                {expiredMeta.title && (
                  <p dir="auto" className="text-sm font-medium text-[#1F1F1F]">
                    {expiredMeta.title}
                  </p>
                )}
              </div>
            )}
            <p className="mt-3 text-sm leading-relaxed text-[#444746]">
              {t.offerExpiredBody}
            </p>
            <Link
              href="/"
              className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0842A0]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t.goToShowMe}</span>
            </Link>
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
              {t.offerNotFoundTitle}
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
              <span>{t.goToShowMe}</span>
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
        <div className="relative z-10 mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[11px] font-medium text-[#D8E6FF] backdrop-blur-xs">
                  <ShieldCheck
                    className="h-3.5 w-3.5 text-[#81C995]"
                    aria-hidden="true"
                  />
                  {t.verifiedSourceDoc}
                </span>
                <span
                  dir="auto"
                  className="truncate text-xs font-medium text-[#C7DBFF]"
                >
                  {offer.business_name}
                </span>
              </div>
              <h1
                dir="auto"
                className="font-display mt-2 text-lg leading-snug font-medium text-white sm:text-2xl"
              >
                {offer.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenFullOffer}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/15 px-4 text-xs font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/25 focus:ring-2 focus:ring-white/60 focus:outline-none sm:text-[13px]"
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              <span>{t.readFullOffer}</span>
            </button>

            <button
              type="button"
              onClick={toggleVoiceReply}
              aria-pressed={voiceReplyEnabled}
              title={
                voiceReplyEnabled
                  ? "Voice replies will auto-play when you ask by voice"
                  : "Voice reply auto-play is muted"
              }
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full border px-3.5 text-xs font-medium backdrop-blur-xs transition-colors focus:ring-2 focus:ring-white/60 focus:outline-none sm:text-[13px] ${
                voiceReplyEnabled
                  ? "border-white/25 bg-white/15 text-white hover:bg-white/25"
                  : "border-white/15 bg-white/8 text-white/75 hover:bg-white/15"
              }`}
            >
              {voiceReplyEnabled ? (
                <>
                  <Volume2
                    className="h-4 w-4 text-[#81C995]"
                    aria-hidden="true"
                  />
                  <span>{t.voiceReply}</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4" aria-hidden="true" />
                  <span>{t.voiceMuted}</span>
                </>
              )}
            </button>

            {savedResponse ? (
              <button
                type="button"
                onClick={() => setIsFollowUpOpen(true)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-[#E6F4EA] px-4 text-xs font-medium text-[#137333] shadow-xs ring-1 ring-[#CEEAD6] transition-colors hover:bg-[#CEEAD6] focus:ring-2 focus:ring-white/60 focus:outline-none sm:ms-auto sm:text-[13px]"
              >
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {savedResponse.action === "accepted"
                    ? t.confirmedBadge
                    : t.callbackRequestedBadge}{" "}
                  · {savedResponse.reference_code}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsFollowUpOpen(true)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-white px-4 text-xs font-medium text-[#0B57D0] shadow-xs transition-colors hover:bg-[#E8F0FE] focus:ring-2 focus:ring-white/60 focus:outline-none sm:ms-auto sm:text-[13px]"
              >
                <span>{t.readyToProceed}</span>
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
                <span>{t.groundedChip}</span>
              </span>

              <h2 className="font-display mt-3.5 text-2xl leading-[1.2] font-medium tracking-[-0.015em] text-[#1F1F1F] sm:text-[28px]">
                {t.qaWelcomeTitle}
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-[15px] leading-relaxed text-[#444746]">
                {t.qaWelcomeSubtitle}
              </p>

              {/* Smart M3 Suggestion Chips (BrightMinds or Global) */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {suggestedQuestions.map((item) => {
                  const isGapTest = item.lang === "Gap test";
                  return (
                    <button
                      key={item.question}
                      type="button"
                      disabled={isAsking || isRecording}
                      onClick={() => void askQuestion(item.question)}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3.5 py-2 text-start text-[13px] font-medium text-[#1F1F1F] transition-colors hover:border-[#B6CDF8] hover:bg-[#E8F0FE]/70 focus:ring-2 focus:ring-[#1A73E8] focus:outline-none disabled:opacity-50"
                    >
                      <span dir="auto">{item.label}</span>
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
                  {/* User Question Bubble */}
                  <div className="flex justify-end">
                    <div
                      dir="auto"
                      className="max-w-[86%] rounded-[20px] rounded-tr-[6px] bg-[#0B57D0] px-4 py-2.5 text-[15px] leading-relaxed text-white shadow-xs sm:max-w-[78%]"
                    >
                      {turn.question}
                    </div>
                  </div>

                  {/* Calm M3 Loading State */}
                  {isPending && (
                    <div className="studio-card max-w-[96%] rounded-[20px] p-5 sm:max-w-[90%]">
                      <div className="flex items-center gap-2.5 text-xs font-medium text-[#444746]">
                        <span className="inline-flex h-2 w-2 animate-pulse rounded-full bg-[#1A73E8]" />
                        <span>
                          {turn.isVoice
                            ? "Transcribing & checking offer line by line..."
                            : "Checking offer line by line..."}
                        </span>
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
                          {!turn.isVoice && (
                            <button
                              type="button"
                              onClick={() => void askQuestion(turn.question)}
                              disabled={isAsking}
                              className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full border border-[#F2B8B5] bg-white px-3.5 text-xs font-medium text-[#B3261E] hover:bg-[#FCE8E6]/50"
                            >
                              <RefreshCw
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              <span>Retry</span>
                            </button>
                          )}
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
                          {t.verifiedFromOffer}
                        </span>
                        {turn.response.language && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F4F9] px-2.5 py-1 text-xs font-medium text-[#444746]">
                            <Globe className="h-3 w-3" aria-hidden="true" />
                            {turn.response.language}
                          </span>
                        )}
                        {renderListenButton(turn.id, turn.response)}
                      </div>

                      <p
                        dir="auto"
                        className="mt-3.5 whitespace-pre-wrap text-[15px] leading-[1.6] font-normal text-[#1F1F1F]"
                      >
                        {turn.response.answer}
                      </p>

                      {turn.response.cited_quote && (
                        <div className="mt-4 rounded-2xl border border-[#DCE3F0] border-s-[3px] border-s-[#137333] bg-[#F8FAFE] p-3.5 sm:p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-medium tracking-wide text-[#137333] uppercase">
                              {t.exactLineFromOffer}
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
                              <span>{t.showInOffer}</span>
                            </button>
                          </div>
                          <blockquote
                            dir="auto"
                            className="mt-2 text-sm leading-relaxed text-[#1F1F1F]"
                          >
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
                          {t.notMentionedInOffer}
                        </span>
                        {turn.response.language && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F4F9] px-2.5 py-1 text-xs font-medium text-[#444746]">
                            <Globe className="h-3 w-3" aria-hidden="true" />
                            {turn.response.language}
                          </span>
                        )}
                        {renderListenButton(turn.id, turn.response)}
                      </div>

                      <p
                        dir="auto"
                        className="mt-3.5 whitespace-pre-wrap text-[15px] leading-[1.6] font-normal text-[#1F1F1F]"
                      >
                        {turn.response.answer}
                      </p>

                      <div className="mt-3.5 rounded-2xl bg-[#FEF7E0] px-3.5 py-3 text-[13px] leading-relaxed text-[#7A4100]">
                        {t.gapNotice}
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

      {/* Floating Pill Prompt Composer with Mic + Live Recording Waveform Bar */}
      <div className="pointer-events-none sticky bottom-0 z-20">
        <div
          className="h-8 w-full bg-gradient-to-t from-[#F2F5FB] via-[#F2F5FB]/90 to-transparent"
          aria-hidden="true"
        />
        <div className="pointer-events-auto bg-[#F2F5FB]/98 pt-1 pb-4 backdrop-blur-md">
          <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
            {/* Dismissible Voice Error Alert */}
            {voiceError && (
              <div
                role="alert"
                className="animate-fade-in-up mb-2.5 flex items-start justify-between gap-2.5 rounded-2xl border border-[#F2B8B5] bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-medium text-[#B3261E]"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{voiceError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setVoiceError(null)}
                  aria-label="Dismiss voice alert"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[#B3261E]/75 transition-colors hover:bg-[#F2B8B5]/40 hover:text-[#B3261E]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {turns.length > 0 && !isRecording && (
              <div className="no-scrollbar mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {suggestedQuestions.map((item) => (
                  <button
                    key={item.question}
                    type="button"
                    disabled={isAsking}
                    dir="auto"
                    onClick={() => void askQuestion(item.question)}
                    className="shrink-0 rounded-full border border-[#DCE3F0] bg-white px-3 py-1 text-xs font-medium text-[#444746] shadow-2xs transition-colors hover:border-[#B6CDF8] hover:bg-[#E8F0FE] hover:text-[#041E49] disabled:opacity-50"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}

            {isRecording ? (
              /* Recording Pill State: Live Dot + 4 Waveform Bars + Timer + Cancel + Send */
              <div className="animate-fade-in-up flex min-h-[54px] items-center justify-between gap-3 rounded-full border border-[#F2B8B5] bg-white py-1.5 pr-2 pl-4 shadow-[0_8px_24px_-8px_rgba(179,38,30,0.18),0_1px_2px_rgba(15,23,42,0.06)]">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#EA4335] opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#EA4335]" />
                  </span>

                  <div
                    className="flex h-5 items-center gap-[3px]"
                    aria-hidden="true"
                  >
                    <span className="voice-bar voice-bar-1" />
                    <span className="voice-bar voice-bar-2" />
                    <span className="voice-bar voice-bar-3" />
                    <span className="voice-bar voice-bar-4" />
                  </div>

                  <span className="truncate text-sm font-medium text-[#1F1F1F]">
                    {t.listening}
                  </span>
                  <span className="shrink-0 font-mono text-xs font-medium text-[#5F6368]">
                    {formatVoiceTimer(elapsedSec)} /{" "}
                    {formatVoiceTimer(MAX_RECORDING_SECONDS)}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={cancelRecording}
                    aria-label="Cancel voice recording"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#F0F4F9] text-[#444746] transition-colors hover:bg-[#FCE8E6] hover:text-[#B3261E] focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={stopAndSubmitRecording}
                    aria-label="Send voice question"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#0B57D0] text-white transition-colors hover:bg-[#0842A0] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none"
                  >
                    <ArrowUp className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              /* Idle Text + Mic Prompt Composer */
              <form
                onSubmit={handleSubmit}
                className="flex min-h-[54px] items-center gap-1.5 rounded-full border border-[#DCE3F0] bg-white py-1.5 pe-2 ps-5 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.16),0_1px_2px_rgba(15,23,42,0.06)] transition-all focus-within:border-[#1A73E8] focus-within:ring-2 focus-within:ring-[#1A73E8]/20"
              >
                <input
                  ref={inputRef}
                  type="text"
                  dir="auto"
                  value={questionInput}
                  onChange={(e) => setQuestionInput(e.target.value)}
                  disabled={isAsking}
                  maxLength={2000}
                  placeholder={t.qaInputPlaceholder}
                  aria-label="Ask a question about this offer"
                  className="w-full min-w-0 bg-transparent text-[15px] text-[#1F1F1F] placeholder:text-[#5F6368] focus:outline-none disabled:opacity-60"
                />

                {isRecordingSupported && (
                  <button
                    type="button"
                    disabled={isAsking}
                    onClick={() => void startRecording()}
                    aria-label="Ask by voice"
                    title="Ask by voice in any language"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F0F4F9] text-[#0B57D0] transition-colors hover:bg-[#D3E3FD] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Mic className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                )}

                <button
                  type="submit"
                  disabled={isAsking || !questionInput.trim()}
                  aria-label="Send question"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0B57D0] text-white transition-colors hover:bg-[#0842A0] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-[#E3E3E3] disabled:text-[#8E918F]"
                >
                  <ArrowUp className="h-5 w-5" aria-hidden="true" />
                </button>
              </form>
            )}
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
