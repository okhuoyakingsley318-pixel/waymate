import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/actions/auth";

export async function Header() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <header className="bg-navy text-white">
      <nav aria-label="Main" className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="text-xl font-extrabold tracking-wide">
          WAY<span className="text-mint">MATE</span>
        </Link>
        <ul className="flex flex-wrap items-center gap-4 text-sm">
          <li><Link href="/services">Services</Link></li>
          <li><Link href="/track">Track</Link></li>
          <li><Link href="/about">About</Link></li>
          <li><Link href="/contact">Contact</Link></li>
          {user ? (
            <>
              <li><Link href="/account">My account</Link></li>
              <li>
                <form action={signOut}><button className="underline">Sign out</button></form>
              </li>
            </>
          ) : (
            <li><Link href="/sign-in" className="rounded-lg bg-mint px-3 py-2 font-semibold text-navy">Sign in</Link></li>
          )}
        </ul>
      </nav>
    </header>
  );
}
