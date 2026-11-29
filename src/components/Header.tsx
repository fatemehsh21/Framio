import { Film, User } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { getViewerSession } from "@/lib/viewer";
import { RefreshSession } from "./auth/RefreshSession";
import UserMenu from "./auth/UserMenu";
import { buttonVariants } from "./ui/button";

const Header = async () => {
  await connection();
  const session = await getViewerSession().catch(() => undefined);
  const viewer = session?.user;
  return (
    <header className="w-full sticky top-0 py-4 border-b border-border z-50 bg-card/80 backdrop-blur-lg">
      <div className="container flex items-center justify-between !px-3 sm:!px-8">
        <Link href="/" className="flex items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
          <div className="rounded-lg bg-gradient-primary w-8 h-8 flex items-center justify-center">
            <Film aria-hidden="true" className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Cineentry
          </span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1.5 sm:gap-3">
          {viewer ? (
            <>
              <UserMenu name={viewer.name} email={viewer.email} />
              {session && "needsRefresh" in session && session.needsRefresh === true && <RefreshSession />}
            </>
          ) : session === null ? (
            <Link href="/sign-in" className={buttonVariants({ variant: "outline", size: "lg" })}>
              <User aria-hidden="true" className="hidden sm:block" />
              Sign In
            </Link>
          ) : <span role="status" className="text-right text-xs text-muted-foreground sm:text-sm">Account unavailable</span>}
        </nav>
      </div>
    </header>
  );
};

export default Header;
