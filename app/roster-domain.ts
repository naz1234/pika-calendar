export type RosterChoice =
  | "rd"
  | "al"
  | "sl"
  | "early"
  | "late"
  | "night"
  | "early-ex-start"
  | "early-ex-finish"
  | "late-ex-start"
  | "late-ex-finish"
  | "night-ex-start"
  | "night-ex-finish"
  | "early-rdot"
  | "late-rdot"
  | "night-rdot";

export type RosterChoiceOption = {
  value: RosterChoice;
  label: string;
};

export type RosterEventDetails = {
  title: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  endsNextDay: boolean;
};

export type RosterInference = {
  choice: RosterChoice | "";
  warning: string;
};

export type RosterInferenceInput = {
  rawCode: string;
  times?: string | readonly string[];
  barKind?: string | null;
};

export type RosterShiftTone = "early" | "late" | "night" | "rest";

export type WorkEditorShift = "early" | "late" | "night" | "rd" | "al" | "sl";
export type WorkEditorModifier = "regular" | "extension" | "rdot";
export type WorkEditorExtensionSide = "start" | "finish";

export type RosterShiftRunEvent = {
  calendar: string;
  title: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  endsNextDay?: boolean;
};

export type RosterShiftRunPosition = {
  continuesPrevious: boolean;
  continuesNext: boolean;
};

export const ROSTER_CHOICE_OPTIONS: readonly RosterChoiceOption[] = [
  { value: "rd", label: "RD" },
  { value: "al", label: "AL" },
  { value: "sl", label: "SL" },
  { value: "early", label: "Early" },
  { value: "early-ex-start", label: "Early (EX) - starts 03:00" },
  { value: "early-ex-finish", label: "Early (EX) - ends 19:00" },
  { value: "early-rdot", label: "Early RDOT" },
  { value: "late", label: "Late" },
  { value: "late-ex-start", label: "Late (EX) - starts 11:00" },
  { value: "late-ex-finish", label: "Late (EX) - ends 03:00 next day" },
  { value: "late-rdot", label: "Late RDOT" },
  { value: "night", label: "Night" },
  { value: "night-ex-start", label: "Night (EX) - starts 19:00" },
  { value: "night-ex-finish", label: "Night (EX) - ends 11:00 next day" },
  { value: "night-rdot", label: "Night RDOT" },
] as const;

export const WORK_EDITOR_SHIFT_OPTIONS: readonly { value: WorkEditorShift; label: string }[] = [
  { value: "early", label: "Early" },
  { value: "late", label: "Late" },
  { value: "night", label: "Night" },
  { value: "rd", label: "RD" },
  { value: "al", label: "AL" },
  { value: "sl", label: "SL" },
] as const;

export const WORK_EDITOR_MODIFIER_OPTIONS: readonly { value: WorkEditorModifier; label: string }[] = [
  { value: "regular", label: "Regular" },
  { value: "extension", label: "Extension" },
  { value: "rdot", label: "RDOT" },
] as const;

