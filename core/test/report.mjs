/* ============================================================
   THE WEEKLY REPORT (round 16 PR 2: W1, D2–D6; 13 Dec 2026: R2–R5).

   One report model per Monday–Sunday week (Edmonton dates), built from saved
   records only, drawn as real tables (at most four columns): her days with
   plan vs real minutes, where the time went, the morning stretch move by
   move, the training moves (done · short · missed), Sunday's recovery moves,
   the step log, the split check, the Body Checks and pain stops, and her own
   answers; plus the 5-line summary she sends with the file.

   Every number here is checked against the records this file seeds, never
   against today's plan. Runs against BOTH apps' content: nothing below names
   a move — names and labels come from the plan's own tables.
   ============================================================ */
import { store, data, engine, outcome, util, sport, pinClock, gvm } from "./harness.mjs";
import { exAtRound } from "../plan.js";
const rep = await import(new URL("../vm/report.js", import.meta.url).href);
const repScreen = await import(new URL("../screens/report.js", import.meta.url).href);

let passed = 0;
const ok = (cond, msg) => { if (!cond) throw new Error("FAIL: " + msg); passed++; };

const STEPS = data.STEPS;
const CORE = { front: "Front", sideplank: "Side", twist: "Twist", hip: "Hip", back: "Back" };
const SEV = { 2: "tired", 3: "not right", 4: "pain" };
const MOOD = { great: "😀", okay: "🙂", tired: "😴" };
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const shift = (iso, n) => { const t = new Date(iso + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const dow = iso => DOW[new Date(iso + "T12:00:00Z").getUTCDay()];
// Noon in Edmonton (UTC-6 in September and October).
const noon = (iso, h = 18) => iso + "T" + String(h).padStart(2, "0") + ":00:00Z";
/* F1 (14 Dec 2026): a row is a MOVE. A station's rows are keyed by the move
   and its step, and labelled "<move> (<station>, step <n>)". */
const stLabel = k => CORE[k] || STEPS[k].label;
const keyOf = r => r.station ? "s|" + r.station + "|" + r.step + "|" + r.name : "n|" + r.name;
const labelOf = r => r.station ? r.name + " (" + stLabel(r.station) + ", step " + r.step + ")" : r.name;
const isWarm = block => block !== "main";

/* ---- the seed -------------------------------------------------------------
   One saved training row for `dayKey` on `date`, built from that day's own
   circuits at `light`. `fate(row)` decides each planned row: "done",
   "partial", "skipped" or "stop" (she stopped here: this row and every row
   after it are never written). Every planned row's fate is kept in `plan`, so
   the expected numbers come from the seed, not from the code under test. */
const plan = [];
let rowAt = 0;
function training(dayKey, date, light, opts = {}) {
  const circuits = engine.assembleCircuits(dayKey, light);
  const ledger = [];
  let stopped = false;
  circuits.forEach((c, ci) => {
    for (let r = 1; r <= c.rounds; r++) {
      c.exercises.forEach((ex, ei) => {
        const x = exAtRound(ex, r);
        if (!x) return;
        const byReps = !!x.byReps;
        // A step the seed sets takes that step's own move name, as the runner saves it.
        const setStep = x.station && opts.stepOf ? opts.stepOf(x.station) : 0;
        const row = { name: setStep ? STEPS[x.station].levels[setStep - 1].name : x.name, block: c.block, ci, ei, round: r, driver: byReps ? "reps" : "time",
          plannedSecs: byReps ? 0 : (x.work || 0), actualSecs: 0, repsPlanned: byReps ? 10 : 0, repsCounted: 0,
          segmentsPlanned: 1, segmentsDone: 0, status: "done", at: ++rowAt,
          ...(x.station ? { station: x.station, step: (opts.stepOf && opts.stepOf(x.station)) || x.step || 1 } : {}) };
        let f = stopped ? "unreached" : (opts.fate ? opts.fate(row) : "done");
        if (f === "stop") { stopped = true; f = "unreached"; }
        // A practice run is never counted, so it is not part of what the report should show.
        if (!opts.practice) plan.push({ date, dayKey, fate: f, row: { ...row }, main: c.block === "main" });
        if (f === "unreached") return;
        row.status = f;
        if (byReps) row.repsCounted = f === "done" ? 10 : f === "partial" ? (opts.reps || 6) : 0;
        else row.actualSecs = f === "done" ? (opts.doneSecs ? opts.doneSecs(row) : row.plannedSecs)
          : f === "partial" ? (opts.partialSecs || 12) : 0;
        ledger.push(row);
      });
    }
  });
  const entry = {
    app: sport.APP_ID, athlete: store.athleteId(), dayKey, dayTitle: data.DAYS[dayKey].title,
    workoutInstanceId: dayKey + "-" + date, isoDate: opts.isoDate || noon(date), dayIso: opts.noDayIso ? null : date,
    durationSecs: (opts.minutes || 24) * 60, sessionType: "main", lightResult: light, suggestedLight: light, light,
    roundsDone: 0, roundsPlanned: engine.roundsForLight(light), dayRoundsPlanned: engine.roundsForLight(light),
    safetyStop: !!opts.pain, pain: !!opts.pain, endedEarly: stopped || !!opts.pain, ledger,
    expectedWork: engine.countExpectedWork(circuits), expectedByRound: engine.countExpectedByRound(circuits),
    outcomeVersion: outcome.OUTCOME_VERSION, completedFully: !stopped && !opts.pain,
    mood: opts.mood || null, wentWell: opts.wentWell || null, nextTime: opts.nextTime || null,
    ...(opts.dayPlannedSecs ? { dayPlannedSecs: opts.dayPlannedSecs } : {}),
    ...(opts.practice ? { practice: true } : {})
  };
  store.saveSession(entry);
  return entry;
}
function morning(date, paid = true, extra = {}) {
  // Every round the stretch runs, each move in the rounds it runs in (the warm-up: round 1 only).
  const cs = engine.morningCircuits();
  const ledger = [];
  cs.forEach((c, ci) => { for (let r = 1; r <= (c.rounds || 1); r++) c.exercises.forEach((ex, ei) => {
    const x = exAtRound(ex, r);
    if (!x) return;
    // A counted stretch move (F2) saves reps, a timed one seconds — as the runner does.
    const n = x.byReps ? x.prescription.totalReps : 0;
    ledger.push({ name: x.name, block: c.block, ci, ei, round: r,
      driver: x.byReps ? "reps" : "time", plannedSecs: x.byReps ? 0 : (x.work || 60), actualSecs: paid ? (x.work || 30) : 0,
      repsPlanned: n, repsCounted: paid ? n : 0,
      status: paid ? "done" : "skipped", at: ++rowAt });
  }); });
  store.saveSession({ app: sport.APP_ID, athlete: store.athleteId(), dayKey: ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][new Date(date + "T12:00:00Z").getUTCDay()],
    isoDate: noon(date, 13), dayIso: date, durationSecs: 600, sessionType: "morning", ledger, safetyStop: false,
    expectedWork: ledger.length, outcomeVersion: outcome.OUTCOME_VERSION, completedFully: paid, ...extra });
}
function sunday(date, opts = {}) {
  const names = engine.assembleRecoveryCircuit("sunday").flatMap(c => c.exercises.map(e => e.name));
  const ledger = names.map((name, ei) => ({ name, block: "recovery", ci: 0, ei, round: 1, driver: "time",
    plannedSecs: 60, actualSecs: 60, repsPlanned: 0, repsCounted: 0, status: "done", at: ++rowAt }));
  store.saveSession({ app: sport.APP_ID, athlete: store.athleteId(), dayKey: "sunday", dayTitle: data.DAYS.sunday.title,
    isoDate: noon(date, 17), dayIso: date, durationSecs: (opts.minutes || 22) * 60, sessionType: "spa", careXp: true,
    lightResult: "recovery", light: "recovery", ledger, safetyStop: false, pain: false, expectedWork: names.length,
    outcomeVersion: outcome.OUTCOME_VERSION, completedFully: true, mood: opts.mood || null,
    wentWell: opts.wentWell || null, nextTime: opts.nextTime || null });
  return names.length;
}
const writeChecks = rows => store.writeStorage(store.LS_READINESS_LOG, rows);
const check = (date, h, extra) => ({ at: new Date(noon(date, h)).getTime(), answers: {}, zoneSev: {}, severity: null,
  suggestedLight: "green", finalLight: "green", wasOverridden: false, resultSource: "bodycheck", abnormal: false, ...extra });
/* The step log, written the way the store writes it, at a pinned time. */
function stepAt(date, fn) { const restore = pinClock(noon(date, 19)); try { fn(); } finally { restore(); } }

/* A not-reached main row can be named only when it is a station the same
   day's written rows show (a station is the same in every round); any other
   move may be a different round variant, so the report cannot name it. */
const nameable = p => !!p.row.station && plan.some(q => q.date === p.date && q.dayKey === p.dayKey && q.main
  && q.fate !== "unreached" && q.row.station === p.row.station);

/* Expected exercise tallies for one week, from the seed's own fates. */
function tallies(from, to) {
  const g = new Map();
  plan.filter(p => p.date >= from && p.date <= to).forEach(p => {
    const k = (isWarm(p.row.block) ? "w|" : "m|") + keyOf(p.row);
    const t = g.get(k) || { label: labelOf(p.row), warm: isWarm(p.row.block), core: !!CORE[p.row.station] && !isWarm(p.row.block),
      done: 0, partial: 0, missed: 0, steps: new Set() };
    if (p.fate === "done" || p.fate === "partial") {
      t[p.fate]++;
      t.steps.add(p.row.step);
    } else if (p.fate === "skipped") t.missed++;
    // Not reached: a station is the same in every round, so it is named; any other
    // move can vary by round, so the report counts it on the "not named" line.
    else if (p.fate === "unreached" && p.main && nameable(p)) t.missed++;
    g.set(k, t);
  });
  return g;
}

/* Helpers on the model: a section by key, a row by its first cell. */
const sec = (R, key) => R.sections.find(x => x.key === key);
const rowOf = (R, key, first) => (sec(R, key).rows || []).find(r => r[0] === first);
const mainRow = (R, label) => { const m = sec(R, "moves"); const i = m.rows.findIndex((r, n) => r[0] === label && !m.warm[n]); return i < 0 ? null : { cells: m.rows[i], note: m.notes[i] }; };
const warmRow = (R, label) => { const m = sec(R, "moves"); const i = m.rows.findIndex((r, n) => r[0] === label && m.warm[n]); return i < 0 ? null : { cells: m.rows[i], note: m.notes[i] }; };
const dump = R => "\n--- report ---\n" + R.sections.map(x => "## " + x.title + "\n" + (x.rows || []).map(r => r.join(" | ")).join("\n")).join("\n") + "\n--------------";

/* =========================================================================
   1. THE REPORT WEEK — Monday reports the week just finished; any other day
      reports this Monday–Sunday so far. Edmonton dates, both TZ runs.
   ========================================================================= */
{
  const w = util.reportWeek("2026-09-21");     // a Monday
  ok(w.from === "2026-09-14" && w.to === "2026-09-20", "Monday reports the week just finished: " + w.from + " – " + w.to);
  ok(w.label === "Sep 14–20, 2026", "and labels it Sep 14–20, 2026: " + w.label);
  const s = util.reportWeek("2026-09-20");     // a Sunday
  ok(s.from === "2026-09-14" && s.to === "2026-09-20", "Sunday reports its own week");
  const d = util.reportWeek("2026-09-16");     // a Wednesday
  ok(d.from === "2026-09-14" && d.to === "2026-09-20", "a Wednesday reports this week so far");
  ok(util.reportWeek("2026-12-01").label === "Nov 30–Dec 6, 2026", "a week across two months: " + util.reportWeek("2026-12-01").label);
  ok(util.reportWeek("2027-01-01").label === "Dec 28, 2026–Jan 3, 2027", "a week across two years: " + util.reportWeek("2027-01-01").label);
  ok(util.reportWeek("2026-12-07").from === "2026-11-30" && util.reportWeek("2026-12-13").from === "2026-12-07",
     "Mon Dec 7 reports Nov 30 – Dec 6; Sun Dec 13 reports Dec 7 – 13");
  /* The default is TODAY IN EDMONTON, not the UTC date. */
  let restore = pinClock("2026-09-21T05:00:00Z");   // Sun Sep 20, 23:00 in Edmonton
  ok(rep.weekReport().range.from === "2026-09-14", "late Sunday evening in Edmonton is still Sunday: this week");
  restore();
  restore = pinClock("2026-09-22T05:30:00Z");       // Mon Sep 21, 23:30 in Edmonton
  ok(rep.weekReport().range.from === "2026-09-14", "late Monday evening in Edmonton is still Monday: last week");
  restore();
  restore = pinClock("2026-09-22T07:00:00Z");       // Tue Sep 22, 01:00 in Edmonton
  ok(rep.weekReport().range.from === "2026-09-21", "just past midnight Tuesday: this week");
  restore();
}

/* =========================================================================
   2. AN EMPTY WEEK — every section says so; the tables are drawn anyway.
   ========================================================================= */
localStorage.clear(); store.migrate();
store.updateSettings({ athleteName: "" });
{
  const r = rep.weekReport("2026-09-21");
  ok(r.subject === "Weekly report — " + sport.ATHLETE_DEFAULT + " — Sep 14–20, 2026",
     "the subject names her (the default name when none is set) and the week: " + r.subject);
  ok(r.fileName === sport.ATHLETE_DEFAULT + " week 2026-09-14.html", "the file is <Name> week <Monday>.html: " + r.fileName);
  ok(r.sections.map(x => x.key).join() === "days,over,stretch,moves,recovery,steps,split,body,answers",
     "the sections, in order: " + r.sections.map(x => x.key).join());
  ok(sec(r, "days").rows.length === 7 && sec(r, "days").rows.every(x => x[3] === "—"), "seven days, none with a sitting");
  ["stretch", "moves", "recovery", "steps", "split", "body", "answers"].forEach(k =>
    ok(!sec(r, k).rows.length, "an empty " + k + " section has no rows"));
  ok(r.summary.length === 5 && r.summary[0] === "Stretch days: 0 of 7" && r.summary[4] === "Pain stop: none",
     "the 5-line summary of an empty week: " + r.summary.join(" / "));
  const html = repScreen.reportTables(r);
  ok((html.match(/None this week\./g) || []).length === 7, "an empty section says None this week.");
}

/* =========================================================================
   3. A SEEDED WEEK — Mon 14 – Sun 20 September 2026.
   ========================================================================= */
localStorage.clear(); store.migrate();
store.updateSettings({ athleteName: "Robin", parentEmail: "mom+swim@example.com" });
const W = { mon: "2026-09-14", tue: "2026-09-15", wed: "2026-09-16", thu: "2026-09-17", fri: "2026-09-18", sat: "2026-09-19", sun: "2026-09-20" };
const dayHas = (dayKey, pred) => engine.assembleCircuits(dayKey, "green").some(c => c.exercises.some(pred));
const coreKey = ["front", "sideplank", "twist", "hip", "back"].find(k => dayHas("monday", e => e.station === k));
const repMove = engine.assembleCircuits("tuesday", "yellow").find(c => c.block === "main").exercises.find(e => e.byReps && !e.station);
ok(coreKey && repMove, "Monday has a core station (" + coreKey + ") and Tuesday a counted main move (" + (repMove && repMove.name) + ")");

// Monday: green, all done; one core hold short in round 2. Its day plan is saved (R5).
training("monday", W.mon, "green", { mood: "great", wentWell: "Strong holds", minutes: 24, dayPlannedSecs: 25 * 60,
  fate: r => r.block === "main" && r.round === 2 && r.station === coreKey ? "partial" : "done", partialSecs: 30 });
// Tuesday: yellow; the counted main move skipped in round 1 (⏭), partial in round 2.
training("tuesday", W.tue, "yellow", { mood: "okay", nextTime: "Slow down", minutes: 19,
  fate: r => r.block === "main" && r.name === repMove.name ? (r.round === 1 ? "skipped" : "partial") : "done", reps: 6 });
// Wednesday: green, she stopped after three main moves of round 2 — the rest of round 2 and all of round 3 not reached.
{
  let mainSeen = 0;
  training("wednesday", W.wed, "green", { mood: "tired", minutes: 15,
    fate: r => { if (r.block === "main" && r.round === 2 && ++mainSeen > 3) return "stop"; return "done"; } });
}
// Thursday: red, ended on a pain stop.
training("thursday", W.thu, "red", { pain: true, minutes: 8 });
// Friday: nothing but a practice run (never counted) and a stretch that did not pay.
training("friday", W.fri, "green", { practice: true });
// Saturday: green, all done, done holds a touch short of the clock; the core station now at step 2.
ok(dayHas("saturday", e => e.station === coreKey), "Saturday runs the same core station");
training("saturday", W.sat, "green", { wentWell: "Strong holds", minutes: 26, stepOf: k => k === coreKey ? 2 : 0,
  doneSecs: r => r.plannedSecs === 40 ? 38 : r.plannedSecs });
// Sunday: the recovery.
const sunMoves = sunday(W.sun, { mood: "great", minutes: 22 });
// Outside the week: the Sunday before and the Monday after.
training("saturday", "2026-09-13", "green", { isoDate: "2026-09-14T05:30:00Z", noDayIso: true });   // Sun 13th, 23:30 Edmonton
training("monday", "2026-09-21", "green", {});
// A Sunday-night row with no dayIso, filed by its Edmonton date: Sun 20th 23:00 is IN the week.
training("friday", W.sun, "red", { isoDate: "2026-09-21T05:00:00Z", noDayIso: true, minutes: 5 });
// Morning stretches: Mon, Tue, Wed, Sat paid; Thu skipped (does not pay); Fri practice.
[W.mon, W.tue, W.wed, W.sat].forEach(d => morning(d, true));
morning(W.thu, false);
morning(W.fri, true, { practice: true });
morning("2026-09-21", true);          // next week
// Body Checks: Mon green (not listed), Tue yellow with a tired calf, Wed a stop on the knees, last week's (not listed).
const calf = data.BODY_ZONES.find(z => z.label === "Calf"), knees = data.BODY_ZONES.find(z => z.label === "Knees");
writeChecks([
  check("2026-09-11", 15, { suggestedLight: "red", finalLight: "red", abnormal: true, zoneSev: { [calf.n]: 3 } }),
  check(W.mon, 15, {}),
  check(W.tue, 15, { suggestedLight: "yellow", finalLight: "yellow", abnormal: true, zoneSev: { [calf.n]: 2 } }),
  check(W.wed, 15, { suggestedLight: "red", finalLight: null, abnormal: true, ended: "stop", zoneSev: { [knees.n]: 4 }, severity: 4 })
]);
// The step log: last week's set (not listed), Wed set, Thu her ask, Fri approved.
stepAt("2026-09-10", () => store.setStationStep("back", 2));
stepAt(W.wed, () => store.setStationStep(coreKey, 2));
stepAt(W.thu, () => store.askStepUp(["hip"]));
stepAt(W.fri, () => store.answerStepUp("hip", true));
// Split checks: last Saturday, then this Saturday (middle left blank).
store.saveSplitCheck({ left: 20, right: 22, middle: 30 }, "2026-09-12");
store.saveSplitCheck({ left: 18, right: 21, middle: null }, W.sat);

const R = rep.weekReport("2026-09-21");
const show = dump(R);

/* ---- subject, range ---- */
ok(R.subject === "Weekly report — Robin — Sep 14–20, 2026", "subject: " + R.subject);
ok(R.range.from === W.mon && R.range.to === W.sun, "the range is the week just finished");
ok(R.fileName === "Robin week 2026-09-14.html", "the file name: " + R.fileName);

/* ---- the days: stretch, sessions, minutes plan → real (R5) ---- */
ok(R.stretchDays === 4 && R.summary[0] === "Stretch days: 4 of 7",
   "4 paid stretches Mon–Sat (Thu skipped, Fri practice, next Monday outside)" + show);
const recs = outcome.dayRecords({ sessions: store.loadSessions(), dayProgress: () => null })
  .filter(r => r.date >= W.mon && r.date <= W.sun);
const LIGHT = { green: "Green", yellow: "Yellow", red: "Red" };
recs.forEach(r => {
  const want = r.care
    ? "Recovery · " + r.performances.performed + " of " + r.performances.planned + " moves"
    : LIGHT[r.light] + " · " + r.mainRoundsDone + " of " + r.roundsPlanned + " rounds";
  ok(rowOf(R, "days", dow(r.date))[2].split(" + ").includes(want), dow(r.date) + "'s session cell has " + want + show);
});
ok(rowOf(R, "days", "Mon")[2] === "Green · 3 of 3 rounds", "Monday: green, 3 of 3 rounds");
ok(rowOf(R, "days", "Wed")[2] === "Green · 1 of 3 rounds", "Wednesday stopped in round 2: 1 of 3 rounds");
ok(rowOf(R, "days", "Sun")[2].includes("Recovery · " + sunMoves + " of " + sunMoves + " moves"), "R3: the Sunday recovery is on its day row");
ok(rowOf(R, "days", "Fri")[2] === "—", "Friday's practice run is not a session");
ok(rowOf(R, "days", "Mon")[1] === "✓" && rowOf(R, "days", "Thu")[1] === "—" && rowOf(R, "days", "Sun")[1] === "—", "the stretch column: Mon ✓, Thu —, Sun — (S1: Sunday has the stretch too)");
// Monday: 25 min planned (its saved day plan); real = 24 min training + 10 min stretch.
ok(rowOf(R, "days", "Mon")[3] === "25 → 34", "R5: Monday plan 25 → real 34 min: " + rowOf(R, "days", "Mon")[3]);
ok(rowOf(R, "days", "Tue")[3] === "? → 29", "a day with no saved plan shows ? → its real minutes: " + rowOf(R, "days", "Tue")[3]);
ok(R.sessionDays === 6 && R.summary[1] === "Sessions: 6 of 7 days", "sessions: 6 of 7 days (Fri only practised): " + R.summary[1]);
ok(R.summary[2] === "Minutes this week: plan " + R.weekPlanMin + ", real " + R.weekRealMin, "the summary's minutes line: " + R.summary[2]);
ok(R.summary[4] === "Pain stop: Thu", "the summary names the pain stop: " + R.summary[4]);

/* ---- R3: the morning stretch, move by move ---- */
{
  const names = [...new Set(engine.morningCircuits().flatMap(c => c.exercises.map(e => e.name)))];
  const st = sec(R, "stretch");
  ok(st.rows.length === names.length && names.every(n => rowOf(R, "stretch", n)), "every stretch move has its own row (" + names.length + ")" + show);
  // Five days held a stretch row: Mon, Tue, Wed, Sat paid and Thu's skipped one.
  names.forEach(n => ok(rowOf(R, "stretch", n)[1] === "5", n + ": 5 days with a row"));
  const one = rowOf(R, "stretch", names[1]);
  ok(/^8 of 10$/.test(one[2]), "a move of both rounds: 8 full holds of 10 rows (Thu skipped twice): " + one[2]);
  const warm = rowOf(R, "stretch", names[0]);
  ok(warm[2] === "4 of 5", "the warm-up runs once a day: 4 of 5: " + warm[2]);
  /* F2 (14 Dec 2026): a counted stretch move reads in reps, a timed one in
     seconds. Thu's two skipped rows count 0, so the average is under the ask. */
  const all = engine.morningCircuits().flatMap(c => c.exercises);
  const counted = all.filter(e => e.byReps), timed = all.filter(e => !e.byReps);
  ok(counted.length >= 1, "the stretch has a counted move (" + counted.map(e => e.name).join() + ")");
  counted.forEach(e => {
    const n = e.prescription.totalReps, cell = rowOf(R, "stretch", e.name)[3];
    ok(cell === Math.round(n * 8 / 10) + " of " + n + " reps", e.name + ": reps counted of " + n + " reps: " + cell);
  });
  timed.forEach(e => ok(/^\d+ of \d+ s$/.test(rowOf(R, "stretch", e.name)[3]), e.name + ": a timed move stays in seconds"));
}

/* ---- training moves ---- */
const tal = tallies(W.mon, W.sun);
const warmGone = plan.filter(p => p.date >= W.mon && p.date <= W.sun && p.fate === "unreached" && !p.main).length;
for (const t of tal.values()) if (t.warm) {
  const row = warmRow(R, t.label);
  ok(row && row.cells.slice(1).join() === [t.done, t.partial, t.missed].join(), "warm-up row for " + t.label + show);
}
ok(warmGone ? sec(R, "moves").extra.includes("Warm-up not reached: " + warmGone) : !sec(R, "moves").extra.some(l => l.startsWith("Warm-up not reached")),
   "warm-up moves not reached: " + warmGone + show);
const seedRows = plan.filter(p => p.date >= W.mon && p.date <= W.sun && !isWarm(p.row.block));
for (const [k, t] of tal) {
  if (t.warm) continue;
  const rows = seedRows.filter(p => "m|" + keyOf(p.row) === k && (p.fate === "done" || p.fate === "partial"));
  const label = t.label;
  const row = mainRow(R, label);
  ok(row, "a row for " + label + show);
  ok(row.cells.slice(1).join() === [t.done, t.partial, t.missed].join(),
     label + ": " + t.done + " done · " + t.partial + " short · " + t.missed + " missed — " + row.cells.join(" | "));
  if (!rows.length) continue;
  if (rows[0].row.driver === "reps") {
    const got = rows.reduce((a, p) => a + (p.fate === "done" ? 10 : 6), 0), want = rows.length * 10;
    ok(row.note === got + " of " + want + " reps", label + ": reps counted of planned — " + row.note);
  } else {
    const secs = rows.map(p => p.fate === "partial" ? (p.dayKey === "monday" ? 30 : 12)
      : p.dayKey === "saturday" && p.row.plannedSecs === 40 ? 38 : p.row.plannedSecs);
    const planS = Math.max(...rows.map(p => p.row.plannedSecs));
    const best = Math.max(...secs), avg = Math.round(secs.reduce((a, b) => a + b, 0) / secs.length);
    ok(row.note === "best " + best + " s, avg " + avg + " s of " + planS, label + ": best " + best + ", avg " + avg + " of " + planS + " — " + row.note);
  }
}
/* F1: the station whose step moved mid-week has one row per step, each under
   its own move name, the lower step first. */
{
  const lv = STEPS[coreKey].levels, mv = sec(R, "moves").rows.map(r => r[0]);
  const l1 = lv[0].name + " (" + CORE[coreKey] + ", step 1)", l2 = lv[1].name + " (" + CORE[coreKey] + ", step 2)";
  ok(mainRow(R, l1) && mainRow(R, l2) && lv[0].name !== lv[1].name, "a step up in the week: a row for each step, by move name" + show);
  ok(mv.indexOf(l1) + 1 === mv.indexOf(l2), "the two steps of one station sit together, step 1 first");
  ok(!mv.some(l => /\(steps? \d/.test(l)), "no row is labelled by a station with its steps");
  ok(mv.findIndex(l => l.includes("(Front, step")) < mv.findIndex(l => l.includes("(Back, step")), "core stations first, Front … Back");
}
/* F1 ACCEPTANCE: no row label of the weekly report — in the model her screen,
   the Grown-up Zone and the file all draw — is a station label, a step-group
   label or a block label. A move is named by the move. */
{
  const CATEGORY = new Set([...Object.values(CORE), ...Object.keys(STEPS).map(k => STEPS[k].label),
    ...Object.values(data.BLOCK_LABEL || {}), ...(data.TOP7 || [])].map(v => String(v).trim().toLowerCase()));
  const check = (Rx, what) => {
    Rx.sections.forEach(x => (x.rows || []).forEach(r =>
      ok(!CATEGORY.has(String(r[0]).trim().toLowerCase()), what + " › " + x.title + ": the row \"" + r[0] + "\" is a category label, not a move")));
    Rx.grownup.sittings.forEach(t => t.rows.forEach(r =>
      ok(!CATEGORY.has(String(r[0]).replace(/ · R\d+$/, "").trim().toLowerCase()), what + " › " + t.title + ": \"" + r[0] + "\" is a category label")));
    Rx.grownup.repeats.rows.forEach(r => ok(!CATEGORY.has(String(r[0]).trim().toLowerCase()), what + " › repeats: \"" + r[0] + "\""));
  };
  check(R, "seeded week");
  // Every station row names its move, then the station and step in brackets.
  const m = sec(R, "moves");
  const stationRows = plan.filter(p => p.date >= W.mon && p.date <= W.sun && p.row.station && p.fate !== "unreached");
  ok(stationRows.length > 0 && stationRows.every(p => m.rows.some(r => r[0] === p.row.name + " (" + stLabel(p.row.station) + ", step " + p.row.step + ")")),
     "every station row reads <move> (<station>, step n)" + show);
  // The step-1 examples of the plan, where this day runs them.
  let examples = 0;
  [["front", 1], ["sideplank", 1], ["twist", 1], ["hip", 1], ["back", 1]].forEach(([k, n]) => {
    const want = STEPS[k].levels[n - 1].name + " (" + CORE[k] + ", step " + n + ")";
    if (stationRows.some(p => p.row.station === k && p.row.step === n && p.main)) { ok(mainRow(R, want), "the row " + want); examples++; }
  });
  ok(examples >= 4, "at least four of the five core stations ran at step 1 and were checked (" + examples + ")");
  // The file she sends and the Grown-up Zone draw these labels, escaped.
  const file = repScreen.reportFile(R), zone = repScreen.reportTables(R, { grownup: true });
  m.rows.forEach(r => ok(file.includes(util.escapeHtml(r[0])) && zone.includes(util.escapeHtml(r[0])), "the file and the Grown-up Zone show " + r[0]));
}
ok(/^\d+,1,[1-9]\d*$/.test(mainRow(R, repMove.name).cells.slice(1).join()), "⏭ and short both counted on " + repMove.name);
const unnamedWeek = plan.filter(p => p.date >= W.mon && p.date <= W.sun && p.fate === "unreached" && p.main && !nameable(p)).length;
ok(unnamedWeek > 0 && sec(R, "moves").extra.includes("Not reached, move not named: " + unnamedWeek),
   "moves not reached that may change by round are a total of their own (" + unnamedWeek + ")" + show);

/* ---- R3: Sunday's recovery moves ---- */
{
  const rc = sec(R, "recovery");
  ok(rc.rows.length === sunMoves && rc.rows.every(r => r[1] === "1 of 1" && r[2] === "—" && r[3] === "0"),
     "every Sunday recovery move has its own row: done 1 of 1, not asked, no extra rounds" + show);
}

/* ---- steps ---- */
const sLabel = k => CORE[k] || (STEPS[k] && STEPS[k].label) || k;
const stepTexts = sec(R, "steps").rows.map(r => r.join(": "));
ok(stepTexts.includes("Wed: " + sLabel(coreKey) + " 1 → 2, set by a grown-up"), "a step set by a grown-up" + show);
ok(stepTexts.includes("Thu: " + sLabel("hip") + " 1 → 2, she asked"), "her ask");
ok(stepTexts.includes("Fri: " + sLabel("hip") + " 1 → 2, approved"), "and the grown-up's answer");
ok(!stepTexts.some(l => l.includes(sLabel("back") + " 1 → 2")), "last week's step move is not in this week's report");

/* ---- split check ---- */
ok(rowOf(R, "split", "Sat").join() === "Sat,18 cm (-2),21 cm (-1),—", "the latest split check, with the change since the one before" + show);

/* ---- body check and pain ---- */
const bodyTexts = sec(R, "body").rows.map(r => r.join(": "));
ok(bodyTexts.includes("Tue: Body Check yellow — Calf: tired"), "a non-green check with its zone and severity");
ok(bodyTexts.includes("Wed: Body Check stop — Knees: pain"), "the stop check is listed (D5)");
ok(bodyTexts.includes("Thu: Session ended on a pain stop"), "the pain stop is listed");
ok(!bodyTexts.some(l => /^Mon: Body Check/.test(l)) && !bodyTexts.some(l => l.includes("not right")), "a green check and last week's check are not");

/* ---- her answers ---- */
ok(rowOf(R, "answers", "Mood")[1] === "Mon 😀, Tue 🙂, Wed 😴, Sun 😀", "mood per day" + show);
ok(rowOf(R, "answers", "Went well")[1] === "Strong holds ×2", "the went-well picks, counted");
ok(rowOf(R, "answers", "Next time")[1] === "Slow down", "the next-time picks");

/* ---- the tables: at most 4 columns, every row as wide as its head ---- */
R.sections.forEach(x => {
  ok(x.head.length <= 4, x.key + ": at most 4 columns");
  ok(x.rows.every(r => r.length === x.head.length), x.key + ": every row as wide as its head");
});
{
  const html = repScreen.reportTables(R, { grownup: true });
  ok(!/white-space:\s*pre/.test(html), "no text lined up with spaces anywhere: real tables only");
  // Browser check (14 Dec): a long cell kept on one line made the days table wider than a phone.
  const tds = [...html.matchAll(/<td style="([^"]*)">([^<]*)/g)];
  ok(tds.length > 20 && tds.filter(m => /white-space:nowrap/.test(m[1])).every(m => m[2].length <= 12 + 6),
     "only short cells stay on one line; longer ones wrap");
  ok((html.match(/<table/g) || []).length >= R.sections.filter(x => x.rows.length).length, "every section with rows is a <table>");
  const file = repScreen.reportFile(R);
  ok(file.startsWith("<!DOCTYPE html>") && !/<script/i.test(file) && !/<img/i.test(file) && !/src=|href=/.test(file),
     "the file is one self-contained HTML page: no scripts, pictures or links");
  ok(R.summary.every(l => file.includes(util.escapeHtml(l))), "the file opens with the 5-line summary");
}

/* ---- no planned seconds shown as done ---- */
{
  localStorage.clear(); store.migrate();
  // One day: every hold of the core station cut short at 12 s, the rest done.
  training("monday", "2026-10-05", "green", { fate: r => r.station === coreKey && r.block === "main" ? "partial" : "done", partialSecs: 12 });
  const one = rep.weekReport("2026-10-07");
  const row = mainRow(one, STEPS[coreKey].levels[0].name + " (" + CORE[coreKey] + ", step 1)");
  ok(row && row.cells.slice(1).join() === "0,3,0" && row.note === "best 12 s, avg 12 s of 40", "held 12 s of 40 three times reads 12 s, never 40: " + (row && row.note));
  const warmStations = engine.assembleCircuits("monday", "green").find(c => c.block === "warmup").exercises.filter(e => e.station);
  ok(warmStations.every(e => { const w = warmRow(one, STEPS[e.station].levels[0].name + " (" + STEPS[e.station].label + ", step 1)"); return w && w.cells.slice(1).join() === "2,0,0"; }),
     "each warm-up station by its move name (station, step 1), both rounds done");
  ok(warmStations.every(e => !warmRow(one, STEPS[e.station].label)), "no warm-up row is the bare station label");
}

/* ---- F2: a counted stretch move with every rep counted reads "x of x reps" ---- */
{
  localStorage.clear(); store.migrate();
  morning("2026-10-05", true);
  const one = rep.weekReport("2026-10-07");
  const counted = engine.morningCircuits().flatMap(c => c.exercises).filter(e => e.byReps);
  counted.forEach(e => ok(rowOf(one, "stretch", e.name)[3] === e.prescription.totalReps + " of " + e.prescription.totalReps + " reps",
    e.name + ": every rep counted reads x of x reps: " + rowOf(one, "stretch", e.name)[3]));
  ok(counted.some(e => rowOf(one, "stretch", e.name)[3] === "8 of 8 reps"), "the band move reads 8 of 8 reps");
}

/* ---- F1: a warm-up at step 2 runs round 1 one step lower — two rows, each
   under the move she did. Built from the app's own circuits after the step is
   set, so the names are the runner's. ---- */
{
  localStorage.clear(); store.migrate();
  const wk = engine.assembleCircuits("monday", "green").find(c => c.block === "warmup").exercises.find(e => e.station).station;
  store.setStationStep(wk, 2);
  training("monday", "2026-10-19", "green", {});
  const t = rep.weekReport("2026-10-21"), lv = STEPS[wk].levels, mv = sec(t, "moves").rows.map(r => r[0]);
  const lo = lv[0].name + " (" + STEPS[wk].label + ", step 1)", hi = lv[1].name + " (" + STEPS[wk].label + ", step 2)";
  ok(warmRow(t, lo) && warmRow(t, hi) && warmRow(t, lo).cells[1] === "1" && warmRow(t, hi).cells[1] === "1",
     "a warm-up at step 2: round 1 on the step-1 move, round 2 on the step-2 move: " + mv.join(" / "));
  ok(mv.indexOf(lo) + 1 === mv.indexOf(hi), "the two warm-up rows sit together, the lower step first");
  store.setStationStep(wk, 1);
}

/* ---- F2: a week with older timed rows and new counted rows of one stretch
   move reads the counted rows, in reps ---- */
{
  localStorage.clear(); store.migrate();
  const band = engine.morningCircuits().flatMap(c => c.exercises).find(e => e.byReps);
  morning("2026-10-26", true);
  morning("2026-10-27", true);
  const h = store.loadSessions(), old = h.find(x => x.dayIso === "2026-10-26");
  old.ledger.filter(r => r.name === band.name).forEach(r => { r.driver = "time"; r.plannedSecs = 30; r.actualSecs = 30; r.repsPlanned = 0; r.repsCounted = 0; });
  store.writeStorage(sport.STORAGE_KEYS.sessions, h);
  const n = band.prescription.totalReps, cell = rowOf(rep.weekReport("2026-10-28"), "stretch", band.name);
  ok(cell[1] === "2" && cell[2] === "4 of 4" && cell[3] === n + " of " + n + " reps", "old timed rows and new counted rows: 2 days, 4 full, read in reps: " + cell.join(" | "));
}

/* ---- the unnamed not-reached total ---- */
{
  localStorage.clear(); store.migrate();
  let mainSeen = 0;
  training("monday", "2026-10-12", "green", { fate: r => r.block === "main" && ++mainSeen > 2 ? "stop" : "done" });
  const t = rep.weekReport("2026-10-14");
  const want = plan.filter(p => p.date === "2026-10-12" && p.fate === "unreached" && p.main && !nameable(p)).length;
  ok(want > 0 && sec(t, "moves").extra.includes("Not reached, move not named: " + want),
     "moves she never reached and the record never named are a total (" + want + ")");
}

/* ---- warm-up moves she never reached (D6: missed = ⏭ + not reached) ---- */
{
  localStorage.clear(); store.migrate();
  training("tuesday", "2026-10-13", "green", { fate: r => r.block !== "main" && r.round === 2 ? "stop" : "done" });
  const t = rep.weekReport("2026-10-14");
  const want = plan.filter(p => p.date === "2026-10-13" && p.fate === "unreached" && !p.main).length;
  ok(want > 0 && sec(t, "moves").extra.includes("Warm-up not reached: " + want),
     "warm-up moves she never reached are counted (" + want + ")");
}

/* =========================================================================
   4. R4 — WHERE THE TIME WENT. A sitting with a saved start: each move's
      real time runs from the end of the move before it; Hold + Extra rounds
      + Gaps = real, and the moves' real times add up to the sitting.
   ========================================================================= */
localStorage.clear(); store.migrate();
store.updateSettings({ athleteName: "Robin" });
{
  const t0 = Date.parse("2026-09-15T15:00:00Z");
  const mk = (name, endSecs, o) => ({ name, block: "recovery", round: 1, driver: "time", status: "done", at: t0 + endSecs * 1000, ...o });
  const ledger = [
    mk("A", 50, { plannedSecs: 40, actualSecs: 40, planSecs: 52, planWorkSecs: 40 }),                       // 50 real, 52 plan: on plan
    mk("B", 130, { plannedSecs: 60, actualSecs: 60, planSecs: 70, planWorkSecs: 60, extraSecs: 0 }),       // 80 real, +10: gaps
    mk("C", 230, { plannedSecs: 30, actualSecs: 30, planSecs: 40, planWorkSecs: 30, extraSecs: 50, endAt: t0 + 260 * 1000 }),  // 130 real: extra rounds
    mk("D", 300, { driver: "reps", plannedSecs: 0, actualSecs: 35, planSecs: 20, planWorkSecs: 15, status: "partial" })         // 40 real: reps
  ];
  const session = { app: sport.APP_ID, athlete: store.athleteId(), dayKey: "tuesday", isoDate: new Date(t0 + 305 * 1000).toISOString(),
    startedAt: new Date(t0).toISOString(), dayIso: "2026-09-15", durationSecs: 290, plannedSecs: 180, sessionType: "spa",
    light: "recovery", lightResult: "recovery", ledger, outcomeVersion: outcome.OUTCOME_VERSION, completedFully: true };
  const times = rep.moveTimes(session);
  ok(times.map(t => t.name).join() === "A,B,C,D" && times[2].real === 130 && times[3].real === 40, "each move runs from the end of the one before; C ends after its still-tight part");
  times.forEach(t => ok(Math.abs(t.hold + t.extra + t.gap - t.real) < 0.001, t.name + ": hold + extra + gaps = real"));
  const real = rep.sittingRealSecs(session);
  ok(real === 305, "the sitting's real seconds: start to save: " + real);
  ok(Math.abs(times.reduce((a, t) => a + t.real, 0) - real) <= 5, "the moves add up to the sitting within 5 s");
  const by = Object.fromEntries(times.map(t => [t.name, t]));
  ok(by.A.why === "" && by.B.why === "Gaps" && by.C.why === "Extra rounds" && by.D.why === "Hold" && by.D.holdWord === "Reps",
     "the main reason: A none, B Gaps, C Extra rounds, D Hold (as Reps): " + times.map(t => t.name + "=" + t.why).join(" "));
  store.saveSession(session);
  const sum = rep.sittingSummary(session);
  ok(sum.planMin === 3 && sum.realMin === 5 && sum.full === 3 && sum.total === 4, "the finish summary: plan 3 → real 5, 3 of 4 full");
  ok(sum.over.map(o => o.name).join() === "C,D,B" && sum.over[0].why === "Extra rounds", "the 3 moves furthest over plan, with the reason: " + JSON.stringify(sum.over));
  const card = repScreen.sittingSummaryCard(sum);
  ok(/data-summary-over/.test(card) && card.includes("Extra rounds") && card.includes("3 of 4"), "the finish card draws it");
  const W2 = rep.weekReport("2026-09-16");
  ok(rowOf(W2, "over", "C")[2] === "Extra rounds", "the week's time-over table has C, by Extra rounds" + dump(W2));
  ok(W2.summary[3].startsWith("Most over plan: C (+"), "the summary's top time-over move: " + W2.summary[3]);
  const sit = W2.grownup.sittings[0];
  ok(sit.rows.length === 4 && sit.rows.every(r => r.length === 4), "Grown-up Zone: one Move · Plan · Real · Why row per move");
  ok(sit.rows.find(r => r[0] === "A")[3] === "on plan" && sit.rows.find(r => r[0] === "D")[3].startsWith("Hold +"),
     "A on plan; D over by its reps: " + sit.rows.map(r => r.join("|")).join(" / "));
  // An older sitting, saved before the start was kept: its table starts at the second move.
  const old = rep.moveTimes({ ...session, startedAt: undefined });
  ok(old[0].real === null && old.slice(1).every(t => t.real != null), "no saved start: the first move has no real time");
  // Review fix: an older row has no plan of its own. Its clock alone would leave out the rest
  // before it and read every move as over; it gets no plan, no over and no reason.
  const noPlan = { ...session, ledger: session.ledger.map(({ planSecs, planWorkSecs, ...r }) => r) };
  const np = rep.moveTimes(noPlan);
  ok(np.every(t => t.plan === null && t.over === null && t.why === ""), "an older row: no plan, no over, no reason");
  ok(rep.sittingSummary(noPlan).over.length === 0 && rep.sittingSummary(noPlan).planMin === null, "an older sitting: no plan minutes, nothing over");
  ok(rep.sittingPlanSecs(session) === 182, "a sitting's plan is its own moves' plans (182 s), not the whole day's");
  // Review fix: a move a few seconds over is on plan (OVER_SECS = 10).
  const nearly = { ...session, ledger: session.ledger.map(r => r.name === "B" ? { ...r, planSecs: 75 } : r) };
  ok(!rep.sittingSummary(nearly).over.some(o => o.name === "B"), "B 5 s over its plan is not listed over");
}
/* Review fix: a day whose only sitting did nothing (a pain stop before the first move) is not a session. */
localStorage.clear(); store.migrate();
{
  training("thursday", "2026-09-17", "red", { pain: true, fate: () => "stop" });
  const r = rep.weekReport("2026-09-18");
  ok(r.sessionDays === 0 && r.summary[1] === "Sessions: 0 of 7 days" && r.summary[4] === "Pain stop: Thu",
     "a pain stop before the first move: 0 sessions, the pain stop still named: " + r.summary.join(" / "));
}
/* Ran over or fell short more than once (the Grown-up Zone's weekly list). */
{
  const t0 = Date.parse("2026-09-16T15:00:00Z");
  const sitting = (d, off) => ({ app: sport.APP_ID, athlete: store.athleteId(), dayKey: "wednesday", sessionType: "spa", light: "recovery",
    isoDate: new Date(t0 + (d * 86400 + 200) * 1000).toISOString(), startedAt: new Date(t0 + d * 86400000).toISOString(), dayIso: shift("2026-09-16", d),
    durationSecs: 200, outcomeVersion: outcome.OUTCOME_VERSION, ledger: [
      { name: "E", block: "recovery", round: 1, driver: "time", status: "done", actualSecs: 30, planSecs: 40, at: t0 + (d * 86400 + 60) * 1000 },
      { name: "F", block: "recovery", round: 1, driver: "time", status: "partial", actualSecs: 10, planSecs: 40, at: t0 + (d * 86400 + 100) * 1000 }] });
  store.saveSession(sitting(0)); store.saveSession(sitting(1));
  const W3 = rep.weekReport("2026-09-18");
  ok(W3.grownup.repeats.rows.map(r => r.join("|")).join() === "E|2|0,F|0|2", "E ran over twice (+20 s), F fell short twice: " + JSON.stringify(W3.grownup.repeats.rows));
}

/* =========================================================================
   4b. F4 (14 Dec 2026) — THE GROWN-UP ZONE FOLDS EACH SESSION to one line that
       opens its move table. A session more than 2 min over its plan starts
       open; on plan, exactly 2 over, or with no saved plan it starts closed.
       The repeat list stays an open table.
   ========================================================================= */
{
  localStorage.clear(); store.migrate();
  const t0 = Date.parse("2026-09-15T18:00:00Z");
  const sit = (day, off, realSecs, planEach) => {
    const start = t0 + off * 86400000;
    const ledger = ["A", "B"].map((name, i) => ({ name, block: "recovery", ci: 0, ei: i, round: 1, driver: "time", plannedSecs: 60,
      actualSecs: 60, status: "done", at: start + (i + 1) * (realSecs / 2) * 1000, ...(planEach ? { planSecs: planEach, planWorkSecs: 60 } : {}) }));
    return { app: sport.APP_ID, athlete: store.athleteId(), dayKey: day, sessionType: "spa", light: "recovery", lightResult: "recovery",
      startedAt: new Date(start).toISOString(), isoDate: new Date(start + realSecs * 1000).toISOString(),
      dayIso: new Date(start).toISOString().slice(0, 10), durationSecs: realSecs, ledger, outcomeVersion: outcome.OUTCOME_VERSION, completedFully: true };
  };
  store.saveSession(sit("tuesday", 0, 12 * 60, 90));     // plan 3 → real 12: over
  store.saveSession(sit("wednesday", 1, 5 * 60, 90));    // plan 3 → real 5: 2 over, not more
  store.saveSession(sit("thursday", 2, 3 * 60, 90));     // plan 3 → real 3: on plan
  store.saveSession(sit("friday", 3, 20 * 60, 0));       // no plan saved
  const Wf = rep.weekReport("2026-09-19");
  const S = Wf.grownup.sittings;
  ok(S.length === 4 && S.map(x => x.planMin + ">" + x.realMin).join() === "3>12,3>5,3>3,null>20", "four sessions, plan → real: " + S.map(x => x.planMin + ">" + x.realMin).join());
  ok(S.map(x => x.open).join() === "true,false,false,false", "only the session more than " + rep.OPEN_OVER_MIN + " min over its plan starts open: " + S.map(x => x.open).join());
  const zone = repScreen.reportTables(Wf, { grownup: true });
  const folds = zone.match(/<details data-report-sitting="1"[^>]*>/g) || [];
  ok(folds.length === 4 && folds.filter(f => / open/.test(f)).length === 1 && / open/.test(folds[0]), "one fold per session; the over one open: " + folds.join(" "));
  ok(zone.includes("Tue · Recovery · 3 → 12 min") && zone.includes("Fri · Recovery · 20 min"), "the fold's line: day · kind · plan → real min");
  const sums = zone.match(/<summary style="[^"]*"/g) || [];
  ok(sums.length === 4 && sums.every(x => /min-height:48px/.test(x)), "each fold line is a 48 px tap target");
  ok((zone.match(/data-report-table="sitting"/g) || []).length === 4, "each fold holds its Move · Plan · Real · Why table");
  const rAt = zone.indexOf('data-report-section="repeats"'), fAt = zone.indexOf("<details data-report-sitting");
  ok(rAt >= 0 && rAt < fAt && !/<details/.test(zone.slice(0, fAt)), "the repeat list stays an open table, outside the folds");
  ok(!/<details/.test(repScreen.reportTables(Wf)) && !/<details/.test(repScreen.reportFile(Wf)), "her screen and the file have no session folds");
}

/* =========================================================================
   5. HER FALLBACK MAIL — RFC 6068: encoded address, subject, the 5 lines.
   ========================================================================= */
localStorage.clear(); store.migrate();
store.updateSettings({ athleteName: "Robin", parentEmail: "mom+swim@example.com" });
training("monday", W.mon, "green", { mood: "great" });
{
  const r = rep.weekReport("2026-09-21");
  const url = rep.summaryMailto(r);
  const m = url.match(/^mailto:([^?]*)\?subject=([^&]*)&body=(.*)$/);
  ok(m, "mailto:<to>?subject=…&body=…: " + url.slice(0, 80));
  ok(m[1] === "mom%2Bswim%40example.com", "the address is encoded: " + m[1]);
  ok(decodeURIComponent(m[2]) === r.subject, "the subject decodes to the subject");
  ok(decodeURIComponent(m[3]) === r.summary.join("\r\n"), "the body is the 5-line summary, with CRLF line breaks");
  ok(/%0D%0A/.test(m[3]) && !/[\n\r ]/.test(url), "no raw line break or space in the URL");
  store.updateSettings({ parentEmail: "" });
  ok(rep.summaryMailto(rep.weekReport("2026-09-21")).startsWith("mailto:?subject="), "no parent email: the To is left empty");
}

/* =========================================================================
   6. THE SPLIT CHECK STORE — a blank field is null, same day replaces,
      a backup fills entries by date.
   ========================================================================= */
localStorage.clear(); store.migrate();
{
  ok(sport.STORAGE_KEYS.splitCheck && store.PROFILE_KEYS.includes(store.LS_SPLIT_CHECK), "the split key is per athlete and in the backup");
  ok(JSON.stringify(store.loadSplitCheck()) === JSON.stringify({ entries: [] }), "nothing saved: no entries");
  store.saveSplitCheck({ left: 20, right: "", middle: 31 }, "2026-09-19");
  store.saveSplitCheck({ left: 19, right: 22, middle: null }, "2026-09-19");
  store.saveSplitCheck({ left: 21, right: 23, middle: 33 }, "2026-09-12");
  const e = store.loadSplitCheck().entries;
  ok(e.length === 2 && e[0].iso === "2026-09-12" && e[1].iso === "2026-09-19", "one entry per date, oldest first");
  ok(e[1].left === 19 && e[1].right === 22 && e[1].middle === null, "the same day's second save replaces the first; blank is null");
  const payload = store.exportProfileData();
  ok(payload.data[store.LS_SPLIT_CHECK] && payload.data[store.LS_SPLIT_CHECK].entries.length === 2, "the backup carries the split checks");
  payload.data[store.LS_SPLIT_CHECK] = { entries: [{ iso: "2026-09-05", left: 25, right: 25, middle: 35 },
    { iso: "2026-09-19", left: 99, right: 99, middle: 99 }] };
  store.importProfileData(payload, { force: true });
  const m = store.loadSplitCheck().entries;
  ok(m.map(x => x.iso).join() === "2026-09-05,2026-09-12,2026-09-19", "a restore fills in the dates this device is missing");
  ok(m[2].left === 19, "and never overwrites a date this device already has");
}

/* The parent email is a setting: it rides in the backup with the settings. */
{
  store.updateSettings({ parentEmail: "dad@example.com" });
  ok(store.exportProfileData().data[store.SETTINGS_KEY].parentEmail === "dad@example.com", "the parent email is backed up with the settings");
  ok(store.DEFAULT_SETTINGS.parentEmail === "", "and is empty until a grown-up enters it");
}
/* =========================================================================
   THE OVERVIEW'S LINES (14 Dec 2026, G1): one line for each part of the
   report, added up from the report's own rows — so the Overview can never say
   something the Weekly report tab does not.
   ========================================================================= */
{
  const B = gvm.reportBrief(R);
  ok(B.map(l => l.key).join() === "days,time,stretch,moves,recovery,steps,split,body,answers",
     "one line per report part, in the report's order: " + B.map(l => l.key).join());
  const line = k => B.find(l => l.key === k).value;
  ok(line("days") === R.sessionDays + " of 7 sessions · " + R.stretchDays + " of 7 stretches · " + R.weekPlanMin + " → " + R.weekRealMin + " min",
     "Days: the My days footer: " + line("days"));
  const mv = sec(R, "moves").rows.reduce((a, r) => [a[0] + Number(r[1]), a[1] + Number(r[2]), a[2] + Number(r[3])], [0, 0, 0]);
  ok(line("moves") === mv[0] + " done · " + mv[1] + " short · " + mv[2] + " missed", "Training: the move table's columns added up: " + line("moves"));
  const of = v => (String(v).match(/(\d+) of (\d+)/) || [0, 0, 0]).slice(1).map(Number);
  const holds = sec(R, "stretch").rows.reduce((a, r) => [a[0] + of(r[2])[0], a[1] + of(r[2])[1]], [0, 0]);
  ok(holds[1] > 0 && line("stretch") === holds[0] + " of " + holds[1] + " full holds", "Stretch: the full-holds column added up: " + line("stretch"));
  const over = sec(R, "over").rows;
  ok(over.length ? line("time").startsWith(over[0][0] + " " + over[0][1]) : line("time").startsWith("Every move on plan"),
     "Time vs plan: the top row of Where the time went: " + line("time"));
  ok(/more than once/.test(line("time")), "and says whether a move ran over or short more than once");
  ok(line("steps") === (sec(R, "steps").rows.length ? sec(R, "steps").rows.length + " change" + (sec(R, "steps").rows.length === 1 ? "" : "s") + " · last: " + sec(R, "steps").rows.slice(-1)[0].join(" ") : "No changes"),
     "Steps: the step log's count and its last change: " + line("steps"));
  ok(/pain stop: /.test(line("body")), "Body Check & pain: notes and the pain stop: " + line("body"));
  // An empty week says so on every line.
  const E = gvm.reportBrief(rep.weekReport("2026-06-08"));
  const eLine = k => E.find(l => l.key === k).value;
  ok(eLine("stretch") === "No stretch saved" && eLine("split") === "Not measured" && eLine("answers") === "None given"
     && eLine("steps") === "No changes" && eLine("time").startsWith("Every move on plan") && E.every(l => !l.warn),
     "an empty week: every line says nothing was saved, none in the warning ink");
}

localStorage.clear(); store.migrate();

console.log(`✓ weekly report passed (${passed} assertions)`);
