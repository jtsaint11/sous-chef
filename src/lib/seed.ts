import { sql, withClient, type Querier } from "./db";
import { seedLaunch } from "./launch";
import { ensurePhonePepper } from "./phone-pepper";

const g = globalThis as unknown as { chefSeed?: Promise<void> };

export function ensureSeeded() {
  g.chefSeed ??= ensureOnboardingColumns()
    .then(() => seedIfEmpty())
    .catch((error: unknown) => {
      g.chefSeed = undefined;
      throw error;
    });
  return g.chefSeed;
}

export function resetSeedCache() {
  g.chefSeed = undefined;
}

async function ensureOnboardingColumns() {
  await sql(`alter table users add column if not exists phone_hash text`);
  await sql(`alter table users add column if not exists onboarding_completed boolean not null default true`);
  await sql(`create index if not exists users_phone_hash_idx on users (phone_hash)`);
  await ensurePhonePepper();
}

function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

type Ing = [amount: string, unit: string, name: string, note: string];
type St = [body: string, timer: number | null];

const users = [
  {
    id: "user_maya",
    username: "maya",
    email: "maya@chefsocial.demo",
    displayName: "Maya Alvarez",
    role: "chef",
    neighborhood: "Seminole Heights",
    hue: 16,
    bio: "Wood fire, citrus, and the windows open. Recipes written so someone else can cook them on a Tuesday.",
  },
  {
    id: "user_dre",
    username: "dre",
    email: "dre@chefsocial.demo",
    displayName: "Andre Brooks",
    role: "home_cook",
    neighborhood: "Hyde Park",
    hue: 200,
    bio: "Weekend cast-iron cook. If it fits in a skillet, it is going in the skillet.",
  },
  {
    id: "user_linh",
    username: "linh",
    email: "linh@chefsocial.demo",
    displayName: "Linh Tran",
    role: "chef",
    neighborhood: "West Tampa",
    hue: 152,
    bio: "Herbs, heat, and a clean sear. Weeknight noodles and careful fish.",
  },
  {
    id: "user_sofia",
    username: "sofia",
    email: "sofia@chefsocial.demo",
    displayName: "Sofia Reyes",
    role: "home_cook",
    neighborhood: "Ybor City",
    hue: 338,
    bio: "Family recipes written down so they stop living only in my head.",
  },
  {
    id: "user_camille",
    username: "camille",
    email: "camille@chefsocial.demo",
    displayName: "Camille Duval",
    role: "chef",
    neighborhood: "St. Pete",
    hue: 286,
    bio: "Pastry chef. Pistachio, raspberry, olive oil, and any orange that falls in the yard.",
  },
  {
    id: "user_marcus",
    username: "marcus",
    email: "marcus@chefsocial.demo",
    displayName: "Marcus Hale",
    role: "home_cook",
    neighborhood: "Seminole Heights",
    hue: 32,
    bio: "Weeknight cook for two kids who will eat anything with crispy edges. Remixes welcome.",
  },
  {
    id: "user_priya",
    username: "priya",
    email: "priya@chefsocial.demo",
    displayName: "Priya Shah",
    role: "home_cook",
    neighborhood: "Hyde Park",
    hue: 262,
    bio: "Mostly vegetables, always citrus, never boring. I fork recipes until they fit a Tuesday.",
  },
  {
    id: "user_elena",
    username: "elena",
    email: "elena@chefsocial.demo",
    displayName: "Elena Varga",
    role: "chef",
    neighborhood: "St. Pete",
    hue: 188,
    bio: "Seafood. Citrus cream, cold shrimp, and a relish that uses the whole fruit.",
  },
] as const;

const follows: [string, string][] = [
  ["user_maya", "user_sofia"],
  ["user_maya", "user_linh"],
  ["user_maya", "user_camille"],
  ["user_maya", "user_marcus"],
  ["user_maya", "user_elena"],
  ["user_dre", "user_maya"],
  ["user_dre", "user_elena"],
  ["user_dre", "user_sofia"],
  ["user_dre", "user_camille"],
  ["user_linh", "user_elena"],
  ["user_linh", "user_maya"],
  ["user_linh", "user_priya"],
  ["user_linh", "user_dre"],
  ["user_sofia", "user_maya"],
  ["user_sofia", "user_camille"],
  ["user_sofia", "user_dre"],
  ["user_sofia", "user_marcus"],
  ["user_camille", "user_maya"],
  ["user_camille", "user_priya"],
  ["user_camille", "user_sofia"],
  ["user_camille", "user_elena"],
  ["user_marcus", "user_maya"],
  ["user_marcus", "user_sofia"],
  ["user_marcus", "user_dre"],
  ["user_marcus", "user_priya"],
  ["user_priya", "user_maya"],
  ["user_priya", "user_marcus"],
  ["user_priya", "user_camille"],
  ["user_priya", "user_linh"],
  ["user_elena", "user_linh"],
  ["user_elena", "user_dre"],
  ["user_elena", "user_maya"],
  ["user_elena", "user_camille"],
];

type RecipeSeed = {
  id: string;
  slug: string;
  author: string;
  title: string;
  description: string;
  cover: string;
  alt: string;
  prep: number;
  cook: number;
  servings: number;
  fork: string | null;
  root: string;
  tags: string[];
  hours: number;
  ingredients: Ing[];
  steps: St[];
};