const CHOICE_DETAILS: Readonly<Record<RosterChoice, RosterEventDetails>> = {
  rd: {
    title: "RD",
    allDay: true,
    startTime: "",
    endTime: "",
    endsNextDay: false,
  },
  al: {
    title: "AL",
    allDay: true,
    startTime: "",
    endTime: "",
    endsNextDay: false,
  },
  sl: {
    title: "SL",
    allDay: true,
    startTime: "",
    endTime: "",
    endsNextDay: false,
  },
  early: {
    title: "Early",
    allDay: false,
    startTime: "07:00",
    endTime: "15:30",
    endsNextDay: false,
  },
  late: {
    title: "Late",
    allDay: false,
    startTime: "15:00",
    endTime: "23:30",
    endsNextDay: false,
  },
  night: {
    title: "Night",
    allDay: false,
    startTime: "23:00",
    endTime: "07:30",
    endsNextDay: true,
  },
  "early-ex-start": {
    title: "Early (EX)",
    allDay: false,
    startTime: "03:00",
    endTime: "15:30",
    endsNextDay: false,
  },
  "early-ex-finish": {
    title: "Early (EX)",
    allDay: false,
    startTime: "07:00",
    endTime: "19:00",
    endsNextDay: false,
  },
  "late-ex-start": {
    title: "Late (EX)",
    allDay: false,
    startTime: "11:00",
    endTime: "23:30",
    endsNextDay: false,
  },
  "late-ex-finish": {
    title: "Late (EX)",
    allDay: false,
    startTime: "15:00",
    endTime: "03:00",
    endsNextDay: true,
  },
  "night-ex-start": {
    title: "Night (EX)",
    allDay: false,
    startTime: "19:00",
    endTime: "07:00",
    endsNextDay: true,
  },
  "night-ex-finish": {
    title: "Night (EX)",
    allDay: false,
    startTime: "23:00",
    endTime: "11:00",
    endsNextDay: true,
  },
  "early-rdot": {
    title: "Early RDOT",
    allDay: false,
    startTime: "07:00",
    endTime: "15:30",
    endsNextDay: false,
  },
  "late-rdot": {
    title: "Late RDOT",
    allDay: false,
    startTime: "15:00",
    endTime: "23:30",
    endsNextDay: false,
  },
  "night-rdot": {
    title: "Night RDOT",
    allDay: false,
    startTime: "23:00",
    endTime: "07:30",
    endsNextDay: true,
  },
};

const CHECKMARKS = /[\u221a\u2713\u2714\u2611]\ufe0f?/gu;
const OCR_SEPARATORS = /[\s\-\u2010-\u2015\u2212_./\\|:;,]+/gu;

/**
 * Converts the short code at the top of a roster cell to a stable form.
 * Unknown codes are still returned in a compact uppercase form so callers can
 * show the OCR result during manual review.
 */
export function normalizeRosterCode(rawCode: string): string {
  const compact = String(rawCode ?? "")
    .normalize("NFKC")
    .toUpperCase()
    .replace(CHECKMARKS, "")
    .replace(OCR_SEPARATORS, "")
    .replace(/[^A-Z0-9]/gu, "");

  const standard = compact.match(/([ELN])3[D0O][C0O]/u);
  if (standard) return `${standard[1]}3-DC`;

  const ivuExtension = compact.match(/^([LN])X[D0O][C0O]$/u);
  if (ivuExtension) return `${ivuExtension[1]}X-DC`;

  // A small checkmark followed by L3-DC can be read as 7130C: the checkmark
  // becomes 7, L becomes 1, and D becomes 0. Keep this correction narrow so
  // unrelated or ambiguous roster codes still require manual review.
  if (/^[7V]?[1I]3[D0O][C0O]$/u.test(compact)) return "L3-DC";

  const extension = compact.match(/([ELN])EX/u);
  if (extension) return `${extension[1]} EX`;

  const restDayOvertime = compact.match(/([ELN])RD/u);
  if (restDayOvertime) return `${restDayOvertime[1]} RD`;

  if (/(?:^|[^A-Z])WR(?:$|[^A-Z])/u.test(compact) || compact === "WR") return "WR";
  if (compact === "RD") return "RD";

  return compact;
}

/** Returns the visual group for canonical roster titles without styling unrelated events. */
export function rosterShiftTone(title: string): RosterShiftTone | "" {
  const normalized = String(title ?? "").trim().toLowerCase().replace(/\s+/gu, " ");
  if (normalized === "rd") return "rest";

  const shift = normalized.match(/^(early|late|night)(?: \(ex\)| rdot)?$/u);
  return (shift?.[1] as RosterShiftTone | undefined) ?? "";
}

/** Each roster entry belongs to its starting month. Extensions and RDOT
 * use their base shift, just like the corresponding calendar tiles. */
export function monthlyRosterMix(
  events: readonly { calendar: string; title: string; date: string }[],
  month: string,
): Record<RosterShiftTone, number> {
  const counts = { early: 0, late: 0, night: 0, rest: 0 };
  for (const event of events) {
    if (event.calendar !== "work" || !event.date.startsWith(month + "-")) continue;
    const tone = rosterShiftTone(event.title);
    if (tone) counts[tone]++;
  }
  return counts;
}

