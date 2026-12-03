import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { PhpPool } from "./pool";

/** A php-cgi that prints one stderr line and exits at once, like PHP with a fatal startup error. */
function crashingSpawn(line: string) {
  return (() => {
    const child = Object.assign(new EventEmitter(), { stderr: new PassThrough(), pid: 1, exitCode: null as number | null, signalCode: null, kill: () => true });
    setTimeout(() => {
      child.stderr.write(line + "\r\n");
      setTimeout(() => {
        child.exitCode = 4294967294; // set before "exit", as Node does
        child.emit("exit", child.exitCode, null);
      }, 1);
    }, 1);
    return child;
  }) as unknown as typeof import("node:child_process").spawn;
}

describe("PhpPool", () => {
  it("gives up after repeated fast exits and reports PHP's own error without its timestamp", async () => {
    const failed = await new Promise<string>((resolve) => {
      new PhpPool({
        phpCgi: "php-cgi.exe",
        args: [],
        ports: [9100],
        env: {},
        log: () => undefined,
        onFailed: resolve,
        spawn: crashingSpawn("Fri Dec  4 00:15:56 2026 (55800): Fatal Error Opcode handlers are unusable due to ASLR."),
      }).start();
    });
    expect(failed).toBe("Fatal Error Opcode handlers are unusable due to ASLR.");
  });
});
