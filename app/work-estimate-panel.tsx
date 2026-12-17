"use client";

import { useMemo, useState, type KeyboardEvent } from "react";
import { mobileEventCode, rosterShiftTone } from "./roster-domain";
import type { CalendarEventRecord } from "./roster-merge";
import { ShiftLabel } from "./shift-label";
import {
  buildWorkEstimate, moveDay, readEstimateSettings, validDay,
  type EstimateDay, type EstimateSettings, type LeaveRange,
} from "./work-estimate";

const ESTIMATE_KEY = "daymark-estimate-v1";
const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const finishDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function dateText(key: string, weekday = false) {
  return (weekday ? fullDate : shortDate).format(new Date(key + "T00:00:00Z"));
}

function shiftName(day: EstimateDay) {
  if (!day.shift) return day.source === "Conflict" ? "Check Work" : "Shift unknown";
  return day.shift.title === "RD" ? "Rest day" : day.shift.title;
}

function shiftHours({ shift, date }: EstimateDay) {
  if (!shift || shift.allDay) return "";
  const end = shift.endsNextDay ? " on " + finishDate.format(new Date(moveDay(date, 1))) : "";
  return shift.startTime + "–" + shift.endTime + end;
}

function tone(day: EstimateDay) {
  return day.shift ? " shift-event shift-" + rosterShiftTone(day.shift.title) : "";
}

function loadSettings() {
  if (typeof window === "undefined") return readEstimateSettings();
  try {
    return readEstimateSettings(JSON.parse(window.localStorage.getItem(ESTIMATE_KEY) ?? "{}"));
  } catch {
    return readEstimateSettings();
  }
}

export function useEstimatePlanner(
  events: readonly CalendarEventRecord[] | null,
  selected: string,
  navigate: (date: string) => void,
) {
  const [settings, setSettings] = useState(loadSettings);
  const [canSave, setCanSave] = useState(true);
  // null = inspecting a day, empty = picking the start, date = picking the end.
  const [picking, setPicking] = useState<string | null>(null);
  const [showSaved, setShowSaved] = useState(true);
  const model = useMemo(() => buildWorkEstimate(events ?? [], settings.firstEarly), [events, settings.firstEarly]);
  const saved = model.leaveRanges.find((range) => range.start <= selected && selected <= range.end);
  const range = picking !== null
    ? { start: picking, end: "" }
    : showSaved && saved && !settings.start && !settings.end ? saved : settings;

  function update(change: Partial<EstimateSettings>) {
    const next = { ...settings, ...change };
    setSettings(next);
    try {
      window.localStorage.setItem(ESTIMATE_KEY, JSON.stringify(next));
      setCanSave(true);
    } catch {
      setCanSave(false);
    }
  }

  function plan(dates: LeaveRange) {
    setPicking(null);
    setShowSaved(false);
    update({ start: dates.start, end: dates.end });
    if (dates.start && dates.end >= dates.start) {
      requestAnimationFrame(() => document.querySelector(".estimate-outcome")?.scrollIntoView({ block: "nearest" }));
    }
  }

  function jumpTo(date: string) {
    navigate(date);
    requestAnimationFrame(() => document.querySelector(".month-swipe-viewport")?.scrollIntoView({ block: "nearest" }));
  }

  function selectDay(key: string) {
    if (picking === "") setPicking(key);
    else if (picking) {
      plan(key < picking ? { start: key, end: picking } : { start: picking, end: key });
    } else if (!settings.start && !settings.end) {
      setShowSaved(true);
    }
    navigate(key);
  }

  function editDate(field: "start" | "end", key: string) {
    if (key && !validDay(key)) return;
    const next = { ...range, [field]: key };
    if (field === "start" && next.end < key) next.end = "";
    plan(next);
    if (key) navigate(key);
  }

  return { model, range, picking, setPicking, selectDay, editDate, plan, update, settings, navigate, jumpTo, selected, canSave };
}

type Planner = ReturnType<typeof useEstimatePlanner>;

