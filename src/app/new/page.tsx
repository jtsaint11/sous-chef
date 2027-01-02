import Link from "next/link";

export const metadata = { title: "New" };

export default function NewPage() {
  return (
    <div>
      <h1 className="font-display text-5xl">What are you making?</h1>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <Link href="/recipes/new" className="card p-6 hover:bg-chip">
          <p className="text-xs font-semibold uppercase tracking-wide text-terra">Method</p>
          <h2 className="mt-2 font-display text-3xl">New recipe</h2>
        </Link>
        <Link href="/cook/new" className="card p-6 hover:bg-chip">
          <p className="text-xs font-semibold uppercase tracking-wide text-terra">The plate</p>
          <h2 className="mt-2 font-display text-3xl">I cooked this</h2>
        </Link>
      </div>
    </div>
  );
}
