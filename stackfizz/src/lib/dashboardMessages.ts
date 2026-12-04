import * as z from "zod/mini";

/**
 * Messages the dashboard webview may send (docs/SECURITY-PLAN.md T7: validate every postMessage with zod).
 * Anything else, including extra keys, is dropped.
 */
export const DASHBOARD_MESSAGE_TYPES = [
  "ready",
  "start",
  "stop",
  "openLive",
  "toggleLan",
  "shareAnywhere",
  "stopAnywhere",
  "showLogs",
  "runDoctor",
  "createConfig",
  "showPorts",
  "startAll",
  "stopAll",
  "removeRuntimes",
  "addExtension",
] as const;

const messageSchema = z.strictObject({
  type: z.enum(DASHBOARD_MESSAGE_TYPES),
  // Service ids ("core.live-server") or extension keys ("webServer"). Checked again against the registry.
  id: z.optional(z.string().check(z.maxLength(100), z.regex(/^[a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)*$/))),
});

export type DashboardMessage = z.infer<typeof messageSchema>;

export function parseDashboardMessage(msg: unknown): DashboardMessage | undefined {
  const result = messageSchema.safeParse(msg);
  return result.success ? result.data : undefined;
}
