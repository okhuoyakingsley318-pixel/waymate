/**
 * Normalise a Nigerian mobile number to E.164 (+234XXXXXXXXXX).
 * Accepts 080..., 234..., +234..., with spaces or dashes. Returns null if invalid.
 */
export function normalizeNigerianPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "");
  let national: string | null = null;
  if (/^\+234\d{10}$/.test(digits)) national = digits.slice(4);
  else if (/^234\d{10}$/.test(digits)) national = digits.slice(3);
  else if (/^0\d{10}$/.test(digits)) national = digits.slice(1);
  if (!national || !/^[789]\d{9}$/.test(national)) return null;
  return `+234${national}`;
}

export function lastFour(phone: string): string {
  return phone.replace(/\D/g, "").slice(-4);
}
