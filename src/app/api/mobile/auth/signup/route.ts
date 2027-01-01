import { signUpUser } from "@/lib/auth";
import { mobileBody, mobileRoute, userFromToken } from "@/lib/mobile";

export async function POST(req: Request) {
  return mobileRoute(async () => {
    const body = await mobileBody(req, 20_000);
    const token = await signUpUser({
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      username: String(body.username ?? ""),
      displayName: String(body.displayName ?? ""),
      firstName: String(body.firstName ?? ""),
      lastName: String(body.lastName ?? ""),
      neighborhood: String(body.neighborhood ?? ""),
      role: String(body.role ?? "home_cook"),
      bio: String(body.bio ?? ""),
    });
    return { token, user: await userFromToken(token) };
  });
}
