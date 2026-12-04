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

  it("when Windows blocks php-cgi: start throws and stops the ones it started; a blocked restart reports instead of throwing", async () => {
    const blocked = () => Object.assign(new Error("spawn UNKNOWN"), { code: "UNKNOWN" });
    const killed: number[] = [];
    let calls = 0;
    const children: EventEmitter[] = [];
    const spawn = (() => {
      if (++calls === 2) throw blocked();
      const child = Object.assign(new EventEmitter(), { stderr: new PassThrough(), pid: calls, exitCode: null as number | null, signalCode: null, kill: () => (killed.push(child.pid), child.emit("exit", 1, null), true) });
      children.push(child);
      return child;
    }) as unknown as typeof import("node:child_process").spawn;
    const options = { phpCgi: "php-cgi.exe", args: [], env: {}, log: () => undefined, spawn };
    expect(() => new PhpPool({ ...options, ports: [9100, 9101], onFailed: () => undefined }).start()).toThrow("spawn UNKNOWN");
    expect(killed).toEqual([1]);

    // Running pool; Smart App Control turns on, php-cgi recycles (exit after 500 requests) and can't start again.
    calls = 2; // next spawn is #3 and works, then every spawn is blocked
    const failed = new Promise<string>((resolve) => new PhpPool({ ...options, ports: [9102], onFailed: resolve }).start());
    calls = 1; // the restart becomes spawn #2, which throws
    const running = children.at(-1)!;
    Object.assign(running, { exitCode: 0 }).emit("exit", 0, null);
    expect(await failed).toBe("spawn UNKNOWN");
  });
});
