import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { router } from "expo-router";

import { supabase } from "@/lib/supabase";

export type OrgType = "donor" | "recipient" | "both";

export type Membership = {
  role: string;
  organization_id: string;
  organizations: {
    id: string;
    name: string;
    organization_type: OrgType;
    verification_status: string;
    city: string;
    barangay: string;
  } | null;
};

type ViewerContextValue = {
  loading: boolean;
  userId: string | null;
  displayName: string;
  memberships: Membership[];
  activeOrg: Membership["organizations"] | null;
  activeRole: string | null;
  refresh: () => Promise<void>;
  setActiveOrg: (orgId: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const ViewerContext = createContext<ViewerContextValue | null>(null);
const ACTIVE_ORG_KEY = "shareplate.activeOrgId";

export function ViewerProvider({ children }: PropsWithChildren) {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState("SharePlate user");
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setUserId(null);
      setMemberships([]);
      setActiveOrgId(null);
      setLoading(false);
      router.replace("/login");
      return;
    }

    const [{ data: profile }, { data: membershipRows }, stored] = await Promise.all([
      supabase.from("profiles").select("display_name").eq("id", auth.user.id).maybeSingle(),
      supabase
        .from("organization_memberships")
        .select("role,organization_id,organizations(id,name,organization_type,verification_status,city,barangay)")
        .eq("user_id", auth.user.id)
        .eq("membership_status", "active"),
      AsyncStorage.getItem(ACTIVE_ORG_KEY),
    ]);

    const rows: Membership[] = (membershipRows ?? []).map((row: any) => ({
      role: String(row.role),
      organization_id: String(row.organization_id),
      organizations: Array.isArray(row.organizations)
        ? (row.organizations[0] ?? null)
        : (row.organizations ?? null),
    }));
    const preferred = rows.find((m) => m.organization_id === stored) ?? rows[0] ?? null;

    setUserId(auth.user.id);
    setDisplayName(profile?.display_name || auth.user.email || "SharePlate user");
    setMemberships(rows);
    setActiveOrgId(preferred?.organization_id ?? null);
    setLoading(false);
  }

  useEffect(() => {
    void refresh();
  }, []);

  async function setActiveOrg(orgId: string) {
    if (!memberships.some((m) => m.organization_id === orgId)) return;
    setActiveOrgId(orgId);
    await AsyncStorage.setItem(ACTIVE_ORG_KEY, orgId);
  }

  async function signOut() {
    await supabase.auth.signOut();
    await AsyncStorage.removeItem(ACTIVE_ORG_KEY);
    router.replace("/login");
  }

  const activeMembership = memberships.find((m) => m.organization_id === activeOrgId) ?? null;

  const value = useMemo<ViewerContextValue>(
    () => ({
      loading,
      userId,
      displayName,
      memberships,
      activeOrg: activeMembership?.organizations ?? null,
      activeRole: activeMembership?.role ?? null,
      refresh,
      setActiveOrg,
      signOut,
    }),
    [loading, userId, displayName, memberships, activeMembership],
  );

  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}

export function useViewer() {
  const value = useContext(ViewerContext);
  if (!value) throw new Error("useViewer must be used inside ViewerProvider");
  return value;
}
