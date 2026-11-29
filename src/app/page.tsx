import Hero from "@/components/main/Hero";
import NowShowing from "@/components/main/NowShowing";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <main>
      <Hero />
      <NowShowing />
    </main>
  );
}
