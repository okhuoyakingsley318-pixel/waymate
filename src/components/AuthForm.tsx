"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions/auth";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

export function AuthForm({ action, mode, next }: { action: Action; mode: "sign-in" | "sign-up"; next?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  return (
    <form action={formAction} className="card max-w-md space-y-4" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {state.error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      {state.message && <p role="status" className="rounded bg-mint/50 p-3 text-sm">{state.message}</p>}

      {mode === "sign-up" && (
        <>
          <div>
            <label htmlFor="full_name" className="label">Full name</label>
            <input id="full_name" name="full_name" className="input" autoComplete="name" required />
            {err("full_name") && <p className="field-error">{err("full_name")}</p>}
          </div>
          <div>
            <label htmlFor="phone" className="label">Phone number</label>
            <input id="phone" name="phone" type="tel" className="input" autoComplete="tel" placeholder="0803 123 4567" required />
            {err("phone") && <p className="field-error">{err("phone")}</p>}
          </div>
        </>
      )}
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" className="input" autoComplete="email" required />
        {err("email") && <p className="field-error">{err("email")}</p>}
      </div>
      <div>
        <label htmlFor="password" className="label">Password</label>
        <input id="password" name="password" type="password" className="input" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} required />
        {err("password") && <p className="field-error">{err("password")}</p>}
      </div>
      <button className="btn-primary w-full" disabled={pending}>
        {pending ? "Please wait..." : mode === "sign-in" ? "Sign in" : "Create account"}
      </button>
    </form>
  );
}
