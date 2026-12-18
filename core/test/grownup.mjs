/* THE GROWN-UP ZONE LAYOUT (owner, 14 Dec 2026: G1–G9, "Weekly report").

   G1 the Overview is a summary: no report table on it, one line for each part
      of last week's report, the four tiles, "Needs you", the coach's read.
   G2 the app version sits beside the title on every tab.
   G3 the whole report has its own Weekly report tab, with the parent email.
   G4 the standing rules are on Coaching, word for word, not on the Overview.
   G5 good news is green with a tick: no red dot, no warning colour.
   G6 the tabs wrap onto rows on a phone: none is hidden off the edge.
   G7 the split check is in "Needs you" only on Friday and Saturday, and not
      once Saturday's is saved.
   G8 Analytics is six folding groups, closed until opened; an opened group
      stays open across a redraw.
   G9 the Move Library is one line per move; a move opens to its photo, video
      and cues. */
import { store, data, gvm, gscreen } from "./harness.mjs";

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };
const same = (a, b, msg) => ok(a === b, msg + " (got " + JSON.stringify(a) + ", wanted " + JSON.stringify(b) + ")");

localStorage.clear(); store.migrate();
const draw = (tab, extra = {}) => {
  const vm = gvm.buildGrownupVM({ gsScope: "week", grownupTab: tab, isWide: true, appVersion: "splash-v48", ...extra });
  return { vm, html: gscreen.grownupScreen({ ...vm, grownupUnlocked: true }) };
};
const TABS = ["overview", "report", "analytics", "coaching", "formcheck", "library", "settings"];

/* ---- G2, G3, G6: the header and the tabs, on every tab ---- */
for (const tab of TABS) {
  const { vm, html } = draw(tab);
  same(vm.tabs.map(t => t.key).join(), TABS.join(), tab + ": seven tabs, Weekly report second");
  same(vm.tabs.find(t => t.key === "report").label, "Weekly report", tab + ": the tab reads Weekly report");
  ok(/data-app-version-chip="1"[^>]*>APP v48</.test(html), tab + ": APP v48 beside the title");
  const bar = (html.match(/<div style="([^"]*)" data-tab-scroll="1">/) || [])[1] || "";
  ok(/display:grid/.test(bar) && !/overflow-x/.test(bar), tab + ": the tabs wrap onto rows, nothing scrolls off the edge");
}
ok(/APP VERSION NOT KNOWN YET/.test(gscreen.grownupScreen({ ...gvm.buildGrownupVM({ gsScope: "week", grownupTab: "overview", isWide: true }), grownupUnlocked: true })),
   "no cache yet: the chip says the version is not known yet");
ok(/data-app-version style/.test(draw("settings").html), "Settings keeps its version line too");

