/* ============================================================
   THE WEEK'S REPORT AS TABLES (13 Dec 2026: R2–R5).

   One model for one Monday–Sunday week (Edmonton dates, see reportWeek in
   core/util.js), built from saved records only. Four readers draw it: her
   "My week" screen, the HTML file she sends, the 5-line summary that goes
   with it, and the Grown-up Zone (read-only, with two more tables). It
   replaced the plain-text report (round 16 PR 2), whose facts it keeps:
   the stretch, every session, every station or move (done · short · missed),
   the steps, the split check, Body Checks and pain, and her answers.

   What it adds:
   - R3: Sunday's recovery moves and the morning stretch, move by move.
   - R4: where the time went, per move — real time from the end of the move
     before it (or the sitting's start) to this move's end, split into Hold
     (or Reps), Extra rounds ("still tight") and Gaps (rests, prompts,
     waiting for Done, pauses). See moveTimes.
   - R5: each day's planned minutes (the saved `dayPlannedSecs`) beside the
     real minutes.

   Every table has at most four columns and short cells, so it reads on a
   phone. Nothing here names a move: names come from the saved rows.

   14 Dec 2026 (F1): a row of the training table is a MOVE, never a station
   or a group. A station's rows are named by the move she did, with the
   station and the step in brackets — "Glute Bridge Hold (Hip, step 1)" —
   and each step she ran in the week has its own row.
   ============================================================ */

import { STEPS, BODY_ZONES } from "../data.js";
import { ATHLETE_DEFAULT } from "../sport.js";
import { settings, loadSessions, morningPays, loadSplitCheck, loadStationSteps, loadReadinessLog } from "../store.js";
import { dayRecords, workoutDate, mergeLedgerRows } from "../outcome.js";
import { edmontonISO, todayISODate, reportWeek } from "../util.js";

const CORE_STATION_LABEL = { front: "Front", sideplank: "Side", twist: "Twist", hip: "Hip", back: "Back" };
const CORE_STATION_ORDER = Object.keys(CORE_STATION_LABEL);
const REPORT_DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEK_DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const REPORT_SEV = { 2: "tired", 3: "not right", 4: "pain" };
const STEP_KIND = { set: "set by a grown-up", asked: "she asked", approved: "approved", notyet: "not yet" };
const MOOD_EMOJI = { great: "😀", okay: "🙂", tired: "😴" };
const LIGHT_WORD = { green: "Green", yellow: "Yellow", red: "Red", recovery: "Recovery" };
/* A move "ran over" when its real time is this many seconds past its plan. */
export const OVER_SECS = 10;
/* A session "ran over" when its real minutes are more than this past its plan (F4). */
export const OPEN_OVER_MIN = 2;

