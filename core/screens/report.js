/* ============================================================
   THE WEEK'S REPORT, DRAWN (13 Dec 2026: R2, R4).

   - reportTables: the report's tables, the same on her "My week" screen, in
     the Grown-up Zone and in the file she sends. Real tables, at most four
     columns, short cells; never text lined up with spaces.
   - myWeekScreen: her "My week" layer. Send sits at the bottom and is
     enabled only once she has scrolled to the bottom.
   - reportFile: the one self-contained HTML file she sends (no app styles,
     no scripts, no pictures).
   - sittingSummaryCard: the finish screen's plan vs real summary.
   Every text is escaped: move names and her answers are stored data.
   ============================================================ */
import { escapeHtml as esc, kidButton } from "../util.js";

const CELL = "padding:7px 8px;text-align:left;vertical-align:top;border-bottom:1px solid var(--hairline,#dde3ea);overflow-wrap:break-word;";

function table(sec) {
  const hasHead = (sec.head || []).some(Boolean);
  const notes = sec.notes || [];
  const body = (sec.rows || []).map((row, i) => `
        <tr>${row.map((c, j) => `<td style="${CELL}${j ? (String(c).length <= 12 ? "white-space:nowrap;" : "") : "font-weight:800;"}">${esc(c)}${j === 0 && notes[i] ? `<div style="font-size:13px;font-weight:700;color:var(--ink-soft,#4a5560);margin-top:2px;">${esc(notes[i])}</div>` : ""}</td>`).join("")}</tr>`).join("");
  const foot = sec.foot ? `<tr>${sec.foot.map(c => `<td style="${CELL}font-weight:900;border-bottom:none;">${esc(c)}</td>`).join("")}</tr>` : "";
  return `
      <table data-report-table="${esc(sec.key || "")}" style="width:100%;border-collapse:collapse;font-size:14px;line-height:1.35;color:var(--ink,#1d2730);table-layout:auto;">
        ${hasHead ? `<thead><tr>${sec.head.map(h => `<th scope="col" style="${CELL}font-size:13px;font-weight:900;color:var(--ink-soft,#4a5560);border-bottom:2px solid var(--hairline,#dde3ea);">${esc(h)}</th>`).join("")}</tr></thead>` : ""}
        <tbody>${body}${foot}</tbody>
      </table>`;
}

function section(sec) {
  const rows = sec.rows || [];
  return `
    <section data-report-section="${esc(sec.key || "")}" style="margin:0 0 18px;">
      <h3 style="font-family:var(--font-display,inherit);font-size:17px;font-weight:700;margin:0 0 6px;color:var(--ink,#1d2730);">${esc(sec.title)}</h3>
      ${rows.length ? table(sec) : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft,#4a5560);">${esc(sec.empty || "None this week.")}</div>`}
      ${(sec.extra || []).map(t => `<div style="font-size:13px;font-weight:800;color:var(--ink-soft,#4a5560);margin-top:6px;">${esc(t)}</div>`).join("")}
    </section>`;
}

/* A short cell (a number, "3 of 4", "23 → 29") keeps to one line; a longer
   one wraps, so no table is wider than a phone. */

/* ONE SESSION, FOLDED (F4, 14 Dec 2026): a week lists about 280 move rows, so
   each session is one line — "Sun · Recovery · 23 → 32 min" — that opens its
   move table on a tap. A session that ran over its plan starts open
   (`open`, see weekReport). */
function sittingFold(s) {
  const line = s.title + " · " + (s.planMin != null ? s.planMin + " → " : "") + s.realMin + " min";
  return `
    <details data-report-sitting="1"${s.open ? " open" : ""} style="margin:0 0 8px;">
      <summary style="min-height:48px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 14px;background:var(--surface-2,#f3f6f9);border:1.5px solid var(--hairline,#dde3ea);border-radius:var(--radius-md,12px);cursor:pointer;font-weight:900;font-size:15px;color:var(--ink,#1d2730);">
        <span>${esc(line)}</span>
        <span aria-hidden="true" style="font-size:13px;font-weight:800;color:var(--ink-soft,#4a5560);">${s.rows.length} moves ▾</span>
      </summary>
      <div style="margin-top:6px;">${table({ key: "sitting", head: ["Move", "Plan", "Real", "Why"], rows: s.rows })}</div>
    </details>`;
}

/* The report's tables. `grownup` adds the per-sitting tables and the repeat
   list (R4); her screen and the file show the week's tables only. */
export function reportTables(model, { grownup = false } = {}) {
  if (!model) return "";
  let html = model.sections.map(section).join("");
  if (grownup) {
    html += section({ key: "repeats", ...model.grownup.repeats, empty: "No move ran over or fell short more than once." });
    html += `<h3 style="font-family:var(--font-display,inherit);font-size:17px;font-weight:700;margin:4px 0 6px;color:var(--ink,#1d2730);">Each session, move by move</h3>`
      + (model.grownup.sittings.length ? model.grownup.sittings.map(sittingFold).join("")
        : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft,#4a5560);">No sessions this week.</div>`);
  }
  return html;
}

/* HER "MY WEEK" SCREEN (R2): she reads her week, then she sends it. A layer
   over the app, like the Quiz Deck: Close at the top, the tables, Send at the
   very bottom — disabled until she has reached the bottom (the scroll
   listener in core/main.js, `myWeekAtEnd`). */
