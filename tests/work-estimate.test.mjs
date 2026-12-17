import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import * as React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

async function load(path, imports = {}) {
  const source = await readFile(new URL("../app/" + path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    fileName: path,
  });
  const mod = { exports: {} };
  Function("module", "exports", "require", outputText)(mod, mod.exports, (name) => {
    assert.ok(imports[name], "Unexpected dependency " + name);
    return imports[name];
  });
  return mod.exports;
}
const roster = await load("roster-domain.ts");
const estimate = await load("work-estimate.ts", { "./roster-domain": roster });
const { buildWorkEstimate, moveDay, readEstimateSettings } = estimate;
const labels = await load("shift-label.tsx", { "react/jsx-runtime": jsxRuntime, "./roster-domain": roster });
const { WorkEstimatePanel, EstimateCell } = await load("work-estimate-panel.tsx", {
  react: React, "react/jsx-runtime": jsxRuntime, "./roster-domain": roster, "./work-estimate": estimate,
  "./shift-label": labels,
});

const anchor = "2032-02-16";
const date = (delta) => moveDay(anchor, delta);
const range = (a, b) => ({ start: date(a), end: date(b) });
const event = (index, choice, overrides) => ({
  id: String(index), calendar: "work", date: date(index), ...roster.choiceToEvent(choice), ...overrides,
});
const cycle = ["early", "night", "late"].flatMap((name) => [name, name, name, name, name, name, "rd", "rd"]);
const sample = () => cycle.map((name, i) => event(i, name));

test("infers a complete dated cycle, repeats it both ways, and leaves stored events untouched", () => {
  const events = sample().reverse();
  const original = structuredClone(events);
  const model = buildWorkEstimate(events);
  assert.equal(model.anchor, anchor);
  assert.equal(model.latest, date(23));
  for (let n = -2; n <= 10; n++) {
    for (const [i, choice] of cycle.entries()) {
      const day = model.day(date(24 * n + i));
      assert.equal(day.source, n === 0 ? "Work" : "Estimated");
      assert.deepEqual(day.shift, roster.choiceToEvent(choice));
    }
  }
  assert.deepEqual(events, original);
});

test("matches the most recent rotation despite old rosters, swaps, missing days and extensions", () => {
  const older = Array.from({ length: 72 }, (_, i) => event(i - 72, cycle[(i + 7) % 24]));
  const newer = Array.from({ length: 42 }, (_, i) => event(i, cycle[i % 24]));
  newer[18] = event(18, "night");
  newer[27] = event(27, "early-ex-finish");
  newer[30] = event(30, "late-rdot");
  newer[33] = event(33, "sl");
  const model = buildWorkEstimate([...older, ...newer.slice(0, 28), ...newer.slice(29)]);
  assert.equal(model.anchor, date(24));
  assert.equal(model.day(date(18)).shift.title, "Night");
  assert.equal(model.day(date(27)).shift.endTime, "19:00");
  assert.equal(model.day(date(28)).source, "Estimated");
  assert.equal(model.day(date(30)).shift.title, "Late RDOT");
  assert.equal(model.day(date(48)).shift.title, "Early");
});

test("leave covers shifts without moving the cycle or overriding a recorded duty", () => {
  const events = [...sample(), event(25, "al", { endDate: date(38), title: "Annual Leave" }), event(39, "al")];
  const model = buildWorkEstimate(events);
  assert.equal(model.leaveRanges.length, 1);
  assert.equal(model.leaveRanges[0].start, date(25));
  assert.equal(model.leaveRanges[0].end, date(39));
  assert.equal(model.day(date(31)).absence, "AL");
  assert.equal(model.day(date(31)).shift.title, "RD");
  assert.equal(model.day(date(32)).shift.title, "Night");
  assert.equal(model.day(date(32)).source, "Estimated");
  const preview = model.aroundLeave(range(25, 39));
  assert.equal(preview.days, 15);
  assert.equal(preview.workDays, 11);
  assert.equal(preview.before.date, date(24));
  assert.equal(preview.after.date, date(40));
  assert.equal(preview.after.shift.title, "Late");
  assert.equal(model.day(date(25)).source, "Estimated");
});

test("skips rest days on both sides and uses actual RDOT, custom hours and next-day finishes", () => {
  const model = buildWorkEstimate(sample());
  const regular = model.aroundLeave(range(8, 13));
  assert.equal(regular.before.date, date(5));
  assert.equal(regular.after.date, date(16));
  assert.equal(regular.workDays, 6);
  const roster = sample();
  roster[7] = event(7, "night-rdot", { endTime: "10:15" });
  roster[14] = event(14, "late-ex-finish");
  const amended = buildWorkEstimate(roster).aroundLeave(range(8, 13));
  assert.equal(amended.before.date, date(7));
  assert.equal(amended.before.shift.endTime, "10:15");
  assert.equal(amended.endsOnLeave, true);
  assert.equal(amended.after.shift.endTime, "03:00");
  assert.equal(amended.after.shift.endsNextDay, true);
});

test("finds an explicit worked rest day even when a multi-day rest marker remains", () => {
  const model = buildWorkEstimate([
    ...sample(), event(24, "rd", { endDate: date(34) }), event(29, "early-rdot"),
  ]);
  assert.equal(model.aroundLeave(range(21, 23)).after.date, date(29));
  assert.equal(model.aroundLeave(range(35, 36)).before.shift.title, "Early RDOT");
  assert.equal(model.aroundLeave(range(24, 34)).workDays, 1);
  assert.equal(model.day(date(30)).shift.title, "RD");
});

