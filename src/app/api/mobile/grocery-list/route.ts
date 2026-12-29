import { groceryGet } from "@/lib/grocery-http";
import { mobileRoute } from "@/lib/mobile";

export async function GET(req: Request) {
  return mobileRoute(() => groceryGet(req, false));
}