const recipes: RecipeSeed[] = [
  {
    id: "recipe_roast",
    slug: "skillet-roast-chicken",
    author: "user_maya",
    title: "Skillet Roast Chicken",
    description:
      "A whole bird, an orange, and a skillet hot enough to blister the skin. Citrus in the pan, thyme in the cavity, and a rest that is not optional.",
    cover: "/images/roast-chicken.jpg",
    alt: "Whole roast chicken with herbs in a cast-iron skillet",
    prep: 20,
    cook: 65,
    servings: 4,
    fork: null,
    root: "recipe_roast",
    tags: ["chicken", "citrus", "sunday"],
    hours: 180,
    ingredients: [
      ["1", "whole", "chicken", "about 4 pounds"],
      ["2", "", "oranges", ""],
      ["1", "", "lemon", ""],
      ["6", "cloves", "garlic", "smashed"],
      ["3", "tbsp", "olive oil", ""],
      ["1", "tbsp", "honey", ""],
      ["1", "tbsp", "kosher salt", ""],
      ["1", "tsp", "black pepper", ""],
      ["1", "tsp", "smoked paprika", ""],
      ["4", "sprigs", "thyme", ""],
      ["", "", "flat-leaf parsley", "to finish"],
    ],
    steps: [
      ["Heat the oven to 425°F. Pat the chicken very dry, including under the wings. Wet skin will not blister.", null],
      ["Zest one orange. Juice both oranges and the lemon into a bowl with the zest, garlic, olive oil, honey, salt, pepper, and paprika.", null],
      ["Rub the chicken inside and out with the marinade. Tuck the thyme and any leftover zest into the cavity. Set it breast-side up in a cast-iron skillet and pour the remaining juice around, not over, the skin.", null],
      ["Roast until the thigh reads 165°F and the skin is deep gold. The orange in the pan should be jammy, not burnt black.", 3300],
      ["Rest the chicken in the skillet. This is when the juices settle and the citrus tightens into a sauce.", 600],
      ["Carve, spoon the pan juices over the meat, and finish with parsley.", null],
    ],
  },
  {
    id: "recipe_pepper",
    slug: "weeknight-pepper-chicken",
    author: "user_marcus",
    title: "Weeknight Pepper Chicken",
    description:
      "Maya's citrus chicken, pointed at a school night. Boneless thighs, a hotter oven, and peppers that char at the edges. Same marinade, half the clock.",
    cover: "/images/pepper-chicken.jpg",
    alt: "Bite-size chicken and peppers in a dark bowl with basil",
    prep: 15,
    cook: 25,
    servings: 4,
    fork: "recipe_roast",
    root: "recipe_roast",
    tags: ["chicken", "citrus", "weeknight"],
    hours: 120,
    ingredients: [
      ["1 1/2", "lb", "boneless chicken thighs", "cut in bite-size pieces"],
      ["1", "", "red bell pepper", "chunked"],
      ["1", "", "yellow bell pepper", "chunked"],
      ["1", "", "orange", "zested and juiced"],
      ["1", "", "lemon", "juiced"],
      ["4", "cloves", "garlic", "grated"],
      ["2", "tbsp", "olive oil", ""],
      ["1", "tsp", "honey", ""],
      ["1", "tsp", "kosher salt", ""],
      ["1/2", "tsp", "chili flake", ""],
      ["", "", "basil leaves", "to finish"],
      ["", "", "parmesan", "optional shard"],
    ],
    steps: [
      ["Heat the oven to 450°F. Stir orange zest and juice, lemon juice, garlic, oil, honey, salt, and chili flake.", null],
      ["Toss the chicken and peppers in the marinade. Spread them on a sheet pan in one layer so the edges can char.", null],
      ["Roast until the chicken is cooked through and the pepper edges blister.", 1320],
      ["Rest a few minutes, then tumble into a bowl. Basil on top, parmesan if the kids allow it.", 180],
    ],
  },
  {
    id: "recipe_bowl",
    slug: "bay-grain-bowl",
    author: "user_priya",
    title: "Harvest Grain Bowl",
    description:
      "I wanted Marcus's citrus marinade on a Tuesday that didn't include chicken. Farro, crispy tofu, cabbage, and orange yogurt. The lineage still tastes like Maya's skillet.",
    cover: "/images/grain-bowl.jpg",
    alt: "Grain bowl with tofu, cabbage, tomato, egg, and corn",
    prep: 20,
    cook: 30,
    servings: 2,
    fork: "recipe_pepper",
    root: "recipe_roast",
    tags: ["vegetarian", "citrus", "bowl"],
    hours: 70,
    ingredients: [
      ["1", "cup", "farro", "or brown rice"],
      ["14", "oz", "firm tofu", "pressed and cubed"],
      ["1", "", "orange", "zested and juiced"],
      ["1/2", "cup", "plain yogurt", ""],
      ["1", "tbsp", "olive oil", ""],
      ["1", "clove", "garlic", "grated"],
      ["1", "cup", "red cabbage", "shredded"],
      ["1", "cup", "cucumber", "diced"],
      ["1", "cup", "cherry tomatoes", "halved"],
      ["1/2", "cup", "edamame", ""],
      ["1/2", "cup", "corn", ""],
      ["2", "", "eggs", "jammy, optional"],
      ["", "", "salt and chili flake", ""],
    ],
    steps: [
      ["Simmer the farro in salted water until tender, then drain.", 1200],
      ["Stir orange zest and a spoon of juice into the yogurt with a pinch of salt. That's the dressing.", null],
      ["Toss the tofu with olive oil, garlic, the rest of the orange juice, salt, and chili flake. Sear in a hot pan until the faces are deep gold.", 240],
      ["Build the bowls: farro, tofu, cabbage, cucumber, tomato, edamame, corn, and an egg if you want one. Dress with the orange yogurt.", null],
    ],
  },
  {
    id: "recipe_gumbo",
    slug: "ybor-shrimp-gumbo",
    author: "user_sofia",
    title: "Sunday Shrimp Gumbo",
    description:
      "Okra, a dark roux, smoked sausage, and shrimp. This is my grandmother's pot, written down so it stops changing every time I tell it.",
    cover: "/images/shrimp-gumbo.jpg",
    alt: "Bowl of shrimp gumbo with rice, okra, and herbs",
    prep: 25,
    cook: 50,
    servings: 6,
    fork: null,
    root: "recipe_gumbo",
    tags: ["shrimp", "gumbo", "sunday"],
    hours: 160,
    ingredients: [
      ["1/2", "cup", "oil", "for the roux"],
      ["1/2", "cup", "flour", ""],
      ["1", "", "onion", "diced"],
      ["1", "", "green bell pepper", "diced"],
      ["2", "ribs", "celery", "diced"],
      ["4", "cloves", "garlic", ""],
      ["1/2", "lb", "smoked sausage", "sliced"],
      ["2", "cups", "okra", "sliced"],
      ["1", "can", "diced tomato", "14 ounces"],
      ["6", "cups", "chicken stock", ""],
      ["1", "lb", "shrimp", "peeled"],
      ["", "", "cooked rice, scallion, parsley", "to serve"],
      ["", "", "salt, pepper, cayenne, thyme", ""],
    ],
    steps: [
      ["Stir oil and flour in a heavy pot over medium heat until the roux is the color of a pecan. Do not walk away.", 600],
      ["Add onion, pepper, and celery. Cook until they soften, then garlic and sausage.", 300],
      ["Pour in stock, tomato, okra, and thyme. Simmer until the okra softens and the pot tastes round.", 1500],
      ["Stir in the shrimp and cook only until they turn pink. Salt, cayenne, and a grind of pepper.", 180],
      ["Ladle over rice. Scallion and parsley on top.", null],
    ],
  },
  {
    id: "recipe_shrimp",
    slug: "lemon-gulf-shrimp",
    author: "user_dre",
    title: "Lemon Shrimp",
    description:
      "Shell-on shrimp, salt, lemon, and a slick of garlic butter. Weeknights are this: a hot pan, four minutes, and a platter.",
    cover: "/images/gulf-shrimp.jpg",
    alt: "Shell-on shrimp on a white plate with lemon",
    prep: 10,
    cook: 8,
    servings: 2,
    fork: null,
    root: "recipe_shrimp",
    tags: ["shrimp", "citrus", "skillet"],
    hours: 100,
    ingredients: [
      ["12", "", "shell-on shrimp", "about 1 pound"],
      ["1", "", "lemon", "half juiced, half in wedges"],
      ["2", "tbsp", "butter", ""],
      ["2", "cloves", "garlic", "smashed"],
      ["1", "tbsp", "olive oil", ""],
      ["", "", "kosher salt", ""],
      ["", "", "parsley or a few lettuce leaves", "to serve"],
    ],
    steps: [
      ["Pat the shrimp dry and salt them. Heat oil in a skillet until it shimmers.", null],
      ["Sear the shrimp in a single layer, turning once, until the shells are coral and the flesh is just opaque.", 90],
      ["Add butter, garlic, and lemon juice. Baste for a minute, then pull the pan off the heat before the garlic browns.", 60],
      ["Pile onto a plate with lettuce if you have it and the remaining lemon wedges.", null],
    ],
  },
  {
    id: "recipe_noodles",
    slug: "coconut-lime-noodles",
    author: "user_linh",
    title: "Coconut Lime Noodles",
    description:
      "Rice noodles in a coconut broth with lime, chicken, and a pile of crunch. Mild enough to share and bright enough to remember.",
    cover: "/images/lime-noodles.jpg",
    alt: "Coconut noodle bowl with chicken, lime, carrot, and herbs",
    prep: 20,
    cook: 20,
    servings: 4,
    fork: null,
    root: "recipe_noodles",
    tags: ["noodles", "citrus", "chicken"],
    hours: 90,
    ingredients: [
      ["10", "oz", "rice noodles", ""],
      ["1", "lb", "chicken breast", "thinly sliced"],
      ["1", "can", "coconut milk", "13.5 ounces"],
      ["2", "cups", "chicken stock", ""],
      ["2", "", "limes", "one juiced, one in wheels"],
      ["1", "tbsp", "fish sauce", ""],
      ["1", "tsp", "sugar", ""],
      ["2", "cloves", "garlic", ""],
      ["1", "", "carrot", "cut in matchsticks"],
      ["1/4", "", "red onion", "sliced thin"],
      ["", "", "cilantro and chili oil", "to finish"],
    ],
    steps: [
      ["Soak or boil the noodles until they bend, then drain and rinse so they don't clump.", 480],
      ["Simmer coconut milk, stock, lime juice, fish sauce, sugar, and garlic for a few minutes.", 240],
      ["Add the chicken and poach gently until just cooked. Don't let the broth boil hard or the meat toughens.", 360],
      ["Divide noodles into bowls, ladle the chicken and broth over, and top with carrot, onion, lime wheels, cilantro, and chili oil.", null],
    ],
  },
  {
    id: "recipe_salmon",
    slug: "citrus-cream-salmon",
    author: "user_elena",
    title: "Citrus Cream Salmon",
    description:
      "Orange juice cooked down into a cream sauce, salmon nestled in until it flakes, lemon and herbs on top. A skillet that still feels like service.",
    cover: "/images/citrus-salmon.jpg",
    alt: "Salmon fillets in an orange cream sauce with lemon and herbs",
    prep: 10,
    cook: 18,
    servings: 2,
    fork: null,
    root: "recipe_salmon",
    tags: ["salmon", "citrus", "skillet"],
    hours: 80,
    ingredients: [
      ["2", "", "salmon fillets", "about 6 ounces each"],
      ["1", "cup", "orange juice", "fresh if you can"],
      ["1/2", "cup", "heavy cream", ""],
      ["2", "cloves", "garlic", "sliced"],
      ["1", "tbsp", "butter", ""],
      ["1", "", "lemon", "sliced"],
      ["", "", "salt and black pepper", ""],
      ["", "", "soft herbs", "parsley, oregano, or thyme"],
    ],
    steps: [
      ["Salt the salmon. Reduce the orange juice with the garlic in a wide pan until it tastes sweet and thick.", 240],
      ["Stir in the cream and butter. Simmer until the sauce coats a spoon.", 180],
      ["Nestle in the salmon, skin-side down if it has skin. Spoon the sauce over and cook until the center just flakes.", 360],
      ["Off the heat, add lemon slices, pepper, and a handful of herbs.", null],
    ],
  },
  {
    id: "recipe_cake",
    slug: "pistachio-raspberry-cake",
    author: "user_camille",
    title: "Pistachio Raspberry Cake",
    description:
      "A pistachio sponge, raspberries, and cream. The cake for a week that wants something sweet that is not another orange. The fruit stays bright if you don't overbake.",
    cover: "/images/raspberry-cake.jpg",
    alt: "Slice of pistachio layer cake topped with fresh raspberries",
    prep: 30,
    cook: 28,
    servings: 10,
    fork: null,
    root: "recipe_cake",
    tags: ["dessert", "pistachio", "raspberry"],
    hours: 60,
    ingredients: [
      ["1", "cup", "pistachios", "unsalted, finely ground"],
      ["1", "cup", "flour", ""],
      ["1", "tsp", "baking powder", ""],
      ["1/2", "tsp", "salt", ""],
      ["3/4", "cup", "sugar", ""],
      ["1/2", "cup", "olive oil", "or neutral oil"],
      ["2", "", "eggs", ""],
      ["1/2", "cup", "milk", ""],
      ["2", "cups", "raspberries", "plus more to finish"],
      ["1", "cup", "heavy cream", "whipped with 1 tbsp sugar"],
    ],
    steps: [
      ["Heat the oven to 350°F. Line two 8-inch pans. Whisk pistachios, flour, baking powder, and salt.", null],
      ["Whisk sugar, oil, eggs, and milk. Fold in the dry mix. Divide between the pans and scatter a few raspberries into the batter.", null],
      ["Bake until the centers spring back and a tester comes out clean.", 1680],
      ["Cool in the pans, then turn out and cool completely before you even think about the cream.", 900],
      ["Layer with whipped cream and raspberries. Keep the rest of the berries on top, uncooked.", null],
    ],
  },
  {
    id: "recipe_salad",
    slug: "citrus-grove-salad",
    author: "user_camille",
    title: "Citrus Grove Salad",
    description:
      "Oranges, bitter greens, walnut, olive, and a vinaigrette made from the juice you just squeezed. Built for Citrus Week.",
    cover: "/images/citrus-salad.jpg",
    alt: "Green salad with orange, olives, walnut, and feta beside fresh orange halves",
    prep: 20,
    cook: 0,
    servings: 4,
    fork: null,
    root: "recipe_salad",
    tags: ["salad", "citrus", "challenge"],
    hours: 30,
    ingredients: [
      ["4", "", "oranges", "supremed, juice saved"],
      ["6", "cups", "mixed greens", ""],
      ["1", "", "carrot", "cut in matchsticks"],
      ["1/4", "", "red onion", "sliced thin"],
      ["1/3", "cup", "green olives", ""],
      ["1/3", "cup", "walnuts", "toasted"],
      ["1/3", "cup", "feta", ""],
      ["3", "tbsp", "olive oil", ""],
      ["1", "tsp", "honey", ""],
      ["", "", "salt and pepper", ""],
    ],
    steps: [
      ["Toast the walnuts in a dry pan until they smell sweet.", 180],
      ["Supreme the oranges over a bowl so you keep the juice. Whisk 3 tablespoons of that juice with olive oil, honey, salt, and pepper.", null],
      ["Toss the greens, carrot, and onion with most of the vinaigrette. Add oranges, olives, walnuts, and feta. Finish with the rest of the dressing.", null],
    ],
  },
  {
    id: "recipe_penne",
    slug: "ybor-sunday-penne",
    author: "user_sofia",
    title: "Sunday Penne",
    description:
      "A pork ragu that simmers while the coffee finishes. Tomato, garlic, a snowfall of parmesan. Monday is allowed to borrow it.",
    cover: "/images/sunday-penne.jpg",
    alt: "Penne in a tomato pork ragu with black pepper and cheese",
    prep: 15,
    cook: 35,
    servings: 4,
    fork: null,
    root: "recipe_penne",
    tags: ["pasta", "pork", "sunday"],
    hours: 140,
    ingredients: [
      ["12", "oz", "penne", ""],
      ["1", "lb", "ground pork", ""],
      ["1", "", "onion", "diced small"],
      ["4", "cloves", "garlic", ""],
      ["2", "tbsp", "olive oil", ""],
      ["1", "can", "crushed tomato", "28 ounces"],
      ["1", "tsp", "dried oregano", ""],
      ["1/2", "tsp", "fennel seed", "optional"],
      ["", "", "salt, pepper, chili flake", ""],
      ["", "", "parmesan and basil", "to finish"],
    ],
    steps: [
      ["Warm the oil and soften the onion. Add the pork and cook until it loses its pink, breaking it into small bits.", 480],
      ["Stir in garlic, oregano, and fennel. Pour in the tomato and a pinch of chili. Simmer until the sauce tightens and tastes sweet.", 1200],
      ["Boil the penne in well-salted water until just al dente. Transfer it to the sauce with a splash of pasta water and toss.", 660],
      ["Plate with parmesan, black pepper, and basil.", null],
    ],
  },
];

