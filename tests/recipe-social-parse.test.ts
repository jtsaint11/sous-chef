import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { organizeNotes } from "../src/lib/recipe-parse";
import { parseVoice } from "../src/lib/voice";
import { captionFromHtml, stripInstagramWrapper } from "../src/lib/social-import";
import { cleanSocialCaption } from "../src/lib/recipe-split";

function assertSplitRecipe(recipe: ReturnType<typeof organizeNotes>, minIngredients: number) {
  assert.ok(recipe.ingredients.length >= minIngredients, `expected at least ${minIngredients} ingredients, got ${recipe.ingredients.length}`);
  assert.equal(recipe.ingredients.some((item) => item.name.length > 80 || /\d+\s*(tbsp|tsp|cup|oz|lb).+\d+\s*(tbsp|tsp|cup|oz|lb)/i.test(`${item.amount} ${item.unit} ${item.name}`)), false);
  assert.ok(recipe.title.length >= 3 && recipe.title !== "Untitled recipe");
  assert.doesNotMatch(recipe.title, /#|https?:\/\/|@\w+/);
  assert.ok(recipe.description.length >= 24);
  assert.doesNotMatch(recipe.description, /#\w+|follow for more|link in bio/i);
  assert.ok(recipe.steps.length >= 1);
}

describe("instagram and tiktok caption parsing", () => {
  it("splits a collapsed dash-separated Instagram caption into ingredient rows", () => {
    const caption = `Garlic Butter Chicken 🧄✨ The easiest weeknight dinner! INGREDIENTS - 1 lb chicken thighs - 4 tbsp butter - 6 cloves garlic, minced - 1 tsp paprika - salt and pepper to taste - 2 tbsp parsley INSTRUCTIONS 1. Season the chicken 2. Sear until golden 3. Add butter and garlic 4. Finish with parsley #recipe #chicken follow for more!`;
    const recipe = organizeNotes(caption);
    assertSplitRecipe(recipe, 5);
    assert.match(recipe.title, /garlic butter chicken/i);
    assert.equal(recipe.ingredients.some((item) => /4 tbsp butter.+garlic/i.test(item.name)), false);
  });

  it("splits emoji-separated and comma-separated captions", () => {
    const emoji = organizeNotes("Crispy potatoes 🥔 2 lb potatoes 🫒 3 tbsp olive oil 🧂 salt 🔥 Roast at 425 for 30 minutes until golden");
    assertSplitRecipe(emoji, 3);
    const comma = organizeNotes("Lemon pasta. Ingredients: 8 oz spaghetti, 2 tbsp butter, 1 lemon, 1/2 cup parmesan, salt. Instructions: Boil pasta. Toss with butter and lemon.");
    assertSplitRecipe(comma, 5);
    assert.match(comma.title, /lemon pasta/i);
  });

  it("keeps multi-section salmon ingredients in groups", () => {
    const recipe = organizeNotes("Honey garlic salmon For the salmon 1 lb salmon 1 tbsp olive oil salt For the sauce 3 tbsp honey 2 tbsp soy sauce 3 cloves garlic Instructions 1. Pat salmon dry and season. 2. Whisk the sauce. 3. Sear salmon and glaze.");
    assertSplitRecipe(recipe, 6);
    assert.deepEqual([...new Set(recipe.ingredients.map((item) => item.group))], ["For the salmon", "For the sauce"]);
  });

  it("parses a messy TikTok caption with hashtags and promo text", () => {
    const caption = `the BEST garlic noodles you will ever make ingredients: 1 lb spaghetti 6 tbsp butter 8 cloves garlic 1/4 cup soy sauce 2 tbsp oyster sauce green onion boil noodles. melt butter, add garlic. toss with sauces. top with green onion. #garlicnoodles #fyp follow for more recipes!! link in bio`;
    const recipe = organizeNotes(caption);
    assertSplitRecipe(recipe, 6);
    assert.match(recipe.title, /garlic noodles/i);
    assert.equal(recipe.ingredients.some((item) => /oyster sauce.+green onion/i.test(item.name)), false);
  });

  it("preserves Instagram caption newlines from metadata and JSON", () => {
    const wrapped = stripInstagramWrapper('12 likes, 3 comments - chef on May 1, 2024: "Garlic butter shrimp.\n1 lb shrimp\n2 tbsp butter\nSear 3 minutes."');
    assert.match(wrapped, /1 lb shrimp\n2 tbsp butter/);
    const html = `<html>
      <meta property="og:description" content="12 likes, 3 comments - chef on May 1, 2024: &quot;Short teaser...&quot;" />
      <script>{"caption":{"text":"Garlic butter shrimp\\nIngredients\\n1 lb shrimp\\n2 tbsp butter\\n4 cloves garlic\\nSear the shrimp in butter."}}</script>
    </html>`;
    const caption = captionFromHtml(html, "instagram");
    assert.match(caption, /1 lb shrimp/);
    assert.match(caption, /4 cloves garlic/);
    const recipe = organizeNotes(cleanSocialCaption(caption));
    assertSplitRecipe(recipe, 3);
  });

  it("reads a full TikTok description instead of a truncated teaser", () => {
    const html = `<html>
      <meta property="og:description" content="Best cookies ever..." />
      <script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{"item":{"desc":"Brown butter cookies\\n1 cup butter\\n3/4 cup sugar\\n1 egg\\n1 tsp vanilla\\n2 cups flour\\nBake at 350 until the edges are golden."}}</script>
    </html>`;
    const caption = captionFromHtml(html, "tiktok");
    const recipe = organizeNotes(cleanSocialCaption(caption));
    assertSplitRecipe(recipe, 5);
    assert.match(recipe.title, /brown butter cookies/i);
  });
});

describe("notes and speech without a title", () => {
  it("infers a title and overview from unorganized pasted notes", () => {
    const recipe = organizeNotes("chicken thighs, garlic, lemon, olive oil. sear the chicken, add garlic and lemon, finish with herbs.");
    assertSplitRecipe(recipe, 4);
    assert.match(recipe.title, /chicken/i);
  });

  it("organizes a spoken transcript that never names the dish up front", async () => {
    const previousXai = process.env.XAI_API_KEY;
    const previousOpenAi = process.env.OPENAI_API_KEY;
    delete process.env.XAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      const parsed = await parseVoice("Okay so this is garlic butter shrimp. You will need a pound of shrimp, four tablespoons of butter, and six cloves of garlic. First pat the shrimp dry then sear them in butter and finish with garlic.");
      assert.equal(parsed.source, "local");
      assertSplitRecipe(parsed.recipe, 3);
      assert.match(parsed.recipe.title, /shrimp/i);
    } finally {
      if (previousXai) process.env.XAI_API_KEY = previousXai;
      if (previousOpenAi) process.env.OPENAI_API_KEY = previousOpenAi;
    }
  });
});
