"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { computeHours, type AreaLatest, type OutageRecord, type Utility } from "@/lib/outages";
import {
  DEFAULT_LANG,
  DICTIONARIES,
  isLang,
  LANGS,
  REASON_CODES,
  REASON_STORAGE,
  reasonLabel,
  type Lang,
  type ReasonCode,
  type Translation,
} from "@/lib/i18n";

const LANG_STORAGE_KEY = "powercheck-lang";

type StatusApiResponse = {
  source?: string;
  last_verified?: string | null;
  records?: OutageRecord[];
  areas?: AreaLatest[];
};

type MessageCode =
  | "success"
  | "successNeedsSource"
  | "requiredArea"
  | "invalidHours"
  | "submitError";

interface FormMessage {
  type: "success" | "error";
  code: MessageCode;
  detail?: string;
}

function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function formatReportedDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kabul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(date)
    .replace(",", "");
}

function sourceDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

function messageText(message: FormMessage, t: Translation): string {
  switch (message.code) {
    case "success":
      return t.success;
    case "successNeedsSource":
      return t.successNeedsSource;
    case "requiredArea":
      return t.requiredArea;
    case "invalidHours":
      return t.invalidHours;
    case "submitError":
      return t.submitError(message.detail ? ` (${message.detail})` : "");
  }
}

function LatestReportCard({
  report,
  t,
  lang,
}: {
  report: AreaLatest;
  t: Translation;
  lang: Lang;
}) {
  const translatedReason = reasonLabel(report.reason, lang);
  const utilityLabel = report.utility === "power" ? t.power : t.water;
  const accent =
    report.utility === "power"
      ? "bg-amber-100 text-amber-800"
      : "bg-sky-100 text-sky-800";

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-extrabold text-slate-900">{report.area}</h3>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-lg px-2.5 py-1 text-sm font-bold ${accent}`}>
            {utilityLabel}
          </span>
          <span
            className={`rounded-lg px-2.5 py-1 text-sm font-bold ${
              report.status === "out"
                ? "bg-red-100 text-red-700"
                : "bg-emerald-100 text-emerald-700"
            }`}
          >
            {report.status === "out" ? t.out : t.on}
          </span>
        </div>
      </div>

      <div className="space-y-2 text-sm text-slate-700">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-slate-900">
            {report.is_stale
              ? t.unknownNeedsUpdate
              : t.durationUnit(formatHours(report.duration_hours))}
          </span>
          <span className="text-xs text-slate-500">
            {t.reportedLabel}:{" "}
            <span dir="ltr">{formatReportedDate(report.reported_date)}</span>
          </span>
        </div>

        {(report.start_time || report.end_time) && (
          <p dir="ltr" className="text-slate-600">
            {t.timeRange(report.start_time, report.end_time)}
          </p>
        )}

        {translatedReason && <p className="text-slate-600">{translatedReason}</p>}

        <a
          href={report.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1 text-sm font-semibold text-slate-800 underline decoration-slate-400 underline-offset-2 active:bg-slate-200"
        >
          {t.sourceLink}: <span dir="ltr">{sourceDomain(report.source_url)}</span>
        </a>
      </div>
    </article>
  );
}

