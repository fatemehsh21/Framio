import { Film, User } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "./ui/button";

const Header = () => {
  return (
    <div className="w-full sticky top-0 py-4 border-b border-border z-50 bg-card/80 backdrop-blur-lg">
      <div className="container flex items-center justify-between">
        <Link href={"/"} className="flex items-center gap-2">
          <div className="rounded-lg bg-gradient-primary w-8 h-8 flex items-center justify-center">
            <Film className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Cineentry
          </span>
        </Link>
        <Link
          href="/sign-in"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          <User className="w-4 h-4" />
          Sign In
        </Link>
      </div>
    </div>
  );
};

export default Header;
