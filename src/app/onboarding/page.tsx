import { redirect } from "next/navigation";
import { OnboardingFlow } from "@/components/onboarding";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Welcome" };

export default async function Page() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in?next=%2Fonboarding");
  if (user.onboardingCompleted) redirect("/");
  return <OnboardingFlow />;
}
