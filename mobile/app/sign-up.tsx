import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { useSession } from "../src/session";
import { useTheme, fonts } from "../src/theme";
import { useScreenTop } from "../src/back-button";
import { Button, Wordmark } from "../src/ui";

const NEIGHBORHOODS = ["Seminole Heights", "Hyde Park", "Ybor City", "West Tampa", "St. Pete", "Tampa Heights", "Davis Islands", "Channelside", "South Tampa", "Gulfport"];

export default function SignUp() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { signUp } = useSession();
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "", username: "", firstName: "", lastName: "", neighborhood: "Hyde Park", role: "home_cook", bio: "" });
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
      <TextInput style={styles.input} autoCapitalize="none" placeholder="Username" placeholderTextColor={colors.muted} value={form.username} onChangeText={(value) => set("username", value)} />
      <TextInput style={styles.input} autoCapitalize="none" keyboardType="email-address" placeholder="Email" placeholderTextColor={colors.muted} value={form.email} onChangeText={(value) => set("email", value)} />
      <TextInput style={styles.input} secureTextEntry placeholder="Password" placeholderTextColor={colors.muted} value={form.password} onChangeText={(value) => set("password", value)} />
      <Text style={styles.label}>Neighborhood</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {NEIGHBORHOODS.map((name) => (
          <Text key={name} onPress={() => set("neighborhood", name)} style={[styles.chip, form.neighborhood === name && styles.chipOn]}>{name}</Text>
        ))}
      </ScrollView>
      <ViewRow role={form.role} onRole={(role) => set("role", role)} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Join the table" onPress={() => void submit()} />
      <Link href="/sign-in" style={styles.link}>I already have an account</Link>
    </ScrollView>
  );
}

function ViewRow({ role, onRole }: { role: string; onRole: (role: string) => void }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <ScrollView horizontal contentContainerStyle={styles.chips}>
      <Text onPress={() => onRole("home_cook")} style={[styles.chip, role === "home_cook" && styles.chipOn]}>Home cook</Text>
      <Text onPress={() => onRole("chef")} style={[styles.chip, role === "chef" && styles.chipOn]}>Chef</Text>
    </ScrollView>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 24, gap: 12, paddingBottom: 48 },
  title: { fontFamily: fonts.display, fontSize: 40, color: colors.ink, marginTop: 18 },
  input: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 14, color: colors.ink },
  label: { color: colors.muted, fontSize: 13 },
  chips: { gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, paddingHorizontal: 12, paddingVertical: 8, color: colors.ink, overflow: "hidden" },
  chipOn: { backgroundColor: colors.ink, color: colors.white, borderColor: colors.ink },
  error: { color: colors.accent },
  link: { color: colors.accent, fontWeight: "600" },
  });
}
