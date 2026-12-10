import type { Metadata } from "next";
export const metadata: Metadata = { title: "Food ordering" };

// Phase 2 placeholder. Keep disabled until restaurants are onboarded and the feature flag is on.
export default function Food() {
  return (
    <div className="card">
      <h1 className="text-2xl font-bold">Food ordering: coming soon</h1>
      <p className="mt-2">Restaurant menus and campus delivery are planned for a later release.</p>
    </div>
  );
}
