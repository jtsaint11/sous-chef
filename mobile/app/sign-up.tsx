import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { useSession } from "../src/session";
import { useTheme, fonts } from "../src/theme";
import { useScreenTop } from "../src/back-button";
import { Button, Wordmark } from "../src/ui";

export default function SignUp() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { signUp } = useSession();
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "", username: "", firstName: "", lastName: "" });
  const [error, setError] = useState("");
  const top = useScreenTop(20);

  function set(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function submit() {
    setError("");
    try {
      await signUp(form);
      router.replace("/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create that account.");
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      <Wordmark />
      <Text style={styles.title}>Pull up a chair</Text>
      <TextInput style={styles.input} placeholder="First name" placeholderTextColor={colors.muted} autoComplete="given-name" textContentType="givenName" value={form.firstName} onChangeText={(value) => set("firstName", value)} />
      <TextInput style={styles.input} placeholder="Last name" placeholderTextColor={colors.muted} autoComplete="family-name" textContentType="familyName" value={form.lastName} onChangeText={(value) => set("lastName", value)} />
      <TextInput style={styles.input} autoCapitalize="none" placeholder="Username" placeholderTextColor={colors.muted} autoComplete="username" textContentType="username" value={form.username} onChangeText={(value) => set("username", value)} />
      <TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Email" placeholderTextColor={colors.muted} autoComplete="email" textContentType="emailAddress" value={form.email} onChangeText={(value) => set("email", value)} />
      <TextInput style={styles.input} secureTextEntry placeholder="Password" placeholderTextColor={colors.muted} autoComplete="new-password" textContentType="newPassword" value={form.password} onChangeText={(value) => set("password", value)} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Join the table" onPress={() => void submit()} />
      <Link href="/sign-in" style={styles.link}>I already have an account</Link>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 24, gap: 12, paddingBottom: 48 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, marginTop: 18 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 14, color: colors.ink },
  error: { color: colors.accent },
  link: { color: colors.accent, fontWeight: "600" },
  });
}
