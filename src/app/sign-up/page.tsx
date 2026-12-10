import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { signUp } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Create account" };

export default function SignUp() {
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Create your account</h1>
      <AuthForm action={signUp} mode="sign-up" />
      <p className="text-sm">Already registered? <Link href="/sign-in" className="font-semibold underline">Sign in</Link></p>
    </div>
  );
}
