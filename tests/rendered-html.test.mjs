import assert from "node:assert/strict";
import { access, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const clientRoot = path.join(projectRoot, "dist", "client");

test("exports a deployable static calendar", async () => {
  const html = await readFile(path.join(clientRoot, "index.html"), "utf8");

  assert.match(html, /<title>My Calendar<\/title>/i);
  assert.match(html, /mobile-first Work and Personal calendar/i);
  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/i);
  assert.match(html, /rel="apple-touch-icon"[^>]*href="\/icons\/pika-calendar-apple-180\.png"/i);
  assert.match(html, /viewport-fit=cover/i);
  assert.match(html, /name="theme-color" content="#eef7e8"/i);
  assert.match(html, /name="color-scheme" content="only light"/i);
  assert.doesNotMatch(html, /data-theme=|#12281f/i);
  assert.match(html, /property="og:image"/i);
  assert.match(html, /My Calendar/);
  assert.doesNotMatch(html, /codex-preview|react-loading-skeleton|Starter Project/i);
});

test("the Work summary goes straight from the month to three totals and the salary forecast", async () => {
  const source = await readFile(path.join(projectRoot, "app", "page.tsx"), "utf8");
  const summary = source.match(/function MonthlyShiftSummary\([\s\S]+?<\/section>/)?.[0];
  assert.ok(summary);
  assert.match(summary, /<h2>\{monthLabel\}<\/h2>\s*<\/div>\s*<\/div>\s*<dl className="monthly-summary-counts">/);
  assert.deepEqual(
    [...summary.matchAll(/className="summary-stat-label">([^<]+)/g)].map(match => match[1]),
    ["Night shifts", "Extensions", "RDOT"],
  );
  assert.match(summary, /<\/dl>\s*<div className="monthly-salary-card">/);
  assert.doesNotMatch(source, /WorkShiftMeter|data-shift-match|clear-shift-highlight/);
});

test("the calendar stays light independently of saved or device appearance preferences", async () => {
  const [page, globals, checklist, estimate] = await Promise.all(
    ["page.tsx", "globals.css", "personal-checklist.css", "work-estimate.css"]
      .map((name) => readFile(path.join(projectRoot, "app", name), "utf8")),
  );
  assert.doesNotMatch(page, /storedSettings\.theme|setTheme|dataset\.theme|theme-toggle|>Appearance<|>Dark<|>Light<|Appearance, layout/i);
  assert.match(page, /<strong>Settings<\/strong><small>Layout, salary, sync, backups, and data<\/small>/);
  assert.doesNotMatch([globals, checklist, estimate].join("\n"), /data-theme|prefers-color-scheme|theme-toggle|color-scheme:\s*dark/i);
  assert.match(checklist, /\.personal-checklist\s*\{[^}]*--checklist-accent:\s*#6254d5;[^}]*#fafaff/);
  assert.match(estimate, /\.calendar-app\[data-calendar="estimate"\]\s*\{[^}]*--leave-ink:\s*#8a204a;[^}]*--leave-band:\s*#b33267;/);
});

test("ships automatic shared sync, roster import, and installable app assets", async () => {
  const [manifestText, packageText, hostingText, source, styles, mergeSource, shiftSummarySource, pdfReaderSource, pdfDomainSource, rosterFileStoreSource, rosterCloudStoreSource, rosterFilesApiSource, syncSource, sharedApiSource, legacyApiSource, schemaSource, serviceWorker] = await Promise.all([
    readFile(path.join(clientRoot, "manifest.webmanifest"), "utf8"),
    readFile(path.join(projectRoot, "package.json"), "utf8"),
    readFile(path.join(projectRoot, ".openai", "hosting.json"), "utf8"),
    readFile(path.join(projectRoot, "app", "page.tsx"), "utf8"),
    readFile(path.join(projectRoot, "app", "globals.css"), "utf8"),
    readFile(path.join(projectRoot, "app", "roster-merge.ts"), "utf8"),
    readFile(path.join(projectRoot, "app", "shift-summary.ts"), "utf8"),
    readFile(path.join(projectRoot, "app", "roster-pdf-reader.ts"), "utf8"),
    readFile(path.join(projectRoot, "app", "roster-pdf-domain.ts"), "utf8"),
    readFile(path.join(projectRoot, "app", "roster-file-store.ts"), "utf8"),
    readFile(path.join(projectRoot, "app", "roster-cloud-store.ts"), "utf8"),
    readFile(path.join(projectRoot, "functions", "api", "roster-files.ts"), "utf8"),
    readFile(path.join(projectRoot, "app", "calendar-sync.ts"), "utf8"),
    readFile(path.join(projectRoot, "functions", "api", "shared-calendar.ts"), "utf8"),
    readFile(path.join(projectRoot, "functions", "api", "calendar.ts"), "utf8"),
    readFile(path.join(projectRoot, "db", "schema.ts"), "utf8"),
    readFile(path.join(clientRoot, "sw.js"), "utf8"),
  ]);
  const manifest = JSON.parse(manifestText);
  const packageJson = JSON.parse(packageText);
  const hosting = JSON.parse(hostingText);

  assert.equal(manifest.name, "My Calendar");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.background_color, "#eef7e8");
  assert.equal(manifest.theme_color, "#eef7e8");
  assert.equal(manifest.icons.length, 4);
  assert.deepEqual(
    manifest.icons.map(({ src, sizes, purpose }) => ({ src, sizes, purpose })),
    [
      { src: "/icons/pika-calendar-192.png", sizes: "192x192", purpose: "any" },
      { src: "/icons/pika-calendar-512.png", sizes: "512x512", purpose: "any" },
      { src: "/icons/pika-calendar-maskable-192.png", sizes: "192x192", purpose: "maskable" },
      { src: "/icons/pika-calendar-maskable-512.png", sizes: "512x512", purpose: "maskable" },
    ],
  );
  assert.match(source, /<div className="brand-mark" aria-hidden="true" \/>/);
  assert.doesNotMatch(source, /className="brand-mark"[^>]*>[\s\S]*?now\.getDate\(\)/s);
  assert.match(styles, /\.brand-mark\s*\{[^}]*width:\s*48px;[^}]*height:\s*48px;[^}]*background:\s*url\("\/icons\/pika-calendar-192\.png"\) center \/ contain no-repeat;/s);
  assert.doesNotMatch(styles, /\.brand-mark::before/);
  assert.match(mergeSource, /"work" \| "personal"/);
  assert.match(source, /isoWeekNumber/);
  assert.match(source, /localStorage/);
  assert.match(source, /Download backup/);
  assert.match(source, /Automatic shared sync/);
  assert.match(source, /This is a public shared calendar/);
  assert.match(source, />Settings</);
  assert.match(source, /aria-expanded=\{settingsOpen\}/);
  assert.match(source, /calendar-settings-panel/);
  assert.match(styles, /\.settings-toggle/);
  assert.doesNotMatch(source, /sharedRosterOpen|setSharedRosterOpen|shared-roster-panel/);
  assert.match(source, /className="menu-row shared-roster-action"/);
  assert.match(source, /onClick=\{openRosterArchive\}/);
  assert.match(source, /aria-haspopup="dialog"/);
  assert.match(source, /aria-controls="roster-archive-dialog"/);
  assert.match(source, /id="roster-archive-dialog"/);
  assert.match(styles, /\.shared-roster-action/);
  assert.doesNotMatch(styles, /shared-roster-toggle|shared-roster-panel|roster-archive-trigger/);
  assert.match(styles, /--menu-file-sub-bg:/);
  assert.match(styles, /\.shared-roster-row\s*\{[^}]*background:\s*var\(--menu-file-sub-bg\);/s);
  assert.doesNotMatch(source, /Enable private sync|Copy private sync link/);
  assert.match(source, /Import roster file/);
  assert.match(source, />IVU Website</);
  assert.match(source, /href="https:\/\/riy\.ivu-cloud\.com\/mbweb\/main\/matter\/desktop\/main-menu"/);
  assert.match(source, /target="_blank"[\s\S]*?rel="noopener noreferrer"/);
  assert.match(source, /Download the original roster PDF/);
  assert.equal(hosting.r2, "BUCKET");
  assert.match(source, />Shared across devices</);
  assert.doesNotMatch(source, /SHARED_ROSTER_PREVIEW_LIMIT|sharedRosterPreviewFiles|View all files/);
  assert.match(source, />Roster file archive</);
  assert.match(source, /Nothing is removed automatically\./);
  assert.match(styles, /\.roster-archive-overlay\s*\{[^}]*place-items:\s*center;[^}]*padding:\s*max\(16px, env\(safe-area-inset-top\)\) 16px max\(16px, env\(safe-area-inset-bottom\)\);/s);
  assert.match(styles, /\.dialog\.roster-archive-dialog\s*\{[^}]*width:\s*min\(100%, 460px\);[^}]*max-height:\s*min\(92dvh, 720px\);[^}]*border-radius:\s*24px;/s);
  assert.match(styles, /\.roster-archive-summary\s*\{[^}]*margin:\s*0 18px;[^}]*border:\s*1px solid color-mix\(in srgb, var\(--work\) 28%, var\(--grid\)\);[^}]*border-radius:\s*14px;[^}]*background:\s*linear-gradient\(135deg, var\(--work-soft\), var\(--surface-soft\)\);/s);
  assert.match(source, /sharedRosterStatus === "loading"[\s\S]*?Loading shared roster files…/);
  assert.match(source, /sharedRosterStatus === "unavailable"[\s\S]*?Shared roster files are temporarily unavailable/);
  assert.match(source, /sharedRosterStatus === "ready" && sharedRosterFileGroups\.map\(\(group\) =>/);
  assert.match(source, /\(!menuOpen && !rosterArchiveOpen\)/);
  assert.match(source, /className="menu-row roster-menu-row menu-import-row"/);
  assert.match(source, /saved-roster-row shared-roster-row/);
  assert.match(source, /saved-roster-row device-roster-row/);
  assert.match(source, /menu-link menu-ivu-row/);
  assert.match(source, />Only on this device</);
  assert.match(source, /saveRosterFile\(file\)/);
  assert.match(source, /uploadSharedRosterFile\(file\)/);
  assert.match(source, /listStoredRosterFileMetadata\(\)/);
  assert.match(source, /listSharedRosterFiles\(\)/);
  assert.match(source, /renameSharedRosterFile\(metadata\.id, requestedName\)/);
  assert.match(source, /deleteSharedRosterFile\(metadata\.id\)/);
  assert.match(source, /window\.prompt\("Rename shared roster file"/);
  assert.match(source, /window\.confirm\(`Delete/);
  assert.match(source, /aria-label=\{`Rename shared file/);
  assert.match(source, /aria-label=\{`Delete shared file/);
  assert.match(source, /loadStoredRosterFile\(metadata\.id\)/);
  assert.match(source, /loadSharedRosterFile\(metadata\.id\)/);
  assert.match(source, /anchor\.download = name/);
  assert.match(rosterFileStoreSource, /indexedDB\.open\(DATABASE_NAME, DATABASE_VERSION\)/);
  assert.match(rosterFileStoreSource, /database\.transaction\(\[FILE_STORE, METADATA_STORE\], "readwrite"\)/);
  assert.match(rosterFileStoreSource, /objectStore\(METADATA_STORE\)\.put\(metadata, metadata\.id\)/);
  assert.doesNotMatch(rosterFileStoreSource, /LATEST_FILE_KEY/);
  assert.match(rosterCloudStoreSource, /const API_PATH = "\/api\/roster-files"/);
  assert.match(rosterCloudStoreSource, /method: "POST"/);
  assert.match(rosterCloudStoreSource, /method: "PATCH"/);
  assert.match(rosterCloudStoreSource, /method: "DELETE"/);
  assert.match(rosterFilesApiSource, /context\.env\.BUCKET/);
  assert.match(rosterFilesApiSource, /storage\.put\(`/);
  assert.match(rosterFilesApiSource, /storage\.get\(`/);
  assert.match(rosterFilesApiSource, /storage\.delete\(key\)/);
  assert.match(rosterFilesApiSource, /export async function onRequestPatch/);
  assert.match(rosterFilesApiSource, /export async function onRequestDelete/);
  assert.match(styles, /\.menu-link[\s\S]*?text-decoration: none;/);
  assert.match(styles, /--menu-import-ink:/);
  assert.match(styles, /--menu-file-ink:/);
  assert.match(styles, /--menu-local-ink:/);
  assert.match(styles, /--menu-external-ink:/);
  assert.match(styles, /--menu-settings-ink:/);
  assert.match(styles, /\.menu-import-row\s*\{/);
  assert.match(styles, /\.shared-roster-row\s*\{/);
  assert.match(styles, /\.device-roster-row\s*\{/);
  assert.match(styles, /\.menu-ivu-row\s*\{/);
  assert.match(source, /application\/pdf/);
  assert.match(source, /roster-image/);
  assert.doesNotMatch(source, /roster-upload-button|upload-glyph/);
  assert.match(source, /agenda-note/);
  assert.match(source, />Remark</);
  assert.match(styles, /\.agenda-note-text/);
  assert.match(source, /activeCalendar === "personal" && panel\.offset === 0/);
  assert.match(source, /className="personal-day-details"/);
  assert.match(source, /aria-label=\{`Personal details for \$\{selectedLabel\}`\}/);
  assert.match(source, /className="personal-day-event"[\s\S]*?eventTimeLabel\(calendarEvent\)[\s\S]*?calendarEvent\.title/s);
  assert.match(source, /className="personal-day-remark"[\s\S]*?>Remark<[\s\S]*?\{remark\}/s);
  assert.match(source, /No personal details for this day/);
  assert.match(source, /className="personal-day-add"[\s\S]*?openCreate\(selectedDate\)/s);
  assert.match(source, /setAgendaOpen\(activeCalendar === "work"\)/);
  assert.match(source, /if \(kind !== "work"\) \{[\s\S]*?setSalaryCalculatorOpen\(false\);[\s\S]*?setAgendaOpen\(false\);/s);
  assert.match(styles, /\.personal-day-details\s*\{[^}]*display:\s*none;/s);
  assert.match(styles, /@media \(max-width: 899px\)[\s\S]*?\.month-swipe-panel > \.personal-day-details\s*\{[^}]*display:\s*block;[^}]*width:\s*100%;[^}]*border:\s*1px solid var\(--grid\);[^}]*border-radius:\s*16px;[^}]*background-color:\s*var\(--surface\);/s);
  assert.match(styles, /\.personal-day-event\s*\{[^}]*grid-template-columns:\s*68px minmax\(0, 1fr\) 18px;[^}]*border-radius:\s*13px;[^}]*background:\s*var\(--surface-soft\);/s);
  assert.match(styles, /\.personal-day-remark\s*\{[^}]*border:[^;}]+var\(--remark-dot\)[^;}]+;[^}]*background:[^;}]+var\(--remark-dot\)/s);
  assert.match(source, /eventDisplayRemark/);
  assert.match(source, /dayHasRemark/);
  assert.match(source, /day-remark-dot/);
  assert.match(styles, /\.day-remark-dot\s*\{[^}]*background: var\(--remark-dot\)/s);
  assert.match(styles, /\.mobile-event-summary\s*\{[^}]*border:/s);
  assert.match(source, /className=\{`day-cell\$\{primaryShiftClass\}/);
  assert.match(styles, /\.day-cell\s*\{[^}]*margin:\s*2px;[^}]*border-radius:\s*9px;[^}]*background:\s*transparent;/s);
  assert.match(styles, /\.day-cell\.shift-event\s*\{[^}]*background: var\(--event-fill\)/s);
  assert.doesNotMatch(styles, /\.week-row:last-child \.day-cell\s*\{[^}]*border-bottom:\s*0;/s);
  assert.match(source, /className="shift-legend" aria-label="Shift legend"/);
  assert.match(source, /LS Late[\s\S]*NS Night[\s\S]*RD Rest[\s\S]*Remark/);
  assert.match(styles, /@media \(max-width: 899px\)[\s\S]*?\.month-swipe-viewport\s*\{[^}]*width:\s*100%;[^}]*margin:\s*10px 0 0;/s);
  assert.match(styles, /\.month-grid\s*\{[^}]*grid-template-rows:\s*repeat\(6, clamp\(42px, 11\.2vw, 48px\)\);[^}]*gap:\s*4px;/s);
  assert.match(styles, /@media \(max-width: 899px\)[\s\S]*?\.month-swipe-panel\s*\{[^}]*display:\s*flex;[^}]*flex-direction:\s*column;[^}]*gap:\s*14px;[^}]*padding:\s*0 12px;/s);
  assert.match(styles, /\.month-swipe-panel > \.month-card\s*\{[^}]*border:\s*1px solid var\(--grid\);[^}]*border-radius:\s*16px;/s);
  assert.match(styles, /\.cell-events\s*\{[^}]*top:\s*25px;/s);
  assert.match(styles, /\.event-chip\s*\{[^}]*height:\s*14px;/s);
  assert.match(styles, /\.shift-legend\s*\{[^}]*display:\s*flex;[^}]*justify-content:\s*center;/s);
  assert.match(styles, /\.event-chip\.shift-event\s*\{[^}]*background: transparent/s);
  assert.match(styles, /\.event-chip\.shift-event \.mobile-event-code[^}]*text-align: left/s);
  assert.match(styles, /\.agenda-event\.shift-event\s*\{[^}]*background: var\(--event-fill\)/s);
  assert.match(source, /eventShiftClass/);
  assert.match(source, /Monthly Work summary/);
  assert.match(source, /summary-mobile/);
  assert.match(source, /summary-desktop/);
  assert.match(source, /swipePanels\.map\(\(panel\) =>[\s\S]*?className="month-swipe-panel"[\s\S]*?className="month-card"[\s\S]*?className="summary-mobile"[\s\S]*?summary=\{panel\.summary\}/s);
  assert.match(styles, /\.month-swipe-panel > \.summary-mobile\s*\{[^}]*width:\s*100%;[^}]*max-width:\s*none;[^}]*margin:\s*0;/s);
  assert.match(styles, /\.month-swipe-panel > \.summary-mobile:last-child\s*\{[^}]*margin-bottom:\s*calc\(24px \+ env\(safe-area-inset-bottom\)\);/s);
  assert.match(styles, /\.monthly-shift-summary/);
  assert.match(styles, /\.main-content\s*\{[^}]*display: block;[^}]*overflow: visible;/s);
  assert.match(styles, /@media \(min-width: 900px\)[\s\S]*?\.main-content\s*\{[^}]*display: grid;/);
  assert.match(shiftSummarySource, /countMonthlyWorkShifts/);
  assert.match(shiftSummarySource, /calculateMonthlyExpectedSalary/);
  assert.match(shiftSummarySource, /calculateManualSalaryEstimate/);
  assert.match(source, /Expected salary/);
  assert.match(source, /salaryMonthLabel/);
  assert.match(source, /const \[salaryAmountsVisible, setSalaryAmountsVisible\] = useState\(false\)/);
  assert.match(source, /visible \? `SAR \$\{formatSar\(value\)\}` : "••••••"/);
  assert.match(source, /aria-label=\{salaryVisible \? "Hide salary amounts" : "Show salary amounts"\}/);
  const salaryValueMarkup = source.match(/<div className="monthly-salary-value">([\s\S]*?)<\/div>/)?.[1] ?? "";
  assert.match(salaryValueMarkup, /className="salary-visibility-toggle"[\s\S]*?className=\{`monthly-salary-amount/);

  assert.match(source, /salaryVisible=\{salaryAmountsVisible\}/);
  const storedSettingsPayload = source.match(/localStorage\.setItem\(SETTINGS_KEY, JSON\.stringify\(\{([\s\S]*?)\}\)\);/)?.[1] ?? "";
  assert.ok(storedSettingsPayload);
  assert.doesNotMatch(storedSettingsPayload, /salaryAmountsVisible/);
  assert.match(styles, /\.salary-visibility-toggle\s*\{[^}]*width:\s*32px;[^}]*height:\s*32px;/s);
  assert.doesNotMatch(source, /summary-stat-icon|monthly-salary-icon|salary-breakdown-icon|salary-icon-wallet|salary-icon-night|salary-icon-overtime/);
  assert.doesNotMatch(styles, /\.summary-stat-icon|\.monthly-salary-icon|\.salary-breakdown-icon|\.salary-icon-wallet|\.salary-icon-night|\.salary-icon-overtime/);
  assert.doesNotMatch(source, /All amounts are estimates based on current data\./);
  assert.doesNotMatch(source, />3 categories</);
  assert.doesNotMatch(source, /shift-code-legend|SHIFT_CODE_LEGEND/);
  assert.match(styles, /\.monthly-salary-card/);
  assert.match(styles, /\.summary-mobile\s*\{[^}]*width:\s*calc\(100% - 24px\);[^}]*max-width:\s*440px;[^}]*margin:\s*0 auto/s);
  assert.match(styles, /\.summary-mobile\.monthly-shift-summary\s*\{[^}]*border:\s*1px solid var\(--grid\);[^}]*border-radius:\s*16px;/s);
  assert.match(styles, /\.summary-mobile \.monthly-summary-stat\s*\{[^}]*border-right:\s*1px solid var\(--grid-soft\);[^}]*background:\s*transparent;/s);
  assert.match(styles, /\.summary-mobile \.monthly-salary-breakdown\s*\{[^}]*border-radius:\s*14px;[^}]*background:/s);
  assert.doesNotMatch(styles, /\.salary-estimate-note/);
  assert.match(source, /Salary forecast/);
  assert.match(source, /Salary \+ laundry/);
  assert.match(source, /aria-label="Salary plus laundry"[\s\S]*?type="number"[\s\S]*?inputMode="decimal"/s);
  assert.match(source, /calculateMonthlyExpectedSalary\(events, monthKey, \{ salaryWithLaundry \}\)/);
  assert.match(storedSettingsPayload, /salaryWithLaundry,/);
  assert.doesNotMatch(storedSettingsPayload, /\btheme\b/);
  assert.match(styles, /\.salary-setting\s*\{[^}]*grid-template-columns:/s);
  assert.match(styles, /\.salary-setting-control input\s*\{[^}]*font-size:\s*1rem;[^}]*text-align:\s*right;/s);
  assert.match(source, /className="salary-calculator-trigger"/);
  assert.match(source, /activeCalendar !== "personal" && \(\s*<button[^>]*className="salary-calculator-trigger"/s);
  const calculatorTriggerMarkup = source.match(/className="salary-calculator-trigger"[\s\S]*?>([\s\S]*?)<\/button>/)?.[1] ?? "";
  assert.match(calculatorTriggerMarkup, /Calculator/);
  assert.match(calculatorTriggerMarkup, /<svg[\s\S]*?<\/svg>[\s\S]*?Calculator/);
  assert.match(source, /className="dialog salary-calculator-dialog"/);
  assert.match(source, /aria-label="Calculator salary plus laundry"/);
  assert.match(source, /placeholder="Basic \+ 100 laundry"/);
  assert.match(source, /calculatorSalaryInput, setCalculatorSalaryInput\] = useState\(""\)/);
  assert.match(source, /aria-label="Amount received \(SAR\)"/);
  assert.match(source, /compareSalary\(calculatorReceivedCents, Math\.round\(manualSalaryEstimate\.expectedSalary \* 100\)\)/);
  assert.match(source, /aria-label="Night shift days"/);
  assert.match(source, /aria-label="Extension days"/);
  assert.match(source, /aria-label="RDOT days"/);
  assert.match(source, /calculatorNightShiftDaysInput, setCalculatorNightShiftDaysInput\] = useState\(""\)/);
  assert.match(source, /calculatorExtensionDaysInput, setCalculatorExtensionDaysInput\] = useState\(""\)/);
  assert.match(source, /calculatorRdotDaysInput, setCalculatorRdotDaysInput\] = useState\(""\)/);
  assert.match(source, /manualSalaryEstimate\.expectedSalary/);
  assert.match(source, /manualSalaryEstimate\.nightAllowance/);
  const calculatorBreakdownMarkup = source.match(/<div className="salary-calculator-breakdown">([\s\S]*?)<\/div>/)?.[1] ?? "";
  assert.doesNotMatch(calculatorBreakdownMarkup, /Salary \+ laundry/);
  assert.match(calculatorBreakdownMarkup, /manualSalaryEstimate\.nightShiftDays/);
  assert.match(calculatorBreakdownMarkup, /manualSalaryEstimate\.extensionHours/);
  assert.match(calculatorBreakdownMarkup, /manualSalaryEstimate\.expectedExtensionOvertime/);
  assert.match(calculatorBreakdownMarkup, /manualSalaryEstimate\.rdotHours/);
  assert.match(calculatorBreakdownMarkup, /manualSalaryEstimate\.expectedRdotOvertime/);
  assert.match(source, /SAR \{DEFAULT_NIGHT_ALLOWANCE_RATE\} per Night shift day/);
  assert.match(source, /3\.5 overtime hours per Extension day, and 8\.5 hours per RDOT day/);
  assert.match(source, /standard SAR 100 laundry allowance/);
  assert.match(styles, /\.salary-calculator-fields\s*\{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\);/s);
  assert.match(styles, /\.salary-calculator-breakdown\s*\{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\);/s);
  assert.match(styles, /\.calendar-toolbar\s*\{[^}]*display:\s*grid;[^}]*place-items:\s*center;/s);
  assert.match(styles, /\.calendar-control-stack\s*\{[^}]*justify-items:\s*center;[^}]*width:\s*min\(100%, 520px\);[^}]*margin-inline:\s*auto;/s);
  assert.match(styles, /\.calendar-switcher\s*\{[^}]*grid-template-columns:\s*(?:minmax\(0, [\d.]+fr\)\s*){4};[^}]*gap:\s*2px;[^}]*width:\s*100%;/s);
  assert.match(styles, /\.salary-calculator-trigger\s*\{[^}]*width:\s*100%;[^}]*min-height:\s*40px;[^}]*padding:\s*0 9px;[^}]*border-radius:\s*999px;[^}]*font-size:\s*clamp\(0\.66rem, 2\.35vw, 0\.78rem\);[^}]*font-weight:\s*700;/s);
  assert.match(styles, /\.salary-calculator-overlay\s*\{[^}]*place-items:\s*center;/s);
  assert.match(styles, /\.dialog\.salary-calculator-dialog\s*\{[^}]*width:\s*min\(100%, 460px\);[^}]*border-radius:\s*24px;/s);
  assert.match(styles, /\.summary-mobile\.monthly-shift-summary,\s*\.dialog\.salary-calculator-dialog,\s*\.dialog\.roster-archive-dialog\s*\{[^}]*border:\s*1px solid var\(--grid\);[^}]*background-color:\s*var\(--surface\);[^}]*background-image:\s*radial-gradient\(circle at 92% 8%, color-mix\(in srgb, var\(--work\) 8%, transparent\), transparent 32%\);[^}]*box-shadow:\s*0 12px 32px color-mix\(in srgb, var\(--text\) 8%, transparent\);/s);
  const calculatorSurfaceOverride = styles.search(
    /\.summary-mobile\.monthly-shift-summary,\s*\.dialog\.salary-calculator-dialog,\s*\.dialog\.roster-archive-dialog\s*\{/s,
  );
  assert.ok(
    calculatorSurfaceOverride > styles.indexOf(".dialog {")
  );
  assert.match(styles, /\.summary-mobile \.monthly-summary-heading h2,\s*\.estimate-heading h2,\s*\.salary-calculator-dialog \.dialog-header h2,\s*\.roster-archive-dialog \.dialog-header h2\s*\{[^}]*margin-top:\s*7px;[^}]*font-size:\s*1\.45rem;[^}]*font-weight:\s*500;[^}]*letter-spacing:\s*-0\.025em;[^}]*line-height:\s*1\.2;/s);
  const workEditorStart = source.indexOf("{editorIsWorkEdit ? (");
  const personalEditorStart = source.indexOf(") : (", workEditorStart);
  assert.ok(workEditorStart >= 0 && personalEditorStart > workEditorStart);
  const workEditorMarkup = source.slice(workEditorStart, personalEditorStart);
  assert.match(workEditorMarkup, /WORK_EDITOR_SHIFT_OPTIONS/);
  assert.match(workEditorMarkup, />Shift type</);
  assert.match(workEditorMarkup, /WORK_EDITOR_MODIFIER_OPTIONS/);
  assert.doesNotMatch(workEditorMarkup, />Date<|>Calendar<|>Starts<|>Ends<|All-day event|Ends the next day/);
  const manualEditorMarkup = source.slice(personalEditorStart, source.indexOf('<label className="field"><span>Notes', personalEditorStart));
  assert.doesNotMatch(manualEditorMarkup, />Calendar<|All-day event|>Starts<|>Ends<|Ends the next day/);
  assert.match(manualEditorMarkup, />From</);
  assert.match(manualEditorMarkup, />To</);
  assert.match(manualEditorMarkup, /className="date-input-shell"/);
  assert.match(manualEditorMarkup, /className="date-input-value"/);
  assert.match(manualEditorMarkup, /className="date-input-control" aria-label="From date"/);
  assert.match(manualEditorMarkup, /className="date-input-control" aria-label="To date"[\s\S]*?min=\{editor\.draft\.date\}/);
  assert.match(styles, /\.event-date-range\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\);[^}]*gap:\s*12px;/s);
  assert.match(styles, /\.date-input-shell\s*\{[^}]*position:\s*relative;[^}]*width:\s*100%;[^}]*min-width:\s*0;[^}]*overflow:\s*hidden;/s);
  assert.match(styles, /\.field \.date-input-control\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;[^}]*width:\s*100%;[^}]*opacity:\s*0;[^}]*-webkit-appearance:\s*none;[^}]*appearance:\s*none;/s);
  assert.doesNotMatch(styles, /@media \(max-width: 520px\)[\s\S]*?\.event-date-range/);
  assert.match(source, /endDate: forDate,[\s\S]*?allDay: true,[\s\S]*?startTime: "",[\s\S]*?endTime: ""/);
  assert.match(source, /const draft = editorIsWorkEdit[\s\S]*?endDate: editor\.draft\.endDate \?\? editor\.draft\.date,[\s\S]*?allDay: true,[\s\S]*?endsNextDay: false/);
  assert.match(source, /eventEndDate\(draft\) < draft\.date/);
  assert.match(styles, /\.day-cell\.selected\s*\{[^}]*border-color:[^;}]+;[^}]*box-shadow:\s*none;/s);
  assert.match(styles, /\.day-cell\.shift-event\.selected\s*\{[^}]*border-color:[^;}]+;[^}]*box-shadow:\s*none;/s);
  assert.match(styles, /\.day-number\s*\{[^}]*border:\s*0;[^}]*border-radius:\s*0;/s);
  assert.match(styles, /\.day-cell\.today \.day-number\s*\{[^}]*background:\s*transparent;/s);
  assert.match(styles, /\.day-cell\.today \.day-number::after\s*\{[^}]*height:\s*2px;[^}]*background:\s*var\(--accent\);/s);
  assert.doesNotMatch(styles, /\.day-cell\.today::after/);
  assert.match(styles, /\.day-cell\.today\s*\{[^}]*--date-pulse-color:\s*var\(--accent\);[^}]*animation:\s*date-tile-pulse 1\.65s ease-in-out infinite;/s);
  assert.match(styles, /\.day-cell\.selected:not\(\.today\)\s*\{[^}]*--date-pulse-color:\s*var\(--selected-pulse\);[^}]*animation:\s*date-tile-pulse 1\.65s ease-in-out infinite;/s);
  assert.match(styles, /@keyframes date-tile-pulse\s*\{[\s\S]*?0 0 18px[\s\S]*?50%\s*\{[\s\S]*?0 0 30px/s);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.day-cell\.today,[\s\S]*?\.day-cell\.selected:not\(\.today\)\s*\{[^}]*animation:\s*none !important;[^}]*will-change:\s*auto;/s);
  assert.doesNotMatch(styles, /\.today \.day-number\s*\{[^}]*background:\s*var\(--accent\)/s);
  const shiftLabel = await readFile(path.join(projectRoot, "app", "shift-label.tsx"), "utf8");
  assert.match(source, /<ShiftLabel title=\{calendarEvent.title\} show=\{showShiftLabel\}/);
  assert.match(shiftLabel, /mobileEventCode/);
  assert.match(shiftLabel, /mobile-event-code/);
  assert.match(source, /<span className="mobile-event-title">\{calendarEvent\.title\}<\/span>/);
  assert.match(styles, /\.event-chip:not\(\.shift-event\) \.mobile-event-summary\s*\{[^}]*width:\s*100%;[^}]*min-width:\s*0;[^}]*padding-inline:\s*4px;/s);
  assert.match(styles, /\.mobile-event-title\s*\{[^}]*overflow:\s*hidden;[^}]*font-size:\s*0\.5rem;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;/s);
  assert.match(source, /rosterShiftModifier/);
  assert.match(shiftLabel, /className=\{`mobile-event-code\$\{shiftModifier \? " mobile-event-code-modified" : ""\}`\}/);
  assert.match(styles, /\.mobile-event-code-modified\s*\{[^}]*letter-spacing:\s*-0\.025em;/s);
  assert.match(styles, /@media \(max-width: 899px\)[\s\S]*?\.mobile-event-code-modified\s*\{[^}]*font-size:\s*0\.44rem;/s);
  assert.doesNotMatch(source, /shift-modifier-badge|modifierCode|baseShiftCode/);
  assert.doesNotMatch(styles, /\.shift-modifier-badge|\.modifier-extension|\.modifier-rdot/);
  assert.doesNotMatch(styles, /\.event-chip\.shift-event\.shift-extension\s*\{[^}]*border-style:\s*dashed;/s);
  assert.doesNotMatch(styles, /\.event-chip\.shift-event\.shift-rdot\s*\{[^}]*border-width:\s*2px;/s);
  assert.match(styles, /\.summary-mobile \.monthly-summary-stat\s*\{[^}]*grid-template-rows:\s*auto auto;[^}]*align-content:\s*start;[^}]*min-height:\s*82px;/s);
  assert.match(styles, /\.summary-mobile \.monthly-summary-stat dd\s*\{[^}]*align-self:\s*start;[^}]*margin-top:\s*8px;/s);
  assert.match(styles, /\.summary-mobile \.monthly-summary-stat small\s*\{[^}]*font-size:\s*0\.58rem;/s);
  assert.match(source, /rosterShiftRunPosition/);
  assert.match(source, />Combine matching shifts</);
  assert.match(source, /checked=\{combineMatchingShifts\}/);
  assert.match(source, /typeof storedSettings\.combineMatchingShifts === "boolean"/);
  assert.match(source, /JSON\.stringify\(\{[\s\S]*?combineMatchingShifts,/s);
  assert.match(source, /shift-run-continues-previous/);
  assert.match(source, /shift-run-continues-next/);
  assert.match(source, /const joinsPrevious = combineMatchingShifts && Boolean\(primaryShiftClass\) &&\s*shiftRun\.continuesPrevious;/s);
  assert.match(source, /const joinsNext = combineMatchingShifts && Boolean\(primaryShiftClass\) &&\s*shiftRun\.continuesNext;/s);
  assert.doesNotMatch(source, /previousKey !== selectedDate|nextKey !== selectedDate/);
  assert.match(styles, /\.day-cell\.shift-event:is\(\.today, \.selected\):is\(\.shift-run-continues-previous, \.shift-run-continues-next\)\s*\{[^}]*animation:\s*none;[^}]*border-color:\s*transparent;[^}]*box-shadow:\s*none;/s);
  assert.match(styles, /\.day-cell\.shift-event:is\(\.today, \.selected\):is\(\.shift-run-continues-previous, \.shift-run-continues-next\) \.day-hit::before\s*\{[^}]*inset:\s*1px;[^}]*border-radius:\s*9px;[^}]*animation:\s*joined-date-tile-pulse 1\.65s ease-in-out infinite;/s);
  assert.match(styles, /@keyframes joined-date-tile-pulse\s*\{[\s\S]*?inset 0 0 18px[\s\S]*?50%\s*\{[\s\S]*?inset 0 0 30px/s);
  assert.doesNotMatch(styles, /date-marker-pulse/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.day-cell\.shift-event:is\(\.today, \.selected\):is\(\.shift-run-continues-previous, \.shift-run-continues-next\)\s*\{[^}]*box-shadow:\s*none;[^}]*\}[\s\S]*?\.day-cell\.shift-event:is\(\.today, \.selected\):is\(\.shift-run-continues-previous, \.shift-run-continues-next\) \.day-hit::before\s*\{[^}]*animation:\s*none !important;[^}]*inset 0 0 20px/s);
  assert.match(styles, /\.day-cell\.shift-event\s*\{[^}]*border-color:\s*color-mix\(in srgb, var\(--event-ink\) 34%, transparent\);/s);
  assert.match(styles, /\.day-cell\.shift-run-continues-previous,\s*\.day-cell\.shift-run-continues-next\s*\{[^}]*border-color:\s*transparent;/s);
  assert.match(styles, /\.day-cell\.shift-run-continues-next\s*\{[^}]*margin-right:\s*-2px;[^}]*border-right-color:\s*transparent;/s);
  assert.doesNotMatch(styles, /\.day-cell\.shift-run-continues-next::after/);
  assert.doesNotMatch(styles, /\.day-cell,\s*\.day-cell:last-child\s*\{[^}]*border-radius:/s);
  assert.match(styles, /@media \(max-width: 899px\)[\s\S]*?\.day-cell\s*\{[^}]*margin:\s*0;[^}]*border-radius:\s*8px;[^}]*\}[\s\S]*?\.day-cell:last-child\s*\{[^}]*margin-right:\s*0;[^}]*\}[\s\S]*?\.day-cell\.shift-run-continues-next\s*\{[^}]*margin-right:\s*-4px;[^}]*\}/s);
  assert.match(styles, /\.layout-setting input:checked\s*\{[^}]*background:\s*var\(--accent\);/s);
  assert.doesNotMatch(source, /mobile-remark-indicator|mobile-event-summary\$\{remark/);
  assert.doesNotMatch(source, /chip-dot/);
  assert.match(pdfReaderSource, /pdfjs-dist\/legacy\/build\/pdf\.mjs/);
  assert.match(pdfReaderSource, /import "pdfjs-dist\/legacy\/build\/pdf\.worker\.min\.mjs"/);
  assert.doesNotMatch(pdfReaderSource, /GlobalWorkerOptions|pdfWorkerUrl|\?url/);
  assert.equal(packageJson.dependencies["pdfjs-dist"], "5.4.624");
  assert.match(pdfReaderSource, /typeof file\.arrayBuffer === "function"/);
  assert.match(pdfReaderSource, /new FileReader\(\)/);
  assert.match(pdfReaderSource, /readRosterPdf/);
  assert.match(pdfDomainSource, /parseIvuPlanTextItems/);
  assert.match(syncSource, /AES-GCM/);
  assert.match(syncSource, /pika-calendar-public-sync-000001/);
  assert.match(syncSource, /\/api\/shared-calendar/);
  assert.match(sharedApiSource, /pika-calendar-public-shared-v2/);
  assert.doesNotMatch(sharedApiSource, /searchParams\.get\("id"\)/);
  assert.match(legacyApiSource, /searchParams\.get\("id"\)/);
  assert.match(schemaSource, /sqliteTable\("calendars"/);
  for (const tone of ["early", "late", "night", "rest"]) {
    assert.match(styles, new RegExp(`--shift-${tone}-ink`));
    assert.match(styles, new RegExp(`--shift-${tone}-bg`));
  }
  assert.match(styles, /:root\s*\{[^}]*--bg:\s*#eff3f7;[^}]*--remark-dot:\s*#e6a20d;[^}]*color-scheme:\s*only light;/);
  const pikaMobileTheme = styles.slice(styles.indexOf("/* Mobile Pika Salary theme"));
  assert.ok(pikaMobileTheme.length > 0, "mobile Pika family theme must be present");
  assert.match(pikaMobileTheme, /@media \(max-width: 899px\)\s*\{\s*:root\s*\{[^}]*--bg:\s*#eef7e8;[^}]*--text:\s*#1b3045;[^}]*--work:\s*#287444;[^}]*--header-accent:\s*#287444;/);
  assert.match(pikaMobileTheme, /\.topbar\s*\{[^}]*border-radius:\s*29px;[^}]*background:[^}]*#9acf94[^}]*#d7a8d8/s);
  assert.match(pikaMobileTheme, /\.month-swipe-panel > \.month-card\s*\{[^}]*border-radius:\s*23px;[^}]*background-image:[^}]*#d7a8d8[^}]*#9acf94/s);
  assert.match(pikaMobileTheme, /\.summary-mobile\.monthly-shift-summary\s*\{[^}]*#d7a8d8/s);
  assert.match(pikaMobileTheme, /\.salary-received-panel\.summary-mobile\s*\{[^}]*#9acf94/s);
  assert.match(pikaMobileTheme, /\.agenda-add,[\s\S]*?\.primary-button,[\s\S]*?\.personal-day-add\s*\{[^}]*linear-gradient\(135deg, #287444, #205c38\)/s);
  assert.match(serviceWorker, /my-calendar-v67/);
  assert.match(serviceWorker, /includeUncontrolled: true/);
  assert.match(serviceWorker, /try[\s\S]*?await client\.navigate\(client\.url\);[\s\S]*?catch/);
  assert.match(serviceWorker, /client\.navigate\(client\.url\)/);
  assert.match(source, /controllerchange/);
  assert.match(source, /updateViaCache: "none"/);
  assert.match(source, /pageshow/);
  assert.match(source, /visibilitychange/);
  assert.match(source, /registration\.update\(\)/);
  assert.match(serviceWorker, /pathname\.startsWith\("\/api\/"\)/);

  for (const [filename, size, colorType] of [
    ["pika-calendar-192.png", 192, 6],
    ["pika-calendar-512.png", 512, 6],
    ["pika-calendar-maskable-192.png", 192, 2],
    ["pika-calendar-maskable-512.png", 512, 2],
    ["pika-calendar-apple-180.png", 180, 2],
  ]) {
    const [exported, original] = await Promise.all([
      readFile(path.join(clientRoot, "icons", filename)),
      readFile(path.join(projectRoot, "public", "icons", filename)),
    ]);
    assert.deepEqual(exported, original, `${filename} must be exported without changes`);
    assert.equal(exported.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.deepEqual([exported.readUInt32BE(16), exported.readUInt32BE(20)], [size, size]);
    assert.equal(exported[25], colorType, `${filename} must use the intended alpha format`);
  }

  await Promise.all([
    access(path.join(clientRoot, "og.png")),
    access(path.join(clientRoot, "_headers")),
    access(path.join(clientRoot, "ocr", "worker.min.js")),
    access(path.join(clientRoot, "ocr", "core", "tesseract-core-lstm.wasm.js")),
    access(path.join(clientRoot, "ocr", "core", "tesseract-core-simd-lstm.wasm.js")),
    access(path.join(clientRoot, "ocr", "core", "tesseract-core-relaxedsimd-lstm.wasm.js")),
    access(path.join(clientRoot, "ocr", "lang", "eng.traineddata.gz")),
  ]);

  const staticAssets = await readdir(path.join(clientRoot, "_next", "static"), { recursive: true });
  const pdfAsset = staticAssets.find((asset) => /roster-pdf-reader-.+\.js$/i.test(asset));
  assert.ok(pdfAsset);
  const pdfBundle = await readFile(path.join(clientRoot, "_next", "static", pdfAsset), "utf8");
  assert.match(pdfBundle, /5\.4\.624/);
  assert.doesNotMatch(pdfBundle, /6\.2\.108/);
});

test("calculates ISO week numbers across year boundaries", async () => {
  const source = await readFile(path.join(projectRoot, "app", "page.tsx"), "utf8");
  const match = source.match(/function isoWeekNumber\(date: Date\) \{[\s\S]*?\n\}/);
  assert.ok(match, "isoWeekNumber helper should be present");
  const runnable = match[0].replace("date: Date", "date");
  const isoWeekNumber = Function(`return (${runnable})`)();

  assert.equal(isoWeekNumber(new Date(2020, 11, 28)), 53);
  assert.equal(isoWeekNumber(new Date(2021, 0, 3)), 53);
  assert.equal(isoWeekNumber(new Date(2021, 0, 4)), 1);
  assert.equal(isoWeekNumber(new Date(2026, 7, 3)), 32);
});

test("uses a spacious icon-led calendar sidebar", async () => {
  const [source, styles] = await Promise.all([
    readFile(path.join(projectRoot, "app", "page.tsx"), "utf8"),
    readFile(path.join(projectRoot, "app", "globals.css"), "utf8"),
  ]);

  assert.match(source, /className="menu-action-icon menu-action-icon-import"/);
  assert.match(source, /className="menu-action-icon menu-action-icon-shared"/);
  assert.match(source, /className="menu-action-icon menu-action-icon-external"/);
  assert.match(source, /className="menu-action-icon menu-action-icon-settings"/);
  assert.match(source, /className="menu-action-copy"><strong>Import roster file<\/strong>/);
  assert.match(source, /onClick=\{chooseRosterFile\}/);
  assert.match(source, /className="menu-row shared-roster-action"[\s\S]*?onClick=\{openRosterArchive\}/);
  assert.match(source, /setSettingsOpen\(\(current\) => !current\)/);
  assert.match(styles, /\.menu-drawer\s*\{[^}]*width:\s*min\(68vw, 300px\);[^}]*background:\s*color-mix\(in srgb, var\(--surface-raised\) 88%, var\(--bg\)\);/s);
  assert.match(styles, /\.menu-drawer \.menu-import-row,[\s\S]*?\.menu-drawer \.shared-roster-action,[\s\S]*?\.menu-drawer \.settings-toggle\s*\{[^}]*grid-template-columns:\s*30px minmax\(0, 1fr\) 24px;[^}]*min-height:\s*76px;[^}]*border:\s*0;[^}]*background:\s*transparent;/s);
  assert.match(styles, /\.menu-drawer \.menu-action-icon\s*\{[^}]*stroke:\s*currentColor;/s);
  assert.match(styles, /\.menu-drawer \.menu-action-copy strong\s*\{[^}]*color:\s*var\(--text\);/s);
  assert.match(styles, /\.menu-drawer \.settings-section\s*\{[^}]*border-bottom:\s*0;/s);
});

test("uses the purple segmented swipe-first calendar header", async () => {
  const [source, styles] = await Promise.all([
    readFile(path.join(projectRoot, "app", "page.tsx"), "utf8"),
    readFile(path.join(projectRoot, "app", "globals.css"), "utf8"),
  ]);

  assert.match(source, /<label className="month-title">[\s\S]*?className="month-title-input"[\s\S]*?type="month"[\s\S]*?onChange=\{\(event\) => chooseMonth\(event\.currentTarget\.value\)\}/);
  assert.doesNotMatch(source, /className="month-heading-icon"/);
  assert.match(source, /className="month-title-name"[\s\S]*?className="month-title-year"/s);
  assert.doesNotMatch(source, /className="month-heading-divider"/);
  assert.match(source, /className="calendar-switcher"[\s\S]*?className="salary-calculator-trigger"[\s\S]*?\(\["work", "estimate", "personal"\] as const\)\.map/s);
  assert.match(source, /data-has-calculator=\{activeCalendar !== "personal"\}/);
  assert.match(source, /kind === "estimate" \? "Work Estimate"/);
  assert.match(source, /if \(isEstimate\) \{\s*return \(\s*<EstimateCell/);
  assert.match(source, /isEstimate \? <WorkEstimatePanel planner=\{planner\} \/> : \(\s*<aside/);
  assert.match(source, /function chooseMonth\(value: string\)[\s\S]*?setView\(\{ year, month: month - 1 \}\)[\s\S]*?setSelectedDate\(dateKey\(nextSelection\)\)/);
  assert.match(source, /className="icon-button search-button"[\s\S]*?aria-label="Search events"[\s\S]*?className="search-glyph"/);
  assert.match(source, /className="calendar-switcher"[\s\S]*?aria-label="Calendar mode"[\s\S]*?setActiveCalendar\(kind\)[\s\S]*?aria-pressed=\{activeCalendar === kind\}/);
  assert.match(source, /className="day-hit"[\s\S]*?onClick=\{\(\) => chooseDay\(day\)\}/);
  assert.match(source, /className="agenda-add"[\s\S]*?openCreate\(selectedDate\)/);
  assert.doesNotMatch(source, /floating-add/);
  assert.doesNotMatch(styles, /\.floating-add/);
  assert.doesNotMatch(source, /monthPickerOpen|month-picker-dialog|month-dialog|Show month|Close month picker|className="today-button"|className="month-navigation"|aria-label="Previous month"|aria-label="Next month"|mode-dot|small-caret/);
  assert.match(source, /onPointerDown=\{handlePointerDown\}/);
  assert.match(source, /onPointerMove=\{handlePointerMove\}/);
  assert.match(source, /onPointerUp=\{handlePointerUp\}/);
  assert.match(source, /onPointerCancel=\{handlePointerCancel\}/);
  assert.match(source, /swipePanels\.map\(\(panel\) =>/);
  assert.match(source, /positionMonthTrack\(gesture\.offset, false\)/);
  assert.match(source, /translate3d\(calc\(-33\.333333% \+ \$\{offset\}px\), 0, 0\)/);
  assert.match(source, /Math\.abs\(gesture\.offset\) >= Math\.min\(72, width \* 0\.2\)/);
  assert.match(source, /resetMonthTrack\(true\)/);
  assert.match(source, /flushSync\(\(\) => changeMonth\(amount\)\)/);
  assert.doesNotMatch(source, /monthMotion|month-slide-/);
  assert.match(styles, /\.topbar-main\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*44px minmax\(0, 1fr\) 44px;/s);
  assert.match(styles, /\.calendar-app\s*\{[^}]*overflow-y:\s*auto;[^}]*overscroll-behavior-y:\s*contain;/s);
  assert.match(styles, /@media \(max-width: 899px\)[\s\S]*?\.calendar-app\s*\{[^}]*scrollbar-width:\s*none;[^}]*-ms-overflow-style:\s*none;/s);
  assert.match(styles, /\.calendar-app::-webkit-scrollbar\s*\{[^}]*display:\s*none;[^}]*width:\s*0;[^}]*height:\s*0;/s);
  assert.match(styles, /\.topbar\s*\{[^}]*margin:\s*max\(10px, env\(safe-area-inset-top\)\)[^}]*padding:\s*16px 12px 14px;[^}]*border-radius:\s*24px;/s);
  assert.match(styles, /\.calendar-toolbar\s*\{[^}]*margin-top:\s*18px;/s);
  assert.match(styles, /@media \(min-width: 900px\)[\s\S]*?\.calendar-app\s*\{[^}]*overflow:\s*hidden;/s);
  assert.match(styles, /\.month-title-input\s*\{[^}]*position:\s*absolute;[^}]*inset:\s*0;[^}]*opacity:\s*0;/s);
  assert.doesNotMatch(styles, /\.month-dialog/);
  assert.match(styles, /\.month-grid\s*\{[^}]*touch-action:\s*pan-y;/s);
  assert.match(styles, /\.month-card\s*\{[^}]*grid-template-rows:\s*36px minmax\(0, 1fr\);[^}]*min-height:\s*100%;/s);
  assert.match(styles, /\.month-grid\s*\{[^}]*grid-template-rows:\s*repeat\(6, minmax\(62px, 1fr\)\);/s);
  assert.match(styles, /\.month-swipe-viewport\s*\{[^}]*height:\s*100%;[^}]*min-height:\s*100%;[^}]*overflow:\s*hidden;[^}]*touch-action:\s*pan-y;/s);
  assert.match(styles, /\.month-swipe-track\s*\{[^}]*display:\s*flex;[^}]*width:\s*300%;[^}]*height:\s*100%;[^}]*min-height:\s*100%;[^}]*transform:\s*translate3d\(-33\.333333%, 0, 0\);[^}]*will-change:\s*transform;/s);
  assert.match(styles, /\.month-swipe-panel\s*\{[^}]*flex:\s*0 0 33\.333333%;[^}]*width:\s*33\.333333%;[^}]*height:\s*100%;[^}]*min-height:\s*100%;/s);
  assert.doesNotMatch(styles, /month-slide-from-|\.month-card\.month-slide-/);
  assert.match(styles, /\.calendar-switcher button\.active\s*\{[^}]*background:\s*var\(--header-accent\);/s);
  assert.doesNotMatch(styles, /\.month-heading-icon\s*\{/);
  assert.match(styles, /\.month-title-year\s*\{[^}]*color:\s*var\(--text\);/s);
  assert.match(styles, /\.month-heading\s*\{[^}]*padding-top:\s*8px;/s);
  assert.match(styles, /\.month-title\s*\{[^}]*font-weight:\s*700;/s);
  assert.doesNotMatch(styles, /\.month-heading-divider\s*\{/);
  assert.match(styles, /\.topbar::before,[\s\S]*?\.topbar::after\s*\{[^}]*pointer-events:\s*none;/s);
  assert.match(styles, /\.calendar-switcher\[data-has-calculator="false"\]\s*\{[^}]*grid-template-columns:\s*(?:minmax\(0, [\d.]+fr\)\s*){3};/s);
});

test("references only files present in the exported site", async () => {
  const html = await readFile(path.join(clientRoot, "index.html"), "utf8");
  const references = [
    ...html.matchAll(/<(?:link|script)\b[^>]*(?:href|src)="(\/[^"]+)"/gi),
  ].map((match) => match[1].split("?")[0]);

  assert.ok(references.length > 0);
  await Promise.all(
    [...new Set(references)].map((reference) =>
      access(path.join(clientRoot, reference.replace(/^\//, ""))),
    ),
  );
});
