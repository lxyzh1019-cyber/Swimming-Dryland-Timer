import { POSES } from "../data.js";
import { COPY, EMOJI, HERO_DECOR_LABEL } from "../sport.js";
/* ============================================================
   GROWN-UP ZONE screen — Overview / Analytics / Coaching /
   Move Library / Settings. Transcribed from the design; the
   Coaching tab is new (PR board, Independence Ladder, valgus
   gate, engagement systems — carried over from the old app).
   ============================================================ */

import { escapeHtml, imgWithFallbacks, photoSources, kidButton } from "../util.js";
/* The week table is the Progress screen's own (R4 PR 6) — one function, so the
   kid's table and the grown-up's can never drift apart. */
import { weekTable } from "./progress.js";
import { reportTables } from "./report.js";

/* EVERY STORED STRING ON THIS SCREEN GOES THROUGH HERE.

   The Progress screen has done this for a while; this one had not, and it is
   the screen that renders the most stored text — session titles, exercise
   names off the ledger, prize labels, the athlete's name, flag and stop-note
   narrative. All of it can arrive from a restored backup or from the cloud
   mirror, which is unauthenticated by an explicit owner decision (see the
   comments at the top of firestore.rules — that file names rendering stored
   text AS TEXT as the app's defence, and until now only half the app kept it).

   Applied to static strings too, where it is a no-op. A rule with exceptions is
   a rule somebody has to remember; this one is just "escape it". */
const esc = (v) => escapeHtml(v == null ? "" : String(v));

const card = (inner, extra = "") => `<div style="background:var(--surface);border:1.5px solid var(--hairline);border-radius:var(--radius-xl);padding:18px;box-shadow:var(--shadow-soft);${extra}">${inner}</div>`;
const secTitle = (t) => `<div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);color:var(--ink-soft);text-transform:uppercase;">${t}</div>`;
const divider = (t) => `
  <div style="display:flex;align-items:center;gap:12px;margin-top:8px;">
    <span style="font-family:var(--font-display);font-weight:600;font-size:19px;color:var(--ink);white-space:nowrap;flex-shrink:0;">${t}</span>
    <div style="flex:1;height:1.5px;background:var(--hairline);"></div>
  </div>`;
/* A FOLDING GROUP (G8, G9 — 14 Dec 2026): closed until a grown-up opens it;
   the open ones are remembered (state.guOpen, by data-gu-fold) so a redraw
   does not close them. The title is markup the caller wrote (entities). */
const guFold = (vm, key, title, inner, { small = false } = {}) => `
    <details data-gu-fold="${esc(key)}"${(vm.guOpen || {})[key] ? " open" : ""}>
      <summary style="min-height:${small ? 52 : 56}px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 16px;background:${small ? "var(--surface)" : "var(--surface-2)"};border:1.5px solid var(--hairline);border-radius:var(--radius-lg);cursor:pointer;list-style:none;">
        <span style="font-family:${small ? "var(--font-ui)" : "var(--font-display)"};font-weight:${small ? 900 : 600};font-size:${small ? 15 : 19}px;color:var(--ink);">${title}</span>
        <span aria-hidden="true" style="font-size:13px;font-weight:900;color:var(--ink-soft);">▾</span>
      </summary>
      <div style="display:flex;flex-direction:column;gap:14px;margin-top:12px;">${inner}</div>
    </details>`;

function flagsCard(a, scopeLabel) {
  return a.flags ? `
  <div style="background:var(--surface);border:2px solid var(--sun);border-radius:var(--radius-xl);padding:16px 18px;box-shadow:var(--shadow-soft);">
    ${secTitle("⚑ Watch list · " + scopeLabel)}
    ${a.flags.map(fl => `
      <div style="${fl.rowStyle}">
        <span style="font-size:18px;line-height:1;flex-shrink:0;">${esc(fl.icon)}</span>
        <span style="font-size:14px;font-weight:700;color:var(--ink);line-height:1.4;">${esc(fl.text)}</span>
      </div>`).join("")}
  </div>` : "";
}

function stopsCard(a, scopeLabel) {
  return a.hasStops ? `
  <div style="background:var(--stop-wash);border:2px solid var(--stop);border-radius:var(--radius-xl);padding:16px 18px;box-shadow:var(--shadow-soft);">
    <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);color:var(--stop-ink);text-transform:uppercase;">🔴 Stop-rule events · ${esc(scopeLabel)}</div>
    ${a.stopEvents.map(se => `
      <div style="display:flex;gap:10px;align-items:flex-start;margin-top:10px;">
        <span style="font-size:16px;line-height:1.3;flex-shrink:0;">🛑</span>
        <div style="flex:1;min-width:0;">
          <div style="font-size:14px;font-weight:900;color:var(--ink);">${esc(se.date)} · ${esc(se.move)}</div>
          <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.4;margin-top:2px;">${esc(se.note)}</div>
        </div>
      </div>`).join("")}
  </div>` : `
  <div style="display:flex;align-items:center;gap:10px;background:var(--mint-wash);border-radius:var(--radius-xl);padding:13px 18px;">
    <span style="font-size:17px;">✅</span>
    <span style="font-size:14px;font-weight:800;color:var(--mint-ink);">No stop-rule events · ${esc(scopeLabel)} — the stop rule wasn't needed.</span>
  </div>`;
}