test("uses inclusive one-day leave and skips neighboring leave, sick and TOIL days", () => {
  const model = buildWorkEstimate([...sample(), event(1, "al"), event(3, "sl"), event(4, "al", { title: "TOIL" })]);
  const preview = model.aroundLeave(range(2, 2));
  assert.equal(preview.days, 1);
  assert.equal(preview.before.date, date(0));
  assert.equal(preview.after.date, date(5));
  assert.equal(model.aroundLeave(range(5, 4)), null);
  assert.equal(model.aroundLeave({ start: anchor, end: "" }), null);
});

test("weak, inconsistent or ambiguous records never generate a guessed future duty", () => {
  const model = buildWorkEstimate([...sample().slice(0, 3),
    ...sample().map((e) => ({ ...e, calendar: "personal" })),
    event(4, "al", { title: "Early meeting" })]);
  assert.equal(model.anchor, "");
  assert.equal(model.day(date(3)).shift, null);
  assert.equal(model.day(date(4)).shift, null);
  assert.equal(model.day(date(0)).source, "Work");
  assert.equal(model.aroundLeave(range(3, 6)).after.source, "Unknown");
  const unsteady = buildWorkEstimate(Array.from({ length: 31 }, (_, i) => event(i, "night")));
  assert.equal(unsteady.anchor, "");
  assert.equal(buildWorkEstimate([...sample(), event(7, "late")]).day(date(7)).source, "Conflict");
});

test("a manual anchor handles an empty calendar and rolls over leap day and New Year", () => {
  const model = buildWorkEstimate([], anchor);
  assert.equal(model.day("2032-02-29").shift.title, "Night");
  assert.equal(model.day("2032-03-01").shift.title, "RD");
  assert.equal(model.day("2032-03-03").shift.title, "Late");
  const winter = buildWorkEstimate([], "2030-12-24");
  const preview = winter.aroundLeave({ start: "2030-12-29", end: "2031-01-03" });
  assert.equal(preview.days, 6);
  assert.equal(preview.before.date, "2030-12-28");
  assert.equal(preview.after.date, "2031-01-04");
  assert.equal(preview.after.shift.title, "Night");
  assert.deepEqual(readEstimateSettings({ start: "2031-02-29", end: "invalid", firstEarly: anchor }),
    { start: "", end: "", firstEarly: anchor });
  assert.equal(buildWorkEstimate(sample(), date(4)).day(anchor).source, "Work");
});

test("Work Estimate uses Work's date and shift styles without adding an editable event", async () => {
  const model = buildWorkEstimate([event(0, "early-ex-finish"), event(1, "night-rdot")], anchor);
  const planner = { model, range: range(4, 5), selected: date(2), picking: null };
  for (const [index, code, modified] of [[0, "E–EXT", true], [1, "N–RDOT", true], [2, "ES", false], [6, "RD", false]]) {
    const cell = renderToStaticMarkup(React.createElement(EstimateCell, { planner, date: date(index), current: true }));
    assert.match(cell, /class="day-number"/);
    assert.match(cell, /class="cell-events"[^>]*><span class="event-chip shift-event">/);
    assert.ok(cell.includes(`class="mobile-event-code${modified ? " mobile-event-code-modified" : ""}">${code}</span>`));
    assert.ok(cell.includes(`class="event-title">${code}</span>`));
    assert.equal(cell.match(/<button/g).length, 1);
  }
  const joined = renderToStaticMarkup(React.createElement(labels.ShiftLabel, { title: "Early", show: false }));
  assert.doesNotMatch(joined, />ES</);
  const styles = await readFile(new URL("../app/work-estimate.css", import.meta.url), "utf8");
  assert.doesNotMatch(styles, /\.(?:day-number|mobile-event-code|event-title|estimate-code)\b/);
});

test("saved and previewed annual leave put AL in the main slot and the shift in the corner", () => {
  const model = buildWorkEstimate([event(0, "al"), event(1, "sl"), event(2, "night-rdot")], anchor);
  const planner = { model, range: range(2, 20), selected: date(16), picking: null };
  const renderDay = (i) => renderToStaticMarkup(React.createElement(EstimateCell, { planner, date: date(i), current: true }));
  for (const [index, code] of [[0, "ES"], [2, "N–RDOT"], [6, "RD"], [8, "NS"], [16, "LS"]]) {
    const cell = renderDay(index);
    assert.ok(cell.includes(`class="estimate-marker${code.length > 2 ? " is-long" : ""}">${code}</span>`));
    assert.match(cell, /class="event-chip shift-event"><span class="estimate-al">AL<\/span>/);
    assert.doesNotMatch(cell, /mobile-event-code|event-title/);
  }
  assert.match(renderDay(16), /Annual leave preview, Estimated, Late, 15:00–23:30/);
  assert.match(renderDay(1), /class="estimate-marker">SL<\/span>/);
  assert.doesNotMatch(renderDay(21), /estimate-marker|estimate-al/);
});

test("rendered planner shows recorded and estimated dates, actual hours, and an overnight warning", () => {
  const model = buildWorkEstimate(sample().slice(0, 12));
  const planner = {
    model, range: range(12, 15), selected: date(12), picking: null,
    settings: readEstimateSettings(), canSave: true,
  };
  const html = renderToStaticMarkup(React.createElement(WorkEstimatePanel, { planner }));
  assert.match(html, /Last shift before leave/);
  assert.match(html, /First shift back/);
  assert.match(html, /23:00–07:30 on 28 Feb/);
  assert.match(html, /ends on the first day/);
  assert.match(html, /15:00–23:30/);
  assert.match(html, /Estimated/);
  const cell = renderToStaticMarkup(React.createElement(EstimateCell, { planner, date: date(12), current: true }));
  assert.match(cell, /is-projection/);
  assert.match(cell, /Annual leave preview/);
  assert.match(cell, />NS</);
  assert.doesNotMatch(html + cell, /Add event|Edit event|salary|delete/i);
});
