import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { StatusBadge } from "@/components/StatusBadge";
import { TERMINAL_STATUSES, type WaybillStatus } from "@/lib/domain/status";

export const metadata: Metadata = { title: "My jobs" };

export default async function AgentHome() {
  const { supabase, user } = await requireUser(["agent"]);
  // RLS already limits this to jobs assigned to the signed-in agent.
  const { data: jobs } = await supabase
    .from("waybill_requests")
    .select("id,public_reference,status,collection_location,courier_name,fulfillment_type")
    .eq("assigned_agent_id", user.id)
    .order("updated_at", { ascending: false });

  const active = (jobs ?? []).filter((j) => !TERMINAL_STATUSES.includes(j.status as WaybillStatus));
  const done = (jobs ?? []).filter((j) => TERMINAL_STATUSES.includes(j.status as WaybillStatus));

  const List = ({ items }: { items: typeof active }) => (
    <ul className="space-y-3">
      {items.map((j) => (
        <li key={j.id} className="card flex flex-wrap items-center justify-between gap-2">
          <div>
            <Link href={`/agent/jobs/${j.id}`} className="font-bold underline">{j.public_reference}</Link>
            <p className="text-sm">{j.courier_name} · {j.collection_location}</p>
          </div>
          <StatusBadge status={j.status as WaybillStatus} />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">My jobs</h1>
      <section><h2 className="mb-2 text-lg font-bold">Active</h2>{active.length ? <List items={active} /> : <p className="card text-sm">No active jobs.</p>}</section>
      {done.length > 0 && <section><h2 className="mb-2 text-lg font-bold">Completed</h2><List items={done} /></section>}
    </div>
  );
}
