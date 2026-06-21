import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

type UsageFile = {
  [key: string]: {
    period: string;
    count: number;
  };
};

export type UsageSnapshot = {
  used: number;
  limit: number;
  remaining: number;
  period: string;
};

const usageDir = join(process.cwd(), ".usage");
const usageFile = join(usageDir, "api-usage.json");

export async function getUsageCounter(name: string, limit: number): Promise<UsageSnapshot> {
  const usage = await readUsageFile();
  const period = currentPeriod();
  const current = usage[name]?.period === period ? usage[name].count : 0;

  return {
    used: current,
    limit,
    remaining: Math.max(0, limit - current),
    period
  };
}

export async function incrementUsageCounter(name: string, limit: number): Promise<UsageSnapshot> {
  const usage = await readUsageFile();
  const period = currentPeriod();
  const current = usage[name]?.period === period ? usage[name].count : 0;

  usage[name] = {
    period,
    count: current + 1
  };

  await mkdir(usageDir, { recursive: true });
  await writeFile(usageFile, JSON.stringify(usage, null, 2), "utf8");
  return getUsageCounter(name, limit);
}

async function readUsageFile(): Promise<UsageFile> {
  try {
    return JSON.parse(await readFile(usageFile, "utf8")) as UsageFile;
  } catch {
    return {};
  }
}

function currentPeriod(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}
