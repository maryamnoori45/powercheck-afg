"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  computeHours,
  type AreaStatus,
  type Utility,
  type UtilityStatus,
} from "@/lib/outages";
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

type MessageCode = "success" | "requiredArea" | "invalidHours" | "submitError";
interface FormMessage {
  type: "success" | "error";
  code: MessageCode;
  detail?: string;
}

function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function UtilityRow({
  label,
  status,
  accent,
  t,
  lang,
}: {
  label: string;
  status: UtilityStatus | null;
  accent: string;
  t: Translation;
  lang: Lang;
}) {
  if (!status) return null;
  const translatedReason = reasonLabel(status.reason, lang);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-lg px-2.5 py-1 text-sm font-bold ${accent}`}>
          {label}
        </span>
        <span
          className={`rounded-lg px-2.5 py-1 text-sm font-bold ${
            status.active
              ? "bg-red-100 text-red-700"
              : "bg-emerald-100 text-emerald-700"
          }`}
        >
          {status.active ? t.out : t.on}
        </span>
        <span dir="ltr" className="text-sm text-slate-700">
          {status.start_time || status.end_time
            ? t.timeRange(status.start_time, status.end_time)
            : t.noTime}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        {translatedReason && (
          <span className="rounded-md bg-slate-100 px-2 py-1">
            {translatedReason}
          </span>
        )}
        <span>{t.hoursUnit(formatHours(status.hours))}</span>
      </div>
    </div>
  );
}

function messageText(message: FormMessage, t: Translation): string {
  switch (message.code) {
    case "success":
      return t.success;
    case "requiredArea":
      return t.requiredArea;
    case "invalidHours":
      return t.invalidHours;
    case "submitError":
      return t.submitError(message.detail ? ` (${message.detail})` : "");
  }
}

export default function Home() {
  const [lang, setLang] = useState<Lang>(DEFAULT_LANG);
  const t = DICTIONARIES[lang];

  const [areas, setAreas] = useState<AreaStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [area, setArea] = useState("");
  const [utility, setUtility] = useState<Utility>("power");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [hours, setHours] = useState("");
  const [reasonCode, setReasonCode] = useState<ReasonCode>("rationing");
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
      const data = (await res.json()) as { areas?: AreaStatus[] };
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

    setSubmitting(true);
    try {
      const { error } = await supabase.from("outage_reports").insert({
        area: trimmedArea,
        utility,
        start_time: startTime || null,
        end_time: endTime || null,
        hours: parsedHours,
        reason: REASON_STORAGE[reasonCode],
        is_active: isActive,
      });

      if (error) throw new Error(error.message);

      setFormMessage({ type: "success", code: "success" });
      setStartTime("");
      setEndTime("");
      setHours("");
      setReasonCode("rationing");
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
            {areas.map((item) => {
              const todayHours =
                (item.power?.hours ?? 0) + (item.water?.hours ?? 0);
              return (
                <article
                  key={item.area}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">
                      {item.area}
                    </h3>
                    <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      {t.todayHours(formatHours(todayHours))}
                    </span>
                  </div>
                  <div className="space-y-3">
                    <UtilityRow
                      label={t.power}
                      status={item.power}
                      accent="bg-amber-100 text-amber-800"
                      t={t}
                      lang={lang}
                    />
                    <UtilityRow
                      label={t.water}
                      status={item.water}
                      accent="bg-sky-100 text-sky-800"
                      t={t}
                      lang={lang}
                    />
                  </div>
                </article>
              );
            })}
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
