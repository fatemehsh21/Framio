import type { ReactNode } from "react";

export function StatePanel({
  title,
  description,
  action,
  heading: Heading = "h2",
}: {
  title: string;
  description: string;
  action?: ReactNode;
  heading?: "h1" | "h2" | "h3";
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-4 py-10 text-center sm:px-6 sm:py-12">
      <Heading className="text-xl font-semibold sm:text-2xl">{title}</Heading>
      <p className="mx-auto mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{description}</p>
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
