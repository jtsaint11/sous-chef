import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { api } from "../../src/api";
import { takeImportMode, takeOnboardingDraft } from "../../src/onboarding-draft";
import { emptyDraft, RecipeEditor, recipePayload, type RecipeEditorValue } from "../../src/recipe-editor";

export default function CreateScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ import?: string }>();
  const [draft, setDraft] = useState<RecipeEditorValue>(emptyDraft);
  const [mode, setMode] = useState<"link" | "photo" | "">(params.import === "link" || params.import === "photo" ? params.import : "");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = takeOnboardingDraft();
    if (saved) setDraft(saved);
    const next = takeImportMode();
    if (next) setMode(next);
    setReady(true);
  }, []);

  if (!ready) return null;

  return (
    <RecipeEditor
      key={mode || "blank"}
      value={draft}
      onChange={setDraft}
      heading="New recipe"
      submitLabel="Publish recipe"
      initialImport={mode}
      onSubmit={async () => {
        const result = await api<{ slug: string }>("/api/mobile/recipes", {
          method: "POST",
          body: JSON.stringify(recipePayload(draft)),
        });
        router.replace(`/recipe/${result.slug}?from=publish`);
      }}
    />
  );
}
