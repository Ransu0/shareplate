import type { CategorySlug, Organization } from "@/types/domain";
import type { Tables } from "@/types/database";

export const CATEGORIES: { slug: CategorySlug; name: string; color: string }[] = [
  { slug: "prepared-meals", name: "Prepared Meals", color: "#d9682b" },
  { slug: "bakery", name: "Bakery", color: "#b07a2a" },
  { slug: "produce", name: "Fruits & Produce", color: "#2a9d55" },
  { slug: "dairy", name: "Dairy & Eggs", color: "#3f8fd2" },
  { slug: "packaged", name: "Packaged Goods", color: "#8a5cc2" },
  { slug: "beverages", name: "Beverages", color: "#c2425b" },
];

export const categoryBySlug = (slug: CategorySlug) => CATEGORIES.find((c) => c.slug === slug) ?? CATEGORIES[0];

const AVATAR_COLORS = ["#b07a2a", "#d9682b", "#2a9d55", "#3f8fd2", "#8a5cc2", "#196a39", "#c2425b", "#e9573a", "#5b6b62"];

/** Adds initials and a stable avatar color derived from the org id. */
export function decorateOrg(row: Tables<"organizations">): Organization {
  const words = row.name.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
  const initials = ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? words[0]?.[1] ?? "")).toUpperCase() || "?";
  let hash = 0;
  for (const ch of row.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return { ...row, initials, color: AVATAR_COLORS[hash % AVATAR_COLORS.length] };
}
