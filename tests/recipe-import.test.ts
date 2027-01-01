import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { organizeNotes } from "../src/lib/recipe-parse";
import { recipeTextFromHtml } from "../src/lib/recipe-link";
import { parseVoice } from "../src/lib/voice";
import { ingredientLine, scaleIngredient } from "../src/lib/quantity";

const benchmark = readFileSync(new URL("./fixtures/chicken-bean-soup.txt", import.meta.url), "utf8");

const GROUPS = [
  "The Chicken & Sear",
  "The Aromatic Base (Soffritto)",
  "The Soup & Body",
  "The Creamy & Bright Finish",
];

function assertBenchmark(recipe: ReturnType<typeof organizeNotes>) {
  assert.equal(recipe.ingredients.length, 22);
  assert.deepEqual([...new Set(recipe.ingredients.map((item) => item.group))], GROUPS);
  assert.equal(recipe.ingredients.some((item) => GROUPS.includes(item.name) || /for the /i.test(item.name)), false);
  assert.equal(recipe.ingredients[0]?.amount, "680");
  assert.equal(recipe.ingredients[0]?.unit, "g");
  assert.match(recipe.ingredients[0]?.name ?? "", /bone-in, skin-on chicken thighs/);
  assert.match(recipe.ingredients[0]?.name ?? "", /boneless, skinless thighs/);
  assert.match(recipe.ingredients[0]?.note ?? "", /1\.5 lbs/);
  assert.equal(recipe.ingredients[11]?.amount, "1.5");
  assert.equal(recipe.ingredients[11]?.unit, "L");
  assert.match(recipe.ingredients[11]?.note ?? "", /6 cups/);
  assert.match(recipe.ingredients[13]?.note ?? "", /two 15-oz cans/);
  assert.match(recipe.ingredients[13]?.note ?? "", /drained and rinsed/);
  assert.match(recipe.ingredients[10]?.name ?? "", /optional/);
  assert.match(recipe.ingredients[21]?.note ?? "", /for serving/);
  assert.equal(recipe.steps.length, 6);
  assert.equal(recipe.steps[0]?.title, "Render and sear the chicken");
  assert.equal(recipe.steps[0]?.minutes, "10");
  assert.match(recipe.steps[0]?.body ?? "", /190°C \/ 375°F/);
  assert.match(recipe.steps[0]?.body ?? "", /medium-high heat/);
  assert.match(recipe.steps[0]?.note ?? "", /The Science:/);
  assert.match(recipe.steps[0]?.note ?? "", /Maillard reaction/);
  assert.equal(recipe.steps[2]?.minutes, "20");
  assert.match(recipe.steps[2]?.body ?? "", /74°C \(165°F\)/);
  assert.equal(recipe.steps[5]?.title, "Wilt the greens and mount the cream");
  assert.match(recipe.steps[5]?.note ?? "", /The Science:/);
  assert.match(recipe.steps[5]?.note ?? "", /without ever curdling/);
  assert.equal(recipe.steps.some((step) => /The Science/.test(step.body) && !step.note), false);
  assert.ok(recipe.title.length >= 3 && recipe.title !== "Untitled recipe");
  assert.ok(recipe.description.length > 20);
  assert.ok(recipe.cook >= 50);
  assert.ok(recipe.servings >= 2);
}

describe("pasted notes import", () => {
  it("keeps the benchmark recipe aligned with the source", () => {
    assertBenchmark(organizeNotes(benchmark));
  });

  it("decodes HTML entities in pasted headings", () => {
    const recipe = organizeNotes(benchmark.replaceAll("&", "&amp;"));
    assert.deepEqual([...new Set(recipe.ingredients.map((item) => item.group))], GROUPS);
  });

  it("does not treat medium-high heat as recipe difficulty metadata", () => {
    const recipe = organizeNotes(benchmark);
    assert.match(recipe.steps[0]?.body ?? "", /medium-high heat/);
    assert.match(recipe.steps[4]?.body ?? "", /medium-low heat/);
  });
});

