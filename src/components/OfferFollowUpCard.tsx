"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
  X,
} from "lucide-react";
import { useLocale } from "@/lib/i18n";
import {
  extractWhatsAppDigits,
  formatE164,
  GLOBAL_DIAL_CODES,
} from "@/lib/phone";
import type {
  CreateCustomerResponseRequest,
  CustomerResponse,
  CustomerResponseAction,
  Offer,
} from "@/lib/types";

interface OfferFollowUpCardProps {
  isOpen: boolean;
  onClose: () => void;
  offer: Offer;
  savedResponse: CustomerResponse | null;
  onResponseSaved: (response: CustomerResponse | null) => void;
}

interface RespondApiSuccess {
  response: CustomerResponse;
}

interface ApiErrorPayload {
  error?: string;
}

function formatReceiptTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Just now";
  }
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function copyToClipboard(text: string): Promise<boolean> {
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

export function OfferFollowUpCard({
  isOpen,
  onClose,
  offer,
  savedResponse,
  onResponseSaved,
}: OfferFollowUpCardProps) {
  const { t } = useLocale();
  const [selectedAction, setSelectedAction] =
    useState<CustomerResponseAction>("accepted");
  const [customerName, setCustomerName] = useState("");
  const [dialCode, setDialCode] = useState("+1");
  const [customerContact, setCustomerContact] = useState("");
  const [note, setNote] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedReceipt, setCopiedReceipt] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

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
    if (isOpen) {
      setError(null);
      if (savedResponse) {
        closeButtonRef.current?.focus();
      }
    }
  }, [isOpen, savedResponse]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedName = customerName.trim();
    const formattedContact = formatE164(dialCode, customerContact);
    const trimmedNote = note.trim();

    if (!trimmedName) {
      setError("Please enter your name.");
      return;
    }
    if (formattedContact.length < 3) {
      setError("Please enter a valid phone/WhatsApp number or email.");
      return;
    }

    setError(null);
    setIsSubmitting(true);

    const payload: CreateCustomerResponseRequest = {
      action: selectedAction,
      customer_name: trimmedName,
      customer_contact: formattedContact,
      ...(trimmedNote ? { note: trimmedNote } : {}),
    };

    try {
      const res = await fetch(
        `/api/offers/${encodeURIComponent(offer.id)}/respond`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const errPayload = (await res
          .json()
          .catch(() => ({}))) as ApiErrorPayload;
        throw new Error(
          errPayload.error ||
            "Could not submit your confirmation. Please try again."
        );
      }

      const data = (await res.json()) as RespondApiSuccess;
      onResponseSaved(data.response);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network error while sending confirmation."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetReceipt = () => {
    onResponseSaved(null);
    setSelectedAction("accepted");
    setError(null);
  };

  const isAcceptedReceipt = savedResponse?.action === "accepted";

  const businessDigits = extractWhatsAppDigits(offer.contact_whatsapp);
  const confirmationMessage = savedResponse
    ? isAcceptedReceipt
      ? `Hi ${offer.business_name}, I have accepted your offer "${offer.title}".\nName: ${savedResponse.customer_name}\nContact: ${savedResponse.customer_contact}\nReference ID: ${savedResponse.reference_code}${savedResponse.note ? `\nNote: ${savedResponse.note}` : ""}`
      : `Hi ${offer.business_name}, I requested a callback regarding "${offer.title}".\nName: ${savedResponse.customer_name}\nContact: ${savedResponse.customer_contact}\nReference ID: ${savedResponse.reference_code}${savedResponse.note ? `\nNote: ${savedResponse.note}` : ""}`
    : "";

  const whatsappHref = businessDigits
    ? `https://wa.me/${businessDigits}?text=${encodeURIComponent(confirmationMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(confirmationMessage)}`;

  const emailSubject = savedResponse
    ? `${isAcceptedReceipt ? "Offer Accepted" : "Callback Request"}: ${offer.title} (Ref ${savedResponse.reference_code})`
    : "";
  const emailHref = `mailto:${encodeURIComponent(offer.contact_email?.trim() || "")}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(confirmationMessage)}`;

  const receiptSummaryText = savedResponse
    ? [
        `Show Me — ${isAcceptedReceipt ? "Offer Acceptance Receipt" : "Callback Request Receipt"}`,
        `Business: ${offer.business_name}`,
        `Offer: ${offer.title}`,
        `Reference ID: ${savedResponse.reference_code}`,
        `Customer: ${savedResponse.customer_name} (${savedResponse.customer_contact})`,
        savedResponse.note ? `Note: ${savedResponse.note}` : null,
        offer.next_step_label ? `Next Step: ${offer.next_step_label}` : null,
        `Time: ${formatReceiptTime(savedResponse.created_at)}`,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  const handleCopyReceipt = async () => {
    if (!receiptSummaryText) {
      return;
    }
    const ok = await copyToClipboard(receiptSummaryText);
    if (ok) {
      setCopiedReceipt(true);
      window.setTimeout(() => setCopiedReceipt(false), 2400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-end sm:items-stretch"
      role="dialog"
      aria-modal="true"
      aria-labelledby="followup-sheet-title"
    >
      {/* Backdrop */}
      <div
        className="animate-backdrop-in fixed inset-0 bg-[#0B1B3B]/45 backdrop-blur-[3px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Google M3 Slide-Over Sheet / Mobile Bottom Sheet */}
      <div className="animate-drawer-in relative z-10 flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-[28px] bg-white shadow-[0_12px_36px_rgba(11,27,59,0.28)] sm:h-full sm:max-h-none sm:max-w-lg sm:rounded-none sm:border-l sm:border-[#DCE3F0]">
        <div className="mx-auto mt-3 h-1 w-8 rounded-full bg-[#C4C7C5] sm:hidden" />

        {savedResponse ? (
          /* RECEIPT HEADER */
          <div
            className={`px-5 py-5 text-white sm:px-6 ${
              isAcceptedReceipt
                ? "bg-gradient-to-r from-[#0D5B27] via-[#137333] to-[#1E8E3E]"
                : "bg-gradient-to-r from-[#0B2559] via-[#0B57D0] to-[#1A73E8]"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 backdrop-blur-xs">
                  {isAcceptedReceipt ? (
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <PhoneCall className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
                <div>
                  <p className="text-xs font-medium text-white/80">
                    {t.verifiedReceipt}
                  </p>
                  <h2
                    id="followup-sheet-title"
                    className="font-display mt-0.5 text-lg font-medium"
                  >
                    {isAcceptedReceipt
                      ? t.offerAccepted
                      : t.callbackRequestedBadge}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-white/25 bg-white/15 px-3 py-0.5 font-mono text-xs font-semibold tracking-wider text-white">
                      {savedResponse.reference_code}
                    </span>
                    <span className="text-[11px] text-white/80">
                      {formatReceiptTime(savedResponse.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={onClose}
                aria-label="Close confirmation receipt"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus:ring-2 focus:ring-white/60 focus:outline-none"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          /* ACTION SHEET HEADER */
          <div className="flex items-start justify-between gap-3 border-b border-[#DCE3F0] bg-gradient-to-r from-[#F4F8FF] to-white px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B57D0]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span dir="auto">{offer.business_name}</span>
              </span>
              <h2
                id="followup-sheet-title"
                className="font-display mt-0.5 text-lg font-medium text-[#1F1F1F]"
              >
                {t.takeNextStep}
              </h2>
              <p dir="auto" className="mt-0.5 truncate text-xs text-[#5F6368]">
                {offer.title}
              </p>
            </div>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              aria-label="Close next step sheet"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#444746] transition-colors hover:bg-[#E8F0FE] hover:text-[#1F1F1F] focus:ring-2 focus:ring-[#1A73E8] focus:outline-none"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {savedResponse ? (
            /* STATE B: VERIFIED CONFIRMATION RECEIPT */
            <div className="animate-fade-in-up space-y-5">
              <div className="grid grid-cols-1 gap-3 rounded-2xl border border-[#DCE3F0] bg-[#F8FAFE] p-4 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium tracking-wide text-[#5F6368] uppercase">
                    Submitted by
                  </p>
                  <p dir="auto" className="mt-0.5 font-medium text-[#1F1F1F]">
                    {savedResponse.customer_name}
                  </p>
                  <p dir="auto" className="text-xs text-[#444746]">
                    {savedResponse.customer_contact}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium tracking-wide text-[#5F6368] uppercase">
                    Sent to
                  </p>
                  <p dir="auto" className="mt-0.5 font-medium text-[#1F1F1F]">
                    {offer.business_name}
                  </p>
                  <p dir="auto" className="truncate text-xs text-[#444746]">
                    {offer.title}
                  </p>
                </div>
                {savedResponse.note && (
                  <div className="border-t border-[#E5EAF3] pt-2.5 sm:col-span-2">
                    <p className="text-[11px] font-medium tracking-wide text-[#5F6368] uppercase">
                      Your Note
                    </p>
                    <p
                      dir="auto"
                      className="mt-0.5 text-xs leading-relaxed text-[#1F1F1F]"
                    >
                      {savedResponse.note}
                    </p>
                  </div>
                )}
              </div>

              {/* Next Steps Checklist */}
              <div>
                <p className="text-xs font-medium tracking-wide text-[#5F6368] uppercase">
                  Next steps
                </p>
                <ul className="mt-2.5 space-y-2.5 text-sm text-[#1F1F1F]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#137333]"
                      aria-hidden="true"
                    />
                    <span>
                      Your confirmation is live on{" "}
                      <span className="font-medium">{offer.business_name}</span>
                      &apos;s dashboard under reference{" "}
                      <span className="font-mono font-medium text-[#0B57D0]">
                        {savedResponse.reference_code}
                      </span>
                      .
                    </span>
                  </li>

                  {offer.next_step_label && (
                    <li className="flex items-start gap-2.5">
                      <ArrowRight
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#0B57D0]"
                        aria-hidden="true"
                      />
                      <span dir="auto">{offer.next_step_label}</span>
                    </li>
                  )}

                  {(offer.contact_email || offer.contact_whatsapp) && (
                    <li className="flex items-start gap-2.5 text-xs text-[#444746]">
                      <Mail
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5F6368]"
                        aria-hidden="true"
                      />
                      <span>
                        Direct business contact:{" "}
                        {[offer.contact_whatsapp, offer.contact_email]
                          .filter(Boolean)
                          .join(" • ")}
                      </span>
                    </li>
                  )}
                </ul>
              </div>

              {/* Multi-Channel Confirmation Actions: Payment/Booking URL + WhatsApp + Email + Copy */}
              <div className="flex flex-col gap-2.5 pt-1">
                {offer.next_step_url && (
                  <a
                    href={offer.next_step_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#0B57D0] px-5 text-sm font-medium text-white transition-colors hover:bg-[#0842A0]"
                  >
                    <span>Open Payment / Booking Link</span>
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}

                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-colors ${
                    offer.next_step_url
                      ? "bg-[#E6F4EA] text-[#137333] hover:bg-[#CEEAD6]"
                      : "bg-[#137333] text-white hover:bg-[#0D5B27]"
                  }`}
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{t.sendWhatsAppConfirmation}</span>
                </a>

                <a
                  href={emailHref}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#E8F0FE] px-5 text-sm font-medium text-[#0B57D0] transition-colors hover:bg-[#D3E3FD]"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>{t.emailConfirmation}</span>
                </a>

                <button
                  type="button"
                  onClick={() => void handleCopyReceipt()}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-[#DCE3F0] bg-white px-5 text-sm font-medium text-[#1F1F1F] transition-colors hover:bg-[#F0F4F9]"
                >
                  {copiedReceipt ? (
                    <>
                      <Check
                        className="h-4 w-4 text-[#137333]"
                        aria-hidden="true"
                      />
                      <span className="text-[#137333]">{t.receiptCopied}</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-4 w-4" aria-hidden="true" />
                      <span>{t.copyReceiptSummary}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="border-t border-[#E5EAF3] pt-3">
                <button
                  type="button"
                  onClick={handleResetReceipt}
                  className="text-xs font-medium text-[#5F6368] transition-colors hover:text-[#0B57D0]"
                >
                  Need to update your details or submit another request?
                </button>
              </div>
            </div>
          ) : (
            /* STATE A: ACCEPT / CALLBACK FORM */
            <form
              id="offer-followup-form"
              onSubmit={handleSubmit}
              className="space-y-5"
            >
              {offer.next_step_label && (
                <div
                  dir="auto"
                  className="rounded-2xl border border-[#D3E3FD] bg-[#E8F0FE] px-4 py-3 text-[13px] leading-relaxed text-[#041E49]"
                >
                  <span className="font-medium text-[#0B57D0]">
                    Next step:{" "}
                  </span>
                  {offer.next_step_label}
                </div>
              )}

              {/* Segmented choice: Accept Offer & Proceed | Request a Callback */}
              <div>
                <span className="block text-xs font-medium text-[#444746]">
                  How would you like to proceed?
                </span>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setSelectedAction("accepted")}
                    className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left transition-all ${
                      selectedAction === "accepted"
                        ? "border-[#137333] bg-[#E6F4EA]/80 text-[#0D5B27] ring-1 ring-[#137333]/25"
                        : "border-[#DCE3F0] bg-white text-[#444746] hover:bg-[#F8FAFE]"
                    }`}
                  >
                    <CheckCircle2
                      className={`h-5 w-5 shrink-0 ${
                        selectedAction === "accepted"
                          ? "text-[#137333]"
                          : "text-[#5F6368]"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {t.acceptOfferProceed}
                      </p>
                      <p className="text-[11px] opacity-80">
                        Confirm &amp; get Reference ID
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setSelectedAction("callback_requested")}
                    className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left transition-all ${
                      selectedAction === "callback_requested"
                        ? "border-[#0B57D0] bg-[#E8F0FE] text-[#041E49] ring-1 ring-[#0B57D0]/25"
                        : "border-[#DCE3F0] bg-white text-[#444746] hover:bg-[#F8FAFE]"
                    }`}
                  >
                    <PhoneCall
                      className={`h-5 w-5 shrink-0 ${
                        selectedAction === "callback_requested"
                          ? "text-[#0B57D0]"
                          : "text-[#5F6368]"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {t.requestCallback}
                      </p>
                      <p className="text-[11px] opacity-80">
                        Speak with the business
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="followup-name"
                    className="block text-xs font-medium text-[#444746]"
                  >
                    Your Name <span className="text-[#0B57D0]">*</span>
                  </label>
                  <input
                    id="followup-name"
                    type="text"
                    dir="auto"
                    required
                    disabled={isSubmitting}
                    maxLength={100}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g., Alex Rivera"
                    className="mt-1.5 w-full rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3.5 py-2.5 text-[15px] text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="followup-contact"
                    className="block text-xs font-medium text-[#444746]"
                  >
                    Phone / WhatsApp or Email{" "}
                    <span className="text-[#0B57D0]">*</span>
                  </label>
                  <div className="mt-1.5 flex items-stretch gap-2">
                    <select
                      value={dialCode}
                      onChange={(e) => setDialCode(e.target.value)}
                      disabled={isSubmitting}
                      aria-label="Country dial code"
                      className="w-[106px] shrink-0 rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-2.5 py-2.5 text-xs font-medium text-[#1F1F1F] focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                    >
                      {GLOBAL_DIAL_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      id="followup-contact"
                      type="text"
                      dir="auto"
                      required
                      disabled={isSubmitting}
                      maxLength={100}
                      value={customerContact}
                      onChange={(e) => setCustomerContact(e.target.value)}
                      placeholder="415 555 0192 or alex@example.com"
                      className="w-full min-w-0 rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3.5 py-2.5 text-[15px] text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="followup-note"
                    className="block text-xs font-medium text-[#444746]"
                  >
                    Note / Preferred Time{" "}
                    <span className="font-normal text-[#5F6368]">
                      (optional)
                    </span>
                  </label>
                  <textarea
                    id="followup-note"
                    dir="auto"
                    rows={3}
                    disabled={isSubmitting}
                    maxLength={500}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      selectedAction === "accepted"
                        ? "e.g., Ready to proceed with the initial deposit today"
                        : "e.g., Please call or email between 2:00 PM and 5:00 PM"
                    }
                    className="mt-1.5 w-full resize-none rounded-xl border border-[#DCE3F0] bg-[#F8FAFE] px-3.5 py-2.5 text-sm text-[#1F1F1F] placeholder:text-[#5F6368]/70 transition-colors focus:border-[#1A73E8] focus:bg-white focus:ring-2 focus:ring-[#1A73E8]/20 focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-[#F2B8B5] bg-[#FCE8E6] px-3.5 py-2.5 text-xs font-medium text-[#B3261E]"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              {/* Privacy & Data Transparency Notice */}
              <p className="flex items-center gap-1.5 text-[11px] text-[#5F6368]">
                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {t.privacyNoticePrefix} {offer.business_name}.{" "}
                  {t.privacyNoticeSuffix}
                </span>
              </p>
            </form>
          )}
        </div>

        {/* Sticky Sheet Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-[#DCE3F0] bg-white px-5 py-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6">
          {savedResponse ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-full items-center justify-center rounded-full bg-[#EAF0FA] px-5 text-sm font-medium text-[#041E49] transition-colors hover:bg-[#D3E3FD] sm:w-auto"
            >
              {t.backToQa}
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="inline-flex h-10 items-center justify-center rounded-full border border-[#DCE3F0] bg-white px-5 text-sm font-medium text-[#444746] transition-colors hover:bg-[#F0F4F9]"
              >
                {t.cancel}
              </button>

              <button
                type="submit"
                form="offer-followup-form"
                disabled={
                  isSubmitting ||
                  !customerName.trim() ||
                  customerContact.trim().length < 3
                }
                className={`inline-flex h-10 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium text-white transition-colors focus:ring-2 focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed disabled:bg-[#E3E3E3] disabled:text-[#5F6368] ${
                  selectedAction === "accepted"
                    ? "bg-[#137333] hover:bg-[#0D5B27] focus:ring-[#137333]"
                    : "bg-[#0B57D0] hover:bg-[#0842A0] focus:ring-[#1A73E8]"
                }`}
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Sending...</span>
                  </>
                ) : selectedAction === "accepted" ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t.confirmAcceptance}</span>
                  </>
                ) : (
                  <>
                    <PhoneCall className="h-4 w-4" aria-hidden="true" />
                    <span>{t.sendCallbackRequest}</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
