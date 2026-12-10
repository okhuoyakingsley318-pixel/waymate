"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { moveStatus } from "@/lib/services/waybill";
import { verifyPickupCode } from "@/lib/domain/pickup";
import type { FormState } from "@/app/actions/auth";

const schema = z.object({
  id: z.string().uuid(),
  to: z.enum(["COLLECTING", "COLLECTED", "STORED_READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED", "PICKED_UP", "ISSUE_REPORTED"]),
  note: z.string().trim().max(500).optional(),
  pickup_code: z.string().trim().optional(),
});

/** Agents can only act on jobs assigned to them. */
export async function agentUpdate(_prev: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser(["agent"]);
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid update." };
  const { id, to, note, pickup_code } = parsed.data;

  const db = createAdminClient();
  const { data: job } = await db.from("waybill_requests").select("id,public_reference,assigned_agent_id").eq("id", id).single();
  if (!job || job.assigned_agent_id !== user.id) return { error: "This job is not assigned to you." };

  if (to === "ISSUE_REPORTED" && !note) return { error: "Please describe the issue." };

  if (to === "PICKED_UP") {
    const secret = process.env.PICKUP_CODE_SECRET ?? "";
    if (!secret) return { error: "Pickup codes are not configured. Contact an admin." };
    if (!pickup_code || !verifyPickupCode(job.public_reference, pickup_code, secret)) {
      return { error: "The pickup code is incorrect." };
    }
  }

  const res = await moveStatus({ requestId: id, to, actor: "agent", actorId: user.id, note });
  if (!res.ok) return { error: res.error };

  if (to === "COLLECTING") {
    await db.from("agent_assignments").update({ accepted_at: new Date().toISOString() }).eq("waybill_request_id", id).eq("agent_id", user.id).is("accepted_at", null);
  }
  revalidatePath("/agent");
  revalidatePath(`/agent/jobs/${id}`);
  return { message: "Updated." };
}
