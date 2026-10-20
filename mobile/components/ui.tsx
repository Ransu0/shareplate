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

export function Badge({ children }: PropsWithChildren) {
  return <Text style={styles.badge}>{children}</Text>;
}

export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor="#98A29A" style={[styles.input, props.multiline && styles.multiline]} {...props} />;
}

export function Button({
  title,
  onPress,
  loading,
  disabled,
  secondary,
  danger,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  secondary?: boolean;
  danger?: boolean;
}) {
  const backgroundColor = danger ? colors.danger : secondary ? "#EDF4EE" : colors.primary;
  const textColor = secondary ? colors.text : "#FFFFFF";
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={[styles.button, { backgroundColor }, (disabled || loading) && styles.disabled]}
    >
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
  content: { padding: 18, paddingBottom: 120 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  cardTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  body: { marginTop: 6, color: colors.muted, lineHeight: 19 },
  small: { color: colors.muted, fontSize: 12 },
  error: { color: colors.danger, marginVertical: 8 },
  section: { marginTop: 22, marginBottom: 10, fontSize: 16, fontWeight: "800", color: colors.text },
});

const styles = StyleSheet.create({
  titleWrap: { marginBottom: 18 },
  title: { fontSize: 27, fontWeight: "900", color: colors.text },
  subtitle: { marginTop: 5, color: colors.muted, lineHeight: 19 },
  card: {
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  badge: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
    color: colors.primaryDark,
    backgroundColor: "#E7F5EA",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  input: {
    minHeight: 48,
    marginTop: 9,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    color: colors.text,
    backgroundColor: "#FFFFFF",
  },
  multiline: { minHeight: 88, paddingTop: 12, textAlignVertical: "top" },
  button: {
    minHeight: 46,
    marginTop: 10,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  buttonText: { fontWeight: "800" },
  disabled: { opacity: 0.55 },
  cardTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  body: { marginTop: 6, color: colors.muted, lineHeight: 19 },
});
