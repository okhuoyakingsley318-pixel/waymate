"use client";

import { useActionState, useState } from "react";
import { createWaybillRequest } from "@/app/actions/waybill";

interface Props {
  defaults: { full_name: string; phone: string; matric_number: string };
  collectionPoint: { address: string | null; hours: string | null };
}

export function WaybillForm({ defaults, collectionPoint }: Props) {
  const [state, action, pending] = useActionState(createWaybillRequest, {});
  const [fulfillment, setFulfillment] = useState<"" | "hostel_delivery" | "collection_point">("");
  const [noTracking, setNoTracking] = useState(false);
  const err = (k: string) => state.fieldErrors?.[k]?.[0];

  const Field = ({ id, label, children, hint }: { id: string; label: string; children: React.ReactNode; hint?: string }) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-navy/70">{hint}</p>}
      {err(id) && <p className="field-error" id={`${id}-err`}>{err(id)}</p>}
    </div>
  );

  return (
    <form action={action} className="space-y-6" noValidate>
      {state.error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}

      <fieldset className="card space-y-4">
        <legend className="px-1 text-lg font-bold">Your details</legend>
        <Field id="full_name" label="Full name">
          <input id="full_name" name="full_name" className="input" defaultValue={defaults.full_name} autoComplete="name" required />
        </Field>
        <Field id="phone" label="Phone number" hint="We use this to reach you about your package.">
          <input id="phone" name="phone" type="tel" className="input" defaultValue={defaults.phone} autoComplete="tel" placeholder="0803 123 4567" required />
        </Field>
        <Field id="matric_number" label="Matriculation number (optional)">
          <input id="matric_number" name="matric_number" className="input" defaultValue={defaults.matric_number} />
        </Field>
        <div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="contact_consent" className="mt-1 h-5 w-5" required />
            <span>I agree that Waymate may contact me by phone, SMS, WhatsApp or email about this request.</span>
          </label>
          {err("contact_consent") && <p className="field-error">{err("contact_consent")}</p>}
        </div>
      </fieldset>

      <fieldset className="card space-y-4">
        <legend className="px-1 text-lg font-bold">Package details</legend>
        <Field id="courier_name" label="Transport company / courier">
          <input id="courier_name" name="courier_name" className="input" required />
        </Field>
        <Field id="collection_location" label="Collection location / motor park" hint="The specific park or branch where the package is waiting.">
          <input id="collection_location" name="collection_location" className="input" required />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="no_tracking" className="h-5 w-5" checked={noTracking} onChange={(e) => setNoTracking(e.target.checked)} />
          I don&apos;t have a waybill / tracking number
        </label>
        {!noTracking && (
          <Field id="tracking_number" label="Waybill / tracking number (optional)">
            <input id="tracking_number" name="tracking_number" className="input" />
          </Field>
        )}
        <Field id="sender_name" label="Sender name (optional)">
          <input id="sender_name" name="sender_name" className="input" />
        </Field>
        <Field id="package_description" label="Package description" hint="Short description only, for example “brown box” or “bag”. Do not list sensitive contents.">
          <input id="package_description" name="package_description" className="input" maxLength={300} required />
        </Field>
      </fieldset>

      <fieldset className="card space-y-4">
        <legend className="px-1 text-lg font-bold">How do you want to receive it?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={`cursor-pointer rounded-xl border-2 p-4 ${fulfillment === "hostel_delivery" ? "border-navy bg-mint/40" : "border-navy/15"}`}>
            <input type="radio" name="fulfillment_type" value="hostel_delivery" className="mr-2" onChange={() => setFulfillment("hostel_delivery")} required />
            <strong>Hostel / lodge delivery</strong>
            <span className="mt-1 block text-sm">An agent brings it to your room or lodge.</span>
          </label>
          <label className={`cursor-pointer rounded-xl border-2 p-4 ${fulfillment === "collection_point" ? "border-navy bg-mint/40" : "border-navy/15"}`}>
            <input type="radio" name="fulfillment_type" value="collection_point" className="mr-2" onChange={() => setFulfillment("collection_point")} />
            <strong>Waymate collection point</strong>
            <span className="mt-1 block text-sm">We hold it securely until you pick it up.</span>
          </label>
        </div>
        {err("fulfillment_type") && <p className="field-error">{err("fulfillment_type")}</p>}

        {fulfillment === "hostel_delivery" && (
          <Field id="delivery_address" label="Hostel / lodge and room">
            <input id="delivery_address" name="delivery_address" className="input" required />
          </Field>
        )}

        {fulfillment === "collection_point" && (
          <div className="rounded-xl bg-offwhite p-4 text-sm">
            <p className="font-semibold">Waymate collection point</p>
            {collectionPoint.address ? (
              <>
                <p>{collectionPoint.address}</p>
                <p>Pickup hours: {collectionPoint.hours ?? "to be confirmed"}</p>
              </>
            ) : (
              <p>The exact address and pickup hours will be confirmed by our team before you pay.</p>
            )}
            <p className="mt-2">When you collect, you will confirm your identity and give a one-time pickup code.</p>
          </div>
        )}

        <Field id="special_instructions" label="Special instructions (optional)" hint="Please do not send prohibited or unsafe items.">
          <textarea id="special_instructions" name="special_instructions" rows={3} maxLength={500} className="input" />
        </Field>
      </fieldset>

      <button className="btn-primary w-full sm:w-auto" disabled={pending}>
        {pending ? "Submitting..." : "Submit request"}
      </button>
      <p className="text-sm text-navy/70">You will see the service fee before you pay anything.</p>
    </form>
  );
}