const posts: {
  id: string;
  author: string;
  recipe: string;
  photo: string;
  alt: string;
  notes: string;
  hours: number;
}[] = [
  {
    id: "post_dre_chicken",
    author: "user_dre",
    recipe: "recipe_roast",
    photo: "/images/roast-chicken.jpg",
    alt: "Roast chicken Andre cooked from Maya's skillet recipe",
    notes:
      "Cranked the last ten minutes. The oven runs cool, so the skin went darker than the recipe says. The orange in the pan turned into jam.",
    hours: 20,
  },
  {
    id: "post_priya_bowl",
    author: "user_priya",
    recipe: "recipe_bowl",
    photo: "/images/harvest-bowl.jpg",
    alt: "Vegetable bowl with avocado, sweet potato, chickpeas, and cabbage",
    notes:
      "Tuesday remix of my own bowl: sweet potato and avocado instead of the egg, chickpeas for the edamame. Orange yogurt still doing the heavy lifting.",
    hours: 12,
  },
  {
    id: "post_elena_rice",
    author: "user_elena",
    recipe: "recipe_shrimp",
    photo: "/images/shrimp-rice.jpg",
    alt: "Skillet of shrimp rice with lemon wedges and herbs",
    notes:
      "Folded Dre's lemon shrimp into rice with peas and a little more lemon. Tastes like the Saturday market on the way home.",
    hours: 16,
  },
  {
    id: "post_linh_salmon",
    author: "user_linh",
    recipe: "recipe_salmon",
    photo: "/images/plated-salmon.jpg",
    alt: "Seared salmon plated with cucumber relish and greens",
    notes:
      "Pop-up plating of Elena's salmon. I skipped the cream, seared it harder, and put a cucumber relish on top. Kept the citrus in the spoon of juice underneath.",
    hours: 9,
  },
  {
    id: "post_sofia_cake",
    author: "user_sofia",
    recipe: "recipe_cake",
    photo: "/images/raspberry-cake.jpg",
    alt: "Slice of Camille's pistachio raspberry cake",
    notes: "Sunday coffee cake from Camille's recipe. The pistachio stays quiet and the raspberries do the talking. It did not sink.",
    hours: 28,
  },
  {
    id: "post_marcus_pepper",
    author: "user_marcus",
    recipe: "recipe_pepper",
    photo: "/images/pepper-chicken.jpg",
    alt: "Weeknight pepper chicken Marcus cooked for his kids",
    notes: "Twenty-two minutes, two kids, zero leftovers. The crispy pepper edges were the whole point.",
    hours: 36,
  },
  {
    id: "post_maya_penne",
    author: "user_maya",
    recipe: "recipe_penne",
    photo: "/images/sunday-penne.jpg",
    alt: "Bowl of Sunday penne Maya cooked from Sofia's recipe",
    notes: "Sofia's Sunday penne on a Monday. I grated orange zest into the ragu because of course I did. She has not yelled at me yet.",
    hours: 8,
  },
  {
    id: "post_camille_salad",
    author: "user_camille",
    recipe: "recipe_salad",
    photo: "/images/citrus-salad.jpg",
    alt: "Citrus grove salad with extra orange",
    notes: "The grove salad, extra orange, for the challenge. Walnuts toasted harder than I wrote down.",
    hours: 6,
  },
  {
    id: "post_dre_noodles",
    author: "user_dre",
    recipe: "recipe_shrimp",
    photo: "/images/shrimp-noodles.jpg",
    alt: "Chili garlic noodles with shrimp and tomatoes",
    notes: "Same shrimp, different night: chili, garlic, noodles, a fistful of herbs. The lemon still belongs.",
    hours: 4,
  },
];

