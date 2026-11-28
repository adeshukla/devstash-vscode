import { describe, expect, it } from "vitest";
import { lintCompose, TEMPLATES } from "./templates";

describe("template catalog", () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s passes the safety lint", (_id, template) => {
    expect(lintCompose(template.compose)).toEqual([]);
  });

  it("has unique ids", () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });
});

describe("lintCompose", () => {
  it("flags unsafe compose files", () => {
    const bad = `services:
  x:
    image: nginx:latest
    privileged: true
    network_mode: host
    ports:
      - "8080:80"
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock`;
    const problems = lintCompose(bad);
    expect(problems.length).toBeGreaterThanOrEqual(4);
  });
});
