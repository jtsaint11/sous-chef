export function TypeCover({ title, kicker = "Private recipe", className = "" }: { title: string; kicker?: string; className?: string }) {
  return (
    <div className={`flex w-full flex-col justify-end overflow-hidden bg-[#f3ebe1] text-[#241c17] dark:bg-[#2a221c] dark:text-[#f6efe6] ${className || "aspect-[4/3] px-6 py-8"}`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E85D04] dark:text-[#E65F29]">{kicker}</p>
      <p className="mt-3 font-display text-[clamp(1.15rem,4vw,2.4rem)] leading-[1.05] tracking-[-0.03em]">{title || "Untitled recipe"}</p>
    </div>
  );
}
