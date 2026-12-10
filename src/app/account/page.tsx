import type { Metadata } from "next";
import Link from "next/link";
import { requireUser, isAdmin } from "@/lib/auth";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate } from "@/lib/format";
import type { WaybillStatus } from "@/lib/domain/status";

export const metadata: Metadata = { title: "My account" };

export default async function Account() {
  const { supabase, user, roles } = await requireUser();
  const [{ data: profile }, { data: requests }] = await Promise.all([
    supabase.from("profiles").select("full_name,phone").eq("id", user.id).single(),
    supabase
      .from("waybill_requests")
      .select("public_reference,status,courier_name,fulfillment_type,created_at")
      .eq("student_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Hello, {profile?.full_name?.split(" ")[0] ?? "there"}</h1>
          <p className="text-sm">{user.email}</p>
        </div>
        <Link href="/waybill" className="btn-accent">New waybill request</Link>
      </div>

      {(isAdmin(roles) || roles.includes("agent")) && (
        <div className="card flex flex-wrap gap-3">
          {isAdmin(roles) && <Link href="/admin" className="btn-primary">Operations dashboard</Link>}
          {roles.includes("agent") && <Link href="/agent" className="btn-primary">My jobs</Link>}
        </div>
      )}

      <section aria-labelledby="req-h">
        <h2 id="req-h" className="mb-3 text-xl font-bold">My requests</h2>
        {!requests?.length ? (
          <div className="card">
            <p>You have no requests yet.</p>
            <Link href="/waybill" className="mt-2 inline-block font-semibold underline">Request a Waybill</Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {requests.map((r) => (
              <li key={r.public_reference} className="card flex flex-wrap items-center justify-between gap-3">
                <div>
                  <Link href={`/account/requests/${r.public_reference}`} className="font-bold underline">{r.public_reference}</Link>
                  <p className="text-sm">{r.courier_name} · {r.fulfillment_type === "hostel_delivery" ? "Hostel delivery" : "Collection point"}</p>
                  <p className="text-xs text-navy/70">{formatDate(r.created_at)}</p>
                </div>
                <StatusBadge status={r.status as WaybillStatus} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
