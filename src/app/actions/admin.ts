"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { feeSchema } from "@/lib/validation/waybill";
import { canTransition, type FulfillmentType, type WaybillStatus } from "@/lib/domain/status";
import { moveStatus, audit } from "@/lib/services/waybill";

async function adminOnly() {
  const { user } = await requireUser(["admin", "super_admin"]);
  return user;
}

export async function quoteFee(formData: FormData) {
  const user = await adminOnly();
  const id = z.string().uuid().parse(formData.get("id"));
  const parsed = feeSchema.safeParse({ fee: formData.get("fee") });
  if (!parsed.success) return;

  const db = createAdminClient();
  const { data: r } = await db.from("waybill_requests").select("status,fulfillment_type").eq("id", id).single();
  if (!r) return;
  if (!canTransition(r.status as WaybillStatus, "AWAITING_PAYMENT", "admin", r.fulfillment_type as FulfillmentType).ok) return;

  await db.from("waybill_requests").update({ quoted_fee: parsed.data.fee, currency: "NGN" }).eq("id", id).eq("status", "REQUESTED");
  const res = await moveStatus({ requestId: id, to: "AWAITING_PAYMENT", actor: "admin", actorId: user.id, note: `Fee quoted: NGN ${parsed.data.fee}` });
  if (res.ok) await audit(user.id, "fee_quoted", "waybill_request", id, { fee: parsed.data.fee });
  revalidatePath(`/admin/requests/${id}`);
  revalidatePath("/admin");
}

export async function assignAgent(formData: FormData) {
  const user = await adminOnly();
  const id = z.string().uuid().parse(formData.get("id"));
  const agentId = z.string().uuid().parse(formData.get("agent_id"));

  const db = createAdminClient();
  // The chosen user must really hold the agent role.
  const { data: role } = await db.from("user_roles").select("id").eq("user_id", agentId).eq("role", "agent").maybeSingle();
  if (!role) return;

  const { data: r } = await db.from("waybill_requests").select("status").eq("id", id).single();
  if (!r || r.status !== "PAID") return; // assignment only after verified payment

  await db.from("waybill_requests").update({ assigned_agent_id: agentId }).eq("id", id);
  await db.from("agent_assignments").insert({ waybill_request_id: id, agent_id: agentId, assigned_by: user.id });
  await moveStatus({ requestId: id, to: "ASSIGNED", actor: "admin", actorId: user.id, note: "Agent assigned" });
  revalidatePath(`/admin/requests/${id}`);
  revalidatePath("/admin");
}

export async function adminSetStatus(formData: FormData) {
  const user = await adminOnly();
  const id = z.string().uuid().parse(formData.get("id"));
  const to = z.enum(["COLLECTING", "COLLECTED", "STORED_READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED", "PICKED_UP", "ISSUE_REPORTED"]).parse(formData.get("to"));
  const note = String(formData.get("note") ?? "").slice(0, 500) || undefined;
  await moveStatus({ requestId: id, to, actor: "admin", actorId: user.id, note });
  revalidatePath(`/admin/requests/${id}`);
  revalidatePath("/admin");
}

export async function cancelRequest(formData: FormData) {
  const user = await adminOnly();
  const id = z.string().uuid().parse(formData.get("id"));
  const reason = z.string().trim().min(3, "A reason is required").max(500).safeParse(formData.get("reason"));
  if (!reason.success) return; // reason is mandatory
  await moveStatus({ requestId: id, to: "CANCELLED", actor: "admin", actorId: user.id, note: reason.data });
  revalidatePath(`/admin/requests/${id}`);
  revalidatePath("/admin");
}
