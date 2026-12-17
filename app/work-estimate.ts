import {
  choiceToEvent,
  rosterShiftModifier,
  workEditorShift,
  type RosterEventDetails,
} from "./roster-domain";
import type { CalendarEventRecord } from "./roster-merge";

type RotationShift = "early" | "night" | "late" | "rd";
type Absence = "AL" | "SL" | "TOIL";
export type LeaveRange = { start: string; end: string };
export type EstimateSettings = LeaveRange & { firstEarly: string };
export type EstimateDay = {
  date: string;
  shift: RosterEventDetails | null;
  source: "Work" | "Estimated" | "Unknown" | "Conflict";
  absence?: Absence;
};

const DAY = 86_400_000;
const BLOCKS = ["early", "night", "late"] as const;
const CYCLE = BLOCKS.length * 8;

// Use whole civil days. Changing time zone or crossing DST must never move a shift.
function dayNumber(key: string) {
  return Date.parse(key + "T00:00:00Z") / DAY;
}

function dayKey(day: number) {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const day = dayNumber(value);
  return Number.isFinite(day) && dayKey(day) === value;
}

export function moveDay(date: string, delta: number) {
  return dayKey(dayNumber(date) + delta);
}

export function readEstimateSettings(value?: Partial<EstimateSettings> | null): EstimateSettings {
  return {
    start: validDay(value?.start) ? value.start : "",
    end: validDay(value?.end) ? value.end : "",
    firstEarly: validDay(value?.firstEarly) ? value.firstEarly : "",
  };
}

function cycleDay(offset: number) {
  return ((offset % CYCLE) + CYCLE) % CYCLE;
}

function rotationAt(offset: number): RotationShift {
  const index = cycleDay(offset);
  return index % 8 >= 6 ? "rd" : BLOCKS[Math.floor(index / 8)];
}

type Observation = { day: number; shift: RotationShift };

// Compare every possible starting day against recent dated evidence. A swap
// can disagree with the model without moving all subsequent rest days.
function inferRotation(observations: readonly Observation[]) {
  const sample = observations.slice(0, 36);
  if (sample.length < 6 || sample.filter(({ shift }) => shift !== "rd").length < 4) return "";
  const latest = sample[0].day;
  const candidates = Array.from({ length: CYCLE }, (_, index) => {
    const start = latest - index;
    const matches = sample.filter(({ day, shift }) => rotationAt(day - start) === shift).length;
    return { start, matches };
  }).sort((a, b) => b.matches - a.matches);
  const [best, second] = candidates;
  if (best.matches === second.matches || best.matches < sample.length * 0.75) return "";
  return dayKey(best.start);
}

function absenceOf(title: string): Absence | undefined {
  const kind = workEditorShift(title);
  if (kind === "al") return "AL";
  if (kind === "sl" || /^sick$/i.test(title.trim())) return "SL";
  if (/^(?:toil(?:\s+\d{4})?|time off in lieu)$/i.test(title.trim())) return "TOIL";
}

function mergeLeave(ranges: LeaveRange[]) {
  const merged: LeaveRange[] = [];
  for (const range of ranges.sort((a, b) => a.start.localeCompare(b.start))) {
    const last = merged.at(-1);
    if (last && dayNumber(range.start) <= dayNumber(last.end) + 1) {
      if (range.end > last.end) last.end = range.end;
    } else {
      merged.push({ start: range.start, end: range.end });
    }
  }
  return merged;
}

function asShift(event: CalendarEventRecord): RosterEventDetails {
  const { title, allDay, startTime, endTime, endsNextDay } = event;
  return { title, allDay, startTime, endTime, endsNextDay: !!endsNextDay };
}

