import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/AuthForm";
import { signIn } from "@/app/actions/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Sign in</h1>
      <AuthForm action={signIn} mode="sign-in" next={next} />
      <p className="text-sm">New to Waymate? <Link href="/sign-up" className="font-semibold underline">Create an account</Link></p>
    </div>
  );
}
