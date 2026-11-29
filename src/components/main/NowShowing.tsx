import { Clock } from "lucide-react";
import { Suspense } from "react";
import { RetryButton } from "@/components/ui/retry-button";
import { StatePanel } from "@/components/ui/state-panel";
import { listMovies } from "@/lib/movies";
import MovieCard from "../movie/MovieCard";

const catalogGrid = "grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

function MoviesLoading() {
  return (
    <div role="status">
      <p className="sr-only">Loading movies…</p>
      <div aria-hidden="true" className={catalogGrid}>
        {["block", "hidden sm:block", "hidden lg:block", "hidden xl:block"].map((visibility) => (
          <div key={visibility} className={`${visibility} overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10`}>
            <div className="aspect-[2/3] bg-muted" />
            <div className="space-y-4 p-6">
              <div className="h-6 w-2/3 rounded bg-muted" />
              <div className="h-14 rounded bg-muted" />
              <div className="h-7 w-1/3 rounded bg-muted" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

async function Movies() {
  const movies = await listMovies().catch(() => null);

  if (movies === null) {
    return (
      <StatePanel
        heading="h3"
        title="The movie catalog is temporarily unavailable"
        description="We couldn’t load the movies. Try again in a moment."
        action={<RetryButton />}
      />
    );
  }

  if (!movies.length) {
    return (
      <StatePanel heading="h3" title="No movies are listed yet" description="Check back for new movies and showtimes." />
    );
  }

  return (
    <div className={catalogGrid}>
      {movies.map((movie) => (
        <MovieCard
          key={movie.id}
          id={movie.id}
          title={movie.title}
          description={movie.description}
          category={movie.category}
          duration={`${movie.durationMinutes} min`}
          posterUrl={movie.posterPath}
        />
      ))}
    </div>
  );
}

function NowShowing() {
  return (
    <section className="py-16 px-4 sm:px-6 lg:px-8 bg-card/30 backdrop-blur">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8 flex w-full flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-3xl">Now Showing</h2>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock aria-hidden="true" className="w-5 h-5" />
            <span>Movie catalog</span>
          </div>
        </div>
        <Suspense fallback={<MoviesLoading />}>
          <Movies />
        </Suspense>
      </div>
    </section>
  );
}

export default NowShowing;
