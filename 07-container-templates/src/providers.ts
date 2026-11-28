import type { ServiceProvider } from "@devstack/api";

/** One provider per running stack is created at runtime (v0.1). Nothing to register at startup. */
export function createProviders(_ownerExtensionId: string): ServiceProvider[] {
  return [];
}
