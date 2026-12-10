"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Starts checkout for a quoted request. Amount and reference are created here
 * on the server from the admin's quote; nothing price-related comes from the browser.
 * Provider shown is Paystack (candidate, pending owner approval).
 */
export async function startPayment(formData: FormData) {
  const reference = String(formData.get("reference") ?? "");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  // RLS: a student can only read their own request.
  const { data: req } = await supabase
    .from("waybill_requests")
    .select("id,status,quoted_fee,currency,public_reference")
    .eq("public_reference", reference)
    .single();
  if (!req || req.status !== "AWAITING_PAYMENT" || req.quoted_fee === null) {
    redirect(`/account/requests/${reference}?error=not-payable`);
  }

  const secret = process.env.PAYMENT_PROVIDER_SECRET_KEY;
  if (!secret) redirect(`/account/requests/${reference}?error=payments-not-configured`);

  const admin = createAdminClient();
  const providerReference = `WMP-${randomUUID()}`;
  const amount = Number(req.quoted_fee);

  const { error: insertError } = await admin.from("payments").insert({
    user_id: user.id,
    waybill_request_id: req.id,
    amount,
    currency: req.currency,
    provider: "paystack",
    provider_reference: providerReference,
    status: "pending",
  });
  if (insertError) redirect(`/account/requests/${reference}?error=payment-failed`);

  const res = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: user.email,
      amount: Math.round(amount * 100), // kobo
      currency: req.currency,
      reference: providerReference,
      callback_url: `${process.env.NEXT_PUBLIC_APP_URL}/account/requests/${reference}`,
    }),
  });
  const json = (await res.json().catch(() => null)) as { status?: boolean; data?: { authorization_url?: string } } | null;
  if (!res.ok || !json?.status || !json.data?.authorization_url) {
    await admin.from("payments").update({ status: "failed" }).eq("provider_reference", providerReference);
    redirect(`/account/requests/${reference}?error=payment-failed`);
  }
  // The redirect back is NOT proof of payment; only the signed webhook marks it paid.
  redirect(json.data.authorization_url);
}
