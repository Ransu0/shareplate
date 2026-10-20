import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";

import { colors } from "@/constants/theme";
import { supabase } from "@/lib/supabase";

type Membership = {
  role: string;
  organization_id: string;
  organizations: {
    name: string;
    organization_type: "donor" | "recipient" | "both";
    verification_status: string;
  } | null;
};

export default function HomeScreen() {
  const [name, setName] = useState("SharePlate user");
  const [memberships, setMemberships] = useState<Membership[]>([]);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      router.replace("/login");
      return;
    }

    const [{ data: profile }, { data: membershipRows }] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id", auth.user.id).maybeSingle(),
      supabase
        .from("organization_memberships")
        .select("role,organization_id,organizations(name,organization_type,verification_status)")
        .eq("user_id", auth.user.id)
        .eq("membership_status", "active"),
    ]);

    setName(profile?.display_name || auth.user.email || "SharePlate user");
    setMemberships((membershipRows ?? []) as Membership[]);
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>Welcome</Text>
          <Text style={styles.title}>{name}</Text>
        </View>
        <Pressable onPress={signOut} style={styles.signOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Your organization</Text>

      {memberships.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>No active organization</Text>
          <Text style={styles.cardBody}>
            Complete organization onboarding on the web while mobile onboarding is being added.
          </Text>
        </View>
      ) : (
        memberships.map((membership) => (
          <View key={membership.organization_id} style={styles.card}>
            <Text style={styles.cardTitle}>{membership.organizations?.name ?? "Organization"}</Text>
            <Text style={styles.pill}>
              {membership.organizations?.organization_type ?? "organization"}
            </Text>
            <Text style={styles.cardBody}>
              {membership.organizations?.verification_status ?? "unknown"} · {membership.role}
            </Text>
          </View>
        ))
      )}

      <View style={styles.notice}>
        <Text style={styles.noticeTitle}>Mobile foundation ready</Text>
        <Text style={styles.noticeBody}>
          Authentication and organization context are connected to the same SharePlate Supabase backend.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    padding: 22,
    paddingTop: 64,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 30,
  },
  eyebrow: {
    fontSize: 13,
    color: colors.muted,
  },
  title: {
    marginTop: 3,
    fontSize: 25,
    fontWeight: "800",
    color: colors.text,
  },
  signOut: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  signOutText: {
    color: colors.text,
    fontWeight: "600",
  },
  sectionTitle: {
    marginBottom: 12,
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
  },
  card: {
    marginBottom: 12,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    backgroundColor: colors.surface,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  pill: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: "hidden",
    color: colors.primaryDark,
    backgroundColor: "#E7F5EA",
    textTransform: "capitalize",
  },
  cardBody: {
    marginTop: 10,
    color: colors.muted,
    textTransform: "capitalize",
  },
  notice: {
    marginTop: 16,
    padding: 18,
    borderRadius: 18,
    backgroundColor: "#EAF6ED",
  },
  noticeTitle: {
    fontWeight: "700",
    color: colors.primaryDark,
  },
  noticeBody: {
    marginTop: 6,
    lineHeight: 20,
    color: colors.text,
  },
});
