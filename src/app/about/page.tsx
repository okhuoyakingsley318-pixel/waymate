import type { Metadata } from "next";
export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">About Waymate</h1>
      <p>Waymate is a campus convenience platform that helps students save time by handling campus errands and connecting them to useful local services.</p>
      <p>We are starting at Ibrahim Badamasi Babangida University (IBBU), Lapai, Niger State, with waybill collection and delivery. Food ordering and a student marketplace will follow.</p>
      <h2 className="pt-2 text-xl font-bold">Our principles</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Clear fees, shown before you pay.</li>
        <li>Packages are tracked from collection to handover.</li>
        <li>We collect only the information we need.</li>
      </ul>
    </div>
  );
}
