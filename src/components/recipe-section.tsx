import type { ReactNode } from "react";

export function RecipeSection({
  title,
  count,
  icon,
  children,
}: {
  title: string;
  count: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[20px] bg-paper p-4 sm:p-5">
      <div className="flex items-center gap-2.5 pb-3" style={{ borderBottom: "1px solid var(--hairline)" }}>
        <span className="text-terra">{icon}</span>
        <h2 className="font-display text-2xl leading-none">{title}</h2>
        <span className="ml-auto rounded-full bg-chip px-2.5 py-1 text-[11px] font-semibold text-muted">{count}</span>
      </div>
      <div className="pt-4">{children}</div>
    </section>
  );
}
