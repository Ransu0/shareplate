import { StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { Button } from "@/components/ui";
import { colors } from "@/constants/theme";

export default function ConfirmedScreen() {
  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <Text style={styles.mark}>✓</Text>
        <Text style={styles.title}>Email verified</Text>
        <Text style={styles.body}>
          Your SharePlate email has been confirmed. Sign in to continue organization setup.
        </Text>
        <Button title="Sign in" onPress={() => router.replace("/login")} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: colors.background },
  card: { padding: 24, borderWidth: 1, borderColor: colors.border, borderRadius: 22, backgroundColor: colors.surface },
  mark: { color: colors.primary, fontSize: 46, fontWeight: "900" },
  title: { marginTop: 8, color: colors.text, fontSize: 25, fontWeight: "900" },
  body: { marginTop: 10, marginBottom: 10, color: colors.muted, lineHeight: 20 },
});
