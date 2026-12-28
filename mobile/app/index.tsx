import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSession } from "../src/session";
import { useTheme } from "../src/theme";

export default function Index() {
  const { colors } = useTheme();
  const { ready, user } = useSession();
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.paper }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (user && user.onboardingCompleted === false) return <Redirect href="/onboarding" />;
  return <Redirect href={user ? "/(tabs)" : "/sign-in"} />;
}
