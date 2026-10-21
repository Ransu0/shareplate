import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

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

const CATEGORY_IMAGES = {
  "prepared-meals": require("../../assets/mock-food/chicken-adobo.png"),
  bakery: require("../../assets/mock-food/bakery.jpg"),
  produce: require("../../assets/mock-food/produce.jpg"),
  dairy: require("../../assets/mock-food/dairy.jpg"),
  packaged: require("../../assets/mock-food/packaged.jpg"),
  beverages: require("../../assets/mock-food/beverages.jpg"),
} as const;

function categoryImage(category: string, title: string) {
  if (category === "prepared-meals" && /\bpancit\b/i.test(title)) {
    return require("../../assets/mock-food/pancit-canton.png");
  }
  return CATEGORY_IMAGES[category as keyof typeof CATEGORY_IMAGES] ?? CATEGORY_IMAGES.packaged;
}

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
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState<"all" | "active" | "history">("all");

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
      setShowForm(false);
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
        subtitle={isDonor ? "Manage food posts and coordinate pickup." : "Discover good food from verified donors."}
      />

      <View style={styles.segment}>
        {(["all", "active", "history"] as const).map((option) => (
          <Pressable key={option} onPress={() => setFilter(option)} style={[styles.segmentItem, filter === option && styles.segmentSelected]}>
            <Text style={[styles.segmentText, filter === option && styles.segmentTextSelected]}>
              {option === "all" ? "All" : option === "active" ? "Active" : "History"}
            </Text>
          </Pressable>
        ))}
      </View>
      {isDonor ? <Button title={showForm ? "Hide quick publish" : "+ New food listing"} onPress={() => setShowForm(!showForm)} /> : null}
      {error ? <Text style={commonStyles.error}>{error}</Text> : null}

      {isDonor && showForm ? (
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

      {rows.filter((row) => {
        if (filter === "all") return true;
        const history = ["CANCELLED", "EXPIRED", "COMPLETED"].includes(row.status);
        return filter === "history" ? history : !history;
      }).map((row) => (
        <Card key={row.id}>
          <View style={styles.foodArt}>
            <Image
              source={row.imageUrl ? { uri: row.imageUrl } : categoryImage(row.category, row.title)}
              style={styles.foodImage}
              resizeMode="cover"
              accessibilityLabel={`${row.category.replace("-", " ")} food image`}
            />
          </View>
          <View style={commonStyles.between}>
            <Text style={[commonStyles.cardTitle, { flex: 1 }]}>{row.title}</Text>
            <Badge tone={["CANCELLED", "EXPIRED"].includes(row.status) ? "red" : row.status.includes("RESERVED") ? "amber" : row.status === "COMPLETED" ? "gray" : "green"}>{row.status.replaceAll("_", " ")}</Badge>
          </View>
          <Text style={styles.quantity}>
            {isDonor ? row.quantity_total : row.available ?? row.quantity_total} {row.unit}
          </Text>
          {!isDonor && row.organization ? <Text style={commonStyles.body}>{row.organization.name}</Text> : null}
          <Text style={styles.location}>⌖  {row.pickup_area}</Text>
          <Text style={styles.deadline}>◷  Pickup deadline: {new Date(row.pickup_deadline).toLocaleString()}</Text>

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
  quantity: { marginTop: 10, marginBottom: 5, fontSize: 22, fontWeight: "800", color: colors.primaryDark },
  foodArt: { height: 146, borderRadius: 18, backgroundColor: "#E8F5E9", overflow: "hidden", marginBottom: 14 },
  foodImage: { width: "100%", height: "100%" },
  location: { marginTop: 9, fontSize: 14, color: colors.muted },
  deadline: { marginVertical: 8, fontSize: 12, lineHeight: 19, color: colors.muted },
  segment: { flexDirection: "row", padding: 4, backgroundColor: "#EDF3EE", borderRadius: 16, marginBottom: 15, gap: 4 },
  segmentItem: { flex: 1, minHeight: 41, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  segmentSelected: { backgroundColor: "#FFFFFF", elevation: 1 },
  segmentText: { fontSize: 13, fontWeight: "700", color: colors.muted },
  segmentTextSelected: { color: colors.primaryDark },
});