/** A read-only view of Work. Estimates never have event IDs or enter the event store. */
export function buildWorkEstimate(events: readonly CalendarEventRecord[], firstEarly = "") {
  const byDate = new Map<string, CalendarEventRecord[]>();
  const absences: (LeaveRange & { kind: Absence })[] = [];
  const spans: CalendarEventRecord[] = [];
  for (const item of events) {
    if (item.calendar !== "work") continue;
    const end = item.endDate ?? item.date;
    const kind = absenceOf(item.title);
    if (kind) {
      absences.push({ start: item.date, end, kind });
    } else if (workEditorShift(item.title) || /^(wr|rest day)$/i.test(item.title.trim())) {
      if (end !== item.date) spans.push(item);
      else byDate.set(item.date, [...(byDate.get(item.date) ?? []), item]);
    }
  }

  const leaveRanges = mergeLeave(absences.filter((item) => item.kind === "AL"));
  const observations: Observation[] = [];
  for (const [key, items] of byDate) {
    if (items.length !== 1) continue;
    const item = items[0];
    const kind = workEditorShift(item.title);
    // A worked rest day remains a rest day in the underlying cycle.
    const shift = rosterShiftModifier(item.title) === "rdot" ? "rd" : kind || "rd";
    if (shift !== "al" && shift !== "sl") observations.push({ day: dayNumber(key), shift });
  }

  observations.sort((a, b) => b.day - a.day);
  const inferred = inferRotation(observations);
  const anchor = validDay(firstEarly) ? firstEarly : inferred;
  const origin = anchor ? dayNumber(anchor) : null;
  const latest = observations.length ? dayKey(observations[0].day) : "";

  function day(date: string): EstimateDay {
    const absence = absences.find((item) => item.start <= date && item.end >= date)?.kind;
    const records = [
      ...(byDate.get(date) ?? []),
      ...spans.filter((item) => item.date <= date && item.endDate! >= date),
    ];
    // An explicit RDOT on a day still carrying its RD marker is a worked shift.
    const workedRest = records.some((item) => rosterShiftModifier(item.title) === "rdot");
    const shifts = records.map((item) => workEditorShift(item.title) ? asShift(item) : choiceToEvent("rd"))
      .filter((shift) => !workedRest || workEditorShift(shift.title) !== "rd");
    const duty = shifts[0];
    if (duty) {
      if (shifts.some((s) => s.title !== duty.title || s.startTime !== duty.startTime ||
        s.endTime !== duty.endTime || s.endsNextDay !== duty.endsNextDay || s.allDay !== duty.allDay)) {
        return { date, source: "Conflict", shift: null, absence };
      }
      return { date, source: "Work", shift: duty, absence };
    }
    if (origin === null) return { date, source: "Unknown", shift: null, absence };
    const shift = choiceToEvent(rotationAt(dayNumber(date) - origin));
    return { date, source: "Estimated", shift, absence };
  }

  function nearestDuty(edge: string, direction: -1 | 1): EstimateDay | null {
    let key = moveDay(edge, direction);
    while (validDay(key)) {
      // Jump over contiguous leave instead of assuming an RD is a return to work.
      const absence = absences.find((item) => item.start <= key && item.end >= key);
      if (absence) {
        key = moveDay(direction < 0 ? absence.start : absence.end, direction);
        continue;
      }
      const candidate = day(key);
      if (!candidate.shift || workEditorShift(candidate.shift.title) !== "rd") return candidate;
      // Long multi-day RD entries need only be checked at intervening Work entries.
      const rest = spans.find((item) => item.date <= key && item.endDate! >= key);
      if (rest) {
        let limit = direction < 0 ? rest.date : rest.endDate!;
        for (const entry of [...byDate.keys(), ...spans.map((item) => direction < 0 ? item.endDate! : item.date)]) {
          if (direction < 0 ? entry >= limit && entry < key : entry <= limit && entry > key) {
            limit = moveDay(entry, -direction);
          }
        }
        key = limit;
      }
      key = moveDay(key, direction);
    }
    return null;
  }

  function aroundLeave({ start, end }: LeaveRange) {
    if (!validDay(start) || !validDay(end) || end < start) return null;
    const before = nearestDuty(start, -1);
    const after = nearestDuty(end, 1);
    const days = dayNumber(end) - dayNumber(start) + 1;
    // Count the shifts the preview covers, without claiming a leave balance.
    let workDays: number | null = days <= 366 ? 0 : null;
    if (workDays !== null) {
      for (let offset = 0; offset < days; offset++) {
        const { shift } = day(moveDay(start, offset));
        if (!shift) {
          workDays = null;
          break;
        }
        if (workEditorShift(shift.title) !== "rd") workDays++;
      }
    }
    return {
      before,
      after,
      days,
      workDays,
      endsOnLeave: !!before?.shift?.endsNextDay && moveDay(before.date, 1) === start,
    };
  }

  return { inferred, anchor, latest, leaveRanges, day, aroundLeave };
}