export default function Home() {
  const [lang, setLang] = useState<Lang>(DEFAULT_LANG);
  const t = DICTIONARIES[lang];

  const [areas, setAreas] = useState<AreaLatest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [area, setArea] = useState("");
  const [utility, setUtility] = useState<Utility>("power");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [hours, setHours] = useState("");
  const [reasonCode, setReasonCode] = useState<ReasonCode>("rationing");
  const [sourceUrl, setSourceUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formMessage, setFormMessage] = useState<FormMessage | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      if (isLang(saved)) setLang(saved);
    } catch {
      // Ignore storage errors (private browsing, etc.)
    }
  }, []);

  useEffect(() => {
    const config = LANGS.find((item) => item.code === lang)!;
    document.documentElement.lang = config.htmlLang;
    document.documentElement.dir = config.dir;
    document.title = t.pageTitle;
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors
    }
  }, [lang, t.pageTitle]);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      if (!res.ok) throw new Error("status request failed");
      const data = (await res.json()) as StatusApiResponse;
      setAreas(Array.isArray(data.areas) ? data.areas : []);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  function updateTimes(start: string, end: string) {
    setStartTime(start);
    setEndTime(end);
    const calculated = computeHours(start, end);
    if (calculated !== null) setHours(String(calculated));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormMessage(null);

    const trimmedArea = area.trim();
    if (!trimmedArea) {
      setFormMessage({ type: "error", code: "requiredArea" });
      return;
    }

    const parsedHours = hours.trim() === "" ? null : Number(hours);
    if (parsedHours !== null && (!Number.isFinite(parsedHours) || parsedHours < 0)) {
      setFormMessage({ type: "error", code: "invalidHours" });
      return;
    }

    const trimmedSource = sourceUrl.trim();
    const today = new Date().toISOString().slice(0, 10);

    setSubmitting(true);
    try {
      const { error } = await supabase.from("outage_reports").insert({
        area: trimmedArea,
        utility,
        status: isActive ? "out" : "on",
        start_time: startTime || null,
        end_time: endTime || null,
        hours: parsedHours,
        reason: REASON_STORAGE[reasonCode],
        is_active: isActive,
        source_url: trimmedSource || null,
        last_verified: today,
      });

      if (error) throw new Error(error.message);

      setFormMessage({
        type: "success",
        code: trimmedSource ? "success" : "successNeedsSource",
      });
      setStartTime("");
      setEndTime("");
      setHours("");
      setReasonCode("rationing");
      setSourceUrl("");
      setIsActive(true);
      await loadStatus();
    } catch (err) {
      setFormMessage({
        type: "error",
        code: "submitError",
        detail: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  }

  const outLabel = utility === "power" ? t.powerOut : t.waterOut;
  const onLabel = utility === "power" ? t.powerOn : t.waterOn;

  return (
    <main className="mx-auto w-full max-w-xl px-4 pb-12 pt-4 sm:px-6 sm:pt-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500">
          {t.languageLabel}
        </span>
        <div className="flex gap-1 rounded-xl bg-slate-200/80 p-1">
          {LANGS.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setLang(item.code)}
              aria-pressed={lang === item.code}
              className={`min-h-9 rounded-lg px-3 text-xs font-bold transition sm:text-sm ${
                lang === item.code
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-700 active:bg-slate-300/70"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <header className="mb-6 flex items-start justify-between gap-3">
        <div>
          <p className="mb-1 text-xs font-semibold tracking-wide text-slate-500">
            {t.brand}
          </p>
          <h1 className="text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
            {t.headerTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.headerSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadStatus()}
          disabled={loading}
          className="min-h-12 shrink-0 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm active:bg-slate-100 disabled:opacity-60"
        >
          {loading ? t.refreshing : t.refresh}
        </button>
      </header>

      <section aria-labelledby="summary-heading" className="mb-8">
        <h2
          id="summary-heading"
          className="mb-3 text-lg font-bold text-slate-900"
        >
          {t.summaryTitle}
        </h2>

        {loading && areas.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
            {t.loading}
          </div>
        ) : loadError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-red-700">
            <p>{t.loadError}</p>
            <button
              type="button"
              onClick={() => void loadStatus()}
              className="mt-3 min-h-12 rounded-xl bg-red-600 px-5 text-sm font-bold text-white"
            >
              {t.retry}
            </button>
          </div>
        ) : areas.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-500">
            {t.emptySummary}
          </div>
        ) : (
          <div className="space-y-3">
            {areas.map((report) => (
              <LatestReportCard
                key={report.area}
                report={report}
                t={t}
                lang={lang}
              />
            ))}
          </div>
        )}
      </section>

      <section
        aria-labelledby="form-heading"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
      >
        <h2
          id="form-heading"
          className="mb-4 text-lg font-bold text-slate-900"
        >
          {t.formTitle}
        </h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="area"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              {t.areaLabel}
            </label>
            <input
              id="area"
              type="text"
              required
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder={t.areaPlaceholder}
              className="min-h-14 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">
              {t.utilityLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: "power", label: t.power },
                  { value: "water", label: t.water },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setUtility(option.value)}
                  aria-pressed={utility === option.value}
                  className={`min-h-14 rounded-xl border text-base font-bold transition ${
                    utility === option.value
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white text-slate-700 active:bg-slate-100"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="start-time"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                {t.startTimeLabel}
              </label>
              <input
                id="start-time"
                type="time"
                dir="ltr"
                value={startTime}
                onChange={(e) => updateTimes(e.target.value, endTime)}
                className="min-h-14 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <div>
              <label
                htmlFor="end-time"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                {t.endTimeLabel}
              </label>
              <input
                id="end-time"
                type="time"
                dir="ltr"
                value={endTime}
                onChange={(e) => updateTimes(startTime, e.target.value)}
                className="min-h-14 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="hours"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                {t.hoursLabel}
              </label>
              <input
                id="hours"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.25"
                dir="ltr"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                placeholder={t.hoursPlaceholder}
                className="min-h-14 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              />
            </div>
            <div>
              <label
                htmlFor="reason"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                {t.reasonLabel}
              </label>
              <select
                id="reason"
                value={REASON_STORAGE[reasonCode]}
                onChange={(e) => {
                  const match = REASON_CODES.find(
                    (code) => REASON_STORAGE[code] === e.target.value,
                  );
                  if (match) setReasonCode(match);
                }}
                className="min-h-14 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              >
                {REASON_CODES.map((code) => (
                  <option key={code} value={REASON_STORAGE[code]}>
                    {t.reasons[code]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="source-url"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              {t.sourceFieldLabel}
            </label>
            <input
              id="source-url"
              type="url"
              dir="ltr"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder={t.sourcePlaceholder}
              className="min-h-14 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">
              {t.statusLabel}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsActive(true)}
                aria-pressed={isActive}
                className={`min-h-14 rounded-xl border px-2 text-sm font-bold transition ${
                  isActive
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-slate-300 bg-white text-slate-700 active:bg-slate-100"
                }`}
              >
                {outLabel}
              </button>
              <button
                type="button"
                onClick={() => setIsActive(false)}
                aria-pressed={!isActive}
                className={`min-h-14 rounded-xl border px-2 text-sm font-bold transition ${
                  !isActive
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "border-slate-300 bg-white text-slate-700 active:bg-slate-100"
                }`}
              >
                {onLabel}
              </button>
            </div>
          </div>

          {formMessage && (
            <p
              role="status"
              className={`rounded-xl px-4 py-3 text-sm font-semibold ${
                formMessage.type === "success"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-700"
              }`}
            >
              {messageText(formMessage, t)}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-14 w-full rounded-xl bg-slate-900 text-base font-bold text-white shadow-sm active:bg-slate-800 disabled:opacity-60"
          >
            {submitting ? t.submitting : t.submit}
          </button>
        </form>
      </section>
    </main>
  );
}