const comments: { id: string; author: string; type: "post" | "recipe"; target: string; body: string; hours: number }[] = [
  { id: "comment_1", author: "user_maya", type: "post", target: "post_dre_chicken", body: "That char is exactly what the bungalow oven does. Did the orange burn?", hours: 18 },
  { id: "comment_2", author: "user_dre", type: "post", target: "post_dre_chicken", body: "A little at the edge. I tucked it under the chicken for the last ten and it turned into sauce.", hours: 17 },
  { id: "comment_3", author: "user_camille", type: "post", target: "post_dre_chicken", body: "Saving this for Sunday. I want the jammy orange more than the chicken, if I'm honest.", hours: 15 },
  { id: "comment_4", author: "user_marcus", type: "recipe", target: "recipe_roast", body: "Forked this for a school night. Thighs instead of a whole bird, peppers in the pan.", hours: 110 },
  { id: "comment_5", author: "user_priya", type: "recipe", target: "recipe_roast", body: "The marinade is the whole story. I took it one step further and pointed it at tofu.", hours: 60 },
  { id: "comment_6", author: "user_elena", type: "recipe", target: "recipe_cake", body: "Brought a slice to the pass and it vanished. The pistachio is so polite.", hours: 40 },
  { id: "comment_7", author: "user_priya", type: "recipe", target: "recipe_cake", body: "Olive oil in a cake is my religion. Making this when the raspberries at the market look like this.", hours: 38 },
  { id: "comment_8", author: "user_marcus", type: "post", target: "post_priya_bowl", body: "You made my weeknight chicken look dressed up. The sweet potato is a good call.", hours: 10 },
  { id: "comment_9", author: "user_linh", type: "post", target: "post_priya_bowl", body: "The cabbage stays bright. I'd add mint and another lime if it were on my pass.", hours: 9 },
  { id: "comment_10", author: "user_elena", type: "post", target: "post_linh_salmon", body: "The relish is the right move for a hot night. Cream can wait until January.", hours: 7 },
  { id: "comment_11", author: "user_dre", type: "recipe", target: "recipe_gumbo", body: "Made the roux too fast the first time. Second pot, I stood there. Worth it.", hours: 50 },
  { id: "comment_12", author: "user_maya", type: "recipe", target: "recipe_gumbo", body: "This is the one I send people when they ask what Sunday tastes like at home.", hours: 48 },
  { id: "comment_13", author: "user_camille", type: "post", target: "post_sofia_cake", body: "You kept the layers even. I'm stealing the extra raspberries on the plate.", hours: 24 },
  { id: "comment_14", author: "user_maya", type: "recipe", target: "recipe_pepper", body: "This is the remix I hoped someone would write. The chili flake earns its place.", hours: 90 },
  { id: "comment_15", author: "user_priya", type: "recipe", target: "recipe_salad", body: "Took this outside. Extra orange, as instructed by the photo.", hours: 5 },
];

