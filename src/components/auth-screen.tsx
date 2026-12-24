import Link from "next/link";
import { DemoGrid } from "@/components/chrome";
import { SignInForm, SignUpForm } from "@/components/forms";
import { Wordmark } from "@/components/icons";
import type { DemoCook } from "@/lib/types";

export function AuthScreen({
  mode,
  next,
  demos,
}: {
  mode: "sign-in" | "sign-up";
  next: string;
  demos: DemoCook[];
}) {
  const nextQuery = `next=${encodeURIComponent(next)}`;
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-1 py-8">
      <Wordmark />
      <h1 className="mt-8 font-display text-5xl leading-[1.02] tracking-[-0.03em]">
        {mode === "sign-in" ? "Welcome back" : "Pull up a chair"}
      </h1>
      <p className="mt-3 font-display text-xl italic leading-relaxed text-muted">
        {mode === "sign-in" ? "Sign in to see what the table is cooking." : "Create an account and keep the recipes you cook."}
      </p>
      <div className="mt-6 grid grid-cols-2 border-b border-line text-sm font-semibold">
        <Link href={`/sign-in?${nextQuery}`} className={`relative py-3 text-center ${mode === "sign-in" ? "text-ink" : "text-muted"}`}>
          Sign in
          {mode === "sign-in" ? <span className="absolute inset-x-6 -bottom-px h-px bg-ink" /> : null}
        </Link>
        <Link href={`/sign-up?${nextQuery}`} className={`relative py-3 text-center ${mode === "sign-up" ? "text-ink" : "text-muted"}`}>
          Create account
          {mode === "sign-up" ? <span className="absolute inset-x-6 -bottom-px h-px bg-ink" /> : null}
        </Link>
      </div>
      <div className="mt-6">{mode === "sign-in" ? <SignInForm next={next} /> : <SignUpForm next={next} />}</div>
      {mode === "sign-in" && demos.length ? (
        <div className="mt-8">
          <p className="text-sm text-muted">Or step in as a sample cook.</p>
          <div className="mt-3">
            <DemoGrid demos={demos} />
          </div>
        </div>
      ) : null}
      <p className="mt-auto flex gap-4 pt-10 text-xs text-muted">
        <Link href="/privacy">Privacy Policy</Link>
        <Link href="/terms">Terms of Service</Link>
      </p>
    </div>
  );
}
