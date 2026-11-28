import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isValidServiceId } from "@devstack/api";

/**
 * PID files for services Core saw running (docs/SECURITY-PLAN.md T13). If VS Code crashes, the next
 * activation finds processes that are still alive and offers to stop them.
 */
export interface PidRecord {
  serviceId: string;
  pid: number;
  processName?: string;
  startedAt: string;
}

export class PidStore {
  constructor(private readonly dir: string) {}

  async write(record: PidRecord): Promise<void> {
    if (!isValidServiceId(record.serviceId)) return;
    await mkdir(this.dir, { recursive: true });
    await writeFile(join(this.dir, `${record.serviceId}.json`), JSON.stringify(record));
  }

  async remove(serviceId: string): Promise<void> {
    if (!isValidServiceId(serviceId)) return;
    await rm(join(this.dir, `${serviceId}.json`), { force: true });
  }

  /** Every valid record. Unreadable or malformed files are deleted. */
  async list(): Promise<PidRecord[]> {
    const names = await readdir(this.dir).catch(() => [] as string[]);
    const records: PidRecord[] = [];
    for (const name of names.filter((n) => n.endsWith(".json"))) {
      const path = join(this.dir, name);
      const record = parseRecord(await readFile(path, "utf8").catch(() => ""));
      if (record && `${record.serviceId}.json` === name) records.push(record);
      else await rm(path, { force: true });
    }
    return records;
  }
}

function parseRecord(text: string): PidRecord | undefined {
  try {
    const r = JSON.parse(text) as Partial<PidRecord>;
    if (typeof r.serviceId !== "string" || !isValidServiceId(r.serviceId)) return undefined;
    if (typeof r.pid !== "number" || !Number.isInteger(r.pid) || r.pid <= 0) return undefined;
    if (typeof r.startedAt !== "string") return undefined;
    const record: PidRecord = { serviceId: r.serviceId, pid: r.pid, startedAt: r.startedAt };
    if (typeof r.processName === "string") record.processName = r.processName;
    return record;
  } catch {
    return undefined;
  }
}

export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    // EPERM: it exists but belongs to someone else.
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/**
 * Records whose process is still running *and* still has the recorded name. Without a recorded name
 * we can't tell a leftover service from an unrelated program that reused the PID, so it's skipped.
 */
export async function findOrphans(
  records: readonly PidRecord[],
  deps: { isAlive(pid: number): boolean; processName(pid: number): Promise<string | undefined> },
): Promise<PidRecord[]> {
  const orphans: PidRecord[] = [];
  for (const r of records) {
    if (!r.processName || !deps.isAlive(r.pid)) continue;
    const name = await deps.processName(r.pid);
    if (name && name.toLowerCase() === r.processName.toLowerCase()) orphans.push(r);
  }
  return orphans;
}
