import { Clock } from "lucide-react";
import React from "react";
import MovieCard from "../movie/MovieCard";

type Props = {};

function NowShowing({}: Props) {
  return (
    <section className="py-16 px-4 sm:px-6 lg:px-8 bg-card/30 backdrop-blur">
      <div className="max-w-7xl mx-auto">
        <div className="w-full flex items-center justify-between mb-8">
          <h2 className="font-bold text-3xl">Now Showing</h2>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="w-5 h-5" />
            <span>Updated daily</span>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          <MovieCard
            id="heads-of-state"
            title="Heads of State"
            description="U.S. President Will Derringer and British Prime Minister Sam Clarke have a not-so-friendly and very public rivalry."
            category="Comedy"
            duration="1h 54m"
            posterUrl="/images/movies/heads-of-state.jpg"
          />
        </div>
      </div>
    </section>
  );
}

export default NowShowing;
