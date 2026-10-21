import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";

import { Button, Field, PageTitle, commonStyles } from "@/components/ui";
import { colors } from "@/constants/theme";
import { supabase } from "@/lib/supabase";

type OrgType = "donor" | "recipient";

export default function RegisterScreen() {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgType, setOrgType] = useState<OrgType>("donor");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function signUp() {
    if (!displayName.trim() || !email.trim() || password.length < 8) {
      setError("Enter your name, a valid email, and a password with at least 8 characters.");
      return;
    }

    setLoading(true);
    setError("");

    const webUrl = process.env.EXPO_PUBLIC_WEB_URL || "https://shareplate-puce.vercel.app";
    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          display_name: displayName.trim(),
          intended_org_type: orgType,
        },
        emailRedirectTo: `${webUrl}/auth/confirm?next=/onboarding`,
      },
    });

    setLoading(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    if (data.session) {
      router.replace("/onboarding");
      return;
    }

    setSent(true);
  }

  if (sent) {
    return (
      <View style={styles.centerPage}>
        <View style={styles.successCard}>
          <Text style={styles.successMark}>✓</Text>
          <Text style={styles.successTitle}>Check your email</Text>
          <Text style={styles.successBody}>
            Confirm your SharePlate account using the email we sent. After verification, return to the app and sign in.
          </Text>
          <Button title="Back to sign in" onPress={() => router.replace("/login")} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={commonStyles.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={commonStyles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}><View style={styles.logoMark}><Text style={styles.logoText}>♧</Text></View><Text style={styles.brandName}>SharePlate</Text></View>
        <PageTitle title="Create your account" subtitle="Choose how your organization will use SharePlate." />

        <Text style={styles.label}>Your name</Text>
        <Field value={displayName} onChangeText={setDisplayName} placeholder="Full name" />

        <Text style={styles.label}>Email</Text>
        <Field
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />

        <Text style={styles.label}>Password</Text>
        <Field
          value={password}
          onChangeText={setPassword}
          placeholder="At least 8 characters"
          autoCapitalize="none"
          secureTextEntry
          autoComplete="new-password"
        />

        <Text style={styles.label}>Organization role</Text>
        <View style={styles.roleRow}>
          {(["donor", "recipient"] as const).map((role) => (
            <Pressable
              key={role}
              onPress={() => setOrgType(role)}
              style={[styles.roleCard, orgType === role && styles.roleCardActive]}
            >
              <Text style={[styles.roleTitle, orgType === role && styles.roleTitleActive]}>
                {role === "donor" ? "Donor" : "Recipient"}
              </Text>
              <Text style={styles.roleBody}>
                {role === "donor" ? "List surplus food for rescue." : "Request and distribute rescued food."}
              </Text>
            </Pressable>
          ))}
        </View>

        {error ? <Text style={commonStyles.error}>{error}</Text> : null}

        <Button title="Create account" loading={loading} onPress={() => void signUp()} />
        <Button title="Already have an account? Sign in" secondary onPress={() => router.replace("/login")} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 16, fontSize: 14, fontWeight: "700", color: colors.text },
  brand: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 26 },
  logoMark: { width: 40, height: 40, backgroundColor: colors.primary, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  logoText: { fontSize: 21, fontWeight: "800", color: "#FFFFFF" },
  brandName: { fontSize: 19, fontWeight: "800", color: colors.text },
  roleRow: { flexDirection: "row", gap: 12, marginTop: 11 },
  roleCard: {
    flex: 1,
    minHeight: 134,
    padding: 17,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    backgroundColor: colors.surface,
  },
  roleCardActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  roleTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  roleTitleActive: { color: colors.primaryDark },
  roleBody: { marginTop: 9, color: colors.muted, fontSize: 13, lineHeight: 19 },
  centerPage: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: colors.background },
  successCard: {
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 25,
    backgroundColor: colors.surface,
  },
  successMark: { fontSize: 42, color: colors.primary, fontWeight: "900" },
  successTitle: { marginTop: 8, fontSize: 24, fontWeight: "900", color: colors.text },
  successBody: { marginTop: 11, marginBottom: 16, color: colors.muted, fontSize: 14, lineHeight: 22 },
});
