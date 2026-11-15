import { Server, type IncomingMessage } from "node:http";
import { isIP } from "node:net";

// The shell is the first hop a browser reaches, so it alone names the client: by the socket the request
// came in on. Next keeps a client-sent X-Forwarded-For (it only fills the header when it's missing) and
// route handlers never see the socket, so the address is stamped here, before Next reads the request.
// Rate limits behind the Gateway key on it (B-297).
//
// Hosted behind a load balancer, the socket is the balancer's. The balancers named in
// FUSION_TRUSTED_PROXIES (comma-separated addresses) are trusted to append the client, so for a request
// from one of them the last X-Forwarded-For entry is the client; anything earlier was the caller's (B-310).
export function stampClientAddress(
  request: IncomingMessage,
  trusted: ReadonlySet<string> = trustedProxies()
): void {
  delete request.headers.forwarded;
  delete request.headers["x-real-ip"];
  const socket = plain(request.socket?.remoteAddress);
  const forwarded = request.headers["x-forwarded-for"];
  const claimed = (Array.isArray(forwarded) ? forwarded.join(",") : forwarded)
    ?.split(",")
    .at(-1)
    ?.trim();
  const address = socket && trusted.has(socket) && claimed && isIP(claimed) ? claimed : socket;
  if (address) request.headers["x-forwarded-for"] = address;
  else delete request.headers["x-forwarded-for"];
}

/** Node reports IPv4 clients on a dual-stack socket as `::ffff:a.b.c.d`. */
function plain(address: string | undefined): string | undefined {
  return address?.startsWith("::ffff:") ? address.slice(7) : address;
}

function trustedProxies(): ReadonlySet<string> {
  return new Set(
    (process.env.FUSION_TRUSTED_PROXIES ?? "")
      .split(",")
      .map((entry) => plain(entry.trim()))
      .filter((entry): entry is string => !!entry)
  );
}

const installed = Symbol.for("fusion.shell.clientAddressStamp");

export function installClientAddressStamp(): void {
  const prototype = Server.prototype as Server & { [installed]?: true };
  if (prototype[installed]) return;
  prototype[installed] = true;
  const trusted = trustedProxies();
  const emit = prototype.emit;
  prototype.emit = function (this: Server, event: string | symbol, ...args: unknown[]) {
    if (event === "request") stampClientAddress(args[0] as IncomingMessage, trusted);
    return Reflect.apply(emit, this, [event, ...args]) as boolean;
  };
}
