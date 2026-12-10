import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { StatusBadge } from "@/components/StatusBadge";
import { quoteFee, assignAgent, adminSetStatus, cancelRequest } from "@/app/actions/admin";
import { formatDate, formatNaira } from "@/lib/format";
import { STATUS_LABELS, canTransition, type FulfillmentType, type WaybillStatus } from "@/lib/domain/status";

export const metadata: Metadata = { title: "Request (admin)" };

export default async function AdminRequest({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireUser(["admin", "super_admin"]);

  const { data: r } = await supabase
    .from("waybill_requests")
    .select("*, profiles!waybill_requests_student_id_fkey(full_name,phone,matric_number)")
    .eq("id", id)
    .single();
  if (!r) notFound();

  const [{ data: events }, { data: payments }, { data: agentRoles }, { data: issues }, { data: audit }] = await Promise.all([
    supabase.from("waybill_status_events").select("previous_status,new_status,created_at").eq("waybill_request_id", id).order("created_at"),
    supabase.from("payments").select("amount,status,provider_reference,verified_at,created_at").eq("waybill_request_id", id),
    supabase.from("user_roles").select("user_id, profiles:user_id(full_name)").eq("role", "agent"),
    supabase.from("support_issues").select("category,description,status,created_at").eq("waybill_request_id", id),
    supabase.from("audit_logs").select("action,metadata,created_at").eq("entity_id", id).order("created_at"),
  ]);

  const status = r.status as WaybillStatus;
  const ful = r.fulfillment_type as FulfillmentType;
  // Admin can step the job forward manually for exceptions; list only valid next steps.
  const manualNext = (["COLLECTING", "COLLECTED", "STORED_READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "DELIVERED", "PICKED_UP", "ISSUE_REPORTED"] as WaybillStatus[]).filter(
    (to) => canTransition(status, to, "admin", ful).ok,
  );

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin" className="text-sm underline">Back to queue</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{r.public_reference}</h1>
        <StatusBadge status={status} />
      </div>

      <section className="card space-y-1 text-sm">
        <p><strong>Student:</strong> {(r as any).profiles?.full_name} · {r.contact_phone}</p>
        <p><strong>Matric:</strong> {(r as any).profiles?.matric_number ?? "not given"}</p>
        <p><strong>Courier:</strong> {r.courier_name} · <strong>Park:</strong> {r.collection_location}</p>
        <p><strong>Waybill no.:</strong> {r.tracking_number ?? "none"} · <strong>Sender:</strong> {r.sender_name ?? "unknown"}</p>
        <p><strong>Package:</strong> {r.package_description}</p>
        <p><strong>Fulfillment:</strong> {ful === "hostel_delivery" ? `Hostel delivery: ${r.delivery_address}` : "Waymate collection point"}</p>
        {r.special_instructions && <p><strong>Notes:</strong> {r.special_instructions}</p>}
        <p><strong>Fee:</strong> {formatNaira(r.quoted_fee)}</p>
      </section>

      {status === "REQUESTED" && (
        <section className="card">
          <h2 className="font-bold">Quote the service fee (NGN)</h2>
          <form action={quoteFee} className="mt-2 flex flex-wrap gap-2">
            <input type="hidden" name="id" value={r.id} />
            <label htmlFor="fee" className="sr-only">Fee in naira</label>
            <input id="fee" name="fee" type="number" step="0.01" min="1" required className="input max-w-[200px]" />
            <button className="btn-primary">Send quote</button>
          </form>
        </section>
      )}

      {status === "AWAITING_PAYMENT" && (
        <p className="card text-sm">Waiting for the student to pay. Status moves to Paid only when the payment provider confirms it.</p>
      )}

      {status === "PAID" && (
        <section className="card">
          <h2 className="font-bold">Assign an agent</h2>
          <form action={assignAgent} className="mt-2 flex flex-wrap gap-2">
            <input type="hidden" name="id" value={r.id} />
            <label htmlFor="agent_id" className="sr-only">Agent</label>
            <select id="agent_id" name="agent_id" required className="input max-w-xs">
              <option value="">Choose agent</option>
              {(agentRoles ?? []).map((a: any) => (
                <option key={a.user_id} value={a.user_id}>{a.profiles?.full_name ?? a.user_id}</option>
              ))}
            </select>
            <button className="btn-primary">Assign</button>
          </form>
          {!agentRoles?.length && <p className="mt-2 text-sm">No agents yet. A super admin must grant the agent role to a user.</p>}
        </section>
      )}

      {manualNext.length > 0 && (
        <section className="card">
          <h2 className="font-bold">Move forward (exceptions)</h2>
          <form action={adminSetStatus} className="mt-2 space-y-2">
            <input type="hidden" name="id" value={r.id} />
            <label htmlFor="to" className="label">Next status</label>
            <select id="to" name="to" className="input max-w-xs">
              {manualNext.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
            <label htmlFor="note" className="label">Note</label>
            <input id="note" name="note" className="input" maxLength={500} />
            <button className="btn-primary">Update</button>
          </form>
        </section>
      )}

      {canTransition(status, "CANCELLED", "admin", ful).ok && (
        <section className="card">
          <h2 className="font-bold">Cancel request</h2>
          <form action={cancelRequest} className="mt-2 flex flex-wrap gap-2">
            <input type="hidden" name="id" value={r.id} />
            <label htmlFor="reason" className="sr-only">Reason</label>
            <input id="reason" name="reason" required minLength={3} maxLength={500} placeholder="Reason (required)" className="input max-w-md" />
            <button className="btn-ghost">Cancel request</button>
          </form>
        </section>
      )}

      <section className="card text-sm">
        <h2 className="mb-2 font-bold">Payments</h2>
        {!payments?.length ? <p>No payment attempts.</p> : (
          <ul className="space-y-1">
            {payments.map((p) => (
              <li key={p.provider_reference}>{formatNaira(p.amount)}: {p.status} · ref {p.provider_reference}{p.verified_at ? ` · verified ${formatDate(p.verified_at)}` : ""}</li>
            ))}
          </ul>
        )}
      </section>

      {!!issues?.length && (
        <section className="card text-sm">
          <h2 className="mb-2 font-bold">Issues</h2>
          <ul className="space-y-2">
            {issues.map((i, k) => <li key={k}><strong>{i.category}</strong> ({i.status}, {formatDate(i.created_at)}): {i.description}</li>)}
          </ul>
        </section>
      )}

      <section className="card text-sm">
        <h2 className="mb-2 font-bold">Status history</h2>
        <ol className="space-y-1">
          {(events ?? []).map((e, i) => (
            <li key={i}>{formatDate(e.created_at)}: {e.previous_status ? STATUS_LABELS[e.previous_status as WaybillStatus] : "Created"} → {STATUS_LABELS[e.new_status as WaybillStatus]}</li>
          ))}
        </ol>
        {!!audit?.length && (
          <>
            <h3 className="mb-1 mt-4 font-semibold">Audit</h3>
            <ul className="space-y-1">{audit.map((a, i) => <li key={i}>{formatDate(a.created_at)}: {a.action}</li>)}</ul>
          </>
        )}
      </section>
    </div>
  );
}
