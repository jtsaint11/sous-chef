export type MainSection = "home" | "discovery" | "create" | "cookbook" | "grocery" | "profile";

export function mainSection(path: string, profilePath: string | null): MainSection | null {
  if (path === "/") return "home";
  if (path === "/explore" || path.startsWith("/explore/") || path === "/search" || path.startsWith("/search/")) return "discovery";
  if (path === "/new") return "create";
  if (
    path === "/cookbook" ||
    path.startsWith("/cookbook/") ||
    path === "/week" ||
    path.startsWith("/week/") ||
    path === "/grocery" ||
    path.startsWith("/grocery/")
  ) {
    return "cookbook";
  }
  if (profilePath && (path === profilePath || path.startsWith(`${profilePath}/`) || path.startsWith(`${profilePath}?`))) return "profile";
  return null;
}