/** Identifies overtime roster entries so the month view can distinguish them from regular shifts. */
export function rosterShiftModifier(title: string): "extension" | "rdot" | "" {
  const normalized = String(title ?? "").trim().toLowerCase().replace(/\s+/gu, " ");
  if (/^(?:early|late|night) \(ex\)$/u.test(normalized)) return "extension";
  if (/^(?:early|late|night) rdot$/u.test(normalized)) return "rdot";
  return "";
}

/** Maps an existing Work title to the compact editor's base-shift dropdown. */
export function workEditorShift(title: string): WorkEditorShift | "" {
  const normalized = String(title ?? "").trim().toLowerCase().replace(/\s+/gu, " ");
  if (/^early(?: \(ex\)| rdot)?$/u.test(normalized)) return "early";
  if (/^late(?: \(ex\)| rdot)?$/u.test(normalized)) return "late";
  if (/^night(?: \(ex\)| rdot)?$/u.test(normalized)) return "night";
  if (normalized === "rd") return "rd";
  if (normalized === "al" || normalized === "annual leave") return "al";
  if (normalized === "sl" || normalized === "sick leave") return "sl";
  return "";
}

export function workEditorModifier(title: string): WorkEditorModifier {
  return rosterShiftModifier(title) || "regular";
}

export function workEditorExtensionSide(
  event: Pick<RosterShiftRunEvent, "title" | "startTime">,
): WorkEditorExtensionSide {
  const shift = workEditorShift(event.title);
  if (workEditorModifier(event.title) !== "extension" || !["early", "late", "night"].includes(shift)) {
    return "finish";
  }
  return event.startTime === choiceToEvent(shift as RosterChoice).startTime ? "finish" : "start";
}

/** Converts the compact Work editor choices into canonical title and automatic hours. */
export function workEditorShiftDetails(
  shift: WorkEditorShift,
  modifier: WorkEditorModifier,
  extensionSide: WorkEditorExtensionSide = "finish",
): RosterEventDetails {
  if (shift === "al" || shift === "sl") {
    return {
      title: shift.toUpperCase(),
      allDay: true,
      startTime: "",
      endTime: "",
      endsNextDay: false,
    };
  }
  if (shift === "rd") return choiceToEvent("rd");

  const choice = modifier === "extension"
    ? `${shift}-ex-${extensionSide}`
    : modifier === "rdot"
      ? `${shift}-rdot`
      : shift;
  return choiceToEvent(choice as RosterChoice);
}

/** Returns a compact, readable label for an event in narrow month cells. */
export function mobileEventCode(title: string): string {
  const tone = rosterShiftTone(title);
  const modifier = rosterShiftModifier(title);
  if (tone === "rest") return "RD";
  if (tone === "early") return modifier === "extension" ? "E–EXT" : modifier === "rdot" ? "E–RDOT" : "ES";
  if (tone === "late") return modifier === "extension" ? "L–EXT" : modifier === "rdot" ? "L–RDOT" : "LS";
  if (tone === "night") return modifier === "extension" ? "N–EXT" : modifier === "rdot" ? "N–RDOT" : "NS";

  const normalized = String(title ?? "").normalize("NFKC").trim();
  if (/^(?:annual leave|al)$/iu.test(normalized)) return "AL";

  const words = normalized.match(/[\p{L}\p{N}]+/gu) ?? [];
  const [firstWord = "", secondWord = ""] = words;
  if (secondWord) {
    return `${Array.from(firstWord)[0]}${Array.from(secondWord)[0]}`.toUpperCase();
  }

  return Array.from(firstWord || "EV").slice(0, 2).join("").toUpperCase();
}

