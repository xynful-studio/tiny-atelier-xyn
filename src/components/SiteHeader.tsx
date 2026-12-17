import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/queries";
import { AvatarBadge } from "./AvatarBadge";
import { ShardBalance } from "./Shards";

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <rect x="6" y="3" width="20" height="26" rx="4" fill="var(--primary)" />
        <path
          d="M16 9.5l1.9 4.3 4.6.5-3.4 3.1 1 4.6-4.1-2.4-4.1 2.4 1-4.6-3.4-3.1 4.6-.5z"
          fill="var(--primary-foreground)"
        />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">
        <span className="sm:hidden" aria-hidden="true">
          TA
        </span>
        <span className="sr-only sm:not-sr-only">Tiny Atelier</span>
      </span>
    </span>
  );
}

const navLink =
  "rounded-md px-1.5 py-1.5 text-sm sm:px-2.5 text-muted-foreground transition-colors hover:text-foreground data-[status=active]:text-primary";

export function SiteHeader() {
  const { data: me } = useQuery(meQuery);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 backdrop-blur-md">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <Link to="/" className="shrink-0">
            <Logo />
          </Link>
          {me && (
            <nav className="flex items-center">
              <Link to="/pack" className={navLink}>
                Pack
              </Link>
              <Link to="/collection" className={navLink}>
                Collection
              </Link>
            </nav>
          )}
        </div>
        {me ? (
          <div className="flex items-center gap-1">
            <ShardBalance amount={me.shards} />
            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 hover:bg-secondary"
              aria-label="Your profile"
            >
              <AvatarBadge avatar={me.avatar} className="size-8" />
              <span className="hidden max-w-32 truncate text-sm sm:block">{me.displayName}</span>
            </Link>
            <Button variant="ghost" size="icon" onClick={handleSignOut} aria-label="Sign out">
              <LogOut />
            </Button>
          </div>
        ) : (
          <Button asChild size="sm">
            <Link to="/auth">Sign in</Link>
          </Button>
        )}
      </div>
    </header>
  );
}
