import { useCallback, useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Badge, Button, Card, EmptyState, PageTitle, commonStyles } from "@/components/ui";
import { listNotifications, markNotificationRead, type NotificationRow } from "@/lib/data";
import { colors } from "@/constants/theme";

export default function NotificationsScreen() {
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState("");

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
      <PageTitle title="Notifications" subtitle="Verification, claims, pickup and distribution updates." />
      {error ? <Text style={commonStyles.error}>{error}</Text> : null}
      {rows.length === 0 && !refreshing ? <EmptyState title="No notifications" body="Updates for your account and organization will appear here." /> : null}

      {rows.map((row) => (
        <Card key={row.id}>
          <View style={commonStyles.between}>
            <Text style={[commonStyles.cardTitle, { flex: 1 }]}>{row.title}</Text>
            {row.read_at ? <Badge>Read</Badge> : <View style={styles.dot} />}
          </View>
          <Text style={commonStyles.body}>{row.body}</Text>
          <Text style={commonStyles.small}>{new Date(row.created_at).toLocaleString()}</Text>
          {!row.read_at ? (
            <Button title="Mark read" secondary loading={working === row.id} onPress={() => void markRead(row.id)} />
          ) : null}
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
});
