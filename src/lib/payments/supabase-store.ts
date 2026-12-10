import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/services/waybill";
import type { PaymentStore } from "@/lib/payments/webhook";

/** Supabase-backed PaymentStore. Uses the service role: only call from the verified webhook route. */
export function supabasePaymentStore(): PaymentStore {
  const db = createAdminClient();
  return {
    async recordEventOnce(provider, eventId) {
      const { error } = await db.from("payment_webhook_events").insert({ provider, event_id: eventId });
      if (!error) return true;
      if (error.code === "23505") return false; // already processed
      throw error;
    },

    async findPayment(reference) {
      const { data } = await db
        .from("payments")
        .select("provider_reference,status,amount,currency,waybill_request_id")
        .eq("provider_reference", reference)
        .maybeSingle();
      if (!data) return null;
      return {
        providerReference: data.provider_reference,
        status: data.status,
        amountMinor: Math.round(Number(data.amount) * 100),
        currency: data.currency,
        waybillRequestId: data.waybill_request_id,
      };
    },

    async markPaid(reference) {
      const now = new Date().toISOString();
      // Only flips a payment that is not already successful.
      const { data: p } = await db
        .from("payments")
        .update({ status: "success", verified_at: now })
        .eq("provider_reference", reference)
        .neq("status", "success")
        .select("waybill_request_id")
        .maybeSingle();
      if (!p?.waybill_request_id) return;

      await db
        .from("waybill_requests")
        .update({ status: "PAID" })
        .eq("id", p.waybill_request_id)
        .eq("status", "AWAITING_PAYMENT");
      await audit(null, "payment_verified", "waybill_request", p.waybill_request_id, { provider_reference: reference });
    },

    async flagMismatch(reference, note) {
      const { data: p } = await db.from("payments").select("waybill_request_id").eq("provider_reference", reference).maybeSingle();
      await audit(null, "payment_mismatch", "payment", reference, { note, waybill_request_id: p?.waybill_request_id ?? null });
    },
  };
}
