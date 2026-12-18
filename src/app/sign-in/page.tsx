import Link from "next/link";
import { Suspense } from "react";
import { Wordmark } from "@/components/icons";
import { SignInForm } from "@/components/forms";
import { safeNext } from "@/lib/http";

export const metadata = { title: "Sign in" };

export default function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return (
    <Suspense fallback={<div className="mx-auto h-80 max-w-md animate-pulse rounded-[1.75rem] bg-chip" />}>
      <SignIn searchParams={searchParams} />
    </Suspense>
  );
}

async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const dest = safeNext(next);
  return (
    <div className="mx-auto max-w-md">
      <Wordmark />
      <h1 className="mt-6 font-display text-5xl">Welcome back</h1>
      <p className="mt-3 leading-relaxed text-muted">
        Demo cooks use the switcher in the header. Email sign-in is for an account you create.
      </p>
      <div className="mt-6 rounded-[1.75rem] bg-paper p-5">
        <SignInForm next={dest} />
      </div>
      <p className="mt-4 text-sm">
        New here?{" "}
        <Link href={`/sign-up?next=${encodeURIComponent(dest)}`} className="font-semibold text-terra">
          Create an account
        </Link>
      </p>
    </div>
  );
}
