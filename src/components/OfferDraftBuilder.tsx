"use client";

import { useState } from "react";
import { AlertCircle, Check, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import type {
  DraftOfferRequest,
  DraftOfferResponse,
  OfferCategory,
} from "@/lib/types";

export interface DraftFormState {
  category: OfferCategory;
  summary: string;
  pricing_and_taxes: string;
  schedule_or_validity: string;
  refund_or_cancellation: string;
  additional_terms: string;
}

export const INITIAL_DRAFT_STATE: DraftFormState = {
  category: "coaching_education",
  summary: "",
  pricing_and_taxes: "",
  schedule_or_validity: "",
  refund_or_cancellation: "",
  additional_terms: "",
};

interface CategoryPreset {
  id: OfferCategory;
  label: string;
  summaryPlaceholder: string;
}

const CATEGORY_PRESETS: readonly CategoryPreset[] = [
  {
    id: "coaching_education",
    label: "Coaching / Education",
    summaryPlaceholder:
      "e.g., 8-week Full-Stack & AI Bootcamp, live online Mon/Wed/Fri + Saturday lab, max 25 students, 1:1 mentor hours, completion certificate...",
  },
  {
    id: "clinic_healthcare",
    label: "Clinic / Healthcare",
    summaryPlaceholder:
      "e.g., Preventive health or dental package including diagnostic scan, lab panel, treatment plan, follow-up visits, and specialist consultation...",
  },
  {
    id: "freelance_services",
    label: "Freelance / Services",
    summaryPlaceholder:
      "e.g., Fixed-scope 8-page responsive website redesign in Figma + Next.js, 2 rounds of revisions, CMS handoff, and 14 days post-launch support...",
  },
  {
    id: "local_business",
    label: "Local Business / Quote",
    summaryPlaceholder:
      "e.g., Full interior renovation or painting quote for a 1,500 sq ft residence including materials, labor, site cleanup, and 1-year workmanship warranty...",
  },
  {
    id: "custom",
    label: "Custom",
    summaryPlaceholder:
      "Describe what you are offering, inclusions, deliverables, or terms in plain words (any language)...",
  },
] as const;

interface OfferDraftBuilderProps {
  businessName: string;
  onBusinessNameChange: (value: string) => void;
  offerTitle: string;
  onOfferTitleChange: (value: string) => void;
  draftState: DraftFormState;
  onDraftStateChange: (next: DraftFormState) => void;
  disabled?: boolean;
  onDraftGenerated: (result: DraftOfferResponse) => void;
}

interface ApiErrorPayload {
  error?: string;
}

export function OfferDraftBuilder({
  businessName,
  onBusinessNameChange,
  offerTitle,
  onOfferTitleChange,
  draftState,
  onDraftStateChange,
  disabled = false,
  onDraftGenerated,
}: OfferDraftBuilderProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activePreset =
    CATEGORY_PRESETS.find((p) => p.id === draftState.category) ??
    CATEGORY_PRESETS[0];

  const isBusy = isGenerating || disabled;

  const updateField = <K extends keyof DraftFormState>(
    key: K,
    value: DraftFormState[K]
  ) => {
    onDraftStateChange({ ...draftState, [key]: value });
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmedBusiness = businessName.trim();
    const trimmedSummary = draftState.summary.trim();

    if (!trimmedBusiness) {
      setError("Please enter your business name before generating a draft.");
      return;
    }

    if (trimmedSummary.length < 10) {
      setError(
        "Please share at least a short sentence (10+ characters) describing what you are offering."
      );
      return;
    }

    setIsGenerating(true);

    const payload: DraftOfferRequest = {
      category: draftState.category,
      business_name: trimmedBusiness,
      summary: trimmedSummary,
      ...(offerTitle.trim() ? { offer_title: offerTitle.trim() } : {}),
      ...(draftState.pricing_and_taxes.trim()
        ? { pricing_and_taxes: draftState.pricing_and_taxes.trim() }
        : {}),
      ...(draftState.schedule_or_validity.trim()
        ? { schedule_or_validity: draftState.schedule_or_validity.trim() }
        : {}),
      ...(draftState.refund_or_cancellation.trim()
        ? { refund_or_cancellation: draftState.refund_or_cancellation.trim() }
        : {}),
      ...(draftState.additional_terms.trim()
        ? { additional_terms: draftState.additional_terms.trim() }
        : {}),
    };

    try {
      const res = await fetch("/api/offers/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = (await res
          .json()
          .catch(() => ({}))) as ApiErrorPayload;
        throw new Error(
          errBody.error ||
            "Could not generate your offer draft right now. Please try again."
        );
      }

      const data = (await res.json()) as DraftOfferResponse;
      onDraftGenerated(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while drafting your offer."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-5 space-y-5">
      {/* Category Preset Chips */}
      <div>
        <span className="block text-[13px] font-medium text-[#444746]">
          Offer Type
        </span>
        <div
          className="mt-2 flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Offer category preset"
        >
          {CATEGORY_PRESETS.map((preset) => {
            const selected = draftState.category === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={isBusy}
                onClick={() => updateField("category", preset.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors focus:ring-2 focus:ring-[#1A73E8] focus:outline-none disabled:opacity-60 ${
                  selected
                    ? "border border-[#D3E3FD] bg-[#D3E3FD] text-[#041E49]"
                    : "border border-[#DADCE0] bg-white text-[#444746] hover:bg-[#F0F4F9] hover:text-[#1F1F1F]"
                }`}
              >
                {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                <span>{preset.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Business Name + Optional Offer Title (synced with Paste tab) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="draft-business-name"
            className="block text-[13px] font-medium text-[#444746]"
          >
            Business Name <span className="text-[#0B57D0]">*</span>
          </label>
          <input
            id="draft-business-name"
            type="text"
            dir="auto"
            required
            disabled={isBusy}
            value={businessName}
            onChange={(e) => onBusinessNameChange(e.target.value)}
            placeholder="e.g., NorthStar Studio or BrightMinds Academy"
            maxLength={120}
            className="mt-1.5 w-full rounded-xl border border-[#DADCE0] bg-white px-3.5 py-2.5 text-[15px] text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none disabled:bg-[#F8F9FA]"
          />
        </div>

        <div>
          <label
            htmlFor="draft-offer-title"
            className="block text-[13px] font-medium text-[#444746]"
          >
            Offer Title{" "}
            <span className="font-normal text-[#5F6368]">(optional)</span>
          </label>
          <input
            id="draft-offer-title"
            type="text"
            dir="auto"
            disabled={isBusy}
            value={offerTitle}
            onChange={(e) => onOfferTitleChange(e.target.value)}
            placeholder="Leave blank to auto-generate a clear title"
            maxLength={160}
            className="mt-1.5 w-full rounded-xl border border-[#DADCE0] bg-white px-3.5 py-2.5 text-[15px] text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none disabled:bg-[#F8F9FA]"
          />
        </div>
      </div>

      {/* Required Summary */}
      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor="draft-summary"
            className="block text-[13px] font-medium text-[#444746]"
          >
            What are you offering? <span className="text-[#0B57D0]">*</span>
          </label>
          <span className="text-xs text-[#5F6368]">
            {draftState.summary.length.toLocaleString()} / 6,000
          </span>
        </div>
        <textarea
          id="draft-summary"
          dir="auto"
          rows={4}
          required
          disabled={isBusy}
          value={draftState.summary}
          onChange={(e) => updateField("summary", e.target.value)}
          placeholder={activePreset.summaryPlaceholder}
          maxLength={6000}
          className="mt-1.5 w-full resize-y rounded-xl border border-[#DADCE0] bg-white px-4 py-3 text-[15px] leading-relaxed text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none disabled:bg-[#F8F9FA]"
        />
      </div>

      {/* Optional 2x2 Structured Details */}
      <div className="rounded-2xl border border-[#E3E3E3] bg-[#F8F9FA] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-[#1F1F1F]">
            Optional details
          </span>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#5F6368]">
            <ShieldCheck
              className="h-3.5 w-3.5 text-[#137333]"
              aria-hidden="true"
            />
            <span>
              Leave blank if not decided — AI never invents missing policies.
            </span>
          </span>
        </div>

        <div className="mt-3.5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="draft-pricing"
              className="block text-xs font-medium text-[#444746]"
            >
              Pricing &amp; Taxes
            </label>
            <textarea
              id="draft-pricing"
              dir="auto"
              rows={2}
              disabled={isBusy}
              value={draftState.pricing_and_taxes}
              onChange={(e) => updateField("pricing_and_taxes", e.target.value)}
              placeholder="e.g., $2,400 USD (incl. VAT/GST/sales tax); 30% deposit via Stripe, bank transfer, or UPI"
              maxLength={2000}
              className="mt-1 w-full resize-y rounded-xl border border-[#DADCE0] bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none disabled:bg-[#F8F9FA]"
            />
          </div>

          <div>
            <label
              htmlFor="draft-schedule"
              className="block text-xs font-medium text-[#444746]"
            >
              Schedule or Validity
            </label>
            <textarea
              id="draft-schedule"
              dir="auto"
              rows={2}
              disabled={isBusy}
              value={draftState.schedule_or_validity}
              onChange={(e) =>
                updateField("schedule_or_validity", e.target.value)
              }
              placeholder="e.g., 6-week timeline starting Jan 12; quote valid for 15 days"
              maxLength={2000}
              className="mt-1 w-full resize-y rounded-xl border border-[#DADCE0] bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none disabled:bg-[#F8F9FA]"
            />
          </div>

          <div>
            <label
              htmlFor="draft-refund"
              className="block text-xs font-medium text-[#444746]"
            >
              Refund or Cancellation
            </label>
            <textarea
              id="draft-refund"
              dir="auto"
              rows={2}
              disabled={isBusy}
              value={draftState.refund_or_cancellation}
              onChange={(e) =>
                updateField("refund_or_cancellation", e.target.value)
              }
              placeholder="e.g., 100% refund before kickoff; 50% within first 14 days; non-refundable thereafter"
              maxLength={2000}
              className="mt-1 w-full resize-y rounded-xl border border-[#DADCE0] bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none disabled:bg-[#F8F9FA]"
            />
          </div>

          <div>
            <label
              htmlFor="draft-additional"
              className="block text-xs font-medium text-[#444746]"
            >
              Additional Terms
            </label>
            <textarea
              id="draft-additional"
              dir="auto"
              rows={2}
              disabled={isBusy}
              value={draftState.additional_terms}
              onChange={(e) => updateField("additional_terms", e.target.value)}
              placeholder="e.g., Support Mon–Fri 9 AM–6 PM; revisions, equipment, or warranty terms"
              maxLength={4000}
              className="mt-1 w-full resize-y rounded-xl border border-[#DADCE0] bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none disabled:bg-[#F8F9FA]"
            />
          </div>
        </div>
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

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#5F6368]">
          Your draft opens in the editor so you can verify every line before
          creating a link.
        </p>

        <button
          type="submit"
          disabled={
            isBusy || !businessName.trim() || draftState.summary.trim().length < 10
          }
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0842A0] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-[#E3E3E3] disabled:text-[#5F6368] sm:w-auto"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Drafting Offer...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Generate Draft</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
