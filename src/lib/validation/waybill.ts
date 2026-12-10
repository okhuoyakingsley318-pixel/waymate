import { z } from "zod";
import { normalizeNigerianPhone } from "@/lib/domain/phone";

const text = (min: number, max: number, label: string) =>
  z.string().trim().min(min, `${label} is required`).max(max, `${label} is too long`);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const waybillSchema = z
  .object({
    full_name: text(2, 120, "Full name"),
    phone: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const n = normalizeNigerianPhone(v);
        if (!n) ctx.addIssue({ code: "custom", message: "Enter a valid Nigerian phone number" });
        return n ?? "";
      }),
    contact_consent: z.literal("on", { errorMap: () => ({ message: "Please confirm we may contact you" }) }),
    matric_number: optionalText(40),
    courier_name: text(2, 120, "Transport company"),
    collection_location: text(2, 200, "Collection location / motor park"),
    no_tracking: z.string().optional(),
    tracking_number: optionalText(80),
    sender_name: optionalText(120),
    package_description: text(3, 300, "Package description"),
    fulfillment_type: z.enum(["hostel_delivery", "collection_point"], {
      errorMap: () => ({ message: "Choose how you want to receive your package" }),
    }),
    delivery_address: optionalText(300),
    special_instructions: optionalText(500),
  })
  .superRefine((v, ctx) => {
    if (v.fulfillment_type === "hostel_delivery" && (!v.delivery_address || v.delivery_address.length < 3)) {
      ctx.addIssue({ code: "custom", path: ["delivery_address"], message: "Enter your hostel/lodge and room" });
    }
  })
  .transform((v) => ({
    ...v,
    tracking_number: v.no_tracking ? undefined : v.tracking_number,
    // Collection-point requests never store a user-chosen address.
    delivery_address: v.fulfillment_type === "hostel_delivery" ? v.delivery_address : undefined,
  }));

export type WaybillInput = z.infer<typeof waybillSchema>;

export const feeSchema = z.object({
  fee: z.coerce.number().positive().max(1_000_000).multipleOf(0.01),
});
