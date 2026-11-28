import { ArrowLeft, Film } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function MovieNotFound() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-24">
      <Card className="border border-border bg-gradient-card py-10 text-center shadow-elegant sm:py-14">
        <CardContent>
          <Film aria-hidden="true" className="mx-auto mb-5 size-10 text-primary" />
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Movie not found</h1>
          <p className="mt-3 text-muted-foreground">This movie isn’t in the CineEntry catalog.</p>
          <Link href="/" className={buttonVariants({ className: "mt-6 min-h-11 px-4" })}>
            <ArrowLeft aria-hidden="true" />
            Back to movies
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