export function myWeekScreen(vm) {
  if (!vm) return "";
  const m = vm.model;
  const sendOn = !!vm.atEnd && !vm.sent;
  return `
  <div data-my-week="1" role="dialog" aria-modal="true" aria-label="My week" style="position:fixed;inset:0;z-index:60;background:var(--surface,#fff);display:flex;flex-direction:column;">
    <div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--hairline,#dde3ea);">
      <div style="flex:1;min-width:0;">
        <div style="font-family:var(--font-display,inherit);font-weight:700;font-size:20px;color:var(--ink);">📬 My week</div>
        <div style="font-size:13px;font-weight:800;color:var(--ink-soft);">${esc(m.range.label)}</div>
      </div>
      <button type="button" data-action="closeMyWeek" style="${kidButton("neutral")}padding:0 18px;">Close</button>
    </div>
    <div data-my-week-scroll="1" style="flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:14px 16px 28px;">
      <div style="max-width:720px;margin:0 auto;">
        <div style="font-size:15px;font-weight:800;color:var(--ink);margin-bottom:14px;line-height:1.4;">Read your week first. The Send button is at the bottom.</div>
        ${reportTables(m)}
        <div data-my-week-end="1" style="display:flex;flex-direction:column;align-items:center;gap:8px;padding-top:6px;">
          ${vm.sent ? `<div role="status" style="font-size:15px;font-weight:900;color:var(--mint-ink);">📬 Sent ✓</div>`
            : `<div data-my-week-hint="1" style="font-size:13px;font-weight:800;color:var(--ink-soft);text-align:center;">${sendOn ? "All read — send it to a grown-up." : "Scroll to the bottom to send."}</div>`}
          ${vm.note ? `<div role="status" style="font-size:13px;font-weight:800;color:var(--ink-soft);text-align:center;">${esc(vm.note)}</div>` : ""}
          ${vm.sent ? "" : `<button type="button" data-action="sendMyWeek" ${sendOn ? "" : "disabled aria-disabled=\"true\""} style="${kidButton("primary")}padding:0 22px;${sendOn ? "" : "opacity:0.45;cursor:not-allowed;"}">📬 Send to a grown-up</button>`}
        </div>
      </div>
    </div>
  </div>`;
}

/* THE FILE SHE SENDS (R2): one HTML page, styles inline in a <style> block,
   readable on any phone; the 5-line summary first, then the tables. */
export function reportFile(model) {
  const css = "body{font-family:-apple-system,system-ui,'Segoe UI',Roboto,sans-serif;margin:0;padding:16px;color:#1d2730;background:#fff;}"
    + "main{max-width:720px;margin:0 auto;}h1{font-size:20px;margin:0 0 4px;}h3{font-size:17px;}"
    + "ul{padding-left:20px;font-size:15px;line-height:1.5;}";
  return "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">"
    + "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">"
    + "<title>" + esc(model.subject) + "</title><style>" + css + "</style></head><body><main>"
    + "<h1>" + esc(model.subject) + "</h1>"
    + "<ul>" + model.summary.map(l => "<li>" + esc(l) + "</li>").join("") + "</ul>"
    + reportTables(model)
    + "</main></body></html>\n";
}

/* THE FINISH SCREEN'S SUMMARY (R4): plan vs real minutes, her holds as
   "x of n full", and the 3 moves furthest over plan with the main reason. */
export function sittingSummaryCard(sum) {
  if (!sum) return "";
  return `
    <div data-sitting-summary="1" style="display:flex;flex-direction:column;gap:8px;background:var(--surface);border-radius:var(--radius-lg);padding:16px 20px;box-shadow:var(--shadow-soft);max-width:600px;width:100%;box-sizing:border-box;text-align:left;">
      <div style="font-family:var(--font-display);font-weight:600;font-size:18px;color:var(--ink);">Your time today ⏱️</div>
      <table style="width:100%;border-collapse:collapse;font-size:15px;color:var(--ink);">
        <tbody>
          <tr><td style="${CELL}font-weight:800;">Minutes</td><td style="${CELL}white-space:nowrap;">${sum.planMin != null ? "plan " + sum.planMin + " → " : ""}real ${sum.realMin}</td></tr>
          <tr><td style="${CELL}font-weight:800;">Full ${esc(sum.holdWord)}</td><td style="${CELL}white-space:nowrap;">${sum.full} of ${sum.total}</td></tr>
        </tbody>
      </table>
      ${sum.over.length ? `
      <div style="font-size:13px;font-weight:900;color:var(--ink-soft);margin-top:4px;">Most over plan</div>
      <table data-summary-over="1" style="width:100%;border-collapse:collapse;font-size:14px;color:var(--ink);">
        <thead><tr><th scope="col" style="${CELL}font-size:13px;">Move</th><th scope="col" style="${CELL}font-size:13px;">Over</th><th scope="col" style="${CELL}font-size:13px;">Why</th></tr></thead>
        <tbody>${sum.over.map(o => `<tr><td style="${CELL}font-weight:800;">${esc(o.name)}</td><td style="${CELL}white-space:nowrap;">${esc(o.over)}</td><td style="${CELL}white-space:nowrap;">${esc(o.why)}</td></tr>`).join("")}</tbody>
      </table>` : `<div style="font-size:14px;font-weight:800;color:var(--ink-soft);">Every move was on plan.</div>`}
    </div>`;
}
