import { Tabs } from "expo-router";
import { Text, View } from "react-native";

import { ViewerProvider } from "@/lib/viewer";
import { colors } from "@/constants/theme";

function Icon({ label, focused }: { label: string; focused: boolean }) {
  return (
    <View style={{ width: 36, height: 29, alignItems: "center", justifyContent: "center", borderRadius: 11,
      backgroundColor: focused ? colors.primaryLight : "transparent" }}>
      <Text style={{ fontSize: 20, fontWeight: "800", color: focused ? colors.primaryDark : colors.subtle }}>{label}</Text>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <ViewerProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primaryDark,
          tabBarInactiveTintColor: colors.subtle,
          tabBarLabelStyle: { fontSize: 11, fontWeight: "700", marginTop: 3 },
          tabBarStyle: { height: 78, paddingTop: 9, paddingBottom: 10, borderTopColor: colors.border, backgroundColor: "#FFFFFF" },
        }}
      >
        <Tabs.Screen name="home" options={{ title: "Home", tabBarIcon: ({ focused }) => <Icon label="⌂" focused={focused} /> }} />
        <Tabs.Screen name="listings" options={{ title: "Listings", tabBarIcon: ({ focused }) => <Icon label="▤" focused={focused} /> }} />
        <Tabs.Screen name="activity" options={{ title: "Activity", tabBarIcon: ({ focused }) => <Icon label="↻" focused={focused} /> }} />
        <Tabs.Screen name="notifications" options={{ title: "Alerts", tabBarIcon: ({ focused }) => <Icon label="●" focused={focused} /> }} />
      </Tabs>
    </ViewerProvider>
  );
}
