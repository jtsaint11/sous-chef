import { Newsreader_400Regular_Italic, Newsreader_500Medium, useFonts } from "@expo-google-fonts/newsreader";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { StatusBar as RNStatusBar } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "../src/session";
import { useReduceMotion } from "../src/reduce-motion";
import { ThemeProvider, useTheme } from "../src/theme";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function ThemedStack() {
  const { colors, scheme } = useTheme();
  const reduceMotion = useReduceMotion();
  const isDark = scheme === "dark";
  useEffect(() => {
    RNStatusBar.setBarStyle(isDark ? "light-content" : "dark-content", true);
  }, [isDark]);
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, statusBarStyle: isDark ? "light" : "dark", contentStyle: { backgroundColor: colors.paper } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="recipe/[slug]" />
          <Stack.Screen name="post/[id]" />
          <Stack.Screen name="recipe/[slug]/cook" options={{ statusBarStyle: "light" }} />
          <Stack.Screen name="recipe/[slug]/edit" />
          <Stack.Screen name="recipe/[slug]/remix" />
          <Stack.Screen name="messages/[id]" />
          <Stack.Screen name="messages/new" />
          <Stack.Screen name="user/[username]" />
          <Stack.Screen name="user/[username]/follows" />
          <Stack.Screen name="cookbook/[id]" />
          <Stack.Screen name="grocery" />
          <Stack.Screen name="week" />
          <Stack.Screen name="cook/new" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="search" options={{ animation: reduceMotion ? "none" : "fade" }} />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="bites/new" options={{ presentation: "fullScreenModal", statusBarStyle: "light" }} />
          <Stack.Screen name="bites/[username]" options={{ presentation: "fullScreenModal", statusBarStyle: "light" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    Newsreader_500Medium,
    Newsreader_400Regular_Italic,
    "Courgette-Regular": require("../assets/fonts/Courgette-Regular.ttf"),
  });
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
      <SessionProvider>
        <ThemedStack />
      </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
