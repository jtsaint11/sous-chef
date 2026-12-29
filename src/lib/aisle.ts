export const AISLES = [
  "Produce",
  "Meat & Seafood",
  "Dairy & Eggs",
  "Pantry",
  "Bakery",
  "Spices & Condiments",
  "Frozen",
  "Other",
] as const;

export type Aisle = (typeof AISLES)[number];

const RULES: { aisle: Aisle; words: string[] }[] = [
  { aisle: "Frozen", words: ["frozen", "ice cream", "popsicle"] },
  {
    aisle: "Meat & Seafood",
    words: [
      "chicken",
      "beef",
      "pork",
      "steak",
      "sausage",
      "bacon",
      "turkey",
      "lamb",
      "shrimp",
      "salmon",
      "fish",
      "cod",
      "tuna",
      "crab",
      "scallop",
      "tofu",
      "thigh",
      "breast",
    ],
  },
  {
    aisle: "Dairy & Eggs",
    words: ["milk", "cream", "butter", "yogurt", "cheese", "parmesan", "mozzarella", "feta", "egg", "eggs", "buttermilk", "sour cream"],
  },
  { aisle: "Bakery", words: ["bread", "bun", "roll", "tortilla", "pita", "bagel", "baguette", "croissant"] },
  {
    aisle: "Spices & Condiments",
    words: [
      "salt",
      "pepper",
      "paprika",
      "cumin",
      "chili",
      "flake",
      "oregano",
      "cinnamon",
      "spice",
      "seasoning",
      "soy",
      "vinegar",
      "mustard",
      "ketchup",
      "mayo",
      "hot sauce",
      "worcestershire",
      "honey",
      "vanilla",
    ],
  },
  {
    aisle: "Produce",
    words: [
      "garlic",
      "onion",
      "lemon",
      "lime",
      "orange",
      "tomato",
      "potato",
      "carrot",
      "celery",
      "pepper",
      "cabbage",
      "cucumber",
      "lettuce",
      "spinach",
      "kale",
      "herb",
      "basil",
      "parsley",
      "cilantro",
      "thyme",
      "rosemary",
      "mint",
      "avocado",
      "apple",
      "berry",
      "raspberry",
      "corn",
      "okra",
      "scallion",
      "shallot",
      "ginger",
      "mushroom",
      "zucchini",
      "broccoli",
      "edamame",
    ],
  },
  {
    aisle: "Pantry",
    words: [
      "oil",
      "flour",
      "sugar",
      "rice",
      "farro",
      "pasta",
      "noodle",
      "stock",
      "broth",
      "bean",
      "lentil",
      "chickpea",
      "can",
      "coconut",
      "oat",
      "breadcrumb",
      "panko",
      "pistachio",
      "nut",
      "seed",
      "chocolate",
      "cocoa",
    ],
  },
];

export function classifyAisle(name: string): Aisle {
  const hay = name.trim().toLowerCase();
  if (!hay) return "Other";
  if (/\b(black pepper|white pepper|chili flake|kosher salt|sea salt)\b/.test(hay)) return "Spices & Condiments";
  if (/\b(bell pepper|red pepper|yellow pepper|green pepper)\b/.test(hay)) return "Produce";
  for (const rule of RULES) {
    if (rule.words.some((word) => hay.includes(word))) return rule.aisle;
  }
  return "Other";
}

export function isAisle(value: string): value is Aisle {
  return (AISLES as readonly string[]).includes(value);
}
