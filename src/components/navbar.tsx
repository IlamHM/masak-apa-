"use client";

import { LogIn, LogOut, UserCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

export default function Navbar() {
  const { user, loading, processing, signInWithGoogle, signOut } = useAuth();
  const ActionIcon = user ? LogOut : LogIn;
  const actionLabel = user ? "Sign out" : "Sign in with Google";

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-3">
          <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border bg-muted text-sm font-semibold text-foreground">
            MA
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">Masak Apa?</p>
            <p className="text-xs text-muted-foreground">Smart meal ideas from your ingredients</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <div className="hidden items-center gap-3 rounded-2xl border border-border/70 bg-muted px-3 py-2 text-sm text-foreground sm:flex">
              <UserCircle2 className="size-4" />
              <div className="leading-tight">
                <p className="font-medium">{user.displayName ?? user.email ?? "Signed in"}</p>
                {user.email ? <p className="text-xs text-muted-foreground">{user.email}</p> : null}
              </div>
            </div>
          ) : null}
          <Button
            variant={user ? "outline" : "default"}
            onClick={user ? signOut : signInWithGoogle}
            disabled={processing || loading}
          >
            <ActionIcon className="size-4" />
            {actionLabel}
          </Button>
        </div>
      </div>
    </header>
  );
}
