export interface CountryDialCode {
  code: string;
  country: string;
  label: string;
}

export const GLOBAL_DIAL_CODES: readonly CountryDialCode[] = [
  { code: "+1", country: "US/CA", label: "US/CA (+1)" },
  { code: "+44", country: "UK", label: "UK (+44)" },
  { code: "+91", country: "IN", label: "IN (+91)" },
  { code: "+971", country: "UAE", label: "UAE (+971)" },
  { code: "+49", country: "DE", label: "DE (+49)" },
  { code: "+33", country: "FR", label: "FR (+33)" },
  { code: "+34", country: "ES", label: "ES (+34)" },
  { code: "+61", country: "AU", label: "AU (+61)" },
  { code: "+65", country: "SG", label: "SG (+65)" },
  { code: "+81", country: "JP", label: "JP (+81)" },
  { code: "+55", country: "BR", label: "BR (+55)" },
  { code: "+52", country: "MX", label: "MX (+52)" },
  { code: "+966", country: "SA", label: "SA (+966)" },
  { code: "+31", country: "NL", label: "NL (+31)" },
  { code: "+39", country: "IT", label: "IT (+39)" },
  { code: "+82", country: "KR", label: "KR (+82)" },
] as const;

export function isEmailContact(value: string): boolean {
  const trimmed = value.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

/**
 * Formats a user contact input into E.164 when it looks like a phone number.
 * Leaves email addresses and already `+`-prefixed numbers intact.
 */
export function formatE164(dialCode: string, localInput: string): string {
  const trimmed = localInput.trim();
  if (!trimmed) {
    return "";
  }
  if (isEmailContact(trimmed) || trimmed.includes("@")) {
    return trimmed;
  }
  if (trimmed.startsWith("+")) {
    const digits = trimmed.replace(/\D/g, "");
    return digits ? `+${digits}` : trimmed;
  }
  const digits = trimmed.replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) {
    return trimmed;
  }
  const cleanDial = dialCode.startsWith("+")
    ? `+${dialCode.replace(/\D/g, "")}`
    : `+${dialCode.replace(/\D/g, "")}`;
  return `${cleanDial}${digits}`;
}

/**
 * Extracts a numeric digit string suitable for https://wa.me/<digits>
 * Returns null if the value is an email or has fewer than 7 digits.
 */
export function extractWhatsAppDigits(value?: string): string | null {
  if (!value) {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || isEmailContact(trimmed) || trimmed.includes("@")) {
    return null;
  }
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 7 ? digits : null;
}

/**
 * Splits an existing E.164 number into a matching dial code from GLOBAL_DIAL_CODES + local part.
 */
export function splitDialCode(raw: string): { dialCode: string; local: string } {
  const trimmed = raw.trim();
  if (!trimmed || !trimmed.startsWith("+")) {
    return { dialCode: "+1", local: trimmed };
  }
  // Match longest dial code first (+971 before +91 / +1)
  const sorted = [...GLOBAL_DIAL_CODES].sort(
    (a, b) => b.code.length - a.code.length
  );
  for (const entry of sorted) {
    if (trimmed.startsWith(entry.code)) {
      return {
        dialCode: entry.code,
        local: trimmed.slice(entry.code.length).trim(),
      };
    }
  }
  return { dialCode: "+1", local: trimmed };
}
