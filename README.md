# Sous Chef

Sous Chef is a social kitchen: a curated feed of plates and recipes, multi-photo and video carousels, and a Virtual Cookbook. Profiles, structured recipes, “I cooked this” plates, remixes with lineage, cook-along mode, a weekly ingredient challenge, and moderation sit on the same app. Bites and Messages stay in the codebase behind feature flags (`ENABLE_BITES`, `ENABLE_MESSAGES`), both off by default.

## Stack

- Next.js 16 (App Router) and React 19
- TypeScript
- Tailwind CSS 4
- Postgres in production (`DATABASE_URL`), with a local Postgres-compatible fallback (PGlite) when that variable is unset
- Optional recipe cleanup through xAI or OpenAI for **Speak a Recipe**

## Local development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use **Switch demo account** in the header to step into a seeded cook. Seeded cooks do not have passwords. Create an account when you want email sign-in.

```bash
npm run typecheck
npm run lint
npm run build
npm start
```

`npm run build` produces the production build, then `scripts/migrate.mjs` applies `migrations/` when `DATABASE_URL` is set. With no `DATABASE_URL`, the app uses PGlite: a file-backed database in `.pglite/` during `next dev`, and an in-memory database for production builds and `next start`. The kitchen is seeded on first request.

Photos in `public/images` are Unsplash photographs bundled with the app. Short clips live in `public/media`. The cooks are fictional.

## Speak a Recipe

Dictation always produces a recipe locally. To have a model rewrite the transcript into a cleaner recipe, set one of these before `npm run dev` or `npm start`:

- `XAI_API_KEY` — used first (`grok-3`)
- `OPENAI_API_KEY` — used when no xAI key is set (`gpt-4o-mini`)

If neither key is set, or the model request fails, Speak a Recipe falls back to the local organizer.