const likes: [string, "post" | "recipe", string][] = [
  ["user_dre", "recipe", "recipe_roast"],
  ["user_linh", "recipe", "recipe_roast"],
  ["user_sofia", "recipe", "recipe_roast"],
  ["user_camille", "recipe", "recipe_roast"],
  ["user_elena", "recipe", "recipe_roast"],
  ["user_maya", "recipe", "recipe_pepper"],
  ["user_priya", "recipe", "recipe_pepper"],
  ["user_dre", "recipe", "recipe_pepper"],
  ["user_marcus", "recipe", "recipe_bowl"],
  ["user_linh", "recipe", "recipe_bowl"],
  ["user_camille", "recipe", "recipe_bowl"],
  ["user_maya", "recipe", "recipe_gumbo"],
  ["user_dre", "recipe", "recipe_gumbo"],
  ["user_elena", "recipe", "recipe_gumbo"],
  ["user_linh", "recipe", "recipe_shrimp"],
  ["user_maya", "recipe", "recipe_shrimp"],
  ["user_sofia", "recipe", "recipe_noodles"],
  ["user_priya", "recipe", "recipe_noodles"],
  ["user_dre", "recipe", "recipe_salmon"],
  ["user_linh", "recipe", "recipe_salmon"],
  ["user_camille", "recipe", "recipe_salmon"],
  ["user_elena", "recipe", "recipe_cake"],
  ["user_priya", "recipe", "recipe_cake"],
  ["user_sofia", "recipe", "recipe_cake"],
  ["user_maya", "recipe", "recipe_salad"],
  ["user_marcus", "recipe", "recipe_salad"],
  ["user_dre", "recipe", "recipe_penne"],
  ["user_camille", "recipe", "recipe_penne"],
  ["user_maya", "post", "post_dre_chicken"],
  ["user_camille", "post", "post_dre_chicken"],
  ["user_elena", "post", "post_dre_chicken"],
  ["user_marcus", "post", "post_priya_bowl"],
  ["user_linh", "post", "post_priya_bowl"],
  ["user_maya", "post", "post_elena_rice"],
  ["user_dre", "post", "post_elena_rice"],
  ["user_elena", "post", "post_linh_salmon"],
  ["user_camille", "post", "post_linh_salmon"],
  ["user_camille", "post", "post_sofia_cake"],
  ["user_priya", "post", "post_sofia_cake"],
  ["user_maya", "post", "post_marcus_pepper"],
  ["user_sofia", "post", "post_maya_penne"],
  ["user_priya", "post", "post_camille_salad"],
  ["user_linh", "post", "post_dre_noodles"],
  ["user_elena", "post", "post_dre_noodles"],
];

