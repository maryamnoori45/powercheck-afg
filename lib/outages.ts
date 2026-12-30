import { supabase } from "@/lib/supabase";

export type Utility = "power" | "water";
export type OutageStatus = "out" | "on";

/** Canonical record shape used by data/areas.json, Supabase and /api/status. */
export interface OutageRecord {
  area: string;
  utility: Utility;
  status: OutageStatus;
  start_time: string | null;
  end_time: string | null;
  duration_hours: number | null;
  is_ongoing: boolean;
  reported_date: string;
  reason: string;
  source_url: string;
  last_verified: string;
}

/** Raw Supabase row (supports both the new schema and the legacy columns). */
export interface OutageRow {
  id?: number | null;
  area: string | null;
  utility: string | null;
  status?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  duration_hours?: number | string | null;
  hours?: number | string | null;
  is_ongoing?: boolean | null;
  is_active?: boolean | null;
  reported_date?: string | null;
  created_at?: string | null;
  reason?: string | null;
  source_url?: string | null;
  source?: string | null;
  last_verified?: string | null;
}

export interface AreaLatest extends OutageRecord {
  is_stale: boolean;
}

export const REASONS = ["سهمیه‌بندی", "تعمیر", "سوخت", "سایر"] as const;

// Latest report must be at most 12 hours old for power, 24 hours for water.
export const FRESHNESS_HOURS: Record<Utility, number> = {
  power: 12,
  water: 24,
};

function parseClock(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

/** Difference in hours between two HH:MM times (supports crossing midnight). */
export function computeHours(
  start: string | null | undefined,
  end: string | null | undefined,
): number | null {
  const s = parseClock(start);
  const e = parseClock(end);
  if (s === null || e === null) return null;
  const diff = e < s ? e + 24 * 60 - s : e - s;
  return Math.round((diff / 60) * 100) / 100;
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function isUnverified(row: Pick<OutageRow, "area" | "reason" | "hours" | "duration_hours">): boolean {
  const area = (row.area ?? "").trim();
  if (!area || area === "__test__" || area.startsWith("__")) return true;
  const reason = row.reason ?? "";
  if (/three nights|3 nights/i.test(reason)) return true;
  const hours = toNumber(row.duration_hours ?? row.hours);
  if (area.toLowerCase() === "herat" && hours === 72 && /three nights|3 nights|no power/i.test(reason)) {
    return true;
  }
  return false;
}

export function normalizeRow(row: OutageRow, fallbackVerified = ""): OutageRecord | null {
  if (isUnverified(row)) return null;
  if (row.utility !== "power" && row.utility !== "water") return null;

  const sourceUrl = (row.source_url ?? row.source ?? "").trim();
  // Verified public records must always include a source link.
  if (!sourceUrl) return null;

  const rawStatus = (row.status ?? "").toLowerCase();
  const status: OutageStatus =
    rawStatus === "on" || rawStatus === "out"
      ? rawStatus
      : row.is_active === false
        ? "on"
        : "out";

  const duration =
    toNumber(row.duration_hours ?? row.hours) ?? computeHours(row.start_time, row.end_time);

  const reportedDate =
    row.reported_date ?? row.created_at ?? new Date().toISOString();
  const lastVerified = row.last_verified ?? fallbackVerified;

  return {
    area: (row.area ?? "").trim(),
    utility: row.utility,
    status,
    start_time: row.start_time || null,
    end_time: row.end_time || null,
    duration_hours: duration,
    is_ongoing: row.is_ongoing ?? row.is_active ?? status === "out",
    reported_date: reportedDate,
    reason: row.reason ?? "",
    source_url: sourceUrl,
    last_verified: lastVerified,
  };
}

export function isStale(record: OutageRecord, now = new Date()): boolean {
  const reported = new Date(record.reported_date);
  if (Number.isNaN(reported.getTime())) return true;
  const ageHours = (now.getTime() - reported.getTime()) / (1000 * 60 * 60);
  return ageHours > FRESHNESS_HOURS[record.utility];
}

export function latestByArea(records: OutageRecord[], now = new Date()): AreaLatest[] {
  const latest = new Map<string, OutageRecord>();
  for (const record of records) {
    const current = latest.get(record.area);
    if (!current || Date.parse(record.reported_date) > Date.parse(current.reported_date)) {
      latest.set(record.area, record);
    }
  }
  return Array.from(latest.values())
    .sort((a, b) => Date.parse(b.reported_date) - Date.parse(a.reported_date))
    .map((record) => ({ ...record, is_stale: isStale(record, now) }));
}

export async function fetchReports(): Promise<OutageRow[]> {
  const { data, error } = await supabase
    .from("outage_reports")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1000);

  if (error) {
    throw new Error(error.message || "خطا در دریافت گزارش‌ها");
  }
  return (data ?? []) as OutageRow[];
}
