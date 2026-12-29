import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

process.env.NODE_ENV = "production";
const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { CalendarSearch, WorkShiftMeter, ChecklistMeter } = await import("../app/generated/calendar-ui.js");
const render = (component, props) => renderToStaticMarkup(createElement(component, props));

test("the Work meter shows available shift categories and exposes the selected one", () => {
  const html = render(WorkShiftMeter, {
    counts: { early: 2, late: 0, night: 3, rest: 1 }, selected: "night", onSelect() {},
  });
  assert.match(html, /aria-label="Early: 2" aria-pressed="false"/);
  assert.match(html, /aria-label="Night: 3" aria-pressed="true"/);
  assert.match(html, /aria-label="Rest: 1"/);
  assert.doesNotMatch(html, /Late: 0/);
});

test("an unrostered month has no empty highlight controls", () => {
  const html = render(WorkShiftMeter, {
    counts: { early: 0, late: 0, night: 0, rest: 0 }, selected: null, onSelect() {},
  });
  assert.equal(html, "");
});

test("a checklist filter keeps the full completion ratio and announces its state", () => {
  const html = render(ChecklistMeter, { total: 5, done: 2, filter: "pending", onFilter() {} });
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-valuetext="2 of 5 tasks done"/);
  assert.match(html, /aria-label="Pending: 3" aria-pressed="true"/);
  assert.match(html, /aria-label="Done: 2" aria-pressed="false"/);
});

test("empty, all-pending and completed checklists have no invisible zero-width buttons", () => {
  for (const [total, done] of [[0, 0], [5, 0], [5, 5]]) {
    const html = render(ChecklistMeter, { total, done, filter: "all", onFilter() {} });
    assert.doesNotMatch(html, /NaN|Infinity|Pending: 0|Done: 0/);
    assert.equal((html.match(/<button /g) ?? []).length, total ? 1 : 0);
    if (!total) assert.match(html, /aria-valuetext="No tasks"/);
  }
});

test("closed search does not render event details", () => {
  const html = render(CalendarSearch, {
    open: false, calendar: "work", children: "Sample event", onOpenChange() {}, onExitComplete() {},
  });
  assert.equal(html, "");
});

test("the compiled product matches the calendar UI entry point", () => {
  const read = path => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
  const hash = createHash("sha256").update(read("../tools/calendar-ui/controls.jsx")).digest("hex");
  const output = read("../app/generated/calendar-ui.js");
  assert.ok(output.split("\n", 2)[1].endsWith(hash), "Rebuild the controls with npm run build:calendar-ui");
  assert.doesNotMatch(output, /sourceMappingURL=|BEUI_PRO_TOKEN/);
});
