"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { normalizeNigerianPhone } from "@/lib/domain/phone";

export interface FormState {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  message?: string;
}

const signInSchema = z.object({ email: z.string().trim().email("Enter a valid email"), password: z.string().min(1, "Enter your password") });

const signUpSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().email("Enter a valid email"),
  phone: z.string().trim().refine((v) => normalizeNigerianPhone(v) !== null, "Enter a valid Nigerian phone number"),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});

/** Only allow same-site relative redirects. */
function safeNext(next: FormDataEntryValue | null): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/account";
}

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Incorrect email or password." };
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.full_name, phone: normalizeNigerianPhone(parsed.data.phone) } },
  });
  if (error) {
    console.error("Supabase sign-up failed", {
      code: error.code,
      status: error.status,
      message: error.message,
    });

    switch (error.code) {
      case "user_already_exists":
      case "email_exists":
        return { error: "An account with this email already exists. Sign in instead." };
      case "over_email_send_rate_limit":
        return { error: "Too many confirmation emails were requested. Please wait a while and try again." };
      case "signup_disabled":
        return { error: "Account creation is currently unavailable. Please try again later." };
      case "weak_password":
        return { error: "Choose a stronger password and try again." };
      default:
        return {
          error: `We could not create your account right now. Please try again later.${error.code ? ` (Supabase error: ${error.code})` : ""}`,
        };
    }
  }
  if (!data.session) return { message: "Check your email to confirm your account, then sign in." };
  redirect("/account");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
