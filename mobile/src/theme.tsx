import * as SecureStore from "expo-secure-store";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { StatusBar as RNStatusBar, useColorScheme } from "react-native";

export type Appearance = "light" | "dark" | "system";

export type Palette = {
  paper: string;
  white: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  chip: string;
  card: string;
  button: string;
  buttonText: string;
  body: string;
};

export const lightPalette: Palette = {
  paper: "#FAF9F6",
  white: "#FFFFFF",
  ink: "#141413",
  muted: "#6B665E",
  line: "rgba(0,0,0,0.06)",
  accent: "#E85D04",
  chip: "#F3F0EA",
  card: "#FFFFFF",
  button: "#1C1917",
  buttonText: "#FAF9F6",
  body: "#44403C",
};

export const darkPalette: Palette = {
  paper: "#121110",
  white: "#1C1A18",
  ink: "#F6F3EE",
  muted: "#A8A097",
  line: "rgba(255,255,255,0.08)",
  accent: "#E65F29",
  chip: "#252220",
  card: "#1C1A18",
  button: "#F6F3EE",
  buttonText: "#121110",
  body: "#D6D1C7",
};

export const fonts = {
  display: "Newsreader_500Medium",
  displayItalic: "Newsreader_400Regular_Italic",
  wordmark: "Courgette-Regular",
};

const KEY = "souschef.appearance";

type ThemeValue = {
  appearance: Appearance;
  scheme: "light" | "dark";
  colors: Palette;
  setAppearance: (mode: Appearance) => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [appearance, setAppearanceState] = useState<Appearance>("light");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((stored) => {
        if (stored === "dark" || stored === "system" || stored === "light") setAppearanceState(stored);
      })
      .finally(() => setReady(true));
  }, []);

  const scheme: "light" | "dark" = appearance === "system" ? (system === "dark" ? "dark" : "light") : appearance;
  const colors = scheme === "dark" ? darkPalette : lightPalette;
  const isDark = scheme === "dark";

  useEffect(() => {
    RNStatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);
  }, [isDark]);

  const value = useMemo<ThemeValue>(
    () => ({
      appearance,
      scheme,
      colors,
      setAppearance: (mode) => {
        setAppearanceState(mode);
        void SecureStore.setItemAsync(KEY, mode);
      },
    }),
    [appearance, colors, scheme],
  );

  if (!ready) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useLightStatusBar() {
  const { scheme } = useTheme();
  useEffect(() => {
    RNStatusBar.setBarStyle("light-content", true);
    return () => RNStatusBar.setBarStyle(scheme === "dark" ? "light-content" : "dark-content", true);
  }, [scheme]);
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    return {
      appearance: "light" as const,
      scheme: "light" as const,
      colors: lightPalette,
      setAppearance: () => undefined,
    };
  }
  return value;
}

export const colors = lightPalette;
