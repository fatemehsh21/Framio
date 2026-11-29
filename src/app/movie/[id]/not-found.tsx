import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/state-panel";

export default function MovieNotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-24">
      <StatePanel
        heading="h1"
        title="Movie not found"
        description="This movie isn’t in the CineEntry catalog."
        action={
          <Link href="/" className={buttonVariants({ className: "min-h-11 px-4" })}>
            <ArrowLeft aria-hidden="true" />
            Back to movies
          </Link>
        }
      />
    </main>
  );
}
