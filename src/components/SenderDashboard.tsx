"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCopy,
  Clock,
  Edit3,
  FileText,
  Globe,
  Link2,
  Loader2,
  MessageCircle,
  PhoneCall,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import {
  INITIAL_DRAFT_STATE,
  OfferDraftBuilder,
  type DraftFormState,
} from "@/components/OfferDraftBuilder";
import { OfferDrawer } from "@/components/OfferDrawer";
import { OfferFileUploader } from "@/components/OfferFileUploader";
import { DEMO_OFFER } from "@/lib/demo-offer";
import type {
  CreateOfferRequest,
  CreateOfferResponse,
  CustomerResponse,
  DraftOfferResponse,
  ExtractOfferResponse,
  GapItem,
  Offer,
  OfferWithGaps,
} from "@/lib/types";

const STORAGE_KEY = "show_me_active_offer_id";
const POLL_INTERVAL_MS = 4000;

type ActivityTab = "followups" | "gaps";
type GapTab = "all" | "open" | "resolved";
type CreationMode = "paste" | "upload" | "draft";

interface ReviewBanner {
  kind: "extracted" | "drafted";
  message: string;
  warning?: string;
}

interface ApiErrorPayload {
  error?: string;
}

function formatTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return "Just now";
  }

  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 10) {
    return "Just now";
  }
  if (diffSeconds < 60) {
    return `${diffSeconds}s ago`;
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function extractPhoneDigits(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  return digits.length >= 7 ? digits : null;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document === "undefined") {
    return false;
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function SenderDashboard() {
  const [businessName, setBusinessName] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  // Optional follow-up & next-step fields
  const [contactWhatsapp, setContactWhatsapp] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [nextStepUrl, setNextStepUrl] = useState("");
  const [nextStepLabel, setNextStepLabel] = useState("");
  const [showFollowUpConfig, setShowFollowUpConfig] = useState(false);

  const [creationMode, setCreationMode] = useState<CreationMode>("paste");
  const [draftState, setDraftState] =
    useState<DraftFormState>(INITIAL_DRAFT_STATE);
  const [reviewBanner, setReviewBanner] = useState<ReviewBanner | null>(null);

  const [activeOffer, setActiveOffer] = useState<Offer | null>(null);
  const [gaps, setGaps] = useState<GapItem[]>([]);
  const [responses, setResponses] = useState<CustomerResponse[]>([]);
  const [activityTab, setActivityTab] = useState<ActivityTab>("gaps");
  const [hasUserPinnedActivityTab, setHasUserPinnedActivityTab] =
    useState(false);
  const [gapTab, setGapTab] = useState<GapTab>("all");

  const [isRestoring, setIsRestoring] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDemoLoading, setIsDemoLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [togglingGapIds, setTogglingGapIds] = useState<Record<string, boolean>>(
    {}
  );
  const [togglingResponseIds, setTogglingResponseIds] = useState<
    Record<string, boolean>
  >({});

  const [formError, setFormError] = useState<string | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const isFetchingRef = useRef(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const fetchOfferWithGaps = useCallback(
    async (offerId: string, options?: { silent?: boolean }) => {
      if (isFetchingRef.current) {
        return;
      }

      isFetchingRef.current = true;
      if (!options?.silent) {
        setIsRefreshing(true);
      }

      try {
        const res = await fetch(`/api/offers/${encodeURIComponent(offerId)}`, {
          cache: "no-store",
        });

        if (res.status === 404) {
          window.localStorage.removeItem(STORAGE_KEY);
          setActiveOffer(null);
          setGaps([]);
          setResponses([]);
          setPollError(null);
          return;
        }

        if (!res.ok) {
          throw new Error("Could not sync offer activity right now.");
        }

        const data = (await res.json()) as OfferWithGaps;
        const incomingResponses = Array.isArray(data.responses)
          ? data.responses
          : [];
        setActiveOffer(data.offer);
        setGaps(data.gaps);
        setResponses(incomingResponses);
        setPollError(null);
        setLastSyncedAt(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          })
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to refresh activity.";
        setPollError(message);
      } finally {
        isFetchingRef.current = false;
        if (!options?.silent) {
          setIsRefreshing(false);
        }
      }
    },
    []
  );

  // Restore last created offer from localStorage on initial load
  useEffect(() => {
    let cancelled = false;

    async function restore() {
      try {
        const savedId = window.localStorage.getItem(STORAGE_KEY);
        if (savedId && !cancelled) {
          await fetchOfferWithGaps(savedId, { silent: true });
        }
      } catch {
        // Ignore storage access errors
      } finally {
        if (!cancelled) {
          setIsRestoring(false);
        }
      }
    }

    void restore();
    return () => {
      cancelled = true;
    };
  }, [fetchOfferWithGaps]);

  // Smart default: surface Follow-Ups tab automatically when an uncontacted acceptance/callback exists and user hasn't manually pinned a tab
  useEffect(() => {
    if (
      !hasUserPinnedActivityTab &&
      responses.some((item) => !item.followed_up)
    ) {
      setActivityTab("followups");
    }
  }, [responses, hasUserPinnedActivityTab]);

  // Auto-poll live activity every 4 seconds when an offer is active
  useEffect(() => {
    if (!activeOffer) {
      return;
    }

    const offerId = activeOffer.id;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchOfferWithGaps(offerId, { silent: true });
      }
    }, POLL_INTERVAL_MS);

    return () => window.clearInterval(interval);
  }, [activeOffer, fetchOfferWithGaps]);

  const submitOffer = async (payload: CreateOfferRequest, fromDemo: boolean) => {
    const trimmedContent = payload.content.trim();
    if (!trimmedContent) {
      setFormError("Please paste your offer text before creating a link.");
      return;
    }

    setFormError(null);
    setPollError(null);
    if (fromDemo) {
      setIsDemoLoading(true);
    } else {
      setIsSubmitting(true);
    }

    try {
      const res = await fetch("/api/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business_name: payload.business_name?.trim() || undefined,
          title: payload.title?.trim() || undefined,
          content: trimmedContent,
          contact_whatsapp: payload.contact_whatsapp?.trim() || undefined,
          contact_email: payload.contact_email?.trim() || undefined,
          next_step_url: payload.next_step_url?.trim() || undefined,
          next_step_label: payload.next_step_label?.trim() || undefined,
        }),
      });

      if (!res.ok) {
        const errBody = (await res
          .json()
          .catch(() => ({}))) as ApiErrorPayload;
        throw new Error(
          errBody.error || "Unable to create offer link. Please try again."
        );
      }

      const data = (await res.json()) as CreateOfferResponse;
      setActiveOffer(data.offer);
      setGaps([]);
      setResponses([]);
      setGapTab("all");
      setActivityTab("followups");
      setHasUserPinnedActivityTab(false);
      setReviewBanner(null);
      setCopied(false);
      setLastSyncedAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );

      try {
        window.localStorage.setItem(STORAGE_KEY, data.id);
      } catch {
        // Ignore storage write errors
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Something went wrong while creating your link."
      );
    } finally {
      setIsDemoLoading(false);
      setIsSubmitting(false);
    }
  };

  const handleLoadDemoAndCreate = async () => {
    setBusinessName(DEMO_OFFER.business_name);
    setTitle(DEMO_OFFER.title);
    setContent(DEMO_OFFER.content);
    setContactWhatsapp(DEMO_OFFER.contact_whatsapp);
    setContactEmail(DEMO_OFFER.contact_email);
    setNextStepLabel(DEMO_OFFER.next_step_label);
    setNextStepUrl("");
    setReviewBanner(null);
    await submitOffer(DEMO_OFFER, true);
  };

  const handleFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await submitOffer(
      {
        business_name: businessName,
        title,
        content,
        contact_whatsapp: contactWhatsapp,
        contact_email: contactEmail,
        next_step_url: nextStepUrl,
        next_step_label: nextStepLabel,
      },
      false
    );
  };

  const handleFileExtracted = (result: ExtractOfferResponse) => {
    if (result.business_name.trim()) {
      setBusinessName(result.business_name.trim());
    }
    if (result.title.trim()) {
      setTitle(result.title.trim());
    }
    setContent(result.content);
    setFormError(null);
    setReviewBanner({
      kind: "extracted",
      message: `Extracted from ${result.source_filename} — review and edit before creating link.`,
      warning: result.truncated
        ? result.warning ||
          "This document exceeded 50,000 characters and was trimmed to fit."
        : result.warning,
    });
    setCreationMode("paste");
  };

  const handleDraftGenerated = (result: DraftOfferResponse) => {
    if (result.business_name.trim()) {
      setBusinessName(result.business_name.trim());
    }
    if (result.title.trim()) {
      setTitle(result.title.trim());
    }
    setContent(result.content);
    setFormError(null);
    setReviewBanner({
      kind: "drafted",
      message:
        "AI draft ready — review details before publishing. Only facts you provided were included.",
    });
    setCreationMode("paste");
  };

  const handleCreateAnother = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setActiveOffer(null);
    setGaps([]);
    setResponses([]);
    setGapTab("all");
    setActivityTab("gaps");
    setHasUserPinnedActivityTab(false);
    setCreationMode("paste");
    setDraftState(INITIAL_DRAFT_STATE);
    setReviewBanner(null);
    setPollError(null);
    setFormError(null);
    setBusinessName("");
    setTitle("");
    setContent("");
    setContactWhatsapp("");
    setContactEmail("");
    setNextStepUrl("");
    setNextStepLabel("");
    setShowFollowUpConfig(false);
  };

  const handleEditCurrentOffer = () => {
    if (!activeOffer) {
      return;
    }
    setBusinessName(activeOffer.business_name);
    setTitle(activeOffer.title);
    setContent(activeOffer.content);
    setContactWhatsapp(activeOffer.contact_whatsapp ?? "");
    setContactEmail(activeOffer.contact_email ?? "");
    setNextStepUrl(activeOffer.next_step_url ?? "");
    setNextStepLabel(activeOffer.next_step_label ?? "");
    setShowFollowUpConfig(
      Boolean(
        activeOffer.contact_whatsapp ||
          activeOffer.contact_email ||
          activeOffer.next_step_url ||
          activeOffer.next_step_label
      )
    );
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setActiveOffer(null);
    setGaps([]);
    setResponses([]);
    setGapTab("all");
    setCreationMode("paste");
    setReviewBanner(null);
    setPollError(null);
    setFormError(null);
  };

  const handleCopyLink = async () => {
    if (!activeOffer) {
      return;
    }
    const sharePath = `/o/${activeOffer.id}`;
    const fullUrl = origin ? `${origin}${sharePath}` : sharePath;
    const ok = await copyTextToClipboard(fullUrl);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  const handleToggleGapResolved = async (gap: GapItem) => {
    if (!activeOffer) {
      return;
    }

    const nextResolved = !gap.resolved;
    setTogglingGapIds((prev) => ({ ...prev, [gap.id]: true }));
    setGaps((prev) =>
      prev.map((item) =>
        item.id === gap.id ? { ...item, resolved: nextResolved } : item
      )
    );

    try {
      const res = await fetch(
        `/api/offers/${encodeURIComponent(activeOffer.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gapId: gap.id,
            resolved: nextResolved,
          }),
        }
      );

      if (!res.ok) {
        throw new Error("Could not update gap status.");
      }

      setPollError(null);
    } catch (err) {
      setGaps((prev) =>
        prev.map((item) =>
          item.id === gap.id ? { ...item, resolved: gap.resolved } : item
        )
      );
      setPollError(
        err instanceof Error ? err.message : "Failed to update gap status."
      );
    } finally {
      setTogglingGapIds((prev) => {
        const copy = { ...prev };
        delete copy[gap.id];
        return copy;
      });
    }
  };

  const handleToggleResponseFollowedUp = async (resp: CustomerResponse) => {
    if (!activeOffer) {
      return;
    }

    const nextFollowedUp = !resp.followed_up;
    setTogglingResponseIds((prev) => ({ ...prev, [resp.id]: true }));
    setResponses((prev) =>
      prev.map((item) =>
        item.id === resp.id ? { ...item, followed_up: nextFollowedUp } : item
      )
    );

    try {
      const res = await fetch(
        `/api/offers/${encodeURIComponent(activeOffer.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            responseId: resp.id,
            followed_up: nextFollowedUp,
          }),
        }
      );

      if (!res.ok) {
        throw new Error("Could not update follow-up status.");
      }

      setPollError(null);
    } catch (err) {
      setResponses((prev) =>
        prev.map((item) =>
          item.id === resp.id
            ? { ...item, followed_up: resp.followed_up }
            : item
        )
      );
      setPollError(
        err instanceof Error
          ? err.message
          : "Failed to update follow-up status."
      );
    } finally {
      setTogglingResponseIds((prev) => {
        const copy = { ...prev };
        delete copy[resp.id];
        return copy;
      });
    }
  };

  const sharePath = activeOffer ? `/o/${activeOffer.id}` : "";
  const fullShareUrl = activeOffer
    ? origin
      ? `${origin}${sharePath}`
      : sharePath
    : "";

  const whatsappUrl = activeOffer
    ? `https://wa.me/?text=${encodeURIComponent(
        `Hi! Here is our offer "${activeOffer.title}" from ${activeOffer.business_name}. You can ask any question about it in English, Hindi, Telugu, Kannada, or Marathi here: ${fullShareUrl}`
      )}`
    : "#";

  const openGapCount = useMemo(
    () => gaps.filter((g) => !g.resolved).length,
    [gaps]
  );
  const resolvedGapCount = gaps.length - openGapCount;

  const acceptedCount = useMemo(
    () => responses.filter((r) => r.action === "accepted").length,
    [responses]
  );
  const callbackCount = useMemo(
    () => responses.filter((r) => r.action === "callback_requested").length,
    [responses]
  );
  const pendingFollowUpCount = useMemo(
    () => responses.filter((r) => !r.followed_up).length,
    [responses]
  );

  const configuredFollowUpFieldsCount = [
    contactWhatsapp,
    contactEmail,
    nextStepUrl,
    nextStepLabel,
  ].filter((v) => v.trim().length > 0).length;

  const filteredGaps = useMemo(() => {
    if (gapTab === "open") {
      return gaps.filter((g) => !g.resolved);
    }
    if (gapTab === "resolved") {
      return gaps.filter((g) => g.resolved);
    }
    return gaps;
  }, [gaps, gapTab]);

  return (
    <div className="studio-canvas min-h-screen text-[#1F1F1F]">
      <BrandHeader
        rightSlot={
          activeOffer ? (
            <button
              type="button"
              onClick={handleCreateAnother}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DCE3F0] bg-white px-4 text-sm font-medium text-[#1F1F1F] transition-colors hover:border-[#C2D7FC] hover:bg-[#F0F4F9] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none"
            >
              <Plus className="h-4 w-4 text-[#0B57D0]" aria-hidden="true" />
              <span>New Offer</span>
            </button>
          ) : undefined
        }
      />

      <main className="mx-auto w-full max-w-5xl px-4 pt-6 pb-16 sm:px-6 sm:pt-8">
        {/* Executive Deep-Navy / Google-Blue Hero Banner */}
        <section className="relative mb-7 overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0B1B3B] via-[#122D68] to-[#1A56DB] p-6 text-white shadow-[0_18px_40px_-15px_rgba(11,27,59,0.45)] sm:p-8">
          {/* Glowing Gemini radial orbs */}
          <div
            className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-[#4285F4]/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 left-1/3 h-60 w-60 rounded-full bg-[#34A853]/20 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-[#D8E6FF] backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-[#FBBC04]" aria-hidden="true" />
              <span>Zero-hallucination multilingual offer Q&amp;A</span>
            </span>

            <h1 className="font-display mt-3.5 max-w-3xl text-[26px] leading-[1.2] font-medium tracking-[-0.015em] text-white sm:text-[34px]">
              Turn any offer into a verified multilingual Q&amp;A link
            </h1>
            <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-[#D8E6FF]">
              Customers ask in Hindi, Telugu, Kannada, Marathi, Hinglish, or
              English and get cited answers—then accept or request a callback
              while missing details appear on your live Gap List.
            </p>

            {/* 3 Translucent Glass Step Pills */}
            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-semibold text-white">
                  1
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-white">Add Offer</p>
                  <p className="truncate text-xs text-[#C7DBFF]">
                    Paste, upload, or draft with AI
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-semibold text-white">
                  2
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-white">Share Link</p>
                  <p className="truncate text-xs text-[#C7DBFF]">
                    WhatsApp-ready, no login needed
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-semibold text-white">
                  3
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-white">
                    Close &amp; Catch Gaps
                  </p>
                  <p className="truncate text-xs text-[#C7DBFF]">
                    Track acceptances, callbacks &amp; gaps
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Restoring Skeleton */}
        {isRestoring ? (
          <div className="studio-card rounded-[24px] p-6 sm:p-8">
            <div className="flex items-center gap-3 text-sm font-medium text-[#5F6368]">
              <Loader2 className="h-4 w-4 animate-spin text-[#0B57D0]" />
              <span>Loading your workspace...</span>
            </div>
          </div>
        ) : activeOffer ? (
          /* Active Offer Workspace: Tonal Share Card + Live Customer Activity Studio */
          <div className="animate-fade-in-up grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Share Card with Sleek Tonal Blue Header Band */}
            <section className="lg:col-span-5">
              <div className="studio-card overflow-hidden rounded-[24px]">
                <div className="border-b border-[#D3E3FD] bg-gradient-to-r from-[#EBF2FE] to-[#F3F6FF] px-5 py-5 sm:px-6">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-3 py-1 text-xs font-medium text-[#137333] ring-1 ring-[#CEEAD6]">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Link ready to share
                  </span>
                  <p className="mt-3 text-xs font-medium text-[#444746]">
                    {activeOffer.business_name}
                  </p>
                  <h2 className="font-display mt-0.5 text-[19px] leading-snug font-medium text-[#041E49]">
                    {activeOffer.title}
                  </h2>
                  {activeOffer.next_step_label && (
                    <p className="mt-2.5 rounded-xl border border-[#D3E3FD] bg-white/75 px-3 py-2 text-xs text-[#444746]">
                      <span className="font-medium text-[#0B57D0]">
                        Next step:{" "}
                      </span>
                      {activeOffer.next_step_label}
                    </p>
                  )}
                </div>

                <div className="p-5 sm:p-6">
                  {/* Shareable URL display */}
                  <div>
                    <label
                      htmlFor="shareable-offer-url"
                      className="block text-xs font-medium text-[#444746]"
                    >
                      Customer Q&amp;A link
                    </label>
                    <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3 py-2.5">
                      <Link2
                        className="h-4 w-4 shrink-0 text-[#1A73E8]"
                        aria-hidden="true"
                      />
                      <input
                        id="shareable-offer-url"
                        type="text"
                        readOnly
                        value={fullShareUrl}
                        onFocus={(e) => e.currentTarget.select()}
                        className="w-full min-w-0 bg-transparent text-[13px] font-normal text-[#1F1F1F] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* M3 Pill Actions */}
                  <div className="mt-4 flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-medium text-white transition-colors focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none ${
                        copied
                          ? "bg-[#137333] hover:bg-[#137333]"
                          : "bg-[#0B57D0] hover:bg-[#0842A0]"
                      }`}
                    >
                      {copied ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>Copied link</span>
                        </>
                      ) : (
                        <>
                          <ClipboardCopy
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>

                    <a
                      href={sharePath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#D3E3FD] px-5 text-sm font-medium text-[#041E49] transition-colors hover:bg-[#C2D7FC] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none"
                    >
                      <span>Preview as Customer</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </a>

                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#DCE3F0] bg-white px-5 text-sm font-medium text-[#1F1F1F] transition-colors hover:bg-[#F8FAFE] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none"
                    >
                      <MessageCircle
                        className="h-4 w-4 text-[#137333]"
                        aria-hidden="true"
                      />
                      <span>Share on WhatsApp</span>
                    </a>
                  </div>

                  {/* Low-emphasis M3 Text Buttons */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-1 border-t border-[#E5EAF3] pt-4">
                    <button
                      type="button"
                      onClick={() => setIsDrawerOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#E8F0FE]"
                    >
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Read full offer</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleEditCurrentOffer}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#E8F0FE]"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit &amp; Republish</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateAnother}
                        className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#E8F0FE]"
                      >
                        <span>Create Another</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Live Customer Activity Studio (KPI Strip + Follow-Ups | Live Gap List) */}
            <section className="lg:col-span-7">
              <div className="studio-card rounded-[24px] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display text-[19px] font-medium text-[#1F1F1F]">
                        Live Customer Activity
                      </h2>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-xs font-medium text-[#137333]">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#137333]" />
                        Live
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#5F6368]">
                      Acceptances, callbacks, and unanswered questions sync
                      every 4s.
                      {lastSyncedAt ? ` Synced ${lastSyncedAt}` : ""}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void fetchOfferWithGaps(activeOffer.id, { silent: false })
                    }
                    disabled={isRefreshing}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DCE3F0] bg-white px-4 text-xs font-medium text-[#1F1F1F] transition-colors hover:bg-[#F0F4F9] disabled:opacity-60"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-[#5F6368] ${
                        isRefreshing ? "animate-spin text-[#0B57D0]" : ""
                      }`}
                      aria-hidden="true"
                    />
                    <span>Refresh</span>
                  </button>
                </div>

                {/* 3-Card KPI Summary Strip */}
                <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setHasUserPinnedActivityTab(true);
                      setActivityTab("followups");
                    }}
                    className="rounded-2xl border border-[#CEEAD6] bg-[#E6F4EA]/75 px-3 py-3 text-left transition-colors hover:bg-[#E6F4EA]"
                  >
                    <p className="text-[11px] font-medium text-[#137333]">
                      Accepted
                    </p>
                    <p className="font-display mt-0.5 text-2xl font-semibold text-[#0D5B27]">
                      {acceptedCount}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHasUserPinnedActivityTab(true);
                      setActivityTab("followups");
                    }}
                    className="rounded-2xl border border-[#D3E3FD] bg-[#E8F0FE]/85 px-3 py-3 text-left transition-colors hover:bg-[#E8F0FE]"
                  >
                    <p className="text-[11px] font-medium text-[#0B57D0]">
                      Callbacks
                    </p>
                    <p className="font-display mt-0.5 text-2xl font-semibold text-[#041E49]">
                      {callbackCount}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHasUserPinnedActivityTab(true);
                      setActivityTab("gaps");
                    }}
                    className="rounded-2xl border border-[#FDE293] bg-[#FEF7E0]/90 px-3 py-3 text-left transition-colors hover:bg-[#FEF7E0]"
                  >
                    <p className="text-[11px] font-medium text-[#B06000]">
                      Open Gaps
                    </p>
                    <p className="font-display mt-0.5 text-2xl font-semibold text-[#7A4100]">
                      {openGapCount}
                    </p>
                  </button>
                </div>

                {/* Top-Level M3 Mode Switch: Follow-Ups (N) | Live Gap List (N) */}
                <div
                  className="mt-4 inline-flex w-full items-center gap-1 rounded-full bg-[#EAF0FA] p-1 sm:w-auto"
                  role="tablist"
                  aria-label="Customer activity views"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activityTab === "followups"}
                    onClick={() => {
                      setHasUserPinnedActivityTab(true);
                      setActivityTab("followups");
                    }}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors sm:flex-none sm:text-[13px] ${
                      activityTab === "followups"
                        ? "bg-[#0B57D0] text-white shadow-xs"
                        : "text-[#444746] hover:text-[#1F1F1F]"
                    }`}
                  >
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Follow-Ups ({responses.length})</span>
                    {pendingFollowUpCount > 0 && activityTab !== "followups" && (
                      <span className="h-2 w-2 rounded-full bg-[#137333]" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activityTab === "gaps"}
                    onClick={() => {
                      setHasUserPinnedActivityTab(true);
                      setActivityTab("gaps");
                    }}
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors sm:flex-none sm:text-[13px] ${
                      activityTab === "gaps"
                        ? "bg-[#0B57D0] text-white shadow-xs"
                        : "text-[#444746] hover:text-[#1F1F1F]"
                    }`}
                  >
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Live Gap List ({gaps.length})</span>
                    {openGapCount > 0 && activityTab !== "gaps" && (
                      <span className="h-2 w-2 rounded-full bg-[#B06000]" />
                    )}
                  </button>
                </div>

                {pollError && (
                  <div className="mt-4 rounded-xl border border-[#F2B8B5] bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-medium text-[#B3261E]">
                    {pollError}
                  </div>
                )}

                {/* TAB 1: Customer Follow-Ups */}
                {activityTab === "followups" ? (
                  responses.length === 0 ? (
                    <div className="mt-5 rounded-2xl border border-dashed border-[#DCE3F0] bg-[#F8FAFE] px-5 py-10 text-center">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#E8F0FE] text-[#0B57D0]">
                        <UserCheck className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="font-display mt-3 text-sm font-medium text-[#1F1F1F]">
                        No customer follow-ups yet
                      </h3>
                      <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#5F6368]">
                        Once a customer finishes asking questions and clicks{" "}
                        <span className="font-medium text-[#1F1F1F]">
                          Accept Offer &amp; Proceed
                        </span>{" "}
                        or{" "}
                        <span className="font-medium text-[#1F1F1F]">
                          Request a Callback
                        </span>
                        , their confirmation and Reference ID appear here live.
                      </p>
                      <a
                        href={sharePath}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DCE3F0] bg-white px-4 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#E8F0FE]"
                      >
                        <span>Preview Customer Flow</span>
                        <ArrowUpRight
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  ) : (
                    <ul className="mt-4 space-y-3">
                      {responses.map((resp) => {
                        const isAccepted = resp.action === "accepted";
                        const isUpdating = Boolean(
                          togglingResponseIds[resp.id]
                        );
                        const phoneDigits = extractPhoneDigits(
                          resp.customer_contact
                        );
                        const customerWaHref = phoneDigits
                          ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(
                              `Hi ${resp.customer_name}, thanks for your ${isAccepted ? "offer acceptance" : "callback request"} for "${activeOffer.title}" from ${activeOffer.business_name} (Ref: ${resp.reference_code}). How can we help you complete the next step?`
                            )}`
                          : null;

                        return (
                          <li
                            key={resp.id}
                            className={`rounded-2xl border p-4 transition-colors ${
                              resp.followed_up
                                ? "border-[#E5EAF3] bg-[#F8FAFE]"
                                : isAccepted
                                  ? "border-[#DCE3F0] border-l-[3px] border-l-[#137333] bg-white"
                                  : "border-[#DCE3F0] border-l-[3px] border-l-[#0B57D0] bg-white"
                            }`}
                          >
                            <div className="flex flex-col gap-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  {isAccepted ? (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-medium text-[#137333]">
                                      <CheckCircle2
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Offer Accepted
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-medium text-[#0B57D0]">
                                      <PhoneCall
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Callback Requested
                                    </span>
                                  )}

                                  <span className="rounded-full bg-[#F0F4F9] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#041E49]">
                                    {resp.reference_code}
                                  </span>

                                  {resp.followed_up && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[11px] font-medium text-[#137333]">
                                      <Check
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      Contacted
                                    </span>
                                  )}
                                </div>

                                <span className="inline-flex items-center gap-1 text-[11px] text-[#5F6368]">
                                  <Clock
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  {formatTimestamp(resp.created_at)}
                                </span>
                              </div>

                              <div>
                                <p
                                  className={`text-[15px] font-medium ${
                                    resp.followed_up
                                      ? "text-[#5F6368]"
                                      : "text-[#1F1F1F]"
                                  }`}
                                >
                                  {resp.customer_name}
                                </p>
                                <p className="mt-0.5 text-xs font-medium text-[#444746]">
                                  {resp.customer_contact}
                                </p>
                                {resp.note && (
                                  <p className="mt-2 rounded-xl bg-[#F8FAFE] px-3 py-2 text-xs leading-relaxed text-[#444746] ring-1 ring-[#E5EAF3]">
                                    &ldquo;{resp.note}&rdquo;
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                {customerWaHref && (
                                  <a
                                    href={customerWaHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#E6F4EA] px-3.5 text-xs font-medium text-[#137333] transition-colors hover:bg-[#CEEAD6]"
                                  >
                                    <MessageCircle
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>WhatsApp Customer</span>
                                  </a>
                                )}

                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleResponseFollowedUp(resp)
                                  }
                                  disabled={isUpdating}
                                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                                    resp.followed_up
                                      ? "border border-[#DCE3F0] bg-white text-[#1F1F1F] hover:bg-[#F0F4F9]"
                                      : "bg-[#E8F0FE] text-[#0B57D0] hover:bg-[#D3E3FD]"
                                  }`}
                                >
                                  {isUpdating ? (
                                    <Loader2
                                      className="h-3.5 w-3.5 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : resp.followed_up ? (
                                    <RotateCcw
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Check
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    {resp.followed_up
                                      ? "Reopen"
                                      : "Mark Contacted"}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )
                ) : (
                  /* TAB 2: Live Gap List */
                  <>
                    {/* M3 Segmented Sub-Tabs: All / Open / Resolved */}
                    <div
                      className="mt-4 inline-flex w-full items-center gap-1 rounded-full bg-[#F0F4F9] p-1 sm:w-auto"
                      role="tablist"
                      aria-label="Filter gap questions"
                    >
                      {(
                        [
                          { key: "all", label: `All (${gaps.length})` },
                          { key: "open", label: `Open (${openGapCount})` },
                          {
                            key: "resolved",
                            label: `Resolved (${resolvedGapCount})`,
                          },
                        ] as const
                      ).map((tab) => {
                        const isActive = gapTab === tab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setGapTab(tab.key)}
                            className={`flex-1 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:flex-none ${
                              isActive
                                ? "bg-[#D3E3FD] text-[#041E49]"
                                : "text-[#444746] hover:text-[#1F1F1F]"
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    {filteredGaps.length === 0 ? (
                      <div className="mt-5 rounded-2xl border border-dashed border-[#DCE3F0] bg-[#F8FAFE] px-5 py-10 text-center">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FEF7E0] text-[#B06000]">
                          {gapTab === "open" && gaps.length > 0 ? (
                            <CheckCircle2
                              className="h-5 w-5 text-[#137333]"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertCircle
                              className="h-5 w-5"
                              aria-hidden="true"
                            />
                          )}
                        </div>

                        {gaps.length === 0 ? (
                          <>
                            <h3 className="font-display mt-3 text-sm font-medium text-[#1F1F1F]">
                              No unanswered questions yet
                            </h3>
                            <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#5F6368]">
                              Whenever a customer asks something your offer
                              doesn&apos;t cover (such as{" "}
                              <span className="font-medium text-[#1F1F1F]">
                                &ldquo;Can someone else use this seat?&rdquo;
                              </span>
                              ), it is logged here automatically.
                            </p>
                            <a
                              href={sharePath}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-full border border-[#DCE3F0] bg-white px-4 text-xs font-medium text-[#0B57D0] transition-colors hover:bg-[#E8F0FE]"
                            >
                              <span>Open Customer View</span>
                              <ArrowUpRight
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </a>
                          </>
                        ) : gapTab === "open" ? (
                          <>
                            <h3 className="font-display mt-3 text-sm font-medium text-[#1F1F1F]">
                              All caught up
                            </h3>
                            <p className="mx-auto mt-1 max-w-xs text-xs text-[#5F6368]">
                              Every logged customer question has been marked as
                              resolved.
                            </p>
                          </>
                        ) : (
                          <>
                            <h3 className="font-display mt-3 text-sm font-medium text-[#1F1F1F]">
                              No resolved questions yet
                            </h3>
                            <p className="mx-auto mt-1 max-w-xs text-xs text-[#5F6368]">
                              Questions you resolve from the Open tab will
                              appear here.
                            </p>
                          </>
                        )}
                      </div>
                    ) : (
                      <ul className="mt-4 space-y-3">
                        {filteredGaps.map((gap) => {
                          const isUpdating = Boolean(togglingGapIds[gap.id]);
                          return (
                            <li
                              key={gap.id}
                              className={`rounded-2xl border p-4 transition-colors ${
                                gap.resolved
                                  ? "border-[#E5EAF3] bg-[#F8FAFE]"
                                  : "border-[#DCE3F0] border-l-[3px] border-l-[#B06000] bg-white"
                              }`}
                            >
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    {gap.resolved ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F4EA] px-2.5 py-0.5 text-[11px] font-medium text-[#137333]">
                                        <Check
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        Resolved
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF7E0] px-2.5 py-0.5 text-[11px] font-medium text-[#B06000]">
                                        <AlertCircle
                                          className="h-3 w-3"
                                          aria-hidden="true"
                                        />
                                        Needs reply
                                      </span>
                                    )}

                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F0F4F9] px-2.5 py-0.5 text-[11px] font-medium text-[#444746]">
                                      <Globe
                                        className="h-3 w-3 text-[#1A73E8]"
                                        aria-hidden="true"
                                      />
                                      {gap.detected_language || "Unknown"}
                                    </span>

                                    <span className="inline-flex items-center gap-1 text-[11px] text-[#5F6368]">
                                      <Clock
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                      {formatTimestamp(gap.created_at)}
                                    </span>
                                  </div>

                                  <p
                                    className={`mt-2.5 text-[15px] leading-relaxed ${
                                      gap.resolved
                                        ? "text-[#5F6368] line-through"
                                        : "font-medium text-[#1F1F1F]"
                                    }`}
                                  >
                                    &ldquo;{gap.question}&rdquo;
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleGapResolved(gap)
                                  }
                                  disabled={isUpdating}
                                  className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-medium transition-colors disabled:opacity-60 ${
                                    gap.resolved
                                      ? "border border-[#DCE3F0] bg-white text-[#1F1F1F] hover:bg-[#F0F4F9]"
                                      : "bg-[#E8F0FE] text-[#0B57D0] hover:bg-[#D3E3FD]"
                                  }`}
                                >
                                  {isUpdating ? (
                                    <Loader2
                                      className="h-3.5 w-3.5 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : gap.resolved ? (
                                    <RotateCcw
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Check
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    {gap.resolved ? "Reopen" : "Mark Resolved"}
                                  </span>
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* Offer Creation Studio Card (Paste | Upload | Draft with AI) */
          <section className="studio-card animate-fade-in-up rounded-[24px] p-5 sm:p-7">
            <div className="flex flex-col gap-3 border-b border-[#E5EAF3] pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-[19px] font-medium text-[#1F1F1F]">
                  New offer document
                </h2>
                <p className="mt-0.5 text-sm text-[#5F6368]">
                  Paste text, upload a PDF/Word file, draft with AI, or try the
                  BrightMinds Academy demo.
                </p>
              </div>

              {/* Single unmistakable 1-click M3 Filled Tonal Demo CTA (pinned across all modes) */}
              <button
                type="button"
                onClick={handleLoadDemoAndCreate}
                disabled={isDemoLoading || isSubmitting}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-[#D3E3FD] px-5 text-sm font-medium text-[#041E49] transition-colors hover:bg-[#C2D7FC] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDemoLoading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Loading Demo...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Load Demo Offer</span>
                  </>
                )}
              </button>
            </div>

            {/* M3 Segmented Mode Tabs */}
            <div className="mt-5">
              <div
                className="inline-flex w-full items-center gap-1 rounded-full bg-[#EAF0FA] p-1 sm:w-auto"
                role="tablist"
                aria-label="Choose how to add your offer"
              >
                {(
                  [
                    { id: "paste", label: "Paste Text", icon: FileText },
                    { id: "upload", label: "Upload File", icon: Upload },
                    { id: "draft", label: "Draft with AI", icon: Sparkles },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const isActive = creationMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setCreationMode(tab.id)}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors sm:flex-none sm:px-4 sm:text-[13px] ${
                        isActive
                          ? "bg-[#D3E3FD] text-[#041E49] shadow-2xs"
                          : "text-[#444746] hover:text-[#1F1F1F]"
                      }`}
                    >
                      <Icon
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode 1: Paste Text (+ Unified Review State) */}
            {creationMode === "paste" && (
              <form onSubmit={handleFormSubmit} className="mt-5 space-y-5">
                {reviewBanner && (
                  <div className="animate-fade-in-up rounded-2xl border border-[#D3E3FD] bg-[#E8F0FE] p-3.5 text-[#041E49]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#0B57D0]"
                          aria-hidden="true"
                        />
                        <p className="text-[13px] leading-relaxed font-medium">
                          {reviewBanner.message}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReviewBanner(null)}
                        aria-label="Dismiss notice"
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[#041E49]/70 transition-colors hover:bg-[#D3E3FD] hover:text-[#041E49]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    {reviewBanner.warning && (
                      <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#FDE293] bg-[#FEF7E0] px-3 py-2 text-xs text-[#7A4100]">
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B06000]"
                          aria-hidden="true"
                        />
                        <span>{reviewBanner.warning}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="business-name"
                      className="block text-[13px] font-medium text-[#444746]"
                    >
                      Business Name
                    </label>
                    <input
                      id="business-name"
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g., BrightMinds Academy"
                      maxLength={120}
                      className="mt-1.5 w-full rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3.5 py-2.5 text-[15px] text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="offer-title"
                      className="block text-[13px] font-medium text-[#444746]"
                    >
                      Offer Title
                    </label>
                    <input
                      id="offer-title"
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Spring Term Coding Bootcamp — Fee Letter"
                      maxLength={160}
                      className="mt-1.5 w-full rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3.5 py-2.5 text-[15px] text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="offer-content"
                      className="block text-[13px] font-medium text-[#444746]"
                    >
                      Offer Text <span className="text-[#0B57D0]">*</span>
                    </label>
                    <span className="text-xs text-[#5F6368]">
                      {content.length.toLocaleString()} / 50,000
                    </span>
                  </div>
                  <textarea
                    id="offer-content"
                    rows={10}
                    required
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Paste your fee letter, service estimate, medical package, refund terms, schedule, or rate card here..."
                    maxLength={50000}
                    className="mt-1.5 w-full resize-y rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-4 py-3 text-[15px] leading-relaxed text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                  />
                </div>

                {/* Collapsible Follow-up & Next Step Details (Optional) */}
                <div className="overflow-hidden rounded-2xl border border-[#DCE3F0] bg-[#F8FAFE]">
                  <button
                    type="button"
                    onClick={() => setShowFollowUpConfig((prev) => !prev)}
                    aria-expanded={showFollowUpConfig}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#EFF4FC]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E8F0FE] text-[#0B57D0]">
                        <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[13px] font-medium text-[#1F1F1F]">
                            Follow-up &amp; Next Step Details (Optional)
                          </span>
                          {configuredFollowUpFieldsCount > 0 && (
                            <span className="rounded-full bg-[#E6F4EA] px-2 py-0.5 text-[10px] font-medium text-[#137333]">
                              {configuredFollowUpFieldsCount} set
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-[#5F6368]">
                          WhatsApp, email, payment/booking link &amp; customer
                          next step
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#5F6368] transition-transform duration-200 ${
                        showFollowUpConfig ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {showFollowUpConfig && (
                    <div className="grid grid-cols-1 gap-4 border-t border-[#E5EAF3] bg-white p-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="contact-whatsapp"
                          className="block text-xs font-medium text-[#444746]"
                        >
                          WhatsApp Number
                        </label>
                        <input
                          id="contact-whatsapp"
                          type="text"
                          value={contactWhatsapp}
                          onChange={(e) => setContactWhatsapp(e.target.value)}
                          placeholder="e.g., +919876543210"
                          maxLength={40}
                          className="mt-1 w-full rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-xs font-medium text-[#444746]"
                        >
                          Contact Email
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="e.g., admissions@brightminds.in"
                          maxLength={120}
                          className="mt-1 w-full rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="next-step-url"
                          className="block text-xs font-medium text-[#444746]"
                        >
                          Payment / Booking Link
                        </label>
                        <input
                          id="next-step-url"
                          type="url"
                          value={nextStepUrl}
                          onChange={(e) => setNextStepUrl(e.target.value)}
                          placeholder="https://rzp.io/l/... or booking URL"
                          maxLength={500}
                          className="mt-1 w-full rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="next-step-label"
                          className="block text-xs font-medium text-[#444746]"
                        >
                          Next Step Instruction
                        </label>
                        <input
                          id="next-step-label"
                          type="text"
                          value={nextStepLabel}
                          onChange={(e) => setNextStepLabel(e.target.value)}
                          placeholder="e.g., Confirm enrollment & receive UPI deposit instructions"
                          maxLength={160}
                          className="mt-1 w-full rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#F2B8B5] bg-[#FCE8E6] px-4 py-3 text-xs font-medium text-[#B3261E]"
                  >
                    {formError}
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-[#5F6368]">
                    Answers are grounded strictly in the text you provide.
                  </p>

                  <button
                    type="submit"
                    disabled={isSubmitting || isDemoLoading || !content.trim()}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-6 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#0842A0] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-[#E3E3E3] disabled:text-[#5F6368] sm:w-auto"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Creating Link...</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-4 w-4" aria-hidden="true" />
                        <span>Create Shareable Link</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Mode 2: Upload File (PDF / DOCX / DOC / TXT / MD) */}
            {creationMode === "upload" && (
              <OfferFileUploader
                disabled={isDemoLoading || isSubmitting}
                onExtracted={handleFileExtracted}
              />
            )}

            {/* Mode 3: Guided AI Offer Drafting */}
            {creationMode === "draft" && (
              <OfferDraftBuilder
                businessName={businessName}
                onBusinessNameChange={setBusinessName}
                offerTitle={title}
                onOfferTitleChange={setTitle}
                draftState={draftState}
                onDraftStateChange={setDraftState}
                disabled={isDemoLoading || isSubmitting}
                onDraftGenerated={handleDraftGenerated}
              />
            )}
          </section>
        )}
      </main>

      {activeOffer && (
        <OfferDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          businessName={activeOffer.business_name}
          offerTitle={activeOffer.title}
          content={activeOffer.content}
        />
      )}
    </div>
  );
}