function lightReportCard(title, sub, rows, has, withSub) {
  return card(`
    ${secTitle(title)}
    ${withSub ? `<div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">${sub}</div>` : `<div style="margin-bottom:14px;"></div>`}
    ${has ? `
    <div style="display:flex;flex-direction:column;gap:12px;">
      ${rows.map(ro => `
        <div>
          <div style="display:flex;align-items:center;gap:11px;">
            <span style="${ro.dotStyle}"></span>
            <span style="width:74px;font-size:14px;font-weight:900;color:var(--ink);flex-shrink:0;">${esc(ro.light)}</span>
            <div style="flex:1;height:12px;background:var(--surface-2);border-radius:8px;overflow:hidden;"><div style="${ro.barStyle}"></div></div>
            <span style="width:96px;font-size:13px;font-weight:800;color:var(--ink-soft);text-align:right;flex-shrink:0;">${esc(ro.ratio)}</span>
          </div>
          <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin:3px 0 0 85px;line-height:1.3;">${esc(ro.note)}</div>
        </div>`).join("")}
    </div>` : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft);">Not enough sessions yet — this fills in as the log grows.</div>`}`);
}

/* Two reports, deliberately separate. Grouping both by the executed light made
   an overridden day answer for the body check that it contradicted. */
function readinessCard(a, scopeLabel, withSub) {
  return lightReportCard(
    "Body Check → completion · " + scopeLabel,
    "Grouped by what her BODY asked for, before any grown-up moved it. Did the check read the day right? Bar = % of those sessions finished.",
    a.readinessOutcome, a.hasReadiness, withSub);
}

function loadCard(a, scopeLabel, withSub) {
  return lightReportCard(
    "Load actually trained · " + scopeLabel,
    "Grouped by the light the session actually RAN. What work did she really do? Bar = % of those sessions finished.",
    a.loadOutcome, a.hasLoadReport, withSub);
}

/* Where the two disagree — the override log. */
function overrideCard(a, scopeLabel) {
  if (!a.hasOverrides) return "";
  return card(`
    ${secTitle("Overrides · " + scopeLabel)}
    <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">Days a grown-up moved the light off what the body check suggested.</div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${a.overrideRows.map(o => `
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <span style="font-size:13px;font-weight:800;color:var(--ink-soft);width:64px;flex-shrink:0;">${esc(o.date)}</span>
          <span style="display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:900;color:var(--ink);">
            <span style="width:10px;height:10px;border-radius:50%;background:${o.fromColor};"></span>${esc(o.from)}
            <span style="color:var(--ink-soft);">→</span>
            <span style="width:10px;height:10px;border-radius:50%;background:${o.toColor};"></span>${esc(o.to)}
          </span>
          <span style="font-size:13px;font-weight:700;color:${o.raised ? "var(--stop-ink)" : "var(--ink-soft)"};flex:1 1 200px;">${esc(o.note)}</span>
        </div>`).join("")}
    </div>`);
}

/* The body map as history rather than a control — which is all it was while a
   single saved check was overwritten every morning. */
function bodyMapCard(a, scopeLabel) {
  if (!a.hasBodyMap) return "";
  return card(`
    ${secTitle("Body map · where it keeps hurting")}
    <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">Zones she has marked, most often first. A spot that keeps coming back is worth a coach's eye.</div>
    <div style="display:flex;flex-direction:column;gap:9px;">
      ${a.bodyMapTrend.map(z => `
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="${z.dotStyle}"></span>
          <span style="font-size:14px;font-weight:900;color:var(--ink);flex:1 1 auto;">${esc(z.label)}</span>
          <span style="font-size:13px;font-weight:700;color:var(--ink-soft);">${esc(z.note)}</span>
          <span style="font-size:13px;font-weight:700;color:var(--ink-soft);width:64px;text-align:right;flex-shrink:0;">${esc(z.last)}</span>
        </div>`).join("")}
    </div>`);
}

/* "Still tight" after recovery — the answers she gave after each recovery move. */
function stillTightCard(a, scopeLabel) {
  if (!a.hasStillTight) return "";
  return card(`
    ${secTitle("Still tight after recovery")}
    <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">Spots still tight after the extra rounds · ${esc(scopeLabel)}. Worth telling the coach or physio.</div>
    <div style="display:flex;flex-direction:column;gap:9px;">
      ${a.stillTight.map(t => `
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="width:10px;height:10px;border-radius:50%;flex-shrink:0;background:var(--coral);"></span>
          <span style="font-size:14px;font-weight:900;color:var(--ink);flex:1 1 auto;">${esc(t.label)}</span>
          <span style="font-size:13px;font-weight:700;color:var(--ink-soft);">${esc(t.note)}</span>
          <span style="font-size:13px;font-weight:700;color:var(--ink-soft);width:64px;text-align:right;flex-shrink:0;">${esc(t.last)}</span>
        </div>`).join("")}
    </div>`);
}

/* The grown-up's inputs: 48px tall, 16px text (iPad Safari zooms into less). */
const GU_INPUT = "min-height:48px;padding:10px 13px;border-radius:var(--radius-md);border:2px solid var(--hairline);font-size:16px;font-weight:800;color:var(--ink);background:var(--surface-2);box-sizing:border-box;font-family:var(--font-ui);";

/* WEEKLY REPORT (round 16 PR 2; R2 13 Dec 2026): the same tables she reads in
   "My week", read-only, with the per-session time table and the moves that
   ran over or fell short more than once. Only she sends the report; the
   parent email here fills the To of her fallback mail. */
function weeklyReportCard(vm) {
  const r = vm.report;
  if (!r) return "";
  return `<div data-weekly-report="1">${card(`
      ${secTitle("Weekly report · " + esc(r.rangeLabel))}
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin:4px 0 10px;line-height:1.4;">Monday to Sunday, from her saved records. On Monday it is last week's. She sends it from her "My week" screen.</div>
      <div data-report-tables="1">${reportTables(r.model, { grownup: true })}</div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;">
        <label style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:4px;">
          <span style="font-size:13px;font-weight:900;color:var(--ink-soft);text-transform:uppercase;letter-spacing:var(--ls-label);">Parent email</span>
          <input type="email" inputmode="email" autocomplete="email" value="${esc(r.email)}" placeholder="name@example.com" data-input="parentEmail" style="width:100%;${GU_INPUT}">
        </label>
        <button type="button" data-action="saveParentEmail" style="align-self:flex-end;${kidButton("neutral", { minH: 48, px: 15 })}padding:0 18px;">Save email</button>
      </div>
      ${r.emailNote ? `<div role="status" style="font-size:13px;font-weight:800;margin-top:6px;color:${r.emailNoteOk ? "var(--mint-ink)" : "var(--stop-ink)"};">${esc(r.emailNote)}</div>` : ""}`)}</div>`;
}

/* SPLIT CHECK (round 16 PR 2, D3): on Saturday a grown-up measures the splits
   after the stretch — cm from the hips to the floor. Inputs follow the PR
   board: data-input / data-key, read back by the Save action. */
function splitCheckCard(c) {
  const sc = c.splitCheck || {};
  const field = (key, label) => `
        <label style="display:flex;flex-direction:column;gap:4px;flex:1;min-width:110px;">
          <span style="font-size:13px;font-weight:900;color:var(--ink-soft);text-transform:uppercase;letter-spacing:var(--ls-label);">${label}</span>
          <input type="number" inputmode="decimal" min="0" step="0.5" placeholder="cm" data-input="split" data-key="${key}" style="width:100%;${GU_INPUT}">
        </label>`;
  return card(`
      ${secTitle("Split check")}
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin:4px 0 12px;line-height:1.4;">Saturday, after the morning stretch: cm from the hips to the floor. Leave a split blank if it was not measured.</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
        ${field("left", "Left front")}${field("right", "Right front")}${field("middle", "Middle")}
      </div>
      <button type="button" data-action="saveSplitCheck" style="margin-top:12px;${kidButton("primary", { minH: 48, px: 15 })}padding:0 20px;">Save split check</button>
      <div style="display:flex;flex-direction:column;gap:4px;margin-top:12px;font-size:14px;font-weight:800;color:var(--ink);" data-split-history="1">
        ${sc.lastLine ? `<span>Last: ${esc(sc.lastLine)}</span>` : `<span style="color:var(--ink-soft);">No split check yet.</span>`}
        ${sc.prevLine ? `<span style="color:var(--ink-soft);">Before: ${esc(sc.prevLine)}</span>` : ""}
      </div>`);
}

/* ONE SUMMARY LINE (G1): icon, label, value; the label sits above the value
   on a phone and beside it on an iPad. A line that needs a look is in the
   warning ink; one that opens a tab is a button. */
const ovLine = (l) => {
  const inner = `
          <span style="font-size:16px;flex-shrink:0;width:24px;" aria-hidden="true">${l.icon}</span>
          <span style="flex:1;min-width:0;display:flex;flex-wrap:wrap;column-gap:10px;row-gap:2px;align-items:baseline;">
            <span style="flex:0 0 170px;font-size:13px;font-weight:900;color:var(--ink-soft);text-transform:uppercase;letter-spacing:var(--ls-label);">${esc(l.label)}</span>
            <span style="flex:1 1 220px;font-size:15px;font-weight:800;color:${l.warn ? "var(--sun-ink)" : "var(--ink)"};line-height:1.35;">${esc(l.value)}${l.tab ? " ›" : ""}</span>
          </span>`;
  const row = "display:flex;gap:8px;align-items:baseline;padding:9px 0;border-top:1.5px solid var(--hairline);";
  return l.tab
    ? `<button type="button" data-action="setGuTab" data-arg="${esc(l.tab)}" data-ov-line="${esc(l.key || l.label)}" style="${row}width:100%;min-height:48px;background:none;border-left:none;border-right:none;border-bottom:none;text-align:left;cursor:pointer;font-family:inherit;color:inherit;">${inner}</button>`
    : `<div data-ov-line="${esc(l.key || l.label)}" style="${row}">${inner}</div>`;
};

/* OVERVIEW (owner, 14 Dec 2026: G1, G5, G7). A summary only: one status line,
   the four tiles, what needs a grown-up now, one line for each part of last
   week's report, and the coach's read. Every table is on the Weekly report
   tab, every chart on Analytics. */
function overviewTab(vm) {
  const a = vm.analytics;
  const ov = vm.overview || { needs: [], brief: [] };
  const m = vm.report ? vm.report.model : null;
  const allClear = !a.hasStops && !a.flags;
  const status = allClear ? `
  <div data-ov-status="clear" style="display:flex;align-items:center;gap:10px;background:var(--mint-wash);border-radius:var(--radius-xl);padding:13px 18px;">
    <span style="font-size:17px;">✅</span>
    <span style="font-size:15px;font-weight:800;color:var(--mint-ink);">All clear ${esc(vm.scopeLabel.toLowerCase())} — no stop-rule events, nothing to flag.</span>
  </div>` : `<div data-ov-status="flags" style="display:flex;flex-direction:column;gap:14px;">${a.hasStops ? stopsCard(a, vm.scopeLabel) : ""}${flagsCard(a, vm.scopeLabel)}</div>`;
  const tile = (bg, ink, big, label) => `
      <div style="background:${bg};border-radius:var(--radius-lg);padding:14px 8px;text-align:center;">
        <div style="font-family:var(--font-display);font-size:26px;font-weight:600;color:${ink};line-height:1;">${big}</div>
        <div style="font-size:13px;font-weight:900;color:${ink};letter-spacing:var(--ls-label);text-transform:uppercase;margin-top:5px;">${label}</div>
      </div>`;
  const ro = a.readinessOutcome || [];
  return `
  <div style="display:flex;flex-direction:column;gap:14px;">
    ${status}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;">
      ${tile("var(--surface-2)", "var(--ink)", a.sessions + "/" + a.scheduled, "Sessions done")}
      ${tile("var(--aqua-wash)", "var(--aqua-ink)", a.adherence + "%", "Adherence")}
      ${tile("var(--mint-wash)", "var(--mint-ink)", a.totalMins, "Total minutes")}
      ${tile("var(--surface-2)", "var(--ink)", a.avgMins, "Avg min/session")}
    </div>
    <div data-ov-needs="1">${card(`
      ${secTitle("Needs you")}
      <div style="margin-top:8px;">
        ${ov.needs.length ? ov.needs.map(ovLine).join("") : `<div style="font-size:15px;font-weight:700;color:var(--ink-soft);padding-top:4px;">Nothing waiting.</div>`}
      </div>`)}</div>
    ${m ? `<div data-ov-brief="1">${card(`
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        ${secTitle("Last week · " + esc(m.range.label))}
        <button type="button" data-action="setGuTab" data-arg="report" style="${kidButton("neutral", { minH: 48, px: 15 })}padding:0 16px;">Full report ›</button>
      </div>
      <div style="margin-top:8px;">${ov.brief.map(ovLine).join("")}</div>`)}</div>` : ""}
    ${card(`
      ${secTitle("Coach's read · " + esc(vm.scopeLabel))}
      <div style="margin-top:8px;">
        ${ovLine({ key: "read", icon: "🧑‍🏫", label: "Read", value: a.read })}
        ${ovLine({ key: "check", icon: "🚦", label: "Body Check", value: ro.length ? ro.map(x => x.light + " " + x.ratio).join(" · ") : "No Body Checks yet", tab: "analytics" })}
      </div>`)}
  </div>`;
}

/* WEEKLY REPORT TAB (G3): the whole report, every table as it was on the
   Overview, with the parent email it goes to. */
function reportTab(vm) {
  return `<div style="display:flex;flex-direction:column;gap:14px;">${weeklyReportCard(vm)}</div>`;
}

/* FORM CHECK › FORCE-LINE CHECK (round 16 PR 3). The move, the filming and
   Freeze-on tips, two clip panels (kept by core/video.js and put back into
   the data-fl-host elements after each redraw), the compare table, the saved
   clips and how to read it. The reading is shown only. */
function forceLineCard(vm) {
  const fl = vm.forceLine;
  if (!fl) return "";
  const chip = (m) => `<button type="button" data-action="videoMove" data-arg="${esc(m.key)}" aria-pressed="${m.on}" style="${kidButton(m.on ? "primary" : "neutral", { minH: 48, px: 15, picked: m.on })}padding:0 14px;">${esc(m.label)}</button>`;
  const small = (action, arg, label) => `<button type="button" data-action="${action}" data-arg="${esc(arg)}" style="${kidButton("neutral", { minH: 48, px: 15 })}padding:0 12px;">${label}</button>`;
  const rows = fl.list.length ? fl.list.map(c => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 0;border-top:1.5px solid var(--hairline);">
        <div style="min-width:0;"><div style="font-weight:900;font-size:15px;color:var(--ink);">${esc(c.name)}</div>
          <div style="font-size:13px;font-weight:700;color:var(--ink-soft);">${esc(c.when)} · ${esc(c.size)}${c.hasPoints ? " · frame and points saved" : ""}</div></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${small("pickClip", "a:" + c.id, "Open in A")}${small("pickClip", "b:" + c.id, "Open in B")}${small("pickClip", "a:" + c.id + ":share", "Share")}
          <button type="button" data-action="deleteClip" data-arg="${esc(c.id)}" style="${kidButton(c.armed ? "stop" : "neutral", { minH: 48, px: 15 })}padding:0 12px;">${c.armed ? "Tap again to delete" : "Delete"}</button>
        </div>
      </div>`).join("")
    : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft);padding-top:6px;">No clips of this move saved yet.</div>`;
  return card(`
    <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <span style="font-family:var(--font-display);font-weight:600;font-size:20px;color:var(--ink);">🎥 Force-line check</span>
      <span style="font-size:13px;font-weight:800;color:var(--ink-soft);">Compare her with herself only</span>
    </div>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;">${fl.moves.map(chip).join("")}</div>
    ${fl.stepLine ? `<div style="font-size:14px;font-weight:800;color:var(--ink-soft);margin-top:8px;">${esc(fl.stepLine)}</div>` : ""}
    <div style="background:var(--surface-2);border-radius:14px;padding:12px 16px;margin-top:12px;font-size:15px;font-weight:700;color:var(--ink);line-height:1.5;display:flex;flex-direction:column;gap:4px;">
      <span>${esc(fl.filmTip)}</span>
      <span><b>Freeze on:</b> ${esc(fl.freeze)}.</span>
    </div>
    <div data-fl-host="status" style="margin-top:8px;min-height:1em;"></div>
    <div style="${vm.grid2}margin-top:12px;">
      <div data-fl-host="a" style="min-width:0;"></div>
      <div data-fl-host="b" style="min-width:0;"></div>
    </div>
    <div style="margin-top:16px;">${secTitle("Compare")}<div data-fl-host="cmp" style="margin-top:6px;"></div></div>
    <div style="margin-top:16px;">
      ${secTitle(fl.showAll ? "All her saved clips, biggest first" : "Saved clips of this move")}
      <div style="margin-top:6px;">${rows}</div>
      <div style="font-size:13px;font-weight:800;color:var(--ink-soft);margin-top:8px;">${esc(fl.usageLine)}</div>
      ${fl.persistNote ? `<div style="font-size:13px;font-weight:800;color:var(--coral-ink);margin-top:4px;">${esc(fl.persistNote)}</div>` : ""}
    </div>
    <div style="margin-top:16px;">${secTitle("How to read it")}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px 24px;margin-top:8px;font-size:14px;font-weight:700;color:var(--ink);line-height:1.5;">
        ${fl.howTo.map(h => `<p style="margin:0;"><b>${esc(h.head)}</b> ${esc(h.text)}</p>`).join("")}
      </div>
    </div>`);
}

function formCheckTab(vm) {
  const f = vm.formCheck;
  return `
  <div style="display:flex;flex-direction:column;gap:14px;">
    ${forceLineCard(vm)}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <span style="font-family:var(--font-display);font-weight:600;font-size:20px;color:var(--ink);">Form check</span>
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" data-action="formCheckMonth" data-arg="${esc(f.prevMonth)}" style="min-height:48px;width:48px;height:48px;border-radius:50%;border:2px solid var(--hairline);background:var(--surface);font-size:15px;font-weight:900;cursor:pointer;font-family:inherit;" aria-label="Previous month">◀</button>
        <span style="font-weight:900;font-size:14px;color:var(--ink);min-width:120px;text-align:center;">${esc(f.monthLabel)}</span>
        <button type="button" data-action="formCheckMonth" data-arg="${esc(f.nextMonth)}" ${f.atCurrentMonth ? "disabled" : ""} style="min-height:48px;width:48px;height:48px;border-radius:50%;border:2px solid var(--hairline);background:var(--surface);font-size:15px;font-weight:900;cursor:${f.atCurrentMonth ? "default" : "pointer"};opacity:${f.atCurrentMonth ? "0.4" : "1"};font-family:inherit;" aria-label="Next month">▶</button>
      </div>
    </div>

    ${card(`
      ${secTitle("What she claims vs what you saw")}
      <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin-top:10px;">
        <div style="display:flex;flex-direction:column;align-items:center;background:var(--surface-2);border-radius:16px;padding:11px 18px;">
          <span style="font-family:var(--font-display);font-weight:600;font-size:28px;color:var(--ink);line-height:1;">${f.selfPct == null ? "—" : f.selfPct + "%"}</span>
          <span style="font-size:13px;font-weight:900;color:var(--ink-soft);text-transform:uppercase;letter-spacing:var(--ls-label);">she reports</span>
        </div>
        <span style="font-size:20px;color:var(--ink-soft);">vs</span>
        <div style="display:flex;flex-direction:column;align-items:center;background:${f.gap != null && f.gap <= -15 ? "color-mix(in srgb, var(--coral) 12%, #fff)" : "var(--mint-wash)"};border-radius:16px;padding:11px 18px;">
          <span style="font-family:var(--font-display);font-weight:600;font-size:28px;color:${f.gap != null && f.gap <= -15 ? "var(--coral-ink)" : "var(--mint-ink)"};line-height:1;">${f.verifiedPct == null ? "—" : f.verifiedPct + "%"}</span>
          <span style="font-size:13px;font-weight:900;color:${f.gap != null && f.gap <= -15 ? "var(--coral-ink)" : "var(--mint-ink)"};text-transform:uppercase;letter-spacing:var(--ls-label);">you verified</span>
        </div>
        <div style="flex:1;min-width:220px;font-size:14px;font-weight:800;color:var(--ink);line-height:1.45;">${esc(f.headline)}</div>
      </div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:12px;">${f.doneCount} of ${f.total} checked this month.</div>`)}

    ${divider("👁 Watch these")}
    ${f.queue.length ? f.queue.map(c => `
      <div style="${c.cardStyle}">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <span style="font-family:var(--font-display);font-weight:600;font-size:19px;color:var(--ink);">${escapeHtml(c.name)}</span>
          <span style="font-size:13px;font-weight:800;color:var(--ink-soft);">${escapeHtml(c.selfLabel)}</span>
        </div>
        <div style="display:flex;gap:9px;align-items:flex-start;background:var(--surface-2);border-radius:12px;padding:10px 12px;">
          <span style="font-size:15px;flex-shrink:0;">👁</span>
          <div><span style="font-size:13px;font-weight:900;letter-spacing:var(--ls-label);color:var(--ink-soft);text-transform:uppercase;">Watch for</span>
          <div style="font-size:14px;font-weight:800;color:var(--ink);line-height:1.4;">${escapeHtml(c.watch)}</div></div>
        </div>
        ${c.fix ? `
        <div style="display:flex;gap:9px;align-items:flex-start;background:var(--aqua-wash);border-radius:12px;padding:10px 12px;">
          <span style="font-size:15px;flex-shrink:0;">🔧</span>
          <div><span style="font-size:13px;font-weight:900;letter-spacing:var(--ls-label);color:var(--aqua-ink);text-transform:uppercase;">The fix</span>
          <div style="font-size:14px;font-weight:800;color:var(--aqua-ink);line-height:1.4;">${escapeHtml(c.fix)}</div></div>
        </div>` : ""}
        <div style="display:flex;gap:9px;">
          <button type="button" data-action="formCheckPass" data-arg="${escapeHtml(c.name)}" style="${c.passStyle}">✓ Meets criteria</button>
          <button type="button" data-action="formCheckFail" data-arg="${escapeHtml(c.name)}" style="${c.failStyle}">✗ Not yet</button>
        </div>
        <div style="font-size:13px;font-weight:700;color:var(--ink-soft);">Picked because: ${escapeHtml(c.why)}</div>
      </div>`).join("")
      : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft);line-height:1.5;">No moves with written criteria yet — once she has trained a few sessions they'll queue up here.</div>`}

    ${f.flagged.length ? card(`
      ${secTitle("⚠️ Flagged for re-teaching")}
      <div style="font-size:14px;font-weight:800;color:var(--ink);line-height:1.5;margin-top:8px;">${f.flagged.map(escapeHtml).join(" · ")}</div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.45;margin-top:6px;">These go to the front of the next session's random spot-checks.</div>`) : ""}

    <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.5;background:var(--surface-2);border-radius:12px;padding:11px 13px;">${esc(f.note)}</div>
  </div>`;
}

function analyticsTab(vm) {
  const a = vm.analytics;
  return `
  <div style="display:flex;flex-direction:column;gap:14px;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span style="font-family:var(--font-display);font-weight:600;font-size:20px;color:var(--ink);">Coach analytics</span>
        <span style="font-size:13px;font-weight:900;letter-spacing:var(--ls-label);background:var(--aqua-wash);color:var(--aqua-ink);border-radius:var(--radius-pill);padding:5px 12px;text-transform:uppercase;">${esc(vm.scopeLabel)}</span>
      </div>
      <button type="button" data-action="exportCsv" style="min-height:48px;border:2px solid var(--aqua);background:var(--aqua-wash);color:var(--aqua-ink);border-radius:var(--radius-pill);font-weight:900;font-size:13px;padding:0 16px;cursor:pointer;font-family:inherit;">⬇︎ Export CSV</button>
    </div>
    <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:-6px;">${esc(a.periodCovered)}</div>

    ${guFold(vm, "an-glance", "📊 At a glance", `
    ${card(`
      ${secTitle("At a glance · " + vm.scopeLabel)}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 12px;line-height:1.3;">Every number here answers to the period toggle above.</div>
      <div style="display:grid;grid-template-columns:1fr auto auto;gap:0 14px;align-items:baseline;">
        <div></div>
        <div style="font-size:13px;font-weight:900;letter-spacing:var(--ls-label);color:var(--ink-soft);text-transform:uppercase;text-align:right;padding-bottom:6px;">Total</div>
        <div style="font-size:13px;font-weight:900;letter-spacing:var(--ls-label);color:var(--ink-soft);text-transform:uppercase;text-align:right;padding-bottom:6px;">Average</div>
        ${a.indicators.map(ind => `
          <div style="font-size:13px;font-weight:800;color:var(--ink-soft);padding:7px 0;border-top:1px solid var(--hairline);">${esc(ind.label)}</div>
          <div style="font-size:15px;font-weight:900;color:var(--ink);text-align:right;padding:7px 0;border-top:1px solid var(--hairline);white-space:nowrap;">${esc(ind.total)}</div>
          <div style="font-size:13px;font-weight:800;color:var(--aqua-ink);text-align:right;padding:7px 0;border-top:1px solid var(--hairline);white-space:nowrap;">${esc(ind.avg)}</div>`).join("")}
      </div>`)}

    ${vm.weekTableVm ? card(`
      ${secTitle("This week · day by day")}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 12px;line-height:1.3;">Monday to Sunday, whatever the period above — the same table she sees on Progress, with the exact counts.</div>
      <div data-analytics-week="1">${weekTable(vm.weekTableVm)}</div>`) : ""}

    ${card(`
      ${secTitle("🧭 Is she trying?")}
      <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-top:10px;">
        <div style="display:flex;flex-direction:column;align-items:center;background:var(--aqua-wash);border-radius:18px;padding:12px 18px;flex-shrink:0;">
          <span style="font-family:var(--font-display);font-weight:600;font-size:34px;color:var(--aqua-ink);line-height:1;">${a.isSheTrying.avg == null ? "—" : a.isSheTrying.avg}</span>
          <span style="font-size:13px;font-weight:900;letter-spacing:var(--ls-label);color:var(--aqua-ink);text-transform:uppercase;">${esc(a.isSheTrying.band)}</span>
        </div>
        ${a.isSheTrying.hasTrend ? `
        <div style="display:flex;align-items:flex-end;gap:5px;height:74px;flex:1;min-width:120px;max-width:280px;">
          ${a.isSheTrying.trend.map(t => `<div style="flex:1;display:flex;align-items:flex-end;height:100%;"><div style="${t.barStyle}"></div></div>`).join("")}
        </div>` : ""}
        <div style="flex:1;min-width:220px;display:flex;flex-direction:column;gap:6px;">
          ${a.isSheTrying.lines.map(l => `<div style="font-size:14px;font-weight:800;color:var(--ink);line-height:1.4;">${l}</div>`).join("")}
          ${a.isSheTrying.gapNote ? `<div style="font-size:13px;font-weight:800;color:${a.isSheTrying.formGap != null && a.isSheTrying.formGap <= -15 ? "var(--coral-ink)" : "var(--mint-ink)"};line-height:1.4;">${esc(a.isSheTrying.gapNote)}</div>` : ""}
        </div>
      </div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.45;margin-top:12px;background:var(--surface-2);border-radius:12px;padding:9px 12px;">${esc(a.isSheTrying.note)}</div>
      <div style="font-size:13px;font-weight:800;color:var(--sun-ink);line-height:1.45;margin-top:8px;background:var(--sun-wash);border-radius:12px;padding:9px 12px;">⚠️ ${escapeHtml(a.isSheTrying.caveat)}</div>`)}

    `)}
    ${guFold(vm, "an-safety", "🚨 Safety &amp; flags", `
    ${flagsCard(a, vm.scopeLabel)}
    ${stopsCard(a, vm.scopeLabel)}

    `)}
    ${guFold(vm, "an-load", "📅 Consistency &amp; load", `
    <div style="${vm.grid2}">
      ${card(`
        ${secTitle("Consistency")}
        <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 12px;line-height:1.3;">${esc(a.consistency.subtitle)}</div>
        ${a.consistency.showDows ? `
        <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:5px;margin-bottom:5px;">
          ${["M","T","W","T","F","S","S"].map(d => `<span style="text-align:center;font-size:13px;font-weight:900;color:var(--ink-soft);">${d}</span>`).join("")}
        </div>` : ""}
        <div style="${a.consistency.gridStyle}">
          ${a.consistency.cells.map(cd => `<div style="${cd.cellStyle}">${esc(cd.d)}</div>`).join("")}
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:12px;">
          ${a.consistency.legend.map(lg => `<span style="display:flex;align-items:center;gap:5px;font-size:13px;font-weight:800;color:var(--ink-soft);"><span style="width:10px;height:10px;border-radius:4px;background:${lg.c};"></span>${esc(lg.label)}</span>`).join("")}
        </div>`)}
      <div style="background:var(--surface);border:1.5px solid var(--hairline);border-radius:var(--radius-xl);padding:18px;box-shadow:var(--shadow-soft);display:flex;flex-direction:column;">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          ${secTitle(a.loadTitle)}
          ${a.loadHeadline.hasDelta ? `<span style="${a.loadHeadline.deltaStyle}">${esc(a.loadHeadline.deltaLabel)}</span>` : ""}
        </div>
        <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 6px;line-height:1.3;">${esc(a.loadSubtitle)}</div>
        <div style="display:flex;align-items:baseline;gap:6px;margin-bottom:10px;">
          <span style="font-family:var(--font-display);font-size:26px;font-weight:600;color:var(--aqua-ink);line-height:1;">${a.loadHeadline.total}</span>
          <span style="font-size:13px;font-weight:800;color:var(--ink-soft);">${esc(a.loadHeadline.unit)}</span>
        </div>
        <div style="flex:1;display:flex;gap:8px;align-items:flex-end;justify-content:space-around;min-height:110px;">
          ${a.loadTrend.map(lt => `
            <div style="display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end;">
              <span style="font-size:13px;font-weight:900;color:var(--ink-soft);">${esc(lt.minsLabel)}</span>
              <div style="display:flex;align-items:flex-end;gap:2px;">
                <div style="${lt.ghostStyle}"></div>
                <div style="${lt.barStyle}"></div>
              </div>
              <span style="font-size:13px;font-weight:900;color:var(--ink-soft);">${esc(lt.k)}</span>
            </div>`).join("")}
        </div>
        <div style="display:flex;gap:14px;margin-top:10px;">
          <span style="display:flex;align-items:center;gap:5px;font-size:13px;font-weight:800;color:var(--ink-soft);"><span style="width:9px;height:9px;border-radius:3px;background:var(--aqua);"></span>This period</span>
          <span style="display:flex;align-items:center;gap:5px;font-size:13px;font-weight:800;color:var(--ink-soft);"><span style="width:9px;height:9px;border-radius:3px;background:var(--aqua);opacity:0.22;"></span>Previous</span>
        </div>
      </div>
    </div>

    ${card(`
      <div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
        <div>
          ${secTitle("Load ratio (ACWR)")}
          <div style="display:flex;align-items:baseline;gap:10px;margin-top:8px;">
            <span style="font-family:var(--font-display);font-size:38px;font-weight:600;color:${a.acwr.color};line-height:1;">${a.acwr.value}</span>
            <span style="font-size:14px;font-weight:900;color:${a.acwr.color};">${esc(a.acwr.label)}</span>
          </div>
        </div>
        <div style="flex:1;min-width:220px;font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.45;">${esc(a.acwr.note)}</div>
      </div>`)}

    <div style="${vm.grid2}">
      ${card(`
        ${secTitle("Planned vs actual duration")}
        <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">Chronic overruns = plan too long. Big underruns = rushing (a form risk).</div>
        ${a.pace.rows.length ? `
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${a.pace.rows.map(pr => `
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="width:42px;font-size:13px;font-weight:900;color:var(--ink);flex-shrink:0;">${esc(pr.label)}</span>
              <div style="flex:1;height:12px;background:var(--surface-2);border-radius:8px;overflow:hidden;"><div style="${pr.fillStyle}"></div></div>
              <span style="width:92px;font-size:13px;font-weight:800;color:var(--ink-soft);text-align:right;flex-shrink:0;">${esc(pr.valueLabel)}</span>
            </div>`).join("")}
        </div>` : ""}
        <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:10px;line-height:1.4;">${esc(a.pace.note)}</div>`)}
      ${card(`
        ${secTitle("Pauses mid-session")}
        <div style="display:flex;align-items:baseline;gap:8px;margin:10px 0 10px;flex-wrap:wrap;">
          <span style="font-family:var(--font-display);font-size:34px;font-weight:600;color:var(--coral-ink);line-height:1;">${a.pauses.total}</span>
          <span style="font-size:15px;font-weight:800;color:var(--ink-soft);white-space:nowrap;">pauses · ${esc(vm.scopeLabel)}</span>
        </div>
        ${a.pauses.where.length ? `
        <div style="font-size:13px;font-weight:900;color:var(--ink-soft);text-transform:uppercase;letter-spacing:var(--ls-label);margin:8px 0 8px;">Where they happen</div>
        <div style="display:flex;flex-direction:column;gap:9px;">
          ${a.pauses.where.map(pw => `
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="width:96px;font-size:14px;font-weight:700;color:var(--ink);flex-shrink:0;">${esc(pw.label)}</span>
              <div style="${pw.barStyle}"></div>
              <span style="font-size:13px;font-weight:900;color:var(--coral-ink);flex-shrink:0;">×${pw.count}</span>
            </div>`).join("")}
        </div>` : ""}
        <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:10px;line-height:1.4;">${esc(a.pauses.note)}</div>`)}
    </div>

    <div style="${vm.grid2}">
      ${card(`
        ${secTitle("Skipped moves · " + vm.scopeLabel)}
        <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">The exact moves she tapped past — a recurring skip is a move to scale or move earlier.</div>
        ${a.hasSkippedMoves ? `
        <div style="display:flex;flex-direction:column;gap:11px;">
          ${a.skippedMoves.map(sm => `
            <div style="display:flex;align-items:center;gap:10px;">
              <div style="flex:1;min-width:0;">
                <div style="font-size:14px;font-weight:800;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(sm.name)}</div>
                <div style="font-size:13px;font-weight:800;color:var(--ink-soft);text-transform:uppercase;letter-spacing:var(--ls-label);">${esc(sm.block)}</div>
              </div>
              <div style="${sm.barStyle}"></div>
              <span style="font-size:13px;font-weight:900;color:var(--grape-ink);flex-shrink:0;width:24px;text-align:right;">×${sm.count}</span>
            </div>`).join("")}
        </div>` : `<div style="font-size:14px;font-weight:800;color:var(--mint-ink);">No moves skipped — every one got done. ✓</div>`}`)}
      ${card(`
        ${secTitle("Skips by block")}
        <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">Which block gets cut when time runs short.</div>
        ${a.skips.length ? `
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${a.skips.map(sk => `
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="width:96px;font-size:14px;font-weight:700;color:var(--ink);flex-shrink:0;">${esc(sk.label)}</span>
              <div style="${sk.barStyle}"></div>
              <span style="font-size:13px;font-weight:900;color:var(--grape-ink);flex-shrink:0;">×${sk.count}</span>
            </div>`).join("")}
        </div>` : `<div style="font-size:14px;font-weight:800;color:var(--mint-ink);">No blocks getting cut. ✓</div>`}`)}
    </div>

    `)}
    ${guFold(vm, "an-quality", "⭐ Quality &amp; readiness", `
    ${stillTightCard(a, vm.scopeLabel)}
    ${readinessCard(a, vm.scopeLabel, true)}
    ${loadCard(a, vm.scopeLabel, true)}
    ${overrideCard(a, vm.scopeLabel)}
    ${bodyMapCard(a, vm.scopeLabel)}

    ${card(`
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        ${secTitle("Mood before → after")}
        ${a.hasMood ? `<span style="font-size:14px;font-weight:900;color:var(--mint-ink);white-space:nowrap;">Mood held or improved ${a.moodUpPct}% of sessions</span>` : ""}
      </div>
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">Before ≈ the readiness light · After = how she felt at the end. Shown per session (never averaged — one bad day matters).</div>
      ${a.hasMood ? `
      <div class="rail-wrap"><div style="display:flex;gap:10px;overflow-x:auto;padding:2px 2px 10px;" data-rail="1">
        ${a.mood.map(md => `
          <div style="min-width:96px;flex-shrink:0;background:var(--surface-2);border-radius:16px;padding:12px 10px;display:flex;flex-direction:column;align-items:center;gap:6px;">
            <span style="font-size:13px;font-weight:900;color:var(--ink-soft);text-transform:uppercase;">${esc(md.day)}</span>
            <div style="display:flex;align-items:center;gap:5px;">
              <span style="font-size:24px;">${esc(md.before)}</span>
              <span style="font-size:16px;font-weight:900;color:${md.arrowColor};">${esc(md.arrow)}</span>
              <span style="font-size:24px;">${esc(md.after)}</span>
            </div>
          </div>`).join("")}
      </div></div>` : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft);">Mood check-ins land here after the first completed sessions.</div>`}`)}

    <div style="${vm.grid2}">
      ${card(`
        ${secTitle("Main-set rounds")}
        <div style="display:flex;align-items:baseline;gap:8px;margin:10px 0 10px;flex-wrap:wrap;">
          <span style="font-family:var(--font-display);font-size:34px;font-weight:600;color:var(--aqua-ink);line-height:1;">${a.rounds.done}</span>
          <span style="font-size:15px;font-weight:800;color:var(--ink-soft);white-space:nowrap;">/ ${a.rounds.planned} planned · ${a.roundsDonePct}%</span>
        </div>
        <div style="height:10px;background:var(--surface-2);border-radius:10px;overflow:hidden;margin-bottom:10px;"><div style="width:${a.roundsDonePct}%;height:100%;background:var(--aqua);border-radius:10px;"></div></div>
        <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.4;">${esc(a.rounds.note)}</div>
        ${a.rounds.shortLines.length ? `
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:12px;" data-rounds-short="1">
          ${a.rounds.shortLines.map(l => `<div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.4;"><strong style="color:var(--ink);">${esc(l.date)}</strong> · ${esc(l.text)}</div>`).join("")}
          ${a.rounds.shortMore ? `<div style="font-size:13px;font-weight:700;color:var(--ink-soft);">…and ${a.rounds.shortMore} more earlier.</div>` : ""}
        </div>` : ""}`)}
      ${card(`
        ${secTitle("Form quality")}
        ${a.hasForm ? `
        <div style="display:flex;align-items:baseline;gap:8px;margin:10px 0 10px;flex-wrap:wrap;">
          <span style="font-family:var(--font-display);font-size:34px;font-weight:600;color:var(--mint-ink);line-height:1;">${a.formCleanPct}%</span>
          <span style="font-size:15px;font-weight:800;color:var(--ink-soft);white-space:nowrap;">clean reps (${a.form.clean} clean · ${a.form.wobbly} wobbly)</span>
        </div>
        ${a.formTrend.length > 1 ? `
        <div style="display:flex;gap:7px;align-items:flex-end;height:90px;margin-top:8px;">
          ${a.formTrend.map(ft => `
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end;">
              <span style="font-size:13px;font-weight:900;color:var(--mint-ink);">${esc(ft.pctLabel)}</span>
              <div style="${ft.barStyle}"></div>
              <span style="font-size:13px;font-weight:900;color:var(--ink-soft);">${esc(ft.k)}</span>
            </div>`).join("")}
        </div>` : ""}` : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft);margin-top:8px;">Tallied from the “clean / wobbly” self-check after each main-set move — it fills in as sessions land.</div>`}
        <div style="display:flex;gap:8px;align-items:flex-start;background:var(--surface-2);border-radius:12px;padding:11px 13px;margin-top:14px;">
          <span style="font-size:15px;flex-shrink:0;">ℹ️</span>
          <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.45;">Clean vs. wobbly comes from the per-move <b style="color:var(--ink);">“clean / wobbly” self-check</b>. It's a self-report — a coach eyeballing a wobble still overrides it.</div>
        </div>`)}
    </div>

    `)}
    ${guFold(vm, "an-focus", "🧠 Focus &amp; learning", `
    ${a.byWeekday ? card(`
      ${secTitle("By weekday")}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">Each day has a training topic. Which days land, and how she feels on them.</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${a.byWeekday.map(wd => `
          <div style="display:flex;align-items:center;gap:12px;background:${wd.rowBg};border-radius:12px;padding:10px 13px;">
            <span style="width:36px;font-size:13px;font-weight:900;color:var(--ink);flex-shrink:0;">${esc(wd.k)}</span>
            <span style="flex:1;min-width:0;font-size:14px;font-weight:700;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(wd.topic)}</span>
            <span style="font-size:20px;flex-shrink:0;">${esc(wd.mood)}</span>
            <span style="${wd.statusStyle}">${esc(wd.statusChip)}</span>
          </div>`).join("")}
      </div>`) : ""}
    ${a.byTopic ? card(`
      ${secTitle("By training topic")}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 14px;line-height:1.3;">Completion rate + typical mood per training focus — this is where to decide what to redesign.</div>
      ${a.byTopic.length ? `
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${a.byTopic.map(tp => `
          <div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:5px;">
              <span style="flex:1;min-width:0;font-size:14px;font-weight:800;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(tp.k)}</span>
              <span style="font-size:18px;flex-shrink:0;">${esc(tp.mood)}</span>
              <span style="font-size:13px;font-weight:900;color:var(--ink-soft);flex-shrink:0;width:64px;text-align:right;">${esc(tp.ratio)} · ${tp.pct}%</span>
            </div>
            <div style="height:10px;background:var(--surface-2);border-radius:10px;overflow:hidden;"><div style="${tp.barStyle}"></div></div>
          </div>`).join("")}
      </div>` : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft);">No sessions in this period yet.</div>`}`) : ""}

    ${card(`
      ${secTitle("Quiz score trend")}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 12px;line-height:1.3;">${esc(a.quizSubtitle)} Is the “why we do this” knowledge sticking?</div>
      ${a.hasQuiz ? `
      <div style="display:flex;gap:7px;align-items:flex-end;height:110px;">
        ${a.quizTrend.map(qt => `
          <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end;">
            <span style="font-size:13px;font-weight:900;color:var(--grape-ink);">${esc(qt.pctLabel)}</span>
            <div style="${qt.barStyle}"></div>
            <span style="font-size:13px;font-weight:900;color:var(--ink-soft);">${esc(qt.k)}</span>
          </div>`).join("")}
      </div>` : `<div style="font-size:14px;font-weight:700;color:var(--ink-soft);">No Quiz Deck runs yet — scores land here after the first one.</div>`}
      <div style="margin-top:16px;padding-top:14px;border-top:2px solid var(--hairline);">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap;">
          <span style="font-size:13px;font-weight:900;letter-spacing:var(--ls-label);color:var(--ink-soft);">QUIZ XP BUDGET</span>
          <span style="font-size:13px;font-weight:900;color:var(--grape-ink);">${a.quizBudget.xpSpent} / ${a.quizBudget.xpTotal} XP · ${a.quizBudget.mastered}/${a.quizBudget.total} mastered</span>
        </div>
        <div style="height:10px;background:var(--surface-2);border-radius:10px;overflow:hidden;margin:8px 0 8px;">
          <div style="${a.quizBudget.barStyle}"></div>
        </div>
        <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.4;">${esc(a.quizBudget.note)}</div>
        <div style="font-size:13px;font-weight:800;color:${a.quizBudget.paidToday ? "var(--ink-soft)" : "var(--mint-ink)"};margin-top:6px;">${a.quizBudget.paidToday ? "✓ Today’s paying deck is already used — further runs are free practice." : "○ Today’s paying deck is still available."}</div>
        <div style="font-size:13px;font-weight:800;color:var(--ink-soft);margin-top:3px;">Quiz XP banked today: ${a.quizBudget.todayXp} / ${a.quizBudget.dailyCap}</div>
      </div>`)}

    `)}
    ${guFold(vm, "an-coach", "🧑‍🏫 Coach's read &amp; next step", `
    <div style="${vm.grid2}">
      <div style="background:var(--aqua-wash);border-radius:var(--radius-xl);padding:16px 18px;display:flex;gap:12px;align-items:flex-start;">
        <span style="font-size:22px;flex-shrink:0;">🧑‍🏫</span>
        <div>
          <div style="font-weight:900;font-size:13px;color:var(--aqua-ink);text-transform:uppercase;letter-spacing:var(--ls-label);">Coach's read</div>
          <div style="font-size:15px;font-weight:700;color:var(--ink);line-height:1.5;margin-top:3px;">${esc(a.read)}</div>
        </div>
      </div>
      <div style="background:var(--mint-wash);border-radius:var(--radius-xl);padding:16px 18px;display:flex;gap:12px;align-items:flex-start;">
        <span style="font-size:22px;flex-shrink:0;">🎯</span>
        <div>
          <div style="font-weight:900;font-size:13px;color:var(--mint-ink);text-transform:uppercase;letter-spacing:var(--ls-label);">Coach's next-step suggestion</div>
          <div style="font-size:15px;font-weight:700;color:var(--ink);line-height:1.5;margin-top:3px;">${esc(a.suggest)}</div>
        </div>
      </div>
    </div>
    `)}
  </div>`;
}

function libraryTab(vm) {
  return `
  <div style="display:flex;flex-direction:column;gap:14px;">
    <div style="font-size:15px;color:var(--ink-soft);line-height:1.4;">Every move in this week's plan — photo, form cues and a demo video, for whenever you want to check in on a move together.</div>
    ${vm.libraryGroups.map(g => `
    <details data-lib-block="${esc(g.block)}"${g.open ? " open" : ""}>
      <summary style="min-height:48px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 16px;background:var(--surface-2);border:1.5px solid var(--hairline);border-radius:var(--radius-pill);cursor:pointer;font-weight:900;font-size:15px;color:var(--ink);">
        <span>${esc(g.label)}</span>
        <span style="font-size:13px;font-weight:800;color:var(--ink-soft);">${esc(g.countLabel)} ▾</span>
      </summary>
    <div style="display:flex;flex-direction:column;gap:8px;margin-top:10px;">
      ${g.moves.map(lib => guFold(vm, "lib-" + g.block + "-" + lib.name, `${esc(lib.name)} <span style="font-family:var(--font-hand);font-weight:400;font-size:15px;color:var(--aqua-ink);margin-left:6px;">${esc(lib.dose)}</span>`, `
        <div style="background:var(--surface);border:1.5px solid var(--hairline);border-radius:var(--radius-xl);box-shadow:var(--shadow-soft);overflow:hidden;display:flex;flex-direction:column;" data-lib-move="1">
          <div style="width:100%;height:180px;position:relative;overflow:hidden;background:linear-gradient(165deg,var(--aqua-wash),var(--bg-deep));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;">
            <span style="font-size:44px;" aria-hidden="true">${EMOJI.sport}</span>
            <span style="font-size:13px;font-weight:800;color:var(--aqua-ink);">Demo photo coming soon</span>
            ${imgWithFallbacks([...photoSources(lib.photoUrl), ...photoSources(lib.photoFallbackUrl)].map(esc), `loading="lazy" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;"`)}
          </div>
          <div style="padding:14px 16px;display:flex;flex-direction:column;gap:8px;">
            <a href="${esc(lib.videoUrl)}" target="_blank" rel="noopener" style="align-self:flex-start;min-height:48px;box-sizing:border-box;display:flex;align-items:center;gap:6px;text-decoration:none;background:var(--aqua-wash);color:var(--aqua-ink);font-weight:900;font-size:13px;border-radius:var(--radius-pill);padding:7px 14px;">▶ Watch the move</a>
            ${lib.cue ? `<div style="font-size:13px;color:var(--ink);line-height:1.4;"><span style="font-weight:900;color:var(--aqua-ink);">Cue · </span>${esc(lib.cue)}</div>` : ""}
            ${lib.parentWatch ? `<div style="font-size:13px;color:var(--ink);line-height:1.4;"><span style="font-weight:900;color:var(--sun-ink);">👀 Watch for · </span>${esc(lib.parentWatch)}${lib.fix ? ` <span style="color:var(--ink-soft);">🔧 ${esc(lib.fix)}</span>` : ""}</div>` : ""}
            ${lib.transfer ? `<div style="font-size:13px;color:var(--ink);line-height:1.4;"><span style="font-weight:900;color:var(--sea-ink);">${esc(COPY.transferHeading)} · </span>${esc(lib.transfer)}</div>` : ""}
          </div>
        </div>`, { small: true })).join("")}
    </div>
    </details>`).join("")}
  </div>`;
}

function settingsTab(vm) {
  return `
  <div style="background:var(--surface);border:1.5px solid var(--hairline);border-radius:var(--radius-xl);padding:22px;box-shadow:var(--shadow-soft);display:flex;flex-direction:column;gap:22px;max-width:520px;">
    <div>
      <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);margin-bottom:7px;">Grown-up passkey 🔐</div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-bottom:9px;line-height:1.5;">${esc(vm.passkeyLine)}</div>
      ${vm.passkeySupported ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" data-action="${vm.hasPasskey ? "forgetPasskey" : "enrollPasskey"}" style="min-height:48px;border:2px solid var(--hairline);border-radius:var(--radius-pill);background:${vm.hasPasskey ? "transparent" : "var(--aqua-wash)"};color:${vm.hasPasskey ? "var(--ink-soft)" : "var(--aqua-ink)"};font-weight:900;font-size:14px;padding:0 16px;cursor:pointer;font-family:inherit;">${vm.hasPasskey ? "Remove the passkey" : "Set up a passkey"}</button>
      </div>` : ""}
      ${vm.passkeyNote ? `<div style="margin-top:8px;font-size:13px;font-weight:800;line-height:1.45;color:${vm.passkeyNoteOk ? "var(--mint-ink)" : "var(--stop-ink)"};">${escapeHtml(vm.passkeyNote)}</div>` : ""}
    </div>
    <div>
      <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);margin-bottom:7px;">Athlete name</div>
      <input type="text" value="${escapeHtml(vm.settingsName)}" data-input="athleteName" style="width:100%;min-height:48px;padding:13px 15px;border-radius:var(--radius-md);border:2px solid var(--hairline);font-size:16px;font-weight:700;color:var(--ink);background:var(--surface-2);box-sizing:border-box;font-family:var(--font-ui);">
    </div>
    <div>
      <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);margin-bottom:7px;">Who's training 🧑‍🤝‍🧑</div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-bottom:9px;line-height:1.5;">Each athlete keeps her own sessions, XP, streak and prizes. Switching reloads the app.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${vm.profiles.map(p => `<button type="button" data-action="pickAthlete" data-arg="${escapeHtml(p.id)}" style="${p.style}">${p.active ? "✓ " : ""}${escapeHtml(p.name)}</button>`).join("")}
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;">
        <input type="text" placeholder="Add another athlete…" data-input="newProfile" style="flex:1;min-height:48px;padding:10px 13px;border-radius:var(--radius-md);border:2px solid var(--hairline);font-size:14px;font-weight:700;color:var(--ink);background:var(--surface-2);box-sizing:border-box;font-family:var(--font-ui);">
        <button type="button" data-action="addAthlete" style="${kidButton("primary", { minH: 48, px: 15 })}padding:0 16px;">Add</button>
      </div>
    </div>
    <div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);">Coach voice 🎧</div>
        <button type="button" data-action="toggleCoachVoice" aria-label="Toggle coach voice" style="${vm.toggleHit}"><span style="${vm.coachTrack}"><span style="${vm.coachKnob}"></span></span></button>
      </div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:6px;line-height:1.5;">The coach will: announce the next exercise · remind you to breathe · warn about common mistakes · prompt a self-check.</div>
    </div>
    <div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);">Timer sounds 🔔</div>
        <button type="button" data-action="toggleTimerSounds" aria-label="Toggle timer sounds" style="${vm.toggleHit}"><span style="${vm.timerTrack}"><span style="${vm.timerKnob}"></span></span></button>
      </div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:6px;line-height:1.5;">The beeps and rep ticks she paces on. These stay on when the coach's voice is off.</div>
    </div>
    <div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);">${escapeHtml(HERO_DECOR_LABEL)} ✨</div>
        <button type="button" data-action="toggleHeroDecor" aria-label="Toggle ${escapeHtml(HERO_DECOR_LABEL.toLowerCase())}" aria-pressed="${vm.heroDecorOn ? "true" : "false"}" style="${vm.toggleHit}"><span style="${vm.heroDecorTrack}"><span style="${vm.heroDecorKnob}"></span></span></button>
      </div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:6px;line-height:1.5;">The picture behind the big coloured cards on Today, the journey, Body Check, the timer's side panel and the level card. Never behind the timer itself.</div>
    </div>
    <div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);">Safety voice 🛟</div>
        <button type="button" data-action="toggleSafetyVoice" aria-label="Toggle safety voice" style="${vm.toggleHit}"><span style="${vm.safetyTrack}"><span style="${vm.safetyKnob}"></span></span></button>
      </div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:6px;line-height:1.5;">Pain checks and stop confirmations. Spoken even in quiet mode — leave this on.</div>
    </div>
    <div>
      <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);margin-bottom:9px;">Voice style</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${vm.voiceStyleOpts.map(vs => `<button type="button" data-action="setVoiceStyle" data-arg="${esc(vs.key)}" style="${vs.style}">${esc(vs.label)}</button>`).join("")}
      </div>
    </div>
    <div>
      <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);margin-bottom:9px;">Voice speed</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${vm.voiceSpeedOpts.map(vs => `<button type="button" data-action="setVoiceSpeed" data-arg="${esc(vs.key)}" style="${vs.style}">${esc(vs.label)}</button>`).join("")}
      </div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:6px;line-height:1.5;">How fast the coach talks, separate from how she sounds. Slow gives her time to hear the move before the timer starts.</div>
    </div>
    ${[["Rest between moves", "exerciseRestSeconds", vm.settingsExRest, 1, 3, 15],
       ["Rest between warm-up rounds", "warmupRoundRestSeconds", vm.settingsWarmRndRest, 5, 10, 90],
       ["Rest between main rounds", "mainRoundRestSeconds", vm.settingsMainRndRest, 5, 10, 90],
       ["Rest between morning-stretch rounds", "roundRestSeconds", vm.settingsRndRest, 5, 10, 90],
       ["Rest between sections", "sectionRestSeconds", vm.settingsSecRest, 5, 10, 90]].map(([label, key, val, step, min, max]) => `
    <div>
      <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);margin-bottom:9px;">${label}</div>
      <div style="display:flex;align-items:center;gap:16px;">
        <button type="button" data-action="bumpRest" data-arg="${key}|-${step}|${min}|${max}" style="${vm.stepperBtn}">−</button>
        <span style="font-weight:900;font-size:20px;min-width:56px;text-align:center;color:var(--ink);">${val}s</span>
        <button type="button" data-action="bumpRest" data-arg="${key}|${step}|${min}|${max}" style="${vm.stepperBtn}">+</button>
      </div>
    </div>`).join("")}
    <div>
      <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);margin-bottom:9px;">Prize pool 🎁 ${vm.isDefaultPool ? '<span style="color:var(--ink-soft);">(default)</span>' : ""}</div>
      <div class="list-wrap">
        <div data-list="1" style="max-height:240px;display:flex;flex-direction:column;gap:6px;padding-bottom:8px;">
          ${vm.prizePool.map((p, i) => `
            <div style="display:flex;align-items:center;gap:10px;background:var(--surface-2);border-radius:12px;padding:8px 12px;">
              <span style="font-size:18px;">${esc(p.icon)}</span>
              <span style="flex:1;font-size:14px;font-weight:700;color:var(--ink);">${escapeHtml(p.label)}</span>
              <button type="button" data-action="removePrizePoolItem" data-arg="${i}" style="min-height:48px;min-width:48px;border:none;background:none;color:var(--ink-soft);font-weight:900;cursor:pointer;font-size:15px;" aria-label="Remove prize">✕</button>
            </div>`).join("")}
        </div>
      </div>
      ${vm.walletTrimNote ? `<div style="margin-top:8px;font-size:13px;font-weight:700;color:var(--ink-soft);background:var(--surface-2);border-radius:12px;padding:9px 12px;line-height:1.45;">${escapeHtml(vm.walletTrimNote)}</div>` : ""}
      <div style="margin-top:10px;border-top:1.5px solid var(--hairline);padding-top:10px;">
        <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.45;">Prizes stuck on “✓ Used” that she never redeemed, or several going used at once, come from wallets written before prizes had unique IDs. This repairs those without resetting anything she has earned.</div>
        <button type="button" data-action="repairWallet" style="margin-top:8px;min-height:48px;border:2px solid var(--hairline);background:var(--surface);border-radius:var(--radius-pill);padding:0 18px;font-weight:900;font-size:13px;color:var(--ink);cursor:pointer;font-family:inherit;">🔧 Repair prize wallet</button>
        <button type="button" data-action="reviewPrizes" style="margin-top:8px;margin-left:8px;min-height:48px;border:2px solid var(--hairline);background:var(--surface);border-radius:var(--radius-pill);padding:0 18px;font-weight:900;font-size:13px;color:var(--ink);cursor:pointer;font-family:inherit;">🎁 Review used prizes</button>
        ${vm.walletRepairNote ? `<div style="margin-top:8px;font-size:13px;font-weight:800;color:var(--mint-ink);background:var(--mint-wash);border-radius:12px;padding:9px 12px;line-height:1.45;">${escapeHtml(vm.walletRepairNote)}</div>` : ""}
        ${vm.prizeReviewOpen ? `
        <div style="margin-top:10px;border:2px solid var(--hairline);border-radius:12px;padding:10px 12px;">
          ${(() => {
            const row = p => `
          <div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid var(--hairline);">
            <div style="flex:1;min-width:0;">
              <div style="font-weight:900;font-size:14px;color:var(--ink);">${escapeHtml(p.label)}</div>
              <div style="font-size:13px;font-weight:800;color:var(--ink-soft);">${escapeHtml(p.dateLine)}</div>
              <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.4;">${escapeHtml(p.reasonLine)}</div>
            </div>
            <button type="button" data-action="markPrizeUsed" data-arg="${escapeHtml(p.id)}" style="${kidButton("neutral", { minH: 48, px: 15 })}padding:0 14px;">Mark used</button>
          </div>`;
            const proven = vm.givenBackPrizes.filter(p => p.provenUsed);
            const unknown = vm.givenBackPrizes.filter(p => !p.provenUsed);
            const head = t => `<div style="font-size:13px;font-weight:900;color:var(--ink);line-height:1.45;margin:8px 0 4px;">${t}</div>`;
            return (proven.length ? head("Used, then given back by mistake (" + proven.length + ")") + proven.map(row).join("") : "")
              + (unknown.length ? head("Given back in September — used since? (" + unknown.length + ")") + unknown.map(row).join("") : "");
          })()}
          <div style="font-size:13px;font-weight:900;color:var(--ink);line-height:1.45;margin:8px 0 4px;">Marked used</div>
          <div style="font-size:13px;font-weight:700;color:var(--ink-soft);line-height:1.45;margin-bottom:4px;">The app can't tell which of these she actually spent, so it won't guess. Restore only the ones you know are wrong.</div>
          ${vm.noRedeemedPrizes ? `<div style="font-size:13px;font-weight:800;color:var(--ink-soft);">No prizes are marked used.</div>` : ""}
          ${vm.redeemedPrizes.map(p => `
          <div style="display:flex;align-items:center;gap:10px;padding:7px 0;border-top:1px solid var(--hairline);">
            <div style="flex:1;min-width:0;">
              <div style="font-weight:900;font-size:14px;color:var(--ink);">${escapeHtml(p.label)}</div>
              <div style="font-size:13px;font-weight:800;color:var(--ink-soft);">${escapeHtml(p.dateLine)}</div>
            </div>
            <button type="button" data-action="restorePrize" data-arg="${escapeHtml(p.id)}" style="${kidButton("primary", { minH: 48, px: 15 })}padding:0 14px;">Restore</button>
          </div>`).join("")}
          <button type="button" data-action="closePrizeReview" style="margin-top:9px;min-height:48px;border:none;background:transparent;font-weight:900;font-size:13px;color:var(--ink-soft);cursor:pointer;font-family:inherit;">Done</button>
        </div>` : ""}
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;">
        <input type="text" placeholder="Add a prize… (e.g. 🎨 Craft afternoon)" data-input="newPrize" style="flex:1;min-height:48px;padding:10px 13px;border-radius:var(--radius-md);border:2px solid var(--hairline);font-size:14px;font-weight:700;color:var(--ink);background:var(--surface-2);box-sizing:border-box;font-family:var(--font-ui);">
        <button type="button" data-action="addPrizePoolItem" style="${kidButton("primary", { minH: 48, px: 15 })}padding:0 16px;">Add</button>
      </div>
      ${!vm.isDefaultPool ? `<button type="button" data-action="resetPrizePool" style="margin-top:8px;min-height:48px;border:none;background:none;color:var(--ink-soft);font-weight:800;font-size:13px;text-decoration:underline;cursor:pointer;font-family:inherit;">Reset to default pool</button>` : ""}
    </div>
    <div style="border-top:1.5px solid var(--hairline);padding-top:16px;">
      <div style="font-weight:900;font-size:13px;letter-spacing:var(--ls-label);text-transform:uppercase;color:var(--ink-soft);margin-bottom:7px;">Backup &amp; restore 💾</div>
      <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-bottom:9px;line-height:1.5;">A full copy of <strong>${escapeHtml(vm.settingsName)}</strong>'s data — sessions, XP, prizes, quiz mastery, trackers. Restoring only adds; nothing already on this device is overwritten. Each athlete backs up separately.</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button type="button" data-action="downloadBackup" style="min-height:48px;border:2px solid var(--aqua);background:var(--aqua-wash);color:var(--aqua-ink);border-radius:var(--radius-pill);font-weight:900;font-size:13px;padding:0 16px;cursor:pointer;font-family:inherit;">⬇︎ Download backup</button>
        <label style="min-height:48px;display:inline-flex;align-items:center;border:2px solid var(--hairline);background:var(--surface-2);color:var(--ink);border-radius:var(--radius-pill);font-weight:900;font-size:13px;padding:0 16px;cursor:pointer;">⬆︎ Restore from file
          <input type="file" accept="application/json,.json" data-input="restoreBackup" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none;">
        </label>
      </div>
      ${vm.backupNote ? `<div role="status" style="margin-top:10px;font-size:13px;font-weight:800;line-height:1.5;color:${vm.backupNoteOk ? "var(--mint-ink)" : "var(--stop-ink)"};background:${vm.backupNoteOk ? "var(--mint-wash)" : "var(--stop-wash)"};border-radius:12px;padding:9px 12px;">${escapeHtml(vm.backupNote)}</div>` : ""}
      ${vm.pendingRestore ? `
      <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
        <button type="button" data-action="confirmRestore" style="${kidButton("stop", { minH: 48, px: 19 })}padding:0 18px;">Merge ${escapeHtml(vm.pendingRestore.from)}’s data into ${escapeHtml(vm.pendingRestore.to)} anyway</button>
        <button type="button" data-action="cancelRestore" style="min-height:48px;border:2px solid var(--hairline);border-radius:var(--radius-pill);background:var(--surface);color:var(--ink-soft);font-weight:900;font-size:13px;padding:0 18px;cursor:pointer;font-family:inherit;">Cancel</button>
      </div>` : ""}
    </div>
    <div style="border-top:1.5px solid var(--hairline);padding-top:16px;">
      <div style="font-size:15px;color:var(--stop-ink);line-height:1.5;font-weight:700;">🔴 Sharp pain, pinching, or numbness → STOP immediately and tell a grown-up.</div>
    </div>
    <div data-app-version style="font-size:13px;font-weight:700;color:var(--ink-soft);">App version on this device: ${escapeHtml(vm.appVersion || "not known yet")}</div>
  </div>`;
}

function coachingTab(vm) {
  const c = vm.coaching;
  const rungBtn = (name, lvl, cur, action = "setLadderRung") => `<button type="button" data-action="${action}" data-arg="${escapeHtml(name)}|${lvl}" style="width:48px;height:48px;min-height:48px;border-radius:50%;border:2px solid ${lvl <= cur ? "var(--btn-primary-bg,var(--aqua))" : "var(--hairline)"};background:${lvl <= cur ? "var(--btn-primary-bg,var(--aqua))" : "var(--surface)"};color:${lvl <= cur ? "var(--btn-primary-text,#fff)" : "var(--ink-soft)"};font-weight:900;font-size:15px;cursor:pointer;font-family:inherit;">${lvl}</button>`;
  return `
  <div style="display:flex;flex-direction:column;gap:14px;">
    ${!c.showGate ? "" : card(`
      ${secTitle("Valgus gate 🔒")}
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px;flex-wrap:wrap;">
        <div style="flex:1;min-width:220px;">
          <div style="font-size:15px;font-weight:900;color:${c.gate.unlocked ? "var(--mint-ink)" : "var(--sun-ink)"};">${c.gate.unlocked ? "🔓" : "🔒"} ${esc(c.gateLabel)}</div>
          <div style="font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:4px;">${esc(c.gateProgress)}</div>
        </div>
        <button type="button" data-action="toggleGate" style="min-height:48px;border:2px solid ${c.gate.unlocked ? "var(--sun)" : "var(--mint)"};background:${c.gate.unlocked ? "var(--sun-wash)" : "var(--mint-wash)"};color:${c.gate.unlocked ? "var(--sun-ink)" : "var(--mint-ink)"};border-radius:var(--radius-pill);font-weight:900;font-size:13px;padding:0 16px;cursor:pointer;font-family:inherit;">${c.gate.unlocked ? "Re-lock the gate" : "Coach unlock"}</button>
      </div>`)}
    ${card(`
      ${secTitle("Independence Ladder · Top 7")}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 12px;line-height:1.3;">L1 guided → L5 fully independent. Tap the rung she's earned for each station.</div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${c.ladderRows.map(r => `
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="flex:1;min-width:180px;font-size:14px;font-weight:800;color:var(--ink);">${esc(r.name)}</span>
            <div style="display:flex;gap:6px;">${[1, 2, 3, 4, 5].map(l => rungBtn(r.name, l, r.level)).join("")}</div>
          </div>`).join("")}
      </div>`)}
    ${card(`
      ${secTitle("Station steps" + (c.stepAsks ? " · " + c.stepAsks + " ask" + (c.stepAsks === 1 ? "" : "s") : ""))}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 12px;line-height:1.3;">Step 1 → 5 for each movement. The session shows her step; warm-up round 1 is one step lower. The app never changes a step by itself. On a moving step, her finish-screen answers tune only the clock, 5 s at a time; the reps stay.</div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${c.stepRows.map(r => `
          <div style="display:flex;flex-direction:column;gap:6px;" data-station-step="${esc(r.key)}">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span style="flex:1;min-width:180px;">
                <span style="display:block;font-size:13px;font-weight:900;color:var(--ink-soft);text-transform:uppercase;letter-spacing:var(--ls-label);">${esc(r.label)}</span>
                <span style="font-size:14px;font-weight:800;color:var(--ink);">${esc(r.name)}</span>
              </span>
              <div style="display:flex;gap:6px;">${[1, 2, 3, 4, 5].map(l => rungBtn(r.key, l, r.level, "setStationStep")).join("")}</div>
            </div>
            ${r.clock ? `
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;" data-step-clock="${esc(r.key)}">
              <span style="flex:1;min-width:160px;font-size:13px;font-weight:800;color:var(--ink-soft);line-height:1.35;">${esc(r.clock)}</span>
              ${r.clockReset ? `<button type="button" data-action="resetStepClock" data-arg="${esc(r.clockReset.arg)}" style="${kidButton("neutral", { minH: 44, px: 13 })}padding:0 12px;">${esc(r.clockReset.label)}</button>` : ""}
            </div>` : ""}
            ${r.ask ? `
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--sun-wash);border-radius:var(--radius-md);padding:8px 12px;" data-step-ask-row="${esc(r.key)}">
              <span style="flex:1;min-width:160px;font-size:14px;font-weight:900;color:var(--sun-ink);">🙋 ${esc(r.ask)}</span>
              <button type="button" data-action="approveStepUp" data-arg="${esc(r.key)}" style="${kidButton("primary", { minH: 48, px: 14 })}padding:0 16px;">Approve</button>
              <button type="button" data-action="declineStepUp" data-arg="${esc(r.key)}" style="${kidButton("neutral", { minH: 48, px: 14 })}padding:0 16px;">Not yet</button>
            </div>` : ""}
          </div>`).join("")}
      </div>`)}
    ${splitCheckCard(c)}
    ${card(`
      ${secTitle("PR board · Week " + c.trackerWeek + " of 4")}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 12px;line-height:1.3;">Each day's PR sentinel, tracked over a 4-week window. Enter this week's best.</div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${c.prFields.map(f => {
          const cur = (c.tracker["week" + c.trackerWeek] || {})[f.key] || "";
          const history = [1, 2, 3, 4].map(w => (c.tracker["week" + w] || {})[f.key]).map(v => v == null || v === "" ? "·" : v).join(" / ");
          return `
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="flex:1;min-width:220px;font-size:14px;font-weight:800;color:var(--ink);">${esc(f.label)}</span>
            <span style="font-size:13px;font-weight:800;color:var(--ink-soft);">W1–4: ${history}</span>
            <input type="number" value="${escapeHtml(String(cur))}" data-input="pr" data-key="${esc(f.key)}" placeholder="—" style="width:80px;min-height:48px;padding:9px 11px;border-radius:var(--radius-md);border:2px solid var(--hairline);font-size:15px;font-weight:800;color:var(--ink);background:var(--surface-2);box-sizing:border-box;font-family:var(--font-ui);">
          </div>`;
        }).join("")}
      </div>
      <button type="button" data-action="saveTrackerWeek" style="margin-top:12px;${kidButton("primary", { minH: 48, px: 15 })}padding:0 20px;">Save week ${esc(c.trackerWeek)}</button>`)}
    ${card(`
      ${secTitle("Standing rules")}
      <div style="margin-top:10px;" data-standing-rules="1">
      ${vm.standingRules.map(sr => `<div style="padding:8px 0;border-bottom:1px solid var(--hairline);font-size:15px;color:var(--ink);line-height:1.4;">${sr}</div>`).join("")}
      </div>`)}
    ${card(`
      ${secTitle("Engagement system · this week")}
      <div style="font-size:13px;color:var(--ink-soft);margin:4px 0 12px;line-height:1.3;">One shared game per week keeps a grown-up genuinely in it.</div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${Object.entries(c.engagementSystems).map(([key, sys]) => `
          <button type="button" data-action="pickEngagement" data-arg="${key}" style="min-height:48px;display:flex;align-items:flex-start;gap:10px;text-align:left;background:${c.engagement === key ? "var(--aqua-wash)" : "var(--surface-2)"};border:2px solid ${c.engagement === key ? "var(--aqua)" : "transparent"};border-radius:14px;padding:12px 14px;cursor:pointer;font-family:inherit;">
            <span style="font-size:18px;">${c.engagement === key ? "✅" : "🎲"}</span>
            <span>
              <span style="display:block;font-size:14px;font-weight:900;color:var(--ink);">${esc(sys.label)}</span>
              <span style="display:block;font-size:13px;font-weight:700;color:var(--ink-soft);margin-top:2px;">${esc(sys.desc)}</span>
            </span>
          </button>`).join("")}
      </div>`)}
  </div>`;
}

/* Shown when the unlock has expired while the Zone was left open. It is
   REINFORCEMENT, not the boundary: every action behind this screen re-checks for
   itself (js/gate.js), because an action is reachable whether or not a button
   for it was drawn, and hiding controls has never been authorization. */
function lockedZone() {
  return `
    <div style="flex:1;min-width:0;padding:24px 26px;overflow-y:auto;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;">
      ${imgWithFallbacks(photoSources(POSES.remember), `alt="" style="height:150px;object-fit:contain;"`)}
      <div style="font-family:var(--font-display);font-weight:600;font-size:28px;color:var(--ink);">Grown-up Zone 🧑</div>
      <div style="font-size:15px;font-weight:800;color:var(--ink-soft);line-height:1.5;max-width:380px;">This part is for a grown-up. The unlock has timed out — tap 🧑 again and enter the PIN.</div>
      <button type="button" data-action="nav" data-arg="grownup" style="${kidButton("primary", { minH: 48, px: 15 })}padding:0 22px;">Unlock</button>
    </div>`;
}

export function grownupScreen(vm) {
  const tab = vm.guTab;
  if (!vm.grownupUnlocked) return lockedZone();
  return `
    <div style="flex:1;min-width:0;padding:24px 26px;overflow-y:auto;box-sizing:border-box;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:18px;flex-wrap:wrap;">
        <div style="font-family:var(--font-display);font-weight:600;font-size:32px;color:var(--ink);">Grown-up Zone 🧑</div>
        <span data-app-version-chip="1" style="font-size:13px;font-weight:900;color:var(--ink-soft);background:var(--surface-2);border-radius:var(--radius-pill);padding:6px 12px;letter-spacing:var(--ls-label);">${vm.appVersionShort ? "APP " + esc(vm.appVersionShort) : "APP VERSION NOT KNOWN YET"}</span>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px;flex-wrap:wrap;">
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,auto));flex:1 1 auto;max-width:100%;background:var(--surface-2);border-radius:28px;padding:4px;gap:4px;" data-tab-scroll="1">
          ${vm.tabs.map(t => `<button type="button" data-action="setGuTab" data-arg="${esc(t.key)}" style="${t.style}">${esc(t.label)}</button>`).join("")}
        </div>
        ${(tab === "overview" || tab === "analytics") ? `
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          <span style="font-size:13px;font-weight:900;letter-spacing:var(--ls-label);color:var(--ink-soft);text-transform:uppercase;">Period</span>
          <div style="display:flex;background:var(--surface-2);border-radius:var(--radius-pill);padding:3px;gap:3px;min-width:210px;">
            ${vm.scopeTabs.map(st => `<button type="button" data-action="setGsScope" data-arg="${esc(st.key)}" style="${st.style}">${esc(st.label)}</button>`).join("")}
          </div>
        </div>` : ""}
      </div>
      ${tab === "overview" ? overviewTab(vm)
        : tab === "report" ? reportTab(vm)
        : tab === "analytics" ? analyticsTab(vm)
        : tab === "formcheck" ? formCheckTab(vm)
        : tab === "coaching" ? coachingTab(vm)
        : tab === "library" ? libraryTab(vm)
        : settingsTab(vm)}
    </div>`;
}
