import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Provider-agnostic webhook handling. Paystack signs the raw body with
 * HMAC-SHA512 using the secret key (header: x-paystack-signature). If the owner
 * picks another provider, change `verifySignature` only.
 */
export function verifySignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface PaymentEvent {
  eventId: string;
  type: string;
  reference: string;
  amountMinor: number; // kobo
  currency: string;
  success: boolean;
}

/** Parse a Paystack-shaped charge event. Returns null for events we don't act on. */
export function parsePaymentEvent(body: any): PaymentEvent | null {
  if (!body || typeof body !== "object") return null;
  const data = body.data;
  if (!data || typeof data.reference !== "string") return null;
  if (body.event !== "charge.success") return null;
  const amountMinor = Number(data.amount);
  if (!Number.isInteger(amountMinor) || amountMinor < 0) return null;
  return {
    eventId: String(data.id ?? `${body.event}:${data.reference}`),
    type: body.event,
    reference: data.reference,
    amountMinor,
    currency: String(data.currency ?? "NGN"),
    success: data.status === "success",
  };
}

export interface PaymentRecord {
  providerReference: string;
  status: "pending" | "success" | "failed" | "abandoned" | "refunded";
  amountMinor: number;
  currency: string;
  waybillRequestId: string | null;
}

/** Storage port so the logic is testable without a database. */
export interface PaymentStore {
  /** Returns true if newly recorded, false if this event was already processed. */
  recordEventOnce(provider: string, eventId: string): Promise<boolean>;
  findPayment(reference: string): Promise<PaymentRecord | null>;
  /** Atomically mark payment success and move the request AWAITING_PAYMENT -> PAID. */
  markPaid(reference: string): Promise<void>;
  flagMismatch(reference: string, note: string): Promise<void>;
}

export type WebhookOutcome =
  | "ignored"
  | "duplicate"
  | "unknown_payment"
  | "amount_mismatch"
  | "already_paid"
  | "paid";

/**
 * Amount and currency are checked against OUR stored payment record
 * (created server-side from the admin quote), never against client input.
 * Duplicate deliveries are ignored via recordEventOnce + the already-paid check.
 */
export async function processPaymentEvent(
  provider: string,
  event: PaymentEvent | null,
  store: PaymentStore,
): Promise<WebhookOutcome> {
  if (!event || !event.success) return "ignored";

  const firstTime = await store.recordEventOnce(provider, event.eventId);
  if (!firstTime) return "duplicate";

  const payment = await store.findPayment(event.reference);
  if (!payment) return "unknown_payment";
  if (payment.status === "success") return "already_paid";

  if (payment.amountMinor !== event.amountMinor || payment.currency !== event.currency) {
    await store.flagMismatch(event.reference, "Amount or currency differs from quoted payment; held for review.");
    return "amount_mismatch";
  }

  await store.markPaid(event.reference);
  return "paid";
}
