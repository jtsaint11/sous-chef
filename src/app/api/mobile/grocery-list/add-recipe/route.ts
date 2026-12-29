import { groceryAddRecipe } from "@/lib/grocery-http";
import { mobileRoute } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(() => groceryAddRecipe(req, false));
}
