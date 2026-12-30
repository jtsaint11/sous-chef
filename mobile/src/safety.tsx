import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "./api";
import { useSession } from "./session";
import { useTheme, fonts } from "./theme";
import { Button } from "./ui";

const REASONS = [
  ["copyright", "Copyright"],
  ["unsafe", "Unsafe advice"],
  ["spam", "Spam"],
  ["inappropriate", "Inappropriate"],
  ["other", "Other"],
] as const;

type TargetType = "recipe" | "post" | "comment" | "user";

export function SafetyFooter({
  targetType,
  targetId,
  username,
  blocked = false,
  onDone,
}: {
  targetType: TargetType;
  targetId: string;
  username: string;
  blocked?: boolean;
  onDone?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user } = useSession();
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [reported, setReported] = useState(false);

  if (!user) return null;

  return (
    <View style={styles.footer}>
      {reported ? (
        <Text style={styles.link}>Report received</Text>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Report" onPress={() => setReportOpen(true)}>
          <Text style={styles.link}>Report</Text>
        </Pressable>
      )}
      <Text style={styles.dot}>·</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={blocked ? "Unblock" : "Block"} onPress={() => setBlockOpen(true)}>
        <Text style={styles.link}>{blocked ? "Unblock" : "Block"}</Text>
      </Pressable>
      <ReportSheet
        open={reportOpen}
        targetType={targetType}
        targetId={targetId}
        onClose={() => setReportOpen(false)}
        onSubmitted={() => {
          setReported(true);
          onDone?.();
        }}
      />
      <BlockSheet
        open={blockOpen}
        username={username}
        blocked={blocked}
        onClose={() => setBlockOpen(false)}
        onDone={onDone}
      />
    </View>
  );
}

export function ReportLink({
  targetType,
  targetId,
  onDone,
}: {
  targetType: TargetType;
  targetId: string;
  onDone?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [reported, setReported] = useState(false);
  if (!user) return null;
  if (reported) return <Text style={styles.link}>Report received</Text>;
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="Report" onPress={() => setOpen(true)}>
        <Text style={styles.link}>Report</Text>
      </Pressable>
      <ReportSheet
        open={open}
        targetType={targetType}
        targetId={targetId}
        onClose={() => setOpen(false)}
        onSubmitted={() => {
          setReported(true);
          onDone?.();
        }}
      />
    </>
  );
}

function ReportSheet({
  open,
  targetType,
  targetId,
  onClose,
  onSubmitted,
}: {
  open: boolean;
  targetType: TargetType;
  targetId: string;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function close() {
    if (pending) return;
    setReason("");
    setDetails("");
    setError("");
    onClose();
  }

  async function submit() {
    if (pending) return;
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setPending(true);
    setError("");
    try {
      await api("/api/mobile/report", {
        method: "POST",
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      setReason("");
      setDetails("");
      onClose();
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the report.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={close}>
      <Pressable style={styles.scrim} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.title}>Report</Text>
          <Text style={styles.copy}>Choose a reason, then submit. Nothing is sent until you confirm.</Text>
          {REASONS.map(([value, label]) => {
            const on = reason === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => setReason(value)}
                style={[styles.reason, on ? styles.reasonOn : null]}
              >
                <View style={[styles.radio, on ? styles.radioOn : null]} />
                <Text style={styles.reasonText}>{label}</Text>
              </Pressable>
            );
          })}
          <TextInput
            style={styles.input}
            placeholder="Optional note"
            placeholderTextColor={colors.muted}
            maxLength={500}
            value={details}
            onChangeText={setDetails}
            multiline
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button label={pending ? "Sending" : "Submit report"} onPress={() => void submit()} />
          <Pressable accessibilityRole="button" onPress={close} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function BlockSheet({
  open,
  username,
  blocked,
  onClose,
  onDone,
}: {
  open: boolean;
  username: string;
  blocked: boolean;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function close() {
    if (pending) return;
    setError("");
    onClose();
  }

  async function confirm() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await api("/api/mobile/block", {
        method: "POST",
        body: JSON.stringify({ username, on: !blocked }),
      });
      onClose();
      onDone?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update that block.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal visible={open} animationType="slide" transparent onRequestClose={close}>
      <Pressable style={styles.scrim} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.title}>{blocked ? `Unblock @${username}` : `Block @${username}`}</Text>
          <Text style={styles.copy}>
            {blocked
              ? "Their recipes and plates will show up in your feeds again."
              : "Blocking hides their recipes and plates from your feeds. You can unblock them later."}
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button
            label={pending ? "Saving" : blocked ? "Unblock user" : "Block user"}
            onPress={() => void confirm()}
          />
          <Pressable accessibilityRole="button" onPress={close} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    footer: {
      marginTop: 28,
      paddingTop: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    link: { color: colors.muted, fontSize: 11, fontWeight: "500", letterSpacing: 0.3 },
    dot: { color: colors.muted, fontSize: 11, opacity: 0.6 },
    scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,20,19,0.35)" },
    sheet: { backgroundColor: colors.paper, padding: 16, paddingBottom: 28, gap: 10 },
    title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
    copy: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    reason: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 8,
      borderRadius: 12,
    },
    reasonOn: { backgroundColor: colors.chip },
    radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
    radioOn: { backgroundColor: colors.accent, borderColor: colors.accent },
    reasonText: { color: colors.ink, fontWeight: "600" },
    input: {
      minHeight: 72,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 12,
      color: colors.ink,
      textAlignVertical: "top",
    },
    error: { color: colors.accent },
    cancel: { alignItems: "center", paddingVertical: 8 },
    cancelText: { color: colors.muted, fontWeight: "600" },
  });
}
