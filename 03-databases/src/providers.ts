import type { ServiceProvider, ServiceStatus } from "@devstack/api";

/**
 * Service providers this extension registers with Core.
 * TODO(v0.1): implement start/stop with Core's runtimes.ensure() + spawn(file, args, { shell: false }).
 */
export function createProviders(ownerExtensionId: string): ServiceProvider[] {
  return [["databases.mariadb", "MariaDB", "database"] as const, ["databases.postgresql", "PostgreSQL", "database"] as const, ["databases.cache", "Key-value cache", "cache"] as const].map(([id, label, category]) => {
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
