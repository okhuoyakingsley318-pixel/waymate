"use client";

import { useActionState } from "react";
import { reportIssue } from "@/app/actions/support";

export function ReportIssueForm({ reference }: { reference: string }) {
  const [state, action, pending] = useActionState(reportIssue, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="reference" value={reference} />
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state.message && <p role="status" className="rounded bg-mint/50 p-2 text-sm">{state.message}</p>}
      <div>
        <label htmlFor="category" className="label">What happened?</label>
        <select id="category" name="category" className="input" defaultValue="other">
          <option value="delayed">Delayed</option>
          <option value="damaged">Damaged or opened</option>
          <option value="missing">Missing</option>
          <option value="wrong_details">Wrong details</option>
          <option value="payment">Payment problem</option>
          <option value="other">Something else</option>
        </select>
      </div>
      <div>
        <label htmlFor="description" className="label">Details</label>
        <textarea id="description" name="description" rows={3} maxLength={1000} className="input" required />
        {state.fieldErrors?.description && <p className="field-error">{state.fieldErrors.description[0]}</p>}
      </div>
      <button className="btn-ghost" disabled={pending}>{pending ? "Sending..." : "Report an issue"}</button>
    </form>
  );
}
