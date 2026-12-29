import { redirect } from "next/navigation";
import { ModerationDesk } from "@/components/moderation-desk";
import { getCurrentUser } from "@/lib/auth";
import { isModerator, loadModerationDesk } from "@/lib/moderation";

export const metadata = { title: "Moderation" };

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/moderation");
  if (!isModerator(user)) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <h1 className="font-display text-4xl">Review is closed</h1>
        <p className="mt-3 text-muted">This desk is for the kitchen owner.</p>
      </div>
    );
  }
  const desk = await loadModerationDesk();
  return (
    <div className="mx-auto max-w-[720px] pb-8">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Owner review</p>
      <h1 className="mt-2 font-display text-4xl tracking-[-0.03em]">Moderation</h1>
      <p className="mt-2 text-muted">Pending reports, automated flags, and creator claim or removal requests.</p>
      <ModerationDesk reports={desk.reports} claims={desk.claims} queue={desk.queue} />
    </div>
  );
}