const notifications: {
  id: string;
  user: string;
  actor: string;
  kind: "follow" | "like" | "comment" | "cooked" | "remix";
  href: string;
  message: string;
  hours: number;
  read: boolean;
}[] = [
  { id: "note_1", user: "user_maya", actor: "user_marcus", kind: "remix", href: "/recipes/weeknight-pepper-chicken", message: "Marcus Hale remixed your Skillet Roast Chicken.", hours: 120, read: false },
  { id: "note_2", user: "user_maya", actor: "user_priya", kind: "remix", href: "/recipes/bay-grain-bowl", message: "Priya Shah remixed a recipe in your Skillet Roast Chicken lineage.", hours: 70, read: false },
  { id: "note_3", user: "user_maya", actor: "user_dre", kind: "cooked", href: "/p/post_dre_chicken", message: "Andre Brooks cooked your Skillet Roast Chicken.", hours: 20, read: false },
  { id: "note_4", user: "user_maya", actor: "user_sofia", kind: "follow", href: "/u/sofia", message: "Sofia Reyes started following you.", hours: 150, read: true },
  { id: "note_5", user: "user_maya", actor: "user_camille", kind: "like", href: "/recipes/skillet-roast-chicken", message: "Camille Duval liked Skillet Roast Chicken.", hours: 40, read: true },
  { id: "note_6", user: "user_marcus", actor: "user_priya", kind: "remix", href: "/recipes/bay-grain-bowl", message: "Priya Shah remixed your Weeknight Pepper Chicken.", hours: 70, read: false },
  { id: "note_7", user: "user_marcus", actor: "user_maya", kind: "like", href: "/recipes/weeknight-pepper-chicken", message: "Maya Alvarez liked Weeknight Pepper Chicken.", hours: 90, read: true },
  { id: "note_8", user: "user_elena", actor: "user_linh", kind: "cooked", href: "/p/post_linh_salmon", message: "Linh Tran cooked your Citrus Cream Salmon.", hours: 9, read: false },
  { id: "note_9", user: "user_dre", actor: "user_elena", kind: "cooked", href: "/p/post_elena_rice", message: "Elena Varga cooked your Lemon Shrimp.", hours: 16, read: false },
  { id: "note_10", user: "user_camille", actor: "user_sofia", kind: "cooked", href: "/p/post_sofia_cake", message: "Sofia Reyes cooked your Pistachio Raspberry Cake.", hours: 28, read: false },
  { id: "note_11", user: "user_camille", actor: "user_elena", kind: "like", href: "/recipes/pistachio-raspberry-cake", message: "Elena Varga liked Pistachio Raspberry Cake.", hours: 40, read: true },
  { id: "note_12", user: "user_priya", actor: "user_marcus", kind: "comment", href: "/p/post_priya_bowl", message: "Marcus Hale commented on your Harvest Grain Bowl.", hours: 10, read: false },
];

