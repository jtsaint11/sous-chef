import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { ProfileScreen } from "../../src/profile-screen";
import { useSession } from "../../src/session";
import { useTheme, fonts } from "../../src/theme";
import { useScreenTop } from "../../src/back-button";
import { Button } from "../../src/ui";

export default function ProfileTab() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user } = useSession();
  const router = useRouter();
  const top = useScreenTop();

  if (!user) {
    return (
      <View style={[styles.page, { paddingTop: top }]}>
        <Text style={styles.title}>Profile</Text>
        <Button label="Sign in" onPress={() => router.push("/sign-in")} />
      </View>
    );
  }

  return <ProfileScreen username={user.username} own />;
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper, padding: 16 },
    title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink, marginBottom: 16 },
  });
}
