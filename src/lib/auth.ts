import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "student" | "admin" | "agent" | "vendor" | "restaurant" | "super_admin";

/** Server-side session + role check. Never rely on hidden navigation links. */
export async function requireUser(allowed?: Role[]) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser(); // validates the JWT with Supabase
  if (!user) redirect("/sign-in");

  const { data: rows } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const roles = (rows ?? []).map((r) => r.role as Role);

  if (allowed && !allowed.some((r) => roles.includes(r))) redirect("/account");
  return { supabase, user, roles };
}

export const isAdmin = (roles: Role[]) => roles.includes("admin") || roles.includes("super_admin");
