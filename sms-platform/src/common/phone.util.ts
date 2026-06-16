import { parsePhoneNumberFromString } from 'libphonenumber-js';

/**
 * Normalise a raw phone string to E.164 (the dedup primary key everywhere).
 * Returns null when the number can't be parsed/validated.
 */
export function toE164(raw: string, defaultCountry?: string): string | null {
  if (!raw) return null;
  const parsed = parsePhoneNumberFromString(
    raw.trim(),
    defaultCountry as never,
  );
  if (!parsed || !parsed.isValid()) return null;
  return parsed.number; // E.164
}

/** ISO alpha-2 country for a number, or null. */
export function countryFor(e164: string): string | null {
  const parsed = parsePhoneNumberFromString(e164);
  return parsed?.country ?? null;
}
