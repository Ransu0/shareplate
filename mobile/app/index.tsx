import { useEffect, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import type { Session } from "@supabase/supabase-js";

import { colors } from "@/constants/theme";
import { supabase } from "@/lib/supabase";

export default function IndexScreen() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session === undefined) return;
    router.replace(session ? "/(tabs)/home" : "/login");
  }, [session]);

  return (
    <View style={styles.center}>
      <Image source={require("../assets/brand/wordmark.png")} style={styles.logo} resizeMode="contain" accessibilityLabel="SharePlate" />
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 24, backgroundColor: colors.background },
  logo: { width: 250, height: 100 },
});
