import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthScreen } from "@/components/auth-screen";
import { getCurrentUser } from "@/lib/auth";
import { listDemos } from "@/lib/data";
import { safeNext } from "@/lib/http";

export const metadata = { title: "Sign in" };

export default function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto h-80 max-w-md animate-pulse bg-chip" />}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect("/");
  const { next } = await searchParams;
  const demos = await listDemos();
  return <AuthScreen mode="sign-in" next={safeNext(next)} demos={demos} />;
}
