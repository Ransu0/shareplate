import { getViewer, homePathFor } from "@/server/auth/context";
import { SiteHeaderClient } from "./site-header-client";

/* Server wrapper: reads the session so the header shows Login or Dashboard. */
export async function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const viewer = await getViewer();
  return <SiteHeaderClient overlay={overlay} account={viewer ? { name: viewer.displayName, home: homePathFor(viewer) } : null} />;
}
