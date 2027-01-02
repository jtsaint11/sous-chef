import { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "./api";
import { useTheme, fonts } from "./theme";
import { Button } from "./ui";
import { hapticLight, hapticWarning } from "./haptics";

export function DeleteContent({
  kind,
  endpoint,
  onDeleted,
  hideTrigger = false,
  open: openProp,
  onOpenChange,
}: {
  kind: "recipe" | "post";
  endpoint: string;
  onDeleted: () => void;
  hideTrigger?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  function setOpen(next: boolean) {
    onOpenChange?.(next);
    if (openProp == null) setUncontrolledOpen(next);
  }
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const noun = kind === "recipe" ? "recipe" : "post";
  const title = kind === "recipe" ? "Delete this recipe?" : "Delete this post?";
  const copy =
    kind === "recipe"
      ? "This removes the recipe, its photos, comments, and saves. Remixes stay in the kitchen. This cannot be undone."
      : "This removes the plate, its photos, comments, and saves. This cannot be undone.";

  function close() {
    if (pending) return;
    setOpen(false);
    setError("");
  }

  async function confirm() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await api(endpoint, { method: "DELETE" });
      hapticWarning();
      setOpen(false);
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not delete that ${noun}.`);
    } finally {
      setPending(false);
    }
  }

  return (
    <View>
      {hideTrigger ? null : (
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${noun}`} onPress={() => { hapticWarning(); setOpen(true); }} style={styles.trigger}>
          <Text style={styles.triggerText}>Delete</Text>
        </Pressable>
      )}
      <Modal visible={open} animationType="slide" transparent onRequestClose={close}>
        <Pressable style={styles.scrim} onPress={close}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.copy}>{copy}</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button label={pending ? "Deleting" : "Delete"} onPress={() => void confirm()} />
            <Pressable accessibilityRole="button" onPress={close} style={styles.cancel}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    trigger: { alignSelf: "flex-start", paddingVertical: 8 },
    triggerText: { color: colors.accent, fontWeight: "700" },
    scrim: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(20,20,19,0.35)" },
    sheet: { backgroundColor: colors.paper, padding: 16, paddingBottom: 28, gap: 10 },
    title: { fontFamily: fonts.display, fontSize: 32, color: colors.ink },
    copy: { color: colors.muted, fontSize: 14, lineHeight: 20 },
    error: { color: colors.accent },
    cancel: { alignItems: "center", paddingVertical: 8 },
    cancelText: { color: colors.muted, fontWeight: "600" },
  });
}
