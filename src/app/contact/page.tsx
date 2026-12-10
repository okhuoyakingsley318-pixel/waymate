import type { Metadata } from "next";
export const metadata: Metadata = { title: "Contact" };

export default function Contact() {
  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold">Contact and support</h1>
      <div className="card">
        {/* OWNER DECISION: official phone/WhatsApp number and support hours are not yet confirmed. */}
        <p className="font-semibold">Support channels will be published here once confirmed.</p>
        <p className="mt-1 text-sm">Phone / WhatsApp: to be confirmed. Support hours: to be confirmed.</p>
      </div>
      <h2 className="text-xl font-bold">Having a problem with a request?</h2>
      <p>
        Sign in, open your request from <strong>My account</strong>, and use <strong>Report an issue</strong>. Please include your
        request reference (it looks like WM-2026-XXXXXX).
      </p>
    </div>
  );
}
