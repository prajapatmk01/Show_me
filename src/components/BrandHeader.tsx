"use client";

import Link from "next/link";
import { Globe } from "lucide-react";
import type { ReactNode } from "react";
import { LOCALE_OPTIONS, useLocale, type Locale } from "@/lib/i18n";

interface BrandHeaderProps {
  rightSlot?: ReactNode;
  showDashboardLink?: boolean;
  compact?: boolean;
}

function ShowMeBrandMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-8 w-8 shrink-0"
      aria-hidden="true"
    >
      {/* Clean document frame in Google Blue */}
      <path
        d="M8.5 4.5H18.5L23.5 9.5V25C23.5 26.3807 22.3807 27.5 21 27.5H8.5C7.11929 27.5 6 26.3807 6 25V7C6 5.61929 7.11929 4.5 8.5 4.5Z"
        fill="#E8F0FE"
        stroke="#4285F4"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {/* Folded corner accent in Google Red */}
      <path
        d="M18 4.5V9.5C18 10.0523 18.4477 10.5 19 10.5H23.5"
        stroke="#EA4335"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Document text lines */}
      <path
        d="M10 15H16.5"
        stroke="#4285F4"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M10 19.25H14.5"
        stroke="#FBBC04"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Verified sparkle / citation mark in Google Green */}
      <circle cx="22.5" cy="21.5" r="5" fill="#FFFFFF" />
      <path
        d="M22.5 17.5L23.62 20.38L26.5 21.5L23.62 22.62L22.5 25.5L21.38 22.62L18.5 21.5L21.38 20.38L22.5 17.5Z"
        fill="#34A853"
      />
    </svg>
  );
}

export function BrandHeader({
  rightSlot,
  showDashboardLink = false,
  compact = false,
}: BrandHeaderProps) {
  const { locale, setLocale, t } = useLocale();

  return (
    <header className="sticky top-0 z-30 border-b border-[#DCE3F0]/90 bg-white/85 shadow-[0_1px_12px_-4px_rgba(15,23,42,0.08)] backdrop-blur-xl">
      {/* Razor-thin 3px Google 4-color gradient accent strip */}
      <div className="google-accent-bar h-[3px] w-full" aria-hidden="true" />

      <div
        className={`mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 ${
          compact ? "h-14" : "h-16"
        }`}
      >
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-2.5 rounded-lg focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none"
        >
          <ShowMeBrandMark />
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="font-display truncate text-[19px] font-medium tracking-tight text-[#1F1F1F]">
              Show Me
            </span>
            <span className="hidden rounded-full border border-[#D3E3FD] bg-[#E8F0FE] px-2.5 py-0.5 text-[11px] font-medium text-[#0B57D0] sm:inline-flex">
              {t.brandBadge}
            </span>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          {/* Compact M3 UI Language Switcher Pill */}
          <div className="relative inline-flex h-9 items-center rounded-full border border-[#DCE3F0] bg-[#F8FAFE] px-2.5 transition-colors hover:border-[#B6CDF8] hover:bg-[#E8F0FE]/60">
            <Globe
              className="pointer-events-none h-3.5 w-3.5 shrink-0 text-[#0B57D0]"
              aria-hidden="true"
            />
            <select
              value={locale}
              onChange={(event) => setLocale(event.target.value as Locale)}
              aria-label="Interface language"
              className="cursor-pointer bg-transparent py-1 pr-1 pl-1.5 text-xs font-medium text-[#1F1F1F] focus:outline-none"
            >
              {LOCALE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {rightSlot}
          {showDashboardLink && (
            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-full border border-[#DCE3F0] bg-white px-3.5 text-xs font-medium text-[#1F1F1F] transition-colors hover:border-[#C2D7FC] hover:bg-[#F0F4F9] focus:ring-2 focus:ring-[#1A73E8] focus:ring-offset-2 focus:outline-none sm:px-4 sm:text-sm"
            >
              {t.forBusinesses}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