/** Creates an exact visual-run key while keeping EX/RDOT and different hours separate. */
export function rosterShiftRunKey(event: RosterShiftRunEvent | undefined): string {
  if (!event || event.calendar !== "work" || !rosterShiftTone(event.title)) return "";
  const title = event.title.trim().toLowerCase().replace(/\s+/gu, " ");
  return [
    title,
    event.allDay ? "all-day" : "timed",
    event.startTime,
    event.endTime,
    event.endsNextDay ? "next-day" : "same-day",
  ].join("|");
}

/** Determines whether one event slot joins its neighbours inside the same calendar week. */
export function rosterShiftRunPosition(
  current: RosterShiftRunEvent,
  previous: RosterShiftRunEvent | undefined,
  next: RosterShiftRunEvent | undefined,
  columnIndex: number,
): RosterShiftRunPosition {
  const key = rosterShiftRunKey(current);
  return {
    continuesPrevious: Boolean(key && columnIndex > 0 && rosterShiftRunKey(previous) === key),
    continuesNext: Boolean(key && columnIndex < 6 && rosterShiftRunKey(next) === key),
  };
}

/** Extracts 24-hour clock values from noisy OCR text, including O/0 swaps. */
export function extractRosterTimes(rawText: string): string[] {
  const normalized = String(rawText ?? "")
    .normalize("NFKC")
    .toUpperCase()
    .replace(/O/gu, "0")
    .replace(/[\uff1a\ufe55]/gu, ":");
  const times: string[] = [];
  const timePattern = /(?:^|[^0-9])(?:(0?[0-9]|1[0-9]|2[0-3])\s*[:.;]\s*([0-5][0-9])|((?:[01][0-9]|2[0-3])([0-5][0-9])))(?![0-9])/gu;

  for (const match of normalized.matchAll(timePattern)) {
    const hour = match[1] ?? match[3]?.slice(0, 2);
    const minute = match[2] ?? match[4];
    if (hour !== undefined && minute !== undefined) {
      times.push(`${String(Number(hour)).padStart(2, "0")}:${minute}`);
    }
  }

  return times;
}

function normalizedInputTimes(rawCode: string, times: string | readonly string[] | undefined) {
  const values = typeof times === "string" ? [times] : [...(times ?? [])];
  return new Set([
    ...extractRosterTimes(rawCode),
    ...values.flatMap((value) => extractRosterTimes(value)),
  ]);
}

function inferExtension(
  shift: "early" | "late" | "night",
  times: ReadonlySet<string>,
): RosterInference {
  const markers = {
    early: { start: "03:00", finish: "19:00" },
    late: { start: "11:00", finish: "03:00" },
    night: { start: "19:00", finish: "11:00" },
  } as const;
  const marker = markers[shift];
  const hasStartExtension = times.has(marker.start);
  const hasFinishExtension = times.has(marker.finish);

  if (hasStartExtension !== hasFinishExtension) {
    return {
      choice: `${shift}-ex-${hasStartExtension ? "start" : "finish"}` as RosterChoice,
      warning: "",
    };
  }

  const values = [...times];
  if (values.length >= 2) {
    const expected = {
      early: {
        start: [["03:00", "15:30"]],
        finish: [["07:00", "19:00"]],
      },
      late: {
        start: [["11:00", "23:30"]],
        finish: [["15:00", "03:00"]],
      },
      night: {
        start: [["19:00", "07:00"], ["19:00", "07:30"]],
        finish: [["23:00", "11:00"]],
      },
    } as const;
    const distance = (left: string, right: string) => {
      const leftDigits = left.replace(/\D/gu, "");
      const rightDigits = right.replace(/\D/gu, "");
      return [...leftDigits].reduce(
        (total, character, index) => total + (character === rightDigits[index] ? 0 : 1),
        Math.abs(leftDigits.length - rightDigits.length),
      );
    };
    const score = (pairs: readonly (readonly [string, string])[]) => Math.min(
      ...pairs.map(([start, finish]) => distance(values[0], start) + distance(values[1], finish)),
    );
    const startScore = score(expected[shift].start);
    const finishScore = score(expected[shift].finish);
    if (Math.min(startScore, finishScore) <= 3 && Math.abs(startScore - finishScore) >= 2) {
      return {
        choice: `${shift}-ex-${startScore < finishScore ? "start" : "finish"}` as RosterChoice,
        warning: "",
      };
    }
  }

  const label = `${shift[0].toUpperCase()}${shift.slice(1)} (EX)`;
  return {
    choice: "",
    warning: `Could not tell whether ${label} extends the start or finish. Choose an extension option.`,
  };
}

