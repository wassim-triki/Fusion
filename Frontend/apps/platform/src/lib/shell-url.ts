/** The shell's address for a path. In the browser it is always the page's own origin, so a company's address
 *  (tms-consult.localhost) survives a sign-in round trip; the configured URL only serves the server. */
export function buildShellUrl(pathname: string): URL {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SHELL_URL || "http://localhost:3000";

  return new URL(pathname, origin);
}
