import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Services" };

export default async function Services() {
  const supabase = await createClient();
  const { data } = await supabase.from("service_settings").select("key,value").like("key", "feature_%");
  const flag = (k: string) => data?.find((r) => r.key === k)?.value === true;

  const items = [
    { name: "Waybill collection", on: flag("feature_waybill") || !data, href: "/waybill", text: "We collect your parcel from the transport company and deliver to your hostel, or hold it at the Waymate collection point." },
    { name: "Food ordering", on: flag("feature_food"), href: "/food", text: "Restaurant menus and campus delivery." },
    { name: "Student marketplace", on: flag("feature_marketplace"), href: "/marketplace", text: "Products from approved student vendors." },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Services</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {items.map((s) => (
          <article key={s.name} className="card">
            <h2 className="text-lg font-bold">{s.name}</h2>
            <p className="mt-1 text-sm">{s.text}</p>
            {s.on ? (
              <Link href={s.href} className="btn-primary mt-4">Open</Link>
            ) : (
              <p className="mt-4 inline-block rounded-full bg-orange/40 px-3 py-1 text-sm font-semibold">Coming soon</p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
