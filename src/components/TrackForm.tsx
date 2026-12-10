"use client";

import { useActionState } from "react";
import { trackRequest } from "@/app/actions/track";
import { formatDate } from "@/lib/format";

export function TrackForm() {
  const [state, action, pending] = useActionState(trackRequest, {});
  return (
    <div className="max-w-md space-y-4">
      <form action={action} className="card space-y-4">
        <div>
          <label htmlFor="reference" className="label">Request reference</label>
          <input id="reference" name="reference" className="input uppercase" placeholder="WM-2026-ABC123" required />
        </div>
        <div>
          <label htmlFor="phone_last4" className="label">Last 4 digits of the phone number on the request</label>
          <input id="phone_last4" name="phone_last4" inputMode="numeric" pattern="\d{4}" maxLength={4} className="input" required />
        </div>
        <button className="btn-primary w-full" disabled={pending}>{pending ? "Checking..." : "Track request"}</button>
        {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      </form>

      {state.result && (
        <div className="card" role="status">
          <p className="text-sm">Reference {state.result.reference}</p>
          <p className="text-xl font-bold">{state.result.status}</p>
          <ol className="mt-3 space-y-1 border-l-2 border-navy/20 pl-4 text-sm">
            {state.result.updates.map((u, i) => (
              <li key={i}>{u.status} <span className="text-xs text-navy/70">({formatDate(u.at)})</span></li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
