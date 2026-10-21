import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Badge, Button, Card, EmptyState, PageTitle, commonStyles } from "@/components/ui";
import {
  cancelClaim,
  listDonorClaims,
  listRecipientClaims,
  markPickupFailed,
  recordDistribution,
  recordPickup,
  respondToClaim,
  type ClaimRow,
} from "@/lib/data";
import { useViewer } from "@/lib/viewer";
import { colors } from "@/constants/theme";

export default function ActivityScreen() {
  const viewer = useViewer();
  const org = viewer.activeOrg;
  const isDonor = org?.organization_type === "donor";
  const [rows, setRows] = useState<ClaimRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"active" | "pickup" | "history">("active");

  const load = useCallback(async () => {
    if (!org) return;
    setRefreshing(true);
    setError("");
    try {
      setRows(isDonor ? await listDonorClaims(org.id) : await listRecipientClaims(org.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load activity.");
    } finally {
      setRefreshing(false);
    }
  }, [org?.id, isDonor]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(id: string, work: () => Promise<unknown>) {
    setWorking(id);
    setError("");
    try {
      await work();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setWorking(null);
    }
  }

  if (!org) {
    return (
      <ScrollView style={commonStyles.screen} contentContainerStyle={commonStyles.content}>
        <PageTitle title="Activity" />
        <EmptyState title="No organization" body="Finish organization onboarding first." />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={commonStyles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
    >
      <PageTitle
        title={isDonor ? "Activity" : "Your requests"}
        subtitle={isDonor ? "Requests, pickups, and completed handovers." : "Track requests, pickup, and distribution."}
      />
      <View style={styles.segment}>
        {(["active", "pickup", "history"] as const).map((item) => (
          <Pressable key={item} style={[styles.tab, filter === item && styles.activeTab]} onPress={() => setFilter(item)}>
            <Text style={[styles.tabText, filter === item && styles.activeText]}>
              {item === "active" ? (isDonor ? "Requests" : "Active") : item === "pickup" ? (isDonor ? "Pickups" : "Distribution") : "History"}
            </Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={commonStyles.error}>{error}</Text> : null}

      {rows.length === 0 && !refreshing ? <EmptyState title="No activity yet" body="New claims and handovers will appear here." /> : null}

      {rows.filter((row) => {
        const history = ["CANCELLED", "REJECTED", "FAILED", "DISTRIBUTED"].includes(row.status);
        if (filter === "history") return history;
        if (filter === "pickup") return ["CONFIRMED", "PICKED_UP", "PARTIALLY_PICKED_UP"].includes(row.status);
        return !history && !["PICKED_UP", "PARTIALLY_PICKED_UP"].includes(row.status);
      }).map((row) => {
        const approved = Number(row.approved_quantity ?? row.requested_quantity);
        const picked = Number(row.pickup_records?.[0]?.quantity_picked_up ?? 0);
        const distributed = (row.distribution_records ?? []).reduce((sum, item) => sum + Number(item.quantity_distributed), 0);
        const remainingDistribution = Math.max(picked - distributed, 0);

        return (
          <Card key={row.id}>
            <View style={[commonStyles.between, { alignItems: "flex-start" }]}>
              <Text style={[commonStyles.cardTitle, { flex: 1 }]}>{row.donation?.title ?? "Donation"}</Text>
              <Badge tone={row.status === "PENDING" ? "amber" : row.status === "CONFIRMED" ? "blue" : ["REJECTED", "CANCELLED", "FAILED"].includes(row.status) ? "red" : "green"}>{row.status.replaceAll("_", " ")}</Badge>
            </View>
            {isDonor ? <Text style={styles.orgName}>{row.recipient?.name ?? "Recipient organization"}</Text> : null}
            <Text style={commonStyles.body}>
              Requested: {row.requested_quantity} {row.donation?.unit}
              {row.approved_quantity ? ` · Approved: ${row.approved_quantity}` : ""}
            </Text>

            {isDonor && row.status === "PENDING" ? (
              <>
                <Button
                  title="Approve"
                  loading={working === row.id}
                  onPress={() => void act(row.id, () => respondToClaim(row.id, true, row.requested_quantity))}
                />
                <Button
                  title="Reject"
                  danger
                  loading={working === row.id}
                  onPress={() => void act(row.id, () => respondToClaim(row.id, false, undefined, "Not available for this request."))}
                />
              </>
            ) : null}

            {isDonor && row.status === "CONFIRMED" ? (
              <>
                <Button
                  title={`Record pickup (${approved})`}
                  loading={working === row.id}
                  onPress={() => void act(row.id, () => recordPickup(row.id, approved))}
                />
                <Button
                  title="Mark pickup failed"
                  danger
                  loading={working === row.id}
                  onPress={() => void act(row.id, () => markPickupFailed(row.id, "Pickup was not completed."))}
                />
              </>
            ) : null}

            {!isDonor && ["PENDING", "CONFIRMED"].includes(row.status) ? (
              <Button
                title="Cancel request"
                danger
                loading={working === row.id}
                onPress={() => void act(row.id, () => cancelClaim(row.id))}
              />
            ) : null}

            {!isDonor && ["PICKED_UP", "PARTIALLY_PICKED_UP", "DISTRIBUTED"].includes(row.status) && remainingDistribution > 0 ? (
              <Button
                title={`Record distribution (${remainingDistribution})`}
                loading={working === row.id}
                onPress={() => void act(row.id, () => recordDistribution(row.id, remainingDistribution))}
              />
            ) : null}

            {picked > 0 ? <Text style={commonStyles.small}>Picked up: {picked} · Distributed: {distributed}</Text> : null}
          </Card>
        );
      })}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  segment: { flexDirection: "row", padding: 4, backgroundColor: "#EDF3EE", borderRadius: 16, marginBottom: 17, gap: 4 },
  tab: { flex: 1, minHeight: 43, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  activeTab: { backgroundColor: "#FFFFFF", elevation: 1 },
  tabText: { fontSize: 12, fontWeight: "700", color: colors.muted },
  activeText: { color: colors.primaryDark },
  orgName: { fontSize: 14, fontWeight: "700", color: colors.primaryDark, marginTop: 9 },
});
