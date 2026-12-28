import * as Contacts from "expo-contacts/legacy";
import * as Crypto from "expo-crypto";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { BookOpen, Camera, ChevronRight, Link, PenLine, Users } from "lucide-react-native";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";
import { api, mediaUrl } from "../src/api";
import { useScreenTop } from "../src/back-button";
import { setImportMode, setOnboardingDraft } from "../src/onboarding-draft";
import { useSession } from "../src/session";
import { fonts, useTheme } from "../src/theme";
import type { SpokenRecipe } from "../src/dictate";

type Person = {
  id: string;
  name: string;
  handle: string;
  avatar_url: string;
  recipe_count: number;
  is_following: boolean;
};

const INVITE = "Join me on Sous Chef — share recipes and see what friends are cooking: https://souschefsocial.com";

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const router = useRouter();
  const { user, setUser } = useSession();
  const top = useScreenTop(12);
  const [step, setStep] = useState<1 | 2>(1);
  const [suggested, setSuggested] = useState<Person[]>([]);
  const [matches, setMatches] = useState<Person[]>([]);
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [contactNote, setContactNote] = useState("");

  useEffect(() => {
    api<{ people: Person[] }>("/api/friends/suggested")
      .then((data) => setSuggested(data.people ?? []))
      .catch(() => setSuggested([]));
  }, []);

  function mark(handle: string, list: Person[], setList: (people: Person[]) => void) {
    setList(list.map((person) => (person.handle === handle ? { ...person, is_following: true } : person)));
  }

  async function follow(person: Person, list: Person[], setList: (people: Person[]) => void) {
    await Haptics.selectionAsync();
    await api("/api/mobile/follow", { method: "POST", body: JSON.stringify({ username: person.handle, on: true }) });
    mark(person.handle, list, setList);
  }

  async function followAll() {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    for (const person of suggested.filter((item) => !item.is_following)) {
      await api("/api/mobile/follow", { method: "POST", body: JSON.stringify({ username: person.handle, on: true }) });
    }
    setSuggested((current) => current.map((person) => ({ ...person, is_following: true })));
  }

  async function savePhone() {
    const hash = await hashPhone(phone);
    if (!hash) {
      setNote("Enter a phone number friends can use to find you.");
      return;
    }
    await api("/api/onboarding/phone", { method: "POST", body: JSON.stringify({ hash }) });
    setNote("Friends who have your number can find you.");
  }

  async function checkContacts() {
    await Haptics.selectionAsync();
    const permission = await Contacts.requestPermissionsAsync();
    if (permission.status !== "granted") {
      setContactNote("Contacts access is off. You can still follow cooks below.");
      return;
    }
    const result = await Contacts.getContactsAsync({ fields: [Contacts.Fields.PhoneNumbers] });
    const hashes: string[] = [];
    for (const contact of result.data) {
      for (const phoneNumber of contact.phoneNumbers ?? []) {
        const hash = await hashPhone(phoneNumber.number ?? "");
        if (hash && !hashes.includes(hash)) hashes.push(hash);
        if (hashes.length >= 2000) break;
      }
      if (hashes.length >= 2000) break;
    }
    if (!hashes.length) {
      setContactNote("No phone numbers were found in contacts.");
      return;
    }
    const data = await api<{ people: Person[] }>("/api/friends/match-contacts", {
      method: "POST",
      body: JSON.stringify({ hashes }),
    });
    setMatches(data.people ?? []);
    setContactNote(data.people?.length ? "" : "No contacts are on Sous Chef yet.");
  }

  async function finish(next: "feed" | "create" | "link" | "photo") {
    await api("/api/onboarding/complete", { method: "POST", body: JSON.stringify({}) });
    if (user) setUser({ ...user, onboardingCompleted: true });
    if (next === "feed") router.replace("/(tabs)");
    else {
      if (next === "link" || next === "photo") setImportMode(next);
      router.replace("/(tabs)/create");
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: top }]}>
      {step === 1 ? (
        <>
          <View style={styles.icon}><Users size={28} color={colors.accent} /></View>
          <Text style={styles.title}>Friends on Sous Chef</Text>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>See which friends are already here</Text>
            <Text style={styles.body}>Sous Chef checks the phone numbers in your contacts for matches. We never keep them.</Text>
            <Pressable style={styles.primary} onPress={() => void checkContacts()}><Text style={styles.primaryText}>Check my contacts</Text></Pressable>
            {contactNote ? <Text style={styles.note}>{contactNote}</Text> : null}
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Let friends find you</Text>
            <Text style={styles.body}>Save a private match code for your number. The number itself is not stored.</Text>
            <TextInput style={styles.input} keyboardType="phone-pad" placeholder="Phone number" placeholderTextColor={colors.muted} value={phone} onChangeText={setPhone} />
            <Pressable style={styles.primary} onPress={() => void savePhone()}><Text style={styles.primaryText}>Save my number</Text></Pressable>
            {note ? <Text style={styles.note}>{note}</Text> : null}
          </View>
          {matches.length ? (
            <>
              <Text style={styles.section}>CONTACTS ON SOUS CHEF</Text>
              {matches.map((person) => (
                <PersonRow key={person.id} person={person} onFollow={() => void follow(person, matches, setMatches)} />
              ))}
            </>
          ) : null}
          <View style={styles.rowBetween}>
            <Text style={styles.section}>SUGGESTED FOR YOU</Text>
            <Pressable onPress={() => void followAll()}><Text style={styles.followAll}>Follow all</Text></Pressable>
          </View>
          {suggested.map((person) => (
            <PersonRow key={person.id} person={person} onFollow={() => void follow(person, suggested, setSuggested)} />
          ))}
          <Pressable style={styles.invite} onPress={() => void Share.share({ message: INVITE })}>
            <View style={styles.inviteIcon}><Link size={18} color={colors.accent} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.inviteTitle}>Invite friends to Sous Chef</Text>
              <Text style={styles.body}>Share a link so they can join you</Text>
            </View>
            <ChevronRight size={18} color={colors.muted} />
          </Pressable>
          <Pressable style={styles.primary} onPress={() => { void Haptics.selectionAsync(); setStep(2); }}>
            <Text style={styles.primaryText}>Next</Text>
          </Pressable>
        </>
      ) : (
        <>
          <View style={styles.icon}><BookOpen size={28} color={colors.accent} /></View>
          <Text style={styles.title}>Add your first recipe</Text>
          <Text style={styles.subtitle}>Paste a link, snap a photo, or start from scratch.</Text>
          <Choice icon={<Link size={20} color={colors.accent} />} title="Paste a link" subtitle="Instagram, TikTok, or any recipe site" onPress={() => void finish("link")} />
          <Choice icon={<Camera size={20} color={colors.accent} />} title="Snap a photo" subtitle="Cookbook, magazine, or recipe card" onPress={() => void finish("photo")} />
          <Choice icon={<PenLine size={20} color={colors.accent} />} title="Write from scratch" subtitle="Manual entry" onPress={() => void finish("create")} />
          <Pressable onPress={() => void finish("feed")}><Text style={styles.skip}>Skip for now</Text></Pressable>
        </>
      )}
    </ScrollView>
  );
}

