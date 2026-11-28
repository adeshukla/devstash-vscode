import { execFile } from "node:child_process";
import { win32 } from "node:path";
import type { PortOwner } from "@devstack/api";
import { t } from "./i18n";

/**
 * Finds which process listens on a TCP port. No shell is used (docs/SECURITY-PLAN.md T2):
 *  - Windows: `netstat -ano` then `tasklist /FI "PID eq <pid>" /FO CSV /NH`
 *  - macOS/Linux: `lsof -nP -iTCP:<port> -sTCP:LISTEN -Fpc`
 * Parsers are pure functions so they're tested with captured output.
 */

/**
 * Parses `netstat -ano` output. Works on localized Windows too, because it doesn't rely on the
 * translated "LISTENING" word: a listening socket has foreign port 0 (0.0.0.0:0, [::]:0, and on newer
 * Windows builds 127.0.0.1:0) or *:*. A real connection never has foreign port 0.
 */
export function parseNetstatPid(output: string, port: number): number | undefined {
  for (const line of output.split(/\r?\n/)) {
    const cols = line.trim().split(/\s+/);
    if (cols.length < 4 || !/^TCP/i.test(cols[0]!)) continue;
    const local = cols[1]!;
    const foreign = cols[2]!;
    const pid = Number(cols[cols.length - 1]);
    const localPort = Number(local.slice(local.lastIndexOf(":") + 1));
    const listening = /:0$|^\*:\*$/.test(foreign);
    if (listening && localPort === port && Number.isInteger(pid) && pid > 0) return pid;
  }
  return undefined;
}

/** Parses `tasklist /FO CSV /NH` output: "node.exe","1234","Console","1","45,000 K" */
export function parseTasklistName(output: string): string | undefined {
  const m = /^"([^"]+)","\d+"/m.exec(output.trim());
  return m?.[1];
}

/** Parses `lsof -Fpc` output: lines starting with p<pid> and c<command>. */
export function parseLsof(output: string): PortOwner | undefined {
  let pid: number | undefined;
  let processName: string | undefined;
  for (const line of output.split(/\r?\n/)) {
    if (line.startsWith("p") && pid === undefined) pid = Number(line.slice(1));
    else if (line.startsWith("c") && processName === undefined) processName = line.slice(1);
  }
  if (pid === undefined || !Number.isInteger(pid)) return undefined;
  return processName === undefined ? { pid } : { pid, processName };
}

/** Friendly explanation for well-known port owners (shown by Doctor and the port list). */
export function explainOwner(owner: PortOwner | undefined): string | undefined {
  if (!owner) return undefined;
  if (owner.pid === 4) return t("Windows itself (often IIS or another web service). Stop it in Services, or use another port.");
  const name = owner.processName?.toLowerCase() ?? "";
  if (name.includes("httpd") || name.includes("apache")) return t("Another Apache server, maybe from XAMPP or Laragon.");
  if (name.includes("mysqld") || name.includes("mariadbd")) return t("Another MySQL/MariaDB server, maybe from XAMPP or Laragon.");
  if (name.includes("nginx")) return t("Another Nginx server.");
  if (name.includes("skype")) return t("Skype. Turn off its port 80/443 option, or use another port.");
  if (name.includes("docker") || name.includes("com.docker") || name.includes("wslrelay")) return t("A container published on this port.");
  return undefined;
}

/** Windows system tools by full path, so a planted netstat.exe/tasklist.exe in some folder is never picked up. */
function winTool(name: "netstat" | "tasklist"): string {
  return win32.join(process.env.SystemRoot ?? "C:\\Windows", "System32", `${name}.exe`);
}

function run(file: string, args: string[]): Promise<string> {
  return new Promise((resolve) => {
    execFile(file, args, { timeout: 4000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => {
      resolve(error && !stdout ? "" : String(stdout));
    });
  });
}

/** Name of the program with this PID ("node.exe", "mariadbd"), or undefined if it isn't running. */
export async function processName(pid: number, platform: NodeJS.Platform = process.platform): Promise<string | undefined> {
  if (!Number.isInteger(pid) || pid <= 0) return undefined;
  if (platform === "win32") return parseTasklistName(await run(winTool("tasklist"), ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"]));
  const name = (await run("ps", ["-p", String(pid), "-o", "comm="])).trim();
  return name ? name.slice(name.lastIndexOf("/") + 1) : undefined;
}

export async function whoUses(port: number, platform: NodeJS.Platform = process.platform): Promise<PortOwner | undefined> {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return undefined;
  if (platform === "win32") {
    const pid = parseNetstatPid(await run(winTool("netstat"), ["-ano"]), port);
    if (pid === undefined) return undefined;
    const name = parseTasklistName(await run(winTool("tasklist"), ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"]));
    return name === undefined ? { pid } : { pid, processName: name };
  }
  return parseLsof(await run("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fpc"]));
}
