import type { ServiceProvider, ServiceStatus } from "@devstack/api";

/**
 * Service providers this extension registers with Core.
 * TODO(v0.1): implement start/stop with Core's runtimes.ensure() + spawn(file, args, { shell: false }).
 */
export function createProviders(ownerExtensionId: string): ServiceProvider[] {
  return [["web-server.php", "PHP", "web"] as const, ["web-server.caddy", "Web server (Caddy)", "web"] as const].map(([id, label, category]) => {
    let status: ServiceStatus = { state: "stopped" };
    return {
      id,
      label,
      category,
      ownerExtensionId,
      start: async () => {
        status = { state: "error", message: "Not built yet. See docs/PHASES.md." };
        return status;
      },
      stop: async () => {
        status = { state: "stopped" };
      },
      status: () => status,
    } satisfies ServiceProvider;
  });
}
