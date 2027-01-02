import { finalizeRecipe, organizeNotes } from "./recipe-parse";
import { sourceFromUrl, type RecipeSource } from "./source";
import { normalizeSourceUrl } from "./source-url";
import { parseVoice, type VoiceDraft } from "./voice";

export async function recipeFromText(text: string, link = "") {
  const parsed = await parseVoice(text);
  const recipe = finalizeRecipe(parsed.recipe.ingredients.length ? parsed.recipe : organizeNotes(text), text);
  if (recipe.ingredients.length < 1 || recipe.steps.length < 1) return null;
  const attribution: RecipeSource = link ? sourceFromUrl(link) : { sourceUrl: "", sourcePlatform: "", sourceCreatorName: "" };
  const canonical = link ? normalizeSourceUrl(link) : "";
  return {
    recipe: publicRecipe(recipe),
    source: parsed.source,
    imported: Boolean(link),
    aiParsed: true,
    ...attribution,
    sourceUrl: attribution.sourceUrl || canonical,
  };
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
      group: cleanText(item.group ?? ""),
    })),
    steps: recipe.steps.map((step) => ({
      title: cleanText(step.title ?? ""),
      body: cleanText(step.body),
      minutes: step.minutes,
      note: cleanText(step.note ?? ""),
    })),
  };
}

function cleanText(value: string) {
  return value.replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
}
