import { signInUser } from "@/lib/auth";
import { mobileBody, mobileRoute, userFromToken } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const body = await mobileBody(req, 20_000);
    const token = await signInUser(String(body.email ?? ""), String(body.password ?? ""));
    return { token, user: await userFromToken(token) };
  });
}
