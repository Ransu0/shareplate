import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Badge, Button, Card, EmptyState, SectionTitle, commonStyles } from "@/components/ui";
import { colors } from "@/constants/theme";
import { listDonorClaims, listDonorDonations, listRecipientClaims, type ClaimRow } from "@/lib/data";
import { useViewer } from "@/lib/viewer";

function Metric({ symbol, value, label, tone = "green" }: { symbol: string; value: number; label: string; tone?: "green" | "amber" | "blue" }) {
  const fg = tone === "amber" ? colors.warning : tone === "blue" ? colors.info : colors.primaryDark;
  const bg = tone === "amber" ? colors.warningLight : tone === "blue" ? colors.infoLight : colors.primaryLight;
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricSymbol, { backgroundColor: bg, color: fg }]}>{symbol}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export default function HomeScreen() {
  const viewer = useViewer();
  const org = viewer.activeOrg;
  const donor = org?.organization_type === "donor";
  const [claims, setClaims] = useState<ClaimRow[]>([]);
  const [listingCount, setListingCount] = useState(0);
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    if (!org) return;
    setLoadError("");
    try {
      const claimRows = donor ? await listDonorClaims(org.id) : await listRecipientClaims(org.id);
      setClaims(claimRows);
      if (donor) {
        const listings = await listDonorDonations(org.id);
        setListingCount(listings.filter((item) => ["PUBLISHED", "PARTIALLY_RESERVED", "RESERVED", "CONFIRMED"].includes(item.status)).length);
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Could not load dashboard details.");
    }
  }, [org?.id, donor]);

  useEffect(() => { void load(); }, [load]);

  const pending = claims.filter((claim) => claim.status === "PENDING");
  const confirmed = claims.filter((claim) => claim.status === "CONFIRMED");
  const pickedUp = claims.filter((claim) => ["PICKED_UP", "PARTIALLY_PICKED_UP", "DISTRIBUTED"].includes(claim.status));
  const distributed = claims.reduce((sum, claim) => sum + (claim.distribution_records ?? []).reduce((n, row) => n + Number(row.quantity_distributed), 0), 0);
  const first = viewer.displayName.split(" ")[0] || "there";

  return (
    <ScrollView style={commonStyles.screen} contentContainerStyle={commonStyles.content}
      refreshControl={<RefreshControl refreshing={viewer.loading} onRefresh={() => { void viewer.refresh(); void load(); }} />}>
      <View style={styles.topBrand}><Image source={require("../../assets/brand/icon-mark.png")} style={styles.brandIcon} resizeMode="contain" accessibilityLabel="SharePlate emblem" /><Image source={require("../../assets/brand/wordmark.png")} style={styles.brandWordmark} resizeMode="contain" accessibilityLabel="SharePlate" /></View>
      <View style={styles.hero}>
        <Text style={styles.greeting}>Welcome back, {first}</Text>
        <Text style={styles.org}>{org?.name ?? "SharePlate"}</Text>
        <View style={styles.heroBottom}>
          <Text style={styles.heroCaption}>{org ? `${org.verification_status === "verified" ? "✓ Verified" : org.verification_status} · ${donor ? "Donor" : "Recipient"} organization` : "Rescue good food. Share it with your community."}</Text>
        </View>
        <View style={styles.bubble} />
      </View>

      {viewer.memberships.length > 1 ? (
        <>
          <SectionTitle title="Your organizations" />
          {viewer.memberships.map((membership) => (
            <Card key={membership.organization_id}>
              <View style={commonStyles.between}>
                <View style={{ flex: 1 }}>
                  <Text style={commonStyles.cardTitle}>{membership.organizations?.name ?? "Organization"}</Text>
                  <Text style={commonStyles.small}>{membership.organizations?.organization_type}</Text>
                </View>
                {org?.id === membership.organization_id ? <Badge>Active</Badge> :
                  <Button title="Switch" secondary onPress={() => void viewer.setActiveOrg(membership.organization_id)} />}
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {!org ? <EmptyState title="Finish onboarding" body="Set up your donor or recipient organization to start rescuing food."
        action={<Button title="Set up organization" onPress={() => router.push("/onboarding")} />} /> : (
        <>
          <View style={styles.grid}>
            {donor ? (
              <>
                <Metric symbol="▤" value={listingCount} label="Active listings" />
                <Metric symbol="!" value={pending.length} label="Requests to review" tone="amber" />
                <Metric symbol="↗" value={confirmed.length} label="Pickups to hand over" tone="blue" />
                <Metric symbol="✓" value={claims.filter((row) => ["PICKED_UP", "DISTRIBUTED"].includes(row.status)).length} label="Claims picked up" />
              </>
            ) : (
              <>
                <Metric symbol="♡" value={pending.length + confirmed.length} label="Open requests" tone="amber" />
                <Metric symbol="↗" value={confirmed.length} label="Confirmed pickups" tone="blue" />
                <Metric symbol="✓" value={distributed} label="Units distributed" />
                <Metric symbol="▣" value={pickedUp.length} label="Collected requests" />
              </>
            )}
          </View>
          {loadError ? <Text style={commonStyles.error}>{loadError}</Text> : null}
          <SectionTitle title={donor ? "Needs your attention" : "Your next step"} action="View activity" onPress={() => router.push("/(tabs)/activity")} />
          {donor && pending[0] ? (
            <Card>
              <View style={commonStyles.between}>
                <Text style={[commonStyles.cardTitle, { flex: 1 }]}>{pending[0].donation?.title ?? "Food request"}</Text>
                <Badge tone="amber">Pending</Badge>
              </View>
              <Text style={commonStyles.body}>{pending[0].recipient?.name ?? "Recipient organization"} requested {pending[0].requested_quantity} {pending[0].donation?.unit ?? "units"}.</Text>
              <Button title="Review request" onPress={() => router.push("/(tabs)/activity")} />
            </Card>
          ) : confirmed[0] ? (
            <Card>
              <View style={commonStyles.between}>
                <Text style={[commonStyles.cardTitle, { flex: 1 }]}>{confirmed[0].donation?.title ?? "Upcoming pickup"}</Text>
                <Badge tone="blue">Confirmed</Badge>
              </View>
              <Text style={commonStyles.body}>{confirmed[0].approved_quantity ?? confirmed[0].requested_quantity} {confirmed[0].donation?.unit ?? "units"} ready for handover.</Text>
              <Button title="See pickup details" onPress={() => router.push("/(tabs)/activity")} />
            </Card>
          ) : (
            <Card><Text style={commonStyles.cardTitle}>You're all caught up</Text>
              <Text style={commonStyles.body}>{donor ? "New donation requests will appear here." : "Browse available food and start a request when you're ready."}</Text>
            </Card>
          )}
          <SectionTitle title={donor ? "Quick actions" : "Discover food"} />
          <Pressable accessibilityRole="button" onPress={() => router.push("/(tabs)/listings")} style={styles.quick}>
            <View style={styles.quickSymbol}><Text style={styles.quickIcon}>{donor ? "+" : "⌕"}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.quickTitle}>{donor ? "Publish surplus food" : "Find available food"}</Text>
              <Text style={styles.quickSubtitle}>{donor ? "Create and manage food listings" : "Browse verified donor listings"}</Text>
            </View>
            <Text style={styles.arrow}>›</Text>
          </Pressable>
        </>
      )}
      <Button title="Sign out" secondary onPress={() => void viewer.signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  topBrand: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 16 },
  brandIcon: { width: 38, height: 38 },
  brandWordmark: { width: 132, height: 48 },
  hero: { padding: 22, borderRadius: 27, backgroundColor: colors.primary, marginBottom: 20, overflow: "hidden", minHeight: 154,
    shadowColor: colors.primary, shadowOpacity: 0.17, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  greeting: { color: "#EAF9EE", fontSize: 14, fontWeight: "600", zIndex: 1 },
  org: { marginTop: 8, color: "#FFFFFF", fontSize: 27, fontWeight: "800", lineHeight: 34, maxWidth: 260, zIndex: 1 },
  heroBottom: { marginTop: 14, zIndex: 1 },
  heroCaption: { color: "#F1FFF5", fontSize: 13, fontWeight: "600", lineHeight: 20 },
  bubble: { position: "absolute", width: 128, height: 128, borderRadius: 64, right: -31, top: -30, backgroundColor: "#FFFFFF", opacity: 0.08 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  metric: { width: "48%", flexGrow: 1, padding: 15, borderRadius: 21, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    shadowColor: "#193923", shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 1 },
  metricSymbol: { width: 35, height: 35, borderRadius: 12, textAlign: "center", textAlignVertical: "center", overflow: "hidden", fontSize: 19, fontWeight: "800" },
  metricValue: { marginTop: 13, color: colors.text, fontSize: 25, fontWeight: "800" },
  metricLabel: { marginTop: 5, color: colors.muted, fontSize: 12, lineHeight: 18 },
  quick: { backgroundColor: colors.surface, borderRadius: 21, padding: 15, flexDirection: "row", alignItems: "center", gap: 13, marginBottom: 16,
    borderWidth: 1, borderColor: colors.border },
  quickSymbol: { height: 47, width: 47, borderRadius: 15, backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center" },
  quickIcon: { fontSize: 25, fontWeight: "700", color: colors.primaryDark },
  quickTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  quickSubtitle: { marginTop: 4, fontSize: 12, color: colors.muted },
  arrow: { fontSize: 29, color: colors.primaryDark },
});
