import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { StatusBadge } from "@/components/StatusBadge";
import { AgentJobForm } from "@/components/AgentJobForm";
import { nextAgentActions, TERMINAL_STATUSES, type FulfillmentType, type WaybillStatus } from "@/lib/domain/status";

export const metadata: Metadata = { title: "Job" };

export default async function AgentJob({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireUser(["agent"]);

  // Only the columns an agent needs. RLS returns nothing for jobs not assigned to this agent.
  const { data: j } = await supabase
    .from("waybill_requests")
    .select("id,public_reference,status,courier_name,collection_location,tracking_number,sender_name,package_description,fulfillment_type,delivery_address,special_instructions,contact_phone,assigned_agent_id")
    .eq("id", id)
    .eq("assigned_agent_id", user.id)
    .single();
  if (!j) notFound();

  const status = j.status as WaybillStatus;
  const options = nextAgentActions(status, j.fulfillment_type as FulfillmentType);
  const closed = TERMINAL_STATUSES.includes(status);

  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/agent" className="text-sm underline">Back to jobs</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">{j.public_reference}</h1>
        <StatusBadge status={status} />
      </div>

      <section className="card space-y-1 text-sm">
        <p><strong>Collect from:</strong> {j.courier_name}, {j.collection_location}</p>
        <p><strong>Waybill no.:</strong> {j.tracking_number ?? "none given"} · <strong>Sender:</strong> {j.sender_name ?? "unknown"}</p>
        <p><strong>Package:</strong> {j.package_description}</p>
        <p><strong>Fulfillment:</strong> {j.fulfillment_type === "hostel_delivery" ? `Deliver to ${j.delivery_address}` : "Store at Waymate collection point"}</p>
        <p><strong>Customer phone:</strong> <a href={`tel:${j.contact_phone}`} className="underline">{j.contact_phone}</a></p>
        {j.special_instructions && <p><strong>Notes:</strong> {j.special_instructions}</p>}
      </section>

      {closed ? <p className="card text-sm">This job is closed.</p> : <AgentJobForm id={j.id} options={options} />}
    </div>
  );
}
