import { router } from "expo-router";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Badge, Button, Card, EmptyState, PageTitle, commonStyles } from "@/components/ui";
import { colors } from "@/constants/theme";
import { useViewer } from "@/lib/viewer";

export default function HomeScreen() {
  const viewer = useViewer();

  return (
    <ScrollView
      style={commonStyles.screen}
      contentContainerStyle={commonStyles.content}
      refreshControl={<RefreshControl refreshing={viewer.loading} onRefresh={viewer.refresh} />}
    >
      <PageTitle title="SharePlate" subtitle="Food rescue from your phone." />

      <Card>
        <Text style={styles.hello}>Welcome, {viewer.displayName}</Text>
        {viewer.activeOrg ? (
          <>
            <Text style={styles.org}>{viewer.activeOrg.name}</Text>
            <Badge>{viewer.activeOrg.organization_type}</Badge>
            <Text style={commonStyles.body}>
              {viewer.activeOrg.verification_status} · {viewer.activeRole}
            </Text>
          </>
        ) : (
          <Text style={commonStyles.body}>No active organization is linked to this account yet.</Text>
        )}
      </Card>

      {viewer.memberships.length > 1 ? (
        <>
          <Text style={commonStyles.section}>Switch organization</Text>
          {viewer.memberships.map((membership) => (
            <Card key={membership.organization_id}>
              <View style={commonStyles.between}>
                <View style={{ flex: 1 }}>
                  <Text style={commonStyles.cardTitle}>{membership.organizations?.name ?? "Organization"}</Text>
                  <Text style={commonStyles.small}>{membership.organizations?.organization_type}</Text>
                </View>
                {viewer.activeOrg?.id === membership.organization_id ? (
                  <Badge>Active</Badge>
                ) : (
                  <Button title="Use" secondary onPress={() => void viewer.setActiveOrg(membership.organization_id)} />
                )}
              </View>
            </Card>
          ))}
        </>
      ) : null}

      {!viewer.activeOrg ? (
        <EmptyState
          title="Finish onboarding"
          body="Create your donor or recipient organization in the app, then wait for platform verification."
          action={<Button title="Set up organization" onPress={() => router.push("/onboarding")} />}
        />
      ) : null}

      <View style={styles.tip}>
        <Text style={styles.tipTitle}>Role-aware mobile access</Text>
        <Text style={styles.tipBody}>
          Donors can publish and manage listings. Recipients can browse available food, request it, and record distribution.
        </Text>
      </View>

      <Button title="Sign out" secondary onPress={() => void viewer.signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hello: { color: colors.muted, fontSize: 13 },
  org: { marginTop: 5, color: colors.text, fontSize: 22, fontWeight: "900" },
  tip: { marginTop: 14, padding: 16, borderRadius: 18, backgroundColor: "#EAF6ED" },
  tipTitle: { color: colors.primaryDark, fontWeight: "800" },
  tipBody: { marginTop: 6, color: colors.text, lineHeight: 19 },
});
