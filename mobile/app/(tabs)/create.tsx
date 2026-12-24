import { useRouter } from "expo-router";
import { useState } from "react";
import { api } from "../../src/api";
import { emptyDraft, RecipeEditor, recipePayload, type RecipeEditorValue } from "../../src/recipe-editor";

export default function CreateScreen() {
  const router = useRouter();
  const [draft, setDraft] = useState<RecipeEditorValue>(emptyDraft);

  return (
    <RecipeEditor
      value={draft}
      onChange={setDraft}
      heading="New recipe"
      submitLabel="Publish recipe"
      onSubmit={async () => {
        const result = await api<{ slug: string }>("/api/mobile/recipes", {
          method: "POST",
          body: JSON.stringify(recipePayload(draft)),
        });
        router.push(`/recipe/${result.slug}`);
      }}
    />
  );
}
