import { useCallback, useEffect, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Badge, Button, Card, EmptyState, PageTitle, commonStyles } from "@/components/ui";
import { listNotifications, markNotificationRead, type NotificationRow } from "@/lib/data";
import { colors } from "@/constants/theme";

export default function NotificationsScreen() {
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [showUnread, setShowUnread] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    setError("");
    try {
      setRows(await listNotifications());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load notifications.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markRead(id: string) {
    setWorking(id);
    try {
      await markNotificationRead(id);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not mark notification read.");
    } finally {
      setWorking(null);
    }
  }

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={commonStyles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
    >
      <PageTitle title="Notifications" subtitle="Stay updated on your SharePlate activity." />
      <View style={styles.segment}>
        <Pressable style={[styles.tab, !showUnread && styles.active]} onPress={() => setShowUnread(false)}><Text style={[styles.tabText, !showUnread && styles.activeText]}>All</Text></Pressable>
        <Pressable style={[styles.tab, showUnread && styles.active]} onPress={() => setShowUnread(true)}><Text style={[styles.tabText, showUnread && styles.activeText]}>Unread ({rows.filter((item) => !item.read_at).length})</Text></Pressable>
      </View>
      {error ? <Text style={commonStyles.error}>{error}</Text> : null}
      {rows.length === 0 && !refreshing ? <EmptyState title="No notifications" body="Updates for your account and organization will appear here." /> : null}

      {rows.filter((item) => !showUnread || !item.read_at).map((row) => (
        <Card key={row.id}>
          <View style={styles.messageRow}>
            <View style={styles.notificationSymbol}><Text style={styles.symbolText}>♧</Text></View>
            <View style={{ flex: 1 }}>
          <View style={commonStyles.between}>
            <Text style={[commonStyles.cardTitle, { flex: 1 }]}>{row.title}</Text>
            {row.read_at ? <Badge>Read</Badge> : <View style={styles.dot} />}
          </View>
          <Text style={commonStyles.body}>{row.body}</Text>
          <Text style={commonStyles.small}>{new Date(row.created_at).toLocaleString()}</Text>
          {!row.read_at ? (
            <Button title="Mark as read" secondary loading={working === row.id} onPress={() => void markRead(row.id)} />
          ) : null}
            </View>
          </View>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary },
  messageRow: { flexDirection: "row", gap: 12 },
  notificationSymbol: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primaryLight, alignItems: "center", justifyContent: "center" },
  symbolText: { fontSize: 19, color: colors.primaryDark, fontWeight: "800" },
  segment: { flexDirection: "row", backgroundColor: "#EDF3EE", borderRadius: 16, padding: 4, gap: 5, marginBottom: 14 },
  tab: { flex: 1, minHeight: 41, justifyContent: "center", alignItems: "center", borderRadius: 12 },
  active: { backgroundColor: "#FFFFFF", elevation: 1 },
  tabText: { fontSize: 13, color: colors.muted, fontWeight: "700" },
  activeText: { color: colors.primaryDark },
});
