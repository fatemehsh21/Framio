import React from "react";
import { Card, CardContent } from "../ui/card";
import { Badge } from "../ui/badge";
import { Clock } from "lucide-react";
import { buttonVariants } from "../ui/button";
import Link from "next/link";
import MovieDetailsLabel from "./MovieDetailsLabel";
import MoviePoster from "./MoviePoster";

interface MovieCardProps {
  id: string;
  title: string;
  description: string;
  category: string;
  duration: string;
  posterUrl?: string | null;
}

function MovieCard({
  id,
  title,
  description,
  category,
  duration,
  posterUrl,
}: MovieCardProps) {
  return (
    <Card className="group min-w-0 overflow-hidden p-0 bg-gradient-card border-border hover:shadow-elegant motion-safe:transition-all motion-safe:duration-300 motion-safe:hover:scale-[1.02]">
      {/* Movie Poster */}
      <div className="relative overflow-hidden">
        <MoviePoster key={posterUrl} path={posterUrl ?? null} title={title} variant="catalog" />

        {/* Image Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-card via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Category Badge */}
        <Badge className="absolute left-5 top-5 h-auto min-h-5 max-w-[calc(100%_-_2.5rem)] whitespace-normal wrap-anywhere bg-gradient-primary text-primary-foreground capitalize">
          {category}
        </Badge>
      </div>

      {/* Movie Information */}
      <CardContent className="flex flex-col gap-4 p-6">
        {/* Title */}
        <h3 className="text-xl font-bold wrap-anywhere group-hover:text-primary">
          {title}
        </h3>

        {/* Description */}
        <p className="text-muted-foreground text-sm mb-4 line-clamp-3 wrap-anywhere">
          {description}
        </p>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3">
          {/* Duration */}
          <div className="flex items-center gap-1 text-muted-foreground">
            <Clock aria-hidden="true" className="w-4 h-4" />

            <span className="text-sm">{duration}</span>
          </div>

          {/* Details Button */}
          <Link href={`/movie/${id}`} aria-label={`Details for ${title}`} className={buttonVariants({ size: "sm" })}>
            <MovieDetailsLabel />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default MovieCard;
