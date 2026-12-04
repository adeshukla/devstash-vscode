import { spawn } from "node:child_process";
import { t } from "./i18n";
import { TUNNEL_HOST } from "./liveServer";

/** cloudflared version pinned in runtimes/manifest.json. */
export const CLOUDFLARED = { name: "cloudflared", version: "2026.11.2" } as const;

/**
 * Arguments for a Cloudflare Quick Tunnel (no account) to the Live Server on 127.0.0.1.
 * Every request arrives with Host TUNNEL_HOST, which the Live Server gates with the secret key.
 */
export function quickTunnelArgs(port: number): string[] {
  return ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${port}`, "--http-host-header", TUNNEL_HOST];
}

/** The public address cloudflared prints once the tunnel is ready (never the api.trycloudflare.com endpoint). */
export function findQuickTunnelUrl(text: string): string | undefined {
  for (const m of text.matchAll(/https:\/\/([a-z0-9-]+)\.trycloudflare\.com\b/g)) {
    if (m[1] !== "api") return m[0];
  }
  return undefined;
}

export interface RunningTunnel {
  url: string;
  stop(): void;
}

/**
 * Starts the tunnel program (resolved by the runtime manager, never from PATH) without a shell and
 * resolves with its public URL. Rejects, and kills the program, if no URL appears in time.
 * `onExit` fires if the program stops on its own later (network loss, Cloudflare ended the tunnel).
 */
export function runTunnel(program: string, args: string[], log: (line: string) => void, onExit: () => void, timeoutMs = 30_000): Promise<RunningTunnel> {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { shell: false, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let ready = false;
    let output = "";
    const fail = (message: string) => {
      if (ready) return;
      ready = true;
      clearTimeout(timer);
      child.kill();
      reject(new Error(message));
    };
    const timer = setTimeout(
      () => fail(t("Cloudflare didn't send a link within {0} seconds. Check your internet connection and try again.", Math.round(timeoutMs / 1000))),
      timeoutMs,
    );
    const onData = (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      for (const line of text.split(/\r?\n/)) if (line.trim()) log(line.trim());
      if (ready) return;
      output = (output + text).slice(-4096);
      const url = findQuickTunnelUrl(output);
      if (!url) return;
      ready = true;
      up = true;
      clearTimeout(timer);
      resolve({ url, stop: () => child.kill() });
    };
    let up = false;
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    child.on("error", (error) => fail(error.message));
    child.on("exit", () => {
      if (up) onExit();
      fail(t("The tunnel program stopped before it was ready."));
    });
  });
}
