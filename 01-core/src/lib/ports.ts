import { createServer } from "node:net";
import type { PortsApi } from "@devstack/api";
import { whoUses } from "./portOwner";

const MIN_PORT = 1024;
const MAX_PORT = 65535;

export function isValidPort(port: number): boolean {
  return Number.isInteger(port) && port >= 1 && port <= MAX_PORT;
}

/** True if nothing is listening on host:port right now. */
export function isFree(port: number, host = "127.0.0.1"): Promise<boolean> {
  if (!isValidPort(port)) return Promise.resolve(false);
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen({ port, host, exclusive: true });
  });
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
