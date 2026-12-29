function envOn(value: string | undefined) {
  const raw = (value ?? "").trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "on" || raw === "yes";
}

/** Bites stay in the codebase and can be re-enabled with EXPO_PUBLIC_ENABLE_BITES=true. */
export const ENABLE_BITES = envOn(process.env.EXPO_PUBLIC_ENABLE_BITES);

/** Messages stay in the codebase and can be re-enabled with EXPO_PUBLIC_ENABLE_MESSAGES=true. */
export const ENABLE_MESSAGES = envOn(process.env.EXPO_PUBLIC_ENABLE_MESSAGES);
