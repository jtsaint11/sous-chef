import { groceryAddItem } from "@/lib/grocery-http";
import { mobileRoute } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(() => groceryAddItem(req, false));
}