/* ---- G1, G5: the Overview ---- */
{
  const { vm, html } = draw("overview");
  ok(!/<table/.test(html) && !/data-report-tables="1"/.test(html) && !/data-weekly-report="1"/.test(html), "Overview: no report table on it");
  ok(/data-ov-brief="1"/.test(html), "Overview: the Last week card");
  same((html.match(/data-ov-line="(days|time|stretch|moves|recovery|steps|split|body|answers)"/g) || []).length, 9,
    "Overview: one line for each of the nine report parts");
  ok(/data-action="setGuTab" data-arg="report"/.test(html), "Overview: Full report opens the Weekly report tab");
  same((html.match(/<div style="background:var\(--[a-z0-9-]+\);border-radius:var\(--radius-lg\);padding:14px 8px;text-align:center;">/g) || []).length, 4,
    "Overview: the four tiles stay");
  ok(/data-ov-needs="1"/.test(html) && /Coach's read/.test(html), "Overview: Needs you and the coach's read");
  ok(!/data-input="parentEmail"/.test(html) && !/data-standing-rules="1"/.test(html), "Overview: no parent email and no standing rules");
  ok(/data-ov-status="clear"/.test(html) && /✅ <\/span>|✅<\/span>/.test(html.replace(/\s+</g, "<")) && !/🔴/.test(html),
     "Overview: all clear is one green line with a tick, no red dot (G5)");
  ok(!/background:var\(--sun-wash\)[^"]*"[^>]*>\s*<span[^>]*>✅/.test(html), "Overview: no tick on the warning colour");
  ok(vm.overview && Array.isArray(vm.overview.brief) && vm.overview.brief.length === 9, "the VM carries the nine lines");
}
{
  const an = draw("analytics").html;
  ok(!/🔴<\/span>\s*<span[^>]*>No stop-rule events/.test(an) && /✅<\/span>\s*<span[^>]*>No stop-rule events/.test(an),
     "Analytics: no stop-rule events reads with a tick, not a red dot (G5)");
}

/* ---- G3: the Weekly report tab ---- */
{
  const html = draw("report").html;
  ok(/data-weekly-report="1"/.test(html) && /data-report-tables="1"/.test(html) && /<table/.test(html), "Weekly report: every table is here");
  ok(/data-input="parentEmail"/.test(html) && /data-action="saveParentEmail"/.test(html), "Weekly report: with the parent email it goes to");
}

/* ---- G4: the standing rules on Coaching, word for word ---- */
{
  const html = draw("coaching").html;
  const block = (html.split('data-standing-rules="1"')[1] || "");
  ok(data.STANDING_RULES.length > 0 && data.STANDING_RULES.every(r => block.includes(r)), "Coaching: every standing rule, word for word");
}

/* ---- G7: the split check in Needs you, Friday and Saturday only ---- */
{
  const base = draw("overview").vm;
  const split = (day, iso) => gvm.overviewNeeds(base, day, iso).filter(n => n.label === "Split check");
  for (const d of ["monday", "tuesday", "wednesday", "thursday", "sunday"]) same(split(d, "2026-09-23").length, 0, d + ": no split check line");
  ok(split("friday", "2026-09-25").length === 1 && /Tomorrow/.test(split("friday", "2026-09-25")[0].value), "Friday: due tomorrow");
  ok(split("saturday", "2026-09-26").length === 1 && /Today/.test(split("saturday", "2026-09-26")[0].value) && split("saturday", "2026-09-26")[0].tab === "coaching",
     "Saturday: today, and the line opens Coaching");
  const savedVm = { ...base, coaching: { ...base.coaching, splitCheck: { last: { iso: "2026-09-26" } } } };
  same(gvm.overviewNeeds(savedVm, "saturday", "2026-09-26").filter(n => n.label === "Split check").length, 0, "Saturday, once saved: gone");
  const asks = gvm.overviewNeeds({ ...base, coaching: { ...base.coaching, stepAsks: 2 } }, "monday", "2026-09-21");
  ok(asks.some(n => n.label === "Step-up asks" && n.value === "2 waiting" && n.tab === "coaching"), "a step-up ask is listed and opens Coaching");
}

/* ---- G8: Analytics in six closed groups that remember being opened ---- */
{
  const closed = draw("analytics").html;
  const folds = closed.match(/<details data-gu-fold="an-[a-z]+"( open)?>/g) || [];
  same(folds.length, 6, "Analytics: six groups");
  ok(folds.every(f => !/ open>/.test(f)), "Analytics: all closed until opened");
  const opened = draw("analytics", { guOpen: { "an-safety": true } }).html;
  ok(/<details data-gu-fold="an-safety" open>/.test(opened) && /<details data-gu-fold="an-load">/.test(opened),
     "an opened group is drawn open again, the others stay closed");
  ok(/Still tight after recovery|data-gu-fold="an-quality"/.test(closed), "the still-tight card lives in Analytics now");
  ok(/Coach's read/.test(closed) && /Is she trying/.test(closed) && /Quiz score trend/.test(closed), "every Analytics card is still there, inside its group");
}

/* ---- G9: the Move Library, one line per move ---- */
{
  const { vm, html } = draw("library");
  const moves = vm.libraryGroups.reduce((a, g) => a + g.moves.length, 0);
  const folds = html.match(/<details data-gu-fold="lib-[^"]*"( open)?>/g) || [];
  same(folds.length, moves, "Library: one fold per move");
  ok(folds.every(f => !/ open>/.test(f)), "Library: every move closed until tapped");
  same((html.match(/data-lib-move="1"/g) || []).length, moves, "and each opens to its photo, video and cues");
}

/* ---- G1: the Overview is short. Its size no longer grows with the week:
   nine fixed lines, not a table per move (measured here on an empty device;
   the browser check measures a full week). ---- */
{
  const words = draw("overview").html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  ok(words < 400, "Overview: under 400 words: " + words);
}

/* ---- Round breaks per block (17 Dec 2026): three steppers on Settings ---- */
{
  localStorage.clear(); store.migrate();
  const html = draw("settings").html;
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  for (const [label, key, val] of [["Rest between warm-up rounds", "warmupRoundRestSeconds", 10],
                                   ["Rest between main rounds", "mainRoundRestSeconds", 25],
                                   ["Rest between morning-stretch rounds", "roundRestSeconds", 15]]) {
    ok(text.includes(label + " − " + val + "s +"), "Settings: \"" + label + "\" shows " + val + " s");
    ok(html.includes('data-arg="' + key + '|-5|10|90"') && html.includes('data-arg="' + key + '|5|10|90"'),
       "Settings: " + label + " steps by 5, from 10 to 90");
  }
  ok(!/Rest between rounds/.test(text), "Settings: the one \"Rest between rounds\" stepper is gone");
  ok(text.includes("Rest between moves") && text.includes("Rest between sections"), "Settings: the moves and sections steppers stay");
  store.updateSettings({ mainRoundRestSeconds: 30 });
  ok(draw("settings").html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").includes("Rest between main rounds − 30s +"), "Settings: a changed main round rest shows");
  localStorage.clear(); store.migrate();
}

console.log(`✓ grown-up zone layout passed (${passed} assertions)`);
