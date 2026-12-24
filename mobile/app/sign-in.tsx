import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { useSession } from "../src/session";
import { useTheme, fonts } from "../src/theme";
import { useScreenTop } from "../src/back-button";
import { Button, Wordmark } from "../src/ui";

export default function SignIn() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { signIn } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const top = useScreenTop(20);

  async function submit() {
    setError("");
    try {
      await signIn(email, password);
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
    }
  }

  return (
    <KeyboardAvoidingView style={[styles.page, { paddingTop: top }]} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Wordmark />
      <Text style={styles.title}>Welcome back</Text>
      <TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Email" placeholderTextColor={colors.muted} value={email} onChangeText={setEmail} />
      <TextInput style={styles.input} secureTextEntry placeholder="Password" placeholderTextColor={colors.muted} value={password} onChangeText={setPassword} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Sign in" onPress={() => void submit()} />
      <Link href="/sign-up" style={styles.link}>Create an account</Link>
    </KeyboardAvoidingView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper, padding: 24, gap: 12 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, marginTop: 18 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 14, color: colors.ink },
  error: { color: colors.accent },
  link: { marginTop: 8, color: colors.accent, fontWeight: "600" },
  });
}
