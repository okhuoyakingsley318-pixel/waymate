"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { waybillSchema } from "@/lib/validation/waybill";
import { generatePublicReference } from "@/lib/domain/reference";
import type { FormState } from "@/app/actions/auth";

export async function createWaybillRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in?next=/waybill");

  const parsed = waybillSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: "Please fix the highlighted fields.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const v = parsed.data;

  // Keep the profile in step with what the student told us (RLS: own row only).
  await supabase
    .from("profiles")
    .update({ full_name: v.full_name, phone: v.phone, matric_number: v.matric_number ?? null })
    .eq("id", user.id);

  // student_id comes from the session, never from the form. Status, fee and agent are fixed by RLS.
  const row = {
    student_id: user.id,
    contact_phone: v.phone,
    courier_name: v.courier_name,
    collection_location: v.collection_location,
    tracking_number: v.tracking_number ?? null,
    sender_name: v.sender_name ?? null,
    package_description: v.package_description,
    fulfillment_type: v.fulfillment_type,
    delivery_address: v.delivery_address ?? null,
    special_instructions: v.special_instructions ?? null,
  };

  // The database generates the reference by default; retry with an app-generated one on the rare collision.
  let reference: string | null = null;
  for (let attempt = 0; attempt < 4 && !reference; attempt++) {
    const payload = attempt === 0 ? row : { ...row, public_reference: generatePublicReference() };
    const { data, error } = await supabase.from("waybill_requests").insert(payload).select("public_reference").single();
    if (!error) reference = data.public_reference;
    else if (error.code !== "23505") return { error: "We could not save your request. Please try again." };
  }
  if (!reference) return { error: "We could not save your request. Please try again." };

  redirect(`/account/requests/${reference}?created=1`);
}
