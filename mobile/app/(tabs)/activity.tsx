import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";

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

export default function ActivityScreen() {
  const viewer = useViewer();
  const org = viewer.activeOrg;
  const isDonor = org?.organization_type === "donor";
  const [rows, setRows] = useState<ClaimRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState("");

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
        title={isDonor ? "Requests & handover" : "Your requests"}
        subtitle={isDonor ? "Approve claims and record pickups." : "Track pickups and record distribution."}
      />
      {error ? <Text style={commonStyles.error}>{error}</Text> : null}

      {rows.length === 0 && !refreshing ? <EmptyState title="No activity yet" body="New claims and handovers will appear here." /> : null}

      {rows.map((row) => {
        const approved = Number(row.approved_quantity ?? row.requested_quantity);
        const picked = Number(row.pickup_records?.[0]?.quantity_picked_up ?? 0);
        const distributed = (row.distribution_records ?? []).reduce((sum, item) => sum + Number(item.quantity_distributed), 0);
        const remainingDistribution = Math.max(picked - distributed, 0);

        return (
          <Card key={row.id}>
            <View style={commonStyles.between}>
              <Text style={[commonStyles.cardTitle, { flex: 1 }]}>{row.donation?.title ?? "Donation"}</Text>
              <Badge>{row.status.replaceAll("_", " ")}</Badge>
            </View>
            {isDonor ? <Text style={commonStyles.body}>{row.recipient?.name ?? "Recipient organization"}</Text> : null}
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
