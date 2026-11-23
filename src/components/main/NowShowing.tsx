import { Clock } from "lucide-react";
import { listMovies } from "@/lib/movies";
import MovieCard from "../movie/MovieCard";

async function NowShowing() {
  const movies = await listMovies().catch(() => null);

  return (
    <section className="py-16 px-4 sm:px-6 lg:px-8 bg-card/30 backdrop-blur">
      <div className="max-w-7xl mx-auto">
        <div className="w-full flex items-center justify-between mb-8">
          <h2 className="font-bold text-3xl">Now Showing</h2>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="w-5 h-5" />
            <span>Movie catalog</span>
          </div>
        </div>
        {movies?.length ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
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
        ) : (
          <p className="text-muted-foreground">
            {movies ? "No movies are listed yet." : "The movie catalog is temporarily unavailable."}
          </p>
        )}
      </div>
    </section>
  );
}

export default NowShowing;
