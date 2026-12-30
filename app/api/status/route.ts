import { readFileSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  fetchReports,
  latestByArea,
  normalizeRow,
  type OutageRecord,
  type OutageRow,
  type Utility,
} from "@/lib/outages";

export const dynamic = "force-dynamic";

type VerifiedDataset = {
  source: string;
  last_verified: string;
  records: OutageRow[];
};

function loadVerifiedAreas(): VerifiedDataset {
  const file = path.join(process.cwd(), "data", "areas.json");
  const data = JSON.parse(readFileSync(file, "utf8")) as VerifiedDataset;
  return {
    source: data.source ?? "",
    last_verified: data.last_verified ?? "",
    records: Array.isArray(data.records) ? data.records : [],
  };
}

export async function GET() {
  try {
    const dataset = loadVerifiedAreas();
    const records: OutageRecord[] = [];
    const seen = new Set<string>();
    const curatedSources = new Set<string>();

    const sourceKey = (record: OutageRecord) =>
      `${record.area}::${record.utility}::${record.source_url}`;
    const recordKey = (record: OutageRecord) =>
      `${sourceKey(record)}::${record.reported_date}::${record.reason}`;

    // Curated, verified, sourced records are authoritative.
    for (const row of dataset.records) {
      const record = normalizeRow(
        { ...row, utility: row.utility as Utility, source: row.source_url ?? row.source },
        dataset.last_verified,
      );
      if (!record) continue;
      curatedSources.add(sourceKey(record));
      if (seen.has(recordKey(record))) continue;
      seen.add(recordKey(record));
      records.push(record);
    }

    // Include additional sourced reports from Supabase, excluding test/unverified
    // rows and duplicates of the curated dataset.
    try {
      const dbRows = await fetchReports();
      for (const row of dbRows) {
        const record = normalizeRow(row, dataset.last_verified);
        if (!record || curatedSources.has(sourceKey(record)) || seen.has(recordKey(record))) {
          continue;
        }
        seen.add(recordKey(record));
        records.push(record);
      }
    } catch {
      // Verified dataset is still served if Supabase is temporarily unavailable.
    }

    records.sort((a, b) => Date.parse(b.reported_date) - Date.parse(a.reported_date));

    return NextResponse.json(
      {
        source: dataset.source,
        last_verified: dataset.last_verified,
        records,
        areas: latestByArea(records),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "خطا در دریافت وضعیت";
    return NextResponse.json(
      { source: "", last_verified: null, records: [], areas: [], error: message },
      { status: 500 },
    );
  }
}
