import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthScreen } from "@/components/auth-screen";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/http";

export const metadata = { title: "Create account" };

export default function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-md animate-pulse bg-chip" />}>
      <Join searchParams={searchParams} />
    </Suspense>
  );
}

async function Join({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getCurrentUser();
  if (user) redirect("/");
  const { next } = await searchParams;
  return <AuthScreen mode="sign-up" next={safeNext(next)} demos={[]} />;
}
