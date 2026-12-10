import type { Metadata } from "next";
import { TrackForm } from "@/components/TrackForm";

export const metadata: Metadata = { title: "Track a request" };

export default function Track() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Track a request</h1>
      <p className="max-w-xl">Enter your reference and confirm the last four digits of the phone number you used.</p>
      <TrackForm />
    </div>
  );
}
