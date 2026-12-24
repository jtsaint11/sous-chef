export async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

export async function act(body: unknown) {
  const data = (await postJson("/api/action", body)) as { message?: string; celebrate?: boolean };
  if (data.message && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("chef-reward", { detail: { message: data.message, celebrate: Boolean(data.celebrate) } }));
  }
  return data;
}

export function safeNextPath(raw: string | null) {
  if (!raw || !/^\/(?!\/)[A-Za-z0-9/?=&_.~%-]*$/.test(raw)) return "/";
  if (raw === "/sign-in" || raw === "/sign-up" || raw === "/login" || raw === "/signup") return "/";
  return raw;
}
