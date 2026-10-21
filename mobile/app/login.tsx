import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";

import { colors } from "@/constants/theme";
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
        <View style={styles.logoMark}>
          <Text style={styles.logoLeaf}>●</Text>
        </View>
        <Text style={styles.title}>SharePlate</Text>
        <Text style={styles.subtitle}>
          Rescue good food and connect it with communities that need it.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.heading}>Welcome back</Text>

        <Text style={styles.label}>Email</Text>
        <TextInput
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          onChangeText={setEmail}
          placeholder="you@example.com"
          placeholderTextColor="#98A29A"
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

        <Pressable disabled={loading} onPress={() => void signIn()} style={styles.button}>
          {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>Sign in</Text>}
        </Pressable>

        <Pressable onPress={() => router.push("/register")} style={styles.registerButton}>
          <Text style={styles.registerText}>Create a SharePlate account</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: colors.background },
  brand: { alignItems: "center", marginBottom: 28 },
  logoMark: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
    marginBottom: 12,
  },
  logoLeaf: { color: "#FFFFFF", fontSize: 28 },
  title: { fontSize: 30, fontWeight: "800", color: colors.text },
  subtitle: { marginTop: 8, maxWidth: 320, textAlign: "center", color: colors.muted, lineHeight: 20 },
  card: { padding: 20, borderWidth: 1, borderColor: colors.border, borderRadius: 20, backgroundColor: colors.surface },
  heading: { marginBottom: 18, fontSize: 21, fontWeight: "700", color: colors.text },
  label: { marginBottom: 7, fontSize: 13, fontWeight: "600", color: colors.text },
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
