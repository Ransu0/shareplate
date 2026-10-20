import Link from "next/link";
import { HeroPlate, Logo } from "@/components/shared/food-art";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative hidden overflow-hidden bg-brand-500 p-10 lg:flex lg:flex-col">
        <Link href="/"><Logo light /></Link>
        <div className="relative z-10 mt-16 max-w-sm">
          <h2 className="text-3xl font-bold leading-tight text-white">Every plate you share feeds someone tonight.</h2>
          <p className="mt-3 text-sm text-brand-50">Join donors and community kitchens across the Davao Region rescuing good food every day.</p>
        </div>
        <HeroPlate className="absolute -bottom-40 -right-32 w-[560px] drop-shadow-2xl" />
      </aside>
      <main className="flex flex-col px-4 py-8 sm:px-10">
        <Link href="/" className="lg:hidden"><Logo /></Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">{children}</div>
      </main>
    </div>
  );
}
