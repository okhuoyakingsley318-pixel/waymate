import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { StatusBadge } from "@/components/StatusBadge";
import { ReportIssueForm } from "@/components/ReportIssueForm";
import { startPayment } from "@/app/actions/payment";
import { pickupCode } from "@/lib/domain/pickup";
import { formatDate, formatNaira } from "@/lib/format";
import { STATUS_LABELS, type WaybillStatus } from "@/lib/domain/status";

export const metadata: Metadata = { title: "Request details" };

const errors: Record<string, string> = {
  "not-payable": "This request is not ready for payment.",
  "payments-not-configured": "Online payment is not available yet. Our team will contact you with payment instructions.",
  "payment-failed": "We could not start your payment. Please try again.",
};

export default async function RequestDetail({
  params,
  searchParams,
}: {
  params: Promise<{ ref: string }>;
  searchParams: Promise<{ created?: string; error?: string }>;
}) {
  const { ref } = await params;
  const sp = await searchParams;
  const { supabase } = await requireUser();

  // RLS guarantees only the owner can read this row.
  const { data: r } = await supabase.from("waybill_requests").select("*").eq("public_reference", ref).single();
  if (!r) notFound();

  const [{ data: events }, { data: payments }] = await Promise.all([
    supabase.from("waybill_status_events").select("new_status,created_at").eq("waybill_request_id", r.id).order("created_at"),
    supabase.from("payments").select("amount,status,created_at,provider_reference").eq("waybill_request_id", r.id).order("created_at", { ascending: false }),
  ]);

  const status = r.status as WaybillStatus;

  return (
    <div className="max-w-2xl space-y-6">
      {sp.created && (
        <p role="status" className="rounded-xl bg-mint/60 p-4">
          Request received. Your reference is <strong>{r.public_reference}</strong>. Our team will review it and send you the fee.
        </p>
      )}
      {sp.error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{errors[sp.error] ?? "Something went wrong."}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{r.public_reference}</h1>
        <StatusBadge status={status} />
      </div>

      <section className="card space-y-1 text-sm">
        <p><strong>Transport company:</strong> {r.courier_name}</p>
        <p><strong>Collect from:</strong> {r.collection_location}</p>
        <p><strong>Package:</strong> {r.package_description}</p>
        <p><strong>Receive via:</strong> {r.fulfillment_type === "hostel_delivery" ? `Hostel delivery (${r.delivery_address})` : "Waymate collection point"}</p>
        <p><strong>Service fee:</strong> {formatNaira(r.quoted_fee)}</p>
      </section>

      {status === "STORED_READY_FOR_PICKUP" && process.env.PICKUP_CODE_SECRET && (
        <section className="card border-mint bg-mint/40">
          <h2 className="font-bold">Your package is ready for pickup</h2>
          <p className="text-sm">Bring a form of ID and give this one-time code to the Waymate agent:</p>
          <p className="my-2 text-3xl font-extrabold tracking-widest">{pickupCode(r.public_reference, process.env.PICKUP_CODE_SECRET)}</p>
        </section>
      )}

      {status === "AWAITING_PAYMENT" && r.quoted_fee !== null && (
        <section className="card">
          <h2 className="font-bold">Payment</h2>
          <p className="text-sm">Your service fee is <strong>{formatNaira(r.quoted_fee)}</strong>. Pay securely with our payment provider.</p>
          <form action={startPayment} className="mt-3">
            <input type="hidden" name="reference" value={r.public_reference} />
            <button className="btn-accent">Pay {formatNaira(r.quoted_fee)}</button>
          </form>
        </section>
      )}

      {payments && payments.length > 0 && (
        <section className="card text-sm">
          <h2 className="mb-2 font-bold">Payments</h2>
          <ul className="space-y-1">
            {payments.map((p) => (
              <li key={p.provider_reference}>{formatNaira(p.amount)}: {p.status} ({formatDate(p.created_at)})</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-navy/70">Payment is confirmed only after our provider notifies us. This can take a moment.</p>
        </section>
      )}

      <section aria-labelledby="hist-h">
        <h2 id="hist-h" className="mb-2 text-lg font-bold">Progress</h2>
        <ol className="space-y-2 border-l-2 border-navy/20 pl-4">
          {(events ?? []).map((e, i) => (
            <li key={i} className="text-sm">
              <strong>{STATUS_LABELS[e.new_status as WaybillStatus]}</strong>
              <span className="block text-xs text-navy/70">{formatDate(e.created_at)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="card">
        <h2 className="mb-2 font-bold">Need help?</h2>
        <ReportIssueForm reference={r.public_reference} />
      </section>
    </div>
  );
}
