// After the integration run: no PHP or Caddy started from the test profile may still be running
// (the site test leaves a site running on purpose, so this checks deactivate()). Windows only.
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

if (process.platform !== "win32") process.exit(0);
await sleep(1000); // let the last processes exit after VS Code closes
const ps = "Get-CimInstance Win32_Process -Filter \"Name='php.exe' OR Name='php-cgi.exe' OR Name='caddy.exe'\" | ForEach-Object { \"$($_.ProcessId) $($_.ExecutablePath)\" }";
const out = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { encoding: "utf8", shell: false });
const left = out.split(/\r?\n/).filter((l) => l.includes(".vscode-test"));
if (left.length) {
  console.error(`Left running after VS Code closed:\n${left.join("\n")}`);
  process.exit(1);
}
console.log("No PHP or Caddy processes left after VS Code closed.");
