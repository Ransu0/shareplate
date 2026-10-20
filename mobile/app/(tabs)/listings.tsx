import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Badge, Button, Card, EmptyState, Field, PageTitle, commonStyles } from "@/components/ui";
import {
  createQuickDonation,
  listDonorDonations,
  listOpenDonations,
  requestDonation,
  updateDonationStatus,
  type DonationRow,
} from "@/lib/data";
import { useViewer } from "@/lib/viewer";
import { colors } from "@/constants/theme";

export default function ListingsScreen() {
  const viewer = useViewer();
  const org = viewer.activeOrg;
  const isDonor = org?.organization_type === "donor";
  const [rows, setRows] = useState<DonationRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [working, setWorking] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [pickupArea, setPickupArea] = useState("");

  const load = useCallback(async () => {
    if (!org) return;
    setRefreshing(true);
    setError("");
    try {
      setRows(isDonor ? await listDonorDonations(org.id) : await listOpenDonations());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load listings.");
    } finally {
      setRefreshing(false);
    }
  }, [org?.id, isDonor]);

  useEffect(() => {
    void load();
  }, [load]);

  async function createListing() {
    if (!org || !title.trim() || !pickupArea.trim() || Number(quantity) <= 0) {
      setError("Enter a title, quantity and pickup area.");
      return;
    }
    setWorking("create");
    setError("");
    try {
      await createQuickDonation(org.id, { title: title.trim(), quantity: Number(quantity), pickupArea: pickupArea.trim() });
      setTitle("");
      setQuantity("10");
      setPickupArea("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create listing.");
    } finally {
      setWorking(null);
    }
  }

  async function request(row: DonationRow) {
    if (!org) return;
    const qty = Math.min(Number(row.available ?? row.quantity_total), 1);
    setWorking(row.id);
    setError("");
    try {
      await requestDonation(row.id, org.id, qty, "Requested from SharePlate mobile.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not request this donation.");
    } finally {
      setWorking(null);
    }
  }

  async function changeStatus(row: DonationRow, action: "cancel" | "close" | "complete") {
    setWorking(row.id);
    setError("");
    try {
      await updateDonationStatus(row.id, action);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update this listing.");
    } finally {
      setWorking(null);
    }
  }

  if (!org) {
    return (
      <ScrollView style={commonStyles.screen} contentContainerStyle={commonStyles.content}>
        <PageTitle title="Listings" />
        <EmptyState title="No organization" body="Finish organization onboarding before using listings." />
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
        title={isDonor ? "Your listings" : "Available food"}
        subtitle={isDonor ? "Publish and manage donations." : "Browse verified donor listings and request available food."}
      />

      {error ? <Text style={commonStyles.error}>{error}</Text> : null}

      {isDonor ? (
        <Card>
          <Text style={commonStyles.cardTitle}>Quick publish</Text>
          <Text style={commonStyles.body}>Creates a packaged-food listing with a four-hour pickup deadline.</Text>
          <Field value={title} onChangeText={setTitle} placeholder="Listing title" />
          <Field value={quantity} onChangeText={setQuantity} placeholder="Quantity in packs" keyboardType="decimal-pad" />
          <Field value={pickupArea} onChangeText={setPickupArea} placeholder="Pickup area" />
          <Button title="Publish listing" loading={working === "create"} onPress={() => void createListing()} />
        </Card>
      ) : null}

      {rows.length === 0 && !refreshing ? (
        <EmptyState title="Nothing here yet" body={isDonor ? "Publish your first donation." : "No open donations are available right now."} />
      ) : null}

      {rows.map((row) => (
        <Card key={row.id}>
          <View style={commonStyles.between}>
            <Text style={[commonStyles.cardTitle, { flex: 1 }]}>{row.title}</Text>
            <Badge>{row.status.replaceAll("_", " ")}</Badge>
          </View>
          <Text style={styles.quantity}>
            {isDonor ? row.quantity_total : row.available ?? row.quantity_total} {row.unit}
          </Text>
          {!isDonor && row.organization ? <Text style={commonStyles.body}>{row.organization.name}</Text> : null}
          <Text style={commonStyles.body}>{row.pickup_area}</Text>
          <Text style={commonStyles.small}>Deadline: {new Date(row.pickup_deadline).toLocaleString()}</Text>

          {isDonor ? (
            <View>
              {["PUBLISHED", "PARTIALLY_RESERVED", "RESERVED"].includes(row.status) && !row.closed_at ? (
                <Button title="Stop requests" secondary loading={working === row.id} onPress={() => void changeStatus(row, "close")} />
              ) : null}
              {row.status === "DISTRIBUTION_RECORDED" ? (
                <Button title="Mark completed" loading={working === row.id} onPress={() => void changeStatus(row, "complete")} />
              ) : null}
              {!["CANCELLED", "EXPIRED", "COMPLETED"].includes(row.status) ? (
                <Button title="Cancel listing" danger loading={working === row.id} onPress={() => void changeStatus(row, "cancel")} />
              ) : null}
            </View>
          ) : (
            <Button
              title="Request 1 pack"
              loading={working === row.id}
              disabled={Number(row.available ?? 0) < 1 || org.verification_status !== "verified"}
              onPress={() => void request(row)}
            />
          )}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  quantity: { marginTop: 10, fontSize: 18, fontWeight: "900", color: colors.primaryDark },
});
