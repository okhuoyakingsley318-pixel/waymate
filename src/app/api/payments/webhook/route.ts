import { NextResponse } from "next/server";
import { verifySignature, parsePaymentEvent, processPaymentEvent } from "@/lib/payments/webhook";
import { supabasePaymentStore } from "@/lib/payments/supabase-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET ?? "";
  // Signature is computed over the RAW body, so read text before parsing.
  const raw = await request.text();

  if (!verifySignature(raw, request.headers.get("x-paystack-signature"), secret)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }

  try {
    const outcome = await processPaymentEvent("paystack", parsePaymentEvent(body), supabasePaymentStore());
    return NextResponse.json({ received: true, outcome });
  } catch {
    // 500 makes the provider retry; the idempotency check makes retries safe.
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
}