function PersonRow({ person, onFollow }: { person: Person; onFollow: () => void }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.person}>
      {person.avatar_url ? <Image source={{ uri: mediaUrl(person.avatar_url) }} style={styles.avatar} /> : <View style={styles.avatar}><Text style={styles.initial}>{person.name.slice(0, 1)}</Text></View>}
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{person.name}</Text>
        <Text style={styles.body}>@{person.handle} · {person.recipe_count} recipes</Text>
      </View>
      <Pressable onPress={onFollow} style={[styles.pill, person.is_following && styles.pillOn]}>
        <Text style={[styles.pillText, person.is_following && styles.pillTextOn]}>{person.is_following ? "Following" : "Follow"}</Text>
      </Pressable>
    </View>
  );
}

function Choice({ icon, title, subtitle, onPress }: { icon: ReactNode; title: string; subtitle: string; onPress: () => void }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <Pressable style={styles.choice} onPress={onPress}>
      <View style={styles.choiceIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{title}</Text>
        <Text style={styles.body}>{subtitle}</Text>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}

async function hashPhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `1${digits}` : digits.length >= 8 && digits.length <= 15 ? digits : "";
  if (!normalized) return "";
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, normalized);
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 20, paddingBottom: 48, gap: 12 },
    icon: { alignSelf: "center", width: 64, height: 64, borderRadius: 32, borderWidth: 1.5, borderColor: colors.accent, alignItems: "center", justifyContent: "center" },
    title: { fontFamily: fonts.display, fontSize: 36, color: colors.ink, textAlign: "center" },
    subtitle: { color: colors.muted, textAlign: "center", marginBottom: 8 },
    card: { backgroundColor: colors.chip, borderRadius: 22, padding: 16, gap: 8 },
    cardTitle: { color: colors.ink, fontWeight: "700", fontSize: 16 },
    body: { color: colors.muted, fontSize: 14 },
    primary: { backgroundColor: colors.accent, borderRadius: 999, paddingVertical: 14, alignItems: "center" },
    primaryText: { color: "#FFFFFF", fontWeight: "700" },
    note: { color: colors.muted, fontSize: 13 },
    input: { backgroundColor: colors.white, borderRadius: 14, padding: 12, color: colors.ink },
    section: { color: colors.muted, fontSize: 12, fontWeight: "700", letterSpacing: 1.1, marginTop: 8 },
    rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    followAll: { color: colors.accent, fontWeight: "700" },
    person: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
    avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
    initial: { color: colors.ink, fontWeight: "700" },
    name: { color: colors.ink, fontWeight: "700" },
    pill: { borderWidth: 1, borderColor: colors.accent, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
    pillOn: { backgroundColor: colors.chip, borderColor: colors.line },
    pillText: { color: colors.accent, fontWeight: "700" },
    pillTextOn: { color: colors.muted },
    invite: { flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14 },
    inviteIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.chip, alignItems: "center", justifyContent: "center" },
    inviteTitle: { color: colors.accent, fontWeight: "700" },
    choice: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.chip, borderRadius: 22, padding: 14 },
    choiceIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.paper, alignItems: "center", justifyContent: "center" },
    skip: { textAlign: "center", color: colors.muted, marginTop: 8 },
  });
}
