"use client";

import * as React from "react";
import {
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

type AuthContextValue = {
  user: FirebaseUser | null;
  loading: boolean;
  processing: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<FirebaseUser | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [processing, setProcessing] = React.useState(false);

  React.useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = React.useCallback(async () => {
    if (processing) return;
    setProcessing(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Google sign-in failed", error);
    } finally {
      setProcessing(false);
    }
  }, [processing]);

  const signOut = React.useCallback(async () => {
    if (processing) return;
    setProcessing(true);
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error("Sign-out failed", error);
    } finally {
      setProcessing(false);
    }
  }, [processing]);

  return (
    <AuthContext.Provider
      value={{ user, loading, processing, signInWithGoogle, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
