import { Newsreader_400Regular_Italic, Newsreader_500Medium, useFonts } from "@expo-google-fonts/newsreader";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { SessionProvider } from "../src/session";
import { ThemeProvider, useTheme } from "../src/theme";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

function ThemedStack() {
  const { colors, scheme } = useTheme();
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
          <Stack.Screen name="recipe/[slug]" />
          <Stack.Screen name="recipe/[slug]/cook" />
          <Stack.Screen name="recipe/[slug]/edit" />
          <Stack.Screen name="messages/[id]" />
          <Stack.Screen name="user/[username]" />
          <Stack.Screen name="user/[username]/follows" />
          <Stack.Screen name="cookbook/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="search" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="bites/new" options={{ presentation: "fullScreenModal" }} />
          <Stack.Screen name="bites/[username]" options={{ presentation: "fullScreenModal" }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({ Newsreader_500Medium, Newsreader_400Regular_Italic });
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
