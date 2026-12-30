import Link from "next/link";
import { CopyProfileLink } from "@/components/copy-profile-link";
import { Avatar, Photo } from "@/components/ui";
import { cookedThisLabel } from "@/lib/cook-count";
import { looksLikeVideo } from "@/lib/media-url";

type BioRecipe = {
  slug: string;
  title: string;
  image: string;
  imageAlt: string;
  video?: boolean;
  cookCount?: number;
};

export function CreatorBio({
  displayName,
  username,
  bio,
  hue,
  avatarUrl,
  recipes,
}: {
  displayName: string;
  username: string;
  bio: string;
  hue: number;
  avatarUrl: string;
  recipes: BioRecipe[];
}) {
  return (
    <div className="mx-auto max-w-[560px] pb-10">
      <header className="px-1 pt-4 text-center">
        <div className="flex justify-center">
          <Avatar name={displayName} hue={hue} src={avatarUrl} size={88} />
        </div>
        <h1 className="mt-4 font-display text-4xl tracking-[-0.03em]">{displayName}</h1>
        <p className="mt-1 text-sm text-muted">@{username}</p>
        {bio ? <p className="mx-auto mt-3 max-w-md text-[15px] leading-6 text-ink">{bio}</p> : null}
        <p className="mt-3 text-xs font-semibold uppercase tracking-[0.16em] text-muted">passataapp.com/u/{username}</p>
        <div className="mt-5 flex justify-center">
          <CopyProfileLink username={username} />
        </div>
      </header>

      {recipes.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="font-display text-3xl tracking-[-0.03em]">No public recipes yet</p>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">{displayName} hasn&apos;t published a recipe yet.</p>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4">
          {recipes.map((recipe) => {
            const video = Boolean(recipe.video) || looksLikeVideo(recipe.image);
            return (
              <li key={recipe.slug}>
                <Link href={`/recipes/${recipe.slug}`} className="card block overflow-hidden">
                  <Photo src={recipe.image} alt={recipe.imageAlt || recipe.title} video={video} className="aspect-[4/3] w-full" />
                  <div className="p-4">
                    <p className="font-display text-2xl leading-tight tracking-[-0.03em]">{recipe.title}</p>
                    <p className="mt-2 text-sm text-muted">{cookedThisLabel(recipe.cookCount ?? 0)}</p>
                    <p className="mt-1 text-xs text-muted">passataapp.com/recipes/{recipe.slug}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-10 text-center text-sm text-muted">
        Cook from this kitchen on{" "}
        <Link href="/sign-in" className="font-semibold text-terra">
          passata
        </Link>
        .
      </p>
    </div>
  );
}
