"use client";

import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

export default function AuthGate({ children }: { children: ReactNode }) {
  const { user, loading, processing, signInWithGoogle } = useAuth();

  return (
    <div className="relative flex-1">
      <div className={`${!user ? "pointer-events-none select-none blur-sm" : ""}
        transition duration-300 ease-in-out`}>
        {children}
      </div>

      {!user ? (
        <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-slate-950/10">
          <div className="pointer-events-auto w-full max-w-xl rounded-[2rem] border border-border/70 bg-background/95 p-10 text-center shadow-2xl shadow-slate-900/20 backdrop-blur-xl">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-muted-foreground">
              Login required
            </p>
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-foreground">
              Please sign in with Google
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-muted-foreground">
              Access your saved collections and recipe results by signing in. Your page is blurred and interaction is disabled until you login.
            </p>
            <Button
              className="mt-8 inline-flex items-center justify-center gap-2"
              onClick={signInWithGoogle}
              disabled={processing || loading}
            >
              {processing || loading ? "Signing in..." : "Login with Google"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
