"use client";

import { useActionState } from "react";
import { agentUpdate } from "@/app/actions/agent";
import { STATUS_LABELS, type WaybillStatus } from "@/lib/domain/status";

export function AgentJobForm({ id, options }: { id: string; options: WaybillStatus[] }) {
  const [state, action, pending] = useActionState(agentUpdate, {});
  return (
    <form action={action} className="card space-y-3">
      <input type="hidden" name="id" value={id} />
      {state.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state.message && <p role="status" className="text-sm">{state.message}</p>}
      <div>
        <label htmlFor="to" className="label">Update status</label>
        <select id="to" name="to" className="input">
          {options.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          <option value="ISSUE_REPORTED">Report an issue</option>
        </select>
      </div>
      <div>
        <label htmlFor="pickup_code" className="label">Pickup code (only for student handover)</label>
        <input id="pickup_code" name="pickup_code" inputMode="numeric" maxLength={6} className="input max-w-[160px]" />
      </div>
      <div>
        <label htmlFor="note" className="label">Note (condition of package, issue details)</label>
        <input id="note" name="note" maxLength={500} className="input" />
      </div>
      <button className="btn-primary" disabled={pending}>{pending ? "Saving..." : "Save update"}</button>
    </form>
  );
}
