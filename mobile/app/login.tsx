import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";

import { colors } from "@/constants/theme";
import { Button, Field } from "@/components/ui";
import { supabase } from "@/lib/supabase";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function signIn() {
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setLoading(true);
    setError("");

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setError("Could not load your account.");
      return;
    }

    const { count } = await supabase
      .from("organization_memberships")
      .select("id", { count: "exact", head: true })
      .eq("user_id", auth.user.id)
      .eq("membership_status", "active");

    router.replace((count ?? 0) > 0 ? "/(tabs)/home" : "/onboarding");
  }

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.brand}>
        <View style={styles.logoMark}><Text style={styles.logoLeaf}>♧</Text></View>
        <Text style={styles.title}>SharePlate</Text>
        <Text style={styles.subtitle}>
          Rescue good food and connect it with communities that need it.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Welcome back</Text>
        <Text style={styles.cardSubtitle}>Sign in to manage your food donations and requests.</Text>

        <Text style={styles.label}>Email</Text>
        <Field
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="you@example.com"
          style={styles.input}
          value={email}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          autoCapitalize="none"
          autoComplete="password"
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor="#98A29A"
          secureTextEntry
          style={styles.input}
          value={password}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Button title="Sign in" loading={loading} onPress={() => void signIn()} />
        <Button title="Create a SharePlate account" secondary onPress={() => router.push("/register")} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", padding: 22, backgroundColor: colors.background },
  brand: { alignItems: "center", marginBottom: 30 },
  logoMark: {
    width: 76,
    height: 76,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    marginBottom: 12,
  },
  logoLeaf: { color: "#FFFFFF", fontSize: 36 },
  title: { fontSize: 32, fontWeight: "800", color: colors.text },
  subtitle: { marginTop: 9, maxWidth: 310, textAlign: "center", fontSize: 14, color: colors.muted, lineHeight: 22 },
  card: { padding: 21, borderWidth: 1, borderColor: colors.border, borderRadius: 25, backgroundColor: colors.surface, shadowColor: "#193923", shadowOpacity: 0.06, shadowRadius: 20, shadowOffset: { width: 0, height: 7 }, elevation: 3 },
  heading: { fontSize: 23, fontWeight: "800", color: colors.text },
  cardSubtitle: { marginTop: 7, marginBottom: 17, fontSize: 13, lineHeight: 20, color: colors.muted },
  label: { marginTop: 12, fontSize: 14, fontWeight: "700", color: colors.text },
  input: {
    height: 50,
    marginBottom: 15,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    color: colors.text,
    backgroundColor: "#FFFFFF",
  },
  error: { marginBottom: 12, color: colors.danger },
  button: { minHeight: 50, alignItems: "center", justifyContent: "center", borderRadius: 12, backgroundColor: colors.primary },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  registerButton: { minHeight: 44, marginTop: 10, alignItems: "center", justifyContent: "center" },
  registerText: { color: colors.primaryDark, fontWeight: "700" },
});
