import type { ServiceProvider } from "@devstack/api";

/** The MCP server isn't a background service in v0.1 (VS Code starts it over stdio), so nothing is registered. */
export function createProviders(_ownerExtensionId: string): ServiceProvider[] {
  return [];
}
