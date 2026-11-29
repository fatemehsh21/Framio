"use client";

import { Film } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

const posterLayouts = {
  catalog: {
    className: "w-full bg-primary",
    sizes: "(min-width: 80rem) 286px, (min-width: 64rem) calc((100vw - 7rem) / 3), (min-width: 40rem) calc((100vw - 4.5rem) / 2), calc(100vw - 2rem)",
  },
  details: {
    className: "mx-auto w-full max-w-52 rounded-xl bg-card md:max-w-56 lg:mx-0 lg:max-w-64",
    sizes: "(min-width: 64rem) 256px, (min-width: 48rem) 224px, 208px",
  },
  booking: {
    className: "w-16 shrink-0 rounded-xl border border-primary/25 bg-card",
    sizes: "64px",
  },
};

type MoviePosterProps = {
  path: string | null;
  title: string;
  variant?: keyof typeof posterLayouts;
};

export default function MoviePoster({ path, title, variant = "details" }: MoviePosterProps) {
  const [failed, setFailed] = useState(false);
  const compact = variant === "booking";
  const layout = posterLayouts[variant];

  return (
    <div className={`relative aspect-[2/3] overflow-hidden ${layout.className}`}>
      {path && !failed ? (
        <Image
          src={path}
          alt={`Poster for ${title}`}
          fill
          priority={variant === "details"}
          sizes={layout.sizes}
          className={compact ? "object-cover" : "object-contain"}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className={`grid h-full place-items-center ${variant === "details" ? "" : "relative isolate overflow-hidden bg-gradient-card"}`}>
          {compact && (
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_50%_35%,color-mix(in_srgb,var(--color-primary)_22%,transparent),transparent_65%)]" />
          )}
          <div className="flex flex-col items-center gap-3 px-3 text-center">
            <div className={compact ? "text-primary" : "text-muted-foreground"}>
              <Film aria-hidden="true" className={compact ? "size-6" : "size-9"} strokeWidth={1.5} />
            </div>
            <span className={compact ? "sr-only" : "text-sm text-muted-foreground"}>Poster unavailable</span>
          </div>
        </div>
      )}
    </div>
  );
}
