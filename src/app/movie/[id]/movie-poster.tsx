"use client";

import { Film } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

export default function MoviePoster({ path, title, compact = false }: { path: string | null; title: string; compact?: boolean }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`relative aspect-[2/3] overflow-hidden rounded-xl bg-card ${compact ? " shrink-0 border border-primary/25" : "mx-auto w-full max-w-52 md:max-w-none lg:col-span-1 lg:mx-0 lg:h-96"}`}>
      {path && !failed ? (
        <Image
          src={path}
          alt={`Poster for ${title}`}
          fill
          priority={!compact}
          sizes={compact ? "64px" : "(min-width: 1024px) 256px, (min-width: 768px) 224px, 208px"}
          className={compact ? "object-cover" : "object-contain"}
          onError={() => setFailed(true)}
        />
      ) : (
        <div className={`grid h-full place-items-center ${compact ? "relative isolate overflow-hidden bg-gradient-card" : ""}`}>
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