const stationLabel = key => CORE_STATION_LABEL[key] || (STEPS[key] && STEPS[key].label) || String(key || "");
const reportDow = iso => REPORT_DOW[new Date(iso + "T12:00:00Z").getUTCDay()];
const shiftDay = (iso, n) => { const t = new Date(iso + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const countPicks = list => {
  const m = new Map();
  list.forEach(v => m.set(v, (m.get(v) || 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([v, n]) => v + (n > 1 ? " ×" + n : "")).join(", ");
};
const ms = v => { const t = typeof v === "number" ? v : Date.parse(v || ""); return Number.isFinite(t) ? t : null; };
/* Minutes for a cell: whole minutes, never "0" for a sitting that happened. */
const mins = secs => secs == null ? null : Math.max(secs > 0 ? 1 : 0, Math.round(secs / 60));
/* m:ss for a move's seconds. */
export function clock(secs) {
  if (secs == null || !Number.isFinite(secs)) return "—";
  const s = Math.max(0, Math.round(secs));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
const signed = secs => (secs >= 0 ? "+" : "−") + clock(Math.abs(secs));

/* ---- R4: WHERE THE TIME WENT, per move ------------------------------------
   A sitting's rows in the order they ended. A move ends at its still-tight
   part's end (`endAt`) or, without one, when its row was written (`at`). Its
   real time runs from the previous move's end — the sitting's start for the
   first move (`startedAt`, saved since 13 Dec 2026; older sittings start their
   table at the second move). Real = Hold + Extra rounds + Gaps:
     Hold   the seconds she held or counted (`actualSecs`)
     Extra  the still-tight extra rounds (`extraSecs`, saved since 13 Dec 2026)
     Gaps   the rest: rests, prompts, waiting to tap Done, pauses.
   The plan is the estimate's seconds for the move with the rest before it
   (`planSecs`). An older row has none: its clock alone would leave out the
   rest before it and read every move as over, so it gets no plan. */
export function moveTimes(session) {
  const s = session || {};
  const rows = (s.ledger || []).filter(r => r && r.name && ms(r.at) != null)
    .map(r => ({ r, end: ms(r.endAt) != null ? ms(r.endAt) : ms(r.at) }))
    .sort((a, b) => a.end - b.end);
  let prev = ms(s.startedAt);
  return rows.map(({ r, end }) => {
    const real = prev == null ? null : Math.max(0, (end - prev) / 1000);
    prev = end;
    const hold = Math.max(0, Number(r.actualSecs) || 0);
    const extra = Math.max(0, Number(r.extraSecs) || 0);
    const plan = Number(r.planSecs) > 0 ? Number(r.planSecs) : null;
    const planWork = Number(r.planWorkSecs) > 0 ? Number(r.planWorkSecs) : null;
    const gap = real == null ? null : Math.max(0, real - hold - extra);
    const over = real != null && plan != null ? real - plan : null;
    /* The main reason a move ran over: the part furthest past its own plan. */
    let why = "";
    if (over != null && over > 0) {
      const parts = [
        ["Hold", planWork != null ? hold - planWork : 0],
        ["Extra rounds", extra],
        ["Gaps", gap - (plan != null && planWork != null ? Math.max(0, plan - planWork) : 0)]
      ];
      why = parts.sort((a, b) => b[1] - a[1])[0][1] > 0 ? parts[0][0] : "Gaps";
    }
    return {
      name: r.name, block: r.block, round: Number(r.round) || 1, status: r.status, driver: r.driver,
      holdWord: r.driver === "reps" ? "Reps" : "Hold",
      plan, planWork, real, hold, extra, gap, over, why
    };
  });
}

/* A sitting's real seconds: start to end where the start is known (the end
   saved on the same clock, else the save time), else the clock it ran plus
   its pauses. */
export function sittingRealSecs(session) {
  const s = session || {};
  const a = ms(s.startedAt), b = ms(s.endedAt) != null ? ms(s.endedAt) : ms(s.isoDate);
  if (a != null && b != null && b >= a) return (b - a) / 1000;
  return (Number(s.durationSecs) || 0) + (Number(s.pausedSecs) || 0);
}

/* A sitting's own plan: the sum of its moves' plans (the part of the day she
   ran, not the whole day), or null on an older sitting with none saved. */
export function sittingPlanSecs(session) {
  const rows = ((session || {}).ledger || []).filter(r => r && r.name);
  if (!rows.length || !rows.every(r => Number(r.planSecs) > 0)) return null;
  return rows.reduce((a, r) => a + Number(r.planSecs), 0);
}

/* The moves of a set of move times furthest over their plan (each time at
   least OVER_SECS over), with the reason that cost the most. `times` are
   moveTimes rows (any sittings). */
function topOver(times, n = 3) {
  const by = new Map();
  times.forEach(t => {
    if (t.over == null || t.over < OVER_SECS) return;
    const g = by.get(t.name) || { name: t.name, over: 0, times: 0, why: new Map() };
    g.over += t.over; g.times++;
    g.why.set(t.why, (g.why.get(t.why) || 0) + t.over);
    by.set(t.name, g);
  });
  return [...by.values()].sort((a, b) => b.over - a.over).slice(0, n)
    .map(g => ({ name: g.name, over: g.over, times: g.times, why: [...g.why.entries()].sort((a, b) => b[1] - a[1])[0][0] }));
}

/* THE FINISH SCREEN'S SUMMARY (R4): plan vs real minutes of the sitting just
   saved, her holds as "x of n full", and the 3 moves furthest over plan. */
export function sittingSummary(session) {
  if (!session || !Array.isArray(session.ledger) || !session.ledger.length) return null;
  const rows = session.ledger.filter(r => r && r.name);
  const times = moveTimes(session);
  const planSecs = sittingPlanSecs(session);
  return {
    planMin: planSecs ? mins(planSecs) : null,
    realMin: mins(sittingRealSecs(session)),
    full: rows.filter(r => r.status === "done").length,
    total: rows.length,
    holdWord: rows.every(r => r.driver === "reps") ? "moves" : "holds",
    over: topOver(times, 3).map(o => ({ name: o.name, over: signed(o.over), why: o.why }))
  };
}

/* ============================================================
   THE WEEK
   ============================================================ */
export function weekReport(todayIso = todayISODate()) {
  const range = reportWeek(todayIso);
  const from = range.from, to = todayIso < range.to ? todayIso : range.to;   // up to today
  const inWeek = iso => !!iso && iso >= from && iso <= to;
  const name = String(settings.athleteName || "").trim() || ATHLETE_DEFAULT;
  const subject = "Weekly report — " + name + " — " + range.label;
  const all = loadSessions().filter(s => s && !s.practice);
  const week = all.filter(s => inWeek(workoutDate([s])))
    .sort((a, b) => String(a.isoDate).localeCompare(String(b.isoDate)));
  const morningRows = week.filter(s => s.sessionType === "morning");
  const records = dayRecords({ sessions: all, dayProgress: () => null }).filter(r => inWeek(r.date));
  const careRecs = records.filter(r => r.care);
  const trainRecs = records.filter(r => !r.care);

  /* ---- the days: stretch, session, minutes plan → real (R5) ---- */
  // Every day has the morning stretch since S1 (15 Dec 2026), Sunday included.
  const stretchDays = new Set(morningRows.filter(s => morningPays(s)).map(s => workoutDate([s])));
  const dates = WEEK_DOW.map((_, i) => shiftDay(range.from, i));
  const dayRows = dates.map((iso, i) => {
    const recs = records.filter(r => r.date === iso);
    const sittings = week.filter(s => workoutDate([s]) === iso);
    // Every record of the day: a Sunday can hold a late training row and its recovery.
    const sessionCell = recs.length ? recs.map(r => r.care
      ? "Recovery · " + r.performances.performed + " of " + r.performances.planned + " moves"
      : (LIGHT_WORD[r.light] || r.light) + " · " + r.mainRoundsDone + " of " + r.roundsPlanned + " rounds").join(" + ") : "—";
    // The day's plan: its training or care day plan (saved, `dayPlannedSecs`)
    // plus the stretch's own plan. Real: every sitting of the day.
    const dayPlan = sittings.filter(s => s.sessionType !== "morning")
      .reduce((m, s) => Math.max(m, Number(s.dayPlannedSecs) || 0), 0);
    const stretchPlan = sittings.filter(s => s.sessionType === "morning")
      .reduce((m, s) => Math.max(m, Number(s.plannedSecs) || 0), 0);
    const planSecs = dayPlan + stretchPlan;
    const realSecs = sittings.reduce((a, s) => a + sittingRealSecs(s), 0);
    return {
      iso, dow: WEEK_DOW[i], planSecs, realSecs, hasSitting: sittings.length > 0,
      cells: [WEEK_DOW[i], stretchDays.has(iso) ? "✓" : "—", sessionCell,
        sittings.length ? (planSecs ? mins(planSecs) + " → " + mins(realSecs) : "? → " + mins(realSecs)) : "—"]
    };
  }).filter(d => d.iso <= to);
  // A day counts when something was done (a pain stop before the first move is not a session).
  const did = r => !r.performances || Number(r.performances.performed) > 0;
  const sessionDays = new Set(records.filter(did).map(r => r.date)).size;
  const weekPlan = dayRows.reduce((a, d) => a + d.planSecs, 0);
  const weekReal = dayRows.reduce((a, d) => a + d.realSecs, 0);

  /* ---- R3: the morning stretch, move by move ---- */
  const stretchMoves = new Map();
  morningRows.forEach(s => {
    const d = workoutDate([s]);
    (s.ledger || []).filter(r => r && r.name).forEach(r => {
      const g = stretchMoves.get(r.name) || { name: r.name, days: new Set(), done: 0, rows: 0, held: 0, planned: 0,
        timeRows: 0, repRows: 0, reps: 0, repsPlanned: 0 };
      g.days.add(d); g.rows++;
      if (r.status === "done") g.done++;
      /* A counted stretch move (F2, 14 Dec 2026: Band Shoulder Dislocates) is
         read in reps — the average she counted, of the reps a round asks. */
      if (r.driver === "reps" || Number(r.repsPlanned) > 0) {
        g.repRows++; g.reps += Math.max(0, Number(r.repsCounted) || 0);
        g.repsPlanned = Math.max(g.repsPlanned, Number(r.repsPlanned) || 0);
      } else {
        g.timeRows++;
        g.held += Math.max(0, Number(r.actualSecs) || 0); g.planned += Math.max(0, Number(r.plannedSecs) || 0);
      }
      stretchMoves.set(r.name, g);
    });
  });
  const stretchTable = [...stretchMoves.values()].map(g => [g.name, String(g.days.size), g.done + " of " + g.rows,
    g.repRows && g.repsPlanned > 0 ? Math.round(g.reps / g.repRows) + " of " + g.repsPlanned + " reps"
      : Math.round(g.held / (g.timeRows || 1)) + " of " + Math.round(g.planned / (g.timeRows || 1)) + " s"]);

  /* ---- the training moves: one row per MOVE (F1) ----
     A station's rows are grouped by the move she did at her step, so a step
     up in the week — and a warm-up's round one step lower — is its own row.
     `stationKey` is the station of the day (the same in every round); it
     places the rows and names a station she never reached. */
  const groups = new Map(), stationSeen = new Map();
  let unnamed = 0, warmUnreached = 0;
  const stepOf = row => Math.max(1, Number(row.step) || 1);
  const stationKey = row => (row.block === "main" ? "m|" : "w|") + (row.station ? "s|" + row.station : "n|" + row.name);
  const groupKey = row => stationKey(row) + (row.station ? "|" + stepOf(row) + "|" + row.name : "");
  const groupFor = row => {
    const k = groupKey(row), sk = stationKey(row);
    if (!stationSeen.has(sk)) stationSeen.set(sk, stationSeen.size);
    if (!groups.has(k)) {
      const warm = row.block !== "main";
      const core = !warm && !!CORE_STATION_LABEL[row.station];
      groups.set(k, { warm, core, rank: core ? CORE_STATION_ORDER.indexOf(row.station) : 99,
        order: stationSeen.get(sk), step: row.station ? stepOf(row) : 0, seen: groups.size,
        label: row.station ? String(row.name) + " (" + stationLabel(row.station) + ", step " + stepOf(row) + ")" : String(row.name),
        done: 0, partial: 0, missed: 0, secs: [], planSecs: 0, counted: false, reps: 0, repsPlanned: 0 });
    }
    return groups.get(k);
  };
  trainRecs.forEach(r => {
    const rows = mergeLedgerRows((r.fragments || []).reduce((a, f) => a.concat(f.ledger || [], f.bankedRows || []), []))
      .filter(x => x && x.name);
    rows.forEach(row => {
      const g = groupFor(row);
      if (row.status === "done" || row.status === "partial") {
        g[row.status]++;
        if (row.driver === "reps" || Number(row.repsPlanned) > 0) {
          g.counted = true; g.reps += Number(row.repsCounted) || 0; g.repsPlanned += Number(row.repsPlanned) || 0;
        } else if (Number(row.plannedSecs) > 0) {
          g.secs.push(Math.max(0, Number(row.actualSecs) || 0));
          g.planSecs = Math.max(g.planSecs, Number(row.plannedSecs));
        }
      } else if (row.status === "skipped") g.missed++;
    });
    /* Rows the session expected and never reached: per main round, what the
       saved expectedByRound asked for minus the rows the round holds. A
       STATION is the same in every round, so a station the day's other rounds
       show is named (the ones after the last move she reached first); any
       other move can change from round to round, so it is counted apart. */
    const main = rows.filter(x => x.block === "main");
    const known = new Map();
    /* The row a miss is added to is the station's move of the LATEST round
       she ran that day (the step it then had), so a step raised between two
       sittings puts the missed round on the step she was on. */
    main.filter(x => x.station).forEach(x => {
      const k = stationKey(x), ei = Number(x.ei) || 0, rd = Number(x.round) || 0, was = known.get(k);
      if (!was) known.set(k, { ei, rd, row: x });
      else { if (ei < was.ei) was.ei = ei; if (rd > was.rd) { was.rd = rd; was.row = x; } }
    });
    Object.entries(r.expectedByRound || {}).forEach(([round, n]) => {
      const inRound = main.filter(x => String(x.round) === String(round));
      let missing = Math.max(0, (Number(n) || 0) - inRound.length);
      if (!missing) return;
      const present = new Set(inRound.map(stationKey));
      const lastEi = inRound.reduce((m, x) => Math.max(m, Number(x.ei) || 0), -1);
      const after = e => (e.ei > lastEi ? 0 : 1);
      [...known.entries()].filter(([k]) => !present.has(k))
        .sort((a, b) => after(a[1]) - after(b[1]) || a[1].ei - b[1].ei)
        .slice(0, missing).forEach(([, v]) => { groupFor(v.row).missed++; missing--; });
      unnamed += missing;
    });
    /* Warm-up moves she never reached: the day's saved ask less the main ask,
       less every warm-up row the day holds (⏭ rows are already counted). */
    const mainAsk = Object.values(r.expectedByRound || {}).reduce((a, n) => a + (Number(n) || 0), 0);
    if (Number.isFinite(r.expectedWork)) {
      const warmRows = rows.filter(x => x.block !== "main").length;
      warmUnreached += Math.max(0, r.expectedWork - mainAsk - warmRows);
    }
  });
  const groupRow = g => {
    const label = g.label;
    let note = "";
    if (g.counted && g.repsPlanned > 0) note = g.reps + " of " + g.repsPlanned + " reps";
    else if (g.secs.length) note = "best " + Math.round(Math.max(...g.secs)) + " s, avg "
      + Math.round(g.secs.reduce((a, b) => a + b, 0) / g.secs.length) + " s of " + g.planSecs;
    return { cells: [label, String(g.done), String(g.partial), String(g.missed)], note, label, warm: g.warm };
  };
  const ordered = [...groups.values()].sort((a, b) => (a.warm - b.warm) || (a.rank - b.rank) || (a.order - b.order) || (a.step - b.step) || (a.seen - b.seen));
  const moveRows = ordered.map(groupRow);
  const moveNotes = [];
  if (warmUnreached) moveNotes.push("Warm-up not reached: " + warmUnreached);
  if (unnamed) moveNotes.push("Not reached, move not named: " + unnamed);

  /* ---- R3: Sunday's recovery moves (and a weekday care pass) ---- */
  const care = new Map();
  careRecs.forEach(r => {
    const tight = {};
    (r.careFragments || []).forEach(f => Object.entries(f.tightness || {}).forEach(([n, t]) => {
      const g = tight[n] || { asked: 0, extra: 0, stillTight: false };
      g.asked += Number(t.asked) || 0; g.extra += Number(t.extra) || 0;
      if (Number(t.asked) > 0) g.stillTight = !!t.stillTight;
      tight[n] = g;
    }));
    const counted = new Set();   // a move's answers count once a record, however many rows it has
    (r.rows || []).filter(x => x && x.name).forEach(x => {
      const g = care.get(x.name) || { name: x.name, done: 0, rows: 0, tight: 0, asked: 0, extra: 0 };
      g.rows++; if (x.status === "done") g.done++;
      const t = tight[x.name];
      if (t && t.asked && !counted.has(x.name)) { counted.add(x.name); g.asked++; if (t.stillTight) g.tight++; g.extra += t.extra; }
      care.set(x.name, g);
    });
  });
  const careTable = [...care.values()].map(g => [g.name, g.done + " of " + g.rows,
    g.asked ? (g.tight ? "Yes" + (g.asked > 1 ? " (" + g.tight + ")" : "") : "No") : "—", String(g.extra)]);

  /* ---- R4: the week's time per move ---- */
  const sittingTimes = week.map(s => ({ s, times: moveTimes(s) }));
  const allTimes = sittingTimes.flatMap(x => x.times);
  const overRows = topOver(allTimes, 5).map(o => [o.name, signed(o.over), o.why, String(o.times)]);
  const repeats = new Map();
  allTimes.forEach(t => {
    const g = repeats.get(t.name) || { over: 0, short: 0 };
    if (t.over != null && t.over >= OVER_SECS) g.over++;
    if (t.status === "partial" || t.status === "skipped") g.short++;
    repeats.set(t.name, g);
  });
  const repeatRows = [...repeats.entries()].filter(([, g]) => g.over > 1 || g.short > 1)
    .sort((a, b) => (b[1].over + b[1].short) - (a[1].over + a[1].short))
    .map(([n, g]) => [n, String(g.over), String(g.short)]);
  const KIND = { morning: "Stretch", spa: "Recovery", recovery: "Recovery", main: "Training" };
  /* F4 (14 Dec 2026): the Grown-up Zone folds each session to one line; a
     session more than OPEN_OVER_MIN minutes over its plan — on the whole
     minutes its line shows — starts open. */
  const sittingTables = sittingTimes.filter(x => x.times.length).map(({ s, times }) => {
    const planMin = sittingPlanSecs(s) ? mins(sittingPlanSecs(s)) : null, realMin = mins(sittingRealSecs(s));
    return {
    title: reportDow(workoutDate([s])) + " · " + (KIND[s.sessionType] || "Training"),
    planMin, realMin, open: planMin != null && realMin - planMin > OPEN_OVER_MIN,
    rows: times.map(t => [t.name + (t.round > 1 ? " · R" + t.round : ""), t.plan != null ? clock(t.plan) : "—",
      t.real != null ? clock(t.real) : "—", t.real == null ? "start not saved" : t.plan == null ? "no plan saved"
        : t.over != null && t.over >= OVER_SECS ? t.why + " " + signed(t.over)
        : t.status === "partial" ? "short" : t.status === "skipped" ? "skipped" : "on plan"])
    };
  });

  /* ---- steps, split check, Body Check and pain, her answers ---- */
  const stepRows = (loadStationSteps().log || [])
    .filter(e => e && inWeek(edmontonISO(e.at)))
    .sort((a, b) => String(a.at).localeCompare(String(b.at)))
    .map(e => [reportDow(edmontonISO(e.at)), stationLabel(e.key) + " " + e.from + " → " + e.to + ", " + (STEP_KIND[e.kind] || e.kind)]);
  const splits = loadSplitCheck().entries;
  const li = splits.map(e => inWeek(e.iso)).lastIndexOf(true);
  const splitRows = [];
  if (li >= 0) {
    const cur = splits[li], prev = li > 0 ? splits[li - 1] : null;
    const cell = k => {
      if (cur[k] == null) return "—";
      let out = cur[k] + " cm";
      if (prev && prev[k] != null) {
        const d = Math.round((cur[k] - prev[k]) * 10) / 10;
        out += d === 0 ? " (same)" : " (" + (d > 0 ? "+" : "") + d + ")";
      }
      return out;
    };
    splitRows.push([reportDow(cur.iso), cell("left"), cell("right"), cell("middle")]);
  }
  const bodyRows = [];
  loadReadinessLog().forEach(c => {
    const d = edmontonISO(new Date(c.at || 0));
    if (!inWeek(d) || !(c.abnormal || c.ended === "stop")) return;
    const zones = BODY_ZONES.filter(z => Number((c.zoneSev || {})[z.n]) >= 2)
      .map(z => z.label + ": " + (REPORT_SEV[Number(c.zoneSev[z.n])] || "marked"));
    bodyRows.push({ t: c.at || 0, cells: [reportDow(d), "Body Check " + (c.ended === "stop" ? "stop" : (c.suggestedLight || c.finalLight || "green"))
      + (zones.length ? " — " + zones.join(", ") : "")] });
  });
  const painDays = [];
  week.filter(s => s.pain || s.safetyStop).forEach(s => {
    painDays.push(reportDow(workoutDate([s])));
    bodyRows.push({ t: new Date(s.isoDate).getTime() || 0, cells: [reportDow(workoutDate([s])), "Session ended on a pain stop"] });
  });
  const moodByDay = new Map();
  week.filter(s => s.mood).forEach(s => {
    const d = workoutDate([s]);
    moodByDay.set(d, (moodByDay.get(d) || "") + (MOOD_EMOJI[s.mood] || s.mood));
  });
  const answerRows = [];
  if (moodByDay.size) answerRows.push(["Mood", [...moodByDay.entries()].sort((a, b) => a[0].localeCompare(b[0]))
    .map(([d, m]) => reportDow(d) + " " + m).join(", ")]);
  const well = week.map(s => s.wentWell).filter(Boolean), next = week.map(s => s.nextTime).filter(Boolean);
  if (well.length) answerRows.push(["Went well", countPicks(well)]);
  if (next.length) answerRows.push(["Next time", countPicks(next)]);

  /* ---- the 5-line summary that goes with the file (R2) ---- */
  const top = topOver(allTimes, 1)[0];
  const summary = [
    "Stretch days: " + stretchDays.size + " of 7",
    "Sessions: " + sessionDays + " of 7 days",
    "Minutes this week: plan " + mins(weekPlan) + ", real " + mins(weekReal),
    "Most over plan: " + (top ? top.name + " (" + signed(top.over) + ", " + top.why + ")" : "none"),
    "Pain stop: " + (painDays.length ? [...new Set(painDays)].join(", ") : "none")
  ];

  return {
    subject, name, range: { from: range.from, to: range.to, label: range.label },
    fileName: name + " week " + range.from + ".html",
    summary,
    stretchDays: stretchDays.size, sessionDays, weekPlanMin: mins(weekPlan), weekRealMin: mins(weekReal),
    sections: [
      { key: "days", title: "My days", head: ["Day", "Stretch", "Session", "Min plan → real"], rows: dayRows.map(d => d.cells),
        foot: ["Week", stretchDays.size + " of 7", sessionDays + " of 7", mins(weekPlan) + " → " + mins(weekReal)] },
      { key: "over", title: "Where the time went", head: ["Move", "Over plan", "Why", "Times"], rows: overRows,
        empty: "Every move was on plan." },
      { key: "stretch", title: "Morning stretch", head: ["Move", "Days", "Full holds", "Avg hold"], rows: stretchTable },
      { key: "moves", title: "Training moves", head: ["Move", "Done", "Short", "Missed"], rows: moveRows.map(r => r.cells),
        notes: moveRows.map(r => r.note), warm: moveRows.map(r => r.warm), extra: moveNotes },
      { key: "recovery", title: "Recovery moves", head: ["Move", "Done", "Still tight", "Extra rounds"], rows: careTable },
      { key: "steps", title: "Steps", head: ["Day", "Change"], rows: stepRows },
      { key: "split", title: "Split check", head: ["Day", "Left", "Right", "Middle"], rows: splitRows },
      { key: "body", title: "Body Check and pain", head: ["Day", "What"], rows: bodyRows.sort((a, b) => a.t - b.t).map(b => b.cells) },
      { key: "answers", title: "My answers", head: ["", ""], rows: answerRows }
    ],
    /* The Grown-up Zone's two more tables (R4). */
    grownup: {
      sittings: sittingTables,
      repeats: { title: "Ran over or fell short more than once", head: ["Move", "Ran over", "Fell short"], rows: repeatRows }
    }
  };
}

/* The 5-line text and the mail link for her fallback send (R2). */
export function summaryMailto(model) {
  const email = String(settings.parentEmail || "").trim();
  const body = model.summary.join("\r\n");
  return "mailto:" + encodeURIComponent(email) + "?subject=" + encodeURIComponent(model.subject)
    + "&body=" + encodeURIComponent(body);
}
