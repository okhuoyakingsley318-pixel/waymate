import type { Metadata } from "next";
export const metadata: Metadata = { title: "Student marketplace" };

// Phase 3 placeholder. Keep disabled until vendors are onboarded and the feature flag is on.
export default function Marketplace() {
  return (
    <div className="card">
      <h1 className="text-2xl font-bold">Student marketplace: coming soon</h1>
      <p className="mt-2">Student vendor storefronts are planned for a later release.</p>
    </div>
  );
}
