import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate } from "@/lib/format";
import { STATUS_LABELS, WAYBILL_STATUSES, type WaybillStatus } from "@/lib/domain/status";

export const metadata: Metadata = { title: "Operations" };

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireUser(["admin", "super_admin"]);

  const { data: all } = await supabase.from("waybill_requests").select("status");
  const counts = new Map<string, number>();
  (all ?? []).forEach((r) => counts.set(r.status, (counts.get(r.status) ?? 0) + 1));

  let query = supabase
    .from("waybill_requests")
    .select("id,public_reference,status,courier_name,collection_location,fulfillment_type,created_at,profiles!waybill_requests_student_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(100);
  if (sp.status && (WAYBILL_STATUSES as readonly string[]).includes(sp.status)) query = query.eq("status", sp.status);
  if (sp.q) query = query.ilike("public_reference", `%${sp.q.replace(/[%_]/g, "")}%`);
  const { data: rows } = await query;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Operations</h1>

      <section aria-label="Counts" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {WAYBILL_STATUSES.map((s) => (
          <Link key={s} href={`/admin?status=${s}`} className="card py-3">
            <p className="text-2xl font-extrabold">{counts.get(s) ?? 0}</p>
            <p className="text-xs">{STATUS_LABELS[s]}</p>
          </Link>
        ))}
      </section>

      <form className="flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">Search by reference</label>
        <input id="q" name="q" defaultValue={sp.q} placeholder="Search reference" className="input max-w-xs" />
        <button className="btn-primary">Search</button>
        <Link href="/admin" className="btn-ghost">Clear</Link>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase text-navy/70">
            <tr><th className="p-2">Reference</th><th>Student</th><th>Park</th><th>Option</th><th>Submitted</th><th>Status</th></tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r: any) => (
              <tr key={r.id} className="border-t border-navy/10">
                <td className="p-2"><Link className="font-semibold underline" href={`/admin/requests/${r.id}`}>{r.public_reference}</Link></td>
                <td>{r.profiles?.full_name}</td>
                <td>{r.collection_location}</td>
                <td>{r.fulfillment_type === "hostel_delivery" ? "Hostel" : "Collection point"}</td>
                <td>{formatDate(r.created_at)}</td>
                <td><StatusBadge status={r.status as WaybillStatus} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows?.length && <p className="p-4 text-sm">No requests match.</p>}
      </div>
    </div>
  );
}
