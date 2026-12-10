import Link from "next/link";

const steps = [
  ["1", "Submit your request", "Tell us the transport company, park and package details."],
  ["2", "Get your fee", "Our team reviews it and quotes a clear service fee before you pay."],
  ["3", "We collect it", "An agent collects your package from the park."],
  ["4", "Receive it", "Delivered to your hostel, or held securely for you to pick up."],
];

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="rounded-3xl bg-navy px-6 py-12 text-white sm:px-10">
        <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-mint">IBBU Lapai</p>
        <h1 className="text-4xl font-extrabold sm:text-5xl">Campus life just got easier.</h1>
        <p className="mt-4 max-w-xl text-lg text-white/85">
          Too busy for errands? We&apos;ve got you covered. From waybill collection to food delivery and student shopping,
          Waymate brings everything closer to you.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/waybill" className="btn-accent">Request a Waybill</Link>
          <Link href="/services" className="btn bg-white/10 text-white hover:bg-white/20">Explore Services</Link>
        </div>
      </section>

      <section aria-labelledby="services-h">
        <h2 id="services-h" className="mb-4 text-2xl font-bold">Our services</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card border-mint bg-mint/40">
            <span className="rounded-full bg-navy px-2 py-1 text-xs font-semibold text-white">Available now</span>
            <h3 className="mt-3 text-lg font-bold">Waybill collection</h3>
            <p className="mt-1 text-sm">We collect your package from the park and deliver it to your hostel or hold it for pickup.</p>
            <Link href="/waybill" className="mt-3 inline-block font-semibold underline">Request a Waybill</Link>
          </div>
          <div className="card opacity-90">
            <span className="rounded-full bg-orange/40 px-2 py-1 text-xs font-semibold">Coming soon</span>
            <h3 className="mt-3 text-lg font-bold">Food ordering</h3>
            <p className="mt-1 text-sm">Order from campus restaurants without leaving class.</p>
          </div>
          <div className="card opacity-90">
            <span className="rounded-full bg-orange/40 px-2 py-1 text-xs font-semibold">Coming soon</span>
            <h3 className="mt-3 text-lg font-bold">Student marketplace</h3>
            <p className="mt-1 text-sm">Discover products from student-owned vendors.</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="how-h">
        <h2 id="how-h" className="mb-4 text-2xl font-bold">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-4">
          {steps.map(([n, t, d]) => (
            <li key={n} className="card">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy font-bold text-white">{n}</span>
              <h3 className="mt-3 font-bold">{t}</h3>
              <p className="mt-1 text-sm">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">Student entrepreneur? Vendor onboarding opens in a later phase.</p>
        <span className="rounded-full bg-orange/40 px-3 py-1 text-sm font-semibold">Become a Vendor: coming soon</span>
      </section>
    </div>
  );
}
