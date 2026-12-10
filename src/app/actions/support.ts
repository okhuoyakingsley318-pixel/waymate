"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/app/actions/auth";

const schema = z.object({
  reference: z.string().min(1),
  category: z.enum(["delayed", "damaged", "missing", "wrong_details", "payment", "other"]),
  description: z.string().trim().min(3, "Please describe the problem").max(1000),
});

export async function reportIssue(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in again." };

  // RLS limits this lookup to the student's own requests.
  const { data: req } = await supabase.from("waybill_requests").select("id").eq("public_reference", parsed.data.reference).single();
  if (!req) return { error: "Request not found." };

  const { error } = await supabase.from("support_issues").insert({
    waybill_request_id: req.id,
    reported_by: user.id,
    category: parsed.data.category,
    description: parsed.data.description,
  });
  if (error) return { error: "Could not send your report. Please try again." };
  revalidatePath(`/account/requests/${parsed.data.reference}`);
  return { message: "Thanks. Our team has your report and will contact you." };
}
