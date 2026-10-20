import { Tabs } from "expo-router";
import { Text } from "react-native";

import { ViewerProvider } from "@/lib/viewer";
import { colors } from "@/constants/theme";

function Icon({ label, focused }: { label: string; focused: boolean }) {
  return <Text style={{ fontSize: 16, opacity: focused ? 1 : 0.55 }}>{label}</Text>;
}

export default function TabsLayout() {
  return (
    <ViewerProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primaryDark,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: { height: 68, paddingTop: 7, paddingBottom: 8, borderTopColor: colors.border },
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
