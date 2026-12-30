import { readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { buildAreaStatuses, type AreaStatus, type OutageReport } from "@/lib/outages";

export const dynamic = "force-dynamic";

type VerifiedRecord = {
  area: string;
  utility: "power" | "water";
  status: string;
  start_time: string | null;
  end_time: string | null;
  hours: number | null;
  reason: string;
  source: string;
  last_verified: string;
};

type VerifiedDataset = {
  source: string;
  last_verified: string;
  records: VerifiedRecord[];
};

type ApiRecord = VerifiedRecord & {
  source_url: string;
  last_verified: string;
};

function loadVerifiedAreas(): VerifiedDataset {
  const file = path.join(process.cwd(), "data", "areas.json");
  const data = JSON.parse(readFileSync(file, "utf8")) as VerifiedDataset;
  return {
    source: data.source,
    last_verified: data.last_verified,
    records: Array.isArray(data.records) ? data.records : [],
  };
}

export async function GET() {
  try {
    const dataset = loadVerifiedAreas();
    const records: ApiRecord[] = dataset.records.map((row) => ({
      ...row,
      source_url: row.source,
      last_verified: row.last_verified || dataset.last_verified,
    }));

    // Merge any user-submitted reports from Supabase, excluding test rows.
    let dbReports: OutageReport[] = [];
    if (supabase) {
      const { data, error } = await supabase
        .from("outage_reports")
        .select("*")
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(1000);
      if (!error) {
        dbReports = ((data ?? []) as OutageReport[]).filter(
          (row) => row.area && row.area.trim() !== "__test__"
        );
      }
    }

    const verifiedAsReports: OutageReport[] = records.map((row, index) => ({
      id: 1000 + index,
      area: row.area,
      utility: row.utility,
      start_time: row.start_time,
      end_time: row.end_time,
      hours: row.hours,
      reason: row.reason,
      is_active: row.status === "out",
      created_at: row.last_verified,
    }));

    const baseAreas = buildAreaStatuses([...dbReports, ...verifiedAsReports]);
    const latestByAreaUtility = new Map<string, ApiRecord>();
    for (const row of records) {
      latestByAreaUtility.set(`${row.area}::${row.utility}`, row);
    }

    const areas: (AreaStatus & {
      status?: string;
      source_url?: string | null;
      last_verified?: string | null;
    })[] = baseAreas.map((area) => {
      const power = area.power;
      const water = area.water;
      const powerSource = power
        ? latestByAreaUtility.get(`${area.area}::power`)
        : undefined;
      const waterSource = water
        ? latestByAreaUtility.get(`${area.area}::water`)
        : undefined;
      const primary = powerSource ?? waterSource;

      return {
        ...area,
        status: primary?.status ?? "out",
        source_url: primary?.source_url ?? null,
        last_verified: primary?.last_verified ?? null,
        power: power
          ? {
              ...power,
              status: powerSource?.status ?? null,
              source_url: powerSource?.source_url ?? null,
              last_verified: powerSource?.last_verified ?? null,
            }
          : null,
        water: water
          ? {
              ...water,
              status: waterSource?.status ?? null,
              source_url: waterSource?.source_url ?? null,
              last_verified: waterSource?.last_verified ?? null,
            }
          : null,
      };
    });

    return NextResponse.json(
      {
        source: dataset.source,
        last_verified: dataset.last_verified,
        records,
        areas,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "خطا در دریافت وضعیت";
    return NextResponse.json(
      { source: "", last_verified: null, records: [], areas: [], error: message },
      { status: 500 }
    );
  }
}
