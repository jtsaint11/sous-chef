import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="font-display text-5xl">That page isn&apos;t on the menu</h1>
      <p className="mt-3 text-muted">The recipe, cook, or dish may have moved.</p>
      <Link href="/" className="btn btn-primary mt-6">
        Back to the feed
      </Link>
    </div>
  );
}