async function seedIfEmpty() {
  const existing = await sql<{ n: number }>("select count(*)::int as n from users");
  if (Number(existing[0]?.n ?? 0) > 0) return;

  await withClient(async (q) => {
    await q("begin");
    try {
      const again = await q<{ n: number }>("select count(*)::int as n from users");
      if (Number(again[0]?.n ?? 0) > 0) {
        await q("commit");
        return;
      }
      await insertAll(q);
      await q("commit");
      console.log("passata seed ready");
    } catch (error) {
      await q("rollback").catch(() => undefined);
      const now = await sql<{ n: number }>("select count(*)::int as n from users");
      if (Number(now[0]?.n ?? 0) > 0) return;
      throw error;
    }
  });
}

async function insertAll(q: Querier) {
  for (const user of users) {
    await q(
      `insert into users (id, email, username, password_hash, display_name, first_name, last_name, bio, role, neighborhood, hue, is_demo, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,$12)`,
      [
        user.id,
        user.email,
        user.username,
        "!",
        user.displayName,
        user.displayName.split(" ")[0] ?? "",
        user.displayName.split(" ").slice(1).join(" "),
        user.bio,
        user.role,
        user.neighborhood,
        user.hue,
        hoursAgo(400),
      ],
    );
  }

  for (const [follower, following] of follows) {
    await q(
      `insert into follows (follower_id, following_id, created_at) values ($1,$2,$3)`,
      [follower, following, hoursAgo(200)],
    );
  }

  for (const recipe of recipes) {
    await q(
      `insert into recipes (id, author_id, slug, title, description, cover_url, image_alt, prep_minutes, cook_minutes, servings, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        recipe.id,
        recipe.author,
        recipe.slug,
        recipe.title,
        recipe.description,
        recipe.cover,
        recipe.alt,
        recipe.prep,
        recipe.cook,
        recipe.servings,
        hoursAgo(recipe.hours),
      ],
    );
    for (let i = 0; i < recipe.ingredients.length; i++) {
      const [amount, unit, name, note] = recipe.ingredients[i];
      await q(
        `insert into ingredients (id, recipe_id, position, amount, unit, name, note) values ($1,$2,$3,$4,$5,$6,$7)`,
        [`${recipe.id}_i${i}`, recipe.id, i + 1, amount, unit, name, note],
      );
    }
    for (let i = 0; i < recipe.steps.length; i++) {
      const [body, timer] = recipe.steps[i];
      await q(
        `insert into steps (id, recipe_id, position, body, timer_seconds) values ($1,$2,$3,$4,$5)`,
        [`${recipe.id}_s${i}`, recipe.id, i + 1, body, timer],
      );
    }
    for (const tag of recipe.tags) {
      await q(`insert into recipe_tags (recipe_id, tag) values ($1,$2)`, [recipe.id, tag]);
    }
  }

  for (const recipe of recipes) {
    await q(`update recipes set forked_from_id = $2, root_id = $3 where id = $1`, [
      recipe.id,
      recipe.fork,
      recipe.root,
    ]);
  }

  for (const post of posts) {
    await q(
      `insert into posts (id, author_id, recipe_id, photo_url, image_alt, notes, created_at) values ($1,$2,$3,$4,$5,$6,$7)`,
      [post.id, post.author, post.recipe, post.photo, post.alt, post.notes, hoursAgo(post.hours)],
    );
  }

  for (const comment of comments) {
    await q(
      `insert into comments (id, author_id, target_type, target_id, body, created_at) values ($1,$2,$3,$4,$5,$6)`,
      [comment.id, comment.author, comment.type, comment.target, comment.body, hoursAgo(comment.hours)],
    );
  }

  for (const [user, type, target] of likes) {
    await q(
      `insert into likes (user_id, target_type, target_id, created_at) values ($1,$2,$3,$4)`,
      [user, type, target, hoursAgo(30)],
    );
  }

  await q(
    `insert into challenges (id, title, ingredient, description, starts_at, ends_at, is_current)
     values ($1,$2,$3,$4,$5,$6,true)`,
    [
      "challenge_citrus",
      "Citrus Week",
      "Citrus",
      "This week the ingredient is citrus. Cook it, photograph it, and let the kitchen vote.",
      hoursAgo(48),
      new Date(Date.now() + 12 * 24 * 3_600_000).toISOString(),
    ],
  );

  const entries: { id: string; user: string; recipe: string | null; post: string | null; hours: number }[] = [
    { id: "entry_roast", user: "user_maya", recipe: "recipe_roast", post: null, hours: 40 },
    { id: "entry_noodles", user: "user_linh", recipe: "recipe_noodles", post: null, hours: 36 },
    { id: "entry_salmon", user: "user_elena", recipe: "recipe_salmon", post: null, hours: 30 },
    { id: "entry_salad", user: "user_camille", recipe: "recipe_salad", post: null, hours: 18 },
    { id: "entry_shrimp", user: "user_dre", recipe: "recipe_shrimp", post: null, hours: 22 },
    { id: "entry_bowl", user: "user_priya", recipe: "recipe_bowl", post: null, hours: 20 },
    { id: "entry_rice", user: "user_elena", recipe: null, post: "post_elena_rice", hours: 14 },
  ];
  for (const entry of entries) {
    await q(
      `insert into challenge_entries (id, challenge_id, user_id, recipe_id, post_id, created_at) values ($1,$2,$3,$4,$5,$6)`,
      [entry.id, "challenge_citrus", entry.user, entry.recipe, entry.post, hoursAgo(entry.hours)],
    );
  }

  const votes: [string, string][] = [
    ["entry_roast", "user_dre"],
    ["entry_roast", "user_linh"],
    ["entry_roast", "user_sofia"],
    ["entry_roast", "user_camille"],
    ["entry_roast", "user_elena"],
    ["entry_salad", "user_maya"],
    ["entry_salad", "user_priya"],
    ["entry_salad", "user_marcus"],
    ["entry_salad", "user_dre"],
    ["entry_salmon", "user_maya"],
    ["entry_salmon", "user_linh"],
    ["entry_salmon", "user_camille"],
    ["entry_noodles", "user_sofia"],
    ["entry_noodles", "user_elena"],
    ["entry_noodles", "user_marcus"],
    ["entry_shrimp", "user_linh"],
    ["entry_shrimp", "user_priya"],
    ["entry_bowl", "user_marcus"],
    ["entry_bowl", "user_camille"],
    ["entry_rice", "user_maya"],
    ["entry_rice", "user_dre"],
    ["entry_rice", "user_sofia"],
  ];
  for (const [entry, user] of votes) {
    await q(`insert into challenge_votes (entry_id, user_id) values ($1,$2)`, [entry, user]);
  }

  for (const note of notifications) {
    await q(
      `insert into notifications (id, user_id, actor_id, kind, href, message, read_at, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        note.id,
        note.user,
        note.actor,
        note.kind,
        note.href,
        note.message,
        note.read ? hoursAgo(note.hours - 1) : null,
        hoursAgo(note.hours),
      ],
    );
  }

  await q(
    `insert into recipe_tweaks (recipe_id, position, label)
     select recipe_id, position, label from (values
       ('recipe_pepper', 1, '+ Calabrian chili'),
       ('recipe_pepper', 2, '15m faster'),
       ('recipe_bowl', 1, 'Grain bowl format'),
       ('recipe_bowl', 2, '+ Tofu, not chicken')
     ) as seed(recipe_id, position, label)
     on conflict do nothing`,
  );
  await q(
    `insert into xp_events (id, user_id, kind, points, dedupe_key, created_at)
     select id, user_id, kind, points, dedupe_key, created_at from (values
       ('xp_maya_0', 'user_maya', 'plate', 25, 'seed:maya:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
       ('xp_maya_1', 'user_maya', 'plate', 25, 'seed:maya:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day'),
       ('xp_maya_2', 'user_maya', 'plate', 25, 'seed:maya:2', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '2 day'),
       ('xp_maya_3', 'user_maya', 'plate', 25, 'seed:maya:3', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '3 day'),
       ('xp_maya_4', 'user_maya', 'plate', 25, 'seed:maya:4', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '4 day'),
       ('xp_marcus_0', 'user_marcus', 'remix', 40, 'seed:marcus:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
       ('xp_marcus_1', 'user_marcus', 'plate', 25, 'seed:marcus:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day'),
       ('xp_marcus_2', 'user_marcus', 'plate', 25, 'seed:marcus:2', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '2 day'),
       ('xp_dre_0', 'user_dre', 'night', 25, 'seed:dre:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day' + interval '22 hours 30 minutes'),
       ('xp_dre_1', 'user_dre', 'plate', 25, 'seed:dre:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '2 day'),
       ('xp_linh_0', 'user_linh', 'night', 25, 'seed:linh:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day' + interval '22 hours'),
       ('xp_linh_1', 'user_linh', 'plate', 25, 'seed:linh:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
       ('xp_elena_0', 'user_elena', 'plate', 25, 'seed:elena:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
       ('xp_elena_1', 'user_elena', 'plate', 25, 'seed:elena:1', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day'),
       ('xp_camille_0', 'user_camille', 'plate', 25, 'seed:camille:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
       ('xp_priya_0', 'user_priya', 'remix', 40, 'seed:priya:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')),
       ('xp_sofia_0', 'user_sofia', 'plate', 25, 'seed:sofia:0', (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York') - interval '1 day')
     ) as seed(id, user_id, kind, points, dedupe_key, created_at)
     on conflict (user_id, dedupe_key) do nothing`,
  );
  await q(
    `insert into reactions (user_id, target_type, target_id, emoji)
     select user_id, target_type, target_id, emoji from (values
       ('user_maya', 'post', 'post_dre_chicken', 'fire'),
       ('user_linh', 'post', 'post_dre_chicken', 'kiss'),
       ('user_sofia', 'recipe', 'recipe_roast', 'need'),
       ('user_marcus', 'recipe', 'recipe_roast', 'fire'),
       ('user_dre', 'post', 'post_priya_bowl', 'need'),
       ('user_elena', 'recipe', 'recipe_salad', 'fire')
     ) as seed(user_id, target_type, target_id, emoji)
     on conflict do nothing`,
  );
  await seedLaunch(q);
  await q(`update users set is_admin = true where username = 'maya'`);
  await q(`update recipes set is_curated = true, curated_order = 1 where slug = 'skillet-roast-chicken'`);
  await q(`update recipes set is_curated = true, curated_order = 2 where slug = 'lemon-gulf-shrimp'`);
  await q(`update recipes set is_curated = true, curated_order = 3 where slug = 'citrus-grove-salad'`);
  await q(`update recipes set is_curated = true, curated_order = 4 where slug = 'bay-grain-bowl'`);
  await q(`update recipes set is_curated = true, curated_order = 5 where slug = 'pistachio-raspberry-cake'`);
  await q(`update recipes set is_curated = true, curated_order = 6 where slug = 'citrus-cream-salmon'`);
  await q(`update recipes set is_curated = true, curated_order = 7 where slug = 'ybor-shrimp-gumbo'`);
  await q(`update recipes set is_curated = true, curated_order = 8 where slug = 'coconut-lime-noodles'`);
}
