export function RecipeTags({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <section className="mt-10">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Tags</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <li key={tag} className="rounded-full border border-line bg-chip px-3 py-1 text-[12px] font-semibold capitalize tracking-[0.02em] text-muted">
            {tag.replace(/-/g, " ")}
          </li>
        ))}
      </ul>
    </section>
  );
}
