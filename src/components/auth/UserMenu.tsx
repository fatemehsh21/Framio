"use client";

import { Menu } from "@base-ui/react/menu";
import { LogOut, Ticket } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { signOut } from "@/lib/auth-client";
import { getInitials } from "@/lib/user-menu";

const menuItem = "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-md px-3 text-sm font-medium outline-none data-highlighted:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

export default function UserMenu({ name, email }: { name?: string | null; email?: string | null }) {
  const [pending, setPending] = useState(false);
  const signingOut = useRef(false);

  async function handleSignOut() {
    if (signingOut.current) return;
    signingOut.current = true;
    setPending(true);

    try {
      const { data, error } = await signOut();
      if (!error && data?.success) {
        window.location.replace("/");
        return;
      }
    } catch {
      // Keep the current session UI available when the request fails.
    }

    signingOut.current = false;
    setPending(false);
    toast.error("Could not sign out. Please try again.");
  }

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        aria-label="Open user menu"
        className="grid size-10 shrink-0 place-items-center rounded-full border border-primary/40 bg-gradient-primary text-sm font-bold text-primary-foreground outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
      >
        <span aria-hidden="true">{getInitials(name, email)}</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={10} collisionPadding={12} className="z-60">
          <Menu.Popup className="max-h-(--available-height) w-64 max-w-[calc(100vw-1.5rem)] overflow-auto rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-elegant outline-none">
            <Menu.Group>
              <Menu.GroupLabel className="px-3 py-2.5">
                <p dir="auto" className="wrap-anywhere text-sm font-semibold">{name?.trim() || "Account"}</p>
                {email?.trim() && <p dir="auto" className="mt-0.5 wrap-anywhere text-xs text-muted-foreground">{email.trim()}</p>}
              </Menu.GroupLabel>
              <Menu.Separator className="my-1 h-px bg-border" />
              <Menu.LinkItem render={<Link href="/my-tickets" prefetch={false} />} closeOnClick className={menuItem}>
                <Ticket aria-hidden="true" className="size-4 shrink-0 text-primary" />
                My Tickets
              </Menu.LinkItem>
              <Menu.Separator className="my-1 h-px bg-border" />
              <Menu.Item
                disabled={pending}
                closeOnClick={false}
                onClick={handleSignOut}
                className={`${menuItem} data-disabled:cursor-wait data-disabled:opacity-60`}
              >
                <LogOut aria-hidden="true" className="size-4 shrink-0 text-primary" />
                {pending ? "Signing out…" : "Sign Out"}
              </Menu.Item>
            </Menu.Group>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
      <span role="status" className="sr-only">{pending ? "Signing out…" : ""}</span>
    </Menu.Root>
  );
}
