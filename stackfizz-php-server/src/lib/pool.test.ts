import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { createServer } from "node:net";
import { freePorts, PhpPool } from "./pool";

/** A php.exe -S that prints its start line and one error, then exits at once (like a port another program holds). */
function crashingSpawn(line: string, calls: string[][] = []) {
  return ((_file: string, args: string[]) => {
    calls.push(args);
    const child = Object.assign(new EventEmitter(), { stderr: new PassThrough(), pid: 1, exitCode: null as number | null, signalCode: null, kill: () => true });
    setTimeout(() => {
      child.stderr.write("[Sat Dec  5 02:16:45 2026] PHP 8.5.13 Development Server (http://127.0.0.1:9100) started\r\n" + line + "\r\n");
      setTimeout(() => {
        child.exitCode = 4294967294; // set before "exit", as Node does
        child.emit("exit", child.exitCode, null);
      }, 1);
    }, 1);
    return child;
  }) as unknown as typeof import("node:child_process").spawn;
}

describe("freePorts", () => {
  it("gives two windows starting at once different ports, free to listen on", async () => {
    const ports = (await Promise.all([freePorts(2), freePorts(2)])).flat();
    expect(new Set(ports).size).toBe(4);
    for (const port of ports) {
      const server = createServer();
      await new Promise<void>((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe("PhpPool", () => {
  it("starts php -S quietly on 127.0.0.1 with the router last; gives up after repeated fast exits and reports PHP's own error without its timestamp", async () => {
    const calls: string[][] = [];
    const failed = await new Promise<string>((resolve) => {
      new PhpPool({
        php: "php.exe",
        args: ["-c", "php.ini", "-t", "C:\\site"],
        router: "router.php",
        ports: [9100],
        env: {},
        log: () => undefined,
        onFailed: resolve,
        spawn: crashingSpawn("[Sat Dec  5 02:16:45 2026] Failed to listen on 127.0.0.1:9100 (reason: Address already in use)", calls),
      }).start();
    });
    expect(failed).toBe("Failed to listen on 127.0.0.1:9100 (reason: Address already in use)");
    expect(calls[0]).toEqual(["-c", "php.ini", "-t", "C:\\site", "-q", "-S", "127.0.0.1:9100", "router.php"]);
  });

  it("when Windows blocks PHP: start throws and stops the ones it started; a blocked restart reports instead of throwing", async () => {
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
    const options = { php: "php.exe", args: [], router: "router.php", env: {}, log: () => undefined, spawn };
    expect(() => new PhpPool({ ...options, ports: [9100, 9101], onFailed: () => undefined }).start()).toThrow("spawn UNKNOWN");
    expect(killed).toEqual([1]);

    // Running pool; Smart App Control turns on, then a PHP process exits and can't start again.
    calls = 2; // next spawn is #3 and works, then every spawn is blocked
    const failed = new Promise<string>((resolve) => new PhpPool({ ...options, ports: [9102], onFailed: resolve }).start());
    calls = 1; // the restart becomes spawn #2, which throws
    const running = children.at(-1)!;
    Object.assign(running, { exitCode: 0 }).emit("exit", 0, null);
    expect(await failed).toBe("spawn UNKNOWN");
  });
});
