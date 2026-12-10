import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { canTransition, type Actor, type FulfillmentType, type WaybillStatus } from "@/lib/domain/status";

export interface MoveResult {
  ok: boolean;
  error?: string;
}

const HANDOVER_EVENT: Partial<Record<WaybillStatus, string>> = {
  COLLECTED: "collected",
  STORED_READY_FOR_PICKUP: "ready_for_pickup",
  DELIVERED: "delivered",
  PICKED_UP: "picked_up",
  ISSUE_REPORTED: "issue",
};

/**
 * The one place status changes happen for admin/agent actions.
 * Callers must have authenticated the user and (for agents) confirmed the assignment.
 * Uses optimistic concurrency so two simultaneous updates cannot both succeed.
 */
export async function moveStatus(args: {
  requestId: string;
  to: WaybillStatus;
  actor: Exclude<Actor, "student">;
  actorId: string | null;
  note?: string;
  evidencePath?: string;
}): Promise<MoveResult> {
  const db = createAdminClient();
  const { data: r } = await db
    .from("waybill_requests")
    .select("id,status,fulfillment_type")
    .eq("id", args.requestId)
    .single();
  if (!r) return { ok: false, error: "Request not found." };

  const check = canTransition(r.status as WaybillStatus, args.to, args.actor, r.fulfillment_type as FulfillmentType);
  if (!check.ok) return { ok: false, error: check.reason };

  const { data: updated, error } = await db
    .from("waybill_requests")
    .update({ status: args.to })
    .eq("id", r.id)
    .eq("status", r.status) // concurrency guard
    .select("id");
  if (error || !updated?.length) return { ok: false, error: "The request changed. Refresh and try again." };

  const handover = HANDOVER_EVENT[args.to];
  if (handover && args.actorId) {
    await db.from("package_handover_events").insert({
      waybill_request_id: r.id,
      event_type: handover,
      actor_id: args.actorId,
      notes: args.note ?? null,
      evidence_path: args.evidencePath ?? null,
    });
  }
  if (args.to === "DELIVERED" || args.to === "PICKED_UP") {
    await db.from("agent_assignments").update({ completed_at: new Date().toISOString() }).eq("waybill_request_id", r.id).is("completed_at", null);
  }
  await audit(args.actorId, "status_change", "waybill_request", r.id, { from: r.status, to: args.to, actor: args.actor, note: args.note });
  return { ok: true };
}

export async function audit(actorId: string | null, action: string, entityType: string, entityId: string, metadata: Record<string, unknown> = {}) {
  const db = createAdminClient();
  await db.from("audit_logs").insert({ actor_id: actorId, action, entity_type: entityType, entity_id: entityId, metadata });
}
