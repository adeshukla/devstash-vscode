import { describe, expect, it } from "vitest";
import { createServer } from "node:net";
import { explainOwner, parseLsof, parseNetstatPid, parseTasklistName, whoUses } from "./portOwner";

const NETSTAT_EN = `
Active Connections

  Proto  Local Address          Foreign Address        State           PID
  TCP    0.0.0.0:135            0.0.0.0:0              LISTENING       1140
  TCP    0.0.0.0:80             0.0.0.0:0              LISTENING       4
  TCP    127.0.0.1:5510         0.0.0.0:0              LISTENING       9012
  TCP    127.0.0.1:5510         127.0.0.1:61000        ESTABLISHED     9012
  TCP    192.168.1.5:61000      127.0.0.1:5510         ESTABLISHED     777
  TCP    [::]:3306              [::]:0                 LISTENING       5520
  UDP    0.0.0.0:5353           *:*                                    2200
`;

// German Windows: state is translated, so the parser must not depend on "LISTENING".
const NETSTAT_DE = `
  Proto  Lokale Adresse         Remoteadresse          Status           PID
  TCP    0.0.0.0:8080           0.0.0.0:0              ABHÖREN         4321
`;

// Captured on a real Windows 11 machine (IPs changed): listening sockets can show odd states
// like CLOSED or FIN_WAIT_1, so the state column must be ignored.
const NETSTAT_WIN11_REAL = `
  TCP    0.0.0.0:135            0.0.0.0:0              CLOSED          2160
  TCP    0.0.0.0:445            0.0.0.0:0              LISTENING       4
  TCP    0.0.0.0:3100           0.0.0.0:0              FIN_WAIT_1      33524
  TCP    127.0.0.1:50425        127.0.0.1:3101         CLOSED          0
  TCP    10.0.0.5:49531         203.0.113.10:443       ESTABLISHED     23792
`;

describe("parseNetstatPid", () => {
  it("handles real Windows 11 output with misleading states", () => {
    expect(parseNetstatPid(NETSTAT_WIN11_REAL, 135)).toBe(2160);
    expect(parseNetstatPid(NETSTAT_WIN11_REAL, 3100)).toBe(33524);
    expect(parseNetstatPid(NETSTAT_WIN11_REAL, 3101)).toBeUndefined();
    expect(parseNetstatPid(NETSTAT_WIN11_REAL, 49531)).toBeUndefined();
  });

  it("finds listening sockets on IPv4 and IPv6", () => {
    expect(parseNetstatPid(NETSTAT_EN, 80)).toBe(4);
    expect(parseNetstatPid(NETSTAT_EN, 5510)).toBe(9012);
    expect(parseNetstatPid(NETSTAT_EN, 3306)).toBe(5520);
  });
  it("accepts the loopback foreign address newer Windows builds print", () => {
    const out = "  TCP    127.0.0.1:5510         127.0.0.1:0            LISTENING       4242\n  TCP    127.0.0.1:5511         127.0.0.1:0            LISTENING       0";
    expect(parseNetstatPid(out, 5510)).toBe(4242);
    expect(parseNetstatPid(out, 5511)).toBeUndefined();
  });
  it("ignores client connections, UDP and unknown ports", () => {
    expect(parseNetstatPid(NETSTAT_EN, 61000)).toBeUndefined();
    expect(parseNetstatPid(NETSTAT_EN, 5353)).toBeUndefined();
    expect(parseNetstatPid(NETSTAT_EN, 9999)).toBeUndefined();
  });
  it("works with a localized Windows", () => {
    expect(parseNetstatPid(NETSTAT_DE, 8080)).toBe(4321);
  });
});

describe("parseTasklistName", () => {
  it("reads the image name", () => {
    expect(parseTasklistName('"httpd.exe","5520","Console","1","12,345 K"\r\n')).toBe("httpd.exe");
    expect(parseTasklistName('"svchost.exe","2160","Services","0","20,304 K"')).toBe("svchost.exe");
    expect(parseTasklistName("INFO: No tasks are running which match the specified criteria.")).toBeUndefined();
  });
});

describe("parseLsof", () => {
  it("reads pid and command", () => {
    expect(parseLsof("p4242\ncnode\nf23\n")).toEqual({ pid: 4242, processName: "node" });
    expect(parseLsof("")).toBeUndefined();
  });
});

describe("explainOwner", () => {
  it("explains common culprits", () => {
    expect(explainOwner({ pid: 4 })).toMatch(/Windows/);
    expect(explainOwner({ pid: 10, processName: "httpd.exe" })).toMatch(/Apache/);
    expect(explainOwner({ pid: 10, processName: "code" })).toBeUndefined();
  });
});

describe("whoUses (this machine)", () => {
  it("returns undefined for invalid ports", async () => {
    expect(await whoUses(0)).toBeUndefined();
  });

  it("finds our own process on a busy port when lsof is available", async () => {
    const server = createServer();
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
    const address = server.address();
    const port = typeof address === "object" && address ? address.port : 0;
    const owner = await whoUses(port);
    // lsof may be missing on minimal Linux images; then the result is simply unknown.
    if (owner) expect(owner.pid).toBe(process.pid);
    await new Promise<void>((r) => server.close(() => r()));
  });
});
