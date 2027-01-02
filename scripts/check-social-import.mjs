import assert from "node:assert/strict";
import {
  captionFromHtml,
  classifySocialUrl,
  extractSocialLink,
  looksLikeMissingRecipe,
  recipeOnlyPayload,
  stripInstagramWrapper,
} from "../src/lib/social-import.ts";

const share = 'Check this out https://www.instagram.com/reel/AbC123xyz/ and tell me what you think';
assert.equal(extractSocialLink(share)?.kind, "instagram");
assert.equal(extractSocialLink(share)?.shortcode, "AbC123xyz");
assert.equal(classifySocialUrl("https://instagram.com/p/PostCode1/")?.shortcode, "PostCode1");
assert.equal(classifySocialUrl("https://www.instagram.com/reels/ReelCode2/")?.shortcode, "ReelCode2");
assert.equal(classifySocialUrl("https://instagram.com/tv/TvCode3/")?.shortcode, "TvCode3");
assert.equal(classifySocialUrl("https://instagr.am/p/ShortCode4/")?.shortcode, "ShortCode4");
assert.equal(classifySocialUrl("https://www.tiktok.com/@cook/video/7212345678901234567")?.kind, "tiktok");
assert.equal(classifySocialUrl("https://vm.tiktok.com/ZMabcdef/")?.kind, "tiktok");
assert.equal(classifySocialUrl("https://vt.tiktok.com/ZSabcdef/")?.kind, "tiktok");
assert.equal(classifySocialUrl("https://www.tiktok.com/t/ZTabcdef/")?.kind, "tiktok");
assert.equal(classifySocialUrl("https://m.tiktok.com/v/7212345678901234567")?.kind, "tiktok");

assert.equal(classifySocialUrl("https://evil.example/instagram.com/p/abc"), null);
assert.equal(classifySocialUrl("https://127.0.0.1/p/abc"), null);
assert.equal(classifySocialUrl("https://localhost/reel/abc"), null);
assert.equal(extractSocialLink("https://example.com/not-social"), null);

assert.equal(
  stripInstagramWrapper('1,234 likes, 56 comments - pasta.cook on March 2, 2024: "Lemon pasta. Boil noodles."'),
  "Lemon pasta. Boil noodles.",
);
assert.equal(stripInstagramWrapper("Tomato &amp; basil"), "Tomato & basil");
assert.equal(
  stripInstagramWrapper('12 likes, 3 comments - chef on May 1, 2024: "Garlic shrimp.\n1 lb shrimp\n2 tbsp butter"'),
  "Garlic shrimp.\n1 lb shrimp\n2 tbsp butter",
);

const igHtml = `<html><meta property="og:description" content="12 likes, 3 comments - chef on May 1, 2024: &quot;Garlic butter shrimp. 1 lb shrimp. Sear 3 minutes.&quot;" /></html>`;
assert.match(captionFromHtml(igHtml, "instagram"), /Garlic butter shrimp/);

const ttHtml = `<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">{"item":{"desc":"Crispy potatoes\\n2 lb potatoes\\nRoast until golden."}}</script></html>`;
assert.match(captionFromHtml(ttHtml, "tiktok"), /Crispy potatoes/);
assert.match(captionFromHtml(ttHtml, "tiktok"), /2 lb potatoes/);

const igJson = `<html><meta property="og:description" content="Short teaser..." /><script>{"edge_media_to_caption":{"edges":[{"node":{"text":"Weeknight chili\\n1 lb beef\\n1 onion\\nSimmer 30 minutes."}}]}}</script></html>`;
assert.match(captionFromHtml(igJson, "instagram"), /1 lb beef/);

assert.equal(looksLikeMissingRecipe("Comment RECIPE for the link in bio"), true);
assert.equal(looksLikeMissingRecipe("How many frogs did you find? Check out the community today."), false);
assert.equal(looksLikeMissingRecipe("Lemon pasta\nIngredients\n1 lb pasta\n2 tbsp butter\nBoil and toss."), false);

assert.equal(recipeOnlyPayload({ recipe: { title: "Soup", ingredients: [], steps: [] }, source: "local" }), true);
assert.equal(recipeOnlyPayload({ recipe: { title: "Soup" }, thumbnail: "https://cdn.example/x.jpg" }), false);

console.log("social import checks passed");
