import { supabase } from "@/lib/supabase";

export type Utility = "power" | "water";

export interface OutageReport {
  id: number;
  area: string;
  utility: Utility;
  start_time: string | null;
  end_time: string | null;
  hours: number | string | null;
  reason: string | null;
  is_active: boolean | null;
  created_at: string | null;
}

export interface UtilityStatus {
  active: boolean;
  start_time: string | null;
  end_time: string | null;
  hours: number | null;
  reason: string | null;
}

export interface AreaStatus {
  area: string;
  power: UtilityStatus | null;
  water: UtilityStatus | null;
}

export const REASONS = ["سهمیه‌بندی", "تعمیر", "سوخت", "سایر"] as const;

const KABUL_TZ = "Asia/Kabul";

function kabulDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: KABUL_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function isToday(createdAt: string | null, now = new Date()): boolean {
  if (!createdAt) return false;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return false;
  return kabulDateKey(d) === kabulDateKey(now);
}

function parseClock(value: string | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return h * 60 + m;
}

/** Difference in hours between two HH:MM times (supports crossing midnight). */
export function computeHours(start: string | null, end: string | null): number | null {
  const s = parseClock(start);
  const e = parseClock(end);
  if (s === null || e === null) return null;
  const diff = e < s ? e + 24 * 60 - s : e - s;
  return Math.round((diff / 60) * 100) / 100;
}

function reportHours(report: OutageReport): number | null {
  if (typeof report.hours === "number" && Number.isFinite(report.hours)) {
    return report.hours;
  }
  if (typeof report.hours === "string" && report.hours.trim() !== "") {
    const parsed = Number(report.hours);
    if (Number.isFinite(parsed)) return parsed;
  }
  return computeHours(report.start_time, report.end_time);
}

export async function fetchReports(): Promise<OutageReport[]> {
  const { data, error } = await supabase
    .from("outage_reports")
    .select("*")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1000);

  if (error) {
    throw new Error(error.message || "خطا در دریافت گزارش‌ها");
  }
  return (data ?? []) as OutageReport[];
}

/** Builds latest status + daily outage hours for every area and utility. */
export function buildAreaStatuses(reports: OutageReport[]): AreaStatus[] {
  const sorted = [...reports].sort((a, b) => {
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (tb !== ta) return tb - ta;
    return (b.id ?? 0) - (a.id ?? 0);
  });

  const byArea = new Map<string, { power: OutageReport[]; water: OutageReport[] }>();
  for (const report of sorted) {
    const area = (report.area ?? "").trim();
    if (!area) continue;
    if (report.utility !== "power" && report.utility !== "water") continue;
    if (!byArea.has(area)) byArea.set(area, { power: [], water: [] });
    byArea.get(area)![report.utility].push(report);
  }

  const utilities: Utility[] = ["power", "water"];

  return Array.from(byArea.entries()).map(([area, groups]) => {
    const result: AreaStatus = { area, power: null, water: null };

    for (const utility of utilities) {
      const list = groups[utility];
      if (list.length === 0) continue;

      const latest = list[0];
      const todays = list.filter((r) => isToday(r.created_at));
      const todaysHours = todays
        .map(reportHours)
        .filter((h): h is number => h !== null && h >= 0);
      const hours =
        todaysHours.length > 0
          ? Math.round(todaysHours.reduce((sum, h) => sum + h, 0) * 100) / 100
          : reportHours(latest);

      result[utility] = {
        active: Boolean(latest.is_active),
        start_time: latest.start_time,
        end_time: latest.end_time,
        hours,
        reason: latest.reason,
      };
    }

    return result;
  });
}
