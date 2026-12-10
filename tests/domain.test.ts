import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { canTransition, nextAgentActions } from "../src/lib/domain/status";
import { generatePublicReference, isValidReference } from "../src/lib/domain/reference";
import { normalizeNigerianPhone } from "../src/lib/domain/phone";
import {
  verifySignature,
  parsePaymentEvent,
  processPaymentEvent,
  type PaymentStore,
  type PaymentRecord,
} from "../src/lib/payments/webhook";

// ---------- status transitions
test("students and agents cannot mark requests PAID", () => {
  assert.equal(canTransition("AWAITING_PAYMENT", "PAID", "student", "hostel_delivery").ok, false);
  assert.equal(canTransition("AWAITING_PAYMENT", "PAID", "agent", "hostel_delivery").ok, false);
  assert.equal(canTransition("AWAITING_PAYMENT", "PAID", "admin", "hostel_delivery").ok, false);
  assert.equal(canTransition("AWAITING_PAYMENT", "PAID", "system", "hostel_delivery").ok, true);
});

test("cannot skip payment", () => {
  assert.equal(canTransition("REQUESTED", "ASSIGNED", "admin", "hostel_delivery").ok, false);
  assert.equal(canTransition("REQUESTED", "PAID", "system", "hostel_delivery").ok, false);
});

test("hostel delivery path", () => {
  assert.equal(canTransition("COLLECTED", "OUT_FOR_DELIVERY", "agent", "hostel_delivery").ok, true);
  assert.equal(canTransition("COLLECTED", "STORED_READY_FOR_PICKUP", "agent", "hostel_delivery").ok, false);
  assert.equal(canTransition("OUT_FOR_DELIVERY", "DELIVERED", "agent", "hostel_delivery").ok, true);
});

test("collection point path", () => {
  assert.equal(canTransition("COLLECTED", "STORED_READY_FOR_PICKUP", "agent", "collection_point").ok, true);
  assert.equal(canTransition("COLLECTED", "OUT_FOR_DELIVERY", "agent", "collection_point").ok, false);
  assert.equal(canTransition("STORED_READY_FOR_PICKUP", "PICKED_UP", "agent", "collection_point").ok, true);
  assert.equal(canTransition("STORED_READY_FOR_PICKUP", "DELIVERED", "agent", "collection_point").ok, false);
});

test("terminal states are final; cancel only early; agents cannot cancel", () => {
  assert.equal(canTransition("DELIVERED", "CANCELLED", "admin", "hostel_delivery").ok, false);
  assert.equal(canTransition("COLLECTING", "CANCELLED", "admin", "hostel_delivery").ok, false);
  assert.equal(canTransition("PAID", "CANCELLED", "admin", "hostel_delivery").ok, true);
  assert.equal(canTransition("PAID", "CANCELLED", "agent", "hostel_delivery").ok, false);
});

test("issues: agent can raise, only admin resolves", () => {
  assert.equal(canTransition("COLLECTING", "ISSUE_REPORTED", "agent", "hostel_delivery").ok, true);
  assert.equal(canTransition("ISSUE_REPORTED", "COLLECTING", "agent", "hostel_delivery").ok, false);
  assert.equal(canTransition("ISSUE_REPORTED", "COLLECTING", "admin", "hostel_delivery").ok, true);
});

test("agent next actions", () => {
  assert.deepEqual(nextAgentActions("ASSIGNED", "hostel_delivery"), ["COLLECTING"]);
  assert.deepEqual(nextAgentActions("COLLECTED", "collection_point"), ["STORED_READY_FOR_PICKUP"]);
  assert.deepEqual(nextAgentActions("PAID", "hostel_delivery"), []);
});

// ---------- references
test("references are well-formed and non-sequential", () => {
  const refs = new Set<string>();
  for (let i = 0; i < 2000; i++) {
    const r = generatePublicReference(new Date("2026-12-10T00:00:00Z"));
    assert.ok(isValidReference(r), r);
    assert.ok(r.startsWith("WM-2026-"));
    refs.add(r);
  }
  assert.equal(refs.size, 2000);
  assert.equal(isValidReference("WM-2026-12"), false);
});

