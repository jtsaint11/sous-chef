function envOn(name: string) {
  const raw = (process.env[name] ?? process.env[`NEXT_PUBLIC_${name}`] ?? "").trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "on" || raw === "yes";
}

/** Bites stay in the codebase and can be re-enabled with ENABLE_BITES=true. */
export const ENABLE_BITES = envOn("ENABLE_BITES");

/** Messages stay in the codebase and can be re-enabled with ENABLE_MESSAGES=true. */
export const ENABLE_MESSAGES = envOn("ENABLE_MESSAGES");
