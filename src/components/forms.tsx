"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { MediaPicker, type DraftSlide } from "@/components/media-picker";
import { act, postJson, safeNextPath } from "@/lib/client";

export function CookForm({
  recipes,
  defaultRecipeId = "",
  signedIn,
  returnTo,
}: {
  recipes: { id: string; title: string; author: string }[];
  defaultRecipeId?: string;
  signedIn: boolean;
  returnTo: string;
}) {
  const router = useRouter();
  const [recipeId, setRecipeId] = useState(defaultRecipeId || recipes[0]?.id || "");
  const [notes, setNotes] = useState("");
  const [slides, setSlides] = useState<DraftSlide[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  if (!signedIn) {
    return (
      <div className="rounded-3xl bg-paper p-6">
        <h2 className="font-display text-3xl">Post what you cooked</h2>
        <p className="mt-2 text-muted">Sign in to add a photo and the notes on what you changed.</p>
        <Link href={`/sign-in?next=${encodeURIComponent(returnTo)}`} className="btn btn-primary mt-4">
          Sign in
        </Link>
      </div>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const result = (await act({
        type: "createPost",
        recipeId,
        photoUrl: slides.find((slide) => slide.kind === "image")?.url ?? slides[0]?.url ?? "",
        media: slides,
        notes,
      })) as { id?: string };
      router.push(result.id ? `/p/${result.id}` : "/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post that dish.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-3xl bg-paper p-5">
      <h2 className="font-display text-3xl">I cooked this</h2>
      <label className="block text-sm font-semibold" htmlFor="recipe">
        Recipe you cooked from
      </label>
      <select id="recipe" className="field" value={recipeId} onChange={(event) => setRecipeId(event.target.value)}>
        {recipes.map((recipe) => (
          <option key={recipe.id} value={recipe.id}>
            {recipe.title} · {recipe.author}
          </option>
        ))}
      </select>
      <label className="block text-sm font-semibold" htmlFor="notes">
        What did you tweak?
      </label>
      <textarea id="notes" className="field min-h-28" maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Less salt, extra lime, cooked it a minute longer…" />
      <MediaPicker slides={slides} onChange={setSlides} />
      {error ? <p className="text-sm text-terra">{error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending || slides.length === 0 || !recipeId}>
        {pending ? "Posting…" : "Post to the feed"}
      </button>
    </form>
  );
}

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await postJson("/api/auth/sign-in", { email, password });
      router.push(safeNextPath(next));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Email" id="email">
        <input id="email" type="email" autoComplete="email" className="field" required value={email} onChange={(event) => setEmail(event.target.value)} />
      </Field>
      <Field label="Password" id="password">
        <input id="password" type="password" autoComplete="current-password" className="field" required value={password} onChange={(event) => setPassword(event.target.value)} />
      </Field>
      {error ? <p className="text-sm text-terra">{error}</p> : null}
      <button className="btn btn-primary w-full" type="submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    username: "",
    email: "",
    password: "",
    neighborhood: "",
    role: "home_cook",
    bio: "",
  });
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function set(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      await postJson("/api/auth/sign-up", form);
      router.push(safeNextPath(next));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create that account.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="First name" id="first-name">
          <input id="first-name" className="field" autoComplete="given-name" required value={form.firstName} onChange={(event) => set("firstName", event.target.value)} />
        </Field>
        <Field label="Last name" id="last-name">
          <input id="last-name" className="field" autoComplete="family-name" required value={form.lastName} onChange={(event) => set("lastName", event.target.value)} />
        </Field>
      </div>
      <Field label="Username" id="username">
        <input id="username" className="field" required minLength={3} maxLength={20} value={form.username} onChange={(event) => set("username", event.target.value)} />
      </Field>
      <Field label="Email" id="email">
        <input id="email" type="email" autoComplete="email" className="field" required value={form.email} onChange={(event) => set("email", event.target.value)} />
      </Field>
      <Field label="Password" id="password">
        <input id="password" type="password" autoComplete="new-password" className="field" required minLength={8} value={form.password} onChange={(event) => set("password", event.target.value)} />
      </Field>
      <Field label="How do you cook?" id="role">
        <select id="role" className="field" value={form.role} onChange={(event) => set("role", event.target.value)}>
          <option value="home_cook">Home cook</option>
          <option value="chef">Chef</option>
        </select>
      </Field>
      <Field label="Bio" id="bio">
        <textarea id="bio" className="field min-h-24" maxLength={400} value={form.bio} onChange={(event) => set("bio", event.target.value)} />
      </Field>
      {error ? <p className="text-sm text-terra">{error}</p> : null}
      <button className="btn btn-primary w-full" type="submit" disabled={pending}>
        {pending ? "Creating…" : "Create account"}
      </button>
    </form>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-semibold" htmlFor={id}>
      {label}
      <div className="mt-1 font-normal">{children}</div>
    </label>
  );
}

