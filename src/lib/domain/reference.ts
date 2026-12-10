import { randomInt } from "node:crypto";

// Unambiguous alphabet: no 0/O/1/I.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Non-sequential public reference, e.g. WM-2026-K7P4QX.
 * The database also generates one by default and enforces uniqueness;
 * callers must retry on unique-violation.
 */
export function generatePublicReference(now: Date = new Date()): string {
  let suffix = "";
  for (let i = 0; i < 6; i++) suffix += ALPHABET[randomInt(ALPHABET.length)];
  return `WM-${now.getUTCFullYear()}-${suffix}`;
}

export const REFERENCE_PATTERN = /^WM-\d{4}-[A-Z0-9]{6}$/;

export function isValidReference(ref: string): boolean {
  return REFERENCE_PATTERN.test(ref.trim().toUpperCase());
}
