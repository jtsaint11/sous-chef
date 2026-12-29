import { groceryClearAll } from "@/lib/grocery-http";
import { mobileRoute } from "@/lib/mobile";

export async function DELETE(req: Request) {
  return mobileRoute(() => groceryClearAll(req, false));
}