export function inferRosterChoice({
  rawCode,
  times,
  barKind,
}: RosterInferenceInput): RosterInference {
  if (String(barKind ?? "").trim().toLowerCase().includes("green")) {
    return { choice: "rd", warning: "" };
  }

  const code = normalizeRosterCode(rawCode);
  const extractedTimes = normalizedInputTimes(rawCode, times);
  if (code === "WR" || code === "RD") return { choice: "rd", warning: "" };
  if (code === "AL") return { choice: "al", warning: "" };
  if (code === "SL") return { choice: "sl", warning: "" };
  if (code === "E3-DC") return { choice: "early", warning: "" };
  if (code === "L3-DC") return { choice: "late", warning: "" };
  if (code === "N3-DC") {
    // IVU.plan can retain the base N3-DC code when the actual duty is an
    // extended Night. In that case, the displayed hours are authoritative.
    if (
      extractedTimes.has("19:00") &&
      (extractedTimes.has("07:00") || extractedTimes.has("07:30"))
    ) {
      return { choice: "night-ex-start", warning: "" };
    }
    if (extractedTimes.has("23:00") && extractedTimes.has("11:00")) {
      return { choice: "night-ex-finish", warning: "" };
    }
    return { choice: "night", warning: "" };
  }
  if (code === "E RD") return { choice: "early-rdot", warning: "" };
  if (code === "L RD") return { choice: "late-rdot", warning: "" };
  if (code === "N RD") return { choice: "night-rdot", warning: "" };

  if (code === "E EX") return inferExtension("early", extractedTimes);
  if (code === "L EX" || code === "LX-DC") return inferExtension("late", extractedTimes);
  if (code === "N EX" || code === "NX-DC") return inferExtension("night", extractedTimes);

  return {
    choice: "",
    warning: "Could not recognize this roster code. Choose a shift manually.",
  };
}

export function choiceToEvent(choice: RosterChoice): RosterEventDetails {
  return { ...CHOICE_DETAILS[choice] };
}

function assertWholeNumber(value: number, name: string) {
  if (!Number.isInteger(value)) throw new RangeError(`${name} must be a whole number.`);
}

export function makeMonthKey(year: number, month: number): string {
  assertWholeNumber(year, "Year");
  assertWholeNumber(month, "Month");
  if (year < 1000 || year > 9999) throw new RangeError("Year must have four digits.");
  if (month < 1 || month > 12) throw new RangeError("Month must be between 1 and 12.");
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function parseMonthKey(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/u.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (year < 1000 || month < 1 || month > 12) return null;
  return { year, month };
}

function numberOfDays(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function makeDateKey(year: number, month: number, day: number): string {
  const monthValue = makeMonthKey(year, month);
  assertWholeNumber(day, "Day");
  if (day < 1 || day > numberOfDays(year, month)) {
    throw new RangeError("Day is outside the selected month.");
  }
  return `${monthValue}-${String(day).padStart(2, "0")}`;
}

export function dateKeyFromMonthKey(value: string, day: number): string {
  const parsed = parseMonthKey(value);
  if (!parsed) throw new RangeError("Month key must use YYYY-MM format.");
  return makeDateKey(parsed.year, parsed.month, day);
}

export function isDateKeyInMonth(value: string, expectedMonthKey: string): boolean {
  const month = parseMonthKey(expectedMonthKey);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (!month || !match) return false;
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  const day = Number(match[3]);
  return (
    year === month.year &&
    monthNumber === month.month &&
    day >= 1 &&
    day <= numberOfDays(year, monthNumber)
  );
}

export const monthKey = makeMonthKey;
export const dateKey = makeDateKey;
