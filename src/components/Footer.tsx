import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-navy text-white/80">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 text-sm sm:flex-row sm:justify-between">
        <p>
          <strong className="text-white">Waymate</strong>. Your Campus Convenience Partner. IBBU Lapai.
        </p>
        <p className="flex gap-4">
          <Link href="/services">Services</Link>
          <Link href="/contact">Support</Link>
          <Link href="/about">About</Link>
        </p>
      </div>
    </footer>
  );
}
