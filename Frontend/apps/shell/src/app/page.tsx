"use client";

import { useEffect, useRef } from "react";
import { signInPathFor, useAuth, useHydratedWorkspaceAccess } from "@repo/auth";
import { resolveShellEntryState } from "@/lib/shell-entry";
import { FusionHomeContent } from "@/features/home/fusion-home";
import { HomeFrame } from "@/features/home/home-frame";
import { AroundFusion } from "@/features/home/around-tour";
import { HomeSkeleton } from "@/features/home/home-skeleton";

export default function HomePage() {
  const { logout } = useAuth();
  const { user, state: readiness } = useHydratedWorkspaceAccess(({ user, isLoading }) =>
    resolveShellEntryState({ user, isLoading }).kind,
  );
  const state = resolveShellEntryState({ user, isLoading: readiness === "loading" });
  // Whoever was here last decides which sign-in follows a sign-out or an ended session (B-878).
  const lastUser = useRef(user);
  useEffect(() => {
    if (user) lastUser.current = user;
  }, [user]);
  const signedOut = state.kind === "redirect" && !user;
  const destination = state.kind === "redirect" ? state.destination : null;

  useEffect(() => {
    if (destination) {
      window.location.replace(signedOut ? signInPathFor(lastUser.current) : destination);
    }
  }, [destination, signedOut]);

  if (state.kind === "home") {
    return <HomeFrame><FusionHomeContent /><AroundFusion /></HomeFrame>;
  }

  if (state.kind !== "no-usable-context") {
    return <HomeFrame><HomeSkeleton /></HomeFrame>;
  }

  return (
    <HomeFrame><div className="mx-auto flex max-w-xl items-center px-6 py-16">
      <section className="w-full rounded-surface bg-card p-8 text-card-foreground">
        <p className="text-sm font-medium text-muted-foreground">Fusion account</p>
        <h1 className="mt-2 text-2xl font-semibold">No workspace is available</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Your account is signed in, but it does not currently have access to a
          Fusion workspace. Contact your administrator if you expected access.
        </p>
        <button
          type="button"
          className="mt-6 rounded-control border px-4 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={async () => {
            await logout();
            window.location.assign(signInPathFor(user));
          }}
        >
          Sign out
        </button>
      </section>
    </div></HomeFrame>
  );
}
