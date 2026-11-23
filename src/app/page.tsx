import Hero from "@/components/main/Hero";
import NowShowing from "@/components/main/NowShowing";
import Image from "next/image";

export default function Home() {
  return (
    <div>
      <Hero />
      <NowShowing />
    </div>
  );
}
