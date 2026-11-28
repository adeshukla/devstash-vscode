import type { NetworkInterfaceInfo } from "node:os";

/**
 * Picks the IPv4 addresses other devices on the same network can reach.
 * Pure: pass in os.networkInterfaces() so it can be unit-tested.
 */
export function lanAddresses(interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>): string[] {
  const out: string[] = [];
  for (const [name, list] of Object.entries(interfaces)) {
    if (!list || /^(vEthernet|docker|br-|veth|vmnet|VirtualBox|utun|awdl|llw)/i.test(name)) continue;
    for (const info of list) {
      if (info.family !== "IPv4" || info.internal) continue;
      if (info.address.startsWith("169.254.")) continue; // link-local: not reachable
      out.push(info.address);
    }
  }
  // Private ranges first: these are the ones a phone on the same Wi-Fi can use.
  const isPrivate = (a: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);
  return [...new Set(out)].sort((a, b) => Number(isPrivate(b)) - Number(isPrivate(a)));
}

/**
 * Accepts only a VS Code forwarded-port address (https://<id>-<port>.<region>.devtunnels.ms), so the
 * "Preview from anywhere" QR code can never point anywhere else. Returns the site root, or undefined.
 */
export function tunnelUrl(text: string): string | undefined {
  try {
    const url = new URL(text.trim());
    if (url.protocol === "https:" && url.hostname.endsWith(".devtunnels.ms") && !url.username && !url.password) return `${url.origin}/`;
  } catch {
    // not a URL
  }
  return undefined;
}
