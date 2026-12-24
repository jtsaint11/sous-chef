export type Appearance = "light" | "dark" | "system";

export const APPEARANCE_KEY = "souschef.appearance";

export function readAppearance(): Appearance {
  if (typeof window === "undefined") return "light";
  const stored = window.localStorage.getItem(APPEARANCE_KEY);
  return stored === "dark" || stored === "system" ? stored : "light";
}

export function resolvedTheme(mode: Appearance) {
  if (mode === "dark") return "dark";
  if (mode === "light") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyAppearance(mode: Appearance) {
  const theme = resolvedTheme(mode);
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
  window.localStorage.setItem(APPEARANCE_KEY, mode);
}

export const appearanceBootScript = `(function(){try{var m=localStorage.getItem("${APPEARANCE_KEY}")||"light";var d=m==="dark"||(m==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var t=d?"dark":"light";var r=document.documentElement;r.dataset.theme=t;r.classList.toggle("dark",d);r.style.colorScheme=t;}catch(e){}})();`;
