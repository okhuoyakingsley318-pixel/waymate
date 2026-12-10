"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidReference } from "@/lib/domain/reference";
import { lastFour } from "@/lib/domain/phone";
import { STATUS_LABELS, type WaybillStatus } from "@/lib/domain/status";

export interface TrackState {
  error?: string;
  result?: { reference: string; status: string; updates: { status: string; at: string }[] };
}

// Best-effort per-instance throttle. For production, back this with a shared store
// (for example Upstash Redis or a Supabase table) because serverless instances do not share memory.
const hits = new Map<string, { count: number; reset: number }>();
function limited(key: string, max = 8, windowMs = 10 * 60 * 1000) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { count: 1, reset: now + windowMs });
    return false;
  }
  h.count++;
  return h.count > max;
}

const GENERIC = "We could not find a request with those details.";

export async function trackRequest(_prev: TrackState, formData: FormData): Promise<TrackState> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(`track:${ip}`)) return { error: "Too many attempts. Please wait a few minutes and try again." };

  const reference = String(formData.get("reference") ?? "").trim().toUpperCase();
  const code = String(formData.get("phone_last4") ?? "").trim();
  if (!isValidReference(reference) || !/^\d{4}$/.test(code)) return { error: GENERIC };

  const admin = createAdminClient();
  const { data: r } = await admin
    .from("waybill_requests")
    .select("id,status,contact_phone,public_reference")
    .eq("public_reference", reference)
    .maybeSingle();

  // Same message whether the reference or the verification code is wrong.
  if (!r || lastFour(r.contact_phone) !== code) return { error: GENERIC };

  const { data: events } = await admin
    .from("waybill_status_events")
    .select("new_status,created_at")
    .eq("waybill_request_id", r.id)
    .order("created_at");

  return {
    result: {
      reference: r.public_reference,
      status: STATUS_LABELS[r.status as WaybillStatus],
      updates: (events ?? []).map((e) => ({ status: STATUS_LABELS[e.new_status as WaybillStatus], at: e.created_at })),
    },
  };
}
