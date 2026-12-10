import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { WaybillForm } from "@/components/WaybillForm";

export const metadata: Metadata = { title: "Request a Waybill" };

export default async function WaybillPage() {
  const { supabase, user } = await requireUser();
  const [{ data: profile }, { data: setting }] = await Promise.all([
    supabase.from("profiles").select("full_name,phone,matric_number").eq("id", user.id).single(),
    supabase.from("service_settings").select("value").eq("key", "collection_point").maybeSingle(),
  ]);
  const cp = (setting?.value ?? {}) as { address?: string | null; hours?: string | null };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Request a Waybill</h1>
        <p className="mt-1 max-w-2xl">
          Tell us about your package. Our team will review it and send you a clear fee before you pay.
        </p>
      </div>
      <WaybillForm
        defaults={{
          full_name: profile?.full_name ?? "",
          phone: profile?.phone ?? "",
          matric_number: profile?.matric_number ?? "",
        }}
        collectionPoint={{ address: cp.address ?? null, hours: cp.hours ?? null }}
      />
    </div>
  );
}
