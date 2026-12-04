import { describe, expect, it } from "vitest";
import { TUNNEL_HOST } from "./liveServer";
import { findQuickTunnelUrl, quickTunnelArgs, runTunnel } from "./tunnel";

// What cloudflared prints on stderr (shortened from a real run).
const BANNER = `2026-12-01T10:00:00Z INF Requesting new quick Tunnel on trycloudflare.com...
2026-12-01T10:00:02Z INF +--------------------------------------------------------------------------------------------+
2026-12-01T10:00:02Z INF |  Your quick Tunnel has been created! Visit it at (it may take some time to be reachable):  |
2026-12-01T10:00:02Z INF |  https://calm-river-dance-1234.trycloudflare.com                                           |
2026-12-01T10:00:02Z INF +--------------------------------------------------------------------------------------------+`;

describe("quick tunnel helpers", () => {
  it("finds the public URL, never the API endpoint", () => {
    expect(findQuickTunnelUrl(BANNER)).toBe("https://calm-river-dance-1234.trycloudflare.com");
    expect(findQuickTunnelUrl("ERR failed to reach https://api.trycloudflare.com/tunnel")).toBeUndefined();
    expect(findQuickTunnelUrl("https://evil.com/?x=.trycloudflare.com")).toBeUndefined();
  });

  it("points the tunnel at 127.0.0.1 with the gated Host header", () => {
    expect(quickTunnelArgs(5510)).toEqual(["tunnel", "--no-autoupdate", "--url", "http://127.0.0.1:5510", "--http-host-header", TUNNEL_HOST]);
  });
});

describe("runTunnel (fake tunnel program)", () => {
  const node = process.execPath;

  it("resolves with the URL, then reports when the program exits", async () => {
    const lines: string[] = [];
    let exited = false;
    const script = `process.stderr.write(${JSON.stringify(BANNER)} + "\\n"); setInterval(() => {}, 1000);`;
    const tunnel = await runTunnel(node, ["-e", script], (l) => lines.push(l), () => (exited = true));
    expect(tunnel.url).toBe("https://calm-river-dance-1234.trycloudflare.com");
    expect(lines.some((l) => l.includes("quick Tunnel has been created"))).toBe(true);
    tunnel.stop();
    await new Promise((r) => setTimeout(r, 500));
    expect(exited).toBe(true);
  });

  it("fails when the program stops early or never prints a link", async () => {
    await expect(runTunnel(node, ["-e", "process.exit(1)"], () => undefined, () => undefined)).rejects.toThrow(/stopped before/);
    await expect(runTunnel(node, ["-e", "setInterval(() => {}, 1000)"], () => undefined, () => undefined, 300)).rejects.toThrow(/didn't send a link/);
  });
});
