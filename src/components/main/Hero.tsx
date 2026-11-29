import { Star } from "lucide-react";

function Hero() {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 pt-9 pb-16 sm:px-6">
      <div className="text-center space-y-8">
        <div className="inline-flex items-center shadow py-2 px-5 bg-gradient-primary rounded-md gap-2 text-primary-foreground font-semibold text-xs">
          <Star aria-hidden="true" className="w-4 h-4" />
          Premium Cinema Experience
        </div>
        <h1 className="text-5xl font-bold bg-gradient-primary bg-clip-text text-transparent sm:text-7xl">
          Cineentry
        </h1>
        <p className="font-medium text-xl md:text-2xl text-muted-foreground max-w-3xl mx-auto mb-8">
          Discover the latest blockbusters and book your perfect cinema
          experience with premium comfort and state-of-the-art technology.
        </p>
      </div>
    </div>
  );
}

export default Hero;
