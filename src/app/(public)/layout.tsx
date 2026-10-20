import { SiteFooter } from "@/components/layout/site-footer";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="min-h-[60vh]">{children}</main>
      <SiteFooter />
    </>
  );
}
