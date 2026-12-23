import { performAction } from "@/lib/actions";
import { listCollections, listSaved } from "@/lib/social";
import { mobileBody, mobileRoute, requireMobileUser } from "@/lib/mobile";

export async function GET(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const collection = new URL(req.url).searchParams.get("collection") ?? "";
    const [collections, saved] = await Promise.all([
      listCollections(user.id),
      listSaved(user.id, collection || undefined),
    ]);
    return { collections, saved };
  });
}

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const user = await requireMobileUser();
    const body = await mobileBody(req, 8_000);
    const type = body.type === "renameCollection" || body.type === "deleteCollection" || body.type === "setCollections" || body.type === "saveNote"
      ? body.type
      : "createCollection";
    return performAction(user, { ...body, type });
  });
}
