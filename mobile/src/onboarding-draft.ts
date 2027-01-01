import type { SpokenRecipe } from "./dictate";
import { emptyDraft, type RecipeEditorValue } from "./recipe-editor";

let draft: RecipeEditorValue | null = null;
let importMode: "link" | "photo" | "" = "";

export function setOnboardingDraft(recipe: SpokenRecipe) {
  draft = {
    ...emptyDraft(),
    title: recipe.title,
    description: recipe.description,
    prepMinutes: String(recipe.prep || 15),
    cookMinutes: String(recipe.cook || 0),
    servings: String(recipe.servings || 4),
    difficulty: recipe.difficulty === "medium" || recipe.difficulty === "chef" ? recipe.difficulty : "easy",
    tags: recipe.tags.join(", "),
    ingredients: recipe.ingredients.length ? recipe.ingredients : emptyDraft().ingredients,
    steps: recipe.steps.length
      ? recipe.steps.map((step) => ({ title: step.title ?? "", body: step.body, note: step.note ?? "", timerSeconds: step.minutes ? Number(step.minutes) * 60 : null, clips: [] }))
      : emptyDraft().steps,
  };
}

export function takeOnboardingDraft() {
  const next = draft;
  draft = null;
  return next;
}

export function setImportMode(mode: "link" | "photo" | "") {
  importMode = mode;
}

export function takeImportMode() {
  const next = importMode;
  importMode = "";
  return next;
}
