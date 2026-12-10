import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * One-time-style pickup code derived from the request reference and a server secret.
 * Nothing is stored; the student sees it on their request page once the package is
 * ready, and the agent must enter it to record the handover.
 */
export function pickupCode(reference: string, secret: string): string {
  if (!secret) throw new Error("PICKUP_CODE_SECRET is not set");
  const h = createHmac("sha256", secret).update(`pickup:${reference}`).digest();
  const n = h.readUInt32BE(0) % 1_000_000;
  return n.toString().padStart(6, "0");
}

export function verifyPickupCode(reference: string, input: string, secret: string): boolean {
  const expected = Buffer.from(pickupCode(reference, secret));
  const given = Buffer.from(input.trim());
  return expected.length === given.length && timingSafeEqual(expected, given);
}