describe("link import parsing", () => {
  it("reads JSON-LD groups, HowTo steps, and dual units", () => {
    const html = `<!doctype html><html><head>
      <script type="application/ld+json">${JSON.stringify({
        "@type": "Recipe",
        name: "Weeknight chicken soup",
        description: "A pot of chicken, beans, and rice.",
        recipeYield: "4 servings",
        recipeIngredient: [
          "680 g (1.5 lbs) bone-in, skin-on chicken thighs",
          "1.5 L (6 cups) low-sodium chicken stock (warmed)",
          "1 bay leaf",
        ],
        recipeInstructions: [
          {
            "@type": "HowToStep",
            name: "Render and sear the chicken",
            text: "Pat the chicken dry and sear in olive oil over medium-high heat until golden, about 8-10 minutes.",
          },
          {
            "@type": "HowToStep",
            name: "Simmer the soup",
            text: "Add the stock and bay leaf and simmer for 20 minutes until the chicken shreds.",
          },
        ],
      })}</script>
    </head><body><p>Ignore this chrome</p></body></html>`;
    const text = recipeTextFromHtml(html);
    const recipe = organizeNotes(text);
    assert.equal(recipe.title, "Weeknight chicken soup");
    assert.equal(recipe.ingredients.length, 3);
    assert.equal(recipe.ingredients[0]?.amount, "680");
    assert.equal(recipe.ingredients[0]?.unit, "g");
    assert.match(recipe.ingredients[0]?.note ?? "", /1\.5 lbs/);
    assert.equal(recipe.steps.length, 2);
    assert.match(recipe.steps[0]?.title || recipe.steps[0]?.body || "", /Render and sear the chicken/);
    assert.match(recipe.steps[0]?.body ?? "", /medium-high heat/);
  });

  it("preserves line breaks from recipe HTML when JSON-LD is missing", () => {
    const html = `<article>
      <h1>Tomato toast</h1>
      <h2>Ingredients</h2>
      <p>The Toast</p>
      <ul><li>2 slices bread</li><li>1 tbsp olive oil</li></ul>
      <h2>Method</h2>
      <ol><li>Toast the bread until crisp.</li><li>Rub with oil and serve.</li></ol>
    </article>`;
    const recipe = organizeNotes(recipeTextFromHtml(html));
    assert.equal(recipe.ingredients.length, 2);
    assert.equal(recipe.steps.length, 2);
    assert.equal(recipe.ingredients[0]?.group, "The Toast");
  });
});

describe("photo import parsing", () => {
  it("parses OCR text that kept recipe line breaks", () => {
    assertBenchmark(organizeNotes(benchmark));
  });

  it("restores structure from flattened photo text", () => {
    const flat = benchmark.replace(/\s+/g, " ").trim();
    const recipe = organizeNotes(flat);
    assert.equal(recipe.ingredients.length, 22);
    assert.equal(recipe.steps.length, 6);
    assert.deepEqual([...new Set(recipe.ingredients.map((item) => item.group))], GROUPS);
    assert.match(recipe.steps[0]?.note ?? "", /The Science:/);
  });
});

describe("voice fallback and scaling", () => {
  it("uses the local organizer when no model key is set", async () => {
    const previousXai = process.env.XAI_API_KEY;
    const previousOpenAi = process.env.OPENAI_API_KEY;
    delete process.env.XAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      const parsed = await parseVoice(benchmark);
      assert.equal(parsed.source, "local");
      assertBenchmark(parsed.recipe);
    } finally {
      if (previousXai) process.env.XAI_API_KEY = previousXai;
      if (previousOpenAi) process.env.OPENAI_API_KEY = previousOpenAi;
    }
  });

  it("scales primary amounts and dual-unit notes together", () => {
    const scaled = scaleIngredient({ amount: "680", unit: "g", name: "chicken thighs", note: "1.5 lbs; or boneless thighs" }, 2);
    assert.equal(scaled.amount, "1360");
    assert.match(scaled.note, /^3 lbs/);
    assert.match(ingredientLine(scaled), /1360 g \(3 lbs\)/);
  });
});
