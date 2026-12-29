import type { Aisle } from "./aisle";

export type GroceryItem = {
  id: string;
  ingredientName: string;
  normalizedName: string;
  quantity: string;
  unit: string;
  aisle: Aisle;
  checked: boolean;
  sourceRecipeIds: string[];
  sourceRecipeTitles: string[];
  createdAt: string;
  updatedAt: string;
};

export type GroceryList = {
  items: GroceryItem[];
  groups: { aisle: Aisle; items: GroceryItem[] }[];
  checked: GroceryItem[];
  sources: { id: string; title: string }[];
};
