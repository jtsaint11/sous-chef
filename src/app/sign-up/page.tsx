import Link from "next/link";
import { Suspense } from "react";
import { Wordmark } from "@/components/icons";
import { SignUpForm } from "@/components/forms";
import { safeNext } from "@/lib/http";

export const metadata = { title: "Join" };

export default function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto h-96 max-w-md animate-pulse rounded-[1.75rem] bg-chip" />}>
      <Join searchParams={searchParams} />
    </Suspense>
  );
}

async function Join({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const dest = safeNext(next);
  return (
    <div className="mx-auto max-w-md">
      <Wordmark />
      <h1 className="mt-6 font-display text-5xl">Pull up a chair</h1>
      <p className="mt-3 text-muted">A name, a short bio, and whether you cook at home or in a kitchen.</p>
      <div className="mt-6 rounded-[1.75rem] bg-paper p-5">
        <SignUpForm next={dest} />
      </div>
      <p className="mt-4 text-sm">
        Already cooking here?{" "}
        <Link href={`/sign-in?next=${encodeURIComponent(dest)}`} className="font-semibold text-terra">
          Sign in
        </Link>
      </p>
    </div>
  );
}