export function EstimateCell({ planner, date, current, today, outside, onKeyDown }: {
  planner: Planner;
  date: string;
  current: boolean;
  today: boolean;
  outside: boolean;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  const { model, range, selected, picking, selectDay } = planner;
  const day = model.day(date);
  const inside = !!range.start && date >= range.start && date <= (range.end || range.start);
  const annualLeave = inside || day.absence === "AL";
  const marker = annualLeave ? (day.shift ? mobileEventCode(day.shift.title) : "?") : day.absence;
  const active = selected === date;
  const classes = [
    "day-cell estimate-day" + tone(day),
    day.source === "Estimated" && "is-projection",
    outside && "outside", today && "today", active && "selected",
    marker && "has-leave", annualLeave && "annual-leave", inside && "in-preview",
    inside && (date === range.start || date === range.end) && "leave-edge",
  ].filter(Boolean).join(" ");
  const label = [dateText(date, true), inside ? "Annual leave preview" : day.absence,
    day.source, shiftName(day), shiftHours(day), picking !== null && (picking ? "Pick last day" : "Pick first day"),
  ].filter(Boolean).join(", ");
  return (
    <div className={classes} role="gridcell" aria-selected={active}>
      <button
        type="button" className="day-hit" data-date={date} aria-label={label} title={label}
        onClick={() => selectDay(date)} onKeyDown={onKeyDown} tabIndex={current && active ? 0 : -1}
      >
        <span className="day-number">{Number(date.slice(-2))}</span>
        {marker && <span className={"estimate-marker" + (marker.length > 2 ? " is-long" : "")}>{marker}</span>}
        <span className="cell-events" aria-hidden="true">
          <span className="event-chip shift-event">
            {annualLeave ? <span className="estimate-al">AL</span> : <ShiftLabel title={day.shift?.title} />}
            {day.shift && !day.shift.allDay && (
              <span className="estimate-clock">{day.shift.startTime}–{day.shift.endTime}{day.shift.endsNextDay && "+"}</span>
            )}
          </span>
        </span>
      </button>
    </div>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M7 3v4m10-4v4M3 10h18m-13 5h.1m4 0h.1m4 0h.1" />
    </svg>
  );
}

export function EstimateLegend({ planner, current }: { planner: Planner; current: boolean }) {
  const { picking, setPicking } = planner;
  return (
    <div className="shift-legend estimate-legend">
      {picking !== null ? (
        <span role="status">{picking ? "Pick the last day of leave" : "Pick the first day of leave"}</span>
      ) : (
        <div className="estimate-key">
          <span><i />Work</span>
          <span><i className="dashed" />Estimated</span>
          <span><i className="leave" />Leave</span>
        </div>
      )}
      <button
        type="button" className="estimate-action" tabIndex={current ? 0 : -1}
        onClick={(event) => {
          if (picking === null) event.currentTarget.closest(".month-card")?.scrollIntoView({ block: "nearest" });
          setPicking(picking === null ? "" : null);
        }}
      >
        {picking === null && <CalendarIcon />}
        {picking === null ? "Pick dates" : "Cancel"}
      </button>
    </div>
  );
}

function DateField({ label, value, change }: {
  label: string; value: string; change: (key: string) => void;
}) {
  return (
    <label className="estimate-field">
      <span>{label}</span>
      <span className="estimate-input">
        <span aria-hidden="true">{value ? dateText(value) : "Choose date"}</span>
        <CalendarIcon />
        <input
          type="date" value={value} min="1000-01-01" max="9999-12-31" aria-label={label}
          onChange={(event) => change(event.currentTarget.value)}
        />
      </span>
    </label>
  );
}

function ShiftResult({ title, day, navigate }: {
  title: string; day: EstimateDay | null; navigate: Planner["navigate"];
}) {
  return (
    <div className="estimate-result">
      <h3>{title}</h3>
      {!day?.shift ? (
        <p>{day?.source === "Conflict" ? "Multiple shifts in Work" : "Shift unknown"}{day && " · " + dateText(day.date)}</p>
      ) : (
        <button type="button" className={"estimate-duty" + tone(day)} onClick={() => navigate(day.date)}>
          <span className="estimate-duty-heading"><strong>{shiftName(day)}</strong><small>{day.source}</small></span>
          <span>{dateText(day.date, true)}</span>
          <span>{shiftHours(day) || "Time not set"}</span>
        </button>
      )}
    </div>
  );
}

export function WorkEstimatePanel({ planner }: { planner: Planner }) {
  const { model, range, picking, editDate, plan, update, settings, selected, navigate, jumpTo, canSave } = planner;
  const { start, end } = range;
  const day = model.day(selected);
  const preview = useMemo(() => model.aroundLeave({ start, end }), [model, start, end]);
  const next = model.latest && model.anchor ? moveDay(model.latest, 1) : "";
  const savedIndex = model.leaveRanges.findIndex((entry) => entry.start === start && entry.end === end);
  const isLeave = start && start <= selected && selected <= (end || start);
  return (
    <aside className="estimate-panel" aria-label="Work Estimate planner">
      <div className={"estimate-selected" + tone(day)} aria-live="polite">
        <div>
          <strong>{dateText(selected, true)}</strong>
          <span>{day.source}</span>
        </div>
        <p>
          {isLeave || day.absence === "AL" ? "Annual leave · " : day.absence ? day.absence + " · " : ""}
          {shiftName(day)}{shiftHours(day) && " · " + shiftHours(day)}
        </p>
      </div>
      <section className="estimate-plan" aria-label="Annual leave">
        <div className="estimate-heading">
          <h2>Annual leave</h2>
          {(start || end) && picking === null && (
            <button type="button" onClick={() => plan({ start: "", end: "" })}>Clear preview</button>
          )}
        </div>
        {model.leaveRanges.length > 0 && (
          <select
            className="estimate-saved" aria-label="Annual leave from Work" value={savedIndex}
            onChange={(event) => {
              const saved = model.leaveRanges[Number(event.currentTarget.value)];
              if (saved) {
                plan(saved);
                navigate(saved.start);
              } else plan({ start: "", end: "" });
            }}
          >
            <option value={-1}>Use leave from Work</option>
            {model.leaveRanges.map((entry, index) => (
              <option key={entry.start} value={index}>
                {dateText(entry.start)}{entry.start !== entry.end && " – " + dateText(entry.end)}
              </option>
            ))}
          </select>
        )}
        <div className="estimate-fields">
          <DateField label="First day of leave" value={start} change={(key) => editDate("start", key)} />
          <DateField label="Last day of leave" value={end} change={(key) => editDate("end", key)} />
        </div>
        <div aria-live="polite">
          {preview ? (
            <div className="estimate-outcome">
              <p className="estimate-caption">
                {preview.days} calendar {preview.days === 1 ? "day" : "days"}
                {preview.workDays !== null && (
                  <> · {preview.workDays} {preview.workDays === 1 ? "shift" : "shifts"} · {preview.days - preview.workDays} rest {preview.days - preview.workDays === 1 ? "day" : "days"}</>
                )}
              </p>
              <div className="estimate-results">
                <ShiftResult title="Last shift before leave" day={preview.before} navigate={jumpTo} />
                <ShiftResult title="First shift back" day={preview.after} navigate={jumpTo} />
              </div>
              {preview.endsOnLeave && <p className="estimate-warning">Your last shift ends on the first day of leave.</p>}
            </div>
          ) : (
            <p className="estimate-caption">
              {start && end && end < start ? "The last day must be on or after the first day."
                : picking !== null ? (picking ? "Pick the last date. Tap the same date for one day." : "Tap the first date on the calendar.")
                : start ? "Choose the last day, including it in your leave."
                : end ? "Choose the first day of your leave."
                : "Pick dates on the calendar or enter them here to see your last shift before leave and your first shift back."}
            </p>
          )}
        </div>
        <p className="estimate-private">
          {canSave ? "Preview only · Dates stay on this device." : "This preview lasts until you reload the page."}
        </p>
      </section>
      {next && validDay(next) && (
        <button className="forecast-link" type="button" onClick={() => jumpTo(next)}>
          <span>Forecast from <strong>{dateText(next)}</strong></span><span aria-hidden="true">→</span>
        </button>
      )}
      <details className="estimate-cycle" open={!model.anchor || undefined}>
        <summary>{settings.firstEarly ? "Custom rotation" : model.anchor ? "Automatic rotation" : "Set your rotation"}</summary>
        <p>6 Early, 2 rest, 6 Night, 2 rest, 6 Late, 2 rest. Leave keeps the cycle running.</p>
        <p>{model.inferred
          ? "Work suggests an Early block starting " + dateText(model.inferred) + "."
          : "No clear cycle in Work. Choose the first day of a six-day Early block."}</p>
        <DateField label="First Early shift" value={settings.firstEarly || model.inferred}
          change={(key) => { if (!key || validDay(key)) update({ firstEarly: key }); }} />
        {settings.firstEarly && <button type="button" onClick={() => update({ firstEarly: "" })}>Use automatic rotation</button>}
      </details>
      <p className="estimate-footnote">Check IVU for confirmed duties. Estimates exclude future swaps and overtime.</p>
    </aside>
  );
}
