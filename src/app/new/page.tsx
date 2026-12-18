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
          <p className="mt-2 text-muted">Ingredients, numbered steps, and a timer where the dish needs one.</p>
        </Link>
        <Link href="/cook/new" className="card p-6 hover:bg-chip">
          <p className="text-xs font-semibold uppercase tracking-wide text-terra">The plate</p>
          <h2 className="mt-2 font-display text-3xl">I cooked this</h2>
          <p className="mt-2 text-muted">A photo of your version, linked back to the recipe you started from.</p>
        </Link>
      </div>
    </div>
  );
}
