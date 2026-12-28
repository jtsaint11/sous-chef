import { organizeNotes } from "./recipe-parse";
import { parseVoice, type VoiceDraft } from "./voice";

export async function recipeFromText(text: string) {
  const parsed = await parseVoice(text);
  const recipe = parsed.recipe.ingredients.length ? parsed.recipe : organizeNotes(text);
  if (recipe.ingredients.length < 1 || recipe.steps.length < 1) return null;
  return { recipe: publicRecipe(recipe), source: parsed.source };
}

export function publicRecipe(recipe: VoiceDraft) {
  return {
    title: cleanText(recipe.title),
    description: cleanText(recipe.description),
    prep: recipe.prep,
    cook: recipe.cook,
    servings: recipe.servings,
    difficulty: recipe.difficulty ?? "easy",
    tags: recipe.tags,
    ingredients: recipe.ingredients.map((item) => ({
      amount: cleanText(item.amount),
      unit: cleanText(item.unit),
      name: cleanText(item.name),
      note: cleanText(item.note),
    })),
    steps: recipe.steps.map((step) => ({ body: cleanText(step.body), minutes: step.minutes })),
  };
}

function cleanText(value: string) {
  return value.replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
}
