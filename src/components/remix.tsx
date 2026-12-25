import Link from "next/link";
import { RemixIcon } from "@/components/icons";
import { Photo } from "@/components/ui";
import type { RemixCard } from "@/lib/types";

export function remixHref(slug: string, signedIn: boolean) {
  const next = `/recipes/new?from=${slug}`;
  return signedIn ? next : `/sign-in?next=${encodeURIComponent(next)}`;
}

export function RemixAttribution({
  slug,
  title,
  username,
}: {
  slug: string;
  title: string;
  username: string;
}) {
  return (
    <Link
      href={`/recipes/${slug}`}
      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-line bg-chip px-3 py-1.5 text-sm text-ink"
    >
      <RemixIcon size={14} />
      <span className="min-w-0">
        Remixed from <span className="font-semibold">{title}</span> by @{username}
      </span>
    </Link>
  );
}

export function RemixButton({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  return (
    <Link href={remixHref(slug, signedIn)} className="btn btn-ghost">
      <RemixIcon size={16} />
      Remix
    </Link>
  );
}

export function RemixList({
  slug,
  signedIn,
  remixes,
}: {
  slug: string;
  signedIn: boolean;
  remixes: RemixCard[];
}) {
  return (
    <section className="mt-10 rounded-2xl border border-line bg-paper p-4 sm:p-5">
      <div className="flex items-center gap-2.5 border-b border-line pb-3">
        <span className="text-terra">
          <RemixIcon size={20} />
        </span>
        <h2 className="font-display text-2xl leading-none">Remixes</h2>
        <span className="ml-auto rounded-full bg-chip px-2.5 py-1 text-[11px] font-semibold text-muted">
          {remixes.length} {remixes.length === 1 ? "remix" : "remixes"}
        </span>
      </div>
      <div className="pt-4">
        {remixes.length === 0 ? (
          <p className="text-sm text-muted">No remixes yet. Spin your own take on this recipe.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {remixes.map((item) => (
              <li key={item.id}>
                <Link href={`/recipes/${item.slug}`} className="flex items-center gap-3 rounded-xl border border-line p-2">
                  <Photo src={item.image} alt={item.imageAlt} className="h-16 w-16 shrink-0 rounded-lg" />
                  <span className="min-w-0">
                    <span className="block font-semibold leading-snug">{item.title}</span>
                    <span className="block truncate text-sm text-muted">@{item.username}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4">
          <Link href={remixHref(slug, signedIn)} className="btn btn-primary">
            <RemixIcon size={16} />
            Remix this recipe
          </Link>
        </div>
      </div>
    </section>
  );
}
