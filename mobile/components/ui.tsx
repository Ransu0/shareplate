import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import type { PropsWithChildren, ReactNode } from "react";

import { colors } from "@/constants/theme";

export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.titleWrap}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({ children }: PropsWithChildren) {
  return <View style={styles.card}>{children}</View>;
}

export function Badge({ children, tone = "green" }: PropsWithChildren<{ tone?: "green" | "amber" | "blue" | "red" | "gray" }>) {
  const tones = {
    green: { bg: colors.primaryLight, fg: colors.primaryDark },
    amber: { bg: colors.warningLight, fg: colors.warning },
    blue: { bg: colors.infoLight, fg: colors.info },
    red: { bg: colors.dangerLight, fg: colors.danger },
    gray: { bg: "#EEF2EF", fg: colors.muted },
  };
  return <Text style={[styles.badge, { backgroundColor: tones[tone].bg, color: tones[tone].fg }]}>{children}</Text>;
}

export function SectionTitle({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onPress ? <Pressable onPress={onPress} accessibilityRole="button"><Text style={styles.sectionLink}>{action}</Text></Pressable> : null}
    </View>
  );
}

export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor="#819086" style={[styles.input, props.multiline && styles.multiline, props.style]} {...props} />;
}

export function Button({
  title, onPress, loading, disabled, secondary, danger,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  secondary?: boolean;
  danger?: boolean;
}) {
  const backgroundColor = danger ? colors.dangerLight : secondary ? colors.primaryLight : colors.primary;
  const textColor = danger ? colors.danger : secondary ? colors.primaryDark : "#FFFFFF";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled || loading} onPress={onPress}
      style={[styles.button, { backgroundColor }, (disabled || loading) && styles.disabled]}>
      {loading ? <ActivityIndicator color={textColor} /> : <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>}
    </Pressable>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <Card>
      <Text style={styles.cardTitle}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      {action}
    </Card>
  );
}

export const commonStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 126 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  cardTitle: { fontSize: 17, lineHeight: 24, fontWeight: "800", color: colors.text },
  body: { marginTop: 7, color: colors.muted, fontSize: 14, lineHeight: 22 },
  small: { color: colors.subtle, fontSize: 12, lineHeight: 19, marginTop: 5 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20, marginVertical: 10 },
  section: { marginTop: 23, marginBottom: 12, fontSize: 17, fontWeight: "800", color: colors.text },
});

const styles = StyleSheet.create({
  titleWrap: { marginBottom: 20 },
  title: { fontSize: 28, lineHeight: 35, fontWeight: "800", letterSpacing: -0.7, color: colors.text },
  subtitle: { marginTop: 7, color: colors.muted, fontSize: 14, lineHeight: 22 },
  card: {
    padding: 17, marginBottom: 12, borderWidth: 1, borderColor: colors.border,
    borderRadius: 22, backgroundColor: colors.surface,
    shadowColor: "#193923", shadowOpacity: 0.055, shadowRadius: 17,
    shadowOffset: { width: 0, height: 6 }, elevation: 2,
  },
  badge: {
    alignSelf: "flex-start", paddingHorizontal: 11, paddingVertical: 6, borderRadius: 99,
    overflow: "hidden", fontSize: 11, fontWeight: "800", textTransform: "capitalize",
  },
  input: {
    minHeight: 50, marginTop: 10, paddingHorizontal: 15, borderWidth: 1, borderColor: "#DFE9E1",
    borderRadius: 15, color: colors.text, fontSize: 15, backgroundColor: "#FFFFFF",
  },
  multiline: { minHeight: 102, paddingTop: 14, textAlignVertical: "top" },
  button: {
    minHeight: 49, marginTop: 11, paddingHorizontal: 16,
    alignItems: "center", justifyContent: "center", borderRadius: 15,
  },
  buttonText: { fontSize: 14, fontWeight: "800" },
  disabled: { opacity: 0.55 },
  cardTitle: { fontSize: 17, lineHeight: 24, fontWeight: "800", color: colors.text },
  body: { marginTop: 8, color: colors.muted, fontSize: 14, lineHeight: 22 },
  section: { marginTop: 22, marginBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  sectionLink: { fontSize: 13, fontWeight: "800", color: colors.primaryDark },
});
