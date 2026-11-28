import { Film, Ticket, User } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "./ui/button";

const Header = () => {
  return (
    <div className="w-full sticky top-0 py-4 border-b border-border z-50 bg-card/80 backdrop-blur-lg">
      <div className="container flex items-center justify-between !px-3 sm:!px-8">
        <Link href={"/"} className="flex items-center gap-2">
          <div className="rounded-lg bg-gradient-primary w-8 h-8 flex items-center justify-center">
            <Film className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Cineentry
          </span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1.5 sm:gap-3">
          <Link href="/my-tickets" prefetch={false} className={buttonVariants({ variant: "ghost", size: "lg" })}>
            <Ticket aria-hidden="true" className="hidden sm:block" />
            My Tickets
          </Link>
          <Link href="/sign-in" className={buttonVariants({ variant: "outline", size: "lg" })}>
            <User aria-hidden="true" className="hidden sm:block" />
            Sign In
          </Link>
        </nav>
      </div>
    </div>
  );
};

export default Header;
