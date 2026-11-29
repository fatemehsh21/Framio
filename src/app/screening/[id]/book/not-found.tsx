import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";

export default function ScreeningNotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-24">
      <StatePanel
        heading="h1"
        title="Screening not found"
        description="This screening is no longer available. Browse movies for other showtimes."
        action={<Link href="/" className={buttonVariants({ className: "min-h-11" })}>Browse movies</Link>}
      />
    </main>
  );
}
