import Link from "next/link";
import { AuthDemos } from "@/components/auth-demos";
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
    <div className="auth-screen flex min-h-dvh justify-center px-6 py-8 sm:items-center sm:px-8 sm:py-12">
      <div className="flex w-full max-w-[26.5rem] flex-col sm:rounded-[1.75rem] sm:border sm:border-line sm:bg-paper sm:px-8 sm:py-9">
        <Wordmark mark={26} />
        <h1 className="mt-7 font-display text-[2.05rem] leading-[1.08] tracking-[-0.03em] sm:mt-8 sm:text-[2.4rem]">
          {mode === "sign-in" ? "Welcome back" : "Pull up a chair"}
        </h1>
        <p className="mt-2.5 font-display text-[1.0625rem] italic leading-relaxed text-muted sm:text-lg">
          {mode === "sign-in" ? "Sign in to see what the table is cooking." : "Create an account and keep the recipes you cook."}
        </p>
        <div className="mt-6 grid grid-cols-2 border-b border-line text-[0.9375rem] font-semibold">
          <Link href={`/sign-in?${nextQuery}`} className={`relative py-3 text-center ${mode === "sign-in" ? "text-ink" : "text-muted"}`}>
            Sign in
            {mode === "sign-in" ? <span className="absolute inset-x-4 -bottom-px h-px bg-ink sm:inset-x-6" /> : null}
          </Link>
          <Link href={`/sign-up?${nextQuery}`} className={`relative py-3 text-center ${mode === "sign-up" ? "text-ink" : "text-muted"}`}>
            Create account
            {mode === "sign-up" ? <span className="absolute inset-x-4 -bottom-px h-px bg-ink sm:inset-x-6" /> : null}
          </Link>
        </div>
        <div className="mt-5">{mode === "sign-in" ? <SignInForm next={next} /> : <SignUpForm />}</div>
        {mode === "sign-in" && demos.length ? (
          <div className="mt-8">
            <p className="text-sm text-muted">Or step in as a sample cook.</p>
            <div className="mt-3">
              <AuthDemos demos={demos} />
            </div>
          </div>
        ) : null}
        <p className="mt-auto flex gap-4 pt-10 text-xs text-muted">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
        </p>
      </div>
    </div>
  );
}