// ---------- phone
test("Nigerian phone normalisation", () => {
  assert.equal(normalizeNigerianPhone("08031234567"), "+2348031234567");
  assert.equal(normalizeNigerianPhone("+234 803 123 4567"), "+2348031234567");
  assert.equal(normalizeNigerianPhone("2348031234567"), "+2348031234567");
  assert.equal(normalizeNigerianPhone("0123456789"), null);
  assert.equal(normalizeNigerianPhone("12345"), null);
});

// ---------- webhook
const SECRET = "test-secret";
const sign = (body: string) => createHmac("sha512", SECRET).update(body).digest("hex");

test("webhook signature", () => {
  const body = JSON.stringify({ event: "charge.success" });
  assert.equal(verifySignature(body, sign(body), SECRET), true);
  assert.equal(verifySignature(body, sign(body + "x"), SECRET), false);
  assert.equal(verifySignature(body, null, SECRET), false);
  assert.equal(verifySignature(body, sign(body), ""), false);
});

function memoryStore(payment: PaymentRecord | null) {
  const seen = new Set<string>();
  const state = { paidCalls: 0, mismatches: 0, payment };
  const store: PaymentStore = {
    async recordEventOnce(p, id) {
      const k = `${p}:${id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    },
    async findPayment() {
      return state.payment;
    },
    async markPaid() {
      state.paidCalls++;
      if (state.payment) state.payment = { ...state.payment, status: "success" };
    },
    async flagMismatch() {
      state.mismatches++;
    },
  };
  return { store, state };
}

const goodPayment = (): PaymentRecord => ({
  providerReference: "ref1",
  status: "pending",
  amountMinor: 250000,
  currency: "NGN",
  waybillRequestId: "w1",
});
const evt = (over: Record<string, unknown> = {}) =>
  parsePaymentEvent({
    event: "charge.success",
    data: { id: 99, reference: "ref1", amount: 250000, currency: "NGN", status: "success", ...over },
  });

test("webhook: success marks paid once; duplicate delivery is safe", async () => {
  const { store, state } = memoryStore(goodPayment());
  assert.equal(await processPaymentEvent("paystack", evt(), store), "paid");
  assert.equal(await processPaymentEvent("paystack", evt(), store), "duplicate");
  assert.equal(state.paidCalls, 1);
});

test("webhook: same payment under a new event id does not pay twice", async () => {
  const { store, state } = memoryStore(goodPayment());
  await processPaymentEvent("paystack", evt(), store);
  assert.equal(await processPaymentEvent("paystack", evt({ id: 100 }), store), "already_paid");
  assert.equal(state.paidCalls, 1);
});

test("webhook: amount mismatch is held, not paid", async () => {
  const { store, state } = memoryStore(goodPayment());
  assert.equal(await processPaymentEvent("paystack", evt({ amount: 100 }), store), "amount_mismatch");
  assert.equal(state.paidCalls, 0);
  assert.equal(state.mismatches, 1);
});

test("webhook: unknown reference and non-success events are not paid", async () => {
  const { store, state } = memoryStore(null);
  assert.equal(await processPaymentEvent("paystack", evt(), store), "unknown_payment");
  assert.equal(await processPaymentEvent("paystack", evt({ status: "failed" }), store), "ignored");
  assert.equal(state.paidCalls, 0);
  assert.equal(parsePaymentEvent({ event: "transfer.success", data: { reference: "x" } }), null);
});

// ---------- pickup codes
import { pickupCode, verifyPickupCode } from "../src/lib/domain/pickup";
test("pickup code is stable, 6 digits, and reference/secret specific", () => {
  const a = pickupCode("WM-2026-ABC123", "s1");
  assert.match(a, /^\d{6}$/);
  assert.equal(a, pickupCode("WM-2026-ABC123", "s1"));
  assert.notEqual(a, pickupCode("WM-2026-ABC124", "s1"));
  assert.equal(verifyPickupCode("WM-2026-ABC123", a, "s1"), true);
  assert.equal(verifyPickupCode("WM-2026-ABC123", "000000" === a ? "111111" : "000000", "s1"), false);
  assert.equal(verifyPickupCode("WM-2026-ABC123", a, "other"), false);
  assert.throws(() => pickupCode("x", ""));
});
