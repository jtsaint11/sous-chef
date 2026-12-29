import { redirect } from "next/navigation";
import { Suspense } from "react";
import { WeekPlanner } from "@/components/week-planner";
import { getCurrentUser } from "@/lib/auth";
import { getWeeklyPlan } from "@/lib/weekly-plan";

export const metadata = { title: "This week" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-96" />}>
      <WeekPage />
    </Suspense>
  );
}

async function WeekPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=/week");
  const plan = await getWeeklyPlan(user);
  return <WeekPlanner initial={plan} />;
}
