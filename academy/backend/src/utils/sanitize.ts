import sanitizeHtml from 'sanitize-html';

/**
 * Strips all HTML tags and dangerous payloads from plain-text inputs,
 * while restoring harmless punctuation entities (&, ', ") so React renders them cleanly.
 */
export function sanitizePlainText(input: string | null | undefined): string {
  if (!input) return '';
  const stripped = sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
  });
  return stripped
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .trim();
}

/**
 * Validates that a user-submitted URL uses strictly http: or https: protocol.
 * Blocks javascript:, data:, vbscript:, file: injection vectors.
 */
export function sanitizeHttpUrl(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Allow internal uploaded slide PDFs/decks, slide images, and class videos served by our API
  if (
    /^\/api\/uploads\/(slides|videos|images)\/[a-zA-Z0-9._-]+$/.test(trimmed) &&
    !trimmed.includes('..')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Formats Nigerian or international phone/WhatsApp numbers into clean 234XXXXXXXXXX digits.
 */
export function formatNigerianWhatsAppNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('234') && digits.length >= 13) {
    return digits;
  }
  if (digits.startsWith('0') && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  if (digits.length === 10 && /^[789]/.test(digits)) {
    return `234${digits}`;
  }
  return digits;
}

/**
 * Builds a pre-filled WhatsApp wa.me deep link for fallback outreach.
 */
export function buildWhatsAppDeepLink(phoneNumber: string, message: string): string {
  const formatted = formatNigerianWhatsAppNumber(phoneNumber);
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}
