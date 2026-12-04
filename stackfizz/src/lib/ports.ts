import { createServer } from "node:net";
import type { PortsApi } from "@devstack/api";
import { whoUses } from "./portOwner";

const MIN_PORT = 1024;
const MAX_PORT = 65535;

export function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= MAX_PORT;
}

/**
 * Addresses checked for every port. On Windows a server on 0.0.0.0, :: or ::1 doesn't stop a bind on
 * 127.0.0.1, yet it still answers "localhost" (Vite, XAMPP, another project), so all of them must be free.
 */
const LOCAL_ADDRESSES = ["127.0.0.1", "0.0.0.0", "::1", "::"];
/** The address family isn't available here (no IPv6): nothing can be listening on it. */
const NO_FAMILY = new Set(["EADDRNOTAVAIL", "EAFNOSUPPORT", "EINVAL"]);

function freeOn(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", (e: NodeJS.ErrnoException) => resolve(NO_FAMILY.has(e.code ?? "")));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen({ port, host, exclusive: true });
  });
}

/** True if nothing listens on the port on `host` or any loopback or wildcard address (IPv4 and IPv6). */
export async function isFree(port: number, host = "127.0.0.1"): Promise<boolean> {
  if (!isValidPort(port)) return false;
  for (const address of new Set([host, ...LOCAL_ADDRESSES])) {
    if (!(await freeOn(port, address))) return false;
  }
  return true;
}

/** Returns `preferred` if it's free, otherwise the next free port above it (max 200 tries). */
export async function findFree(preferred: number, host = "127.0.0.1"): Promise<number> {
  const start = Math.max(MIN_PORT, isValidPort(preferred) ? preferred : MIN_PORT);
  for (let port = start, tries = 0; port <= MAX_PORT && tries < 200; port++, tries++) {
    if (await isFree(port, host)) return port;
  }
  throw new Error(`No free port found near ${preferred}.`);
}

export const portsApi: PortsApi = { isFree, findFree, whoUses };
